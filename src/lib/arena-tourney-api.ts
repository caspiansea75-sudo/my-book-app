import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { requireMember } from "@/lib/members-core";
import { ROSTER, TERA_TYPES, cleanMoves, gimmicksFor } from "@/lib/pokemon/arena-data";
import type { RankedResult } from "@/lib/arena-ranked-api";

/**
 * Arena Brawl tournaments: 3 to 8 members in a single-elimination bracket. Every match is a normal 1v1 Quick Battle room that the
 * server opens for the two members (exactly like a ranked match), both clients walk into it, and when it ends each one reports who
 * won. The winner moves on; when a round is finished the server opens the next round's rooms; the last winner is the champion.
 * Members who do not show up lose by forfeit. A bracket with a missing seat gives the best seeds a bye.
 *
 * The tables are created here the first time they are needed (create table if not exists), so no separate migration is required,
 * and nothing in the existing arena tables changes.
 */

export type TourneyPlayer = { memberId: number; name: string; avatarUrl: string | null; host: boolean; out: boolean; seed: number };
export type TourneyMatch = { round: number; idx: number; a: number | null; b: number | null; winner: number | null; roomId: number | null };
export type TourneyView = {
  id: number;
  hostId: number;
  /** bracket size: 4 or 8 */
  size: number;
  status: "open" | "running" | "done";
  round: number;
  rounds: number;
  champion: number | null;
  players: TourneyPlayer[];
  matches: TourneyMatch[];
  you: number;
  /** the room of your match that is ready to fight right now */
  myRoom: number | null;
};
export type TourneyListItem = { id: number; host: string; size: number; count: number; names: string[] };
export type TourneyLobby = { open: TourneyListItem[]; mine: number | null };

/** A member who has not pinged for this long has left an open tournament. */
const SEAT_TTL_S = 35;
/** A player who is not in the match room after this long (and whose rival is) loses by forfeit. */
const FORFEIT_S = 90;

