/**
 * Fancy auras for the battle gimmicks, drawn every frame while one is active (from the clock alone, no state):
 *   Dynamax / Gigantamax  a ring of storm cloud round the feet, red (gold for G-Max) lightning striking down on the body, a rune circle on the floor
 *   Terastallize          crystal shards of the Tera type circling the body, prism rays fanning up from behind it and a hexagon halo on the floor
 *   Mega Evolution        two ribbons winding round the body like a double helix, counter-turning rune rings and a bright stone glinting over the chest
 *   Awakening             golden flames licking up round the feet in a ring of fire
 * The transformation itself (the morph) is untouched; this is what the Pokémon looks like afterwards.
 */
import { LOD } from "./arena-lod";
type G = CanvasRenderingContext2D;
type F = { id: number; x: number; y: number; r: number; dyna: number; gmax?: boolean; mega: number; awaken: number; tera?: { type: string } | null };

const TAU = Math.PI * 2;
const hs = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

function floorRing(g: G, x: number, y: number, r: number, t: number, col: string, ticks: number, dir: number, w = 2) {
  g.save();
  g.translate(x, y); g.scale(1, 0.38); g.rotate(t * 0.7 * dir);
  g.strokeStyle = col; g.lineWidth = w / 0.5;
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  for (let i = 0; i < ticks; i++) { const a = (i / ticks) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); g.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1); g.stroke(); }
  g.restore();
}

function jag(g: G, x0: number, y0: number, x1: number, y1: number, seed: number, amp: number) {
  g.beginPath(); g.moveTo(x0, y0);
  const n = 7;
  for (let i = 1; i < n; i++) { const k = i / n, ox = (hs(seed + i * 3.1) - 0.5) * amp, oy = (hs(seed + i * 5.3) - 0.5) * amp * 0.3; g.lineTo(x0 + (x1 - x0) * k + ox, y0 + (y1 - y0) * k + oy); }
  g.lineTo(x1, y1); g.stroke();
}

