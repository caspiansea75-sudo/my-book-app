/**
 * Stacked effects. A good effect is a pile of parts rather than one picture, so these build the same pile in three places:
 *   beams        a rune decal under the caster + helix ribbons winding along the line + spark motes + an impact flare with shockwaves
 *   shots        a spiral trail + sparkles + a flare when it leaves the caster
 *   area moves   a rune decal on the floor + one of three upright shows picked by the move (light column, void vortex, fireball blast)
 * Each move picks its mix from its own id, so neighbours differ: ribbon count and direction, rune pattern, flare shape.
 * Nothing here keeps state; every function draws from the clock (t) and the move's id alone.
 */
import { LOD } from "./arena-lod";
import { TORNADO_RE, tornadoFlat, tornadoUpright } from "./arena-tornado";
type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const hs = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const sm = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a || 1))); return k * k * (3 - 2 * k); };
const hid = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

/** A magic circle lying on the floor around (0,0): rings, polygons inside, and a band of glyphs, all turning slowly. */
export function runeDecal(g: G, R: number, t: number, col: string, light: string, seed: number, alpha: number) {
  const sides = 3 + (seed % 4), spin = t * 0.5 * (seed % 2 ? 1 : -1);
  g.save();
  g.lineCap = "round"; g.lineJoin = "round";
  g.globalCompositeOperation = "lighter";
  g.strokeStyle = col; g.lineWidth = 2.4; g.globalAlpha = alpha * 0.85;
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
  g.lineWidth = 1.4; g.globalAlpha = alpha * 0.6;
  g.beginPath(); g.arc(0, 0, R * 0.88, 0, TAU); g.stroke();
  g.save(); g.rotate(spin);
  g.strokeStyle = light; g.globalAlpha = alpha * 0.8; g.lineWidth = 1.8;
  g.beginPath(); for (let i = 0; i <= sides; i++) { const a = (i / sides) * TAU; i ? g.lineTo(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72) : g.moveTo(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72); } g.stroke();
  if (sides > 3) { g.beginPath(); for (let i = 0; i <= sides; i++) { const a = (i / sides) * TAU + Math.PI / sides; i ? g.lineTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5) : g.moveTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); } g.stroke(); }
  g.restore();
  g.save(); g.rotate(-spin * 1.6);
  g.strokeStyle = col; g.fillStyle = light;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, c = Math.cos(a), s = Math.sin(a), k = hs(seed + i);
    g.globalAlpha = alpha * 0.8; g.lineWidth = 1.6;
    // a glyph between the two outer rings: a tick, a dot or a small cross, picked by the id
    if (k < 0.34) { g.beginPath(); g.moveTo(c * R * 0.9, s * R * 0.9); g.lineTo(c * R * 0.99, s * R * 0.99); g.stroke(); }
    else if (k < 0.67) { g.beginPath(); g.arc(c * R * 0.94, s * R * 0.94, 2, 0, TAU); g.fill(); }
    else { g.beginPath(); g.moveTo(c * R * 0.9 - s * 3, s * R * 0.9 + c * 3); g.lineTo(c * R * 0.99 + s * 3, s * R * 0.99 - c * 3); g.moveTo(c * R * 0.9 + s * 3, s * R * 0.9 - c * 3); g.lineTo(c * R * 0.99 - s * 3, s * R * 0.99 + c * 3); g.stroke(); }
  }
  g.restore();
  g.restore();
}

/** One ribbon winding along +x: a sine of width `amp`, thicker on the near half of each turn so it reads as going round the beam. */
function ribbon(g: G, L: number, amp: number, t: number, ph: number, col: string, w: number, a: number, wave: number) {
  const step = LOD > 0.85 ? 9 : LOD > 0.6 ? 14 : 22;
  g.strokeStyle = col;
  for (let x = 0; x < L; x += step) {
    const k = x * wave - t * 9 + ph, y0 = Math.sin(k) * amp, y1 = Math.sin(k + step * wave) * amp, near = Math.cos(k) > 0;
    const edge = Math.min(1, x / 40, (L - x) / 30);
    g.globalAlpha = a * (near ? 0.95 : 0.45) * Math.max(0, edge);
    g.lineWidth = w * (near ? 1.25 : 0.6);
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x + step, y1); g.stroke();
  }
}

