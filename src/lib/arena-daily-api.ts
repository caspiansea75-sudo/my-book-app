import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { requireMember } from "@/lib/members-core";

/**
 * Daily Challenge scoreboard: the best result of every member for one day (more Pokémon left first, then the faster time).
 * The fight runs on the player's own device, so the result is taken on trust, within sane limits. The table is created here
 * the first time it is needed, so no separate migration is required.
 */
let ready: Promise<void> | null = null;
async function ensure(): Promise<void> {
  ready ??= (async () => {
    const sql = await getSql();
    await sql`create table if not exists arena_daily_scores (day text not null, member_id integer not null, left_n integer not null, time_s integer not null, updated_at timestamptz not null default now(), primary key (day, member_id))`;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

export type DailyRow = { memberId: number; name: string; left: number; time: number; you: boolean };
export type DailyBoard = { day: string; top: DailyRow[]; mine: (DailyRow & { rank: number }) | null; total: number };

const DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const utcDay = (off = 0) => new Date(Date.now() + off * 86400000).toISOString().slice(0, 10);

async function board(day: string, meId: number): Promise<DailyBoard> {
  await ensure();
  const sql = await getSql();
  const rows = await sql<{ member_id: number; name: string; left_n: number; time_s: number }>`
    select s.member_id, m.display_name as name, s.left_n, s.time_s from arena_daily_scores s join members m on m.id = s.member_id
    where s.day = ${day} order by s.left_n desc, s.time_s asc, s.updated_at asc limit 200`;
  const all: DailyRow[] = rows.map((r) => ({ memberId: r.member_id, name: r.name, left: r.left_n, time: r.time_s, you: r.member_id === meId }));
  const i = all.findIndex((r) => r.you);
  return { day, top: all.slice(0, 10), mine: i >= 0 ? { ...all[i]!, rank: i + 1 } : null, total: all.length };
}

export const dailyBoardGet = createServerFn({ method: "GET" })
  .validator(z.object({ day: DAY }))
  .handler(async ({ data }): Promise<DailyBoard> => {
    const me = await requireMember();
    return board(data.day, me.id);
  });

export const dailySubmit = createServerFn({ method: "POST" })
  .validator(z.object({ day: DAY, left: z.number().int(), time: z.number().int() }))
  .handler(async ({ data }): Promise<DailyBoard> => {
    const me = await requireMember();
    // only today's (or, around midnight, yesterday's) challenge, and only believable results
    if (data.day !== utcDay() && data.day !== utcDay(-1)) throw new Error("This challenge is over");
    if (data.left < 1 || data.left > 3 || data.time < 3 || data.time > 900) throw new Error("Invalid result");
    await ensure();
    const sql = await getSql();
    await sql`
      insert into arena_daily_scores (day, member_id, left_n, time_s) values (${data.day}, ${me.id}, ${data.left}, ${data.time})
      on conflict (day, member_id) do update set left_n = excluded.left_n, time_s = excluded.time_s, updated_at = now()
      where excluded.left_n > arena_daily_scores.left_n or (excluded.left_n = arena_daily_scores.left_n and excluded.time_s < arena_daily_scores.time_s)`;
    if (Math.random() < 0.05) await sql`delete from arena_daily_scores where day < ${utcDay(-14)}`;
    return board(data.day, me.id);
  });