export function drawGimmickAura(g: G, f: F, t: number, typeColor: (ty: string) => string) {
  const x = f.x, y = f.y, r = f.r, off = f.id * 2.3;
  if (!(f.dyna > 0 || f.mega > 0 || f.awaken > 0 || f.tera)) return;
  g.save();
  g.lineCap = "round"; g.lineJoin = "round";
  g.globalCompositeOperation = "lighter";

  if (f.dyna > 0) {
    const gm = !!f.gmax, c1 = gm ? "#ffc84d" : "#ff3b5c", c2 = gm ? "#c870ff" : "#ff9aae";
    g.globalAlpha = 0.7; floorRing(g, x, y + r * 0.85, r * 2.1, t, c1, 14, 1, 2.4);
    g.globalAlpha = 0.45; floorRing(g, x, y + r * 0.85, r * 1.5, t, c2, 8, -1, 1.6);
    g.globalCompositeOperation = "source-over";
    for (let k = 0; k < (LOD > 0.6 ? 7 : 3); k++) {
      const a = (k / (LOD > 0.6 ? 7 : 3)) * TAU + t * 0.5 + off, px = x + Math.cos(a) * r * 1.55, py = y + r * 0.55 + Math.sin(a) * r * 0.5, pr = r * (0.55 + 0.12 * Math.sin(t * 2 + k));
      const gr = g.createRadialGradient(px, py, 0, px, py, pr);
      gr.addColorStop(0, gm ? "rgba(90,30,120,0.55)" : "rgba(70,10,40,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = "lighter";
    const tick = Math.floor(t * 6 + off);
    if (hs(tick) < 0.55) {
      const bx = x + (hs(tick + 3) - 0.5) * r * 1.8, ph = (t * 6 + off) % 1;
      g.globalAlpha = (1 - ph) * 0.95;
      g.strokeStyle = c2; g.lineWidth = 3.2; jag(g, bx, y - r * 3.4, x + (hs(tick + 9) - 0.5) * r * 0.5, y - r * 0.2, tick, r * 0.8);
      g.strokeStyle = "#fff"; g.lineWidth = 1.4; jag(g, bx, y - r * 3.4, x + (hs(tick + 9) - 0.5) * r * 0.5, y - r * 0.2, tick, r * 0.8);
    }
    g.globalAlpha = 0.6;
    for (let k = 0; k < 6; k++) {
      const ph = (t * 0.8 + k / 6 + hs(k + off)) % 1;
      g.fillStyle = k % 2 ? c1 : c2; g.globalAlpha = Math.sin(ph * Math.PI) * 0.8;
      g.beginPath(); g.arc(x + (hs(k + off) - 0.5) * r * 2.2, y + r * 0.5 - ph * r * 3, 2.4, 0, TAU); g.fill();
    }
  }

  if (f.tera) {
    const c = typeColor(f.tera.type);
    g.globalAlpha = 0.14; g.fillStyle = c;
    for (let k = 0; k < (LOD > 0.6 ? 5 : 0); k++) {
      const a = -Math.PI / 2 + (k - 2) * 0.32 + Math.sin(t * 0.8 + k) * 0.05;
      g.beginPath(); g.moveTo(x, y - r * 0.6); g.lineTo(x + Math.cos(a - 0.07) * r * 4.2, y - r * 0.6 + Math.sin(a - 0.07) * r * 4.2); g.lineTo(x + Math.cos(a + 0.07) * r * 4.2, y - r * 0.6 + Math.sin(a + 0.07) * r * 4.2); g.closePath(); g.fill();
    }
    g.globalAlpha = 0.55 + 0.2 * Math.sin(t * 3);
    g.save(); g.translate(x, y + r * 0.85); g.scale(1, 0.38); g.rotate(t * 0.4);
    g.strokeStyle = c; g.lineWidth = 3;
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU, rr = r * (1.9 - k * 0.5); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
    g.restore();
    g.globalCompositeOperation = "source-over";
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + t * 1.1 + off, d = r * 1.35, cx = x + Math.cos(a) * d, cy = y - r * 0.2 + Math.sin(a) * d * 0.45 + Math.sin(t * 2.4 + k) * 4;
      const front = Math.sin(a) > 0 ? 1 : 0.6;
      g.save(); g.translate(cx, cy); g.rotate(t * 1.5 + k);
      g.globalAlpha = 0.85 * front; g.fillStyle = c; g.strokeStyle = "#ffffff"; g.lineWidth = 1.4;
      const s = r * 0.26;
      g.beginPath(); g.moveTo(0, -s * 1.4); g.lineTo(s * 0.8, 0); g.lineTo(0, s * 1.4); g.lineTo(-s * 0.8, 0); g.closePath(); g.fill(); g.stroke();
      g.globalAlpha = 0.7 * front; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -s * 1.4); g.lineTo(s * 0.35, -s * 0.2); g.lineTo(0, 0); g.lineTo(-s * 0.35, -s * 0.2); g.closePath(); g.fill();
      g.restore();
    }
  }

  if (f.mega > 0) {
    g.globalAlpha = 0.65; floorRing(g, x, y + r * 0.85, r * 2.0, t, "#ff9be6", 12, 1, 2.2);
    g.globalAlpha = 0.6; floorRing(g, x, y + r * 0.85, r * 1.45, t, "#ffe08a", 8, -1, 1.8);
    for (let h = 0; h < 2; h++) {
      for (let i = 0; i < 16; i++) {
        const q = (i / 16 + t * 0.35) % 1, a = q * TAU * 2 + h * Math.PI + off, px = x + Math.cos(a) * r * 1.05, py = y + r * 0.7 - q * r * 2.9;
        g.globalAlpha = Math.sin(q * Math.PI) * (Math.sin(a) > 0 ? 0.95 : 0.5);
        g.fillStyle = h ? "#ffe08a" : "#ff9be6";
        g.beginPath(); g.arc(px, py, 1.6 + q * 2, 0, TAU); g.fill();
      }
    }
    const sx = x, sy = y - r * 0.15 + Math.sin(t * 2.2) * 3, sp = 0.6 + 0.4 * Math.sin(t * 4);
    g.globalAlpha = 0.9;
    const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r * 0.8);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.4, "#ff9be6"); gr.addColorStop(1, "rgba(255,155,230,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, r * 0.8 * (0.7 + 0.3 * sp), 0, TAU); g.fill();
    g.fillStyle = "#fff"; g.save(); g.translate(sx, sy); g.rotate(t * 1.4);
    g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, rr = k % 2 ? r * 0.14 : r * 0.5 * sp; k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore();
  }

  if (f.awaken > 0) {
    g.globalAlpha = 0.5; floorRing(g, x, y + r * 0.85, r * 1.9, t, "#ffd24a", 10, 1, 2);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + off, bx = x + Math.cos(a) * r * 1.35, by = y + r * 0.55 + Math.sin(a) * r * 0.5;
      const h = r * (0.9 + 0.5 * Math.sin(t * 9 + k * 2.1)), w = r * 0.22;
      const gr = g.createLinearGradient(bx, by, bx, by - h); gr.addColorStop(0, "rgba(255,120,20,0.95)"); gr.addColorStop(0.55, "rgba(255,200,60,0.8)"); gr.addColorStop(1, "rgba(255,255,200,0)");
      g.globalAlpha = 0.85; g.fillStyle = gr;
      g.beginPath(); g.moveTo(bx - w, by); g.quadraticCurveTo(bx - w * 0.8 + Math.sin(t * 7 + k) * 4, by - h * 0.55, bx + Math.sin(t * 5 + k) * 3, by - h); g.quadraticCurveTo(bx + w * 0.8, by - h * 0.5, bx + w, by); g.closePath(); g.fill();
    }
  }
  g.restore();
}
