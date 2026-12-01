/**
 * Own art for shots that used to share one look. Every Psychic and Fairy shot was the same pink eight-point star on three twisting ribbons;
 * now Psybeam is pulsing rainbow rings, Psycho Boost a spiked burst, Psyshock a ring of crystal shards, Psystrike an orb with orbits,
 * Hypnosis a spinning spiral, Dream Eater a drifting eye in mist, Draining Kiss a trail of hearts and Fairy Wind a stream of glints and petals.
 *
 * `drawVariantShot` draws at the origin, pointing along +x (the caller has already moved and turned the canvas); it returns false when the
 * move has no art of its own here, so the caller falls back to the usual look. R is the shot's size, t the clock, age its seconds since it left.
 */
type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const hs = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

function glow(g: G, x: number, y: number, r: number, inner: string, mid: string, a = 1) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, inner); gr.addColorStop(0.45, mid); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1;
}
function star4(g: G, x: number, y: number, r: number, rot: number) {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, rr = k % 2 ? r * 0.28 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath(); g.fill(); g.restore();
}
function heart(g: G, x: number, y: number, s: number, rot: number) {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
  g.moveTo(0, s * 0.45);
  g.bezierCurveTo(-s * 1.1, -s * 0.2, -s * 0.5, -s * 0.95, 0, -s * 0.38);
  g.bezierCurveTo(s * 0.5, -s * 0.95, s * 1.1, -s * 0.2, 0, s * 0.45);
  g.closePath(); g.fill(); g.restore();
}

export const VARIANT_SHOTS = new Set(["psybeam", "psychoboost", "psyshock", "psystrike", "hypnosis", "dreameater", "drainingkiss", "fairywind"]);

