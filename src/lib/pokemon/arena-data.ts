/**
 * Arena Brawl: the roster, the moves and the perks. Plain data, no DOM — the engine reads it,
 * the screens draw from it.
 */

import { LEARNSETS } from "@/lib/pokemon/arena-learnsets";

export type MoveKind =
  | "proj" //   one shot flying in a line
  | "spread" // a fan of shots
  | "homing" // a shot that bends towards the nearest foe
  | "beam" //   a short stream held in front of you
  | "dash" //   a rush forward that hits everything on the way
  | "burrow" // dig under the floor, untouchable, and burst out at the end
  | "nova" //   a burst all around you
  | "lob" //    lands on the target spot after a moment (a telegraphed circle)
  | "bolt" //   a long line that strikes after a short wind-up
  | "guard" //  a shield
  | "heal" //   recovery over a moment
  | "buff" //  raise your stats for a while
  | "hazard" // leave a patch on the floor that hurts foes who step in it
  | "grab"; //  lift a foe in front of you, then throw it

export type StatusKind = "brn" | "psn" | "par" | "frz" | "cnf" | "slp";

export type MoveDef = {
  id: string;
  name: string;
  type: string;
  kind: MoveKind;
  /** Damage as a multiple of a standard hit. */
  power: number;
  /** Seconds before it can be used again. */
  cd: number;
  /** Shots in a spread / hits in a beam. */
  n?: number;
  /** A spread drawn as a letter "V": shots set in two arms opening at this half-angle (radians), flying together. */
  vee?: number;
  /** Projectile speed (px/s), dash length, nova radius, bolt length… whichever fits the kind. */
  range?: number;
  speed?: number;
  /** Seconds of wind-up (shown as a warning when an enemy uses it). */
  windup?: number;
  status?: { kind: StatusKind; chance: number };
  /** Seconds a hit holds the target in place, shackled (it cannot move or act). */
  bind?: number;
  pierce?: boolean;
  /** Borrow another move's impact art (see the renderer's moveFx). */
  fx?: string;
  /** Seconds a whirl stays and keeps hurting (lob moves). */
  linger?: number;
  /** Share of the damage this move deals that comes back to the user as HP (drain moves). */
  drain?: number;
  /** A type specialty: every Pokémon of this type can learn it, and no other type can. */
  spec?: boolean;
  /** Stat changes for a while (multipliers): attack, special attack, defence, special defence, speed. */
  boost?: Partial<Record<"atk" | "spa" | "def" | "spd" | "spe", number>>;
  /** How long a boost lasts, in seconds. */
  dur?: number;
  /** A buff that also turns the weather. */
  weather?: FieldKind;
  /** A grab move that lifts the foe up with you and slams it into the ground. */
  slam?: boolean;
  /** The floor hazard a "hazard" move leaves. */
  hazard?: "spikes" | "toxic" | "rocks";
  desc: string;
};

const m = (d: MoveDef): MoveDef => d;

/** Physical moves are boosted by Attack and softened by Defense; the rest use the special stats. */
const PHYSICAL_TYPES = new Set(["Normal", "Fighting", "Flying", "Poison", "Ground", "Rock", "Bug", "Ghost", "Steel"]);
export const isPhysical = (mv: Pick<MoveDef, "kind" | "type">) => mv.kind === "dash" || mv.kind === "burrow" || mv.kind === "grab" || PHYSICAL_TYPES.has(mv.type);