/** A star of light with a soft core. */
function flare(g: G, x: number, y: number, r: number, rot: number, pts: number, col: string, a: number) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.35, col); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = "#ffffff"; g.globalAlpha = a * 0.9;
  g.beginPath();
  for (let k = 0; k < pts * 2; k++) { const an = (k / (pts * 2)) * TAU, rr = k % 2 ? r * 0.12 : r * 1.25; k ? g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr) : g.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  g.closePath(); g.fill(); g.restore();
}

/** Called at the end of a beam, in its local frame (origin at the caster, +x along the line). */
export function drawBeamStack(g: G, id: string, L: number, W: number, a: number, t: number, pal: [string, string, string]) {
  const h = hid(id), c1 = pal[1], c2 = pal[2];
  const nR = 1 + (h % 3 === 0 ? 1 : 0), wave = 0.035 + (h % 5) * 0.006, amp = W * (1.5 + (h % 3) * 0.25);
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < (LOD > 0.6 ? nR + 1 : 1); i++) ribbon(g, L, amp * (i ? 0.8 : 1), t * (h % 2 ? 1 : -1), (i / (nR + 1)) * TAU, i % 2 ? c2 : c1, Math.max(2, W * 0.1), a * 0.8, wave);
  g.fillStyle = c2;
  const motes = Math.max(5, Math.round(22 * LOD));
  for (let k = 0; k < motes; k++) {
    const d = (k * 41 + t * (120 + (k % 4) * 60)) % Math.max(60, L), q = (t * 1.2 + hs(k + h)) % 1, y = (hs(k * 3 + h) - 0.5) * W * 5 * (0.3 + q);
    g.globalAlpha = a * Math.sin(q * Math.PI) * 0.9; g.beginPath(); g.arc(d, y, 1.2 + hs(k) * 1.8, 0, TAU); g.fill();
  }
  if (LOD > 0.6) runeDecal(g, W * 2.6, t, c1, c2, h, a * 0.8);
  flare(g, L, 0, W * 2.4, t * 1.5, 4 + (h % 2) * 2, c1, a);
  for (let k = 0; k < 2; k++) {
    const q = (t * 1.6 + k * 0.5) % 1;
    g.strokeStyle = k ? c2 : "#fff"; g.lineWidth = 2.6 * (1 - q) + 0.6; g.globalAlpha = a * (1 - q) * 0.9;
    g.beginPath(); g.ellipse(L, 0, W * (1 + q * 3.2), W * (1 + q * 3.2) * 0.8, 0, 0, TAU); g.stroke();
  }
  g.restore();
}

