/**
 * Game controller support for Arena Brawl (solo and online) through the browser's Gamepad API.
 *
 * It does not change how the game works: every frame it reads the pad and fills in the very same fields the keyboard, mouse and touch
 * controls fill in (stick -> `joy`, buttons -> `queue` / `dodge` / `mov` / `ult` / `fin`, right stick -> the aim), so any controller the
 * browser reports works the same in every mode.
 *
 * Layout (Xbox style; "standard" mapping, which Android and desktop Chrome use for most Bluetooth / USB pads, EvoFox included):
 *   left stick ........ move                    right stick ....... aim (push further = lobs go further)
 *   A / B / X / Y ..... moves 1 / 2 / 3 / 4      RB ................ dodge
 *   RT ................ mobility skill           LT ................ combo finisher
 *   LB ................ ultimate                 R3 (stick click) .. swap the mobility skill (two-type Pokémon)
 *   D-pad left/up/right  swap Pokémon 1/2/3 (Quick Battle / Gym); otherwise it moves
 *   Start ............. pause / resume           Back / L3 ......... change the camera view
 */
import { moveReach } from "@/lib/pokemon/arena-data";
import { moveOf, type Fighter } from "@/lib/pokemon/arena-engine";

/** The fields of the game's input state the pad writes (both the solo and the online game have them). */
export type PadCtl = {
  joy: { x: number; y: number };
  queue: boolean[];
  dodge: boolean;
  mov: boolean;
  movSel: number;
  ult: boolean;
  fin: boolean;
  touchAim: { x: number; y: number } | null;
  touchUntil: number;
  preview: { slot: number; x: number; y: number } | null;
  me: Fighter | undefined;
  yaw: number | null;
};

export type PadHooks = {
  /** Whether the game is paused (the pad then only reads Start). */
  paused: () => boolean;
  togglePause: () => void;
  cycleView: () => void;
  /** Whether this mode lets the player swap Pokémon (Quick Battle, Gym Challenge); then the d-pad swaps instead of moving. */
  canSwap?: () => boolean;
  /** Swap the player's Pokémon for team member `i`. */
  swap?: (i: number) => void;
  /** Called once when a pad is first seen (name for a small "controller connected" note). */
  connected?: (name: string) => void;
};

const DEAD = 0.28;
const pressed = (b: GamepadButton | undefined) => !!b && (b.pressed || b.value > 0.5);

/** Stick axes with a round dead zone, rescaled so that the edge of the zone is 0 and a full push is 1. */
function stick(x: number, y: number): { x: number; y: number; m: number } {
  const m = Math.hypot(x, y);
  if (m < DEAD) return { x: 0, y: 0, m: 0 };
  const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m;
  return { x: x * k, y: y * k, m: Math.min(1, (m - DEAD) / (1 - DEAD)) };
}

export function createPad(ctl: PadCtl, hooks: PadHooks) {
  let prev: boolean[] = [];
  let announced = false;
  let moving = false; // the pad is the one driving `joy`
  let aiming = false; // the pad is the one driving the aim
  let lastSlot = 0;

  const aimPoint = (ux: number, uy: number, mag: number, slot: number) => {
    const me = ctl.me;
    if (!me) return null;
    const mv = moveOf(me, slot);
    const reach = moveReach(mv);
    const dist = mv.kind === "lob" ? Math.max(0.25, mag) * reach : reach;
    if (ctl.yaw !== null) {
      // in the views from behind / through the eyes: up on the stick = the way the camera looks
      const cs = Math.cos(ctl.yaw);
      const sn = Math.sin(ctl.yaw);
      [ux, uy] = [cs * -uy - sn * ux, sn * -uy + cs * ux];
    }
    return { x: me.x + ux * Math.max(40, dist), y: me.y + uy * Math.max(40, dist) };
  };

  function pad(): Gamepad | null {
    const list = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const g of list) if (g && g.connected && g.buttons.length >= 10) return g;
    return null;
  }

  return {
    /** Reads the pad; call once per frame, before the game builds its input. Returns true while a pad is connected. */
    poll(): boolean {
      const g = pad();
      if (!g) {
        if (moving) ctl.joy = { x: 0, y: 0 };
        if (aiming) {
          ctl.touchAim = null;
          ctl.preview = null;
        }
        moving = aiming = false;
        prev = [];
        return false;
      }
      if (!announced) {
        announced = true;
        hooks.connected?.(g.id.replace(/\s*\(.*$/, "").slice(0, 40));
      }
      const b = g.buttons.map((x) => pressed(x));
      const edge = (i: number) => b[i] && !prev[i];
      if (edge(9)) hooks.togglePause();
      if (hooks.paused()) {
        prev = b;
        return true;
      }
      if (edge(8) || edge(10)) hooks.cycleView();
      if (edge(11)) ctl.movSel = 1 - ctl.movSel;

      // the d-pad swaps Pokémon where the mode allows it, and otherwise moves like the stick
      let dx = 0;
      let dy = 0;
      if (hooks.canSwap?.()) {
        for (const [i, n] of [[14, 0], [12, 1], [15, 2]] as const) if (edge(i)) hooks.swap?.(n);
      } else {
        dx = (b[15] ? 1 : 0) - (b[14] ? 1 : 0);
        dy = (b[13] ? 1 : 0) - (b[12] ? 1 : 0);
      }

      // left stick: move
      const l = stick(g.axes[0] ?? 0, g.axes[1] ?? 0);
      let mx = l.x + dx;
      let my = l.y + dy;
      const mm = Math.hypot(mx, my);
      if (mm > 1) {
        mx /= mm;
        my /= mm;
      }
      if (mm > 0) {
        ctl.joy = { x: mx, y: my };
        moving = true;
      } else if (moving) {
        ctl.joy = { x: 0, y: 0 };
        moving = false;
      }

      // right stick: aim (and a preview line while it is held)
      const r = stick(g.axes[2] ?? 0, g.axes[3] ?? 0);
      const hasAim = r.m > 0;
      const faces = [0, 1, 2, 3];
      for (const s of faces) if (edge(s)) lastSlot = s;
      if (hasAim) {
        const len = Math.hypot(r.x, r.y) || 1;
        const p = aimPoint(r.x / len, r.y / len, r.m, lastSlot);
        if (p) {
          ctl.touchAim = p;
          ctl.touchUntil = performance.now() + 160;
          ctl.preview = { slot: lastSlot, ...p };
          aiming = true;
        }
      } else if (aiming) {
        ctl.touchAim = null;
        ctl.preview = null;
        aiming = false;
      }

      // buttons
      for (const s of faces) if (edge(s)) ctl.queue[s] = true;
      if (edge(5)) ctl.dodge = true;
      if (edge(7)) ctl.mov = true;
      if (edge(6)) ctl.fin = true;
      if (edge(4)) {
        ctl.ult = true;
        try {
          (g as Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => void } }).vibrationActuator?.playEffect?.("dual-rumble", { duration: 180, strongMagnitude: 0.6, weakMagnitude: 0.3 });
        } catch {
          /* no rumble on this pad */
        }
      }
      prev = b;
      return true;
    },
    dispose() {
      if (moving) ctl.joy = { x: 0, y: 0 };
      if (aiming) {
        ctl.touchAim = null;
        ctl.preview = null;
      }
    },
  };
}
