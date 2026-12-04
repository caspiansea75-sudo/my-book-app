/**
 * Area-move looks. Until now most area moves shared one blast (a coloured star, a ring and a disc) and differed only in colour.
 * Each look here is its own shape, picked by what the move is: sound rolls out as rings and notes, a punch flurry throws speed lines and
 * flashes, Precipice Blades pushes stone blades out of the floor, Bug Buzz is a swarm, X-Scissor crosses two slashes...
 *
 * Same two layers as arena-sigfx (which hands these out): `aoeFlat` is what lies on the floor, `aoeItems` is what stands up.
 * Everything is in world coordinates; each upright piece translates to its own foot first.
 */
import type { Sig } from "@/components/pokemon/arena-sigfx";
import { stackFlat, stackItems } from "./arena-stack";

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const hs = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const sm = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a || 1))); return k * k * (3 - 2 * k); };

export type AoeArch = "sound" | "fists" | "spikes" | "swarm" | "slash" | "sparkle" | "lava" | "spin" | "mud" | "bolt" | "curse" | "psy";
/** a: the shape; dk/md/lt: dark, middle and light colour; life: seconds; v: a variant of the shape. */
type Spec = { a: AoeArch; dk: string; md: string; lt: string; life: number; v?: string };

export const AOE: Record<string, Spec> = {
  // sound
  hypervoice: { a: "sound", dk: "#8a98b0", md: "#cfd8e8", lt: "#ffffff", life: 1.1 },
  boomburst: { a: "sound", dk: "#a85a2a", md: "#ffb04d", lt: "#fff3c8", life: 1.0, v: "jag" },
  relicsong: { a: "sound", dk: "#b8588a", md: "#ff9bd0", lt: "#fff0c0", life: 1.5, v: "note" },
  perishsong: { a: "sound", dk: "#2a1a4a", md: "#7a4ac8", lt: "#d8c8ff", life: 1.6, v: "skull" },
  sparklingaria: { a: "sound", dk: "#1c5fb0", md: "#5ab8ff", lt: "#e8fbff", life: 1.5, v: "bubble" },
  thousandwaves: { a: "sound", dk: "#8a6a38", md: "#d8b46a", lt: "#f6e6b8", life: 1.3, v: "wave" },
  // punches and kicks
  closecombat: { a: "fists", dk: "#8a1c10", md: "#ff5a3a", lt: "#ffe2c8", life: 0.9 },
  dynamicpunch: { a: "fists", dk: "#b04a08", md: "#ffa02e", lt: "#fff2b8", life: 0.8, v: "big" },
  forcepalm: { a: "fists", dk: "#2a6a9a", md: "#7ad0ff", lt: "#ffffff", life: 0.9, v: "palm" },
  // blades out of the floor
  precipiceblades: { a: "spikes", dk: "#4a3622", md: "#9a7a52", lt: "#e6d2a8", life: 1.4 },
  landswrath: { a: "spikes", dk: "#6a4a22", md: "#c8964a", lt: "#f2dca0", life: 1.5, v: "pillar" },
  earthpower: { a: "spikes", dk: "#3a5a1a", md: "#7aa83a", lt: "#d8f08a", life: 1.3, v: "pillar" },
  iciclecrash: { a: "spikes", dk: "#3a78b8", md: "#9ad8ff", lt: "#ffffff", life: 1.3, v: "ice" },
  bulldoze: { a: "spikes", dk: "#5a4426", md: "#a8885a", lt: "#e0cca0", life: 1.1, v: "low" },
  // the rest, each its own
  bugbuzz: { a: "swarm", dk: "#4a6a10", md: "#a8d83a", lt: "#f4ffa8", life: 1.5 },
  xscissor: { a: "slash", dk: "#2a8a3a", md: "#6dff7a", lt: "#f0fff0", life: 0.8 },
  dazzlinggleam: { a: "sparkle", dk: "#c04a9a", md: "#ff9be6", lt: "#ffffff", life: 1.2 },
  mindblown: { a: "sparkle", dk: "#c8360d", md: "#ff8a2a", lt: "#fff3b0", life: 1.1, v: "sun" },
  lavaplume: { a: "lava", dk: "#5a1004", md: "#ff5a1a", lt: "#ffd24d", life: 1.5 },
  rapidspin: { a: "spin", dk: "#6a7480", md: "#cfd6e0", lt: "#ffffff", life: 0.9 },
  tailwhip: { a: "spin", dk: "#8a7a62", md: "#e6d6b0", lt: "#ffffff", life: 0.7, v: "thin" },
  outrage: { a: "spin", dk: "#4a1a8a", md: "#c85aff", lt: "#ffb04d", life: 1.1, v: "fire" },
  sandsearstorm: { a: "spin", dk: "#7a5a2c", md: "#d8b062", lt: "#f6e2b0", life: 1.3, v: "sand" },
  muddywater: { a: "mud", dk: "#4a3622", md: "#8a6a42", lt: "#cfb184", life: 1.3 },
  steameruption: { a: "mud", dk: "#9aa8b8", md: "#e6eef6", lt: "#ffffff", life: 1.4, v: "steam" },
  inkzone: { a: "mud", dk: "#10122a", md: "#2a2a5a", lt: "#6a6ad0", life: 1.4, v: "ink" },
  thunder: { a: "bolt", dk: "#a8860a", md: "#ffe14d", lt: "#ffffff", life: 0.8 },
  ruination: { a: "curse", dk: "#1a0a24", md: "#8a2a6a", lt: "#ff7ad0", life: 1.6 },
  expandingforce: { a: "psy", dk: "#a8388a", md: "#ff7ad8", lt: "#ffe0f8", life: 1.3 },
};

