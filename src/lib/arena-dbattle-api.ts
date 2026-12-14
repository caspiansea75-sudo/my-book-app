import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { requireMember } from "@/lib/members-core";
import { ROSTER } from "@/lib/pokemon/arena-data";

/**
 * Arena Brawl Draft Battle (online 1v1): twelve random Pokémon are put on the table. The two members take turns, ban, ban, then pick
 * in a snake order (A B B A A B) until each has three, and then fight a normal Quick Battle with the squads they drafted. Each turn
 * has a time limit; when it runs out the server picks a random legal Pokémon for the member who was slow.
 *
 * The table is created here the first time it is needed (create table if not exists), so no separate migration is required, and
 * nothing in the existing arena tables changes.
 */

export type DraftView = {
  id: number;
  status: "open" | "drafting" | "fight" | "gone";
  aId: number;
  bId: number | null;
  aName: string;
  bName: string;
  pool: string[];
  bans: string[];
  picksA: string[];
  picksB: string[];
  step: number;
  total: number;
  /** whose turn it is, and what they do */
  turn: "a" | "b" | null;
  action: "ban" | "pick" | null;
  /** seconds left on the current turn */
  left: number;
  you: "a" | "b";
  myRoom: number | null;
};
export type DraftListItem = { id: number; host: string };
export type DraftLobby = { open: DraftListItem[]; mine: number | null };

/** What happens at each step: who acts and whether it is a ban or a pick. */
export const DRAFT_STEPS: { who: "a" | "b"; what: "ban" | "pick" }[] = [
  { who: "a", what: "ban" },
  { who: "b", what: "ban" },
  { who: "a", what: "pick" },
  { who: "b", what: "pick" },
  { who: "b", what: "pick" },
  { who: "a", what: "pick" },
  { who: "a", what: "pick" },
  { who: "b", what: "pick" },
];
const POOL = 12;
const TURN_S = 25;
/** An open challenge, or a member in a draft, that has not pinged for this long is gone. */
const SEAT_TTL_S = 45;

