import { PERKS, ROSTER, TERA_TYPES, gimmicksFor, speciesOf } from "./arena-data";
import { ARENAS, type GymSpec, type QuickPick, type State } from "./arena-engine";
import { applyPerk } from "./arena-engine";
import { REWARDS, applyRun, newRun, takeReward, type EliteRun, type RewardId } from "./arena-elite";

/**
 * Solo Draft Run: build a team of three by picking one of three random Pokémon, three times. Then fight up to eight random
 * opponents in a row, each tougher than the last. HP carries over (a fainted Pokémon stays down); after each win pick one of three
 * rewards: a perk for the whole team, a potion or a revive. No two runs are alike.
 */
export const DRAFT_FIGHTS = 8;

export type DraftRun = EliteRun & { perks: string[] };

/** Three different Pokémon to choose from. */
export function draftChoices(taken: string[]): string[] {
  const pool = ROSTER.filter((x) => !x.unlock && !taken.includes(x.id));
  const out: string[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!.id);
  return out;
}

export function newDraftRun(team: string[]): DraftRun {
  const picks: QuickPick[] = team.map((id) => {
    const k = gimmicksFor(id);
    const sp = speciesOf(id);
    return { species: id, gimmick: k[Math.floor(Math.random() * k.length)]!, tera: sp.types[0] && TERA_TYPES.includes(sp.types[0]) ? sp.types[0] : undefined };
  });
  return { ...newRun(picks), perks: [] };
}

/** Fight number n (0-based): three random opponents, tougher each time. */
export function draftFoes(n: number): GymSpec {
  const pool = ROSTER.filter((x) => !x.unlock);
  const team = [0, 1, 2].map(() => {
    const sp = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!;
    const k = gimmicksFor(sp.id);
    return { species: sp.id, gimmick: k[Math.floor(Math.random() * k.length)]! };
  });
  return { arena: ARENAS[Math.floor(Math.random() * ARENAS.length)]!, scale: { hp: 0.9 + 0.12 * n, dmg: 0.82 + 0.08 * n, cd: Math.max(0.8, 1 - 0.03 * n) }, team };
}

/** Three rewards: perks, a potion, and a revive when somebody has fainted. */
export function draftRewards(run: DraftRun): string[] {
  const pool: string[] = PERKS.map((p) => p.id).filter((id) => !run.perks.includes(id) && id !== "heal");
  pool.push("potion");
  if (run.carry.some((c) => c <= 0)) pool.push("revive", "revive");
  const out: string[] = [];
  while (out.length < 3 && pool.length) {
    const id = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

export function takeDraftReward(run: DraftRun, id: string) {
  if (REWARDS.some((r) => r.id === id)) takeReward(run, id as RewardId);
  else run.perks.push(id);
}

/** The run's perks, boosts and carried HP, put on a freshly made game's squad. */
export function applyDraft(S: State, run: DraftRun) {
  for (const f of S.squads?.[0] ?? []) for (const id of run.perks) applyPerk(S, f, id);
  applyRun(S, run);
}

const KEY = "arena-draft-v1";
export type DraftRecord = { clears: number; best: number };
export function loadDraft(): DraftRecord {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<DraftRecord>;
    return { clears: Number(v.clears) || 0, best: Number(v.best) || 0 };
  } catch {
    return { clears: 0, best: 0 };
  }
}
export function saveDraft(r: DraftRecord) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    /* storage unavailable */
  }
}
