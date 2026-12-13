/**
 * Draws an Arena Brawl fight on a canvas. It reads the engine's state and turns the engine's events into the
 * extras that make it feel good: sparks, rings, floating numbers, screen shake, a slow-motion tint.
 */
import { MOBILITY, TRAIL_COL } from "@/lib/pokemon/arena-mobility";
import { decodeGif, frameAt, type GifFrames } from "./gif-frames";
import { MeleeFx } from "./arena-melee";
import { cloudSprite, texPat, typeTex } from "./arena-tex";
import { Z_TINT, drawZScene, setZSky, zFinale } from "./arena-zmove";
import { DETAIL_STRENGTH, DETAIL_WORLD, detailTile } from "./arena-detail";
import { OWN_SHOT_ART, sigOf, vfxCast, vfxDash, vfxHit, vfxStrike, vfxTrail } from "./arena-vfx";
import { SPEC_ART, drawAura, drawDecals, specBoom, specCast, specDash, specLinger, specShotTrail, specStrike, specWindup, type Decal, type SpecCtx } from "./arena-spec";
import { drawAmbient } from "./arena-scenery";
import { IDENT_IDS, identBoom } from "./arena-ident";
import { FALL_IDS, drawFall } from "./arena-fall";
import { DUSK_BIG, DUSK_IDS, duskFlat, duskItems, duskIsGhost, type DuskSig } from "./arena-dusk";
import { WYRM_BIG, WYRM_IDS, wyrmFlat, wyrmItems, type WyrmSig } from "./arena-wyrm";
import { electroBoom } from "./arena-elec";
import { COSMIC_SHOT, drawCosmicShot, drawSty, flatSty, newSty, tickSty, type Sty } from "./arena-style";
import { drawVariantShot } from "./arena-shotart";
import { fancyHit } from "./arena-hitfancy";
import { drawStatusFancy, statusBurst } from "./arena-statusfx";
import { drawGimmickAura } from "./arena-gimmickfx";
import { drawShotStack } from "./arena-stack";
import { FX13_IDS, boom13, flat13, items13, newF13, tick13, type F13 } from "./arena-fx13";
import { isVortex } from "./arena-vortex";
import { HELL_IDS, hellFlat, hellItems, type HellSig } from "./arena-hell";
import { DRAKE_BOLTS, DRAKE_SHOTS, drakeFlat, drakeItems, drakeShotLift, drawDrakeBody, drawDrakeGround, type DrakeSig } from "./arena-drake";
import { pmdEnabled, pmdFrame, type PmdState } from "./arena-pmd";
import { drawBondShuriken, drawShuriken, drawWaterKunai } from "./arena-shuriken";
import { playMegaLook } from "./arena-megafx";
import { MEGA_MOVES, STYLE_OF_TYPE } from "@/lib/pokemon/arena-megamoves";
import { PSY_IDS, psyFlat, psyItems, psyLife, type PsySig } from "./arena-psy";
import { addPlate, drawPlates, type Plate } from "./arena-ice";
import { BEAM_STYLE, drawBeamStyle } from "./arena-beams";
import { Scars } from "./arena-scars";
import { CROWD_FRAMES, crowdFrames } from "./arena-crowd";
import { drawIceSheet, drawOcean } from "./arena-water";
import { ARENA, DIVE_DASH, VANISH_DASH, moveOf, type Ev, type Fighter, type Proj, type StageKind, type State } from "@/lib/pokemon/arena-engine";
import { drawRigged, newRig, personaOf, stepRig, type Persona, type RigOpts, type RigState } from "@/components/pokemon/arena-rig";
import { drawHazard } from "@/components/pokemon/arena-hazard";
import { organic, sigil, smooth as smoothPath } from "@/components/pokemon/arena-shape";
import { SIG_MOVES, isTall, newSig, sigFlat, sigItems, type Sig } from "@/components/pokemon/arena-sigfx";
import { blob, drawArenaFx, drawFoam, drawHole, drawLavaPit, drawLightning, drawObstacle, drawPool, drawShot, stageBackground } from "@/components/pokemon/arena-art";
import { FIELDS, ITEMS, MOVES, isPhysical, moveReach, type MoveDef } from "@/lib/pokemon/arena-data";
import { TYPE_COLOR, spriteChain } from "@/lib/pokemon/shared";
import { setLod } from "./arena-lod";
import { PixelFxLayer, actorFromMask, preloadPixelfx, targetX, type PxId } from "./arena-pixelfx";
import { MOVE_FX, STRIKE_AT, type FxE } from "./arena-movefx";

const BEAM_PAL: Record<string, [string, string, string]> = {
  Grass: ["#7be04a", "#fff3a0", "#ffffff"],
  Water: ["#3aa0ff", "#bfe8ff", "#ffffff"],
  Fire: ["#ff6a1a", "#ffd24d", "#fff7d0"],
  Ice: ["#7fd8ff", "#dff6ff", "#ffffff"],
  Dragon: ["#7a5cff", "#4fe3ff", "#ffffff"],
  Fairy: ["#ff8fd8", "#ffd6f2", "#ffffff"],
  Steel: ["#9fb4c4", "#e4eef5", "#ffffff"],
  Ghost: ["#9a4fe0", "#d9b3ff", "#ffffff"],
  Dark: ["#6a3ab0", "#b58cff", "#ffffff"],
  Psychic: ["#ff6fd0", "#ffd0f2", "#ffffff"],
  Flying: ["#9ad6ff", "#e8f7ff", "#ffffff"],
  Normal: ["#ffd86b", "#fff3c9", "#ffffff"],
  Poison: ["#b04fe0", "#e6b3ff", "#ffffff"],
  Bug: ["#9ad03a", "#e5ffa8", "#ffffff"],
  Rock: ["#b89a68", "#efe0b8", "#ffffff"],
  Ground: ["#c8a050", "#f0dca0", "#ffffff"],
  Fighting: ["#ff6a4a", "#ffd0b8", "#ffffff"],
};

type Parti = { baked?: boolean; /** comes down from the sky in the player views: straight down onto its spot, standing upright */ sky?: boolean; ox?: number; oy?: number; oy2?: number; ax?: number; ay?: number; /** height above the floor (the player views lift it on screen) */ z?: number; vz?: number; gz?: number; kind: "plume" | "pillar" | "dome" | "orbit" | "dot" | "streak" | "ring" | "gring" | "glow" | "smoke" | "text" | "puff" | "plank" | "crack" | "bolt" | "shard" | "star" | "arc" | "cross" | "spark" | "flame" | "leaf" | "bubble" | "flake" | "splat"; x2?: number; y2?: number; seed?: number; rot?: number; vr?: number; edge?: string; x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; grow: number; color: string; text?: string; weight?: number };

const col = (t: string) => TYPE_COLOR[t] ?? "#ffffff";
/** Lob moves that come down as a glowing orb (their own element, with a tail) before they land. */
/** The same colour with a different opacity (for gradient stops); other colour formats pass through. */
const withA = (c: string, a: number) => {
  if (c[0] === "#" && c.length === 7) { const n = parseInt(c.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
  return c;
};
const hsh = (n: number) => { const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
const ORB_LOBS = new Set<string>();
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeOutBack = (k: number) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
const smooth = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

type Pic = HTMLImageElement | HTMLCanvasElement;
const picW = (p: Pic) => (p instanceof HTMLImageElement ? p.naturalWidth : p.width) || 96;
const picH = (p: Pic) => (p instanceof HTMLImageElement ? p.naturalHeight : p.height) || 96;

export type SpriteSource = (id: string, num: number) => string[];
let blankCv: HTMLCanvasElement | null = null;
/** True when a picture has nothing visible in it (a transparent placeholder some picture servers return for a form they lack), so the body would show as a glow only. */
function blankPic(src: CanvasImageSource | null | undefined): boolean {
  try {
    if (!src) return false;
    const w = (src as HTMLImageElement).naturalWidth || (src as HTMLCanvasElement).width || 0, h = (src as HTMLImageElement).naturalHeight || (src as HTMLCanvasElement).height || 0;
    if (w <= 2 || h <= 2) return true; // a 1-pixel stub
    blankCv ??= document.createElement("canvas");
    blankCv.width = blankCv.height = 40;
    const c = blankCv.getContext("2d", { willReadFrequently: true })!;
    c.clearRect(0, 0, 40, 40);
    c.drawImage(src, 0, 0, 40, 40);
    const d = c.getImageData(0, 0, 40, 40).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 24) n++;
    return n < 6;
  } catch {
    return false; // cannot be read (a picture from another site): trust it
  }
}
const probe = spriteChain({ id: "pikachu", num: 25 }, { still: true });
const defaultSources: SpriteSource = (id, num) => {
  if (id.includes("-")) {
    // Mega and Gigantamax forms live only in some folders of the picture server; try each name they might have
    const flat = id.replace(/-/g, "");
    const dex = (probe[0] ?? "").replace("pikachu", id);
    const gen5 = (probe[1] ?? "").replace("pikachu", id);
    const ani = dex.replace("/dex/", "/ani/").replace(".png", ".gif");
    return [dex, gen5, ani, dex.replace(id, flat), ani.replace(id, flat)].filter((u) => u.length > 10);
  }
  const chain = spriteChain({ id, num }, { still: true });
  // pixel sprites first (they match the arena), then the larger pictures
  const ani = chain[0]!.replace("/dex/", "/ani/").replace(".png", ".gif");
  return [chain[1], chain[0], ...chain.slice(2), ani].filter(Boolean) as string[];
};

/** One colour per seat in a multiplayer fight, so every name can be told apart. */
/** How far the ground continues past the arena's edges, so a wide screen or a tilted view never shows black. */
const PAD = { l: 420, r: 420, t: 300, b: 300 };
/** The screen is always laid out as these units (the arena itself is bigger now: the picture is scaled so zoom 1 shows all of it). */
const SCR = { W: 960, H: 600, CX: 480, CY: 300 };
/** The kinds of effect that are big, soft and bright: in the player views they are thinned out when they fill the screen. */
/** Kinds of piece that can fall out of the sky in the player views. */
const SKY3 = new Set<string>(["streak", "plank", "shard", "flame", "dot", "leaf", "flake", "spark", "star", "smoke", "puff"]);
const FILL3 = new Set<string>(["splat", "glow", "cross", "dome", "puff", "smoke", "plume", "star", "gring", "shard"]);
const ARENA_FIT = SCR.W / ARENA.W;
/** Where the sun is, as a direction in the arena (an angle): it lights the sprites, throws the shadows and shows in the sky of the player views. */
const SUN_AZ = -2.3;
/** The colour of the stone wall round the arena, by stage. */
/** The look of the stands for each arena: seat colour, the colours people wear, the roof and the floodlights. */
type StandLook = { seat: [number, number]; hues: number[]; sat: number; roof: string; roofLit: string; light: string; glow: string; skin?: [string, string] };
const STAND_LOOK: Record<string, StandLook> = {
  grass: { seat: [140, 14], hues: [0, 50, 210, 120], sat: 46, roof: "#4d5a46", roofLit: "#7d8f72", light: "#fffbe6", glow: "255,246,200" },
  stone: { seat: [222, 10], hues: [0, 215, 45, 285], sat: 44, roof: "#464b58", roofLit: "#7d8394", light: "#f4f6ff", glow: "226,232,255" },
  dirt: { seat: [30, 22], hues: [8, 36, 200, 50], sat: 48, roof: "#68472d", roofLit: "#a07448", light: "#ffe7b8", glow: "255,214,150" },
  crystal: { seat: [268, 26], hues: [270, 300, 190, 330], sat: 52, roof: "#372a66", roofLit: "#7a62c4", light: "#e6d8ff", glow: "190,150,255" },
  ice: { seat: [205, 26], hues: [200, 185, 350, 220], sat: 40, roof: "#7ea3bf", roofLit: "#cfe7f7", light: "#eaf8ff", glow: "190,235,255" },
  lava: { seat: [8, 30], hues: [0, 22, 42, 350], sat: 58, roof: "#3a1f1c", roofLit: "#8a4636", light: "#ffcf9a", glow: "255,150,70" },
  coast: { seat: [196, 20], hues: [190, 32, 0, 55], sat: 46, roof: "#b7a77c", roofLit: "#e8dcb6", light: "#fff3d2", glow: "255,236,180" },
  meadow: { seat: [112, 16], hues: [52, 330, 205, 100], sat: 46, roof: "#6f8f55", roofLit: "#a5c486", light: "#fffbe0", glow: "255,248,200" },
  glacier: { seat: [200, 22], hues: [200, 180, 0, 225], sat: 38, roof: "#86aac4", roofLit: "#d6ecfa", light: "#eefaff", glow: "200,238,255" },
  ocean: { seat: [206, 28], hues: [200, 170, 40, 0], sat: 46, roof: "#2e5876", roofLit: "#6aa0c4", light: "#e8f7ff", glow: "170,225,255" },
};
const WALL_COL: Record<string, string> = { grass: "#6a7a58", stone: "#6b707c", dirt: "#8a6a48", crystal: "#5a4a8c", ice: "#9cc0da", lava: "#5a3430", coast: "#9a8a68" };
function shadeHex(hex: string, m: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * m)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
const groundCache = new Map<string, HTMLCanvasElement>();
/** The floor plus a margin around it: the floor mirrored outward and dimmed, so it reads as the arena's surroundings. */
function extendedGround(stage: StageKind): HTMLCanvasElement {
  let c = groundCache.get(stage);
  if (c) return c;
  const bg = stageBackground(stage);
  const W = ARENA.W, H = ARENA.H;
  c = document.createElement("canvas");
  c.width = W + PAD.l + PAD.r;
  c.height = H + PAD.t + PAD.b;
  const x = c.getContext("2d")!;
  x.translate(PAD.l, PAD.t);
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      x.save();
      x.translate(i === 0 ? 0 : i < 0 ? 0 : 2 * W, j === 0 ? 0 : j < 0 ? 0 : 2 * H);
      x.scale(i === 0 ? 1 : -1, j === 0 ? 1 : -1);
      x.drawImage(bg, 0, 0);
      x.restore();
    }
  }
  // outside the arena everything is darker, fading out toward the far edges
  x.save();
  x.beginPath();
  x.rect(-PAD.l, -PAD.t, c.width, c.height);
  x.rect(0, 0, W, H);
  x.fillStyle = "rgba(4,8,16,.58)";
  x.fill("evenodd");
  x.restore();
  // a soft shadow where the arena wall meets the outside
  for (const [gx0, gy0, gx1, gy1, rx, ry, rw, rh] of [
    [0, 0, -34, 0, -34, 0, 34, H],
    [W, 0, W + 34, 0, W, 0, 34, H],
    [0, 0, 0, -34, 0, -34, W, 34],
    [0, H, 0, H + 34, 0, H, W, 34],
  ] as const) {
    const gr = x.createLinearGradient(gx0, gy0, gx1, gy1);
    gr.addColorStop(0, "rgba(0,0,0,.45)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = gr;
    x.fillRect(rx, ry, rw, rh);
  }
  groundCache.set(stage, c);
  return c;
}
const NAME_COLORS = ["#ff8a8a", "#74c0fc", "#ffe066", "#d0bfff", "#69dbb2"];

const SHOW_SCORCH = false;
export type View = "top" | "third" | "first";
type Cam3 = { px: number; py: number; H: number; phi: number; cp: number; sp: number; fl: number; hz: number; fx: number; fy: number; rx: number; ry: number };
let WARP_C: HTMLCanvasElement | null = null;

/** Flying shots drawn with the pixel-art sprites? Off: shooting moves use their original art. */
const PIXEL_SHOTS = false;
/** Moves whose blast gets the cartoon smoke burst. */
const STY_SMOKE = new Set(["explosion", "selfdestruct", "fireblast", "mistyexplosion", "bulldoze"]);
const STY_STAR = new Set(["dracometeor", "cosmicrequiem", "futuresight", "doomdesire", "photongeyser", "moonblast", "lightofruin"]);
const STY_SOLAR = new Set(["eruption", "blastburn", "fusionflare", "blueflare"]);
const STY_CASCADE = new Set(["waterspout", "gmaxcannonade", "gmaxfoamburst"]);
/** Moves whose blast is drawn as a ribbon tornado. */
const STY_TORNADO = new Set(["whirlwind", "hurricane", "gmaxwindrage"]);
/** Blade-like shots drawn as a smooth glowing crescent (not a ball): colours are [edge, body]. */
const SLASH_SHOTS: Record<string, [string, string]> = { airslash: ["#ffffff", "#9fd4ff"], psychocut: ["#ffe6fa", "#ff6ac8"] };

/** Wind shots drawn as one smooth spinning swirl from the first frame (no change of picture in flight): [edge, body]. */
const WIND_SHOTS: Record<string, [string, string]> = { gust: ["#ffffff", "#bfe0ff"], hurricanegale: ["#ffffff", "#8fc4ff"], icywind: ["#f2fcff", "#7fdcff"] };

export class ArenaRenderer {
  private ctx: CanvasRenderingContext2D;
  private parts: Parti[] = [];
  private shake = 0;
  private shakeT = 0;
  private zoomPulse = 0;
  private flashT = 0;
  private flashWall = 0;
  private tint: { t: number; c: string; until: number } | null = null;
  private perfectT = 0;
  private imgs = new Map<string, HTMLImageElement | "fail" | "loading">();
  private tints = new WeakMap<object, Map<string, HTMLCanvasElement>>();
  /** Animated (limb-moving) sprites, front and back views, and how far each fighter's animation has played. */
  private anims = new Map<string, GifFrames | HTMLImageElement | "loading" | "fail">();
  private rigs = new Map<number, RigState>();
  private poses = new Map<number, {
    clock: number; atk: number; atkDir: number; hurt: number; hx: number; hy: number; kind?: string; aura?: { c: string; t: number };
    /** the way it faces, smoothed (so a full turn glides) */
    fs?: number;
    /** facing left / away, with a margin so it does not flicker at the edge */
    left?: boolean;
    back?: boolean;
    /** -1 .. 1, eased: the picture turns round through its edge instead of flipping */
    fd?: number;
    /** Showdown pictures only: eased width / height / lean for the eight headings */
    h8?: { w: number; h: number; l: number; p: number };
    /** the picture it is changing from, and how much of that change is left (a cross-fade between its front and back views) */
    fade?: number;
    fadeIm?: Pic;
    /** eased ground speed, so starting and stopping blend instead of snapping between standing and walking */
    sm?: number;
    /** 1 -> 0 over a fifth of a second after it turns round: drives the little squash */
    tp?: number;
    lastIm?: Pic;
  }>();
  private dtr = 0;
  /** the ice laid down behind a surfing Ice Pokémon, by fighter */
  private iceTrails = new Map<number, { list: Plate[]; lx: number; ly: number }>();
  /** Scorch marks left on the floor by blasts; they fade slowly. */
  private meleeFx = new MeleeFx();
  private clones = new Map<number, number>();
  /** Mega Greninja's giant shuriken while its clones feed it: when it began and how long it takes */
  private shurForm = new Map<number, { t0: number; dur: number; dyna?: boolean }>();
  /** where each giant shuriken was last seen, so a splash can burst where it ends */
  private shurLast = new Map<number, { x: number; y: number; R: number; held: boolean; fire?: boolean }>();
  private dances = new Map<number, { until: number; kind: string }>();
  /** Rocks lifted off the floor by a psychic pulse. */
  private waves: { x: number; y: number; r: number; t: number; life: number; kind: string }[] = [];
  /** Moves with a signature look (tornado, wave, storm) that are playing now. */
  private sigs: Sig[] = [];
  private hells: HellSig[] = [];
  private psys: PsySig[] = [];
  private drakes: DrakeSig[] = [];
  private dusks: DuskSig[] = [];
  private wyrms: WyrmSig[] = [];
  private fx13: F13[] = [];
  private sty: Sty[] = [];
  private styCast = new Map<number, number>();
  private addSty(k: Parameters<typeof newSty>[0], x: number, y: number, r: number, type: string, ang = 0) {
    this.sty.push(newSty(k, x, y, r, type, ang));
    if (this.sty.length > 14) this.sty.shift();
  }
  private pfx = new PixelFxLayer();
  private rocks: { x: number; y: number; h: number; hMax: number; rot: number; vr: number; size: number; t: number; max: number; seed: number }[] = [];
  private scorch: { x: number; y: number; r: number; seed: number; t: number; max: number; type: string }[] = [];
  private later: { t: number; fn: () => void }[] = [];
  /** Type-specialty art: timed floor drawings, auras around fighters, strikes already seen, and the "night" dimming. */
  private decals: Decal[] = [];
  private auras = new Map<number, { kind: string; start: number; until: number }>();
  private specSeen = new Set<number>();
  private vfxSeen = new Set<number>();
  private nightT = 0;
  private sctxV: SpecCtx | null = null;
  private get sctx(): SpecCtx {
    const self = this;
    return (this.sctxV ??= {
      get q() { return self.q; },
      get load() { return self.parts.length / Math.max(1, Math.round(950 * (0.45 + 0.55 * self.q))); },
      add: (p) => { this.parts.push({ vx: 0, vy: 0, g: 0, size: 5, grow: 0, max: p.life, ...p } as unknown as Parti); },
      ring: (x, y, color, r, life) => this.ring(x, y, color, r, life),
      later: (t, fn) => { this.later.push({ t, fn }); },
      shake: (a, d) => { this.shake = Math.max(this.shake, a); this.shakeT = Math.max(this.shakeT, d); },
      flash: (t) => { this.flashT = Math.max(this.flashT, t); },
      night: (t) => { this.nightT = Math.max(this.nightT, t); },
      decal: (d) => {
        this.decals.push({ ...d, t: 0 });
        if (this.decals.length > 22) this.decals.shift();
        if (d.kind === "crater") this.scar(d.x, d.y, Math.max(11, d.r * 0.5), "Ground");
        else if (d.kind === "quake") { this.scars.web(d.x, d.y, d.r * 0.95); this.scars.ring(d.x, d.y, d.r * 0.5); }
      },
      scorch: (x, y, r, type) => { this.scorch.push({ x, y, r, seed: Math.random() * 100, t: 2.5, max: 2.5, type }); if (this.scorch.length > 28) this.scorch.shift(); },
    });
  }
  private failAt = new Map<string, number>();
  private t = 0;
  private scale = 1;
  private banner: { text: string; t: number; color: string } | null = null;
  /** The "ULTIMATE ATTACK" band that sweeps across the screen. */
  private ultBanner: { sub: string; t: number; color: string } | null = null;
  /** The aim line or circle shown while a move is being aimed, and the reticle under the mouse. */
  private aimShow: { from: Fighter; mv: MoveDef; x: number; y: number } | null = null;
  private reticle: { x: number; y: number } | null = null;
  private zoom = 1;
  /** The Z-Move cinematic playing right now. */
  private z: { t: number; name: string; type: string; x: number; y: number } | null = null;
  /** A transformation in progress for a fighter: the old body, a build-up, then the new one. */
  private morphs = new Map<number, { kind: "mega" | "dyna" | "tera" | "awaken"; t: number; max: number; swap: number; color: string; z?: boolean; gmax?: boolean }>();
  private hist = new Map<number, { x: number; y: number }[]>();
  /** Special movement: where each fighter last left a mark on the floor. */
  private movLast = new Map<number, { x: number; y: number }>();
  private flashed = new Set<number>();
  private debris: { x: number; y: number; seed: number; t: number }[] = [];
  /** damage that stays on the floor for the whole match */
  private scars = new Scars();
  private scarKey: unknown = null;
  private frzBorn = new Map<number, number>();
  /** when each blast-made pillar was first seen (for its rise and the puff of dust) */
  private pilBorn = new Map<number, number>();
  private scarStage: string = "";
  private recentScars: { x: number; y: number; t: number }[] = [];
  /** lay a lasting crater, unless one was just made on the same spot by another layer of the same impact */
  private scar(x: number, y: number, r: number, type: string) {
    this.recentScars = this.recentScars.filter((q) => this.t - q.t < 0.5);
    if (this.recentScars.some((q) => Math.hypot(q.x - x, q.y - y) < 28)) return;
    this.recentScars.push({ x, y, t: this.t });
    this.scars.crater(x, y, r, type);
  }
  /** a blast of a given type marks the ground in that type's way (see Scars.impact); skipped if another layer just marked the same spot */
  private impactMarks(x: number, y: number, r: number, type: string) {
    this.recentScars = this.recentScars.filter((q) => this.t - q.t < 0.5);
    if (this.recentScars.some((q) => Math.hypot(q.x - x, q.y - y) < 28)) return;
    this.recentScars.push({ x, y, t: this.t });
    this.scars.impact(x, y, Math.min(r, 140), type);
  }
  /** Lasting ground damage under a storm or tornado, in the look of its type: scorched and cracked, wet and rippled, gouged, leaf-strewn, sand-scoured. */
  private vortexMarks(style: string, x: number, y: number, r: number, type: string, first: boolean) {
    const S = this.scars;
    const t = ({ magmastorm: "Fire", waterspout: "Water", hurricane: "Flying", leafstorm: "Grass", sandstorm: "Ground" } as Record<string, string>)[style] ?? type;
    if (first) {
      S.ring(x, y, r * 0.8);
      this.scar(x, y, Math.max(12, r * 0.42), t);
      if (style === "magmastorm" || style === "hurricane" || style === "sandstorm") S.web(x, y, r * 0.9);
      S.rubble(x, y, r * 0.95, Math.round(4 + r / 12));
      if (style === "magmastorm") { this.scorch.push({ x, y, r: Math.min(40, r * 0.5), seed: Math.random() * 100, t: 3, max: 3, type: "Fire" }); if (this.scorch.length > 28) this.scorch.shift(); }
    } else if (style === "waterspout" || style === "leafstorm") {
      S.ring(x, y, Math.max(10, r * 0.6));
    } else {
      this.scar(x, y, Math.max(7, r * 0.3), t);
      S.rubble(x, y, r, 2);
    }
  }
  private camX = ARENA.CX;
  private camY = ARENA.CY;

  private tilt = 90;
  /** "top": the usual view from above (see `tilt`). "third": a camera behind the player. "first": through the player's eyes. */
  private view: View = "top";
  /** Which way the camera looks on the floor (an angle in the arena's own x/y plane). */
  private yaw = -Math.PI / 2;
  private yawInit = false;
  /** While above 0 the player is turning the camera by hand, so it does not swing to the nearest foe. */
  private manualT = 0;
  private autoTurn = true;
  private bob = 0;
  /** How fast the player is running, 0..1, eased: the camera drifts back and the view widens a little as it runs. */
  private spd = 0;
  /** How round the shadow under the Pokémon being drawn should be (set by the floor-perspective of its spot). */
  /** Screen scale of the last thing placed for a player view (pixels per arena unit). */
  private sc3 = 1;
  private gkNow = 1;
  private horCol = "#a9d6c2";
  private c3: Cam3 = { px: ARENA.CX, py: ARENA.CY, H: 140, phi: 0.37, cp: 0.93, sp: 0.36, fl: 520, hz: 108, fx: 0, fy: -1, rx: 1, ry: 0 };
  /** Width of the screen in arena units (960 on a 16:10 box, more on a wide phone or monitor) and the extra zoom that fills it. */
  private sw = SCR.W;
  private fit = 1;
  get viewW() {
    return this.sw;
  }
  /** Height of the screen in the same units as `viewW`. */
  get viewH() {
    return SCR.H;
  }
  private get cx() {
    return this.sw / 2;
  }
  private teamMode = false;
  private youTeam = -1;
  private gc: HTMLCanvasElement | null = null;
  private ac: HTMLCanvasElement | null = null;
  private shx = 0;
  private shy = 0;

  constructor(readonly canvas: HTMLCanvasElement, private sources: SpriteSource = defaultSources) {
    preloadPixelfx();
    this.ctx = canvas.getContext("2d")!;
    try {
      const v = Number(localStorage.getItem("arena-brawl-tilt"));
      this.tilt = v === 90 || v === 60 || v === 45 || v === 30 ? v : 60;
      const w = localStorage.getItem("arena-brawl-view");
      this.view = w === "third" || w === "first" ? w : "top";
    } catch {
      this.tilt = 60;
    }
    this.c3 = this.makeC3();
  }

  /** The way the game is seen: from above, from behind the player, or through the player's eyes. */
  setView(v: View) {
    if (v !== this.view) this.yawInit = false;
    this.view = v === "third" || v === "first" ? v : "top";
    try {
      localStorage.setItem("arena-brawl-view", this.view);
    } catch {
      /* storage unavailable */
    }
    this.c3 = this.makeC3();
  }
  getView(): View {
    return this.view;
  }
  /** The direction the camera looks (the same angle the game uses for "which way is it facing"). */
  getYaw() {
    return this.yaw;
  }
  /** Turn the camera by hand (radians). For a moment it then stays where it was put instead of swinging to the nearest foe. */
  turn(d: number) {
    this.yaw += d;
    this.manualT = 2.2;
  }
  /** Photo mode: the camera stays on a spot of the floor you choose (null = follow the player again). */
  private photo: { x: number; y: number } | null = null;
  /** Photo mode: no bars, names, numbers or banners over the picture. */
  private clean = false;
  setPhoto(on: boolean, at?: { x: number; y: number }) {
    this.clean = on;
    if (on) this.photo = this.photo ?? (at ? { x: at.x, y: at.y } : { x: this.camX, y: this.camY });
    else this.photo = null;
    if (on) this.manualT = 1e9;
    else this.manualT = 0;
    // the picture is drawn at full sharpness while taking photos
    if (on) { this.q = 1; this.qAt = this.t; this.hi = true; }
    this.resize();
  }
  isPhoto() {
    return this.clean;
  }
  /** Slide the photo camera by a drag of (sx, sy) screen pixels: sideways and forwards in the player views, over the floor from above. */
  panBy(sx: number, sy: number) {
    if (!this.photo) return;
    const lim = (v: number, hi: number) => Math.max(0, Math.min(hi, v));
    if (this.v3) {
      const c = this.c3;
      const k = 1.3;
      this.photo.x = lim(this.photo.x - sx * k * c.rx + sy * k * c.fx, ARENA.W);
      this.photo.y = lim(this.photo.y - sx * k * c.ry + sy * k * c.fy, ARENA.H);
    } else {
      const k = 1 / Math.max(0.3, this.zoom * this.fit * this.tp.tz);
      this.photo.x = lim(this.photo.x - sx * k * (SCR.W / Math.max(1, this.canvas.clientWidth)), ARENA.W);
      this.photo.y = lim(this.photo.y - (sy * k * (SCR.H / Math.max(1, this.canvas.clientHeight))) / Math.max(0.3, this.tp.s), ARENA.H);
    }
  }
  /** Whether the camera may turn to face the nearest foe by itself (off while a mouse is aiming). */
  setAutoTurn(on: boolean) {
    this.autoTurn = on;
  }
  private get v3() {
    return this.view !== "top";
  }
  /** Where the camera is and how it looks, worked out from the player's place, the way it faces and the zoom. */
  private makeC3(): Cam3 {
    const th = this.yaw;
    const fx = Math.cos(th);
    const fy = Math.sin(th);
    const z = this.zoom;
    const third = this.view === "third";
    const H = third ? 140 / Math.sqrt(z) : 58 + this.bob;
    const dist = third ? (290 / z) * (1 + 0.14 * this.spd) : -12;
    const fl = (third ? 520 : 400 * Math.sqrt(z)) * (1 - (third ? 0.03 : 0.08) * this.spd);
    const phi = third ? Math.atan2(H, dist + 70) : 0.06;
    return { px: this.camX - fx * dist, py: this.camY - fy * dist, H, phi, cp: Math.cos(phi), sp: Math.sin(phi), fl, hz: SCR.CY - fl * Math.tan(phi), fx, fy, rx: -fy, ry: fx };
  }
  /** A floor point -> the screen, for the player-view cameras. null when it is behind the camera. */
  private proj3(x: number, y: number) {
    const c = this.c3;
    const dx = x - c.px;
    const dy = y - c.py;
    const z = dx * c.fx + dy * c.fy;
    const l = dx * c.rx + dy * c.ry;
    const depth = z * c.cp + c.H * c.sp;
    if (depth < 25) return null;
    const sc = c.fl / depth;
    return { x: this.cx + l * sc, y: SCR.CY - (z * c.sp - c.H * c.cp) * sc, sc, depth, l, z };
  }
  /** Put the drawing at a floor point for the player-view cameras (saves the context; the caller restores it). */
  private place3(g: CanvasRenderingContext2D, x: number, y: number, mode: "bb" | "fl" | "mix", lift = 0): boolean {
    const q = this.proj3(x, y);
    if (!q || (mode === "bb" && q.depth < 45)) return false;
    const c = this.c3;
    const k = this.scale;
    const sc = q.sc;
    this.sc3 = sc;
    // how squashed the floor looks at this distance
    const sf = c.H / q.depth;
    this.gkNow = Math.max(0.4, Math.min(2.4, sf * 2.3));
    g.save();
    // things far away fade into the haze
    const fog = Math.max(0, Math.min(1, (q.depth - 550) / 1000));
    if (fog > 0) g.globalAlpha *= 1 - fog * 0.75;
    if (mode === "bb") {
      g.setTransform(k * sc, 0, 0, k * sc, k * (q.x + this.shx - x * sc), k * (q.y + this.shy - y * sc - lift * sc));
    } else {
      const f = mode === "fl" ? sf : 1 - (1 - sf) * 0.45;
      const lc = (q.l / q.depth) * c.cp;
      const a = sc * (c.rx - lc * c.fx);
      const cc = sc * (c.ry - lc * c.fy);
      const b = -sc * f * c.fx;
      const d = -sc * f * c.fy;
      g.setTransform(k * a, k * b, k * cc, k * d, k * (q.x + this.shx - a * x - cc * y), k * (q.y + this.shy - b * x - d * y - lift * sc));
    }
    return true;
  }

  /** Camera angle over the floor: 90 looks straight down, lower angles lean the view into a 3D-style perspective. */
  setTilt(deg: number) {
    this.tilt = deg === 60 || deg === 45 || deg === 30 ? deg : 90;
    try {
      localStorage.setItem("arena-brawl-tilt", String(this.tilt));
    } catch {
      /* storage unavailable */
    }
  }
  /** Team Battle: allies get a blue ring and name, foes a red one. */
  setTeamMode(on: boolean) {
    this.teamMode = on;
  }
  getTilt() {
    return this.tilt;
  }
  /** s: how much the floor's depth is squashed; c: how fast things shrink with distance; tz: extra zoom so the floor still fills the frame. */
  private get tp() {
    // fv / ov: how tall Pokémon / scenery look next to the floor (higher camera = more foreshortened, lower = taller)
    // sh: how round the shadows and rings under things are (they are drawn for a low camera; seen from higher they open up)
    const f = this.fit;
    switch (this.tilt) {
      case 60: return { s: 0.866, c: 0.2, tz: 1.1 * f, fv: 0.9, ov: 0.93, sh: 2.0 };
      case 45: return { s: 0.707, c: 0.38, tz: 1.25 * f, fv: 1.0, ov: 1.08, sh: 1.65 };
      case 30: return { s: 0.5, c: 0.6, tz: 1.5 * f, fv: 1.15, ov: 1.24, sh: 1.2 };
      default: return { s: 1, c: 0, tz: f, fv: 1, ov: 1, sh: 1 };
    }
  }
  private get tilted() {
    return this.tilt < 90 || this.view !== "top";
  }
  /** Multiplies the short radius of a shadow or ring under a Pokémon. */
  private get gk() {
    return this.v3 ? this.gkNow : this.tp.sh;
  }
  /** Floor point (world) -> place on the canvas, in arena units. */
  private proj(x: number, y: number) {
    const { s, c, tz } = this.tp;
    const Z = this.zoom * tz;
    const dy = y - this.camY;
    const f = 1 + (c * dy) / ARENA.H;
    return { x: this.cx + (x - this.camX) * Z * f, y: SCR.CY + Z * s * (dy + (c * dy * dy) / (2 * ARENA.H)), f, Z };
  }
  /** Run a drawing at a world point: "bb" stands upright there (a billboard), "fl" lies flat on the floor. */
  private at(g: CanvasRenderingContext2D, x: number, y: number, mode: "bb" | "fl" | "mix", fn: () => void, kind: "f" | "o" | "p" = "p", lift = 0) {
    if (!this.tilted) return fn();
    if (this.v3) {
      if (!this.place3(g, x, y, mode, lift)) return;
      fn();
      g.restore();
      return;
    }
    const { s, fv, ov } = this.tp;
    const q = this.proj(x, y);
    const sx = q.Z * q.f;
    // bb: stands upright (Pokémon, scenery); fl: lies on the floor; mix: in between (shots and streaks that travel along the floor)
    const sy = mode === "fl" ? sx * s : mode === "mix" ? sx * (1 - (1 - s) * 0.45) : sx * (kind === "f" ? fv : kind === "o" ? ov : 1);
    const k = this.scale;
    g.save();
    g.setTransform(k * sx, 0, 0, k * sy, k * (q.x + this.shx - x * sx), k * (q.y + this.shy - y * sy));
    fn();
    g.restore();
  }
  /** Lay a flat world-sized picture onto the tilted floor, row by row. */
  /** The fine tile of detail for a stage as a pattern in arena units, or null on a slow device. */
  private detailPattern(g: CanvasRenderingContext2D, kind: StageKind): CanvasPattern | null {
    if (this.q < 0.8 || this.noDetail || !DETAIL_STRENGTH[kind]) return null; // the fine detail costs a blended fill for every row of the floor: first thing to go on a slow device
    if (this.detPat?.kind !== kind) {
      const pat = g.createPattern(detailTile(kind), "repeat");
      if (!pat) return null;
      pat.setTransform(new DOMMatrix().scale(DETAIL_WORLD / 256));
      this.detPat = { kind, pat };
    }
    return this.detPat.pat;
  }
  /** The flat view from above: lay the fine detail over the floor (the stage's own marks, pools and so on are drawn over it afterwards). */
  private detailFlat(g: CanvasRenderingContext2D, kind: StageKind) {
    const pat = this.detailPattern(g, kind);
    if (!pat) return;
    g.save();
    g.globalCompositeOperation = "overlay";
    g.globalAlpha = DETAIL_STRENGTH[kind];
    g.fillStyle = pat;
    g.fillRect(-PAD.l, -PAD.t, ARENA.W + PAD.l + PAD.r, ARENA.H + PAD.t + PAD.b);
    g.restore();
  }
  private padded(src: HTMLCanvasElement) {
    return src === this.gc || src === this.floorCv;
  }
  private blit(g: CanvasRenderingContext2D, src: HTMLCanvasElement, step: number, pat?: CanvasPattern | null) {
    if (this.v3) return this.blit3(g, src, step, pat);
    const { s, c, tz } = this.tp;
    const Z = this.zoom * tz;
    // the picture covers the arena plus a margin (PAD) on every side; `ext` tells how much
    const ext = this.padded(src) ? PAD : { l: 0, r: 0, t: 0, b: 0 };
    const W = ARENA.W + ext.l + ext.r, H = ARENA.H + ext.t + ext.b;
    const kx = src.width / W;
    const dAlpha = pat ? DETAIL_STRENGTH[this.stageNow] : 0;
    g.save();
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    if (c === 0) {
      // straight down: every row is drawn at the same scale, so the whole picture goes on in ONE call instead of hundreds of thin rows
      const sk = this.scale;
      const yTop = Math.round((SCR.CY + Z * s * (-ext.t - this.camY) + this.shy) * sk) / sk;
      const yBot = Math.round((SCR.CY + Z * s * (H - ext.t - this.camY) + this.shy) * sk) / sk;
      if (yBot - yTop > 0) {
        g.drawImage(src, 0, 0, src.width, src.height, this.cx + (-ext.l - this.camX) * Z + this.shx, yTop, W * Z, yBot - yTop);
        if (pat && dAlpha > 0.04) {
          g.save();
          g.globalCompositeOperation = "overlay";
          g.globalAlpha = dAlpha;
          g.transform(Z, 0, 0, Z * s, this.cx - this.camX * Z + this.shx, yTop + ext.t * Z * s);
          g.fillStyle = pat;
          g.fillRect(-ext.l, -ext.t, W, H);
          g.restore();
        }
      }
      g.restore();
      return;
    }
    for (let y = 0; y < H; y += step) {
      const yb = Math.min(H, y + step);
      const d0 = y - ext.t - this.camY, d1 = yb - ext.t - this.camY;
      const fm = 1 + (c * (d0 + d1)) / 2 / H;
      if (fm < 0.1) continue;
      // rows meet exactly on whole device pixels: no overlap (an overlap double-blended every soft shadow and every overlay into a
      // dark stripe at each row) and no gap
      const sk = this.scale;
      const y0 = Math.round((SCR.CY + Z * s * (d0 + (c * d0 * d0) / (2 * H)) + this.shy) * sk) / sk;
      const y1 = Math.round((SCR.CY + Z * s * (d1 + (c * d1 * d1) / (2 * H)) + this.shy) * sk) / sk;
      if (y1 - y0 <= 0) continue;
      g.drawImage(src, 0, y * kx, src.width, (yb - y) * kx, this.cx + (-ext.l - this.camX) * Z * fm + this.shx, y0, W * Z * fm, y1 - y0);
      if (pat) {
        // the fine detail on the same row, in the same perspective (it fades out with distance, where it would only shimmer)
        const da = dAlpha * Math.max(0, Math.min(1, (fm - 0.5) / 0.35));
        if (da > 0.04) {
          const dd = (y1 - y0) / (yb - y);
          g.save();
          g.globalCompositeOperation = "overlay";
          g.globalAlpha = da;
          g.transform(Z * fm, 0, 0, dd, this.cx - this.camX * Z * fm + this.shx, y0 - (y - ext.t) * dd);
          g.fillStyle = pat;
          g.fillRect(-ext.l, y - ext.t, W, yb - y);
          g.restore();
        }
      }
    }
    g.restore();
  }
  /** Lay the flat floor picture onto the ground the player-view cameras see, one thin row of the screen at a time:
   *  each row looks at a straight line on the floor, which is drawn there turned the way the camera is turned. */
  private blit3(g: CanvasRenderingContext2D, src: HTMLCanvasElement, step: number, pat?: CanvasPattern | null) {
    const c = this.c3;
    const ext = this.padded(src) ? PAD : { l: 0, r: 0, t: 0, b: 0 };
    const dAlpha = pat ? DETAIL_STRENGTH[this.stageNow] : 0;
    const W = ARENA.W + ext.l + ext.r;
    const kx = src.width / W;
    const k = this.scale;
    const y0 = Math.max(0, Math.floor(c.hz + 1));
    g.save();
    g.imageSmoothingEnabled = true;
    for (let ys = y0; ys < SCR.H; ys += step) {
      const yc = ys + step / 2;
      const ang = c.phi + Math.atan((yc - SCR.CY) / c.fl);
      if (ang < 0.012) continue;
      const z = c.H / Math.tan(ang);
      const depth = z * c.cp + c.H * c.sp;
      const kk = depth / c.fl; // floor units across one screen unit
      const dd = (c.fl * c.H) / (depth * depth); // screen units for one floor unit forward
      const ax = c.px + c.fx * z;
      const ay = c.py + c.fy * z;
      const lat = (this.sw / 2 + 12) * kk;
      const fw = (step / 2 + 2) / dd;
      let x0 = 1e9, x1 = -1e9, y0w = 1e9, y1w = -1e9;
      for (const sl of [-1, 1]) for (const sf of [-1, 1]) {
        const wx = ax + c.rx * lat * sl + c.fx * fw * sf;
        const wy = ay + c.ry * lat * sl + c.fy * fw * sf;
        if (wx < x0) x0 = wx;
        if (wx > x1) x1 = wx;
        if (wy < y0w) y0w = wy;
        if (wy > y1w) y1w = wy;
      }
      const tx0 = Math.max(0, Math.floor((x0 + ext.l) * kx));
      const tx1 = Math.min(src.width, Math.ceil((x1 + ext.l) * kx));
      const ty0 = Math.max(0, Math.floor((y0w + ext.t) * kx));
      const ty1 = Math.min(src.height, Math.ceil((y1w + ext.t) * kx));
      if (tx1 - tx0 < 1 || ty1 - ty0 < 1) continue;
      g.save();
      g.setTransform(k, 0, 0, k, 0, 0);
      g.beginPath();
      { const ra = Math.round((ys + this.shy) * k) / k, rb = Math.round((ys + step + this.shy) * k) / k; g.rect(0, ra, this.sw, rb - ra); }
      g.clip();
      const a = c.rx / kk;
      const cc = c.ry / kk;
      const b = -c.fx * dd;
      const d = -c.fy * dd;
      g.setTransform(k * a, k * b, k * cc, k * d, k * (this.cx + this.shx - (ax * c.rx + ay * c.ry) / kk), k * (yc + this.shy + (ax * c.fx + ay * c.fy) * dd));
      g.drawImage(src, tx0, ty0, tx1 - tx0, ty1 - ty0, tx0 / kx - ext.l, ty0 / kx - ext.t, (tx1 - tx0) / kx, (ty1 - ty0) / kx);
      if (pat) {
        // the fine detail on the same strip of floor, at the screen's own sharpness, fading out with distance
        const da = dAlpha * Math.max(0, Math.min(1, 1 - (depth - 230) / 1000));
        if (da > 0.04) {
          g.globalCompositeOperation = "overlay";
          g.globalAlpha = da;
          g.fillStyle = pat;
          g.fillRect(tx0 / kx - ext.l, ty0 / kx - ext.t, (tx1 - tx0) / kx, (ty1 - ty0) / kx);
        }
      }
      g.restore();
    }
    g.restore();
  }
  private layer(which: "gc" | "ac") {
    const big = which === "gc";
    const kk = Math.min(this.scale, big ? (this.v3 ? 1.0 : 0.95) : 1.0);
    const w = Math.round((ARENA.W + (big ? PAD.l + PAD.r : 0)) * kk);
    const h = Math.round((ARENA.H + (big ? PAD.t + PAD.b : 0)) * kk);
    let c = this[which];
    if (!c) {
      c = document.createElement("canvas");
      this[which] = c;
    }
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const x = c.getContext("2d")!;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, w, h);
    const k = w / (ARENA.W + (big ? PAD.l + PAD.r : 0));
    x.setTransform(k, 0, 0, k, big ? PAD.l * k : 0, big ? PAD.t * k : 0);
    return x;
  }
  /** What lies beyond the far edge of the floor when the camera is tilted: a sky for the place and distant hills. */
  private drawBackdrop(g: CanvasRenderingContext2D, S: State) {
    const SKY: Record<string, [string, string, string]> = {
      grass: ["#3a6fa8", "#a9d6c2", "#2b5a34"],
      stone: ["#2a2f45", "#7c7fa0", "#1c1f30"],
      dirt: ["#c9763a", "#f2c27a", "#5a3a22"],
      crystal: ["#150a2e", "#4a2a86", "#120a24"],
      ice: ["#5c86b8", "#dcefff", "#7ea0c4"],
      lava: ["#1c0806", "#c2410c", "#2a0d08"],
      coast: ["#2e86c1", "#bfe6f5", "#e6c78c"],
      meadow: ["#3a6fa8", "#a9d6c2", "#2b5a34"],
      glacier: ["#5c86b8", "#dcefff", "#7ea0c4"],
      ocean: ["#1f6fb8", "#a8e0f5", "#1a5f9a"],
    };
    const [top, hor, hill] = SKY[S.stage] ?? SKY.stone!;
    this.horCol = hor;
    const far = this.v3 ? { y: this.c3.hz } : this.proj(ARENA.CX, -PAD.t);
    const horizon = Math.max(0, far.y + this.shy);
    g.save();
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.fillStyle = "#04070d";
    g.fillRect(0, 0, this.sw, SCR.H);
    if (this.v3) {
      // beyond the edge of the floor: plain ground the colour of the distant hills
      const gnd = g.createLinearGradient(0, horizon, 0, SCR.H);
      gnd.addColorStop(0, hill);
      gnd.addColorStop(1, "#05080e");
      g.fillStyle = gnd;
      g.fillRect(0, horizon, this.sw, SCR.H - horizon + 1);
    }
    if (horizon > 4) {
      const sky = g.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, top);
      sky.addColorStop(1, hor);
      g.fillStyle = sky;
      g.fillRect(0, 0, this.sw, horizon + 2);
      // distant hills, drifting slightly against the camera
      const sh = Math.min(70, horizon * 0.55);
      if (this.v3 && horizon > 30) {
        // the sun, low over the far hills, fixed in the world so it swings past as the camera turns
        let da = SUN_AZ - this.yaw;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) < 1.25) {
          const sx = this.cx + Math.tan(da) * this.c3.fl;
          const sy = Math.max(20, horizon - this.c3.fl * 0.32);
          g.save();
          g.globalCompositeOperation = "lighter";
          const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 200);
          sg.addColorStop(0, "rgba(255,244,205,.95)");
          sg.addColorStop(0.08, "rgba(255,230,160,.75)");
          sg.addColorStop(0.35, "rgba(255,200,120,.18)");
          sg.addColorStop(1, "rgba(255,190,110,0)");
          g.fillStyle = sg;
          g.fillRect(sx - 200, sy - 200, 400, 400);
          g.restore();
        }
      }
      const drift = this.v3 ? -this.yaw * this.c3.fl : -this.camX * 0.05;
      for (let layer = 0; layer < 2; layer++) {
        g.fillStyle = layer === 0 ? hill + "88" : hill;
        g.beginPath();
        g.moveTo(0, horizon + 2);
        for (let x = 0; x <= this.sw; x += 12) {
          const w = Math.sin((x + drift * (1 + layer)) * 0.011 + layer * 2.1) * 0.5 + Math.sin((x + drift) * 0.027 + layer) * 0.3;
          g.lineTo(x, horizon - sh * (0.35 + 0.5 * (w + 0.8) / 1.6) * (layer === 0 ? 1 : 0.6));
        }
        g.lineTo(this.sw, horizon + 2);
        g.closePath();
        g.fill();
      }
    }
    g.restore();
  }
  /** Put the flat floor layer on screen, with a haze over the far end. */
  private finishGround(g: CanvasRenderingContext2D, G: CanvasRenderingContext2D) {
    void G;
    this.drawAim(this.gcx());
    const floor = extendedGround(this.stageNow);
    this.floorCv = floor;
    // The floor is laid on in thin rows, the main cost of the tilted views, so the rows get thicker as the device falls behind (and the effects layer, soft glows and marks, always uses thicker ones)
    const bump = this.q < 0.65 ? 2 : this.q < 0.85 ? 1 : 0;
    this.blit(g, floor, (this.v3 ? 3 : 2) + bump, this.detailPattern(g, this.stageNow));
    this.blit(g, this.gc!, 3 + bump);
    const far = this.v3 ? { y: this.c3.hz } : this.proj(ARENA.CX, -PAD.t);
    const len = this.v3 ? 200 : 150 * this.tp.s * this.zoom;
    g.save();
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const hz = g.createLinearGradient(0, far.y + this.shy, 0, far.y + this.shy + len);
    hz.addColorStop(0, this.v3 ? withA(this.horCol, 0.85) : "rgba(10,18,34,.62)");
    hz.addColorStop(1, this.v3 ? withA(this.horCol, 0) : "rgba(10,18,34,0)");
    g.fillStyle = hz;
    g.fillRect(0, Math.max(0, far.y + this.shy - 2), this.sw, len + 4);
    g.restore();
  }
  private gcx() {
    return this.gc!.getContext("2d")!;
  }

  /** Fit the drawing to the size the page gives the canvas, crisp on high-density screens. */
  /** Adaptive quality: a slow device draws at a lower resolution (and fewer particles) so the game keeps up with the thumb. */
  private q = 1;
  /** how much detail the heavy effects draw right now (1 = all of it), see arena-lod */
  private lod = 1;
  /** whether the stands and wall are drawn in full detail. It only drops when quality is at its lowest and only comes back when it is at its highest, so the stands never flip back and forth. */
  private hi = true;
  private frameEma = 1 / 60;
  /** set once the game has run below about 54 frames a second: the fine floor detail stays off after that */
  private noDetail = false;
  private qAt = 0;
  resize() {
    // a phone or tablet draws at most 1.5 pixels per CSS pixel: its screen is small enough that the difference is hard to see, and it
    // saves almost half the pixels the GPU has to fill every frame (the first thing a slow phone needs)
    const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    // the picture never drops below 80% of full size on a slow device (it used to fall to 46%, which made the Pokémon blurry): a busy
    // fight sheds particles and floor detail through `q` instead
    const dpr = Math.min(coarse ? 1.5 : 2, window.devicePixelRatio || 1) * Math.max(0.8, this.q);
    const w = this.canvas.clientWidth || SCR.W;
    const h = this.canvas.clientHeight || w * (SCR.H / SCR.W);
    // the screen may be wider than the arena's 16:10 (a phone on its side, a monitor): the view then shows more, instead of black bars
    const aspect = Math.max(1.25, Math.min(2.6, w / h));
    this.sw = Math.max(SCR.W, SCR.H * aspect);
    // zoom 1 shows the whole arena, however big it is (a wide screen also shows a bit more of the stands)
    this.fit = Math.min(1.35, Math.max(1, (this.sw / SCR.W) * 0.82)) * ARENA_FIT;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.scale = this.canvas.height / SCR.H;
  }

  /** How close the view is: 1 shows the whole floor, more follows the player, less shows the stands around it. */
  setZoom(z: number) {
    this.zoom = Math.max(0.8, Math.min(this.clean ? 3.4 : 2.2, z));
    if (this.v3) this.c3 = this.makeC3();
  }
  getZoom() {
    return this.zoom;
  }
  /** Turns a point on the canvas (in arena units, 0–960 by 0–600) into a place on the floor, whatever the zoom. */
  toWorld(px: number, py: number) {
    if (this.v3) {
      const c = this.c3;
      const ang = Math.max(0.02, c.phi + Math.atan((py - SCR.CY) / c.fl));
      const z = Math.min(1600, c.H / Math.tan(ang));
      const l = ((px - this.cx) * (z * c.cp + c.H * c.sp)) / c.fl;
      return { x: c.px + c.fx * z + c.rx * l, y: c.py + c.fy * z + c.ry * l };
    }
    if (this.tilted) {
      const { s, c, tz } = this.tp;
      const Z = this.zoom * tz;
      const u = (py - SCR.CY) / (Z * s);
      const dy = c > 0 ? (ARENA.H * (Math.sqrt(Math.max(0, 1 + (2 * c * u) / ARENA.H)) - 1)) / c : u;
      return { x: this.camX + (px - this.cx) / (Z * (1 + (c * dy) / ARENA.H)), y: this.camY + dy };
    }
    const Z0 = this.zoom * this.fit;
    return { x: this.camX + (px - this.cx) / Z0, y: this.camY + (py - SCR.CY) / Z0 };
  }
  private toCanvas(x: number, y: number) {
    if (this.v3) {
      const q = this.proj3(x, y);
      return q ? { x: q.x, y: q.y } : { x: this.cx, y: SCR.CY };
    }
    if (this.tilted) {
      const q = this.proj(x, y);
      return { x: q.x, y: q.y };
    }
    return { x: (x - this.camX) * this.zoom * this.fit + this.cx, y: (y - this.camY) * this.zoom * this.fit + SCR.CY };
  }
  /** The player-view cameras: stay on the player, and (unless the player is turning it) swing round to the nearest foe. */
  private followCam3(you: Fighter | undefined, dt: number, S: State | undefined) {
    const tx = this.photo ? this.photo.x : you ? you.x : ARENA.CX;
    const ty = this.photo ? this.photo.y : you ? you.y : ARENA.CY;
    if (!this.yawInit) {
      this.camX = tx;
      this.camY = ty;
      if (you) this.yaw = you.face;
      this.yawInit = true;
    }
    const k = this.view === "first" ? 1 : 1 - Math.exp(-dt * 14);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    this.manualT = Math.max(0, this.manualT - dt);
    if (you && S && this.autoTurn && this.manualT <= 0 && !this.photo) {
      let best: Fighter | null = null;
      let bd = 1e9;
      for (const f of S.fighters) {
        if (!f.alive || f === you || f.team === you.team) continue;
        const d = Math.hypot(f.x - you.x, f.y - you.y);
        if (d < bd) { bd = d; best = f; }
      }
      if (best && bd > 50) {
        let da = Math.atan2(best.y - you.y, best.x - you.x) - this.yaw;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        this.yaw += da * (1 - Math.exp(-dt * 4.5));
      }
    }
    const sp = you ? Math.hypot(you.mvx, you.mvy) : 0;
    this.spd += (clamp(sp / 260, 0, 1) - this.spd) * Math.min(1, dt * 5);
    // a little head-bob while running, in the first-person view
    const run = you && this.view === "first" ? Math.min(1, Math.hypot(you.mvx, you.mvy) / 200) : 0;
    this.bob += ((Math.sin(this.t * 10) * 2.2 * run) - this.bob) * Math.min(1, dt * 18);
    this.c3 = this.makeC3();
  }
  private followCamera(you: Fighter | undefined, dt: number, S?: State) {
    if (this.v3) return this.followCam3(you, dt, S);
    let tx = ARENA.CX;
    let ty = ARENA.CY;
    const { s, tz } = this.tp;
    const Ze = this.zoom * tz;
    const focus = this.photo ?? you;
    if (focus) {
      const hw = this.sw / (2 * Ze);
      const hh = SCR.H / (2 * Ze * s);
      if (hw < ARENA.W / 2) tx = Math.max(hw, Math.min(ARENA.W - hw, focus.x));
      if (hh < ARENA.H / 2) ty = Math.max(hh, Math.min(ARENA.H - hh, focus.y));
    }
    const k = 1 - Math.exp(-dt * 9);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
  }

  /* --------------------------------------------------------------- the floor */

  /* ------------------------------------------------------------------ sprites */

  private load(id: string, num: number): HTMLImageElement | null {
    const hit = this.imgs.get(id);
    if (hit instanceof HTMLImageElement) return hit;
    if (hit === "fail" && performance.now() - (this.failAt.get(id) ?? 0) > 4000) this.imgs.delete(id); // try again now and then
    else if (hit) return null;
    this.imgs.set(id, "loading");
    const urls = this.sources(id, num);
    // every address is tried at the same time; the best one that works wins, so one slow or missing file does not hold the rest up
    const got: (HTMLImageElement | null | undefined)[] = urls.map(() => undefined);
    let done = false;
    const settle = () => {
      if (done) return;
      for (let k = 0; k < got.length; k++) {
        if (got[k] === undefined) return; // a better one may still arrive
        if (got[k]) {
          done = true;
          this.imgs.set(id, got[k]!);
          return;
        }
      }
      done = true;
      this.imgs.set(id, "fail");
      this.failAt.set(id, performance.now());
      console.warn("[arena] no picture could be loaded for", id, urls);
    };
    urls.forEach((u, k) => {
      let im = new Image();
      // asked "for pixels" first, so a saved photo can include it; a server that does not allow that gets a second, plain request
      const plain = !/^https?:/.test(u) ? false : u.startsWith(location.origin) ? false : true;
      if (plain) im.crossOrigin = "anonymous";
      let again = plain;
      im.onload = () => {
        if (blankPic(im)) { got[k] = null; settle(); return; } // an empty picture is no picture: try the next address, then the base form
        got[k] = im;
        // do not wait for the better ones forever: after a moment, take what has arrived
        if (!done) {
          setTimeout(() => {
            if (done) return;
            const first = got.findIndex((x) => x);
            if (first >= 0) {
              done = true;
              this.imgs.set(id, got[first]!);
            }
          }, 900);
        }
        settle();
      };
      im.onerror = () => {
        if (again) {
          again = false;
          const im2 = new Image();
          im2.onload = im.onload;
          im2.onerror = im.onerror;
          im = im2;
          im2.src = u;
          return;
        }
        got[k] = null;
        settle();
      };
      im.src = u;
    });
    return null;
  }

  /** The animated sprite (the one that really moves its legs, wings and tail), loaded once; null until it is ready. */
  private loadAnim(id: string, back: boolean): GifFrames | HTMLImageElement | null {
    const key = `${id}|${back ? "b" : "f"}`;
    const hit = this.anims.get(key);
    if (hit && typeof hit === "object") return hit;
    if (hit === "fail" && performance.now() - (this.failAt.get(key) ?? 0) > 6000) this.anims.delete(key);
    else if (hit) return null;
    this.anims.set(key, "loading");
    const direct = spriteChain({ id }, { back })[0];
    // first through this site (works in every browser), then straight from the picture server
    const url = `/api/sprite?k=${back ? "ani-back" : "ani"}&id=${encodeURIComponent(id)}`;
    const fail = () => {
      this.anims.set(key, "fail");
      this.failAt.set(key, performance.now());
    };
    if (!direct) {
      fail();
      return null;
    }
    // the browser's own animated picture: needs no permission from the picture server, and plays by itself
    const viaImg = () => {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => (blankPic(im) ? fail() : this.anims.set(key, im));
      im.onerror = () => {
        const im2 = new Image();
        im2.onload = () => (blankPic(im2) ? fail() : this.anims.set(key, im2));
        im2.onerror = fail;
        im2.src = direct ?? url;
      };
      im.src = direct ?? url;
    };
    const get = (u: string) => fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("http"))));
    if (typeof fetch !== "function") viaImg();
    else
      get(url)
        .catch(() => get(direct!))
        .then((b) => {
          const gf = decodeGif(b);
          if (blankPic(frameAt(gf, 0).el)) throw new Error("blank"); // an empty animation would draw nothing but the glow
          this.anims.set(key, gf);
        })
        .catch(viaImg);
    return null;
  }

  /** A solid-colour copy of a sprite (for the white hit flash and the freeze tint), made once. */
  private tinted(_id: string, im: Pic, color: string): HTMLCanvasElement {
    if (im instanceof HTMLImageElement && /\.gif/.test(im.src)) {
      // a picture the browser animates itself changes every moment, so it is tinted fresh each time
      const c = document.createElement("canvas");
      c.width = picW(im);
      c.height = picH(im);
      const g = c.getContext("2d")!;
      g.drawImage(im, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      return c;
    }
    let m = this.tints.get(im);
    if (!m) this.tints.set(im, (m = new Map()));
    let c = m.get(color);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = picW(im);
    c.height = picH(im);
    const g = c.getContext("2d")!;
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    m.set(color, c);
    return c;
  }

  /* ------------------------------------------------------------------- events */

  /** What the player is aiming right now (null for nothing). The picture is drawn with the next frame. */
  setAim(show: { from: Fighter; mv: MoveDef; x: number; y: number } | null, reticle: { x: number; y: number } | null = null) {
    this.aimShow = show;
    this.reticle = reticle;
  }

  ultimate(sub: string, color = "#ffd54a") {
    this.ultBanner = { sub, t: 1.7, color };
  }

  say(text: string, color = "#ffffff") {
    this.banner = { text, t: 1.6, color };
  }

  private burst(x: number, y: number, color: string, n: number, speed: number, kind: Parti["kind"] = "dot") {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = rnd(speed * 0.4, speed);
      this.parts.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 160, life: rnd(0.35, 0.8), max: 0.8, size: rnd(2, 5), grow: 0, color: i % 4 === 0 ? "#fff" : color });
    }
  }

  private ring(x: number, y: number, color: string, r: number, life = 0.5) {
    this.parts.push({ kind: "ring", x, y, vx: 0, vy: 0, g: 0, life, max: life, size: 8, grow: r / life, color });
  }

  private pop(x: number, y: number, text: string, color: string, size = 16, weight = 800) {
    this.parts.push({ kind: "text", x, y: y - 24, vx: rnd(-14, 14), vy: -70, g: 90, life: 0.95, max: 0.95, size, grow: 0, color, text, weight });
  }

  /** Draw something centred on world (x, y), `lift` units above the floor, in whichever view is on. */
  private pxAt(g: CanvasRenderingContext2D, x: number, y: number, lift: number, fn: () => void) {
    this.at(g, x, y, "bb", () => {
      g.save();
      g.translate(x, y - (this.v3 ? 0 : lift));
      fn();
      g.restore();
    }, "p", this.v3 ? lift : 0);
  }

  /** Which pixel-art shot a projectile gets (by its type), and how it sits: its size, whether it is round, its colour. */
  private static SHOT: Record<string, { id: PxId; k: number; round?: boolean; tint?: string; lift: number }> = {
    Fire: { id: "fire/fireball", k: 0.075, lift: 26 },
    Water: { id: "water/water-orb", k: 0.045, round: true, lift: 24 },
    Electric: { id: "projectiles/plasma-shot", k: 0.07, tint: "#ffe14d", lift: 26 },
    Ice: { id: "ice/ice-lance", k: 0.07, lift: 26 },
    Dark: { id: "shadow/void-orb", k: 0.022, round: true, lift: 24 },
    Ghost: { id: "shadow/void-orb", k: 0.022, round: true, tint: "#8a6ad8", lift: 24 },
    Psychic: { id: "projectiles/energy-disc", k: 0.07, tint: "#e86bff", lift: 26 },
    Fairy: { id: "projectiles/energy-disc", k: 0.07, tint: "#ff9fd8", lift: 26 },
    Dragon: { id: "projectiles/laser-bolt", k: 0.07, tint: "#7a6bff", lift: 26 },
    Steel: { id: "projectiles/energy-disc", k: 0.065, tint: "#b8c4d6", lift: 26 },
    Normal: { id: "projectiles/energy-disc", k: 0.065, tint: "#efe6c8", lift: 26 },
    Fighting: { id: "projectiles/energy-disc", k: 0.07, tint: "#e8683c", lift: 26 },
    Bug: { id: "projectiles/arrow", k: 0.09, tint: "#a8c93a", lift: 26 },
    Flying: { id: "projectiles/arrow", k: 0.09, tint: "#d8ecff", lift: 26 },
    Ground: { id: "projectiles/bullet-tracer", k: 0.05, tint: "#b08a5a", lift: 22 },
    Rock: { id: "projectiles/rocket", k: 0.04, tint: "#b8a888", lift: 24 },
    Poison: { id: "projectiles/plasma-shot", k: 0.07, tint: "#a43cc8", lift: 26 },
    // Grass keeps its leaf art
  };

  /** Beams held open by a Pokémon: a stream of pixel art from its mouth. */
  private static STREAM: Record<string, { id: PxId; tint?: string }> = {
    Fire: { id: "fire/flamethrower" },
    Water: { id: "water/water-jet" },
    Ice: { id: "ice/frost-breath" },
    Electric: { id: "arcane/arcane-beam", tint: "#ffe14d" },
    Psychic: { id: "arcane/arcane-beam", tint: "#e86bff" },
    Fairy: { id: "arcane/arcane-beam", tint: "#ff9fd8" },
    Ghost: { id: "arcane/arcane-beam", tint: "#8a6ad8" },
    Dark: { id: "arcane/arcane-beam", tint: "#7a5ac8" },
    Steel: { id: "arcane/arcane-beam", tint: "#b8c4d6" },
    Dragon: { id: "fire/fire-breath", tint: "#7a6bff" },
    Poison: { id: "fire/fire-breath", tint: "#a43cc8" },
  };
  private pxStreams = new Set<number>();
  private pxDrawn = new Set<string>();
  private fpose = new Map<number, { dx: number; dy: number; size: number; im: Pic; id: string; dir: number }>();
  private silh = new Map<string, { w: number; h: number; data: Uint8Array; pix: Uint32Array } | null>();

  /** Where an effect shaped to a Pokémon's outline stands, and how big: its feet point and the size of one outline pixel. */
  private bodyAnchor(x: number, y: number, pose: { dx: number; dy: number; size: number }, sil: { w: number; h: number }) {
    const k = pose.size / Math.max(sil.w, sil.h);
    // from above the picture is centred a little over the feet point; in the player views it stands on the floor point itself
    if (this.v3) return { k, ax: x, ay: y };
    return { k, ax: x + pose.dx, ay: y + pose.dy - pose.size * 0.05 + (sil.h * k) / 2 };
  }

  /** The outline of a Pokémon's picture, as a small mask the status marks can hug. */
  private silhouette(id: string, im: Pic) {
    if (this.silh.has(id)) return this.silh.get(id)!;
    let out: { w: number; h: number; data: Uint8Array; pix: Uint32Array } | null = null;
    try {
      const iw = picW(im), ih = picH(im), M = 34, sc = M / Math.max(iw, ih, 1);
      const w = Math.max(8, Math.round(iw * sc)), h = Math.max(8, Math.round(ih * sc));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const x = c.getContext("2d", { willReadFrequently: true })!;
      x.drawImage(im, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data;
      const data = new Uint8Array(w * h);
      const pix = new Uint32Array(w * h);
      let n = 0;
      for (let i = 0; i < w * h; i++)
        if (d[i * 4 + 3]! > 70) {
          data[i] = 1;
          n++;
          pix[i] = (255 << 24) | (d[i * 4 + 2]! << 16) | (d[i * 4 + 1]! << 8) | d[i * 4]!; // the pixel's own colour, as the effects read it
        }
      if (n >= 40) out = { w, h, data, pix };
      else if (im instanceof HTMLCanvasElement) return null; // a moving picture caught on an empty frame: look again later
    } catch {
      out = null; // a picture from another site that may not be read: the plain body is used
    }
    if (this.silh.size > 300) this.silh.clear();
    this.silh.set(id, out);
    return out;
  }

  private lastS: State | null = null;
  private mouthC = new Map<string, { mx: number; my: number } | null>();
  /**
   * Where a Pokémon's mouth is, worked out from its picture: the tip of the snout in the upper part of the outline (the picture faces right).
   * `ox`/`oy` are from its feet point as seen from above, `frac` is how far up the picture the mouth is (0 feet .. 1 top).
   */
  private mouthOf(id: number): { ox: number; oy: number; frac: number } | null {
    const pose = this.fpose.get(id);
    if (!pose) return null;
    const sil = this.silhouette(pose.id, pose.im);
    if (!sil) return null;
    let m = this.mouthC.get(pose.id);
    if (m === undefined) {
      let best = -1;
      const ext: number[] = [];
      for (let y = 0; y < Math.floor(sil.h * 0.6); y++) {
        let x = -1;
        for (let xx = sil.w - 1; xx >= 0; xx--) if (sil.data[y * sil.w + xx]) { x = xx; break; }
        ext[y] = x;
        if (x > best) best = x;
      }
      let sy = 0, n = 0;
      ext.forEach((x, y) => { if (x >= best - 1) { sy += y; n++; } });
      m = best >= 0 && n ? { mx: best, my: sy / n } : null;
      this.mouthC.set(pose.id, m);
    }
    if (!m) return null;
    const { k, ax, ay } = this.bodyAnchor(0, 0, pose, sil);
    const sg = pose.dir < 0 ? -1 : 1;
    return { ox: ax + (m.mx - sil.w / 2) * k * sg, oy: ay - (sil.h - m.my) * k, frac: 1 - m.my / sil.h };
  }
  /** A line strike drawn from the mouth (from above; in the player views the beam hangs at mouth height instead). */
  private fromMouth(z: State["zones"][number]) {
    if (this.v3) return z;
    const mo = this.mouthOf(z.owner);
    const f = this.lastS?.fighters.find((x) => x.id === z.owner);
    return mo && f ? { ...z, x: f.x + mo.ox, y: f.y + mo.oy } : z;
  }

  /** Which way a shot or a beam crosses the screen. In the player views the picture faces the camera, so the heading is turned to match. */
  private screenAng(vx: number, vy: number) {
    if (!this.v3) return Math.atan2(vy, vx);
    const sx = vx * -this.c3.fy + vy * this.c3.fx, sd = vx * this.c3.fx + vy * this.c3.fy;
    return Math.atan2(-sd * 0.45, sx);
  }

  /** The pixel-art look of a shot, when it has one and its frames are ready. */
  private pxShot(p: State["projs"][number]) {
    if (!PIXEL_SHOTS) return null; // shooting moves keep their original (canvas) art
    if (p.beam || (p.hold ?? 0) > 0 || p.mv.startsWith("megashuriken") || p.mv === "watershuriken" || SLASH_SHOTS[p.mv] || WIND_SHOTS[p.mv] || DRAKE_SHOTS.has(p.mv)) return null;
    const ms = MOVE_FX[p.mv]?.shot;
    const sp = ms ? { id: ms.id as PxId, k: ms.k, round: ms.round, tint: ms.tint ?? undefined, lift: ms.lift } : ArenaRenderer.SHOT[p.type];
    if (!sp || (this.pfx.tier >= 3 && this.shotMode.get(p.id + ":" + p.born) !== "px")) return null;
    // Pick the art once per shot and keep it: it used to start with the old picture (while the pixel art was still being
    // prepared, or when the quality governor dropped a tier) and then swap to the pixel art in mid-flight.
    const mode = this.shotMode.get(p.id + ":" + p.born);
    if (mode === "old") return null;
    const sh = this.pfx.sheet(sp.id, sp.tint);
    if (!mode) {
      if (this.shotMode.size > 400) this.shotMode.clear();
      this.shotMode.set(p.id + ":" + p.born, sh?.ready ? "px" : "old");
    }
    return sh?.ready ? { sp, sh } : null;
  }
  private shotMode = new Map<string, "px" | "old">();

  private static ITEMPX: Record<string, { id: PxId; k: number; tint?: string; beam?: boolean }> = {
    heal: { id: "pickups/heart-pickup", k: 0.9 },
    orb: { id: "pickups/xp-orb", k: 0.8, tint: "#ffe14d" },
    boots: { id: "pickups/potion", k: 0.9, tint: "#7fe3ff" },
    crystal: { id: "pickups/power-star", k: 0.8, tint: "#d28bff", beam: true },
  };
  private pxItem(kind: string) {
    const sp = ArenaRenderer.ITEMPX[kind];
    if (!sp || this.pfx.tier >= 2) return null;
    const sh = this.pfx.sheet(sp.id, sp.tint);
    return sh?.ready ? { sp, sh } : null;
  }

  private static STATUSPX: { when: (f: Fighter) => boolean; id: PxId; a: number }[] = [
    { when: (f) => f.status.frz > 0, id: "status/frozen", a: 0.62 },
    { when: (f) => f.status.slp > 0, id: "status/sleep", a: 1 },
    { when: (f) => f.status.par > 0 || f.stun > 0, id: "status/stunned", a: 1 },
    { when: (f) => f.status.cnf > 0, id: "status/confused", a: 1 },
    { when: (f) => f.status.brn > 0, id: "status/burning", a: 1 },
    { when: (f) => f.status.psn > 0, id: "status/poisoned", a: 0.55 },
    { when: (f) => f.haste > 0, id: "status/haste", a: 0.85 },
  ];

  /** Pixel-art shots in flight, status marks on Pokémon and pickups: loops drawn from cached frames, so cheap however many there are. */
  private pixelWorld(S: State, things: { y: number; draw: () => void }[], g: CanvasRenderingContext2D, dk: (x: number, y: number) => number) {
    const P = this.pfx;
    P.pump(P.tier >= 2 ? 0.8 : 1.8);
    for (const f of S.fighters) this.preloadMoves(f);
    // shots
    let n = 0;
    for (const p of S.projs) {
      if (n >= 24) break;
      const px = this.pxShot(p);
      if (!px) continue;
      n++;
      const { sp, sh } = px;
      const k = Math.max(0.55, Math.min(2.0, p.r * sp.k * 1.7));
      const ang = this.screenAng(p.vx, p.vy);
      const dy = sp.round ? (sh.oy - sh.h * 0.5) * k : 0;
      things.push({ y: dk(p.x, p.y) + 0.4, draw: () => this.pxAt(g, p.x, p.y, sp.lift, () => P.drawSheet(g, sh, this.t, k, sp.round ? 0 : ang, false, 0, dy)) });
    }
    // beams being held open: a stream from the mouth
    this.pxStreams.clear();
    if (P.tier < 3) {
      for (const f of S.fighters) {
        if (!f.alive || !f.channel) continue;
        const mv = moveOf(f, f.channel.slot);
        const ms = MOVE_FX[mv.id]?.stream;
        const sp = ms ? { id: ms.id as PxId, tint: ms.tint ?? undefined, s: ms.s } : ArenaRenderer.STREAM[mv.type] ? { ...ArenaRenderer.STREAM[mv.type]!, s: 1 } : null;
        if (!sp) continue;
        const sh = P.sheet(sp.id, sp.tint);
        if (!sh?.ready) continue;
        this.pxStreams.add(f.id);
        const { dx, dy } = f.channel;
        const k = Math.max(0.7, Math.min(1.3, (mv.range ?? 260) / (sh.w - sh.ox))) * sp.s;
        const mx = f.x + dx * f.r * 0.8, my = f.y + dy * f.r * 0.8;
        const ang = this.screenAng(dx, dy);
        const a = Math.min(1, f.channel.t / 0.12);
        // the art's body sits a little above the point it is drawn from: bring it down onto the line the old stream ran along
        const body = (({ "arcane/arcane-beam": 25.5, "fire/fire-breath": 18.2, "water/water-jet": -6.7, "ice/frost-breath": -2.3 } as Record<string, number>)[sp.id] ?? 0) * k;
        const lift = this.v3 ? 26 : 2;
        things.push({ y: dk(mx, my) + 0.3, draw: () => this.pxAt(g, mx, my, lift, () => { g.save(); g.globalAlpha *= a; P.drawSheet(g, sh, this.t + f.id * 0.21, k, ang, false, 0, body); g.restore(); }) });
      }
    }
    // status marks, hugging each Pokémon's own outline (the plain body is used until its picture is known)
    this.pxDrawn.clear();
    // the pixel status marks are switched off: statuses keep their original art. Set PIXEL_STATUS_MARKS to true to bring them back.
    const PIXEL_STATUS_MARKS = false as boolean;
    if (PIXEL_STATUS_MARKS && P.tier < 2) {
      for (const f of S.fighters) {
        if (!f.alive) continue;
        let shown = 0;
        const pose = this.fpose.get(f.id);
        const sil = pose ? this.silhouette(pose.id, pose.im) : null;
        const body = sil && pose ? { key: "s:" + pose.id, actor: () => actorFromMask(sil.w, sil.h, sil.data) } : undefined;
        for (const st of ArenaRenderer.STATUSPX) {
          if (shown >= 2) break;
          if (!st.when(f)) continue;
          const sh = P.sheet(st.id, undefined, body);
          if (!sh?.ready) continue;
          shown++;
          // the old status art is kept too, so a status shows both looks (add f.id + ":" + st.id to pxDrawn to hide the old one)
          let k: number, ax: number, ay: number, flip = false;
          if (sil && pose) {
            ({ k, ax, ay } = this.bodyAnchor(f.x, f.y, pose, sil));
            flip = pose.dir < 0;
          } else {
            k = f.r * 0.1 * (f.dyna > 0 ? 1.6 : 1) * (f.isPlayer && this.v3 ? 0.6 : 1);
            ax = f.x;
            ay = f.y + f.r * 0.5;
          }
          if (st.id === "status/haste") k *= 0.7;
          things.push({ y: dk(f.x, f.y) + 0.5, draw: () => this.pxAt(g, ax, ay, 0, () => { g.save(); g.globalAlpha *= st.a; P.drawSheet(g, sh, this.t + f.id * 0.37, k, 0, flip); g.restore(); }) });
        }
      }
    }
    // pickups
    if (P.tier < 2) {
      for (const it of S.items) {
        const px = this.pxItem(it.kind);
        if (!px) continue;
        const { sp, sh } = px;
        const blink = it.life < 3 && Math.sin(this.t * 14) <= 0 ? 0.35 : 1;
        const beam = sp.beam ? P.sheet("pickups/loot-beam", sp.tint) : null;
        things.push({ y: dk(it.x, it.y) + 0.2, draw: () => this.pxAt(g, it.x, it.y + 10, 0, () => { g.save(); g.globalAlpha *= blink; if (beam?.ready) P.drawSheet(g, beam, this.t, 0.5); P.drawSheet(g, sh, this.t + it.id * 0.3, sp.k * 1.1, 0, false, 0, Math.sin(this.t * 4 + it.id) * 3 - 10); g.restore(); }) });
      }
    }
  }

  /** The pixel-art weather for the field in play (only while the game runs well). */
  private pixelWeather(g: CanvasRenderingContext2D, S: State) {
    // switched off: the weather is the original one (tint and falling drops, sand, snow and sun); flip this to bring the pixel art back
    const PIXEL_WEATHER = false as boolean;
    const P = this.pfx;
    if (!PIXEL_WEATHER) { P.setWeather(null); return false; }
    const map: Record<string, [PxId, string | undefined, number] | undefined> = {
      rain: ["weather/rain", undefined, 0.8],
      hail: ["weather/snow", undefined, 0.85],
      sun: ["weather/god-rays", "#ffd27a", 0.55],
      sand: ["weather/fog", "#d8b06a", 0.5],
    };
    const m = S.field === "none" ? undefined : map[S.field];
    P.setWeather(m ? m[0] : null, m?.[1]);
    if (!m) return false;
    P.drawWeather(g, SCR.W, SCR.H, m[2]);
    return P.hasWeather;
  }

  private pxSeen = new Set<string>();
  /** Start loading the art for the moves a fighter brought, once. */
  private preloadMoves(f: Fighter) {
    const list = f.loadout ?? f.sp.moves;
    const key = list.join(",");
    if (this.pxSeen.has(key)) return;
    this.pxSeen.add(key);
    const ids = new Set<string>();
    for (const m of list) {
      const d = MOVE_FX[m];
      if (!d) continue;
      if (d.shot) ids.add(d.shot.id);
      if (d.stream) ids.add(d.stream.id);
      for (const l of [d.cast, d.hit, d.blast]) l?.forEach((e) => ids.add(e[0]));
    }
    if (ids.size) preloadPixelfx([...ids]);
  }

  /** Play a move's list of effects. `at` is where it lands or strikes; `ctx` says what happened. */
  private pxMoveFx(list: FxE[], ctx: { kind: "hit" | "blast" | "cast"; x: number; y: number; flip?: boolean; r?: number; mv?: string; id?: number; dir?: number; tx?: number; ty?: number; byPlayer?: boolean }) {
    const P = this.pfx;
    const md = ctx.mv ? MOVES[ctx.mv] : undefined;
    const A = ARENA;
    const lobWind = (md?.windup ?? 0.55) * (ctx.byPlayer ? 0.6 : 1);
    const boltWind = (md?.windup ?? 0.5) * (ctx.byPlayer ? 0.35 : 1);
    const mul = ctx.kind === "hit" ? 1.5 : 1.3;
    const rk = ctx.r ? Math.max(0.4, Math.min(1.5, ctx.r / 110)) : 1;
    for (const [id, s0, tint, o] of list) {
      const pid = id as PxId;
      let scale = s0 * mul * (ctx.kind === "blast" && o.rel !== 0 ? rk : 1);
      const base = { tint: tint ?? undefined, lift: o.lift ?? 0, max: o.max, delay: 0, flip: !!ctx.flip, speed: 1, angle: 0 } as { tint?: string; lift: number; max?: number; delay: number; flip: boolean; speed: number; angle: number; extra?: Record<string, unknown> };
      let x = ctx.x;
      let y = ctx.y;
      const at = o.at ?? "self";
      const dir = ctx.dir ?? 0;
      const range = Math.min(md?.range ?? 480, 600);
      const place = (px: number, py: number, d: number, n: number) => {
        const q = { ...base, delay: d };
        let sx = px;
        const tx = targetX(id);
        if (tx && ctx.kind === "hit") sx = px - (ctx.flip ? -1 : 1) * tx * scale;
        const yy = py + (ctx.kind === "blast" ? 8 : ctx.kind === "hit" ? 10 : 6);
        if (o.strike) {
          const w = at === "land" ? lobWind : boltWind;
          q.speed = Math.max(0.6, Math.min(3, (STRIKE_AT[id] ?? 0.5) / Math.max(0.15, w)));
          q.delay = 0;
          q.max = q.max ?? 2.2;
        }
        this.pfx.spawn(pid, sx, yy, { ...q, scale: scale * (n > 1 ? 0.95 : 1) });
      };
      if (o.actor) {
        const pose = ctx.id !== undefined ? this.fpose.get(ctx.id) : undefined;
        const sil = pose ? this.silhouette(pose.id, pose.im) : null;
        if (pose && sil) {
          const an = this.bodyAnchor(ctx.x, ctx.y, pose, sil);
          const k = an.k * s0;
          P.spawn(pid, an.ax, an.ay, { ...base, scale: k, flip: pose.dir < 0, max: o.max, extra: { actor: actorFromMask(sil.w, sil.h, sil.data, new Uint32Array(sil.w * sil.h)) } });
        } else P.spawn(pid, ctx.x, ctx.y + 10, { ...base, scale: scale * 0.8, max: o.max });
        continue;
      }
      if (at === "self") place(x, y, 0, 1);
      else if (at === "land" || at === "aim") {
        let lx = ctx.tx ?? x;
        let ly = ctx.ty ?? y;
        if (at === "land") {
          const d = Math.hypot(lx - x, ly - y);
          const k = d > (md?.range ?? 320) ? (md?.range ?? 320) / d : 1;
          lx = x + (lx - x) * k;
          ly = y + (ly - y) * k;
        }
        lx = Math.max(0, Math.min(A.W, lx));
        ly = Math.max(0, Math.min(A.H, ly));
        if (!o.strike && at === "land") base.delay = lobWind;
        place(lx, ly, base.delay, 1);
      } else {
        const cx = Math.cos(dir);
        const cy = Math.sin(dir);
        const ang = this.screenAng(cx, cy);
        if (at === "line") {
          // a beam's body sits a little above the point it is drawn from; bring its middle down onto the line the move strikes along
          const body = ({ "arcane/arcane-beam": 25.5, "fire/fire-breath": 18.2, "water/water-jet": -6.7, "ice/frost-breath": -2.3 } as Record<string, number>)[id] ?? 0;
          const q = { ...base, delay: boltWind, angle: o.ang === false ? 0 : ang, lift: o.lift ?? 6, max: o.dur ?? o.max ?? 0.55 };
          // from the player cameras the same art sits differently on its line, so the correction is smaller there
          const v3k = this.v3 ? ({ "arcane/arcane-beam": 0.85, "fire/fire-breath": 0.14, "water/water-jet": 0, "ice/frost-breath": 0 } as Record<string, number>)[id] ?? 0 : 1;
          // slid sideways in the world (not just up) so it holds for any aim and from the player cameras
          this.pfx.spawn(pid, x + cx * 26 - cy * body * scale * v3k, y + cy * 26 + cx * body * scale * v3k, { ...q, scale });
        } else if (at === "end") {
          const ex = Math.max(0, Math.min(A.W, x + cx * range));
          const ey = Math.max(0, Math.min(A.H, y + cy * range));
          this.pfx.spawn(pid, ex, ey + 6, { ...base, delay: boltWind, scale });
        } else if (at === "along") {
          const n = Math.max(1, o.n ?? 3);
          for (let i = 0; i < n; i++) {
            const f = ((i + 1) / n) * 0.92;
            const px = Math.max(0, Math.min(A.W, x + cx * range * f));
            const py = Math.max(0, Math.min(A.H, y + cy * range * f));
            const q = { ...base, delay: boltWind + i * 0.07 };
            if (o.strike) {
              q.speed = Math.max(0.6, Math.min(3, (STRIKE_AT[id] ?? 0.5) / Math.max(0.15, boltWind)));
              q.delay = i * 0.07;
              q.max = q.max ?? 2.0;
            }
            this.pfx.spawn(pid, px, py + 6, { ...q, scale });
          }
        }
      }
    }
  }

  /** Pixel-art effects (lib/pixelfx) laid over the usual hit, blast, heal and power-up looks. */
  private pixelEvent(e: Ev, mine?: Fighter) {
    if (this.q < 0.45) return; // a slow device keeps only the usual looks
    // hits and blasts are drawn a bit larger than life so the pixels read at a glance
    const go = (id: PxId, x: number, y: number, o: Parameters<PixelFxLayer["spawn"]>[3]) => this.pfx.spawn(id, x, y, { ...o, scale: o.scale * (e.t === "hit" ? 1.5 : 1.3) });
    switch (e.t) {
      case "cast": {
        if (e.kind && e.type && isPhysical({ kind: e.kind, type: e.type })) this.bladeHold.set(e.id, { until: this.t + 0.55, dir: e.dir });
        const mf = e.mv === "dracometeor" ? undefined : MOVE_FX[e.mv]?.cast; // Draco Meteor: just the one big comet, not a second small pixel meteor
        if (mf) this.pxMoveFx(mf, { kind: "cast", x: e.x, y: e.y, mv: e.mv, id: e.id, dir: e.dir, tx: e.tx, ty: e.ty, byPlayer: e.byPlayer });
        break;
      }
      case "hit": {
        if (e.dmg <= 0) break;
        const mh = e.mv ? MOVE_FX[e.mv]?.hit : undefined;
        if (mh) {
          this.pxMoveFx(mh, { kind: "hit", x: e.x, y: e.y, flip: e.dx < 0, mv: e.mv });
          break;
        }
        const o = { lift: 30, flip: e.dx < 0, tint: undefined as string | undefined };
        if (e.crit) go("impacts/crit-hit", e.x, e.y, { ...o, scale: 0.55, speed: 1.1 });
        else if (e.heavy && (e.type === "Ground" || e.type === "Rock" || e.type === "Fighting")) go("impacts/ground-slam", e.x, e.y + 6, { scale: 0.5, speed: 1.6, max: 1.1 });
        else if (e.type === "Electric") go("lightning/zap-hit", e.x, e.y, { ...o, scale: 0.55 });
        else if (e.type === "Normal" || e.type === "Fighting" || e.type === "Rock" || e.type === "Ground") go("impacts/blunt-hit", e.x, e.y, { ...o, scale: 0.5 });
        else go("impacts/hit-spark", e.x, e.y, { ...o, scale: e.heavy ? 0.6 : 0.45, tint: col(e.type) });
        break;
      }
      case "explode": {
        const mb = MOVE_FX[e.mv ?? e.fx ?? ""]?.blast;
        if (mb) {
          this.pxMoveFx(mb, { kind: "blast", x: e.x, y: e.y, r: e.r, mv: e.mv });
          break;
        }
        const r = e.r;
        const k = Math.max(0.35, Math.min(1.5, r / 110));
        const base = { lift: 0 };
        switch (e.type) {
          case "Fire": if (r < 90) go("explosions/small-explosion", e.x, e.y + 8, { ...base, scale: k * 1.1, speed: 1.7, max: 2.2 }); break; // big ones: the cartoon smoke burst (arena-style)
          case "Water": go(r >= 90 ? "water/geyser" : "water/splash", e.x, e.y + 8, { ...base, scale: k * 1.0, speed: 1.5, max: 2.0 }); break;
          case "Electric": go("lightning/zap-hit", e.x, e.y + 4, { ...base, lift: 10, scale: k * 1.4, speed: 1.2, max: 0.9 }); break;
          case "Grass": case "Bug": go("nature/spore-burst", e.x, e.y + 4, { ...base, scale: k * 0.9, speed: 1.5, max: 1.8, tint: e.type === "Bug" ? "#a8c93a" : undefined }); break;
          case "Poison": go("nature/acid-splash", e.x, e.y + 6, { ...base, scale: k * 1.0, speed: 1.4, max: 1.6 }); break;
          case "Ice": go("ice/snowflake-burst", e.x, e.y + 8, { ...base, scale: k * 1.1, speed: 1.4, max: 1.8 }); break;
          case "Ground": go("explosions/dirt-explosion", e.x, e.y + 8, { ...base, scale: k * 0.9, speed: 1.6, max: 2.0 }); break;
          case "Rock": go("impacts/ground-slam", e.x, e.y + 8, { ...base, scale: k * 0.7, speed: 1.6, max: 1.2 }); break;
          case "Dark": case "Ghost": go("shadow/dark-explosion", e.x, e.y + 8, { ...base, scale: k * 0.8, speed: 1.7, max: 1.8 }); break;
          case "Psychic": go("arcane/mana-burst", e.x, e.y + 6, { ...base, scale: k * 1.0, speed: 1.5, max: 1.4 }); break;
          case "Fairy": go("holy/feather-burst", e.x, e.y + 4, { ...base, scale: k * 1.1, speed: 1.4, max: 1.6 }); break;
          case "Dragon": go("explosions/plasma-explosion", e.x, e.y + 6, { ...base, scale: k * 1.0, speed: 1.2, max: 1.4 }); break;
          case "Steel": go("scifi/emp-blast", e.x, e.y + 6, { ...base, scale: k * 1.1, speed: 1.5, max: 1.5 }); break;
          default: break; // Normal, Flying and the rest keep their original blast art
        }
        break;
      }
      case "heal":
        if (e.amt > 0) go("nature/healing-bloom", e.x, e.y + 6, { scale: 0.5, speed: 1.5, max: 1.4 });
        break;
      case "ko":
        if (e.boss) go("spawn/shatter-death", e.x, e.y + 8, { scale: 1.3, speed: 1.5, max: 2.0, lift: 6 });
        else {
          go("spawn/poof", e.x, e.y + 6, { scale: 0.8, speed: 1.4, max: 0.8, lift: 8 });
          go("spawn/soul-rise", e.x, e.y + 6, { scale: 0.75, speed: 1.4, max: 2.0, lift: 10 });
        }
        break;
      case "swap":
        if (!e.faint) go("spawn/respawn-beam", e.x, e.y + 8, { scale: 0.8, speed: 1.4, max: 1.6 });
        break;
      case "combo":
        if (mine && (e.finish || (e.n >= 5 && e.n % 5 === 0))) go("ui/combo-counter", mine.x, mine.y - 10, { scale: 0.7, speed: 1.2, max: 1.2, lift: 70, extra: { count: e.n, label: e.finish ? "FINISH" : "COMBO" } });
        break;
      case "wave":
        if (mine) go("ui/quest-complete", mine.x, mine.y - 10, { scale: 0.7, speed: 1.1, max: 2.2, lift: 90, extra: { text: e.boss ? "BOSS WAVE" : `WAVE ${e.n}` } });
        break;
      case "crate":
        go("pickups/collect-burst", e.x, e.y + 4, { scale: 0.8, speed: 1.2, lift: 12 });
        break;
      case "shield":
      case "clash":
        go("explosions/plasma-explosion", e.x, e.y, { scale: 0.55, lift: 22 }); // a burst where they meet
        break;
      case "mega": case "tera": case "awaken": case "dynamax":
        go("arcane/mana-burst", e.x, e.y + 8, { scale: 1.2, speed: 1.2, max: 1.8 });
        break;
      case "zstart":
        go("arcane/star-fall", e.x, e.y + 8, { scale: 1.0, speed: 1.3, max: 2.0 });
        break;
      case "zhit":
        go("holy/smite", e.x, e.y + 8, { scale: 0.9, speed: 1.4, max: 1.6 });
        break;
    }
  }
  feed(events: Ev[], mine: Fighter | undefined) {
    // in the player views what a hit or a cast throws out starts at body height, not on the floor
    let from = this.parts.length;
    let lift = 0;
    const stamp = () => {
      if (!lift || !this.v3) return;
      for (let k = from; k < this.parts.length; k++) {
        const p = this.parts[k]!;
        if (p.z === undefined && p.kind !== "gring" && p.kind !== "crack") p.z = lift;
      }
    };
    for (const e of events) {
      stamp();
      from = this.parts.length;
      this.pixelEvent(e, mine);
      lift = e.t === "hit" || e.t === "cast" ? 34 : 0;
      switch (e.t) {
        case "cast": {
          const ps = this.poses.get(e.id) ?? { clock: 0, atk: 0, atkDir: 0, hurt: 0, hx: 0, hy: 0 };
          ps.atk = 0.32;
          ps.atkDir = e.dir;
          ps.kind = e.kind;
          this.poses.set(e.id, ps);
          if (e.type === "Fire" && (e.kind === "lob" || e.kind === "proj" || e.kind === "nova" || e.kind === "spread" || e.kind === "bolt") && this.t - (this.styCast.get(e.id) ?? -9) > 0.7) {
            this.styCast.set(e.id, this.t);
            this.addSty("circle", e.x, e.y + 8, 62, "Fire");
          }
          if (e.type === "Electric" && e.kind === "nova" && this.t - (this.styCast.get(e.id + 100000) ?? -9) > 0.8) {
            this.styCast.set(e.id + 100000, this.t);
            this.addSty("stormfloor", e.x, e.y + 8, 78, "Electric");
            this.addSty("storm", e.x, e.y + 8, 78, "Electric");
          }
          // Draco Meteor: nothing is drawn at the caster; only the meteor falling and the impact are shown
          if (e.mv === "dracometeor") {
            // the one big comet falls the whole wind-up and lands exactly as the impact comes (the pixel meteor lands at the same moment)
            const md = MOVES[e.mv], range = md?.range ?? 360;
            let lx = e.tx ?? e.x, ly = e.ty ?? e.y;
            const dd = Math.hypot(lx - e.x, ly - e.y), kk = dd > range ? range / dd : 1;
            lx = clamp(e.x + (lx - e.x) * kk, 0, ARENA.W); ly = clamp(e.y + (ly - e.y) * kk, 0, ARENA.H);
            const wind = (md?.windup ?? 0.55) * (e.byPlayer ? 0.6 : 1);
            this.addSty("starfall", lx, ly + 6, 90, e.type, 1);
            this.sty[this.sty.length - 1]!.t = 0.3 * 1.6 - wind; // lands (u = 0.3) just as the wind-up ends
            break;
          }
          this.specialCast(e);
          this.beamTrench(e);
          if (DRAKE_BOLTS.has(e.mv)) {
            // the dragon runs the whole line the moment the beam strikes (after its wind-up)
            const md = MOVES[e.mv];
            this.drakes.push({ x: e.x, y: e.y, dir: e.dir, len: (md?.range ?? 520) * 0.95, t: -(md?.windup ?? 0.6) * (e.byPlayer ? 0.35 : 1), life: 2.0, seed: Math.random() * 90, mv: e.mv });
            if (this.drakes.length > 4) this.drakes.shift();
          }
          if (SPEC_ART.has(e.mv)) {
            specCast(e.mv, e, MOVES[e.mv]?.range ?? 260, this.sctx);
            if (e.mv === "ironfortress") this.auras.set(e.id, { kind: e.mv, start: this.t, until: this.t + 1.15 });
            if (e.mv === "moonlitwish") this.auras.set(e.id, { kind: e.mv, start: this.t, until: this.t + 1.2 });
          } else {
            const md = MOVES[e.mv];
            if (md) vfxCast(md, e, this.sctx);
          }
        }
          this.ring(e.x, e.y, col(e.type), 44, 0.35);
          this.burst(e.x, e.y, col(e.type), 6, 120);
          break;
        case "hit": {
          const c = col(e.type);
          if (e.dmg > 0 && e.mv && MOVES[e.mv]?.kind === "dash") this.addSty("slash", e.x, e.y - 14, 70, e.type, Math.atan2(e.dy, e.dx) + Math.PI / 2 + (Math.random() - 0.5) * 0.7);
          if (e.dmg > 0) {
            const ps = this.poses.get(e.id) ?? { clock: 0, atk: 0, atkDir: 0, hurt: 0, hx: 0, hy: 0 };
            ps.hurt = 0.26;
            if (e.type === "Psychic" || e.type === "Ghost" || e.type === "Fairy") ps.aura = { c: e.type === "Ghost" ? "#b58cff" : "#ff8be4", t: 0.7 };
            ps.hx = e.dx;
            ps.hy = e.dy;
            this.poses.set(e.id, ps);
          }
          // Draco Meteor already has its own big impact where it lands, so the foe's hit adds no second burst (just the damage number)
          const quiet = e.mv === "dracometeor";
          if (!quiet) this.burst(e.x, e.y, c, e.heavy ? 18 : 9, e.heavy ? 280 : 190);
          if (e.dmg > 0 && !quiet) {
            this.elementBurst(e.x, e.y, e.type, e.heavy ? 56 : 30);
            const vmd = e.mv ? MOVES[e.mv] : undefined;
            if (vmd && !SPEC_ART.has(vmd.id)) vfxHit(vmd.id, vmd, e.x, e.y, e.heavy, e.dx, e.dy, this.sctx);
            if (vmd && (vmd.kind === "proj" || vmd.kind === "beam" || vmd.kind === "bolt" || vmd.kind === "homing")) fancyHit((q) => this.parts.push(q as Parti), vmd.id, c, e.x, e.y, Math.atan2(e.dy || 0.0001, e.dx || 0.0001), e.heavy);
            this.parts.push({ kind: "splat", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.3, max: 0.3, size: e.heavy ? 60 : 38, grow: 0, color: c, edge: e.type, seed: Math.random() * 99, rot: rnd(0, 6.28) });
            this.parts.push({ kind: "glow", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.22, max: 0.22, size: e.heavy ? 26 : 16, grow: e.heavy ? 150 : 90, color: c });
            if (e.crit || e.heavy) this.parts.push({ kind: "cross", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.24, max: 0.24, size: e.crit ? 56 : 40, grow: 0, color: e.crit ? "#ffe08a" : "#ffffff" });
            if (e.heavy) this.groundImpact(e.x, e.y + 8, c, 38);
          }
          for (let i = 0; i < (quiet ? 0 : e.heavy ? 8 : 3); i++) {
            const a = Math.atan2(e.dy, e.dx) + rnd(-0.6, 0.6);
            const v = rnd(200, 420);
            this.parts.push({ kind: "streak", x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, life: 0.3, max: 0.3, size: rnd(5, 9), grow: 0, color: i % 2 ? "#fff" : c });
          }
          if (e.dmg === 0) {
            this.pop(e.x, e.y, e.toPlayer ? "CRYSTAL" : "BLOCKED", "#8fd8ff", 13, 800);
            break;
          }
          const mag = e.crit ? 24 : e.heavy ? 19 : 15;
          const color = e.toPlayer ? "#ff6a6a" : e.crit ? "#ffd54a" : e.eff > 1 ? "#ff9a3c" : e.eff < 1 ? "#a8b3c2" : "#ffffff";
          this.pop(e.x, e.y, `${e.dmg}${e.crit ? "!" : ""}`, color, mag);
          if (e.eff > 1 && !e.toPlayer) this.pop(e.x + 8, e.y - 12, "SUPER", "#ffb066", 11, 700);
          if (e.eff === 0 && !e.toPlayer) this.pop(e.x, e.y - 12, "NO EFFECT", "#9aa6b5", 11, 700);
          if (e.toPlayer || e.heavy) {
            this.shake = Math.max(this.shake, e.toPlayer ? 9 : 6);
            this.shakeT = 0.22;
          }
          break;
        }
        case "explode": {
          const c = col(e.type);
          if (e.mv && STY_CASCADE.has(e.mv)) { this.addSty("ripple", e.x, e.y + 6, Math.max(e.r, 90), e.type); this.addSty("cascade", e.x, e.y + 6, Math.max(e.r, 90), e.type); }
          else if (e.mv && STY_STAR.has(e.mv)) { this.addSty("starfloor", e.x, e.y + 6, Math.max(e.r, 90), e.type); if (e.mv !== "dracometeor") this.addSty("starfall", e.x, e.y + 6, Math.max(e.r, 90), e.type); }
          else if (e.mv && STY_SOLAR.has(e.mv)) { this.addSty("solarfloor", e.x, e.y + 6, Math.max(e.r, 90), e.type); this.addSty("solar", e.x, e.y + 6, Math.max(e.r, 90), e.type); }
          else if (e.mv === "maxstrike" || e.mv?.startsWith("gmax")) this.addSty("pillar", e.x, e.y, Math.max(e.r, 90), e.type);
          else if (e.mv && STY_TORNADO.has(e.mv)) this.addSty("tornado", e.x, e.y, Math.max(e.r, 80), e.type);
          else if (e.mv && STY_SMOKE.has(e.mv)) this.addSty("smoke", e.x, e.y + 6, Math.max(e.r, 80), e.type);
          else if ((e.type === "Fire" || e.type === "Normal") && e.r >= 90 && !MOVE_FX[e.mv ?? e.fx ?? ""]?.blast) this.addSty("smoke", e.x, e.y + 6, e.r, e.type);
          // every blast marks the ground for good: small ones pit it, big ones dig a crater, throw rubble and crack it
          {
            const vs = e.mv ? SIG_MOVES[e.mv] : undefined;
            if (!(vs && isVortex(vs))) {
              if (e.r < 36) { if (Math.random() < 0.45) this.scar(e.x, e.y + 4, Math.max(6, e.r * 0.3), e.type); }
              else this.impactMarks(e.x, e.y, e.r, e.type);
            }
          }
          if (e.mv && HELL_IDS.has(e.mv)) {
            this.hells.push({ x: e.x, y: e.y, r: Math.max(e.r, 90), t: 0, life: 2.4, seed: Math.random() * 90, mv: e.mv });
            if (this.hells.length > 6) this.hells.shift();
          }
          if (e.mv && PSY_IDS.has(e.mv)) {
            this.psys.push({ x: e.x, y: e.y, r: Math.max(e.r, 90), t: 0, life: psyLife(e.mv), seed: Math.random() * 90, mv: e.mv });
            if (this.psys.length > 6) this.psys.shift();
          }
          if (e.mv && DUSK_IDS.has(e.mv)) {
            const big = DUSK_BIG.has(e.mv);
            this.dusks.push({ x: e.x, y: e.y, r: Math.max(e.r, big ? 100 : 70), t: 0, life: big ? 2.8 : 1.9, seed: Math.random() * 90, mv: e.mv, ghost: duskIsGhost(e.type), big });
            if (this.dusks.length > 8) this.dusks.shift();
          }
          if (e.mv && FX13_IDS.has(e.mv)) {
            const f = newF13(e.mv, e.x, e.y, e.r);
            this.fx13.push(f);
            if (this.fx13.length > 8) this.fx13.shift();
            boom13(f, (q) => this.parts.push(q as unknown as Parti));
            this.shake = Math.max(this.shake, 5); this.shakeT = Math.max(this.shakeT, 0.22);
          }
          if (e.mv && WYRM_IDS.has(e.mv) && e.mv !== "dracometeor") { // Draco Meteor keeps just its own impact, no dragon spirit after it
            const big = WYRM_BIG.has(e.mv);
            this.wyrms.push({ x: e.x, y: e.y, r: Math.max(e.r, big ? 100 : 70), t: 0, life: big ? 2.8 : 2.0, seed: Math.random() * 90, mv: e.mv, big });
            if (this.wyrms.length > 8) this.wyrms.shift();
          }
          const sigStyle = e.mv ? SIG_MOVES[e.mv] : undefined;
          if (sigStyle) {
            // a hurricane, a wave, a blizzard...: its own look replaces the generic burst
            const lingers = e.mv ? MOVES[e.mv]?.linger : undefined;
            const tall = isTall(sigStyle);
            this.sigs.push(newSig(sigStyle, e.x, e.y, tall ? Math.max(e.r, 66) : e.r, lingers ? lingers + 0.4 : undefined));
            if (this.sigs.length > 14) this.sigs.shift();
            if (isVortex(sigStyle)) this.vortexMarks(sigStyle, e.x, e.y, e.r, e.type, true);
            if (sigStyle === "blizzard") this.iceBlast(e.x, e.y, e.r);
            this.shake = Math.max(this.shake, tall ? 5 : 7);
            this.shakeT = 0.25;
            break;
          }
          this.ring(e.x, e.y, c, e.r * 1.1, 0.45);
          this.parts.push({ kind: "glow", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.4, max: 0.4, size: e.r, grow: e.r * 0.8, color: c });
          this.parts.push({ kind: "splat", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.42, max: 0.42, size: Math.max(34, e.r * 0.95), grow: 0, color: c, edge: e.type, seed: Math.random() * 99, rot: rnd(0, 6.28) });
          this.burst(e.x, e.y, c, Math.round(8 + e.r / 8), 120 + e.r * 2.2);
          this.elementBurst(e.x, e.y, e.type, e.r);
          if (e.r >= 100) {
            this.shake = Math.max(this.shake, 8);
            this.shakeT = 0.3;
          }
          this.moveFx(e);
          if (e.r >= 36) this.groundImpact(e.x, e.y, c, e.r);
          if (e.r >= 55) {
            // dust, rubble and a dark scorch mark, as in the video
            for (let i = 0; i < Math.round(3 + e.r / 28); i++) this.parts.push({ kind: "smoke", x: e.x + rnd(-e.r * 0.4, e.r * 0.4), y: e.y + rnd(-e.r * 0.25, e.r * 0.25), vx: rnd(-40, 40), vy: rnd(-70, -20), g: 0, life: rnd(0.7, 1.2), max: 1.2, size: rnd(9, 16), grow: 30, color: i % 2 ? "#cfc2aa" : "#9a8f80" });
            for (let i = 0; i < Math.round(e.r / 22); i++) this.parts.push({ kind: "plank", x: e.x, y: e.y, vx: rnd(-220, 220), vy: rnd(-380, -120), g: 900, life: rnd(0.5, 0.9), max: 0.9, size: rnd(2.5, 5), grow: 0, color: i % 2 ? "#6b5b4a" : "#8c7b66", rot: rnd(0, 6), vr: rnd(-14, 14) });
            this.scorch.push({ x: e.x, y: e.y, r: Math.min(34, e.r * 0.4), seed: Math.random() * 100, t: 2.5, max: 2.5, type: e.type });
            if (this.scorch.length > 28) this.scorch.shift();
          }
          break;
        }
        case "bind": {
          // the shackles snap shut: a violet ring and a burst of ghost-light where the foe stands
          this.shackled.set(e.id, { t0: this.t, dur: e.dur });
          this.ring(e.x, e.y, "#b79cff", 70, 0.45);
          this.ring(e.x, e.y, "#e6dcff", 110, 0.6);
          for (let i = 0; i < 12; i++) this.parts.push({ kind: "spark", x: e.x + rnd(-18, 18), y: e.y + rnd(-10, 10), vx: rnd(-90, 90), vy: rnd(-120, -30), g: 0, life: rnd(0.4, 0.7), max: 0.7, size: rnd(2, 4), grow: 0, color: i % 2 ? "#c8b0ff" : "#ffffff", rot: 0, vr: 0 });
          this.flashT = Math.max(this.flashT, 0.04);
          break;
        }
        case "lift": {
          // a Psychic blow takes hold: rings spread from the target and its aura flares
          this.ring(e.x, e.y, "#ff9be6", 80, 0.5);
          this.ring(e.x, e.y, "#d7b8ff", 120, 0.7);
          for (let i = 0; i < 10; i++) this.parts.push({ kind: "star", x: e.x + rnd(-20, 20), y: e.y + rnd(-10, 10), vx: rnd(-50, 50), vy: rnd(-170, -70), g: 0, life: 0.8, max: 0.8, size: rnd(3, 6), grow: 0, color: i % 2 ? "#ffd1f4" : "#c9a0ff" });
          this.flashT = Math.max(this.flashT, 0.05);
          break;
        }
        case "crate": {
          if (e.kind && e.kind !== "crate") {
            // a rock, pillar or crystal crumbles: a heavy cloud of dust, chunks, and rubble that stays
            const chunk = ({ crystal: "#a98bff", tree: "#5a8a3a", palm: "#7fb04a", pine: "#2f7a56", cactus: "#4aa05a", iceboulder: "#bfe8ff", basalt: "#3a3234" } as Record<string, string>)[e.kind] ?? "#8a8f99";
            for (let i = 0; i < 16; i++) {
              const a = rnd(0, Math.PI * 2);
              const v = rnd(120, 360);
              this.parts.push({ kind: "plank", x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, g: 700, life: rnd(0.7, 1.3), max: 1.3, size: rnd(4, 8), grow: 0, color: i % 3 ? chunk : "#5b606b", rot: rnd(0, 6), vr: rnd(-12, 12) });
            }
            for (let i = 0; i < 11; i++) this.parts.push({ kind: "smoke", x: e.x + rnd(-16, 16), y: e.y + rnd(-10, 10), vx: rnd(-50, 50), vy: rnd(-80, -20), g: 0, life: rnd(0.9, 1.5), max: 1.5, size: rnd(12, 22), grow: 34, color: i % 2 ? "#cfc2aa" : "#9a8f80" });
            this.debris.push({ x: e.x, y: e.y, seed: Math.random() * 5, t: 20 });
            this.scorch.push({ x: e.x, y: e.y, r: 20, seed: Math.random() * 100, t: 3, max: 3, type: "Rock" });
            this.shake = Math.max(this.shake, 7);
            this.shakeT = 0.3;
            break;
          }
          for (let i = 0; i < 11; i++) {
            const a = rnd(0, Math.PI * 2);
            const v = rnd(90, 300);
            this.parts.push({ kind: "plank", x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 420, life: rnd(0.6, 1.2), max: 1.2, size: rnd(3.5, 6), grow: 0, color: i % 3 ? "#b9854a" : "#7a4f26", rot: rnd(0, 6), vr: rnd(-12, 12) });
          }
          for (let i = 0; i < 7; i++) this.parts.push({ kind: "smoke", x: e.x + rnd(-10, 10), y: e.y + rnd(-6, 8), vx: rnd(-50, 50), vy: rnd(-40, 10), g: 0, life: 0.6, max: 0.6, size: rnd(7, 12), grow: 26, color: "#d6c3a0" });
          this.debris.push({ x: e.x, y: e.y, seed: Math.random() * 5, t: 6 });
          this.shake = Math.max(this.shake, 3);
          this.shakeT = 0.15;
          break;
        }
        case "fall":
          this.pop(e.x, e.y - 8, "FELL IN!", "#9ad0ff", 14, 900);
          for (let i = 0; i < 12; i++) this.parts.push({ kind: "smoke", x: e.x + rnd(-14, 14), y: e.y + rnd(-4, 10), vx: rnd(-40, 40), vy: rnd(-70, -10), g: 0, life: 0.7, max: 0.7, size: 8, grow: 22, color: "#8892b0" });
          this.shake = Math.max(this.shake, e.player ? 8 : 4);
          this.shakeT = 0.25;
          break;
        case "dig":
          if (e.phase === "down") {
            for (let i = 0; i < 16; i++) this.parts.push({ kind: "dot", x: e.x + rnd(-14, 14), y: e.y + rnd(0, 14), vx: rnd(-90, 90), vy: rnd(-200, -60), g: 520, life: rnd(0.4, 0.8), max: 0.8, size: rnd(2.5, 5), grow: 0, color: i % 2 ? "#7a5a3b" : "#a98660" });
            this.ring(e.x, e.y + 8, "#a98660", 50, 0.45);
          } else {
            for (let i = 0; i < 26; i++) this.parts.push({ kind: "dot", x: e.x + rnd(-18, 18), y: e.y + rnd(-6, 10), vx: rnd(-220, 220), vy: rnd(-340, -80), g: 620, life: rnd(0.6, 1.0), max: 1.0, size: rnd(3, 6.5), grow: 0, color: i % 2 ? "#7a5a3b" : "#c2a074" });
            this.ring(e.x, e.y, "#d9b98a", 120, 0.6);
            this.scorch.push({ x: e.x, y: e.y, r: 22, seed: Math.random() * 100, t: 3, max: 3, type: "Rock" });
            for (let i = 0; i < 9; i++) {
              const a = (i / 9) * Math.PI * 2 + rnd(-0.2, 0.2);
              this.parts.push({ kind: "crack", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 1.1, max: 1.1, size: 1, grow: 0, color: "#000", x2: e.x + Math.cos(a) * 85, y2: e.y + Math.sin(a) * 60, seed: 3 + i });
            }
            this.shake = Math.max(this.shake, 9);
            this.shakeT = 0.35;
          }
          break;
        case "arena":
          if (e.kind === "freeze") {
            // the water cracks over into ice: a ring of frost and flying shards
            this.ring(e.x, e.y, "#d8f4ff", 70, 0.5);
            for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, v = rnd(40, 160); this.parts.push({ kind: "flake", x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 60, g: 120, life: rnd(0.5, 1), max: 1, size: rnd(2.5, 5), grow: 0, color: i % 2 ? "#ffffff" : "#bfe6ff" }); }
          } else if (e.kind === "thaw") {
            for (let i = 0; i < 8; i++) this.parts.push({ kind: "smoke", x: e.x + rnd(-14, 14), y: e.y + rnd(-6, 6), vx: rnd(-20, 20), vy: rnd(-60, -20), g: 0, life: rnd(0.6, 1), max: 1, size: rnd(7, 12), grow: 18, color: "#e8f4ff" });
          }
          break;
        case "stage":
          this.say({ grass: "FOREST PITCH", stone: "STONE ARENA", dirt: "CANYON FLOOR", crystal: "CRYSTAL CAVE", ice: "FROSTPEAK SUMMIT", lava: "CINDER CRATER", coast: "AZURE COAST", meadow: "OPEN MEADOW", glacier: "GLACIER SHEET", ocean: "OPEN OCEAN" }[e.kind], "#ffffff");
          break;
        case "mov": {
          const m = MOBILITY[e.type];
          if (!m) break;
          const [c1, c2] = TRAIL_COL[m.trail];
          const puff = (x: number, y: number, n: number, v: number) => {
            for (let i = 0; i < n; i++) {
              const a = Math.random() * Math.PI * 2, sp = rnd(v * 0.3, v);
              this.parts.push({ kind: i % 3 === 0 ? "star" : "smoke", x: x + rnd(-8, 8), y: y + rnd(-6, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 30, g: 0, life: rnd(0.4, 0.8), max: 0.8, size: rnd(6, 12), grow: 16, color: i % 2 ? c1 : c2 });
            }
          };
          if (e.phase === "start") {
            this.ring(e.x, e.y, c1, m.kind === "fly" ? 110 : 70, 0.45);
            puff(e.x, e.y, m.kind === "blink" || m.kind === "stalk" || m.kind === "vanish" ? 18 : 12, 150);
            if (m.kind === "blink" || m.kind === "stalk") { this.ring(e.x2, e.y2, c2, 80, 0.5); puff(e.x2, e.y2, 18, 170); }
            if (mine && mine.id === e.id) this.pop(e.x, e.y - 40, m.name.toUpperCase(), c1, 15, 800);
          } else {
            if (m.kind === "vanish") { this.ring(e.x, e.y, c1, 140, 0.6); puff(e.x, e.y, 26, 200); }
            else if (m.kind === "leap") { this.ring(e.x, e.y, c1, 90, 0.5); puff(e.x, e.y, 14, 190); this.shake = Math.max(this.shake, 6); this.shakeT = 0.2; }
          }
          break;
        }
        case "dodge":
          for (let i = 0; i < 8; i++) this.parts.push({ kind: "smoke", x: e.x + rnd(-8, 8), y: e.y + rnd(0, 14), vx: rnd(-40, 40), vy: rnd(-30, 10), g: 0, life: 0.5, max: 0.5, size: rnd(8, 14), grow: 22, color: "#cfd8e8" });
          break;
        case "perfect":
          this.perfectT = 0.8;
          this.ring(e.x, e.y, "#7fe3ff", 150, 0.6);
          this.pop(e.x, e.y - 30, "PERFECT DODGE!", "#7fe3ff", 20, 900);
          break;
        case "ko": {
          const c = col(e.type);
          this.burst(e.x, e.y, c, e.boss ? 60 : 30, e.boss ? 460 : 340);
          this.ring(e.x, e.y, "#fff", e.boss ? 260 : 150, 0.6);
          this.ring(e.x, e.y, c, e.boss ? 200 : 110, 0.8);
          this.shake = e.boss ? 16 : 10;
          this.shakeT = 0.4;
          this.zoomPulse = 1;
          this.flashT = e.boss || e.player ? 0.25 : 0;
          break;
        }
        case "combo":
          if (mine) this.pop(mine.x, mine.y - 38, e.finish ? "COMBO FINISH!" : `COMBO ×${e.n}`, e.finish ? "#ffd54a" : "#ffffff", e.finish ? 20 : 16, 900);
          break;
        case "awaken":
          if (mine?.id === e.id) this.ultimate("Awakening", "#ffe08a");
          this.morphs.set(e.id, { kind: "awaken", t: 0, max: 0.6, swap: 0.2, color: "#ffe08a" });
          // only the transformation itself is animated (no burst, shake or flash)
          if (mine?.id !== e.id) this.say("AWAKEN!", "#ffe08a");
          break;
        case "item": {
          const it = ITEMS[e.kind];
          this.burst(e.x, e.y, it.color, 14, 220);
          this.ring(e.x, e.y, it.color, 70, 0.5);
          this.pop(e.x, e.y - 10, it.name.toUpperCase(), it.color, 13, 900);
          break;
        }
        case "field":
          if (e.kind !== "none") this.say(`${FIELDS[e.kind].icon} ${FIELDS[e.kind].name}`, "#ffffff");
          break;
        case "mega": {
          const mc = e.origin ? "#9ad7ff" : e.z ? "#ffd54a" : "#ff9be6";
          if (mine?.id === e.id) this.ultimate(e.name, mc);
          const c = col(e.type);
          this.morphs.set(e.id, { kind: "mega", t: 0, max: e.origin ? 1.8 : 1.4, swap: e.origin ? 0.8 : 0.62, color: mc, z: e.z });
          // only the transformation itself is animated (no burst, shake or flash)
          if (mine?.id !== e.id) this.say(e.name.toUpperCase() + "!", mc);
          break;
        }
        case "zstart":
          this.z = { t: 0, name: e.name, type: e.type, x: e.x, y: e.y };
          break;
        case "clash": {
          // two beams met: a white burst and a plume of steam
          this.ring(e.x, e.y, "#ffffff", 70, 0.35);
          this.parts.push({ kind: "glow", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.3, max: 0.3, size: 20, grow: 120, color: "#ffffff" });
          for (let i = 0; i < 5; i++) this.parts.push({ kind: "smoke", x: e.x + rnd(-10, 10), y: e.y + rnd(-6, 6), vx: rnd(-40, 40), vy: rnd(-110, -50), g: 0, life: rnd(0.7, 1.1), max: 1.1, size: rnd(9, 14), grow: 30, color: "#e8f1ff" });
          this.burst(e.x, e.y, "#ffffff", 5, 220, "streak");
          // a proper collision: a starburst, shockwaves along the floor and a spray of sparks
          // a hot core that swells and fades, with sparks thrown out all round (no cross shape)
          this.parts.push({ kind: "glow", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.22, max: 0.22, size: 30, grow: 260, color: "#fff3c4" });
          this.burst(e.x, e.y, "#fff3c4", 16, 340, "streak");
          this.parts.push({ kind: "gring", x: e.x, y: e.y + 6, vx: 0, vy: 0, g: 0, life: 0.5, max: 0.5, size: 8, grow: 260, color: "#ffe9a0" });
          this.parts.push({ kind: "gring", x: e.x, y: e.y + 6, vx: 0, vy: 0, g: 0, life: 0.35, max: 0.35, size: 4, grow: 190, color: "#ffffff" });
          for (let i = 0; i < 22; i++) {
            const a = rnd(0, Math.PI * 2), v = rnd(120, 420);
            this.parts.push({ kind: "spark", x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 380, life: rnd(0.4, 0.9), max: 0.9, size: rnd(1.5, 3.2), grow: 0, color: i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? "#ffd84d" : "#8fd3ff" });
          }
          this.shake = Math.max(this.shake, 5);
          this.shakeT = 0.2;
          break;
        }
        case "zhit": {
          // the blow of each type, layered and textured; a tinted bloom (never a white-out) and a shake
          this.zImpact(e.x, e.y, e.type);
          zFinale(e.type, e.x, e.y, this.sctx);
          this.parts.push({ kind: "glow", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.7, max: 0.7, size: 60, grow: 220, color: col(e.type) });
          this.tint = { t: 0.45, c: Z_TINT[e.type] ?? col(e.type), until: performance.now() + 700 };
          this.shake = Math.max(this.shake, 14);
          this.shakeT = Math.max(this.shakeT, 0.45);
          break;
        }
        case "dynamax":
          if (mine?.id === e.id) this.ultimate(e.gmax ? "Gigantamax" : "Dynamax", "#ff4d73");
          this.morphs.set(e.id, { kind: "dyna", t: 0, max: 1.5, swap: 0.5, color: "#ff3b5c", gmax: e.gmax });
          if (mine?.id !== e.id) this.say(e.gmax ? "GIGANTAMAX!" : "DYNAMAX!", "#ff6a86");
          break;
        case "tera": {
          if (mine?.id === e.id) this.ultimate(`Terastallize: ${e.type}`, "#8fe3ff");
          const c = col(e.type);
          this.morphs.set(e.id, { kind: "tera", t: 0, max: 1.3, swap: 0.5, color: c });
          if (mine?.id !== e.id) this.say(`TERASTALLIZE! ${e.type.toUpperCase()}`, c);
          break;
        }
        case "gimmickEnd":
          this.ring(e.x, e.y, "#aab4c8", 90, 0.5);
          break;
        case "heal": {
          // life drained from a foe: a stream of green motes flows from them to the user, who glows and shows the gain
          if (e.amt > 0) this.pop(e.x, e.y - 30, `+${e.amt}`, "#7dff9a", 15, 900);
          if (e.fx !== undefined && e.fy !== undefined) {
            const dx = e.x - e.fx, dy = e.y - e.fy, T = 0.5;
            for (let i = 0; i < 16; i++) {
              const j = rnd(-26, 26), k = rnd(0.8, 1.15);
              this.parts.push({ kind: i % 4 ? "dot" : "star", x: e.fx + rnd(-8, 8), y: e.fy + rnd(-8, 8), vx: (dx / T) * k + j, vy: (dy / T) * k - j * 0.4, g: 0, life: T * 0.95, max: T, size: rnd(2.5, 5), grow: 0, rot: 0, vr: 6, color: i % 2 ? "#7dff9a" : "#d6ffe0" });
            }
            this.parts.push({ kind: "glow", x: e.fx, y: e.fy, vx: 0, vy: 0, g: 0, life: 0.3, max: 0.3, size: 14, grow: -30, color: "#7dff9a" });
            this.later.push({ t: T * 0.9, fn: () => { this.ring(e.x, e.y, "#7dff9a", 64, 0.45); this.parts.push({ kind: "glow", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.4, max: 0.4, size: 20, grow: 120, color: "#7dff9a" }); for (let i = 0; i < 8; i++) this.parts.push({ kind: "star", x: e.x + rnd(-14, 14), y: e.y + rnd(-6, 12), vx: rnd(-40, 40), vy: rnd(-130, -50), g: 0, life: 0.7, max: 0.7, size: rnd(3, 6), grow: 0, rot: 0, vr: 5, color: "#d6ffe0" }); } });
          }
          break;
        }
        case "status":
          this.pop(e.x, e.y - 20, { brn: "BURNED!", psn: "POISONED!", par: "PARALYZED!", frz: "FROZEN!", cnf: "CONFUSED!", slp: "ASLEEP!" }[e.kind], { brn: "#ff8a3d", psn: "#c070e0", par: "#ffe14d", frz: "#8ee8ff", cnf: "#ff9be6", slp: "#9fb4ff" }[e.kind], 13, 900);
          this.ring(e.x, e.y, { brn: "#ff8a3d", psn: "#c070e0", par: "#ffe14d", frz: "#8ee8ff", cnf: "#ff9be6", slp: "#9fb4ff" }[e.kind], 50, 0.4);
          statusBurst((q) => this.parts.push(q as Parti), e.kind, e.x, e.y);
          break;
        case "ability":
          // an ability just did something: its name floats up over the Pokémon, in gold
          this.pop(e.x, e.y - 34, e.name.toUpperCase() + "!", "#ffd45a", 12, 800);
          this.ring(e.x, e.y, "#ffd45a", 34, 0.3);
          break;
        case "ailment":
          this.pop(e.x, e.y - 24, { par: "CAN'T MOVE!", cnf: "HURT ITSELF!", slp: "ZZZ" }[e.kind], { par: "#ffe14d", cnf: "#ff9be6", slp: "#9fb4ff" }[e.kind], 12, 700);
          break;
        case "shield":
          this.ring(e.x, e.y, "#9fd0ff", 60, 0.4);
          break;
        case "grab":
          this.ring(e.x, e.y, "#ff9be6", 70, 0.5);
          for (let i = 0; i < 12; i++) this.parts.push({ kind: "dot", x: e.x + rnd(-20, 20), y: e.y + rnd(-10, 14), vx: rnd(-30, 30), vy: rnd(-160, -60), g: 0, life: 0.7, max: 0.7, size: rnd(2, 4), grow: 0, color: i % 2 ? "#ffd1f4" : "#c77dff" });
          break;
        case "throw":
          for (let i = 0; i < 10; i++) this.parts.push({ kind: "streak", x: e.x ?? 0, y: e.y ?? 0, vx: e.dx * 700 + rnd(-60, 60), vy: e.dy * 700 + rnd(-60, 60), g: 0, life: 0.3, max: 0.3, size: 7, grow: 0, color: i % 2 ? "#ffffff" : "#ff9be6" });
          break;
        case "shurikenForm":
          this.shurForm.set(e.id, { t0: this.t, dur: e.dur, dyna: e.dyna });
          this.ring(e.x, e.y, e.dyna ? "#ffb060" : "#7fd0ff", e.dyna ? 260 : 180, 0.6);
          break;
        case "buff":
          if (e.fx === "clones") this.clones.set(e.id, this.t + 6);
          if (e.fx === "dragondance" || e.fx === "bulkup" || e.fx === "nastyplot") { this.dances.set(e.id, { until: this.t + 5, kind: e.fx }); const cc = e.fx === "bulkup" ? ["#ff7a3a", "#ffd24d"] : e.fx === "nastyplot" ? ["#a855f7", "#2a0a4a"] : ["#4fe3ff", "#7a5cff"]; this.ring(e.x, e.y, cc[0]!, 90, 0.7); this.ring(e.x, e.y, cc[1]!, 60, 0.5); }
          this.ring(e.x, e.y, e.fx === "clones" ? "#9dffb0" : "#ffb04d", 70, 0.5);
          for (let i = 0; i < 8; i++) this.parts.push({ kind: "text", x: e.x + rnd(-24, 24), y: e.y + 6, vx: 0, vy: -60, g: 0, life: 0.9, max: 0.9, size: 14, grow: 0, color: "#ffb04d", text: "▲", weight: 800 });
          break;
        case "stat": {
          const L: Record<string, [string, string]> = { atk: ["ATTACK", "#ff6a4d"], spa: ["SP. ATK", "#c58bff"], def: ["DEFENSE", "#ffd24d"], spd: ["SP. DEF", "#6df08a"], spe: ["SPEED", "#4dd2ff"] };
          let row = 0;
          for (const [list, sym] of [[e.up, "▲"], [e.down, "▼"]] as const) {
            for (const k of list) {
              const [name, c] = L[k] ?? [k.toUpperCase(), "#fff"];
              this.pop(e.x, e.y - 8 - row * 15, `${name} ${sym}`, sym === "▲" ? c : "#9aa0b4", 13);
              for (let i = 0; i < 5; i++) this.parts.push({ kind: "text", x: e.x + rnd(-22, 22), y: e.y + rnd(0, 14), vx: 0, vy: sym === "▲" ? -70 : 50, g: 0, life: 0.8, max: 0.8, size: 12, grow: 0, color: sym === "▲" ? c : "#9aa0b4", text: sym, weight: 800 });
              row++;
            }
          }
          this.ring(e.x, e.y + 6, e.up.length ? "#ffffff" : "#8a90a8", 58, 0.45);
          break;
        }
        case "patch": {
          if (e.kind === "clear") { for (let i = 0; i < 8; i++) this.parts.push({ kind: "puff", x: e.x + rnd(-e.r * 0.5, e.r * 0.5), y: e.y + rnd(-8, 8), vx: rnd(-20, 20), vy: rnd(-40, -10), g: 0, life: 0.6, max: 0.6, size: 7, grow: 14, color: "#b57bd8" }); break; }
          const cc = e.kind === "toxic" ? ["#b45bff", "#e8a8ff"] : e.kind === "rocks" ? ["#8a7a68", "#ffcf80"] : ["#aeb8c6", "#ffffff"];
          for (let i = 0; i < 16; i++) { const a = rnd(0, Math.PI * 2), d = rnd(0, e.r * 0.8); this.parts.push({ kind: e.kind === "rocks" ? "plank" : "shard", x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d * 0.7 - 30, vx: rnd(-20, 20), vy: rnd(40, 120), g: 600, life: 0.5, max: 0.5, size: rnd(3, 6), grow: 0, color: i % 2 ? cc[0]! : cc[1]!, rot: rnd(0, 6), vr: rnd(-8, 8) }); }
          this.ring(e.x, e.y, cc[1]!, e.r, 0.5);
          break;
        }
        case "slam":
          if (e.phase === "lift") {
            this.ring(e.x, e.y + 8, "#ffd9a0", 60, 0.4);
            for (let i = 0; i < 8; i++) this.parts.push({ kind: "puff", x: e.x + rnd(-14, 14), y: e.y + 8, vx: rnd(-60, 60), vy: rnd(-30, -6), g: 0, life: 0.5, max: 0.5, size: 6, grow: 14, color: "#cdb892" });
          } else {
            this.sctx.shake(11, 0.35);
            this.ring(e.x, e.y + 6, "#ffe0a8", 120, 0.5);
            this.ring(e.x, e.y + 6, "#ffffff", 70, 0.3);
            for (let i = 0; i < 22; i++) { const a = rnd(0, Math.PI * 2); this.parts.push({ kind: "plank", x: e.x, y: e.y, vx: Math.cos(a) * rnd(80, 280), vy: rnd(-380, -120), g: 900, life: rnd(0.6, 1), max: 1, size: rnd(3, 7), grow: 0, color: i % 2 ? "#8a7a68" : "#b8ab97", rot: rnd(0, 6), vr: rnd(-10, 10) }); }
            for (let i = 0; i < 8; i++) this.parts.push({ kind: "puff", x: e.x + rnd(-30, 30), y: e.y + rnd(-6, 8), vx: rnd(-90, 90), vy: rnd(-40, -5), g: 0, life: 0.8, max: 0.8, size: 9, grow: 24, color: "#cdb892" });
            for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + rnd(0, 0.5); this.parts.push({ kind: "crack", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 1.1, max: 1.1, size: 1, grow: 0, color: "#000", x2: e.x + Math.cos(a) * rnd(50, 95), y2: e.y + Math.sin(a) * rnd(30, 60), seed: Math.floor(rnd(1, 90)) }); }
          }
          break;
        default:
          break;
      }
    }
    stamp();
  }

  /** Extra art for particular moves, taken from how they look in the video: embers, cracks, waves, lightning from the sky. */
  /** The flying parts of Blizzard: chips of ice, glinting frost, snow and a cold flash (the sigil, spikes and shockwave are drawn by arena-ice). */
  private iceBlast(x: number, y: number, r: number) {
    const R = Math.max(r, 100);
    for (let i = 0; i < 34; i++) { const a = rnd(0, Math.PI * 2), v = rnd(120, R * 2.6); this.parts.push({ kind: "shard", x: x + Math.cos(a) * R * 0.5, y: y + Math.sin(a) * R * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - rnd(160, 420), g: 760, life: rnd(0.9, 1.6), max: 1.6, size: rnd(3, 8), grow: 0, color: i % 3 ? "#d8f1ff" : "#8cc8f0", vr: rnd(-9, 9) }); }
    for (let i = 0; i < 90; i++) { const a = rnd(0, Math.PI * 2), d = Math.sqrt(Math.random()) * R * 1.1; this.parts.push({ kind: "dot", x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.8, vx: rnd(-18, 18), vy: rnd(-90, -20), g: -8, life: rnd(1.0, 2.2), max: 2.2, size: rnd(1.2, 3), grow: 0, color: i % 3 ? "#ffffff" : "#bfe6ff" }); }
    for (let i = 0; i < 18; i++) { const a = rnd(0, Math.PI * 2); this.parts.push({ kind: "smoke", x: x + Math.cos(a) * R * 0.3, y: y + Math.sin(a) * R * 0.25, vx: Math.cos(a) * rnd(30, 90), vy: rnd(-24, -6), g: 0, life: rnd(1.4, 2.2), max: 2.2, size: rnd(R * 0.18, R * 0.3), grow: R * 0.25, color: "#d4ebfa" }); }
    this.parts.push({ kind: "glow", x, y, vx: 0, vy: 0, g: 0, life: 0.5, max: 0.5, size: R * 0.5, grow: R * 1.2, color: "#ffffff" });
    this.flashT = Math.max(this.flashT, 0.12);
    this.shake = Math.max(this.shake, 8); this.shakeT = Math.max(this.shakeT, 0.35);
  }

  /** The three big fire finishers, each with a blast of its own: a lava fountain, a ground-hugging ring of fire, a white-gold sun. */
  private fireBoom(id: "eruption" | "blastburn" | "fusionflare", x: number, y: number, r: number) {
    const P = (o: Partial<Parti> & { kind: Parti["kind"]; color: string }) => this.parts.push({ x, y, vx: 0, vy: 0, g: 0, life: 0.6, max: 0.6, size: 3, grow: 0, ...o } as Parti);
    const R = Math.max(r, 90);
    if (id === "eruption") {
      // the floor splits and a column of lava is thrown high: fat glowing bombs on arcs, a crater ring left glowing, a tall black plume
      P({ kind: "glow", size: R * 0.35, grow: R * 0.55, life: 0.6, max: 0.6, color: "#ff5a1a" });
      for (let i = 0; i < 30; i++) { const a = rnd(0, Math.PI * 2), v = rnd(30, 120); P({ kind: "dot", x: x + Math.cos(a) * R * 0.15, y: y + Math.sin(a) * R * 0.1, vx: Math.cos(a) * v, vy: rnd(-620, -260), g: 760, life: rnd(1.0, 1.7), max: 1.7, size: rnd(6, 13), color: i % 3 ? "#ff7a1a" : "#ffd84d" }); }
      for (let i = 0; i < 14; i++) P({ kind: "flame", x: x + rnd(-R * 0.3, R * 0.3), y, vx: rnd(-30, 30), vy: rnd(-420, -200), g: 400, life: rnd(0.8, 1.3), max: 1.3, size: rnd(14, 26), grow: -10, color: i % 2 ? "#e63a1e" : "#ff9a2e", seed: i });
      for (let i = 0; i < 10; i++) P({ kind: "plank", x: x + rnd(-30, 30), y, vx: rnd(-150, 150), vy: rnd(-520, -260), g: 900, life: 1.2, max: 1.2, size: rnd(5, 9), color: "#2a1a14", rot: rnd(0, 6), vr: rnd(-9, 9) });
      for (let i = 0; i < 9; i++) P({ kind: "smoke", x: x + rnd(-25, 25), y: y - i * 14, vx: rnd(-20, 20), vy: rnd(-200, -90), g: 0, life: rnd(1.4, 2.2), max: 2.2, size: rnd(20, 34), grow: 40, color: i % 2 ? "#3a2c28" : "#1f1715" });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; P({ kind: "flame", x: x + Math.cos(a) * R * 0.75, y: y + Math.sin(a) * R * 0.5, vx: 0, vy: rnd(-40, -15), g: 0, life: 1.5, max: 1.5, size: 9, grow: -3, color: "#ff8a1f", seed: 90 + i }); }
      this.shake = Math.max(this.shake, 9); this.shakeT = Math.max(this.shakeT, 0.35); this.flashT = Math.max(this.flashT, 0.08);
    } else if (id === "blastburn") {
      // a huge flat ring of fire races out along the floor, thrown up as a wall of flame, a scorched star left behind
      this.waves.push({ x, y, r: R * 1.5, t: 0, life: 0.9, kind: "heatwave" });
      for (let k = 0; k < 3; k++) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2 + k * 0.1; P({ kind: "flame", x: x + Math.cos(a) * 10, y: y + Math.sin(a) * 8, vx: Math.cos(a) * R * (1.6 + k * 0.5), vy: Math.sin(a) * R * (1.0 + k * 0.3) - 30, g: 0, life: 0.7 + k * 0.15, max: 1, size: 16 - k * 3, grow: -8, color: k === 0 ? "#fff0a0" : k === 1 ? "#ff9a2e" : "#c8300a", seed: i + k * 30 }); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; P({ kind: "glow", x: x + Math.cos(a) * R * 0.3, y: y + Math.sin(a) * R * 0.2, size: 20, grow: 60, life: 0.5, max: 0.5, color: "#ffb040" }); }
      P({ kind: "glow", size: R * 0.5, grow: R * 1.6, life: 0.55, max: 0.55, color: "#fff2c0" });
      for (let i = 0; i < 26; i++) { const a = rnd(0, Math.PI * 2), v = rnd(100, R * 3); P({ kind: "spark", vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - rnd(80, 300), g: 420, life: rnd(0.6, 1.2), max: 1.2, size: rnd(1.8, 3.6), color: i % 2 ? "#ffd84d" : "#ff6a2a" }); }
      this.shake = Math.max(this.shake, 10); this.shakeT = Math.max(this.shakeT, 0.4);
    } else {
      // a small sun: a white-gold flash that swells, long rays shot out of it, and a pillar of light with rising stars
      this.flashT = Math.max(this.flashT, 0.18);
      P({ kind: "glow", size: R * 0.4, grow: R * 2.2, life: 0.6, max: 0.6, color: "#ffffff" });
      P({ kind: "glow", size: R * 0.6, grow: R * 1.6, life: 0.9, max: 0.9, color: "#ffb84a" });
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; P({ kind: "spark", vx: Math.cos(a) * R * 4, vy: Math.sin(a) * R * 2.8, life: 0.35, max: 0.35, size: 3.4, color: i % 2 ? "#fff4c0" : "#ffd070" }); P({ kind: "spark", vx: Math.cos(a) * R * 2.2, vy: Math.sin(a) * R * 1.5, life: 0.55, max: 0.55, size: 2.4, color: "#ffffff" }); }
      for (let i = 0; i < 14; i++) P({ kind: "star", x: x + rnd(-14, 14), y, vx: rnd(-30, 30), vy: rnd(-380, -160), g: 40, life: rnd(0.8, 1.4), max: 1.4, size: rnd(5, 9), color: i % 2 ? "#fff0a0" : "#ffffff", rot: rnd(0, 6), vr: rnd(-6, 6) });
      for (let i = 0; i < 8; i++) P({ kind: "bolt", x: x + rnd(-R * 0.3, R * 0.3), y: y - 330, life: 0.25, max: 0.25, color: "#fff4c0", x2: x + rnd(-14, 14), y2: y, seed: i * 17 });
      for (let i = 0; i < 10; i++) { const a = rnd(0, Math.PI * 2); P({ kind: "flame", x: x + Math.cos(a) * R * 0.4, y: y + Math.sin(a) * R * 0.3, vx: Math.cos(a) * 60, vy: rnd(-120, -40), g: -20, life: rnd(0.8, 1.2), max: 1.2, size: rnd(9, 16), grow: -5, color: "#ffd070", seed: i }); }
      this.shake = Math.max(this.shake, 7); this.shakeT = Math.max(this.shakeT, 0.3);
    }
  }

  private moveFx(e: Extract<Ev, { t: "explode" }>) {
    const { x, y, r } = e;
    if (e.fx && SPEC_ART.has(e.fx)) {
      specBoom(e.fx, x, y, r, this.sctx);
      return;
    }
    if (e.mv === "electroball") { electroBoom((q) => this.parts.push(q as unknown as Parti), x, y, r); this.shake = Math.max(this.shake, 6); this.shakeT = Math.max(this.shakeT, 0.25); return; }
    if (e.mv === "eruption" || e.mv === "blastburn" || e.mv === "fusionflare") { this.fireBoom(e.mv, x, y, r); return; }
    if (e.mv && e.fx && e.mv !== e.fx && e.fx !== "levitate" && e.fx !== "clones" && IDENT_IDS.has(e.mv)) {
      const pal = sigOf({ id: e.mv, type: e.type, kind: "lob" } as MoveDef).pal;
      if (identBoom(e.mv, pal, x, y, r, this.sctx)) return;
    }
    switch (e.fx) {
      case "fireblast":
        // a ring of fire puffs and embers (counts scale down on a slow device)
        const nq = (k: number) => Math.max(3, Math.round(k * (0.45 + 0.55 * this.q)));
        for (let i = 0; i < nq(22); i++) {
          const a = (i / nq(22)) * Math.PI * 2;
          this.parts.push({ kind: "puff", x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8, vx: Math.cos(a) * r * 2.4, vy: Math.sin(a) * r * 2.4, g: 0, life: 0.65, max: 0.65, size: 9, grow: 8, color: "#ff9a2e", edge: "#b8360d", seed: i });
        }
        this.parts.push({ kind: "puff", x, y, vx: 0, vy: 0, g: 0, life: 0.6, max: 0.6, size: r * 0.5, grow: 40, color: "#ffd84d", edge: "#ff8a1f", seed: 4 });
        // a roaring pillar of flame, embers thrown into the air and small fires left burning on the floor
        for (let i = 0; i < nq(26); i++) this.parts.push({ kind: "flame", x: x + rnd(-r * 0.45, r * 0.45), y: y + rnd(-r * 0.2, r * 0.2), vx: rnd(-40, 40), vy: rnd(-300, -110), g: 60, life: rnd(0.6, 1.1), max: 1.1, size: rnd(9, 20), grow: -6, color: i % 3 === 0 ? "#ffd84d" : i % 3 === 1 ? "#ff8a1f" : "#e63a1e", seed: i });
        for (let i = 0; i < nq(34); i++) { const a = rnd(0, Math.PI * 2), v = rnd(80, r * 3.4); this.parts.push({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - rnd(120, 340), g: 420, life: rnd(0.7, 1.4), max: 1.4, size: rnd(1.6, 3.4), grow: 0, color: i % 2 ? "#ffd84d" : "#ff7a2a" }); }
        for (let i = 0; i < nq(14); i++) { const a = rnd(0, Math.PI * 2), d = rnd(0, r * 0.95); this.parts.push({ kind: "flame", x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, vx: rnd(-8, 8), vy: rnd(-50, -20), g: -10, life: rnd(1.0, 1.7), max: 1.7, size: rnd(6, 11), grow: -3, color: i % 2 ? "#ff6a1a" : "#ff9a2e", seed: 40 + i }); }
        for (let i = 0; i < nq(7); i++) this.parts.push({ kind: "smoke", x: x + rnd(-r * 0.4, r * 0.4), y: y - rnd(0, 20), vx: rnd(-25, 25), vy: rnd(-120, -60), g: 0, life: rnd(1.0, 1.6), max: 1.6, size: rnd(14, 22), grow: 34, color: i % 2 ? "#4a3a34" : "#2b211e" });
        this.flashT = Math.max(this.flashT, 0.1);
        this.shake = Math.max(this.shake, 6);
        this.shakeT = Math.max(this.shakeT, 0.25);
        // a column of red fireballs piling upward
        for (let i = 0; i < 5; i++) this.parts.push({ kind: "puff", x: x + rnd(-10, 10), y: y - i * 12, vx: rnd(-14, 14), vy: -70 - i * 18, g: 0, life: 0.8, max: 0.8, size: 14 + i * 3, grow: 14, color: i % 2 ? "#e63a1e" : "#ff6a2a", edge: "#7a1408", seed: 10 + i });
        break;
      case "thunder":
        this.parts.push({ kind: "bolt", x: x + rnd(-50, 50), y: !this.v3 && this.tilted ? y - 430 : -60, vx: 0, vy: 0, g: 0, life: 0.32, max: 0.32, size: 1, grow: 0, color: "#ffe14d", x2: x, y2: y, seed: Math.floor(x) });
        this.flashT = Math.max(this.flashT, 0.12);
        break;
      case "sleeppowder":
      case "stunspore":
        // a drifting cloud of dust that settles over the target
        for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2, d = rnd(0, r * 0.9); this.parts.push({ kind: "smoke", x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, vx: rnd(-20, 20), vy: rnd(-40, -10), g: 0, life: rnd(0.8, 1.4), max: 1.4, size: rnd(10, 18), grow: 18, color: e.fx === "stunspore" ? (i % 2 ? "#ffe14d" : "#fff3a0") : (i % 2 ? "#ffb0e8" : "#a8e890") }); }
        break;
      case "thunderwave":
        this.waves.push({ x, y, r, t: 0, life: 0.75, kind: "thunderwave" });
        for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + rnd(-0.2, 0.2); this.parts.push({ kind: "bolt", x, y, vx: 0, vy: 0, g: 0, life: 0.3, max: 0.3, size: 1, grow: 0, color: "#ffe14d", x2: x + Math.cos(a) * r * 1.1, y2: y + Math.sin(a) * r * 0.9, seed: i * 13 }); }
        this.flashT = Math.max(this.flashT, 0.06);
        break;
      case "heatwave":
      case "hypervoice":
      case "sludgewave":
        this.waves.push({ x, y, r, t: 0, life: 0.85, kind: e.fx });
        if (e.fx === "sludgewave") for (let i = 0; i < 18; i++) this.parts.push({ kind: "dot", x, y, vx: Math.cos(i) * rnd(r, r * 2.2), vy: Math.sin(i) * rnd(r, r * 2.2) * 0.6 - 60, g: 300, life: rnd(0.5, 0.9), max: 0.9, size: rnd(3, 6), grow: 0, color: i % 2 ? "#a855f7" : "#5b8c2a" });
        if (e.fx === "heatwave") this.shake = Math.max(this.shake, 6);
        break;
      case "surf":
        this.waves.push({ x, y, r, t: 0, life: 0.9, kind: "surf" });
        // curved blades of water spinning outward, then a wave of foam rolling out
        for (let i = 0; i < 4; i++) {
          const a0 = (i / 4) * Math.PI * 2;
          const rad = r * 0.35;
          this.parts.push({ kind: "arc", x: x + Math.cos(a0) * rad, y: y + Math.sin(a0) * rad, vx: Math.cos(a0) * r * 1.5, vy: Math.sin(a0) * r * 1.5, g: 0, life: 0.65, max: 0.65, size: 9 + r * 0.04, grow: 0, color: i % 2 ? "#3da0ff" : "#8fd3ff", rot: a0, vr: 5 });
        }
        this.ring(x, y, "#e8f6ff", r * 1.2, 0.7);
        for (let i = 0; i < 34; i++) {
          const a = (i / 34) * Math.PI * 2;
          const v = rnd(r * 1.4, r * 2.6);
          this.parts.push({ kind: "dot", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 160, life: rnd(0.5, 0.9), max: 0.9, size: rnd(3, 6), grow: 0, color: i % 3 ? "#bfe6ff" : "#ffffff" });
        }
        this.shake = Math.max(this.shake, 6);
        this.shakeT = 0.3;
        break;
      case "earthquake":
        // the floor buckles in rolling ridges around the caster, throws up rock and lets out clouds of dust
        this.sctx.decal({ kind: "quake", x, y, r: Math.min(120, Math.max(70, r * 0.9)), life: 0.7, seed: 0, ang: 0 });
        this.sctx.decal({ kind: "crater", x, y, r: Math.min(60, Math.max(40, r * 0.5)), life: 1.0, seed: Math.random() * 99, ang: 0 });
        for (let i = 0; i < 14; i++) { const a2 = (i / 14) * Math.PI * 2; this.parts.push({ kind: "smoke", x: x + Math.cos(a2) * r * 0.5, y: y + Math.sin(a2) * r * 0.3, vx: Math.cos(a2) * r * 1.4, vy: Math.sin(a2) * r * 0.5 - 20, g: 0, life: rnd(0.8, 1.3), max: 1.3, size: rnd(14, 24), grow: 30, color: i % 2 ? "#cdb995" : "#a8946f" }); }
        for (let i = 0; i < 16; i++) this.parts.push({ kind: "plank", x: x + rnd(-r * 0.7, r * 0.7), y: y + rnd(-r * 0.4, r * 0.4), vx: rnd(-120, 120), vy: rnd(-520, -200), g: 1100, life: rnd(0.7, 1.1), max: 1.1, size: rnd(5, 10), grow: 0, color: i % 2 ? "#8a6a45" : "#6b5b4a", rot: rnd(0, 6), vr: rnd(-12, 12) });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + rnd(-0.15, 0.15);
          this.parts.push({ kind: "crack", x, y, vx: 0, vy: 0, g: 0, life: 1.3, max: 1.3, size: 1, grow: 0, color: "#000", x2: x + Math.cos(a) * r * 1.5, y2: y + Math.sin(a) * r * 1.15, seed: 7 + i });
        }
        for (let i = 0; i < 14; i++) this.parts.push({ kind: "dot", x: x + rnd(-r * 0.6, r * 0.6), y: y + rnd(-r * 0.4, r * 0.4), vx: rnd(-80, 80), vy: rnd(-260, -80), g: 600, life: rnd(0.5, 1.0), max: 1.0, size: rnd(3, 6), grow: 0, color: "#8a6a45" });
        this.shake = Math.max(this.shake, 11);
        this.shakeT = 0.5;
        break;
      case "blizzard":
        for (let i = 0; i < 46; i++) {
          const a = rnd(0, Math.PI * 2);
          const v = rnd(60, r * 2.4);
          this.parts.push({ kind: "dot", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 30, life: rnd(0.7, 1.3), max: 1.3, size: rnd(2, 5), grow: 0, color: i % 2 ? "#ffffff" : "#aeeaff" });
        }
        break;
      case "outrage":
        // a furious wave of red-violet flame with a ring of fire rising off the ground
        this.waves.push({ x, y, r, t: 0, life: 0.8, kind: "outrage" });
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          this.parts.push({ kind: "puff", x: x + Math.cos(a) * r * 0.6, y: y + Math.sin(a) * r * 0.45, vx: Math.cos(a) * 50, vy: rnd(-170, -90), g: 0, life: 0.7, max: 0.7, size: 8, grow: 6, color: i % 2 ? "#ff5a5a" : "#b24dff", edge: "#3a0a2a", seed: i });
        }
        this.shake = Math.max(this.shake, 9);
        this.shakeT = 0.3;
        break;
      case "clangingscales":
        // ringing metal scales: quick concentric chimes, silver sparks
        this.waves.push({ x, y, r, t: 0, life: 0.8, kind: "scales" });
        this.ring(x, y, "#ffffff", r * 0.8, 0.35);
        this.ring(x, y, "#9fd4e8", r * 1.0, 0.5);
        for (let i = 0; i < 26; i++) {
          const a = rnd(0, Math.PI * 2), v = rnd(r, r * 2.6);
          this.parts.push({ kind: "star", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, life: rnd(0.4, 0.8), max: 0.8, size: rnd(4, 8), grow: 0, color: i % 2 ? "#ffffff" : "#9fd4e8" });
        }
        break;
      case "closecombat":
      case "dynamicpunch":
      case "xscissor": {
        const isX = e.fx === "xscissor";
        const col = isX ? "#6dff7a" : e.fx === "dynamicpunch" ? "#ff6a3a" : "#ffb347";
        const col2 = isX ? "#d6ffd0" : "#ffe9a8";
        const S0 = Math.max(70, r * 1.1);
        if (isX) {
          // two crossing blades, then the same cross again a moment later, turned a little (an afterimage)
          this.parts.push({ kind: "cross", x, y, vx: 0, vy: 0, g: 0, life: 0.5, max: 0.5, size: S0, grow: 0, color: col });
          this.later.push({ t: 0.09, fn: () => this.parts.push({ kind: "cross", x, y, vx: 0, vy: 0, g: 0, life: 0.36, max: 0.36, size: S0 * 1.25, grow: 0, color: col2 }) });
        }
        // a flash, a ring on the air and a ring on the ground
        this.parts.push({ kind: "glow", x, y, vx: 0, vy: 0, g: 0, life: 0.42, max: 0.42, size: S0 * 0.5, grow: S0 * 2.4, color: col });
        this.parts.push({ kind: "glow", x, y, vx: 0, vy: 0, g: 0, life: 0.26, max: 0.26, size: S0 * 0.3, grow: S0 * 1.4, color: "#ffffff" });
        this.ring(x, y, col, S0 * 0.9, 0.4);
        this.parts.push({ kind: "gring", x, y: y + 8, vx: 0, vy: 0, g: 0, life: 0.5, max: 0.5, size: 6, grow: S0 * 3.2, color: col });
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          this.parts.push({ kind: "streak", x, y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, g: 0, life: 0.28, max: 0.28, size: 9, grow: 0, color: i % 2 ? "#ffffff" : isX ? col : "#ffcf4d" });
        }
        // sparks fly out along the two diagonals the blades cut, and embers fall back down
        for (let i = 0; i < 26; i++) {
          const dg = (i % 4) * (Math.PI / 2) + Math.PI / 4 + rnd(-0.18, 0.18);
          const v = rnd(160, 620);
          this.parts.push({ kind: i % 3 ? "spark" : "star", x, y, vx: Math.cos(dg) * v, vy: Math.sin(dg) * v, g: 260, life: rnd(0.35, 0.85), max: 0.85, size: i % 3 ? rnd(1.6, 3.4) : rnd(4, 7), grow: 0, rot: rnd(0, 3), vr: rnd(-8, 8), color: i % 3 === 0 ? "#ffffff" : i % 3 === 1 ? col2 : col });
        }
        for (let i = 0; i < 8; i++) {
          const a = rnd(0, Math.PI * 2), v = rnd(60, 220);
          this.parts.push(isX
            ? { kind: "leaf", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 160, life: rnd(0.6, 1.1), max: 1.1, size: rnd(3.5, 6), grow: 0, rot: rnd(0, 6), vr: rnd(-12, 12), color: i % 2 ? "#6fcf4a" : "#c6f27a" }
            : { kind: "dot", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 520, life: rnd(0.5, 0.9), max: 0.9, size: rnd(2, 3.6), grow: 0, color: i % 2 ? "#ffd27a" : "#ff8a4a" });
        }
        break;
      }
      case "dracometeor":
      case "rockslide":
        if (e.fx === "dracometeor") {
          // a crater of embers, a purple-orange shock ring and glowing rubble
          this.ring(x, y, "#ff9a3c", r * 1.3, 0.5);
          this.ring(x, y, "#9a5cff", r * 0.9, 0.4);
          this.parts.push({ kind: "glow", x, y, vx: 0, vy: 0, g: 0, life: 0.5, max: 0.5, size: r, grow: r * 1.2, color: "#ffb04d" });
          for (let i = 0; i < 14; i++) this.parts.push({ kind: "dot", x: x + rnd(-r * 0.5, r * 0.5), y, vx: rnd(-220, 220), vy: rnd(-380, -140), g: 800, life: rnd(0.6, 1.1), max: 1.1, size: rnd(3, 6), grow: 0, color: i % 3 ? "#ffb04d" : "#c9a0ff" });
        }
        for (let i = 0; i < 12; i++) this.parts.push({ kind: "dot", x: x + rnd(-r * 0.6, r * 0.6), y, vx: rnd(-160, 160), vy: rnd(-300, -100), g: 700, life: rnd(0.5, 0.9), max: 0.9, size: rnd(3.5, 7), grow: 0, color: e.fx === "rockslide" ? "#8a8f99" : "#ff8a3d" });
        this.shake = Math.max(this.shake, 8);
        this.shakeT = 0.35;
        break;
      case "levitate": {
        this.ring(x, y, "#ff9be6", Math.max(60, r * 1.4), 0.6);
        const n = 11;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3);
          const d = rnd(70, 300);
          const hMax = rnd(26, 70);
          this.rocks.push({ x: clamp(x + Math.cos(a) * d, 70, ARENA.W - 70), y: clamp(y + Math.sin(a) * d * 0.75, 70, ARENA.H - 70), h: 0, hMax, rot: rnd(0, 6.28), vr: rnd(-1.2, 1.2), size: rnd(10, 22), t: 0, max: rnd(3.2, 4.4), seed: Math.random() * 100 });
        }
        if (this.rocks.length > 40) this.rocks.splice(0, this.rocks.length - 40);
        break;
      }
      case "slam":
        this.sctx.decal({ kind: "crater", x, y, r: 40, life: 0.9, seed: Math.random() * 99, ang: 0 });
        this.sctx.decal({ kind: "quake", x, y, r: 90, life: 0.6, seed: 0, ang: 0 });
        this.scorch.push({ x, y, r: 26, seed: Math.random() * 100, t: 3, max: 3, type: "Rock" });
        for (let i = 0; i < 16; i++) this.parts.push({ kind: "dot", x: x + rnd(-14, 14), y: y + rnd(-6, 8), vx: rnd(-240, 240), vy: rnd(-380, -110), g: 760, life: rnd(0.5, 0.9), max: 0.9, size: rnd(3, 6.5), grow: 0, color: i % 2 ? "#8a7a68" : "#c9b79a" });
        this.ring(x, y, "#ff9be6", r * 1.3, 0.45);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + rnd(-0.2, 0.2);
          this.parts.push({ kind: "crack", x, y, vx: 0, vy: 0, g: 0, life: 1.2, max: 1.2, size: 1, grow: 0, color: "#000", x2: x + Math.cos(a) * 80, y2: y + Math.sin(a) * 56, seed: 5 + i });
        }
        this.shake = Math.max(this.shake, 12);
        this.shakeT = 0.4;
        break;
      case "sludgebomb":
        for (let i = 0; i < 16; i++) this.parts.push({ kind: "dot", x, y, vx: rnd(-150, 150), vy: rnd(-200, -40), g: 420, life: rnd(0.5, 0.9), max: 0.9, size: rnd(3, 6), grow: 0, color: i % 2 ? "#a855f7" : "#6b21a8" });
        break;
      default:
        break;
    }
  }

  /* -------------------------------------------------------------------- frame */

  render(S: State, dtRaw: number, you: Fighter | undefined) {
    const g = this.ctx;
    // a frame always starts from a clean canvas state, so one failed effect can never leave the next frames tinted or additive
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.setLineDash([]);
    g.shadowBlur = 0;
    // a flash can never outlive its moment, even if time stops advancing (a paused or throttled phone)
    if (this.flashT > 0) { if (!this.flashWall) this.flashWall = performance.now(); else if (performance.now() - this.flashWall > 700) { this.flashT = 0; this.flashWall = 0; } } else this.flashWall = 0;
    if (this.tint && performance.now() > this.tint.until) this.tint = null;
    // Time only moves forward. (The first frame's timestamp can be a hair older than the moment the game
    // started, which gave a negative step and made the water pools draw with a negative radius.)
    const dtReal = Number.isFinite(dtRaw) && dtRaw > 0 ? dtRaw : 0;
    const dt = dtReal * (S.slow > 0 ? 0.4 : 1);
    this.t += dtReal;
    this.dtr = dtReal;
    if (dtReal > 0 && dtReal < 0.5) {
      this.frameEma += (dtReal - this.frameEma) * 0.05;
      // Quality only ever steps DOWN, and only when the game is clearly slow for a good while. It never climbs back by itself: the old
      // down-then-up cycle made the ground go blurry, then sharp, then blurry again every few seconds.
      if (this.t > 2 && this.t - this.qAt > 1.5 && !this.z && !this.tint && !this.clean) {
        // below about 50 frames a second the picture gets a little smaller (down to 46% of the pixels per side): choppy motion is worse than a softer picture
        if (this.frameEma > 0.0205 && this.q > 0.46) { this.q = Math.max(0.46, this.q - 0.12); this.qAt = this.t; this.resize(); }
        // the fine floor detail (a blended fill for every row of the floor) is the first thing to go, and it stays off
        if (this.frameEma > 0.0185) this.noDetail = true;
        if (this.q <= 0.7) this.hi = false;
      }
    }
    if (this.later.length) {
      for (const l of this.later) l.t -= dtReal;
      const due = this.later.filter((l) => l.t <= 0);
      this.later = this.later.filter((l) => l.t > 0);
      for (const l of due) l.fn();
    }
    this.shakeT = Math.max(0, this.shakeT - dtReal);
    this.zoomPulse = Math.max(0, this.zoomPulse - dtReal * 3);
    this.flashT = Math.max(0, this.flashT - dtReal);
    this.nightT = Math.max(0, this.nightT - dtReal);
    this.perfectT = Math.max(0, this.perfectT - dtReal);
    if (this.z) {
      this.z.t += dtReal;
      if (this.z.t > 1.4) this.z = null;
    }
    if (this.banner) {
      this.banner.t -= dtReal;
      if (this.banner.t <= 0) this.banner = null;
    }
    if (this.ultBanner) {
      this.ultBanner.t -= dtReal;
      if (this.ultBanner.t <= 0) this.ultBanner = null;
    }

    for (const [id, m] of this.morphs) {
      m.t += dtReal;
      if (m.t > m.max) this.morphs.delete(id);
    }
    for (const f of S.fighters) {
      const h = this.hist.get(f.id) ?? [];
      h.unshift({ x: f.x, y: f.y });
      if (h.length > 34) h.pop();
      this.hist.set(f.id, h);
      this.movFx(f);
      this.dashFx(f);
    }
    for (const sc of this.scorch) sc.t -= dtReal;
    this.scorch = this.scorch.filter((sc) => sc.t > 0);
    for (const d of this.debris) d.t -= dtReal;
    this.debris = this.debris.filter((d) => d.t > 0);
    if (you) this.youTeam = you.team;
    this.followCamera(you, dtReal, S);
    g.save();
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.fillStyle = "#04070d";
    g.fillRect(0, 0, this.sw, SCR.H);
    const k = this.shakeT > 0 ? this.shake * (this.shakeT / 0.3) : 0;
    const zoom = this.zoom * this.fit * (1 + this.zoomPulse * 0.025);
    const T = this.tilted;
    this.shx = T ? rnd(-k, k) : 0;
    this.shy = T ? rnd(-k, k) : 0;
    let G = g;
    if (T) {
      // the floor and everything lying on it is drawn flat first, then laid onto the tilted ground
      this.drawBackdrop(g, S);
      G = this.layer("gc");
    } else {
      g.translate(this.cx, SCR.CY);
      g.scale(zoom, zoom);
      g.translate(-this.camX + rnd(-k, k), -this.camY + rnd(-k, k));
    }
    this.stageNow = S.stage;
    if (!T) {
      G.drawImage(extendedGround(S.stage), -PAD.l, -PAD.t);
      this.detailFlat(G, S.stage);
    }
    // (in the tilted views the floor is laid onto the ground straight from its own picture, in finishGround, with its fine detail)
    // the stands round the pitch: a crowd that cheers in a wave (a few baked frames, cycled)
    {
      // the baked frames are blended into one another, so the wave rolls smoothly instead of the whole crowd jumping five times a second
      const frs = crowdFrames(S.stage, PAD), ph = this.t * 3.2, k0 = Math.floor(ph), a = ph - k0, sa = a * a * (3 - 2 * a);
      const cw = ARENA.W + PAD.l + PAD.r, ch = ARENA.H + PAD.t + PAD.b;
      G.drawImage(frs[k0 % CROWD_FRAMES]!, -PAD.l, -PAD.t, cw, ch);
      if (sa > 0.01) { G.globalAlpha = sa; G.drawImage(frs[(k0 + 1) % CROWD_FRAMES]!, -PAD.l, -PAD.t, cw, ch); G.globalAlpha = 1; }
    }
    // the Ocean arena: the whole floor is moving water
    if (S.pools.some((p) => p.flood)) drawOcean(G, this.t);
    for (const pool of S.pools) {
      if (pool.flood) continue;
      drawPool(G, pool, this.t);
      if (pool.base) drawFoam(G, pool, this.t);
    }
    for (const hole of S.holes) (S.stage === "lava" ? drawLavaPit : drawHole)(G, hole, this.t);
    // water that an ice move has frozen: a sheet that spreads out when it forms
    for (const f of S.frozen) {
      let born = this.frzBorn.get(f.id);
      if (born === undefined) { born = this.t; this.frzBorn.set(f.id, born); if (this.frzBorn.size > 200) this.frzBorn.clear(); }
      drawIceSheet(G, f, this.t, Math.min(1, (this.t - born) / 0.4));
    }
    drawArenaFx(G, S, this.t);
    // lasting damage: craters, cracks and trenches stay for the whole match
    if (this.scarKey !== S || this.scarStage !== S.stage) { this.scarKey = S; this.scarStage = S.stage; this.scars.reset(S.stage); this.recentScars = []; }
    const scv = this.scars.canvas;
    if (scv) G.drawImage(scv, 0, 0, ARENA.W, ARENA.H);
    // the longer the fight, the more worn and muddy the whole pitch looks
    const wear = Math.min(0.22, this.scars.count * 0.0009);
    if (wear > 0.01 && (S.stage === "grass" || S.stage === "meadow")) { G.fillStyle = `rgba(96,78,46,${wear})`; G.fillRect(0, 0, ARENA.W, ARENA.H); }
    this.drawSandSwirls(G, S, dt);
    // blast marks: a dark patch with a glowing rim that cools
    for (const sc of this.scorch) if (!(sc as { b?: boolean }).b) { (sc as { b?: boolean }).b = true; this.scar(sc.x, sc.y, Math.max(12, sc.r * 0.85), sc.type); }
    for (const sc of this.scorch) {
      if (!SHOW_SCORCH) break; // blast patches are off: impacts are the type-specific marks only
      const k = sc.t / sc.max;
      G.save();
      G.translate(sc.x, sc.y);
      G.scale(1, 0.72);
      G.globalAlpha = Math.min(1, k * 1.6) * 0.16;
      G.fillStyle = "#14100e";
      G.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const rr = sc.r * (0.78 + 0.28 * Math.sin(sc.seed + i * 2.3) * Math.cos(sc.seed * 0.7 + i));
        if (i === 0) G.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else G.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      G.closePath();
      G.fill();
      G.globalAlpha = Math.min(1, k * 1.6) * 0.1;
      G.fillStyle = texPat(G, "rock", sc.x * 0.5, sc.y * 0.5, 0.8);
      G.fill();
      G.globalAlpha = Math.min(1, k * 1.6) * 0.5;
      if (k > 0.7 && (sc.type === "Fire" || sc.type === "Electric")) {
        G.globalAlpha = (k - 0.7) * 2.2 * 0.5;
        G.strokeStyle = sc.type === "Fire" ? "#ff7a2a" : "#ffe14d";
        G.lineWidth = 2.5;
        G.stroke();
      }
      G.restore();
    }
    // the remains of broken crates stay on the floor for a while
    for (const d of this.debris) {
      G.save();
      G.globalAlpha = Math.min(1, d.t / 2);
      G.translate(d.x, d.y);
      G.strokeStyle = "#8a5a2b";
      G.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = d.seed * 7 + i * 1.7;
        G.beginPath();
        G.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        G.lineTo(Math.cos(a) * 8 + Math.cos(a + 0.6) * 14, Math.sin(a) * 8 + Math.sin(a + 0.6) * 14);
        G.stroke();
      }
      G.restore();
    }

    // the storm ring in a royale
    if (S.storm.on) {
      G.save();
      G.beginPath();
      G.rect(0, 0, ARENA.W, ARENA.H);
      G.arc(ARENA.CX, ARENA.CY, S.storm.r, 0, Math.PI * 2, true);
      G.fillStyle = "rgba(150,60,200,.28)";
      G.fill("evenodd");
      G.strokeStyle = `rgba(210,130,255,${0.6 + Math.sin(this.t * 5) * 0.2})`;
      G.lineWidth = 3;
      G.beginPath();
      G.arc(ARENA.CX, ARENA.CY, S.storm.r, 0, Math.PI * 2);
      G.stroke();
      G.restore();
    }

    if (this.v3) this.drawCastShadows(G, S);
    this.drawItems(G, S);
    const myTeam = S.fighters.find((q) => q.isPlayer)?.team ?? 0;
    for (const hz of S.hazards ?? []) drawHazard(G, hz, this.t, hz.team !== myTeam, this.v3);
    this.drawZones(G, S);
    // in the player views the spikes and rocks stand up out of the floor, in order with the fighters
    if (this.v3) for (const hz of S.hazards ?? []) this.hazardPieces(G, hz);
    this.drawTelegraphs(G, S);
    this.drawWaves(G, dt);
    // what lies on the floor under a signature move; the parts that stand up are put among the Pokémon below
    // how much detail the heavy effects draw: less while several overlap (everyone casting at once) or the device is behind; it drops quickly and climbs back slowly
    {
      // a hard ceiling on the big effects alive together (a room full of players all casting): the oldest ones are cut short, the newest keep playing
      {
        const lists = [this.sigs, this.hells, this.psys, this.drakes, this.dusks, this.wyrms, this.fx13, this.sty] as unknown[][];
        const cost = [0.5, 1, 2, 2, 1, 2, 1, 0.7];
        let tot = lists.reduce((a, l, i) => a + l.length * cost[i]!, 0);
        while (tot > 9) {
          let bi = -1, bt = Infinity;
          lists.forEach((l, i) => { const o = l[0] as { t: number; life: number } | undefined; if (o && o.life - o.t < bt) { bt = o.life - o.t; bi = i; } });
          if (bi < 0) break;
          lists[bi]!.shift(); tot -= cost[bi]!;
        }
      }
      const heavy = this.sigs.length * 0.5 + this.hells.length + this.psys.length * 2 + this.drakes.length * 2 + this.dusks.length + this.wyrms.length * 2 + this.fx13.length;
      const target = Math.min(this.q, heavy <= 2.5 ? 1 : heavy <= 4.5 ? 0.75 : 0.5);
      this.lod += (target - this.lod) * Math.min(1, dtReal * (target < this.lod ? 8 : 1.2));
      setLod(this.lod);
    }
    for (let i = this.sigs.length - 1; i >= 0; i--) {
      const sg = this.sigs[i]!;
      sg.t += dt;
      if (sg.t >= sg.life) this.sigs.splice(i, 1);
      else {
        // a storm that stays keeps wearing the ground it stands on
        if (isVortex(sg.style) && sg.t > 0.3 && sg.t - (sg.mk ?? 0) > 0.45) {
          sg.mk = sg.t;
          const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * sg.r * 0.85;
          this.vortexMarks(sg.style, sg.x + Math.cos(a) * d, sg.y + Math.sin(a) * d * 0.8, sg.r * 0.4, "Normal", false);
        }
        sigFlat(G, sg);
      }
    }
    for (let i = this.drakes.length - 1; i >= 0; i--) {
      const h = this.drakes[i]!;
      h.t += dt;
      if (h.t >= h.life) this.drakes.splice(i, 1);
      else drakeFlat(G, h);
    }
    for (let i = this.psys.length - 1; i >= 0; i--) {
      const h = this.psys[i]!;
      h.t += dt;
      if (h.t >= h.life) this.psys.splice(i, 1);
      else psyFlat(G, h);
    }
    for (let i = this.hells.length - 1; i >= 0; i--) {
      const h = this.hells[i]!;
      h.t += dt;
      if (h.t >= h.life) this.hells.splice(i, 1);
      else hellFlat(G, h);
    }
    for (let i = this.dusks.length - 1; i >= 0; i--) {
      const d = this.dusks[i]!;
      d.t += dt;
      if (d.t >= d.life) this.dusks.splice(i, 1);
      else duskFlat(G, d);
    }
    this.pfx.govern(dtRaw);
    this.pfx.update(dt);
    for (let i = this.fx13.length - 1; i >= 0; i--) {
      const d = this.fx13[i]!;
      d.t += dt;
      if (d.t >= d.life) this.fx13.splice(i, 1);
      else { flat13(G, d); tick13(d, dt, (q) => this.parts.push(q as unknown as Parti)); }
    }
    for (let i = this.sty.length - 1; i >= 0; i--) {
      const d = this.sty[i]!;
      d.t += dt;
      if (d.t >= d.life) this.sty.splice(i, 1);
      else tickSty(d, dt, (q) => this.parts.push(q as unknown as Parti));
    }
    for (let i = this.wyrms.length - 1; i >= 0; i--) {
      const d = this.wyrms[i]!;
      d.t += dt;
      if (d.t >= d.life) this.wyrms.splice(i, 1);
      else wyrmFlat(G, d);
    }
    for (const [id, tr] of this.iceTrails) { drawPlates(G, tr.list, dt, this.t); if (!tr.list.length && !S.fighters.some((q) => q.id === id)) this.iceTrails.delete(id); }
    this.decals = drawDecals(G, this.decals, dt);
    this.drawRocks(G, dt);
    this.drawTethers(G, S);
    if (T) this.finishGround(g, G);

    // crates, pillars and Pokémon are drawn back to front so they stand behind and in front of each other
    const things: { y: number; draw: () => void }[] = [];
    // back to front: by height on the page from above, by distance from the camera in the player views
    const dk = (x: number, y: number) => (this.v3 ? -((x - this.c3.px) * this.c3.fx + (y - this.c3.py) * this.c3.fy) : y);
    for (const o of S.obs) if (o.hp > 0) things.push({ y: dk(o.x, o.y), draw: () => this.at(g, o.x, o.y, "bb", () => (o.until !== undefined ? this.blastPillar(g, o) : drawObstacle(g, o, this.t)), "o") });
    for (const f of S.fighters) if ((f.alive || f.koT < 0.01) && !(this.view === "first" && f === you && !this.photo)) {
      const mv = f.mov, md = mv ? MOBILITY[mv.id] : null;
      const ghost = (gx: number, gy: number, a: number, dy = -0.5) => things.push({ y: dk(gx, gy) + dy, draw: () => this.at(g, gx, gy, "bb", () => this.drawGhost(g, f, S, gx, gy, a), "f") });
      if (mv && md) {
        const k = Math.min(1, mv.t / mv.total);
        if (md.kind === "run" || md.kind === "fly") {
          // speed copies trailing behind
          const h = this.hist.get(f.id) ?? [];
          [[5, 0.34], [10, 0.22], [15, 0.12]].forEach(([i, a]) => { const q = h[i!]; if (q && Math.hypot(q.x - f.x, q.y - f.y) > 8) ghost(q.x, q.y, a! * (1 - k * 0.5)); });
        } else if (md.kind === "blink" || md.kind === "stalk") ghost(mv.ox, mv.oy, 0.55 * (1 - k));
        else if (md.kind === "vanish" && k >= 0.5) ghost(mv.tx, mv.ty, (k - 0.5) * 2, 0.5);
      }
      things.push({ y: dk(f.x, f.y), draw: () => this.at(g, f.x, f.y, "bb", () => { const va = md?.kind === "vanish" && mv ? this.vanishAlpha(mv.t / mv.total) : this.dashAlpha(f); if (va <= 0.01) return; g.save(); g.globalAlpha *= va; this.drawFighter(g, f, S, f === you); g.restore(); }, "f") });
    }
    this.pixelWorld(S, things, g, dk);
    this.pfx.items((x, y, lift, draw) => things.push({ y: dk(x, y) + 0.6, draw: () => this.pxAt(g, x, y, lift, () => draw(g)) }));
    for (const d of this.fx13) items13(d, (x, y, dy, draw) => things.push({ y: dk(x, y) + dy, draw: () => this.at(g, x, y, "bb", () => draw(g)) }));
    for (const d of this.sty) things.push({ y: dk(d.x, d.y) + (flatSty(d) ? -40 : 0.4), draw: () => this.at(g, d.x, d.y, flatSty(d) ? "fl" : "bb", () => { g.save(); g.translate(d.x, d.y); drawSty(g, d); g.restore(); }) });
    for (const d of this.wyrms) wyrmItems(d, (x, y, dy, draw) => things.push({ y: dk(x, y) + dy, draw: () => this.at(g, x, y, "bb", () => draw(g)) }));
    for (const d of this.dusks) duskItems(d, (x, y, dy, draw) => things.push({ y: dk(x, y) + dy, draw: () => this.at(g, x, y, "bb", () => draw(g)) }));
    for (const h of this.drakes) drakeItems(h, (x, y, dy, draw) => things.push({ y: dk(x, y) + dy, draw: () => this.at(g, x, y, "bb", () => draw(g)) }), this.v3 ? this.yaw + Math.PI / 2 : 0);
    for (const h of this.psys) psyItems(h, (x, y, dy, draw) => things.push({ y: dk(x, y) + dy, draw: () => this.at(g, x, y, "bb", () => draw(g)) }));
    for (const h of this.hells) hellItems(h, (x, y, dy, draw) => things.push({ y: dk(x, y) + dy, draw: () => this.at(g, x, y, "bb", () => draw(g)) }));
    for (const sg of this.sigs) sigItems(sg, (x, y, dy, draw) => things.push({ y: dk(x, y) + dy, draw: () => this.at(g, x, y, "bb", () => draw(g)) }));
    // standing things (spikes, rocks, whirls) take their place among the fighters
    for (const q of this.standQ) things.push({ y: dk(q.x, q.y), draw: () => this.at(g, q.x, q.y, "bb", () => q.draw(g)) });
    this.standQ.length = 0;
    // the stone wall round the arena, in the player views (it is part of the scene, so it is sorted with everything else)
    if (this.v3) {
      const INS = 28;
      const col = WALL_COL[S.stage] ?? WALL_COL.stone!;
      const corners: [number, number][] = [[INS, INS], [ARENA.W - INS, INS], [ARENA.W - INS, ARENA.H - INS], [INS, ARENA.H - INS]];
      // the stands: rings of seating rising away from the pitch, lowest tier at the wall, highest at the back
      {
        const T = this.hi ? 4 : 3; // was 6 / 4 tiers: the stands were the heaviest part of the scene
        const look = STAND_LOOK[S.stage] ?? STAND_LOOK.grass!;
        const ring = (tier: number) => { const o = 22 + tier * (400 / 6), z = 44 + tier * (300 / 6); return { o, z, c: [[INS - o, INS - o], [ARENA.W - INS + o, INS - o], [ARENA.W - INS + o, ARENA.H - INS + o], [INS - o, ARENA.H - INS + o]] as [number, number][] }; };
        for (let t = 0; t < T; t++) {
          const r0 = ring(t * (6 / T)), r1 = ring((t + 1) * (6 / T));
          for (let e = 0; e < 4; e++) {
            const a0 = r0.c[e]!, b0 = r0.c[(e + 1) % 4]!, a1 = r1.c[e]!, b1 = r1.c[(e + 1) % 4]!;
            const n = Math.ceil(Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) / 200);
            for (let i = 0; i < n; i++) {
              const u0 = i / n, u1 = (i + 1) / n;
              const L = (p: [number, number], q: [number, number], u: number, z: number): [number, number, number] => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, z];
              const pts = [L(a0, b0, u0, r0.z), L(a0, b0, u1, r0.z), L(a1, b1, u1, r1.z), L(a1, b1, u0, r1.z)];
              const mx = (pts[0]![0] + pts[2]![0]) / 2, my = (pts[0]![1] + pts[2]![1]) / 2;
              if (t === 0 && this.q > 0.35) {
                // the roof: a slab over the back of the stands, pitched down toward the pitch, with a lit lip at its edge
                const ro = ring(6.9), ri = ring(5.2);
                const aa = ro.c[e]!, bb = ro.c[(e + 1) % 4]!, ca = ri.c[e]!, cb = ri.c[(e + 1) % 4]!;
                const zr0 = 372, zr1 = 322;
                const rp: [number, number, number][] = [
                  [aa[0] + (bb[0] - aa[0]) * u0, aa[1] + (bb[1] - aa[1]) * u0, zr0 + 40],
                  [aa[0] + (bb[0] - aa[0]) * u1, aa[1] + (bb[1] - aa[1]) * u1, zr0 + 40],
                  [ca[0] + (cb[0] - ca[0]) * u1, ca[1] + (cb[1] - ca[1]) * u1, zr1 + 40],
                  [ca[0] + (cb[0] - ca[0]) * u0, ca[1] + (cb[1] - ca[1]) * u0, zr1 + 40],
                ];
                things.push({ y: dk((rp[0]![0] + rp[2]![0]) / 2, (rp[0]![1] + rp[2]![1]) / 2) - 30, draw: () => this.drawRoof(g, rp, look) });
              }
              things.push({ y: dk(mx, my) - 60 - t * 4, draw: () => this.drawStand(g, pts, e * 997 + i * 31 + t * 7, t, T, look) });
            }
          }
        }
      }
      for (let e = 0; e < 4; e++) {
        const [x0, y0] = corners[e]!;
        const [x1, y1] = corners[(e + 1) % 4]!;
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (this.hi ? 90 : 150));
        for (let i = 0; i < n; i++) {
          const ax = x0 + ((x1 - x0) * i) / n;
          const ay = y0 + ((y1 - y0) * i) / n;
          const bx = x0 + ((x1 - x0) * (i + 1)) / n;
          const by = y0 + ((y1 - y0) * (i + 1)) / n;
          // a wall is sorted by its far side, so a Pokémon beside it is drawn in front of it
          things.push({ y: dk((ax + bx) / 2, (ay + by) / 2) - 40, draw: () => this.drawWallSeg(g, ax, ay, bx, by, i % 2 ? shadeHex(col, 0.93) : col) });
        }
      }
    }
    // the wall of the storm in a royale, as the player views see it: a curtain standing on the ring
    if (this.v3 && S.storm.on) {
      const N = this.q > 0.85 ? 44 : this.q > 0.7 ? 32 : 22;
      const w = ((Math.PI * 2 * S.storm.r) / N) * 1.3;
      for (let i = 0; i < N; i++) {
        const an = (i / N) * Math.PI * 2;
        const sx = ARENA.CX + Math.cos(an) * S.storm.r;
        const sy = ARENA.CY + Math.sin(an) * S.storm.r;
        things.push({ y: dk(sx, sy), draw: () => this.at(g, sx, sy, "bb", () => this.drawStormPanel(g, sx, sy, w, i)) });
      }
    }
    things.sort((a, b) => a.y - b.y);
    for (const th of things) th.draw();
    // whatever hangs or falls in the air, upright and on top of the fighters
    for (const q of this.skyQ) this.at(g, q.x, q.y, "bb", () => q.draw(g));
    this.skyQ.length = 0;
    this.drawLiftedBeams(g);
    this.drawProjs(g, S);
    if (!T && !this.clean) this.drawAim(g);

    // particles
    for (const p of this.parts) {
      if (p.ox === undefined) {
        // where it came from: in the player views a piece moves on the screen's own plane around this spot
        p.ox = p.x;
        p.oy = p.y;
        p.oy2 = p.y2;
        // The spot on the floor it belongs to. Something that comes DOWN (a falling streak, a bolt from the sky, a meteor shard) belongs to
        // the spot where it ends, so that in the player views it drops from straight above that spot instead of sliding in from the side.
        const T0 = p.max ?? p.life;
        if (p.kind === "bolt" && p.x2 !== undefined && p.y2 !== undefined && p.y2 > p.y) {
          p.ax = p.x2;
          p.ay = p.y2;
        } else if (p.vy > 0 && p.g >= 0 && p.kind !== "orbit") {
          p.ax = p.x + p.vx * T0;
          p.ay = p.y + p.vy * T0 + 0.5 * p.g * T0 * T0;
        } else {
          p.ax = p.x;
          p.ay = p.y;
        }
        // Something that FALLS fast (a strike, a meteor, a shower of stones) must come straight down out of the sky onto its spot. Left as
        // it was, it slid in from the side at a slant (or, for a streak, ran along the floor towards the camera), so its sideways motion
        // is dropped and it is drawn upright.
        if (this.v3 && p.vy > 0 && p.g >= 0 && SKY3.has(p.kind) && p.ax !== undefined && p.ay !== undefined && p.ay - p.y >= 160 && Math.abs(p.ax - p.x) <= (p.ay - p.y) * 1.2) {
          p.x = p.ax;
          p.ox = p.ax;
          p.vx = 0;
          p.sky = true;
        }
      }
      if (p.z !== undefined) {
        p.z += (p.vz ?? 0) * dt;
        p.vz = (p.vz ?? 0) + (p.gz ?? 0) * dt;
        if (p.z < 0) { p.z = 0; p.vz = 0; }
      }
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      p.size += p.grow * dt;
      if (p.vr) p.rot = (p.rot ?? 0) + p.vr * dt;
      if (p.kind === "orbit") {
        // circles a centre (x2, y2) at radius `weight`, which grows at `seed` per second; the centre drifts with vx, vy
        p.x2 = (p.x2 ?? p.x) + p.vx * dt;
        p.y2 = (p.y2 ?? p.y) + p.vy * dt;
        p.weight = Math.max(0, (p.weight ?? 0) + (p.seed ?? 0) * dt);
        p.x = p.x2 + Math.cos(p.rot ?? 0) * p.weight;
        p.y = p.y2 + Math.sin(p.rot ?? 0) * p.weight;
      }
      let a = Math.max(0, p.life / p.max);
      if (this.clean && p.kind === "text") continue;
      if (T) {
        const q = this.proj(p.x, p.y);
        const sx = q.Z * q.f;
        // in the player views a big blast on the ground (the splat and glow of a nova or a landing blow) lies on the floor, not standing up
        const bigFlat = this.v3 && ((p.kind === "splat" && p.size >= 70) || (p.kind === "glow" && p.size + Math.max(0, p.grow) * Math.max(0, p.life) >= 80));
        const flat = p.kind === "gring" || p.kind === "crack" || bigFlat;
        const mixed = !p.sky && (p.kind === "streak" || p.kind === "arc" || p.kind === "ring");
        if (this.v3) {
          // flat things lie where they are; everything else is upright and moves on the screen plane around its spawn spot
          let ax = p.x;
          let ay = p.y;
          if (!flat && !mixed) {
            if (p.kind === "orbit") ay = p.y - ((p.y2 ?? p.y) - (p.oy2 ?? p.y2 ?? p.y));
            else { ax = p.ax ?? p.ox ?? p.x; ay = p.ay ?? p.oy ?? p.y; }
          }
          if (!this.place3(g, ax, ay, flat ? "fl" : mixed ? "mix" : "bb", flat ? 0 : (p.z ?? 0))) continue; // behind the camera
          // seen from behind the caster a big blast sits right in front of the lens and would white out the whole picture: the larger it looks on
          // screen, the more see-through it gets, so the fighters and the rest of the move still show through
          if (FILL3.has(p.kind)) {
            const apparent = Math.max(0, p.size) * this.sc3;
            const lim = SCR.H * 0.3;
            if (apparent > lim) a *= Math.max(0.3, lim / apparent);
          }
        } else {
          const q = this.proj(p.x, p.y);
          const sx = q.Z * q.f;
          const sy = flat ? sx * this.tp.s : mixed ? sx * (1 - (1 - this.tp.s) * 0.45) : sx;
          g.save();
          g.setTransform(this.scale * sx, 0, 0, this.scale * sy, this.scale * (q.x + this.shx - p.x * sx), this.scale * (q.y + this.shy - p.y * sy));
        }
      }
      g.globalAlpha = a;
      if (p.kind === "dot") {
        // a little shaded ball: lit from the top left, darker underneath
        const rr = Math.max(0.6, p.size * (0.4 + a * 0.6));
        const sg = g.createRadialGradient(p.x - rr * 0.35, p.y - rr * 0.4, 0, p.x, p.y, rr);
        sg.addColorStop(0, "rgba(255,255,255,.9)");
        sg.addColorStop(0.4, p.color);
        sg.addColorStop(1, "rgba(0,0,0,.5)");
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, rr, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = sg;
        g.fill();
      } else if (p.kind === "orbit" && p.edge === "link") {
        // a link of a chain turning round the point: an oval ring set along the way it travels
        const rr = Math.max(1, p.size * (0.6 + a * 0.4));
        const dir = (p.vr ?? 1) < 0 ? -1 : 1;
        g.save();
        g.translate(p.x, p.y);
        g.rotate((p.rot ?? 0) + dir * (Math.PI / 2));
        g.lineWidth = rr * 0.95;
        g.strokeStyle = "rgba(8,6,14,.75)";
        g.beginPath();
        g.ellipse(0, 0, rr * 2.4, rr * 1.35, 0, 0, Math.PI * 2);
        g.stroke();
        g.globalCompositeOperation = "lighter";
        g.lineWidth = rr * 0.5;
        g.strokeStyle = withA(p.color, 0.9);
        g.beginPath();
        g.ellipse(0, 0, rr * 2.4, rr * 1.35, 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      } else if (p.kind === "orbit" && p.edge === "ribbon") {
        // a swept ribbon: a long tail along the circle, thick at the head and fading to nothing
        const rr = Math.max(0.8, p.size * (0.6 + a * 0.4));
        const dir = (p.vr ?? 1) < 0 ? -1 : 1;
        const cx0 = p.x2 ?? p.x;
        const cy0 = p.y2 ?? p.y;
        const rad = p.weight ?? 0;
        g.save();
        g.globalCompositeOperation = "lighter";
        g.lineCap = "round";
        let px = p.x;
        let py = p.y;
        const SEG = 11;
        for (let i = 1; i <= SEG; i++) {
          const fk = i / SEG;
          const aa = (p.rot ?? 0) - dir * i * 0.13;
          const nx = cx0 + Math.cos(aa) * rad * (1 + fk * 0.06);
          const ny = cy0 + Math.sin(aa) * rad * (1 + fk * 0.06);
          g.strokeStyle = withA(p.color, 0.8 * (1 - fk));
          g.lineWidth = rr * (2.4 * (1 - fk) + 0.25);
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(nx, ny);
          g.stroke();
          px = nx;
          py = ny;
        }
        g.fillStyle = "rgba(255,255,255,.9)";
        g.beginPath();
        g.arc(p.x, p.y, rr * 0.8, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else if (p.kind === "plume") {
        // a lump of smoke with volume: lit on one side by the effect's light, dark on the other, two lobes
        const R = Math.max(2, p.size);
        const sd = p.seed ?? 3;
        g.save();
        g.translate(p.x, p.y);
        for (let lobe = 0; lobe < 2; lobe++) {
          const ox = lobe === 0 ? 0 : (hsh(sd) - 0.5) * R * 0.9;
          const oy = lobe === 0 ? 0 : (hsh(sd + 3) - 0.6) * R * 0.5;
          const rr = lobe === 0 ? R : R * 0.7;
          const gr = g.createRadialGradient(ox - rr * 0.35, oy - rr * 0.4, rr * 0.08, ox, oy, rr);
          gr.addColorStop(0, withA(p.edge ?? p.color, 0.8));
          gr.addColorStop(0.5, withA(p.color, 0.72));
          gr.addColorStop(1, withA(p.color, 0));
          g.fillStyle = gr;
          g.beginPath();
          g.arc(ox, oy, rr, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      } else if (p.kind === "pillar") {
        // a soft column that shoots up out of the floor, bright at its foot and thin at the top, with a hot line down its middle
        const W = Math.max(1, p.size) * (0.35 + 0.65 * a);
        const Hh = (p.weight ?? 120) * Math.min(1, (1 - a) * 7 + 0.15);
        g.save();
        g.translate(p.x, p.y);
        g.globalCompositeOperation = "lighter";
        const pg = g.createLinearGradient(0, 0, 0, -Hh);
        pg.addColorStop(0, withA(p.color, 0.8));
        pg.addColorStop(0.55, withA(p.color, 0.32));
        pg.addColorStop(1, withA(p.color, 0));
        g.fillStyle = pg;
        g.beginPath();
        g.moveTo(-W, 0);
        g.lineTo(-W * 0.5, -Hh);
        g.lineTo(W * 0.5, -Hh);
        g.lineTo(W, 0);
        g.closePath();
        g.fill();
        const hg = g.createLinearGradient(0, 0, 0, -Hh);
        hg.addColorStop(0, withA(p.edge ?? "#ffffff", 0.9));
        hg.addColorStop(1, withA(p.edge ?? "#ffffff", 0));
        g.strokeStyle = hg;
        g.lineWidth = Math.max(1, W * 0.22);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -Hh);
        g.stroke();
        const bg = g.createRadialGradient(0, 0, 0, 0, 0, W * 1.7);
        bg.addColorStop(0, withA(p.edge ?? "#ffffff", 0.7));
        bg.addColorStop(1, withA(p.color, 0));
        g.fillStyle = bg;
        g.beginPath();
        g.ellipse(0, 0, W * 1.7, W * 0.6, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else if (p.kind === "orbit") {
        // a light on a circle: a short bright tail behind it and a soft glow round it
        const rr = Math.max(0.8, p.size * (0.5 + a * 0.5));
        const dir = (p.vr ?? 1) < 0 ? -1 : 1;
        const back = (p.rot ?? 0) - dir * 0.4;
        const bx = (p.x2 ?? p.x) + Math.cos(back) * (p.weight ?? 0);
        const by = (p.y2 ?? p.y) + Math.sin(back) * (p.weight ?? 0);
        g.save();
        g.globalCompositeOperation = "lighter";
        g.lineCap = "round";
        g.strokeStyle = withA(p.color, 0.5);
        g.lineWidth = rr * 1.3;
        g.beginPath();
        g.moveTo(bx, by);
        g.lineTo(p.x, p.y);
        g.stroke();
        const og = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr * 2.6);
        og.addColorStop(0, "rgba(255,255,255,.95)");
        og.addColorStop(0.3, withA(p.color, 0.8));
        og.addColorStop(1, withA(p.color, 0));
        g.fillStyle = og;
        g.beginPath();
        g.arc(p.x, p.y, rr * 2.6, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else if (p.kind === "dome") {
        // a hemisphere of energy: clear in the middle, brighter towards its rim, a bright line along the edge
        const R = Math.max(1, p.size);
        const H = R * 0.85;
        g.save();
        g.translate(p.x, p.y);
        g.globalCompositeOperation = "lighter";
        const dg = g.createRadialGradient(0, -H * 0.2, R * 0.2, 0, -H * 0.2, R * 1.05);
        dg.addColorStop(0, withA(p.color, 0));
        dg.addColorStop(0.65, withA(p.color, 0.2));
        dg.addColorStop(1, withA(p.color, 0.6));
        g.fillStyle = dg;
        g.beginPath();
        g.ellipse(0, 0, R, H, 0, Math.PI, Math.PI * 2);
        g.closePath();
        g.fill();
        g.strokeStyle = withA(p.edge ?? p.color, 0.95);
        g.lineWidth = 1 + 2 * a;
        g.beginPath();
        g.ellipse(0, 0, R, H, 0, Math.PI, Math.PI * 2);
        g.stroke();
        g.lineWidth = 1;
        g.strokeStyle = withA(p.edge ?? p.color, 0.5);
        g.beginPath();
        g.ellipse(0, 0, R, R * 0.2, 0, 0, Math.PI * 2);
        g.stroke();
        // a pale highlight sliding over the glass
        g.strokeStyle = "rgba(255,255,255,.55)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(-R * 0.1, 0, R * 0.78, H * 0.78, 0, Math.PI * 1.12, Math.PI * 1.38);
        g.stroke();
        g.restore();
      } else if (p.kind === "splat") {
        // a textured impact burst: a spiky splash filled with the surface of the move's element, with a white-hot core
        const k = 1 - a;
        const R0 = p.size * (0.4 + Math.min(1, k * 5) * 0.6);
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot ?? 0);
        const NS = 11;
        const sd = p.seed ?? 3;
        g.beginPath();
        for (let i = 0; i < NS * 2; i++) {
          const rr = i % 2 ? R0 * (0.5 + hsh(sd + i) * 0.12) : R0 * (0.85 + hsh(sd * 2 + i) * 0.35);
          const an = (i / (NS * 2)) * Math.PI * 2;
          g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
        }
        g.closePath();
        g.fillStyle = texPat(g, typeTex(p.edge ?? "Normal"), this.t * 60, this.t * 30, 0.7, p.rot ?? 0);
        g.fill();
        g.lineJoin = "round";
        g.strokeStyle = withA(p.color, 0.9);
        g.lineWidth = 2.5 * a + 0.5;
        g.stroke();
        g.globalCompositeOperation = "lighter";
        const cg = g.createRadialGradient(0, 0, 0, 0, 0, R0 * 0.8);
        cg.addColorStop(0, "rgba(255,255,255,.95)");
        cg.addColorStop(0.45, withA(p.color, 0.55));
        cg.addColorStop(1, withA(p.color, 0));
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, 0, R0 * 0.8, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else if (p.kind === "cross") {
        // two crossing slashes that flash in and thin out (X-Scissor)
        const k = 1 - a;
        const L = p.size * (0.5 + Math.min(1, k * 4) * 0.5);
        // a soft glow under the blades, a halo around them, and bright tips
        g.save();
        g.globalCompositeOperation = "lighter";
        const gl = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, L);
        gl.addColorStop(0, "rgba(255,255,255,.55)");
        gl.addColorStop(0.35, p.color + "88");
        gl.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gl;
        g.beginPath();
        g.arc(p.x, p.y, L, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = p.color;
        g.lineCap = "round";
        g.globalAlpha = a * 0.5;
        for (const sg of [1, -1]) {
          g.lineWidth = 26 * a + 4;
          g.beginPath();
          g.moveTo(p.x - L * 0.7, p.y - L * 0.7 * sg);
          g.lineTo(p.x + L * 0.7, p.y + L * 0.7 * sg);
          g.stroke();
        }
        g.globalAlpha = a;
        g.fillStyle = "#ffffff";
        for (const sx of [-1, 1]) for (const sg of [1, -1]) {
          const tx = p.x + sx * L * 0.7, ty = p.y + sx * sg * L * 0.7;
          g.beginPath();
          g.arc(tx, ty, 3 + 5 * a, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        g.strokeStyle = p.color;
        g.lineCap = "round";
        for (const sg of [1, -1]) {
          g.lineWidth = 9 * a + 2;
          g.beginPath();
          g.moveTo(p.x - L * 0.7, p.y - L * 0.7 * sg);
          g.lineTo(p.x + L * 0.7, p.y + L * 0.7 * sg);
          g.stroke();
        }
        g.strokeStyle = "#ffffff";
        for (const sg of [1, -1]) {
          g.lineWidth = 3 * a + 1;
          g.beginPath();
          g.moveTo(p.x - L * 0.7, p.y - L * 0.7 * sg);
          g.lineTo(p.x + L * 0.7, p.y + L * 0.7 * sg);
          g.stroke();
        }
        g.lineCap = "butt";
      } else if (p.kind === "streak") {
        // a glowing streak: soft halo, coloured body, white-hot core
        const sp2 = Math.hypot(p.vx, p.vy) || 1;
        const tl = Math.max(9, sp2 * 0.05);
        const tx = p.x - (p.vx / sp2) * tl, ty = p.y - (p.vy / sp2) * tl;
        const w0 = Math.max(2.2, Math.min(p.size, 14) * 0.5);
        g.save();
        g.lineCap = "round";
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = a * 0.4;
        g.strokeStyle = p.color; g.lineWidth = w0 * 2.6;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(tx, ty); g.stroke();
        g.globalAlpha = a;
        g.lineWidth = w0;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(tx, ty); g.stroke();
        g.strokeStyle = "#ffffff"; g.lineWidth = Math.max(1, w0 * 0.4);
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - (p.vx / sp2) * tl * 0.55, p.y - (p.vy / sp2) * tl * 0.55); g.stroke();
        g.restore();
      } else if (p.kind === "ring") {
        // a shockwave band: soft edges, a coloured body and a bright core instead of a thin line
        const R1 = Math.max(2, p.size), w1 = 4 + 9 * a;
        g.save();
        g.globalCompositeOperation = "lighter";
        const rg = g.createRadialGradient(p.x, p.y, Math.max(0, R1 - w1), p.x, p.y, R1 + w1);
        rg.addColorStop(0, withA(p.color, 0));
        rg.addColorStop(0.35, withA(p.color, 0.6));
        rg.addColorStop(0.55, "rgba(255,255,255,.85)");
        rg.addColorStop(0.72, withA(p.color, 0.65));
        rg.addColorStop(1, withA(p.color, 0));
        g.fillStyle = rg;
        g.beginPath();
        g.arc(p.x, p.y, R1 + w1, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else if (p.kind === "gring") {
        // a shockwave running out along the floor (flattened, with a bright inner edge)
        const R = Math.max(2, p.size);
        g.save();
        g.translate(p.x, p.y);
        g.scale(1, 0.42);
        const w2 = 6 + 12 * a;
        g.globalCompositeOperation = "lighter";
        const rg2 = g.createRadialGradient(0, 0, Math.max(0, R - w2), 0, 0, R + w2);
        rg2.addColorStop(0, withA(p.color, 0));
        rg2.addColorStop(0.4, withA(p.color, 0.65));
        rg2.addColorStop(0.58, "rgba(255,255,255,.8)");
        rg2.addColorStop(0.75, withA(p.color, 0.55));
        rg2.addColorStop(1, withA(p.color, 0));
        g.fillStyle = rg2;
        g.beginPath();
        g.arc(0, 0, R + w2, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else if (p.kind === "glow") {
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(2, p.size));
        gr.addColorStop(0, "rgba(255,255,255,.9)");
        gr.addColorStop(0.35, p.color);
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.globalCompositeOperation = "lighter";
        g.fillStyle = gr;
        g.beginPath();
        g.arc(p.x, p.y, Math.max(2, p.size), 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = "source-over";
      } else if (p.kind === "smoke") {
        // a lumpy textured cloud that turns slowly as it drifts and thins out
        const cs = Math.max(2, p.size) * 1.15;
        g.globalAlpha = Math.min(1, a * 1.1) * 0.7;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(hsh(p.max * 977 + p.size) * 6 + (1 - a) * 0.8);
        g.drawImage(cloudSprite(p.color), -cs, -cs, cs * 2, cs * 2);
        g.restore();
      } else if (p.kind === "puff") {
        blob(g, p.x, p.y, Math.max(1, p.size), p.seed ?? 1, p.color, p.edge ?? "#000");
      } else if (p.kind === "plank") {
        p.rot = (p.rot ?? 0) + (p.vr ?? 0) * dt;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        // a chunk: an uneven shape with a rough surface, a lit edge and a dark underside
        const ps = Math.max(2, p.size);
        const sd2 = p.max * 977;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const an = (i / 6) * Math.PI * 2, rr = ps * (0.85 + hsh(sd2 + i) * 0.55);
          g.lineTo(Math.cos(an) * rr * 1.25, Math.sin(an) * rr * 0.9);
        }
        g.closePath();
        g.fillStyle = texPat(g, "rock", 0, 0, 0.5, 0);
        g.fill();
        g.globalAlpha = a * 0.55;
        g.fillStyle = p.color;
        g.fill();
        g.globalAlpha = a;
        g.strokeStyle = "rgba(0,0,0,.55)";
        g.lineWidth = 1.3;
        g.lineJoin = "round";
        g.stroke();
        g.strokeStyle = "rgba(255,255,255,.35)";
        g.beginPath();
        g.moveTo(-ps * 0.9, -ps * 0.3); g.lineTo(-ps * 0.2, -ps * 0.8); g.lineTo(ps * 0.7, -ps * 0.55);
        g.stroke();
        g.restore();
      } else if (p.kind === "crack" && p.x2 !== undefined && p.y2 !== undefined) {
        if (!p.baked) { p.baked = true; this.scars.crack(p.x, p.y, p.x2, p.y2, (p.seed ?? 1) * 7.7 + p.x, 1.2, 1); }
        const n = 7;
        const len = Math.hypot(p.x2 - p.x, p.y2 - p.y);
        const nx = -(p.y2 - p.y) / (len || 1);
        const ny = (p.x2 - p.x) / (len || 1);
        // a molten fissure: a dark gash with a glowing orange-yellow seam and a side branch that cools as it fades
        const heat = p.edge === "hot" ? Math.min(1, p.life / (p.max * 0.8)) : 0;
        const grow2 = Math.min(1, (p.max - p.life) * 8);
        const pts: [number, number][] = [[p.x, p.y]];
        for (let i = 1; i <= n; i++) {
          const k = i / n;
          const off = (((p.seed ?? 1) * (i * 9301 + 49297)) % 233) / 233 - 0.5;
          pts.push([p.x + (p.x2 - p.x) * k * grow2 + nx * off * 26, p.y + (p.y2 - p.y) * k * grow2 + ny * off * 26]);
        }
        const path = () => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); };
        g.lineCap = "round"; g.lineJoin = "round";
        // a gash that is wide where it starts and thins to nothing, with a rough lip of broken ground and a hot seam inside
        const ws = pts.map((_, i) => (1 - i / n) * 8 + 2.2);
        g.fillStyle = "#0d0704";
        g.beginPath();
        pts.forEach((q, i) => { const px = q[0] + nx * ws[i]!, py = q[1] + ny * ws[i]!; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
        for (let i = n; i >= 0; i--) g.lineTo(pts[i]![0] - nx * ws[i]!, pts[i]![1] - ny * ws[i]!);
        g.closePath();
        g.fill();
        g.strokeStyle = texPat(g, "rock", p.x, p.y, 0.6, 0); g.lineWidth = 5; g.stroke();
        g.strokeStyle = "rgba(255,238,205,.4)"; g.lineWidth = 1.6; g.stroke();
        g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 1.3; g.stroke();
        g.save();
        g.globalCompositeOperation = "lighter";
        g.strokeStyle = `rgba(255,110,20,${0.1 * heat})`; g.lineWidth = 12; path(); g.stroke();
        g.strokeStyle = `rgba(255,130,30,${0.3 * heat})`; g.lineWidth = 6; path(); g.stroke();
        g.strokeStyle = `rgba(255,220,120,${0.55 * heat})`; g.lineWidth = 2.2; path(); g.stroke();
        const m = pts[Math.min(3, pts.length - 1)]!;
        g.strokeStyle = `rgba(255,150,40,${0.12 + heat * 0.3})`; g.lineWidth = 3;
        g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(m[0] + nx * 26 * grow2 + (p.x2 - p.x) * 0.1, m[1] + ny * 26 * grow2 + (p.y2 - p.y) * 0.1); g.stroke();
        g.restore();
      } else if (p.kind === "bolt" && p.x2 !== undefined && p.y2 !== undefined) {
        drawLightning(g, p.x, p.y, p.x2, p.y2, p.color, a, (p.seed ?? 1) + Math.floor(this.t * 22), 5);
      } else if (p.kind === "shard") {
        // a crystal splinter
        p.rot = (p.rot ?? 0) + (p.vr ?? 0) * dt;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        // a faceted splinter: one lit face, one shaded face
        const hs = p.size;
        g.fillStyle = p.color;
        g.beginPath(); g.moveTo(0, -hs * 1.8); g.lineTo(hs * 0.8, 0); g.lineTo(0, hs * 1.8); g.lineTo(-hs * 0.8, 0); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,255,.55)";
        g.beginPath(); g.moveTo(0, -hs * 1.8); g.lineTo(-hs * 0.8, 0); g.lineTo(0, hs * 1.8); g.lineTo(-hs * 0.1, 0); g.closePath(); g.fill();
        g.fillStyle = "rgba(0,0,0,.28)";
        g.beginPath(); g.moveTo(0, -hs * 1.8); g.lineTo(hs * 0.8, 0); g.lineTo(0, hs * 1.8); g.lineTo(hs * 0.1, 0); g.closePath(); g.fill();
        g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, -hs * 1.8); g.lineTo(hs * 0.8, 0); g.lineTo(0, hs * 1.8); g.lineTo(-hs * 0.8, 0); g.closePath(); g.stroke();
        g.restore();
      } else if (p.kind === "arc") {
        // a curved blade of water
        p.rot = (p.rot ?? 0) + (p.vr ?? 0) * dt;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        // a crescent blade: a filled sweep fading toward its tips, not a thin line
        {
          const RA = p.size * 5;
          g.globalCompositeOperation = "lighter";
          const cg2 = g.createLinearGradient(-RA * 0.3, 0, RA, 0);
          cg2.addColorStop(0, withA(p.color, 0.1));
          cg2.addColorStop(0.7, p.color);
          cg2.addColorStop(1, "#ffffff");
          g.fillStyle = cg2;
          g.beginPath();
          g.arc(0, 0, RA, -0.75, 0.75);
          g.arc(-RA * 0.3, 0, RA * 0.92, 0.7, -0.7, true);
          g.closePath();
          g.fill();
          g.globalAlpha = a * 0.4;
          g.lineCap = "round"; g.lineWidth = p.size * 0.9; g.strokeStyle = p.color;
          g.beginPath(); g.arc(0, 0, RA, -0.75, 0.75); g.stroke();
        }
        g.restore();
      } else if (p.kind === "star") {
        p.rot = (p.rot ?? 0) + (p.vr ?? 0) * dt;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        {
          g.globalCompositeOperation = "lighter";
          const hg = g.createRadialGradient(0, 0, 0, 0, 0, p.size * 2.2);
          hg.addColorStop(0, withA(p.color, 0.6));
          hg.addColorStop(1, withA(p.color, 0));
          g.fillStyle = hg;
          g.beginPath(); g.arc(0, 0, p.size * 2.2, 0, Math.PI * 2); g.fill();
          g.globalCompositeOperation = "source-over";
          const sgr = g.createRadialGradient(0, 0, 0, 0, 0, p.size);
          sgr.addColorStop(0, "#ffffff");
          sgr.addColorStop(0.5, p.color);
          sgr.addColorStop(1, p.color);
          g.fillStyle = sgr;
          g.beginPath();
          for (let k = 0; k < 8; k++) {
            const rr = k % 2 ? p.size * 0.35 : p.size;
            const aa = (k / 8) * Math.PI * 2;
            g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
          }
          g.closePath();
          g.fill();
        }
        g.restore();
      } else if (p.kind === "spark") {
        // a glowing point with a short streak behind it
        g.globalCompositeOperation = "lighter";
        const sp = Math.hypot(p.vx, p.vy) || 1;
        g.strokeStyle = p.color; g.lineWidth = Math.max(1, p.size * 0.9); g.lineCap = "round";
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - (p.vx / sp) * p.size * 3.2, p.y - (p.vy / sp) * p.size * 3.2); g.stroke();
        const sg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.4);
        sg.addColorStop(0, "#ffffff"); sg.addColorStop(0.4, p.color); sg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = sg; g.beginPath(); g.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2); g.fill();
        g.globalCompositeOperation = "source-over";
      } else if (p.kind === "flame") {
        // a little tongue of fire: bright core, coloured body, flickering as it rises and shrinks
        g.globalCompositeOperation = "lighter";
        const k = Math.max(0, p.life / p.max), sz = p.size * (0.4 + k * 0.8);
        for (const [sc, cc] of [[1, p.color], [0.6, "#ffd24d"], [0.3, "#ffffff"]] as const) {
          g.fillStyle = cc; g.globalAlpha = a * 0.85;
          g.beginPath(); g.moveTo(p.x, p.y - sz * 1.8 * sc);
          g.quadraticCurveTo(p.x + sz * 0.9 * sc + Math.sin(this.t * 30 + (p.seed ?? 0)) * 1.5, p.y, p.x, p.y + sz * 0.6 * sc);
          g.quadraticCurveTo(p.x - sz * 0.9 * sc, p.y, p.x, p.y - sz * 1.8 * sc); g.fill();
        }
        g.globalCompositeOperation = "source-over";
      } else if (p.kind === "leaf") {
        p.rot = (p.rot ?? 0) + (p.vr ?? 0) * dt;
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillStyle = p.color; g.strokeStyle = "rgba(20,70,20,.7)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(-p.size * 1.6, 0); g.quadraticCurveTo(0, -p.size * 1.1, p.size * 1.6, 0); g.quadraticCurveTo(0, p.size * 1.1, -p.size * 1.6, 0); g.fill(); g.stroke();
        g.strokeStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.moveTo(-p.size * 1.3, 0); g.lineTo(p.size * 1.3, 0); g.stroke();
        g.restore();
      } else if (p.kind === "bubble") {
        {
          const bg = g.createRadialGradient(p.x - p.size * 0.2, p.y - p.size * 0.2, p.size * 0.1, p.x, p.y, p.size);
          bg.addColorStop(0, "rgba(255,255,255,.12)");
          bg.addColorStop(0.75, withA(p.color, 0.25));
          bg.addColorStop(1, withA(p.color, 0.65));
          g.fillStyle = bg; g.strokeStyle = p.color; g.lineWidth = 1.6;
          g.beginPath(); g.arc(p.x, p.y, p.size, 0, Math.PI * 2); g.fill(); g.stroke();
        }
        g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); g.arc(p.x - p.size * 0.35, p.y - p.size * 0.35, Math.max(0.8, p.size * 0.22), 0, Math.PI * 2); g.fill();
      } else if (p.kind === "flake") {
        p.rot = (p.rot ?? 0) + (p.vr ?? 0) * dt;
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.strokeStyle = p.color; g.lineWidth = Math.max(1.8, p.size * 0.4); g.lineCap = "round";
        g.globalCompositeOperation = "lighter";
        { const fg = g.createRadialGradient(0, 0, 0, 0, 0, p.size * 1.6); fg.addColorStop(0, withA(p.color, 0.5)); fg.addColorStop(1, withA(p.color, 0)); g.fillStyle = fg; g.beginPath(); g.arc(0, 0, p.size * 1.6, 0, Math.PI * 2); g.fill(); }
        for (let k = 0; k < 3; k++) { const aa = (k / 3) * Math.PI; g.beginPath(); g.moveTo(Math.cos(aa) * p.size, Math.sin(aa) * p.size); g.lineTo(-Math.cos(aa) * p.size, -Math.sin(aa) * p.size); g.stroke(); }
        g.fillStyle = "#ffffff"; g.beginPath(); g.arc(0, 0, p.size * 0.32, 0, Math.PI * 2); g.fill();
        g.restore();
      } else if (p.kind === "text" && p.text) {
        const pop = Math.min(1, (p.max - p.life) * 9);
        const s = p.size * (0.6 + pop * 0.5 + (pop < 1 ? 0.35 * (1 - pop) : 0));
        g.font = `${p.weight ?? 800} ${s}px system-ui, sans-serif`;
        g.textAlign = "center";
        g.lineWidth = 4;
        g.strokeStyle = "rgba(0,0,0,.75)";
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
      }
      if (T) g.restore();
    }
    g.globalAlpha = 1;
    if (T) {
      const A = this.layer("ac");
      drawAmbient(A, S, this.t);
      A.globalAlpha = 1;
      this.blit(g, this.ac!, 4);
    } else drawAmbient(g, S, this.t);
    g.globalAlpha = 1;
    this.parts = this.parts.filter((p) => p.life > 0);
    const cap = Math.round(950 * (0.45 + 0.55 * this.q));
    if (this.parts.length > cap) this.parts.splice(0, this.parts.length - cap);
    g.restore();

    // screen tints (not shaken): the HUD-style layer keeps its 960x600 layout, centred on a wider screen
    const ox = (this.sw - SCR.W) / 2;
    g.save();
    g.setTransform(this.scale, 0, 0, this.scale, ox * this.scale, 0);
    this.drawField(g, S);
    if (this.v3 && !this.clean) this.drawCross(g);
    this.drawZ(g);
    if (this.perfectT > 0) {
      const a = Math.min(1, this.perfectT / 0.8);
      const gr = g.createRadialGradient(SCR.CX, SCR.CY, 140, SCR.CX, SCR.CY, 560);
      gr.addColorStop(0, "rgba(80,200,255,0)");
      gr.addColorStop(1, `rgba(60,170,255,${0.4 * a})`);
      g.fillStyle = gr;
      g.fillRect(-(this.sw - SCR.W) / 2, 0, this.sw, SCR.H);
    }
    if (this.nightT > 0) {
      const k = Math.min(1, this.nightT / 0.4, (1.7 - this.nightT) / 0.3 + 0.0001);
      const gr = g.createRadialGradient(SCR.CX, SCR.CY, 160, SCR.CX, SCR.CY, 620);
      gr.addColorStop(0, `rgba(10,4,30,${0.12 * k})`);
      gr.addColorStop(1, `rgba(10,4,30,${0.5 * k})`);
      g.fillStyle = gr;
      g.fillRect(-(this.sw - SCR.W) / 2, 0, this.sw, SCR.H);
    }
    if (this.tint) {
      this.tint.t -= this.dtr;
      if (this.tint.t <= 0) this.tint = null;
      else {
        const ta = Math.min(0.34, this.tint.t * 0.9);
        const tg = g.createRadialGradient(SCR.CX, SCR.CY, 80, SCR.CX, SCR.CY, 640);
        tg.addColorStop(0, "rgba(0,0,0,0)");
        tg.addColorStop(1, withA(this.tint.c, ta));
        g.fillStyle = tg;
        g.fillRect(-(this.sw - SCR.W) / 2, 0, this.sw, SCR.H);
      }
    }
    if (this.flashT > 0) {
      g.fillStyle = `rgba(255,255,255,${Math.min(0.4, this.flashT * 1.6)})`;
      g.fillRect(-(this.sw - SCR.W) / 2, 0, this.sw, SCR.H);
    }
    // the player is in danger: the edges glow red
    if (!this.clean && you && you.alive && you.hp < you.maxHp * 0.25) {
      const pulse = 0.5 + Math.sin(this.t * 6) * 0.5;
      const gr = g.createRadialGradient(SCR.CX, SCR.CY, 260, SCR.CX, SCR.CY, 580);
      gr.addColorStop(0, "rgba(255,40,40,0)");
      gr.addColorStop(1, `rgba(255,40,40,${0.18 + pulse * 0.16})`);
      g.fillStyle = gr;
      g.fillRect(-(this.sw - SCR.W) / 2, 0, this.sw, SCR.H);
    }
    // short notices sit in a small tag near the top, out of the way of the fight
    let ty = SCR.H * 0.125;
    if (this.ultBanner && !this.clean) {
      const u = this.ultBanner;
      this.toastTag(g, u.sub, "ULTIMATE", u.color, 1.7 - u.t, u.t, ty);
      ty += 46;
    }
    if (this.banner && !this.clean) {
      this.toastTag(g, this.banner.text, "", this.banner.color, 1.6 - this.banner.t, this.banner.t, ty);
    }
    g.restore();
  }

  /** The effects of the special moves that come with Mega Evolution, Dynamax / Gigantamax and Terastallization. */
  private specialCast(e: Extract<Ev, { t: "cast" }>) {
    const c = col(e.type);
    if (e.mv.startsWith("megaburst:")) {
      // every Mega form's special move has its own look (colours and style from its table entry; forms without one go by their type)
      const mm = MEGA_MOVES[e.mv.slice(10)];
      const style = mm?.style ?? STYLE_OF_TYPE[e.type] ?? "cosmic";
      playMegaLook(style, {
        P: (p) => this.parts.push({ vx: 0, vy: 0, g: 0, grow: 0, max: (p.life as number) ?? 0.5, ...p } as Parti),
        ring: (x, y, c, r, l) => this.ring(x, y, c, r, l),
        later: (t, fn) => this.later.push({ t, fn }),
        shake: (a, t) => { this.shake = Math.max(this.shake, a); this.shakeT = Math.max(this.shakeT, t); },
        flash: (t) => { this.flashT = Math.max(this.flashT, t); },
      }, e.x, e.y, mm?.c1 ?? c, mm?.c2 ?? "#ffffff", 230);
    } else if (e.mv === "megaburst") {
      this.ring(e.x, e.y, "#ffffff", 250, 0.45);
      this.ring(e.x, e.y, c, 200, 0.7);
      this.ring(e.x, e.y, "#ff9be6", 150, 0.9);
      this.parts.push({ kind: "glow", x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.5, max: 0.5, size: 40, grow: 360, color: c });
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        this.parts.push({ kind: "streak", x: e.x, y: e.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, g: 0, life: 0.45, max: 0.45, size: 8, grow: 0, color: i % 2 ? "#ffffff" : c });
      }
      // a double spiral of sparks turning outward
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 4;
        const sp = 90 + i * 8;
        this.parts.push({ kind: "star", x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, life: 0.8, max: 0.8, size: 5, grow: 0, color: i % 2 ? "#ff9be6" : "#7fe3ff", rot: 0, vr: 6 });
      }
      this.shake = Math.max(this.shake, 9);
      this.shakeT = Math.max(this.shakeT, 0.3);
      this.flashT = Math.max(this.flashT, 0.12);
    } else if (e.mv === "maxstrike" || e.mv?.startsWith("gmax")) {
      const g = e.mv !== "maxstrike";
      const reach = 400;
      const dx = e.tx - e.x;
      const dy = e.ty - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const k = d > reach ? reach / d : 1;
      const x = e.x + dx * k;
      const y = e.y + dy * k;
      // a giant bolt of its type drops onto the target
      for (let i = 0; i < 20; i++) this.parts.push({ kind: "streak", x: x + rnd(-40, 40), y: y - 520 - rnd(0, 120), vx: 0, vy: 1500, g: 0, life: 0.34, max: 0.34, size: rnd(10, 18), grow: 0, color: i % 2 ? "#ffffff" : c });
      this.later.push({
        t: 0.34,
        fn: () => {
          this.ring(x, y, "#ffffff", 240, 0.5);
          this.ring(x, y, c, 190, 0.8);
          this.parts.push({ kind: "glow", x, y, vx: 0, vy: 0, g: 0, life: 0.6, max: 0.6, size: 50, grow: 330, color: c });
          for (let i = 0; i < 26; i++) this.parts.push({ kind: "dot", x: x + rnd(-30, 30), y, vx: rnd(-130, 130), vy: rnd(-520, -200), g: 700, life: rnd(0.5, 0.9), max: 0.9, size: rnd(3, 7), grow: 0, color: i % 3 ? c : "#ffffff" });
          for (let i = 0; i < 8; i++) this.parts.push({ kind: "plank", x, y, vx: rnd(-240, 240), vy: rnd(-420, -160), g: 900, life: 0.8, max: 0.8, size: rnd(4, 8), grow: 0, color: "#6b5b4a", rot: rnd(0, 6), vr: rnd(-12, 12) });
          if (g) for (let i = 0; i < 14; i++) this.parts.push({ kind: "star", x, y, vx: rnd(-320, 320), vy: rnd(-420, -80), g: 300, life: 1, max: 1, size: rnd(6, 11), grow: 0, color: i % 2 ? "#ff4d73" : "#ffd54a", rot: 0, vr: 5 });
          this.shake = Math.max(this.shake, 14);
          this.shakeT = Math.max(this.shakeT, 0.45);
          this.flashT = Math.max(this.flashT, 0.15);
        },
      });
    } else if (e.mv === "terablast") {
      this.ring(e.x, e.y, c, 120, 0.4);
      for (let i = 0; i < 18; i++) {
        const a = e.dir + rnd(-0.35, 0.35);
        const v = rnd(300, 760);
        this.parts.push({ kind: "shard", x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, life: rnd(0.4, 0.8), max: 0.8, size: rnd(3, 6), grow: 0, color: i % 3 ? c : "#ffffff", rot: rnd(0, 6), vr: rnd(-10, 10) });
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.parts.push({ kind: "shard", x: e.x, y: e.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, g: 0, life: 0.5, max: 0.5, size: 5, grow: 0, color: "#ffffff", rot: a, vr: 8 });
      }
    }
  }

  /** What each type of Z-Move does to a target when it lands. */
  private zImpact(x: number, y: number, type: string) {
    const c = col(type);
    const P = (o: Partial<Parti> & Pick<Parti, "kind" | "color">) => this.parts.push({ x, y, vx: 0, vy: 0, g: 0, life: 0.7, max: 0.7, size: 5, grow: 0, ...o });
    switch (type) {
      case "Fire":
        for (let i = 0; i < 14; i++) P({ kind: "puff", vx: rnd(-60, 60), vy: rnd(-180, -60), g: -80, size: rnd(8, 14), grow: 10, color: i % 2 ? "#ffb02e" : "#ff5a1a", edge: "#7a2a0a", seed: i + 3 });
        break;
      case "Water":
        for (let i = 0; i < 26; i++) P({ kind: "dot", vx: rnd(-180, 180), vy: rnd(-520, -200), g: 900, color: i % 2 ? "#bfe9ff" : "#3da0ff", size: rnd(2, 5) });
        break;
      case "Electric":
        for (let i = 0; i < 4; i++) P({ kind: "bolt", x: x + rnd(-60, 60), y: y - 260, x2: x + rnd(-14, 14), y2: y, color: "#ffe14d", life: 0.45, max: 0.45, seed: i * 7 + 2 });
        break;
      case "Grass":
        for (let i = 0; i < 24; i++) P({ kind: "dot", vx: rnd(-200, 200), vy: rnd(-300, -60), g: 300, color: i % 2 ? "#6bd45a" : "#c9f08a", size: rnd(3, 6) });
        break;
      case "Ice":
        for (let i = 0; i < 16; i++) P({ kind: "shard", vx: rnd(-260, 260), vy: rnd(-380, -80), g: 520, color: i % 2 ? "#bfefff" : "#ffffff", size: rnd(3, 6), rot: rnd(0, 6), vr: rnd(-10, 10), life: 0.9, max: 0.9 });
        break;
      case "Fighting":
        for (let i = 0; i < 10; i++) P({ kind: "star", vx: rnd(-300, 300), vy: rnd(-300, 300), color: i % 2 ? "#ffd54a" : "#ff5a3c", size: rnd(6, 12), rot: 0, vr: 6 });
        break;
      case "Poison":
        for (let i = 0; i < 10; i++) P({ kind: "smoke", vx: rnd(-40, 40), vy: rnd(-120, -40), color: i % 2 ? "#a24be0" : "#6bd45a", size: rnd(8, 14), grow: 18, life: 1, max: 1 });
        break;
      case "Ground":
        for (let i = 0; i < 6; i++) P({ kind: "crack", x2: x + rnd(-90, 90), y2: y + rnd(-60, 60), color: "#d9b98a", seed: i + 1, life: 0.9, max: 0.9 });
        for (let i = 0; i < 10; i++) P({ kind: "plank", vx: rnd(-200, 200), vy: rnd(-420, -140), g: 900, color: "#7a5a38", size: rnd(4, 8), rot: 0, vr: rnd(-10, 10) });
        break;
      case "Flying":
        for (let i = 0; i < 12; i++) P({ kind: "streak", vx: rnd(-80, 80), vy: rnd(-600, -300), color: "#eaf6ff", size: 8, life: 0.4, max: 0.4 });
        break;
      case "Psychic":
        for (let i = 0; i < 3; i++) this.ring(x, y, i % 2 ? "#ff7ad9" : "#c9a0ff", 140 + i * 70, 0.6 + i * 0.2);
        break;
      case "Bug":
        for (let i = 0; i < 5; i++) P({ kind: "crack", x2: x + rnd(-100, 100), y2: y + rnd(-100, 100), color: "#b8e04a", seed: i + 2, life: 0.8, max: 0.8 });
        break;
      case "Rock":
        for (let i = 0; i < 12; i++) P({ kind: "plank", vx: rnd(-260, 260), vy: rnd(-460, -160), g: 1000, color: i % 2 ? "#9b8a6a" : "#6b5b4a", size: rnd(4, 9), rot: 0, vr: rnd(-12, 12) });
        break;
      case "Ghost":
        for (let i = 0; i < 10; i++) P({ kind: "smoke", vx: rnd(-50, 50), vy: rnd(-160, -50), color: i % 2 ? "#6b3fa0" : "#c9a0ff", size: rnd(8, 13), grow: 22, life: 1, max: 1 });
        break;
      case "Dragon":
        this.ring(x, y, "#7b5cff", 260, 0.8);
        for (let i = 0; i < 14; i++) P({ kind: "streak", vx: Math.cos(i) * 520, vy: Math.sin(i) * 520, color: i % 2 ? "#7b5cff" : "#4aa8ff", size: 9, life: 0.5, max: 0.5 });
        break;
      case "Dark":
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * 6.28;
          P({ kind: "smoke", x: x + Math.cos(a) * 90, y: y + Math.sin(a) * 90, vx: -Math.cos(a) * 160, vy: -Math.sin(a) * 160, color: i % 2 ? "#2a1a45" : "#8a5be0", size: 10, grow: -4, life: 0.6, max: 0.6 });
        }
        break;
      case "Steel":
        for (let i = 0; i < 16; i++) P({ kind: "shard", vx: rnd(-420, 420), vy: rnd(-420, 120), g: 600, color: i % 2 ? "#c8d4e0" : "#ffe9a0", size: rnd(2, 5), rot: rnd(0, 6), vr: rnd(-14, 14) });
        break;
      case "Fairy":
        for (let i = 0; i < 14; i++) P({ kind: "star", vx: rnd(-240, 240), vy: rnd(-300, -40), g: 200, color: ["#ffc2e6", "#ffffff", "#ffe27a"][i % 3]!, size: rnd(5, 10), rot: 0, vr: 4, life: 1, max: 1 });
        break;
      default:
        break;
    }
  }

  /** A small rounded tag with a coloured edge: a title, and a smaller line above it when there is one. */
  private toastTag(g: CanvasRenderingContext2D, title: string, label: string, color: string, age: number, left: number, y: number) {
    const inK = Math.min(1, age * 6);
    const outK = Math.min(1, left * 3);
    g.save();
    g.globalAlpha = Math.max(0, Math.min(inK, outK));
    g.font = "800 19px system-ui, sans-serif";
    const tw = g.measureText(title).width;
    g.font = "800 10px system-ui, sans-serif";
    const lw = label ? g.measureText(label).width : 0;
    const w = Math.max(tw, lw) + 34;
    const h = label ? 40 : 30;
    const x = SCR.CX - w / 2;
    const yy = y - (1 - inK) * 14;
    g.fillStyle = "rgba(6,10,22,.66)";
    g.beginPath();
    g.roundRect(x, yy, w, h, 10);
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, yy, 5, h, [10, 0, 0, 10]);
    g.fill();
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (label) {
      g.font = "800 10px system-ui, sans-serif";
      g.fillStyle = "rgba(255,255,255,.7)";
      g.fillText(label.split("").join(" "), SCR.CX + 2, yy + 11);
    }
    g.font = "800 19px system-ui, sans-serif";
    g.fillStyle = color;
    g.fillText(title, SCR.CX + 2, yy + (label ? 28 : h / 2 + 1));
    g.restore();
  }

  /* ---------------------------------------------------------------- the parts */

  private drawItems(g: CanvasRenderingContext2D, S: State) {
    for (const it of S.items) {
      const d = ITEMS[it.kind];
      const bob = Math.sin(this.t * 4 + it.id) * 3;
      const fade = it.life < 3 ? (Math.sin(this.t * 14) > 0 ? 1 : 0.3) : 1;
      g.save();
      g.globalAlpha = fade;
      g.fillStyle = "rgba(0,0,0,.35)";
      g.beginPath();
      g.ellipse(it.x, it.y + 14, 13, 5, 0, 0, Math.PI * 2);
      g.fill();
      if (this.pxItem(it.kind)) {
        g.restore();
        continue; // the pixel-art pickup is drawn with the other things
      }
      g.globalCompositeOperation = "lighter";
      const gr = g.createRadialGradient(it.x, it.y + bob, 0, it.x, it.y + bob, 34);
      gr.addColorStop(0, d.color);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.globalAlpha = fade * 0.55;
      g.beginPath();
      g.arc(it.x, it.y + bob, 34, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = fade;
      g.fillStyle = "#101826";
      g.strokeStyle = d.color;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(it.x, it.y + bob, 15, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = d.color;
      g.font = "900 17px system-ui";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(d.icon, it.x, it.y + bob + 1);
      g.restore();
    }
  }

  /** The Z-Move cinematic: the screen darkens, light rays turn from the caster, and the move's name sweeps in. */
  /** A small aiming mark in the middle of the screen for the player views (moves fire where the camera looks / at the nearest foe). */
  private drawCross(g: CanvasRenderingContext2D) {
    const x = SCR.CX;
    const y = this.view === "first" ? SCR.CY - 18 : SCR.CY - 30;
    g.save();
    g.lineCap = "round";
    for (const [col, w] of [["rgba(0,0,0,.45)", 4], ["rgba(255,255,255,.85)", 2]] as const) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.arc(x, y, 9, 0, Math.PI * 2);
      g.moveTo(x - 17, y); g.lineTo(x - 12, y);
      g.moveTo(x + 12, y); g.lineTo(x + 17, y);
      g.moveTo(x, y - 17); g.lineTo(x, y - 12);
      g.moveTo(x, y + 12); g.lineTo(x, y + 17);
      g.stroke();
    }
    g.restore();
  }
  private drawZ(g: CanvasRenderingContext2D) {
    const z = this.z;
    if (!z) return;
    const c = col(z.type);
    const T = 1.2;
    const p = Math.min(1, z.t / T);
    const inA = Math.min(1, z.t / 0.25);
    const outA = z.t > T ? Math.max(0, 1 - (z.t - T) / 0.2) : 1;
    const a = inA * outA;
    const at = this.toCanvas(z.x, z.y);
    g.save();
    g.fillStyle = `rgba(0,0,8,${0.72 * a})`;
    g.fillRect(-(this.sw - SCR.W) / 2, 0, this.sw, SCR.H);
    g.restore();
    // each type has its own show; Normal keeps the turning rays
    g.save();
    setZSky(this.v3);
    if (!drawZScene(g, z.type, z.t, p, a, at)) {
    g.translate(at.x, at.y);
    g.rotate(z.t * 1.4);
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 18; i++) {
      g.rotate((Math.PI * 2) / 18);
      const gr = g.createLinearGradient(0, 0, 900, 0);
      gr.addColorStop(0, "#ffffff");
      gr.addColorStop(0.15, c);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.globalAlpha = a * (i % 2 ? 0.35 : 0.18);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(900, -26 - p * 30);
      g.lineTo(900, 26 + p * 30);
      g.closePath();
      g.fill();
    }
    }
    g.restore();
    // a growing glow and pose rings around the caster
    g.save();
    g.globalCompositeOperation = "lighter";
    const rad = 40 + p * 150;
    const gl = g.createRadialGradient(at.x, at.y, 0, at.x, at.y, rad);
    gl.addColorStop(0, "#ffffff");
    gl.addColorStop(0.4, c);
    gl.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gl;
    g.globalAlpha = a * 0.9;
    g.beginPath();
    g.arc(at.x, at.y, rad, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // letterbox bars and the name
    const bar = 70 * Math.min(1, z.t / 0.2) * outA;
    g.fillStyle = "#000";
    g.fillRect(0, 0, SCR.W, bar);
    g.fillRect(0, SCR.H - bar, SCR.W, bar);
    // the name sits in the top bar, so the middle stays clear for the show
    const slide = (1 - Math.min(1, z.t / 0.35)) * 300;
    g.save();
    g.globalAlpha = a;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "800 12px system-ui, sans-serif";
    g.fillStyle = "#ffd54a";
    g.fillText("Z - M O V E", SCR.CX - slide, bar * 0.28);
    g.font = "italic 900 26px system-ui, sans-serif";
    g.lineWidth = 5;
    g.strokeStyle = "rgba(0,0,0,.8)";
    g.strokeText(z.name, SCR.CX + slide, bar * 0.66);
    g.fillStyle = "#fff";
    g.fillText(z.name, SCR.CX + slide, bar * 0.66);
    g.restore();
  }

  /** Weather over the whole screen: a tint and a few things falling or drifting. */
  private drawField(g: CanvasRenderingContext2D, S: State) {
    const px = this.pixelWeather(g, S);
    if (S.field === "none") return;
    g.save();
    if (S.field === "sun") {
      const gr = g.createRadialGradient(SCR.W * 0.9, 0, 20, SCR.W * 0.9, 0, 760);
      gr.addColorStop(0, "rgba(255,210,90,.34)");
      gr.addColorStop(1, "rgba(255,180,60,.05)");
      g.fillStyle = gr;
      g.fillRect(0, 0, SCR.W, SCR.H);
    } else if (S.field === "rain") {
      g.fillStyle = "rgba(40,70,130,.18)";
      g.fillRect(0, 0, SCR.W, SCR.H);
      g.strokeStyle = "rgba(190,215,255,.45)";
      g.lineWidth = 1.5;
      g.beginPath();
      for (let i = 0; i < (px ? 0 : 70); i++) {
        const x = (i * 97 + this.t * 140) % (SCR.W + 80) - 40;
        const y = (i * 53 + this.t * 900) % (SCR.H + 40) - 20;
        g.moveTo(x, y);
        g.lineTo(x - 7, y + 20);
      }
      g.stroke();
    } else if (S.field === "sand") {
      g.fillStyle = "rgba(190,140,70,.2)";
      g.fillRect(0, 0, SCR.W, SCR.H);
      g.fillStyle = "rgba(235,200,140,.5)";
      for (let i = 0; i < (px ? 0 : 90); i++) {
        const x = (i * 131 + this.t * 420) % (SCR.W + 40) - 20;
        const y = (i * 71 + Math.sin(this.t * 2 + i) * 14) % SCR.H;
        g.fillRect(x, y, 3, 2);
      }
    } else {
      g.fillStyle = "rgba(170,220,255,.14)";
      g.fillRect(0, 0, SCR.W, SCR.H);
      g.fillStyle = "rgba(240,250,255,.8)";
      for (let i = 0; i < (px ? 0 : 80); i++) {
        const x = (i * 113 + Math.sin(this.t + i) * 22 + this.t * 30) % SCR.W;
        const y = (i * 61 + this.t * 120) % (SCR.H + 20);
        g.beginPath();
        g.arc(x, y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  /** Things that fall or hang in the air above a spot (meteors, falling blasts, a void). On the floor layer they would be
   *  flattened and turned with the camera, so they would come in from the side: in the player views they are queued and
   *  drawn upright on the main picture instead. */
  private skyQ: { x: number; y: number; draw: (g: CanvasRenderingContext2D) => void }[] = [];
  /** Things that stand up out of the floor (a whirl, spikes, rocks): drawn upright, in order with the fighters, so they can be walked behind and in front of. */
  private standQ: { x: number; y: number; draw: (g: CanvasRenderingContext2D) => void }[] = [];
  private stand(g: CanvasRenderingContext2D, x: number, y: number, draw: (g: CanvasRenderingContext2D) => void, always = false) {
    if (this.v3 || always) this.standQ.push({ x, y, draw });
    else draw(g);
  }
  /** A pit or hole: in the player views it is drawn straight onto the floor (this canvas lies flat there), never as a ball standing in the air. */
  private flatOnFloor(g: CanvasRenderingContext2D, _x: number, _y: number, draw: (g: CanvasRenderingContext2D) => void) {
    draw(g);
  }
  private sky(g: CanvasRenderingContext2D, x: number, y: number, draw: (g: CanvasRenderingContext2D) => void) {
    if (this.v3) this.skyQ.push({ x, y, draw });
    else draw(g);
  }
  private drawZones(g: CanvasRenderingContext2D, S: State) {
    this.skyQ.length = 0;
    this.standQ.length = 0;
    this.beamQ.length = 0;
    this.lastS = S;
    for (const z of S.zones) {
      const c = col(z.type);
      if (z.struck && z.team !== -1 && !SPEC_ART.has(z.mv.id) && !this.vfxSeen.has(z.id)) {
        this.vfxSeen.add(z.id);
        if (this.vfxSeen.size > 300) this.vfxSeen.clear();
        const line = z.shape === "line";
        vfxStrike(z.mv, line ? (z.x + z.x2) / 2 : z.x, line ? (z.y + z.y2) / 2 : z.y, line ? z.r * 1.6 : z.r, this.sctx);
      }
      if (!z.struck && z.player && z.mv.id === "dracometeor") continue; // no floor circle before your own Draco Meteor lands
      if (!z.struck) {
        const prog = Math.max(0, Math.min(1, 1 - Math.max(0, z.delay) / Math.max(0.05, z.total)));
        const pulse = 0.5 + Math.sin(this.t * 14) * 0.5;
        g.save();
        if (z.shape === "circle") {
          const sky = z.team === -1;
          sigil(g, z.x, z.y, z.r, prog,
            z.player ? c : sky ? "#ffe146" : "#ff5a46",
            z.player ? c : sky ? `rgba(255,${210 + pulse * 40},60,.95)` : `rgba(255,${90 + pulse * 80},70,.9)`,
            z.player ? `${c}33` : sky ? `rgba(255,225,70,${0.1 + prog * 0.22})` : `rgba(255,70,60,${0.1 + prog * 0.22})`,
            typeTex(z.type), this.t, z.id);
          if (z.team !== -1 && z.mv.kind === "lob" && !z.mv.linger && ORB_LOBS.has(z.mv.id)) this.sky(g, z.x, z.y, (g) => this.orbFall(g, z, prog));
          if (z.team !== -1 && z.mv.kind === "lob" && FALL_IDS.has(z.mv.id)) this.sky(g, z.x, z.y, (g) => drawFall(g, z.mv.id, z, prog, this.t, c));
          if (z.team !== -1 && SPEC_ART.has(z.mv.id)) {
            if (this.v3 && z.mv.id === "rockwrecker") {
              // the stone falls through the air, so it is drawn upright; only its shadow lies on the floor
              specWindup(g, z.mv.id, z, prog, this.t, "ground");
              this.sky(g, z.x, z.y, (g) => specWindup(g, z.mv.id, z, prog, this.t, "air"));
            } else specWindup(g, z.mv.id, z, prog, this.t);
          }
          if (z.mv.id === "fireblast") this.sky(g, z.x, z.y, (g) => {
            // the big blast comes down as a burning "大" of five flames, as in the video
            const sy = z.y - (1 - prog) * 320 - 20;
            const sz = z.r * (0.6 + prog * 0.5);
            this.blastFall(g, z, prog, sy, sz);
            g.save();
            g.translate(z.x, sy);
            g.rotate(Math.sin(this.t * 6) * 0.06);
            g.lineCap = "round";
            for (const [w, col2] of [[sz * 0.42, "rgba(255,90,20,.55)"], [sz * 0.24, "#ff8a1f"], [sz * 0.1, "#ffe08a"]] as const) {
              g.strokeStyle = col2;
              g.lineWidth = w;
              g.beginPath();
              g.moveTo(-sz, -sz * 0.18);
              g.lineTo(sz, -sz * 0.18);
              g.moveTo(0, -sz * 0.95);
              g.lineTo(0, sz * 0.2);
              g.moveTo(-sz * 0.05, -sz * 0.05);
              g.lineTo(-sz * 0.85, sz * 0.9);
              g.moveTo(sz * 0.05, -sz * 0.05);
              g.lineTo(sz * 0.85, sz * 0.9);
              g.stroke();
            }
            g.restore();
            if (Math.random() < 0.6) this.parts.push({ kind: "dot", x: z.x + rnd(-sz, sz), y: sy + rnd(-sz, sz), vx: rnd(-30, 30), vy: rnd(-60, 20), g: -40, life: 0.45, max: 0.45, size: rnd(2, 4.5), grow: 0, color: Math.random() < 0.5 ? "#ffd84d" : "#ff7a2a" });
          });
          if (z.type === "Dark" && z.mv.kind === "lob") this.flatOnFloor(g, z.x, z.y, (g) => {
            // a void opens: a black sphere with a violet rim and cracks running out of it
            const rr = z.r * (0.35 + prog * 0.65);
            g.save();
            g.translate(z.x, z.y - (this.v3 ? 0 : rr * 0.35));
            const gr = g.createRadialGradient(0, 0, rr * 0.2, 0, 0, rr * 1.35);
            gr.addColorStop(0, "#07010f");
            gr.addColorStop(0.7, "#1a0630");
            gr.addColorStop(0.86, "rgba(140,70,255,.95)");
            gr.addColorStop(1, "rgba(140,70,255,0)");
            g.fillStyle = gr;
            g.beginPath();
            g.arc(0, 0, rr * 1.35, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = "rgba(200,150,255,.8)";
            g.lineWidth = 1.5;
            for (let i = 0; i < 9; i++) {
              const a0 = (i / 9) * 6.28 + z.id;
              g.beginPath();
              g.moveTo(Math.cos(a0) * rr * 0.9, Math.sin(a0) * rr * 0.9);
              g.lineTo(Math.cos(a0 + 0.1) * rr * 1.5, Math.sin(a0 + 0.1) * rr * 1.3);
              g.lineTo(Math.cos(a0 - 0.05) * rr * 1.9, Math.sin(a0 - 0.05) * rr * 1.6);
              g.stroke();
            }
            g.restore();
          });
          // meteors, boulders and lightning fall toward the circle before they land
          if (z.mv.id === "rockslide") this.sky(g, z.x, z.y, (g) => {
            for (let i = 0; i < 5; i++) {
              const mx = z.x + (i - 2) * z.r * 0.42;
              const my = z.y - (1 - prog) * 420 - i * 34 + 10;
              g.save();
              g.globalCompositeOperation = "lighter";
              g.strokeStyle = z.mv.id === "dracometeor" ? "rgba(255,150,60,.6)" : "rgba(200,205,215,.5)";
              g.lineWidth = 6;
              g.beginPath();
              g.moveTo(mx, my);
              g.lineTo(mx - (this.v3 ? 0 : 10), my - 46);
              g.stroke();
              g.restore();
              if (z.mv.id === "dracometeor") {
                // a comet: violet tail, orange fire, white-hot head
                const rr = 10 + (i % 2) * 4;
                g.save();
                g.globalCompositeOperation = "lighter";
                const tg = g.createLinearGradient(mx, my, mx - (this.v3 ? 0 : 18), my - 90);
                tg.addColorStop(0, "rgba(255,170,70,.9)");
                tg.addColorStop(0.5, "rgba(150,90,255,.55)");
                tg.addColorStop(1, "rgba(120,80,255,0)");
                g.strokeStyle = tg;
                g.lineWidth = rr * 1.5;
                g.lineCap = "round";
                g.beginPath(); g.moveTo(mx, my); g.lineTo(mx - (this.v3 ? 0 : 18), my - 90); g.stroke();
                const hg = g.createRadialGradient(mx, my, 0, mx, my, rr * 1.8);
                hg.addColorStop(0, "#ffffff"); hg.addColorStop(0.4, "#ffb04d"); hg.addColorStop(1, "rgba(255,80,0,0)");
                g.fillStyle = hg; g.beginPath(); g.arc(mx, my, rr * 1.8, 0, Math.PI * 2); g.fill();
                g.restore();
              } else {
                g.fillStyle = "#8a8f99";
                g.beginPath();
                g.arc(mx, my, 10 + (i % 2) * 4, 0, Math.PI * 2);
                g.fill();
              }
            }
          });
          g.fillStyle = z.player ? `${c}55` : z.team === -1 ? "rgba(255,225,70,.4)" : "rgba(255,90,70,.35)";
          const fk = Math.max(0.05, Math.min(1, prog));
          smoothPath(g, organic(z.x, z.y, z.r * fk, z.r * fk, z.id + 9, 0.16, this.t * 1.1, 30));
          g.fill();
        } else {
          const ang = Math.atan2(z.y2 - z.y, z.x2 - z.x);
          const L = Math.hypot(z.x2 - z.x, z.y2 - z.y);
          g.translate(z.x, z.y);
          g.rotate(ang);
          g.fillStyle = z.player ? `${c}22` : `rgba(255,70,60,${0.08 + prog * 0.2})`;
          g.fillRect(0, -z.r, L, z.r * 2);
          g.fillStyle = z.player ? `${c}66` : "rgba(255,90,70,.4)";
          g.fillRect(0, -z.r * Math.min(1, prog), L, z.r * 2 * Math.min(1, prog));
          g.strokeStyle = z.player ? c : "rgba(255,120,90,.9)";
          g.lineWidth = 2;
          g.strokeRect(0, -z.r, L, z.r * 2);
          g.rotate(-ang);
          g.translate(-z.x, -z.y);
          if (SPEC_ART.has(z.mv.id)) specWindup(g, z.mv.id, z, prog, this.t);
        }
        g.restore();
      } else if (z.mv.linger && z.shape === "circle") {
        // the tornadoes stand up in the player views; the specialty pools and pits (lava pool, whirlpool prison, spore garden, toxic flood...)
        // lie flat on the floor, and put only the things that rise out of them (jets, fountains, flowers) upright on their own
        if (this.v3 && !SPEC_ART.has(z.mv.fx ?? z.mv.id)) this.stand(g, z.x, z.y, (g) => this.drawWhirl(g, z));
        else this.drawWhirl(g, z);
      } else {
        // the strike itself
        const a = Math.max(0, z.life / (z.shape === "line" ? 0.55 : 0.35));
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = a;
        g.fillStyle = c;
        if (z.shape === "circle") {
          const gr = g.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r * 1.2);
          gr.addColorStop(0, "#fff");
          gr.addColorStop(0.5, c);
          gr.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = gr;
          g.beginPath();
          g.arc(z.x, z.y, z.r * 1.2, 0, Math.PI * 2);
          g.fill();
          g.save();
          g.globalCompositeOperation = "source-over";
          g.globalAlpha = a * 0.75;
          g.beginPath(); g.arc(z.x, z.y, z.r * 1.05, 0, Math.PI * 2); g.clip();
          g.fillStyle = texPat(g, typeTex(z.type), this.t * 60, this.t * 30, 0.8);
          g.fillRect(z.x - z.r * 1.1, z.y - z.r * 1.1, z.r * 2.2, z.r * 2.2);
          g.restore();
          if (z.mv.id === "rocktomb") {
            // boulders heave up in a broken ring around the target
            g.globalCompositeOperation = "source-over";
            const up = Math.min(1, (1 - a) * 6 + 0.3);
            for (let i = 0; i < 9; i++) {
              const an = (i / 9) * Math.PI * 2 + 0.3;
              const bx = z.x + Math.cos(an) * z.r * 0.9, by = z.y + Math.sin(an) * z.r * 0.7 - up * 8 * (1 + (i % 2));
              const sz = 11 + (i % 3) * 3;
              g.globalAlpha = a;
              g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse(bx, by + sz * 0.9, sz, sz * 0.4, 0, 0, Math.PI * 2); g.fill();
              g.fillStyle = "#8d6e4c"; g.strokeStyle = "#3b2a18"; g.lineWidth = 2;
              g.beginPath();
              for (let k = 0; k < 6; k++) { const aa = (k / 6) * Math.PI * 2 + i; const rr = sz * (0.8 + ((i * 7 + k * 5) % 5) * 0.08); const px = bx + Math.cos(aa) * rr, py = by + Math.sin(aa) * rr * 0.85; k ? g.lineTo(px, py) : g.moveTo(px, py); }
              g.closePath(); g.fill(); g.stroke();
              g.fillStyle = "#b99a72"; g.beginPath(); g.moveTo(bx - sz * 0.4, by - sz * 0.5); g.lineTo(bx + sz * 0.1, by - sz * 0.6); g.lineTo(bx - sz * 0.1, by - sz * 0.1); g.closePath(); g.fill();
            }
            g.globalCompositeOperation = "lighter";
          }
          if (z.mv.id === "fireblast") {
            // flames spiking out of the ground in a star
            g.fillStyle = "#ff8a1f";
            g.beginPath();
            for (let i = 0; i < 24; i++) {
              const rr = i % 2 ? z.r * 0.7 : z.r * (1.25 + 0.2 * Math.sin(i * 3 + this.t * 30));
              const aa = (i / 24) * Math.PI * 2;
              g.lineTo(z.x + Math.cos(aa) * rr, z.y + Math.sin(aa) * rr * 0.7);
            }
            g.closePath();
            g.fill();
          }
        } else if (SPEC_ART.has(z.mv.id) && z.shape === "line") {
          const first = !this.specSeen.has(z.id);
          if (first) { this.specSeen.add(z.id); if (this.specSeen.size > 300) this.specSeen.clear(); }
          specStrike(g, z.mv.id, z, a, this.t, first, this.sctx, this.v3 ? (x, y, draw) => this.stand(g, x, y, draw) : undefined);
        } else if (z.shape === "line" && BEAM_STYLE.has(z.mv.id)) {
          // each of these big beams has its own body (arena-beams.ts); in the player views a raised copy is queued as well
          const pal = BEAM_PAL[z.type] ?? BEAM_PAL.Normal!;
          if (this.v3) { this.beamQ.push({ z, a }); drawBeamStyle(g, z.mv.id, z, a * 0.4, this.t, pal); } else drawBeamStyle(g, z.mv.id, this.fromMouth(z), a, this.t, pal);
        } else if ((z.mv.fx ?? z.mv.id) === "laser" && z.shape === "line") {
          // a thin bright laser with a glowing source
          const ang = Math.atan2(z.y2 - z.y, z.x2 - z.x);
          const L = Math.hypot(z.x2 - z.x, z.y2 - z.y);
          g.translate(z.x, z.y);
          g.rotate(ang);
          const w = z.r * 0.5;
          g.globalAlpha = a * 0.3;
          g.fillStyle = c;
          g.fillRect(0, -w * 1.9, L, w * 3.8);
          g.globalAlpha = a * 0.85;
          g.fillRect(0, -w * 0.45, L, w * 0.9);
          g.globalAlpha = a;
          g.fillStyle = "#ffffff";
          g.fillRect(0, -1.6, L, 3.2);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, z.r * 1.3);
          gr.addColorStop(0, "#fff");
          gr.addColorStop(0.4, c);
          gr.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = gr;
          g.beginPath();
          g.arc(0, 0, z.r * 1.3, 0, Math.PI * 2);
          g.fill();
        } else if (z.type === "Electric") {
          drawLightning(g, z.x, z.y, z.x2, z.y2, "#ffe14d", a, z.id + Math.floor(this.t * 20), 5);
        } else if (z.shape === "line") {
          // in the player views the beam stands in the air at the attacker's mouth (a flat ribbon on the floor is edge-on and almost invisible)
          if (this.v3) { this.beamQ.push({ z, a }); this.drawFancyBeam(g, z, a * 0.4); } else this.drawFancyBeam(g, this.fromMouth(z), a);
        } else {
          const ang = Math.atan2(z.y2 - z.y, z.x2 - z.x);
          const L = Math.hypot(z.x2 - z.x, z.y2 - z.y);
          g.translate(z.x, z.y);
          g.rotate(ang);
          const gr = g.createLinearGradient(0, -z.r, 0, z.r);
          gr.addColorStop(0, "rgba(0,0,0,0)");
          gr.addColorStop(0.5, "#fff");
          gr.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = gr;
          g.fillRect(0, -z.r * 1.3, L, z.r * 2.6);
          g.fillStyle = c;
          g.globalAlpha = a * 0.6;
          g.fillRect(0, -z.r, L, z.r * 2);
          if ((z.mv.fx ?? z.mv.id) === "hyperbeam" || z.type === "Psychic") {
            // bright core and rings travelling along the beam
            g.globalAlpha = a;
            g.fillStyle = "#ffffff";
            g.fillRect(0, -z.r * 0.38, L, z.r * 0.76);
            g.strokeStyle = "#ffffff";
            g.lineWidth = 2.5;
            for (let d = (this.t * 420) % 64; d < L; d += 64) {
              g.beginPath();
              g.ellipse(d, 0, z.r * 0.22, z.r * 1.15, 0, 0, Math.PI * 2);
              g.stroke();
            }
          }
        }
        g.restore();
      }
    }
  }

  /** A real fire tornado: a glowing core, thick turning bands of flame and tongues of fire licking up from every band. */
  private drawFireSpin(g: CanvasRenderingContext2D, z: State["zones"][number], grow: number, fade: number) {
    const R = z.r;
    const H = R * 2.6 * grow;
    const t = this.t;
    g.save();
    g.globalAlpha = fade;
    // scorched footprint and a hot glow on the floor
    g.fillStyle = "rgba(30,8,0,.35)";
    g.beginPath();
    g.ellipse(z.x, z.y + 4, R * 1.1, R * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = "lighter";
    const fl = g.createRadialGradient(z.x, z.y, 0, z.x, z.y, R * 1.2);
    fl.addColorStop(0, "rgba(255,200,80,.55)");
    fl.addColorStop(1, "rgba(255,80,0,0)");
    g.fillStyle = fl;
    g.beginPath();
    g.ellipse(z.x, z.y, R * 1.2, R * 0.5, 0, 0, Math.PI * 2);
    g.fill();
    // the bright core column
    const core = g.createLinearGradient(0, z.y, 0, z.y - H);
    core.addColorStop(0, "rgba(255,240,170,.8)");
    core.addColorStop(0.5, "rgba(255,150,40,.45)");
    core.addColorStop(1, "rgba(220,50,10,0)");
    g.fillStyle = core;
    g.beginPath();
    g.moveTo(z.x - R * 0.3, z.y);
    g.lineTo(z.x - R * 0.7, z.y - H);
    g.lineTo(z.x + R * 0.7, z.y - H);
    g.lineTo(z.x + R * 0.3, z.y);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = "source-over";
    const N = 9;
    const flame = (x: number, y: number, w: number, hgt: number, rot: number, c: string) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(-w, 0);
      g.quadraticCurveTo(-w * 1.05, -hgt * 0.5, 0, -hgt);
      g.quadraticCurveTo(w * 1.05, -hgt * 0.5, w, 0);
      g.closePath();
      g.fill();
      g.restore();
    };
    // bands drawn from the top down, the far half first and the near half over it
    for (let pass = 0; pass < 2; pass++) {
      for (let k = N - 1; k >= 0; k--) {
        const h = k / (N - 1);
        const cy = z.y - h * H;
        const rx = R * (0.4 + 0.72 * h) * Math.max(0.2, grow);
        const ry = rx * 0.32;
        const ph = t * (6.5 - h * 1.5) + k * 0.8;
        const heat = 1 - h;
        const band = heat > 0.66 ? "#ffd05a" : heat > 0.33 ? "#ff8a24" : "#d93a14";
        const dim = heat > 0.66 ? "#ff9a2e" : heat > 0.33 ? "#e5521a" : "#8a1c0a";
        const a0 = ph + pass * Math.PI;
        const a1 = a0 + Math.PI * 0.95;
        // a thick curved band: outer edge out, inner edge back
        const th = 11 - h * 4;
        g.fillStyle = pass ? band : dim;
        g.beginPath();
        g.ellipse(z.x, cy, rx, ry, 0, a0, a1);
        g.ellipse(z.x, cy - th * 0.6, rx * 0.92, ry * 0.92, 0, a1, a0, true);
        g.closePath();
        g.fill();
        // tongues of fire along the band
        const n = 6;
        for (let j = 0; j < n; j++) {
          const aa = a0 + ((j + 0.5) / n) * Math.PI * 0.95;
          const fx2 = z.x + Math.cos(aa) * rx;
          const fy2 = cy + Math.sin(aa) * ry;
          const flick = 0.75 + 0.35 * Math.sin(t * 22 + k * 3 + j * 1.9);
          flame(fx2, fy2, 4.2 + (1 - h) * 2.5, (13 + (1 - h) * 12) * flick, Math.cos(aa) * 0.35, pass ? (j % 2 ? "#ffe27a" : band) : dim);
        }
      }
    }
    g.restore();
    // sparks and smoke rising off the top
    if (Math.random() < 0.7) {
      const an = Math.random() * Math.PI * 2;
      const hh = Math.random();
      this.parts.push({ kind: "dot", x: z.x + Math.cos(an) * R * (0.4 + 0.7 * hh), y: z.y - hh * H, vx: Math.cos(an + 1.6) * 80, vy: rnd(-170, -90), g: -30, life: 0.7, max: 0.7, size: rnd(2, 4.2), grow: 0, color: Math.random() < 0.5 ? "#ffcf4d" : "#ff7a1f" });
    }
    if (Math.random() < 0.12) this.parts.push({ kind: "smoke", x: z.x + rnd(-R * 0.5, R * 0.5), y: z.y - H, vx: rnd(-20, 20), vy: -60, g: 0, life: 0.9, max: 0.9, size: rnd(8, 14), grow: 18, color: "#3a2a24" });
  }

  /** Whirlpool: a spiral sucking down into the floor under a funnel of water. Sand Tomb: a column of sand with stones circling in it. */
  private drawWaterSand(g: CanvasRenderingContext2D, z: State["zones"][number], fx: string, grow: number, fade: number) {
    const water = fx === "whirlpool";
    const R = z.r;
    const H = R * 2.4 * grow;
    const t = this.t;
    const cMid = water ? "#2f8fe0" : "#c9a56e";
    const cLight = water ? "#9fdcff" : "#e8d2a0";
    const cDark = water ? "#14508f" : "#7d5d36";
    g.save();
    g.globalAlpha = fade;
    // the floor: a dark swirl of water, or a sunken ring of sand
    const fl = g.createRadialGradient(z.x, z.y, 0, z.x, z.y, R * 1.15);
    fl.addColorStop(0, water ? "rgba(5,25,60,.9)" : "rgba(70,48,24,.85)");
    fl.addColorStop(0.7, water ? "rgba(30,120,210,.55)" : "rgba(170,135,85,.55)");
    fl.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fl;
    g.beginPath();
    g.ellipse(z.x, z.y, R * 1.15, R * 0.46, 0, 0, Math.PI * 2);
    g.fill();
    g.lineCap = "round";
    for (let arm = 0; arm < 3; arm++) {
      g.strokeStyle = arm % 2 ? cLight : "#ffffff";
      g.globalAlpha = fade * (water ? 0.75 : 0.5);
      g.lineWidth = water ? 3.4 : 2.6;
      g.beginPath();
      for (let i = 0; i <= 26; i++) {
        const k = i / 26;
        const rr = R * (0.12 + 0.95 * k);
        const an = -t * 4.2 + (arm * Math.PI * 2) / 3 + k * 3.6;
        const x = z.x + Math.cos(an) * rr;
        const y = z.y + Math.sin(an) * rr * 0.4;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = fade;
    const N = 9;
    // the funnel / column: the far half of every band first, then the near half over it
    for (let pass = 0; pass < 2; pass++) {
      for (let k = N - 1; k >= 0; k--) {
        const h = k / (N - 1);
        const cy = z.y - h * H;
        // a whirlpool funnel is widest at the top, a sand column is a bit more even
        const rx = R * (water ? 0.3 + 0.8 * h : 0.55 + 0.45 * h) * Math.max(0.2, grow);
        const ry = rx * 0.3;
        const ph = t * (water ? 6 : 5) + k * 0.85;
        const a0 = ph + pass * Math.PI;
        const a1 = a0 + Math.PI * 0.95;
        const th = (water ? 16 : 19) - h * 4;
        g.fillStyle = pass ? (k % 2 ? cMid : cLight) : cDark;
        g.globalAlpha = fade * (water ? (pass ? 0.8 : 0.6) : pass ? 0.92 : 0.8);
        g.beginPath();
        g.ellipse(z.x, cy, rx, ry, 0, a0, a1);
        g.ellipse(z.x, cy - th * 0.6, rx * 0.93, ry * 0.93, 0, a1, a0, true);
        g.closePath();
        g.fill();
        if (water && pass) {
          // a foam crest on the leading edge and flung droplets
          g.strokeStyle = "#ffffff";
          g.globalAlpha = fade * 0.9;
          g.lineWidth = 2.4;
          g.beginPath();
          g.ellipse(z.x, cy - th * 0.6, rx * 0.93, ry * 0.93, 0, a1 - 0.7, a1);
          g.stroke();
          g.fillStyle = "#ffffff";
          for (let j = 0; j < 3; j++) {
            const aa = a1 + 0.12 * (j + 1) + Math.sin(t * 9 + k + j) * 0.05;
            g.beginPath();
            g.arc(z.x + Math.cos(aa) * (rx + 5 + j * 3), cy + Math.sin(aa) * (ry + 2) - 3, 2.2 - j * 0.4, 0, Math.PI * 2);
            g.fill();
          }
        }
        if (!water && pass) {
          // grains of sand blowing around the band
          for (let j = 0; j < 9; j++) {
            const aa = a0 + (j / 9) * Math.PI * 0.95 + Math.sin(t * 7 + j * 2.3 + k) * 0.08;
            g.fillStyle = j % 3 === 0 ? "#6b4d2c" : j % 3 === 1 ? "#f3e3b8" : "#b58f58";
            g.globalAlpha = fade * 0.9;
            g.fillRect(z.x + Math.cos(aa) * rx * 1.02, cy + Math.sin(aa) * ry * 1.02 - th * 0.7 - (j % 3) * 2, 2.2, 2.2);
          }
        }
      }
      if (!water && pass === 1) {
        // stones carried round in the column
        g.globalAlpha = fade;
        for (let i = 0; i < 4; i++) {
          const h = 0.2 + i * 0.2;
          const an = t * 5.5 + i * 1.7;
          const rx = R * (0.55 + 0.45 * h);
          const x = z.x + Math.cos(an) * rx * 1.08;
          const y = z.y - h * H + Math.sin(an) * rx * 0.32;
          const sz = 5 + (i % 2) * 2;
          g.fillStyle = "#6e6a64";
          g.beginPath();
          g.moveTo(x - sz, y);
          g.lineTo(x - sz * 0.3, y - sz * 0.8);
          g.lineTo(x + sz, y - sz * 0.2);
          g.lineTo(x + sz * 0.5, y + sz * 0.7);
          g.lineTo(x - sz * 0.5, y + sz * 0.6);
          g.closePath();
          g.fill();
          g.fillStyle = "#a59e92";
          g.fillRect(x - sz * 0.4, y - sz * 0.5, sz * 0.7, sz * 0.4);
        }
      }
    }
    g.restore();
    const an = Math.random() * Math.PI * 2;
    if (water) {
      if (Math.random() < 0.7) this.parts.push({ kind: "dot", x: z.x + Math.cos(an) * R * 0.9, y: z.y + Math.sin(an) * R * 0.3 - Math.random() * H, vx: Math.cos(an) * 110, vy: rnd(-170, -60), g: 520, life: 0.6, max: 0.6, size: rnd(2, 4), grow: 0, color: Math.random() < 0.5 ? "#bfe6ff" : "#ffffff" });
    } else {
      if (Math.random() < 0.8) this.parts.push({ kind: "dot", x: z.x + Math.cos(an) * R * 0.9, y: z.y + Math.sin(an) * R * 0.3 - Math.random() * H, vx: Math.cos(an + 1.6) * 120, vy: rnd(-90, -20), g: 160, life: 0.6, max: 0.6, size: rnd(1.8, 3.2), grow: 0, color: Math.random() < 0.5 ? "#d9bd8a" : "#8a6a3e" });
      if (Math.random() < 0.25) this.parts.push({ kind: "smoke", x: z.x + rnd(-R * 0.8, R * 0.8), y: z.y + rnd(-6, 6), vx: rnd(-40, 40), vy: -30, g: 0, life: 0.8, max: 0.8, size: rnd(7, 12), grow: 20, color: "#c9ae80" });
    }
  }

  /** the floor picture being laid on the ground this frame, and the stage it belongs to */
  private floorCv: HTMLCanvasElement | null = null;
  private stageNow: StageKind = "grass";
  private detPat: { kind: StageKind; pat: CanvasPattern } | null = null;
  /** Scratch pictures used by `shaded`. */
  private scratch: HTMLCanvasElement | null = null;
  private scratch2: HTMLCanvasElement | null = null;
  /** Draw something (a Pokémon) through a small scratch picture, so the sun's light and shade can be laid over just its own pixels. */
  private shaded(g: CanvasRenderingContext2D, cx: number, cy: number, ext: number, draw: (g: CanvasRenderingContext2D) => void, thick?: [number, number]) {
    const m = g.getTransform();
    const sc = Math.hypot(m.a, m.b);
    const W = Math.ceil(ext * 2 * sc);
    if (!(W >= 16) || W > 720 || typeof document === "undefined") return draw(g);
    const cv = (this.scratch ??= document.createElement("canvas"));
    if (cv.width < W) { cv.width = W; cv.height = W; }
    const sg = cv.getContext("2d");
    if (!sg) return draw(g);
    sg.setTransform(1, 0, 0, 1, 0, 0);
    sg.globalCompositeOperation = "source-over";
    sg.globalAlpha = 1;
    sg.clearRect(0, 0, W, W);
    sg.imageSmoothingEnabled = g.imageSmoothingEnabled;
    sg.setTransform(sc, 0, 0, sc, W / 2 - cx * sc, W / 2 - cy * sc);
    draw(sg);
    sg.setTransform(1, 0, 0, 1, 0, 0);
    sg.globalCompositeOperation = "source-atop";
    const c = this.c3;
    const lat = Math.cos(SUN_AZ) * c.rx + Math.sin(SUN_AZ) * c.ry; // + = the sun is on the right of the screen
    const fw = Math.cos(SUN_AZ) * c.fx + Math.sin(SUN_AZ) * c.fy; // + = the sun is ahead (the picture is lit from behind)
    if (Math.abs(lat) > 0.06) {
      const gx = sg.createLinearGradient(W * (0.5 - 0.42 * lat), 0, W * (0.5 + 0.42 * lat), 0);
      gx.addColorStop(0, "rgba(0,0,10,.34)");
      gx.addColorStop(0.5, "rgba(0,0,10,.04)");
      gx.addColorStop(1, "rgba(255,244,214,.22)");
      sg.fillStyle = gx;
      sg.fillRect(0, 0, W, W);
    }
    if (fw > 0.2) {
      sg.fillStyle = `rgba(0,0,10,${0.16 * fw})`;
      sg.fillRect(0, 0, W, W);
    }
    const gy = sg.createLinearGradient(0, W * 0.26, 0, W * 0.74);
    gy.addColorStop(0, "rgba(255,255,255,.12)");
    gy.addColorStop(0.55, "rgba(0,0,0,0)");
    gy.addColorStop(1, "rgba(0,0,10,.26)");
    sg.fillStyle = gy;
    sg.fillRect(0, 0, W, W);
    sg.globalCompositeOperation = "source-over";
    if (thick) {
      // the thickness: a few dark copies of the picture pushed out behind it
      const dk = (this.scratch2 ??= document.createElement("canvas"));
      if (dk.width < W) { dk.width = W; dk.height = W; }
      const dg = dk.getContext("2d");
      if (dg) {
        dg.setTransform(1, 0, 0, 1, 0, 0);
        dg.globalCompositeOperation = "source-over";
        dg.clearRect(0, 0, W, W);
        dg.drawImage(cv, 0, 0, W, W, 0, 0, W, W);
        dg.globalCompositeOperation = "source-atop";
        dg.fillStyle = "rgba(6,5,14,.66)";
        dg.fillRect(0, 0, W, W);
        dg.globalCompositeOperation = "source-over";
        for (let i = 3; i >= 1; i--) g.drawImage(dk, 0, 0, W, W, cx - ext + (thick[0] * i) / 3, cy - ext + (thick[1] * i) / 3, ext * 2, ext * 2);
      }
    }
    g.drawImage(cv, 0, 0, W, W, cx - ext, cy - ext, ext * 2, ext * 2);
  }

  /** The shadows the sun throws on the floor: long, soft and all pointing the same way, whichever way the camera turns. */
  private drawCastShadows(G: CanvasRenderingContext2D, S: State) {
    const a = SUN_AZ + Math.PI;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    G.save();
    G.fillStyle = "#050810";
    const cast = (x: number, y: number, w: number, len: number, alpha: number) => {
      G.save();
      G.translate(x + (dx * len) / 2, y + (dy * len) / 2);
      G.rotate(a);
      G.globalAlpha = alpha;
      G.beginPath();
      G.ellipse(0, 0, len / 2 + w * 0.6, w * 0.8, 0, 0, Math.PI * 2);
      G.fill();
      G.restore();
    };
    for (const f of S.fighters) {
      if (!f.alive) continue;
      const air = f.loco === "fly" || f.loco === "float";
      cast(f.x, f.y + f.r * 0.55, f.r * 0.8, f.r * (air ? 1.3 : 2.1), air ? 0.16 : 0.26);
    }
    for (const o of S.obs) if (o.hp > 0) cast(o.x, o.y + o.r * 0.3, o.r * 0.8, o.r * 2.4, 0.24);
    G.restore();
  }

  /** The roof over the back of the stands: a pitched slab (its underside faces the pitch) with a bright lip. `pts`: back edge first, then the front edge. */
  private drawRoof(g: CanvasRenderingContext2D, pts: [number, number, number][], look: StandLook) {
    const P: { x: number; y: number; d: number }[] = [];
    for (const [x, y, z] of pts) {
      const q = this.proj3(x, y);
      if (!q) return;
      P.push({ x: q.x, y: q.y - z * q.sc, d: q.depth });
    }
    const near = Math.min(...P.map((p) => p.d));
    const al = Math.max(0, Math.min(1, (near - 120) / 260));
    if (al < 0.03) return;
    const k = this.scale;
    const rxs = P.map((p) => p.x * k + this.shx * k), rys = P.map((p) => p.y * k + this.shy * k);
    if (Math.max(...rxs) < -20 || Math.min(...rxs) > g.canvas.width + 20 || Math.max(...rys) < -20 || Math.min(...rys) > g.canvas.height + 20) return;
    g.save();
    g.setTransform(k, 0, 0, k, k * this.shx, k * this.shy);
    g.globalAlpha = al;
    g.beginPath();
    g.moveTo(P[0]!.x, P[0]!.y); g.lineTo(P[1]!.x, P[1]!.y); g.lineTo(P[2]!.x, P[2]!.y); g.lineTo(P[3]!.x, P[3]!.y);
    g.closePath();
    g.fillStyle = look.roof;
    g.fill();
    // the underside is in shadow; it gets lighter toward the lip
    const gr = g.createLinearGradient(0, (P[0]!.y + P[1]!.y) / 2, 0, (P[2]!.y + P[3]!.y) / 2);
    gr.addColorStop(0, "rgba(0,0,10,.55)"); gr.addColorStop(1, "rgba(0,0,10,.15)");
    g.fillStyle = gr;
    g.fill();
    // ribs
    g.strokeStyle = "rgba(0,0,10,.35)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(P[0]!.x, P[0]!.y); g.lineTo(P[3]!.x, P[3]!.y); g.stroke();
    // the lit lip along the front edge
    g.strokeStyle = look.roofLit; g.lineWidth = 3;
    g.beginPath(); g.moveTo(P[3]!.x, P[3]!.y); g.lineTo(P[2]!.x, P[2]!.y); g.stroke();
    g.restore();
  }

  /** A floodlight tower: a mast with a bank of lamps and a soft glow (the lamps flicker slightly). */
  private drawLight(g: CanvasRenderingContext2D, x: number, y: number, look: StandLook) {
    const qb = this.proj3(x, y);
    if (!qb) return;
    const al = Math.max(0, Math.min(1, (qb.depth - 120) / 300));
    if (al < 0.03) return;
    const H = 560;
    const k = this.scale;
    const bx = qb.x, by = qb.y, tx = qb.x, ty = qb.y - H * qb.sc;
    const sc = qb.sc;
    const R0 = 150 * sc * k + 40;
    const sx0 = tx * k + this.shx * k, sy0 = ty * k + this.shy * k;
    if (sx0 < -R0 || sx0 > g.canvas.width + R0 || sy0 < -R0 || sy0 > g.canvas.height + R0) return;
    g.save();
    g.setTransform(k, 0, 0, k, k * this.shx, k * this.shy);
    g.globalAlpha = al;
    g.strokeStyle = "#2a2f3a"; g.lineWidth = Math.max(2, 9 * sc);
    g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
    // the lamp panel
    const w = 74 * sc, h = 44 * sc;
    g.fillStyle = "#1c2028";
    g.fillRect(tx - w / 2, ty - h / 2, w, h);
    const fl = 0.97 + 0.03 * Math.sin(this.t * 1.6 + x);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
      g.fillStyle = look.light;
      g.globalAlpha = al * fl;
      g.beginPath(); g.arc(tx - w / 2 + (c + 0.5) * (w / 5), ty - h / 2 + (r + 0.5) * (h / 3), Math.max(1.5, 5.2 * sc), 0, Math.PI * 2); g.fill();
    }
    // the glow
    g.globalCompositeOperation = "lighter";
    const R = 150 * sc;
    if (this.q < 0.4) { g.restore(); return; }
    const rg = g.createRadialGradient(tx, ty, 2, tx, ty, R);
    rg.addColorStop(0, `rgba(${look.glow},${0.75 * fl})`); rg.addColorStop(0.3, `rgba(${look.glow},.24)`); rg.addColorStop(1, `rgba(${look.glow},0)`);
    g.globalAlpha = al;
    g.fillStyle = rg;
    g.fillRect(tx - R, ty - R, R * 2, R * 2);
    g.restore();
  }

  /** One block of seating: a sloped slab of the stands with rows of people on it. `pts` are its four corners (nearer edge first), as x, y and height. */
  /** Who sits where in each block of seating, worked out once (see drawStand). */
  private crowdCache = new Map<string, { n: number; u: number[]; v: number[]; amp: number[]; ph: number[]; grp: number[]; hg: number[]; keys: string[]; bodies: number[][]; heads: number[][] }>();
  private drawStand(g: CanvasRenderingContext2D, pts: [number, number, number][], seed: number, tier: number, tiers: number, look: StandLook) {
    const P: { x: number; y: number; sc: number; d: number }[] = [];
    for (const [x, y, z] of pts) {
      const q = this.proj3(x, y);
      if (!q) return;
      P.push({ x: q.x, y: q.y - z * q.sc, sc: q.sc, d: q.depth });
    }
    const near = Math.min(P[0]!.d, P[1]!.d, P[2]!.d, P[3]!.d);
    const al = Math.max(0, Math.min(1, (near - 90) / 200));
    if (al < 0.03) return;
    const k = this.scale;
    const xs = P.map((p) => p.x), ys = P.map((p) => p.y);
    if (Math.max(...xs) * k + this.shx * k < -40 || Math.min(...xs) * k + this.shx * k > g.canvas.width + 40 || Math.max(...ys) * k + this.shy * k < -40 || Math.min(...ys) * k + this.shy * k > g.canvas.height + 40) return;
    g.save();
    g.setTransform(k, 0, 0, k, k * this.shx, k * this.shy);
    g.globalAlpha = al;
    const lum = 24 - tier * 1.6;
    g.fillStyle = `hsl(${look.seat[0]} ${look.seat[1]}% ${lum}%)`;
    g.beginPath();
    g.moveTo(P[0]!.x, P[0]!.y); g.lineTo(P[1]!.x, P[1]!.y); g.lineTo(P[2]!.x, P[2]!.y); g.lineTo(P[3]!.x, P[3]!.y);
    g.closePath();
    g.fill();
    // the people
    const R = this.hi ? 2 : 1;
    const C = Math.max(4, Math.round(Math.hypot(pts[1]![0] - pts[0]![0], pts[1]![1] - pts[0]![1]) / 24));
    // The people. Who sits where, and in what colour, never changes, so it is worked out once per block of seating; each frame only
    // moves them (the bob) and draws them gathered by colour, one path per colour.
    const ck = `${seed}|${R}|${C}|${tier}|${this.hi ? 1 : 0}|${look.sat}`;
    let ppl = this.crowdCache.get(ck);
    if (!ppl) {
      const u: number[] = [], v: number[] = [], amp: number[] = [], ph: number[] = [], grp: number[] = [], hg: number[] = [];
      const keys: string[] = [];
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          const h0 = hsh(seed + r * 13 + c * 3.1);
          if (h0 < 0.07) continue; // an empty seat
          const uu = (c + 0.5 + (r % 2) * 0.5) / (C + 0.5);
          const hue = Math.round((((look.hues[Math.floor(h0 * 997) % look.hues.length]! + (h0 * 40 - 20) + 360) % 360)) / 8) * 8;
          const key = `hsl(${hue} ${look.sat}% ${38 + Math.floor(h0 * 5) * 4}%)`;
          let gi = keys.indexOf(key);
          if (gi < 0) { gi = keys.length; keys.push(key); }
          u.push(uu); v.push((r + 0.5) / R); amp.push(h0 > 0.5 ? 1 : 0.4); ph.push(uu * 9 + h0 * 6 + tier); grp.push(gi); hg.push(h0 > 0.5 ? 0 : 1);
        }
      }
      ppl = { n: u.length, u, v, amp, ph, grp, hg, keys, bodies: keys.map(() => [] as number[]), heads: [[], []] as number[][] };
      if (this.crowdCache.size > 400) this.crowdCache.clear();
      this.crowdCache.set(ck, ppl);
    }
    const t = this.t;
    const sc = (P[0]!.sc + P[2]!.sc) / 2;
    for (const b of ppl.bodies) b.length = 0;
    ppl.heads[0]!.length = 0; ppl.heads[1]!.length = 0;
    const dxA = P[1]!.x - P[0]!.x, dyA = P[1]!.y - P[0]!.y, dxB = P[2]!.x - P[3]!.x, dyB = P[2]!.y - P[3]!.y;
    for (let i = 0; i < ppl.n; i++) {
      const uu = ppl.u[i]!, vv = ppl.v[i]!;
      const ax = P[0]!.x + dxA * uu, ay = P[0]!.y + dyA * uu;
      const bx = P[3]!.x + dxB * uu, by = P[3]!.y + dyB * uu;
      const bob = Math.max(0, Math.sin(t * 4.2 + ppl.ph[i]!)) * 2.4 * sc * ppl.amp[i]!;
      const x = ax + (bx - ax) * vv, y = ay + (by - ay) * vv - bob;
      ppl.bodies[ppl.grp[i]!]!.push(x, y);
      if (this.hi) ppl.heads[ppl.hg[i]!]!.push(x, y - 4.2 * sc);
    }
    const rBody = 4.6 * sc, rHead = 2.5 * sc;
    for (let gi = 0; gi < ppl.keys.length; gi++) {
      const a = ppl.bodies[gi]!;
      if (!a.length) continue;
      g.fillStyle = ppl.keys[gi]!;
      g.beginPath();
      for (let i = 0; i < a.length; i += 2) { g.moveTo(a[i]! + rBody, a[i + 1]!); g.arc(a[i]!, a[i + 1]!, rBody, 0, Math.PI * 2); }
      g.fill();
    }
    if (this.hi) {
      for (let hi = 0; hi < 2; hi++) {
        const a = ppl.heads[hi]!;
        if (!a.length) continue;
        g.fillStyle = hi === 0 ? "#e8c4a0" : "#b98760";
        g.beginPath();
        for (let i = 0; i < a.length; i += 2) { g.moveTo(a[i]! + rHead, a[i + 1]!); g.arc(a[i]!, a[i + 1]!, rHead, 0, Math.PI * 2); }
        g.fill();
      }
    }
    // a light rail along the front edge of the slab, and a shade at its back
    g.strokeStyle = "rgba(220,228,245,.35)"; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(P[0]!.x, P[0]!.y); g.lineTo(P[1]!.x, P[1]!.y); g.stroke();
    // a flat shade instead of a gradient (a new gradient for every block, every frame, was costly)
    g.fillStyle = `rgba(0,0,12,${0.06 + 0.16 * (tier / tiers)})`;
    g.beginPath();
    g.moveTo(P[0]!.x, P[0]!.y); g.lineTo(P[1]!.x, P[1]!.y); g.lineTo(P[2]!.x, P[2]!.y); g.lineTo(P[3]!.x, P[3]!.y);
    g.closePath(); g.fill();
    g.restore();
  }

  /** A stretch of the stone wall round the arena, standing on the floor, seen in proper perspective. It fades out as the camera gets close, so it never blocks the view. */
  private drawWallSeg(g: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, col: string) {
    const qa = this.proj3(ax, ay);
    const qb = this.proj3(bx, by);
    if (!qa || !qb) return;
    const near = Math.min(qa.depth, qb.depth);
    const far = Math.max(qa.depth, qb.depth);
    const al = Math.max(0, Math.min(1, (near - 110) / 230)) * (1 - Math.max(0, Math.min(1, (far - 700) / 1100)) * 0.7);
    if (al < 0.03) return;
    const Hh = 44;
    const k = this.scale;
    const ta = qa.y - Hh * qa.sc;
    const tb = qb.y - Hh * qb.sc;
    g.save();
    g.setTransform(k, 0, 0, k, k * this.shx, k * this.shy);
    g.globalAlpha = al;
    g.beginPath();
    g.moveTo(qa.x, qa.y);
    g.lineTo(qb.x, qb.y);
    g.lineTo(qb.x, tb);
    g.lineTo(qa.x, ta);
    g.closePath();
    g.fillStyle = col;
    g.fill();
    // shade: dark at the foot (where it meets the floor), a little light at the top
    const gr = g.createLinearGradient(0, Math.max(qa.y, qb.y), 0, Math.min(ta, tb));
    gr.addColorStop(0, "rgba(0,0,10,.5)");
    gr.addColorStop(0.35, "rgba(0,0,10,.12)");
    gr.addColorStop(0.85, "rgba(255,255,255,.05)");
    gr.addColorStop(1, "rgba(255,255,255,.2)");
    g.fillStyle = gr;
    g.fill();
    // courses of stone, drawn along the wall so they follow its perspective
    g.strokeStyle = "rgba(0,0,10,.3)";
    g.lineWidth = 1;
    g.beginPath();
    for (const c of [1 / 3, 2 / 3]) {
      g.moveTo(qa.x, qa.y + (ta - qa.y) * c);
      g.lineTo(qb.x, qb.y + (tb - qb.y) * c);
    }
    if (this.hi) {
      for (let course = 0; course < 3; course++) {
        const c0 = course / 3;
        const c1 = (course + 1) / 3;
        for (let j = 1; j < 4; j++) {
          const u = (j + (course % 2 ? 0.5 : 0)) / 4;
          if (u >= 1) continue;
          const x = qa.x + (qb.x - qa.x) * u;
          const yb = qa.y + (qb.y - qa.y) * u;
          const yt = ta + (tb - ta) * u;
          g.moveTo(x, yb + (yt - yb) * c0);
          g.lineTo(x, yb + (yt - yb) * c1);
        }
      }
    }
    g.stroke();
    // the lit top edge
    g.strokeStyle = "rgba(255,255,255,.38)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(qa.x, ta);
    g.lineTo(qb.x, tb);
    g.stroke();
    g.restore();
  }

  /** One upright panel of the storm's wall: purple smoke thick at the foot and thin at the top, with streaks running up it. */
  private drawStormPanel(g: CanvasRenderingContext2D, x: number, y: number, w: number, i: number) {
    const H = 250;
    g.save();
    g.globalCompositeOperation = "lighter";
    const gr = g.createLinearGradient(0, y, 0, y - H);
    gr.addColorStop(0, "rgba(190,100,255,.5)");
    gr.addColorStop(0.45, "rgba(140,60,210,.22)");
    gr.addColorStop(1, "rgba(100,40,170,0)");
    g.fillStyle = gr;
    g.fillRect(x - w / 2, y - H, w, H);
    g.strokeStyle = "rgba(230,170,255,.35)";
    g.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {
      const u = (hsh(i * 3 + k) + this.t * 0.18 * (1 + k * 0.3)) % 1;
      const lx = x + (hsh(i * 5 + k + 9) - 0.5) * w * 0.9;
      g.globalAlpha = 0.5 * (1 - u);
      g.beginPath();
      g.moveTo(lx, y - u * H * 0.2);
      g.lineTo(lx + Math.sin(this.t + k) * 4, y - u * H);
      g.stroke();
    }
    g.globalAlpha = 0.55;
    g.fillStyle = "rgba(220,150,255,.8)";
    g.fillRect(x - w / 2, y - 2, w, 3);
    g.restore();
  }

  /** The spikes or rocks of a hazard standing up out of the floor (the player views): they rise when it lands and sink as it fades. */
  private hazardPieces(_g: CanvasRenderingContext2D, h: State["hazards"][number]) {
    const id = h.kind === "toxic" ? "toxicspikes" : h.kind === "rocks" ? "stealthrock" : "spikes";
    const age = h.max - h.life;
    const fade = Math.max(0, Math.min(1, h.life / 1.2));
    if (fade <= 0) return;
    const N = id === "stealthrock" ? 6 : id === "toxicspikes" ? 8 : 9;
    for (let i = 0; i < N; i++) {
      const an = i * 2.399963 + h.id * 1.3;
      const d = h.r * 0.86 * Math.sqrt((i + 0.6) / N);
      const ix = h.x + Math.cos(an) * d;
      const iy = h.y + Math.sin(an) * d;
      const t = Math.max(0, Math.min(1, (age - i * 0.035) / 0.28));
      const rise = (1 - Math.pow(1 - t, 3)) * fade;
      const alpha = Math.min(1, fade * 1.4);
      this.standQ.push({ x: ix, y: iy, draw: (g) => this.drawHazardItem(g, id, ix, iy, i, rise, alpha) });
    }
  }

  /** One spike cluster or one floating rock, its foot at (x, y) and its top towards the top of the screen. */
  private drawHazardItem(g: CanvasRenderingContext2D, id: string, x: number, y: number, i: number, rise: number, alpha: number) {
    const r = hsh(i * 7.3 + 1);
    g.save();
    g.globalAlpha = alpha;
    if (id === "stealthrock") {
      // an angular stone hanging just above the floor, turning a little, with a faint warm glow round it
      const R = 13 + r * 8;
      const lift = (11 + (i % 3) * 5 + Math.sin(this.t * 1.7 + i * 1.9) * 3) * rise;
      const cy = y - lift - R * 0.8 * rise;
      g.fillStyle = `rgba(0,0,0,${0.3 * rise})`;
      g.beginPath();
      g.ellipse(x, y, R * 0.9, R * 0.3, 0, 0, Math.PI * 2);
      g.fill();
      const gl = g.createRadialGradient(x, cy, R * 0.4, x, cy, R * 1.9);
      gl.addColorStop(0, `rgba(240,200,120,${0.2 + 0.08 * Math.sin(this.t * 3 + i)})`);
      gl.addColorStop(1, "rgba(240,200,120,0)");
      g.save();
      g.globalCompositeOperation = "lighter";
      g.fillStyle = gl;
      g.beginPath();
      g.arc(x, cy, R * 1.9, 0, Math.PI * 2);
      g.fill();
      g.restore();
      const pts: [number, number][] = [];
      for (let k = 0; k < 8; k++) {
        const an = (k / 8) * Math.PI * 2 + i + this.t * 0.25;
        const rr = R * (0.7 + 0.5 * hsh(i * 13 + k)) * (k === 0 ? 1.3 : 1);
        pts.push([x + Math.cos(an) * rr * 0.9, cy + Math.sin(an) * rr]);
      }
      const rg = g.createLinearGradient(x - R, cy - R, x + R, cy + R);
      rg.addColorStop(0, "#e2cfa6");
      rg.addColorStop(0.5, "#8a7352");
      rg.addColorStop(1, "#3c2f20");
      g.fillStyle = rg;
      g.strokeStyle = "#2a2016";
      g.lineWidth = 1.6;
      g.beginPath();
      pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = "rgba(30,20,10,.35)";
      g.lineWidth = 1;
      g.beginPath();
      for (const k of [1, 3, 5]) { g.moveTo(x, cy); g.lineTo(pts[k]![0], pts[k]![1]); }
      g.stroke();
      g.fillStyle = "rgba(255,255,255,.7)";
      g.beginPath();
      g.arc(x - R * 0.3, cy - R * 0.35, R * 0.1, 0, Math.PI * 2);
      g.fill();
    } else {
      // three spikes in a cluster: a tall one and two leaning ones, steel (or glassy purple for the poisoned kind)
      const toxic = id === "toxicspikes";
      const S = 9 + r * 5;
      g.fillStyle = "rgba(0,0,0,.3)";
      g.beginPath();
      g.ellipse(x + 1, y + 1, S * 0.95, S * 0.3, 0, 0, Math.PI * 2);
      g.fill();
      for (const [j, hk] of [[-1, 0.7], [1, 0.78], [0, 1]] as const) {
        const bx = x + j * S * 0.55;
        const h = S * (1.9 + 0.5 * hsh(i * 5 + j + 3)) * hk * rise;
        const w = S * 0.26;
        const tx = bx + j * S * 0.28 + (hsh(i * 3 + j) - 0.5) * S * 0.3;
        const sg = g.createLinearGradient(bx - w, y, bx + w, y);
        if (toxic) { sg.addColorStop(0, "#f0c8ff"); sg.addColorStop(0.5, "#b259d6"); sg.addColorStop(1, "#4d2266"); }
        else { sg.addColorStop(0, "#f4f7fb"); sg.addColorStop(0.5, "#9aa6b5"); sg.addColorStop(1, "#444c58"); }
        g.fillStyle = sg;
        g.strokeStyle = toxic ? "#2d1040" : "#2a3038";
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(bx - w, y);
        g.lineTo(tx, y - h);
        g.lineTo(bx + w, y);
        g.closePath();
        g.fill();
        g.stroke();
        g.strokeStyle = "rgba(255,255,255,.6)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(bx - w * 0.4, y - 1);
        g.lineTo(tx, y - h);
        g.stroke();
        if (toxic && rise > 0.5) {
          // a bead of poison at the tip, glowing
          g.save();
          g.globalCompositeOperation = "lighter";
          const bg = g.createRadialGradient(tx, y - h, 0, tx, y - h, 6);
          bg.addColorStop(0, "rgba(230,170,255,.9)");
          bg.addColorStop(1, "rgba(180,90,220,0)");
          g.fillStyle = bg;
          g.beginPath();
          g.arc(tx, y - h, 6, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }
    }
    g.restore();
  }

  /** A tornado of fire, water or sand that stays where it landed: stacked turning rings that widen going up. */
  private drawWhirl(g: CanvasRenderingContext2D, z: State["zones"][number]) {
    const fx = z.mv.fx ?? z.mv.id;
    if (z.mv.id.startsWith("gmax")) return; // G-Max zones use their own art (the pixel effects); no fire-coloured rings
    const pal: Record<string, [string, string, string, string]> = {
      firespin: ["#ff5a1a", "#ffa62e", "#ffe27a", "#7a1c0c"],
      whirlpool: ["#2f8fe0", "#8fd2ff", "#ffffff", "#12407a"],
      sandtomb: ["#a8855a", "#d9bd8a", "#efe0b8", "#5c4128"],
    };
    const [c0, c1, c2, dark] = pal[fx] ?? pal.firespin!;
    const total = z.mv.linger ?? 2.5;
    const age = total - z.life;
    const grow = Math.min(1, age / 0.35);
    const fade = Math.min(1, z.life / 0.45);
    const R = z.r;
    if (SPEC_ART.has(fx)) {
      specLinger(g, fx, z, this.t, age, grow, fade, this.sctx, this.v3 ? (x, y, draw) => this.stand(g, x, y, draw) : undefined);
      return;
    }
    if (fx === "frenzyplant") {
      this.drawRoots(g, z, age, fade);
      return;
    }
    if (fx === "firespin") {
      this.drawFireSpin(g, z, grow, fade);
      return;
    }
    if (fx === "whirlpool") return; // drawn as an upright tornado by the signature-effects layer
    if (fx === "sandtomb") {
      this.drawWaterSand(g, z, fx, grow, fade);
      return;
    }
    // the other storms (Leaf Storm, Hurricane…) have their own look from the signature-effects layer; the rings below are
    // fire-coloured, and were drawn over them as a red-orange spinning line
    if (SIG_MOVES[fx]) return;
    g.save();
    g.globalAlpha = fade;
    // the footprint
    g.fillStyle = "rgba(0,0,0,.22)";
    g.beginPath();
    g.ellipse(z.x, z.y + 4, R * 1.05, R * 0.4, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = c1;
    g.globalAlpha = fade * 0.55;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(z.x, z.y, R, R * 0.36, 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = fade;
    const N = 12;
    for (let k = 0; k < N; k++) {
      const h = k / (N - 1);
      const cy = z.y - h * R * 2.5 * grow;
      const rx = R * (0.32 + 0.7 * h) * grow;
      const ry = rx * 0.3;
      const ph = this.t * (fx === "whirlpool" ? 5 : 7) + k * 0.75;
      g.lineCap = "round";
      g.strokeStyle = k % 3 === 0 ? c2 : k % 2 ? c0 : c1;
      g.lineWidth = 8 - h * 4;
      g.beginPath();
      g.ellipse(z.x, cy, rx, ry, 0, ph, ph + Math.PI * 1.25);
      g.stroke();
      g.strokeStyle = dark;
      g.globalAlpha = fade * 0.45;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(z.x, cy + 4, rx, ry, 0, ph + 0.4, ph + Math.PI * 1.1);
      g.stroke();
      g.globalAlpha = fade;
      if (fx === "firespin") {
        // flames spiking off the edge of each ring
        g.fillStyle = k % 2 ? c1 : c2;
        const ex = z.x + Math.cos(ph + Math.PI * 1.25) * rx;
        const ey = cy + Math.sin(ph + Math.PI * 1.25) * ry;
        g.beginPath();
        g.moveTo(ex - 4, ey);
        g.lineTo(ex + 1, ey - 12 - h * 6);
        g.lineTo(ex + 5, ey + 2);
        g.closePath();
        g.fill();
      }
    }
    g.restore();
    if (Math.random() < 0.5) {
      const an = Math.random() * Math.PI * 2;
      this.parts.push({ kind: "dot", x: z.x + Math.cos(an) * R * 0.9, y: z.y + Math.sin(an) * R * 0.3, vx: Math.cos(an + 1.6) * 90, vy: rnd(-200, -110), g: fx === "firespin" ? -40 : 120, life: 0.7, max: 0.7, size: rnd(2, 4), grow: 0, color: fx === "firespin" ? (Math.random() < 0.5 ? c1 : c2) : c1 });
    }
  }

  /** Frenzy Plant: a field of twisted thorny roots erupting out of the ground inside a green ring. */
  private drawRoots(g: CanvasRenderingContext2D, z: State["zones"][number], age: number, fade: number) {
    const R = z.r * 1.25;
    const seed = (n: number) => { const v = Math.sin(z.x * 12.9898 + z.y * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };
    g.save();
    g.globalAlpha = fade;
    g.fillStyle = "rgba(120,190,60,.14)";
    g.strokeStyle = "rgba(190,230,90,.7)";
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(z.x, z.y, R, R * 0.7, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = "rgba(60,40,20,.5)";
    for (let k = 0; k < 7; k++) { // cracks in the floor
      const a = seed(k + 90) * 6.28, l = R * (0.4 + seed(k + 91) * 0.5);
      g.beginPath(); g.moveTo(z.x, z.y); g.lineTo(z.x + Math.cos(a) * l, z.y + Math.sin(a) * l * 0.7); g.stroke();
    }
    const N = 26;
    const roots: { x: number; y: number; k: number }[] = [];
    for (let k = 0; k < N; k++) {
      const a = seed(k) * 6.283, d = Math.sqrt(seed(k + 40)) * R * 0.92;
      roots.push({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d * 0.7, k });
    }
    roots.sort((a, b) => a.y - b.y);
    for (const r of roots) {
      const delay = seed(r.k + 5) * 0.35;
      const up = Math.min(1, Math.max(0, (age - delay) / 0.3));
      if (up <= 0) continue;
      const h = (26 + seed(r.k + 7) * 26) * up;
      const sway = Math.sin(this.t * 3 + r.k) * 2.5;
      const twist = seed(r.k + 9) * 6;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([r.x + Math.sin(u * 5 + twist) * 5 * u + sway * u, r.y - u * h]); }
      g.lineCap = "round"; g.lineJoin = "round";
      g.strokeStyle = "#3b2a14"; g.lineWidth = 6.5;
      g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
      g.strokeStyle = "#9a7440"; g.lineWidth = 4;
      g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
      g.strokeStyle = "#c9a468"; g.lineWidth = 1.2;
      g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0] - 1, q[1]) : g.moveTo(q[0] - 1, q[1]))); g.stroke();
      g.fillStyle = "#6fae3a"; // leaf buds
      for (let i = 3; i < 8; i += 2) { const q = pts[i]!; const sd = i % 4 === 3 ? -1 : 1; g.beginPath(); g.ellipse(q[0] + sd * 4, q[1], 4, 2, sd * 0.6, 0, 6.3); g.fill(); }
      const t = pts[8]!; g.fillStyle = "#cfe87a"; g.beginPath(); g.arc(t[0], t[1], 2.4, 0, 6.3); g.fill();
    }
    g.restore();
    if (age < 0.5 && Math.random() < 0.7) this.parts.push({ kind: "dot", x: z.x + rnd(-R, R) * 0.9, y: z.y + rnd(-R, R) * 0.5, vx: rnd(-50, 50), vy: rnd(-160, -70), g: 360, life: 0.6, max: 0.6, size: rnd(2, 4), grow: 0, color: Math.random() < 0.5 ? "#8a6a3e" : "#6fae3a" });
  }

  /** A real wave: a rippled band that rolls outward from the caster with a scalloped crest and a fading wake. */
  private drawWaves(g: CanvasRenderingContext2D, dt: number) {
    if (!this.waves.length) return;
    const keep: typeof this.waves = [];
    const pal: Record<string, [string, string, string, string]> = {
      surf: ["#1d6fd1", "#59b4ff", "#ffffff", "#0d3a7a"],
      sludgewave: ["#5a2a86", "#9a4fd6", "#c6e86a", "#2b1048"],
      heatwave: ["#ff5a1a", "#ffa62e", "#fff0a8", "#8a1c08"],
      hypervoice: ["#e8e4d8", "#ffffff", "#ffffff", "#a9a395"],
      outrage: ["#8a1030", "#ff4d5a", "#ffd0a0", "#2a0612"],
      scales: ["#3d5a6c", "#9fd4e8", "#ffffff", "#16242d"],
      thunderwave: ["#b88a00", "#ffe14d", "#ffffff", "#4a3a00"],
    };
    for (const w of this.waves) {
      w.t += dt;
      if (w.t >= w.life) continue;
      keep.push(w);
      const k = w.t / w.life;
      const ease = 1 - Math.pow(1 - k, 2.2);
      const R = w.r * (0.25 + 1.0 * ease);
      const [c0, c1, c2, dk] = pal[w.kind] ?? pal.surf!;
      const fade = Math.min(1, (1 - k) * 2.2);
      const N = w.kind === "hypervoice" ? 0 : w.kind === "heatwave" ? 16 : w.kind === "outrage" ? 13 : w.kind === "scales" ? 28 : w.kind === "thunderwave" ? 20 : 11;
      const amp = w.kind === "heatwave" ? 7 : w.kind === "outrage" ? 13 : w.kind === "scales" ? 3.5 : w.kind === "thunderwave" ? 9 : 6 + R * 0.04;
      const rad = (a: number, off: number) => R + off + (N ? Math.sin(a * N + this.t * 10) * amp * (1 - k * 0.4) : 0);
      const thick = Math.max(10, w.r * 0.3) * (1 - k * 0.5);
      g.save();
      g.translate(w.x, w.y);
      g.scale(1, 0.78);
      g.globalAlpha = fade;
      const STEP = 0.07;
      const band = (inner: number, outer: number) => {
        g.beginPath();
        for (let a = 0; a <= Math.PI * 2 + STEP; a += STEP) g.lineTo(Math.cos(a) * rad(a, outer), Math.sin(a) * rad(a, outer));
        for (let a = Math.PI * 2; a >= -STEP; a -= STEP) g.lineTo(Math.cos(a) * rad(a, inner), Math.sin(a) * rad(a, inner));
        g.closePath();
      };
      // wake behind the crest
      const wake = g.createRadialGradient(0, 0, Math.max(1, R - thick * 2.6), 0, 0, R + 4);
      wake.addColorStop(0, "rgba(0,0,0,0)");
      wake.addColorStop(1, c0 + "aa");
      g.fillStyle = wake;
      g.beginPath(); g.arc(0, 0, R + 4, 0, Math.PI * 2); g.fill();
      // the body of the wave, dark rim first, then the bright face
      g.fillStyle = dk;
      band(-thick - 3, 6);
      g.fill();
      const gr = g.createRadialGradient(0, 0, Math.max(1, R - thick), 0, 0, R + 4);
      gr.addColorStop(0, c0); gr.addColorStop(0.7, c1); gr.addColorStop(1, c2);
      g.fillStyle = gr;
      band(-thick, 2);
      g.fill();
      // scalloped crest of foam
      g.strokeStyle = c2; g.lineWidth = 3.5; g.lineJoin = "round";
      g.beginPath();
      for (let a = 0; a <= Math.PI * 2 + STEP; a += STEP) g.lineTo(Math.cos(a) * rad(a, 5), Math.sin(a) * rad(a, 5));
      g.stroke();
      // a few trailing swell lines
      g.lineWidth = 1.8; g.globalAlpha = fade * 0.65;
      for (const off of [-thick - 12, -thick - 24]) {
        g.beginPath();
        for (let a = 0; a <= Math.PI * 2 + STEP; a += STEP) g.lineTo(Math.cos(a) * rad(a, off), Math.sin(a) * rad(a, off));
        g.stroke();
      }
      if (w.kind === "scales") { // chiming rings
        g.globalAlpha = fade; g.lineWidth = 2.5;
        for (let k = 0; k < 4; k++) { const rr = R * (0.35 + k * 0.2) - ((this.t * 60) % 14); g.beginPath(); g.arc(0, 0, Math.max(2, rr), 0, Math.PI * 2); g.stroke(); }
      }
      if (w.kind === "hypervoice") { // sound rings
        g.globalAlpha = fade; g.lineWidth = 3;
        for (const o of [0, -22, -44]) { g.beginPath(); g.arc(0, 0, Math.max(2, R + o), 0, Math.PI * 2); g.stroke(); }
      }
      g.restore();
      if (Math.random() < 0.9) {
        const a = Math.random() * Math.PI * 2;
        const px = w.x + Math.cos(a) * R, py = w.y + Math.sin(a) * R * 0.78;
        if (w.kind === "sludgewave") this.parts.push({ kind: "dot", x: px, y: py, vx: Math.cos(a) * 40, vy: rnd(-120, -40), g: 300, life: 0.5, max: 0.5, size: rnd(2.5, 5), grow: 0, color: Math.random() < 0.5 ? "#c6e86a" : "#9a4fd6" });
        else if (w.kind === "outrage") this.parts.push({ kind: "puff", x: px, y: py, vx: Math.cos(a) * 30, vy: rnd(-130, -60), g: 0, life: 0.5, max: 0.5, size: rnd(5, 9), grow: 8, color: Math.random() < 0.5 ? "#ff5a5a" : "#b24dff", edge: "#3a0a2a", seed: Math.floor(Math.random() * 99) });
        else if (w.kind === "scales") this.parts.push({ kind: "star", x: px, y: py, vx: Math.cos(a) * 60, vy: Math.sin(a) * 40, g: 0, life: 0.4, max: 0.4, size: rnd(3, 6), grow: 0, color: "#ffffff" });
        else if (w.kind === "heatwave") this.parts.push({ kind: "smoke", x: px, y: py, vx: Math.cos(a) * 30, vy: rnd(-90, -40), g: 0, life: 0.6, max: 0.6, size: rnd(6, 10), grow: 14, color: "#ffd9a0" });
        else this.parts.push({ kind: "dot", x: px, y: py, vx: Math.cos(a) * 50, vy: rnd(-140, -50), g: 340, life: 0.45, max: 0.45, size: rnd(1.8, 3.5), grow: 0, color: "#ffffff" });
      }
    }
    this.waves = keep;
  }

  /** A fancy beam for the big line attacks: pulsing glow, twin spiralling strands, travelling pulses, sparkles, a charge orb at the source and a flare where it lands. */
  /** Line strikes (Hydro Cannon, Overheat, Solar Beam...) in the player views: a tube of the beam hangs at mouth height. A flat ribbon is
   *  edge-on from behind, so the beam is also drawn as a run of glowing rings facing the camera, far ones first, which read from any angle. */
  private beamQ: { z: State["zones"][number]; a: number }[] = [];
  private drawLiftedBeams(g: CanvasRenderingContext2D) {
    for (const { z, a } of this.beamQ) {
      const big = z.mv.id === "hydrocannon" || z.mv.id === "overheat" || (z.mv.power ?? 0) >= 2.5;
      const zz = { ...z, r: z.r * (big ? 1.7 : 1.2) };
      const L = Math.hypot(z.x2 - z.x, z.y2 - z.y) || 1;
      const ux = (z.x2 - z.x) / L, uy = (z.y2 - z.y) / L, nx = -uy, ny = ux;
      const [c0, c1, c2] = BEAM_PAL[z.type] ?? BEAM_PAL.Normal!;
      const mo = this.mouthOf(z.owner);
      const mh = mo ? Math.max(22, Math.min(58, 34 * (mo.frac / 0.55))) : 34; // mouth height
      const n = Math.max(2, Math.min(8, Math.ceil(L / 60)));
      // the ribbon at three heights, so it has some body from the side
      for (let i = 0; i < n; i++) {
        const d0 = i === 0 ? -60 : (L * i) / n - 2, d1 = i === n - 1 ? L + 60 : (L * (i + 1)) / n + 2, dm = (L * (i + 0.5)) / n;
        for (const [lf, al] of [[mh - 18, 0.5], [mh, 1], [mh + 18, 0.5]] as const) {
          this.at(g, z.x + ux * dm, z.y + uy * dm, "fl", () => {
            g.save();
            g.beginPath();
            g.moveTo(z.x + ux * d0 + nx * 200, z.y + uy * d0 + ny * 200); g.lineTo(z.x + ux * d1 + nx * 200, z.y + uy * d1 + ny * 200);
            g.lineTo(z.x + ux * d1 - nx * 200, z.y + uy * d1 - ny * 200); g.lineTo(z.x + ux * d0 - nx * 200, z.y + uy * d0 - ny * 200);
            g.closePath(); g.clip();
            g.globalCompositeOperation = "lighter";
            this.drawFancyBeam(g, zz, a * al);
            g.restore();
          }, "p", lf);
        }
      }
      // rings facing the camera, far to near
      const m = Math.max(3, Math.min(16, Math.floor(L / 34)));
      const pts: { d: number; x: number; y: number; dep: number }[] = [];
      for (let k = 0; k < m; k++) { const d = 90 + ((L - 90) * k) / m + ((this.t * 260) % ((L - 90) / m)); const x = z.x + ux * d, y = z.y + uy * d; pts.push({ d, x, y, dep: this.proj3(x, y)?.depth ?? 0 }); }
      pts.sort((p, q) => q.dep - p.dep);
      for (const p of pts) {
        const wob = 1 + Math.sin(this.t * 22 + p.d * 0.05) * 0.08;
        this.at(g, p.x, p.y, "bb", () => {
          const R = z.r * (big ? 1.05 : 0.8) * wob;
          g.save();
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = a;
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.5);
          gr.addColorStop(0, c2); gr.addColorStop(0.35, c1); gr.addColorStop(0.7, c0); gr.addColorStop(1, "rgba(0,0,0,0)");
          g.translate(p.x, p.y);
          g.fillStyle = gr; g.globalAlpha = a * 0.5; g.beginPath(); g.arc(0, 0, R * 1.5, 0, Math.PI * 2); g.fill();
          g.globalAlpha = a * 0.9; g.strokeStyle = c1; g.lineWidth = 3.5; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
          g.strokeStyle = c2; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, R * 0.72, this.t * 9 + p.d, this.t * 9 + p.d + 4.2); g.stroke();
          g.restore();
        }, "p", 34);
      }
    }
    this.beamQ.length = 0;
  }

  private drawFancyBeam(g: CanvasRenderingContext2D, z: State["zones"][number], a: number) {
    if (z.type === "Dragon" && this.drawDragonBeam(g, z, a)) return;
    if (drawBeamStyle(g, z.mv.id, z, a, this.t, BEAM_PAL[z.type] ?? BEAM_PAL.Normal!)) return;
    const pal = BEAM_PAL;
    const [c0, c1, c2] = pal[z.type] ?? pal.Normal!;
    const ang = Math.atan2(z.y2 - z.y, z.x2 - z.x);
    const L = Math.hypot(z.x2 - z.x, z.y2 - z.y);
    const t = this.t;
    const W = z.r * (0.8 + Math.sin(t * 40) * 0.06) * (a > 0.8 ? 1 : 0.4 + a * 0.75);
    g.translate(z.x, z.y);
    g.rotate(ang);
    g.lineCap = "round";
    // outer halo, a soft gradient across the beam
    const cg = g.createLinearGradient(0, -W * 1.8, 0, W * 1.8);
    cg.addColorStop(0, "rgba(0,0,0,0)"); cg.addColorStop(0.5, c0); cg.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = a * 0.55; g.fillStyle = cg; g.fillRect(0, -W * 1.8, L, W * 3.6);
    g.globalAlpha = a * 0.85; g.fillStyle = c0; g.fillRect(0, -W * 0.85, L, W * 1.7);
    g.globalAlpha = a; g.fillStyle = c1; g.fillRect(0, -W * 0.5, L, W);
    // twin spiral strands
    for (const ph of [0, Math.PI]) {
      g.strokeStyle = ph ? c2 : c1; g.lineWidth = 2.6; g.globalAlpha = a * 0.9;
      g.beginPath();
      for (let d = 0; d <= L; d += 6) { const y = Math.sin(d * 0.045 - t * 26 + ph) * W * 1.05; if (d === 0) g.moveTo(d, y); else g.lineTo(d, y); }
      g.stroke();
    }
    // white-hot core
    g.globalAlpha = a; g.fillStyle = c2; g.fillRect(0, -W * 0.2, L, W * 0.4);
    // pulses sliding down the beam
    g.fillStyle = c2; g.globalAlpha = a * 0.9;
    for (let d = (t * 520) % 80; d < L; d += 80) { g.beginPath(); g.ellipse(d, 0, 14, W * 0.62, 0, 0, Math.PI * 2); g.fill(); }
    // rings (psychic/dragon/fairy get extra)
    if (z.type === "Psychic" || z.type === "Dragon" || z.type === "Fairy") {
      g.strokeStyle = c2; g.lineWidth = 2.5;
      for (let d = (t * 300) % 54; d < L; d += 54) { g.beginPath(); g.ellipse(d, 0, W * 0.25, W * 1.5, 0, 0, Math.PI * 2); g.stroke(); }
    }
    // motes drifting off the beam
    g.fillStyle = c2;
    for (let k = 0; k < 18; k++) {
      const d = (k * 61 + t * 160 * (1 + (k % 3) * 0.3)) % Math.max(30, L);
      const y = Math.sin(k * 7.3 + t * 5) * W * 1.9;
      g.globalAlpha = a * (0.5 + 0.5 * Math.sin(k + t * 20));
      g.beginPath(); g.arc(d, y, 1.6 + (k % 3) * 0.7, 0, Math.PI * 2); g.fill();
    }
    // charge orb at the source and a flare where it lands
    for (const [x, r] of [[0, W * 2.2], [L, W * 2.6]] as const) {
      const rg = g.createRadialGradient(x, 0, 0, x, 0, r);
      rg.addColorStop(0, "#fff"); rg.addColorStop(0.35, c1); rg.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = a; g.fillStyle = rg; g.beginPath(); g.arc(x, 0, r, 0, Math.PI * 2); g.fill();
    }
    // starburst at the end
    g.strokeStyle = c2; g.lineWidth = 2; g.globalAlpha = a * 0.8;
    for (let i = 0; i < 8; i++) { const aa = (i / 8) * Math.PI * 2 + t * 6; g.beginPath(); g.moveTo(L + Math.cos(aa) * W, Math.sin(aa) * W); g.lineTo(L + Math.cos(aa) * W * 2.6, Math.sin(aa) * W * 2.6); g.stroke(); }
    if (Math.random() < 0.8) { const d = Math.random() * L; this.parts.push({ kind: "dot", x: z.x + Math.cos(ang) * d + rnd(-6, 6), y: z.y + Math.sin(ang) * d + rnd(-6, 6), vx: rnd(-60, 60), vy: rnd(-80, -10), g: 0, life: 0.5, max: 0.5, size: rnd(2, 4), grow: 0, color: Math.random() < 0.5 ? c1 : c0 }); }
  }

  /** Each big dragon beam has its own look. Returns false for any other move. */
  private drawDragonBeam(g: CanvasRenderingContext2D, z: State["zones"][number], a: number): boolean {
    const id = z.mv.fx ?? z.mv.id;
    if (!["spacialrend", "roaroftime", "coreenforcer", "eternabeam"].includes(id)) return false;
    const ang = Math.atan2(z.y2 - z.y, z.x2 - z.x);
    const L = Math.hypot(z.x2 - z.x, z.y2 - z.y);
    const t = this.t;
    const grow = a > 0.8 ? 1 : 0.35 + a * 0.8;
    g.translate(z.x, z.y);
    g.rotate(ang);
    g.lineCap = "round"; g.lineJoin = "round";
    const hash = (n: number) => { const v = Math.sin(n * 91.7 + Math.floor(t * 18) * 3.1) * 43758.5453; return v - Math.floor(v); };
    const star = (x: number, y: number, r: number, col: string) => {
      g.fillStyle = col; g.beginPath();
      g.moveTo(x, y - r); g.lineTo(x + r * 0.25, y - r * 0.25); g.lineTo(x + r, y); g.lineTo(x + r * 0.25, y + r * 0.25);
      g.lineTo(x, y + r); g.lineTo(x - r * 0.25, y + r * 0.25); g.lineTo(x - r, y); g.lineTo(x - r * 0.25, y - r * 0.25);
      g.closePath(); g.fill();
    };
    if (id === "spacialrend") {
      // a tear in space: a black rift with jagged white-blue edges, light leaking out and shards drifting
      const W = z.r * 1.15 * grow;
      const edge = (side: number) => { const pts: [number, number][] = []; for (let d = 0; d <= L; d += 16) pts.push([d, side * (W * (0.55 + 0.45 * hash(d * 0.13 + side))) ]); return pts; };
      const up = edge(-1), dn = edge(1).reverse();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = a * 0.5;
      const gl = g.createLinearGradient(0, -W * 2.4, 0, W * 2.4);
      gl.addColorStop(0, "rgba(0,0,0,0)"); gl.addColorStop(0.5, "#6fb0ff"); gl.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gl; g.fillRect(0, -W * 2.4, L, W * 4.8);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = a;
      g.fillStyle = "#07021c";
      g.beginPath(); up.forEach((p2, i) => (i ? g.lineTo(p2[0], p2[1]) : g.moveTo(p2[0], p2[1]))); dn.forEach((p2) => g.lineTo(p2[0], p2[1])); g.closePath(); g.fill();
      g.globalCompositeOperation = "lighter";
      for (const [pts, wd, cc] of [[up, 5, "#7fd0ff"], [dn, 5, "#7fd0ff"], [up, 1.8, "#ffffff"], [dn, 1.8, "#ffffff"]] as const) {
        g.strokeStyle = cc; g.lineWidth = wd; g.beginPath(); pts.forEach((p2, i) => (i ? g.lineTo(p2[0], p2[1]) : g.moveTo(p2[0], p2[1]))); g.stroke();
      }
      // stars seen through the rift
      for (let k = 0; k < 26; k++) star((k * 53 + t * 40) % Math.max(30, L), (hash(k) - 0.5) * W * 1.1, 1.5 + hash(k + 9) * 2.2, "#ffffff");
      // shards peeling off the edges
      g.fillStyle = "#bfe3ff";
      for (let k = 0; k < 12; k++) { const d = (k * 79 + t * 120) % Math.max(30, L); const y = (k % 2 ? 1 : -1) * (W * 1.2 + Math.sin(k + t * 6) * 10); g.save(); g.translate(d, y); g.rotate(k + t * 3); g.fillRect(-4, -2, 8, 4); g.restore(); }
    } else if (id === "roaroftime") {
      // a golden-violet time beam with clock faces sliding down it
      const W = z.r * 1.3 * grow;
      g.globalCompositeOperation = "lighter";
      const bg = g.createLinearGradient(0, -W * 2, 0, W * 2);
      bg.addColorStop(0, "rgba(120,60,255,0)"); bg.addColorStop(0.35, "rgba(160,110,255,.7)"); bg.addColorStop(0.5, "#ffe9a0"); bg.addColorStop(0.65, "rgba(160,110,255,.7)"); bg.addColorStop(1, "rgba(120,60,255,0)");
      g.globalAlpha = a; g.fillStyle = bg; g.fillRect(0, -W * 2, L, W * 4);
      g.fillStyle = "#fff6d8"; g.fillRect(0, -W * 0.28, L, W * 0.56);
      for (let d = (t * 260) % 120 + 30; d < L; d += 120) {
        g.strokeStyle = "#ffe08a"; g.lineWidth = 3; g.beginPath(); g.arc(d, 0, W * 1.45, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 2;
        for (let k = 0; k < 12; k++) { const aa = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(d + Math.cos(aa) * W * 1.45, Math.sin(aa) * W * 1.45); g.lineTo(d + Math.cos(aa) * W * 1.2, Math.sin(aa) * W * 1.2); g.stroke(); }
        g.strokeStyle = "#ffffff"; g.lineWidth = 3; // two hands, turning
        g.beginPath(); g.moveTo(d, 0); g.lineTo(d + Math.cos(t * 7 + d) * W * 1.0, Math.sin(t * 7 + d) * W * 1.0); g.stroke();
        g.beginPath(); g.moveTo(d, 0); g.lineTo(d + Math.cos(t * 1.4 + d) * W * 0.65, Math.sin(t * 1.4 + d) * W * 0.65); g.stroke();
      }
      for (let k = 0; k < 16; k++) star((k * 67 + t * 90) % Math.max(30, L), Math.sin(k * 3 + t * 4) * W * 1.7, 2 + (k % 3), k % 2 ? "#ffe9a0" : "#d9c2ff");
    } else if (id === "coreenforcer") {
      // Zygarde's green-and-black cell beam: hexagon rings sliding along a toxic-green beam
      const W = z.r * 1.0 * grow;
      g.globalAlpha = a; g.globalCompositeOperation = "source-over";
      g.fillStyle = "#06180f"; g.fillRect(0, -W * 1.35, L, W * 2.7);
      g.globalCompositeOperation = "lighter";
      const bg = g.createLinearGradient(0, -W * 1.3, 0, W * 1.3);
      bg.addColorStop(0, "rgba(40,255,140,0)"); bg.addColorStop(0.5, "#5dffa0"); bg.addColorStop(1, "rgba(40,255,140,0)");
      g.fillStyle = bg; g.fillRect(0, -W * 1.3, L, W * 2.6);
      g.fillStyle = "#e9ffe9"; g.fillRect(0, -W * 0.22, L, W * 0.44);
      const hex = (cx: number, r: number) => { g.beginPath(); for (let k = 0; k < 6; k++) { const aa = (k / 6) * Math.PI * 2 + Math.PI / 6; const px = cx + Math.cos(aa) * r * 0.55, py = Math.sin(aa) * r; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); };
      for (let d = (t * 340) % 70; d < L; d += 70) { g.strokeStyle = "#b8ffd8"; g.lineWidth = 3; hex(d, W * 1.35); g.stroke(); g.strokeStyle = "#2cdc78"; g.lineWidth = 1.5; hex(d, W * 0.9); g.stroke(); }
      g.fillStyle = "#ffb04d"; // orange cell sparks
      for (let k = 0; k < 14; k++) { g.globalAlpha = a * (0.4 + 0.6 * hash(k)); g.beginPath(); g.arc((k * 47 + t * 220) % Math.max(30, L), Math.sin(k * 5 + t * 8) * W * 1.5, 2.2, 0, Math.PI * 2); g.fill(); }
    } else {
      // Eternabeam: a vast beam of violet and crimson, two thick counter-turning ribbons, falling stars and a huge flare
      const W = z.r * 1.8 * grow;
      g.globalCompositeOperation = "lighter";
      const bg = g.createLinearGradient(0, -W * 1.7, 0, W * 1.7);
      bg.addColorStop(0, "rgba(120,40,255,0)"); bg.addColorStop(0.28, "rgba(150,60,255,.6)"); bg.addColorStop(0.5, "#ff6a8a"); bg.addColorStop(0.72, "rgba(150,60,255,.6)"); bg.addColorStop(1, "rgba(120,40,255,0)");
      g.globalAlpha = a; g.fillStyle = bg; g.fillRect(0, -W * 1.7, L, W * 3.4);
      g.fillStyle = "#ffd6e0"; g.fillRect(0, -W * 0.45, L, W * 0.9);
      g.fillStyle = "#ffffff"; g.fillRect(0, -W * 0.2, L, W * 0.4);
      for (const [ph, cc] of [[0, "#ff9ab8"], [Math.PI, "#b99cff"]] as const) {
        g.strokeStyle = cc; g.lineWidth = 5; g.beginPath();
        for (let d = 0; d <= L; d += 7) { const y = Math.sin(d * 0.03 - t * 18 + ph) * W * 1.1; d ? g.lineTo(d, y) : g.moveTo(d, y); }
        g.stroke();
      }
      for (let k = 0; k < 22; k++) star((k * 41 + t * 260) % Math.max(30, L), Math.sin(k * 2.7 + t * 3) * W * 1.7, 2.5 + (k % 4), k % 2 ? "#ffffff" : "#ffb3c8");
      g.strokeStyle = "#ffd6e0"; g.lineWidth = 2.5;
      for (let d = (t * 200) % 90 + 20; d < L; d += 90) { g.beginPath(); g.ellipse(d, 0, W * 0.3, W * 1.5, 0, 0, Math.PI * 2); g.stroke(); }
    }
    // source orb and the flare at the end, in the beam's colours
    const [c1, c2] = id === "spacialrend" ? ["#7fd0ff", "#ffffff"] : id === "roaroftime" ? ["#ffe08a", "#fff6d8"] : id === "coreenforcer" ? ["#5dffa0", "#e9ffe9"] : ["#ff6a8a", "#ffffff"];
    g.globalCompositeOperation = "lighter"; g.globalAlpha = a;
    for (const [x, rr] of [[0, z.r * 2.4], [L, z.r * 3.2]] as const) {
      const rg = g.createRadialGradient(x, 0, 0, x, 0, rr);
      rg.addColorStop(0, c2); rg.addColorStop(0.4, c1); rg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(x, 0, rr, 0, Math.PI * 2); g.fill();
    }
    if (Math.random() < 0.9) { const d = Math.random() * L; this.parts.push({ kind: "dot", x: z.x + Math.cos(ang) * d + rnd(-8, 8), y: z.y + Math.sin(ang) * d + rnd(-8, 8), vx: rnd(-80, 80), vy: rnd(-90, -10), g: 0, life: 0.55, max: 0.55, size: rnd(2, 4.5), grow: 0, color: Math.random() < 0.5 ? c1 : c2 }); }
    return true;
  }

  /** Dragon rushes with their own look: a roaring dragon head (Dragon Rush), triple claw slashes (Dragon Claw), a sweeping tail (Dragon Tail). */
  /** Greninja's water blade: a kunai of rippling water with a ring at the grip, swung in its hand during contact moves (see drawWaterKunai). */
  /** Greninja keeps its water blade in hand for a moment after any physical move (not just dashes). */
  private bladeHold = new Map<number, { until: number; dir: number }>();
  /** Fighters held in ghostly shackles (Spirit Shackle): when it began and how long it lasts. */
  private shackled = new Map<number, { t0: number; dur: number }>();
  private drawWaterBlade(g: CanvasRenderingContext2D, f: Fighter, hold?: { until: number; dir: number }) {
    const d = f.dash ?? (hold ? { dx: Math.cos(hold.dir), dy: Math.sin(hold.dir), t: Math.max(0, 0.55 - (hold.until - this.t)), total: 0.55 } : null);
    if (!d) return;
    const p = Math.min(1, d.t / Math.max(0.01, d.total));
    const side = d.dx >= 0 ? 1 : -1;
    // it is raised, then swept across the way the move goes
    const ang = Math.atan2(d.dy, d.dx) + side * (-1.1 + p * 2.2) * Math.min(1, p * 6 + 0.35);
    const hx = f.x + d.dx * f.r * 0.8, hy = f.y - f.r * (this.v3 ? 1.1 : 0.25) + d.dy * f.r * 0.8;
    const L = f.r * 3.4;
    g.save();
    g.translate(hx, hy);
    g.rotate(ang);
    drawWaterKunai(g, L, this.t);
    g.restore();
    // droplets and glitter flung off the point as it sweeps
    const tx = hx + Math.cos(ang) * L, ty = hy + Math.sin(ang) * L;
    if (Math.random() < 0.8) {
      const tg = ang + side * Math.PI / 2;
      this.parts.push({ kind: Math.random() < 0.5 ? "dot" : "star", x: tx, y: ty, vx: Math.cos(tg) * rnd(60, 190) + rnd(-30, 30), vy: Math.sin(tg) * rnd(60, 190) + rnd(-30, 30), g: 160, life: rnd(0.3, 0.6), max: 0.6, size: rnd(1.6, 3.4), grow: 0, color: Math.random() < 0.5 ? "#e9f8ff" : "#8fd8ff", rot: 0, vr: 10 });
    }
  }

  /** Spirit Shackle: iron manacles of ghost-light clamp the body, with chains pulled taut to the ground on every side. */
  private drawShackles(g: CanvasRenderingContext2D, f: Fighter) {
    const sh = this.shackled.get(f.id);
    if (!sh) return;
    const age = this.t - sh.t0;
    if (age > sh.dur + 0.05 || !f.alive) { this.shackled.delete(f.id); return; }
    const snap = Math.min(1, age / 0.18), out = Math.min(1, Math.max(0, (sh.dur - age) / 0.25)), a = out * (0.75 + Math.sin(this.t * 14) * 0.12);
    const R = f.r * 1.15 * (1.6 - 0.6 * snap), cy = f.y - f.r * 0.5;
    const link = (x: number, y: number, ang: number, w: number, h: number) => {
      g.save(); g.translate(x, y); g.rotate(ang);
      g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    };
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = a;
    g.lineCap = "round";
    // chains out to four anchors on the ground, each a run of interlocking links
    const anchors = [[-1, 0.55], [1, 0.55], [-0.75, -0.7], [0.75, -0.7]];
    for (const [ax, ay] of anchors) {
      const x1 = f.x + ax! * f.r * 0.9, y1 = cy + (ay! > 0 ? f.r * 0.35 : -f.r * 0.2);
      const x2 = f.x + ax! * f.r * 3.6, y2 = f.y + ay! * f.r * 1.7 + f.r * 0.3;
      const n = 6, tt = Math.min(1, snap * 1.4);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * tt, x = x1 + (x2 - x1) * u, y = y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * 4, ang = Math.atan2(y2 - y1, x2 - x1) + (i % 2 ? Math.PI / 2 : 0);
        g.strokeStyle = "rgba(120,80,220,.55)"; g.lineWidth = 4.5; link(x, y, ang, 6, 3.4);
        g.strokeStyle = "#e2d4ff"; g.lineWidth = 1.6; link(x, y, ang, 6, 3.4);
      }
      if (tt >= 1) { // the stake it is pinned to
        g.fillStyle = "#cdb8ff"; g.beginPath(); g.arc(x2, y2, 4.2, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "rgba(160,120,255,.6)"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x2, y2, 9, 4.5, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    // the two cuffs round the body: a thick violet band edged in pale light, a buckle on the front
    for (const [dy, k] of [[0.35, 1], [-0.35, 0.82]] as const) {
      const y = cy + dy * f.r, rx = R * k, ry = R * k * 0.34;
      g.strokeStyle = "rgba(100,60,210,.65)"; g.lineWidth = 9; g.beginPath(); g.ellipse(f.x, y, rx, ry, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "#e9deff"; g.lineWidth = 2.4; g.beginPath(); g.ellipse(f.x, y, rx, ry, 0, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(f.x, y + ry, 3.6, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    if (Math.random() < 0.25) this.parts.push({ kind: "spark", x: f.x + rnd(-R, R), y: cy + rnd(-f.r * 0.5, f.r * 0.6), vx: rnd(-12, 12), vy: rnd(-45, -15), g: 0, life: 0.6, max: 0.6, size: rnd(1.5, 2.8), grow: 0, color: "#cdb8ff", rot: 0, vr: 0 });
  }

  /** Brave Bird: the whole body is wrapped in a great glowing bird, wings swept back, that dives at the foe. */
  private drawBirdDash(g: CanvasRenderingContext2D, f: Fighter) {
    const d = f.dash;
    if (!d) return;
    const ang = Math.atan2(d.dy, d.dx), p = Math.min(1, d.t / Math.max(0.01, d.total)), t = this.t;
    const s = Math.max(44, f.r * 3.3), flap = Math.sin(t * 24) * 0.16, fade = Math.min(1, d.t * 14) * (1 - Math.max(0, p - 0.8) * 4);
    const cy = f.y - f.r * 0.3 - (f.air ?? 0) * (this.v3 ? 0 : 0.5);
    g.save();
    g.translate(f.x, cy);
    g.rotate(ang);
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round"; g.lineJoin = "round";
    // the aura
    const au = g.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 2.1);
    au.addColorStop(0, "rgba(140,210,255,.35)"); au.addColorStop(0.5, "rgba(70,150,255,.3)"); au.addColorStop(1, "rgba(40,90,255,0)");
    g.globalAlpha = 0.9 * fade;
    g.fillStyle = au; g.beginPath(); g.arc(-s * 0.1, 0, s * 2.1, 0, Math.PI * 2); g.fill();
    // wings, swept back, feathered edge
    g.globalAlpha = 0.85 * fade;
    for (const k of [-1, 1]) {
      const wg = g.createLinearGradient(s * 0.3, 0, -s * 1.5, k * s * 1.3);
      wg.addColorStop(0, "#bfe6ff"); wg.addColorStop(0.5, "#4aa8ff"); wg.addColorStop(1, "rgba(60,110,255,.12)");
      g.fillStyle = wg; g.strokeStyle = "#dff3ff"; g.lineWidth = 2.5;
      const tip = s * (1.35 + flap * (k > 0 ? 1 : 1));
      g.beginPath();
      g.moveTo(s * 0.35, k * s * 0.15);
      g.quadraticCurveTo(-s * 0.1, k * s * (0.7 + flap), -s * 1.05, k * tip);
      for (let i = 0; i < 4; i++) { // the feather tips
        const u = i / 3;
        g.lineTo(-s * (1.05 + 0.35 * u) + s * 0.1, k * (tip - s * (0.28 + u * 0.3)));
        g.lineTo(-s * (1.3 + 0.2 * u), k * (tip - s * (0.12 + u * 0.3)));
      }
      g.lineTo(-s * 0.55, k * s * 0.18);
      g.closePath(); g.fill(); g.stroke();
    }
    // tail
    g.strokeStyle = "#7cc4ff"; g.lineWidth = 4;
    for (const k of [-0.28, 0, 0.28]) { g.beginPath(); g.moveTo(-s * 0.7, 0); g.lineTo(-s * 1.7, k * s * 1.2 + Math.sin(t * 20 + k * 9) * 3); g.stroke(); }
    // body, head and beak
    const bg = g.createLinearGradient(-s * 0.8, 0, s * 1.3, 0);
    bg.addColorStop(0, "rgba(70,150,255,.5)"); bg.addColorStop(0.6, "#8fd0ff"); bg.addColorStop(1, "#d8f0ff");
    g.fillStyle = bg; g.strokeStyle = "#ffffff"; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(s * 1.3, 0);
    g.quadraticCurveTo(s * 0.9, -s * 0.34, s * 0.3, -s * 0.34);
    g.quadraticCurveTo(-s * 0.7, -s * 0.34, -s * 0.9, 0);
    g.quadraticCurveTo(-s * 0.7, s * 0.34, s * 0.3, s * 0.34);
    g.quadraticCurveTo(s * 0.9, s * 0.34, s * 1.3, 0);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#ffd24a"; g.beginPath(); g.moveTo(s * 1.45, 0); g.lineTo(s * 1.1, -s * 0.1); g.lineTo(s * 1.1, s * 0.1); g.closePath(); g.fill();
    g.fillStyle = "#ff4a3a"; g.beginPath(); g.arc(s * 0.82, -s * 0.12, s * 0.07, 0, Math.PI * 2); g.fill();
    g.restore();
    // feathers shed behind
    if (Math.random() < 0.9) {
      const bx = f.x - Math.cos(ang) * s * 1.4, by = f.y - Math.sin(ang) * s * 1.4;
      for (let i = 0; i < 2; i++) this.parts.push({ kind: "streak", x: bx + rnd(-s * 0.5, s * 0.5) * -Math.sin(ang), y: by + rnd(-s * 0.5, s * 0.5) * Math.cos(ang), vx: -Math.cos(ang) * rnd(60, 180), vy: -Math.sin(ang) * rnd(60, 180) - 20, g: 40, life: rnd(0.3, 0.6), max: 0.6, size: rnd(2, 4), grow: 0, color: i ? "#ffffff" : "#9fd6ff", rot: ang, vr: 0 } as unknown as Parti);
    }
  }

  private drawDragonDash(g: CanvasRenderingContext2D, f: Fighter) {
    const d = f.dash;
    if (!d) return;
    const id = d.mv.fx ?? d.mv.id;
    const ang = Math.atan2(d.dy, d.dx);
    const p = Math.min(1, d.t / Math.max(0.01, d.total));
    const shadow = id === "shadowclaw";
    const t = this.t;
    const s = f.r * 1.7;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round"; g.lineJoin = "round";
    if (id === "dragonrush") {
      g.translate(f.x + d.dx * f.r * 1.9, f.y - f.r * 0.35 + d.dy * f.r * 1.9);
      g.rotate(ang);
      const fade = 0.9 - p * 0.3;
      g.globalAlpha = fade * 0.5;
      const aura = g.createRadialGradient(0, 0, 0, 0, 0, s * 1.9);
      aura.addColorStop(0, "rgba(120,200,255,.7)"); aura.addColorStop(1, "rgba(90,60,255,0)");
      g.fillStyle = aura; g.beginPath(); g.arc(0, 0, s * 1.9, 0, Math.PI * 2); g.fill();
      // the head: snout, jaw, horns and a glowing eye
      g.globalAlpha = fade;
      const gr = g.createLinearGradient(-s, 0, s, 0);
      gr.addColorStop(0, "rgba(122,92,255,.2)"); gr.addColorStop(0.6, "#6f8bff"); gr.addColorStop(1, "#4fe3ff");
      g.fillStyle = gr; g.strokeStyle = "#e8f7ff"; g.lineWidth = 2;
      const jaw = 0.18 + Math.abs(Math.sin(t * 16)) * 0.2;
      g.beginPath(); // upper head and horns
      g.moveTo(s * 1.05, -s * 0.05); g.lineTo(s * 0.35, -s * 0.5); g.lineTo(-s * 0.1, -s * 0.62); g.lineTo(-s * 0.55, -s * 1.15); g.lineTo(-s * 0.55, -s * 0.45);
      g.lineTo(-s * 1.1, -s * 0.5); g.lineTo(-s * 0.95, 0); g.lineTo(s * 0.2, 0); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); // lower jaw, opening and closing
      g.moveTo(s * 0.9, s * jaw); g.lineTo(s * 0.15, s * (0.1 + jaw)); g.lineTo(-s * 0.9, s * 0.25); g.lineTo(-s * 0.5, s * 0.55); g.lineTo(s * 0.1, s * (0.5 + jaw)); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(s * 0.8, s * 0.02); g.lineTo(s * 0.7, s * 0.2); g.lineTo(s * 0.6, s * 0.02); g.fill();
      g.beginPath(); g.arc(s * 0.1, -s * 0.28, s * 0.09, 0, Math.PI * 2); g.fill();
      // streaming ribbons from the neck
      for (const k of [-1, 1]) { g.strokeStyle = k > 0 ? "#7a5cff" : "#4fe3ff"; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 8; i++) { const u = i / 8; const x = -s * (0.9 + u * 2.2), y = k * s * (0.25 + u * 0.35) + Math.sin(t * 20 + u * 6 + k) * 6; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    } else if (id === "nuzzle") {
      // a cheek-full of sparks: a burst of little yellow bolts and a bright flash at the contact
      g.translate(f.x + d.dx * f.r * 1.5, f.y - f.r * 0.2 + d.dy * f.r * 1.5);
      g.rotate(ang);
      g.globalAlpha = 1 - p * 0.5;
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, s);
      rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.5, "#ffe14d"); rg.addColorStop(1, "rgba(255,200,0,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#fff3a0"; g.lineWidth = 2.5;
      for (let i = 0; i < 7; i++) { const aa = (i / 7) * Math.PI * 2 + t * 9; g.beginPath(); g.moveTo(Math.cos(aa) * s * 0.4, Math.sin(aa) * s * 0.4); g.lineTo(Math.cos(aa + 0.25) * s * 0.8, Math.sin(aa + 0.25) * s * 0.8); g.lineTo(Math.cos(aa - 0.1) * s * 1.1, Math.sin(aa - 0.1) * s * 1.1); g.lineTo(Math.cos(aa + 0.2) * s * 1.5, Math.sin(aa + 0.2) * s * 1.5); g.stroke(); }
    } else if (id === "thunderpunch") {
      // a fist crackling with lightning: bolts wrap around it and arc off at the impact
      g.translate(f.x + d.dx * f.r * 1.7, f.y - f.r * 0.2 + d.dy * f.r * 1.7);
      g.rotate(ang);
      g.globalAlpha = 1 - p * 0.4;
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, s * 1.2);
      rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.4, "#ffe14d"); rg.addColorStop(1, "rgba(255,200,0,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, s * 1.2, 0, Math.PI * 2); g.fill();
      const sd = Math.floor(t * 30);
      g.strokeStyle = "#fff6a0"; g.lineWidth = 3;
      for (let b = 0; b < 5; b++) { g.beginPath(); g.moveTo(0, 0); for (let i = 1; i <= 4; i++) { const v = Math.sin((b * 7 + i) * 12.9 + sd * 78.2) * 43758.5; const jj = v - Math.floor(v) - 0.5; const aa = (b / 5) * Math.PI * 2 + jj * 0.6; g.lineTo(Math.cos(aa) * s * 0.4 * i, Math.sin(aa) * s * 0.4 * i); } g.stroke(); }
    } else if (id === "strength") {
      // a crushing blow: expanding dust and shock rings with flying rubble
      g.translate(f.x + d.dx * f.r * 1.7, f.y + d.dy * f.r * 1.7);
      g.globalCompositeOperation = "source-over";
      for (let k = 0; k < 3; k++) { g.globalAlpha = (1 - p) * (0.9 - k * 0.25); g.strokeStyle = k ? "#d9c9a8" : "#ffffff"; g.lineWidth = 4 - k; g.beginPath(); g.ellipse(0, 0, s * (0.5 + p * 1.1 + k * 0.35), s * (0.3 + p * 0.6 + k * 0.2), 0, 0, Math.PI * 2); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = "#8d7a60";
      for (let k = 0; k < 6; k++) { const aa = k * 1.05 + 0.3; g.beginPath(); g.arc(Math.cos(aa) * s * (0.5 + p), Math.sin(aa) * s * (0.3 + p * 0.5) - Math.sin(p * 3.14) * 14, 3, 0, Math.PI * 2); g.fill(); }
      if (Math.random() < 0.5) { this.shake = Math.max(this.shake, 4); this.shakeT = 0.1; }
    } else if (id === "drainpunch") {
      // a fist of force: a shockwave burst at the knuckles and green life-energy streaming back to the attacker
      g.translate(f.x + d.dx * f.r * 1.7, f.y - f.r * 0.2 + d.dy * f.r * 1.7);
      g.rotate(ang);
      g.globalAlpha = 1 - p * 0.5;
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, s * 1.2);
      rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.4, "#ff9a5a"); rg.addColorStop(1, "rgba(255,80,40,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, s * 1.2, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#ffe0b0"; g.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const aa = (i / 8) * Math.PI * 2 + 0.2; g.beginPath(); g.moveTo(Math.cos(aa) * s * 0.55, Math.sin(aa) * s * 0.55); g.lineTo(Math.cos(aa) * s * 1.35, Math.sin(aa) * s * 1.35); g.stroke(); }
      g.strokeStyle = "#7be04a"; g.lineWidth = 3;
      for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 8; i++) { const u = i / 8; const x = -u * s * 2.4, y = Math.sin(u * 7 + t * 20 + k * 2) * s * 0.35 + (k - 1) * s * 0.3; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    } else if (id === "dragonclaw" || shadow) {
      // three crescent claw marks tear across the target's direction
      g.translate(f.x + d.dx * f.r * 1.6, f.y - f.r * 0.2 + d.dy * f.r * 1.6);
      g.rotate(ang);
      const sw = Math.min(1, p * 2.2);
      for (let i = -1; i <= 1; i++) {
        const oy = i * s * 0.5;
        g.globalAlpha = (1 - p * 0.6) * 0.9;
        for (const [w, cc] of (shadow ? [[9, "rgba(60,20,110,.7)"], [5, "#a855f7"], [2, "#f0d8ff"]] : [[9, "rgba(122,92,255,.55)"], [5, "#4fe3ff"], [2, "#ffffff"]]) as [number, string][]) {
          g.strokeStyle = cc; g.lineWidth = w;
          g.beginPath();
          g.moveTo(-s * 0.2, oy - s * 0.95 * sw);
          g.quadraticCurveTo(s * 0.9 * sw, oy, -s * 0.2, oy + s * 0.95 * sw);
          g.stroke();
        }
      }
    } else if (id === "dragontail") {
      // the tail sweeps round the body: a glowing crescent with a spiked tip
      g.translate(f.x, f.y - f.r * 0.2);
      const head = ang - 1.6 + p * 3.6;
      // a long, thick sweep that fades behind the tip, glowing, with a wide soft halo under it
      const TR = f.r * 2.4;
      g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      g.globalAlpha = (1 - p * 0.5) * 0.35; g.strokeStyle = "#7a5cff"; g.lineWidth = 30;
      g.beginPath(); g.arc(0, 0, TR, head - 1.15, head); g.stroke();
      for (let k = 0; k < 5; k++) {
        g.globalAlpha = (1 - k * 0.17) * (1 - p * 0.4);
        g.strokeStyle = k === 0 ? "#ffffff" : k < 3 ? "#4fe3ff" : "#7a5cff";
        g.lineWidth = 17 - k * 3;
        g.beginPath(); g.arc(0, 0, TR + k * 1.5, head - 0.95 - k * 0.1, head - k * 0.06); g.stroke();
      }
      g.globalAlpha = 1; g.fillStyle = "#ffffff";
      const tx = Math.cos(head) * f.r * 2.4, ty = Math.sin(head) * f.r * 2.4;
      g.beginPath(); g.moveTo(tx + Math.cos(head) * 12, ty + Math.sin(head) * 12); g.lineTo(tx + Math.cos(head + 1.9) * 9, ty + Math.sin(head + 1.9) * 9); g.lineTo(tx + Math.cos(head - 1.9) * 9, ty + Math.sin(head - 1.9) * 9); g.closePath(); g.fill();
      { const gr = g.createRadialGradient(tx, ty, 0, tx, ty, f.r * 0.6); gr.addColorStop(0, "rgba(255,255,255,.8)"); gr.addColorStop(1, "rgba(79,227,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(tx, ty, f.r * 0.6, 0, Math.PI * 2); g.fill(); }
      if (Math.random() < 0.6) this.parts.push({ kind: "star", x: f.x + tx, y: f.y + ty, vx: rnd(-60, 60), vy: rnd(-60, 60), g: 0, life: 0.35, max: 0.35, size: rnd(3, 6), grow: 0, color: Math.random() < 0.5 ? "#4fe3ff" : "#ffffff" });
    }
    g.restore();
  }

  /** Dragon Dance: two ribbons of cyan and violet flame spiral up around the dancer. */
  private drawDance(g: CanvasRenderingContext2D, f: Fighter, until: number, kind = "dragondance") {
    const fade = Math.min(1, (until - this.t) / 0.8);
    const t = this.t;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    g.globalAlpha = fade * 0.5;
    const pal = kind === "bulkup" ? ["#ff7a3a", "#ffd24d"] : kind === "nastyplot" ? ["#a855f7", "#5a1a9a"] : ["#4fe3ff", "#7a5cff"];
    g.strokeStyle = pal[0]!; g.lineWidth = 2;
    g.beginPath(); g.ellipse(f.x, f.y + f.r * 0.5, f.r * 2.1, f.r * 0.8, 0, 0, Math.PI * 2); g.stroke();
    if (kind === "bulkup") { // pulsing power flames shooting up
      for (let k = 0; k < 6; k++) { const an = (k / 6) * Math.PI * 2 + t * 2; const bx = f.x + Math.cos(an) * f.r * 1.5, by = f.y + f.r * 0.5 + Math.sin(an) * f.r * 0.55; const h = f.r * (1.4 + Math.sin(t * 9 + k) * 0.4); g.globalAlpha = fade * 0.75; g.fillStyle = k % 2 ? "#ff7a3a" : "#ffd24d"; g.beginPath(); g.moveTo(bx - 5, by); g.quadraticCurveTo(bx, by - h * 0.6, bx + 1, by - h); g.quadraticCurveTo(bx + 2, by - h * 0.5, bx + 5, by); g.fill(); }
    }
    if (kind === "nastyplot") { // creeping dark smoke and a pair of glowing eyes
      g.globalCompositeOperation = "source-over";
      for (let k = 0; k < 7; k++) { const an = t * 1.6 + k * 0.9; g.globalAlpha = fade * 0.35; g.fillStyle = "#1a0830"; g.beginPath(); g.arc(f.x + Math.cos(an) * f.r * 1.5, f.y + f.r * 0.3 - ((t * 40 + k * 17) % 60), 7 + (k % 3) * 3, 0, Math.PI * 2); g.fill(); }
      g.globalCompositeOperation = "lighter"; g.globalAlpha = fade; g.fillStyle = "#ff4dd8";
      for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(f.x + sd * f.r * 0.45, f.y - f.r * 1.3, 4, 2.2, sd * -0.3, 0, Math.PI * 2); g.fill(); }
    }
    for (let rib = 0; rib < 2; rib++) {
      for (let seg = 0; seg < 28; seg++) {
        const u = seg / 28;
        const an = t * 4.5 + u * 7 + rib * Math.PI;
        const rad = f.r * (1.9 - u * 0.9) * (1 + Math.sin(t * 3 + seg) * 0.04);
        const x = f.x + Math.cos(an) * rad, y = f.y + f.r * 0.6 - u * f.r * 3.2 + Math.sin(an) * rad * 0.35;
        g.globalAlpha = fade * (1 - u) * (Math.sin(an) > 0 ? 1 : 0.45);
        g.fillStyle = rib ? pal[1]! : pal[0]!;
        g.beginPath(); g.arc(x, y, 5.5 * (1 - u * 0.7), 0, Math.PI * 2); g.fill();
        if (seg % 6 === 0) { g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y, 2, 0, Math.PI * 2); g.fill(); }
      }
    }
    g.restore();
  }

  /** What is wrong with a Pokémon, shown on it: flames, bubbles, sparks, an ice block, dizzy stars, sleepy Zs, and a badge row. */
  private drawStatusFx(g: CanvasRenderingContext2D, f: Fighter) {
    const st = f.status;
    const t = this.t;
    const top = f.y - f.r * 2.1;
    const badges: [string, string][] = [];
    g.save();
    if (st.brn > 0) {
      badges.push(["BRN", "#ff7a2e"]);
      if (!this.pxDrawn.has(f.id + ":status/burning")) { // the pixel-art mark replaces this look
      g.globalCompositeOperation = "lighter";
      for (let k = 0; k < 4; k++) { const bx = f.x + (k - 1.5) * f.r * 0.55, h = f.r * (0.7 + Math.sin(t * 14 + k * 2) * 0.25); g.fillStyle = k % 2 ? "#ffb04d" : "#ff5a1a"; g.beginPath(); g.moveTo(bx - 5, f.y + f.r * 0.3); g.quadraticCurveTo(bx - 2, f.y - h * 0.5, bx, f.y - h); g.quadraticCurveTo(bx + 3, f.y - h * 0.4, bx + 5, f.y + f.r * 0.3); g.fill(); }
      g.globalCompositeOperation = "source-over";
      }
    }
    if (st.psn > 0) {
      badges.push(["PSN", "#b259d6"]);
      if (!this.pxDrawn.has(f.id + ":status/poisoned")) { // the pixel-art mark replaces this look
      for (let k = 0; k < 4; k++) { const ph = (t * 0.9 + k * 0.25) % 1; g.globalAlpha = 1 - ph; g.strokeStyle = "#d28bff"; g.fillStyle = "rgba(160,70,210,.35)"; g.lineWidth = 2; g.beginPath(); g.arc(f.x + Math.sin(k * 3 + t * 2) * f.r * 0.8, f.y + f.r * 0.2 - ph * f.r * 2, 3 + (k % 2) * 2, 0, Math.PI * 2); g.fill(); g.stroke(); }
      g.globalAlpha = 1;
      }
    }
    if (st.par > 0) {
      badges.push(["PAR", "#e8c400"]);
      if (!this.pxDrawn.has(f.id + ":status/stunned")) { // the pixel-art mark replaces this look
      g.globalCompositeOperation = "lighter"; g.strokeStyle = "#ffe14d"; g.lineWidth = 2; g.lineJoin = "round";
      const sd = Math.floor(t * 20);
      for (let b = 0; b < 3; b++) { g.beginPath(); for (let i = 0; i <= 5; i++) { const v = Math.sin((b * 9 + i) * 12.9 + sd * 78.2) * 43758.5; const j = v - Math.floor(v); const an = (b / 3) * Math.PI * 2 + i * 0.5 + j * 0.4; const rr = f.r * (0.8 + j * 0.5); const x = f.x + Math.cos(an) * rr, y = f.y - f.r * 0.2 + Math.sin(an) * rr * 0.8; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      g.globalCompositeOperation = "source-over";
      }
    }
    if (st.frz > 0) {
      badges.push(["FRZ", "#5fc8f0"]);
      if (!this.pxDrawn.has(f.id + ":status/frozen")) { // the pixel-art mark replaces this look
      // an ice block with a shine and cracks over the whole Pokémon
      const w = f.r * 1.7, h = f.r * 2.0;
      g.fillStyle = "rgba(160,225,255,.45)"; g.strokeStyle = "#e8fbff"; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(f.x - w, f.y - h * 0.8); g.lineTo(f.x + w * 0.8, f.y - h); g.lineTo(f.x + w, f.y + h * 0.3); g.lineTo(f.x + w * 0.6, f.y + h * 0.6); g.lineTo(f.x - w * 0.9, f.y + h * 0.55); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 3; g.beginPath(); g.moveTo(f.x - w * 0.6, f.y - h * 0.55); g.lineTo(f.x - w * 0.2, f.y - h * 0.8); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(f.x + w * 0.1, f.y - h * 0.3); g.lineTo(f.x + w * 0.35, f.y); g.lineTo(f.x + w * 0.1, f.y + h * 0.3); g.stroke();
      }
    }
    if (st.cnf > 0) {
      badges.push(["CNF", "#ff7ad0"]);
      if (!this.pxDrawn.has(f.id + ":status/confused")) { // the pixel-art mark replaces this look
      // dizzy stars circling the head and a wobbling question mark
      for (let k = 0; k < 3; k++) {
        const an = t * 4 + k * 2.094, x = f.x + Math.cos(an) * f.r * 0.95, y = top + Math.sin(an) * f.r * 0.28;
        g.globalAlpha = Math.sin(an) > 0 ? 1 : 0.55; g.fillStyle = k % 2 ? "#ffe14d" : "#ff9be6";
        g.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? 2.5 : 6; const aa = (i / 10) * Math.PI * 2 - Math.PI / 2; i ? g.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr) : g.moveTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } g.closePath(); g.fill();
      }
      g.globalAlpha = 1; g.fillStyle = "#ffe6fb"; g.font = "800 15px system-ui, sans-serif"; g.textAlign = "center"; g.fillText("?", f.x + Math.sin(t * 6) * 4, top - 12);
      }
    }
    if (st.slp > 0) {
      badges.push(["SLP", "#8fa4ff"]);
      if (!this.pxDrawn.has(f.id + ":status/sleep")) { // the pixel-art mark replaces this look
      for (let k = 0; k < 3; k++) { const ph = (t * 0.7 + k / 3) % 1; g.globalAlpha = Math.sin(ph * Math.PI); g.fillStyle = "#cfd8ff"; g.font = `800 ${11 + k * 4}px system-ui, sans-serif`; g.textAlign = "center"; g.fillText("Z", f.x + f.r * 0.5 + ph * 18 + k * 4, top + 6 - ph * 28 - k * 4); }
      g.globalAlpha = 0.25; g.fillStyle = "#1a2050"; g.beginPath(); g.ellipse(f.x, f.y - f.r * 0.1, f.r * 1.2, f.r * 1.3, 0, 0, Math.PI * 2); g.fill();
      }
    }
    drawStatusFancy(g, f, t);
    // the badge row: one small pill per condition, above the head
    if (badges.length) {
      g.globalAlpha = 1; g.font = "800 9px system-ui, sans-serif"; g.textAlign = "center";
      const wpx = 24, gap = 3, total = badges.length * wpx + (badges.length - 1) * gap;
      badges.forEach(([txt, cc], i) => { const bx = f.x - total / 2 + i * (wpx + gap), by = top - f.r * 0.55 - 8; g.fillStyle = "rgba(10,10,20,.8)"; g.strokeStyle = cc; g.lineWidth = 1.5; g.beginPath(); g.roundRect(bx, by, wpx, 12, 6); g.fill(); g.stroke(); g.fillStyle = cc; g.fillText(txt, bx + wpx / 2, by + 9); });
    }
    g.restore();
  }

  /** What a shot leaves behind it, in the manner of its element. */
  private trail(p: Proj, c: string) {
    const bx = p.x + rnd(-3, 3), by = p.y + rnd(-3, 3);
    const bvx = -p.vx * 0.1, bvy = -p.vy * 0.1;
    const r = Math.random();
    switch (p.type) {
      case "Fire":
        if (r < 0.6) this.parts.push({ kind: "flame", x: bx, y: by, vx: bvx + rnd(-30, 30), vy: bvy + rnd(-70, -20), g: -40, life: 0.45, max: 0.45, size: rnd(4, 8), grow: 0, color: "#ff6a1a", seed: Math.floor(rnd(0, 99)) });
        if (r < 0.5) this.parts.push({ kind: "spark", x: bx, y: by, vx: bvx + rnd(-90, 90), vy: bvy + rnd(-120, -20), g: -30, life: rnd(0.4, 0.8), max: 0.8, size: rnd(1.5, 3), grow: 0, color: Math.random() < 0.5 ? "#ffd84d" : "#ff8a3d" });
        if (r < 0.15) this.parts.push({ kind: "smoke", x: bx, y: by, vx: rnd(-20, 20), vy: -40, g: 0, life: 0.8, max: 0.8, size: rnd(6, 10), grow: 16, color: "#6b5a50" });
        break;
      case "Water":
        if (r < 0.5) this.parts.push({ kind: "bubble", x: bx, y: by, vx: bvx + rnd(-30, 30), vy: bvy + rnd(-50, -10), g: -30, life: 0.7, max: 0.7, size: rnd(2.5, 5), grow: 0, color: "#bfe6ff" });
        if (r < 0.7) this.parts.push({ kind: "spark", x: bx, y: by, vx: bvx + rnd(-60, 60), vy: bvy + rnd(-30, 60), g: 260, life: 0.5, max: 0.5, size: rnd(1.4, 2.6), grow: 0, color: "#7fc8ff" });
        break;
      case "Grass":
        if (r < 0.45) this.parts.push({ kind: "leaf", x: bx, y: by, vx: bvx + rnd(-50, 50), vy: bvy + rnd(-40, 40), g: 60, life: 0.8, max: 0.8, size: rnd(3, 5), grow: 0, color: Math.random() < 0.5 ? "#6fcf4a" : "#a8e86a", rot: rnd(0, 6), vr: rnd(-8, 8) });
        if (r < 0.4) this.parts.push({ kind: "spark", x: bx, y: by, vx: bvx + rnd(-30, 30), vy: bvy + rnd(-30, 30), g: 0, life: 0.5, max: 0.5, size: rnd(1.5, 2.5), grow: 0, color: "#d8ff8a" });
        break;
      case "Ice":
        if (r < 0.4) this.parts.push({ kind: "flake", x: bx, y: by, vx: bvx + rnd(-40, 40), vy: bvy + rnd(-20, 40), g: 40, life: 0.8, max: 0.8, size: rnd(3, 5), grow: 0, color: "#e8fbff", rot: rnd(0, 3), vr: rnd(-6, 6) });
        if (r < 0.5) this.parts.push({ kind: "spark", x: bx, y: by, vx: bvx + rnd(-50, 50), vy: bvy + rnd(-50, 50), g: 0, life: 0.4, max: 0.4, size: rnd(1.5, 2.5), grow: 0, color: "#bff0ff" });
        break;
      case "Electric":
        if (r < 0.8) this.parts.push({ kind: "spark", x: bx, y: by, vx: rnd(-220, 220), vy: rnd(-220, 220), g: 0, life: 0.22, max: 0.22, size: rnd(1.5, 3), grow: 0, color: Math.random() < 0.5 ? "#ffe14d" : "#ffffff" });
        break;
      case "Poison":
        if (r < 0.5) this.parts.push({ kind: "bubble", x: bx, y: by, vx: bvx + rnd(-25, 25), vy: bvy + rnd(-45, -5), g: -25, life: 0.8, max: 0.8, size: rnd(2.5, 5), grow: 0, color: "#d28bff" });
        break;
      case "Ghost":
      case "Dark":
        if (r < 0.5) this.parts.push({ kind: "smoke", x: bx, y: by, vx: rnd(-25, 25), vy: rnd(-40, 0), g: 0, life: 0.7, max: 0.7, size: rnd(6, 10), grow: 14, color: p.type === "Ghost" ? "#7a3fc0" : "#1d1230" });
        if (r < 0.3) this.parts.push({ kind: "spark", x: bx, y: by, vx: rnd(-50, 50), vy: rnd(-50, 50), g: 0, life: 0.45, max: 0.45, size: rnd(1.5, 2.5), grow: 0, color: "#e1a8ff" });
        break;
      case "Psychic":
      case "Fairy":
        if (r < 0.45) this.parts.push({ kind: "star", x: bx, y: by, vx: rnd(-40, 40), vy: rnd(-40, 40), g: 0, life: 0.5, max: 0.5, size: rnd(3, 5.5), grow: 0, color: p.type === "Psychic" ? "#ffb0ec" : "#ffd6f2", rot: rnd(0, 3), vr: rnd(-5, 5) });
        break;
      case "Dragon":
        if (r < 0.6) this.parts.push({ kind: "spark", x: bx, y: by, vx: bvx + rnd(-70, 70), vy: bvy + rnd(-70, 70), g: 0, life: 0.5, max: 0.5, size: rnd(1.8, 3.2), grow: 0, color: Math.random() < 0.5 ? "#4fe3ff" : "#9a7cff" });
        break;
      default:
        if (r < 0.7) this.parts.push({ kind: "dot", x: bx, y: by, vx: bvx + rnd(-24, 24), vy: bvy + rnd(-20, 20), g: 0, life: 0.3, max: 0.3, size: rnd(2, 4), grow: 0, color: c });
    }
  }

  /** The burst when something lands, shaped by its element. */
  /** a pillar the engine raised: it climbs out of the floor in a puff of dust, then stands */
  private blastPillar(g: CanvasRenderingContext2D, o: State["obs"][number]) {
    let born = this.pilBorn.get(o.id);
    if (born === undefined) {
      born = this.t;
      this.pilBorn.set(o.id, born);
      if (this.pilBorn.size > 200) this.pilBorn.clear();
      for (let j = 0; j < 5; j++) this.parts.push({ kind: "smoke", x: o.x + rnd(-8, 8), y: o.y + rnd(-3, 5), vx: rnd(-40, 40), vy: rnd(-50, -10), g: 0, life: rnd(0.5, 0.9), max: 0.9, size: rnd(7, 12), grow: 22, color: "#bfb29a" });
    }
    this.drawPillar(g, { x: o.x, y: o.y, h: o.ph ?? 50, w: o.pw ?? 14, t: this.t - born, max: 1e9, seed: o.id * 1.7 });
  }

  /** A hexagonal stone pillar rising out of the floor, mossy green on grass, with its shadow, chipped top and cracks. */
  private drawPillar(g: CanvasRenderingContext2D, q: { x: number; y: number; h: number; w: number; t: number; max: number; seed: number }) {
    if (q.t < 0) return;
    const rise = Math.min(1, q.t / 0.22);
    const sink = q.t > q.max ? Math.min(1, (q.t - q.max) / 0.6) : 0;
    const h = q.h * (1 - Math.pow(1 - rise, 3)) * (1 - sink);
    if (h < 1) return;
    const grass = this.scars.stageName === "grass";
    const top = grass ? "#4f8a5c" : "#8d929c", side = grass ? "#2b5a3a" : "#5d626c", dark = grass ? "#173824" : "#3a3e47";
    const w = q.w, ry = w * 0.42;
    g.save();
    g.translate(q.x, q.y);
    g.globalAlpha = 1 - sink * 0.5;
    // shadow on the floor
    g.fillStyle = "rgba(0,0,0,.34)";
    g.beginPath(); g.ellipse(w * 0.5, 2, w * 1.25, ry * 1.1, 0, 0, Math.PI * 2); g.fill();
    // the shaft
    const sh = g.createLinearGradient(-w, 0, w, 0);
    sh.addColorStop(0, side); sh.addColorStop(0.55, top); sh.addColorStop(1, dark);
    g.fillStyle = sh;
    g.beginPath();
    g.moveTo(-w, 0); g.lineTo(-w, -h); g.lineTo(w, -h); g.lineTo(w, 0);
    g.ellipse(0, 0, w, ry, 0, 0, Math.PI);
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 1;
    g.stroke();
    // a few cracks and notches along it
    g.strokeStyle = "rgba(0,0,0,.4)";
    for (let i = 0; i < 3; i++) {
      const yy = -h * (0.2 + ((q.seed * (i + 3)) % 0.6));
      g.beginPath(); g.moveTo(-w, yy); g.lineTo(-w * 0.3, yy + 3); g.lineTo(w * 0.2, yy - 2); g.lineTo(w * 0.7, yy + 2); g.stroke();
    }
    // the top
    g.fillStyle = grass ? "#7fbf88" : "#c4c8d0";
    g.beginPath(); g.ellipse(0, -h, w, ry, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(0,0,0,.45)"; g.stroke();
    g.fillStyle = "rgba(255,255,255,.18)";
    g.beginPath(); g.ellipse(-w * 0.25, -h - 1, w * 0.45, ry * 0.4, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /** Sandstorm: a few slowly drifting dust whirls on the floor, each a pale ring around darker ground with spokes that turn. */
  private sandA = 0;
  private drawSandSwirls(G: CanvasRenderingContext2D, S: State, dt: number) {
    this.sandA = Math.max(0, Math.min(1, this.sandA + (S.field === "sand" ? dt * 0.8 : -dt * 1.2)));
    if (this.sandA <= 0.01) return;
    const spots = [[0.27, 0.36, 1], [0.6, 0.64, 1.15], [0.8, 0.3, 0.9], [0.42, 0.82, 0.8]];
    spots.forEach(([fx, fy, sc], i) => {
      const cx = ARENA.W * fx! + Math.sin(this.t * 0.25 + i * 2) * 40, cy = ARENA.H * fy! + Math.cos(this.t * 0.21 + i * 3) * 28;
      const r = 120 * sc!;
      G.save();
      G.translate(cx, cy);
      G.globalAlpha = this.sandA;
      const gr = G.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, "rgba(120,92,52,.18)"); gr.addColorStop(0.8, "rgba(90,68,38,.34)"); gr.addColorStop(1, "rgba(90,68,38,.12)");
      G.fillStyle = gr;
      G.beginPath(); G.arc(0, 0, r, 0, Math.PI * 2); G.fill();
      G.strokeStyle = "rgba(236,214,164,.62)"; G.lineWidth = 3; G.beginPath(); G.arc(0, 0, r, 0, Math.PI * 2); G.stroke();
      G.strokeStyle = "rgba(236,214,164,.3)"; G.lineWidth = 1.5; G.beginPath(); G.arc(0, 0, r * 0.84, 0, Math.PI * 2); G.stroke();
      G.strokeStyle = "rgba(246,228,186,.42)"; G.lineWidth = 1;
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2 + this.t * (0.5 + (k % 3) * 0.12) * (i % 2 ? -1 : 1);
        const a0 = r * (0.18 + (k % 4) * 0.08), a1 = r * (0.62 + ((k * 7) % 5) * 0.06);
        G.beginPath(); G.moveTo(Math.cos(a) * a0, Math.sin(a) * a0); G.lineTo(Math.cos(a + 0.18) * a1, Math.sin(a + 0.18) * a1); G.stroke();
      }
      G.restore();
    });
  }

  /** A beam or bolt marks the ground along its length in the look of its type (a wet channel, a charred seam, frost, a torn furrow...)
   *  and throws that type's own particles along it. */
  private beamTrench(e: { mv: string; dir: number; x: number; y: number; type: string; kind: string }) {
    const md = MOVES[e.mv];
    if (!md || (md.kind !== "beam" && md.kind !== "bolt")) return;
    const L = Math.min(md.range ?? 260, 520) * 0.85;
    const ux = Math.cos(e.dir), uy = Math.sin(e.dir);
    const x2 = e.x + ux * L, y2 = e.y + uy * L;
    // the mark on the ground is left as the beam fades (not while it is on screen): drawn instantly it looked like a dark copy of the beam itself
    const tt = md.type, big = tt === "Rock" || tt === "Steel" ? 17 : 13;
    setTimeout(() => { try { this.scars.trench(e.x + ux * 24, e.y + uy * 24 + 6, x2, y2 + 6, tt, big); this.scars.crater(x2, y2 + 6, 14, tt); } catch { /* renderer already torn down */ } }, 480);
    const n = Math.round(L / 14);
    for (let i = 0; i < n; i++) {
      const k = 0.1 + (i / n) * 0.9, px = e.x + ux * L * k + rnd(-10, 10), py = e.y + uy * L * k + rnd(-8, 8);
      const P = (o: Partial<Parti> & { kind: Parti["kind"]; color: string }) => this.parts.push({ x: px, y: py, vx: 0, vy: 0, g: 0, life: 0.8, max: 0.8, size: 3, grow: 0, ...o });
      switch (e.type) {
        case "Water": if (i % 2) P({ kind: "bubble", vx: rnd(-30, 30), vy: rnd(-70, -20), g: -20, life: rnd(0.6, 1.1), max: 1.1, size: rnd(2.5, 5), color: "#bfe6ff" }); else P({ kind: "dot", vx: rnd(-60, 60), vy: rnd(-200, -80), g: 520, life: rnd(0.4, 0.8), max: 0.8, size: rnd(1.6, 3), color: "#8fd3ff" }); break;
        case "Fire": P({ kind: i % 3 ? "spark" : "flame", vx: rnd(-30, 30), vy: rnd(-110, -30), g: -30, life: rnd(0.5, 1.1), max: 1.1, size: i % 3 ? rnd(1.5, 3) : rnd(5, 9), color: i % 2 ? "#ff8a2a" : "#ffd24d" }); break;
        case "Electric": P({ kind: "spark", vx: rnd(-160, 160), vy: rnd(-160, 160), g: 0, life: rnd(0.2, 0.5), max: 0.5, size: rnd(1.5, 3), color: i % 2 ? "#ffe14d" : "#ffffff" }); break;
        case "Ice": P({ kind: "flake", vx: rnd(-25, 25), vy: rnd(10, 50), g: 0, life: rnd(0.8, 1.4), max: 1.4, size: rnd(2.5, 5), color: i % 2 ? "#e6f7ff" : "#bfe6ff" }); break;
        case "Grass": case "Bug": P({ kind: "leaf", vx: rnd(-90, 90), vy: rnd(-120, -30), g: 160, life: rnd(0.6, 1.1), max: 1.1, size: rnd(3.5, 6), rot: rnd(0, 6), vr: rnd(-12, 12), color: i % 2 ? "#6fcf4a" : "#c6f27a" }); break;
        case "Poison": P({ kind: "bubble", vx: rnd(-25, 25), vy: rnd(-60, -15), g: -15, life: rnd(0.7, 1.2), max: 1.2, size: rnd(2.5, 5), color: i % 2 ? "#b060d8" : "#7bd04a" }); break;
        case "Rock": case "Ground": case "Fighting": P({ kind: "plank", vx: rnd(-120, 120), vy: rnd(-220, -80), g: 800, life: rnd(0.5, 0.9), max: 0.9, size: rnd(2.5, 4.5), rot: rnd(0, 6), vr: rnd(-14, 14), color: i % 2 ? "#6b5b4a" : "#8c7b66" }); break;
        case "Psychic": case "Fairy": P({ kind: "star", vx: rnd(-40, 40), vy: rnd(-90, -30), g: 0, life: rnd(0.6, 1.1), max: 1.1, size: rnd(3, 6), color: i % 2 ? "#ffd1f4" : "#c9a0ff" }); break;
        case "Ghost": case "Dark": case "Dragon": P({ kind: "smoke", vx: rnd(-20, 20), vy: rnd(-40, -10), g: 0, life: rnd(0.6, 1.1), max: 1.1, size: rnd(6, 11), grow: 16, color: i % 2 ? "#5a3a86" : "#2a1646" }); break;
        default: P({ kind: "dot", vx: rnd(-50, 50), vy: rnd(-80, -20), g: 200, life: rnd(0.4, 0.8), max: 0.8, size: rnd(1.6, 3), color: "#e8e8f0" });
      }
    }
  }

  /** A shockwave along the floor, a ring of dust and a few pebbles: for anything that lands hard. */
  private groundImpact(x: number, y: number, color: string, r: number) {
    const big = r >= 70;
    if (r >= 36) {
      this.sctx.decal({ kind: "crater", x, y: y + 4, r: Math.min(50, r * 0.6), life: 0.9, seed: Math.random() * 99, ang: 0 });
      if (r >= 55) this.sctx.decal({ kind: "quake", x, y: y + 4, r: Math.min(110, r * 1.2), life: 0.6, seed: 0, ang: 0 });
    }
    this.parts.push({ kind: "gring", x, y: y + 4, vx: 0, vy: 0, g: 0, life: 0.5, max: 0.5, size: 6, grow: r * 2.6, color });
    if (r >= 55) this.parts.push({ kind: "gring", x, y: y + 4, vx: 0, vy: 0, g: 0, life: 0.34, max: 0.34, size: 4, grow: r * 2.1, color: "#ffffff" });
    const n = Math.round(6 + r / 9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2);
      this.parts.push({ kind: "smoke", x: x + Math.cos(a) * r * 0.35, y: y + Math.sin(a) * r * 0.18, vx: Math.cos(a) * r * 1.3, vy: Math.sin(a) * r * 0.5 - 14, g: 0, life: rnd(0.6, 1.0), max: 1.0, size: rnd(7, 12) * (big ? 1.4 : 1), grow: 24, color: i % 2 ? "#d4c7b0" : "#a89b86" });
    }
    for (let i = 0; i < Math.round(4 + r / 14); i++) this.parts.push({ kind: "dot", x: x + rnd(-r * 0.3, r * 0.3), y, vx: rnd(-r * 2, r * 2), vy: rnd(-r * 3.2, -r), g: 900, life: rnd(0.45, 0.85), max: 0.85, size: rnd(2, 4.5), grow: 0, color: i % 2 ? "#7d6b55" : "#a38f74" });
  }

  /** The big blast falling: a hot glow around the flaming symbol, a tail of fire, smoke and sparks, and embers gathering around the target ring. */
  /** Where a piece thrown off by something falling out of the sky starts. Its height is not a place on the floor: in the player views it is
   *  put at the spot it is falling onto and lifted by the height, so it comes down with the thing and not in from the far side. */
  private aloft(z: { y: number }, sy: number, off: number): { y: number; z?: number } {
    return this.v3 ? { y: z.y, z: Math.max(0, z.y - sy - off) } : { y: sy + off };
  }
  private blastFall(g: CanvasRenderingContext2D, z: State["zones"][number], prog: number, sy: number, sz: number) {
    g.save();
    g.globalCompositeOperation = "lighter";
    const gl = g.createRadialGradient(z.x, sy, 0, z.x, sy, sz * 2.3);
    gl.addColorStop(0, "rgba(255,235,150,.8)");
    gl.addColorStop(0.45, "rgba(255,110,30,.42)");
    gl.addColorStop(1, "rgba(255,60,0,0)");
    g.fillStyle = gl;
    g.beginPath();
    g.arc(z.x, sy, sz * 2.3, 0, Math.PI * 2);
    g.fill();
    const gg = g.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r * 1.1);
    gg.addColorStop(0, `rgba(255,190,80,${0.18 + prog * 0.42})`);
    gg.addColorStop(1, "rgba(255,70,0,0)");
    g.fillStyle = gg;
    g.beginPath();
    g.ellipse(z.x, z.y, z.r * 1.1, z.r * 0.77, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = `rgba(255,${150 + Math.sin(this.t * 16) * 60},60,.8)`;
    g.lineWidth = 3;
    g.setLineDash([12, 8]);
    g.lineDashOffset = -this.t * 40;
    g.beginPath();
    g.ellipse(z.x, z.y, z.r * (1 - prog * 0.18), z.r * 0.7 * (1 - prog * 0.18), 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    for (let i = 0; i < 4; i++) this.parts.push({ kind: "flame", x: z.x + rnd(-sz * 0.8, sz * 0.8), ...this.aloft(z, sy, rnd(-sz * 0.3, sz * 0.9)), vx: rnd(-30, 30), vy: rnd(-150, -50), g: -20, life: rnd(0.35, 0.65), max: 0.65, size: rnd(7, 13), grow: -6, color: i % 2 ? "#ff7a1a" : "#ffb02e", seed: Math.floor(rnd(0, 99)) });
    for (let i = 0; i < 3; i++) { const a = rnd(0, Math.PI * 2); this.parts.push({ kind: "spark", x: z.x + rnd(-sz * 0.6, sz * 0.6), ...this.aloft(z, sy, rnd(-sz * 0.3, sz * 0.6)), vx: Math.cos(a) * 90, vy: Math.sin(a) * 60 - 110, g: 160, life: rnd(0.4, 0.8), max: 0.8, size: rnd(1.5, 3), grow: 0, color: i % 2 ? "#ffe08a" : "#ff8a3d" }); }
    if (Math.random() < 0.55) this.parts.push({ kind: "smoke", x: z.x + rnd(-sz * 0.5, sz * 0.5), ...this.aloft(z, sy, -sz * 0.3), vx: rnd(-20, 20), vy: -50, g: 0, life: 0.9, max: 0.9, size: rnd(9, 15), grow: 22, color: "#3c2a24" });
    if (prog > 0.25) for (let i = 0; i < 2; i++) { const a = rnd(0, Math.PI * 2); this.parts.push({ kind: "flame", x: z.x + Math.cos(a) * z.r, y: z.y + Math.sin(a) * z.r * 0.7, vx: -Math.cos(a) * 26, vy: rnd(-90, -40), g: 0, life: 0.5, max: 0.5, size: rnd(4, 7), grow: -4, color: "#ff8a2a", seed: Math.floor(rnd(0, 99)) }); }
  }

  /** Other falling blasts (Sludge Bomb, Moonblast, Focus Blast…): a glowing orb with a tail in its element, coming down on the ring. */
  private orbFall(g: CanvasRenderingContext2D, z: State["zones"][number], prog: number) {
    const c = col(z.type);
    const oy = z.y - (1 - prog) * 300 - 24;
    const rr = 9 + z.r * 0.16;
    g.save();
    g.globalCompositeOperation = "lighter";
    const tg = g.createLinearGradient(z.x, oy, z.x, oy - 100);
    tg.addColorStop(0, `${c}cc`);
    tg.addColorStop(1, `${c}00`);
    g.strokeStyle = tg;
    g.lineWidth = rr * 1.5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(z.x, oy);
    g.lineTo(z.x, oy - 100);
    g.stroke();
    const gr = g.createRadialGradient(z.x, oy, 0, z.x, oy, rr * 2.4);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(0.3, c);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(z.x, oy, rr * 2.4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = c;
    g.globalAlpha = 0.8;
    g.lineWidth = 2.5;
    g.setLineDash([10, 8]);
    g.lineDashOffset = this.t * 36;
    g.beginPath();
    g.ellipse(z.x, z.y, z.r * (1 - prog * 0.15), z.r * 0.7 * (1 - prog * 0.15), 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    const fake = { x: z.x, y: oy, vx: 0, vy: -260, type: z.type } as unknown as Proj;
    this.trail(fake, c);
    this.trail(fake, c);
  }

  private elementBurst(x: number, y: number, type: string, r: number) {
    const n = Math.round(6 + r / 12);
    const P = (o: Partial<Parti> & { kind: Parti["kind"]; color: string }) => this.parts.push({ x, y, vx: 0, vy: 0, g: 0, life: 0.6, max: 0.6, size: 3, grow: 0, ...o } as Parti);
    switch (type) {
      case "Fire":
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(30, r * 1.6); P({ kind: "flame", x: x + Math.cos(a) * r * 0.3, y: y + Math.sin(a) * r * 0.2, vx: Math.cos(a) * v * 0.5, vy: rnd(-140, -50), g: -30, life: rnd(0.5, 0.9), max: 0.9, size: rnd(6, 12), color: i % 2 ? "#ff6a1a" : "#ff9a2e", seed: i }); }
        for (let i = 0; i < n * 2; i++) { const a = rnd(0, Math.PI * 2), v = rnd(60, r * 3); P({ kind: "spark", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 200, life: rnd(0.5, 1.0), max: 1.0, size: rnd(1.5, 3), color: i % 2 ? "#ffd84d" : "#ff8a3d" }); }
        break;
      case "Water":
        for (let i = 0; i < n * 2; i++) { const a = rnd(-Math.PI, 0) , v = rnd(80, r * 3); P({ kind: "spark", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 520, life: rnd(0.5, 0.9), max: 0.9, size: rnd(1.6, 3), color: i % 3 ? "#8fd3ff" : "#ffffff" }); }
        for (let i = 0; i < Math.round(n / 2); i++) { const a = rnd(0, Math.PI * 2); P({ kind: "bubble", x: x + Math.cos(a) * r * 0.5, y: y + Math.sin(a) * r * 0.3, vy: rnd(-70, -20), g: -20, life: 0.9, max: 0.9, size: rnd(3, 7), color: "#cfeaff" }); }
        break;
      case "Grass":
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(60, r * 2.2); P({ kind: "leaf", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 140, life: rnd(0.7, 1.2), max: 1.2, size: rnd(3.5, 6), color: i % 2 ? "#6fcf4a" : "#b4f06a", rot: rnd(0, 6), vr: rnd(-10, 10) }); }
        break;
      case "Ice":
        for (let i = 0; i < Math.round(n / 1.5); i++) { const a = rnd(0, Math.PI * 2), v = rnd(80, r * 2.4); P({ kind: "shard", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 260, life: rnd(0.5, 0.9), max: 0.9, size: rnd(2.5, 4.5), color: "#bff0ff", rot: rnd(0, 6), vr: rnd(-10, 10) }); }
        for (let i = 0; i < n; i++) P({ kind: "flake", vx: rnd(-60, 60), vy: rnd(-80, -10), g: 30, life: 1.0, max: 1.0, size: rnd(3, 5), color: "#ffffff", rot: rnd(0, 3), vr: rnd(-5, 5) });
        break;
      case "Electric":
        for (let i = 0; i < Math.round(n / 2); i++) { const a = rnd(0, Math.PI * 2); P({ kind: "bolt", life: 0.28, max: 0.28, color: "#ffe14d", x2: x + Math.cos(a) * r * 1.2, y2: y + Math.sin(a) * r * 0.9, seed: Math.floor(rnd(1, 99)) }); }
        for (let i = 0; i < n * 2; i++) { const a = rnd(0, Math.PI * 2), v = rnd(100, r * 4); P({ kind: "spark", vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.2, 0.4), max: 0.4, size: rnd(1.4, 2.6), color: i % 2 ? "#ffe14d" : "#ffffff" }); }
        break;
      case "Poison":
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(30, r * 1.4); P({ kind: "bubble", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, g: -10, life: rnd(0.7, 1.2), max: 1.2, size: rnd(3, 7), color: i % 2 ? "#d28bff" : "#9be07a" }); }
        break;
      case "Ghost":
      case "Dark":
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(30, r * 1.2); P({ kind: "smoke", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: rnd(0.7, 1.2), max: 1.2, size: rnd(8, 14), grow: 18, color: type === "Ghost" ? "#7a3fc0" : "#1d1230" }); }
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(60, r * 2); P({ kind: "spark", vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6, max: 0.6, size: rnd(1.5, 2.6), color: "#e1a8ff" }); }
        break;
      case "Psychic":
      case "Fairy":
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(60, r * 2.2); P({ kind: "star", vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.5, 0.9), max: 0.9, size: rnd(4, 8), color: type === "Psychic" ? "#ffb0ec" : "#ffd6f2", rot: rnd(0, 3), vr: rnd(-6, 6) }); }
        break;
      case "Dragon":
        for (let i = 0; i < n * 2; i++) { const a = rnd(0, Math.PI * 2), v = rnd(80, r * 3); P({ kind: "spark", vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.5, 0.9), max: 0.9, size: rnd(1.6, 3), color: i % 2 ? "#4fe3ff" : "#9a7cff" }); }
        break;
      case "Rock":
      case "Ground":
        for (let i = 0; i < Math.round(n * 0.8); i++) { const a = rnd(0, Math.PI * 2), v = rnd(80, r * 2.6); P({ kind: "plank", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, g: 800, life: rnd(0.5, 0.9), max: 0.9, size: rnd(2.5, 5.5), color: type === "Rock" ? "#9a9186" : "#9b7a4e", rot: rnd(0, 6), vr: rnd(-14, 14) }); }
        for (let i = 0; i < Math.round(n / 2); i++) { const a = rnd(0, Math.PI * 2); P({ kind: "smoke", x: x + Math.cos(a) * r * 0.3, y: y + Math.sin(a) * r * 0.2, vx: Math.cos(a) * 50, vy: -30, life: 0.9, max: 0.9, size: rnd(8, 13), grow: 24, color: "#b8a98e" }); }
        break;
      case "Steel":
        for (let i = 0; i < n * 2; i++) { const a = rnd(0, Math.PI * 2), v = rnd(120, r * 4); P({ kind: "spark", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, g: 300, life: rnd(0.3, 0.7), max: 0.7, size: rnd(1.4, 2.8), color: i % 2 ? "#ffffff" : "#c7d0dc" }); }
        break;
      case "Fighting":
        for (let i = 0; i < Math.round(n / 1.5); i++) { const a = rnd(0, Math.PI * 2), v = rnd(80, r * 2.6); P({ kind: "star", vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.35, 0.7), max: 0.7, size: rnd(4, 8), color: i % 2 ? "#ffb066" : "#ff6a4a", rot: rnd(0, 3), vr: rnd(-8, 8) }); }
        break;
      case "Flying":
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(60, r * 2.2); P({ kind: "leaf", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 40, life: rnd(0.7, 1.2), max: 1.2, size: rnd(3, 5.5), color: i % 2 ? "#ffffff" : "#cfe6ff", rot: rnd(0, 6), vr: rnd(-8, 8) }); }
        break;
      case "Bug":
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(60, r * 2.4); P({ kind: "spark", vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, g: 200, life: rnd(0.5, 0.9), max: 0.9, size: rnd(1.8, 3.2), color: i % 2 ? "#b6e04a" : "#7fbf2a" }); }
        break;
      case "Normal":
        for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(60, r * 2.2); P({ kind: "star", vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.3, 0.6), max: 0.6, size: rnd(3, 6), color: i % 2 ? "#ffffff" : "#e6dcc8", rot: rnd(0, 3), vr: rnd(-8, 8) }); }
        break;
      default:
        break;
    }
  }

  /** Rocks rising off the floor in a psychic pulse: they bob for a few seconds, then drop and crumble. */
  private drawRocks(g: CanvasRenderingContext2D, dt: number) {
    if (!this.rocks.length) return;
    for (const r of this.rocks) {
      r.t += dt;
      r.rot += r.vr * dt;
    }
    const keep: typeof this.rocks = [];
    for (const r of this.rocks) {
      const up = smooth(0, 0.8, r.t);
      const down = r.t > r.max - 0.5 ? smooth(r.max - 0.5, r.max, r.t) : 0;
      const h = r.hMax * up * (1 - down) + Math.sin(this.t * 2.2 + r.seed) * 5 * up;
      if (r.t >= r.max) {
        for (let i = 0; i < 6; i++) this.parts.push({ kind: "dot", x: r.x + rnd(-8, 8), y: r.y, vx: rnd(-90, 90), vy: rnd(-160, -40), g: 520, life: 0.6, max: 0.6, size: rnd(2.5, 5), grow: 0, color: "#8a7a68" });
        continue;
      }
      keep.push(r);
      const alpha = Math.min(1, up * 1.6);
      g.save();
      // shadow on the floor
      g.globalAlpha = 0.28 * alpha;
      g.fillStyle = "#000";
      g.beginPath();
      g.ellipse(r.x, r.y + 6, r.size * (1 - h / 260), r.size * 0.4, 0, 0, Math.PI * 2);
      g.fill();
      // the rock
      g.translate(r.x, r.y - h);
      g.rotate(r.rot);
      g.globalAlpha = alpha;
      const pts: [number, number][] = [];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const rr = r.size * (0.75 + 0.3 * Math.sin(i * 2.7 + r.seed));
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.85]);
      }
      g.fillStyle = "#6d6258";
      g.beginPath();
      pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.fill();
      g.fillStyle = "#9a8d7e";
      g.beginPath();
      g.moveTo(pts[0]![0], pts[0]![1]);
      g.lineTo(pts[1]![0], pts[1]![1]);
      g.lineTo(pts[2]![0], pts[2]![1]);
      g.lineTo(0, 0);
      g.closePath();
      g.fill();
      g.strokeStyle = "#2f2822";
      g.lineWidth = 1.5;
      g.beginPath();
      pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.stroke();
      // a purple glow underneath and a few motes
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.16 * alpha;
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r.size * 1.6);
      gr.addColorStop(0, "#d28bff");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, r.size * 1.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
      if (Math.random() < 0.05) this.parts.push({ kind: "dot", x: r.x + rnd(-r.size, r.size), y: r.y - h + r.size * 0.5, vx: 0, vy: -26, g: 0, life: 0.8, max: 0.8, size: 2, grow: 0, color: "#e0b0ff" });
    }
    this.rocks = keep;
  }

  /** A dotted pink thread from the holder to a foe it is lifting. */
  private drawTethers(g: CanvasRenderingContext2D, S: State) {
    for (const o of S.fighters) {
      if (!(o.grabT > 0)) continue;
      const by = S.fighters.find((x) => x.id === o.grabBy);
      if (!by) continue;
      g.save();
      g.strokeStyle = "#ffb3ee";
      g.lineWidth = 2.2;
      g.globalAlpha = 0.85;
      g.setLineDash([2, 8]);
      g.lineDashOffset = -this.t * 40;
      g.beginPath();
      g.moveTo(by.x, by.y - by.r * 0.6);
      g.lineTo(o.x, o.y - o.r * 0.6 - 24);
      g.stroke();
      g.restore();
    }
  }

  /** Onix and Steelix are drawn here instead of from a picture: a faceted stone head and a body of linked stones. */
  private drawRockSerpent(g: CanvasRenderingContext2D, f: Fighter, px: number, py: number, faceLeft: boolean, hist: { x: number; y: number }[], whiten: number, tint: string | null) {
    const steel = f.sp.id === "steelix";
    const mix = (hex: string, to: string, k: number) => {
      const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      const b = [1, 3, 5].map((i) => parseInt(to.slice(i, i + 2), 16));
      return `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * k)).join(",")})`;
    };
    let base = steel ? "#8d97a3" : "#7f98a3";
    let light = steel ? "#c9d2db" : "#b9cfd8";
    let dark = steel ? "#4f5964" : "#4a606b";
    if (tint) {
      base = mix(base.startsWith("#") ? base : "#7f98a3", tint, 0.5);
      light = mix(light, tint, 0.4);
    }
    const col2 = (c: string) => (whiten > 0 ? mix(c.startsWith("#") ? c : "#8fa6b0", "#ffffff", Math.min(1, whiten)) : c);
    const dir = faceLeft ? -1 : 1;
    const R = f.r * 1.35;
    const N = 10;
    const t = this.t;
    const moving = Math.hypot((hist[0]?.x ?? 0) - (hist[6]?.x ?? 0), (hist[0]?.y ?? 0) - (hist[6]?.y ?? 0)) > 4;
    const oy = py - f.y;
    const segs: { x: number; y: number; r: number; a: number }[] = [];
    let cx = px;
    let cy = py;
    for (let i = 1; i <= N; i++) {
      const h = hist[Math.min(hist.length - 1, i * 3)];
      let dx = (h?.x ?? cx) - (cx - 0);
      let dy = (h?.y ?? f.y) + oy - cy;
      let d = Math.hypot(dx, dy);
      if (d < 1) {
        dx = -dir;
        dy = 0.15;
        d = Math.hypot(dx, dy);
      }
      const gap = R * 0.88;
      const sway = Math.sin(t * (moving ? 6 : 2) - i * 0.85) * R * (moving ? 0.28 : 0.12);
      cx += (dx / d) * gap;
      cy += (dy / d) * gap;
      segs.push({ x: cx + (-dy / d) * sway, y: cy + (dx / d) * sway, r: R * (1.08 - i * 0.05), a: i });
    }
    g.save();
    g.lineJoin = "round";
    // the shadow under the whole body
    g.fillStyle = "rgba(0,0,0,.22)";
    for (const sg of [{ x: px, y: py, r: R }, ...segs]) {
      g.beginPath();
      g.ellipse(sg.x, sg.y + sg.r * 0.9, sg.r * 0.95, sg.r * 0.33, 0, 0, Math.PI * 2);
      g.fill();
    }
    const block = (x: number, y: number, r: number, k: number) => {
      const pts: [number, number][] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + k * 0.5;
        const rr = r * (0.88 + 0.16 * Math.sin(i * 2.1 + k * 1.7));
        pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.92]);
      }
      g.fillStyle = col2(base);
      g.beginPath();
      pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
      g.closePath();
      g.fill();
      g.fillStyle = col2(light);
      g.beginPath();
      g.moveTo(pts[5]![0], pts[5]![1]);
      g.lineTo(pts[6]![0], pts[6]![1]);
      g.lineTo(pts[7]![0], pts[7]![1]);
      g.lineTo(pts[0]![0], pts[0]![1]);
      g.lineTo(x, y);
      g.closePath();
      g.fill();
      g.fillStyle = col2(dark);
      g.beginPath();
      g.moveTo(pts[1]![0], pts[1]![1]);
      g.lineTo(pts[2]![0], pts[2]![1]);
      g.lineTo(pts[3]![0], pts[3]![1]);
      g.lineTo(pts[4]![0], pts[4]![1]);
      g.lineTo(x, y);
      g.closePath();
      g.fill();
      g.strokeStyle = "#26323b";
      g.lineWidth = 2;
      g.beginPath();
      pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
      g.closePath();
      g.stroke();
      if (steel && k % 2 === 0) {
        g.fillStyle = col2(light);
        g.beginPath();
        g.moveTo(x - r * 0.18, y - r * 0.75);
        g.lineTo(x, y - r * 1.25);
        g.lineTo(x + r * 0.18, y - r * 0.75);
        g.closePath();
        g.fill();
        g.stroke();
      }
    };
    for (let i = N - 1; i >= 0; i--) block(segs[i]!.x, segs[i]!.y, segs[i]!.r, i + 1);
    // the head
    g.translate(px, py);
    g.scale(dir, 1);
    const H = R * 0.95;
    const skull: [number, number][] = [[-0.95, 0.15], [-0.6, -0.85], [0.35, -1.0], [1.1, -0.35], [1.35, 0.3], [0.7, 0.75], [-0.55, 0.85]];
    g.fillStyle = col2(base);
    g.beginPath();
    skull.forEach(([a, b], i) => (i ? g.lineTo(a * H, b * H) : g.moveTo(a * H, b * H)));
    g.closePath();
    g.fill();
    g.fillStyle = col2(light);
    g.beginPath();
    g.moveTo(-0.6 * H, -0.85 * H);
    g.lineTo(0.35 * H, -1.0 * H);
    g.lineTo(1.1 * H, -0.35 * H);
    g.lineTo(0.2 * H, -0.2 * H);
    g.closePath();
    g.fill();
    g.fillStyle = col2(dark);
    g.beginPath();
    g.moveTo(-0.95 * H, 0.15 * H);
    g.lineTo(-0.55 * H, 0.85 * H);
    g.lineTo(0.7 * H, 0.75 * H);
    g.lineTo(0.1 * H, 0.3 * H);
    g.closePath();
    g.fill();
    g.strokeStyle = "#26323b";
    g.lineWidth = 2.2;
    g.beginPath();
    skull.forEach(([a, b], i) => (i ? g.lineTo(a * H, b * H) : g.moveTo(a * H, b * H)));
    g.closePath();
    g.stroke();
    // the horn
    g.fillStyle = col2(light);
    g.beginPath();
    g.moveTo(0.0 * H, -0.95 * H);
    g.lineTo(0.3 * H, -1.85 * H);
    g.lineTo(0.55 * H, -0.95 * H);
    g.closePath();
    g.fill();
    g.stroke();
    // a fierce eye, the mouth and two teeth
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(0.45 * H, -0.3 * H);
    g.lineTo(1.0 * H, -0.12 * H);
    g.lineTo(0.55 * H, 0.02 * H);
    g.closePath();
    g.fill();
    g.fillStyle = "#c0392b";
    g.beginPath();
    g.arc(0.72 * H, -0.1 * H, H * 0.07, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#26323b";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(0.35 * H, -0.42 * H);
    g.lineTo(1.05 * H, -0.2 * H);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-0.1 * H, 0.45 * H);
    g.lineTo(1.2 * H, 0.38 * H);
    g.stroke();
    g.fillStyle = "#f4f4f4";
    for (const tx of [0.45, 0.85]) {
      g.beginPath();
      g.moveTo(tx * H, 0.42 * H);
      g.lineTo((tx + 0.1) * H, 0.62 * H);
      g.lineTo((tx + 0.2) * H, 0.4 * H);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  /** The line, fan or circle that shows where the move being aimed will go. */
  private drawAim(g: CanvasRenderingContext2D) {
    const rt = this.reticle;
    if (rt) {
      g.save();
      g.strokeStyle = "rgba(255,255,255,.55)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(rt.x, rt.y, 9, 0, Math.PI * 2);
      g.moveTo(rt.x - 14, rt.y);
      g.lineTo(rt.x - 5, rt.y);
      g.moveTo(rt.x + 5, rt.y);
      g.lineTo(rt.x + 14, rt.y);
      g.moveTo(rt.x, rt.y - 14);
      g.lineTo(rt.x, rt.y - 5);
      g.moveTo(rt.x, rt.y + 5);
      g.lineTo(rt.x, rt.y + 14);
      g.stroke();
      g.restore();
    }
    const a = this.aimShow;
    if (!a || !a.from.alive) return;
    const { from: f, mv } = a;
    const reach = moveReach(mv);
    const dx = a.x - f.x;
    const dy = a.y - f.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const c = TYPE_COLOR[mv.type] ?? "#ffffff";
    const pulse = 0.55 + Math.sin(this.t * 10) * 0.2;
    g.save();
    g.lineCap = "round";
    const line = (ang: number, len: number, w: number, alpha: number) => {
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      const ex = f.x + (ux * cs - uy * sn) * len;
      const ey = f.y + (ux * sn + uy * cs) * len;
      g.strokeStyle = c;
      g.globalAlpha = alpha * pulse;
      g.lineWidth = w;
      g.setLineDash([10, 8]);
      g.beginPath();
      g.moveTo(f.x + (ux * cs - uy * sn) * f.r, f.y + (ux * sn + uy * cs) * f.r);
      g.lineTo(ex, ey);
      g.stroke();
      g.setLineDash([]);
      return [ex, ey] as const;
    };
    switch (mv.kind) {
      case "nova":
        g.globalAlpha = 0.18 * pulse;
        g.fillStyle = c;
        g.beginPath();
        g.arc(f.x, f.y, reach, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.8 * pulse;
        g.strokeStyle = c;
        g.lineWidth = 2;
        g.setLineDash([8, 6]);
        g.stroke();
        break;
      case "hazard":
      case "lob": {
        const dist = Math.min(d, reach);
        const tx = f.x + ux * dist;
        const ty = f.y + uy * dist;
        line(0, dist, 2, 0.6);
        g.globalAlpha = 0.2 * pulse;
        g.fillStyle = c;
        g.beginPath();
        g.arc(tx, ty, 66, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.9 * pulse;
        g.strokeStyle = c;
        g.lineWidth = 2.5;
        g.setLineDash([8, 6]);
        g.stroke();
        break;
      }
      case "spread":
        for (const off of [-0.42, -0.21, 0, 0.21, 0.42]) line(off, reach, off === 0 ? 3 : 2, off === 0 ? 0.8 : 0.45);
        break;
      case "beam":
      case "bolt":
        line(0, reach, 7, 0.28);
        line(0, reach, 2, 0.9);
        break;
      case "guard":
      case "heal":
      case "buff":
        break;
      default: {
        const [ex, ey] = line(0, reach, 3, 0.85);
        g.globalAlpha = 0.9 * pulse;
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(ex, ey);
        g.lineTo(ex - ux * 14 + uy * 7, ey - uy * 14 - ux * 7);
        g.lineTo(ex - ux * 14 - uy * 7, ey - uy * 14 + ux * 7);
        g.closePath();
        g.fill();
      }
    }
    g.restore();
  }

  /** What a foe is about to do, drawn on the floor so it can be dodged. */
  private drawTelegraphs(g: CanvasRenderingContext2D, S: State) {
    for (const f of S.fighters) {
      if (!f.alive || !f.cast || f.isPlayer) continue;
      const mv = MOVES[f.sp.moves[f.cast.slot]!]!;
      const prog = 1 - f.cast.t / f.cast.total;
      const pulse = 0.5 + Math.sin(this.t * 16) * 0.5;
      g.save();
      g.strokeStyle = `rgba(255,${100 + pulse * 70},80,${0.4 + prog * 0.5})`;
      g.fillStyle = `rgba(255,80,60,${0.06 + prog * 0.16})`;
      g.lineWidth = 3;
      const ang = Math.atan2(f.cast.dy, f.cast.dx);
      g.translate(f.x, f.y);
      if (mv.kind === "nova") {
        g.beginPath();
        g.arc(0, 0, mv.range ?? 130, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      } else if (mv.kind === "dash") {
        g.rotate(ang);
        g.fillRect(0, -f.r, mv.range ?? 200, f.r * 2);
        g.strokeRect(0, -f.r, mv.range ?? 200, f.r * 2);
      } else if (mv.kind === "beam") {
        g.rotate(ang);
        const L = mv.range ?? 260;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(L, -L * 0.14);
        g.lineTo(L, L * 0.14);
        g.closePath();
        g.fill();
        g.stroke();
      } else {
        g.rotate(ang);
        const n = mv.kind === "spread" ? mv.n ?? 3 : 1;
        for (let i = 0; i < (mv.vee ? 2 : n); i++) {
          g.save();
          if (mv.vee) g.translate(f.r + 14, 0);
          g.rotate(mv.vee ? (i ? 1 : -1) * mv.vee : (i - (n - 1) / 2) * 0.17);
          g.setLineDash([10, 8]);
          g.beginPath();
          g.moveTo(mv.vee ? 0 : f.r, 0);
          g.lineTo(mv.vee ? 150 : 360, 0);
          g.stroke();
          g.restore();
        }
      }
      g.restore();
    }
  }

  private drawProjs(g: CanvasRenderingContext2D, S: State) {
    if (this.shurLast.size) {
      const alive = new Set<number>();
      for (const p of S.projs) if (p.mv.startsWith("megashuriken")) alive.add(p.id);
      for (const [id, v] of this.shurLast) {
        if (alive.has(id)) continue;
        this.shurLast.delete(id);
        if (v.held) continue;
        v.R = Math.min(v.R, 90); // a very large one must not wash the whole screen out
        // it is spent: a burst of water, a ring, spray thrown up and a cloud of mist
        const k1 = v.fire ? "#fff0cf" : "#e9f8ff", k2 = v.fire ? "#ff9a3a" : "#59b8ff", k3 = v.fire ? "#ff6a1a" : "#3f94ff", k4 = v.fire ? "#ffd9a0" : "#cfeeff", k5 = v.fire ? "#ff7a20" : "#4aa8ff";
        this.ring(v.x, v.y, k1, v.R * 3.2, 0.5);
        this.ring(v.x, v.y, k2, v.R * 2.4, 0.75);
        this.parts.push({ kind: "glow", x: v.x, y: v.y, vx: 0, vy: 0, g: 0, life: 0.45, max: 0.45, size: v.R * 0.3, grow: v.R * 1.6, color: k3 });
        for (let i = 0; i < 34; i++) {
          const a = Math.random() * Math.PI * 2, sp = rnd(120, 520);
          this.parts.push({ kind: "dot", x: v.x, y: v.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, g: 520, life: rnd(0.4, 0.9), max: 0.9, size: rnd(2, 5), grow: 0, color: i % 3 ? k4 : "#ffffff" });
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          this.parts.push({ kind: "glow", x: v.x + Math.cos(a) * v.R * 0.5, y: v.y + Math.sin(a) * v.R * 0.5, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, g: 0, life: 0.7, max: 0.7, size: v.R * 0.2, grow: v.R * 1.1, color: k5 });
        }
        for (let i = 0; i < 6; i++) this.parts.push({ kind: "star", x: v.x, y: v.y, vx: rnd(-260, 260), vy: rnd(-260, 60), g: 200, life: 0.7, max: 0.7, size: rnd(4, 7), grow: 0, color: "#ffffff", rot: 0, vr: 9 });
        this.shake = Math.max(this.shake, 8);
        this.shakeT = Math.max(this.shakeT, 0.25);
      }
    }
    // streams (Hydro Pump, Flamethrower, Ice Beam...) are drawn as one continuous jet from the mouth, not as separate dots
    const streams = new Map<number, Proj[]>();
    for (const p of S.projs) {
      if (p.beam) {
        const l = streams.get(p.owner) ?? [];
        l.push(p);
        streams.set(p.owner, l);
        continue;
      }
      const c = col(p.type);
      if (this.v3) {
        // a shot flies at body height: a shadow runs along the floor under it
        this.at(g, p.x, p.y, "fl", () => {
          g.fillStyle = "rgba(0,0,0,.28)";
          g.beginPath();
          g.ellipse(p.x, p.y, 9, 9, 0, 0, Math.PI * 2);
          g.fill();
        });
      }
      if (this.pxShot(p) || (p.beam && this.pxStreams.has(p.owner))) continue; // drawn as pixel art instead (see pixelWorld)
      if (p.mv === "vcreate") {
        // one lick of the great fire V: a round flame, hot white at the heart; the shots sit close so together they read as a solid letter V
        const R = 17, up = this.v3 ? 0 : 14, fl = Math.sin(this.t * 22 + p.id * 1.7) * 0.12 + 1;
        this.at(g, p.x, p.y, "mix", () => {
          g.save();
          g.translate(p.x, p.y - up);
          g.scale(fl, fl);
          const gr = g.createRadialGradient(0, 0, 1, 0, 0, R);
          gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.28, "#ffe27a"); gr.addColorStop(0.62, "#ff8a1f"); gr.addColorStop(1, "rgba(255,60,10,0)");
          g.fillStyle = gr;
          g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
          g.restore();
        }, "p", this.v3 ? 30 : 0);
        if (Math.random() < 0.55) this.parts.push({ kind: "spark", x: p.x + rnd(-8, 8), y: p.y - up + rnd(-8, 8), vx: rnd(-40, 40) - p.vx * 0.1, vy: rnd(-90, -20), g: 0, life: rnd(0.3, 0.55), max: 0.55, size: rnd(1.5, 3), grow: 0, color: Math.random() < 0.5 ? "#ffd27a" : "#ff7a2a", rot: 0, vr: 0 });
        continue;
      }
      if (COSMIC_SHOT[p.type] && !p.beam && !((p.hold ?? 0) > 0) && !p.mv.startsWith("megashuriken") && p.mv !== "watershuriken" && !SLASH_SHOTS[p.mv] && !WIND_SHOTS[p.mv] && !DRAKE_SHOTS.has(p.mv)) {
        const R = Math.max(20, p.r * 2.5), up = 18, ang = Math.atan2(p.vy, p.vx), age = S.time - p.born;
        this.at(g, p.x, p.y, "mix", () => {
          g.save(); g.translate(p.x, p.y - (this.v3 ? 0 : up)); g.rotate(ang);
          if (!drawVariantShot(g, p.mv, this.t + p.id, R, age)) drawCosmicShot(g, COSMIC_SHOT[p.type]!, p.type, this.t + p.id, R, age);
          drawShotStack(g, p.mv, col(p.type), this.t + p.id, R, age);
          g.restore();
        }, "p", this.v3 ? 32 : 0);
        if (Math.random() < 0.8) this.parts.push({ kind: "spark", x: p.x - Math.cos(ang) * R * 2 + rnd(-6, 6), y: p.y - (this.v3 ? 0 : up) - Math.sin(ang) * R * 2 + rnd(-6, 6), vx: -Math.cos(ang) * 60 + rnd(-50, 50), vy: -Math.sin(ang) * 60 + rnd(-50, 50), g: 0, life: rnd(0.3, 0.6), max: 0.6, size: rnd(1.2, 2.6), grow: 0, color: Math.random() < 0.5 ? "#e8f0ff" : "#ffe6a0", rot: 0, vr: 0 });
        continue;
      }
      if (WIND_SHOTS[p.mv]) {
        const [ce, cb] = WIND_SHOTS[p.mv]!;
        const R = Math.max(26, p.r * 3.2), up = 18, ang = Math.atan2(p.vy, p.vx);
        this.at(g, p.x, p.y, "mix", () => {
          const cy = p.y - (this.v3 ? 0 : up);
          g.save();
          g.translate(p.x, cy);
          g.rotate(ang);
          const tr = g.createLinearGradient(-R * 3, 0, 0, 0);
          tr.addColorStop(0, "rgba(255,255,255,0)"); tr.addColorStop(1, cb);
          g.globalAlpha = 0.35; g.fillStyle = tr;
          g.beginPath(); g.moveTo(-R * 3, 0); g.lineTo(0, -R * 0.7); g.lineTo(0, R * 0.7); g.closePath(); g.fill();
          g.globalAlpha = 1; g.lineCap = "round";
          const spin = this.t * 14 + p.id;
          for (let a = 0; a < 3; a++) {
            const a0 = spin + (a * Math.PI * 2) / 3;
            g.beginPath();
            for (let i = 0; i <= 14; i++) {
              const u = i / 14, r = R * (0.15 + 0.85 * u), th = a0 + u * 2.4;
              const x = Math.cos(th) * r * 1.15, y = Math.sin(th) * r * 0.8;
              i ? g.lineTo(x, y) : g.moveTo(x, y);
            }
            g.strokeStyle = cb; g.lineWidth = R * 0.2; g.globalAlpha = 0.75; g.stroke();
            g.strokeStyle = ce; g.lineWidth = R * 0.07; g.globalAlpha = 1; g.stroke();
          }
          g.restore();
        }, "p", this.v3 ? 32 : 0);
        if (Math.random() < 0.7) this.parts.push({ kind: "dot", x: p.x - Math.cos(ang) * R + rnd(-5, 5), y: p.y - (this.v3 ? 0 : up) - Math.sin(ang) * R + rnd(-5, 5), vx: -Math.cos(ang) * 80 + rnd(-40, 40), vy: -Math.sin(ang) * 80 + rnd(-40, 40), g: 0, life: rnd(0.25, 0.45), max: 0.45, size: rnd(1.6, 3), grow: 0, color: ce, rot: 0, vr: 0 });
        continue;
      }
      if (SLASH_SHOTS[p.mv]) {
        // a sharp crescent of cutting air / psychic force, pointing the way it flies, with a streak behind
        const [ce, cb] = SLASH_SHOTS[p.mv]!;
        const R = Math.max(22, p.r * 2.6), up = 18, ang = Math.atan2(p.vy, p.vx);
        this.at(g, p.x, p.y, "mix", () => {
          const cy = p.y - (this.v3 ? 0 : up);
          g.save();
          g.translate(p.x, cy);
          g.rotate(ang);
          g.globalCompositeOperation = "lighter";
          // trail
          const tr = g.createLinearGradient(-R * 2.6, 0, 0, 0);
          tr.addColorStop(0, "rgba(255,255,255,0)"); tr.addColorStop(1, cb);
          g.globalAlpha = 0.45; g.fillStyle = tr;
          g.beginPath(); g.moveTo(-R * 2.6, 0); g.lineTo(-R * 0.2, -R * 0.55); g.lineTo(-R * 0.2, R * 0.55); g.closePath(); g.fill();
          g.globalAlpha = 0.9;
          g.globalCompositeOperation = "source-over";
          // crescent: a big arc minus an offset arc
          g.beginPath();
          g.moveTo(-R * 0.25, -R * 1.05);
          g.quadraticCurveTo(R * 1.25, -R * 0.55, R * 1.1, 0);
          g.quadraticCurveTo(R * 1.25, R * 0.55, -R * 0.25, R * 1.05);
          g.quadraticCurveTo(R * 0.45, 0, -R * 0.25, -R * 1.05);
          g.closePath();
          const gr = g.createLinearGradient(-R * 0.3, 0, R * 1.1, 0);
          gr.addColorStop(0, cb); gr.addColorStop(0.7, cb); gr.addColorStop(1, ce);
          g.fillStyle = gr; g.fill();
          g.lineWidth = 1.5; g.strokeStyle = ce; g.stroke();
          g.restore();
        }, "p", this.v3 ? 32 : 0);
        if (Math.random() < 0.7) this.parts.push({ kind: "dot", x: p.x - Math.cos(ang) * R + rnd(-4, 4), y: p.y - (this.v3 ? 0 : up) - Math.sin(ang) * R + rnd(-4, 4), vx: -Math.cos(ang) * 90 + rnd(-40, 40), vy: -Math.sin(ang) * 90 + rnd(-40, 40), g: 0, life: rnd(0.25, 0.45), max: 0.45, size: rnd(1.6, 3), grow: 0, color: ce, rot: 0, vr: 0 });
        continue;
      }
      if (p.mv === "watershuriken") {
        // smooth art (a sharp star of rippling water), spinning as it flies, with spray and sparkles behind it
        const R = Math.max(20, p.r * 2.2), up = 18, ang = Math.atan2(p.vy, p.vx);
        this.at(g, p.x, p.y, "mix", () => drawShuriken(g, p.x, p.y - (this.v3 ? 0 : up), R, this.t * 16 + p.id, this.t), "p", this.v3 ? 32 : 0);
        if (Math.random() < 0.8) {
          const cy0 = p.y - (this.v3 ? 0 : up);
          for (let i = 0; i < 2; i++) this.parts.push({ kind: i ? "star" : "dot", x: p.x - Math.cos(ang) * R * 0.5 + rnd(-5, 5), y: cy0 - Math.sin(ang) * R * 0.5 + rnd(-5, 5), vx: -Math.cos(ang) * 110 + rnd(-50, 50), vy: -Math.sin(ang) * 110 + rnd(-50, 50), g: i ? 0 : 220, life: rnd(0.3, 0.55), max: 0.55, size: i ? rnd(2.5, 4) : rnd(1.6, 3), grow: 0, color: i ? "#ffffff" : "#bfe8ff", rot: 0, vr: 10 });
        }
        continue;
      }
      if (p.mv.startsWith("megashuriken")) {
        const ash = p.mv.endsWith(":ash");
        const dyna = p.mv.endsWith(":dyna"); // Dynamax Greninja: a huge shuriken over its head that turns orange before it is thrown
        const held = (p.hold ?? 0) > 0;
        const q = held ? 1 - (p.hold ?? 0) / (p.holdMax || 1) : 1;
        const sc = held ? 0.12 + 0.88 * (1 - (1 - q) ** 3) : 1;
        const R = p.r * (ash ? 2.5 : dyna ? (this.v3 ? 1.7 : 2.3) : 2.0) * sc;
        const age = S.time - p.born;
        const spin = ash ? (held ? 0.35 + q * 0.5 : this.t * 12) : this.t * (held ? 6 + q * 8 : 16);
        const own = dyna ? S.fighters.find((x) => x.id === p.owner) : undefined;
        const headUp = (own?.r ?? 22) * 2.5 + R * 0.45;
        const up = dyna ? (held ? headUp : 14 + (headUp - 14) * Math.max(0, 1 - age / 0.3)) : ash ? (held ? R * 0.9 + 12 : 18) : held ? 30 + q * 14 : 14;
        // blue at first, then it heats to orange as the clones spin it up
        const mixF = dyna ? (held ? Math.min(1, Math.max(0, (q - 0.4) / 0.4)) : 1) : 0;
        const fire = mixF > 0.5;
        this.at(g, p.x, p.y, "mix", () => {
          if (ash) return drawBondShuriken(g, p.x, p.y - (this.v3 ? 0 : up), R, spin, this.t);
          const yy = p.y - (this.v3 ? 0 : up);
          if (mixF < 1) drawShuriken(g, p.x, yy, R, spin, this.t, 1, 1 - mixF);
          if (mixF > 0) drawShuriken(g, p.x, yy, R, spin, this.t, 1, mixF, "fire");
        }, "p", this.v3 ? (dyna ? 32 + up - 14 : ash && held ? 32 + R * 0.9 : 32 + (held ? 14 : 0)) : 0);
        const cA = fire ? "#fff0c8" : "#e9f8ff", cB = fire ? "#ff9a3a" : "#8fd0ff", cG = fire ? "#ff8a2a" : "#5fb4ff", cW = fire ? "#ffd9a0" : "#cfeeff", cW2 = fire ? "#ff6a1a" : "#3f9cff";
        // spray flung off the blade tips as it spins, bubbles and mist round it, motes drawn in while it forms
        {
          const ang0 = Math.atan2(p.vy, p.vx);
          const cy0 = p.y - (this.v3 ? 0 : up);
          const nTip = held ? 1 : 2;
          for (let i = 0; i < nTip; i++) {
            const k = Math.floor(Math.random() * 4);
            const a = spin + (k * Math.PI) / 2;
            const tx = p.x + Math.cos(a) * R * 0.95, ty = cy0 + Math.sin(a) * R * 0.95;
            const tang = a + Math.PI / 2;
            const fl = held ? 110 : 190;
            this.parts.push({ kind: ash ? "spark" : "dot", x: tx, y: ty, vx: Math.cos(tang) * fl + (held ? 0 : Math.cos(ang0) * 60) + rnd(-30, 30), vy: Math.sin(tang) * fl + (held ? 0 : Math.sin(ang0) * 60) + rnd(-30, 30), g: 180, life: rnd(0.35, 0.65), max: 0.65, size: rnd(1.8, 3.6), grow: 0, color: i % 2 ? cA : cB });
          }
          if (Math.random() < 0.35) {
            const a = Math.random() * Math.PI * 2;
            this.parts.push({ kind: "glow", x: p.x + Math.cos(a) * R * 0.9, y: cy0 + Math.sin(a) * R * 0.9, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 20, g: 0, life: 0.6, max: 0.6, size: R * 0.1, grow: R * 0.45, color: cG });
          }
          if (Math.random() < 0.25) this.parts.push({ kind: "ring", x: p.x + rnd(-R, R) * 0.8, y: cy0 + rnd(-R, R) * 0.8, vx: 0, vy: -40, g: 0, life: 0.7, max: 0.7, size: 2, grow: 12, color: "#d8f2ff" });
          if (held && Math.random() < 0.7) {
            // water motes pulled in from the ring around it
            const a = Math.random() * Math.PI * 2, d = R * rnd(1.8, 2.8), tm = 0.3;
            this.parts.push({ kind: "dot", x: p.x + Math.cos(a) * d, y: cy0 + Math.sin(a) * d, vx: -Math.cos(a) * d / tm, vy: -Math.sin(a) * d / tm, g: 0, life: tm, max: tm, size: rnd(1.6, 3), grow: 0, color: cW });
          }
          this.shurLast.set(p.id, { x: p.x, y: cy0, R, held, fire });
        }
        if (!held && Math.random() < 0.9) {
          // a wet wake: droplets and spray thrown off behind it
          const ang = Math.atan2(p.vy, p.vx);
          for (let i = 0; i < 2; i++) this.parts.push({ kind: i ? "dot" : "glow", x: p.x - Math.cos(ang) * R * 0.5 + rnd(-8, 8), y: p.y - Math.sin(ang) * R * 0.5 - up + rnd(-8, 8), vx: -Math.cos(ang) * 120 + rnd(-60, 60), vy: -Math.sin(ang) * 120 + rnd(-60, 60), g: i ? 260 : 0, life: 0.4, max: 0.4, size: i ? rnd(2, 4) : 10, grow: i ? 0 : 40, color: i ? cW : cW2 });
        }
        void age;
        continue;
      }
      if (this.tilted && !p.beam && DRAKE_SHOTS.has(p.mv)) {
        // the dragon stands up in the tilted and player views; only its rune strip lies on the floor
        const ang = Math.atan2(p.vy, p.vx), age = S.time - p.born;
        // (the 45° view draws in world units, so the picture is moved to the shot; the player view has already put its origin there)
        const mv0 = (fn: () => void, up = 0) => { if (this.v3) return fn(); g.save(); g.translate(p.x, p.y - up); fn(); g.restore(); };
        this.at(g, p.x, p.y, "fl", () => mv0(() => drawDrakeGround(g, p.mv, ang, age, this.t)));
        const sa = this.v3 ? ang - this.yaw - Math.PI / 2 : ang;
        this.at(g, p.x, p.y, "bb", () => mv0(() => drawDrakeBody(g, p.mv, sa, age, this.t), drakeShotLift(p.mv)), "p", drakeShotLift(p.mv));
      } else this.at(g, p.x, p.y, "mix", () => drawShot(g, p, S.time - p.born, this.t), "p", this.v3 ? 32 : 0);
      if (!specShotTrail(p, this.sctx)) {
        const tmd = MOVES[p.mv];
        if (tmd && !OWN_SHOT_ART.has(p.mv)) vfxTrail(tmd, p, this.sctx);
        else this.trail(p, c);
      }
    }
    for (const [owner, list] of streams) {
      const f = S.fighters.find((x) => x.id === owner);
      if (!f) continue;
      if (!this.v3 || !this.tilted) {
        this.at(g, f.x, f.y, "fl", () => this.drawStream(g, f, list), "p", this.v3 ? 26 : 0);
        continue;
      }
      // seen from behind or through the eyes, a jet running away from the camera must shrink with distance: draw it in short
      // slices, each placed on the floor where it is, so it tapers and follows the camera instead of standing up as a column
      let far = list[0]!;
      for (const p of list) if (Math.hypot(p.x - f.x, p.y - f.y) > Math.hypot(far.x - f.x, far.y - f.y)) far = p;
      const dd = Math.hypot(far.x - f.x, far.y - f.y) || 1;
      const ux = (far.x - f.x) / dd;
      const uy = (far.y - f.y) / dd;
      const mx = f.x + ux * f.r * 0.9;
      const my = f.y - f.r * 0.45 + uy * f.r * 0.5;
      const L = Math.hypot(far.x - mx, far.y - my);
      const n = Math.max(1, Math.min(7, Math.ceil(L / 45)));
      const nx = -uy;
      const ny = ux;
      for (let i = 0; i < n; i++) {
        const d0 = i === 0 ? -140 : (L * i) / n - 2;
        const d1 = i === n - 1 ? L + 140 : (L * (i + 1)) / n + 2;
        const dm = (L * (i + 0.5)) / n;
        const q3 = this.proj3(mx + ux * dm, my + uy * dm);
        if (!q3 || q3.depth < (this.view === "first" ? 120 : 45)) continue; // right at the camera: it would only be a smear
        this.at(g, mx + ux * dm, my + uy * dm, "fl", () => {
          g.save();
          g.beginPath();
          g.moveTo(mx + ux * d0 + nx * 160, my + uy * d0 + ny * 160);
          g.lineTo(mx + ux * d1 + nx * 160, my + uy * d1 + ny * 160);
          g.lineTo(mx + ux * d1 - nx * 160, my + uy * d1 - ny * 160);
          g.lineTo(mx + ux * d0 - nx * 160, my + uy * d0 - ny * 160);
          g.closePath();
          g.clip();
          this.drawStream(g, f, list);
          g.restore();
        }, "p", 26);
      }
    }
  }

  /** One continuous jet from the attacker's mouth to the front-most drop, in the look of its type. */
  private drawStream(g: CanvasRenderingContext2D, f: Fighter, list: Proj[]) {
    const type = list[0]!.type;
    const c = col(type);
    // the line the jet follows: from the mouth through the drops, nearest first
    const sorted = list.map((p) => ({ x: p.x, y: p.y, d: Math.hypot(p.x - f.x, p.y - f.y), p })).sort((a, b) => a.d - b.d);
    const first = sorted[0]!;
    const last = sorted[sorted.length - 1]!;
    const ux = (last.x - f.x) / (last.d || 1);
    const uy = (last.y - f.y) / (last.d || 1);
    const mo = this.v3 ? null : this.mouthOf(f.id); // from above: out of the mouth read from its picture
    const mx = mo ? f.x + mo.ox : f.x + ux * f.r * 0.9;
    const my = mo ? f.y + mo.oy : f.y - f.r * 0.45 + uy * f.r * 0.5;
    const len = Math.hypot(last.x - mx, last.y - my);
    if (len < 6) return;
    const nx = -uy;
    const ny = ux;
    const t = this.t;
    void first;
    g.save();
    if (type === "Water") {
      // a thick wavy jet: tapered body with a dark rim, scrolling white wave crests, foam on the edges and a white swirl splash at the tip
      g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      g.strokeStyle = "rgba(60,150,255,.18)"; g.lineWidth = 46; g.beginPath(); g.moveTo(mx, my); g.lineTo(last.x, last.y); g.stroke();
      g.strokeStyle = "rgba(140,220,255,.16)"; g.lineWidth = 28; g.beginPath(); g.moveTo(mx, my); g.lineTo(last.x, last.y); g.stroke();
      g.restore();
      const half = (d: number) => (7 + Math.min(1, d / 90) * 8) * (0.9 + Math.sin(d * 0.05 - t * 14) * 0.1);
      const edge = (side: number) => {
        const pts: [number, number][] = [];
        for (let d = 0; d <= len; d += 6) {
          const w = Math.sin(d * 0.045 - t * 12) * 3.5;
          pts.push([mx + ux * d + nx * (w + side * half(d)), my + uy * d + ny * (w + side * half(d))]);
        }
        return pts;
      };
      const L = edge(-1), Rr = edge(1).reverse();
      const body = (grow: number, fill: string | CanvasGradient) => {
        g.fillStyle = fill;
        g.beginPath();
        L.forEach((p, i) => (i ? g.lineTo(p[0] + nx * 0, p[1]) : g.moveTo(p[0], p[1])));
        Rr.forEach((p) => g.lineTo(p[0], p[1]));
        g.closePath();
        if (grow) { g.lineWidth = grow; g.strokeStyle = fill; g.lineJoin = "round"; g.stroke(); }
        g.fill();
      };
      body(5, "#14498f");
      const grad = g.createLinearGradient(mx, my, last.x, last.y);
      grad.addColorStop(0, "#5fb4ff"); grad.addColorStop(1, "#2f86e6");
      body(0, grad);
      g.lineCap = "round";
      g.strokeStyle = "rgba(190,230,255,.85)"; g.lineWidth = 2.5;
      for (const side of [-0.45, 0.45]) { // glossy streaks
        g.beginPath();
        for (let d = 0; d <= len; d += 8) {
          const w = Math.sin(d * 0.045 - t * 12) * 3.5 + side * half(d);
          const x = mx + ux * d + nx * w, y = my + uy * d + ny * w;
          if (d === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = "#ffffff"; g.lineWidth = 2.2; // crest chevrons flowing outward
      const off = (t * 150) % 22;
      for (let d = off; d < len; d += 22) {
        const h = half(d), w = Math.sin(d * 0.045 - t * 12) * 3.5;
        const cx = mx + ux * d + nx * w, cy = my + uy * d + ny * w;
        g.beginPath();
        g.moveTo(cx - nx * h * 0.8 - ux * 5, cy - ny * h * 0.8 - uy * 5);
        g.lineTo(cx + ux * 4, cy + uy * 4);
        g.lineTo(cx + nx * h * 0.8 - ux * 5, cy + ny * h * 0.8 - uy * 5);
        g.stroke();
      }
      // the splash: spiralling white arcs
      g.strokeStyle = "#ffffff"; g.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        const r0 = 12 + k * 7, a0 = t * 9 + k * 2.1;
        g.beginPath(); g.arc(last.x, last.y, r0, a0, a0 + 2.4); g.stroke();
      }
      g.fillStyle = "#ffffff";
      g.beginPath(); g.arc(last.x, last.y, 6, 0, 6.3); g.fill();
        } else if (type === "Fire") {
      // a roaring jet: a wide heat glow, rolling additive fireballs from red to white-hot, flame tongues peeling off and a roaring muzzle
      g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      g.strokeStyle = "rgba(255,80,10,.14)"; g.lineWidth = 56; g.beginPath(); g.moveTo(mx, my); g.lineTo(last.x, last.y); g.stroke();
      g.strokeStyle = "rgba(255,150,30,.18)"; g.lineWidth = 34; g.beginPath(); g.moveTo(mx, my); g.lineTo(last.x, last.y); g.stroke();
      const ball = (x: number, y: number, rr: number, c0: string, c1: string) => {
        const gr = g.createRadialGradient(x, y, 0, x, y, rr);
        gr.addColorStop(0, c0); gr.addColorStop(1, c1);
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
      };
      for (let d = len; d >= 0; d -= 9) {
        const k = d / Math.max(1, len);
        const wob = Math.sin(d * 0.07 - t * 18) * (3 + k * 6);
        const x = mx + ux * d + nx * wob, y = my + uy * d + ny * wob;
        const rr = 8 + k * 22;
        ball(x, y, rr * 1.5, "rgba(255,70,10,.5)", "rgba(120,10,0,0)");
        ball(x + nx * Math.sin(d * 0.2 + t * 12) * 3, y, rr, "rgba(255,150,30,.75)", "rgba(255,60,0,0)");
        ball(x, y, rr * 0.55, "rgba(255,235,140,.9)", "rgba(255,170,40,0)");
      }
      // the white-hot core, flickering along the line
      g.strokeStyle = "rgba(255,250,220,.9)"; g.lineWidth = 5 + Math.sin(t * 40) * 1.5; g.beginPath();
      for (let d = 0; d <= len; d += 10) { const w = Math.sin(d * 0.1 - t * 25) * 2.2; const x = mx + ux * d + nx * w, y = my + uy * d + ny * w; d ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      // tongues of flame licking off the sides
      for (let d = (t * 120) % 28; d < len; d += 28) {
        const k = d / Math.max(1, len), sd = (Math.floor(d / 28) % 2) ? 1 : -1;
        const bx = mx + ux * d, by = my + uy * d, h = 14 + k * 26 * (0.7 + 0.3 * Math.sin(t * 20 + d));
        g.fillStyle = sd > 0 ? "rgba(255,120,20,.8)" : "rgba(255,190,50,.8)";
        g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + nx * sd * h * 0.7 + ux * 6, by + ny * sd * h * 0.7 + uy * 6, bx + nx * sd * h + ux * 18, by + ny * sd * h + uy * 18); g.quadraticCurveTo(bx + nx * sd * h * 0.4 + ux * 14, by + ny * sd * h * 0.4 + uy * 14, bx + ux * 10, by + uy * 10); g.fill();
      }
      // impact fireball
      ball(last.x, last.y, 54, "rgba(255,235,150,.9)", "rgba(255,80,0,0)");
      ball(last.x, last.y, 30, "rgba(255,255,255,.7)", "rgba(255,200,80,0)");
      if (Math.random() < 0.9) {
        const dd = Math.random() * len, k2 = dd / Math.max(1, len);
        this.parts.push({ kind: "flame", x: mx + ux * dd + nx * rnd(-10, 10), y: my + uy * dd + ny * rnd(-10, 10), vx: nx * rnd(-60, 60), vy: rnd(-90, -30), g: -50, life: 0.5, max: 0.5, size: 6 + k2 * 8, grow: 0, color: "#ff6a1a", seed: Math.floor(rnd(0, 99)) });
        this.parts.push({ kind: "spark", x: mx + ux * dd, y: my + uy * dd, vx: ux * 120 + nx * rnd(-150, 150), vy: uy * 120 + ny * rnd(-150, 150) - 40, g: -20, life: rnd(0.4, 0.9), max: 0.9, size: rnd(1.5, 3), grow: 0, color: Math.random() < 0.5 ? "#ffd84d" : "#ff8a3d" });
      }
      if (Math.random() < 0.8) this.parts.push({ kind: "spark", x: last.x, y: last.y, vx: rnd(-200, 200), vy: rnd(-220, 60), g: 260, life: rnd(0.4, 0.8), max: 0.8, size: rnd(1.5, 3), grow: 0, color: "#ffcf4d" });
    } else if (type === "Ice") {
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      g.strokeStyle = "rgba(120,210,255,.35)";
      g.lineWidth = 18;
      g.beginPath();
      g.moveTo(mx, my);
      g.lineTo(last.x, last.y);
      g.stroke();
      g.strokeStyle = "#bff0ff";
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(mx, my);
      g.lineTo(last.x, last.y);
      g.stroke();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(mx, my);
      g.lineTo(last.x, last.y);
      g.stroke();
      g.globalCompositeOperation = "source-over";
      for (let d = 14; d < len; d += 26) {
        const sx = mx + ux * d + nx * Math.sin(d + t * 4) * 9;
        const sy = my + uy * d + ny * Math.sin(d + t * 4) * 9;
        g.fillStyle = "#e8fbff";
        g.beginPath();
        g.moveTo(sx, sy - 6);
        g.lineTo(sx + 3.5, sy);
        g.lineTo(sx, sy + 6);
        g.lineTo(sx - 3.5, sy);
        g.closePath();
        g.fill();
      }
    } else if (type === "Electric") {
      // a crackling lightning beam: a jagged white-yellow bolt that re-forms every few frames, with branches and sparks
      g.globalCompositeOperation = "lighter"; g.lineCap = "round"; g.lineJoin = "round";
      const seed = Math.floor(t * 30);
      const jag = (k: number) => { const v = Math.sin((k + 1) * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
      const bolt = (wd: number, cc: string, amp: number) => {
        g.strokeStyle = cc; g.lineWidth = wd; g.beginPath();
        for (let d = 0, k = 0; d <= len; d += 14, k++) { const j = jag(k) * amp * Math.min(1, d / 40); const x = mx + ux * d + nx * j, y = my + uy * d + ny * j; d ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
      };
      bolt(14, "rgba(255,225,60,.3)", 16); bolt(6, "#ffe14d", 16); bolt(2.5, "#ffffff", 16);
      g.strokeStyle = "#fff3a0"; g.lineWidth = 2;
      for (let b = 0; b < 4; b++) { const d = ((b * 53 + seed * 7) % Math.max(30, len)); const sd = b % 2 ? 1 : -1; g.beginPath(); g.moveTo(mx + ux * d, my + uy * d); g.lineTo(mx + ux * (d + 16) + nx * sd * 22, my + uy * (d + 16) + ny * sd * 22); g.lineTo(mx + ux * (d + 30) + nx * sd * 30, my + uy * (d + 30) + ny * sd * 30); g.stroke(); }
    } else if (type === "Ghost" || type === "Dark") {
      // a thin crackling violet beam, dark halo, white-violet core and drifting sparkles
      g.lineCap = "round"; g.lineJoin = "round";
      g.strokeStyle = "rgba(25,5,45,.55)"; g.lineWidth = 20;
      g.beginPath(); g.moveTo(mx, my); g.lineTo(last.x, last.y); g.stroke();
      g.globalCompositeOperation = "lighter";
      for (const [w, cc] of [[11, "rgba(150,60,255,.55)"], [5, "#c77dff"]] as const) {
        g.strokeStyle = cc; g.lineWidth = w;
        g.beginPath();
        for (let d = 0; d <= len; d += 7) {
          const j = Math.sin(d * 0.3 - t * 40) * (w > 6 ? 2.5 : 1.5) * Math.min(1, d / 40);
          const x = mx + ux * d + nx * j, y = my + uy * d + ny * j;
          if (d === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = "#f4e6ff"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(mx, my); g.lineTo(last.x, last.y); g.stroke();
      g.fillStyle = "#e9c9ff";
      for (let k = 0; k < 7; k++) {
        const d = ((t * 120 + k * 37) % Math.max(20, len));
        const sw = Math.sin(k * 5 + t * 6) * 12;
        g.beginPath(); g.arc(mx + ux * d + nx * sw, my + uy * d + ny * sw, 1.8, 0, 6.3); g.fill();
      }
    } else if (type === "Psychic") {
      // a thick pink beam with bright core and rings sliding along it
      g.lineCap = "round";
      g.globalCompositeOperation = "lighter";
      for (const [w, cc] of [[34, "rgba(255,90,200,.25)"], [20, "rgba(255,120,220,.6)"], [9, "#ffd0f2"], [4, "#ffffff"]] as const) {
        g.strokeStyle = cc; g.lineWidth = w * (0.92 + Math.sin(t * 28) * 0.08);
        g.beginPath(); g.moveTo(mx, my); g.lineTo(last.x, last.y); g.stroke();
      }
      g.strokeStyle = "rgba(255,230,250,.9)"; g.lineWidth = 2.5;
      const o = (t * 220) % 40;
      for (let d = o; d < len; d += 40) {
        const cx = mx + ux * d, cy = my + uy * d, h = 14 + Math.min(1, d / 120) * 6;
        g.beginPath(); g.ellipse(cx, cy, 5, h, Math.atan2(uy, ux), 0, 6.3); g.stroke();
      }
    } else {
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      for (const [w, col2, a] of [[18, c, 0.28], [9, c, 0.7], [3.5, "#ffffff", 0.95]] as const) {
        g.strokeStyle = col2;
        g.globalAlpha = a * (0.85 + Math.sin(t * 30) * 0.15);
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(mx, my);
        g.lineTo(last.x, last.y);
        g.stroke();
      }
    }
    g.restore();
    // a flare at the mouth and the glow where it ends
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const [x, y, r] of [[mx, my, 16], [last.x, last.y, 22]] as const) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "#ffffff");
      gr.addColorStop(0.4, c);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // element particles along the whole jet
    {
      const dd = Math.random() * len;
      const px = mx + ux * dd, py = my + uy * dd;
      if (type === "Water") {
        if (Math.random() < 0.9) this.parts.push({ kind: "spark", x: px + nx * rnd(-8, 8), y: py + ny * rnd(-8, 8), vx: nx * rnd(-130, 130) + ux * 60, vy: ny * rnd(-130, 130) + uy * 60 - 30, g: 280, life: rnd(0.35, 0.7), max: 0.7, size: rnd(1.4, 2.8), grow: 0, color: Math.random() < 0.5 ? "#ffffff" : "#8fd3ff" });
        if (Math.random() < 0.35) this.parts.push({ kind: "bubble", x: px + nx * rnd(-12, 12), y: py + ny * rnd(-12, 12), vx: nx * rnd(-40, 40), vy: -30 + ny * rnd(-40, 40), g: -20, life: 0.8, max: 0.8, size: rnd(2.5, 5.5), grow: 0, color: "#cfeaff" });
        if (Math.random() < 0.7) this.parts.push({ kind: "spark", x: last.x, y: last.y, vx: rnd(-220, 220), vy: rnd(-260, -40), g: 560, life: rnd(0.4, 0.8), max: 0.8, size: rnd(1.6, 3), grow: 0, color: "#bfe6ff" });
      } else if (type === "Ice") {
        if (Math.random() < 0.6) this.parts.push({ kind: "flake", x: px + nx * rnd(-14, 14), y: py + ny * rnd(-14, 14), vx: nx * rnd(-50, 50), vy: rnd(-20, 40), g: 30, life: 0.9, max: 0.9, size: rnd(3, 5.5), grow: 0, color: "#ffffff", rot: rnd(0, 3), vr: rnd(-6, 6) });
        if (Math.random() < 0.5) this.parts.push({ kind: "spark", x: px, y: py, vx: nx * rnd(-100, 100), vy: ny * rnd(-100, 100), g: 0, life: 0.4, max: 0.4, size: rnd(1.5, 2.8), grow: 0, color: "#bff0ff" });
        if (Math.random() < 0.3) this.parts.push({ kind: "shard", x: last.x, y: last.y, vx: rnd(-160, 160), vy: rnd(-200, 40), g: 300, life: 0.6, max: 0.6, size: rnd(2.5, 4), grow: 0, color: "#bff0ff", rot: rnd(0, 6), vr: rnd(-12, 12) });
      } else if (type === "Electric") {
        if (Math.random() < 0.9) this.parts.push({ kind: "spark", x: px, y: py, vx: nx * rnd(-240, 240), vy: ny * rnd(-240, 240), g: 0, life: 0.2, max: 0.2, size: rnd(1.5, 3), grow: 0, color: Math.random() < 0.5 ? "#ffe14d" : "#ffffff" });
      } else if (type === "Grass") {
        if (Math.random() < 0.6) this.parts.push({ kind: "leaf", x: px + nx * rnd(-10, 10), y: py + ny * rnd(-10, 10), vx: nx * rnd(-80, 80), vy: ny * rnd(-80, 80) - 20, g: 60, life: 0.9, max: 0.9, size: rnd(3, 5.5), grow: 0, color: Math.random() < 0.5 ? "#6fcf4a" : "#b4f06a", rot: rnd(0, 6), vr: rnd(-9, 9) });
      }
    }
    // steam rises where water, fire and ice end (the white plume in the video); sparks for the rest
    if (Math.random() < 0.55) {
      if (type === "Water" || type === "Fire" || type === "Ice") this.parts.push({ kind: "smoke", x: last.x + rnd(-8, 8), y: last.y + rnd(-6, 6), vx: rnd(-18, 18), vy: rnd(-110, -60), g: 0, life: rnd(0.8, 1.2), max: 1.2, size: rnd(9, 15), grow: 26, color: type === "Fire" ? "#ffe9c8" : "#f2f8ff" });
      else this.parts.push({ kind: "dot", x: last.x, y: last.y, vx: rnd(-160, 160), vy: rnd(-160, 160), g: 0, life: 0.3, max: 0.3, size: rnd(2, 4), grow: 0, color: c });
    }
    if (type === "Water" && Math.random() < 0.5) this.parts.push({ kind: "dot", x: mx + ux * rnd(0, len), y: my + uy * rnd(0, len), vx: nx * rnd(-80, 80), vy: ny * rnd(-80, 80) - 20, g: 200, life: 0.35, max: 0.35, size: rnd(1.5, 3), grow: 0, color: "#e8f7ff" });
  }

  /** Draws a Pokémon's picture at a place, turned, stretched and tinted as asked. */
  private body(g: CanvasRenderingContext2D, im: Pic, id: string, x: number, y: number, size: number, faceLeft: boolean | number, sx: number, sy: number, rot: number, tint?: string, alpha = 1, wk?: { p: number; a: number }, rig?: { st: RigState; p: Persona; o: Omit<RigOpts, "wk" | "face" | "q"> }, warp?: { c: number; p: number }) {
    // 1 = faces left, -1 = faces right, and anything between while it turns round
    const dir = typeof faceLeft === "number" ? faceLeft : faceLeft ? 1 : -1;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, y);
    g.rotate(rot);
    g.scale(dir * sx, sy);
    const k = size / Math.max(picW(im), picH(im), 1);
    const w = picW(im) * k;
    const h = picH(im) * k;
    const src = tint ? this.tinted(id, im, tint) : im;
    const x0 = -w / 2;
    const y0 = -h / 2 - size * 0.05;
    // paints the picture (with its walk or rig) onto any canvas, with the same origin
    const paint = (c: CanvasRenderingContext2D) => {
      c.imageSmoothingEnabled = false;
      if (rig) {
        drawRigged(c, src, picW(im), picH(im), x0, y0, w, h, rig.st, rig.p, { ...rig.o, wk, face: dir >= 0 ? 1 : -1, q: this.q });
      } else if (wk) {
        // a walking puppet: the body bobs, and the lower part is cut into a left and a right foot that step in turn
        const sw = picW(im);
        const sh = picH(im);
        const cut = 0.6;
        const a = wk.a * size;
        const bob = -Math.abs(Math.sin(wk.p)) * a * 0.5;
        c.drawImage(src, 0, 0, sw, sh * cut, x0, y0 + bob, w, h * cut);
        for (const side of [0, 1]) {
          const sn = Math.sin(wk.p + side * Math.PI);
          const lift = Math.max(0, sn) * a * 1.4;
          const swing = sn * a * 0.5;
          const sx0 = side * (sw / 2) - (side ? 1 : 0);
          const sww = sw / 2 + 1;
          c.drawImage(src, sx0, sh * cut - 1, sww, sh * (1 - cut) + 1, x0 + side * (w / 2) - (side ? w / sw : 0) + swing, y0 + h * cut - lift + bob * 0.4 - 1, sww * (w / sw), h * (1 - cut) + 1);
        }
      } else c.drawImage(src, x0, y0, w, h);
    };
    if (warp && (warp.c < 0.995 || Math.abs(warp.p) > 0.004)) {
      // a turn of the body: the picture is painted flat, then cut into thin strips. The strips narrow (it turns away) and the side that is
      // nearer to us stands taller than the far side, so the figure reads as rotating, not as a card that is squashed.
      const S2 = Math.ceil(Math.max(w, h) * 1.7) + 8;
      if (!WARP_C) WARP_C = document.createElement("canvas");
      if (WARP_C.width !== S2 || WARP_C.height !== S2) { WARP_C.width = S2; WARP_C.height = S2; }
      const sg = WARP_C.getContext("2d")!;
      sg.setTransform(1, 0, 0, 1, 0, 0);
      sg.clearRect(0, 0, S2, S2);
      sg.translate(S2 / 2, S2 / 2);
      paint(sg);
      g.imageSmoothingEnabled = false;
      const N = clamp(Math.round(w / 3), 14, 32);
      const sw0 = w / N;
      const feet = y0 + h;
      for (let i = 0; i < N; i++) {
        const u = ((i + 0.5) / N) * 2 - 1;
        const f = 1 - warp.p * u;
        const dw = sw0 * warp.c;
        const dh = h * f;
        g.drawImage(WARP_C, S2 / 2 + x0 + i * sw0, S2 / 2 + y0, sw0 + 0.5, h, u * (w / 2) * warp.c - dw / 2, feet - dh, dw + 0.6, dh);
      }
    } else {
      g.imageSmoothingEnabled = false;
      paint(g);
    }
    g.restore();
  }

  private dust(x: number, y: number, color = "#cdb892") {
    this.parts.push({ kind: "smoke", x: x + rnd(-4, 4), y: y + rnd(-2, 3), vx: rnd(-30, 30), vy: rnd(-26, -4), g: 0, life: 0.5, max: 0.5, size: rnd(4, 7), grow: 16, color });
  }

  /** A Pokémon held up by Psychic power: a rose glow round it, a ring turning on the floor beneath, lights circling it and bolts of mind power striking it. */
  private floatFx(g: CanvasRenderingContext2D, f: Fighter, lift: number) {
    const t = this.t;
    const k = Math.min(1, f.lev / 40);
    const cy = f.y - lift - f.r * 0.1;
    g.save();
    g.globalCompositeOperation = "lighter";
    // the glow
    const gr = g.createRadialGradient(f.x, cy, 0, f.x, cy, f.r * 2.1);
    gr.addColorStop(0, "rgba(255,170,240,.38)");
    gr.addColorStop(0.55, "rgba(190,110,255,.22)");
    gr.addColorStop(1, "rgba(150,80,255,0)");
    g.globalAlpha = k;
    g.fillStyle = gr;
    g.beginPath();
    g.arc(f.x, cy, f.r * 2.1, 0, Math.PI * 2);
    g.fill();
    // the ring on the floor under it, and a thin beam of light between the ring and the body
    g.lineCap = "round";
    g.lineWidth = 2.2;
    for (let i = 0; i < 2; i++) {
      g.strokeStyle = i ? "#ffd1f4" : "#c9a0ff";
      g.globalAlpha = k * 0.8;
      g.setLineDash([f.r * 0.7, f.r * 0.45]);
      g.lineDashOffset = -t * f.r * (i ? -3 : 3);
      g.beginPath();
      g.ellipse(f.x, f.y + f.r * 0.55, f.r * (1.25 + i * 0.35), f.r * (0.45 + i * 0.12), 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
    const bg = g.createLinearGradient(f.x, f.y + f.r * 0.55, f.x, cy);
    bg.addColorStop(0, "rgba(255,150,235,.0)");
    bg.addColorStop(1, "rgba(255,150,235,.3)");
    g.globalAlpha = k;
    g.fillStyle = bg;
    g.fillRect(f.x - f.r * 0.9, cy, f.r * 1.8, f.y + f.r * 0.55 - cy);
    // lights circling the body: behind it, then in front of it
    for (let i = 0; i < 6; i++) {
      const a = t * 3.4 + (i / 6) * Math.PI * 2;
      const d = f.r * 1.25;
      g.globalAlpha = k * (Math.sin(a) > 0 ? 1 : 0.5);
      g.fillStyle = i % 2 ? "#ffd1f4" : "#c9a0ff";
      g.beginPath();
      g.moveTo(f.x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.35 - 5);
      g.lineTo(f.x + Math.cos(a) * d + 3, cy + Math.sin(a) * d * 0.35);
      g.lineTo(f.x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.35 + 5);
      g.lineTo(f.x + Math.cos(a) * d - 3, cy + Math.sin(a) * d * 0.35);
      g.closePath();
      g.fill();
    }
    g.restore();
    // bolts of mind power that keep striking it, and motes that rise off it
    if (Math.random() < 0.22) {
      const a = rnd(0, Math.PI * 2);
      this.parts.push({ kind: "bolt", x: f.x + Math.cos(a) * f.r * 2.2, y: cy + Math.sin(a) * f.r * 1.4 - f.r * 0.6, vx: 0, vy: 0, g: 0, life: 0.2, max: 0.2, size: 1, grow: 0, color: Math.random() < 0.5 ? "#ff9be6" : "#d7b8ff", x2: f.x + rnd(-f.r * 0.3, f.r * 0.3), y2: cy + rnd(-f.r * 0.3, f.r * 0.3), seed: Math.floor(Math.random() * 99) });
    }
    if (Math.random() < 0.35) this.parts.push({ kind: "star", x: f.x + rnd(-f.r, f.r), y: cy + rnd(-f.r * 0.6, f.r * 0.6), vx: rnd(-14, 14), vy: rnd(-70, -30), g: 0, life: 0.7, max: 0.7, size: rnd(2.5, 4.5), grow: 0, color: Math.random() < 0.5 ? "#ffd1f4" : "#c9a0ff" });
  }

  /** How visible a Pokémon is while it phases out and back in elsewhere: gone by the middle of the move (shown at the old spot until then). */
  private vanishAlpha(k: number) {
    return k >= 0.5 ? 0 : Math.max(0, 1 - k / 0.4);
  }

  /** "Vanish and strike": how visible a Pokémon is during Phantom Force / Shadow Force. */
  private dashAlpha(f: Fighter) {
    const d = f.dash;
    if (!d || !VANISH_DASH.has(d.mv.id)) return 1;
    const k = Math.min(1, d.t / d.total);
    return k < 0.18 ? 1 - (k / 0.18) * 0.94 : k > 0.78 ? 0.06 + ((k - 0.78) / 0.22) * 0.94 : 0.06;
  }

  /** What the description of a rush promises: vanishing smoke, haunted objects, a drill's spiral, the wind of a dive. */
  private dashFx(f: Fighter) {
    const d = f.dash;
    if (!d || !f.alive || d.under) return;
    const id = d.mv.id, k = Math.min(1, d.t / d.total);
    const P = (o: Partial<Parti> & { kind: Parti["kind"]; color: string }) => this.parts.push({ x: f.x, y: f.y, vx: 0, vy: 0, g: 0, life: 0.6, max: 0.6, size: 4, grow: 0, ...o });
    const ang = Math.atan2(d.dy, d.dx);
    if (VANISH_DASH.has(id)) {
      const c = id === "shadowforce" ? "#2a1f45" : "#a98bd6";
      for (let i = 0; i < 2; i++) P({ kind: "smoke", x: f.x + rnd(-14, 14), y: f.y + rnd(-14, 8), vx: rnd(-25, 25), vy: rnd(-60, -10), life: rnd(0.5, 0.9), max: 0.9, size: rnd(8, 15), grow: 16, color: Math.random() < 0.5 ? c : "#e6d8ff" });
      if (k < 0.06 || (k > 0.93 && !this.flashed.has(f.id))) { this.ring(f.x, f.y, "#c8a8ff", k < 0.5 ? 70 : 110, 0.4); if (k > 0.5) this.flashed.add(f.id); }
      if (k < 0.5) this.flashed.delete(f.id);
    } else if (id === "poltergeist") {
      // things from the room fly in a ring round the Pokémon and are flung along with it
      for (let i = 0; i < 2; i++) {
        const a = this.t * 9 + i * 3.14;
        P({ kind: Math.random() < 0.5 ? "leaf" : "dot", x: f.x + Math.cos(a) * 34, y: f.y + Math.sin(a) * 20, vx: Math.cos(ang) * 120 + rnd(-30, 30), vy: Math.sin(ang) * 120 + rnd(-30, 30), life: rnd(0.4, 0.8), max: 0.8, size: rnd(4, 7), rot: rnd(0, 6), vr: rnd(-14, 14), color: Math.random() < 0.5 ? "#9a6fe0" : "#5b4a78" });
      }
    } else if (id === "drillrun") {
      // a drill: points of dust running round in a spiral
      for (let i = 0; i < 3; i++) {
        const a = this.t * 28 + i * 2.1;
        P({ kind: "dot", x: f.x + Math.cos(a) * 22 * (0.4 + k), y: f.y + Math.sin(a) * 12 * (0.4 + k), vx: -Math.cos(ang) * 60, vy: -Math.sin(ang) * 60, life: 0.35, max: 0.35, size: rnd(2, 3.6), color: Math.random() < 0.5 ? "#e9d9b0" : "#ffffff" });
      }
    } else if (DIVE_DASH[id]) {
      for (let i = 0; i < 3; i++) P({ kind: "smoke", x: f.x + rnd(-10, 10), y: f.y + rnd(-6, 6), vx: -Math.cos(ang) * 120 + rnd(-30, 30), vy: -Math.sin(ang) * 120 + rnd(-30, 30), life: rnd(0.25, 0.5), max: 0.5, size: rnd(6, 11), grow: 16, color: id === "skyattack" ? "#fff2b0" : id === "dragonascent" ? "#b9a8ff" : "#e6f0ff" });
      if (id === "skyattack") P({ kind: "star", vx: rnd(-40, 40), vy: rnd(-40, 40), life: 0.5, max: 0.5, size: rnd(4, 7), color: "#fff6c8" });
    }
  }

  /** A faded copy of a Pokémon somewhere else: speed trails, the spot a blink left, the place a vanished one comes back to. */
  private drawGhost(g: CanvasRenderingContext2D, f: Fighter, S: State, x: number, y: number, a: number) {
    if (a <= 0.01) return;
    const ps = this.poses.get(f.id);
    const snap = ps ? { ...ps } : null;
    const clean = this.clean;
    this.clean = true;
    g.save();
    g.globalAlpha *= Math.min(1, a);
    this.drawFighter(g, { ...f, x, y, mov: null, dash: null, shield: 0, status: { ...f.status, brn: 0, psn: 0, par: 0 } } as Fighter, S, false);
    g.restore();
    this.clean = clean;
    if (ps && snap) Object.assign(ps, snap);
  }

  /** Each frame of a special movement: the trail of its type in the air, and a mark on the floor where it runs or digs. */
  private movFx(f: Fighter) {
    const mv = f.mov;
    if (!mv || !f.alive) { this.movLast.delete(f.id); return; }
    const m = MOBILITY[mv.id];
    if (!m) return;
    const [c1, c2] = TRAIL_COL[m.trail];
    const last = this.movLast.get(f.id);
    if (m.kind === "blink" || m.kind === "stalk") return;
    const sp = Math.hypot(f.mvx, f.mvy);
    if (m.kind === "vanish") {
      if (mv.t / mv.total < 0.5 && Math.random() < 0.7) this.parts.push({ kind: "smoke", x: f.x + rnd(-f.r, f.r), y: f.y + rnd(-f.r, 0), vx: rnd(-20, 20), vy: rnd(-70, -20), g: 0, life: 0.7, max: 0.7, size: rnd(6, 11), grow: 14, color: Math.random() < 0.5 ? c1 : c2 });
      return;
    }
    const n = m.kind === "leap" ? 1 : sp > 80 || m.kind === "dig" ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const px = f.x + rnd(-f.r * 0.7, f.r * 0.7), py = f.y + f.r * 0.35 + rnd(-4, 6);
      const P = (o: Partial<Parti> & { kind: Parti["kind"]; color: string }) => this.parts.push({ x: px, y: py, vx: 0, vy: 0, g: 0, life: 0.7, max: 0.7, size: 3, grow: 0, ...o });
      const c = Math.random() < 0.5 ? c1 : c2;
      switch (m.trail) {
        case "fire": P({ kind: Math.random() < 0.6 ? "flame" : "spark", vx: rnd(-30, 30), vy: rnd(-110, -30), g: -30, life: rnd(0.4, 0.9), max: 0.9, size: rnd(4, 9), color: c }); break;
        case "water": P({ kind: Math.random() < 0.5 ? "bubble" : "dot", vx: rnd(-50, 50), vy: rnd(-90, -20), g: Math.random() < 0.5 ? -20 : 300, life: rnd(0.5, 0.9), max: 0.9, size: rnd(2.5, 5), color: c }); break;
        case "spark": P({ kind: "spark", vx: rnd(-180, 180), vy: rnd(-180, 180), life: rnd(0.15, 0.4), max: 0.4, size: rnd(1.5, 3.2), color: c }); break;
        case "leaf": P({ kind: "leaf", vx: rnd(-70, 70), vy: rnd(-110, -30), g: 160, life: rnd(0.6, 1), max: 1, size: rnd(3.5, 6), rot: rnd(0, 6), vr: rnd(-12, 12), color: c }); break;
        case "frost": P({ kind: "flake", vx: rnd(-30, 30), vy: rnd(-20, 40), life: rnd(0.7, 1.2), max: 1.2, size: rnd(2.5, 5), color: c }); break;
        case "sludge": P({ kind: "bubble", vx: rnd(-25, 25), vy: rnd(-60, -15), g: -15, life: rnd(0.7, 1.1), max: 1.1, size: rnd(2.5, 5), color: c }); break;
        case "dust": case "stone": P({ kind: Math.random() < 0.5 ? "smoke" : "dot", vx: rnd(-70, 70), vy: rnd(-130, -30), g: 420, life: rnd(0.4, 0.8), max: 0.8, size: Math.random() < 0.5 ? rnd(7, 12) : rnd(2.5, 4.5), grow: 14, color: c }); break;
        case "wind": P({ kind: "smoke", vx: rnd(-30, 30) - Math.cos(f.face) * 60, vy: rnd(-20, 20) - Math.sin(f.face) * 30, life: rnd(0.3, 0.6), max: 0.6, size: rnd(6, 10), grow: 18, color: "#e6eefc" }); break;
        case "shade": P({ kind: "smoke", vx: rnd(-20, 20), vy: rnd(-40, -10), life: rnd(0.6, 1), max: 1, size: rnd(7, 12), grow: 14, color: c }); break;
        case "dragon": P({ kind: Math.random() < 0.6 ? "smoke" : "spark", vx: rnd(-40, 40), vy: rnd(-60, 10), life: rnd(0.4, 0.8), max: 0.8, size: rnd(5, 10), grow: 12, color: c }); break;
        case "steel": P({ kind: "spark", vx: rnd(-120, 120), vy: rnd(-120, -10), g: 300, life: rnd(0.2, 0.5), max: 0.5, size: rnd(1.5, 3), color: "#ffffff" }); break;
        case "spirit": case "ember": P({ kind: "star", vx: rnd(-40, 40), vy: rnd(-90, -30), life: rnd(0.6, 1), max: 1, size: rnd(3, 6), color: c }); break;
        case "silk": P({ kind: "dot", vx: rnd(-20, 20), vy: rnd(-20, 20), life: rnd(0.6, 1), max: 1, size: rnd(1.6, 3), color: "#ffffff" }); break;
      }
    }
    // the floor remembers where it went: a groove of its own type under runners and diggers
    const grooved = m.kind === "dig" || (m.kind === "run" && f.air < 6);
    if (grooved) {
      if (!last) this.movLast.set(f.id, { x: f.x, y: f.y });
      else if (Math.hypot(f.x - last.x, f.y - last.y) > 26) {
        this.scars.trench(last.x, last.y + f.r * 0.3, f.x, f.y + f.r * 0.3, m.type, m.kind === "dig" ? 15 : m.type === "Rock" || m.type === "Steel" ? 14 : 10);
        this.movLast.set(f.id, { x: f.x, y: f.y });
      }
    }
  }

  private drawFighter(g: CanvasRenderingContext2D, f: Fighter, S: State, isYou: boolean) {
    const t = this.t;
    const under = !!f.dash?.under || (!!f.mov && MOBILITY[f.mov.id]?.kind === "dig");
    let speed = Math.hypot(f.mvx, f.mvy);
    const moving = speed > 30;
    const morph = this.morphs.get(f.id);
    const mt = morph ? morph.t : 99;

    // the picture: a Mega or Gigantamax form when there is one, and the plain Pokémon until it has loaded (or if there is none)
    let formId = f.dyna > 0 && f.gmax ? `${f.sp.id}-gmax` : f.form ? f.form.sprite : f.sp.id;
    if (morph && morph.kind !== "awaken" && mt < morph.swap) formId = f.sp.id; // the old body, until the change happens
    let usedId = formId;
    let im: Pic | null = this.load(formId, f.sp.num);
    const formMissing = !im && formId !== f.sp.id;
    if (formMissing) {
      usedId = f.sp.id;
      im = this.load(f.sp.id, f.sp.num);
    }
    // load the forms ahead of time, so a Mega or Gigantamax change does not wait for its picture
    if (f.megaForm) {
      this.load(f.megaForm.sprite, f.sp.num);
      this.loadAnim(f.megaForm.sprite, false);
    }
    if (f.gmax) this.load(`${f.sp.id}-gmax`, f.sp.num);
    this.loadAnim(f.sp.id, true);
    // the moving picture: a Showdown animation, front or back view by where it faces; the still one stays as the fallback
    const ps = this.poses.get(f.id) ?? { clock: 0, atk: 0, atkDir: 0, hurt: 0, hx: 0, hy: 0 };
    this.poses.set(f.id, ps);
    // eased speed: the walk cycle speeds up and slows down with it instead of switching on and off
    ps.sm = ps.sm === undefined ? speed : ps.sm + (speed - ps.sm) * (1 - Math.exp(-this.dtr * 9));
    if (!moving && ps.sm < 8) ps.sm = 0;
    speed = ps.sm;
    ps.clock += this.dtr * (1 + Math.min(1.3, ps.sm / 240) * (moving ? 1 : 0.6) - (moving ? 0 : 0.15));
    ps.atk = Math.max(0, ps.atk - this.dtr);
    ps.hurt = Math.max(0, ps.hurt - this.dtr);
    if (ps.fade) ps.fade = Math.max(0, ps.fade - this.dtr / 0.22);
    if (ps.aura) {
      ps.aura.t -= this.dtr;
      if (ps.aura.t <= 0) ps.aura = undefined;
    }
    // which way it faces as the camera sees it (in the player views the picture turns with the camera)
    // the way it faces is eased, so a full turn glides through its views instead of snapping from one to the next
    if (ps.fs === undefined) ps.fs = f.face;
    // how fast it is turning (radians a second, clockwise as seen from above): it leans into the turn
    let turnRate = 0;
    {
      const dfa = Math.atan2(Math.sin(f.face - ps.fs), Math.cos(f.face - ps.fs));
      turnRate = dfa * 13;
      ps.fs += dfa * (1 - Math.exp(-this.dtr * 13));
    }
    const fa = this.v3 ? ps.fs - this.yaw - Math.PI / 2 : ps.fs;
    // front or back view, with a margin either side so it does not flicker while it is turning through the edge
    const sn = Math.sin(fa);
    const wantBack = ps.back === undefined ? sn < -0.6 : ps.back ? sn < -0.34 : sn < -0.66;
    // PMDCollab picture: a real walk / attack / hurt animation in eight directions (base forms only; the Showdown picture stays the fallback)
    let pf: ReturnType<typeof pmdFrame> = null;
    const fsfx = formId === f.sp.id ? "" : formId.startsWith(f.sp.id + "-") ? formId.slice(f.sp.id.length + 1) : null;
    if (pmdEnabled() && fsfx !== null && !under) {
      const rollingNow = f.dodge.t > 0;
      let st: PmdState = moving || f.dash || rollingNow ? "walk" : "idle";
      let pt = ps.clock;
      if (ps.hurt > 0) { st = "hurt"; pt = 1 - ps.hurt / 0.26; }
      else if (ps.atk > 0) {
        const k = ps.kind ?? "";
        st = k === "nova" || k === "hazard" || k === "buff" || k === "guard" || k === "heal" ? "rumble" : k === "dash" || k === "grab" || k === "burrow" ? "attack" : "shoot";
        pt = 1 - ps.atk / 0.32;
      }
      pf = pmdFrame(f.sp.num, st, fa, pt, fsfx || undefined);
    }
    const pmd = !!pf;
    if (!pmd && ps.back !== undefined && ps.back !== wantBack && ps.lastIm) {
      ps.fadeIm = ps.lastIm;
      ps.fade = 1;
    }
    ps.back = wantBack;
    const gif = this.loadAnim(usedId, wantBack) ?? (wantBack ? this.loadAnim(usedId, false) : null);
    let animated = !!gif && !formMissing;
    if (gif && animated) im = gif instanceof HTMLImageElement ? gif : frameAt(gif, ps.clock).el;
    if (pf) { im = pf.el; animated = true; }
    // a transformation starts small (or normal) and grows into its new size
    let grow = 1;
    if (morph && (morph.kind === "dyna" || morph.kind === "mega")) {
      const k = Math.min(1, mt / 0.7);
      const from = morph.kind === "dyna" ? 1 / 1.55 : 1 / 1.12;
      grow = from + (1 - from) * easeOutBack(k);
    }
    const size0 = f.r * 4.1 * grow;
    // PMD frames sit on a square canvas bigger than the walk frame, and the sprites are small: draw them larger than the Showdown ones
    const size = pf ? size0 * pf.k : size0;
    const c = col(f.types[0] ?? "Normal");
    const cf = Math.cos(fa);
    const faceLeft = ps.left === undefined ? cf < 0 : ps.left ? cf < 0.14 : cf < -0.14;
    ps.left = faceLeft;
    // left / right: the picture faces one way or the other straight away (it never narrows to an edge, which looked like a card being flipped).
    // The turn is shown by a short, soft squash and recover, and the lean the eased facing already gives it.
    const fdTarget = faceLeft ? 1 : -1;
    if (ps.fd !== undefined && Math.sign(ps.fd) !== fdTarget) ps.tp = 1;
    ps.fd = fdTarget;
    if (ps.tp) ps.tp = Math.max(0, ps.tp - this.dtr / 0.2);
    const faceN = pmd ? 1 : fdTarget;
    ps.lastIm = im ?? undefined;
    // a direction in the arena -> across / away on the screen the camera sees
    const vd = (dx: number, dy: number) => (this.v3 ? { x: dx * this.c3.rx + dy * this.c3.ry, y: -(dx * this.c3.fx + dy * this.c3.fy) } : { x: dx, y: dy });

    // ---- how it moves: each kind of mover has its own bounce, lean and dust
    const phase = f.stride * (f.loco === "run" ? 0.085 : 0.06);
    // its movement as the camera sees it: x across the screen, y up (away) or down (towards us) the screen
    const vv = vd(f.mvx, f.mvy);
    const sway = clamp(vv.x / 280, -1, 1);
    const toward = this.v3 ? clamp(vv.y / 300, -1, 1) : 0;
    const idle = Math.sin(t * 2.2 + f.id) * 0.018;
    let lift = 0;
    let sx = 1;
    let sy = 1;
    let rot = 0;
    let shadowK = 1;
    switch (f.loco) {
      case "run":
        if (moving) {
          lift = Math.abs(Math.sin(phase * 1.3)) * 5.5;
          sx = 1.05 + Math.sin(phase * 2.6) * 0.07;
          sy = 1 - Math.sin(phase * 2.6) * 0.06;
          rot = sway * 0.17;
          if (Math.sin(phase * 1.3) > 0.97) this.dust(f.x - Math.sign(f.mvx || 1) * f.r * 0.6, f.y + f.r * 0.7);
        } else {
          sx = 1 + idle;
          sy = 1 - idle;
        }
        break;
      case "fly":
        lift = 20 + Math.sin(t * 7 + f.id) * 2.6 + (moving ? 0 : Math.sin(t * 2.4 + f.id) * 2);
        sy = 1 + Math.sin(t * 14 + f.id) * 0.035; // wings beating
        rot = sway * 0.22; // banking into turns
        shadowK = 0.7;
        if (moving && Math.random() < 0.2) this.parts.push({ kind: "streak", x: f.x + rnd(-f.r, f.r), y: f.y + rnd(-4, 8), vx: -f.mvx * 0.3, vy: rnd(-20, 10), g: 0, life: 0.25, max: 0.25, size: 6, grow: 0, color: "#e8f2ff" });
        break;
      case "float":
        lift = 11 + Math.sin(t * 2.3 + f.id) * 5;
        rot = Math.sin(t * 1.7 + f.id) * 0.06 + sway * 0.08;
        shadowK = 0.85;
        if (moving && Math.random() < 0.18) this.parts.push({ kind: "smoke", x: f.x + rnd(-6, 6), y: f.y - f.r * 0.3, vx: -f.mvx * 0.1, vy: rnd(-10, 6), g: 0, life: 0.6, max: 0.6, size: 6, grow: 14, color: "#c7b8ff" });
        break;
      case "slither":
        rot = moving ? Math.sin(phase * 0.9) * 0.2 : Math.sin(t * 1.5) * 0.04;
        sx = 1 + (moving ? Math.sin(phase * 1.8) * 0.05 : 0);
        break;
      case "surf":
        lift = Math.sin(t * 3 + f.id) * 2.5;
        rot = sway * 0.08;
        break;
      default:
        if (moving) {
          lift = Math.abs(Math.sin(phase)) * 3.5;
          sx = 1 + Math.sin(phase * 2) * 0.045;
          sy = 1 - Math.sin(phase * 2) * 0.045;
          rot = Math.sin(phase) * 0.06;
          if (Math.sin(phase) > 0.985) this.dust(f.x, f.y + f.r * 0.75, "#bfae8e");
        } else {
          sx = 1 + idle;
          sy = 1 - idle;
        }
    }
    if (animated) {
      // the real legs and wings are moving now, so the stand-in bounce and squash are turned down
      sx = 1 + (sx - 1) * 0.35;
      sy = 1 + (sy - 1) * 0.35;
      if (f.loco === "run") lift *= 0.55;
    } else if (moving) {
      // no moving picture: make the stand-in read as steps and wingbeats, not a slide
      if (f.loco === "run" || f.loco === "walk") {
        lift *= 2;
        sx = 1 + (sx - 1) * 1.8;
        sy = 1 + (sy - 1) * 1.8;
        rot += Math.sin(phase) * 0.07; // weight shifting from foot to foot
      } else if (f.loco === "fly") {
        sy *= 1 + Math.sin(t * 16 + f.id) * 0.07;
        sx *= 1 - Math.sin(t * 16 + f.id) * 0.05;
        lift += Math.sin(t * 8 + f.id) * 4;
      } else if (f.loco === "slither") rot += Math.sin(phase * 0.9) * 0.1;
    }
    if (this.v3 && moving) {
      // coming towards the camera it leans in and stretches, going away it leans off and shortens, and the steps show more when it moves in depth
      sy *= 1 + 0.06 * toward;
      sx *= 1 - 0.02 * toward;
      lift *= 1 + 0.5 * Math.abs(toward);
      // banking into a turn: towards the inside of the bend, which is the other way round when it faces us
      rot += clamp(turnRate * 0.035, -0.2, 0.2) * (Math.sin(fa) < 0 ? 1 : -1);
    }
    // attack lunge (leans and darts toward the target, then settles) and hit recoil (knocked back, tilted)
    let ox = 0;
    let oy = 0;
    if (ps.atk > 0) {
      const k = Math.sin((1 - ps.atk / 0.32) * Math.PI);
      const ad = vd(Math.cos(ps.atkDir), Math.sin(ps.atkDir));
      ox += ad.x * f.r * 0.85 * k;
      oy += ad.y * f.r * 0.5 * k;
      // stretches out along the attack, nose toward the target, as in the video
      sx *= 1 + 0.34 * k;
      sy *= 1 - 0.2 * k;
      rot += (faceLeft ? 1 : -1) * -ad.y * 0.65 * k;
    }
    if (ps.hurt > 0) {
      const k = Math.sin((1 - ps.hurt / 0.26) * Math.PI);
      const hd = vd(ps.hx, ps.hy);
      ox += hd.x * f.r * 0.55 * k;
      oy += hd.y * f.r * 0.35 * k;
      rot += (hd.x >= 0 ? 1 : -1) * 0.25 * k;
      sx *= 1 - 0.1 * k;
      sy *= 1 + 0.08 * k;
    }
    // the roll: flyers spin, floaters blink, burrowers sink, the rest tuck and tumble
    const rolling = f.dodge.t > 0;
    const rollP = rolling ? 1 - f.dodge.t / 0.3 : 0;
    let alpha = 1;
    let spin = 0;
    let sink = 0;
    if (rolling) {
      const dir = faceLeft ? -1 : 1;
      if (f.digger) {
        sink = Math.sin(rollP * Math.PI);
        if (Math.random() < 0.6) this.dust(f.x + rnd(-f.r, f.r), f.y + f.r * 0.7, "#8a6a45");
      } else if (f.loco === "float") alpha = 0.35;
      else if (f.loco === "slither" || f.loco === "surf") {
        sx *= 1.25;
        sy *= 0.8;
      } else {
        spin = rollP * Math.PI * 2 * dir;
        if (this.v3) {
          // it leaps: it rises off the floor and the shadow stays behind and shrinks
          const hop = Math.sin(rollP * Math.PI);
          lift += hop * 26;
          shadowK *= 1 - 0.35 * hop;
        }
      }
    }
    // wading: the legs go under the water and ripples spread
    const wet = f.inWater && !f.canFly && !under;
    if (wet) {
      lift -= f.r * 0.3;
      if (moving && Math.random() < 0.3) this.parts.push({ kind: "dot", x: f.x + rnd(-f.r, f.r), y: f.y + f.r * 0.4, vx: rnd(-40, 40), vy: rnd(-120, -40), g: 360, life: 0.5, max: 0.5, size: rnd(2, 4), grow: 0, color: "#cfeaff" });
    }
    if (f.grabT > 0) lift += 26 + Math.sin(t * 8 + f.id) * 3;
    if (f.lev > 0) {
      lift += f.lev;
      rot += Math.sin(t * 2.6 + f.id) * 0.1 * Math.min(1, f.lev / 40); // hanging in the air, turning a little
    }
    if (f.air > 0) lift += f.air;
    if (f.slamT > 0 && f.air > 4) rot += (faceLeft ? 1 : -1) * Math.PI * 0.92 * Math.min(1, f.air / 90); // carried upside down
    if (f.flyT > 0) {
      lift += 14;
      spin = t * 18;
    }
    const stretch = f.dash && !under ? 1.18 : 1;

    // riding the water: a wake behind, and for Ice types a sheet of ice that grows along its path
    if (f.loco === "surf" && !under) {
      const hh = this.hist.get(f.id) ?? [];
      const n = Math.min(hh.length, moving ? 15 : 5);
      g.save();
      if (f.types.includes("Ice") && f.alive) {
        // a trail of real ice: a plate is laid down every stride, joined by a thin frozen sheet (drawn with the floor, see drawIceTrails)
        const tr = this.iceTrails.get(f.id) ?? { list: [] as Plate[], lx: f.x, ly: f.y };
        this.iceTrails.set(f.id, tr);
        const stride = Math.max(9, f.r * 0.55);
        if (moving && Math.hypot(f.x - tr.lx, f.y - tr.ly) > stride) {
          const bx = speed ? -f.mvx / speed : 0, by = speed ? -f.mvy / speed : 0;
          addPlate(tr.list, f.x + bx * f.r * 0.7, f.y + f.r * 0.5 + by * f.r * 0.5, f.r * rnd(1.05, 1.6), rnd(0, 6.28));
          tr.lx = f.x; tr.ly = f.y;
          // chips of ice thrown off, a puff of cold mist, a few bright flecks
          for (let k = 0; k < 3; k++) this.parts.push({ kind: "shard", x: f.x + bx * f.r + rnd(-f.r, f.r) * 0.6, y: f.y + f.r * 0.5, vx: bx * 60 + rnd(-70, 70), vy: rnd(-150, -50), g: 520, life: rnd(0.5, 0.9), max: 0.9, size: rnd(1.6, 3.2), grow: 0, color: k % 2 ? "#eaf8ff" : "#9fd2f5", vr: rnd(-8, 8) });
          this.parts.push({ kind: "smoke", x: f.x + bx * f.r * 1.2, y: f.y + f.r * 0.4, vx: bx * 25 + rnd(-12, 12), vy: rnd(-26, -10), g: 0, life: 1.1, max: 1.1, size: f.r * 0.5, grow: f.r * 0.6, color: "#dcefff" });
        }
        if (moving && Math.random() < 0.5) this.parts.push({ kind: "dot", x: f.x + rnd(-f.r, f.r) * 1.2, y: f.y + f.r * 0.5 + rnd(-6, 6), vx: rnd(-10, 10), vy: rnd(-70, -25), g: -15, life: rnd(0.6, 1.2), max: 1.2, size: rnd(1.2, 2.4), grow: 0, color: "#ffffff" });
      }
      // ripple rings and quick white dashes on the water
      g.strokeStyle = "rgba(255,255,255,.55)";
      g.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const k = (t * 1.1 + i * 0.5) % 1;
        g.globalAlpha = 1 - k;
        g.beginPath();
        g.ellipse(f.x, f.y + f.r * 0.6, f.r * (1.1 + k * 1.2), (f.r * (0.4 + k * 0.5)) * this.gk, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalAlpha = 0.7;
      if (moving) {
        const dx = -f.mvx / (speed || 1);
        const dy = -f.mvy / (speed || 1);
        for (let i = 0; i < 6; i++) {
          const off = ((t * 3 + i * 0.37) % 1) * f.r * 3.2 + f.r;
          const sidew = (i - 2.5) * f.r * 0.45;
          const bx = f.x + dx * off - dy * sidew;
          const by = f.y + f.r * 0.5 + dy * off + dx * sidew;
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx + dx * f.r * 0.8, by + dy * f.r * 0.8);
          g.stroke();
        }
      }
      g.restore();
    }
    // shadow (smaller and fainter the higher it flies, gone over a pit) and the ring that tells you whose side they are on
    const overPit = f.canFly && S.holes.some((h) => ((f.x - h.x) / h.rx) ** 2 + ((f.y - h.y) / h.ry) ** 2 < 1);
    g.save();
    if (!under && !overPit) {
      const sk = clamp(1 - lift / 90, 0.45, 1) * shadowK;
      g.fillStyle = `rgba(0,0,0,${0.4 * sk})`;
      g.beginPath();
      g.ellipse(f.x, f.y + f.r * 0.75, f.r * 1.15 * sk, (f.r * 0.42 * sk) * this.gk, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = isYou ? "rgba(120,255,160,.9)" : this.teamMode && f.team === this.youTeam ? "rgba(110,185,255,.9)" : "rgba(255,110,100,.75)";
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(f.x, f.y + f.r * 0.75, f.r * 1.3, (f.r * 0.5) * this.gk, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    if (f.dash && !under && f.dash.mv.id === "bravebird") this.drawBirdDash(g, f);
    if (!under && this.shackled.has(f.id)) this.drawShackles(g, f);
    if (f.dash && !under && (f.dash.mv.type === "Dragon" || ["shadowclaw", "drainpunch", "nuzzle", "thunderpunch", "strength"].includes(f.dash.mv.id))) this.drawDragonDash(g, f);
    if (!under && f.sp.id === "greninja") {
      const hb = this.bladeHold.get(f.id);
      if (f.dash) this.drawWaterBlade(g, f);
      else if (hb && hb.until > this.t) this.drawWaterBlade(g, f, hb);
    }
    this.meleeFx.watch(f, this.t);
    this.meleeFx.draw(g, f, this.t, (q) => this.parts.push(q as unknown as Parti), (a, d) => { this.shake = Math.max(this.shake, a); this.shakeT = Math.max(this.shakeT, d); });
    const dn = this.dances.get(f.id);
    if (dn && dn.until > this.t) this.drawDance(g, f, dn.until, dn.kind);
    const au = this.auras.get(f.id);
    if (au && au.until > this.t && f.alive) drawAura(g, au.kind, f, this.t - au.start, au.until - this.t, this.t, this.sctx);
    else if (au) this.auras.delete(f.id);
    if (f.grabT > 0 && f.alive) drawAura(g, "mindhand", f, 0.3, 1, this.t, this.sctx);
    if (f.lev > 2 && f.alive) this.floatFx(g, f, lift);
    if (f.dash && !under && SPEC_ART.has(f.dash.mv.id)) specDash(f.dash.mv.id, f, this.sctx);
    else if (f.dash && !under) vfxDash(f.dash.mv, f, this.sctx);
    // each type of rush leaves its own trail
    if ((f.dash && !under) || rolling) {
      const ty = f.dash?.mv.type ?? f.types[0] ?? "Normal";
      if (Math.random() < 0.8) {
        const trail: Record<string, [string, number, Parti["kind"]]> = {
          Fire: ["#ff9a2e", -40, "puff"],
          Electric: ["#ffe14d", 0, "streak"],
          Water: ["#8fd3ff", 80, "dot"],
          Ghost: ["#6b3fa0", 0, "smoke"],
          Dark: ["#3b2a5a", 0, "smoke"],
          Flying: ["#eaf6ff", 0, "streak"],
          Dragon: ["#8b5cf6", 0, "puff"],
          Ice: ["#bfefff", 40, "dot"],
        };
        const [tc, gv, kind] = trail[ty] ?? ["#ffffff", 0, "streak"];
        this.parts.push({ kind, x: f.x + rnd(-f.r * 0.5, f.r * 0.5), y: f.y + rnd(-f.r * 0.3, f.r * 0.5), vx: -f.mvx * 0.25 + rnd(-30, 30), vy: -f.mvy * 0.25 + rnd(-30, 30), g: gv, life: 0.4, max: 0.4, size: kind === "puff" ? 6 : kind === "smoke" ? 9 : 5, grow: kind === "puff" ? 10 : 10, color: tc, edge: "#7a2a0a", seed: Math.floor(Math.random() * 99) });
      }
    }
    // afterimages behind a rush or a roll
    const hist = this.hist.get(f.id) ?? [];
    // Double Team / Agility: copies circle the Pokémon
    // Mega Greninja's giant shuriken: clones circle in, each with a small shuriken, and hand them over to the big one
    // Dynamax Greninja: Double Team clones spin round a huge shuriken over its head, and water and clones heat to orange as it is spun up
    const sfd = this.shurForm.get(f.id);
    if (sfd?.dyna && im && !under) {
      const q = (this.t - sfd.t0) / sfd.dur;
      if (q > 1.05) this.shurForm.delete(f.id);
      else {
        const sc = 0.12 + 0.88 * (1 - (1 - Math.min(1, q)) ** 3);
        const Rg = 46 * 2.3 * sc;
        const cy0 = f.y - f.r * 2.5 - Rg * 0.45 - lift;
        const rad = Rg * 1.25 + f.r * 1.1;
        const m = Math.round(Math.min(1, Math.max(0, (q - 0.4) / 0.4)) * 5) / 5; // in steps, so only a few tinted copies of the picture are kept
        const mixHex = (a: number[], b: number[]) => "#" + a.map((v, i) => Math.round(v * (1 - m) + b[i]! * m).toString(16).padStart(2, "0")).join("");
        const tint = mixHex([127, 208, 255], [255, 162, 74]);
        const spark = m > 0.5 ? ["#fff0c8", "#ff9a3a"] : ["#e9f8ff", "#8fd0ff"];
        const N = 6, w = 4.5 + q * 9;
        for (let i = 0; i < N; i++) {
          const an = this.t * w + (i * Math.PI * 2) / N;
          const cx = f.x + Math.cos(an) * rad, cyy = cy0 + Math.sin(an) * rad * 0.38;
          this.body(g, im, usedId, cx, cyy, size * 0.95, Math.cos(an) < 0 ? 1 : -1, sx, sy, rot, tint, 0.8 * Math.min(1, q * 5));
          if (Math.random() < 0.6) this.parts.push({ kind: Math.random() < 0.5 ? "star" : "dot", x: cx, y: cyy, vx: -Math.sin(an) * 140 + rnd(-30, 30), vy: Math.cos(an) * 50 + rnd(-30, 30), g: 0, life: rnd(0.25, 0.5), max: 0.5, size: rnd(2, 4), grow: 0, color: Math.random() < 0.5 ? spark[0]! : spark[1]!, rot: 0, vr: 12 });
        }
      }
    }
    const sfm = this.shurForm.get(f.id);
    if (sfm && !sfm.dyna && im && !under) {
      const q = (this.t - sfm.t0) / sfm.dur;
      if (q > 1.2) this.shurForm.delete(f.id);
      else if (q <= 1) {
        const ease = q * q * (3 - 2 * q);
        const rad = f.r * (4.8 * (1 - ease) + 0.5);
        const hx = f.x + Math.cos(f.face) * f.r * 0.9;
        const hy = f.y - f.r * 0.6 - lift - 30 - q * 14;
        for (let i = 0; i < 5; i++) {
          const an = this.t * 3.4 + (i * Math.PI * 2) / 5;
          const cx = f.x + Math.cos(an) * rad;
          const cy = f.y + Math.sin(an) * rad * 0.55 - f.r * 0.6 - lift;
          this.body(g, im, usedId, cx, cy, size * 0.92, Math.cos(an) < 0 ? 1 : -1, sx, sy, rot, "#7fd0ff", 0.45 * (1 - 0.8 * ease));
          // each clone holds its own small shuriken until it is given up
          if (q < 0.8) drawShuriken(g, cx, cy - f.r * 0.5, f.r * 0.5 * (1 - q * 0.6), this.t * 10 + i, this.t, 0.4, 1 - q * 0.6);
          // the shurikens streaming into the big one
          if (Math.random() < 0.5) {
            const tm = 0.22;
            this.parts.push({ kind: "star", x: cx, y: cy - f.r * 0.5, vx: (hx - cx) / tm, vy: (hy - (cy - f.r * 0.5)) / tm, g: 0, life: tm, max: tm, size: 4, grow: 0, color: i % 2 ? "#cfeeff" : "#59b8ff", rot: 0, vr: 14 });
          }
        }
      }
    }
    const cloneUntil = this.clones.get(f.id) ?? 0;
    if (im && !under && cloneUntil > this.t) {
      const fade = Math.min(1, (cloneUntil - this.t) / 0.6);
      for (let i = 0; i < 4; i++) {
        const an = this.t * 2.6 + (i * Math.PI) / 2;
        const bob = Math.sin(this.t * 5 + i) * 3;
        this.body(g, im, usedId, f.x + Math.cos(an) * f.r * 2.3, f.y + Math.sin(an) * f.r * 1.1 - f.r * 0.6 - lift + bob, size * 0.92, faceN, sx, sy, rot, "#9dffb0", 0.3 * fade);
      }
    }
    // (no ghost copies behind a rush or a roll any more: the speed shows in the stretch and the streaks, and a second faint picture only read as a smear)
    // underground: only a moving mound of earth shows
    if (under) {
      g.save();
      g.fillStyle = "#5c4128";
      g.beginPath();
      g.ellipse(f.x, f.y + f.r * 0.45, f.r * 1.5, (f.r * 0.62) * this.gk, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#8a6a45";
      g.beginPath();
      g.ellipse(f.x, f.y + f.r * 0.3, f.r * 1.05, (f.r * 0.4) * this.gk, 0, 0, Math.PI * 2);
      g.fill();
      for (let i = 1; i < 10; i += 2) {
        const h = hist[i];
        if (h) {
          g.fillStyle = `rgba(92,65,40,${0.5 - i * 0.04})`;
          g.beginPath();
          g.ellipse(h.x, h.y + f.r * 0.5, f.r * (1.2 - i * 0.07), f.r * 0.45, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
      if (Math.random() < 0.7) this.parts.push({ kind: "dot", x: f.x + rnd(-f.r, f.r), y: f.y + f.r * 0.2, vx: rnd(-60, 60), vy: rnd(-180, -60), g: 520, life: 0.5, max: 0.5, size: rnd(2.5, 4.5), grow: 0, color: Math.random() < 0.5 ? "#7a5a3b" : "#b08c5f" });
    }

    // Mega Evolution: orbiting crystal light (gold for the new Z forms)
    if (f.mega > 0) {
      const gold = !!f.form?.z;
      g.save();
      g.globalCompositeOperation = "lighter";
      const gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 3);
      gr.addColorStop(0, gold ? "rgba(255,225,120,.55)" : "rgba(255,150,230,.5)");
      gr.addColorStop(0.6, gold ? "rgba(255,170,60,.18)" : "rgba(120,220,255,.16)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(f.x - f.r * 4, f.y - f.r * 4, f.r * 8, f.r * 8);
      for (let i = 0; i < 6; i++) {
        const an = this.t * 2.4 + (i / 6) * Math.PI * 2;
        const rr = f.r * 1.9;
        g.save();
        g.translate(f.x + Math.cos(an) * rr, f.y - f.r * 0.3 + Math.sin(an) * rr * 0.45);
        g.rotate(an);
        g.fillStyle = i % 2 ? (gold ? "#ffe08a" : "#7fe3ff") : "#ffffff";
        g.beginPath();
        g.moveTo(0, -6);
        g.lineTo(4, 0);
        g.lineTo(0, 6);
        g.lineTo(-4, 0);
        g.closePath();
        g.fill();
        g.restore();
      }
      g.restore();
    }
    // Dynamax: a swirling red cloud around a giant
    if (f.dyna > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const gr = g.createRadialGradient(f.x, f.y, f.r * 0.4, f.x, f.y, f.r * 2.6);
      gr.addColorStop(0, "rgba(255,80,110,.5)");
      gr.addColorStop(0.6, f.gmax ? "rgba(255,200,80,.2)" : "rgba(220,40,90,.2)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(f.x - f.r * 3, f.y - f.r * 3, f.r * 6, f.r * 6);
      g.restore();
      if (Math.random() < 0.7) {
        const an = Math.random() * Math.PI * 2;
        this.parts.push({ kind: "smoke", x: f.x + Math.cos(an) * f.r * 1.3, y: f.y + Math.sin(an) * f.r * 0.8, vx: Math.cos(an) * 30, vy: -50, g: 0, life: 0.8, max: 0.8, size: 10, grow: 24, color: f.gmax ? "#ffb04d" : "#ff4d73" });
      }
    }
    if (f.awaken > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 3.2);
      gr.addColorStop(0, "rgba(255,240,170,.7)");
      gr.addColorStop(0.5, "rgba(255,190,70,.28)");
      gr.addColorStop(1, "rgba(255,160,40,0)");
      g.fillStyle = gr;
      g.fillRect(f.x - f.r * 4, f.y - f.r * 4, f.r * 8, f.r * 8);
      g.restore();
      if (Math.random() < 0.6) this.parts.push({ kind: "dot", x: f.x + rnd(-f.r, f.r), y: f.y + f.r * 0.4, vx: rnd(-20, 20), vy: -90, g: 0, life: 0.6, max: 0.6, size: 3.5, grow: 0, color: "#ffd96b" });
    }
    drawGimmickAura(g, f as never, this.t, col);
    if (f.buffT > 0) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2.4);
      gr.addColorStop(0, "rgba(255,170,60,.45)");
      gr.addColorStop(1, "rgba(255,170,60,0)");
      g.fillStyle = gr;
      g.fillRect(f.x - f.r * 3, f.y - f.r * 3, f.r * 6, f.r * 6);
      g.restore();
    }

    // the Pokémon itself
    g.save();
    if (!f.alive) g.globalAlpha = Math.max(0, 1 - f.koT * 3);
    g.globalAlpha *= alpha;
    const cutY = wet ? f.y + f.r * 0.15 : sink > 0 ? f.y + f.r * 0.75 - sink * f.r * 1.9 : null;
    if (cutY !== null) {
      g.beginPath();
      g.rect(f.x - 300, f.y - 500, 600, cutY - (f.y - 500));
      g.clip();
    }
    const px = f.x + ox;
    const py = f.y - f.r * 0.6 - lift + oy;
    // Showdown pictures only have a front and a back view, so the other headings are suggested: eight sectors, each with its own width,
    // height and lean (side-on is narrower and leans into the run, up the screen is a touch shorter, down the screen a touch taller)
    let w8 = 1, h8 = 1, l8 = 0;
    let wp: { c: number; p: number } | undefined;
    if (!pmd) {
      const k8 = ((Math.round(fa / (Math.PI / 4)) % 8) + 8) % 8;
      // E, SE, S, SW, W, NW, N, NE (as drawn: down the screen is towards us): [how narrow, height, lean, nearness of the facing side]
      // the facing side is the near one when it turns towards us (front view) and the far one when it turns away (back view)
      const T8: [number, number, number, number][] = [[0.8, 1, 0.07, 0.04], [0.88, 1.01, 0.035, 0.12], [0.97, 1.04, 0, 0], [0.88, 1.01, -0.035, 0.12], [0.8, 1, -0.07, 0.04], [0.88, 0.98, -0.035, -0.12], [0.97, 0.95, 0, 0], [0.88, 0.98, 0.035, -0.12]];
      const [tw, th, tl, tp] = T8[k8]!;
      const cur = ps.h8 ?? { w: tw, h: th, l: tl, p: tp };
      const e = 1 - Math.exp(-this.dtr * 12);
      cur.w += (tw - cur.w) * e; cur.h += (th - cur.h) * e; cur.l += (tl - cur.l) * e; cur.p += (tp - (cur.p ?? 0)) * e;
      ps.h8 = cur;
      h8 = cur.h; l8 = cur.l;
      wp = { c: cur.w, p: cur.p };
      rot += l8;
    }
    const sxx = sx * stretch * w8;
    const syy = (sy / (stretch * 0.95 + 0.05)) * h8;
    if ((f.grabT > 0 || f.flyT > 0) && !under) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const gg = g.createRadialGradient(px, py, 0, px, py, f.r * 2.1);
      gg.addColorStop(0, "rgba(255,160,235,.55)");
      gg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gg;
      g.beginPath();
      g.arc(px, py, f.r * 2.1, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    const pyB = pf ? py + pf.oy * size0 : py;
    if (under) {
      // nothing above ground
    } else if (im) {
      let rs = this.rigs.get(f.id);
      if (!rs) { rs = newRig(); this.rigs.set(f.id, rs); if (this.rigs.size > 80) this.rigs.delete(this.rigs.keys().next().value as number); }
      const persona = personaOf(f.sp.id, f.types, f.sp.size, f.loco);
      stepRig(rs, persona, vv.x, vv.y, this.dtr, speed);
      const rigA0 = { st: rs, p: persona, o: { t, moving: moving && !f.dash && !rolling, speed, loco: f.loco, animated, id: f.id } };
      const rigA = pmd ? undefined : rigA0;
      const wk = !pmd && moving && (f.loco === "run" || f.loco === "walk") && !f.dash && !rolling ? { p: phase * 1.3 * (f.loco === "run" ? 1 : 1.25), a: 0.075 * clamp(speed / 200, 0.6, 1.1) } : undefined;
      const rotMain = rot + spin + (f.status.slp > 0 ? 0.4 : 0) + (f.status.par > 0 ? Math.sin(t * 60) * 0.05 : 0) + (f.status.cnf > 0 ? Math.sin(t * 9) * 0.12 : 0);
      // changing between its front and back view: the old picture fades out while the new one fades in
      const imMain = im;
      // one look at it, facing `dirv` (1 left, -1 right, or anything between), drawn at `am` strength
      const view = (gg: CanvasRenderingContext2D, dirv: number, am: number) => {
        // one picture at a time, never two blended; a turn gives it a small squash
        const sq = ps.tp ? 1 - 0.1 * Math.sin(Math.min(1, ps.tp) * Math.PI) : 1;
        this.body(gg, imMain, usedId, px, pyB, size, dirv, sxx * sq, syy, rotMain, undefined, am, wk, rigA, wp);
      };
      // Turning round (in every view): a single picture that narrows to its edge and widens on the other side. It used to blend with its
      // mirror image in the player views, and a Pokémon that keeps changing direction (walking in a circle) then always showed a faint
      // second copy, an afterimage. One picture, the side chosen with a margin (faceLeft), eased over about a tenth of a second.
      const drawMain = (gg: CanvasRenderingContext2D) => view(gg, faceN, 1);
      // in the player views the sun lights the picture: bright on the side that faces it, darker on the other, darker towards the feet.
      // Seen from the side it also has a little thickness, like a figure cut out of card, which swings round as it turns.
      if (this.v3 && this.hi) {
        const side = Math.abs(cf);
        const T = this.q > 0.88 && side > 0.35 ? clamp(size * 0.05, 2.5, 6) * side * Math.min(1, Math.abs(faceN)) ** 3 : 0;
        this.shaded(g, px, pyB, size * 1.1 + 34, drawMain, T ? [-Math.sign(cf) * T, T * 0.25] : undefined);
      } else drawMain(g);
      this.fpose.set(f.id, { dx: px - f.x, dy: pyB - f.y, size, im, id: usedId, dir: faceN });
      if (f.flash > 0) this.body(g, im, usedId, px, pyB, size, faceN, sxx, syy, rot + spin, "#ffffff", Math.min(1, f.flash * 9), wk, rigA, wp);
      else if (f.status.frz > 0) this.body(g, im, usedId, px, pyB, size, faceN, sxx, syy, rot + spin, "#8ee8ff", 0.55, wk, rigA, wp);
      else if (f.tera) this.body(g, im, usedId, px, pyB, size, faceN, sxx, syy, rot + spin, col(f.tera.type), 0.3 + Math.sin(t * 4) * 0.08, wk, rigA, wp);
      // held by a mind attack: a glowing outline all round
      if (ps.aura) {
        const al = Math.min(1, ps.aura.t * 3) * (0.7 + Math.sin(t * 20) * 0.2);
        for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]] as const) this.body(g, im, usedId, px + dx, pyB + dy, size, pmd ? 1 : faceLeft, sxx, syy, rot + spin, ps.aura.c, al * 0.8, undefined, undefined, wp);
      }
      // a form whose picture is not there: the plain body, outlined and shimmering so the change still shows
      if (formMissing && !morph && !pmd) {
        const pulse = 0.55 + Math.sin(t * 5) * 0.25;
        for (const [dx, dy] of [[-2.5, 0], [2.5, 0], [0, -2.5], [0, 2.5]] as const) this.body(g, im, usedId, px + dx, pyB + dy, size, pmd ? 1 : faceLeft, sxx, syy, rot + spin, f.dyna > 0 ? "#ff3b5c" : f.form?.z ? "#ffd54a" : "#ff9be6", 0.5 * pulse, undefined, undefined, wp);
      }
      // while it changes: a white (or red, or crystal) silhouette that builds, then fades into the new body
      if (morph) {
        const sw = morph.swap;
        let whiteAmt = mt < sw ? smooth(0.05, sw, mt) : 1 - smooth(sw, sw + 0.5, mt);
        if (morph.kind === "awaken") whiteAmt = 1 - smooth(0, 0.5, mt);
        const tintC = morph.kind === "mega" ? (morph.z ? "#fff1b8" : "#ffffff") : morph.kind === "dyna" ? "#ff3355" : morph.kind === "tera" ? morph.color : "#fff2a8";
        this.body(g, im, usedId, px, pyB, size * (1 + Math.sin(mt * 28) * 0.02 * whiteAmt), pmd ? 1 : faceLeft, sxx, syy, rot + spin, tintC, clamp(whiteAmt, 0, 1) * 0.95);
        if (morph.kind !== "tera") {
          const flashAmt = smooth(sw - 0.08, sw, mt) * (1 - smooth(sw, sw + 0.16, mt));
          if (flashAmt > 0) this.body(g, im, usedId, px, pyB, size, pmd ? 1 : faceLeft, sxx, syy, rot + spin, "#ffffff", flashAmt);
        }
      }
    } else {
      g.fillStyle = c;
      g.beginPath();
      g.arc(px, py, f.r * 1.1, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff";
      g.font = `800 ${f.r}px system-ui`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(f.sp.name[0] ?? "?", px, py + 1);
    }
    g.restore();
    // stat changes (Swords Dance, Calm Mind...): a small coloured badge for each stat that is raised or lowered
    if (f.boostT > 0 && !under) {
      const items: [string, string, number][] = [["A", "#ff6a4d", f.boost.atk], ["SA", "#c58bff", f.boost.spa], ["D", "#ffd24d", f.boost.def], ["SD", "#6df08a", f.boost.spd], ["S", "#4dd2ff", f.boost.spe]];
      const act = items.filter((it) => Math.abs(it[2] - 1) > 0.02);
      if (act.length) {
        const bw = 19, gap = 2;
        const x0 = f.x - ((act.length * (bw + gap) - gap) / 2);
        const y0 = f.y - f.r * 2.5 - lift;
        g.save();
        g.globalAlpha = f.boostT < 2 ? 0.5 + 0.5 * Math.sin(t * 14) : 0.95;
        g.font = "800 8px system-ui";
        g.textAlign = "center";
        g.textBaseline = "middle";
        act.forEach((it, i) => {
          const up = it[2] > 1;
          const x = x0 + i * (bw + gap);
          g.fillStyle = "rgba(10,12,24,.78)";
          g.strokeStyle = up ? it[1] : "#8a90a8";
          g.lineWidth = 1.2;
          g.beginPath(); g.roundRect(x, y0, bw, 11, 3); g.fill(); g.stroke();
          g.fillStyle = up ? it[1] : "#9aa0b4";
          g.fillText(`${it[0]}${up ? "▲" : "▼"}`, x + bw / 2, y0 + 6);
        });
        g.restore();
      }
    }
    // the water around the legs, and a mega gem over the head
    if (wet) {
      g.save();
      g.fillStyle = "rgba(70,150,220,.35)";
      g.beginPath();
      g.ellipse(f.x, f.y + f.r * 0.25, f.r * 1.35, (f.r * 0.5) * this.gk, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(225,242,255,.8)";
      g.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const k = (t * 0.9 + i / 2) % 1;
        g.globalAlpha = 1 - k;
        g.beginPath();
        g.ellipse(f.x, f.y + f.r * 0.25, f.r * (1 + k * 0.7), (f.r * (0.4 + k * 0.3)) * this.gk, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }
    if (f.mega > 0 && !under) {
      g.save();
      // above the top of the picture, so it never covers a face
      const gp = this.fpose.get(f.id);
      const gy = gp ? f.y + gp.dy - gp.size * 1.02 - 16 : f.y - f.r * 2.4 - lift * 0.6;
      g.translate(f.x, gy + Math.sin(t * 3) * 2);
      g.rotate(Math.sin(t * 2) * 0.2);
      g.scale(0.85, 0.85);
      const gem = g.createLinearGradient(-8, -10, 8, 10);
      gem.addColorStop(0, "#ff9be6");
      gem.addColorStop(0.5, "#7fe3ff");
      gem.addColorStop(1, f.form?.z ? "#ffd54a" : "#b49bff");
      g.fillStyle = gem;
      g.strokeStyle = "#fff";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, -10);
      g.lineTo(8, 0);
      g.lineTo(0, 10);
      g.lineTo(-8, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }
    if (morph) this.drawMorph(g, f, morph, mt, c);

    if (f.tera) {
      const tc = col(f.tera.type);
      g.save();
      // a jewelled crown over the head
      g.translate(f.x, f.y - f.r * 2.3 + Math.sin(this.t * 3) * 2);
      g.fillStyle = tc;
      g.strokeStyle = "#fff";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, -11);
      g.lineTo(9, -2);
      g.lineTo(5, 9);
      g.lineTo(-5, 9);
      g.lineTo(-9, -2);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      if (f.crystal > 0) {
        // the crystal shield: a faceted hexagon that fades as it takes damage
        const k = Math.min(1, f.crystal / (f.maxHp * 0.3));
        g.save();
        g.translate(f.x, f.y - f.r * 0.3);
        g.rotate(this.t * 0.5);
        g.strokeStyle = tc;
        g.fillStyle = tc + "22";
        g.globalAlpha = 0.35 + k * 0.6;
        g.lineWidth = 3;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const an = (i / 6) * Math.PI * 2;
          g.lineTo(Math.cos(an) * f.r * 2.1, Math.sin(an) * f.r * 2.1);
        }
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      if (Math.random() < 0.35) this.parts.push({ kind: "dot", x: f.x + rnd(-f.r, f.r), y: f.y + rnd(-f.r * 2, 0), vx: 0, vy: -26, g: 0, life: 0.7, max: 0.7, size: 2.6, grow: 0, color: "#ffffff" });
    }
    if (f.shield > 0) {
      g.save();
      g.strokeStyle = "rgba(160,215,255,.9)";
      g.fillStyle = "rgba(120,190,255,.2)";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(f.x, f.y - f.r * 0.3, f.r * 1.9, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }
    // flames, bubbles and sparks for what is wrong with them
    if (f.alive) {
      this.drawStatusFx(g, f);
      if (f.status.brn > 0 && Math.random() < 0.35) this.parts.push({ kind: "dot", x: f.x + rnd(-f.r, f.r), y: f.y, vx: 0, vy: -60, g: 0, life: 0.5, max: 0.5, size: 4, grow: 0, color: "#ff8a3d" });
      if (f.status.psn > 0 && Math.random() < 0.25) this.parts.push({ kind: "ring", x: f.x + rnd(-f.r, f.r), y: f.y, vx: 0, vy: -30, g: 0, life: 0.7, max: 0.7, size: 3, grow: 6, color: "#b259d6" });
      if (f.status.par > 0 && Math.random() < 0.3) this.parts.push({ kind: "streak", x: f.x + rnd(-f.r, f.r), y: f.y - f.r, vx: rnd(-90, 90), vy: rnd(-90, 90), g: 0, life: 0.15, max: 0.15, size: 6, grow: 0, color: "#ffe14d" });
      if (f.heal && Math.random() < 0.4) this.parts.push({ kind: "text", x: f.x + rnd(-f.r, f.r), y: f.y, vx: 0, vy: -50, g: 0, life: 0.8, max: 0.8, size: 13, grow: 0, color: "#6df08a", text: "+", weight: 800 });
      // health bar over foes (the player's is in the HUD)
      if (!isYou && !this.clean) {
        const bw = Math.max(44, f.r * 2.6);
        const x = f.x - bw / 2;
        const y = f.y - f.r * 2.5 - 4;
        g.fillStyle = "rgba(0,0,0,.65)";
        g.fillRect(x - 1.5, y - 1.5, bw + 3, 9);
        g.fillStyle = "rgba(255,255,255,.8)";
        g.fillRect(x, y, (bw * Math.max(0, f.ghost)) / f.maxHp, 6);
        const pct = f.hp / f.maxHp;
        g.fillStyle = pct > 0.5 ? "#4cd964" : pct > 0.25 ? "#ffb020" : "#ff453a";
        g.fillRect(x, y, bw * Math.max(0, pct), 6);
        if (f.boss) {
          g.fillStyle = "#fff";
          g.font = "800 11px system-ui";
          g.textAlign = "center";
          g.fillText(f.sp.name.toUpperCase(), f.x, y - 5);
        }
      }
      // your running combo floats over your own head
      if (isYou && f.combo.n > 1 && !this.clean) {
        g.save();
        g.font = "900 15px system-ui, sans-serif";
        g.textAlign = "center";
        g.lineWidth = 4;
        g.strokeStyle = "rgba(0,0,0,.7)";
        const label = `Combo ×${f.combo.n}`;
        const y = f.y - f.r * 2.5 - (f.name ? 22 : 8);
        g.strokeText(label, f.x, y);
        g.fillStyle = "#ffd54a";
        g.fillText(label, f.x, y);
        g.restore();
      }
      // a member's name above their Pokémon (multiplayer): their own one is marked with an arrow
      if (f.name && !this.clean) {
        const base = f.y - f.r * 2.5 - (isYou ? 4 : 10);
        const label = isYou ? `▼ ${f.name}` : f.name;
        g.save();
        g.font = "800 12px system-ui, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        const w = Math.min(160, g.measureText(label).width) + 12;
        g.fillStyle = "rgba(8,10,20,.62)";
        g.beginPath();
        g.roundRect?.(f.x - w / 2, base - 14, w, 17, 8);
        if (!g.roundRect) g.rect(f.x - w / 2, base - 14, w, 17);
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = "rgba(0,0,0,.75)";
        g.strokeText(label, f.x, base - 1, 150);
        g.fillStyle = isYou ? "#8dffb0" : this.teamMode ? (f.team === this.youTeam ? "#74c0fc" : "#ff8a8a") : (NAME_COLORS[f.team % NAME_COLORS.length] ?? "#fff");
        g.fillText(label, f.x, base - 1, 150);
        g.restore();
      }
    }
    void S;
  }

  /** What surrounds a Pokémon while it transforms: a DNA helix and converging light, a pillar of red light, a crystal shell. */
  private drawMorph(g: CanvasRenderingContext2D, f: Fighter, m: { kind: "mega" | "dyna" | "tera" | "awaken"; swap: number; color: string; z?: boolean; gmax?: boolean }, mt: number, c: string) {
    const r = f.r;
    g.save();
    g.globalCompositeOperation = "lighter";
    if (m.kind === "mega") {
      const a = Math.sin(clamp(mt / 1.2, 0, 1) * Math.PI);
      // the Mega Evolution helix: two strands of light winding up around the body
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < 26; i++) {
          const y = f.y + r - i * r * 0.26 * (1 + mt * 0.4);
          const x = f.x + Math.sin(i * 0.65 + mt * 9 + k * Math.PI) * r * 1.25;
          g.globalAlpha = a * (0.9 - i * 0.03);
          g.fillStyle = k ? (m.z ? "#ffd54a" : "#7fe3ff") : "#ff9be6";
          g.beginPath();
          g.arc(x, y, 3.2, 0, Math.PI * 2);
          g.fill();
        }
      }
      // streaks of light flowing in
      g.strokeStyle = "#ffffff";
      g.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const an = (i / 14) * Math.PI * 2 + mt * 2;
        const d0 = r * (5 - smooth(0, m.swap, mt) * 4.2);
        g.globalAlpha = a * 0.7;
        g.beginPath();
        g.moveTo(f.x + Math.cos(an) * d0, f.y + Math.sin(an) * d0 * 0.6);
        g.lineTo(f.x + Math.cos(an) * (d0 + r * 1.4), f.y + Math.sin(an) * (d0 + r * 1.4) * 0.6);
        g.stroke();
      }
    } else if (m.kind === "dyna") {
      // a column of red light falls from the sky onto the Pokémon
      const k = Math.sin(clamp(mt / 0.9, 0, 1) * Math.PI);
      const gr = g.createLinearGradient(0, 0, 0, f.y);
      gr.addColorStop(0, "rgba(255,60,90,0)");
      gr.addColorStop(1, m.gmax ? "rgba(255,200,90,.85)" : "rgba(255,60,90,.85)");
      g.globalAlpha = k;
      g.fillStyle = gr;
      g.fillRect(f.x - r * 1.1, -50, r * 2.2, f.y + 50);
      g.strokeStyle = m.gmax ? "#ffd27a" : "#ff6a86";
      g.lineWidth = 4;
      for (let i = 0; i < 2; i++) {
        const q = (mt * 1.4 + i / 2) % 1;
        g.globalAlpha = (1 - q) * k;
        g.beginPath();
        g.ellipse(f.x, f.y + r * 0.6, r * (1 + q * 3), (r * (0.4 + q * 1.1)) * this.gk, 0, 0, Math.PI * 2);
        g.stroke();
      }
    } else if (m.kind === "tera") {
      // a faceted crystal forms around the Pokémon, then bursts into shards
      const grown = smooth(0, m.swap, mt);
      const fade = 1 - smooth(m.swap, m.swap + 0.6, mt);
      g.globalAlpha = (mt < m.swap ? grown : fade) * 0.85;
      g.translate(f.x, f.y - r * 0.4);
      g.rotate(mt * 0.8);
      const rad = r * 2.4 * (0.4 + grown * 0.7 + (mt > m.swap ? (mt - m.swap) * 1.6 : 0));
      for (let i = 0; i < 8; i++) {
        const an = (i / 8) * Math.PI * 2;
        g.fillStyle = i % 2 ? m.color : "#ffffff";
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(an) * rad, Math.sin(an) * rad);
        g.lineTo(Math.cos(an + Math.PI / 8) * rad * 0.7, Math.sin(an + Math.PI / 8) * rad * 0.7);
        g.closePath();
        g.globalAlpha *= 0.55;
        g.fill();
        g.globalAlpha /= 0.55;
      }
    }
    g.restore();
    void c;
  }
}