let ready: Promise<void> | null = null;
async function ensure(): Promise<void> {
  ready ??= (async () => {
    const sql = await getSql();
    await sql`create table if not exists arena_dbattle (id serial primary key, a_id integer not null, b_id integer, status text not null default 'open', pool text not null default '', bans text not null default '', picks_a text not null default '', picks_b text not null default '', step integer not null default 0, turn_at timestamptz not null default now(), a_seen timestamptz not null default now(), b_seen timestamptz not null default now(), room_id integer, updated_at timestamptz not null default now())`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

type Row = { id: number; a_id: number; b_id: number | null; status: string; pool: string; bans: string; picks_a: string; picks_b: string; step: number; room_id: number | null; left: number };
const list = (s: string) => (s ? s.split(",") : []);


async function rowOf(id: number): Promise<Row | null> {
  const sql = await getSql();
  const r = await sql<Row>`select id, a_id, b_id, status, pool, bans, picks_a, picks_b, step, room_id, greatest(0, ${TURN_S} - extract(epoch from (now() - turn_at)))::float8 as left from arena_dbattle where id = ${id}`;
  return r[0] ?? null;
}

async function sweep() {
  const sql = await getSql();
  await sql`delete from arena_dbattle where status = 'open' and a_seen < now() - make_interval(secs => ${SEAT_TTL_S})`;
  await sql`delete from arena_dbattle where updated_at < now() - interval '3 hours'`;
}

async function viewOf(r: Row, meId: number): Promise<DraftView> {
  const sql = await getSql();
  const names = await sql<{ id: number; display_name: string }>`select id, display_name from members where id in (${r.a_id}, ${r.b_id ?? r.a_id})`;
  const nm = (id: number | null) => names.find((n) => n.id === id)?.display_name ?? "—";
  const st = r.status === "drafting" ? DRAFT_STEPS[r.step] : undefined;
  return {
    id: r.id,
    status: r.status as DraftView["status"],
    aId: r.a_id,
    bId: r.b_id,
    aName: nm(r.a_id),
    bName: nm(r.b_id),
    pool: list(r.pool),
    bans: list(r.bans),
    picksA: list(r.picks_a),
    picksB: list(r.picks_b),
    step: r.step,
    total: DRAFT_STEPS.length,
    turn: st?.who ?? null,
    action: st?.what ?? null,
    left: Math.ceil(r.left),
    you: r.a_id === meId ? "a" : "b",
    myRoom: r.status === "fight" ? r.room_id : null,
  };
}

/** One draft move for whoever's turn it is. When the last one is made the fight room is opened. */
async function apply(r: Row, species: string) {
  const sql = await getSql();
  const st = DRAFT_STEPS[r.step];
  if (!st || r.status !== "drafting") return;
  const taken = [...list(r.bans), ...list(r.picks_a), ...list(r.picks_b)];
  if (!list(r.pool).includes(species) || taken.includes(species)) return;
  const step = r.step + 1;
  // only the move for this very step counts (two quick requests cannot both land)
  const col = st.what === "ban" ? "bans" : st.who === "a" ? "picks_a" : "picks_b";
  const cur = st.what === "ban" ? r.bans : st.who === "a" ? r.picks_a : r.picks_b;
  const next = cur ? `${cur},${species}` : species;
  let got: { id: number }[];
  if (col === "bans") got = await sql<{ id: number }>`update arena_dbattle set bans = ${next}, step = ${step}, turn_at = now(), updated_at = now() where id = ${r.id} and step = ${r.step} and status = 'drafting' returning id`;
  else if (col === "picks_a") got = await sql<{ id: number }>`update arena_dbattle set picks_a = ${next}, step = ${step}, turn_at = now(), updated_at = now() where id = ${r.id} and step = ${r.step} and status = 'drafting' returning id`;
  else got = await sql<{ id: number }>`update arena_dbattle set picks_b = ${next}, step = ${step}, turn_at = now(), updated_at = now() where id = ${r.id} and step = ${r.step} and status = 'drafting' returning id`;
  if (!got.length || step < DRAFT_STEPS.length) return;
  // drafted: open the match room (the same kind a ranked match uses, with the fight already started)
  const fresh = await rowOf(r.id);
  if (!fresh || !fresh.b_id) return;
  const a = fresh.a_id, b = fresh.b_id;
  await sql`delete from arena_room_players where member_id in (${a}, ${b})`;
  await sql`delete from arena_rooms where host_id in (${a}, ${b})`;
  const made = await sql<{ id: number }>`insert into arena_rooms (host_id, max_players, mode, rounds, status) values (${a}, 2, 'quick', 1, 'playing') returning id`;
  const roomId = made[0]!.id;
  for (const [id, pk] of [[a, list(fresh.picks_a)[0]!], [b, list(fresh.picks_b)[0]!]] as const) {
    await sql`insert into arena_room_players (room_id, member_id, species, gimmick, mega, tera, moves) values (${roomId}, ${id}, ${pk}, 'awaken', '', '', '')`;
  }
  await sql`update arena_dbattle set status = 'fight', room_id = ${roomId}, updated_at = now() where id = ${r.id}`;
}

/** A slow member gets a random legal move. */
async function timeouts(r: Row) {
  if (r.status !== "drafting" || r.left > 0) return;
  const taken = [...list(r.bans), ...list(r.picks_a), ...list(r.picks_b)];
  const free = list(r.pool).filter((x) => !taken.includes(x));
  if (free.length) await apply(r, free[Math.floor(Math.random() * free.length)]!);
}

export const dbattleLobby = createServerFn({ method: "GET" }).handler(async (): Promise<DraftLobby> => {
  const me = await requireMember();
  await ensure();
  await sweep();
  const sql = await getSql();
  const open = await sql<{ id: number; host: string }>`select d.id, m.display_name as host from arena_dbattle d join members m on m.id = d.a_id where d.status = 'open' order by d.updated_at desc limit 20`;
  const mine = await sql<{ id: number }>`select id from arena_dbattle where (a_id = ${me.id} or b_id = ${me.id}) and status in ('open', 'drafting', 'fight') order by updated_at desc limit 1`;
  return { open, mine: mine[0]?.id ?? null };
});

export const dbattleCreate = createServerFn({ method: "POST" }).handler(async (): Promise<DraftView> => {
  const me = await requireMember();
  await ensure();
  const sql = await getSql();
  await sql`delete from arena_dbattle where (a_id = ${me.id} or b_id = ${me.id}) and status in ('open', 'drafting')`;
  const made = await sql<{ id: number }>`insert into arena_dbattle (a_id) values (${me.id}) returning id`;
  return viewOf((await rowOf(made[0]!.id))!, me.id);
});

export const dbattleJoin = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }): Promise<DraftView> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    const r = await rowOf(data.id);
    if (!r || r.status !== "open") throw new Error("এই চ্যালেঞ্জটি আর নেই / This challenge is gone");
    if (r.a_id === me.id) return viewOf(r, me.id);
    await sql`delete from arena_dbattle where (a_id = ${me.id} or b_id = ${me.id}) and status in ('open', 'drafting') and id <> ${r.id}`;
    const pool = ROSTER.filter((x) => !x.unlock).map((x) => x.id).sort(() => Math.random() - 0.5).slice(0, POOL).join(",");
    const got = await sql<{ id: number }>`update arena_dbattle set b_id = ${me.id}, status = 'drafting', pool = ${pool}, step = 0, turn_at = now(), a_seen = now(), b_seen = now(), updated_at = now() where id = ${r.id} and status = 'open' returning id`;
    if (!got.length) throw new Error("এই চ্যালেঞ্জটি আর নেই / This challenge is gone");
    return viewOf((await rowOf(r.id))!, me.id);
  });