export const MOVES: Record<string, MoveDef> = Object.fromEntries(
  [
    m({ id: "flamethrower", name: "Flamethrower", type: "Fire", kind: "beam", power: 0.42, cd: 2.6, n: 9, range: 260, status: { kind: "brn", chance: 0.18 }, desc: "A stream of fire that burns what it touches." }),
    m({ id: "fireblast", name: "Fire Blast", type: "Fire", kind: "lob", power: 2.2, cd: 5.5, range: 340, windup: 0.55, status: { kind: "brn", chance: 0.5 }, desc: "A huge blast that lands where you aim." }),
    m({ id: "dig", name: "Dig", type: "Ground", kind: "burrow", power: 1.9, cd: 4.6, range: 270, desc: "Burrow under the floor, untouchable, and burst out under your foe." }),
    m({ id: "flamewheel", name: "Flame Wheel", type: "Fire", kind: "dash", power: 1.7, cd: 3.4, range: 230, status: { kind: "brn", chance: 0.3 }, desc: "Roll through foes, trailing flame." }),
    m({ id: "waterpulse", name: "Water Pulse", type: "Water", kind: "proj", power: 1.0, cd: 1.1, speed: 480, desc: "A quick ball of water." }),
    m({ id: "shadowblast", name: "Shadow Blast", type: "Ghost", kind: "beam", power: 0.5, cd: 3.6, n: 8, range: 340, desc: "A thin crackling beam of dark energy." }),
    m({ id: "psywave", name: "Psy Wave", type: "Psychic", kind: "beam", power: 0.55, cd: 3.8, n: 8, range: 320, desc: "A thick pink beam with rings of power." }),
    m({ id: "willowisp", name: "Will-O-Wisp", type: "Fire", kind: "proj", power: 0.45, cd: 3.2, speed: 300, status: { kind: "brn", chance: 0.9 }, desc: "Eerie blue flames that almost always burn." }),
    m({ id: "chargebeam", name: "Charge Beam", type: "Electric", kind: "beam", power: 0.42, cd: 2.8, n: 8, range: 320, status: { kind: "par", chance: 0.1 }, desc: "A crackling beam of electricity." }),
    m({ id: "thunderwave", name: "Thunder Wave", type: "Electric", kind: "nova", power: 0.6, cd: 5, range: 190, windup: 0.25, status: { kind: "par", chance: 0.9 }, fx: "thunderwave", desc: "A ring of electricity that nearly always paralyzes." }),
    m({ id: "hiddenpower", name: "Hidden Power", type: "Normal", kind: "proj", power: 1.2, cd: 1.8, speed: 450, desc: "An orb of mixed energy; every colour at once." }),
    m({ id: "shockwave", name: "Shock Wave", type: "Electric", kind: "homing", power: 1.0, cd: 2.2, speed: 520, desc: "A jagged bolt that seeks its target." }),
    m({ id: "nuzzle", name: "Nuzzle", type: "Electric", kind: "dash", power: 0.9, cd: 2.2, range: 200, status: { kind: "par", chance: 0.7 }, desc: "A cheek full of sparks; usually paralyzes." }),
    m({ id: "thunderpunch", name: "Thunder Punch", type: "Electric", kind: "dash", power: 1.4, cd: 2.6, range: 210, status: { kind: "par", chance: 0.2 }, desc: "A punch wrapped in lightning." }),
    m({ id: "strength", name: "Strength", type: "Normal", kind: "dash", power: 1.5, cd: 3.0, range: 200, desc: "A crushing blow that shakes the ground." }),
    m({ id: "confuseray", name: "Confuse Ray", type: "Ghost", kind: "proj", power: 0.3, cd: 3.2, speed: 380, status: { kind: "cnf", chance: 0.95 }, desc: "A strange light that leaves the target confused." }),
    m({ id: "supersonic", name: "Supersonic", type: "Normal", kind: "proj", power: 0.25, cd: 3.0, speed: 420, pierce: true, status: { kind: "cnf", chance: 0.8 }, desc: "Sound waves that confuse whatever they pass through." }),
    m({ id: "sing", name: "Sing", type: "Normal", kind: "proj", power: 0.2, cd: 4.5, speed: 340, pierce: true, status: { kind: "slp", chance: 0.8 }, desc: "A lullaby that puts foes to sleep." }),
    m({ id: "hypnosis", name: "Hypnosis", type: "Psychic", kind: "proj", power: 0.25, cd: 4.5, speed: 360, status: { kind: "slp", chance: 0.8 }, desc: "Hypnotic rings that put the target to sleep." }),
    m({ id: "spore", name: "Spore", type: "Grass", kind: "proj", power: 0.25, cd: 5.5, speed: 380, status: { kind: "slp", chance: 0.95 }, desc: "A cloud of spores that nearly always sleeps the target." }),
    m({ id: "sleeppowder", name: "Sleep Powder", type: "Grass", kind: "lob", power: 0.4, cd: 5.0, range: 320, windup: 0.45, status: { kind: "slp", chance: 0.85 }, fx: "sleeppowder", desc: "A cloud of sleepy dust." }),
    m({ id: "stunspore", name: "Stun Spore", type: "Grass", kind: "lob", power: 0.4, cd: 4.0, range: 320, windup: 0.4, status: { kind: "par", chance: 0.9 }, fx: "stunspore", desc: "A cloud of paralysing dust." }),
    m({ id: "toxic", name: "Toxic", type: "Poison", kind: "proj", power: 0.35, cd: 3.2, speed: 360, status: { kind: "psn", chance: 1 }, desc: "A bubble of toxin that always poisons." }),
    m({ id: "powdersnow", name: "Powder Snow", type: "Ice", kind: "proj", power: 0.8, cd: 1.8, speed: 480, status: { kind: "frz", chance: 0.18 }, desc: "A flurry that sometimes freezes." }),
    m({ id: "hydropump", name: "Hydro Pump", type: "Water", kind: "beam", power: 0.52, cd: 3.4, n: 8, range: 300, desc: "A powerful jet of water." }),
    m({ id: "surf", name: "Surf", type: "Water", kind: "nova", power: 1.7, cd: 5.0, range: 150, windup: 0.3, desc: "A wave that pushes everything away." }),
    m({ id: "razorleaf", name: "Razor Leaf", type: "Grass", kind: "spread", power: 0.62, cd: 1.7, n: 5, speed: 520, desc: "A fan of sharp leaves." }),
    m({ id: "solarbeam", name: "Solar Beam", type: "Grass", kind: "bolt", power: 2.6, cd: 6.5, range: 520, windup: 0.6, pierce: true, desc: "A long beam of light after a short charge." }),
    m({ id: "synthesis", name: "Synthesis", type: "Grass", kind: "heal", power: 0.35, cd: 9, desc: "Recover some HP." }),
    m({ id: "thundershock", name: "Thunder Shock", type: "Electric", kind: "proj", power: 0.8, cd: 0.8, speed: 640, status: { kind: "par", chance: 0.15 }, desc: "A fast spark." }),
    m({ id: "thunderbolt", name: "Thunderbolt", type: "Electric", kind: "bolt", power: 1.9, cd: 4.6, range: 480, windup: 0.4, status: { kind: "par", chance: 0.3 }, desc: "A lightning line that strikes fast." }),
    m({ id: "thunder", name: "Thunder", type: "Electric", kind: "lob", power: 2.3, cd: 6, range: 340, windup: 0.5, status: { kind: "par", chance: 0.4 }, desc: "Lightning that falls on the target spot." }),
    m({ id: "quickattack", name: "Quick Attack", type: "Normal", kind: "dash", power: 0.8, cd: 1.8, range: 210, desc: "A blink-fast rush." }),
    m({ id: "shadowball", name: "Shadow Ball", type: "Ghost", kind: "proj", power: 1.35, cd: 1.7, speed: 400, desc: "A dark ball, slow but heavy." }),
    m({ id: "shadowsneak", name: "Shadow Sneak", type: "Ghost", kind: "dash", power: 1.2, cd: 2.4, range: 220, desc: "Slip forward through foes." }),
    m({ id: "sludgebomb", name: "Sludge Bomb", type: "Poison", kind: "lob", power: 1.8, cd: 4.6, range: 320, windup: 0.5, status: { kind: "psn", chance: 0.5 }, desc: "Toxic sludge lobbed at the spot." }),
    m({ id: "darkpulse", name: "Dark Pulse", type: "Dark", kind: "spread", power: 0.7, cd: 2.0, n: 3, speed: 440, desc: "Waves of dark energy." }),
    m({ id: "darkvoid", name: "Dark Void", type: "Dark", kind: "lob", power: 2.0, cd: 5.0, range: 330, windup: 0.6, desc: "A black void opens where you aim and swallows what is inside." }),
    m({ id: "crunch", name: "Crunch", type: "Dark", kind: "dash", power: 1.3, cd: 3.0, range: 200, desc: "Lunge and bite." }),
    m({ id: "aurasphere", name: "Aura Sphere", type: "Fighting", kind: "homing", power: 1.25, cd: 2.2, speed: 440, desc: "A sphere that never misses for long." }),
    m({ id: "bulletpunch", name: "Bullet Punch", type: "Steel", kind: "dash", power: 0.95, cd: 1.9, range: 200, desc: "A very fast punch." }),
    m({ id: "closecombat", name: "Close Combat", type: "Fighting", kind: "nova", power: 2.0, cd: 4.6, range: 120, windup: 0.2, desc: "A flurry of blows all around." }),
    m({ id: "swordsdance", name: "Swords Dance", type: "Normal", kind: "buff", power: 1.45, cd: 10, boost: { atk: 1.7 }, dur: 12, desc: "Sharply raises your Attack for a while: physical moves hit much harder." }),
    m({ id: "dragonrush", name: "Dragon Rush", type: "Dragon", kind: "dash", power: 1.5, cd: 3.4, range: 240, desc: "A crashing charge." }),
    m({ id: "dragonpulse", name: "Dragon Pulse", type: "Dragon", kind: "proj", power: 1.5, cd: 1.9, speed: 460, pierce: true, desc: "A shockwave that passes through." }),
    m({ id: "earthquake", name: "Earthquake", type: "Ground", kind: "nova", power: 1.9, cd: 5.2, range: 170, windup: 0.35, desc: "The whole ground shakes." }),
    m({ id: "stoneedge", name: "Stone Edge", type: "Rock", kind: "spread", power: 0.85, cd: 2.4, n: 4, speed: 500, desc: "Jagged stones fly out." }),
    m({ id: "rockslide", name: "Rock Slide", type: "Rock", kind: "lob", power: 1.9, cd: 5, range: 320, windup: 0.5, desc: "Boulders fall on the spot." }),
    m({ id: "psybeam", name: "Psybeam", type: "Psychic", kind: "proj", power: 1.0, cd: 1.2, speed: 520, status: { kind: "cnf", chance: 0.22 }, desc: "A shimmering ray." }),
    m({ id: "psychic", name: "Psychic", type: "Psychic", kind: "nova", power: 1.6, cd: 4.4, range: 140, windup: 0.3, fx: "levitate", desc: "A burst of mind power." }),
    m({ id: "psystrike", name: "Psystrike", type: "Psychic", kind: "proj", power: 2.2, cd: 3.2, speed: 460, pierce: true, desc: "A piercing psychic blast." }),
    m({ id: "moonblast", name: "Moonblast", type: "Fairy", kind: "lob", power: 1.9, cd: 4.8, range: 330, windup: 0.5, desc: "Moonlight falls on the spot." }),
    m({ id: "calmmind", name: "Calm Mind", type: "Psychic", kind: "buff", power: 1.4, cd: 10, boost: { spa: 1.4, spd: 1.4 }, dur: 14, desc: "Raises your Sp. Atk and Sp. Def for a while." }),
    m({ id: "recover", name: "Recover", type: "Normal", kind: "heal", power: 0.4, cd: 9, desc: "Recover some HP." }),
    m({ id: "protect", name: "Protect", type: "Normal", kind: "guard", power: 0, cd: 6, desc: "Block almost everything for a moment." }),
    m({ id: "flashcannon", name: "Flash Cannon", type: "Steel", kind: "proj", power: 1.3, cd: 1.8, speed: 500, desc: "A shot of metal light." }),
    m({ id: "xscissor", name: "X-Scissor", type: "Bug", kind: "nova", power: 1.5, cd: 3.4, range: 120, windup: 0.2, desc: "Cross slashes all around." }),
    m({ id: "airslash", name: "Air Slash", type: "Flying", kind: "spread", power: 0.7, cd: 1.8, n: 3, speed: 560, desc: "Blades of air." }),
    m({ id: "icebeam", name: "Ice Beam", type: "Ice", kind: "beam", power: 0.45, cd: 3.0, n: 8, range: 280, status: { kind: "frz", chance: 0.12 }, desc: "A freezing stream." }),
    m({ id: "flareblitz", name: "Flare Blitz", type: "Fire", kind: "dash", power: 1.9, cd: 4.2, range: 250, status: { kind: "brn", chance: 0.3 }, desc: "A blazing charge that burns everything it hits." }),
    m({ id: "blazekick", name: "Blaze Kick", type: "Fire", kind: "dash", power: 1.4, cd: 3.0, range: 220, status: { kind: "brn", chance: 0.2 }, desc: "A flaming flying kick." }),
    m({ id: "bravebird", name: "Brave Bird", type: "Flying", kind: "dash", power: 1.8, cd: 4.0, range: 270, desc: "Dive at full speed." }),
    m({ id: "aerialace", name: "Aerial Ace", type: "Flying", kind: "dash", power: 1.0, cd: 2.2, range: 240, desc: "A swift, sure slash." }),
    m({ id: "watershuriken", name: "Water Shuriken", type: "Water", kind: "spread", power: 0.55, cd: 1.5, n: 4, speed: 660, desc: "Throwing stars of water." }),
    m({ id: "nightslash", name: "Night Slash", type: "Dark", kind: "dash", power: 1.3, cd: 2.4, range: 220, desc: "Slash through in the dark." }),
    m({ id: "meteormash", name: "Meteor Mash", type: "Steel", kind: "dash", power: 1.6, cd: 3.2, range: 220, desc: "A fist like a falling star." }),
    m({ id: "zenheadbutt", name: "Zen Headbutt", type: "Psychic", kind: "dash", power: 1.5, cd: 3.0, range: 220, desc: "A charge with a focused mind." }),
    m({ id: "dracometeor", name: "Draco Meteor", type: "Dragon", kind: "lob", power: 2.9, cd: 7, range: 360, windup: 0.7, desc: "Meteors fall on the target spot." }),
    m({ id: "outrage", name: "Outrage", type: "Dragon", kind: "nova", power: 2.3, cd: 5.5, range: 150, windup: 0.3, desc: "A furious burst all around." }),
    m({ id: "wildcharge", name: "Wild Charge", type: "Electric", kind: "dash", power: 1.7, cd: 3.4, range: 240, status: { kind: "par", chance: 0.25 }, desc: "Crackle through foes." }),
    m({ id: "extremespeed", name: "Extreme Speed", type: "Normal", kind: "dash", power: 1.1, cd: 2.0, range: 290, desc: "Faster than the eye." }),
    m({ id: "blizzard", name: "Blizzard", type: "Ice", kind: "nova", power: 2.0, cd: 5.5, range: 190, windup: 0.35, status: { kind: "frz", chance: 0.25 }, desc: "A freezing storm all around." }),
    m({ id: "crosschop", name: "Cross Chop", type: "Fighting", kind: "dash", power: 1.5, cd: 3.0, range: 210, desc: "Two chops in one rush." }),
    m({ id: "dynamicpunch", name: "Dynamic Punch", type: "Fighting", kind: "nova", power: 2.3, cd: 5.0, range: 125, windup: 0.3, status: { kind: "par", chance: 0.4 }, desc: "A punch that shakes everything." }),
    m({ id: "bodyslam", name: "Body Slam", type: "Normal", kind: "dash", power: 1.5, cd: 3.2, range: 200, status: { kind: "par", chance: 0.3 }, desc: "Crush them under your weight." }),
    m({ id: "rest", name: "Rest", type: "Psychic", kind: "heal", power: 0.55, cd: 14, desc: "Recover a lot of HP." }),
    m({ id: "leafblade", name: "Leaf Blade", type: "Grass", kind: "dash", power: 1.4, cd: 2.6, range: 220, desc: "Slice with a blade of leaf." }),
    m({ id: "leafstorm", name: "Leaf Storm", type: "Grass", kind: "lob", power: 1.5, cd: 5, range: 320, windup: 0.4, linger: 2.4, desc: "A tornado of razor leaves that sits on the spot and shreds foes." }),
    m({ id: "shadowclaw", name: "Shadow Claw", type: "Ghost", kind: "dash", power: 1.3, cd: 2.4, range: 220, desc: "Rake through with a claw of shadow." }),
    m({ id: "phantomforce", name: "Phantom Force", type: "Ghost", kind: "dash", power: 1.9, cd: 4, range: 270, desc: "Vanish and strike." }),
    m({ id: "kingsshield", name: "King's Shield", type: "Steel", kind: "guard", power: 0, cd: 6, desc: "Block almost everything for a moment." }),
    m({ id: "hyperbeam", name: "Hyper Beam", type: "Normal", kind: "bolt", power: 3.2, cd: 8, range: 560, windup: 0.7, pierce: true, desc: "An enormous beam after a long charge." }),
    m({ id: "psychicgrip", name: "Psychic Grip", type: "Psychic", spec: true, kind: "grab", power: 2.6, cd: 7, range: 380, fx: "levitate", desc: "Lift a foe with your mind, hold it, then hurl it away." }),
    // ---- type specialties: one signature move for each type, open to every Pokémon of that type
    m({ id: "overdriverush", name: "Overdrive Rush", type: "Normal", spec: true, kind: "dash", power: 2.8, cd: 8, range: 310, windup: 0.4, pierce: true, desc: "Normal specialty: an all-out charge that smashes through everything in its way." }),
    m({ id: "magmastorm", name: "Magma Storm", type: "Fire", spec: true, kind: "lob", power: 1.9, cd: 8.5, range: 340, windup: 0.5, linger: 4, status: { kind: "brn", chance: 1 }, desc: "Fire specialty: a storm of magma that sits on the spot and burns everything inside." }),
    m({ id: "whirlpoolprison", name: "Whirlpool Prison", type: "Water", spec: true, kind: "lob", power: 1.3, cd: 8.5, range: 330, windup: 0.45, linger: 3.6, status: { kind: "cnf", chance: 0.9 }, desc: "Water specialty: a whirlpool that traps foes and leaves them dizzy." }),
    m({ id: "sporegarden", name: "Spore Garden", type: "Grass", spec: true, kind: "lob", power: 0.9, cd: 9.5, range: 320, windup: 0.4, linger: 3.8, status: { kind: "slp", chance: 0.6 }, desc: "Grass specialty: a cloud of spores that puts foes to sleep." }),
    m({ id: "thundercage", name: "Thunder Cage", type: "Electric", spec: true, kind: "bolt", power: 2.3, cd: 7.5, range: 460, windup: 0.45, status: { kind: "par", chance: 1 }, desc: "Electric specialty: a long strike that always paralyzes." }),
    m({ id: "absolutezero", name: "Absolute Zero", type: "Ice", spec: true, kind: "nova", power: 1.7, cd: 8.5, range: 200, windup: 0.4, status: { kind: "frz", chance: 0.8 }, desc: "Ice specialty: freezing air bursts out all around and usually freezes foes solid." }),
    m({ id: "finalflurry", name: "Final Flurry", type: "Fighting", spec: true, kind: "dash", power: 2.7, cd: 7, range: 290, windup: 0.3, pierce: true, desc: "Fighting specialty: a rush of blows that hits everything on the way." }),
    m({ id: "toxicflood", name: "Toxic Flood", type: "Poison", spec: true, kind: "lob", power: 1.1, cd: 8.5, range: 330, windup: 0.45, linger: 4, status: { kind: "psn", chance: 1 }, desc: "Poison specialty: a pool of venom that poisons whoever stands in it." }),
    m({ id: "fissurebreak", name: "Fissure Break", type: "Ground", spec: true, kind: "bolt", power: 2.8, cd: 8, range: 420, windup: 0.6, pierce: true, desc: "Ground specialty: the floor splits in a long line." }),
    m({ id: "hurricanegale", name: "Hurricane Gale", type: "Flying", spec: true, kind: "spread", power: 0.85, cd: 7, n: 8, speed: 430, pierce: true, desc: "Flying specialty: a fan of cutting winds that pass through foes." }),
    m({ id: "swarmburst", name: "Swarm Burst", type: "Bug", spec: true, kind: "spread", power: 0.62, cd: 7, n: 9, speed: 380, status: { kind: "psn", chance: 0.25 }, desc: "Bug specialty: a swarm bursts out and stings in every direction ahead." }),
    m({ id: "rockwrecker", name: "Rock Wrecker", type: "Rock", spec: true, kind: "lob", power: 2.9, cd: 9, range: 340, windup: 0.7, desc: "Rock specialty: a giant boulder is dropped on the spot." }),
    m({ id: "hauntingcurse", name: "Haunting Curse", type: "Ghost", spec: true, kind: "homing", power: 1.9, cd: 7, speed: 300, status: { kind: "cnf", chance: 0.7 }, desc: "Ghost specialty: a curse that follows its target and leaves it confused." }),
    m({ id: "draconicfury", name: "Draconic Fury", type: "Dragon", spec: true, kind: "nova", power: 2.5, cd: 9, range: 210, windup: 0.45, desc: "Dragon specialty: a huge burst of draconic rage all around you." }),
    m({ id: "eternalnight", name: "Eternal Night", type: "Dark", spec: true, kind: "nova", power: 0.9, cd: 10, range: 210, windup: 0.4, status: { kind: "slp", chance: 0.7 }, desc: "Dark specialty: a wave of darkness that puts foes to sleep." }),
    m({ id: "ironfortress", name: "Iron Fortress", type: "Steel", spec: true, kind: "guard", power: 0, cd: 8, desc: "Steel specialty: harden up and shrug off almost everything for a moment." }),
    m({ id: "moonlitwish", name: "Moonlit Wish", type: "Fairy", spec: true, kind: "heal", power: 0.55, cd: 11, desc: "Fairy specialty: moonlight heals a big part of your health." }),
    m({ id: "firespin", name: "Fire Spin", type: "Fire", kind: "lob", power: 1.4, cd: 6.5, range: 320, windup: 0.45, linger: 2.8, status: { kind: "brn", chance: 0.35 }, fx: "firespin", desc: "A fire tornado that stays and keeps burning." }),
    m({ id: "whirlpool", name: "Whirlpool", type: "Water", kind: "lob", power: 1.3, cd: 6.5, range: 320, windup: 0.45, linger: 2.8, fx: "whirlpool", desc: "A whirlpool that holds foes in its swirl." }),
    m({ id: "sandtomb", name: "Sand Tomb", type: "Ground", kind: "lob", power: 1.3, cd: 6.5, range: 320, windup: 0.45, linger: 2.8, fx: "sandtomb", desc: "A column of sand that traps and scrapes." }),
    m({ id: "doubleteam", name: "Double Team", type: "Normal", kind: "buff", power: 1.3, cd: 10, fx: "clones", desc: "Afterimages circle you: hit harder for a while." }),
    m({ id: "agility", name: "Agility", type: "Psychic", kind: "buff", power: 1.3, cd: 10, fx: "clones", boost: { spe: 1.6 }, dur: 12, desc: "Sharply raises your Speed for a while." }),
    m({ id: "heatwave", name: "Heat Wave", type: "Fire", kind: "nova", power: 1.9, cd: 5, range: 180, windup: 0.3, status: { kind: "brn", chance: 0.3 }, fx: "fireblast", desc: "A scorching wave all around." }),
    m({ id: "overheat", name: "Overheat", type: "Fire", kind: "bolt", power: 2.6, cd: 6.5, range: 480, windup: 0.5, status: { kind: "brn", chance: 0.3 }, pierce: true, desc: "A huge line of flame." }),
    m({ id: "firepunch", name: "Fire Punch", type: "Fire", kind: "dash", power: 1.4, cd: 2.6, range: 210, status: { kind: "brn", chance: 0.25 }, desc: "A burning fist." }),
    m({ id: "eruption", name: "Eruption", type: "Fire", kind: "lob", power: 3.0, cd: 8, range: 340, windup: 0.7, status: { kind: "brn", chance: 0.4 }, fx: "fireblast", desc: "A volcano erupts on the spot." }),
    m({ id: "sacredfire", name: "Sacred Fire", type: "Fire", kind: "proj", power: 1.6, cd: 2.2, speed: 480, status: { kind: "brn", chance: 0.4 }, desc: "A holy flame that burns." }),
    m({ id: "blastburn", name: "Blast Burn", type: "Fire", kind: "lob", power: 3.2, cd: 9, range: 340, windup: 0.7, status: { kind: "brn", chance: 0.5 }, fx: "fireblast", desc: "A devastating blast of fire." }),
    m({ id: "fusionflare", name: "Fusion Flare", type: "Fire", kind: "lob", power: 2.4, cd: 6, range: 340, windup: 0.55, status: { kind: "brn", chance: 0.3 }, fx: "fireblast", desc: "A giant flame falls where you aim." }),
    m({ id: "aquatail", name: "Aqua Tail", type: "Water", kind: "dash", power: 1.5, cd: 3, range: 220, desc: "Sweep through with a heavy tail." }),
    m({ id: "waterfall", name: "Waterfall", type: "Water", kind: "dash", power: 1.4, cd: 2.8, range: 220, desc: "Climb through foes like a cascade." }),
    m({ id: "scald", name: "Scald", type: "Water", kind: "proj", power: 1.1, cd: 1.5, speed: 500, status: { kind: "brn", chance: 0.2 }, desc: "Boiling water that may burn." }),
    m({ id: "aquajet", name: "Aqua Jet", type: "Water", kind: "dash", power: 0.85, cd: 1.6, range: 230, desc: "A fast jet of water." }),
    m({ id: "muddywater", name: "Muddy Water", type: "Water", kind: "nova", power: 1.7, cd: 5, range: 160, windup: 0.3, fx: "surf", desc: "A wave of mud all around." }),
    m({ id: "originpulse", name: "Origin Pulse", type: "Water", kind: "spread", power: 0.8, cd: 3, n: 5, speed: 560, desc: "Beams of blue light in a fan." }),
    m({ id: "waterspout", name: "Water Spout", type: "Water", kind: "lob", power: 2.8, cd: 7.5, range: 340, windup: 0.6, fx: "surf", desc: "A great waterspout on the target." }),
    m({ id: "hydrocannon", name: "Hydro Cannon", type: "Water", kind: "bolt", power: 2.7, cd: 6.5, range: 500, windup: 0.6, pierce: true, desc: "A long burst of water." }),
    m({ id: "bubblebeam", name: "Bubble Beam", type: "Water", kind: "beam", power: 0.38, cd: 2.2, n: 8, range: 240, desc: "A stream of bubbles." }),
    m({ id: "energyball", name: "Energy Ball", type: "Grass", kind: "proj", power: 1.3, cd: 1.8, speed: 480, desc: "A ball of green energy." }),
    m({ id: "gigadrain", name: "Giga Drain", type: "Grass", kind: "homing", power: 1.1, cd: 2.4, speed: 420, drain: 0.5, desc: "Seeks a foe and drains it: you heal half of the damage it deals." }),
    m({ id: "woodhammer", name: "Wood Hammer", type: "Grass", kind: "dash", power: 1.8, cd: 4, range: 230, desc: "Charge with a heavy body." }),
    m({ id: "seedbomb", name: "Seed Bomb", type: "Grass", kind: "lob", power: 1.6, cd: 4.4, range: 320, windup: 0.45, desc: "Seeds burst on the spot." }),
    m({ id: "petaldance", name: "Petal Dance", type: "Grass", kind: "nova", power: 1.9, cd: 5, range: 160, windup: 0.3, fx: "closecombat", desc: "A storm of petals all around." }),
    m({ id: "frenzyplant", name: "Frenzy Plant", type: "Grass", kind: "lob", power: 2.4, cd: 8, range: 330, windup: 0.7, linger: 1.7, fx: "frenzyplant", desc: "Thorny roots burst out of the ground." }),
    m({ id: "aromatherapy", name: "Aromatherapy", type: "Grass", kind: "heal", power: 0.32, cd: 10, desc: "A sweet scent restores HP." }),
    m({ id: "discharge", name: "Discharge", type: "Electric", kind: "nova", power: 1.7, cd: 4.8, range: 170, windup: 0.25, status: { kind: "par", chance: 0.3 }, fx: "thunder", desc: "Electricity bursts all around." }),
    m({ id: "volttackle", name: "Volt Tackle", type: "Electric", kind: "dash", power: 1.9, cd: 4.4, range: 250, status: { kind: "par", chance: 0.3 }, desc: "A crackling full-body charge." }),
    m({ id: "zapcannon", name: "Zap Cannon", type: "Electric", kind: "bolt", power: 2.8, cd: 7, range: 520, windup: 0.65, status: { kind: "par", chance: 0.5 }, pierce: true, fx: "laser", desc: "A huge bolt that paralyses." }),
    m({ id: "spark", name: "Spark", type: "Electric", kind: "dash", power: 1.1, cd: 2.2, range: 220, status: { kind: "par", chance: 0.2 }, desc: "A sparkling tackle." }),
    m({ id: "electroball", name: "Electro Ball", type: "Electric", kind: "proj", power: 1.5, cd: 2, speed: 480, desc: "A ball of lightning." }),
    m({ id: "fusionbolt", name: "Fusion Bolt", type: "Electric", kind: "dash", power: 1.7, cd: 3.6, range: 240, desc: "A bolt rush." }),
    m({ id: "plasmafists", name: "Plasma Fists", type: "Electric", kind: "dash", power: 1.5, cd: 3, range: 210, desc: "Fists wrapped in lightning." }),
    m({ id: "boltstrike", name: "Bolt Strike", type: "Electric", kind: "lob", power: 2.5, cd: 6, range: 340, windup: 0.6, status: { kind: "par", chance: 0.4 }, fx: "thunder", desc: "A great bolt falls on the spot." }),
    m({ id: "iceshard", name: "Ice Shard", type: "Ice", kind: "proj", power: 0.75, cd: 0.9, speed: 700, desc: "A very fast sliver of ice." }),
    m({ id: "iciclecrash", name: "Icicle Crash", type: "Ice", kind: "lob", power: 1.8, cd: 4.8, range: 320, windup: 0.5, status: { kind: "frz", chance: 0.15 }, fx: "rockslide", desc: "Icicles fall on the spot." }),
    m({ id: "icepunch", name: "Ice Punch", type: "Ice", kind: "dash", power: 1.4, cd: 2.8, range: 210, status: { kind: "frz", chance: 0.2 }, desc: "A freezing fist." }),
    m({ id: "glaciate", name: "Glaciate", type: "Ice", kind: "nova", power: 1.8, cd: 5, range: 170, windup: 0.3, status: { kind: "frz", chance: 0.3 }, fx: "blizzard", desc: "Freezing air all around." }),
    m({ id: "frostbreath", name: "Frost Breath", type: "Ice", kind: "spread", power: 0.6, cd: 1.7, n: 5, speed: 540, desc: "A fan of cold breath." }),
    m({ id: "freezedry", name: "Freeze-Dry", type: "Ice", kind: "beam", power: 0.46, cd: 3, n: 8, range: 280, status: { kind: "frz", chance: 0.15 }, desc: "A frosty stream." }),
    m({ id: "focusblast", name: "Focus Blast", type: "Fighting", kind: "lob", power: 2.1, cd: 5.4, range: 330, windup: 0.5, fx: "dynamicpunch", desc: "A focused blast that lands where you aim." }),
    m({ id: "drainpunch", name: "Drain Punch", type: "Fighting", kind: "dash", power: 1.3, cd: 2.6, range: 210, drain: 0.5, desc: "A punch that drains HP: you heal half of the damage it deals." }),
    m({ id: "profanerain", name: "Profane Rain", type: "Dark", kind: "lob", power: 2.0, cd: 5.2, range: 330, windup: 0.55, desc: "A cone of shadow falls with violet rain and leaves a rune curse." }),
    m({ id: "toxicshield", name: "Toxic Shield of Conquest", type: "Poison", kind: "nova", power: 1.8, cd: 5.4, range: 170, windup: 0.3, status: { kind: "psn", chance: 0.5 }, desc: "A crystal barrier of poison gas bursts out and ruptures the ground." }),
    m({ id: "smokeshell", name: "Electric Smoke Shell", type: "Electric", kind: "nova", power: 1.7, cd: 5, range: 160, windup: 0.3, status: { kind: "par", chance: 0.3 }, desc: "A shell of charged smoke crackles outward from you." }),
    m({ id: "poisondome", name: "Poison Vortex Dome", type: "Poison", kind: "lob", power: 1.3, cd: 6.4, range: 320, windup: 0.45, linger: 3, status: { kind: "psn", chance: 0.6 }, desc: "An acid dome with a poison whirl inside that keeps hurting." }),
    m({ id: "inkzone", name: "Ink-paint Water Zone", type: "Water", kind: "lob", power: 1.3, cd: 6.2, range: 320, windup: 0.45, linger: 3, desc: "A pool of ink and water with rising wisps that keeps hurting." }),
    m({ id: "plasmaburst", name: "Plasma Burst", type: "Electric", kind: "proj", power: 1.9, cd: 3.4, speed: 560, desc: "A plasma core that lashes out in arcs and bursts into a starburst." }),
    m({ id: "zealousfear", name: "Zealous of Fear", type: "Grass", kind: "lob", power: 1.4, cd: 6, range: 320, windup: 0.45, linger: 2.5, desc: "Thorny vines rise from a sigil and keep lashing." }),
    m({ id: "savagedischarge", name: "Savage Discharge Blaze", type: "Electric", kind: "nova", power: 1.9, cd: 5.4, range: 175, windup: 0.3, desc: "Lightning winds round a glowing sphere and discharges all around." }),
    m({ id: "cosmicrequiem", name: "Cosmic Phantasm Requiem", type: "Psychic", kind: "lob", power: 2.0, cd: 5.4, range: 330, windup: 0.55, desc: "A celestial sphere and astral ribbons fall on the spot." }),
    m({ id: "scorchedtwilight", name: "Scorched Twilight of Rage", type: "Fire", kind: "proj", power: 1.8, cd: 3.2, speed: 540, status: { kind: "brn", chance: 0.25 }, desc: "A flame blade trailing a cold beam and ice shards." }),
    m({ id: "vigilance", name: "Shattered Vengeance of Vigilance", type: "Fairy", kind: "lob", power: 2.0, cd: 5.4, range: 330, windup: 0.55, desc: "A pillar of light lands in a burst of glass shards." }),
    m({ id: "rupturehit", name: "Rupturing Hit Impact", type: "Ground", kind: "nova", power: 1.9, cd: 5, range: 150, windup: 0.3, desc: "A blast that cracks the ground open with flying debris." }),
    m({ id: "malignantwrath", name: "Malignant Wrath of Light", type: "Rock", kind: "lob", power: 2.1, cd: 5.6, range: 330, windup: 0.55, desc: "A dome of corrupted light with geode shards and rising earth." }),
    m({ id: "chaosflux", name: "Chaos Flux", type: "Fighting", kind: "dash", power: 1.8, cd: 4, range: 240, pierce: true, desc: "Drive a spinning crimson cone of chaos through everything in your path." }),
    m({ id: "superpower", name: "Superpower", type: "Fighting", kind: "dash", power: 1.9, cd: 4.4, range: 230, desc: "All your strength in one rush." }),
    m({ id: "sacredsword", name: "Sacred Sword", type: "Fighting", kind: "dash", power: 1.5, cd: 3, range: 220, desc: "Cut through with a holy sword." }),
    m({ id: "skyuppercut", name: "Sky Uppercut", type: "Fighting", kind: "dash", power: 1.3, cd: 2.8, range: 210, desc: "An upward punch." }),
    m({ id: "forcepalm", name: "Force Palm", type: "Fighting", kind: "nova", power: 1.3, cd: 3.4, range: 110, status: { kind: "par", chance: 0.3 }, fx: "dynamicpunch", desc: "A palm strike that shakes." }),
    m({ id: "bulkup", name: "Bulk Up", type: "Fighting", kind: "buff", fx: "bulkup", power: 1.35, cd: 10, boost: { atk: 1.35, def: 1.4 }, dur: 14, desc: "Raises your Attack and Defense for a while." }),
    m({ id: "machpunch", name: "Mach Punch", type: "Fighting", kind: "dash", power: 0.8, cd: 1.5, range: 190, desc: "A lightning-fast punch." }),
    m({ id: "brickbreak", name: "Brick Break", type: "Fighting", kind: "dash", power: 1.3, cd: 2.6, range: 210, desc: "A shattering chop." }),
    m({ id: "poisonjab", name: "Poison Jab", type: "Poison", kind: "dash", power: 1.3, cd: 2.6, range: 210, status: { kind: "psn", chance: 0.3 }, desc: "A toxic stab." }),
    m({ id: "gunkshot", name: "Gunk Shot", type: "Poison", kind: "lob", power: 2.2, cd: 5.5, range: 330, windup: 0.5, status: { kind: "psn", chance: 0.5 }, fx: "sludgebomb", desc: "Garbage hurled at the spot." }),
    m({ id: "venoshock", name: "Venoshock", type: "Poison", kind: "proj", power: 1.2, cd: 1.7, speed: 460, status: { kind: "psn", chance: 0.4 }, desc: "A shot of venom." }),
    m({ id: "acidspray", name: "Acid Spray", type: "Poison", kind: "spread", power: 0.6, cd: 2, n: 5, speed: 500, status: { kind: "psn", chance: 0.2 }, desc: "A fan of acid." }),
    m({ id: "sludgewave", name: "Sludge Wave", type: "Poison", kind: "nova", power: 1.8, cd: 5, range: 160, windup: 0.3, status: { kind: "psn", chance: 0.4 }, fx: "sludgewave", desc: "A wave of sludge." }),
    m({ id: "earthpower", name: "Earth Power", type: "Ground", kind: "lob", power: 2.0, cd: 4.8, range: 330, windup: 0.5, fx: "earthquake", desc: "The ground erupts at the spot." }),
    m({ id: "bulldoze", name: "Bulldoze", type: "Ground", kind: "nova", power: 1.5, cd: 3.6, range: 150, windup: 0.25, fx: "earthquake", desc: "Stomp the ground flat." }),
    m({ id: "precipiceblades", name: "Precipice Blades", type: "Ground", kind: "nova", power: 2.5, cd: 6.5, range: 190, windup: 0.4, fx: "earthquake", desc: "Blades of rock burst up all around." }),
    m({ id: "mudshot", name: "Mud Shot", type: "Ground", kind: "spread", power: 0.65, cd: 1.8, n: 5, speed: 500, desc: "A fan of mud." }),
    m({ id: "highhorsepower", name: "High Horsepower", type: "Ground", kind: "dash", power: 1.7, cd: 3.8, range: 230, desc: "A heavy charge." }),
    m({ id: "drillrun", name: "Drill Run", type: "Ground", kind: "dash", power: 1.6, cd: 3.4, range: 230, desc: "Spin like a drill." }),
    m({ id: "shoreup", name: "Shore Up", type: "Ground", kind: "heal", power: 0.4, cd: 9, desc: "Gather sand and recover." }),
    m({ id: "hurricane", name: "Hurricane", type: "Flying", kind: "lob", power: 2.0, cd: 4.8, range: 330, windup: 0.5, desc: "A storm on the spot." }),
    m({ id: "dragonascent", name: "Dragon Ascent", type: "Flying", kind: "dash", power: 1.9, cd: 4.6, range: 270, desc: "Soar through foes." }),
    m({ id: "skyattack", name: "Sky Attack", type: "Flying", kind: "dash", power: 1.8, cd: 4.2, range: 260, desc: "A glowing dive." }),
    m({ id: "aeroblast", name: "Aeroblast", type: "Flying", kind: "bolt", power: 2.7, cd: 6.5, range: 500, windup: 0.6, pierce: true, desc: "A cutting jet of air." }),
    m({ id: "roost", name: "Roost", type: "Flying", kind: "heal", power: 0.4, cd: 9, desc: "Land and recover." }),
    m({ id: "drillpeck", name: "Drill Peck", type: "Flying", kind: "dash", power: 1.4, cd: 2.8, range: 220, desc: "A spinning peck." }),
    m({ id: "gust", name: "Gust", type: "Flying", kind: "proj", power: 0.9, cd: 1, speed: 560, desc: "A quick gust." }),
    m({ id: "wingattack", name: "Wing Attack", type: "Flying", kind: "dash", power: 1.2, cd: 2.4, range: 220, desc: "Strike with wings." }),
    m({ id: "oblivionwing", name: "Oblivion Wing", type: "Flying", kind: "homing", power: 1.2, cd: 2.4, speed: 440, drain: 0.75, desc: "Wings of light seek the foe and drain it: you heal 75% of the damage it deals." }),
    m({ id: "futuresight", name: "Future Sight", type: "Psychic", kind: "lob", power: 2.4, cd: 6.4, range: 340, windup: 2.4, desc: "An attack from the future lands soon." }),
    m({ id: "psyshock", name: "Psyshock", type: "Psychic", kind: "proj", power: 1.4, cd: 1.9, speed: 520, desc: "A psychic shot." }),
    m({ id: "extrasensory", name: "Extrasensory", type: "Psychic", kind: "nova", power: 1.5, cd: 4, range: 150, windup: 0.25, fx: "levitate", desc: "A mind burst all around." }),
    m({ id: "psychocut", name: "Psycho Cut", type: "Psychic", kind: "spread", power: 0.75, cd: 2.2, n: 3, speed: 560, desc: "Blades of mind power." }),
    m({ id: "photongeyser", name: "Photon Geyser", type: "Psychic", kind: "lob", power: 2.6, cd: 6.5, range: 330, windup: 0.6, desc: "A pillar of light." }),
    m({ id: "prismaticlaser", name: "Prismatic Laser", type: "Psychic", kind: "bolt", power: 3.0, cd: 7.5, range: 540, windup: 0.7, pierce: true, fx: "laser", desc: "A dazzling laser." }),
    m({ id: "esperwing", name: "Esper Wing", type: "Psychic", kind: "spread", power: 0.7, cd: 2, n: 3, speed: 540, desc: "Feathers of mind power." }),
    m({ id: "psychoboost", name: "Psycho Boost", type: "Psychic", kind: "proj", power: 2.6, cd: 5, speed: 460, pierce: true, desc: "An overwhelming psychic ball." }),
    m({ id: "bugbuzz", name: "Bug Buzz", type: "Bug", kind: "nova", power: 1.6, cd: 4.4, range: 150, windup: 0.3, desc: "A buzzing shockwave." }),
    m({ id: "uturn", name: "U-turn", type: "Bug", kind: "dash", power: 1.0, cd: 1.8, range: 240, desc: "A swift strike and away." }),
    m({ id: "megahorn", name: "Megahorn", type: "Bug", kind: "dash", power: 1.8, cd: 3.8, range: 230, desc: "A huge horn charge." }),
    m({ id: "signalbeam", name: "Signal Beam", type: "Bug", kind: "proj", power: 1.1, cd: 1.4, speed: 520, desc: "A flashing shot." }),
    m({ id: "lunge", name: "Lunge", type: "Bug", kind: "dash", power: 1.1, cd: 2, range: 220, desc: "Leap at the foe." }),
    m({ id: "silverwind", name: "Silver Wind", type: "Bug", kind: "spread", power: 0.7, cd: 2, n: 4, speed: 520, desc: "Shining scales in a fan." }),
    m({ id: "pinmissile", name: "Pin Missile", type: "Bug", kind: "spread", power: 0.55, cd: 1.6, n: 5, speed: 580, desc: "A volley of needles." }),
    m({ id: "quiverdance", name: "Quiver Dance", type: "Bug", kind: "buff", power: 1.4, cd: 10, boost: { spa: 1.35, spd: 1.3, spe: 1.25 }, dur: 14, desc: "Raises your Sp. Atk, Sp. Def and Speed for a while." }),
    m({ id: "powergem", name: "Power Gem", type: "Rock", kind: "proj", power: 1.4, cd: 1.9, speed: 480, desc: "A shot of glowing gems." }),
    m({ id: "rockblast", name: "Rock Blast", type: "Rock", kind: "spread", power: 0.7, cd: 2, n: 5, speed: 540, desc: "A volley of rocks." }),
    m({ id: "headsmash", name: "Head Smash", type: "Rock", kind: "dash", power: 2.0, cd: 4.6, range: 230, desc: "A reckless smash." }),
    m({ id: "ancientpower", name: "Ancient Power", type: "Rock", kind: "nova", power: 1.6, cd: 4.6, range: 160, windup: 0.3, fx: "rockslide", desc: "Primal force all around." }),
    m({ id: "diamondstorm", name: "Diamond Storm", type: "Rock", kind: "nova", power: 2.0, cd: 5.5, range: 170, windup: 0.35, fx: "rockslide", desc: "A storm of diamonds." }),
    m({ id: "rocktomb", name: "Rock Tomb", type: "Rock", kind: "lob", power: 1.4, cd: 3.6, range: 320, windup: 0.45, fx: "rockslide", desc: "Boulders trap the spot." }),
    m({ id: "accelerock", name: "Accelerock", type: "Rock", kind: "dash", power: 0.9, cd: 1.9, range: 210, desc: "A rocky blink." }),
    m({ id: "hex", name: "Hex", type: "Ghost", kind: "proj", power: 1.3, cd: 1.8, speed: 420, desc: "A curse in a ball." }),
    m({ id: "poltergeist", name: "Poltergeist", type: "Ghost", kind: "dash", power: 1.7, cd: 3.8, range: 240, desc: "Haunted objects strike." }),
    m({ id: "spectralthief", name: "Spectral Thief", type: "Ghost", kind: "dash", power: 1.4, cd: 3, range: 230, desc: "Strike from the shadow." }),
    m({ id: "shadowforce", name: "Shadow Force", type: "Ghost", kind: "dash", power: 1.9, cd: 4, range: 270, desc: "Vanish, then hit hard." }),
    m({ id: "astralbarrage", name: "Astral Barrage", type: "Ghost", kind: "spread", power: 0.8, cd: 3.2, n: 6, speed: 480, desc: "A swarm of ghosts." }),
    m({ id: "moongeistbeam", name: "Moongeist Beam", type: "Ghost", kind: "bolt", power: 2.7, cd: 6.5, range: 500, windup: 0.6, pierce: true, desc: "A beam of moonlight." }),
    m({ id: "dragonclaw", name: "Dragon Claw", type: "Dragon", kind: "dash", power: 1.5, cd: 3, range: 220, desc: "Slash with a claw." }),
    m({ id: "dragontail", name: "Dragon Tail", type: "Dragon", kind: "dash", power: 1.2, cd: 2.4, range: 220, desc: "A heavy tail sweep." }),
    m({ id: "spacialrend", name: "Spacial Rend", type: "Dragon", kind: "bolt", power: 2.8, cd: 6.5, range: 520, windup: 0.6, pierce: true, desc: "Tear space in a line." }),
    m({ id: "roaroftime", name: "Roar of Time", type: "Dragon", kind: "bolt", power: 3.0, cd: 7.5, range: 560, windup: 0.7, pierce: true, desc: "A time-warping beam." }),
    m({ id: "coreenforcer", name: "Core Enforcer", type: "Dragon", kind: "bolt", power: 2.5, cd: 6, range: 500, windup: 0.55, pierce: true, desc: "A beam that cuts through." }),
    m({ id: "clangingscales", name: "Clanging Scales", type: "Dragon", kind: "nova", power: 2.0, cd: 5, range: 150, windup: 0.3, fx: "clangingscales", desc: "A ringing burst." }),
    m({ id: "dragondance", name: "Dragon Dance", type: "Dragon", kind: "buff", power: 1.4, cd: 10, fx: "dragondance", boost: { atk: 1.35, spe: 1.3 }, dur: 14, desc: "Raises your Attack and Speed for a while." }),
    m({ id: "dragonbreath", name: "Dragon Breath", type: "Dragon", kind: "proj", power: 0.9, cd: 1, speed: 540, status: { kind: "par", chance: 0.15 }, desc: "A quick breath." }),
    m({ id: "eternabeam", name: "Eternabeam", type: "Dragon", kind: "bolt", power: 3.2, cd: 8, range: 580, windup: 0.8, pierce: true, desc: "A gigantic beam." }),
    m({ id: "foulplay", name: "Foul Play", type: "Dark", kind: "dash", power: 1.5, cd: 3.2, range: 220, desc: "Turn their strength against them." }),
    m({ id: "suckerpunch", name: "Sucker Punch", type: "Dark", kind: "dash", power: 1.0, cd: 1.8, range: 200, desc: "A sneaky quick punch." }),
    m({ id: "knockoff", name: "Knock Off", type: "Dark", kind: "dash", power: 1.3, cd: 2.6, range: 220, desc: "A rough hit." }),
    m({ id: "nightdaze", name: "Night Daze", type: "Dark", kind: "nova", power: 1.7, cd: 4.6, range: 150, windup: 0.3, desc: "A shockwave of darkness." }),
    m({ id: "nastyplot", name: "Nasty Plot", type: "Dark", kind: "buff", fx: "nastyplot", power: 1.4, cd: 10, boost: { spa: 1.7 }, dur: 12, desc: "Sharply raises your Sp. Atk for a while: special moves hit much harder." }),
    m({ id: "pursuit", name: "Pursuit", type: "Dark", kind: "dash", power: 1.0, cd: 1.8, range: 230, desc: "Chase them down." }),
    m({ id: "ironhead", name: "Iron Head", type: "Steel", kind: "dash", power: 1.5, cd: 3, range: 220, desc: "A hard headbutt." }),
    m({ id: "irontail", name: "Iron Tail", type: "Steel", kind: "dash", power: 1.4, cd: 3, range: 210, desc: "A steel tail slam." }),
    m({ id: "gyroball", name: "Gyro Ball", type: "Steel", kind: "dash", power: 1.4, cd: 3, range: 220, desc: "Spin and crash into them." }),
    m({ id: "doomdesire", name: "Doom Desire", type: "Steel", kind: "lob", power: 2.4, cd: 6.4, range: 340, windup: 2.4, desc: "Destruction falls soon after." }),
    m({ id: "steelbeam", name: "Steel Beam", type: "Steel", kind: "bolt", power: 2.5, cd: 6, range: 500, windup: 0.6, pierce: true, fx: "laser", desc: "A beam of steel." }),
    m({ id: "irondefense", name: "Iron Defense", type: "Steel", kind: "guard", power: 0, cd: 6, boost: { def: 1.6 }, dur: 10, desc: "Harden: block almost everything, then keep a much higher Defense for a while." }),
    m({ id: "steelwing", name: "Steel Wing", type: "Steel", kind: "dash", power: 1.2, cd: 2.4, range: 220, desc: "Strike with hard wings." }),
    m({ id: "behemothblade", name: "Behemoth Blade", type: "Steel", kind: "dash", power: 2.0, cd: 4.6, range: 250, desc: "A giant sword slash." }),
    m({ id: "dazzlinggleam", name: "Dazzling Gleam", type: "Fairy", kind: "nova", power: 1.6, cd: 4.4, range: 160, windup: 0.3, desc: "A flash of light." }),
    m({ id: "playrough", name: "Play Rough", type: "Fairy", kind: "dash", power: 1.5, cd: 3, range: 220, desc: "A rough, cute tackle." }),
    m({ id: "drainingkiss", name: "Draining Kiss", type: "Fairy", kind: "homing", power: 1.0, cd: 2, speed: 420, drain: 0.5, desc: "A kiss that seeks the foe and steals its vitality: you heal half of the damage it deals." }),
    // ---- stat moves
    m({ id: "cosmicpower", name: "Cosmic Power", type: "Psychic", kind: "buff", power: 1.4, cd: 11, boost: { def: 1.4, spd: 1.4 }, dur: 14, desc: "Raises your Defense and Sp. Def for a while." }),
    m({ id: "amnesia", name: "Amnesia", type: "Psychic", kind: "buff", power: 1.4, cd: 10, boost: { spd: 1.7 }, dur: 12, desc: "Sharply raises your Sp. Def for a while." }),
    m({ id: "workup", name: "Work Up", type: "Normal", kind: "buff", power: 1.3, cd: 10, boost: { atk: 1.3, spa: 1.3 }, dur: 14, desc: "Raises your Attack and Sp. Atk for a while." }),
    m({ id: "coil", name: "Coil", type: "Poison", kind: "buff", power: 1.3, cd: 10, boost: { atk: 1.3, def: 1.3 }, dur: 14, desc: "Raises your Attack and Defense for a while." }),
    m({ id: "shellsmash", name: "Shell Smash", type: "Normal", kind: "buff", power: 1.6, cd: 12, boost: { atk: 1.6, spa: 1.6, spe: 1.5, def: 0.75, spd: 0.75 }, dur: 12, desc: "Raises Attack, Sp. Atk and Speed sharply, but lowers your Defense and Sp. Def." }),
    m({ id: "harden", name: "Harden", type: "Normal", kind: "buff", power: 1.3, cd: 9, boost: { def: 1.5 }, dur: 14, desc: "Raises your Defense for a while." }),
    m({ id: "acidarmor", name: "Acid Armor", type: "Poison", kind: "buff", power: 1.3, cd: 10, boost: { def: 1.7 }, dur: 12, desc: "Sharply raises your Defense for a while." }),
    m({ id: "growth", name: "Growth", type: "Grass", kind: "buff", power: 1.3, cd: 10, boost: { atk: 1.3, spa: 1.3 }, dur: 14, desc: "Raises your Attack and Sp. Atk for a while." }),
    // ---- floor hazards: leave a patch where you aim; foes who step on it are hurt
    m({ id: "spikes", name: "Spikes", type: "Ground", kind: "hazard", hazard: "spikes", power: 0.5, cd: 9, range: 300, desc: "Scatter spikes where you aim. Foes that walk over them are hurt again and again (flyers and floaters are safe)." }),
    m({ id: "toxicspikes", name: "Toxic Spikes", type: "Poison", kind: "hazard", hazard: "toxic", power: 0, cd: 11, range: 300, desc: "Scatter poison spikes where you aim. Foes that walk over them are poisoned (Poison types clean them up; flyers are safe)." }),
    m({ id: "stealthrock", name: "Stealth Rock", type: "Rock", kind: "hazard", hazard: "rocks", power: 0.9, cd: 12, range: 300, desc: "Hang sharp rocks where you aim. Anyone who goes there is cut by them, more if weak to Rock." }),
    // ---- grabs
    m({ id: "seismictoss", name: "Seismic Toss", type: "Fighting", kind: "grab", slam: true, power: 2.4, cd: 8, range: 250, desc: "Grab the foe in front of you, leap up with it and throw it into the ground." }),
    // ---- signature moves of the legendary / mythical / paradox Pokémon ----
    m({ id: "tailwind", name: "Tailwind", type: "Flying", kind: "buff", power: 1.3, cd: 10, boost: { spe: 1.5 }, dur: 12, desc: "A tailwind sharply raises your Speed for a while." }),
    m({ id: "terablast", name: "Tera Blast", type: "Normal", kind: "proj", power: 1.7, cd: 2.4, speed: 520, desc: "A crystal blast of the Pokémon's own energy." }),
    m({ id: "perishsong", name: "Perish Song", type: "Normal", kind: "nova", power: 1.7, cd: 8, range: 210, windup: 0.5, desc: "A haunting song that hurts everyone close." }),
    m({ id: "crushgrip", name: "Crush Grip", type: "Normal", kind: "dash", power: 2.3, cd: 5, range: 200, desc: "Crush the foe in a mighty grip." }),
    m({ id: "lunardance", name: "Lunar Dance", type: "Psychic", kind: "heal", power: 0.5, cd: 14, desc: "A moonlit dance that restores a lot of HP." }),
    m({ id: "tailglow", name: "Tail Glow", type: "Bug", kind: "buff", power: 1.4, cd: 10, boost: { spa: 1.7 }, dur: 12, desc: "Sharply raises your Sp. Atk for a while." }),
    m({ id: "steameruption", name: "Steam Eruption", type: "Water", kind: "lob", power: 2.0, cd: 5.2, range: 330, windup: 0.5, status: { kind: "brn", chance: 0.3 }, fx: "surf", desc: "Boiling steam erupts on the target and may burn." }),
    m({ id: "hydrosteam", name: "Hydro Steam", type: "Water", kind: "proj", power: 1.5, cd: 2.2, speed: 520, status: { kind: "brn", chance: 0.15 }, desc: "Scalding steam shot at the foe." }),
    m({ id: "multiattack", name: "Multi-Attack", type: "Normal", kind: "dash", power: 1.7, cd: 3, range: 230, desc: "A memory-powered strike." }),
    m({ id: "crushclaw", name: "Crush Claw", type: "Normal", kind: "dash", power: 1.3, cd: 2.4, range: 220, desc: "Tear in with razor claws." }),
    m({ id: "armthrust", name: "Arm Thrust", type: "Fighting", kind: "dash", power: 1.1, cd: 1.8, range: 200, desc: "A rapid flurry of straight thrusts." }),
    m({ id: "triplekick", name: "Triple Kick", type: "Fighting", kind: "dash", power: 1.4, cd: 2.4, range: 230, desc: "Three quick kicks in a row." }),
    m({ id: "smartstrike", name: "Smart Strike", type: "Steel", kind: "dash", power: 1.4, cd: 2.4, range: 230, desc: "A sharp, never-missing stab." }),
    m({ id: "mindblown", name: "Mind Blown", type: "Fire", kind: "nova", power: 2.3, cd: 6, range: 175, windup: 0.3, fx: "fireblast", desc: "The head bursts in a fiery blast all around." }),
    m({ id: "dragonenergy", name: "Dragon Energy", type: "Dragon", kind: "bolt", power: 2.8, cd: 7, range: 520, windup: 0.6, pierce: true, desc: "A blast of draconic power." }),
    m({ id: "ruination", name: "Ruination", type: "Dark", kind: "lob", power: 2.1, cd: 5.5, range: 340, windup: 0.5, desc: "A calamity of ruin falls on the target." }),
    m({ id: "icespinner", name: "Ice Spinner", type: "Ice", kind: "dash", power: 1.3, cd: 2.4, range: 220, desc: "Spin through on a coat of ice." }),
    m({ id: "throatchop", name: "Throat Chop", type: "Dark", kind: "dash", power: 1.3, cd: 2.4, range: 210, desc: "A chop that leaves the foe reeling." }),
    m({ id: "collisioncourse", name: "Collision Course", type: "Fighting", kind: "dash", power: 2.0, cd: 4.4, range: 270, desc: "Crash into the foe like an ancient meteor." }),
    m({ id: "electrodrift", name: "Electro Drift", type: "Electric", kind: "dash", power: 2.0, cd: 4.4, range: 270, status: { kind: "par", chance: 0.2 }, desc: "Drift in at the speed of the future." }),
    m({ id: "beatup", name: "Beat Up", type: "Dark", kind: "spread", power: 0.6, cd: 3, n: 4, speed: 480, desc: "Allies beat the foe up from all sides." }),
    m({ id: "flipturn", name: "Flip Turn", type: "Water", kind: "dash", power: 1.1, cd: 2, range: 230, desc: "Strike, then flip away." }),
    m({ id: "burningbulwark", name: "Burning Bulwark", type: "Fire", kind: "guard", power: 0, cd: 7, desc: "Block almost everything behind a wall of flame." }),
    m({ id: "thunderclap", name: "Thunderclap", type: "Electric", kind: "dash", power: 1.1, cd: 1.8, range: 270, desc: "A lightning-fast strike." }),
    m({ id: "tachyoncutter", name: "Tachyon Cutter", type: "Steel", kind: "spread", power: 0.9, cd: 2.4, n: 2, speed: 640, desc: "Two blades of light that never miss." }),
    m({ id: "expandingforce", name: "Expanding Force", type: "Psychic", kind: "nova", power: 1.6, cd: 4.4, range: 165, windup: 0.3, desc: "Psychic power swells outward." }),
    m({ id: "mightycleave", name: "Mighty Cleave", type: "Rock", kind: "dash", power: 1.8, cd: 3.4, range: 230, desc: "A crown-shaped slash that cuts straight through." }),
    m({ id: "malignantchain", name: "Malignant Chain", type: "Poison", kind: "homing", power: 1.3, cd: 2.6, speed: 400, status: { kind: "psn", chance: 0.4 }, desc: "Toxic chains that seek out a foe and poison it." }),
    m({ id: "fleurcannon", name: "Fleur Cannon", type: "Fairy", kind: "bolt", power: 2.8, cd: 7, range: 520, windup: 0.65, pierce: true, desc: "A beam of fairy light." }),
    m({ id: "lightofruin", name: "Light of Ruin", type: "Fairy", kind: "lob", power: 2.5, cd: 6.5, range: 340, windup: 0.7, desc: "A giant light." }),
    m({ id: "mistyexplosion", name: "Misty Explosion", type: "Fairy", kind: "nova", power: 2.3, cd: 6.5, range: 180, windup: 0.45, desc: "A big misty blast." }),
    m({ id: "geomancy", name: "Geomancy", type: "Fairy", kind: "buff", power: 1.5, cd: 11, boost: { spa: 1.45, spd: 1.45, spe: 1.3 }, dur: 14, desc: "Raises your Sp. Atk, Sp. Def and Speed for a while." }),
    m({ id: "fairywind", name: "Fairy Wind", type: "Fairy", kind: "proj", power: 0.9, cd: 1, speed: 540, desc: "A light breeze." }),
    m({ id: "moonlight", name: "Moonlight", type: "Fairy", kind: "heal", power: 0.4, cd: 9, desc: "Moonlight restores HP." }),
    m({ id: "hypervoice", name: "Hyper Voice", type: "Normal", kind: "nova", power: 1.5, cd: 3.8, range: 150, windup: 0.25, desc: "A loud shout all around." }),
    m({ id: "doubleedge", name: "Double-Edge", type: "Normal", kind: "dash", power: 1.8, cd: 4, range: 240, desc: "A reckless charge." }),
    m({ id: "gigaimpact", name: "Giga Impact", type: "Normal", kind: "dash", power: 2.8, cd: 6, range: 260, desc: "All out collision." }),
    m({ id: "judgment", name: "Judgment", type: "Normal", kind: "bolt", power: 3.0, cd: 7.5, range: 540, windup: 0.7, pierce: true, desc: "A divine beam." }),
    m({ id: "boomburst", name: "Boomburst", type: "Normal", kind: "nova", power: 2.2, cd: 6, range: 180, windup: 0.4, fx: "outrage", desc: "A deafening burst." }),
    m({ id: "triattack", name: "Tri Attack", type: "Normal", kind: "spread", power: 0.8, cd: 2.2, n: 3, speed: 520, status: { kind: "par", chance: 0.15 }, desc: "Three beams." }),
    m({ id: "swift", name: "Swift", type: "Normal", kind: "homing", power: 0.9, cd: 1.4, speed: 560, desc: "Stars that always hit." }),
    m({ id: "slash", name: "Slash", type: "Normal", kind: "dash", power: 1.1, cd: 2, range: 210, desc: "A sharp slash." }),
    m({ id: "slackoff", name: "Slack Off", type: "Normal", kind: "heal", power: 0.4, cd: 9, desc: "Rest and recover." }),
    m({ id: "dragondarts", name: "Dragon Darts", type: "Dragon", kind: "spread", power: 0.95, cd: 2.4, n: 2, speed: 580, desc: "Two fast dragon darts." }),
    m({ id: "blueflare", name: "Blue Flare", type: "Fire", kind: "lob", power: 2.3, cd: 5.8, range: 340, windup: 0.55, status: { kind: "brn", chance: 0.3 }, fx: "fireblast", desc: "A blue fire that lands where you aim." }),
    m({ id: "freezeshock", name: "Freeze Shock", type: "Ice", kind: "bolt", power: 2.3, cd: 5.5, range: 480, windup: 0.5, status: { kind: "par", chance: 0.3 }, desc: "A charged ice bolt that can paralyze." }),
    m({ id: "iceburn", name: "Ice Burn", type: "Ice", kind: "lob", power: 2.2, cd: 5.6, range: 340, windup: 0.55, status: { kind: "brn", chance: 0.3 }, fx: "blizzard", desc: "A freezing blaze that burns." }),
    m({ id: "sunsteelstrike", name: "Sunsteel Strike", type: "Steel", kind: "dash", power: 2.2, cd: 5, range: 280, status: { kind: "brn", chance: 0.25 }, fx: "meteormash", desc: "Slam in like a meteor." }),
    m({ id: "behemothbash", name: "Behemoth Bash", type: "Steel", kind: "dash", power: 2.0, cd: 4.8, range: 250, desc: "Charge in as a shield." }),
    m({ id: "dynamaxcannon", name: "Dynamax Cannon", type: "Dragon", kind: "bolt", power: 2.8, cd: 7, range: 540, windup: 0.6, pierce: true, desc: "A huge beam of cosmic energy." }),
    m({ id: "thousandarrows", name: "Thousand Arrows", type: "Ground", kind: "lob", power: 2.1, cd: 5.4, range: 330, windup: 0.5, fx: "earthpower", desc: "Arrows of the earth rise under the foe." }),
    m({ id: "thousandwaves", name: "Thousand Waves", type: "Ground", kind: "nova", power: 1.7, cd: 5, range: 190, windup: 0.3, desc: "Waves of the earth roll out." }),
    m({ id: "landswrath", name: "Land's Wrath", type: "Ground", kind: "nova", power: 1.5, cd: 4, range: 180, desc: "The land itself strikes back." }),
    m({ id: "naturesmadness", name: "Nature's Madness", type: "Fairy", kind: "lob", power: 1.8, cd: 5.5, range: 330, windup: 0.5, desc: "A wave of the island's wrath." }),
    m({ id: "bleakwindstorm", name: "Bleakwind Storm", type: "Flying", kind: "nova", power: 1.8, cd: 5.2, range: 200, windup: 0.3, desc: "A freezing gale all around you." }),
    m({ id: "wildboltstorm", name: "Wildbolt Storm", type: "Electric", kind: "lob", power: 2.0, cd: 5.4, range: 340, windup: 0.5, status: { kind: "par", chance: 0.3 }, desc: "A thunderstorm on the spot." }),
    m({ id: "sandsearstorm", name: "Sandsear Storm", type: "Ground", kind: "lob", power: 2.0, cd: 5.4, range: 340, windup: 0.5, status: { kind: "brn", chance: 0.25 }, desc: "A scorching sandstorm." }),
    m({ id: "springtidestorm", name: "Springtide Storm", type: "Fairy", kind: "nova", power: 1.8, cd: 5.2, range: 200, windup: 0.3, desc: "A storm of love and petals." }),
    m({ id: "seedflare", name: "Seed Flare", type: "Grass", kind: "nova", power: 1.9, cd: 5.4, range: 190, windup: 0.3, desc: "A shock wave of gratitude blooms from you." }),
    m({ id: "hyperspacefury", name: "Hyperspace Fury", type: "Dark", kind: "nova", power: 1.9, cd: 5.2, range: 180, windup: 0.25, desc: "Many fists burst from hyperspace." }),
    m({ id: "hyperspacehole", name: "Hyperspace Hole", type: "Psychic", kind: "dash", power: 1.6, cd: 4, range: 250, desc: "Step through space and strike." }),
    m({ id: "relicsong", name: "Relic Song", type: "Normal", kind: "nova", power: 1.5, cd: 4.6, range: 180, windup: 0.3, status: { kind: "slp", chance: 0.25 }, desc: "An ancient melody that can lull foes." }),
    m({ id: "secretsword", name: "Secret Sword", type: "Fighting", kind: "dash", power: 2.0, cd: 4.8, range: 260, desc: "A horn like a sword." }),
    m({ id: "technoblast", name: "Techno Blast", type: "Normal", kind: "bolt", power: 2.0, cd: 5, range: 480, windup: 0.45, desc: "A beam fired by a Drive." }),
    m({ id: "glaciallance", name: "Glacial Lance", type: "Ice", kind: "lob", power: 2.2, cd: 5.4, range: 340, windup: 0.5, desc: "A lance of ice thrown at the foe." }),
    m({ id: "ivycudgel", name: "Ivy Cudgel", type: "Grass", kind: "dash", power: 1.8, cd: 3.6, range: 230, desc: "Strike with an ivy-wrapped club." }),
    m({ id: "terastarstorm", name: "Tera Starstorm", type: "Normal", kind: "nova", power: 2.0, cd: 5.6, range: 200, windup: 0.35, desc: "A storm of stars from the shell." }),
    m({ id: "freezingglare", name: "Freezing Glare", type: "Psychic", kind: "bolt", power: 1.8, cd: 4.6, range: 480, windup: 0.4, status: { kind: "frz", chance: 0.2 }, desc: "A cold glare that freezes." }),
    m({ id: "thunderouskick", name: "Thunderous Kick", type: "Fighting", kind: "dash", power: 1.9, cd: 4.2, range: 240, desc: "A lightning-fast kick." }),
    m({ id: "fierywrath", name: "Fiery Wrath", type: "Dark", kind: "spread", power: 0.7, cd: 2.2, n: 3, speed: 460, desc: "Waves of dark fire." }),
    m({ id: "junglehealing", name: "Jungle Healing", type: "Grass", kind: "heal", power: 0.4, cd: 9, desc: "The jungle heals you." }),
    m({ id: "darkestlariat", name: "Darkest Lariat", type: "Dark", kind: "dash", power: 1.8, cd: 3.8, range: 230, desc: "Spin and swing both arms." }),
    m({ id: "spiritshackle", name: "Spirit Shackle", type: "Ghost", kind: "proj", power: 1.2, cd: 2.4, speed: 520, bind: 1.5, desc: "An arrow that binds a foe in place with ghostly shackles." }),
    m({ id: "sparklingaria", name: "Sparkling Aria", type: "Water", kind: "nova", power: 1.7, cd: 4.6, range: 190, windup: 0.3, desc: "A song of bubbles." }),
    m({ id: "psychicfangs", name: "Psychic Fangs", type: "Psychic", kind: "dash", power: 1.6, cd: 3.2, range: 220, desc: "Bite with psychic power." }),
    m({ id: "overdrive", name: "Overdrive", type: "Electric", kind: "spread", power: 0.7, cd: 2.6, n: 4, speed: 480, desc: "A loud electric riff." }),
    m({ id: "pyroball", name: "Pyro Ball", type: "Fire", kind: "proj", power: 1.6, cd: 2.8, speed: 560, status: { kind: "brn", chance: 0.3 }, desc: "A kicked fireball." }),
    m({ id: "grassyglide", name: "Grassy Glide", type: "Grass", kind: "dash", power: 1.2, cd: 2.2, range: 220, desc: "Glide over the grass and strike." }),
    m({ id: "snipeshot", name: "Snipe Shot", type: "Water", kind: "bolt", power: 1.7, cd: 4, range: 520, windup: 0.4, desc: "A precise water shot." }),
    m({ id: "wickedblow", name: "Wicked Blow", type: "Dark", kind: "dash", power: 2.0, cd: 4.4, range: 240, desc: "A strike from the dark style." }),
    m({ id: "surgingstrikes", name: "Surging Strikes", type: "Water", kind: "dash", power: 2.1, cd: 4.8, range: 250, desc: "Three flowing strikes." }),
    m({ id: "spiritbreak", name: "Spirit Break", type: "Fairy", kind: "dash", power: 1.9, cd: 4.4, range: 240, desc: "A strike that breaks the spirit." }),
    m({ id: "makeitrain", name: "Make It Rain", type: "Steel", kind: "spread", power: 0.75, cd: 3, n: 5, speed: 500, desc: "A shower of coins." }),
    m({ id: "axekick", name: "Axe Kick", type: "Fighting", kind: "dash", power: 1.9, cd: 4.2, range: 230, desc: "A heel drop." }),
    m({ id: "fierydance", name: "Fiery Dance", type: "Fire", kind: "homing", power: 1.3, cd: 2.6, speed: 480, desc: "A flame that dances after its target." }),
    m({ id: "mistball", name: "Mist Ball", type: "Psychic", kind: "lob", power: 1.9, cd: 4.8, range: 320, windup: 0.45, desc: "A ball of mist." }),
    m({ id: "lusterpurge", name: "Luster Purge", type: "Psychic", kind: "lob", power: 1.9, cd: 4.8, range: 320, windup: 0.45, desc: "A burst of light." }),
    m({ id: "shiftgear", name: "Shift Gear", type: "Steel", kind: "buff", power: 1.4, cd: 10, boost: { atk: 1.3, spe: 1.5 }, dur: 12, desc: "Shift up: more Attack and Speed." }),
    m({ id: "glaiverush", name: "Glaive Rush", type: "Dragon", kind: "dash", power: 2.2, cd: 5, range: 260, desc: "Rush in with a reckless slash." }),
    m({ id: "icehammer", name: "Ice Hammer", type: "Ice", kind: "dash", power: 1.9, cd: 4.4, range: 230, desc: "A heavy icy punch." }),
    m({ id: "firstimpression", name: "First Impression", type: "Bug", kind: "dash", power: 1.8, cd: 3.2, range: 230, desc: "A fast strike." }),
    m({ id: "liquidation", name: "Liquidation", type: "Water", kind: "dash", power: 1.6, cd: 3.2, range: 220, desc: "Slam in with a blast of water." }),
    m({ id: "leechlife", name: "Leech Life", type: "Bug", kind: "dash", power: 1.2, cd: 2.6, range: 210, drain: 0.5, desc: "Bite and drain HP." }),
    m({ id: "clangoroussoul", name: "Clangorous Soul", type: "Dragon", kind: "buff", power: 1.4, cd: 11, boost: { atk: 1.25, spa: 1.25, def: 1.25, spd: 1.25, spe: 1.25 }, dur: 14, desc: "Raises all stats for a while." }),
    m({ id: "drumbeating", name: "Drum Beating", type: "Grass", kind: "proj", power: 1.3, cd: 2.4, speed: 500, desc: "Roots drum up at the foe." }),
    m({ id: "lavaplume", name: "Lava Plume", type: "Fire", kind: "nova", power: 1.6, cd: 4.6, range: 190, windup: 0.3, status: { kind: "brn", chance: 0.3 }, desc: "Scorching lava bursts out." }),
    m({ id: "icywind", name: "Icy Wind", type: "Ice", kind: "spread", power: 0.6, cd: 2.0, n: 3, speed: 460, desc: "A cold wind that cuts." }),
    m({ id: "hornleech", name: "Horn Leech", type: "Grass", kind: "dash", power: 1.4, cd: 3, range: 220, drain: 0.5, desc: "Drain HP with a horn." }),
    m({ id: "spikyshield", name: "Spiky Shield", type: "Grass", kind: "guard", power: 0, cd: 6, desc: "Block almost everything for a moment." }),
    m({ id: "mysticalfire", name: "Mystical Fire", type: "Fire", kind: "proj", power: 1.4, cd: 2.8, speed: 520, status: { kind: "brn", chance: 0.2 }, desc: "A weak but eerie fire." }),
    m({ id: "grassknot", name: "Grass Knot", type: "Grass", kind: "proj", power: 1.1, cd: 2.2, speed: 500, desc: "A knot of grass that trips the foe." }),
    m({ id: "flyingpress", name: "Flying Press", type: "Fighting", kind: "dash", power: 1.9, cd: 4, range: 250, desc: "Dive from above." }),
    m({ id: "acrobatics", name: "Acrobatics", type: "Flying", kind: "dash", power: 1.7, cd: 3.4, range: 240, desc: "A graceful flying strike." }),
    m({ id: "bodypress", name: "Body Press", type: "Fighting", kind: "dash", power: 1.7, cd: 3.8, range: 210, desc: "Slam with your whole body." }),
    m({ id: "highjumpkick", name: "High Jump Kick", type: "Fighting", kind: "dash", power: 2.1, cd: 4.8, range: 270, desc: "A leaping kick." }),
    m({ id: "voltswitch", name: "Volt Switch", type: "Electric", kind: "dash", power: 1.3, cd: 2.8, range: 230, desc: "Zap through the foe." }),
    m({ id: "dreameater", name: "Dream Eater", type: "Psychic", kind: "proj", power: 1.4, cd: 3.4, speed: 440, drain: 0.5, desc: "Eat a foe's dream to heal." }),
    m({ id: "powerwhip", name: "Power Whip", type: "Grass", kind: "dash", power: 1.9, cd: 4, range: 240, desc: "A heavy vine lash." }),
    m({ id: "hammerarm", name: "Hammer Arm", type: "Fighting", kind: "dash", power: 1.9, cd: 4.4, range: 210, desc: "A heavy swing." }),
    m({ id: "rapidspin", name: "Rapid Spin", type: "Normal", kind: "nova", power: 0.9, cd: 3, range: 140, desc: "Spin and sweep the floor." }),
    m({ id: "skullbash", name: "Skull Bash", type: "Normal", kind: "dash", power: 2.0, cd: 4.6, range: 250, desc: "Head down, full speed." }),
    m({ id: "bonerush", name: "Bone Rush", type: "Ground", kind: "spread", power: 0.7, cd: 2.2, n: 3, speed: 480, desc: "Flung bones." }),
    m({ id: "icefang", name: "Ice Fang", type: "Ice", kind: "dash", power: 1.5, cd: 2.8, range: 200, status: { kind: "frz", chance: 0.2 }, desc: "A chilly bite." }),
    m({ id: "payback", name: "Payback", type: "Dark", kind: "dash", power: 1.5, cd: 3.2, range: 220, desc: "A hit that pays you back." }),
    m({ id: "heavyslam", name: "Heavy Slam", type: "Steel", kind: "dash", power: 1.9, cd: 4.4, range: 220, desc: "Crush with your weight." }),
    m({ id: "return", name: "Return", type: "Normal", kind: "dash", power: 1.5, cd: 3, range: 210, desc: "A strike that shows your bond." }),
    m({ id: "poweruppunch", name: "Power-Up Punch", type: "Fighting", kind: "dash", power: 1.3, cd: 2.6, range: 210, desc: "A punch that powers you up." }),
    m({ id: "lowkick", name: "Low Kick", type: "Fighting", kind: "dash", power: 1.2, cd: 2.4, range: 210, desc: "A sweeping kick." }),
    m({ id: "bite", name: "Bite", type: "Dark", kind: "dash", power: 1.2, cd: 2.4, range: 200, desc: "A quick bite." }),
    m({ id: "flamecharge", name: "Flame Charge", type: "Fire", kind: "dash", power: 1.2, cd: 2.6, range: 220, desc: "Rush in with fire." }),
    m({ id: "morningsun", name: "Morning Sun", type: "Normal", kind: "heal", power: 0.4, cd: 9, desc: "Recover some HP." }),
    m({ id: "softboiled", name: "Soft-Boiled", type: "Normal", kind: "heal", power: 0.4, cd: 9, desc: "Recover some HP." }),
    m({ id: "bellydrum", name: "Belly Drum", type: "Normal", kind: "buff", power: 1.4, cd: 12, boost: { atk: 1.9 }, dur: 12, desc: "Sharply raises your Attack for a while." }),
    m({ id: "destinybond", name: "Destiny Bond", type: "Ghost", kind: "guard", power: 0, cd: 9, desc: "Shroud yourself: foes' hits glance off for a moment." }),
    m({ id: "healingwish", name: "Healing Wish", type: "Psychic", kind: "heal", power: 0.7, cd: 16, desc: "Pour your strength into healing a big share of your HP." }),
    m({ id: "wish", name: "Wish", type: "Normal", kind: "heal", power: 0.5, cd: 12, desc: "A wish that restores half your HP over a moment." }),
    m({ id: "metronome", name: "Metronome", type: "Normal", kind: "buff", power: 1, cd: 5, desc: "Waggle a finger and use a random move." }),
    m({ id: "weatherball", name: "Weather Ball", type: "Normal", kind: "lob", power: 1.9, cd: 4.6, range: 330, windup: 0.45, desc: "A ball whose type follows the weather (Fire in sun, Water in rain, Rock in sand, Ice in hail)." }),
    m({ id: "leechseed", name: "Leech Seed", type: "Grass", kind: "proj", power: 0.9, cd: 4, speed: 420, drain: 0.8, desc: "A seed that saps the foe and feeds you." }),
    m({ id: "trickroom", name: "Trick Room", type: "Psychic", kind: "nova", power: 0.4, cd: 12, range: 230, windup: 0.3, status: { kind: "cnf", chance: 0.8 }, desc: "Twist the room: foes close by get confused." }),
    m({ id: "wideguard", name: "Wide Guard", type: "Rock", kind: "guard", power: 0, cd: 7, boost: { def: 1.2 }, dur: 8, desc: "Block almost everything and harden a little." }),
    m({ id: "whirlwind", name: "Whirlwind", type: "Flying", kind: "nova", power: 0.6, cd: 5, range: 230, windup: 0.25, desc: "A gust that blows nearby foes away." }),
    m({ id: "vcreate", name: "V-create", type: "Fire", kind: "spread", power: 0.62, cd: 4.2, n: 15, vee: 0.62, speed: 430, pierce: true, status: { kind: "brn", chance: 0.3 }, desc: "Victini throws a great letter V of blazing fire that burns through everything it meets." }),
    m({ id: "sunnyday", name: "Sunny Day", type: "Fire", kind: "buff", weather: "sun", power: 1, cd: 14, boost: { spa: 1.2 }, dur: 12, desc: "Turns the sun harsh for a while." }),
    m({ id: "transform", name: "Transform", type: "Normal", kind: "buff", power: 1.2, cd: 14, boost: { atk: 1.2, spa: 1.2, def: 1.2, spd: 1.2, spe: 1.2 }, dur: 14, fx: "clones", desc: "Copy the best of everyone: all stats up a little." }),
    m({ id: "fakeout", name: "Fake Out", type: "Normal", kind: "dash", power: 0.9, cd: 6, range: 210, status: { kind: "par", chance: 0.9 }, desc: "A startling smack that locks the foe up." }),
    m({ id: "taunt", name: "Taunt", type: "Dark", kind: "bolt", power: 0.3, cd: 6, range: 400, windup: 0.3, status: { kind: "cnf", chance: 0.9 }, desc: "A jeer that leaves the foe seeing red." }),
    m({ id: "courtchange", name: "Court Change", type: "Normal", kind: "nova", power: 0.8, cd: 9, range: 210, windup: 0.3, desc: "A swirl that wipes the foes' floor hazards away." }),
    m({ id: "archaicbeam", name: "Archaic Beam", type: "Rock", kind: "bolt", power: 2.4, cd: 6, range: 500, windup: 0.5, pierce: true, desc: "A beam of ancient rock." }),
    m({ id: "trick", name: "Trick", type: "Psychic", kind: "dash", power: 0.5, cd: 8, range: 240, status: { kind: "cnf", chance: 0.7 }, desc: "A sleight of hand that muddles the foe." }),
    m({ id: "rockpolish", name: "Rock Polish", type: "Rock", kind: "buff", power: 1, cd: 11, boost: { spe: 1.8 }, dur: 12, desc: "Polish up: Speed sharply up." }),
    m({ id: "tailwhip", name: "Tail Whip", type: "Normal", kind: "nova", power: 0.5, cd: 3, range: 140, desc: "A cute swing that bats nearby foes." }),
    m({ id: "sandattack", name: "Sand Attack", type: "Ground", kind: "spread", power: 0.4, cd: 3.2, n: 3, speed: 460, status: { kind: "cnf", chance: 0.35 }, desc: "A fling of sand that can confuse." }),
  ].map((d) => [d.id, d]),
);

