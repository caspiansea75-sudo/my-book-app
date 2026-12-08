/**
 * Layered tornado, built the way a VFX artist stacks one: a dark base column, a swirl layer of curved streaks,
 * thin bright highlights, debris orbiting in front of and behind it, sparks, and on the floor a soft halo with
 * a ring of cracked shards. Stateless: everything is drawn from the clock `t`, the move's seed and `e` (fade 0..1).
 */
import { LOD } from "./arena-lod";
type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const hs = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export type TorPal = { dk: string; md: string; lt: string };

/** Ids that should get a tornado as their area show. */
export const TORNADO_RE = /storm|wind|twist|hurricane|gale|cyclone|tornado|whirl|tempest|sandsear|leafstorm|blizzard|squall|typhoon|vortex|spin/i;

/** Floor part (flat coordinates, origin at the move's centre). */
export function tornadoFlat(g: G, R: number, t: number, seed: number, p: TorPal, e: number) {
  g.save();
  const hg = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
  hg.addColorStop(0, p.lt); hg.addColorStop(0.5, p.md); hg.addColorStop(1, "rgba(0,0,0,0)");
  g.globalCompositeOperation = "lighter"; g.globalAlpha = e * 0.45; g.fillStyle = hg;
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  g.globalCompositeOperation = "source-over"; g.lineCap = "round";
  // dust arms spiralling in to the foot
  const arms = LOD > 0.7 ? 4 : 2;
  for (let a = 0; a < arms; a++) {
    g.strokeStyle = p.dk; g.lineWidth = 5; g.globalAlpha = e * 0.35; g.beginPath();
    for (let i = 0; i <= 18; i++) { const q = i / 18, an = q * 3.2 + a * (TAU / arms) - t * 4, rr = R * (0.95 - q * 0.8); const x = Math.cos(an) * rr, y = Math.sin(an) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  // cracked shards lying round the rim, lifting off one by one
  const n = Math.round(14 * Math.max(0.4, LOD));
  for (let i = 0; i < n; i++) {
    const an = (i / n) * TAU + hs(i + seed) * 0.4, rr = R * (0.62 + hs(i * 3 + seed) * 0.3), s = 3 + hs(i * 7 + seed) * 5, w = Math.sin(t * 2 + i) * 0.2;
    g.save(); g.translate(Math.cos(an) * rr, Math.sin(an) * rr); g.rotate(an + w);
    g.fillStyle = i % 3 ? p.dk : p.md; g.globalAlpha = e * 0.8;
    g.beginPath(); g.moveTo(-s, -s * 0.5); g.lineTo(s * 1.2, -s * 0.2); g.lineTo(s * 0.4, s * 0.6); g.lineTo(-s * 0.8, s * 0.4); g.closePath(); g.fill();
    g.restore();
  }
  g.restore();
}

type Sprite = HTMLCanvasElement | OffscreenCanvas;
const mk = (w: number, h: number): Sprite => (typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h }));
const cache = new Map<string, Sprite>();
/** A soft pointed blade (like a blurred leaf of wind): clear tips, bright middle. Drawn once per colour, then stamped. */
function blade(col: string, core: string): Sprite {
  const k = col + core; let c = cache.get(k); if (c) return c;
  const W = 128, H = 40; c = mk(W, H); const x = c.getContext("2d") as G;
  const leaf = (sx: number, sy: number) => {
    x.beginPath(); x.moveTo(6, H / 2 + 4);
    x.quadraticCurveTo(W * 0.4, H / 2 - H * 0.42 * sy, W - 6, H / 2 - 3);
    x.quadraticCurveTo(W * 0.62, H / 2 + H * 0.3 * sy, 6, H / 2 + 4); x.closePath();
  };
  try { (x as any).filter = "blur(3px)"; } catch { /* old Safari: unblurred but still soft by gradient */ }
  const gr = x.createLinearGradient(0, 0, W, 0);
  gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.35, col); gr.addColorStop(0.7, col); gr.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = gr; leaf(1, 1); x.fill();
  const g2 = x.createLinearGradient(0, 0, W, 0);
  g2.addColorStop(0.15, "rgba(0,0,0,0)"); g2.addColorStop(0.5, core); g2.addColorStop(0.85, "rgba(0,0,0,0)");
  x.fillStyle = g2; x.globalAlpha = 0.9; leaf(1, 0.5); x.fill();
  cache.set(k, c); return c;
}
const puff = (col: string): Sprite => {
  const k = "p" + col; let c = cache.get(k); if (c) return c;
  c = mk(96, 96); const x = c.getContext("2d") as G, gr = x.createRadialGradient(48, 48, 0, 48, 48, 48);
  gr.addColorStop(0, col); gr.addColorStop(0.5, col.replace(/[\d.]+\)$/, "0.35)")); gr.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 96, 96); cache.set(k, c); return c;
};
const rgba = (hex: string, a: number) => { const n = parseInt(hex.replace("#", "").slice(0, 6), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

/** Upright part, foot at (0,0). R is the ground radius of the move; the column is about 3.2R tall, slightly pinched at the waist. */
export function tornadoUpright(g: G, R: number, t: number, seed: number, p: TorPal, e: number, u: number) {
  const H = R * 3.2, grow = Math.min(1, u * 6);
  const rad = (q: number) => R * (0.55 + 0.25 * Math.cos((q - 0.45) * 3.4) + 0.18 * q) * (0.7 + 0.3 * grow);
  const sway = (q: number) => Math.sin(t * 1.8 + q * 2.6 + seed) * R * 0.1 * q;
  const yAt = (q: number) => -q * H * grow;
  const nB = Math.round(46 * Math.max(0.4, LOD));
  const dkS = blade(p.dk, rgba(p.dk, 0.6)), mdS = blade(p.md, p.lt), ltS = blade(rgba(p.lt, 0.9), "#ffffff");
  const stamp = (s: Sprite, i: number, size: number, alpha: number, speed: number, front: boolean | null) => {
    const q = (hs(i * 3 + seed) + t * 0.22 * (0.7 + hs(i + 5))) % 1, th = hs(i + seed) * TAU + t * speed * (0.8 + hs(i * 7) * 0.5), sn = Math.sin(th);
    if (front !== null && (sn > 0) !== front) return;
    const r = rad(q), x = Math.cos(th) * r + sway(q), y = yAt(q) + sn * r * 0.16;
    const len = R * size * (0.7 + hs(i * 11 + seed) * 0.6) * (0.75 + 0.25 * (sn + 1) / 2);
    const fadeQ = Math.sin(Math.min(1, q * 1.15) * Math.PI) ** 0.6;
    g.globalAlpha = e * alpha * fadeQ * (sn > 0 ? 1 : 0.55);
    g.save(); g.translate(x, y); g.rotate(-0.5 + (hs(i * 5 + seed) - 0.5) * 0.35 + Math.cos(th) * 0.18);
    g.drawImage(s as CanvasImageSource, -len / 2, -len * 0.16, len, len * 0.32);
    g.restore();
  };
  const orbitDebris = (front: boolean) => {
    const nD = Math.round(12 * Math.max(0.4, LOD));
    g.globalCompositeOperation = "source-over";
    for (let i = 0; i < nD; i++) {
      const q = (i / nD + t * 0.16 * (0.6 + hs(i + seed))) % 1, an = t * (3 + hs(i) * 2) + i * 2.4, sn = Math.sin(an);
      if ((sn > 0) !== front) continue;
      const r = rad(q) * 1.12, x = Math.cos(an) * r + sway(q), y = yAt(q) + sn * r * 0.16, sz = (2 + hs(i * 5 + seed) * 4) * (front ? 1.2 : 0.8);
      g.save(); g.translate(x, y); g.rotate(t * 5 + i); g.fillStyle = i % 3 ? p.dk : p.md; g.globalAlpha = e * (front ? 0.95 : 0.6);
      g.beginPath(); g.moveTo(-sz, -sz * 0.6); g.lineTo(sz, -sz * 0.3); g.lineTo(sz * 0.5, sz * 0.7); g.lineTo(-sz * 0.7, sz * 0.4); g.closePath(); g.fill(); g.restore();
    }
  };
  g.save();
  orbitDebris(false);
  // 1 contrast layer: dark blades behind, so the lit ones have something to stand against
  g.globalCompositeOperation = "source-over";
  for (let i = 0; i < Math.ceil(nB * 0.5); i++) stamp(dkS, i + 100, 1.8, 0.6, 2.2, null);
  // 2 glow body: a few big soft puffs down the axis
  g.globalCompositeOperation = "lighter";
  const pf = puff(rgba(p.md, 0.55));
  for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6, r = rad(q) * 2.0; g.globalAlpha = e * 0.5; g.drawImage(pf as CanvasImageSource, sway(q) - r / 2, yAt(q) - r / 2, r, r); }
  // 3 base layer: many overlapping blades sliding round the column
  for (let i = 0; i < nB; i++) stamp(mdS, i, 1.7, 0.85, 2.6, null);
  // 4 highlights: fewer, hotter, thinner
  for (let i = 0; i < Math.ceil(nB * 0.4); i++) stamp(ltS, i + 50, 0.95, 0.95, 3.4, true);
  // sparks
  g.fillStyle = p.lt;
  const nK = Math.round(14 * Math.max(0.3, LOD));
  for (let k = 0; k < nK; k++) {
    const q = (t * 0.7 + hs(k + seed)) % 1, an = t * 6 + k * 1.9, r = rad(q) * 0.9;
    g.globalAlpha = e * Math.sin(q * Math.PI); g.beginPath(); g.arc(Math.cos(an) * r + sway(q), yAt(q) + Math.sin(an) * r * 0.16, 1.2 + hs(k) * 1.4, 0, TAU); g.fill();
  }
  // foot: a bright swell of dust where it meets the ground
  g.globalAlpha = e * 0.6; const fr = R * 1.9; g.drawImage(pf as CanvasImageSource, -fr / 2, -fr * 0.18, fr, fr * 0.36);
  orbitDebris(true);
  g.restore();
}
