import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { requireMember } from "@/lib/members-core";
import { ROSTER, TERA_TYPES, cleanMoves, gimmicksFor } from "@/lib/pokemon/arena-data";

/**
 * Ranked online 1v1 (a Quick Battle 3v3 between two members). Players queue up; the server pairs two with close ratings (the
 * window widens the longer they wait), opens a normal arena room for them with the fight already started, and both clients
 * connect to each other exactly as they do in any room. When it ends each client reports who won; the rating changes only when
 * both reports agree (or one player has left the room for good), so one player cannot hand themselves a win.
 *
 * The tables are created here the first time they are needed (create table if not exists), so no separate migration is required.
 */

export type RankedMe = { rating: number; wins: number; losses: number; streak: number; rank: number; played: number };
export type RankedRow = { name: string; rating: number; wins: number; losses: number };
export type RankedBoard = { me: RankedMe; top: RankedRow[] };
export type RankedPoll = { state: "idle" | "searching" | "matched"; roomId: number | null; waited: number; waiting: number };
export type RankedResult = { applied: boolean; delta: number; rating: number } | null;

const START = 1000;
const K = 32;
/** A queue entry that has not pinged for this long is gone (closed tab). */
const QUEUE_TTL_S = 15;
const ratingOf = (n: number) => Math.max(100, Math.round(n));