export type Species = {
  id: string; //       the sprite name
  num: number;
  name: string;
  types: string[];
  /** hp, atk, def, spa, spd, spe (base stats) */
  bs: [number, number, number, number, number, number];
  moves: [string, string, string, string];
  role: "brawler" | "shooter" | "bomber";
  /** Bigger Pokémon get a bigger body. */
  size: number;
  blurb: string;
  /** Needs this wave reached in Survival before it can be played. */
  unlock?: number;
};

export const ROSTER: Species[] = [
  { id: "charizard", num: 6, name: "Charizard", types: ["Fire", "Flying"], bs: [78, 84, 78, 109, 85, 100], moves: ["flamethrower", "airslash", "flamewheel", "fireblast"], role: "shooter", size: 30, blurb: "Burning streams and a big finishing blast." },
  { id: "blastoise", num: 9, name: "Blastoise", types: ["Water"], bs: [79, 83, 100, 85, 105, 78], moves: ["waterpulse", "hydropump", "surf", "protect"], role: "shooter", size: 30, blurb: "Sturdy. Push foes away and block when pressed." },
  { id: "venusaur", num: 3, name: "Venusaur", types: ["Grass", "Poison"], bs: [80, 82, 83, 100, 100, 80], moves: ["razorleaf", "solarbeam", "sludgebomb", "synthesis"], role: "bomber", size: 30, blurb: "Leaves, a long beam, poison, and self-healing." },
  { id: "pikachu", num: 25, name: "Pikachu", types: ["Electric"], bs: [35, 55, 40, 50, 50, 90], moves: ["thundershock", "quickattack", "thunderbolt", "thunder"], role: "shooter", size: 20, blurb: "Small and fast. Hard to hit, quick to strike." },
  { id: "gengar", num: 94, name: "Gengar", types: ["Ghost", "Poison"], bs: [60, 65, 60, 130, 75, 110], moves: ["shadowball", "shadowsneak", "sludgebomb", "darkpulse"], role: "bomber", size: 26, blurb: "Slippery and strong, but fragile." },
  { id: "lucario", num: 448, name: "Lucario", types: ["Fighting", "Steel"], bs: [70, 110, 70, 115, 70, 90], moves: ["aurasphere", "bulletpunch", "closecombat", "swordsdance"], role: "brawler", size: 26, blurb: "Close combat and a homing sphere. Great combos." },
  { id: "garchomp", num: 445, name: "Garchomp", types: ["Dragon", "Ground"], bs: [108, 130, 95, 80, 85, 102], moves: ["dragonrush", "earthquake", "stoneedge", "dig"], role: "brawler", size: 30, blurb: "Fast, tough and heavy-handed. Digs under the floor." },
  { id: "gardevoir", num: 282, name: "Gardevoir", types: ["Psychic", "Fairy"], bs: [68, 65, 65, 125, 115, 80], moves: ["psybeam", "moonblast", "calmmind", "shadowball"], role: "bomber", size: 26, blurb: "Moonlight and focus for slow, heavy hits." },
  { id: "alakazam", num: 65, name: "Alakazam", types: ["Psychic"], bs: [55, 50, 45, 135, 95, 120], moves: ["psybeam", "psychic", "recover", "shadowball"], role: "shooter", size: 24, blurb: "Very fast, very fragile. Heals itself." },
  { id: "dragonite", num: 149, name: "Dragonite", types: ["Dragon", "Flying"], bs: [91, 134, 95, 100, 100, 80], moves: ["dragonpulse", "dragonrush", "hyperbeam", "protect"], role: "brawler", size: 32, blurb: "A huge charge and an even bigger beam." },
  { id: "scizor", num: 212, name: "Scizor", types: ["Bug", "Steel"], bs: [70, 130, 100, 55, 80, 65], moves: ["bulletpunch", "xscissor", "swordsdance", "flashcannon"], role: "brawler", size: 26, blurb: "Power up, then rush in." },
  { id: "gyarados", num: 130, name: "Gyarados", types: ["Water", "Flying"], bs: [95, 125, 79, 60, 100, 81], moves: ["hydropump", "crunch", "dragonpulse", "surf"], role: "brawler", size: 34, blurb: "Wide and wild." },
  { id: "umbreon", num: 197, name: "Umbreon", types: ["Dark"], bs: [95, 65, 110, 60, 130, 65], moves: ["darkpulse", "quickattack", "protect", "recover"], role: "shooter", size: 24, blurb: "A tank that outlasts anyone." },
  { id: "tyranitar", num: 248, name: "Tyranitar", types: ["Rock", "Dark"], bs: [100, 134, 110, 95, 100, 61], moves: ["stoneedge", "crunch", "earthquake", "rockslide"], role: "brawler", size: 32, blurb: "Slow, strong and everywhere at once." },
  { id: "blaziken", num: 257, name: "Blaziken", types: ["Fire", "Fighting"], bs: [80, 120, 70, 110, 70, 80], moves: ["flamethrower", "blazekick", "closecombat", "swordsdance"], role: "brawler", size: 28, blurb: "Kicks and flames. Power up, then pile on." },
  { id: "greninja", num: 658, name: "Greninja", types: ["Water", "Dark"], bs: [72, 95, 67, 103, 71, 122], moves: ["watershuriken", "nightslash", "icebeam", "darkpulse"], role: "shooter", size: 24, blurb: "Very fast. Throws stars, slips in with a slash." },
  { id: "metagross", num: 376, name: "Metagross", types: ["Steel", "Psychic"], bs: [80, 135, 130, 95, 90, 70], moves: ["meteormash", "zenheadbutt", "earthquake", "flashcannon"], role: "brawler", size: 32, blurb: "A slow, heavy wall of metal." },
  { id: "salamence", num: 373, name: "Salamence", types: ["Dragon", "Flying"], bs: [95, 135, 80, 110, 80, 100], moves: ["dragonpulse", "aerialace", "dracometeor", "outrage"], role: "brawler", size: 32, blurb: "Meteors from above and a furious burst." },
  { id: "jolteon", num: 135, name: "Jolteon", types: ["Electric"], bs: [65, 65, 60, 110, 95, 130], moves: ["thundershock", "thunderbolt", "quickattack", "wildcharge"], role: "shooter", size: 22, blurb: "The fastest of all. Sparks everywhere." },
  { id: "arcanine", num: 59, name: "Arcanine", types: ["Fire"], bs: [90, 110, 80, 100, 80, 95], moves: ["flamethrower", "flareblitz", "extremespeed", "fireblast"], role: "brawler", size: 28, blurb: "Charges across the whole arena." },
  { id: "lapras", num: 131, name: "Lapras", types: ["Water", "Ice"], bs: [130, 85, 80, 85, 95, 60], moves: ["waterpulse", "icebeam", "surf", "blizzard"], role: "shooter", size: 32, blurb: "Big HP. Freezes foes solid." },
  { id: "machamp", num: 68, name: "Machamp", types: ["Fighting"], bs: [90, 130, 80, 65, 85, 55], moves: ["crosschop", "dynamicpunch", "stoneedge", "protect"], role: "brawler", size: 30, blurb: "Four fists. Slow, but crushing." },
  { id: "snorlax", num: 143, name: "Snorlax", types: ["Normal"], bs: [160, 110, 65, 65, 110, 30], moves: ["bodyslam", "earthquake", "hyperbeam", "rest"], role: "brawler", size: 34, blurb: "A mountain of HP. Sleeps off any damage." },
  { id: "sceptile", num: 254, name: "Sceptile", types: ["Grass"], bs: [70, 85, 65, 105, 85, 120], moves: ["leafblade", "leafstorm", "dragonpulse", "aerialace"], role: "shooter", size: 26, blurb: "Quick blades and a storm of leaves." },
  { id: "dragapult", num: 887, name: "Dragapult", types: ["Dragon", "Ghost"], bs: [88, 120, 75, 100, 75, 142], moves: ["dragonpulse", "shadowball", "phantomforce", "dracometeor"], role: "bomber", size: 28, blurb: "Blindingly fast, with a meteor to finish." },
  { id: "aegislash", num: 681, name: "Aegislash", types: ["Steel", "Ghost"], bs: [60, 50, 140, 50, 140, 60], moves: ["shadowclaw", "flashcannon", "kingsshield", "swordsdance"], role: "brawler", size: 26, blurb: "Hold the shield, then strike." },
  { id: "absol", num: 359, name: "Absol", types: ["Dark"], bs: [65, 130, 60, 75, 60, 75], moves: ["nightslash", "shadowclaw", "swordsdance", "aerialace"], role: "brawler", size: 26, blurb: "A sharp, fast cutter. Mega Absol Z waits for you." },
  { id: "clefable", num: 36, name: "Clefable", types: ["Fairy"], bs: [95, 70, 73, 95, 90, 60], moves: ["moonblast", "psybeam", "calmmind", "recover"], role: "bomber", size: 26, blurb: "Moonlight, patience and self-healing." },
  { id: "starmie", num: 121, name: "Starmie", types: ["Water", "Psychic"], bs: [60, 75, 85, 100, 85, 115], moves: ["waterpulse", "psychic", "icebeam", "recover"], role: "shooter", size: 24, blurb: "Fast, bright and tricky to pin down." },
  { id: "victreebel", num: 71, name: "Victreebel", types: ["Grass", "Poison"], bs: [80, 105, 65, 100, 70, 70], moves: ["razorleaf", "sludgebomb", "leafblade", "synthesis"], role: "bomber", size: 28, blurb: "Leaves and poison from a distance." },
  { id: "meganium", num: 154, name: "Meganium", types: ["Grass"], bs: [80, 82, 100, 83, 100, 80], moves: ["razorleaf", "solarbeam", "bodyslam", "synthesis"], role: "shooter", size: 30, blurb: "Steady, tough and gentle healing." },
  { id: "feraligatr", num: 160, name: "Feraligatr", types: ["Water"], bs: [85, 105, 100, 79, 83, 78], moves: ["waterpulse", "crunch", "surf", "swordsdance"], role: "brawler", size: 30, blurb: "Bites hard once it is powered up." },
  { id: "emboar", num: 500, name: "Emboar", types: ["Fire", "Fighting"], bs: [110, 123, 65, 100, 65, 65], moves: ["flamethrower", "flareblitz", "crosschop", "fireblast"], role: "brawler", size: 32, blurb: "A heavy fire fighter with big HP." },
  { id: "excadrill", num: 530, name: "Excadrill", types: ["Ground", "Steel"], bs: [110, 135, 60, 50, 65, 88], moves: ["bulletpunch", "dig", "stoneedge", "swordsdance"], role: "brawler", size: 28, blurb: "Drills through anything at speed, even under the floor." },
  { id: "chandelure", num: 609, name: "Chandelure", types: ["Ghost", "Fire"], bs: [60, 55, 90, 145, 90, 80], moves: ["shadowball", "flamethrower", "fireblast", "calmmind"], role: "bomber", size: 26, blurb: "Ghost fire. Fragile, with a huge reach." },
  { id: "chesnaught", num: 652, name: "Chesnaught", types: ["Grass", "Fighting"], bs: [88, 107, 122, 74, 75, 64], moves: ["leafblade", "dynamicpunch", "kingsshield", "synthesis"], role: "brawler", size: 30, blurb: "A spiky wall that hits back." },
  { id: "delphox", num: 655, name: "Delphox", types: ["Fire", "Psychic"], bs: [75, 69, 72, 114, 100, 104], moves: ["flamethrower", "psybeam", "fireblast", "calmmind"], role: "shooter", size: 26, blurb: "Fire and mind, from a safe distance." },
  { id: "hawlucha", num: 701, name: "Hawlucha", types: ["Fighting", "Flying"], bs: [78, 92, 75, 74, 63, 118], moves: ["aerialace", "closecombat", "bravebird", "swordsdance"], role: "brawler", size: 24, blurb: "A flying wrestler. Dive in, then dive out." },
  { id: "skarmory", num: 227, name: "Skarmory", types: ["Steel", "Flying"], bs: [65, 80, 140, 40, 70, 70], moves: ["airslash", "flashcannon", "bravebird", "protect"], role: "shooter", size: 28, blurb: "Steel wings. Very hard to hurt." },
  { id: "froslass", num: 478, name: "Froslass", types: ["Ice", "Ghost"], bs: [70, 80, 70, 80, 70, 110], moves: ["icebeam", "shadowball", "blizzard", "shadowsneak"], role: "shooter", size: 24, blurb: "Cold and quick. Freezes what it touches." },
  { id: "mimikyu", num: 778, name: "Mimikyu", types: ["Ghost", "Fairy"], bs: [55, 90, 80, 50, 105, 96], moves: ["shadowclaw", "moonblast", "swordsdance", "shadowsneak"], role: "brawler", size: 22, blurb: "Small, spooky, and terribly strong in a Z-Move." },
  { id: "corviknight", num: 823, name: "Corviknight", types: ["Flying", "Steel"], bs: [98, 87, 105, 53, 85, 67], moves: ["bravebird", "flashcannon", "aerialace", "kingsshield"], role: "brawler", size: 32, blurb: "An armoured crow. Gigantamax is a sight." },
  { id: "hydreigon", num: 635, name: "Hydreigon", types: ["Dark", "Dragon"], bs: [92, 105, 90, 125, 90, 98], moves: ["darkpulse", "dragonpulse", "dracometeor", "flashcannon"], role: "bomber", size: 30, blurb: "Three heads, three kinds of trouble." },
  { id: "kommoo", num: 784, name: "Kommo-o", types: ["Dragon", "Fighting"], bs: [75, 110, 125, 100, 105, 85], moves: ["dragonpulse", "closecombat", "outrage", "swordsdance"], role: "brawler", size: 30, blurb: "Scales that ring. Great Z-Move." },
  { id: "zeraora", num: 807, name: "Zeraora", types: ["Electric"], bs: [88, 112, 75, 102, 80, 143], moves: ["wildcharge", "thunderbolt", "quickattack", "aurasphere"], role: "brawler", size: 24, blurb: "The fastest of the fast. Mega Zeraora is out of this world." },
  { id: "darkrai", num: 491, name: "Darkrai", types: ["Dark"], bs: [70, 90, 90, 135, 90, 125], moves: ["darkpulse", "shadowball", "nightslash", "calmmind"], role: "bomber", size: 26, blurb: "Nightmares in the arena." },
  { id: "heatran", num: 485, name: "Heatran", types: ["Fire", "Steel"], bs: [91, 90, 106, 130, 106, 77], moves: ["flamethrower", "flashcannon", "earthquake", "protect"], role: "shooter", size: 30, blurb: "A molten tank." },
  { id: "golurk", num: 623, name: "Golurk", types: ["Ground", "Ghost"], bs: [89, 124, 80, 55, 80, 55], moves: ["earthquake", "shadowclaw", "dynamicpunch", "stoneedge"], role: "brawler", size: 34, blurb: "A giant that shakes the floor." },
  { id: "raichu", num: 26, name: "Raichu", types: ["Electric"], bs: [60, 90, 55, 90, 80, 110], moves: ["thundershock", "thunderbolt", "quickattack", "wildcharge"], role: "shooter", size: 24, blurb: "Mega Raichu X or Y for a shock finish." },
  { id: "staraptor", num: 398, name: "Staraptor", types: ["Normal", "Flying"], bs: [85, 120, 70, 50, 60, 100], moves: ["bravebird", "aerialace", "closecombat", "extremespeed"], role: "brawler", size: 28, blurb: "Divebombs from every direction." },
  { id: "baxcalibur", num: 998, name: "Baxcalibur", types: ["Dragon", "Ice"], bs: [115, 145, 92, 75, 86, 87], moves: ["icebeam", "dragonrush", "blizzard", "outrage"], role: "brawler", size: 32, blurb: "Ice and dragon fury." },
  { id: "chimecho", num: 358, name: "Chimecho", types: ["Psychic"], bs: [75, 50, 80, 95, 90, 65], moves: ["psychic", "psybeam", "recover", "calmmind"], role: "bomber", size: 20, blurb: "A tiny bell with a big mind." },
  { id: "crabominable", num: 740, name: "Crabominable", types: ["Fighting", "Ice"], bs: [97, 132, 77, 62, 67, 43], moves: ["dynamicpunch", "crosschop", "icebeam", "blizzard"], role: "brawler", size: 32, blurb: "Frozen fists." },
  { id: "golisopod", num: 768, name: "Golisopod", types: ["Bug", "Water"], bs: [75, 125, 140, 60, 90, 40], moves: ["xscissor", "waterpulse", "closecombat", "protect"], role: "brawler", size: 30, blurb: "Armour first, claws second." },
  { id: "scovillain", num: 952, name: "Scovillain", types: ["Grass", "Fire"], bs: [65, 108, 65, 108, 65, 75], moves: ["flamethrower", "razorleaf", "solarbeam", "synthesis"], role: "shooter", size: 26, blurb: "Spicy two-faced attacker." },
  { id: "glimmora", num: 970, name: "Glimmora", types: ["Rock", "Poison"], bs: [83, 55, 90, 130, 81, 86], moves: ["sludgebomb", "rockslide", "stoneedge", "darkpulse"], role: "bomber", size: 26, blurb: "Crystal blasts from above." },
  { id: "tatsugiri", num: 978, name: "Tatsugiri", types: ["Dragon", "Water"], bs: [68, 50, 60, 120, 95, 82], moves: ["dragonpulse", "hydropump", "dracometeor", "calmmind"], role: "shooter", size: 20, blurb: "Small, but it sits in a very big dragon." },
  { id: "meowstic", num: 678, name: "Meowstic", types: ["Psychic"], bs: [74, 48, 76, 83, 81, 104], moves: ["psybeam", "shadowball", "calmmind", "recover"], role: "shooter", size: 22, blurb: "Quick psychic cat." },
  { id: "magearna", num: 801, name: "Magearna", types: ["Steel", "Fairy"], bs: [80, 95, 115, 130, 115, 65], moves: ["flashcannon", "moonblast", "shadowball", "kingsshield"], role: "bomber", size: 28, blurb: "A wind-up wonder. Mega form too." },
  { id: "mewtwo", num: 150, name: "Mewtwo", types: ["Psychic"], bs: [106, 110, 90, 154, 90, 130], moves: ["psystrike", "shadowball", "psychicgrip", "recover"], role: "shooter", size: 30, blurb: "The first boss. Reach wave 5 to play as it.", unlock: 5 },
  { id: "rayquaza", num: 384, name: "Rayquaza", types: ["Dragon", "Flying"], bs: [105, 150, 90, 150, 90, 95], moves: ["dragonpulse", "dracometeor", "aerialace", "outrage"], role: "brawler", size: 34, blurb: "The sky boss. Reach wave 10 to play as it.", unlock: 10 },
  { id: "onix", num: 95, name: "Onix", types: ["Rock", "Ground"], bs: [65, 75, 160, 35, 50, 70], moves: ["rockslide", "irontail", "earthquake", "protect"], role: "brawler", size: 38, blurb: "A giant rock snake. Slow to hurt, heavy to meet." },
  { id: "steelix", num: 208, name: "Steelix", types: ["Steel", "Ground"], bs: [75, 85, 200, 55, 65, 30], moves: ["ironhead", "earthquake", "stoneedge", "irondefense"], role: "brawler", size: 40, blurb: "An iron serpent with a huge guard." },
  { id: "sandaconda", num: 844, name: "Sandaconda", types: ["Ground"], bs: [72, 107, 125, 65, 70, 71], moves: ["earthpower", "highhorsepower", "stoneedge", "protect"], role: "brawler", size: 34, blurb: "A sand snake that coils and crushes." },
  { id: "lugia", num: 249, name: "Lugia", types: ["Psychic", "Flying"], bs: [106, 90, 130, 90, 154, 110], moves: ["aeroblast", "psychic", "hydropump", "roost"], role: "bomber", size: 36, blurb: "Legendary guardian of the seas. A cutting blast of air." },
  { id: "hooh", num: 250, name: "Ho-Oh", types: ["Fire", "Flying"], bs: [106, 130, 90, 110, 154, 90], moves: ["sacredfire", "bravebird", "earthquake", "recover"], role: "brawler", size: 36, blurb: "Legendary rainbow bird with holy flame." },
  { id: "kyogre", num: 382, name: "Kyogre", types: ["Water"], bs: [100, 100, 90, 150, 140, 90], moves: ["originpulse", "waterspout", "icebeam", "calmmind"], role: "bomber", size: 38, blurb: "Legendary sea. Primal Reversion makes it vast." },
  { id: "groudon", num: 383, name: "Groudon", types: ["Ground"], bs: [100, 150, 140, 100, 90, 90], moves: ["precipiceblades", "eruption", "stoneedge", "swordsdance"], role: "brawler", size: 38, blurb: "Legendary continent. Primal Reversion sets it ablaze." },
  { id: "dialga", num: 483, name: "Dialga", types: ["Steel", "Dragon"], bs: [100, 120, 120, 150, 100, 90], moves: ["roaroftime", "flashcannon", "dracometeor", "irondefense"], role: "bomber", size: 36, blurb: "Legendary master of time." },
  { id: "palkia", num: 484, name: "Palkia", types: ["Water", "Dragon"], bs: [90, 120, 100, 150, 120, 100], moves: ["spacialrend", "hydropump", "dragonpulse", "surf"], role: "bomber", size: 36, blurb: "Legendary master of space." },
  { id: "giratina", num: 487, name: "Giratina", types: ["Ghost", "Dragon"], bs: [150, 100, 120, 100, 120, 90], moves: ["shadowforce", "dragonclaw", "shadowball", "dragonpulse"], role: "brawler", size: 36, blurb: "Legendary ruler of the Distortion World." },
  { id: "arceus", num: 493, name: "Arceus", types: ["Normal"], bs: [120, 120, 120, 120, 120, 120], moves: ["judgment", "hyperbeam", "extremespeed", "recover"], role: "bomber", size: 34, blurb: "The original one. Judgment for all.", unlock: 15 },
  { id: "mew", num: 151, name: "Mew", types: ["Psychic"], bs: [100, 100, 100, 100, 100, 100], moves: ["psychic", "aurasphere", "shadowball", "calmmind"], role: "shooter", size: 20, blurb: "Small, mythical and able to do anything." },
  { id: "raikou", num: 243, name: "Raikou", types: ["Electric"], bs: [90, 85, 75, 115, 100, 115], moves: ["thunderbolt", "thunder", "extremespeed", "crunch"], role: "shooter", size: 28, blurb: "Legendary thunder beast." },
  { id: "entei", num: 244, name: "Entei", types: ["Fire"], bs: [115, 115, 85, 90, 75, 100], moves: ["sacredfire", "flareblitz", "extremespeed", "earthquake"], role: "brawler", size: 30, blurb: "Legendary volcano beast." },
  { id: "suicune", num: 245, name: "Suicune", types: ["Water"], bs: [100, 75, 115, 90, 115, 85], moves: ["hydropump", "icebeam", "surf", "calmmind"], role: "shooter", size: 30, blurb: "Legendary north wind." },
  { id: "latias", num: 380, name: "Latias", types: ["Dragon", "Psychic"], bs: [80, 80, 90, 110, 130, 110], moves: ["dragonpulse", "psyshock", "dracometeor", "recover"], role: "shooter", size: 26, blurb: "Swift and kind. Becomes a Mega." },
  { id: "latios", num: 381, name: "Latios", types: ["Dragon", "Psychic"], bs: [80, 90, 80, 130, 110, 110], moves: ["dragonpulse", "psyshock", "dracometeor", "calmmind"], role: "shooter", size: 26, blurb: "Fast and sharp. Becomes a Mega." },
  { id: "deoxys", num: 386, name: "Deoxys", types: ["Psychic"], bs: [50, 150, 50, 150, 50, 150], moves: ["psystrike", "zenheadbutt", "shadowball", "extremespeed"], role: "shooter", size: 24, blurb: "Glass cannon from space." },
  { id: "reshiram", num: 643, name: "Reshiram", types: ["Dragon", "Fire"], bs: [100, 120, 100, 150, 120, 90], moves: ["fusionflare", "dragonpulse", "outrage", "flamethrower"], role: "bomber", size: 36, blurb: "Legendary white dragon of truth." },
  { id: "zekrom", num: 644, name: "Zekrom", types: ["Dragon", "Electric"], bs: [100, 150, 120, 120, 100, 90], moves: ["boltstrike", "dragonclaw", "outrage", "wildcharge"], role: "brawler", size: 36, blurb: "Legendary black dragon of ideals." },
  { id: "kyurem", num: 646, name: "Kyurem", types: ["Dragon", "Ice"], bs: [125, 130, 90, 130, 90, 95], moves: ["icebeam", "dragonpulse", "glaciate", "outrage"], role: "bomber", size: 36, blurb: "Legendary frozen dragon." },
  { id: "xerneas", num: 716, name: "Xerneas", types: ["Fairy"], bs: [126, 131, 95, 131, 98, 99], moves: ["moonblast", "dazzlinggleam", "geomancy", "closecombat"], role: "bomber", size: 34, blurb: "Legendary life-giver." },
  { id: "yveltal", num: 717, name: "Yveltal", types: ["Dark", "Flying"], bs: [126, 131, 95, 131, 98, 99], moves: ["darkpulse", "hurricane", "oblivionwing", "nightdaze"], role: "bomber", size: 36, blurb: "Legendary destroyer." },
  { id: "solgaleo", num: 791, name: "Solgaleo", types: ["Psychic", "Steel"], bs: [137, 137, 107, 113, 89, 97], moves: ["meteormash", "zenheadbutt", "flareblitz", "flashcannon"], role: "brawler", size: 34, blurb: "Legendary beast of the sun." },
  { id: "lunala", num: 792, name: "Lunala", types: ["Psychic", "Ghost"], bs: [137, 113, 89, 137, 107, 97], moves: ["moongeistbeam", "psyshock", "moonblast", "shadowball"], role: "bomber", size: 36, blurb: "Legendary beast of the moon." },
  { id: "necrozma", num: 800, name: "Necrozma", types: ["Psychic"], bs: [97, 107, 101, 127, 89, 79], moves: ["prismaticlaser", "photongeyser", "flashcannon", "calmmind"], role: "bomber", size: 30, blurb: "A prism that devours light.", unlock: 12 },
  { id: "zacian", num: 888, name: "Zacian", types: ["Fairy"], bs: [92, 120, 115, 80, 115, 138], moves: ["playrough", "ironhead", "closecombat", "swordsdance"], role: "brawler", size: 30, blurb: "Legendary hero with a blade." },
  { id: "zamazenta", num: 889, name: "Zamazenta", types: ["Fighting"], bs: [92, 120, 115, 80, 115, 138], moves: ["closecombat", "ironhead", "crunch", "irondefense"], role: "brawler", size: 30, blurb: "Legendary hero with a shield." },
  { id: "eternatus", num: 890, name: "Eternatus", types: ["Poison", "Dragon"], bs: [140, 85, 95, 145, 95, 130], moves: ["eternabeam", "sludgebomb", "dracometeor", "flamethrower"], role: "bomber", size: 40, blurb: "The enormous source of the Darkest Day.", unlock: 15 },
  { id: "zygarde", num: 718, name: "Zygarde", types: ["Dragon", "Ground"], bs: [108, 100, 121, 81, 95, 95], moves: ["precipiceblades", "dragonpulse", "outrage", "protect"], role: "brawler", size: 34, blurb: "Legendary order keeper." },
  { id: "diancie", num: 719, name: "Diancie", types: ["Rock", "Fairy"], bs: [50, 100, 150, 100, 150, 50], moves: ["diamondstorm", "moonblast", "powergem", "protect"], role: "bomber", size: 22, blurb: "A jewel that becomes a Mega." },
  { id: "marshadow", num: 802, name: "Marshadow", types: ["Fighting", "Ghost"], bs: [90, 125, 80, 90, 90, 125], moves: ["shadowclaw", "closecombat", "spectralthief", "aurasphere"], role: "brawler", size: 22, blurb: "A shadow with its own Z-Move." },
  { id: "tapukoko", num: 785, name: "Tapu Koko", types: ["Electric", "Fairy"], bs: [70, 115, 85, 95, 75, 130], moves: ["wildcharge", "dazzlinggleam", "thunderbolt", "playrough"], role: "shooter", size: 24, blurb: "Island guardian. Swift and sparky." },
  { id: "tornadus", num: 641, name: "Tornadus", types: ["Flying"], bs: [79, 115, 70, 125, 80, 111], moves: ["hurricane", "airslash", "darkpulse", "extrasensory"], role: "shooter", size: 26, blurb: "Storm genie. Its Therian forme is a hurricane in person." },
  { id: "thundurus", num: 642, name: "Thundurus", types: ["Electric", "Flying"], bs: [79, 115, 70, 125, 80, 111], moves: ["thunderbolt", "thunder", "airslash", "nastyplot"], role: "shooter", size: 26, blurb: "Bolt genie. Wildbolt Storm in its Therian forme." },
  { id: "landorus", num: 645, name: "Landorus", types: ["Ground", "Flying"], bs: [89, 125, 90, 115, 80, 101], moves: ["earthpower", "stoneedge", "airslash", "closecombat"], role: "brawler", size: 28, blurb: "Fertile genie. Therian forme hits like a quake." },
  { id: "enamorus", num: 905, name: "Enamorus", types: ["Fairy", "Flying"], bs: [74, 115, 70, 135, 80, 106], moves: ["moonblast", "airslash", "earthpower", "dazzlinggleam"], role: "shooter", size: 26, blurb: "Love genie of the springtime wind." },
  { id: "shaymin", num: 492, name: "Shaymin", types: ["Grass"], bs: [100, 100, 100, 100, 100, 100], moves: ["energyball", "airslash", "synthesis", "earthpower"], role: "shooter", size: 20, blurb: "Gratitude Pokémon. Sky Forme grows wings." },
  { id: "hoopa", num: 720, name: "Hoopa", types: ["Psychic", "Ghost"], bs: [80, 110, 60, 150, 130, 70], moves: ["psychic", "shadowball", "focusblast", "nastyplot"], role: "bomber", size: 24, blurb: "Mischief Pokémon. Unbound, it is something else." },
  { id: "meloetta", num: 648, name: "Meloetta", types: ["Normal", "Psychic"], bs: [100, 77, 77, 128, 128, 90], moves: ["hypervoice", "psyshock", "focusblast", "shadowball"], role: "shooter", size: 22, blurb: "Melody Pokémon. Its Pirouette Forme fights with dance." },
  { id: "keldeo", num: 647, name: "Keldeo", types: ["Water", "Fighting"], bs: [91, 72, 90, 129, 90, 108], moves: ["hydropump", "sacredsword", "surf", "focusblast"], role: "shooter", size: 26, blurb: "Colt Pokémon. Resolute, its horn becomes a sword." },
  { id: "genesect", num: 649, name: "Genesect", types: ["Bug", "Steel"], bs: [71, 120, 95, 120, 95, 99], moves: ["xscissor", "ironhead", "flashcannon", "bugbuzz"], role: "shooter", size: 26, blurb: "Paleozoic Pokémon. Four Drives, four cannons." },
  { id: "calyrex", num: 898, name: "Calyrex", types: ["Psychic", "Grass"], bs: [100, 80, 80, 80, 80, 80], moves: ["psychic", "gigadrain", "leafstorm", "protect"], role: "bomber", size: 26, blurb: "King of Bountiful Harvests. It rides Glastrier or Spectrier." },
  { id: "ogerpon", num: 1017, name: "Ogerpon", types: ["Grass"], bs: [80, 120, 84, 60, 96, 110], moves: ["woodhammer", "playrough", "knockoff", "swordsdance"], role: "brawler", size: 22, blurb: "Mask Pokémon. Three masks, three elements." },
  { id: "terapagos", num: 1024, name: "Terapagos", types: ["Normal"], bs: [90, 65, 85, 65, 85, 60], moves: ["hypervoice", "powergem", "earthpower", "protect"], role: "bomber", size: 24, blurb: "Tera Pokémon. Terastal, then Stellar." },
  { id: "articuno", num: 144, name: "Articuno", types: ["Ice", "Flying"], bs: [90, 85, 100, 95, 125, 85], moves: ["icebeam", "airslash", "freezedry", "roost"], role: "shooter", size: 28, blurb: "Freeze Pokémon. Galarian Articuno is a psychic bird." },
  { id: "zapdos", num: 145, name: "Zapdos", types: ["Electric", "Flying"], bs: [90, 90, 85, 125, 90, 100], moves: ["thunderbolt", "airslash", "heatwave", "roost"], role: "shooter", size: 28, blurb: "Electric Pokémon. Galarian Zapdos kicks." },
  { id: "moltres", num: 146, name: "Moltres", types: ["Fire", "Flying"], bs: [90, 100, 90, 125, 85, 90], moves: ["flamethrower", "airslash", "heatwave", "roost"], role: "shooter", size: 28, blurb: "Flame Pokémon. Galarian Moltres burns dark." },
  { id: "zarude", num: 893, name: "Zarude", types: ["Dark", "Grass"], bs: [105, 120, 105, 70, 95, 105], moves: ["knockoff", "woodhammer", "closecombat", "bulkup"], role: "brawler", size: 26, blurb: "Rogue Monkey Pokémon. Dada's vines still bite." },
  { id: "vaporeon", num: 134, name: "Vaporeon", types: ["Water"], bs: [130, 65, 60, 110, 95, 65], moves: ["hydropump", "icebeam", "surf", "aquajet"], role: "shooter", size: 24, blurb: "Bubble jet Pokémon. Melts into water." },
  { id: "flareon", num: 136, name: "Flareon", types: ["Fire"], bs: [65, 130, 60, 95, 110, 65], moves: ["flareblitz", "firepunch", "superpower", "quickattack"], role: "brawler", size: 24, blurb: "Flame Pokémon. Fluffy and fierce." },
  { id: "espeon", num: 196, name: "Espeon", types: ["Psychic"], bs: [65, 65, 60, 130, 95, 110], moves: ["psychic", "shadowball", "dazzlinggleam", "calmmind"], role: "shooter", size: 24, blurb: "Sun Pokémon. Reads the next move." },
  { id: "leafeon", num: 470, name: "Leafeon", types: ["Grass"], bs: [65, 110, 130, 60, 65, 95], moves: ["leafblade", "xscissor", "swordsdance", "quickattack"], role: "brawler", size: 24, blurb: "Verdant Pokémon. Sharp as a leaf." },
  { id: "glaceon", num: 471, name: "Glaceon", types: ["Ice"], bs: [65, 60, 110, 130, 95, 65], moves: ["icebeam", "blizzard", "freezedry", "shadowball"], role: "shooter", size: 24, blurb: "Fresh Snow Pokémon. Frost on its fur." },
  { id: "sylveon", num: 700, name: "Sylveon", types: ["Fairy"], bs: [95, 65, 65, 110, 130, 60], moves: ["moonblast", "hypervoice", "dazzlinggleam", "calmmind"], role: "shooter", size: 24, blurb: "Intertwining Pokémon. Ribbons that calm and strike." },
  { id: "ninetales", num: 38, name: "Ninetales", types: ["Fire"], bs: [73, 76, 75, 81, 100, 100], moves: ["flamethrower", "heatwave", "nastyplot", "willowisp"], role: "shooter", size: 26, blurb: "Fox Pokémon. Alolan Ninetales rules the snow." },
  { id: "typhlosion", num: 157, name: "Typhlosion", types: ["Fire"], bs: [78, 84, 78, 109, 85, 100], moves: ["eruption", "flamethrower", "focusblast", "shadowball"], role: "bomber", size: 28, blurb: "Volcano Pokémon. Hisuian Typhlosion burns with ghost fire." },
  { id: "goodra", num: 706, name: "Goodra", types: ["Dragon"], bs: [90, 100, 70, 110, 150, 80], moves: ["dracometeor", "dragonpulse", "sludgebomb", "thunderbolt"], role: "bomber", size: 30, blurb: "Soft Tissue Pokémon. Sticky and strong." },
  { id: "togekiss", num: 468, name: "Togekiss", types: ["Fairy", "Flying"], bs: [85, 50, 95, 120, 115, 80], moves: ["airslash", "moonblast", "aurasphere", "roost"], role: "shooter", size: 26, blurb: "Jubilee Pokémon. Brings luck to the kind." },
  { id: "zoroark", num: 571, name: "Zoroark", types: ["Dark"], bs: [60, 105, 60, 120, 60, 105], moves: ["nightslash", "darkpulse", "flamethrower", "focusblast"], role: "shooter", size: 26, blurb: "Illusion Fox Pokémon. Hisuian Zoroark is a ghost." },
  { id: "blissey", num: 242, name: "Blissey", types: ["Normal"], bs: [255, 10, 10, 75, 135, 55], moves: ["hypervoice", "moonblast", "recover", "toxic"], role: "bomber", size: 26, blurb: "Happiness Pokémon. Very hard to bring down." },
  { id: "meowscarada", num: 908, name: "Meowscarada", types: ["Grass", "Dark"], bs: [76, 110, 70, 81, 70, 123], moves: ["leafblade", "knockoff", "nightslash", "swordsdance"], role: "brawler", size: 24, blurb: "Magician Pokémon. A flower trick, then a slash." },
  { id: "skeledirge", num: 911, name: "Skeledirge", types: ["Fire", "Ghost"], bs: [104, 75, 100, 110, 75, 66], moves: ["flamethrower", "shadowball", "willowisp", "slackoff"], role: "bomber", size: 28, blurb: "Singer Pokémon. Its song burns." },
  { id: "quaquaval", num: 914, name: "Quaquaval", types: ["Water", "Fighting"], bs: [85, 120, 80, 85, 75, 85], moves: ["aquajet", "closecombat", "waterfall", "swordsdance"], role: "brawler", size: 26, blurb: "Dancer Pokémon. Dances through the fight." },
  { id: "kingambit", num: 983, name: "Kingambit", types: ["Dark", "Steel"], bs: [100, 135, 120, 60, 85, 50], moves: ["knockoff", "ironhead", "swordsdance", "nightslash"], role: "brawler", size: 28, blurb: "Big Blade Pokémon. Leads its army of Bisharp." },
  { id: "talonflame", num: 663, name: "Talonflame", types: ["Fire", "Flying"], bs: [78, 81, 71, 74, 69, 126], moves: ["bravebird", "flareblitz", "aerialace", "roost"], role: "brawler", size: 24, blurb: "Scorching Pokémon. A diving flame." },
  { id: "noivern", num: 715, name: "Noivern", types: ["Flying", "Dragon"], bs: [85, 70, 80, 97, 80, 123], moves: ["dragonpulse", "airslash", "hurricane", "boomburst"], role: "shooter", size: 26, blurb: "Sound Wave Pokémon. Its voice breaks stone." },
  { id: "mamoswine", num: 473, name: "Mamoswine", types: ["Ice", "Ground"], bs: [110, 130, 80, 70, 60, 80], moves: ["iciclecrash", "earthquake", "iceshard", "stoneedge"], role: "brawler", size: 30, blurb: "Twin Tusk Pokémon. A walking glacier." },
  { id: "magnezone", num: 462, name: "Magnezone", types: ["Electric", "Steel"], bs: [70, 70, 115, 130, 90, 60], moves: ["thunderbolt", "flashcannon", "discharge", "protect"], role: "shooter", size: 26, blurb: "Magnet Area Pokémon. Pulls the fight in." },
  { id: "electivire", num: 466, name: "Electivire", types: ["Electric"], bs: [75, 123, 67, 95, 85, 95], moves: ["wildcharge", "crosschop", "thunderpunch", "icepunch"], role: "brawler", size: 28, blurb: "Thunderbolt Pokémon. Punches with lightning." },
  { id: "gliscor", num: 472, name: "Gliscor", types: ["Ground", "Flying"], bs: [75, 95, 125, 45, 75, 95], moves: ["earthquake", "xscissor", "roost", "swordsdance"], role: "brawler", size: 24, blurb: "Fang Scorpion Pokémon. Glides silently." },
  { id: "ampharos", num: 181, name: "Ampharos", types: ["Electric"], bs: [90, 75, 85, 115, 90, 55], moves: ["thunderbolt", "dragonpulse", "powergem", "protect"], role: "shooter", size: 28, blurb: "A shining light that becomes a Mega." },
  { id: "heracross", num: 214, name: "Heracross", types: ["Bug", "Fighting"], bs: [80, 125, 75, 40, 95, 85], moves: ["megahorn", "closecombat", "stoneedge", "swordsdance"], role: "brawler", size: 26, blurb: "A horn charge. Becomes a Mega." },
  { id: "houndoom", num: 229, name: "Houndoom", types: ["Dark", "Fire"], bs: [75, 90, 50, 110, 80, 95], moves: ["flamethrower", "darkpulse", "crunch", "sludgebomb"], role: "shooter", size: 26, blurb: "Fire and dark. Becomes a Mega." },
  { id: "aggron", num: 306, name: "Aggron", types: ["Steel", "Rock"], bs: [70, 110, 180, 60, 60, 50], moves: ["ironhead", "earthquake", "rockslide", "protect"], role: "brawler", size: 30, blurb: "Iron armour. Becomes a Mega." },
  { id: "manectric", num: 310, name: "Manectric", types: ["Electric"], bs: [70, 75, 60, 105, 60, 105], moves: ["thunderbolt", "flamethrower", "wildcharge", "quickattack"], role: "shooter", size: 24, blurb: "Sparking speed. Becomes a Mega." },
  { id: "sharpedo", num: 319, name: "Sharpedo", types: ["Water", "Dark"], bs: [70, 120, 40, 95, 40, 95], moves: ["crunch", "waterfall", "darkpulse", "aquajet"], role: "brawler", size: 26, blurb: "A fast bite. Becomes a Mega." },
  { id: "camerupt", num: 323, name: "Camerupt", types: ["Fire", "Ground"], bs: [70, 100, 70, 105, 75, 40], moves: ["eruption", "earthpower", "flamethrower", "protect"], role: "bomber", size: 28, blurb: "A walking volcano. Becomes a Mega." },
  { id: "altaria", num: 334, name: "Altaria", types: ["Dragon", "Flying"], bs: [75, 70, 90, 70, 105, 80], moves: ["dragonpulse", "hurricane", "moonblast", "roost"], role: "shooter", size: 26, blurb: "A cloud-like dragon. Becomes a Mega." },
  { id: "banette", num: 354, name: "Banette", types: ["Ghost"], bs: [64, 115, 65, 83, 63, 65], moves: ["shadowclaw", "phantomforce", "shadowball", "swordsdance"], role: "brawler", size: 22, blurb: "A grudge doll. Becomes a Mega." },
  { id: "glalie", num: 362, name: "Glalie", types: ["Ice"], bs: [80, 80, 80, 80, 80, 80], moves: ["icebeam", "crunch", "blizzard", "earthquake"], role: "shooter", size: 24, blurb: "A floating ice face. Becomes a Mega." },
  { id: "lopunny", num: 428, name: "Lopunny", types: ["Normal"], bs: [65, 76, 84, 54, 96, 105], moves: ["extremespeed", "closecombat", "bodyslam", "quickattack"], role: "brawler", size: 22, blurb: "Quick kicks. Becomes a Mega." },
  { id: "gallade", num: 475, name: "Gallade", types: ["Psychic", "Fighting"], bs: [68, 125, 65, 65, 115, 80], moves: ["psychocut", "closecombat", "leafblade", "swordsdance"], role: "brawler", size: 26, blurb: "A blade knight. Becomes a Mega." },
  { id: "abomasnow", num: 460, name: "Abomasnow", types: ["Grass", "Ice"], bs: [90, 92, 75, 92, 85, 60], moves: ["blizzard", "woodhammer", "energyball", "icepunch"], role: "bomber", size: 30, blurb: "A snowy giant. Becomes a Mega." },
  { id: "pinsir", num: 127, name: "Pinsir", types: ["Bug"], bs: [65, 125, 100, 55, 70, 85], moves: ["xscissor", "closecombat", "earthquake", "swordsdance"], role: "brawler", size: 24, blurb: "A crushing grip. Becomes a Mega." },
  { id: "aerodactyl", num: 142, name: "Aerodactyl", types: ["Rock", "Flying"], bs: [80, 105, 65, 60, 75, 130], moves: ["stoneedge", "aerialace", "crunch", "dragonclaw"], role: "brawler", size: 28, blurb: "Ancient flyer. Becomes a Mega." },
  { id: "kangaskhan", num: 115, name: "Kangaskhan", types: ["Normal"], bs: [105, 95, 80, 40, 80, 90], moves: ["bodyslam", "crunch", "earthquake", "extremespeed"], role: "brawler", size: 30, blurb: "A parent that fights hard. Becomes a Mega." },
  { id: "slowbro", num: 80, name: "Slowbro", types: ["Water", "Psychic"], bs: [95, 75, 110, 100, 80, 30], moves: ["surf", "psychic", "icebeam", "rest"], role: "bomber", size: 28, blurb: "Slow, but calm and heavy." },
  { id: "beedrill", num: 15, name: "Beedrill", types: ["Bug", "Poison"], bs: [65, 90, 40, 45, 80, 75], moves: ["xscissor", "poisonjab", "aerialace", "swordsdance"], role: "brawler", size: 22, blurb: "A swarm stinger. Becomes a Mega." },
  { id: "pidgeot", num: 18, name: "Pidgeot", types: ["Normal", "Flying"], bs: [83, 80, 75, 70, 70, 101], moves: ["airslash", "bravebird", "extremespeed", "roost"], role: "shooter", size: 26, blurb: "A fast bird. Becomes a Mega." },
  { id: "sableye", num: 302, name: "Sableye", types: ["Dark", "Ghost"], bs: [50, 75, 75, 65, 65, 50], moves: ["shadowclaw", "foulplay", "darkpulse", "recover"], role: "brawler", size: 20, blurb: "Sneaky gem eater. Becomes a Mega." },
  { id: "medicham", num: 308, name: "Medicham", types: ["Fighting", "Psychic"], bs: [60, 60, 75, 60, 75, 80], moves: ["closecombat", "zenheadbutt", "psychic", "bulkup"], role: "brawler", size: 24, blurb: "Focused monk. Becomes a Mega." },
  { id: "swampert", num: 260, name: "Swampert", types: ["Water", "Ground"], bs: [100, 110, 90, 85, 90, 60], moves: ["waterfall", "earthquake", "icebeam", "surf"], role: "brawler", size: 28, blurb: "A sturdy swimmer. Becomes a Mega." },
  { id: "eevee", num: 133, name: "Eevee", types: ["Normal"], bs: [55, 55, 50, 45, 65, 55], moves: ["quickattack", "swift", "bodyslam", "shadowball"], role: "shooter", size: 18, blurb: "Small but can Gigantamax and use a Z-Move." },
  { id: "incineroar", num: 727, name: "Incineroar", types: ["Fire", "Dark"], bs: [95, 115, 90, 80, 90, 60], moves: ["flareblitz", "knockoff", "crosschop", "swordsdance"], role: "brawler", size: 30, blurb: "A wrestling cat with its own Z-Move." },
  { id: "decidueye", num: 724, name: "Decidueye", types: ["Grass", "Ghost"], bs: [78, 107, 75, 100, 100, 70], moves: ["leafblade", "shadowsneak", "leafstorm", "phantomforce"], role: "shooter", size: 26, blurb: "An archer owl with its own Z-Move." },
  { id: "primarina", num: 730, name: "Primarina", types: ["Water", "Fairy"], bs: [80, 74, 74, 126, 116, 60], moves: ["hydropump", "moonblast", "icebeam", "calmmind"], role: "bomber", size: 26, blurb: "A singing sea lion with its own Z-Move." },
  { id: "lycanroc", num: 745, name: "Lycanroc", types: ["Rock"], bs: [75, 115, 65, 55, 65, 112], moves: ["stoneedge", "crunch", "closecombat", "accelerock"], role: "brawler", size: 26, blurb: "A rock wolf with its own Z-Move." },
  { id: "toxtricity", num: 849, name: "Toxtricity", types: ["Electric", "Poison"], bs: [75, 98, 70, 114, 70, 75], moves: ["thunderbolt", "sludgebomb", "discharge", "protect"], role: "shooter", size: 28, blurb: "A punk. Can Gigantamax." },
  { id: "cinderace", num: 815, name: "Cinderace", types: ["Fire"], bs: [80, 116, 75, 65, 75, 119], moves: ["flareblitz", "blazekick", "aerialace", "swordsdance"], role: "brawler", size: 24, blurb: "A striker. Can Gigantamax." },
  { id: "rillaboom", num: 812, name: "Rillaboom", types: ["Grass"], bs: [100, 125, 90, 60, 70, 85], moves: ["woodhammer", "leafblade", "earthquake", "swordsdance"], role: "brawler", size: 30, blurb: "A drummer. Can Gigantamax." },
  { id: "inteleon", num: 818, name: "Inteleon", types: ["Water"], bs: [70, 85, 65, 125, 65, 120], moves: ["hydrocannon", "icebeam", "aerialace", "darkpulse"], role: "shooter", size: 26, blurb: "A spy. Can Gigantamax." },
  { id: "urshifu", num: 892, name: "Urshifu", types: ["Fighting", "Dark"], bs: [100, 130, 100, 63, 60, 97], moves: ["suckerpunch", "closecombat", "waterfall", "swordsdance"], role: "brawler", size: 28, blurb: "A master of strikes. Can Gigantamax." },
  { id: "hatterene", num: 858, name: "Hatterene", types: ["Psychic", "Fairy"], bs: [57, 90, 95, 136, 103, 29], moves: ["psychic", "dazzlinggleam", "darkpulse", "calmmind"], role: "bomber", size: 26, blurb: "A silent witch. Can Gigantamax." },
  { id: "grimmsnarl", num: 861, name: "Grimmsnarl", types: ["Dark", "Fairy"], bs: [95, 120, 65, 95, 75, 60], moves: ["playrough", "foulplay", "suckerpunch", "swordsdance"], role: "brawler", size: 28, blurb: "A scary scarf. Can Gigantamax." },
  { id: "kingler", num: 99, name: "Kingler", types: ["Water"], bs: [55, 130, 115, 50, 50, 75], moves: ["waterfall", "xscissor", "stoneedge", "swordsdance"], role: "brawler", size: 26, blurb: "A huge claw. Can Gigantamax." },
  { id: "butterfree", num: 12, name: "Butterfree", types: ["Bug", "Flying"], bs: [60, 45, 50, 90, 80, 70], moves: ["bugbuzz", "psychic", "airslash", "quiverdance"], role: "shooter", size: 22, blurb: "A butterfly. Can Gigantamax." },
  { id: "melmetal", num: 809, name: "Melmetal", types: ["Steel"], bs: [135, 143, 143, 80, 65, 34], moves: ["ironhead", "earthquake", "thunderbolt", "protect"], role: "brawler", size: 28, blurb: "A heavy bolt. Can Gigantamax." },
  { id: "duraludon", num: 884, name: "Duraludon", types: ["Steel", "Dragon"], bs: [70, 95, 115, 120, 50, 85], moves: ["flashcannon", "dragonpulse", "dracometeor", "ironhead"], role: "shooter", size: 28, blurb: "A tall tower. Can Gigantamax." },
  { id: "coalossal", num: 839, name: "Coalossal", types: ["Rock", "Fire"], bs: [110, 80, 120, 80, 90, 30], moves: ["rockslide", "flamethrower", "overheat", "protect"], role: "bomber", size: 28, blurb: "A burning mound. Can Gigantamax." },
  { id: "centiskorch", num: 851, name: "Centiskorch", types: ["Fire", "Bug"], bs: [100, 115, 65, 90, 90, 65], moves: ["flamewheel", "xscissor", "firepunch", "megahorn"], role: "brawler", size: 30, blurb: "A fiery centipede. Can Gigantamax." },
  { id: "drednaw", num: 834, name: "Drednaw", types: ["Water", "Rock"], bs: [90, 115, 90, 48, 68, 74], moves: ["waterfall", "stoneedge", "crunch", "earthquake"], role: "brawler", size: 28, blurb: "A snapping turtle. Can Gigantamax." },
  { id: "orbeetle", num: 826, name: "Orbeetle", types: ["Bug", "Psychic"], bs: [60, 45, 110, 80, 120, 90], moves: ["bugbuzz", "psychic", "signalbeam", "calmmind"], role: "shooter", size: 24, blurb: "A psychic ladybug. Can Gigantamax." },
  { id: "copperajah", num: 879, name: "Copperajah", types: ["Steel"], bs: [122, 130, 69, 80, 69, 30], moves: ["ironhead", "earthquake", "playrough", "protect"], role: "brawler", size: 32, blurb: "A copper elephant. Can Gigantamax." },
  { id: "garbodor", num: 569, name: "Garbodor", types: ["Poison"], bs: [80, 95, 82, 60, 82, 75], moves: ["gunkshot", "sludgebomb", "crunch", "protect"], role: "bomber", size: 26, blurb: "A trash heap. Can Gigantamax." },
  { id: "alcremie", num: 869, name: "Alcremie", types: ["Fairy"], bs: [65, 60, 75, 110, 121, 64], moves: ["dazzlinggleam", "moonblast", "psychic", "recover"], role: "shooter", size: 22, blurb: "A sweet cream. Can Gigantamax." },
  { id: "appletun", num: 842, name: "Appletun", types: ["Grass", "Dragon"], bs: [110, 85, 80, 100, 80, 30], moves: ["energyball", "dragonpulse", "bodyslam", "recover"], role: "bomber", size: 26, blurb: "A sweet apple. Can Gigantamax." },
  { id: "flapple", num: 841, name: "Flapple", types: ["Grass", "Dragon"], bs: [70, 110, 80, 95, 60, 70], moves: ["woodhammer", "dragonrush", "aerialace", "swordsdance"], role: "brawler", size: 24, blurb: "A tart apple. Can Gigantamax." },
  { id: "volcarona", num: 637, name: "Volcarona", types: ["Bug", "Fire"], bs: [85, 60, 65, 135, 105, 100], moves: ["bugbuzz", "flamethrower", "quiverdance", "psychic"], role: "shooter", size: 26, blurb: "A sun moth." },
  { id: "haxorus", num: 612, name: "Haxorus", types: ["Dragon"], bs: [76, 147, 90, 60, 70, 97], moves: ["dragonclaw", "earthquake", "outrage", "swordsdance"], role: "brawler", size: 28, blurb: "Axe-edged tusks." },
  { id: "gholdengo", num: 1000, name: "Gholdengo", types: ["Steel", "Ghost"], bs: [87, 60, 95, 133, 91, 84], moves: ["shadowball", "flashcannon", "thunderbolt", "nastyplot"], role: "bomber", size: 24, blurb: "A golden ghost." },
  { id: "infernape", num: 392, name: "Infernape", types: ["Fire", "Fighting"], bs: [76, 104, 71, 104, 71, 108], moves: ["flareblitz", "closecombat", "aerialace", "swordsdance"], role: "brawler", size: 26, blurb: "A flaming fighter." },
  { id: "weavile", num: 461, name: "Weavile", types: ["Dark", "Ice"], bs: [70, 120, 65, 45, 85, 125], moves: ["icepunch", "nightslash", "iceshard", "swordsdance"], role: "brawler", size: 24, blurb: "Claws of ice." },
  { id: "empoleon", num: 395, name: "Empoleon", types: ["Water", "Steel"], bs: [84, 86, 88, 111, 101, 60], moves: ["hydropump", "flashcannon", "icebeam", "protect"], role: "shooter", size: 28, blurb: "An emperor penguin." },
  { id: "torterra", num: 389, name: "Torterra", types: ["Grass", "Ground"], bs: [95, 109, 105, 75, 85, 56], moves: ["woodhammer", "earthquake", "rockslide", "synthesis"], role: "brawler", size: 30, blurb: "A continent on its back." },
  { id: "celebi", num: 251, name: "Celebi", types: ["Grass", "Psychic"], bs: [100, 100, 100, 100, 100, 100], moves: ["leafstorm", "psychic", "gigadrain", "futuresight"], role: "shooter", size: 22, blurb: "Time-travelling forest spirit." },
  { id: "regirock", num: 377, name: "Regirock", types: ["Rock"], bs: [80, 100, 200, 50, 100, 50], moves: ["stoneedge", "earthquake", "hammerarm", "rockslide"], role: "brawler", size: 34, blurb: "Ancient rock giant." },
  { id: "regice", num: 378, name: "Regice", types: ["Ice"], bs: [80, 50, 100, 100, 200, 50], moves: ["icebeam", "blizzard", "zapcannon", "focusblast"], role: "shooter", size: 34, blurb: "Iceberg golem, colder than glaciers." },
  { id: "registeel", num: 379, name: "Registeel", types: ["Steel"], bs: [80, 75, 150, 75, 150, 50], moves: ["flashcannon", "ironhead", "zapcannon", "irondefense"], role: "bomber", size: 34, blurb: "Iron golem of pure steel." },
  { id: "jirachi", num: 385, name: "Jirachi", types: ["Steel", "Psychic"], bs: [100, 100, 100, 100, 100, 100], moves: ["ironhead", "psychic", "doomdesire", "zenheadbutt"], role: "shooter", size: 22, blurb: "Wishmaker who wakes for one week." },
  { id: "uxie", num: 480, name: "Uxie", types: ["Psychic"], bs: [75, 75, 130, 75, 130, 95], moves: ["psychic", "extrasensory", "psyshock", "uturn"], role: "shooter", size: 22, blurb: "Being of knowledge." },
  { id: "mesprit", num: 481, name: "Mesprit", types: ["Psychic"], bs: [80, 105, 105, 105, 105, 80], moves: ["psychic", "drainingkiss", "shadowball", "psybeam"], role: "shooter", size: 22, blurb: "Being of emotion." },
  { id: "azelf", num: 482, name: "Azelf", types: ["Psychic"], bs: [75, 125, 70, 125, 70, 115], moves: ["psychic", "zenheadbutt", "flamethrower", "thunderbolt"], role: "shooter", size: 22, blurb: "Being of willpower." },
  { id: "regigigas", num: 486, name: "Regigigas", types: ["Normal"], bs: [110, 160, 110, 80, 110, 100], moves: ["gigaimpact", "dynamicpunch", "bodyslam", "hammerarm"], role: "brawler", size: 40, blurb: "Colossus said to have moved the continents." },
  { id: "cresselia", num: 488, name: "Cresselia", types: ["Psychic"], bs: [120, 70, 120, 75, 130, 85], moves: ["psychic", "moonblast", "moonlight", "icebeam"], role: "shooter", size: 28, blurb: "Lunar swan that brings sweet dreams." },
  { id: "manaphy", num: 490, name: "Manaphy", types: ["Water"], bs: [100, 100, 100, 100, 100, 100], moves: ["scald", "energyball", "icebeam", "surf"], role: "shooter", size: 22, blurb: "Prince of the sea." },
  { id: "victini", num: 494, name: "Victini", types: ["Psychic", "Fire"], bs: [100, 100, 100, 100, 100, 100], moves: ["vcreate", "boltstrike", "zenheadbutt", "flareblitz"], role: "brawler", size: 22, blurb: "Brings victory to whoever it follows." },
  { id: "cobalion", num: 638, name: "Cobalion", types: ["Steel", "Fighting"], bs: [91, 90, 129, 90, 72, 108], moves: ["closecombat", "ironhead", "sacredsword", "stoneedge"], role: "brawler", size: 30, blurb: "Swordsman of justice: iron will." },
  { id: "terrakion", num: 639, name: "Terrakion", types: ["Rock", "Fighting"], bs: [91, 129, 90, 72, 90, 108], moves: ["stoneedge", "closecombat", "sacredsword", "earthquake"], role: "brawler", size: 30, blurb: "Swordsman of justice: raw power." },
  { id: "virizion", num: 640, name: "Virizion", types: ["Grass", "Fighting"], bs: [91, 90, 72, 90, 129, 108], moves: ["leafblade", "closecombat", "sacredsword", "aerialace"], role: "brawler", size: 30, blurb: "Swordsman of justice: grace." },
  { id: "volcanion", num: 721, name: "Volcanion", types: ["Fire", "Water"], bs: [80, 110, 120, 130, 90, 70], moves: ["fireblast", "hydropump", "earthpower", "sludgewave"], role: "bomber", size: 30, blurb: "Steam-spewing mythical beast." },
  { id: "typenull", num: 772, name: "Type: Null", types: ["Normal"], bs: [95, 95, 95, 95, 95, 59], moves: ["triattack", "crunch", "ironhead", "bodyslam"], role: "brawler", size: 30, blurb: "Synthetic chimera under a heavy mask." },
  { id: "silvally", num: 773, name: "Silvally", types: ["Normal"], bs: [95, 95, 95, 95, 95, 95], moves: ["triattack", "crunch", "flamethrower", "icebeam"], role: "shooter", size: 30, blurb: "Mask off: free to take any form." },
  { id: "tapulele", num: 786, name: "Tapu Lele", types: ["Psychic", "Fairy"], bs: [70, 85, 75, 130, 115, 95], moves: ["moonblast", "psychic", "lusterpurge", "psyshock"], role: "shooter", size: 22, blurb: "Island guardian. Scatters healing scales." },
  { id: "tapubulu", num: 787, name: "Tapu Bulu", types: ["Grass", "Fairy"], bs: [70, 130, 115, 85, 95, 75], moves: ["woodhammer", "playrough", "hornleech", "superpower"], role: "brawler", size: 32, blurb: "Island guardian. Wild and strong." },
  { id: "tapufini", num: 788, name: "Tapu Fini", types: ["Water", "Fairy"], bs: [70, 75, 115, 95, 130, 85], moves: ["moonblast", "scald", "muddywater", "drainingkiss"], role: "shooter", size: 26, blurb: "Island guardian. Wraps foes in mist." },
  { id: "nihilego", num: 793, name: "Nihilego", types: ["Rock", "Poison"], bs: [109, 53, 47, 127, 131, 103], moves: ["powergem", "sludgebomb", "grassknot", "extrasensory"], role: "shooter", size: 26, blurb: "Ultra Beast: a jellyfish from beyond." },
  { id: "buzzwole", num: 794, name: "Buzzwole", types: ["Bug", "Fighting"], bs: [107, 139, 139, 53, 53, 79], moves: ["lunge", "closecombat", "hammerarm", "drainpunch"], role: "brawler", size: 36, blurb: "Ultra Beast: all muscle." },
  { id: "pheromosa", num: 795, name: "Pheromosa", types: ["Bug", "Fighting"], bs: [71, 137, 37, 137, 37, 151], moves: ["highjumpkick", "lunge", "bugbuzz", "closecombat"], role: "brawler", size: 28, blurb: "Ultra Beast: fast and fragile." },
  { id: "xurkitree", num: 796, name: "Xurkitree", types: ["Electric"], bs: [83, 89, 71, 173, 71, 83], moves: ["thunderbolt", "discharge", "energyball", "zapcannon"], role: "bomber", size: 36, blurb: "Ultra Beast: a walking power line." },
  { id: "celesteela", num: 797, name: "Celesteela", types: ["Steel", "Flying"], bs: [97, 101, 103, 107, 101, 61], moves: ["heavyslam", "airslash", "flashcannon", "earthquake"], role: "bomber", size: 38, blurb: "Ultra Beast: a rocket with legs." },
  { id: "kartana", num: 798, name: "Kartana", types: ["Grass", "Steel"], bs: [59, 181, 131, 59, 31, 109], moves: ["leafblade", "ironhead", "xscissor", "swordsdance"], role: "brawler", size: 22, blurb: "Ultra Beast: a paper blade that cuts anything." },
  { id: "guzzlord", num: 799, name: "Guzzlord", types: ["Dark", "Dragon"], bs: [223, 101, 53, 97, 53, 43], moves: ["crunch", "dragonrush", "darkpulse", "gunkshot"], role: "bomber", size: 40, blurb: "Ultra Beast: eats without end." },
  { id: "naganadel", num: 804, name: "Naganadel", types: ["Poison", "Dragon"], bs: [73, 73, 73, 127, 73, 121], moves: ["dragonpulse", "sludgebomb", "flamethrower", "dracometeor"], role: "shooter", size: 28, blurb: "Ultra Beast: a venom-dripping dragon wasp." },
  { id: "stakataka", num: 805, name: "Stakataka", types: ["Rock", "Steel"], bs: [61, 131, 211, 53, 101, 13], moves: ["stoneedge", "ironhead", "heavyslam", "bodypress"], role: "brawler", size: 36, blurb: "Ultra Beast: a living wall of stone." },
  { id: "blacephalon", num: 806, name: "Blacephalon", types: ["Fire", "Ghost"], bs: [53, 127, 53, 151, 79, 107], moves: ["shadowball", "fireblast", "mysticalfire", "psychic"], role: "bomber", size: 28, blurb: "Ultra Beast: the explosive jester." },
  { id: "glastrier", num: 896, name: "Glastrier", types: ["Ice"], bs: [100, 145, 130, 65, 110, 30], moves: ["iciclecrash", "closecombat", "highhorsepower", "icehammer"], role: "brawler", size: 34, blurb: "Calyrex's steed of ice." },
  { id: "spectrier", num: 897, name: "Spectrier", types: ["Ghost"], bs: [100, 65, 60, 145, 80, 130], moves: ["shadowball", "astralbarrage", "darkpulse", "icebeam"], role: "shooter", size: 32, blurb: "Calyrex's steed of shadows." },
  { id: "regieleki", num: 894, name: "Regieleki", types: ["Electric"], bs: [80, 100, 50, 100, 50, 200], moves: ["thunderbolt", "zapcannon", "voltswitch", "rapidspin"], role: "shooter", size: 28, blurb: "The fastest Pokémon, all lightning." },
  { id: "regidrago", num: 895, name: "Regidrago", types: ["Dragon"], bs: [200, 100, 50, 100, 50, 80], moves: ["dragonpulse", "dragonclaw", "dracometeor", "earthquake"], role: "bomber", size: 36, blurb: "A dragon of dragon-power bones." },
  { id: "wochien", num: 1001, name: "Wo-Chien", types: ["Dark", "Grass"], bs: [85, 85, 100, 95, 135, 70], moves: ["darkpulse", "leafstorm", "gigadrain", "leechseed"], role: "shooter", size: 24, blurb: "Treasure of Ruin: ruinous tablets." },
  { id: "chienpao", num: 1002, name: "Chien-Pao", types: ["Dark", "Ice"], bs: [80, 120, 80, 90, 65, 135], moves: ["icehammer", "crunch", "icebeam", "suckerpunch"], role: "brawler", size: 26, blurb: "Treasure of Ruin: ruinous sword." },
  { id: "tinglu", num: 1003, name: "Ting-Lu", types: ["Dark", "Ground"], bs: [155, 110, 125, 55, 80, 45], moves: ["earthquake", "crunch", "stoneedge", "bulldoze"], role: "brawler", size: 38, blurb: "Treasure of Ruin: ruinous vessel." },
  { id: "chiyu", num: 1004, name: "Chi-Yu", types: ["Dark", "Fire"], bs: [55, 80, 80, 135, 120, 100], moves: ["darkpulse", "flamethrower", "overheat", "heatwave"], role: "bomber", size: 24, blurb: "Treasure of Ruin: ruinous beads." },
  { id: "koraidon", num: 1007, name: "Koraidon", types: ["Fighting", "Dragon"], bs: [100, 135, 115, 85, 100, 135], moves: ["closecombat", "dragonclaw", "flareblitz", "outrage"], role: "brawler", size: 36, blurb: "The Paradox Pokémon of Paldea's ancient cover." },
  { id: "miraidon", num: 1008, name: "Miraidon", types: ["Electric", "Dragon"], bs: [100, 85, 100, 135, 115, 135], moves: ["thunderbolt", "dragonpulse", "wildcharge", "dracometeor"], role: "shooter", size: 36, blurb: "The future cover legend." },
  { id: "okidogi", num: 1014, name: "Okidogi", types: ["Poison", "Fighting"], bs: [88, 128, 115, 58, 86, 80], moves: ["gunkshot", "closecombat", "bulkup", "crunch"], role: "brawler", size: 30, blurb: "One of the Loyal Three: chained and strong." },
  { id: "munkidori", num: 1015, name: "Munkidori", types: ["Poison", "Psychic"], bs: [88, 75, 66, 130, 90, 106], moves: ["sludgebomb", "psychic", "darkpulse", "focusblast"], role: "shooter", size: 26, blurb: "One of the Loyal Three: mischievous mind." },
  { id: "fezandipiti", num: 1016, name: "Fezandipiti", types: ["Poison", "Fairy"], bs: [88, 91, 82, 70, 125, 99], moves: ["sludgebomb", "moonblast", "airslash", "drainingkiss"], role: "shooter", size: 26, blurb: "One of the Loyal Three: vain and venomous." },
  { id: "ironvaliant", num: 1006, name: "Iron Valiant", types: ["Fairy", "Fighting"], bs: [74, 130, 90, 120, 60, 116], moves: ["moonblast", "closecombat", "leafblade", "shadowsneak"], role: "brawler", size: 28, blurb: "Paradox: a futuristic Gardevoir/Gallade echo." },
  { id: "fluttermane", num: 987, name: "Flutter Mane", types: ["Ghost", "Fairy"], bs: [55, 55, 55, 135, 135, 135], moves: ["shadowball", "moonblast", "dazzlinggleam", "thunderbolt"], role: "shooter", size: 22, blurb: "Paradox: a ghostly mane from the past." },
  { id: "roaringmoon", num: 1005, name: "Roaring Moon", types: ["Dragon", "Dark"], bs: [105, 139, 71, 55, 101, 119], moves: ["dragonclaw", "crunch", "outrage", "suckerpunch"], role: "brawler", size: 34, blurb: "Paradox: a savage Salamence echo." },
  { id: "walkingwake", num: 1009, name: "Walking Wake", types: ["Water", "Dragon"], bs: [99, 83, 91, 125, 83, 109], moves: ["hydropump", "dragonpulse", "dracometeor", "scald"], role: "bomber", size: 36, blurb: "Paradox: a raging Suicune echo." },
  { id: "gougingfire", num: 1020, name: "Gouging Fire", types: ["Fire", "Dragon"], bs: [105, 115, 121, 65, 93, 91], moves: ["flareblitz", "dragonclaw", "outrage", "firespin"], role: "brawler", size: 36, blurb: "Paradox: a blazing Entei echo." },
  { id: "ragingbolt", num: 1021, name: "Raging Bolt", types: ["Electric", "Dragon"], bs: [125, 73, 91, 137, 89, 75], moves: ["thunderbolt", "dragonpulse", "thunder", "dracometeor"], role: "bomber", size: 36, blurb: "Paradox: a thunderous Raikou echo." },
  { id: "greattusk", num: 984, name: "Great Tusk", types: ["Ground", "Fighting"], bs: [115, 131, 131, 53, 53, 87], moves: ["earthquake", "closecombat", "headsmash", "rapidspin"], role: "brawler", size: 34, blurb: "Paradox: a mammoth of the old age." },
  { id: "ironhands", num: 992, name: "Iron Hands", types: ["Fighting", "Electric"], bs: [154, 140, 108, 50, 68, 50], moves: ["drainpunch", "wildcharge", "thunderpunch", "icepunch"], role: "brawler", size: 36, blurb: "Paradox: a mechanical Hariyama echo." },
  { id: "ironbundle", num: 991, name: "Iron Bundle", types: ["Ice", "Water"], bs: [56, 80, 114, 124, 60, 136], moves: ["icebeam", "hydropump", "freezedry", "aquajet"], role: "shooter", size: 22, blurb: "Paradox: a speedy Delibird echo." },
  { id: "irontreads", num: 990, name: "Iron Treads", types: ["Ground", "Steel"], bs: [90, 112, 120, 72, 70, 106], moves: ["earthquake", "ironhead", "heavyslam", "rockslide"], role: "brawler", size: 34, blurb: "Paradox: a wheeled Donphan echo." },
  { id: "screamtail", num: 985, name: "Scream Tail", types: ["Fairy", "Psychic"], bs: [115, 65, 99, 65, 115, 111], moves: ["moonblast", "psychic", "playrough", "wish"], role: "brawler", size: 24, blurb: "Paradox: a loud Jigglypuff echo." },
  { id: "slitherwing", num: 988, name: "Slither Wing", types: ["Bug", "Fighting"], bs: [85, 135, 79, 85, 105, 81], moves: ["firstimpression", "closecombat", "flareblitz", "leechlife"], role: "brawler", size: 30, blurb: "Paradox: a scorching Volcarona echo." },
  { id: "ironcrown", num: 1023, name: "Iron Crown", types: ["Steel", "Psychic"], bs: [90, 72, 100, 122, 108, 98], moves: ["flashcannon", "psychic", "zenheadbutt", "thunderbolt"], role: "shooter", size: 30, blurb: "Paradox: a futuristic Cobalion echo." },
  { id: "ironboulder", num: 1022, name: "Iron Boulder", types: ["Rock", "Psychic"], bs: [90, 120, 80, 68, 108, 124], moves: ["stoneedge", "psychocut", "zenheadbutt", "closecombat"], role: "brawler", size: 30, blurb: "Paradox: a futuristic Terrakion echo." },
  { id: "pecharunt", num: 1025, name: "Pecharunt", types: ["Poison", "Ghost"], bs: [88, 88, 160, 88, 88, 88], moves: ["shadowball", "sludgebomb", "darkpulse", "malignantwrath"], role: "shooter", size: 24, blurb: "The Mochi Mayhem mythical." },
  { id: "rhyperior", num: 464, name: "Rhyperior", types: ["Ground", "Rock"], bs: [115, 140, 130, 55, 55, 40], moves: ["earthquake", "stoneedge", "highhorsepower", "rockslide"], role: "brawler", size: 38, blurb: "Drill-armed ground tank." },
  { id: "flygon", num: 330, name: "Flygon", types: ["Ground", "Dragon"], bs: [80, 100, 80, 80, 80, 100], moves: ["earthquake", "dragonclaw", "dragonpulse", "uturn"], role: "brawler", size: 30, blurb: "Desert spirit of sandstorms." },
  { id: "milotic", num: 350, name: "Milotic", types: ["Water"], bs: [95, 60, 79, 100, 125, 81], moves: ["scald", "icebeam", "muddywater", "recover"], role: "shooter", size: 34, blurb: "The most beautiful Pokémon." },
  { id: "bisharp", num: 625, name: "Bisharp", types: ["Dark", "Steel"], bs: [65, 125, 100, 60, 70, 70], moves: ["suckerpunch", "ironhead", "nightslash", "knockoff"], role: "brawler", size: 28, blurb: "Blade-armoured pawn commander." },
  { id: "porygonz", num: 474, name: "Porygon-Z", types: ["Normal"], bs: [85, 80, 70, 135, 75, 90], moves: ["triattack", "thunderbolt", "shadowball", "darkpulse"], role: "shooter", size: 26, blurb: "A glitched, overclocked program." },
  { id: "rotom", num: 479, name: "Rotom", types: ["Electric", "Ghost"], bs: [50, 50, 77, 95, 77, 91], moves: ["thunderbolt", "shadowball", "voltswitch", "hex"], role: "shooter", size: 20, blurb: "Plasma ghost that haunts machines." },
  { id: "spiritomb", num: 442, name: "Spiritomb", types: ["Ghost", "Dark"], bs: [50, 92, 108, 92, 108, 35], moves: ["shadowball", "darkpulse", "foulplay", "willowisp"], role: "shooter", size: 26, blurb: "108 spirits bound to a keystone." },
  { id: "toxicroak", num: 454, name: "Toxicroak", types: ["Poison", "Fighting"], bs: [83, 106, 65, 86, 65, 85], moves: ["poisonjab", "drainpunch", "crosschop", "suckerpunch"], role: "brawler", size: 26, blurb: "Venom-knuckled brawler." },
  { id: "krookodile", num: 553, name: "Krookodile", types: ["Ground", "Dark"], bs: [95, 117, 80, 65, 70, 92], moves: ["earthquake", "crunch", "outrage", "stoneedge"], role: "brawler", size: 34, blurb: "Intimidating desert predator." },
  { id: "nidoking", num: 34, name: "Nidoking", types: ["Poison", "Ground"], bs: [81, 102, 77, 85, 75, 85], moves: ["earthpower", "sludgewave", "megahorn", "poisonjab"], role: "bomber", size: 32, blurb: "Horned poison king." },
  { id: "nidoqueen", num: 31, name: "Nidoqueen", types: ["Poison", "Ground"], bs: [90, 92, 87, 75, 85, 76], moves: ["earthpower", "sludgewave", "bodyslam", "poisonjab"], role: "bomber", size: 32, blurb: "Armoured poison queen." },
  { id: "sirfetchd", num: 865, name: "Sirfetch'd", types: ["Fighting"], bs: [62, 135, 95, 68, 82, 65], moves: ["closecombat", "leafblade", "bravebird", "bodypress"], role: "brawler", size: 28, blurb: "Leek-wielding knight." },
  { id: "tinkaton", num: 959, name: "Tinkaton", types: ["Fairy", "Steel"], bs: [85, 75, 77, 70, 105, 94], moves: ["gigaimpact", "playrough", "ironhead", "heavyslam"], role: "brawler", size: 26, blurb: "Hammer-swinging pink menace." },
  { id: "annihilape", num: 979, name: "Annihilape", types: ["Fighting", "Ghost"], bs: [110, 115, 80, 50, 90, 90], moves: ["closecombat", "shadowclaw", "drainpunch", "bulkup"], role: "brawler", size: 30, blurb: "Rage-fuelled fighting spirit." },
  { id: "armarouge", num: 936, name: "Armarouge", types: ["Fire", "Psychic"], bs: [85, 60, 100, 125, 80, 75], moves: ["fireblast", "psychic", "mysticalfire", "energyball"], role: "shooter", size: 30, blurb: "Armoured flame mage." },
  { id: "ceruledge", num: 937, name: "Ceruledge", types: ["Fire", "Ghost"], bs: [75, 125, 80, 60, 100, 85], moves: ["flareblitz", "shadowclaw", "xscissor", "swordsdance"], role: "brawler", size: 30, blurb: "Blade-armoured flame knight." },
  { id: "garganacl", num: 934, name: "Garganacl", types: ["Rock"], bs: [100, 100, 130, 45, 90, 35], moves: ["stoneedge", "earthquake", "bodypress", "recover"], role: "brawler", size: 34, blurb: "Salt-crusted bruiser." },
  { id: "salazzle", num: 758, name: "Salazzle", types: ["Poison", "Fire"], bs: [68, 64, 60, 111, 60, 117], moves: ["fireblast", "sludgebomb", "flamethrower", "toxic"], role: "bomber", size: 24, blurb: "Charming lizard queen." },
  { id: "toxapex", num: 748, name: "Toxapex", types: ["Poison", "Water"], bs: [50, 63, 152, 53, 142, 35], moves: ["scald", "sludgebomb", "toxic", "recover"], role: "bomber", size: 24, blurb: "Spiny starfish fortress." },
  { id: "dusknoir", num: 477, name: "Dusknoir", types: ["Ghost"], bs: [45, 100, 135, 65, 135, 45], moves: ["shadowclaw", "shadowball", "poltergeist", "icepunch"], role: "brawler", size: 30, blurb: "Beckoning guide to the beyond." },
  { id: "mienshao", num: 620, name: "Mienshao", types: ["Fighting"], bs: [65, 125, 60, 95, 60, 105], moves: ["highjumpkick", "drainpunch", "uturn", "aurasphere"], role: "brawler", size: 28, blurb: "Whip-armed martial artist." },
  { id: "braviary", num: 628, name: "Braviary", types: ["Normal", "Flying"], bs: [100, 123, 75, 57, 75, 80], moves: ["bravebird", "crosschop", "bodyslam", "rockslide"], role: "brawler", size: 30, blurb: "Brave warrior of the skies." },
  { id: "tsareena", num: 763, name: "Tsareena", types: ["Grass"], bs: [72, 120, 98, 50, 98, 72], moves: ["powerwhip", "highjumpkick", "axekick", "playrough"], role: "brawler", size: 28, blurb: "Queen of fruit, tall and proud." },
];