export const aoeStyle = (id: string) => `aoe:${id}`;
export const isAoe = (st: string) => st.startsWith("aoe:");
const specOf = (s: Sig): Spec => AOE[s.style.slice(4)] ?? AOE.hypervoice!;
export const aoeLife = (st: string) => AOE[st.slice(4)]?.life ?? 1.2;

/* ---- outlines: the rings, discs and pulses cycle through these instead of always being a circle ---- */
type Shape = "circle" | "hex" | "diamond" | "star" | "tri" | "oct" | "square" | "cross" | "wavy" | "pent";
const ARCH_SHAPES: Record<AoeArch, Shape[]> = {
  sound: ["circle", "wavy", "hex", "diamond", "oct"],
  fists: ["star", "diamond", "square", "tri", "cross"],
  spikes: ["tri", "hex", "star", "square", "pent"],
  swarm: ["hex", "oct", "wavy", "pent"],
  slash: ["diamond", "cross", "square"],
  sparkle: ["star", "diamond", "cross", "pent", "wavy"],
  lava: ["wavy", "oct", "star", "pent"],
  spin: ["oct", "tri", "hex", "square"],
  mud: ["wavy", "circle", "oct", "pent"],
  bolt: ["star", "tri", "cross", "diamond"],
  curse: ["hex", "star", "tri", "pent", "oct"],
  psy: ["hex", "diamond", "oct", "star", "cross"],
};
/** which outline the i-th ring of this cast uses: a different starting shape each cast, then round the list */
function shapeFor(s: Sig, i: number): Shape {
  const l = ARCH_SHAPES[specOf(s).a];
  return l[(Math.floor(hs(s.seed * 1.7) * l.length) + i) % l.length]!;
}
/** Adds a closed outline of radius r, turned by rot, to the current path. */
function shapePath(g: G, kind: Shape, r: number, rot: number) {
  const poly = (n: number, inner = 1, off = 0) => {
    const m = inner === 1 ? n : n * 2;
    for (let i = 0; i < m; i++) {
      const a = rot + off + (i / m) * TAU, rr = inner !== 1 && i % 2 ? r * inner : r;
      if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
  };
  switch (kind) {
    case "hex": poly(6); break;
    case "pent": poly(5); break;
    case "oct": poly(8); break;
    case "tri": poly(3, 1, -Math.PI / 2); break;
    case "square": poly(4, 1, Math.PI / 4); break;
    case "diamond": poly(4); break;
    case "star": poly(6, 0.55); break;
    case "cross": poly(4, 0.36); break;
    case "wavy": {
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU, rr = r * (1 + Math.sin(a * 6 + rot * 3) * 0.07); if (i === 0) g.moveTo(Math.cos(a + rot) * rr, Math.sin(a + rot) * rr); else g.lineTo(Math.cos(a + rot) * rr, Math.sin(a + rot) * rr); }
      g.closePath();
      break;
    }
    default: g.moveTo(r, 0); g.arc(0, 0, r, 0, TAU);
  }
}