let ready: Promise<void> | null = null;
async function ensure(): Promise<void> {
  ready ??= (async () => {
    const sql = await getSql();
    await sql`create table if not exists arena_ranked (member_id integer primary key, rating integer not null default 1000, wins integer not null default 0, losses integer not null default 0, streak integer not null default 0, updated_at timestamptz not null default now())`;
    await sql`create table if not exists arena_ranked_queue (member_id integer primary key, rating integer not null, species text not null, gimmick text not null, mega text not null default '', tera text not null default '', moves text not null default '', joined_at timestamptz not null default now(), seen_at timestamptz not null default now(), room_id integer)`;
    await sql`create table if not exists arena_ranked_match (room_id integer primary key, a_id integer not null, b_id integer not null, a_vote integer, b_vote integer, done boolean not null default false, winner integer, gain integer, created_at timestamptz not null default now())`;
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
  await sql`insert into arena_ranked (member_id) values (${memberId}) on conflict (member_id) do nothing`;
  const r = await sql<{ rating: number }>`select rating from arena_ranked where member_id = ${memberId}`;
  return r[0]?.rating ?? START;
}

async function sweepQueue() {
  const sql = await getSql();
  await sql`delete from arena_ranked_queue where room_id is null and seen_at < now() - make_interval(secs => ${QUEUE_TTL_S})`;
  // a pairing that was never picked up (the other tab closed before it saw the match) is dropped after a while
  await sql`delete from arena_ranked_queue where room_id is not null and seen_at < now() - interval '2 minutes'`;
  await sql`delete from arena_ranked_match where done = false and created_at < now() - interval '3 hours'`;
}

/** The member with the higher id does the pairing, so two players can never pair each other twice. */
async function tryMatch(meId: number): Promise<number | null> {
  const sql = await getSql();
  const mine = await sql<{ rating: number; wait: number; species: string; gimmick: string; mega: string; tera: string; moves: string }>`
    select rating, extract(epoch from (now() - joined_at))::float8 as wait, species, gimmick, mega, tera, moves from arena_ranked_queue where member_id = ${meId} and room_id is null`;
  const m = mine[0];
  if (!m) return null;
  const opp = await sql<{ member_id: number; species: string; gimmick: string; mega: string; tera: string; moves: string }>`
    select member_id, species, gimmick, mega, tera, moves from arena_ranked_queue
    where room_id is null and member_id < ${meId}
      and abs(rating - ${m.rating}) <= 100 + 15 * greatest(extract(epoch from (now() - joined_at))::float8, ${m.wait}::float8)
    order by abs(rating - ${m.rating}), joined_at limit 1`;
  const o = opp[0];
  if (!o) return null;
  // claim both entries in one statement; if somebody else got there first, give back whatever we took
  const claimed = await sql<{ member_id: number }>`update arena_ranked_queue set room_id = -1 where member_id in (${meId}, ${o.member_id}) and room_id is null returning member_id`;
  if (claimed.length < 2) {
    for (const c of claimed) await sql`update arena_ranked_queue set room_id = null where member_id = ${c.member_id} and room_id = -1`;
    return null;
  }
  await sql`delete from arena_room_players where member_id in (${meId}, ${o.member_id})`;
  await sql`delete from arena_rooms where host_id in (${meId}, ${o.member_id})`;
  const made = await sql<{ id: number }>`insert into arena_rooms (host_id, max_players, mode, rounds, status) values (${meId}, 2, 'quick', 1, 'playing') returning id`;
  const roomId = made[0]!.id;
  for (const [id, p] of [[meId, m], [o.member_id, o]] as const) {
    await sql`insert into arena_room_players (room_id, member_id, species, gimmick, mega, tera, moves) values (${roomId}, ${id}, ${p.species}, ${p.gimmick}, ${p.mega}, ${p.tera}, ${p.moves})`;
  }
  await sql`insert into arena_ranked_match (room_id, a_id, b_id) values (${roomId}, ${meId}, ${o.member_id})`;
  await sql`update arena_ranked_queue set room_id = ${roomId}, seen_at = now() where member_id in (${meId}, ${o.member_id})`;
  return roomId;
}

async function pollOf(meId: number): Promise<RankedPoll> {
  const sql = await getSql();
  await sweepQueue();
  await sql`update arena_ranked_queue set seen_at = now() where member_id = ${meId}`;
  let row = (await sql<{ room_id: number | null; waited: number }>`select room_id, extract(epoch from (now() - joined_at))::float8 as waited from arena_ranked_queue where member_id = ${meId}`)[0];
  if (!row) return { state: "idle", roomId: null, waited: 0, waiting: 0 };
  if (row.room_id === null) {
    const made = await tryMatch(meId);
    if (made !== null) row = { room_id: made, waited: row.waited };
  }
  const waiting = (await sql<{ c: number }>`select count(*)::int as c from arena_ranked_queue where room_id is null`)[0]?.c ?? 0;
  if (row.room_id !== null && row.room_id > 0) return { state: "matched", roomId: row.room_id, waited: Math.round(row.waited), waiting };
  return { state: "searching", roomId: null, waited: Math.round(row.waited), waiting };
}

/** Join the queue (or find out you are already in it). Returns the same as a poll. */
export const rankedFind = createServerFn({ method: "POST" })
  .validator(z.object({ pick: pickSchema }))
  .handler(async ({ data }): Promise<RankedPoll> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    await sweepQueue();
    const existing = await sql<{ room_id: number | null; live: boolean }>`
      select q.room_id, exists (select 1 from arena_ranked_match x where x.room_id = q.room_id and x.done = false) as live from arena_ranked_queue q where q.member_id = ${me.id}`;
    // a finished or vanished pairing is stale: start a fresh search
    if (!existing[0] || (existing[0].room_id !== null && (existing[0].room_id <= 0 || !existing[0].live))) {
      const rating = await myRating(me.id);
      const p = cleanPick(data.pick);
      await sql`delete from arena_ranked_queue where member_id = ${me.id}`;
      await sql`insert into arena_ranked_queue (member_id, rating, species, gimmick, mega, tera, moves) values (${me.id}, ${rating}, ${p.species}, ${p.gimmick}, ${p.mega}, ${p.tera}, ${p.moves.join(",")})`;
    }
    return pollOf(me.id);
  });

/** Called every second or two while searching; it is also the "still here" ping. */
export const rankedPoll = createServerFn({ method: "GET" }).handler(async (): Promise<RankedPoll> => {
  const me = await requireMember();
  await ensure();
  return pollOf(me.id);
});

export const rankedCancel = createServerFn({ method: "POST" }).handler(async () => {
  const me = await requireMember();
  await ensure();
  const sql = await getSql();
  await sql`delete from arena_ranked_queue where member_id = ${me.id} and (room_id is null or room_id <= 0)`;
  return { ok: true };
});

/** The match is over for this player's client: it asks the server to drop its queue entry so the next search is fresh. */
export const rankedDone = createServerFn({ method: "POST" }).handler(async () => {
  const me = await requireMember();
  await ensure();
  const sql = await getSql();
  await sql`delete from arena_ranked_queue where member_id = ${me.id}`;
  return { ok: true };
});

export const rankedBoard = createServerFn({ method: "GET" }).handler(async (): Promise<RankedBoard> => {
  const me = await requireMember();
  await ensure();
  const sql = await getSql();
  await myRating(me.id);
  const mine = (await sql<{ rating: number; wins: number; losses: number; streak: number }>`select rating, wins, losses, streak from arena_ranked where member_id = ${me.id}`)[0]!;
  const rank = (await sql<{ c: number }>`select count(*)::int + 1 as c from arena_ranked where (wins + losses) > 0 and rating > ${mine.rating}`)[0]?.c ?? 1;
  const top = await sql<RankedRow>`
    select m.display_name as name, r.rating, r.wins, r.losses from arena_ranked r join members m on m.id = r.member_id
    where r.wins + r.losses > 0 order by r.rating desc, r.wins desc limit 10`;
  return { me: { ...mine, rank, played: mine.wins + mine.losses }, top };
});

/**
 * One client says who won the ranked match in `roomId`. The rating moves when both players agree, or when the other player has
 * already left the room (a quit counts as a loss for the one who left, if the one who stayed says they won).
 */
export const rankedReport = createServerFn({ method: "POST" })
  .validator(z.object({ roomId: z.number().int(), won: z.boolean() }))
  .handler(async ({ data }): Promise<RankedResult> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    const rows = await sql<{ a_id: number; b_id: number; a_vote: number | null; b_vote: number | null; done: boolean; winner: number | null; gain: number | null }>`select a_id, b_id, a_vote, b_vote, done, winner, gain from arena_ranked_match where room_id = ${data.roomId}`;
    const m = rows[0];
    if (!m || (m.a_id !== me.id && m.b_id !== me.id)) return null;
    const iAmA = m.a_id === me.id;
    const other = iAmA ? m.b_id : m.a_id;
    if (m.done) {
      // already settled (the other player's report did it): hand this player their result
      if (m.winner === null) return { applied: false, delta: 0, rating: await myRating(me.id) };
      return { applied: true, delta: me.id === m.winner ? (m.gain ?? 0) : -(m.gain ?? 0), rating: await myRating(me.id) };
    }
    const vote = data.won ? me.id : other;
    if (iAmA) await sql`update arena_ranked_match set a_vote = ${vote} where room_id = ${data.roomId} and done = false`;
    else await sql`update arena_ranked_match set b_vote = ${vote} where room_id = ${data.roomId} and done = false`;
    const now = (await sql<{ a_vote: number | null; b_vote: number | null }>`select a_vote, b_vote from arena_ranked_match where room_id = ${data.roomId}`)[0]!;
    const theirs = iAmA ? now.b_vote : now.a_vote;
    let winner: number | null = null;
    if (theirs !== null) {
      if (theirs !== vote) {
        // the two reports disagree: nobody's rating moves
        await sql`update arena_ranked_match set done = true where room_id = ${data.roomId}`;
        return { applied: false, delta: 0, rating: await myRating(me.id) };
      }
      winner = vote;
    } else {
      // the other player's report may never come if they left: if they are no longer in the room, the report stands on its own
      const still = await sql<{ n: number }>`select count(*)::int as n from arena_room_players where room_id = ${data.roomId} and member_id = ${other} and seen_at > now() - interval '20 seconds'`;
      if ((still[0]?.n ?? 0) === 0 && data.won) winner = vote;
    }
    if (winner === null) return { applied: false, delta: 0, rating: await myRating(me.id) };
    const claimed = await sql<{ room_id: number }>`update arena_ranked_match set done = true, winner = ${winner} where room_id = ${data.roomId} and done = false returning room_id`;
    if (!claimed.length) return null;
    const loser = winner === m.a_id ? m.b_id : m.a_id;
    const rw = await myRating(winner);
    const rl = await myRating(loser);
    const exp = 1 / (1 + Math.pow(10, (rl - rw) / 400));
    const gain = Math.max(1, Math.round(K * (1 - exp)));
    const nw = ratingOf(rw + gain), nl = ratingOf(rl - gain);
    await sql`update arena_ranked_match set gain = ${gain} where room_id = ${data.roomId}`;
    await sql`update arena_ranked set rating = ${nw}, wins = wins + 1, streak = case when streak > 0 then streak + 1 else 1 end, updated_at = now() where member_id = ${winner}`;
    await sql`update arena_ranked set rating = ${nl}, losses = losses + 1, streak = case when streak < 0 then streak - 1 else -1 end, updated_at = now() where member_id = ${loser}`;
    return { applied: true, delta: me.id === winner ? nw - rw : nl - rl, rating: me.id === winner ? nw : nl };
  });
