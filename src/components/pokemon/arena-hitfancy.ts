/**
 * The impact where a shot, beam, bolt or homing move lands. They all shared one white burst; now each move has a signature impact,
 * chosen from eight shapes by the move itself (so a move always lands the same way, and its neighbours land differently):
 * starburst, shatter, lens-flare, spiral, double shock, bloom, crown and razor fan.
 *
 * It only pushes ordinary particles (ring, gring, glow, cross, streak, star, shard, arc, dot, spark), the same ones the rest of the
 * renderer uses, so it needs nothing extra to draw. `push` adds a particle; `col` is the move's type colour.
 */
import { lodN } from "./arena-lod";
type P = { kind: string; x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; grow: number; color: string; rot?: number; vr?: number };
type Push = (p: P) => void;

const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const hashId = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

/** Mixes a #rrggbb colour toward white. */
function lighten(c: string, k: number) {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return "#ffffff";
  const n = parseInt(m[1]!, 16);
  const ch = (v: number) => Math.round(v + (255 - v) * k).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}

export const HIT_SHAPES = 8;
export const hitShapeOf = (id: string) => hashId(id) % HIT_SHAPES;

export function fancyHit(push: Push, id: string, col: string, x: number, y: number, ang: number, heavy: boolean) {
  const k = heavy ? 1.45 : 1;
  const lt = lighten(col, 0.6), wh = "#ffffff";
  const ring = (r: number, life: number, c: string) => push({ kind: "ring", x, y, vx: 0, vy: 0, g: 0, life, max: life, size: 6, grow: r / life, color: c });
  const gring = (r: number, life: number, c: string) => push({ kind: "gring", x, y: y + 8, vx: 0, vy: 0, g: 0, life, max: life, size: 6, grow: r / life, color: c });
  const glow = (r: number, life: number, c: string) => push({ kind: "glow", x, y, vx: 0, vy: 0, g: 0, life, max: life, size: r * 0.4, grow: r / life, color: c });
  const cross = (s: number, life: number, c: string) => push({ kind: "cross", x, y, vx: 0, vy: 0, g: 0, life, max: life, size: s, grow: 0, color: c });
  const spray = (kind: string, n: number, v0: number, v1: number, life: number, size: number, cs: string[], spread = TAU, centre = ang, g = 0) => {
    for (let i = 0; i < lodN(n, 3); i++) {
      const a = centre + (spread >= TAU ? rnd(0, TAU) : rnd(-spread / 2, spread / 2)), v = rnd(v0, v1);
      push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, life: life * rnd(0.8, 1.2), max: life * 1.2, size: size * rnd(0.8, 1.25), grow: 0, color: cs[i % cs.length]!, rot: rnd(0, TAU), vr: rnd(-9, 9) });
    }
  };
  glow(54 * k, 0.22, lt);
  switch (hitShapeOf(id)) {
    case 0: // starburst: stars thrown out all round and one clean ring
      spray("star", Math.round(10 * k), 90, 300, 0.55, 5.5, [col, wh, lt]);
      ring(78 * k, 0.4, wh);
      break;
    case 1: // shatter: shards fly back at the shooter and a ring spreads on the floor
      spray("shard", Math.round(9 * k), 150, 420, 0.6, 5, [lt, wh, col], 1.7, ang + Math.PI, 420);
      gring(92 * k, 0.5, col);
      cross(44 * k, 0.16, wh);
      break;
    case 2: // lens-flare: a big diagonal cross of light and four long streaks
      cross(86 * k, 0.28, wh);
      for (let q = 0; q < 4; q++) { const a = Math.PI / 4 + q * (Math.PI / 2); push({ kind: "streak", x, y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, g: 0, life: 0.26, max: 0.26, size: 11 * k, grow: 0, color: q % 2 ? lt : wh }); }
      break;
    case 3: // spiral: arcs and dots wind outward
      for (let i = 0; i < 10 * k; i++) { const a = (i / (10 * k)) * TAU * 1.4, v = 70 + i * 22; push({ kind: "dot", x, y, vx: Math.cos(a + 1.4) * v, vy: Math.sin(a + 1.4) * v, g: 0, life: 0.55, max: 0.55, size: 3.4, grow: 0, color: i % 2 ? col : wh }); }
      for (let i = 0; i < 3; i++) push({ kind: "arc", x, y, vx: 0, vy: 0, g: 0, life: 0.4, max: 0.4, size: 10 + i * 4, grow: 0, color: i % 2 ? wh : lt, rot: (i / 3) * TAU, vr: 7 });
      break;
    case 4: // double shock: two rings, the second wider and slower
      ring(70 * k, 0.32, wh);
      ring(124 * k, 0.6, col);
      gring(150 * k, 0.7, lt);
      break;
    case 5: // bloom: soft particles drift up and out like petals
      spray("dot", Math.round(12 * k), 40, 170, 0.8, 4, [lt, wh, col], TAU, 0, -90);
      spray("star", Math.round(5 * k), 30, 120, 0.9, 5, [wh], TAU, 0, -70);
      glow(90 * k, 0.4, col);
      break;
    case 6: // crown: spikes of light fan up from the target
      for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * 0.3; push({ kind: "streak", x, y: y + 4, vx: Math.cos(a) * 360, vy: Math.sin(a) * 360, g: 260, life: 0.38, max: 0.38, size: 9 * k, grow: 0, color: i % 2 ? wh : lt }); }
      gring(84 * k, 0.45, col);
      break;
    default: // razor fan: a wide fan of fast streaks along the line of the shot, the way the blow was going
      spray("streak", Math.round(9 * k), 300, 640, 0.3, 8 * k, [wh, lt, col], 1.3, ang);
      cross(52 * k, 0.2, lt);
      ring(66 * k, 0.34, col);
  }
}