export const speciesOf = (id: string) => ROSTER.find((s) => s.id === id) ?? ROSTER[0]!;

/** Foes for the survival waves, easiest first. */
export const FOE_POOL = ["pikachu", "jolteon", "umbreon", "gengar", "sceptile", "arcanine", "gyarados", "lucario", "vaporeon", "flareon", "espeon", "leafeon", "scizor", "machamp", "greattusk", "glaceon", "ironhands", "sylveon", "ironbundle", "talonflame", "irontreads", "electivire", "screamtail", "greninja", "slitherwing", "venusaur", "rhyperior", "blastoise", "flygon", "charizard", "milotic", "blaziken", "bisharp", "ninetales", "porygonz", "gliscor", "rotom", "meowscarada", "spiritomb", "quaquaval", "toxicroak", "lapras", "krookodile", "garchomp", "nidoking", "gardevoir", "nidoqueen", "typhlosion", "sirfetchd", "togekiss", "tinkaton", "zoroark", "annihilape", "mamoswine", "armarouge", "magnezone", "ceruledge", "metagross", "garganacl", "tyranitar", "salazzle", "salamence", "toxapex", "dragonite", "dusknoir", "dragapult", "mienshao", "aegislash", "braviary", "snorlax", "tsareena", "blissey", "skeledirge", "noivern", "alakazam", "hydreigon", "kommoo", "corviknight", "heatran", "darkrai", "baxcalibur", "goodra", "kingambit", "zeraora", "celebi", "regirock", "regice", "registeel", "jirachi", "uxie", "mesprit", "azelf", "regigigas", "cresselia", "manaphy", "victini", "cobalion", "terrakion", "virizion", "volcanion", "typenull", "silvally", "tapulele", "tapubulu", "tapufini", "nihilego", "buzzwole", "pheromosa", "xurkitree", "celesteela", "kartana", "guzzlord", "naganadel", "stakataka", "blacephalon", "glastrier", "spectrier", "regieleki", "regidrago", "wochien", "chienpao", "tinglu", "chiyu", "koraidon", "miraidon", "okidogi", "munkidori", "fezandipiti", "ironvaliant", "fluttermane", "roaringmoon", "walkingwake", "gougingfire", "ragingbolt", "ironcrown", "ironboulder", "pecharunt"];

