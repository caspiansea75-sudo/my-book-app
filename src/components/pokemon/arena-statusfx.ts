/**
 * Richer looks for the six conditions, laid over the old marks (the pixel-art marks stay; this adds a layer of atmosphere on top).
 *   burn     a heat glow on the floor, embers rising off the body and a shimmer of hot air
 *   poison   a toxic mist at the feet, wobbling bubbles rising, and drips running down the body
 *   paralyse crackling arcs round the body and a white flash every so often
 *   sleep    a dreamy blue bubble, drifting Zs that grow as they rise, and a crescent moon over the head
 *   freeze   frost on the ground, ice crystals pushing up round the feet and glints twinkling over the ice
 *   confuse  two rainbow spirals turning over the head
 * `drawStatusFancy` draws in world coordinates from the clock alone (no state); `statusBurst` is the one-off puff when a condition lands.
 */
type G = CanvasRenderingContext2D;
type P = { kind: string; x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; grow: number; color: string; rot?: number; vr?: number; x2?: number; y2?: number; seed?: number };
type F = { x: number; y: number; r: number; id: number; status: { brn: number; psn: number; par: number; frz: number; cnf: number; slp: number } };

const TAU = Math.PI * 2;
const hs = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pulse = (t: number, hz: number) => 0.5 + 0.5 * Math.sin(t * hz * TAU);

function floorGlow(g: G, x: number, y: number, rx: number, c0: string, c1: string, a: number) {
  g.save();
  g.translate(x, y); g.scale(1, 0.38);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, c0); gr.addColorStop(0.6, c1); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
  g.restore();
}