export const dbattleLeave = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    await sql`delete from arena_dbattle where id = ${data.id} and (a_id = ${me.id} or b_id = ${me.id})`;
    return { ok: true };
  });

/** Polled every second or so by both members: the "still here" ping, the turn timer and the view. */
export const dbattleGet = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }): Promise<DraftView | null> => {
    const me = await requireMember();
    await ensure();
    const sql = await getSql();
    await sql`update arena_dbattle set a_seen = case when a_id = ${me.id} then now() else a_seen end, b_seen = case when b_id = ${me.id} then now() else b_seen end where id = ${data.id}`;
    await sweep();
    let r = await rowOf(data.id);
    if (!r || (r.a_id !== me.id && r.b_id !== me.id)) return null;
    if (r.status === "drafting") {
      // the other member walked away in the middle of the draft
      const gone = await sql<{ n: number }>`select count(*)::int as n from arena_dbattle where id = ${r.id} and status = 'drafting' and (a_seen < now() - make_interval(secs => ${SEAT_TTL_S}) or b_seen < now() - make_interval(secs => ${SEAT_TTL_S}))`;
      if ((gone[0]?.n ?? 0) > 0) {
        await sql`delete from arena_dbattle where id = ${r.id}`;
        return null;
      }
      await timeouts(r);
      r = (await rowOf(data.id)) ?? r;
    }
    return viewOf(r, me.id);
  });

export const dbattleAct = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int(), species: z.string().max(40) }))
  .handler(async ({ data }): Promise<DraftView | null> => {
    const me = await requireMember();
    await ensure();
    const r = await rowOf(data.id);
    if (!r || (r.a_id !== me.id && r.b_id !== me.id)) return null;
    const st = DRAFT_STEPS[r.step];
    if (r.status === "drafting" && st && ((st.who === "a" && r.a_id === me.id) || (st.who === "b" && r.b_id === me.id))) await apply(r, data.species);
    return viewOf((await rowOf(data.id)) ?? r, me.id);
  });