export type Perk = { id: string; name: string; desc: string; icon: string };
export const PERKS: Perk[] = [
  { id: "power", name: "Power Up", desc: "+18% damage", icon: "💥" },
  { id: "swift", name: "Swift Feet", desc: "+14% move speed", icon: "👟" },
  { id: "haste", name: "Quick Recovery", desc: "Moves recharge 15% faster", icon: "⏱️" },
  { id: "vigor", name: "Vigor", desc: "+25% max HP and heal that much", icon: "💚" },
  { id: "drain", name: "Life Drain", desc: "Heal 7% of the damage you deal", icon: "🩸" },
  { id: "roll", name: "Nimble Roll", desc: "Dodge recharges 30% faster", icon: "🌀" },
  { id: "crit", name: "Sharp Eyes", desc: "+14% chance of a critical hit", icon: "🎯" },
  { id: "guardian", name: "Tough Skin", desc: "Take 12% less damage", icon: "🛡️" },
];

export type FieldKind = "none" | "sun" | "rain" | "sand" | "hail";
export const FIELDS: Record<Exclude<FieldKind, "none">, { icon: string; name: string; bn: string; up: string[]; down: string[]; chip: string[] }> = {
  sun: { icon: "☀️", name: "Harsh Sun", bn: "কড়া রোদ", up: ["Fire", "Grass", "Fairy"], down: ["Water", "Ghost", "Dark"], chip: [] },
  rain: { icon: "🌧️", name: "Heavy Rain", bn: "ভারী বৃষ্টি", up: ["Water", "Electric", "Poison"], down: ["Fire", "Flying"], chip: [] },
  sand: { icon: "🏜️", name: "Sandstorm", bn: "বালুঝড়", up: ["Rock", "Ground"], down: ["Flying", "Bug"], chip: ["Rock", "Ground", "Steel"] },
  hail: { icon: "❄️", name: "Hailstorm", bn: "শিলাবৃষ্টি", up: ["Ice"], down: ["Grass", "Bug"], chip: ["Ice", "Steel", "Fighting", "Dragon", "Psychic", "Normal"] },
};

