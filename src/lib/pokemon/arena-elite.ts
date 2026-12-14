import type { Fighter, QuickPick, State } from "./arena-engine";
import type { Gym } from "./arena-gyms";

/**
 * Solo Elite Four run: four elite members and then the champion, one fight after another with no way to stop in between.
 * HP carries over from fight to fight (a fainted Pokémon stays down) and after each win you pick one reward: a potion, a revive,
 * or a lasting boost. Losing ends the run; winning all five puts the squad in the Hall of Fame (kept in this browser).
 */
export const ELITE: Gym[] = [
  { id: "e1", name: ["Morgana", "মরগানা"], title: ["Elite 1 · Shadow", "এলিট ১ · ছায়া"], type: "Ghost", badge: "👻", colour: "#705898", arena: "stone", scale: { hp: 1.2, dmg: 1.1, cd: 1.0 },
    team: [{ species: "gengar", gimmick: "mega" }, { species: "toxapex", gimmick: "tera" }, { species: "nidoking", gimmick: "awaken" }],
    line: ["Shadows have patience.", "ছায়ার ধৈর্য অনেক।"] },
  { id: "e2", name: ["Rhea", "রিয়া"], title: ["Elite 2 · Iron Fist", "এলিট ২ · লোহার মুঠি"], type: "Fighting", badge: "🥊", colour: "#c03028", arena: "dirt", scale: { hp: 1.3, dmg: 1.2, cd: 0.95 },
    team: [{ species: "lucario", gimmick: "awaken" }, { species: "metagross", gimmick: "tera" }, { species: "tyranitar", gimmick: "mega" }],
    line: ["Hit me. Go on. I dare you.", "মারো দেখি। সাহস থাকলে।"] },
  { id: "e3", name: ["Aria", "আরিয়া"], title: ["Elite 3 · Deep Freeze", "এলিট ৩ · গভীর শীত"], type: "Ice", badge: "🧊", colour: "#98d8d8", arena: "glacier", scale: { hp: 1.4, dmg: 1.3, cd: 0.9 },
    team: [{ species: "glaceon", gimmick: "tera" }, { species: "mamoswine", gimmick: "dynamax" }, { species: "gyarados", gimmick: "mega" }],
    line: ["Everything slows down in my cold.", "আমার ঠান্ডায় সবই ধীর হয়ে যায়।"] },
  { id: "e4", name: ["Drax", "ড্র্যাক্স"], title: ["Elite 4 · Dragon Fire", "এলিট ৪ · ড্রাগন আগুন"], type: "Dragon", badge: "🐲", colour: "#f08030", arena: "lava", scale: { hp: 1.5, dmg: 1.4, cd: 0.85 },
    team: [{ species: "charizard", gimmick: "mega" }, { species: "dragonite", gimmick: "dynamax" }, { species: "salamence", gimmick: "mega" }],
    line: ["The last door before the throne.", "সিংহাসনের আগের শেষ দরজা।"] },
  { id: "champ", name: ["Aurelio", "আউরেলিও"], title: ["The Champion", "চ্যাম্পিয়ন"], type: "Mixed", badge: "👑", colour: "#e8c050", arena: "crystal", scale: { hp: 1.7, dmg: 1.5, cd: 0.8 },
    team: [{ species: "garchomp", gimmick: "mega" }, { species: "dragapult", gimmick: "dynamax" }, { species: "infernape", gimmick: "tera" }],
    line: ["Four have fallen to you. I will not.", "চারজন হেরেছে তোমার কাছে। আমি হারব না।"] },
];

export type EliteRun = {
  i: number;
  picks: QuickPick[];
  /** HP of each squad member as a share of its full HP (0 = fainted) */
  carry: number[];
  dmg: number;
  take: number;
  hpMul: number;
};

export type RewardId = "potion" | "revive" | "power" | "plate" | "vigor";
export const REWARDS: { id: RewardId; icon: string; name: [string, string]; desc: [string, string] }[] = [
  { id: "potion", icon: "🧪", name: ["Hyper Potion", "হাইপার পোশন"], desc: ["Heal every Pokémon by 40% of its HP.", "প্রতিটি পোকেমনের HP ৪০% ফেরত।"] },
  { id: "revive", icon: "💫", name: ["Revive", "রিভাইভ"], desc: ["Bring one fainted Pokémon back at 50% HP.", "একটি পড়ে যাওয়া পোকেমন ৫০% HP নিয়ে ফেরে।"] },
  { id: "power", icon: "💪", name: ["Power Band", "পাওয়ার ব্যান্ড"], desc: ["+12% damage for the rest of the run.", "বাকি রানে +১২% ক্ষতি।"] },
  { id: "plate", icon: "🛡️", name: ["Iron Plate", "আয়রন প্লেট"], desc: ["Take 10% less damage for the rest of the run.", "বাকি রানে ১০% কম ক্ষতি।"] },
  { id: "vigor", icon: "❤️", name: ["Vigor Herb", "ভিগর হার্ব"], desc: ["+10% max HP for the rest of the run.", "বাকি রানে +১০% সর্বোচ্চ HP।"] },
];

export const newRun = (picks: QuickPick[]): EliteRun => ({ i: 0, picks, carry: [1, 1, 1], dmg: 1, take: 1, hpMul: 1 });

/** Three rewards to pick from; a revive only turns up when somebody has fainted. */
export function rollRewards(run: EliteRun): RewardId[] {
  const pool = REWARDS.map((r) => r.id).filter((id) => id !== "revive" || run.carry.some((c) => c <= 0));
  const out: RewardId[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
  return out;
}

export function takeReward(run: EliteRun, id: RewardId) {
  if (id === "potion") run.carry = run.carry.map((c) => (c > 0 ? Math.min(1, c + 0.4) : 0));
  else if (id === "revive") {
    const k = run.carry.findIndex((c) => c <= 0);
    if (k >= 0) run.carry[k] = 0.5;
  } else if (id === "power") run.dmg *= 1.12;
  else if (id === "plate") run.take *= 0.9;
  else run.hpMul *= 1.1;
}

/** Puts the run's boosts and the HP carried over on the player's squad of a freshly made game. */
export function applyRun(S: State, run: EliteRun) {
  const sq = S.squads?.[0];
  if (!sq) return;
  sq.forEach((f: Fighter, k) => {
    f.dmgMul *= run.dmg;
    f.takeMul *= run.take;
    f.maxHp = Math.round(f.maxHp * run.hpMul);
    const c = run.carry[k] ?? 1;
    if (c <= 0) {
      f.alive = false;
      f.hp = 0;
      f.ghost = 0;
    } else {
      f.hp = Math.max(1, Math.round(f.maxHp * c));
      f.ghost = f.hp;
    }
  });
  const first = sq.find((f) => f.alive);
  const foe = S.fighters.find((f) => f.team === 1);
  if (first && foe) {
    first.x = S.squads![0]![0]!.x;
    first.y = S.squads![0]![0]!.y;
    first.face = 0;
    S.fighters = [first, foe];
  }
}

/** HP of each squad member after a fight, as a share of full HP. */
export const readRun = (S: State): number[] => (S.squads?.[0] ?? []).map((f) => (f.alive ? Math.max(0.05, f.hp / f.maxHp) : 0));

const KEY = "arena-elite-v1";
export type EliteRecord = { clears: number; best: number };
export function loadElite(): EliteRecord {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<EliteRecord>;
    return { clears: Number(v.clears) || 0, best: Number(v.best) || 0 };
  } catch {
    return { clears: 0, best: 0 };
  }
}
export function saveElite(r: EliteRecord) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    /* storage unavailable */
  }
}