let ready: Promise<void> | null = null;
async function ensure(): Promise<void> {
  ready ??= (async () => {
    const sql = await getSql();
    await sql`create table if not exists arena_tourney (id serial primary key, host_id integer not null, size integer not null, status text not null default 'open', round integer not null default 0, champion integer, updated_at timestamptz not null default now())`;
    await sql`create table if not exists arena_tourney_p (tourney_id integer not null, member_id integer not null, species text not null, gimmick text not null, mega text not null default '', tera text not null default '', moves text not null default '', seed integer not null default 0, out boolean not null default false, joined_at timestamptz not null default now(), seen_at timestamptz not null default now(), primary key (tourney_id, member_id))`;
    await sql`create table if not exists arena_tourney_m (tourney_id integer not null, round integer not null, idx integer not null, a_id integer, b_id integer, a_vote integer, b_vote integer, winner integer, room_id integer, started_at timestamptz, primary key (tourney_id, round, idx))`;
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

const roundsOf = (size: number) => (size >= 8 ? 3 : 2);

async function sweep() {
  const sql = await getSql();
  await sql`delete from arena_tourney_p p using arena_tourney t where t.id = p.tourney_id and t.status = 'open' and p.seen_at < now() - make_interval(secs => ${SEAT_TTL_S})`;
  await sql`delete from arena_tourney t where t.status = 'open' and not exists (select 1 from arena_tourney_p p where p.tourney_id = t.id and p.member_id = t.host_id)`;
  await sql`delete from arena_tourney where updated_at < now() - interval '6 hours'`;
  await sql`delete from arena_tourney_p p where not exists (select 1 from arena_tourney t where t.id = p.tourney_id)`;
  await sql`delete from arena_tourney_m m where not exists (select 1 from arena_tourney t where t.id = m.tourney_id)`;
}

type TRow = { id: number; host_id: number; size: number; status: "open" | "running" | "done"; round: number; champion: number | null };
async function rowOf(id: number): Promise<TRow> {
  const sql = await getSql();
  const r = await sql<TRow>`select id, host_id, size, status, round, champion from arena_tourney where id = ${id}`;
  if (!r[0]) throw new Error("এই টুর্নামেন্টটি আর নেই / This tournament is gone");
  return r[0];
}

async function viewOf(t: TRow, meId: number): Promise<TourneyView> {
  const sql = await getSql();
  const ps = await sql<{ member_id: number; seed: number; out: boolean; display_name: string; avatar_id: number | null }>`
    select p.member_id, p.seed, p.out, m.display_name, m.avatar_id from arena_tourney_p p join members m on m.id = p.member_id
    where p.tourney_id = ${t.id} order by p.seed, p.joined_at`;
  const ms = await sql<{ round: number; idx: number; a_id: number | null; b_id: number | null; winner: number | null; room_id: number | null }>`
    select round, idx, a_id, b_id, winner, room_id from arena_tourney_m where tourney_id = ${t.id} order by round, idx`;
  const mine = ms.find((m) => m.winner === null && m.room_id !== null && (m.a_id === meId || m.b_id === meId));
  return {
    id: t.id,
    hostId: t.host_id,
    size: t.size,
    status: t.status,
    round: t.round,
    rounds: roundsOf(t.size),
    champion: t.champion,
    you: meId,
    myRoom: mine?.room_id ?? null,
    players: ps.map((p) => ({ memberId: p.member_id, name: p.display_name, avatarUrl: p.avatar_id ? `/api/chat-image/${p.avatar_id}` : null, host: p.member_id === t.host_id, out: p.out, seed: p.seed })),
    matches: ms.map((m) => ({ round: m.round, idx: m.idx, a: m.a_id, b: m.b_id, winner: m.winner, roomId: m.room_id })),
  };
}

/** Opens the match room for two members (the same kind of room a ranked match uses, with the fight already started). */
async function openRoom(tid: number, round: number, idx: number, a: number, b: number) {
  const sql = await getSql();
  await sql`delete from arena_room_players where member_id in (${a}, ${b})`;
  await sql`delete from arena_rooms where host_id in (${a}, ${b})`;
  const made = await sql<{ id: number }>`insert into arena_rooms (host_id, max_players, mode, rounds, status) values (${a}, 2, 'quick', 1, 'playing') returning id`;
  const roomId = made[0]!.id;
  const ps = await sql<{ member_id: number; species: string; gimmick: string; mega: string; tera: string; moves: string }>`select member_id, species, gimmick, mega, tera, moves from arena_tourney_p where tourney_id = ${tid} and member_id in (${a}, ${b})`;
  for (const p of ps) {
    await sql`insert into arena_room_players (room_id, member_id, species, gimmick, mega, tera, moves) values (${roomId}, ${p.member_id}, ${p.species}, ${p.gimmick}, ${p.mega}, ${p.tera}, ${p.moves})`;
  }
  await sql`update arena_tourney_m set room_id = ${roomId}, started_at = now() where tourney_id = ${tid} and round = ${round} and idx = ${idx} and room_id is null`;
}

/** Moves the bracket on: opens the rooms of the current round and, when a round is finished, builds the next one (or crowns the champion). */
async function advance(tid: number) {
  const sql = await getSql();
  for (let guard = 0; guard < 6; guard++) {
    const t = await rowOf(tid).catch(() => null);
    if (!t || t.status !== "running") return;
    const ms = await sql<{ round: number; idx: number; a_id: number | null; b_id: number | null; winner: number | null; room_id: number | null }>`select round, idx, a_id, b_id, winner, room_id from arena_tourney_m where tourney_id = ${tid} and round = ${t.round} order by idx`;
    if (ms.some((m) => m.winner === null)) {
      for (const m of ms) if (m.winner === null && m.room_id === null && m.a_id !== null && m.b_id !== null) await openRoom(tid, m.round, m.idx, m.a_id, m.b_id);
      await sql`update arena_tourney set updated_at = now() where id = ${tid}`;
      return;
    }
    if (t.round >= roundsOf(t.size) - 1) {
      await sql`update arena_tourney set status = 'done', champion = ${ms[0]!.winner}, updated_at = now() where id = ${tid}`;
      return;
    }
    for (let k = 0; k < ms.length / 2; k++) {
      await sql`insert into arena_tourney_m (tourney_id, round, idx, a_id, b_id) values (${tid}, ${t.round + 1}, ${k}, ${ms[2 * k]!.winner}, ${ms[2 * k + 1]!.winner}) on conflict do nothing`;
    }
    await sql`update arena_tourney set round = ${t.round + 1}, updated_at = now() where id = ${tid}`;
  }
}

/** Writes a match result (once) and moves the bracket on. */
async function settle(tid: number, round: number, idx: number, winner: number) {
  const sql = await getSql();
  const got = await sql<{ a_id: number; b_id: number }>`update arena_tourney_m set winner = ${winner} where tourney_id = ${tid} and round = ${round} and idx = ${idx} and winner is null and (a_id = ${winner} or b_id = ${winner}) returning a_id, b_id`;
  if (!got[0]) return;
  const loser = got[0].a_id === winner ? got[0].b_id : got[0].a_id;
  await sql`update arena_tourney_p set out = true where tourney_id = ${tid} and member_id = ${loser}`;
  await advance(tid);
}

/** A member who is not in the match room any more, while the rival still is, loses the match. */
async function forfeits(tid: number) {
  const sql = await getSql();
  const live = await sql<{ round: number; idx: number; a_id: number; b_id: number; room_id: number; age: number }>`
    select round, idx, a_id, b_id, room_id, extract(epoch from (now() - started_at))::float8 as age from arena_tourney_m
    where tourney_id = ${tid} and winner is null and room_id is not null and a_id is not null and b_id is not null and started_at < now() - make_interval(secs => ${FORFEIT_S})`;
  for (const m of live) {
    const here = await sql<{ member_id: number }>`select member_id from arena_room_players where room_id = ${m.room_id} and seen_at > now() - interval '30 seconds'`;
    const a = here.some((x) => x.member_id === m.a_id);
    const b = here.some((x) => x.member_id === m.b_id);
    if (a && !b) await settle(tid, m.round, m.idx, m.a_id);
    else if (b && !a) await settle(tid, m.round, m.idx, m.b_id);
    else if (!a && !b && m.age > 300) await settle(tid, m.round, m.idx, m.a_id);
  }
}

export const tourneyLobby = createServerFn({ method: "GET" }).handler(async (): Promise<TourneyLobby> => {
  const me = await requireMember();
  await ensure();
  await sweep();
  const sql = await getSql();
  const rows = await sql<{ id: number; size: number; host: string; names: string[] | string | null }>`
    select t.id, t.size, h.display_name as host,
      (select array_agg(m.display_name order by p.joined_at) from arena_tourney_p p join members m on m.id = p.member_id where p.tourney_id = t.id) as names
    from arena_tourney t join members h on h.id = t.host_id where t.status = 'open' order by t.updated_at desc limit 20`;
  const listOf = (v: string[] | string | null): string[] => (Array.isArray(v) ? v : typeof v === "string" ? v.replace(/^\{|\}$/g, "").split(",").map((x) => x.replace(/^"|"$/g, "")).filter(Boolean) : []);
  const mine = await sql<{ tourney_id: number }>`
    select p.tourney_id from arena_tourney_p p join arena_tourney t on t.id = p.tourney_id
    where p.member_id = ${me.id} and p.out = false and t.status in ('open', 'running') order by t.updated_at desc limit 1`;
  return { open: rows.map((r) => ({ id: r.id, host: r.host, size: r.size, count: listOf(r.names).length, names: listOf(r.names) })), mine: mine[0]?.tourney_id ?? null };
});

async function joinRow(tid: number, meId: number, pick: z.infer<typeof pickSchema>) {
  const sql = await getSql();
  const p = cleanPick(pick);
  await sql`insert into arena_tourney_p (tourney_id, member_id, species, gimmick, mega, tera, moves) values (${tid}, ${meId}, ${p.species}, ${p.gimmick}, ${p.mega}, ${p.tera}, ${p.moves.join(",")})
    on conflict (tourney_id, member_id) do update set species = excluded.species, gimmick = excluded.gimmick, mega = excluded.mega, tera = excluded.tera, moves = excluded.moves, seen_at = now()`;
}

export const tourneyCreate = createServerFn({ method: "POST" })
  .validator(z.object({ size: z.number().int().min(4).max(8), pick: pickSchema }))
  .handler(async ({ data }): Promise<TourneyView> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    await sweep();
    // you can only be in one open tournament
    await sql`delete from arena_tourney_p p using arena_tourney t where t.id = p.tourney_id and t.status = 'open' and p.member_id = ${me.id}`;
    await sql`delete from arena_tourney where status = 'open' and host_id = ${me.id}`;
    const made = await sql<{ id: number }>`insert into arena_tourney (host_id, size) values (${me.id}, ${data.size >= 8 ? 8 : 4}) returning id`;
    await joinRow(made[0]!.id, me.id, data.pick);
    return viewOf(await rowOf(made[0]!.id), me.id);
  });

export const tourneyJoin = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int(), pick: pickSchema }))
  .handler(async ({ data }): Promise<TourneyView> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    const t = await rowOf(data.id);
    if (t.status !== "open") throw new Error("এই টুর্নামেন্ট শুরু হয়ে গেছে / This tournament has already started");
    const n = (await sql<{ c: number }>`select count(*)::int as c from arena_tourney_p where tourney_id = ${t.id} and member_id <> ${me.id}`)[0]?.c ?? 0;
    if (n >= t.size) throw new Error("টুর্নামেন্ট ভরে গেছে / This tournament is full");
    await sql`delete from arena_tourney_p p using arena_tourney t where t.id = p.tourney_id and t.status = 'open' and p.member_id = ${me.id} and p.tourney_id <> ${t.id}`;
    await joinRow(t.id, me.id, data.pick);
    return viewOf(t, me.id);
  });