export type ItemKind = "heal" | "orb" | "boots" | "crystal";
export const ITEMS: Record<ItemKind, { icon: string; color: string; name: string; bn: string }> = {
  heal: { icon: "❤", color: "#ff6b81", name: "Berry", bn: "বেরি" },
  orb: { icon: "⚡", color: "#ffe14d", name: "Energy Orb", bn: "এনার্জি অর্ব" },
  boots: { icon: "➤", color: "#7fe3ff", name: "Speed Boots", bn: "স্পিড বুট" },
  crystal: { icon: "◆", color: "#d28bff", name: "Power Crystal", bn: "পাওয়ার ক্রিস্টাল" },
};

/* ------------------------------------------------------------------ gimmicks */

export type GimmickKind = "awaken" | "mega" | "zmove" | "dynamax" | "tera";

export const GIMMICKS: Record<GimmickKind, { icon: string; label: string; bn: string; short: string; blurb: string; blurbBn: string }> = {
  awaken: { icon: "⚡", label: "Awaken", bn: "জাগরণ", short: "AWAKEN", blurb: "A shockwave, then 8 seconds of more damage, speed and faster recharge.", blurbBn: "একটি ঝলক, তারপর ৮ সেকেন্ড বেশি ড্যামেজ, গতি ও দ্রুত রিচার্জ।" },
  mega: { icon: "💎", label: "Mega Evolution", bn: "মেগা বিবর্তন", short: "MEGA", blurb: "Evolve for 15 seconds: new look, stronger stats, sometimes a new type. Z forms also pulse on every move.", blurbBn: "১৫ সেকেন্ডের জন্য নতুন রূপ: বেশি শক্তি, কখনো নতুন টাইপ। Z রূপ প্রতিটি চালে ঢেউ ছাড়ে।" },
  zmove: { icon: "✨", label: "Z-Move", bn: "জেড-মুভ", short: "Z-MOVE", blurb: "A cinematic finisher of your type that hits every foe on the floor and cannot be dodged.", blurbBn: "আপনার টাইপের সিনেমাটিক ফিনিশার: মাঠের সব শত্রুকে আঘাত করে, এড়ানো যায় না।" },
  dynamax: { icon: "🌋", label: "Dynamax / Gigantamax", bn: "ডায়নাম্যাক্স / গিগান্টাম্যাক্স", short: "MAX", blurb: "Grow huge for 12 seconds: +50% HP, moves become Max Moves with area blasts and weather. Gigantamax forms add a G-Max blast.", blurbBn: "১২ সেকেন্ড বিশাল হয়ে যান: +৫০% HP, চালগুলো এলাকা-বিস্ফোরণ ও আবহাওয়াসহ ম্যাক্স মুভ হয়। গিগান্টাম্যাক্সে বাড়তি বিস্ফোরণ।" },
  tera: { icon: "🔮", label: "Terastallize", bn: "টেরাস্টালাইজ", short: "TERA", blurb: "Become a crystal of any type for 25 seconds: a crystal shield, a stronger same-type bonus, and your 4th move turns into Tera Blast.", blurbBn: "২৫ সেকেন্ডের জন্য যেকোনো টাইপের ক্রিস্টাল: ক্রিস্টাল ঢাল, শক্তিশালী একই-টাইপ বোনাস, আর ৪র্থ চাল হয় টেরা ব্লাস্ট।" },
};

