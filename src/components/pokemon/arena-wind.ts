/**
 * Soft wind and sky art, built from blurred sprites only (no outlines):
 *  - windShot: a gust of streaking air, a bright soft core and blades of wind trailing and curling behind it
 *  - arrow rain (Thousand Arrows): a volley that falls from high in the sky, each arrow with a glowing streak, then sticks in the ground
 */
import { LOD } from "./arena-lod";
import { blade, puff, rgba } from "./arena-tornado";
type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const hs = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const draw = (g: G, s: CanvasImageSource, x: number, y: number, w: number, h: number) => g.drawImage(s, x, y, w, h);

/** A flying gust, drawn at (0,0) pointing along +x. R is the size, t the clock, ce/cb the core and body colours. */
export function windShot(g: G, R: number, t: number, id: number, ce: string, cb: string) {
  g.save();
  g.globalCompositeOperation = "lighter";
  const bd = blade(rgba(cb, 0.85), ce), pf = puff(rgba(cb, 0.7));
  const n = Math.round(7 * Math.max(0.5, LOD));
  for (let i = 0; i < n; i++) {
    const k = i / n, len = R * (3.4 - k * 1.6), off = k * R * 2.6 + R * 0.4;
    const wob = Math.sin(t * 9 + i * 1.7 + id) * R * (0.25 + k * 0.5);
    g.globalAlpha = (1 - k) * 0.85;
    g.save(); g.translate(-off, wob); g.rotate(Math.cos(t * 9 + i * 1.7 + id) * 0.35 * k);
    draw(g, bd, -len / 2, -R * 0.45, len, R * 0.9);
    g.restore();
  }
  g.globalAlpha = 0.9; draw(g, pf, -R * 0.9, -R * 0.9, R * 1.8, R * 1.8);
  g.globalAlpha = 1; draw(g, blade("#ffffff", ce), -R * 1.3, -R * 0.28, R * 2.6, R * 0.56);
  g.restore();
}

export const isArrowRain = (st: string) => st === "arrowrain";
type S = { x: number; y: number; r: number; t: number; life: number; seed: number };
const PAL = { dk: "#4a3418", md: "#d9a848", lt: "#fff0c0" };
const SKY = 420, FALL = 0.42;
const arrowAt = (s: S, i: number) => {
  const a = hs(i * 3.7 + s.seed) * TAU, d = s.r * 1.15 * Math.sqrt(hs(i * 5.3 + s.seed));
  const delay = 0.05 + hs(i * 2.1 + s.seed) * 0.75, ft = FALL + hs(i + 3) * 0.1;
  return { x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d * 0.7, delay, ft, slant: (hs(i * 9 + s.seed) - 0.5) * 70 };
};
const COUNT = () => Math.round(40 * Math.max(0.35, LOD));

/** Floor: a golden target glow that waits for the volley, a dust haze, and a soft scorch where each arrow lands. */
export function arrowFlat(g: G, s: S) {
  const u = Math.min(1, s.t / s.life), a = sm(0, 0.08, u) * (1 - sm(0.7, 1, u));
  if (a <= 0.01) return;
  g.save(); g.translate(s.x, s.y);
  const R = s.r * 1.35, gl = puff(rgba(PAL.md, 0.6)), dk = puff(rgba(PAL.dk, 0.7));
  g.globalAlpha = a * 0.55; draw(g, dk, -R, -R, R * 2, R * 2);
  g.globalCompositeOperation = "lighter"; g.globalAlpha = a * (0.45 + 0.15 * Math.sin(s.t * 14)); draw(g, gl, -R * 0.9, -R * 0.9, R * 1.8, R * 1.8);
  g.globalCompositeOperation = "source-over";
  const n = COUNT();
  for (let i = 0; i < n; i++) {
    const A = arrowAt(s, i), tl = s.t - A.delay - A.ft;
    if (tl < 0) continue;
    const k = Math.min(1, tl / 0.5), sz = 22 + 16 * k;
    g.globalAlpha = a * (1 - k * 0.6) * 0.7; draw(g, dk, A.x - s.x - sz / 2, A.y - s.y - sz / 2, sz, sz);
  }
  g.restore();
}

/** Upright: every arrow falling from high up with its glowing streak, then standing in the ground and fading, with a puff of dust. */
export function arrowItems(s: S, push: (x: number, y: number, dy: number, draw: (g: G) => void) => void) {
  const n = COUNT(), bd = blade(rgba(PAL.md, 0.9), PAL.lt), core = blade("#ffffff", PAL.lt), pf = puff(rgba(PAL.lt, 0.8)), dust = puff("rgba(200,170,120,0.55)");
  const fadeAll = 1 - sm(0.72, 1, Math.min(1, s.t / s.life));
  for (let i = 0; i < n; i++) {
    const A = arrowAt(s, i), tl = s.t - A.delay;
    if (tl < 0) continue;
    const k = tl / A.ft;
    if (k < 1) {
      const e = k * k, hz = (1 - e) * SKY, sx = -A.slant * (1 - e);
      push(A.x, A.y, 0.4, (g) => {
        g.save(); g.translate(A.x + sx, A.y - hz);
        const len = 150 + 30 * hs(i);
        g.globalCompositeOperation = "lighter"; g.globalAlpha = fadeAll * Math.min(1, k * 4);
        // the glowing streak runs back up the way the arrow came from; its head is at the origin
        g.save(); g.rotate(Math.atan2(-SKY, -A.slant));
        draw(g, bd, 0, -9, len, 18); draw(g, core, len * 0.05, -4, len * 0.6, 8);
        g.restore();
        draw(g, pf, -15, -15, 30, 30);
        g.restore();
      });
    } else {
      const st = tl - A.ft, f = 1 - sm(0.5, 1.1, st), tilt = (hs(i * 4) - 0.5) * 0.5;
      if (f <= 0.01) continue;
      push(A.x, A.y, 0.4, (g) => {
        g.save(); g.translate(A.x, A.y);
        // dust puff that swells and thins
        const dk = Math.min(1, st / 0.4), ds = 18 + 26 * dk;
        g.globalAlpha = fadeAll * (1 - dk) * 0.8; draw(g, dust, -ds / 2, -ds * 0.6, ds, ds * 0.8);
        // the arrow standing in the ground, glowing then dimming
        g.rotate(tilt); g.globalAlpha = fadeAll * f;
        g.globalCompositeOperation = "lighter";
        const L = 34; g.save(); g.rotate(-Math.PI / 2); draw(g, bd, 0, -7, L, 14); draw(g, core, L * 0.1, -3, L * 0.7, 6); g.restore();
        g.globalAlpha = fadeAll * f * (1 - Math.min(1, st / 0.5)); draw(g, pf, -10, -10, 20, 20);
        g.restore();
      });
    }
  }
}