/** Called for a travelling shot, in its local frame (origin at the shot, +x forward, R about its size). */
export function drawShotStack(g: G, id: string, col: string, t: number, R: number, age: number) {
  const h = hid(id), dir = h % 2 ? 1 : -1, turns = 1.2 + (h % 3) * 0.5, len = R * (5 + (h % 4));
  g.save();
  g.globalCompositeOperation = "lighter";
  g.lineCap = "round";
  for (let w = 0; w < 2; w++) {
    g.strokeStyle = w ? "#ffffff" : col; g.lineWidth = w ? 1.4 : 3;
    g.beginPath();
    const NP = LOD > 0.85 ? 28 : 14;
    for (let i = 0; i <= NP; i++) {
      const q = i / NP, x = -q * len, y = Math.sin(q * TAU * turns * dir - t * 14 + w * Math.PI) * R * (0.4 + q * 0.7);
      g.globalAlpha = (1 - q) * 0.85;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = "#ffffff";
  for (let k = 0; k < Math.max(3, Math.round(12 * LOD)); k++) {
    const q = (t * 1.8 + hs(k + h)) % 1;
    g.globalAlpha = (1 - q) * 0.9;
    g.beginPath(); g.arc(-q * len * 1.1, (hs(k * 7 + h) - 0.5) * R * 2.4, 1 + hs(k) * 1.6, 0, TAU); g.fill();
  }
  if (age < 0.22) flare(g, -R * 0.6, 0, R * 2.2 * (1 - age / 0.22), t * 8, 4, col, 1 - age / 0.22);
  g.restore();
}

export type StackSpec = { a: string; dk: string; md: string; lt: string };
type S = { x: number; y: number; r: number; t: number; life: number; seed: number; style: string };
const SKIP = new Set(["fists", "slash", "spin"]);
const kindOf = (id: string) => (TORNADO_RE.test(id) ? 4 : hid(id) % 4);
const idOf = (s: S) => (s.style.startsWith("aoe:") ? s.style.slice(4) : s.style);

/** Floor part of the area stack: the rune decal, plus a swirl (vortex look) or shockwave rings (blast look). */
export function stackFlat(g: G, s: S, p: StackSpec) {
  if (SKIP.has(p.a) || LOD < 0.45) return;
  const id = idOf(s), k = kindOf(id), u = Math.min(1, s.t / s.life);
  const fade = sm(0, 0.12, u) * (1 - sm(0.7, 1, u));
  if (fade <= 0.02) return;
  const R = s.r * 0.95;
  g.save(); g.translate(s.x, s.y);
  runeDecal(g, R, s.t, p.md, p.lt, hid(id), fade * 0.9);
  g.globalCompositeOperation = "lighter";
  if (k === 1) {
    for (let arm = 0; arm < 3; arm++) {
      g.strokeStyle = arm % 2 ? p.lt : p.md; g.lineWidth = 3; g.globalAlpha = fade * 0.7;
      g.beginPath();
      for (let i = 0; i <= 26; i++) { const q = i / 26, a = q * 3.6 + arm * (TAU / 3) - s.t * 3, rr = R * 0.7 * (1 - q * 0.9); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.stroke();
    }
  } else if (k === 4) {
    tornadoFlat(g, R, s.t, s.seed, p, fade);
  } else if (k === 2) {
    for (let w = 0; w < 2; w++) {
      const q = sm(0, 0.5, u) * (w ? 0.7 : 1), rr = R * (0.2 + q * 0.95);
      g.strokeStyle = w ? p.lt : p.md; g.lineWidth = 5 * (1 - q) + 1; g.globalAlpha = fade * (1 - q * 0.6);
      g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke();
    }
  }
  g.restore();
}

/** Upright part of the area stack: a light column, a void ringed with tendrils, or a rolling fireball. */
export function stackItems(s: S, p: StackSpec, push: (x: number, y: number, dy: number, draw: (g: G) => void) => void) {
  if (SKIP.has(p.a) || LOD < 0.6) return;
  const id = idOf(s), k = kindOf(id), u = Math.min(1, s.t / s.life);
  const e = sm(0, 0.12, u) * (1 - sm(0.7, 1, u));
  if (e <= 0.02) return;
  const R = s.r, x = s.x, y = s.y;
  if (k === 4) {
    push(x, y, 0, (g) => { g.save(); g.translate(x, y); tornadoUpright(g, R, s.t, s.seed, p, e, u); g.restore(); });
  } else if (k === 0) {
    push(x, y, 0, (g) => {
      g.save(); g.globalCompositeOperation = "lighter"; g.translate(x, y);
      const H = R * 3.6, w = R * 0.22 * (0.6 + 0.4 * sm(0, 0.3, u));
      const lg = g.createLinearGradient(0, 0, 0, -H);
      lg.addColorStop(0, p.lt); lg.addColorStop(0.6, p.md); lg.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = e * 0.55; g.fillStyle = lg; g.fillRect(-w * 1.6, -H, w * 3.2, H);
      g.globalAlpha = e * 0.95; g.fillStyle = "#ffffff"; g.fillRect(-w * 0.45, -H * 0.9, w * 0.9, H * 0.9);
      for (let a = 0; a < 2; a++) {
        g.strokeStyle = a ? p.lt : p.md; g.lineWidth = 3; g.lineCap = "round"; g.globalAlpha = e * 0.85; g.beginPath();
        for (let i = 0; i <= 30; i++) { const q = i / 30, an = q * TAU * 2.2 + a * Math.PI - s.t * 5, rr = R * 0.32 * (1 - q * 0.35); const px = Math.cos(an) * rr, py = -q * H * 0.9 + Math.sin(an) * rr * 0.3; i ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.stroke();
      }
      g.fillStyle = p.lt;
      for (let i = 0; i < 16; i++) { const q = (s.t * 0.7 + hs(i + s.seed)) % 1; g.globalAlpha = e * Math.sin(q * Math.PI); g.beginPath(); g.arc((hs(i * 3 + s.seed) - 0.5) * R * 1.6, -q * H * 0.9, 2, 0, TAU); g.fill(); }
      g.restore();
    });
  } else if (k === 1) {
    push(x, y, 0, (g) => {
      g.save(); g.translate(x, y - R * 0.9);
      g.lineCap = "round";
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.8); gr.addColorStop(0, "rgba(0,0,0,0.85)"); gr.addColorStop(0.7, p.dk); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = e * 0.8; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * 0.8, 0, TAU); g.fill();
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = p.md; g.lineWidth = 4; g.globalAlpha = e; g.beginPath(); g.arc(0, 0, R * 0.8, 0, TAU); g.stroke();
      for (let arm = 0; arm < 4; arm++) {
        g.strokeStyle = arm % 2 ? p.lt : p.md; g.lineWidth = 2.4; g.globalAlpha = e * 0.85; g.beginPath();
        for (let i = 0; i <= 24; i++) { const q = i / 24, a = q * 3 + arm * (TAU / 4) + s.t * 3.5, rr = R * 0.78 * (1 - q); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.stroke();
      }
      const tick = Math.floor(s.t * 7);
      g.strokeStyle = "#ffffff"; g.lineWidth = 1.6; g.globalAlpha = e;
      for (let i = 0; i < 3; i++) {
        const a = hs(tick * 3 + i + s.seed) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8);
        for (let j = 1; j <= 4; j++) { const rr = R * (0.8 + j * 0.13); g.lineTo(Math.cos(a + (hs(tick + i * 9 + j) - 0.5) * 0.4) * rr, Math.sin(a + (hs(tick + j * 5 + i) - 0.5) * 0.4) * rr); }
        g.stroke();
      }
      g.restore();
    });
  } else if (k === 2) {
    push(x, y, 0, (g) => {
      g.save(); g.translate(x, y);
      const q = sm(0, 0.35, u);
      g.globalCompositeOperation = "lighter";
      const fl = g.createRadialGradient(0, -R * 0.3, 0, 0, -R * 0.3, R * 0.9);
      fl.addColorStop(0, "#ffffff"); fl.addColorStop(0.5, p.lt); fl.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = e * (1 - q * 0.7); g.fillStyle = fl; g.beginPath(); g.arc(0, -R * 0.3, R * 0.9, 0, TAU); g.fill();
      g.globalCompositeOperation = "source-over";
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + hs(i + s.seed), d = R * 0.5 * q, py = -R * 0.25 - Math.sin(a) * d * 0.5 - q * R * 0.5 + Math.cos(i) * 6;
        g.globalAlpha = e * 0.7; g.fillStyle = i % 3 ? p.md : p.lt; g.beginPath(); g.arc(Math.cos(a) * d, py, R * (0.14 + hs(i) * 0.1) * (0.5 + q), 0, TAU); g.fill();
      }
      for (let i = 0; i < 7; i++) {
        const sq = (s.t * 0.6 + hs(i + s.seed)) % 1, a = (hs(i * 3 + s.seed) - 0.5) * 2.4;
        g.globalAlpha = e * (1 - sq) * 0.6; g.fillStyle = p.dk; g.beginPath(); g.arc(Math.sin(a) * R * 0.5, -R * 0.3 - sq * R * 1.5, R * (0.14 + sq * 0.22), 0, TAU); g.fill();
      }
      g.restore();
    });
  }
}