/** The gimmick's name and look: Origin Formes get their own instead of "Mega Evolution". */
export const LEGEND_GIMMICK = { icon: "🌟", label: "Legendary Forme", bn: "কিংবদন্তি ফর্ম", short: "FORME", blurb: "Take your legendary alternate forme for 15 seconds: new look, stronger stats and a burst of your own.", blurbBn: "১৫ সেকেন্ডের জন্য আপনার কিংবদন্তি বিকল্প রূপ নিন: নতুন চেহারা, বেশি শক্তি ও নিজস্ব বিস্ফোরণ।" };
export const ORIGIN_GIMMICK = { icon: "🌌", label: "Origin Forme", bn: "অরিজিন ফর্ম", short: "ORIGIN", blurb: "Return to your true, original shape for 15 seconds: much stronger, tougher and faster, with a legendary burst of your own.", blurbBn: "১৫ সেকেন্ডের জন্য আপনার আসল রূপে ফিরুন: অনেক শক্তিশালী, মজবুত ও দ্রুত, সঙ্গে নিজস্ব কিংবদন্তি বিস্ফোরণ।" };
export const gimInfo = (kind: GimmickKind, alt?: string | boolean | null) => (kind === "mega" && alt ? (alt === "legend" ? LEGEND_GIMMICK : ORIGIN_GIMMICK) : GIMMICKS[kind]);
/** "origin" / "legend" when this species has an alternate forme instead of a Mega, else null. */
export const altKind = (id: string): "origin" | "legend" | null => ORIGIN_MEGAS[id]?.[0]?.alt ?? null;
export const isOriginSpecies = (id: string) => altKind(id);

export const TERA_TYPES = ["Normal", "Fire", "Water", "Electric", "Grass", "Ice", "Fighting", "Poison", "Ground", "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel", "Fairy"];

export type MegaForm = {
  id: string;
  name: string;
  /** The sprite name on the picture server. */
  sprite: string;
  /** Types after evolving, when they change. */
  types?: string[];
  /** Attack, defence and speed multipliers while evolved. */
  p?: number;
  d?: number;
  s?: number;
  /** The new Z forms: they send out a pulse with every move. */
  z?: boolean;
  /** Introduced with Legends Z-A or its Mega Dimension DLC. */
  za?: boolean;
  /** An Origin Forme (Dialga, Palkia, Giratina): shown as its own gimmick. */
  origin?: boolean;
  /** Which gimmick name it wears: "origin" (Creation Trio) or "legend" (other legendary formes). */
  alt?: "origin" | "legend";
};
const mf = (id: string, name: string, o: Partial<MegaForm> = {}): MegaForm => ({ id, name, sprite: id, ...o });