export function drawStatusFancy(g: G, f: F, t: number) {
  const st = f.status, r = f.r, x = f.x, y = f.y, top = y - r * 2.1, off = f.id * 1.7;
  if (!(st.brn > 0 || st.psn > 0 || st.par > 0 || st.frz > 0 || st.cnf > 0 || st.slp > 0)) return;
  g.save();
  g.lineCap = "round"; g.lineJoin = "round";
  if (st.brn > 0) {
    g.globalCompositeOperation = "lighter";
    floorGlow(g, x, y + r * 0.7, r * 1.6, "#ffd24d", "#ff5a1a", 0.45 + 0.15 * pulse(t, 2.2));
    for (let k = 0; k < 9; k++) {
      const ph = (t * (0.7 + hs(k + off) * 0.4) + hs(k * 3 + off)) % 1;
      const ex = x + Math.sin(k * 2.3 + off + ph * 4) * r * (0.55 + hs(k) * 0.4), ey = y + r * 0.3 - ph * r * 2.8;
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.95; g.fillStyle = k % 3 ? "#ffb04d" : "#ff5a1a";
      g.beginPath(); g.arc(ex, ey, 1.8 + hs(k + 9) * 2.2, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = "source-over";
    g.strokeStyle = "rgba(255,200,140,0.35)"; g.lineWidth = 2;
    for (let k = 0; k < 2; k++) {
      g.globalAlpha = 0.6; g.beginPath();
      for (let i = 0; i <= 10; i++) { const yy = y + r * 0.5 - (i / 10) * r * 2.2, xx = x + (k ? 1 : -1) * r * 0.95 + Math.sin(i * 0.9 + t * 7 + k * 2) * 4; if (i === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy); }
      g.stroke();
    }
  }
  if (st.psn > 0) {
    floorGlow(g, x, y + r * 0.7, r * 1.5, "#7fd04a", "#7a2fb8", 0.38 + 0.08 * pulse(t, 1.4));
    for (let k = 0; k < 7; k++) {
      const ph = (t * 0.55 + k / 7 + hs(k + off) * 0.2) % 1;
      const bx = x + Math.sin(ph * 7 + k * 1.9) * r * 0.5 + (hs(k) - 0.5) * r * 1.2, by = y + r * 0.5 - ph * r * 2.4, br = 2.5 + hs(k + 4) * 4 * (0.6 + ph * 0.6);
      g.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
      g.fillStyle = "rgba(170,90,220,0.4)"; g.strokeStyle = k % 2 ? "#d8a0ff" : "#b8f060"; g.lineWidth = 1.6;
      g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = "#fff"; g.globalAlpha *= 0.8; g.beginPath(); g.arc(bx - br * 0.3, by - br * 0.3, br * 0.22, 0, TAU); g.fill();
    }
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.9 + k / 3) % 1, dx = x + (k - 1) * r * 0.7, dy = y - r * 0.9 + ph * r * 1.7;
      g.globalAlpha = (1 - ph) * 0.9; g.fillStyle = "#9be07a";
      g.beginPath(); g.moveTo(dx, dy - 5); g.quadraticCurveTo(dx + 3.5, dy + 1, dx, dy + 4); g.quadraticCurveTo(dx - 3.5, dy + 1, dx, dy - 5); g.fill();
    }
    g.globalAlpha = 1;
  }
  if (st.par > 0) {
    g.globalCompositeOperation = "lighter";
    const sd = Math.floor(t * 18 + off);
    for (let a = 0; a < 3; a++) {
      g.strokeStyle = a % 2 ? "#ffffff" : "#ffe14d"; g.lineWidth = a % 2 ? 1.4 : 2.6; g.globalAlpha = 0.9;
      g.beginPath();
      const a0 = hs(sd * 3 + a) * TAU;
      for (let i = 0; i <= 8; i++) {
        const an = a0 + (i / 8) * 2.4, rr = r * (0.9 + (hs(sd * 11 + a * 7 + i) - 0.5) * 0.45);
        const px = x + Math.cos(an) * rr, py = y - r * 0.2 + Math.sin(an) * rr * 1.1;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
    const fl = (t * 1.1 + off) % 1;
    if (fl < 0.09) { g.globalAlpha = (1 - fl / 0.09) * 0.6; g.fillStyle = "#fff6b0"; g.beginPath(); g.ellipse(x, y - r * 0.2, r * 1.1, r * 1.3, 0, 0, TAU); g.fill(); }
    g.globalCompositeOperation = "source-over";
  }
  if (st.slp > 0) {
    const bob = Math.sin(t * 1.6 + off) * 2;
    g.globalAlpha = 0.3; g.fillStyle = "rgba(120,150,255,0.5)"; g.strokeStyle = "#bcd0ff"; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y - r * 0.1 + bob, r * 1.25, r * 1.4, 0, 0, TAU); g.fill();
    g.globalAlpha = 0.7; g.stroke();
    g.globalAlpha = 0.8; g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y - r * 0.1 + bob, r * 1.12, -2.3, -1.6); g.stroke();
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.45 + k / 3) % 1, zs = 5 + ph * 8 + k * 1.5, zx = x + r * 0.6 + ph * r * 0.9 + Math.sin(ph * 6) * 3, zy = top - ph * r * 1.5;
      g.save(); g.translate(zx, zy); g.rotate(-0.15);
      g.globalAlpha = Math.sin(ph * Math.PI); g.strokeStyle = "#e8eeff"; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-zs, -zs); g.lineTo(zs, -zs); g.lineTo(-zs, zs); g.lineTo(zs, zs); g.stroke();
      g.restore();
    }
    g.globalAlpha = 0.95; g.fillStyle = "#ffe9a0";
    const mx = x - r * 0.7, my = top - r * 0.35 + Math.sin(t * 1.2) * 2;
    g.beginPath(); g.arc(mx, my, 7, 0, TAU); g.fill();
    g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(mx + 3.5, my - 1.5, 6, 0, TAU); g.fill();
    g.globalCompositeOperation = "source-over";
  }
  if (st.frz > 0) {
    floorGlow(g, x, y + r * 0.75, r * 1.7, "#ffffff", "#8ee8ff", 0.55);
    g.globalAlpha = 0.9;
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + off, cx = x + Math.cos(a) * r * 1.15, cy = y + r * 0.7 + Math.sin(a) * r * 0.4, hgt = r * (0.5 + hs(k + off) * 0.55), w = r * 0.14;
      const gr = g.createLinearGradient(cx, cy, cx, cy - hgt); gr.addColorStop(0, "#5fb8e8"); gr.addColorStop(1, "#f4fdff");
      g.fillStyle = gr; g.strokeStyle = "#ffffff"; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(cx - w, cy); g.lineTo(cx - w * 0.3, cy - hgt * 0.8); g.lineTo(cx, cy - hgt); g.lineTo(cx + w * 0.4, cy - hgt * 0.7); g.lineTo(cx + w, cy); g.closePath(); g.fill(); g.stroke();
    }
    g.globalCompositeOperation = "lighter";
    for (let k = 0; k < 5; k++) {
      const tw = (t * 1.3 + k * 0.37 + off) % 1;
      if (tw > 0.35) continue;
      const gx = x + (hs(k + off) - 0.5) * r * 1.5, gy = y + (hs(k + 5) - 0.6) * r * 1.6, s = Math.sin((tw / 0.35) * Math.PI) * 7;
      g.globalAlpha = 0.95; g.strokeStyle = "#fff"; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(gx - s, gy); g.lineTo(gx + s, gy); g.moveTo(gx, gy - s); g.lineTo(gx, gy + s); g.stroke();
    }
    g.globalCompositeOperation = "source-over";
  }
  if (st.cnf > 0) {
    for (let w = 0; w < 2; w++) {
      const cx = x, cy = top - r * 0.2 - w * 4, dir = w ? -1 : 1;
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU * 1.5 * dir + t * 3.4 * dir, rr = (i / 22) * r * 0.85;
        g.globalAlpha = 0.25 + 0.75 * (i / 22);
        g.fillStyle = `hsl(${(i * 16 + t * 120 + w * 140) % 360},90%,68%)`;
        g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.32, 1.6 + (i / 22) * 1.6, 0, TAU); g.fill();
      }
    }
  }
  g.restore();
}