export function drawVariantShot(g: G, id: string, t: number, R: number, age: number): boolean {
  if (!VARIANT_SHOTS.has(id)) return false;
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  g.globalCompositeOperation = "lighter";
  const tm = t * 9;
  switch (id) {
    case "psybeam": {
      // rings that pulse out behind a bright head, their colour sliding through the rainbow
      for (let k = 0; k < 7; k++) {
        const q = ((tm * 0.18 - k * 0.14) % 1 + 1) % 1, x = -q * R * 4.6, rr = R * (0.45 + q * 0.7);
        g.strokeStyle = `hsla(${(tm * 40 + k * 55) % 360},95%,68%,${(1 - q) * 0.85})`;
        g.lineWidth = R * (0.22 - q * 0.12);
        g.beginPath(); g.ellipse(x, 0, rr * 0.32, rr, 0, 0, TAU); g.stroke();
      }
      glow(g, 0, 0, R * 1.5, "#ffffff", `hsla(${(tm * 40) % 360},95%,70%,0.6)`, 0.9);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(R * 0.1, 0, R * 0.42, 0, TAU); g.fill();
      break;
    }
    case "psychoboost": {
      // a hot spiked burst trailing jagged crackling lines
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = i % 2 ? "#ffd1f6" : "#ff5ad0"; g.lineWidth = R * 0.14; g.globalAlpha = 0.85;
        g.beginPath(); g.moveTo(-R * 0.4, 0);
        for (let k = 1; k <= 9; k++) g.lineTo(-R * 0.4 - k * R * 0.5, (hs(i * 17 + k + Math.floor(tm * 2.2)) - 0.5) * R * (0.5 + k * 0.1));
        g.stroke();
      }
      g.globalAlpha = 1;
      glow(g, 0, 0, R * 1.9, "#ffffff", "#ff3fc8", 0.85);
      g.save(); g.rotate(tm * 0.35); g.fillStyle = "#ffe6fb";
      g.beginPath();
      for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU, rr = k % 2 ? R * 0.5 : R * (1.25 + 0.2 * Math.sin(tm + k)); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.fill(); g.restore();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, R * 0.35, 0, TAU); g.fill();
      break;
    }
    case "psyshock": {
      // glassy crystal shards turning round a bright core, shedding small splinters
      for (let k = 0; k < 8; k++) {
        const q = (tm * 0.12 + k * 0.125) % 1;
        g.fillStyle = `rgba(255,170,240,${(1 - q) * 0.8})`;
        const sx = -q * R * 4, sy = (hs(k + 3) - 0.5) * R * 1.4 * q;
        g.save(); g.translate(sx, sy); g.rotate(tm + k); g.beginPath(); g.moveTo(0, -R * 0.2); g.lineTo(R * 0.12, 0); g.lineTo(0, R * 0.2); g.lineTo(-R * 0.12, 0); g.closePath(); g.fill(); g.restore();
      }
      glow(g, 0, 0, R * 1.5, "#fff0fb", "#ff7ad8", 0.7);
      for (let k = 0; k < 4; k++) {
        const a = tm * 0.7 + (k / 4) * TAU, d = R * 0.78;
        g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d * 0.9); g.rotate(a);
        g.fillStyle = k % 2 ? "rgba(255,235,252,0.95)" : "rgba(255,140,226,0.95)";
        g.beginPath(); g.moveTo(R * 0.55, 0); g.lineTo(0, -R * 0.2); g.lineTo(-R * 0.4, 0); g.lineTo(0, R * 0.2); g.closePath(); g.fill();
        g.restore();
      }
      g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, R * 0.3, 0, TAU); g.fill();
      break;
    }
    case "psystrike": {
      // a heavy orb with two tilted orbits turning round it, and ghost images left behind
      for (let k = 4; k >= 1; k--) glow(g, -k * R * 0.95, 0, R * (1.3 - k * 0.12), "#ffe0fa", "#c84ad8", 0.36 - k * 0.06);
      glow(g, 0, 0, R * 2.1, "#ffffff", "#d24ae0", 0.8);
      g.fillStyle = "#fff0fc"; g.beginPath(); g.arc(0, 0, R * 0.78, 0, TAU); g.fill();
      g.fillStyle = "#e46ae8"; g.beginPath(); g.arc(R * 0.1, 0, R * 0.55, 0, TAU); g.fill();
      for (let k = 0; k < 2; k++) {
        g.save(); g.rotate(tm * (k ? -0.5 : 0.5) + k * 1.1);
        g.strokeStyle = k ? "#ffd1f7" : "#fff"; g.lineWidth = R * 0.12;
        g.beginPath(); g.ellipse(0, 0, R * 1.5, R * 0.55, 0, 0, TAU); g.stroke();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(R * 1.5, 0, R * 0.17, 0, TAU); g.fill();
        g.restore();
      }
      break;
    }
    case "hypnosis": {
      // a spinning spiral disc, with slow waves rolling out behind it
      for (let k = 0; k < 4; k++) {
        const q = ((tm * 0.14 - k * 0.25) % 1 + 1) % 1;
        g.strokeStyle = `rgba(190,150,255,${(1 - q) * 0.7})`; g.lineWidth = R * 0.14;
        g.beginPath(); g.arc(-R * 0.6 - q * R * 3.4, 0, R * (0.7 + q * 0.5), -1.1, 1.1); g.stroke();
      }
      glow(g, 0, 0, R * 1.6, "#f4eaff", "#8a5ad8", 0.7);
      g.save(); g.rotate(-tm * 0.9);
      g.fillStyle = "rgba(30,10,70,0.75)"; g.beginPath(); g.arc(0, 0, R * 0.95, 0, TAU); g.fill();
      for (let c = 0; c < 2; c++) {
        g.strokeStyle = c ? "#c8a8ff" : "#ffffff"; g.lineWidth = R * 0.13; g.beginPath();
        for (let k = 0; k <= 36; k++) { const a = (k / 36) * TAU * 2.2 + c * Math.PI, rr = (k / 36) * R * 0.9; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (k === 0) g.moveTo(x, y); else g.lineTo(x, y); }
        g.stroke();
      }
      g.restore();
      break;
    }
    case "dreameater": {
      // a drifting eye in dark mist, wisps of dream trailing from it
      g.globalCompositeOperation = "source-over";
      for (let k = 0; k < 9; k++) {
        const q = (tm * 0.1 + k * 0.111) % 1;
        g.globalAlpha = (1 - q) * 0.5; g.fillStyle = k % 2 ? "#5a2a8a" : "#9a5ad0";
        g.beginPath(); g.arc(-q * R * 4.4, Math.sin(q * 7 + k) * R * 0.5, R * (0.5 + q * 0.5), 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      glow(g, 0, 0, R * 1.7, "#e6c8ff", "#6a2aa8", 0.75);
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#f8f0ff"; g.beginPath(); g.moveTo(-R * 1.1, 0); g.quadraticCurveTo(0, -R * 0.95, R * 1.1, 0); g.quadraticCurveTo(0, R * 0.95, -R * 1.1, 0); g.fill();
      const lk = Math.sin(t * 3.1) * 0.25;
      g.fillStyle = "#ff4ad0"; g.beginPath(); g.arc(R * (0.15 + lk), 0, R * 0.5, 0, TAU); g.fill();
      g.fillStyle = "#1a0830"; g.beginPath(); g.arc(R * (0.15 + lk), 0, R * 0.22, 0, TAU); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(R * (0.02 + lk), -R * 0.14, R * 0.09, 0, TAU); g.fill();
      break;
    }
    case "drainingkiss": {
      // a heart out front and a trail of smaller ones drifting off behind it
      for (let k = 0; k < 7; k++) {
        const q = (tm * 0.13 + k * 0.143) % 1;
        g.fillStyle = `rgba(255,${130 + k * 12},${190 + k * 6},${(1 - q) * 0.9})`;
        heart(g, -q * R * 4.2, Math.sin(q * 8 + k * 2) * R * 0.6, R * (0.42 - q * 0.22), Math.sin(q * 5 + k) * 0.5);
      }
      glow(g, 0, 0, R * 1.6, "#ffe0f0", "#ff5a9a", 0.75);
      g.fillStyle = "#ff4d94"; heart(g, 0, 0, R * 1.0 * (1 + 0.08 * Math.sin(tm * 1.6)), 0);
      g.fillStyle = "#ffc2dc"; heart(g, -R * 0.08, -R * 0.08, R * 0.5, 0);
      break;
    }
    case "fairywind": {
      // a flowing stream of glints and petals on a lazy sine
      for (let k = 0; k < 18; k++) {
        const q = (tm * 0.11 + k / 18) % 1, x = -q * R * 5, y = Math.sin(q * 10 - tm * 0.6 + k * 0.3) * R * (0.25 + q * 0.6);
        g.globalAlpha = (1 - q) * 0.95;
        if (k % 3 === 0) { g.fillStyle = "#ffffff"; star4(g, x, y, R * (0.34 - q * 0.2), tm * 0.2 + k); }
        else if (k % 3 === 1) { g.fillStyle = "#ffb8e6"; g.save(); g.translate(x, y); g.rotate(tm * 0.3 + k); g.beginPath(); g.ellipse(0, 0, R * 0.26, R * 0.12, 0, 0, TAU); g.fill(); g.restore(); }
        else { g.fillStyle = "#b8ffe6"; g.beginPath(); g.arc(x, y, R * 0.1, 0, TAU); g.fill(); }
      }
      g.globalAlpha = 1;
      glow(g, 0, 0, R * 1.3, "#ffffff", "#ff9be6", 0.7);
      g.fillStyle = "#fff"; star4(g, 0, 0, R * 0.7, tm * 0.4);
      break;
    }
  }
  // the first instant: a flash where it left
  if (age >= 0 && age < 0.12) { g.globalAlpha = 1 - age / 0.12; g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, R * (1.2 + age * 8), 0, TAU); g.fill(); }
  g.restore();
  return true;
}