/** Origin Formes: the ancient true shape of the Creation Trio, used through the same form machinery as Mega Evolution. */
const lg = (id: string, name: string, o: Partial<MegaForm>) => mf(id, name, { ...o, origin: true, alt: "legend" });
const ORIGIN_MEGAS: Record<string, MegaForm[]> = {
  dialga: [mf("dialga-origin", "Origin Forme Dialga", { types: ["Steel", "Dragon"], p: 1.3, d: 1.28, s: 1.06, origin: true, alt: "origin" })],
  palkia: [mf("palkia-origin", "Origin Forme Palkia", { types: ["Water", "Dragon"], p: 1.34, d: 1.18, s: 1.1, origin: true, alt: "origin" })],
  giratina: [mf("giratina-origin", "Origin Forme Giratina", { types: ["Ghost", "Dragon"], p: 1.3, d: 1.2, s: 1.14, origin: true, alt: "origin" })],
  zygarde: [lg("zygarde-complete", "Zygarde Complete Forme", { types: ["Dragon", "Ground"], p: 1.3, d: 1.34, s: 1.0 }), lg("zygarde-10", "Zygarde 10% Forme", { p: 1.2, d: 0.9, s: 1.4 })],
  xerneas: [lg("xerneas-active", "Active Mode Xerneas", { p: 1.25, d: 1.15, s: 1.1 })],
  arceus: [lg("arceus-fighting", "Fighting Arceus", { types: ["Fighting"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-flying", "Flying Arceus", { types: ["Flying"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-poison", "Poison Arceus", { types: ["Poison"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-ground", "Ground Arceus", { types: ["Ground"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-rock", "Rock Arceus", { types: ["Rock"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-bug", "Bug Arceus", { types: ["Bug"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-ghost", "Ghost Arceus", { types: ["Ghost"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-steel", "Steel Arceus", { types: ["Steel"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-fire", "Fire Arceus", { types: ["Fire"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-water", "Water Arceus", { types: ["Water"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-grass", "Grass Arceus", { types: ["Grass"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-electric", "Electric Arceus", { types: ["Electric"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-psychic", "Psychic Arceus", { types: ["Psychic"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-ice", "Ice Arceus", { types: ["Ice"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-dragon", "Dragon Arceus", { types: ["Dragon"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-dark", "Dark Arceus", { types: ["Dark"], p: 1.2, d: 1.2, s: 1.1 }), lg("arceus-fairy", "Fairy Arceus", { types: ["Fairy"], p: 1.2, d: 1.2, s: 1.1 })],
  tornadus: [lg("tornadus-therian", "Therian Forme Tornadus", { p: 1.15, d: 1.2, s: 1.05 })],
  thundurus: [lg("thundurus-therian", "Therian Forme Thundurus", { p: 1.2, d: 1.0, s: 0.95 })],
  landorus: [lg("landorus-therian", "Therian Forme Landorus", { p: 1.25, d: 1.15, s: 0.92 })],
  enamorus: [lg("enamorus-therian", "Therian Forme Enamorus", { p: 1.1, d: 1.35, s: 0.72 })],
  shaymin: [lg("shaymin-sky", "Sky Forme Shaymin", { types: ["Grass", "Flying"], p: 1.2, d: 0.85, s: 1.3 })],
  hoopa: [lg("hoopa-unbound", "Hoopa Unbound", { types: ["Psychic", "Dark"], p: 1.4, d: 1.0, s: 1.1 })],
  meloetta: [lg("meloetta-pirouette", "Pirouette Forme Meloetta", { types: ["Normal", "Fighting"], p: 1.3, d: 1.0, s: 1.2 })],
  keldeo: [lg("keldeo-resolute", "Resolute Forme Keldeo", { p: 1.2, d: 1.1, s: 1.1 })],
  genesect: [lg("genesect-douse", "Douse Drive Genesect", { p: 1.25, d: 1.1, s: 1.05 }), lg("genesect-shock", "Shock Drive Genesect", { p: 1.25, d: 1.1, s: 1.05 }), lg("genesect-burn", "Burn Drive Genesect", { p: 1.25, d: 1.1, s: 1.05 }), lg("genesect-chill", "Chill Drive Genesect", { p: 1.25, d: 1.1, s: 1.05 })],
  calyrex: [lg("calyrex-ice", "Ice Rider Calyrex", { types: ["Psychic", "Ice"], p: 1.4, d: 1.4, s: 0.7 }), lg("calyrex-shadow", "Shadow Rider Calyrex", { types: ["Psychic", "Ghost"], p: 1.4, d: 1.0, s: 1.4 })],
  ogerpon: [lg("ogerpon-wellspring", "Wellspring Mask Ogerpon", { types: ["Grass", "Water"], p: 1.25, d: 1.15, s: 1.05 }), lg("ogerpon-hearthflame", "Hearthflame Mask Ogerpon", { types: ["Grass", "Fire"], p: 1.3, d: 1.05, s: 1.05 }), lg("ogerpon-cornerstone", "Cornerstone Mask Ogerpon", { types: ["Grass", "Rock"], p: 1.25, d: 1.3, s: 0.95 })],
  terapagos: [lg("terapagos-terastal", "Terastal Terapagos", { p: 1.3, d: 1.3, s: 1.2 }), lg("terapagos-stellar", "Stellar Terapagos", { p: 1.35, d: 1.35, s: 1.15 })],
  articuno: [lg("articuno-galar", "Galarian Articuno", { types: ["Psychic", "Flying"], p: 1.2, d: 1.0, s: 1.1 })],
  zapdos: [lg("zapdos-galar", "Galarian Zapdos", { types: ["Fighting", "Flying"], p: 1.25, d: 1.0, s: 1.1 })],
  moltres: [lg("moltres-galar", "Galarian Moltres", { types: ["Dark", "Flying"], p: 1.25, d: 1.0, s: 1.1 })],
  ninetales: [lg("ninetales-alola", "Alolan Ninetales", { types: ["Ice", "Fairy"], p: 1.2, d: 1.1, s: 1.1 })],
  typhlosion: [lg("typhlosion-hisui", "Hisuian Typhlosion", { types: ["Fire", "Ghost"], p: 1.25, d: 1.0, s: 1.05 })],
  zoroark: [lg("zoroark-hisui", "Hisuian Zoroark", { types: ["Normal", "Ghost"], p: 1.25, d: 1.0, s: 1.1 })],
  zarude: [lg("zarude-dada", "Zarude Dada", { p: 1.1, d: 1.1, s: 1.05 })],

  zacian: [lg("zacian-crowned", "Crowned Sword Zacian", { types: ["Fairy", "Steel"], p: 1.4, d: 1.15, s: 1.12 })],
  zamazenta: [lg("zamazenta-crowned", "Crowned Shield Zamazenta", { types: ["Fighting", "Steel"], p: 1.28, d: 1.38, s: 1.05 })],
  kyurem: [
    lg("kyurem-black", "Black Kyurem", { types: ["Dragon", "Ice"], p: 1.4, d: 1.1, s: 1.0 }),
    lg("kyurem-white", "White Kyurem", { types: ["Dragon", "Ice"], p: 1.36, d: 1.08, s: 1.05 }),
  ],
  necrozma: [
    lg("necrozma-ultra", "Ultra Necrozma", { types: ["Psychic", "Dragon"], p: 1.4, d: 1.1, s: 1.15 }),
    lg("necrozma-duskmane", "Dusk Mane Necrozma", { types: ["Psychic", "Steel"], p: 1.3, d: 1.32, s: 1.0 }),
    lg("necrozma-dawnwings", "Dawn Wings Necrozma", { types: ["Psychic", "Ghost"], p: 1.32, d: 1.12, s: 1.1 }),
  ],
  deoxys: [
    lg("deoxys-attack", "Attack Forme Deoxys", { p: 1.5, d: 0.85, s: 1.12 }),
    lg("deoxys-defense", "Defense Forme Deoxys", { p: 1.1, d: 1.5, s: 0.95 }),
    lg("deoxys-speed", "Speed Forme Deoxys", { p: 1.15, d: 1.0, s: 1.35 }),
  ],
  eternatus: [lg("eternatus-eternamax", "Eternamax Eternatus", { types: ["Poison", "Dragon"], p: 1.4, d: 1.25, s: 0.95 })],
  urshifu: [lg("urshifu-rapidstrike", "Rapid Strike Urshifu", { types: ["Fighting", "Water"], p: 1.3, d: 1.1, s: 1.18 })],
};

/** The slot-4 burst each alternate forme gets: [name, type]. */
export const ALT_BURST: Record<string, [string, string]> = {
  "ninetales-alola": ["Aurora Blizzard", "Ice"],
  "typhlosion-hisui": ["Infernal Parade", "Fire"],
  "zoroark-hisui": ["Bitter Malice", "Ghost"],
  "greninja-ash": ["Water Shuriken Barrage", "Water"],
  "tornadus-therian": ["Bleakwind Storm", "Flying"],
  "thundurus-therian": ["Wildbolt Storm", "Electric"],
  "landorus-therian": ["Sandsear Storm", "Ground"],
  "enamorus-therian": ["Springtide Storm", "Fairy"],
  "shaymin-sky": ["Seed Flare", "Grass"],
  "hoopa-unbound": ["Hyperspace Fury", "Dark"],
  "meloetta-pirouette": ["Relic Song", "Normal"],
  "keldeo-resolute": ["Secret Sword", "Fighting"],
  "genesect-douse": ["Techno Blast", "Water"],
  "genesect-shock": ["Techno Blast", "Electric"],
  "genesect-burn": ["Techno Blast", "Fire"],
  "genesect-chill": ["Techno Blast", "Ice"],
  "calyrex-ice": ["Glacial Lance", "Ice"],
  "calyrex-shadow": ["Astral Barrage", "Ghost"],
  "ogerpon-wellspring": ["Ivy Cudgel", "Water"],
  "ogerpon-hearthflame": ["Ivy Cudgel", "Fire"],
  "ogerpon-cornerstone": ["Ivy Cudgel", "Rock"],
  "terapagos-terastal": ["Tera Starstorm", "Normal"],
  "terapagos-stellar": ["Tera Starstorm", "Normal"],
  "articuno-galar": ["Freezing Glare", "Psychic"],
  "zapdos-galar": ["Thunderous Kick", "Fighting"],
  "moltres-galar": ["Fiery Wrath", "Dark"],
  "zarude-dada": ["Jungle Healing", "Grass"],
  "zygarde-10": ["Thousand Arrows", "Ground"], "xerneas-active": ["Geomancy", "Fairy"],
  "arceus-fighting": ["Judgment", "Fighting"],
  "arceus-flying": ["Judgment", "Flying"],
  "arceus-poison": ["Judgment", "Poison"],
  "arceus-ground": ["Judgment", "Ground"],
  "arceus-rock": ["Judgment", "Rock"],
  "arceus-bug": ["Judgment", "Bug"],
  "arceus-ghost": ["Judgment", "Ghost"],
  "arceus-steel": ["Judgment", "Steel"],
  "arceus-fire": ["Judgment", "Fire"],
  "arceus-water": ["Judgment", "Water"],
  "arceus-grass": ["Judgment", "Grass"],
  "arceus-electric": ["Judgment", "Electric"],
  "arceus-psychic": ["Judgment", "Psychic"],
  "arceus-ice": ["Judgment", "Ice"],
  "arceus-dragon": ["Judgment", "Dragon"],
  "arceus-dark": ["Judgment", "Dark"],
  "arceus-fairy": ["Judgment", "Fairy"],
  "dialga-origin": ["Roar of Time: Origin", "Steel"], "palkia-origin": ["Spacial Rend: Origin", "Water"], "giratina-origin": ["Shadow Force: Origin", "Ghost"],
  "zygarde-complete": ["Core Enforcer", "Dragon"], "zacian-crowned": ["Behemoth Blade", "Steel"], "zamazenta-crowned": ["Behemoth Bash", "Steel"],
  "kyurem-black": ["Fusion Bolt", "Electric"], "kyurem-white": ["Fusion Flare", "Fire"],
  "necrozma-ultra": ["Photon Geyser", "Psychic"], "necrozma-duskmane": ["Sunsteel Strike", "Steel"], "necrozma-dawnwings": ["Moongeist Beam", "Ghost"],
  "deoxys-attack": ["Psycho Boost", "Psychic"], "deoxys-defense": ["Cosmic Guard", "Psychic"], "deoxys-speed": ["Psycho Boost", "Psychic"],
  "eternatus-eternamax": ["Eternabeam", "Dragon"], "urshifu-rapidstrike": ["Surging Strikes", "Water"],
};

export const MEGAS: Record<string, MegaForm[]> = {
  ...ORIGIN_MEGAS,
  charizard: [mf("charizard-megax", "Mega Charizard X", { types: ["Fire", "Dragon"], p: 1.34, d: 1.3, s: 1.0 }), mf("charizard-megay", "Mega Charizard Y", { p: 1.36, d: 1.12, s: 1.08 })],
  rayquaza: [mf("rayquaza-mega", "Mega Rayquaza", { p: 1.42, d: 1.22, s: 1.1 })],
  venusaur: [mf("venusaur-mega", "Mega Venusaur", { p: 1.2, d: 1.35, s: 1.0 })],
  blastoise: [mf("blastoise-mega", "Mega Blastoise", { p: 1.3, d: 1.2, s: 1.0 })],
  gengar: [mf("gengar-mega", "Mega Gengar", { p: 1.2, d: 1.1, s: 1.18 })],
  lucario: [mf("lucario-mega", "Mega Lucario", { p: 1.3, d: 1.1, s: 1.12 }), mf("lucario-megaz", "Mega Lucario Z", { types: ["Fighting", "Steel"], p: 1.42, d: 1.2, s: 1.18, z: true, za: true })],
  garchomp: [mf("garchomp-mega", "Mega Garchomp", { p: 1.28, d: 1.12, s: 1.0 }), mf("garchomp-megaz", "Mega Garchomp Z", { types: ["Dragon"], p: 1.42, d: 1.2, s: 1.15, z: true, za: true })],
  gardevoir: [mf("gardevoir-mega", "Mega Gardevoir", { p: 1.3, d: 1.2, s: 1.0 })],
  alakazam: [mf("alakazam-mega", "Mega Alakazam", { p: 1.3, d: 1.15, s: 1.12 })],
  scizor: [mf("scizor-mega", "Mega Scizor", { p: 1.25, d: 1.25, s: 1.05 })],
  gyarados: [mf("gyarados-mega", "Mega Gyarados", { types: ["Water", "Dark"], p: 1.28, d: 1.25, s: 1.05 })],
  tyranitar: [mf("tyranitar-mega", "Mega Tyranitar", { p: 1.25, d: 1.3, s: 1.05 })],
  blaziken: [mf("blaziken-mega", "Mega Blaziken", { p: 1.3, d: 1.1, s: 1.15 })],
  salamence: [mf("salamence-mega", "Mega Salamence", { p: 1.3, d: 1.2, s: 1.05 })],
  metagross: [mf("metagross-mega", "Mega Metagross", { p: 1.28, d: 1.25, s: 1.1 })],
  absol: [mf("absol-mega", "Mega Absol", { p: 1.3, d: 1.1, s: 1.1 }), mf("absol-megaz", "Mega Absol Z", { types: ["Dark", "Ghost"], p: 1.42, d: 1.15, s: 1.2, z: true, za: true })],
  mewtwo: [mf("mewtwo-megax", "Mega Mewtwo X", { types: ["Psychic", "Fighting"], p: 1.3, d: 1.2, s: 1.05 }), mf("mewtwo-megay", "Mega Mewtwo Y", { p: 1.32, d: 1.15, s: 1.1 })],
  steelix: [mf("steelix-mega", "Mega Steelix", { p: 1.25, d: 1.3, s: 1.0 })],
  sceptile: [mf("sceptile-mega", "Mega Sceptile", { types: ["Grass", "Dragon"], p: 1.28, d: 1.12, s: 1.1 })],
  kyogre: [mf("kyogre-primal", "Primal Kyogre", { p: 1.32, d: 1.2, s: 1.0 })],
  groudon: [mf("groudon-primal", "Primal Groudon", { types: ["Ground", "Fire"], p: 1.32, d: 1.2, s: 1.0 })],
  latias: [mf("latias-mega", "Mega Latias", { p: 1.28, d: 1.2, s: 1.08 })],
  latios: [mf("latios-mega", "Mega Latios", { p: 1.3, d: 1.15, s: 1.1 })],
  diancie: [mf("diancie-mega", "Mega Diancie", { p: 1.32, d: 1.1, s: 1.2 })],
  ampharos: [mf("ampharos-mega", "Mega Ampharos", { types: ["Electric", "Dragon"], p: 1.28, d: 1.2, s: 1.0 })],
  heracross: [mf("heracross-mega", "Mega Heracross", { p: 1.32, d: 1.15, s: 1.0 })],
  houndoom: [mf("houndoom-mega", "Mega Houndoom", { p: 1.28, d: 1.1, s: 1.1 })],
  aggron: [mf("aggron-mega", "Mega Aggron", { types: ["Steel"], p: 1.22, d: 1.4, s: 1.0 })],
  manectric: [mf("manectric-mega", "Mega Manectric", { p: 1.28, d: 1.1, s: 1.12 })],
  sharpedo: [mf("sharpedo-mega", "Mega Sharpedo", { p: 1.3, d: 1.1, s: 1.05 })],
  camerupt: [mf("camerupt-mega", "Mega Camerupt", { p: 1.28, d: 1.25, s: 1.0 })],
  altaria: [mf("altaria-mega", "Mega Altaria", { types: ["Dragon", "Fairy"], p: 1.25, d: 1.2, s: 1.05 })],
  banette: [mf("banette-mega", "Mega Banette", { p: 1.32, d: 1.1, s: 1.05 })],
  glalie: [mf("glalie-mega", "Mega Glalie", { p: 1.3, d: 1.15, s: 1.05 })],
  lopunny: [mf("lopunny-mega", "Mega Lopunny", { types: ["Normal", "Fighting"], p: 1.28, d: 1.1, s: 1.15 })],
  gallade: [mf("gallade-mega", "Mega Gallade", { p: 1.32, d: 1.1, s: 1.05 })],
  abomasnow: [mf("abomasnow-mega", "Mega Abomasnow", { p: 1.25, d: 1.25, s: 1.0 })],
  pinsir: [mf("pinsir-mega", "Mega Pinsir", { types: ["Bug", "Flying"], p: 1.3, d: 1.1, s: 1.12 })],
  aerodactyl: [mf("aerodactyl-mega", "Mega Aerodactyl", { p: 1.28, d: 1.15, s: 1.1 })],
  kangaskhan: [mf("kangaskhan-mega", "Mega Kangaskhan", { p: 1.28, d: 1.2, s: 1.1 })],
  slowbro: [mf("slowbro-mega", "Mega Slowbro", { p: 1.2, d: 1.4, s: 1.0 })],
  beedrill: [mf("beedrill-mega", "Mega Beedrill", { p: 1.35, d: 1.0, s: 1.2 })],
  pidgeot: [mf("pidgeot-mega", "Mega Pidgeot", { p: 1.25, d: 1.1, s: 1.15 })],
  sableye: [mf("sableye-mega", "Mega Sableye", { p: 1.25, d: 1.4, s: 1.0 })],
  medicham: [mf("medicham-mega", "Mega Medicham", { p: 1.28, d: 1.1, s: 1.1 })],
  swampert: [mf("swampert-mega", "Mega Swampert", { p: 1.3, d: 1.2, s: 1.0 })],
  // new in Pokémon Legends: Z-A
  dragonite: [mf("dragonite-mega", "Mega Dragonite", { p: 1.28, d: 1.25, s: 1.05, za: true })],
  greninja: [mf("greninja-mega", "Mega Greninja", { p: 1.28, d: 1.12, s: 1.15, za: true }), lg("greninja-ash", "Ash-Greninja (Battle Bond)", { p: 1.32, d: 1.05, s: 1.28 })],
  delphox: [mf("delphox-mega", "Mega Delphox", { p: 1.3, d: 1.15, s: 1.08, za: true })],
  chesnaught: [mf("chesnaught-mega", "Mega Chesnaught", { p: 1.25, d: 1.3, s: 1.0, za: true })],
  emboar: [mf("emboar-mega", "Mega Emboar", { p: 1.3, d: 1.2, s: 1.0, za: true })],
  feraligatr: [mf("feraligatr-mega", "Mega Feraligatr", { p: 1.3, d: 1.2, s: 1.05, za: true })],
  meganium: [mf("meganium-mega", "Mega Meganium", { p: 1.2, d: 1.3, s: 1.0, za: true })],
  clefable: [mf("clefable-mega", "Mega Clefable", { p: 1.25, d: 1.25, s: 1.0, za: true })],
  starmie: [mf("starmie-mega", "Mega Starmie", { p: 1.28, d: 1.15, s: 1.12, za: true })],
  victreebel: [mf("victreebel-mega", "Mega Victreebel", { p: 1.28, d: 1.15, s: 1.0, za: true })],
  excadrill: [mf("excadrill-mega", "Mega Excadrill", { p: 1.3, d: 1.2, s: 1.1, za: true })],
  froslass: [mf("froslass-mega", "Mega Froslass", { p: 1.25, d: 1.15, s: 1.12, za: true })],
  hawlucha: [mf("hawlucha-mega", "Mega Hawlucha", { p: 1.3, d: 1.1, s: 1.15, za: true })],
  // new in the Mega Dimension DLC
  raichu: [mf("raichu-megax", "Mega Raichu X", { p: 1.35, d: 1.1, s: 1.05, za: true }), mf("raichu-megay", "Mega Raichu Y", { p: 1.3, d: 1.1, s: 1.15, za: true })],
  zeraora: [mf("zeraora-mega", "Mega Zeraora", { types: ["Electric"], p: 1.3, d: 1.15, s: 1.15, za: true })],
  heatran: [mf("heatran-mega", "Mega Heatran", { types: ["Fire", "Steel"], p: 1.28, d: 1.25, s: 1.05, za: true })],
  darkrai: [mf("darkrai-mega", "Mega Darkrai", { types: ["Dark"], p: 1.3, d: 1.15, s: 1.1, za: true })],
  golurk: [mf("golurk-mega", "Mega Golurk", { types: ["Ground", "Ghost"], p: 1.28, d: 1.25, s: 1.0, za: true })],
  staraptor: [mf("staraptor-mega", "Mega Staraptor", { types: ["Fighting", "Flying"], p: 1.3, d: 1.1, s: 1.12, za: true })],
  baxcalibur: [mf("baxcalibur-mega", "Mega Baxcalibur", { types: ["Dragon", "Ice"], p: 1.3, d: 1.2, s: 1.05, za: true })],
  chimecho: [mf("chimecho-mega", "Mega Chimecho", { types: ["Psychic", "Steel"], p: 1.3, d: 1.25, s: 1.05, za: true })],
  crabominable: [mf("crabominable-mega", "Mega Crabominable", { types: ["Fighting", "Ice"], p: 1.28, d: 1.2, s: 1.05, za: true })],
  golisopod: [mf("golisopod-mega", "Mega Golisopod", { types: ["Bug", "Steel"], p: 1.28, d: 1.25, s: 1.05, za: true })],
  scovillain: [mf("scovillain-mega", "Mega Scovillain", { types: ["Grass", "Fire"], p: 1.3, d: 1.1, s: 1.05, za: true })],
  glimmora: [mf("glimmora-mega", "Mega Glimmora", { types: ["Rock", "Poison"], p: 1.3, d: 1.15, s: 1.05, za: true })],
  tatsugiri: [mf("tatsugiri-mega", "Mega Tatsugiri", { types: ["Dragon", "Water"], p: 1.3, d: 1.15, s: 1.08, za: true })],
  meowstic: [mf("meowstic-mega", "Mega Meowstic", { types: ["Psychic"], p: 1.28, d: 1.15, s: 1.1, za: true })],
  magearna: [mf("magearna-mega", "Mega Magearna", { types: ["Steel", "Fairy"], p: 1.3, d: 1.25, s: 1.0, za: true }), mf("magearna-original", "Original Color Magearna", { p: 1.15, d: 1.15, s: 1.1 })],
};

/** Pokémon that can Gigantamax (their Dynamax looks different and ends with an extra blast). */
export const GMAX = new Set(["charizard", "venusaur", "blastoise", "pikachu", "gengar", "lapras", "snorlax", "machamp", "corviknight", "eevee", "kingler", "butterfree", "melmetal", "duraludon", "coalossal", "centiskorch", "drednaw", "orbeetle", "copperajah", "garbodor", "toxtricity", "cinderace", "rillaboom", "inteleon", "urshifu", "hatterene", "grimmsnarl", "alcremie", "appletun", "flapple", "sandaconda"]);

/** Each Gigantamax species' own signature G-Max move (a grand strike where you aim). */
const gm = (id: string, name: string, type: string, desc: string, o: Partial<MoveDef> = {}): MoveDef => ({ id, name, type, kind: "lob", power: 3.2, cd: 4.6, range: 400, windup: 0.55, desc, ...o });
export const GMAX_MOVES: Record<string, MoveDef> = {
  charizard: gm("gmaxwildfire", "G-Max Wildfire", "Fire", "A sea of flame that keeps burning where it lands.", { linger: 3, status: { kind: "brn", chance: 0.6 } }),
  venusaur: gm("gmaxvinelash", "G-Max Vine Lash", "Grass", "Giant vines crash down and lash the whole area.", { linger: 1.5 }),
  blastoise: gm("gmaxcannonade", "G-Max Cannonade", "Water", "A barrage of water cannon fire that leaves a soaking zone.", { linger: 3 }),
  pikachu: gm("gmaxvoltcrash", "G-Max Volt Crash", "Electric", "A giant thunderbolt that paralyzes whatever it hits.", { status: { kind: "par", chance: 0.8 } }),
  gengar: gm("gmaxterror", "G-Max Terror", "Ghost", "A haunting shadow that leaves foes dazed and confused.", { status: { kind: "cnf", chance: 0.8 } }),
  lapras: gm("gmaxresonance", "G-Max Resonance", "Ice", "A wall of freezing sound that crashes down on the foe.", { status: { kind: "frz", chance: 0.35 } }),
  snorlax: gm("gmaxreplenish", "G-Max Replenish", "Normal", "A crushing belly slam that gives back some of its HP.", { drain: 0.35 }),
  machamp: gm("gmaxchistrike", "G-Max Chi Strike", "Fighting", "A focused, crushing strike of pure chi.", { power: 3.5 }),
  corviknight: gm("gmaxwindrage", "G-Max Wind Rage", "Flying", "A raging gale that sweeps up the whole area.", { linger: 2, range: 420 }),
  eevee: gm("gmaxcuddle", "G-Max Cuddle", "Normal", "A huge, sparkling hug of energy that heals Eevee.", { drain: 0.4, power: 3 }),
  kingler: gm("gmaxfoamburst", "G-Max Foam Burst", "Water", "A burst of thick foam that slows everything it covers.", { linger: 2.5 }),
  butterfree: gm("gmaxbefuddle", "G-Max Befuddle", "Bug", "A cloud of powder that puts foes to sleep.", { status: { kind: "slp", chance: 0.6 } }),
  melmetal: gm("gmaxmeltdown", "G-Max Meltdown", "Steel", "Molten metal rains down and keeps burning.", { linger: 2.5, status: { kind: "brn", chance: 0.4 } }),
  duraludon: gm("gmaxdepletion", "G-Max Depletion", "Dragon", "A towering draconic strike from above.", { power: 3.4 }),
  coalossal: gm("gmaxvolcalith", "G-Max Volcalith", "Rock", "Blazing boulders crash down and keep hurting the ground.", { linger: 3 }),
  centiskorch: gm("gmaxcentiferno", "G-Max Centiferno", "Fire", "A ring of fire that traps and burns foes.", { linger: 3, status: { kind: "brn", chance: 0.6 } }),
  drednaw: gm("gmaxstonesurge", "G-Max Stonesurge", "Water", "A flood of sharp stones leaves a painful field.", { linger: 3 }),
  orbeetle: gm("gmaxgravitas", "G-Max Gravitas", "Psychic", "A crushing pulse of gravity pulls the area down.", { linger: 1.8 }),
  copperajah: gm("gmaxsteelsurge", "G-Max Steelsurge", "Steel", "A field of sharp steel spikes erupts and stays.", { linger: 3 }),
  garbodor: gm("gmaxmalodor", "G-Max Malodor", "Poison", "A huge reeking sludge cloud that poisons.", { linger: 3, status: { kind: "psn", chance: 0.9 } }),
  toxtricity: gm("gmaxstunshock", "G-Max Stun Shock", "Electric", "A wild chord of lightning that stuns whatever it hits.", { status: { kind: "par", chance: 0.8 } }),
  cinderace: gm("gmaxfireball", "G-Max Fireball", "Fire", "A giant blazing ball kicked where you aim.", { windup: 0.45, status: { kind: "brn", chance: 0.5 } }),
  rillaboom: gm("gmaxdrumsolo", "G-Max Drum Solo", "Grass", "A thundering drum solo of roots that shakes the ground.", { power: 3.4 }),
  inteleon: gm("gmaxhydrosnipe", "G-Max Hydrosnipe", "Water", "A razor-fine water snipe that never misses.", { power: 3.5, windup: 0.4 }),
  urshifu: gm("gmaxonblow", "G-Max One Blow", "Dark", "One enormous, perfectly aimed blow.", { power: 3.6, windup: 0.45 }),
  hatterene: gm("gmaxsmite", "G-Max Smite", "Fairy", "A dazzling blast of fairy light that confuses.", { status: { kind: "cnf", chance: 0.7 } }),
  grimmsnarl: gm("gmaxsnooze", "G-Max Snooze", "Dark", "A huge yawn of dark energy that sends foes to sleep.", { status: { kind: "slp", chance: 0.5 } }),
  alcremie: gm("gmaxfinale", "G-Max Finale", "Fairy", "A tower of cream that heals Alcremie as it lands.", { drain: 0.4, power: 3 }),
  appletun: gm("gmaxsweetness", "G-Max Sweetness", "Grass", "A sweet, sticky apple blast that heals Appletun.", { drain: 0.35 }),
  flapple: gm("gmaxtartness", "G-Max Tartness", "Grass", "A sour apple blast that smashes down hard.", { power: 3.4 }),
  sandaconda: gm("gmaxsandblast", "G-Max Sandblast", "Ground", "A raging sandstorm that scours the area.", { linger: 3 }),
};

export const Z_MOVES: Record<string, { name: string; bn: string }> = {
  Normal: { name: "Breakneck Blitz", bn: "ব্রেকনেক ব্লিটজ" },
  Fire: { name: "Inferno Overdrive", bn: "ইনফার্নো ওভারড্রাইভ" },
  Water: { name: "Hydro Vortex", bn: "হাইড্রো ভর্টেক্স" },
  Electric: { name: "Gigavolt Havoc", bn: "গিগাভোল্ট হ্যাভক" },
  Grass: { name: "Bloom Doom", bn: "ব্লুম ডুম" },
  Ice: { name: "Subzero Slammer", bn: "সাবজিরো স্ল্যামার" },
  Fighting: { name: "All-Out Pummeling", bn: "অল-আউট পামেলিং" },
  Poison: { name: "Acid Downpour", bn: "অ্যাসিড ডাউনপাউর" },
  Ground: { name: "Tectonic Rage", bn: "টেকটনিক রেজ" },
  Flying: { name: "Supersonic Skystrike", bn: "সুপারসনিক স্কাইস্ট্রাইক" },
  Psychic: { name: "Shattered Psyche", bn: "শ্যাটার্ড সাইকি" },
  Bug: { name: "Savage Spin-Out", bn: "স্যাভেজ স্পিন-আউট" },
  Rock: { name: "Continental Crush", bn: "কন্টিনেন্টাল ক্রাশ" },
  Ghost: { name: "Never-Ending Nightmare", bn: "নেভার-এন্ডিং নাইটমেয়ার" },
  Dragon: { name: "Devastating Drake", bn: "ডেভাস্টেটিং ড্রেক" },
  Dark: { name: "Black Hole Eclipse", bn: "ব্ল্যাক হোল ইক্লিপস" },
  Steel: { name: "Corkscrew Crash", bn: "কর্কস্ক্রু ক্র্যাশ" },
  Fairy: { name: "Twinkle Tackle", bn: "টুইঙ্কল ট্যাকল" },
};
/** A few Pokémon have a Z-Move of their own. */
export const Z_SIGNATURE: Record<string, { name: string; bn: string; type: string }> = {
  pikachu: { name: "Catastropika", bn: "ক্যাটাস্ট্রোপিকা", type: "Electric" },
  snorlax: { name: "Pulverizing Pancake", bn: "পালভারাইজিং প্যানকেক", type: "Normal" },
  eevee: { name: "Extreme Evoboost", bn: "Extreme Evoboost", type: "Normal" },
  incineroar: { name: "Malicious Moonsault", bn: "Malicious Moonsault", type: "Dark" },
  decidueye: { name: "Sinister Arrow Raid", bn: "Sinister Arrow Raid", type: "Ghost" },
  primarina: { name: "Oceanic Operetta", bn: "Oceanic Operetta", type: "Water" },
  marshadow: { name: "Soul-Stealing 7-Star Strike", bn: "Soul-Stealing 7-Star Strike", type: "Ghost" },
  mew: { name: "Genesis Supernova", bn: "Genesis Supernova", type: "Psychic" },
  lycanroc: { name: "Splintered Stormshards", bn: "Splintered Stormshards", type: "Rock" },
  solgaleo: { name: "Searing Sunraze Smash", bn: "Searing Sunraze Smash", type: "Steel" },
  lunala: { name: "Menacing Moonraze Maelstrom", bn: "Menacing Moonraze Maelstrom", type: "Ghost" },
  necrozma: { name: "Light That Burns the Sky", bn: "Light That Burns the Sky", type: "Psychic" },
  tapulele: { name: "Guardian of Alola", bn: "Guardian of Alola", type: "Fairy" },
  tapubulu: { name: "Guardian of Alola", bn: "Guardian of Alola", type: "Fairy" },
  tapufini: { name: "Guardian of Alola", bn: "Guardian of Alola", type: "Fairy" },
  tapukoko: { name: "Gigavolt Havoc", bn: "Gigavolt Havoc", type: "Electric" },
  mimikyu: { name: "Let's Snuggle Forever", bn: "লেটস স্ন্যাগল ফরএভার", type: "Fairy" },
  kommoo: { name: "Clangorous Soulblaze", bn: "ক্ল্যাঙ্গরাস সোলব্লেজ", type: "Dragon" },
};

/**
 * Every move this Pokémon can choose from: the ones it can really learn (see arena-learnsets), its own types' moves
 * first. Anything not in the table (a new Pokémon) gets its types' moves, the Normal moves and a little coverage.
 */
/** Signature moves: only the Pokémon that have them in their default four can use them. */
const SIGNATURE = new Set(["tailwind","terablast","perishsong","crushgrip","lunardance","tailglow","steameruption","hydrosteam","multiattack","crushclaw","armthrust","triplekick","smartstrike","mindblown","dragonenergy","ruination","icespinner","throatchop","collisioncourse","electrodrift","beatup","flipturn","burningbulwark","thunderclap","tachyoncutter","expandingforce","mightycleave","malignantchain","destinybond", "healingwish", "wish", "metronome", "weatherball", "leechseed", "trickroom", "wideguard", "whirlwind", "vcreate", "sunnyday", "transform", "fakeout", "taunt", "courtchange", "archaicbeam", "trick", "rockpolish", "tailwhip", "sandattack", "dragondarts", "blueflare", "freezeshock", "iceburn", "sunsteelstrike", "behemothbash", "dynamaxcannon", "thousandarrows", "thousandwaves", "landswrath", "naturesmadness", "bleakwindstorm", "wildboltstorm", "sandsearstorm", "springtidestorm", "seedflare", "hyperspacefury", "hyperspacehole", "relicsong", "secretsword", "technoblast", "glaciallance", "ivycudgel", "terastarstorm", "freezingglare", "thunderouskick", "fierywrath", "junglehealing", "darkestlariat", "spiritshackle", "sparklingaria", "psychicfangs", "overdrive", "pyroball", "grassyglide", "snipeshot", "wickedblow", "surgingstrikes", "spiritbreak", "makeitrain", "axekick", "fierydance", "mistball", "lusterpurge", "shiftgear", "glaiverush", "icehammer", "firstimpression", "liquidation", "leechlife", "clangoroussoul", "drumbeating", "lavaplume", "icywind", "hornleech", "spikyshield", "mysticalfire", "grassknot", "flyingpress", "acrobatics", "bodypress", "highjumpkick", "voltswitch", "dreameater", "powerwhip", "hammerarm", "rapidspin", "skullbash", "bonerush", "icefang", "payback", "heavyslam", "return", "poweruppunch", "lowkick", "bite", "flamecharge", "morningsun", "softboiled", "bellydrum", "roaroftime", "spacialrend", "aeroblast", "sacredfire", "blastburn", "eternabeam", "judgment", "prismaticlaser", "moongeistbeam", "coreenforcer", "behemothblade", "fleurcannon", "lightofruin", "precipiceblades", "originpulse", "waterspout", "eruption", "psychoboost", "photongeyser", "doomdesire", "zapcannon", "boltstrike", "fusionflare", "fusionbolt", "astralbarrage", "futuresight", "diamondstorm", "oblivionwing", "darkvoid", "hydrocannon", "dragonascent", "steelbeam", "mistyexplosion", "frenzyplant", "headsmash", "gigaimpact", "plasmafists", "clangingscales", "shadowforce"]);

/** Who can set which field hazard (on top of every Ground, Poison and Rock Pokémon, which get their own type's moves anyway). */
const HAZARD_LEARN: [string, string[]][] = [
  ["spikes", ["skarmory", "garchomp", "gengar", "swampert", "excadrill", "steelix", "corviknight", "metagross"]],
  ["toxicspikes", ["glimmora", "toxtricity", "venusaur", "gengar"]],
  ["stealthrock", ["tyranitar", "onix", "steelix", "aerodactyl", "metagross", "garchomp", "excadrill", "glimmora"]],
];

/** Signature moves the generated learnsets lack: the species that really know them. */
const EXTRA_LEARN: Record<string, string[]> = {
  tornadus: ["tailwind"], terapagos: ["terablast"], celebi: ["perishsong"], regigigas: ["crushgrip"], cresselia: ["lunardance"],
  manaphy: ["tailglow"], xurkitree: ["tailglow"], volcanion: ["steameruption", "hydrosteam"], walkingwake: ["hydrosteam", "flipturn"],
  silvally: ["multiattack", "crushclaw"], typenull: ["multiattack", "crushclaw"], buzzwole: ["armthrust"], pheromosa: ["triplekick"],
  kartana: ["smartstrike"], blacephalon: ["mindblown"], regidrago: ["dragonenergy"], wochien: ["ruination", "throatchop"], tinglu: ["ruination", "throatchop"],
  chiyu: ["ruination"], chienpao: ["icespinner", "throatchop"], koraidon: ["collisioncourse"], miraidon: ["electrodrift"], fezandipiti: ["beatup"],
  gougingfire: ["burningbulwark"], ragingbolt: ["thunderclap"], ironcrown: ["tachyoncutter", "expandingforce"], ironboulder: ["mightycleave"], pecharunt: ["malignantchain"],
};

/**
 * Rare and signature moves (only a handful of Pokémon learn each, per the Showdown data). The "same type" shortcut never hands these out:
 * only the species that really learn them (their learnset or default four) can pick them, e.g. Water Shuriken stays with Greninja.
 */
const EXCLUSIVE = new Set([
  "spore", "darkvoid", "bulletpunch", "psystrike", "blazekick", "watershuriken", "meteormash", "kingsshield", "eruption", "sacredfire", "blastburn",
  "fusionflare", "originpulse", "waterspout", "hydrocannon", "frenzyplant", "volttackle", "fusionbolt", "plasmafists", "boltstrike", "glaciate",
  "sacredsword", "skyuppercut", "forcepalm", "machpunch", "precipiceblades", "shoreup", "dragonascent", "aeroblast", "oblivionwing", "photongeyser",
  "prismaticlaser", "esperwing", "psychoboost", "diamondstorm", "accelerock", "spectralthief", "shadowforce", "astralbarrage", "moongeistbeam",
  "spacialrend", "roaroftime", "coreenforcer", "clangingscales", "eternabeam", "nightdaze", "doomdesire", "behemothblade", "crushgrip", "lunardance",
  "tailglow", "steameruption", "hydrosteam", "multiattack", "armthrust", "triplekick", "mindblown", "dragonenergy", "ruination", "collisioncourse",
  "electrodrift", "burningbulwark", "thunderclap", "tachyoncutter", "mightycleave", "malignantchain", "fleurcannon", "lightofruin", "geomancy",
  "judgment", "boomburst", "dragondarts", "blueflare", "freezeshock", "iceburn", "sunsteelstrike", "behemothbash", "dynamaxcannon", "thousandarrows",
  "thousandwaves", "landswrath", "naturesmadness", "bleakwindstorm", "wildboltstorm", "sandsearstorm", "springtidestorm", "seedflare",
  "hyperspacefury", "hyperspacehole", "relicsong", "secretsword", "technoblast", "glaciallance", "ivycudgel", "terastarstorm", "freezingglare",
  "thunderouskick", "fierywrath", "junglehealing", "spiritshackle", "sparklingaria", "overdrive", "pyroball", "snipeshot", "wickedblow",
  "surgingstrikes", "spiritbreak", "makeitrain", "axekick", "fierydance", "mistball", "lusterpurge", "shiftgear", "glaiverush", "icehammer",
  "firstimpression", "clangoroussoul", "drumbeating", "hornleech", "spikyshield", "flyingpress", "highjumpkick", "bonerush", "softboiled", "vcreate",
  "transform", "courtchange"
]);

export function movePool(id: string): string[] {
  const sp = ROSTER.find((s) => s.id === id);
  if (!sp) return [];
  const known = LEARNSETS[id];
  let list: string[];
  if (known) {
    const set = new Set([...sp.moves, ...known].filter((m) => MOVES[m]));
    for (const k of Object.keys(MOVES)) if (sp.types.includes(MOVES[k]!.type) && !SIGNATURE.has(k) && !EXCLUSIVE.has(k)) set.add(k);
    // the newer stat moves, hazards and Seismic Toss reach the Pokémon they suit (by role, type and size)
    const has = (...t: string[]) => sp.types.some((x) => t.includes(x));
    const extra: string[] = [];
    if (sp.role === "brawler") extra.push("swordsdance", "workup");
    if (sp.role === "brawler" && (has("Rock", "Steel", "Bug", "Water", "Ground") || sp.size >= 30)) extra.push("harden");
    if (has("Water", "Rock", "Bug")) extra.push("shellsmash");
    if (has("Normal") || (sp.role === "brawler" && sp.size >= 28)) extra.push("seismictoss");
    if (sp.role === "brawler" || sp.role === "bomber") extra.push("spikes");
    for (const k of extra) if (MOVES[k]) set.add(k);
    list = [...set];
  }
  else {
    const set = new Set<string>(sp.moves);
    for (const k of Object.keys(MOVES)) if ((sp.types.includes(MOVES[k]!.type) || (MOVES[k]!.type === "Normal" && !MOVES[k]!.spec)) && !SIGNATURE.has(k) && !EXCLUSIVE.has(k)) set.add(k);
    for (const k of ["shadowball", "icebeam", "thunderbolt", "flashcannon", "earthquake", "stoneedge", "psychic", "surf", "flamethrower"]) if (MOVES[k]) set.add(k);
    list = [...set];
  }
  for (const k of EXTRA_LEARN[id] ?? []) if (MOVES[k] && !list.includes(k)) list.push(k);
  for (const [mid, who] of HAZARD_LEARN) if (who.includes(id) && MOVES[mid] && !list.includes(mid)) list.push(mid);
  const rank = (m: string) => (sp.types.includes(MOVES[m]!.type) ? 0 : MOVES[m]!.type === "Normal" ? 2 : 1);
  return list.map((m, i) => [m, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
}

/** How far a move reaches (px): used to show where it will land while aiming. */
export function moveReach(mv: MoveDef): number {
  if (mv.kind === "nova") return mv.range ?? 120;
  const r = mv.range ?? (mv.speed ? mv.speed * 0.8 : 300);
  return Math.max(110, Math.min(440, r));
}

/** Four different moves from this Pokémon's pool; anything wrong or missing falls back to its default four. */
export function cleanMoves(id: string, moves?: readonly string[] | null): [string, string, string, string] {
  const sp = ROSTER.find((s) => s.id === id);
  const def = (sp?.moves ?? ["quickattack", "protect", "recover", "swordsdance"]) as [string, string, string, string];
  if (!moves || moves.length !== 4) return def;
  const pool = new Set(movePool(id));
  if (!moves.every((m) => pool.has(m)) || new Set(moves).size !== 4) return def;
  return [moves[0]!, moves[1]!, moves[2]!, moves[3]!];
}

/** The most a Pokémon can do with each gimmick: which ones this species can use. */
export function gimmicksFor(id: string): GimmickKind[] {
  const out: GimmickKind[] = ["awaken", "zmove", "dynamax", "tera"];
  if (MEGAS[id]) out.splice(1, 0, "mega");
  return out;
}

/* ------------------------------------------------------- how each one moves */

export type Loco = "walk" | "run" | "fly" | "float" | "surf" | "slither";
const L = (loco: Loco, ids: string) => ids.split(" ").map((id) => [id, loco] as const);
/** Flyers hover and cross pits; floaters drift and cross pits; runners gallop; surfers swim; slitherers coil. */
export const LOCO: Record<string, Loco> = Object.fromEntries([
  ...L("float", "celebi jirachi uxie mesprit azelf nihilego blacephalon munkidori fluttermane pecharunt porygonz rotom spiritomb dusknoir"),
  ...L("fly", "cresselia tapulele celesteela naganadel fezandipiti roaringmoon ironbundle slitherwing flygon braviary"),
  ...L("surf", "manaphy tapufini milotic"),
  ...L("run", "victini cobalion terrakion virizion silvally pheromosa kartana glastrier spectrier regieleki chienpao koraidon miraidon ironvaliant walkingwake gougingfire ragingbolt bisharp toxicroak krookodile sirfetchd tinkaton annihilape salazzle mienshao"),
  ...L("fly", "charizard dragonite salamence staraptor skarmory corviknight rayquaza hydreigon scizor lugia hooh latias latios reshiram yveltal lunala eternatus tapukoko butterfree orbeetle pidgeot beedrill aerodactyl altaria volcarona"),
  ...L("float", "mewtwo gengar alakazam gardevoir chandelure froslass darkrai chimecho magearna metagross starmie dragapult aegislash meowstic tatsugiri glimmora mew deoxys diancie necrozma banette glalie giratina arceus kyogre alcremie hatterene"),
  ...L("run", "pikachu raichu jolteon arcanine zeraora lucario umbreon absol sceptile blaziken greninja hawlucha excadrill garchomp raikou entei suicune xerneas solgaleo zacian zamazenta marshadow houndoom manectric lopunny lycanroc cinderace eevee weavile infernape"),
  ...L("surf", "lapras"),
  ...L("run", "vaporeon flareon espeon leafeon glaceon sylveon ninetales typhlosion zoroark meowscarada quaquaval"),
  ...L("fly", "togekiss talonflame noivern gliscor"),
  ...L("float", "magnezone"),

  ...L("fly", "tornadus thundurus landorus enamorus articuno zapdos moltres"),
  ...L("float", "hoopa meloetta"),
  ...L("run", "keldeo ogerpon zarude"),

  ...L("slither", "gyarados onix steelix sandaconda"),
]);
export const locoOf = (sp: Species): Loco => LOCO[sp.id] ?? (sp.types.includes("Flying") ? "fly" : sp.types.includes("Ghost") ? "float" : "walk");
/** The ones that burrow when they roll. */
export const DIGGERS = new Set(["garchomp", "excadrill"]);
export const isSwimmer = (sp: Species) => sp.types.includes("Water") || locoOf(sp) === "surf" || locoOf(sp) === "slither";

/** The legendary and mythical ones (for the picker's filter). */
export const LEGENDARY = new Set(["celebi", "regirock", "regice", "registeel", "jirachi", "uxie", "mesprit", "azelf", "regigigas", "cresselia", "manaphy", "victini", "cobalion", "terrakion", "virizion", "volcanion", "typenull", "silvally", "tapulele", "tapubulu", "tapufini", "nihilego", "buzzwole", "pheromosa", "xurkitree", "celesteela", "kartana", "guzzlord", "naganadel", "stakataka", "blacephalon", "glastrier", "spectrier", "regieleki", "regidrago", "wochien", "chienpao", "tinglu", "chiyu", "koraidon", "miraidon", "okidogi", "munkidori", "fezandipiti", "ironvaliant", "fluttermane", "roaringmoon", "walkingwake", "gougingfire", "ragingbolt", "ironcrown", "ironboulder", "pecharunt", "mewtwo", "rayquaza", "heatran", "darkrai", "magearna", "zeraora", "lugia", "hooh", "kyogre", "groudon", "dialga", "palkia", "giratina", "arceus", "mew", "raikou", "entei", "suicune", "latias", "latios", "deoxys", "reshiram", "zekrom", "kyurem", "xerneas", "yveltal", "solgaleo", "lunala", "necrozma", "zacian", "zamazenta", "eternatus", "zygarde", "diancie", "marshadow", "tapukoko", "tornadus", "thundurus", "landorus", "enamorus", "shaymin", "hoopa", "meloetta", "keldeo", "genesect", "calyrex", "ogerpon", "terapagos", "articuno", "zapdos", "moltres", "zarude"]);