/** The puff when a condition lands. */
export function statusBurst(push: (p: P) => void, kind: string, x: number, y: number) {
  const at = (n: number, f: (i: number, a: number) => void) => { for (let i = 0; i < n; i++) f(i, (i / n) * TAU + rnd(-0.2, 0.2)); };
  switch (kind) {
    case "brn":
      at(14, (i, a) => push({ kind: i % 3 ? "spark" : "flame", x, y, vx: Math.cos(a) * rnd(60, 220), vy: Math.sin(a) * rnd(60, 220) - 90, g: -60, life: rnd(0.5, 0.9), max: 0.9, size: i % 3 ? 2.5 : 8, grow: 0, color: i % 2 ? "#ff8a2e" : "#ffd24d", seed: Math.floor(rnd(0, 99)) }));
      break;
    case "psn":
      at(10, (i, a) => push({ kind: "bubble", x, y, vx: Math.cos(a) * rnd(30, 120), vy: Math.sin(a) * rnd(30, 100) - 60, g: -20, life: rnd(0.6, 1), max: 1, size: rnd(3, 7), grow: 0, color: i % 2 ? "#d8a0ff" : "#b8f060" }));
      push({ kind: "gring", x, y: y + 8, vx: 0, vy: 0, g: 0, life: 0.6, max: 0.6, size: 6, grow: 150, color: "#9a4ad0" });
      break;
    case "par":
      at(7, (i, a) => push({ kind: "bolt", x, y, vx: 0, vy: 0, g: 0, life: 0.22, max: 0.22, size: 3, grow: 0, color: i % 2 ? "#fff" : "#ffe14d", x2: x + Math.cos(a) * rnd(50, 90), y2: y + Math.sin(a) * rnd(40, 70), seed: Math.floor(rnd(1, 99)) }));
      break;
    case "frz":
      at(12, (i, a) => push({ kind: i % 2 ? "shard" : "flake", x, y, vx: Math.cos(a) * rnd(80, 240), vy: Math.sin(a) * rnd(80, 200) - 40, g: 200, life: rnd(0.5, 0.9), max: 0.9, size: rnd(3, 6), grow: 0, color: i % 2 ? "#bff0ff" : "#ffffff", rot: rnd(0, 6), vr: rnd(-9, 9) }));
      break;
    case "slp":
      at(6, (i, a) => push({ kind: "star", x, y, vx: Math.cos(a) * rnd(20, 70), vy: -rnd(40, 110), g: 0, life: rnd(0.8, 1.2), max: 1.2, size: rnd(4, 7), grow: 0, color: i % 2 ? "#cfd8ff" : "#ffe9a0", rot: rnd(0, 3), vr: rnd(-4, 4) }));
      break;
    case "cnf":
      at(10, (i, a) => push({ kind: "star", x, y: y - 20, vx: Math.cos(a) * rnd(40, 120), vy: Math.sin(a) * rnd(20, 60), g: 0, life: rnd(0.6, 1), max: 1, size: rnd(4, 7), grow: 0, color: `hsl(${i * 36},90%,70%)`, rot: rnd(0, 3), vr: rnd(-8, 8) }));
      break;
  }
}
