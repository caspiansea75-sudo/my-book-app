import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { requireMember } from "@/lib/members-core";
import { ROSTER, TERA_TYPES, cleanMoves, gimmicksFor } from "@/lib/pokemon/arena-data";
import type { RankedBoard, RankedPoll, RankedResult } from "@/lib/arena-ranked-api";

/**
 * Ranked 2v2 (online): four members queue up on their own; the server takes four with close ratings, splits them into two
 * balanced pairs (best + worst against the middle two), opens a Team Battle room with the fight already started, and the four
 * clients connect to each other as in any room. When it ends every client reports which side won; the ratings move when at least
 * three of the four agree (or when everybody still in the room agrees and the rest have left). Ratings are separate from the 1v1 ones.
 *
 * The tables are created here the first time they are needed (create table if not exists), so no separate migration is required.
 * A 2v2 room is a Team Battle room with 2 "rounds" (a normal team room has 1), which tells the host to play two a side.
 */

const START = 1000;
const K = 28;
const QUEUE_TTL_S = 15;
const ratingOf = (n: number) => Math.max(100, Math.round(n));

let ready: Promise<void> | null = null;
async function ensure(): Promise<void> {
  ready ??= (async () => {
    const sql = await getSql();
    await sql`create table if not exists arena_ranked2 (member_id integer primary key, rating integer not null default 1000, wins integer not null default 0, losses integer not null default 0, streak integer not null default 0, updated_at timestamptz not null default now())`;
    await sql`create table if not exists arena_ranked2_queue (member_id integer primary key, rating integer not null, species text not null, gimmick text not null, mega text not null default '', tera text not null default '', moves text not null default '', joined_at timestamptz not null default now(), seen_at timestamptz not null default now(), room_id integer)`;
    await sql`create table if not exists arena_ranked2_match (room_id integer primary key, a1 integer not null, a2 integer not null, b1 integer not null, b2 integer not null, done boolean not null default false, winner integer, gain integer, created_at timestamptz not null default now())`;
    await sql`create table if not exists arena_ranked2_vote (room_id integer not null, member_id integer not null, team integer not null, primary key (room_id, member_id))`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

const pickSchema = z.object({
  species: z.string().max(40),
  gimmick: z.string().max(12),
  mega: z.string().max(40).default(""),
  tera: z.string().max(12).default(""),
  moves: z.array(z.string().max(30)).max(4).default([]),
});
function cleanPick(p: z.infer<typeof pickSchema>) {
  const sp = ROSTER.find((s) => s.id === p.species && !s.unlock) ?? ROSTER.find((s) => !s.unlock) ?? ROSTER[0]!;
  const allowed = gimmicksFor(sp.id) as string[];
  const gimmick = allowed.includes(p.gimmick) ? p.gimmick : "awaken";
  return { species: sp.id, gimmick, mega: p.mega, tera: TERA_TYPES.includes(p.tera) ? p.tera : (sp.types[0] ?? "Normal"), moves: [...cleanMoves(sp.id, p.moves)] };
}

async function myRating(memberId: number): Promise<number> {
  const sql = await getSql();
  await sql`insert into arena_ranked2 (member_id) values (${memberId}) on conflict (member_id) do nothing`;
  return (await sql<{ rating: number }>`select rating from arena_ranked2 where member_id = ${memberId}`)[0]?.rating ?? START;
}

async function sweepQueue() {
  const sql = await getSql();
  await sql`delete from arena_ranked2_queue where room_id is null and seen_at < now() - make_interval(secs => ${QUEUE_TTL_S})`;
  await sql`delete from arena_ranked2_queue where room_id is not null and seen_at < now() - interval '2 minutes'`;
  await sql`delete from arena_ranked2_match where done = false and created_at < now() - interval '3 hours'`;
  await sql`delete from arena_ranked2_vote v where not exists (select 1 from arena_ranked2_match m where m.room_id = v.room_id)`;
}

type QRow = { member_id: number; rating: number; species: string; gimmick: string; mega: string; tera: string; moves: string };

/** Takes the four waiting members closest in rating to this one (the window widens with the wait) and opens their room. */
async function tryMatch(meId: number): Promise<number | null> {
  const sql = await getSql();
  const mine = (await sql<QRow & { wait: number }>`select member_id, rating, species, gimmick, mega, tera, moves, extract(epoch from (now() - joined_at))::float8 as wait from arena_ranked2_queue where member_id = ${meId} and room_id is null`)[0];
  if (!mine) return null;
  const others = await sql<QRow>`
    select member_id, rating, species, gimmick, mega, tera, moves from arena_ranked2_queue
    where room_id is null and member_id <> ${meId} and abs(rating - ${mine.rating}) <= 150 + 20 * ${mine.wait}::float8
    order by abs(rating - ${mine.rating}), joined_at limit 3`;
  if (others.length < 3) return null;
  const four = [mine, ...others].sort((a, b) => b.rating - a.rating);
  // best + worst against the middle two keeps the sides even
  const teamA = [four[0]!, four[3]!];
  const teamB = [four[1]!, four[2]!];
  const ids = four.map((q) => q.member_id);
  const claimed = await sql<{ member_id: number }>`update arena_ranked2_queue set room_id = -1 where member_id in (${ids[0]!}, ${ids[1]!}, ${ids[2]!}, ${ids[3]!}) and room_id is null returning member_id`;
  if (claimed.length < 4) {
    for (const c of claimed) await sql`update arena_ranked2_queue set room_id = null where member_id = ${c.member_id} and room_id = -1`;
    return null;
  }
  for (const id of ids) {
    await sql`delete from arena_room_players where member_id = ${id}`;
    await sql`delete from arena_rooms where host_id = ${id}`;
  }
  const made = await sql<{ id: number }>`insert into arena_rooms (host_id, max_players, mode, rounds, status) values (${meId}, 4, 'team', 2, 'playing') returning id`;
  const roomId = made[0]!.id;
  // seats 0 and 2 are one side, 1 and 3 the other (a team room splits by seat number)
  const seats: [QRow, number][] = [[teamA[0]!, 0], [teamB[0]!, 1], [teamA[1]!, 2], [teamB[1]!, 3]];
  for (const [p, slot] of seats) {
    await sql`insert into arena_room_players (room_id, member_id, species, gimmick, mega, tera, moves, slot) values (${roomId}, ${p.member_id}, ${p.species}, ${p.gimmick}, ${p.mega}, ${p.tera}, ${p.moves}, ${slot})`;
  }
  await sql`insert into arena_ranked2_match (room_id, a1, a2, b1, b2) values (${roomId}, ${teamA[0]!.member_id}, ${teamA[1]!.member_id}, ${teamB[0]!.member_id}, ${teamB[1]!.member_id})`;
  await sql`update arena_ranked2_queue set room_id = ${roomId}, seen_at = now() where member_id in (${ids[0]!}, ${ids[1]!}, ${ids[2]!}, ${ids[3]!})`;
  return roomId;
}

async function pollOf(meId: number): Promise<RankedPoll> {
  const sql = await getSql();
  await sweepQueue();
  await sql`update arena_ranked2_queue set seen_at = now() where member_id = ${meId}`;
  let row = (await sql<{ room_id: number | null; waited: number }>`select room_id, extract(epoch from (now() - joined_at))::float8 as waited from arena_ranked2_queue where member_id = ${meId}`)[0];
  if (!row) return { state: "idle", roomId: null, waited: 0, waiting: 0 };
  if (row.room_id === null) {
    const made = await tryMatch(meId);
    if (made !== null) row = { room_id: made, waited: row.waited };
  }
  const waiting = (await sql<{ c: number }>`select count(*)::int as c from arena_ranked2_queue where room_id is null`)[0]?.c ?? 0;
  if (row.room_id !== null && row.room_id > 0) return { state: "matched", roomId: row.room_id, waited: Math.round(row.waited), waiting };
  return { state: "searching", roomId: null, waited: Math.round(row.waited), waiting };
}

export const ranked2Find = createServerFn({ method: "POST" })
  .validator(z.object({ pick: pickSchema }))
  .handler(async ({ data }): Promise<RankedPoll> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    await sweepQueue();
    const existing = await sql<{ room_id: number | null; live: boolean }>`select q.room_id, exists (select 1 from arena_ranked2_match x where x.room_id = q.room_id and x.done = false) as live from arena_ranked2_queue q where q.member_id = ${me.id}`;
    if (!existing[0] || (existing[0].room_id !== null && (existing[0].room_id <= 0 || !existing[0].live))) {
      const rating = await myRating(me.id);
      const p = cleanPick(data.pick);
      await sql`delete from arena_ranked2_queue where member_id = ${me.id}`;
      await sql`insert into arena_ranked2_queue (member_id, rating, species, gimmick, mega, tera, moves) values (${me.id}, ${rating}, ${p.species}, ${p.gimmick}, ${p.mega}, ${p.tera}, ${p.moves.join(",")})`;
    }
    return pollOf(me.id);
  });

export const ranked2Poll = createServerFn({ method: "GET" }).handler(async (): Promise<RankedPoll> => {
  const me = await requireMember();
  await ensure();
  return pollOf(me.id);
});

export const ranked2Cancel = createServerFn({ method: "POST" }).handler(async () => {
  const me = await requireMember();
  await ensure();
  const sql = await getSql();
  await sql`delete from arena_ranked2_queue where member_id = ${me.id} and (room_id is null or room_id <= 0)`;
  return { ok: true };
});

export const ranked2Done = createServerFn({ method: "POST" }).handler(async () => {
  const me = await requireMember();
  await ensure();
  const sql = await getSql();
  await sql`delete from arena_ranked2_queue where member_id = ${me.id}`;
  return { ok: true };
});

export const ranked2Board = createServerFn({ method: "GET" }).handler(async (): Promise<RankedBoard> => {
  const me = await requireMember();
  await ensure();
  const sql = await getSql();
  await myRating(me.id);
  const mine = (await sql<{ rating: number; wins: number; losses: number; streak: number }>`select rating, wins, losses, streak from arena_ranked2 where member_id = ${me.id}`)[0]!;
  const rank = (await sql<{ c: number }>`select count(*)::int + 1 as c from arena_ranked2 where (wins + losses) > 0 and rating > ${mine.rating}`)[0]?.c ?? 1;
  const top = await sql<{ name: string; rating: number; wins: number; losses: number }>`
    select m.display_name as name, r.rating, r.wins, r.losses from arena_ranked2 r join members m on m.id = r.member_id
    where r.wins + r.losses > 0 order by r.rating desc, r.wins desc limit 10`;
  return { me: { ...mine, rank, played: mine.wins + mine.losses }, top };
});

/**
 * One client says whether its side won the match in `roomId`. The result stands when three of the four members agree, or when
 * everybody who is still in the room has voted the same way (and at least two did). A split vote changes no rating.
 */
export const ranked2Report = createServerFn({ method: "POST" })
  .validator(z.object({ roomId: z.number().int(), won: z.boolean() }))
  .handler(async ({ data }): Promise<RankedResult> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    const m = (await sql<{ a1: number; a2: number; b1: number; b2: number; done: boolean; winner: number | null; gain: number | null }>`select a1, a2, b1, b2, done, winner, gain from arena_ranked2_match where room_id = ${data.roomId}`)[0];
    if (!m) return null;
    const teamOf = (id: number) => (id === m.a1 || id === m.a2 ? 0 : id === m.b1 || id === m.b2 ? 1 : -1);
    const myTeam = teamOf(me.id);
    if (myTeam < 0) return null;
    if (m.done) {
      if (m.winner === null) return { applied: false, delta: 0, rating: await myRating(me.id) };
      return { applied: true, delta: myTeam === m.winner ? (m.gain ?? 0) : -(m.gain ?? 0), rating: await myRating(me.id) };
    }
    const claim = data.won ? myTeam : 1 - myTeam;
    await sql`insert into arena_ranked2_vote (room_id, member_id, team) values (${data.roomId}, ${me.id}, ${claim}) on conflict (room_id, member_id) do update set team = excluded.team`;
    const votes = await sql<{ member_id: number; team: number }>`select member_id, team from arena_ranked2_vote where room_id = ${data.roomId}`;
    const n0 = votes.filter((v) => v.team === 0).length;
    const n1 = votes.filter((v) => v.team === 1).length;
    let winner: number | null = null;
    if (n0 >= 3) winner = 0;
    else if (n1 >= 3) winner = 1;
    else if (votes.length >= 4) {
      await sql`update arena_ranked2_match set done = true where room_id = ${data.roomId}`; // a 2-2 split: nobody's rating moves
      return { applied: false, delta: 0, rating: await myRating(me.id) };
    } else {
      // the others may have left: if everybody still in the room has voted the same way, that stands
      const here = await sql<{ member_id: number }>`select member_id from arena_room_players where room_id = ${data.roomId} and seen_at > now() - interval '20 seconds'`;
      const voted = new Set(votes.map((v) => v.member_id));
      if (votes.length >= 2 && (n0 === 0 || n1 === 0) && here.every((h) => voted.has(h.member_id))) winner = n0 > 0 ? 0 : 1;
    }
    if (winner === null) return { applied: false, delta: 0, rating: await myRating(me.id) };
    const got = await sql<{ room_id: number }>`update arena_ranked2_match set done = true, winner = ${winner} where room_id = ${data.roomId} and done = false returning room_id`;
    if (!got.length) return null;
    const winners = winner === 0 ? [m.a1, m.a2] : [m.b1, m.b2];
    const losers = winner === 0 ? [m.b1, m.b2] : [m.a1, m.a2];
    const avg = async (ids: number[]) => (await Promise.all(ids.map(myRating))).reduce((a, b) => a + b, 0) / ids.length;
    const rw = await avg(winners);
    const rl = await avg(losers);
    const exp = 1 / (1 + Math.pow(10, (rl - rw) / 400));
    const gain = Math.max(1, Math.round(K * (1 - exp)));
    await sql`update arena_ranked2_match set gain = ${gain} where room_id = ${data.roomId}`;
    for (const id of winners) await sql`update arena_ranked2 set rating = ${ratingOf((await myRating(id)) + gain)}, wins = wins + 1, streak = case when streak > 0 then streak + 1 else 1 end, updated_at = now() where member_id = ${id}`;
    for (const id of losers) await sql`update arena_ranked2 set rating = ${ratingOf((await myRating(id)) - gain)}, losses = losses + 1, streak = case when streak < 0 then streak - 1 else -1 end, updated_at = now() where member_id = ${id}`;
    const now = await myRating(me.id);
    return { applied: true, delta: myTeam === winner ? gain : -gain, rating: now };
  });