export const tourneyLeave = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    const t = await rowOf(data.id).catch(() => null);
    if (!t) return { ok: true };
    if (t.status === "open") {
      await sql`delete from arena_tourney_p where tourney_id = ${t.id} and member_id = ${me.id}`;
      if (t.host_id === me.id) await sql`delete from arena_tourney where id = ${t.id}`;
    } else if (t.status === "running") {
      // leaving a running tournament forfeits the match you are in
      const m = (await sql<{ round: number; idx: number; a_id: number | null; b_id: number | null }>`select round, idx, a_id, b_id from arena_tourney_m where tourney_id = ${t.id} and winner is null and a_id is not null and b_id is not null and (a_id = ${me.id} or b_id = ${me.id}) limit 1`)[0];
      if (m) await settle(t.id, m.round, m.idx, m.a_id === me.id ? m.b_id! : m.a_id!);
      await sql`update arena_tourney_p set out = true where tourney_id = ${t.id} and member_id = ${me.id}`;
    }
    return { ok: true };
  });

/** Polled every second or two by everybody in the tournament: it is also the "I am still here" ping. */
export const tourneyGet = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }): Promise<TourneyView | null> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    await sql`update arena_tourney_p set seen_at = now() where tourney_id = ${data.id} and member_id = ${me.id}`;
    await sweep();
    const t = await rowOf(data.id).catch(() => null);
    if (!t) return null;
    if (t.status === "running") {
      await forfeits(t.id);
      await advance(t.id);
    }
    const v = await viewOf(await rowOf(data.id), me.id);
    return v.players.some((p) => p.memberId === me.id) ? v : null;
  });

