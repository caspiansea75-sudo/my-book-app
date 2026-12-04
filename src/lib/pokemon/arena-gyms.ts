import type { GimmickKind } from "./arena-data";
import type { StageKind } from "./arena-engine";

/**
 * Solo Gym Challenge: eight gym leaders in order, then the champion. Each fight is a 3v3 against a fixed team on the leader's
 * own arena; the leaders hit harder and take more each time. Winning a gym earns its badge, and the next gym opens.
 * Badges are kept in this browser (see loadBadges / saveBadges).
 */
export type GymMon = { species: string; gimmick: GimmickKind; moves?: string[] };
export type Gym = {
  id: string;
  /** English / Bangla names */
  name: [string, string];
  title: [string, string];
  type: string;
  badge: string;
  colour: string;
  arena: StageKind;
  /** HP, damage and cooldown scale of the leader's team */
  scale: { hp: number; dmg: number; cd: number };
  team: [GymMon, GymMon, GymMon];
  line: [string, string];
};

export const GYMS: Gym[] = [
  { id: "boulder", name: ["Flint", "ফ্লিন্ট"], title: ["Boulder Gym", "বোল্ডার জিম"], type: "Rock", badge: "🪨", colour: "#b8a038", arena: "dirt", scale: { hp: 0.85, dmg: 0.75, cd: 1.25 },
    team: [{ species: "onix", gimmick: "dynamax" }, { species: "aerodactyl", gimmick: "awaken" }, { species: "tyranitar", gimmick: "mega" }],
    line: ["Stone doesn't flinch. Neither do I.", "পাথর টলে না। আমিও না।"] },
  { id: "cascade", name: ["Marina", "মারিনা"], title: ["Cascade Gym", "ক্যাসকেড জিম"], type: "Water", badge: "💧", colour: "#6890f0", arena: "coast", scale: { hp: 0.95, dmg: 0.85, cd: 1.2 },
    team: [{ species: "starmie", gimmick: "awaken" }, { species: "vaporeon", gimmick: "tera" }, { species: "gyarados", gimmick: "mega" }],
    line: ["Let the tide carry you out.", "জোয়ার তোমাকে ভাসিয়ে নিক।"] },
  { id: "volt", name: ["Surge", "সার্জ"], title: ["Volt Gym", "ভোল্ট জিম"], type: "Electric", badge: "⚡", colour: "#f8d030", arena: "crystal", scale: { hp: 1.0, dmg: 0.95, cd: 1.15 },
    team: [{ species: "raichu", gimmick: "awaken" }, { species: "magnezone", gimmick: "tera" }, { species: "ampharos", gimmick: "mega" }],
    line: ["Feel that charge? It's all for you.", "এই চার্জ টের পাচ্ছ? সবটাই তোমার জন্য।"] },
  { id: "bloom", name: ["Erika", "এরিকা"], title: ["Bloom Gym", "ব্লুম জিম"], type: "Grass", badge: "🌿", colour: "#78c850", arena: "meadow", scale: { hp: 1.05, dmg: 1.0, cd: 1.1 },
    team: [{ species: "victreebel", gimmick: "mega" }, { species: "meganium", gimmick: "dynamax" }, { species: "sceptile", gimmick: "mega" }],
    line: ["Gardens bite back.", "বাগানও কামড়ায়।"] },
  { id: "venom", name: ["Koga", "কোগা"], title: ["Venom Gym", "ভেনম জিম"], type: "Poison", badge: "☠️", colour: "#a040a0", arena: "stone", scale: { hp: 1.1, dmg: 1.05, cd: 1.05 },
    team: [{ species: "toxapex", gimmick: "tera" }, { species: "nidoking", gimmick: "awaken" }, { species: "gengar", gimmick: "mega" }],
    line: ["Slow poison, fast ending.", "ধীর বিষ, দ্রুত পরিণতি।"] },
  { id: "frost", name: ["Glacia", "গ্লেসিয়া"], title: ["Frost Gym", "ফ্রস্ট জিম"], type: "Ice", badge: "❄️", colour: "#98d8d8", arena: "glacier", scale: { hp: 1.15, dmg: 1.12, cd: 1.0 },
    team: [{ species: "mamoswine", gimmick: "dynamax" }, { species: "glaceon", gimmick: "tera" }, { species: "abomasnow", gimmick: "mega" }],
    line: ["The cold keeps what it takes.", "ঠান্ডা যা নেয়, ফেরত দেয় না।"] },
  { id: "ember", name: ["Blaze", "ব্লেজ"], title: ["Ember Gym", "এম্বার জিম"], type: "Fire", badge: "🔥", colour: "#f08030", arena: "lava", scale: { hp: 1.25, dmg: 1.2, cd: 0.95 },
    team: [{ species: "arcanine", gimmick: "awaken" }, { species: "infernape", gimmick: "tera" }, { species: "charizard", gimmick: "mega" }],
    line: ["I'll burn through your plan.", "তোমার পরিকল্পনা পুড়িয়ে দেব।"] },
  { id: "dragon", name: ["Drake", "ড্রেক"], title: ["Dragon Gym", "ড্রাগন জিম"], type: "Dragon", badge: "🐉", colour: "#7038f8", arena: "ocean", scale: { hp: 1.35, dmg: 1.3, cd: 0.9 },
    team: [{ species: "dragonite", gimmick: "dynamax" }, { species: "salamence", gimmick: "mega" }, { species: "garchomp", gimmick: "mega" }],
    line: ["Few reach this room. Fewer leave winners.", "খুব কম লোক এ ঘরে আসে। আরও কম জিতে ফেরে।"] },
];

/** The champion: unlocked once all eight badges are won. */
export const CHAMPION: Gym = {
  id: "champion", name: ["Cyrus", "সাইরাস"], title: ["Champion's Hall", "চ্যাম্পিয়ন হল"], type: "Mixed", badge: "👑", colour: "#e8c050", arena: "stone", scale: { hp: 1.5, dmg: 1.4, cd: 0.85 },
  team: [{ species: "lucario", gimmick: "mega" }, { species: "metagross", gimmick: "tera" }, { species: "dragapult", gimmick: "dynamax" }],
  line: ["Eight badges. Now show me why.", "আটটি ব্যাজ। এবার প্রমাণ করো কেন।"],
};

export const ALL_GYMS: Gym[] = [...GYMS, CHAMPION];

const KEY = "arena-gym-v1";
/** Badges won, as gym indexes (0-7 the gyms, 8 the champion). */
export function loadBadges(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < ALL_GYMS.length) : [];
  } catch {
    return [];
  }
}
export function saveBadges(b: number[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set(b)].sort((x, y) => x - y)));
  } catch {
    /* storage unavailable */
  }
}
/** Gym i is open when the one before it is won (the champion needs all eight). */
export const gymOpen = (i: number, badges: number[]) => i === 0 || badges.includes(i - 1);