const env = (u: number) => sm(0, 0.18, u) * (1 - sm(0.68, 1, u));

/* ------------------------------------------------------------------ flat layer */

export function aoeFlat(g: G, s: Sig) {
  aoeFlat0(g, s);
  stackFlat(g, s, specOf(s));
}
function aoeFlat0(g: G, s: Sig) {
  const p = specOf(s);
  const u = Math.min(1, s.t / s.life);
  const fade = sm(0, 0.08, u) * (1 - sm(0.62, 1, u));
  if (fade <= 0.01) return;
  const R = s.r;
  g.save();
  g.translate(s.x, s.y);
  g.lineCap = "round";
  g.lineJoin = "round";
  // a soft stain on the floor under every look
  {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R * (0.5 + 0.5 * sm(0, 0.3, u)));
    gr.addColorStop(0, p.md);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = fade * 0.3;
    g.fillStyle = gr;
    g.beginPath();
    shapePath(g, shapeFor(s, 0), R * 1.05, s.t * 0.25);
    g.fill();
  }
  switch (p.a) {
    case "sound": {
      // rings that follow each other outward; a jagged shock, a rippling sand wave...
      for (let k = 0; k < 4; k++) {
        const q = u * 1.25 - k * 0.14;
        if (q <= 0 || q >= 1) continue;
        const rr = R * (0.15 + 0.95 * q);
        g.globalAlpha = (1 - q) * 0.85 * fade;
        g.strokeStyle = k % 2 ? p.md : p.lt;
        g.lineWidth = (p.v === "jag" ? 7 : 5) - k * 0.9;
        g.beginPath();
        if (p.v === "jag" || p.v === "wave") {
          const n = p.v === "jag" ? 26 : 40;
          for (let i = 0; i <= n; i++) {
            const a = (i / n) * TAU;
            const wob = p.v === "jag" ? (i % 2 ? 1 : 0.8) * (1 + hs(i + k) * 0.12) : 1 + Math.sin(a * 6 + s.t * 9 + k) * 0.06;
            const x = Math.cos(a) * rr * wob, y = Math.sin(a) * rr * wob;
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
        } else shapePath(g, shapeFor(s, k), rr, (k % 2 ? -1 : 1) * (0.3 + k * 0.45 + s.t * 0.5));
        g.stroke();
      }
      break;
    }
    case "fists": {
      // speed lines thrown out of the middle, and a flurry of small flashes where the blows land
      const n = p.v === "palm" ? 5 : 18;
      g.strokeStyle = p.lt;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + hs(s.seed + i) * 0.2;
        const r0 = R * (0.12 + 0.35 * sm(0, 0.5, u)), r1 = R * (0.35 + 0.7 * sm(0, 0.32, u));
        g.globalAlpha = fade * (0.55 + hs(i) * 0.4);
        g.lineWidth = p.v === "palm" ? 9 : 2 + hs(i + 3) * 3;
        g.beginPath();
        g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        g.stroke();
      }
      g.strokeStyle = p.md;
      g.globalAlpha = fade * 0.9;
      g.lineWidth = 6 * (1 - u) + 1;
      g.beginPath();
      shapePath(g, shapeFor(s, 1), R * (0.2 + 0.85 * sm(0, 0.35, u)), s.t * 1.2);
      g.stroke();
      const flashes = p.v === "big" ? 2 : p.v === "palm" ? 1 : 7;
      for (let i = 0; i < flashes; i++) {
        const t0 = i * 0.09, q = (u * s.life - t0) / 0.22;
        if (q < 0 || q > 1) continue;
        const a = hs(s.seed + i * 5) * TAU, d = (p.v === "big" || p.v === "palm" ? 0 : 0.35 + hs(i + 9) * 0.5) * R;
        const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.8, sz = (p.v === "big" ? 46 : 20 + hs(i) * 10) * (0.5 + q);
        g.globalAlpha = (1 - q) * fade * 1.3;
        g.strokeStyle = p.lt;
        g.lineWidth = 3;
        for (let k = 0; k < 8; k++) { const aa = (k / 8) * TAU; g.beginPath(); g.moveTo(x + Math.cos(aa) * sz * 0.3, y + Math.sin(aa) * sz * 0.3); g.lineTo(x + Math.cos(aa) * sz * (k % 2 ? 0.7 : 1), y + Math.sin(aa) * sz * (k % 2 ? 0.7 : 1)); g.stroke(); }
        g.fillStyle = "#fff";
        g.beginPath(); g.arc(x, y, sz * 0.22, 0, TAU); g.fill();
      }
      break;
    }
    case "spikes": {
      // cracks in the floor and a ring of dust
      g.strokeStyle = p.dk;
      g.lineWidth = 2.4;
      const cr = R * sm(0, 0.3, u);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + hs(s.seed + i) * 0.4;
        g.globalAlpha = fade * 0.8;
        g.beginPath();
        g.moveTo(0, 0);
        let x = 0, y = 0;
        for (let k = 1; k <= 4; k++) { x = Math.cos(a + (hs(i * 7 + k) - 0.5) * 0.5) * cr * (k / 4); y = Math.sin(a + (hs(i * 7 + k) - 0.5) * 0.5) * cr * (k / 4) * 0.85; g.lineTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = p.lt;
      g.globalAlpha = fade * 0.5;
      g.lineWidth = 3;
      g.setLineDash([R * 0.18, R * 0.12]);
      g.beginPath();
      shapePath(g, shapeFor(s, 2), R * (0.4 + 0.6 * sm(0, 0.4, u)), 0.4 - s.t * 0.4);
      g.stroke();
      g.setLineDash([]);
      break;
    }
    case "swarm": {
      // a hive-comb ring turning slowly
      g.strokeStyle = p.md;
      g.lineWidth = 3;
      for (let k = 0; k < 2; k++) {
        g.globalAlpha = fade * (0.7 - k * 0.3);
        g.beginPath();
        shapePath(g, shapeFor(s, k), R * (0.55 + k * 0.38) * (0.8 + 0.2 * sm(0, 0.3, u)), s.t * (k ? -1.4 : 1.1));
        g.stroke();
      }
      break;
    }
    case "slash": {
      // two crescent slashes that cross in an X
      for (let k = 0; k < 2; k++) {
        const q = sm(0, 0.22, u - k * 0.1);
        if (q <= 0) continue;
        const dir = k ? 1 : -1, L = R * 1.05 * q;
        g.save();
        g.rotate(dir * 0.62);
        g.globalAlpha = fade * (1 - sm(0.5, 1, u));
        const gr = g.createLinearGradient(-L, 0, L, 0);
        gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.5, p.lt); gr.addColorStop(1, p.md);
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(-L, 0);
        g.quadraticCurveTo(0, -R * 0.2 * q, L, 0);
        g.quadraticCurveTo(0, -R * 0.05 * q, -L, 0);
        g.fill();
        g.strokeStyle = p.lt; g.lineWidth = 2;
        g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -R * 0.2 * q, L, 0); g.stroke();
        g.restore();
      }
      break;
    }
    case "sparkle": {
      // long rays turning round the middle
      const sun = p.v === "sun";
      const n = sun ? 14 : 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + s.t * (sun ? 0.5 : 1.2);
        const L = R * (0.35 + 0.8 * sm(0, 0.35, u)) * (i % 2 ? 0.7 : 1);
        g.globalAlpha = fade * 0.7;
        g.fillStyle = i % 2 ? p.md : p.lt;
        g.beginPath();
        g.moveTo(Math.cos(a - 0.07) * 6, Math.sin(a - 0.07) * 6);
        g.lineTo(Math.cos(a) * L, Math.sin(a) * L);
        g.lineTo(Math.cos(a + 0.07) * 6, Math.sin(a + 0.07) * 6);
        g.fill();
      }
      g.globalAlpha = fade * 0.8 * (1 - u);
      g.fillStyle = p.lt;
      g.beginPath();
      shapePath(g, sun ? "star" : "diamond", R * (sun ? 0.3 : 0.18) * (1 + sm(0, 0.2, u)), s.t * 1.5);
      g.fill();
      break;
    }
    case "lava": {
      // glowing pools of lava and a ring of fire cracks
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 6; i++) {
        const a = hs(s.seed + i) * TAU, d = R * (0.2 + 0.6 * hs(i + 4));
        const rr = R * (0.18 + 0.12 * hs(i + 8)) * sm(0, 0.25, u) * (0.9 + 0.1 * Math.sin(s.t * 6 + i));
        const gr = g.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d * 0.8, 0, Math.cos(a) * d, Math.sin(a) * d * 0.8, rr);
        gr.addColorStop(0, p.lt); gr.addColorStop(0.5, p.md); gr.addColorStop(1, "rgba(255,90,26,0)");
        g.globalAlpha = fade * 0.9;
        g.fillStyle = gr;
        g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d * 0.8, rr, 0, TAU); g.fill();
      }
      break;
    }
    case "spin": {
      // blades of air (or fire, or sand) sweeping round the caster
      const arcs = p.v === "thin" ? 2 : 3;
      for (let k = 0; k < arcs; k++) {
        const a0 = s.t * (p.v === "thin" ? 12 : 9) + (k / arcs) * TAU;
        const rr = R * (0.45 + 0.5 * sm(0, 0.3, u));
        for (let j = 0; j < 5; j++) {
          g.globalAlpha = fade * (0.8 - j * 0.15);
          g.strokeStyle = j ? p.md : p.lt;
          g.lineWidth = (p.v === "thin" ? 4 : 8) - j;
          g.beginPath();
          g.arc(0, 0, rr * (1 - j * 0.04), a0 - j * 0.22, a0 - j * 0.22 + 0.9);
          g.stroke();
        }
      }
      break;
    }
    case "mud": {
      // a wide splash and bubbles popping on it
      g.fillStyle = p.md;
      g.globalAlpha = fade * 0.45;
      g.beginPath();
      shapePath(g, shapeFor(s, 3), R * (0.3 + 0.75 * sm(0, 0.3, u)), 0.2 + s.t * 0.3);
      g.fill();
      g.strokeStyle = p.lt;
      g.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const a = hs(s.seed + i) * TAU, d = R * 0.85 * Math.sqrt(hs(i + 5));
        const q = ((s.t * 1.4 + hs(i + 2)) % 1);
        g.globalAlpha = fade * (1 - q) * 0.9;
        g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d * 0.8, 3 + q * 9, 0, TAU); g.stroke();
      }
      break;
    }
    case "bolt": {
      // forked lightning running along the floor from the middle
      const flick = Math.sin(s.t * 70) > -0.3 ? 1 : 0.4;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + hs(s.seed + i) * 0.3;
        g.strokeStyle = i % 2 ? p.md : p.lt;
        g.globalAlpha = fade * flick;
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(0, 0);
        const L = R * (0.4 + 0.65 * sm(0, 0.25, u));
        for (let k = 1; k <= 6; k++) { const d = (k / 6) * L, off = (hs(i * 11 + k + Math.floor(s.t * 24)) - 0.5) * 22; g.lineTo(Math.cos(a) * d - Math.sin(a) * off, Math.sin(a) * d + Math.cos(a) * off); }
        g.stroke();
      }
      g.globalAlpha = fade * (1 - u);
      g.fillStyle = p.lt;
      g.beginPath(); shapePath(g, "star", R * 0.28, s.t * 3); g.fill();
      break;
    }
    case "curse": {
      // a dark sigil turning on the floor
      g.fillStyle = p.dk;
      g.globalAlpha = fade * 0.5;
      g.beginPath(); shapePath(g, shapeFor(s, 4), R * 0.95 * sm(0, 0.25, u), s.t * 0.3); g.fill();
      g.strokeStyle = p.lt;
      g.lineWidth = 2.5;
      for (let k = 0; k < 2; k++) {
        g.globalAlpha = fade * 0.8;
        g.beginPath(); shapePath(g, shapeFor(s, 5 + k), R * (0.95 - k * 0.22) * sm(0, 0.25, u), (k ? -1 : 1) * s.t * 0.7); g.stroke();
      }
      g.strokeStyle = p.md;
      g.lineWidth = 3;
      for (let t = 0; t < 2; t++) {
        g.beginPath();
        for (let i = 0; i <= 3; i++) { const a = (i / 3) * TAU + t * Math.PI / 3 + s.t * (t ? 0.9 : -0.9); const x = Math.cos(a) * R * 0.7 * sm(0, 0.25, u), y = Math.sin(a) * R * 0.7 * sm(0, 0.25, u); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
        g.stroke();
      }
      break;
    }
    case "psy": {
      // hexagon pulses spreading outward
      for (let k = 0; k < 3; k++) {
        const q = (u * 1.3 - k * 0.2);
        if (q <= 0 || q >= 1) continue;
        g.globalAlpha = (1 - q) * fade;
        g.strokeStyle = k % 2 ? p.md : p.lt;
        g.lineWidth = 4;
        g.beginPath();
        shapePath(g, shapeFor(s, k), R * (0.2 + 0.9 * q), s.t * 0.8 + k);
        g.stroke();
      }
      break;
    }
  }
  g.restore();
}