/** The host starts the bracket: 3 to 8 members, random seeds, the best seeds get a bye when seats are empty. */
export const tourneyStart = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }): Promise<TourneyView> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    const t = await rowOf(data.id);
    if (t.host_id !== me.id) throw new Error("শুধু হোস্ট শুরু করতে পারে / Only the host can start");
    if (t.status !== "open") return viewOf(t, me.id);
    const ps = await sql<{ member_id: number }>`select member_id from arena_tourney_p where tourney_id = ${t.id} and seen_at > now() - make_interval(secs => ${SEAT_TTL_S})`;
    if (ps.length < 3) throw new Error("কমপক্ষে ৩ জন লাগবে / At least 3 players are needed");
    const size = ps.length <= 4 ? 4 : 8;
    const order = ps.map((p) => p.member_id).sort(() => Math.random() - 0.5);
    const claimed = await sql<{ id: number }>`update arena_tourney set status = 'running', size = ${size}, round = 0, updated_at = now() where id = ${t.id} and status = 'open' returning id`;
    if (!claimed.length) return viewOf(await rowOf(t.id), me.id);
    // members whose seat went stale before the start are not in the bracket
    const all = await sql<{ member_id: number }>`select member_id from arena_tourney_p where tourney_id = ${t.id}`;
    for (const p of all) if (!order.includes(p.member_id)) await sql`delete from arena_tourney_p where tourney_id = ${t.id} and member_id = ${p.member_id}`;
    for (let i = 0; i < order.length; i++) await sql`update arena_tourney_p set seed = ${i} where tourney_id = ${t.id} and member_id = ${order[i]!}`;
    for (let k = 0; k < size / 2; k++) {
      const a = order[k] ?? null;
      const b = order[size - 1 - k] ?? null;
      // seed 1 meets the last seed; an empty seat is a bye
      await sql`insert into arena_tourney_m (tourney_id, round, idx, a_id, b_id, winner) values (${t.id}, 0, ${k}, ${a}, ${b}, ${b === null ? a : null})`;
    }
    await advance(t.id);
    return viewOf(await rowOf(t.id), me.id);
  });

