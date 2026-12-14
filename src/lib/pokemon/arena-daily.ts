import { ROSTER, TERA_TYPES, gimmicksFor, speciesOf, type GimmickKind } from "./arena-data";
import { ARENAS, type Fighter, type GymSpec, type QuickPick, type StageKind, type State } from "./arena-engine";

/**
 * Daily Challenge (solo): one fight a day that is the same for everybody. The date picks your team, the opponent's team, the arena
 * and one rule twist, so a day's run can be compared. Your best of the day is kept in this browser.
 */
export type TwistId = "glass" | "swift" | "nodash" | "giants" | "frenzy" | "tank";
export const TWISTS: { id: TwistId; icon: string; name: [string, string]; desc: [string, string] }[] = [
  { id: "glass", icon: "💥", name: ["Glass Cannons", "কাচের কামান"], desc: ["Everyone has half the HP and hits 60% harder.", "সবার HP অর্ধেক, ক্ষতি ৬০% বেশি।"] },
  { id: "swift", icon: "💨", name: ["Turbo", "টার্বো"], desc: ["Everyone moves 40% faster.", "সবাই ৪০% দ্রুত।"] },
  { id: "nodash", icon: "🚫", name: ["No Dodging", "গড়ান নেই"], desc: ["Your team cannot dodge-roll.", "আপনার টিম গড়াতে পারবে না।"] },
  { id: "giants", icon: "🗿", name: ["Giants", "দৈত্য"], desc: ["The other team has double HP but is slower.", "প্রতিপক্ষের HP দ্বিগুণ কিন্তু ধীর।"] },
  { id: "frenzy", icon: "🔥", name: ["Frenzy", "উন্মত্ত"], desc: ["Everyone's moves recharge 40% faster.", "সবার চাল ৪০% দ্রুত রিচার্জ হয়।"] },
  { id: "tank", icon: "🛡️", name: ["Iron Wall", "লোহার দেয়াল"], desc: ["Everyone has 60% more HP: long fights.", "সবার HP ৬০% বেশি: দীর্ঘ লড়াই।"] },
];

/** A small, fast, seeded random number generator (the same seed gives the same numbers on every device). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Today's date as YYYY-MM-DD in UTC, so everybody in the world gets the same challenge on the same day. */
export const dailyDate = (d = new Date()) => d.toISOString().slice(0, 10);

export type Daily = { date: string; arena: StageKind; twist: TwistId; picks: QuickPick[]; gym: GymSpec; foeNames: string[] };

export function makeDaily(date = dailyDate()): Daily {
  const seed = [...date].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const r = rng(seed);
  const pool = ROSTER.filter((x) => !x.unlock);
  const take = () => pool.splice(Math.floor(r() * pool.length), 1)[0]!;
  const gim = (id: string): GimmickKind => {
    const k = gimmicksFor(id);
    return k[Math.floor(r() * k.length)]!;
  };
  const mine = [take(), take(), take()];
  const theirs = [take(), take(), take()];
  const picks: QuickPick[] = mine.map((s) => ({ species: s.id, gimmick: gim(s.id), tera: s.types[0] && TERA_TYPES.includes(s.types[0]) ? s.types[0] : undefined }));
  const arena = ARENAS[Math.floor(r() * ARENAS.length)]!;
  const twist = TWISTS[Math.floor(r() * TWISTS.length)]!.id;
  const gym: GymSpec = { arena, scale: { hp: 1.1, dmg: 1.0, cd: 1.0 }, team: theirs.map((s) => ({ species: s.id, gimmick: gim(s.id) })) };
  return { date, arena, twist, picks, gym, foeNames: theirs.map((s) => speciesOf(s.id).name) };
}

/** Puts the day's rule twist on a freshly made game. */
export function applyTwist(S: State, twist: TwistId) {
  const mine: Fighter[] = S.squads?.[0] ?? [];
  const theirs: Fighter[] = S.squads?.[1] ?? [];
  const all = [...mine, ...theirs];
  const hp = (f: Fighter, k: number) => {
    f.maxHp = Math.round(f.maxHp * k);
    f.hp = f.maxHp;
    f.ghost = f.hp;
  };
  if (twist === "glass") for (const f of all) { hp(f, 0.5); f.dmgMul *= 1.6; }
  else if (twist === "swift") for (const f of all) f.speedMul *= 1.4;
  else if (twist === "nodash") for (const f of mine) f.dodgeMul = 99;
  else if (twist === "giants") for (const f of theirs) { hp(f, 2); f.speedMul *= 0.85; }
  else if (twist === "frenzy") for (const f of all) f.cdMul *= 0.6;
  else for (const f of all) hp(f, 1.6);
}

const KEY = "arena-daily-v1";
export type DailyBest = { time: number; left: number };
export function loadDaily(date: string): DailyBest | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, DailyBest>;
    return v[date] ?? null;
  } catch {
    return null;
  }
}
/** Keeps the better of the old and new result (more Pokémon left first, then the faster time); returns the one kept. */
export function saveDaily(date: string, res: DailyBest): DailyBest {
  const old = loadDaily(date);
  const better = !old || res.left > old.left || (res.left === old.left && res.time < old.time) ? res : old;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, DailyBest>;
    v[date] = better;
    const keys = Object.keys(v).sort().slice(-30);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keys.map((k) => [k, v[k]!]))));
  } catch {
    /* storage unavailable */
  }
  return better;
}