/* ------------------------------------------------------------------ upright layer */

export function aoeItems(s: Sig, push: (x: number, y: number, dy: number, draw: (g: G) => void) => void) {
  aoeItems0(s, push);
  stackItems(s, specOf(s), push);
}
function aoeItems0(s: Sig, push: (x: number, y: number, dy: number, draw: (g: G) => void) => void) {
  const p = specOf(s);
  const u = Math.min(1, s.t / s.life);
  const e = env(u);
  if (e <= 0.02) return;
  const R = s.r;
  const at = (n: number, f: (i: number, a: number, d: number) => void) => { for (let i = 0; i < n; i++) f(i, hs(s.seed + i * 3.3) * TAU, R * (0.25 + 0.7 * Math.sqrt(hs(s.seed + i * 5.9)))); };
  switch (p.a) {
    case "sound": {
      if (!p.v || p.v === "jag" || p.v === "wave") return;
      at(9, (i, a, d) => {
        const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d * 0.8;
        const q = (u * 1.3 + hs(i + 1)) % 1, h = 6 + q * 48;
        push(x, y, 0, (g) => {
          g.save(); g.translate(x, y - h);
          g.globalAlpha = e * (1 - q * 0.6);
          if (p.v === "note") {
            g.fillStyle = i % 2 ? p.lt : p.md; g.strokeStyle = g.fillStyle; g.lineWidth = 2.4;
            g.beginPath(); g.ellipse(0, 0, 5.5, 4, -0.4, 0, TAU); g.fill();
            g.beginPath(); g.moveTo(5, -1); g.lineTo(5, -17); g.quadraticCurveTo(12, -14, 10, -8); g.stroke();
          } else if (p.v === "bubble") {
            g.strokeStyle = p.lt; g.fillStyle = "rgba(160,220,255,0.25)"; g.lineWidth = 2;
            g.beginPath(); g.arc(0, 0, 4 + hs(i) * 6, 0, TAU); g.fill(); g.stroke();
          } else {
            g.fillStyle = p.lt;
            g.beginPath(); g.arc(0, -2, 7, 0, TAU); g.fill(); g.fillRect(-4, 2, 8, 6);
            g.fillStyle = p.dk; g.beginPath(); g.arc(-2.6, -2, 1.9, 0, TAU); g.arc(2.6, -2, 1.9, 0, TAU); g.fill();
          }
          g.restore();
        });
      });
      return;
    }
    case "spikes": {
      // debris: chunks thrown up out of the floor, tumbling through the air and landing as rubble
      const n = p.v === "low" ? 14 : 24;
      for (let i = 0; i < n; i++) {
        const a = hs(s.seed + i * 2.3) * TAU, d = R * (0.12 + 0.85 * Math.sqrt(hs(s.seed + i * 4.1)));
        const t0 = 0.02 + hs(i + 7) * 0.2, q = (u - t0) / (0.34 + hs(i + 2) * 0.12);
        if (q <= 0) continue;
        const air = q < 1;
        const peak = (p.v === "low" ? 28 : 52 + hs(i + 5) * 40) * (R / 110 + 0.4);
        const h = air ? 4 * peak * q * (1 - q) : 0;
        const x = s.x + Math.cos(a) * d * (air ? 0.4 + 0.6 * q : 1), y = s.y + Math.sin(a) * d * 0.85 * (air ? 0.4 + 0.6 * q : 1);
        const sz = 3.5 + hs(i + 3) * 6.5, rot = (air ? q : 1) * (3 + hs(i) * 6) * (i % 2 ? 1 : -1) + i;
        const fade = air ? 1 : 1 - sm(0.55, 0.95, u);
        if (fade <= 0.02) continue;
        push(x, y, 0, (g) => {
          g.save(); g.translate(x, y - h); g.rotate(rot); g.globalAlpha = Math.min(1, e * 1.5) * fade;
          g.fillStyle = i % 3 ? p.md : p.dk; g.strokeStyle = p.dk; g.lineWidth = 1.3;
          g.beginPath();
          if (p.v === "ice") { g.moveTo(0, -sz * 1.5); g.lineTo(sz * 0.7, sz * 0.5); g.lineTo(-sz * 0.7, sz * 0.7); }
          else { const k = 5 + (i % 2); for (let m = 0; m < k; m++) { const aa = (m / k) * TAU, rr = sz * (0.65 + hs(i * 9 + m) * 0.5); g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } }
          g.closePath(); g.fill(); g.stroke();
          g.fillStyle = p.lt; g.globalAlpha *= 0.6;
          g.beginPath(); g.moveTo(-sz * 0.3, -sz * 0.4); g.lineTo(sz * 0.25, -sz * 0.5); g.lineTo(0, 0); g.closePath(); g.fill();
          g.restore();
        });
        // a puff of dust where each chunk leaves the floor
        if (q < 0.5 && p.v !== "ice") {
          const px = s.x + Math.cos(a) * d, py = s.y + Math.sin(a) * d * 0.85;
          push(px, py, -0.1, (g) => { g.save(); g.translate(px, py - 3); g.globalAlpha = (1 - q * 2) * 0.45 * e; g.fillStyle = p.lt; g.beginPath(); g.arc(0, 0, 6 + q * 18, 0, TAU); g.fill(); g.restore(); });
        }
      }
      return;
    }
    case "swarm": {
      at(16, (i) => {
        const a = hs(i + s.seed) * TAU + s.t * (2.4 + hs(i) * 1.2), d = R * (0.35 + 0.6 * hs(i + 4)) * (0.7 + 0.3 * sm(0, 0.3, u));
        const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d * 0.8, h = 12 + hs(i + 2) * 30 + Math.sin(s.t * 9 + i) * 4;
        push(x, y, 0, (g) => {
          g.save(); g.translate(x, y - h); g.globalAlpha = e;
          const fl = Math.sin(s.t * 60 + i * 2) * 3;
          g.fillStyle = "rgba(255,255,255,0.7)";
          g.beginPath(); g.ellipse(-3, -2 - fl * 0.3, 5, 2.4, -0.4, 0, TAU); g.ellipse(3, -2 + fl * 0.3, 5, 2.4, 0.4, 0, TAU); g.fill();
          g.fillStyle = i % 3 ? p.md : p.lt; g.beginPath(); g.ellipse(0, 0, 4, 2.8, 0, 0, TAU); g.fill();
          g.fillStyle = p.dk; g.fillRect(-1, -2.5, 2, 5);
          g.restore();
        });
      });
      return;
    }
    case "sparkle": {
      at(p.v === "sun" ? 10 : 12, (i, a, d) => {
        const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d * 0.8, q = (u * 1.2 + hs(i)) % 1, h = 8 + q * 40;
        const tw = Math.sin(q * Math.PI);
        push(x, y, 0, (g) => {
          g.save(); g.translate(x, y - h); g.globalAlpha = e * tw; g.rotate(s.t * 2 + i);
          const L = (5 + hs(i + 3) * 8) * (0.5 + tw);
          g.fillStyle = i % 2 ? p.lt : p.md;
          g.beginPath();
          for (let k = 0; k < 8; k++) { const aa = (k / 8) * TAU, rr = k % 2 ? L * 0.28 : L; g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
          g.closePath(); g.fill();
          g.restore();
        });
      });
      return;
    }
    case "lava": {
      at(10, (i, a, d) => {
        const q = (u * 1.4 + hs(i + 2) * 0.7) % 1;
        if (q > 0.98) return;
        const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d * 0.8, h = Math.sin(q * Math.PI) * (50 + hs(i) * 50);
        push(x, y, 0, (g) => {
          g.save(); g.translate(x, y - h); g.globalAlpha = e;
          const r0 = 4 + hs(i + 1) * 5;
          g.fillStyle = p.md; g.beginPath(); g.arc(0, 0, r0, 0, TAU); g.fill();
          g.fillStyle = p.lt; g.beginPath(); g.arc(-r0 * 0.2, -r0 * 0.2, r0 * 0.5, 0, TAU); g.fill();
          g.strokeStyle = p.dk; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, r0, 0, TAU); g.stroke();
          g.restore();
        });
      });
      return;
    }
    case "mud": {
      at(8, (i, a, d) => {
        const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d * 0.8;
        const q = sm(0.03 + hs(i) * 0.15, 0.3 + hs(i) * 0.15, u) * (1 - sm(0.55, 0.9, u));
        if (q <= 0.02) return;
        push(x, y, 0, (g) => {
          g.save(); g.translate(x, y);
          const w = 16 + hs(i + 1) * 12, h = (p.v === "steam" ? 44 : 26) * q;
          if (p.v === "steam") {
            g.globalAlpha = e * 0.55; g.fillStyle = p.md;
            for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(Math.sin(s.t * 3 + i + k) * 5, -h * (0.3 + k * 0.35), w * (0.35 + k * 0.12), 0, TAU); g.fill(); }
          } else {
            const gr = g.createLinearGradient(0, 0, 0, -h); gr.addColorStop(0, p.dk); gr.addColorStop(1, p.md);
            g.globalAlpha = e; g.fillStyle = gr; g.beginPath(); g.moveTo(-w, 2); g.quadraticCurveTo(-w * 0.5, -h * 1.3, 0, -h); g.quadraticCurveTo(w * 0.6, -h * 1.1, w, 2); g.fill();
            g.fillStyle = p.lt; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc((hs(i + k) - 0.5) * w * 1.6, -h - 6 - k * 5 * q, 2.2, 0, TAU); g.fill(); }
          }
          g.restore();
        });
      });
      return;
    }
    case "curse": {
      at(8, (i, a, d) => {
        const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d * 0.8, q = (u * 1.1 + hs(i)) % 1, h = q * 70;
        push(x, y, 0, (g) => {
          g.save(); g.translate(x + Math.sin(q * 9 + i) * 5, y - h); g.globalAlpha = e * (1 - q);
          g.fillStyle = i % 2 ? p.md : p.lt;
          g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(6, 0, 0, 5); g.quadraticCurveTo(-6, 0, 0, -9); g.fill();
          g.restore();
        });
      });
      return;
    }
    case "psy": {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + s.t * 1.8, d = R * 0.55 * sm(0, 0.3, u);
        const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d * 0.8;
        push(x, y, 0, (g) => {
          g.save(); g.translate(x, y - 22 - Math.sin(s.t * 5 + i) * 6); g.globalAlpha = e;
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, 10); gr.addColorStop(0, p.lt); gr.addColorStop(0.5, p.md); gr.addColorStop(1, "rgba(255,120,220,0)");
          g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill();
          g.restore();
        });
      }
      return;
    }
    default:
      return;
  }
}