/**
 * One client says who won the match in `roomId`. The match is settled when both players agree; when the other player has already
 * left the room, one report is enough. If the two reports disagree, the better seed moves on (a cheater gains nothing by lying).
 */
export const tourneyReport = createServerFn({ method: "POST" })
  .validator(z.object({ roomId: z.number().int(), won: z.boolean() }))
  .handler(async ({ data }): Promise<RankedResult> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    const rows = await sql<{ tourney_id: number; round: number; idx: number; a_id: number; b_id: number; a_vote: number | null; b_vote: number | null; winner: number | null }>`
      select tourney_id, round, idx, a_id, b_id, a_vote, b_vote, winner from arena_tourney_m where room_id = ${data.roomId} limit 1`;
    const m = rows[0];
    if (!m || (m.a_id !== me.id && m.b_id !== me.id)) return null;
    if (m.winner !== null) return { applied: true, delta: 0, rating: 0 };
    const iAmA = m.a_id === me.id;
    const other = iAmA ? m.b_id : m.a_id;
    const vote = data.won ? me.id : other;
    if (iAmA) await sql`update arena_tourney_m set a_vote = ${vote} where room_id = ${data.roomId} and winner is null`;
    else await sql`update arena_tourney_m set b_vote = ${vote} where room_id = ${data.roomId} and winner is null`;
    const now = (await sql<{ a_vote: number | null; b_vote: number | null }>`select a_vote, b_vote from arena_tourney_m where room_id = ${data.roomId}`)[0]!;
    const theirs = iAmA ? now.b_vote : now.a_vote;
    let winner: number | null = null;
    if (theirs !== null) {
      if (theirs === vote) winner = vote;
      else {
        const seeds = await sql<{ member_id: number; seed: number }>`select member_id, seed from arena_tourney_p where tourney_id = ${m.tourney_id} and member_id in (${m.a_id}, ${m.b_id})`;
        const sa = seeds.find((s) => s.member_id === m.a_id)?.seed ?? 0;
        const sb = seeds.find((s) => s.member_id === m.b_id)?.seed ?? 1;
        winner = sa <= sb ? m.a_id : m.b_id;
      }
    } else {
      const still = await sql<{ n: number }>`select count(*)::int as n from arena_room_players where room_id = ${data.roomId} and member_id = ${other} and seen_at > now() - interval '20 seconds'`;
      if ((still[0]?.n ?? 0) === 0 && data.won) winner = vote;
    }
    if (winner === null) return { applied: false, delta: 0, rating: 0 };
    await settle(m.tourney_id, m.round, m.idx, winner);
    return { applied: true, delta: 0, rating: 0 };
  });
