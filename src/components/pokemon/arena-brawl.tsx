import React, { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, Volume2, VolumeX, ZoomIn, ZoomOut } from "lucide-react";
import { ArenaRenderer, type View } from "@/components/pokemon/arena-render";
import { pmdEnabled, pmdSetEnabled } from "@/components/pokemon/arena-pmd";
import { sfx } from "@/components/pokemon/arena-sfx";
import { MusicControl } from "@/components/pokemon/arena-music-control";
import { aimHandlers, currentAim, type AimCtl } from "@/components/pokemon/aim-pad";
import { createPad } from "@/components/pokemon/arena-gamepad";
import { ArenaManual } from "@/components/pokemon/arena-manual";
import { ArenaGuide } from "@/components/pokemon/arena-guide";
import { RosterPicker } from "@/components/pokemon/roster-picker";
import { MovePicker, loadMoves, saveMoves } from "@/components/pokemon/move-picker";
import { TrainPanel, type TrainHud } from "@/components/pokemon/arena-train";
import { PhotoMode } from "@/components/pokemon/arena-photo";
import { AbilityPicker, loadAbility, saveAbility } from "@/components/pokemon/ability-picker";
import { abilityDef } from "@/lib/pokemon/arena-abilities";
import { TypeIcon } from "@/components/pokemon/type-icons";
import { Sprite, useT } from "@/components/pokemon/ui";
import { ALL_GYMS, gymOpen, loadBadges, saveBadges } from "@/lib/pokemon/arena-gyms";
import { dailyBoardGet, dailySubmit, type DailyBoard } from "@/lib/arena-daily-api";
import { TWISTS, applyTwist, dailyDate, loadDaily, makeDaily, saveDaily } from "@/lib/pokemon/arena-daily";
import { DRAFT_FIGHTS, applyDraft, draftChoices, draftFoes, draftRewards, loadDraft, newDraftRun, saveDraft, takeDraftReward, type DraftRun } from "@/lib/pokemon/arena-draft";
import { ATTACK_WAVES, RAID_BOSSES, newAttackGame, newRaidGame } from "@/lib/pokemon/arena-engine";
import { ELITE, REWARDS, applyRun, loadElite, newRun, readRun, rollRewards, saveElite, takeReward, type EliteRun, type RewardId } from "@/lib/pokemon/arena-elite";
import { mobilityOf } from "@/lib/pokemon/arena-mobility";
import { FIELDS, GIMMICKS, GMAX, gimInfo, isOriginSpecies, ITEMS, MEGAS, MOVES, PERKS, ROSTER, TERA_TYPES, Z_MOVES, Z_SIGNATURE, gimmicksFor, isSwimmer, locoOf, speciesOf, type FieldKind, type GimmickKind, type Loco } from "@/lib/pokemon/arena-data";
import { ARENAS, ARENA, begin, choosePerk, gimmickActive, moveOf, newGame, newGymGame, newQuickGame, playerOf, step, swapTo, type Ev, type Input, type Level, type Mode, type StageKind, type State } from "@/lib/pokemon/arena-engine";
import { TYPE_COLOR } from "@/lib/pokemon/shared";
import "@/components/pokemon/arena-brawl.css";

type Screen = "menu" | "play" | "perks" | "over";
type Save = { bestWave: number; bestScore: number; royaleWins: number; royalePlays: number };
const TILTS = [90, 60, 45, 30];
function readTilt() {
  try {
    const v = Number(localStorage.getItem("arena-brawl-tilt"));
    return TILTS.includes(v) ? v : 60;
  } catch {
    return 60;
  }
}
const VIEWS: View[] = ["top", "third", "first"];
function readView(): View {
  try {
    const v = localStorage.getItem("arena-brawl-view");
    return v === "third" || v === "first" ? v : "top";
  } catch {
    return "top";
  }
}
const SAVE_KEY = "arena-brawl-v1";
/** The arena is bigger now, so the first view is a little closer than "the whole floor" (1 shows all of it). */
const ZOOM0 = 1.4;
const ZOOM_KEY = "arena-brawl-zoom2";
const loadSave = (): Save => {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "{}") as Partial<Save>;
    return { bestWave: raw.bestWave ?? 0, bestScore: raw.bestScore ?? 0, royaleWins: raw.royaleWins ?? 0, royalePlays: raw.royalePlays ?? 0 };
  } catch {
    return { bestWave: 0, bestScore: 0, royaleWins: 0, royalePlays: 0 };
  }
};
const keepSave = (s: Save) => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
};
const clampZoom = (z: number) => Math.max(0.8, Math.min(2.2, Math.round(z * 100) / 100));

type Hud = { fin: number; pill: "prep" | "ult" | "finish" | "recharge" | null; gimmick: GimmickKind; origin?: string | false; gimmickT: number; formName: string | null; moves: { id: string; name: string; type: string }[]; hp: number; ghost: number; max: number; cds: number[]; cdLeft: number[]; dodge: number; dodgeLeft: number; mov: number; movLeft: number; movName: string; movIcon: string; movType: string; movDesc: string; movOn: boolean; movAlt: { icon: string; name: string; type: string } | null; ult: number; awaken: number; combo: number; wave: number; attack?: { t: number; waves: number }; raid?: { name: string; hp: number; max: number; phase: number; left: number; enrage: number }; score: number; foes: number; field: FieldKind; name: string; ability: string; squad?: { name: string; hp: number; max: number; alive: boolean; active: boolean }[]; foeSquad?: { hp: number; max: number; alive: boolean; active: boolean }[]; swapCd?: number; level?: Level; arena?: StageKind; train?: TrainHud };
const ARENA_NAME: Record<StageKind, [string, string]> = { grass: ["বনের মাঠ", "Forest Pitch"], stone: ["পাথরের আখড়া", "Stone Arena"], dirt: ["খাদের মাঠ", "Canyon Floor"], crystal: ["ক্রিস্টাল গুহা", "Crystal Cave"], ice: ["ফ্রস্টপিক শিখর", "Frostpeak Summit"], lava: ["সিন্ডার ক্রেটার", "Cinder Crater"], coast: ["অ্যাজুর উপকূল", "Azure Coast"], meadow: ["খোলা তৃণভূমি", "Open Meadow"], glacier: ["বরফের চাদর", "Glacier Sheet"], ocean: ["খোলা সাগর", "Open Ocean"] };
const ARENA_INFO: Record<StageKind, string> = { grass: "Forest, a pond to wade through", stone: "Pillars to hide behind", dirt: "Cacti, rocks and canyon walls", crystal: "A bottomless pit", ice: "Wind gusts shove you around", lava: "Lava vents erupt", coast: "Tides swell and shrink the water", meadow: "All grass, nothing in the way", glacier: "All ice — slippery, nothing in the way", ocean: "All water — ice moves freeze it over" };
const LEVEL_NAME: Record<Level, [string, string]> = { easy: ["সহজ", "Easy"], normal: ["সাধারণ", "Normal"], hard: ["কঠিন", "Hard"] };
const KEYS = ["1", "2", "3", "4"];

type Runtime = {
  S: State | null;
  R: ArenaRenderer | null;
  keys: Set<string>;
  joy: { x: number; y: number };
  aim: { x: number; y: number } | null;
  queue: [boolean, boolean, boolean, boolean];
  held: [boolean, boolean, boolean, boolean];
  dodge: boolean;
  mov: boolean;
  movSel: number;
  ult: boolean;
  fin: boolean;
  mouse: boolean;
  paused: boolean;
  last: number;
  raf: number;
  hudAt: number;
  endT: number;
  swapQ: number;
  mode: Mode;
  zoom: number;
  pointers: Map<number, { x: number; y: number }>;
  /** Where the mouse is across the screen (0 left .. 1 right), or -1 when there is no mouse over it. */
  mfx: number;
  pinch: number;
  drawFailed: boolean;
  /** Photo mode: whether it is open, how fast time runs in it (0 = frozen) and a request to advance one frame. */
  photo: { on: boolean; speed: number; step: number };
} & AimCtl;

const coarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

export function ArenaBrawl() {
  const { t } = useT();
  const [screen, setScreen] = useState<Screen>("menu");
  const [mode, setMode] = useState<Mode>("survival");
  const [pick, setPick] = useState("charizard");
  const [gimmick, setGimmick] = useState<GimmickKind>("awaken");
  const [megaId, setMegaId] = useState("");
  const [moves, setMoves] = useState<string[]>(() => [...speciesOf("charizard").moves]);
  const [ability, setAbility] = useState("");
  const [teraType, setTeraType] = useState("Fire");
  const [save, setSave] = useState<Save>({ bestWave: 0, bestScore: 0, royaleWins: 0, royalePlays: 0 });
  const [hud, setHud] = useState<Hud | null>(null);
  const [paused, setPaused] = useState(false);
  const [manual, setManual] = useState(false);
  const [guide, setGuide] = useState(false);
  const [padName, setPadName] = useState("");
  const [padNote, setPadNote] = useState(false);
  /** What the controller code needs from the parts of this component that are defined further down. */
  const padHk = useRef<{ togglePause: () => void; cycleView: () => void }>({ togglePause: () => {}, cycleView: () => {} });
  const [photo, setPhoto] = useState(false);
  const [muted, setMuted] = useState(false);
  const [zoom, setZoomState] = useState(ZOOM0);
  const [tilt, setTiltState] = useState(60);
  useEffect(() => setTiltState(readTilt()), []);
  const [view, setViewState] = useState<View>("top");
  useEffect(() => setViewState(readView()), []);
  const [pmdOn, setPmdOn] = useState(true);
  useEffect(() => setPmdOn(pmdEnabled()), []);
  const togglePmd = () => { const n = !pmdOn; pmdSetEnabled(n); setPmdOn(n); };
  const [fs, setFs] = useState(false);
  const [portraitHint, setPortraitHint] = useState(false);
  const [result, setResult] = useState<{ win: boolean; wave: number; score: number; place: number; kos: number; combo: number; perfects: number; best: boolean; left?: number } | null>(null);
  const [perkIds, setPerkIds] = useState<string[]>([]);
  const [team, setTeam] = useState<string[]>(["charizard", "blastoise", "venusaur"]);
  const [slot, setSlot] = useState(0);
  const [arena, setArena] = useState<StageKind | "random">("random");
  const [level, setLevel] = useState<Level>("normal");
  /** Solo Gym Challenge: a Quick Battle against a gym leader's own team. */
  const [gym, setGym] = useState(false);
  const [gymSel, setGymSel] = useState(0);
  const [badges, setBadges] = useState<number[]>([]);
  const gymRun = useRef<number | null>(null);
  const [gymWon, setGymWon] = useState<number | null>(null);
  /** Solo Elite Four run: five fights in a row, HP carried over, a reward after each win (see arena-elite.ts). */
  const [elite, setElite] = useState(false);
  const eliteRun = useRef<EliteRun | null>(null);
  const eliteNext = useRef(false);
  const [eliteUi, setEliteUi] = useState<{ kind: "next" | "lost" | "hall"; rewards: string[]; picked: string | null; reached: number } | null>(null);
  /** Solo Boss Raid: one huge boss with phases (a Survival-style run on the engine's raid state). */
  /** Solo Daily Challenge: the same fixed fight for everybody today, with a rule twist (see arena-daily.ts). */
  /** Solo Draft Run: pick a team from random choices, then fight tougher and tougher opponents (see arena-draft.ts). */
  const [draft, setDraft] = useState(false);
  const [draftTeam, setDraftTeam] = useState<string[]>([]);
  const [draftOpts, setDraftOpts] = useState<string[]>([]);
  const draftRun = useRef<DraftRun | null>(null);
  const draftNext = useRef(false);
  const [draftRec, setDraftRec] = useState({ clears: 0, best: 0 });
  useEffect(() => setDraftRec(loadDraft()), []);
  const [daily, setDaily] = useState(false);
  const [dailyInfo, setDailyInfo] = useState<{ time: number; left: number; best: { time: number; left: number }; win: boolean } | null>(null);
  const [dailyDay, setDailyDay] = useState(() => makeDaily());
  const [dailyBoard, setDailyBoard] = useState<DailyBoard | null>(null);
  const [dailyBest, setDailyBest] = useState<{ time: number; left: number } | null>(null);
  useEffect(() => {
    const d = makeDaily(dailyDate());
    setDailyDay(d);
    setDailyBest(loadDaily(d.date));
  }, []);
  /** Solo Time Attack: clear five waves as fast as you can (the clock runs only while fighting). */
  const [attack, setAttack] = useState(false);
  const [attackInfo, setAttackInfo] = useState<{ time: number; splits: number[]; win: boolean; best: number } | null>(null);
  const [attackBest, setAttackBest] = useState(0);
  useEffect(() => { try { setAttackBest(Number(localStorage.getItem("arena-attack-v1")) || 0); } catch { /* storage unavailable */ } }, []);
  const [raid, setRaid] = useState(false);
  /** the finish callback has no dependencies, so it reads these through a ref */
  // the scoreboard of today's challenge, loaded when its menu card is open
  useEffect(() => {
    if (!(mode === "quick" && daily)) return;
    let gone = false;
    void dailyBoardGet({ data: { day: dailyDay.date } }).then((b) => { if (!gone) setDailyBoard(b); }).catch(() => undefined);
    return () => { gone = true; };
  }, [mode, daily, dailyDay.date]);
  const live = useRef({ daily: false, day: "", raidId: "" });
  const [raidSel, setRaidSel] = useState(0);
  live.current = { daily, day: dailyDay.date, raidId: RAID_BOSSES[raidSel]?.id ?? "" };
  const [raidInfo, setRaidInfo] = useState<{ name: string; pct: number; time: number; win: boolean; best: number } | null>(null);
  const [eliteRec, setEliteRec] = useState({ clears: 0, best: 0 });
  useEffect(() => setEliteRec(loadElite()), []);
  useEffect(() => setBadges(loadBadges()), []);
  const cfgRef = useRef<Record<string, { g: GimmickKind; m: string; t: string }>>({});
  const canvas = useRef<HTMLCanvasElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const joyEl = useRef<HTMLDivElement>(null);
  const fsAuto = useRef(false);
  const fsNative = useRef(false);
  const rt = useRef<Runtime>({ S: null, R: null, keys: new Set(), joy: { x: 0, y: 0 }, aim: null, queue: [false, false, false, false], held: [false, false, false, false], dodge: false, mov: false, movSel: 0, ult: false, fin: false, mouse: false, paused: false, last: 0, raf: 0, hudAt: 0, endT: 0, swapQ: -1, mode: "survival", zoom: ZOOM0, pointers: new Map(), mfx: -1, yaw: null, pinch: 0, drawFailed: false, photo: { on: false, speed: 0, step: 0 }, touchAim: null, touchUntil: 0, preview: null, me: undefined, drag: null });

  useEffect(() => {
    setSave(loadSave());
    setMuted(sfx.isMuted());
    const z = clampZoom(Number(localStorage.getItem(ZOOM_KEY)) || ZOOM0);
    rt.current.zoom = z;
    setZoomState(z);
  }, []);

  const unlocked = (need?: number) => !need || save.bestWave >= need;
  const sp = speciesOf(pick);
  const avail = gimmicksFor(pick);
  const forms = MEGAS[pick] ?? [];
  useEffect(() => {
    const saved = cfgRef.current[pick];
    setGimmick(saved ? saved.g : (g) => (gimmicksFor(pick).includes(g) ? g : "awaken"));
    setMegaId(saved ? saved.m : (MEGAS[pick] ?? [])[0]?.id ?? "");
    setTeraType(saved ? saved.t : speciesOf(pick).types[0] ?? "Normal");
    setMoves(loadMoves(pick));
    setAbility(loadAbility(pick));
  }, [pick]);
  useEffect(() => {
    cfgRef.current[pick] = { g: gimmick, m: megaId, t: teraType };
  }, [pick, gimmick, megaId, teraType]);
  const inGame = screen !== "menu";

  /* ------------------------------------------------------------ zoom */

  const cycleTilt = useCallback((to?: number) => {
    const cur = rt.current.R?.getTilt() ?? readTilt();
    const next = to ?? TILTS[(TILTS.indexOf(cur) + 1) % TILTS.length]!;
    rt.current.R?.setTilt(next);
    setTiltState(next);
    try { localStorage.setItem("arena-brawl-tilt", String(next)); } catch { /* storage unavailable */ }
  }, []);

  // from above -> behind the player -> through the player's eyes
  const cycleView = useCallback((to?: View) => {
    const cur = rt.current.R?.getView() ?? readView();
    const next = to ?? VIEWS[(VIEWS.indexOf(cur) + 1) % VIEWS.length]!;
    rt.current.R?.setView(next);
    setViewState(next);
    try { localStorage.setItem("arena-brawl-view", next); } catch { /* storage unavailable */ }
  }, []);

  const setZoom = useCallback((z: number) => {
    const v = clampZoom(z);
    rt.current.zoom = v;
    rt.current.R?.setZoom(v);
    setZoomState(v);
    try {
      localStorage.setItem(ZOOM_KEY, String(v));
    } catch {
      /* storage unavailable */
    }
  }, []);

  /* ------------------------------------------------------- full screen */

  const enterFs = useCallback(async (auto = false) => {
    fsAuto.current = auto;
    setFs(true);
    const el = shell.current as (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> }) | null;
    try {
      if (el && !document.fullscreenElement && (el.requestFullscreen || el.webkitRequestFullscreen)) {
        await (el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen!());
        fsNative.current = true;
      }
    } catch {
      /* browsers only allow this after a tap, so on rotation the screen-filling layout below is what you get */
    }
    try {
      await (window.screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.("landscape");
    } catch {
      /* not allowed here */
    }
  }, []);

  const exitFs = useCallback(() => {
    fsAuto.current = false;
    setFs(false);
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      window.screen.orientation?.unlock?.();
    } catch {
      /* already out */
    }
    fsNative.current = false;
  }, []);

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && fsNative.current) {
        fsNative.current = false;
        setFs(false);
      }
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // going into a battle fills the screen at once, on every device; on a phone it also turns the screen to landscape.
  // Browsers only allow real full screen right after a tap: the tap that started the battle usually still counts,
  // and if it does not, the first touch or key press inside the battle upgrades it.
  useEffect(() => {
    if (!inGame) {
      if (fsAuto.current) exitFs();
      setPortraitHint(false);
      return;
    }
    void enterFs(true);
    const upgrade = () => {
      if (!document.fullscreenElement) void enterFs(true);
    };
    window.addEventListener("pointerdown", upgrade, { once: true });
    window.addEventListener("keydown", upgrade, { once: true });
    const land = window.matchMedia("(orientation: landscape)");
    const check = () => {
      if (!coarse()) return;
      if (land.matches) {
        setPortraitHint(false);
        if (!document.fullscreenElement) void enterFs(true);
      } else {
        // the screen stays filled; where the phone cannot be turned for us the hint asks the player to do it
        setPortraitHint(true);
      }
    };
    check();
    land.addEventListener("change", check);
    return () => {
      land.removeEventListener("change", check);
      window.removeEventListener("pointerdown", upgrade);
      window.removeEventListener("keydown", upgrade);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inGame]);

  useEffect(() => {
    document.documentElement.style.overflow = fs ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [fs]);

  /* ------------------------------------------------------------- starting */

  const start = useCallback(() => {
    sfx.unlock();
    void enterFs(true);
    let S: State;
    if (mode === "quick" && draft) {
      eliteRun.current = null;
      gymRun.current = null;
      let run = draftRun.current;
      if (!draftNext.current || !run) {
        run = newDraftRun(draftTeam);
        draftRun.current = run;
      }
      draftNext.current = false;
      S = newGymGame(run.picks, draftFoes(run.i));
      applyDraft(S, run);
    } else if (mode === "quick" && daily) {
      eliteRun.current = null;
      gymRun.current = null;
      const d = makeDaily(dailyDate());
      S = newGymGame(d.picks, d.gym);
      applyTwist(S, d.twist);
      setDailyDay(d);
    } else if (mode === "quick") {
      cfgRef.current[pick] = { g: gimmick, m: megaId, t: teraType };
      const picks = team.map((id) => {
        const c = cfgRef.current[id];
        const g = c && gimmicksFor(id).includes(c.g) ? c.g : "awaken";
        return { species: id, moves: id === pick ? moves : loadMoves(id), ability: loadAbility(id), gimmick: g, mega: c?.m ?? (MEGAS[id] ?? [])[0]?.id ?? "", tera: c?.t ?? speciesOf(id).types[0] };
      });
      gymRun.current = !elite && gym && gymOpen(gymSel, loadBadges()) ? gymSel : null;
      if (elite) {
        // a fresh run, or the next fight of the run that is going
        let run = eliteRun.current;
        if (!eliteNext.current || !run) {
          run = newRun(picks);
          eliteRun.current = run;
        }
        eliteNext.current = false;
        S = newGymGame(run.picks, ELITE[run.i]!);
        applyRun(S, run);
      } else {
        eliteRun.current = null;
        S = gymRun.current !== null ? newGymGame(picks, ALL_GYMS[gymRun.current]!) : newQuickGame(picks, arena, level);
      }
    } else if (mode === "survival" && attack) {
      S = newAttackGame(pick, { gimmick, mega: megaId, tera: teraType, moves, ability: loadAbility(pick) });
    } else if (mode === "survival" && raid) {
      S = newRaidGame(pick, { gimmick, mega: megaId, tera: teraType, moves, ability: loadAbility(pick) }, RAID_BOSSES[raidSel]!);
    } else S = newGame(mode, pick, { gimmick, mega: megaId, tera: teraType, moves, ability: loadAbility(pick), arena: arena === "random" ? ARENAS[Math.floor(Math.random() * ARENAS.length)] : arena });
    begin(S);
    const r = rt.current;
    r.S = S;
    r.mode = mode;
    r.endT = 0;
    r.swapQ = -1;
    r.queue = [false, false, false, false];
    r.held = [false, false, false, false];
    r.paused = false;
    r.photo = { on: false, speed: 0, step: 0 };
    setPhoto(false);
    r.drawFailed = false;
    setPaused(false);
    setResult(null);
    setGymWon(null);
    setEliteUi(null);
    setRaidInfo(null);
    setAttackInfo(null);
    setDailyInfo(null);
    setHud(null);
    setScreen("play");
  }, [mode, pick, gimmick, megaId, teraType, moves, enterFs, team, arena, level, gym, gymSel, elite, raid, raidSel, daily, draft, draftTeam, attack]);

  /* ----------------------------------------------------------- the loop */

  const onEvents = useCallback((S: State, evs: Ev[]) => {
    const r = rt.current;
    const p = playerOf(S);
    r.R?.feed(evs, p);
    for (const e of evs) {
      switch (e.t) {
        case "cast": sfx.cast(e.kind); break;
        case "hit": if (e.toPlayer) sfx.hurt(); else sfx.hit(e.heavy, e.crit); break;
        case "explode": if (e.r >= 100) sfx.boom(); break;
        case "dodge": sfx.dodge(); break;
        case "perfect": sfx.perfect(); break;
        case "ko": sfx.ko(e.boss); break;
        case "combo": sfx.combo(e.n, e.finish); break;
        case "awaken": sfx.boom(); sfx.perfect(); break;
        case "mega": sfx.mega(); break;
        case "zstart": sfx.zstart(); break;
        case "zhit": sfx.zhit(); break;
        case "dynamax": sfx.dynamax(); break;
        case "tera": sfx.tera(); break;
        case "item": if (e.byPlayer) sfx.combo(3, true); break;
        case "wave":
          sfx.wave(e.boss);
          r.R?.say(e.boss ? t("বস!", "BOSS!") : r.mode === "royale" ? t("শুরু!", "FIGHT!") : `${t("ওয়েভ", "WAVE")} ${e.n}`, e.boss ? "#ff6a6a" : "#ffffff");
          break;
        case "storm": r.R?.say(t("ঝড় আসছে!", "THE STORM CLOSES IN!"), "#d28bff"); break;
        case "swap": if (e.team === 0) { sfx.mega(); r.R?.say(e.faint ? `${e.name}, ${t("যাও!", "go!")}` : `${e.name}!`, "#9fe8ff"); } break;
        case "arena":
          if (e.kind === "gust") r.R?.say(t("দমকা হাওয়া আসছে!", "WIND GUST!"), "#cfeaff");
          else if (e.kind === "vent") r.R?.say(t("লাভা ফুটছে!", "LAVA VENTS!"), "#ff9a4a");
          else if (e.kind === "tide") r.R?.say(e.dx! > 0 ? t("জোয়ার আসছে", "TIDE RISING") : t("ভাটা", "TIDE FALLING"), "#7fd0ff");
          else if (e.kind === "spot") r.R?.say(t("সাপ্লাই স্পটলাইট!", "SUPPLY SPOTLIGHT!"), "#fff2a0");
          else if (e.kind === "spotget" && e.team === 0) { sfx.combo(3, true); r.R?.say(t("বোনাস!", "BONUS!"), "#7dff9a"); }
          break;
        default: break;
      }
    }
  }, [t]);

  const finish = useCallback(() => {
    const S = rt.current.S;
    if (!S) return;
    const p = playerOf(S);
    const prev = loadSave();
    const next = { ...prev };
    let best = false;
    if (S.mode === "quick") {
      /* Quick Battle is not part of the saved records; a won gym adds its badge */
      const dr = draftRun.current;
      if (dr) {
        const last = dr.i >= DRAFT_FIGHTS - 1;
        if (S.winner) {
          dr.carry = readRun(S);
          const rec = loadDraft();
          rec.best = Math.max(rec.best, dr.i + 1);
          if (last) {
            rec.clears++;
            draftRun.current = null;
          } else dr.i++;
          saveDraft(rec);
          setDraftRec(rec);
          setEliteUi({ kind: last ? "hall" : "next", rewards: last ? [] : draftRewards(dr), picked: null, reached: last ? DRAFT_FIGHTS : dr.i });
        } else {
          setEliteUi({ kind: "lost", rewards: [], picked: null, reached: dr.i });
          draftRun.current = null;
        }
      }
      if (live.current.daily) {
        const day = live.current.day;
        const left = S.squads ? S.squads[0]!.filter((f) => f.alive).length : 0;
        const best = S.winner ? saveDaily(day, { time: Math.round(S.time), left }) : loadDaily(day) ?? { time: 0, left: 0 };
        setDailyBest(S.winner || loadDaily(day) ? best : null);
        setDailyInfo({ time: Math.round(S.time), left, best, win: S.winner });
        // the shared scoreboard (silently skipped when offline or not signed in)
        if (S.winner && left >= 1) void dailySubmit({ data: { day, left, time: Math.round(S.time) } }).then(setDailyBoard).catch(() => undefined);
      }
      const run = eliteRun.current;
      if (run) {
        const last = run.i >= ELITE.length - 1;
        if (S.winner) {
          run.carry = readRun(S);
          const rec = loadElite();
          rec.best = Math.max(rec.best, run.i + 1);
          if (last) {
            rec.clears++;
            eliteRun.current = null;
          } else run.i++;
          saveElite(rec);
          setEliteRec(rec);
          setEliteUi({ kind: last ? "hall" : "next", rewards: last ? [] : rollRewards(run), picked: null, reached: last ? ELITE.length : run.i });
        } else {
          setEliteUi({ kind: "lost", rewards: [], picked: null, reached: run.i });
          eliteRun.current = null;
        }
      }
      const gi = gymRun.current;
      if (gi !== null && S.winner) {
        const b = [...new Set([...loadBadges(), gi])];
        saveBadges(b);
        setBadges(b);
        setGymWon(gi);
      }
    } else if (S.mode === "survival" && S.attack) {
      /* a time attack keeps only the fastest win */
      let old = 0;
      try { old = Number(localStorage.getItem("arena-attack-v1")) || 0; } catch { /* storage unavailable */ }
      const time = Math.round(S.attack.t * 10) / 10;
      const bestT = S.winner ? (old ? Math.min(old, time) : time) : old;
      if (S.winner) { try { localStorage.setItem("arena-attack-v1", String(bestT)); } catch { /* storage unavailable */ } setAttackBest(bestT); }
      setAttackInfo({ time, splits: S.attack.splits.map((x) => Math.round(x * 10) / 10), win: S.winner, best: bestT });
    } else if (S.mode === "survival" && S.raid) {
      /* a raid has its own records (fastest win and most damage per boss), not Survival's */
      let rec: Record<string, { time: number; dmg: number }> = {};
      try { rec = JSON.parse(localStorage.getItem("arena-raid-v1") ?? "{}") as typeof rec; } catch { /* storage unavailable */ }
      const id = live.current.raidId;
      const old = rec[id] ?? { time: 0, dmg: 0 };
      const pct = Math.round((S.raid.dealt / S.raid.max) * 100);
      const nw = { time: S.winner ? (old.time ? Math.min(old.time, Math.round(S.time)) : Math.round(S.time)) : old.time, dmg: Math.max(old.dmg, pct) };
      rec[id] = nw;
      try { localStorage.setItem("arena-raid-v1", JSON.stringify(rec)); } catch { /* storage unavailable */ }
      setRaidInfo({ name: S.raid.name, pct, time: Math.round(S.time), win: S.winner, best: nw.time });
    } else if (S.mode === "survival") {
      if (S.score > prev.bestScore) {
        next.bestScore = S.score;
        best = true;
      }
      if (S.wave > prev.bestWave) next.bestWave = S.wave;
    } else {
      next.royalePlays++;
      if (S.winner) next.royaleWins++;
    }
    keepSave(next);
    setSave(next);
    if (S.winner) sfx.win();
    else sfx.lose();
    const quickLeft = S.squads ? S.squads[0]!.filter((f) => f.alive).length : 0;
    const quickDown = S.squads ? S.squads[1]!.filter((f) => !f.alive).length : 0;
    setResult({ win: S.winner, wave: S.wave, score: S.score, place: S.place, kos: S.mode === "quick" ? quickDown : p.kos, combo: S.mode === "quick" ? Math.max(...S.squads![0]!.map((f) => f.combo.best)) : p.combo.best, perfects: S.perfects, best, left: quickLeft });
    setScreen("over");
  }, []);

  // the canvas follows the size of its box (rotation, full screen, window changes)
  useEffect(() => {
    const el = stage.current;
    if (!el || !inGame) return;
    const ro = new ResizeObserver(() => rt.current.R?.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [inGame]);

  useEffect(() => {
    if (screen !== "play") return;
    const r = rt.current;
    const cv = canvas.current;
    if (!cv || !r.S) return;
    // The canvas is a new element every time a game starts (the menu removes it), so the renderer must follow it.
    if (!r.R || r.R.canvas !== cv) r.R = new ArenaRenderer(cv);
    r.R.setZoom(r.zoom);
    r.R.setView(readView());
    r.R.resize();
    r.last = performance.now();
    // a game controller, if one is connected (see arena-gamepad.ts for the layout)
    const pad = createPad(r, {
      paused: () => r.paused,
      togglePause: () => padHk.current.togglePause(),
      cycleView: () => padHk.current.cycleView(),
      canSwap: () => r.S?.mode === "quick",
      swap: (i) => {
        r.swapQ = i;
      },
      connected: (name) => {
        setPadName(name);
        setPadNote(true);
        window.setTimeout(() => setPadNote(false), 3500);
      },
    });

    const build = (): Input => {
      const k = r.keys;
      // in the views from behind / through the eyes, the arrow keys turn the camera instead of stepping sideways
      const eyes = !!r.R && r.R.getView() !== "top";
      let mx = (k.has("d") || (!eyes && k.has("arrowright")) ? 1 : 0) - (k.has("a") || (!eyes && k.has("arrowleft")) ? 1 : 0);
      let my = (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0);
      if (mx === 0 && my === 0) {
        mx = r.joy.x;
        my = r.joy.y;
      }
      if (eyes) {
        // up on the stick / W is the way the camera looks, right is the camera's right
        const yaw = r.R!.getYaw();
        const fwd = -my;
        const str = mx;
        mx = Math.cos(yaw) * fwd - Math.sin(yaw) * str;
        my = Math.sin(yaw) * fwd + Math.cos(yaw) * str;
      }
      const cast: [boolean, boolean, boolean, boolean] = [r.queue[0] || r.held[0] || r.mouse, r.queue[1] || r.held[1], r.queue[2] || r.held[2], r.queue[3] || r.held[3]];
      const inp: Input = { mx, my, aim: currentAim(r, r.aim), cast, dodge: r.dodge, mov: r.mov, movSel: Math.min(r.movSel, Math.max(0, (r.S?.fighters[0]?.types.length ?? 1) - 1)), ult: r.ult, fin: r.fin };
      r.queue = [false, false, false, false];
      r.dodge = false;
      r.mov = false;
      r.ult = false;
      r.fin = false;
      return inp;
    };

    const tick = (now: number) => {
      const S = r.S!;
      // `now` (the frame's timestamp) can be slightly older than `last` on the very first frame: never step backwards.
      // On a slow device a frame can take longer than 50 ms. The simulation used to just run slower then (slow motion); now it
      // catches up in several small steps (up to 0.2 s of game time per frame), so the game keeps real-time speed and only looks choppier.
      const rawDt = Math.max(0, Math.min(0.2, (now - r.last) / 1000));
      const dt = Math.min(0.05, rawDt);
      r.last = now;
      const rend = r.R!;
      pad.poll();
      if (rend.getView() !== "top") {
        r.yaw = rend.getYaw();
        // turning by hand: arrow keys, or the mouse at the edge of the screen
        const turn = (r.keys.has("arrowright") ? 1 : 0) - (r.keys.has("arrowleft") ? 1 : 0);
        if (turn) rend.turn(turn * dt * 2.4);
        if (r.mfx >= 0 && !r.paused) {
          if (r.mfx < 0.14) rend.turn(-dt * 3 * ((0.14 - r.mfx) / 0.14));
          else if (r.mfx > 0.86) rend.turn(dt * 3 * ((r.mfx - 0.86) / 0.14));
        }
        // with a mouse the player aims by hand; without one the camera keeps the nearest foe in front
        rend.setAutoTurn(r.mfx < 0);
      } else r.yaw = null;
      // photo mode: time stands still, crawls or runs, as chosen; a single frame can be stepped
      let tdt = dt;
      let doStep = !r.paused;
      if (r.photo.on) {
        tdt = dt * r.photo.speed;
        if (r.photo.step > 0) { tdt = 1 / 40; r.photo.step--; doStep = true; } else doStep = r.photo.speed > 0;
      }
      if (doStep) {
        if (r.swapQ >= 0) {
          if (S.mode === "quick") swapTo(S, 0, r.swapQ);
          r.swapQ = -1;
        }
        let left = r.photo.on ? tdt : rawDt;
        let guard = 0;
        do {
          const h = Math.min(0.05, left);
          step(S, build(), h);
          if (S.events.length) {
            onEvents(S, S.events);
            S.events.length = 0;
          }
          left -= h;
        } while (left > 1e-4 && ++guard < 5);
      }
      const p = playerOf(S);
      r.me = p;
      r.R!.setAim(r.preview ? { from: p, mv: moveOf(p, r.preview.slot), x: r.preview.x, y: r.preview.y } : null, r.aim);
      try {
        r.R!.render(S, r.photo.on ? tdt : r.paused ? 0 : rawDt, p);
      } catch (err) {
        // One bad frame must never freeze the whole game on a black screen: skip it and keep going.
        if (!r.drawFailed) console.error("Arena Brawl: a frame failed to draw", err);
        r.drawFailed = true;
      }

      if (now - r.hudAt > 130) {
        r.hudAt = now;
        const ids = p.sp.moves;
        void gimmickActive;
        const moves = ids.map((_, i) => {
          const mv = moveOf(p, i);
          return { id: mv.id, name: mv.name, type: mv.type };
        });
        const left = Math.max(p.awaken, p.mega, p.dyna, p.tera?.t ?? 0);
        const finishing = S.fighters.some((f) => f.alive && f.team !== p.team && f.hp / f.maxHp < 0.2 && Math.hypot(f.x - p.x, f.y - p.y) < 420);
        const pill: Hud["pill"] = !p.alive ? null : p.cast || p.channel ? "prep" : p.ult >= 100 && left <= 0 ? "ult" : finishing ? "finish" : p.cd.every((c) => c > 0.05) ? "recharge" : null;
        setHud({
          pill,
          gimmick: p.gimmick,
          origin: p.megaForm?.alt ?? false,
          gimmickT: left,
          formName: p.form?.name ?? null,
          ability: abilityDef(p.abx.traced ?? p.ab).name,
          moves,
          hp: p.hp,
          ghost: p.ghost,
          max: p.maxHp,
          cds: ids.map((_, i) => Math.max(0, p.cd[i]! / (moveOf(p, i).cd * p.cdMul))),
          cdLeft: ids.map((_, i) => p.cd[i]!),
          dodge: Math.max(0, p.dodge.cd / (1.15 * p.dodgeMul)),
          dodgeLeft: p.dodge.cd,
          mov: Math.max(0, p.movCd / mobilityOf(p.types, rt.current.movSel).cd),
          movLeft: p.movCd,
          movName: mobilityOf(p.types, rt.current.movSel).name,
          movIcon: mobilityOf(p.types, rt.current.movSel).icon,
          movType: mobilityOf(p.types, rt.current.movSel).type,
          movDesc: mobilityOf(p.types, rt.current.movSel).desc,
          movOn: !!p.mov,
          movAlt: p.types.length > 1 ? (({ icon, name, type }) => ({ icon, name, type }))(mobilityOf(p.types, 1 - rt.current.movSel)) : null,
          ult: p.ult,
          awaken: p.awaken,
          combo: p.combo.n,
          fin: p.combo.ready,
          wave: S.wave,
          attack: S.attack ? { t: S.attack.t, waves: S.attack.waves } : undefined,
          raid: S.raid ? (() => { const b = S.fighters.find((f) => f.id === S.raid!.boss); return { name: S.raid!.name, hp: b?.alive ? b.hp : 0, max: b?.maxHp ?? S.raid!.max, phase: S.raid!.phase, left: Math.max(0, S.raid!.limit - S.time), enrage: S.raid!.enrage }; })() : undefined,
          score: S.score,
          foes: S.fighters.filter((f) => f.alive && f.team !== 0).length,
          field: S.field,
          name: p.sp.name,
          ...(S.train
            ? {
                train: {
                  immortal: S.train.immortal,
                  nocd: S.train.nocd,
                  last: S.train.last,
                  total: S.train.total,
                  hits: S.train.hits,
                  dps: S.train.dps,
                  best: S.train.best,
                  me: { species: p.sp.id, gimmick: p.gimmick, mega: p.megaForm?.id ?? "", tera: p.teraType, moves: [...(p.loadout ?? p.sp.moves)], busy: gimmickActive(p) },
                  dums: S.train.dums.map((c) => {
                    const d = S.fighters.find((x) => !x.isPlayer && x.dumKey === c.key);
                    return { key: c.key, species: c.species, mode: c.mode, gimmick: c.gimmick, mega: c.mega, tera: c.tera, moves: [...(d?.loadout ?? c.moves ?? speciesOf(c.species).moves)], busy: d ? gimmickActive(d) : false, alive: !!d?.alive };
                  }),
                } satisfies TrainHud,
              }
            : {}),
          ...(S.squads
            ? {
                squad: S.squads[0]!.map((f) => ({ name: f.sp.name, hp: f.hp, max: f.maxHp, alive: f.alive, active: f === p })),
                foeSquad: S.squads[1]!.map((f) => ({ hp: f.hp, max: f.maxHp, alive: f.alive, active: S.fighters.includes(f) })),
                swapCd: S.swapCd![0]!,
                level: S.level,
                arena: S.stage,
              }
            : {}),
        });
      }

      if (S.phase === "perks" || S.phase === "over") {
        // let the last blow play out before the screen changes
        r.endT += dt;
        if (r.endT > (S.phase === "perks" ? 1.0 : 1.5)) {
          if (S.phase === "perks") {
            setPerkIds(S.perks);
            sfx.wave(false);
            setScreen("perks");
          } else finish();
          return;
        }
      }
      r.raf = requestAnimationFrame(tick);
    };
    r.endT = 0;
    r.raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(r.raf);
      pad.dispose();
    };
  }, [screen, onEvents, finish]);

  /* ------------------------------------------------------------- input */

  /** Photo mode: the picture alone, time frozen, the camera in your hands. */
  const openPhoto = useCallback(() => {
    const r = rt.current;
    if (!r.R || !r.S) return;
    const me = playerOf(r.S);
    r.photo = { on: true, speed: 0, step: 0 };
    r.R.setPhoto(true, me ? { x: me.x, y: me.y } : undefined);
    r.paused = false;
    setPaused(false);
    setPhoto(true);
  }, []);
  const closePhoto = useCallback(() => {
    const r = rt.current;
    r.photo = { on: false, speed: 0, step: 0 };
    r.R?.setPhoto(false);
    setPhoto(false);
  }, []);
  const photoSpeed = useCallback((v: number) => {
    rt.current.photo.speed = v;
  }, []);
  const photoStep = useCallback(() => {
    rt.current.photo.step += 1;
  }, []);

  const setPausedBoth = useCallback((v: boolean) => {
    rt.current.paused = v;
    setPaused(v);
  }, []);

  useEffect(() => {
    if (!inGame) return;
    const r = rt.current;
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (e.repeat) return;
      if (k === " " || k === "shift") r.dodge = true;
      else if (k === "r") r.mov = true;
      else if (k === "g") r.movSel = 1 - r.movSel;
      else if (k === "q") r.ult = true;
      else if (k === "e") r.fin = true;
      else if (r.mode === "quick" && (k === "z" || k === "x" || k === "c")) r.swapQ = "zxc".indexOf(k);
      else if (k === "p" || (k === "escape" && !document.fullscreenElement)) setPausedBoth(!r.paused);
      else if (k === "f") (fs ? exitFs : () => enterFs(false))();
      else if (k === "+" || k === "=") setZoom(r.zoom + 0.15);
      else if (k === "-" || k === "_") setZoom(r.zoom - 0.15);
      else if (k === "t") cycleTilt();
      else if (k === "v") cycleView();
      else if (k === "0") setZoom(ZOOM0);
      else if (k === "1" || k === "j") r.queue[0] = true;
      else if (k === "2" || k === "k") r.queue[1] = true;
      else if (k === "3" || k === "l") r.queue[2] = true;
      else if (k === "4" || k === ";") r.queue[3] = true;
      else r.keys.add(k);
    };
    const up = (e: KeyboardEvent) => r.keys.delete(e.key.toLowerCase());
    const blur = () => {
      r.keys.clear();
      r.held = [false, false, false, false];
      if (screen === "play") setPausedBoth(true);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", blur);
      r.keys.clear();
    };
  }, [inGame, screen, fs, enterFs, exitFs, setZoom, cycleTilt, cycleView, setPausedBoth]);

  // the mouse wheel zooms
  useEffect(() => {
    const el = shell.current;
    if (!el || !inGame) return;
    const wheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest(".ab-ov")) return;
      e.preventDefault();
      setZoom(rt.current.zoom + (e.deltaY < 0 ? 0.1 : -0.1));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [inGame, setZoom]);

  function aimFrom(e: React.PointerEvent) {
    const cv = canvas.current;
    const R = rt.current.R;
    if (!cv || !R || e.pointerType !== "mouse") return;
    const b = cv.getBoundingClientRect();
    rt.current.mfx = (e.clientX - b.left) / b.width;
    rt.current.aim = R.toWorld(((e.clientX - b.left) / b.width) * R.viewW, ((e.clientY - b.top) / b.height) * R.viewH);
  }

  // two fingers pinch to zoom
  function stageDown(e: React.PointerEvent) {
    const r = rt.current;
    if (e.pointerType === "mouse") {
      if (screen === "play") {
        aimFrom(e);
        r.mouse = e.button === 0;
        if (e.button === 2) r.queue[1] = true;
      }
      return;
    }
    r.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (r.pointers.size === 2) {
      const [a, b] = [...r.pointers.values()];
      r.pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    }
  }
  function stageMove(e: React.PointerEvent) {
    const r = rt.current;
    if (e.pointerType === "mouse") return aimFrom(e);
    const was = r.pointers.get(e.pointerId);
    if (!was) return;
    r.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // one finger dragged across the picture turns the camera in the views from behind / through the eyes
    if (r.pointers.size === 1 && r.R && r.R.getView() !== "top") r.R.turn((e.clientX - was.x) * 0.007);
    if (r.pointers.size === 2 && r.pinch > 0) {
      const [a, b] = [...r.pointers.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      setZoom(r.zoom * (d / r.pinch));
      r.pinch = d;
    }
  }
  function stageUp(e: React.PointerEvent) {
    const r = rt.current;
    r.pointers.delete(e.pointerId);
    r.pinch = 0;
    if (e.pointerType === "mouse") r.mouse = false;
  }

  // touch joystick
  /** The stick is floating: it appears under the thumb anywhere in the wide area, and steers by how far the thumb moves from there. */
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const joyMove = (e: React.PointerEvent, start = false) => {
    const el = joyEl.current;
    if (!el) return;
    if (start) {
      el.style.transform = "";
      const b0 = el.getBoundingClientRect();
      const zone = (e.currentTarget as HTMLElement).getBoundingClientRect();
      // keep the whole stick inside the area
      const cx = Math.min(zone.right - b0.width / 2, Math.max(zone.left + b0.width / 2, e.clientX));
      const cy = Math.min(zone.bottom - b0.height / 2, Math.max(zone.top + b0.height / 2, e.clientY));
      joyOrigin.current = { x: cx, y: cy };
      el.style.transform = `translate(${cx - (b0.left + b0.width / 2)}px, ${cy - (b0.top + b0.height / 2)}px)`;
      el.classList.add("on");
    }
    const o = joyOrigin.current;
    if (!o) return;
    const r = el.offsetWidth / 2;
    let x = (e.clientX - o.x) / r;
    let y = (e.clientY - o.y) / r;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    // full speed at ~60% of the stick, with a small smooth deadzone: short thumb moves already steer
    const mag = Math.min(1, Math.max(0, (l - 0.08) / 0.52));
    const lc = Math.max(Math.min(l, 1), 1e-6);
    rt.current.joy = { x: (x / lc) * mag, y: (y / lc) * mag };
    const knob = el.firstElementChild as HTMLElement | null;
    if (knob) knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
  };
  const joyEnd = () => {
    rt.current.joy = { x: 0, y: 0 };
    joyOrigin.current = null;
    const el = joyEl.current;
    if (!el) return;
    el.style.transform = "";
    el.classList.remove("on");
    const knob = el.firstElementChild as HTMLElement | null;
    if (knob) knob.style.transform = "";
  };

  const pickPerk = (id: string) => {
    const S = rt.current.S;
    if (!S) return;
    sfx.pick();
    choosePerk(S, id);
    rt.current.endT = 0;
    setScreen("play");
  };

  const hpColor = (v: number) => (v > 0.5 ? "#4cd964" : v > 0.25 ? "#ffb020" : "#ff453a");

  /* ---------------------------------------------------------------- menu */

  padHk.current = { togglePause: () => setPausedBoth(!rt.current.paused), cycleView };

  if (!inGame) {
    return (
      <div className="ab-menu">
        <header className="ab-hero">
          <div className="ab-hero-t">
            <span className="ab-hero-eye">{t("রিয়েল-টাইম পোকেমন লড়াই", "REAL-TIME POKÉMON BATTLES")}</span>
            <h2>{t("অ্যারেনা ব্রল", "Arena Brawl")}</h2>
          </div>
          <div className="ab-hero-b">
            <button type="button" className="ab-pill" onClick={() => setGuide(true)}><span aria-hidden>📖</span> {t("গাইড", "Guide")}</button>
            <button type="button" className="ab-pill" onClick={() => setManual(true)}><span aria-hidden>🎮</span> {t("কীভাবে খেলবেন", "How to play")}</button>
          </div>
        </header>
        <ArenaGuide open={guide} onClose={() => setGuide(false)} />
        <ArenaManual open={manual} onClose={() => setManual(false)} pad={padName} />
        <div className="ab-modes">
          <div style={{ gridColumn: "1 / -1", fontSize: 12, letterSpacing: ".08em", textTransform: "uppercase", opacity: 0.7, margin: "6px 2px 0" }}>{t("ক্লাসিক", "Classic")}</div>
          <button type="button" className={`ab-mode ${mode === "survival" && !raid && !attack ? "on" : ""}`} onClick={() => { setMode("survival"); setRaid(false); setDaily(false); setDraft(false); setAttack(false); }}>
            <b>{t("সারভাইভাল", "Survival")}</b>
            <span>{t("ওয়েভের পর ওয়েভ। প্রতি ওয়েভের পর একটি পার্ক বেছে নিন। বস: ৫ম ওয়েভে মিউটু, ১০ম ওয়েভে রেকুয়াজা।", "Wave after wave. Pick a perk after each one. Bosses: Mewtwo on wave 5, Rayquaza on wave 10.")}</span>
          </button>
          <button type="button" className={`ab-mode ${mode === "quick" && !gym && !elite && !daily && !draft ? "on" : ""}`} onClick={() => { setMode("quick"); setGym(false); setElite(false); setRaid(false); setDaily(false); setDraft(false); setAttack(false); }}>
            <b>{t("কুইক ব্যাটল ৩ভি৩", "Quick Battle 3v3")}</b>
            <span>{t("তিনটি পোকেমন বেছে নিন, লড়াইয়ের মাঝে বদলান। প্রত্যেকের নিজের HP; পড়ে গেলে আর ওঠে না। তিনটিই হারালে হার।", "Pick three Pokémon and switch between them mid-fight. Each keeps its own health; a downed one stays down. Knock out all three of theirs to win.")}</span>
          </button>
          <button type="button" className={`ab-mode ${mode === "royale" ? "on" : ""}`} onClick={() => { setMode("royale"); setDaily(false); setDraft(false); setAttack(false); }}>
            <b>{t("ব্যাটল রয়্যাল", "Battle Royale")}</b>
            <span>{t("৫টি পোকেমন, একটি মাঠ, সবাই সবার শত্রু। ঝড় ধীরে ধীরে মাঠ ছোট করে।", "Five Pokémon, one arena, everyone against everyone. A storm slowly shrinks the floor.")}</span>
          </button>
          <button type="button" className={`ab-mode ${mode === "training" ? "on" : ""}`} onClick={() => { setMode("training"); setDaily(false); setDraft(false); setAttack(false); }}>
            <b>{t("ট্রেনিং গ্রাউন্ড", "Training Ground")}</b>
            <span>{t("একটি ডামি, কোনো চাপ নেই। চাল পরীক্ষা করুন: ক্ষতি, DPS, কুলডাউন ছাড়া। ডামি আপনার পছন্দের পোকেমন হতে পারে।", "A practice dummy and no pressure. Try your moves: damage numbers, DPS, no cooldowns. Pick any Pokémon as the dummy.")}</span>
          </button>
          <div style={{ gridColumn: "1 / -1", fontSize: 12, letterSpacing: ".08em", textTransform: "uppercase", opacity: 0.7, margin: "6px 2px 0" }}>{t("একক চ্যালেঞ্জ", "Solo challenges")}</div>
          <button type="button" className={`ab-mode ${mode === "quick" && gym && !elite && !daily && !draft ? "on" : ""}`} onClick={() => { setMode("quick"); setGym(true); setElite(false); setRaid(false); setDaily(false); setDraft(false); setAttack(false); }}>
            <b>{t("জিম চ্যালেঞ্জ", "Gym Challenge")}</b>
            <span>{t("আটটি জিম লিডারকে হারিয়ে ব্যাজ জিতুন, তারপর চ্যাম্পিয়ন। প্রতিটি লড়াই ৩ভি৩, লিডারের নিজের টিম ও মাঠে।", "Beat eight gym leaders in order for their badges, then the champion. Each fight is a 3v3 on the leader's own team and arena.")}</span>
          </button>
          <button type="button" className={`ab-mode ${mode === "quick" && elite && !daily && !draft ? "on" : ""}`} onClick={() => { setMode("quick"); setGym(false); setElite(true); setRaid(false); setDaily(false); setDraft(false); setAttack(false); }}>
            <b>{t("এলিট ফোর রান", "Elite Four Run")}</b>
            <span>{t("টানা পাঁচটি লড়াই: চার এলিট, তারপর চ্যাম্পিয়ন। HP ফেরে না, পড়ে গেলে পড়েই থাকে। প্রতি জয়ের পর একটি পুরস্কার বেছে নিন।", "Five fights in a row: four elites, then the champion. HP carries over and a fainted Pokémon stays down. Pick one reward after each win.")}</span>
          </button>
          <button type="button" className={`ab-mode ${mode === "survival" && raid && !attack ? "on" : ""}`} onClick={() => { setMode("survival"); setRaid(true); setAttack(false); setGym(false); setElite(false); setDaily(false); setDraft(false); }}>
            <b>{t("বস রেইড", "Boss Raid")}</b>
            <span>{t("একটি বিশাল বসের বিরুদ্ধে একা। ৬৬% ও ৩৩% HP-তে বস ঢাল তোলে, সাগরেদ ডাকে ও দ্রুত হয়। সময় শেষ হলে আরও ক্ষিপ্ত। দ্রুত হারান।", "Alone against one huge boss. At 66% and 33% HP it shields up, calls minions and speeds up; past the time limit it grows angrier. Beat it fast.")}</span>
          </button>
          <button type="button" className={`ab-mode ${mode === "quick" && draft ? "on" : ""}`} onClick={() => { setMode("quick"); setDraft(true); setAttack(false); setDaily(false); setGym(false); setElite(false); setRaid(false); if (draftTeam.length === 0 || draftTeam.length >= 3) { setDraftTeam([]); setDraftOpts(draftChoices([])); } }}>
            <b>{t("ড্রাফট রান", "Draft Run")}</b>
            <span>{t("তিনবার তিনটি এলোমেলো পোকেমন থেকে একটি বেছে টিম গড়ুন, তারপর আটটি ক্রমশ কঠিন লড়াই। HP ফেরে না। প্রতি জয়ে পার্ক বা পোশন বেছে নিন।", "Build a team by picking 1 of 3 random Pokémon, three times, then fight eight tougher and tougher opponents. HP carries over. Pick a perk or potion after each win.")}</span>
          </button>
          <button type="button" className={`ab-mode ${mode === "survival" && attack ? "on" : ""}`} onClick={() => { setMode("survival"); setAttack(true); setRaid(false); setGym(false); setElite(false); setDaily(false); setDraft(false); }}>
            <b>{t("টাইম অ্যাটাক", "Time Attack")}</b>
            <span>{t(`${ATTACK_WAVES}টি ওয়েভ যত দ্রুত সম্ভব সাফ করুন (শেষে বস)। ঘড়ি শুধু লড়াইয়ের সময় চলে, পার্ক বাছাইয়ের সময় নয়। দ্রুততম সময় সংরক্ষিত থাকে।`, `Clear ${ATTACK_WAVES} waves (the last is a boss) as fast as you can. The clock runs only while you fight, not while you pick perks. Your fastest time is kept.`)}{attackBest ? ` ${t("সেরা: ", "Best: ")}${attackBest}s` : ""}</span>
          </button>
          <button type="button" className={`ab-mode ${mode === "quick" && daily && !draft ? "on" : ""}`} onClick={() => { setMode("quick"); setDaily(true); setAttack(false); setDraft(false); setGym(false); setElite(false); setRaid(false); }}>
            <b>{t("আজকের চ্যালেঞ্জ", "Daily Challenge")}</b>
            <span>{t("আজকের জন্য সবার একই লড়াই: নির্দিষ্ট টিম, মাঠ ও একটি নিয়মের পরিবর্তন। আপনার আজকের সেরা ফলাফল সংরক্ষিত থাকে।", "Today's fight is the same for everyone: fixed teams, arena and one rule twist. Your best result of the day is kept.")}</span>
          </button>
        </div>

        {mode === "training" ? (
          <div className="ab-quick">
            <div className="ab-opt">
              <b>{t("মাঠ", "Arena")}</b>
              <div className="ab-chips">
                <button type="button" className={`ab-chip ${arena === "random" ? "on" : ""}`} onClick={() => setArena("random")}>{t("যেকোনো", "Random")}</button>
                {ARENAS.map((a) => (
                  <button key={a} type="button" className={`ab-chip ${arena === a ? "on" : ""}`} onClick={() => setArena(a)} title={ARENA_INFO[a]}>{t(ARENA_NAME[a][0], ARENA_NAME[a][1])}</button>
                ))}
              </div>
              <small>{t("সব পোকেমন খোলা। খেলার মধ্যে ডামি বদলানো যায়।", "Every Pokémon is open here. You can change the dummy while you play.")}</small>
            </div>
          </div>
        ) : null}
        {mode === "quick" ? (
          <div className="ab-quick">
            <div className="ab-team">
              {team.map((id, i) => (
                <button key={i} type="button" className={`ab-slot ${slot === i ? "on" : ""}`} onClick={() => { sfx.pick(); setSlot(i); setPick(team[i]!); }}>
                  <Sprite info={{ id, num: speciesOf(id).num, types: speciesOf(id).types }} still alt={speciesOf(id).name} style={{ width: 52, height: 52 }} />
                  <b>{i + 1}. {speciesOf(id).name}</b>
                  <small>{slot === i ? t("এখন বাছাই হচ্ছে ↓", "choosing below ↓") : t("চাপুন বদলাতে", "tap to change")}</small>
                </button>
              ))}
            </div>
            {mode === "quick" && draft ? (
              <div className="ab-opt">
                <b>{t("ড্রাফট রান", "Draft Run")} · {t("সেরা", "Best")} {draftRec.best}/{DRAFT_FIGHTS} · {t("সম্পূর্ণ", "Clears")} {draftRec.clears}</b>
                <small style={{ display: "block", margin: "4px 0" }}>{t("আপনার টিম: ", "Your team: ")}{draftTeam.length ? draftTeam.map((id) => speciesOf(id).name).join(", ") : "—"} ({draftTeam.length}/3)</small>
                {draftTeam.length < 3 ? (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                    {draftOpts.map((id) => (
                      <button key={id} type="button" className="ab-chip" style={{ padding: 8 }} onClick={() => { sfx.pick(); const nt = [...draftTeam, id]; setDraftTeam(nt); setDraftOpts(nt.length < 3 ? draftChoices(nt) : []); }}>
                        <Sprite info={{ id, num: speciesOf(id).num, types: speciesOf(id).types }} still alt={speciesOf(id).name} style={{ width: 52, height: 52 }} />
                        <b style={{ display: "block" }}>{speciesOf(id).name}</b>
                        <small>{speciesOf(id).types.join(" / ")}</small>
                      </button>
                    ))}
                  </div>
                ) : (
                  <button type="button" className="ab-btn ghost" onClick={() => { setDraftTeam([]); setDraftOpts(draftChoices([])); }}>{t("নতুন করে ড্রাফট", "Redraft")}</button>
                )}
              </div>
            ) : null}
            {mode === "quick" && daily ? (
              <div className="ab-opt">
                {(() => {
                  const tw = TWISTS.find((x) => x.id === dailyDay.twist)!;
                  return (
                    <>
                      <b>{t("আজকের চ্যালেঞ্জ", "Today's challenge")} · {dailyDay.date}</b>
                      <small style={{ display: "block", margin: "4px 0" }}>{tw.icon} <b>{t(tw.name[1], tw.name[0])}</b> — {t(tw.desc[1], tw.desc[0])}</small>
                      <small style={{ display: "block" }}>{t("আপনার টিম: ", "Your team: ")}{dailyDay.picks.map((p) => speciesOf(p.species).name).join(", ")}</small>
                      <small style={{ display: "block" }}>{t("প্রতিপক্ষ: ", "Opponent: ")}{dailyDay.foeNames.join(", ")}</small>
                      <small style={{ display: "block" }}>{dailyBest ? `${t("আজকের সেরা: ", "Best today: ")}${dailyBest.left}/3 · ${dailyBest.time}s` : t("আজ এখনো জেতেননি", "Not won yet today")}</small>
                      {dailyBoard && dailyBoard.day === dailyDay.date ? (
                        <div style={{ marginTop: 6 }}>
                          <small><b>{t("আজকের স্কোরবোর্ড", "Today's leaderboard")}</b> · {dailyBoard.total} {t("জন", "players")}</small>
                          {dailyBoard.top.length === 0 ? <small style={{ display: "block" }}>{t("এখনো কেউ জেতেনি — প্রথম হোন!", "Nobody has won yet — be the first!")}</small> : null}
                          {dailyBoard.top.map((r, k) => <small key={r.memberId} style={{ display: "block", fontWeight: r.you ? 700 : 400 }}>#{k + 1} {r.name} · {r.left}/3 · {r.time}s</small>)}
                          {dailyBoard.mine && dailyBoard.mine.rank > 10 ? <small style={{ display: "block", fontWeight: 700 }}>#{dailyBoard.mine.rank} {dailyBoard.mine.name} · {dailyBoard.mine.left}/3 · {dailyBoard.mine.time}s</small> : null}
                        </div>
                      ) : null}
                    </>
                  );
                })()}
              </div>
            ) : null}
            {mode === "survival" && raid ? (
              <div className="ab-opt">
                <b>{t("বস বেছে নিন", "Choose the boss")}</b>
                <div className="ab-chips">
                  {RAID_BOSSES.map((b, bi) => (
                    <button key={b.id} type="button" className={`ab-chip ${raidSel === bi ? "on" : ""}`} onClick={() => { sfx.pick(); setRaidSel(bi); }}>{speciesOf(b.boss).name} · {b.limit}s</button>
                  ))}
                </div>
              </div>
            ) : null}
            {elite ? (
              <div className="ab-opt">
                <b>{t("এলিট ফোর", "Elite Four")} · {t("সেরা", "Best")} {eliteRec.best}/5 · {t("জয়", "Clears")} {eliteRec.clears}</b>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 8 }}>
                  {ELITE.map((g) => (
                    <div key={g.id} className="ab-chip" style={{ textAlign: "left", padding: 8, borderColor: g.colour }}>
                      <div style={{ fontSize: 22 }}>{g.badge}</div>
                      <b>{t(g.title[1], g.title[0])}</b>
                      <small style={{ display: "block" }}>{t(g.name[1], g.name[0])} · {g.type}</small>
                      <small style={{ display: "block", opacity: 0.8 }}>{g.team.map((m) => speciesOf(m.species).name).join(", ")}</small>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {gym && !elite ? (
              <div className="ab-opt">
                <b>{t("জিম", "Gyms")} · {badges.filter((n) => n < 8).length}/8 {t("ব্যাজ", "badges")}</b>
                <div className="ab-gyms" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 8 }}>
                  {ALL_GYMS.map((g, gi) => {
                    const open = gi < 8 ? gymOpen(gi, badges) : badges.filter((n) => n < 8).length >= 8;
                    const won = badges.includes(gi);
                    return (
                      <button key={g.id} type="button" disabled={!open} className={`ab-chip ${gymSel === gi ? "on" : ""}`} onClick={() => { sfx.pick(); setGymSel(gi); }} style={{ textAlign: "left", padding: 8, borderColor: gymSel === gi ? g.colour : undefined, opacity: open ? 1 : 0.45 }}>
                        <div style={{ fontSize: 22 }}>{open ? g.badge : "🔒"} {won ? "✅" : ""}</div>
                        <b>{t(g.title[1], g.title[0])}</b>
                        <small style={{ display: "block" }}>{t(g.name[1], g.name[0])} · {g.type}</small>
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const g = ALL_GYMS[gymSel]!;
                  const open = gymSel < 8 ? gymOpen(gymSel, badges) : badges.filter((n) => n < 8).length >= 8;
                  return (
                    <small>
                      {open ? <>“{t(g.line[1], g.line[0])}” — {t(g.name[1], g.name[0])}. {g.team.map((m) => speciesOf(m.species).name).join(", ")}.</> : t("আগের জিম জিতলে এটি খুলবে।", "Win the gym before it to open this one.")}
                    </small>
                  );
                })()}
              </div>
            ) : null}
            {!gym && !elite && !daily && !draft ? (
            <>
            <div className="ab-opt">
              <b>{t("মাঠ", "Arena")}</b>
              <div className="ab-chips">
                <button type="button" className={`ab-chip ${arena === "random" ? "on" : ""}`} onClick={() => setArena("random")}>{t("যেকোনো", "Random")}</button>
                {ARENAS.map((a) => (
                  <button key={a} type="button" className={`ab-chip ${arena === a ? "on" : ""}`} onClick={() => setArena(a)} title={ARENA_INFO[a]}>{t(ARENA_NAME[a][0], ARENA_NAME[a][1])}</button>
                ))}
              </div>
              <small>{arena === "random" ? t("প্রতিবার একটি মাঠ বাছা হবে।", "A different arena each time.") : ARENA_INFO[arena]}</small>
            </div>
            <div className="ab-opt">
              <b>{t("কঠিনতা", "CPU difficulty")}</b>
              <div className="ab-chips">
                {(["easy", "normal", "hard"] as Level[]).map((l) => (
                  <button key={l} type="button" className={`ab-chip ${level === l ? "on" : ""}`} onClick={() => setLevel(l)}>{t(LEVEL_NAME[l][0], LEVEL_NAME[l][1])}</button>
                ))}
              </div>
              <small>{level === "easy" ? t("দুর্বল ও ধীর শত্রু, কম ড্যামেজ, বদলায় না।", "Weaker, slower foes that hit softer and never swap.") : level === "normal" ? t("সমান সমান লড়াই।", "An even fight.") : t("শক্ত, চটপটে, পাল্টা ডজ করে ও আহত হলে বদলে নেয়।", "Tougher, quicker foes that dodge and pull back when hurt.")}</small>
            </div>
            </>
            ) : null}
          </div>
        ) : null}
        <RosterPicker pick={pick} onPick={(id) => { setPick(id); if (mode === "quick") setTeam((tm) => tm.map((x, i) => (i === slot ? id : x))); }} isLocked={(s) => (mode !== "training" && !unlocked(s.unlock)) || (mode === "quick" && team.some((x, i) => i !== slot && x === s.id))} />

        <div className="ab-detail">
          <h3>{sp.name}</h3>
          <div style={{ fontSize: 13, opacity: 0.8 }}>{sp.blurb}</div>
          <div className="ab-loco">
            <span>{LOCO_LABEL[locoOf(sp)].icon}</span> {t(LOCO_LABEL[locoOf(sp)].bn, LOCO_LABEL[locoOf(sp)].en)}
            {isSwimmer(sp) && locoOf(sp) !== "surf" ? <> · <span>🌊</span> {t("পানিতে দ্রুত", "Fast in water")}</> : null}
            {sp.id === "garchomp" || sp.id === "excadrill" ? <> · <span>⛏️</span> {t("গড়ানোর সময় মাটির নিচে ঢোকে", "Burrows when it rolls")}</> : null}
          </div>
          <MovePicker species={pick} moves={moves} onChange={(m) => { setMoves(m); saveMoves(pick, m); }} />
          <AbilityPicker species={pick} value={ability} onChange={(id) => { sfx.pick(); setAbility(id); saveAbility(pick, id); }} />
          <div className="ab-mvlist">
            {moves.map((id, i) => {
              const mv = MOVES[id]!;
              return (
                <div key={id}>
                  <b style={{ display: "flex", alignItems: "center", gap: 6 }}><TypeIcon type={mv.type} size={14} />{i + 1}. {mv.name}</b>
                  <span style={{ opacity: 0.75 }}>{mv.desc}</span>
                </div>
              );
            })}
          </div>

          <div className="ab-gim">
            <b>{t("ব্যাটল জিমিক", "Battle gimmick")}</b>
            <div className="ab-gim-row">
              {(["awaken", "mega", "zmove", "dynamax", "tera"] as GimmickKind[]).map((g) => {
                const ok = avail.includes(g);
                const info = gimInfo(g, isOriginSpecies(pick));
                return (
                  <button key={g} type="button" disabled={!ok} className={`ab-gbtn ${gimmick === g ? "on" : ""}`} onClick={() => { sfx.pick(); setGimmick(g); }} title={ok ? "" : t("এই পোকেমনের মেগা রূপ নেই", "This Pokémon has no Mega form")}>
                    <span>{info.icon}</span>
                    <em>{t(info.bn, g === "dynamax" && GMAX.has(pick) ? "Gigantamax" : info.label)}</em>
                  </button>
                );
              })}
            </div>
            <p>{t(gimInfo(gimmick, isOriginSpecies(pick)).blurbBn, gimInfo(gimmick, isOriginSpecies(pick)).blurb)}</p>
            {gimmick === "mega" && forms.length ? (
              <div className="ab-chips">
                {forms.map((m) => (
                  <button key={m.id} type="button" className={`ab-chip ${megaId === m.id ? "on" : ""}`} onClick={() => setMegaId(m.id)}>
                    {m.name}
                    {m.z ? " Z" : ""}
                    {m.za ? <small> Z-A</small> : null}
                  </button>
                ))}
              </div>
            ) : null}
            {gimmick === "tera" ? (
              <div className="ab-chips">
                {TERA_TYPES.map((ty) => (
                  <button key={ty} type="button" className={`ab-chip ty ${teraType === ty ? "on" : ""}`} onClick={() => setTeraType(ty)} title={ty}>
                    <TypeIcon type={ty} size={16} />
                  </button>
                ))}
                <span className="ab-chip-name">{t("টেরা টাইপ", "Tera type")}: {teraType}</span>
              </div>
            ) : null}
            {gimmick === "dynamax" ? <p className="ab-note">{GMAX.has(pick) ? t("এই পোকেমন গিগান্টাম্যাক্স হতে পারে: বিশেষ রূপ ও শেষে বিস্ফোরণ।", "This Pokémon can Gigantamax: a special form and a blast at the end.") : t("সাধারণ ডায়নাম্যাক্স।", "Plain Dynamax for this Pokémon.")}</p> : null}
            {gimmick === "zmove" ? <p className="ab-note">{t("আপনার জেড-মুভ", "Your Z-Move")}: <b>{(Z_SIGNATURE[pick]?.name ?? Z_MOVES[sp.types[0] ?? "Normal"]?.name) ?? ""}</b></p> : null}
          </div>

          <div className="ab-gimmicks">
            <b>{t("মাঠের চমক", "Arena gimmicks")}</b>
            <div><span>⚡</span> <em>{t("জিমিক গেজ (Q)", "Gimmick gauge (Q)")}</em> {t("ড্যামেজ দিলে ও ঠিক সময়ে গড়ালে গেজ ভরে। পূর্ণ হলে Q চাপুন: আপনার বেছে নেওয়া জিমিক চালু হয়।", "Dealing damage and perfect dodges fill the gauge. When full, press Q to use the gimmick you picked.")}</div>
            <div><span>🎁</span> <em>{t("পিকআপ", "Pickups")}</em> {t("বেরি, এনার্জি অর্ব, স্পিড বুট ও পাওয়ার ক্রিস্টাল মাঠে পড়ে। ছুঁয়ে নিন।", "Berries, Energy Orbs, Speed Boots and Power Crystals appear on the floor. Walk over them.")}</div>
            <div><span>🌦️</span> <em>{t("আবহাওয়া", "Weather")}</em> {t("রোদে আগুন, বৃষ্টিতে জল ও বিদ্যুৎ জোরালো। বালুঝড় ও শিলাবৃষ্টি বেশিরভাগ পোকেমনকে ক্ষয় করে।", "Sun boosts Fire, rain boosts Water and Electric. Sand and hail wear most Pokémon down.")}</div>
            <div><span>🧱</span> <em>{t("বাধা", "Obstacles")}</em> {t("কাঠের বাক্স ভাঙা যায় (মাঝেমধ্যে পিকআপ দেয়); পিলার, পাথর ও ক্রিস্টাল পথ ও গুলি আটকায়। ওড়া ও ভাসা পোকেমন নিচু বাধা পার হয়।", "Wooden crates break (and sometimes drop a pickup); pillars, rocks and crystals block the way and your shots. Flyers and floaters pass over the low ones.")}</div>
            <div><span>🕳️</span> <em>{t("গর্ত ও পানি", "Pits & water")}</em> {t("মাটির পোকেমন গর্ত পার হতে পারে না: ধাক্কা দিয়ে ফেলে দিন! সাঁতারুরা পানিতে দ্রুত, বাকিরা ধীর।", "Ground Pokémon cannot cross a pit: knock them in! Swimmers are fast in water, everyone else wades.")}</div>
            <div><span>🏟️</span> <em>{t("মাঠ", "Stages")}</em> {t("ঘাসের মাঠ, পাথরের আখড়া, ধুলোর মাঠ — আর বসের সময় অতল গর্তসহ ক্রিস্টাল গুহা।", "A grass pitch, a stone arena, a dirt field — and the crystal cave with its bottomless pit for the bosses.")}</div>
            <div><span>🌩️</span> <em>{t("বজ্র", "Lightning")}</em> {t("ওয়েভ ৩ থেকে আকাশ থেকে হলুদ বৃত্তে বজ্র পড়ে। সরে যান।", "From wave 3, lightning falls in yellow circles. Step out of them.")}</div>
          </div>

          <div className="ab-help">
            <kbd>W A S D</kbd> / <kbd>↑ ← ↓ →</kbd> {t("চলুন", "move")} · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> {t("চাল", "moves")} · <kbd>Space</kbd> {t("গড়ান", "dodge roll")} · <kbd>R</kbd> {t("বিশেষ চলন (টাইপ অনুযায়ী)", "type move (hop, dig, swim, fly…)")} · <kbd>Q</kbd> {t("জিমিক", "gimmick")} · <kbd>+</kbd> <kbd>−</kbd> / {t("মাউস হুইল", "mouse wheel")} {t("জুম", "zoom")} · <kbd>F</kbd> {t("ফুল স্ক্রিন", "full screen")} · <kbd>P</kbd> {t("বিরতি", "pause")}
            <br />
            {t("ফোনে: ফোন আড়াআড়ি ঘোরালে নিজে থেকে ফুল স্ক্রিন হয়। বাঁ দিকে জয়স্টিক, ডান দিকে চালের বোতাম, দুই আঙুলে জুম।", "On a phone: turn it sideways and it goes full screen by itself. Joystick on the left, move buttons on the right, pinch with two fingers to zoom.")}
            <br />
            <kbd>V</kbd> {t("দৃশ্য বদলান: উপর থেকে, তৃতীয় ব্যক্তি, প্রথম ব্যক্তি। শেষ দুটিতে ক্যামেরা নিজে কাছের শত্রুর দিকে ঘোরে; নিজে ঘোরাতে ← → চাপুন, মাউস পর্দার ধারে নিন, বা ফোনে পর্দায় আঙুল টেনে ঘোরান। W A S D ক্যামেরা যেদিকে তাকায় সেই হিসাবে চলে।", "switch the view: top-down, third person, first person. In the last two the camera turns to the nearest foe by itself; to look around press ← →, move the mouse to the screen edge, or drag a finger across the screen on a phone. W A S D move relative to where you look.")}
            <br />
            {t("লাল ও হলুদ বৃত্ত বা রেখা দেখলে সরে যান। ঠিক সময়ে গড়ালে ‘পারফেক্ট ডজ’: সময় ধীর হয়, পরের আঘাত জোরালো। আলাদা আলাদা চাল পরপর চালালে কম্বো।", "Move out of anything shown in red or yellow. Roll through an attack for a PERFECT DODGE: time slows and your next hits hit harder. Chain different moves for a combo.")}
          </div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>
            {t("সেরা", "Best")}: {t("ওয়েভ", "wave")} {save.bestWave} · {t("স্কোর", "score")} {save.bestScore} · {t("রয়্যাল জয়", "royale wins")} {save.royaleWins}/{save.royalePlays}
          </div>
          <div><button type="button" className="ab-btn" disabled={(mode === "quick" && draft && draftTeam.length < 3) || (mode === "quick" && gym && !elite && !daily && !draft && !(gymSel < 8 ? gymOpen(gymSel, badges) : badges.filter((n) => n < 8).length >= 8))} onClick={start}>{mode === "quick" && gym ? t("জিমে লড়ুন", "Challenge the gym") : t("লড়াই শুরু", "Start the fight")}</button></div>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------------- game */

  const pct = hud ? hud.hp / hud.max : 1;
  const fld = hud && hud.field !== "none" ? FIELDS[hud.field] : null;
  const padBtn = (i: number, cls: string) => {
    const cur = hud?.moves[i];
    const id = cur?.id ?? moves[i]!;
    const mv = cur ? { name: cur.name, type: cur.type } : MOVES[moves[i]!]!;
    const f = hud?.cds[i] ?? 0;
    return (
      <button
        key={id}
        type="button"
        className={`ab-pb ${cls} ${f <= 0 ? "ready" : ""}`}
        style={{ ["--c" as string]: TYPE_COLOR[mv.type] ?? "#fff", ["--f" as string]: Math.min(1, f) }}
        aria-label={mv.name}
        {...aimHandlers(rt.current, i)}
      >
        <span className="pb-ic"><TypeIcon type={mv.type} size={26} /></span>
        <span className="pb-nm">{mv.name}</span>
        <span className="pb-ky">{KEYS[i]}</span>
        {f > 0 ? <span className="pb-cd">{(hud?.cdLeft[i] ?? 0).toFixed(hud && hud.cdLeft[i]! < 10 ? 1 : 0)}</span> : null}
      </button>
    );
  };

  return (
    <div className="ab">
      <div ref={shell} className={`ab-shell ${fs ? "fs" : ""}`} onContextMenu={(e) => e.preventDefault()}>
        <div ref={stage} className="ab-stage" onPointerDown={stageDown} onPointerMove={stageMove} onPointerUp={stageUp} onPointerCancel={stageUp} onPointerLeave={(e) => { if (e.pointerType === "mouse") { rt.current.mouse = false; rt.current.aim = null; rt.current.mfx = -1; } }}>
          <canvas ref={canvas} />
        </div>

        {photo && rt.current.R && canvas.current ? <PhotoMode R={rt.current.R} canvas={canvas.current} t={t} onClose={closePhoto} onSpeed={photoSpeed} onStep={photoStep} /> : null}

        {hud && !photo ? (
          <div className="ab-hud">
            <div className="ab-me">
              <b>{hud.formName ?? hud.name}</b>
              <small className="ab-abn">{hud.ability}</small>
              <small>{Math.ceil(hud.hp)} / {hud.max}</small>
              <div className="ab-bar">
                <i className="ghost" style={{ width: `${Math.max(0, (hud.ghost / hud.max) * 100)}%` }} />
                <i className="fill" style={{ width: `${Math.max(0, pct * 100)}%`, background: hpColor(pct) }} />
              </div>
              {hud.gimmickT > 0 ? <div className="ab-awk">{gimInfo(hud.gimmick, hud.origin).icon} {t(gimInfo(hud.gimmick, hud.origin).bn, gimInfo(hud.gimmick, hud.origin).short)} {hud.gimmickT.toFixed(1)}s</div> : null}
            </div>
            {hud.pill ? <div className={`ab-pill ${hud.pill}`}>{hud.pill === "prep" ? t("আক্রমণ তৈরি হচ্ছে", "Preparing attack") : hud.pill === "ult" ? t("ক্রোধ পূর্ণ! আলটিমেট ছাড়ুন (Q)", "Fury is full! Unleash your ultimate") : hud.pill === "finish" ? t("শেষ আঘাত!", "Finishing blow!") : t("রিচার্জ হচ্ছে", "Recharging")}</div> : null}
            <div className="ab-top">
              {rt.current.mode === "training" ? <>{t("ট্রেনিং গ্রাউন্ড", "Training Ground")}</> : rt.current.mode === "survival" ? (hud.attack ? <>{t("টাইম অ্যাটাক", "Time Attack")} · {t("ওয়েভ", "Wave")} {hud.wave}/{hud.attack.waves} · {hud.attack.t.toFixed(1)}s</> : hud.raid ? <>{t("বস রেইড", "Boss Raid")} · {t("ধাপ", "Phase")} {hud.raid.phase}/3</> : <>{t("ওয়েভ", "Wave")} {hud.wave}</>) : rt.current.mode === "quick" ? <>{t("৩ভি৩", "3v3")} · {hud.arena ? t(ARENA_NAME[hud.arena][0], ARENA_NAME[hud.arena][1]) : ""} · {hud.level ? t(LEVEL_NAME[hud.level][0], LEVEL_NAME[hud.level][1]) : ""}</> : <>{t("ব্যাটল রয়্যাল", "Battle Royale")}</>}
              {hud.train ? null : <span>{t("শত্রু", "Foes")} {hud.foes}</span>}
              {hud.train ? null : <span className="sc">★ {hud.score}</span>}
              {fld ? <span title={t(fld.bn, fld.name)}>{fld.icon}<i className="wx"> {t(fld.bn, fld.name)}</i></span> : null}
            </div>
            {hud.raid ? (
              <div style={{ position: "absolute", left: "50%", top: 44, transform: "translateX(-50%)", width: "min(420px,70%)", zIndex: 8, pointerEvents: "none", textAlign: "center", color: "#fff", fontSize: 12 }}>
                <div style={{ textShadow: "0 1px 3px #000" }}>{hud.raid.name} · {hud.raid.enrage > 0 ? t("ক্ষিপ্ত! ", "ENRAGED ") : ""}{Math.ceil(hud.raid.left)}s</div>
                <div style={{ height: 10, borderRadius: 6, background: "rgba(0,0,0,.55)", border: "1px solid rgba(255,255,255,.35)", overflow: "hidden" }}>
                  <div style={{ width: `${Math.max(0, Math.min(100, (hud.raid.hp / hud.raid.max) * 100))}%`, height: "100%", background: hud.raid.enrage > 0 ? "#ff3d3d" : hud.raid.phase === 3 ? "#ff8a3d" : hud.raid.phase === 2 ? "#ffd23d" : "#8aff6a", transition: "width .2s" }} />
                </div>
              </div>
            ) : null}
            {hud.train ? <TrainPanel hud={hud.train} getS={() => rt.current.S} t={t} onPhoto={openPhoto} /> : null}
            {hud.squad ? (
              <div className="ab-squad">
                <div className="ab-foes">
                  {hud.foeSquad!.map((f, i) => (
                    <i key={i} className={`${f.alive ? "" : "dead"} ${f.active ? "act" : ""}`}><u style={{ width: `${f.alive ? Math.max(0, (f.hp / f.max) * 100) : 0}%` }} /></i>
                  ))}
                </div>
                <div className="ab-sqrow">
                  {hud.squad.map((m, i) => (
                    <button key={i} type="button" disabled={!m.alive || m.active || (hud.swapCd ?? 0) > 0} className={`ab-sq ${m.active ? "act" : ""} ${m.alive ? "" : "dead"}`} onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); rt.current.swapQ = i; }} aria-label={m.name} title={`${m.name} (${"ZXC"[i]})`}>
                      <Sprite info={{ id: team[i] ?? "", num: speciesOf(team[i] ?? "").num, types: speciesOf(team[i] ?? "").types }} still alt={m.name} style={{ width: 34, height: 34 }} />
                      <span className="sq-bar"><u style={{ width: `${m.alive ? Math.max(0, (m.hp / m.max) * 100) : 0}%`, background: hpColor(m.hp / m.max) }} /></span>
                      <span className="sq-ky">{"ZXC"[i]}</span>
                    </button>
                  ))}
                </div>
                {(hud.swapCd ?? 0) > 0 ? <small className="sq-cd">{t("বদল", "swap")} {hud.swapCd!.toFixed(1)}s</small> : null}
              </div>
            ) : null}
            {hud.combo > 1 ? <div className="ab-combo pulse">{t("কম্বো", "COMBO")} ×{hud.combo}</div> : null}

            <div className="ab-tools">
              <button type="button" className="ab-ic tilt" onClick={() => cycleView()} aria-label={t("দৃশ্য: উপর থেকে / তৃতীয় ব্যক্তি / প্রথম ব্যক্তি", "View: top-down / third person / first person")} title="V">{view === "top" ? t("উপর", "Top") : view === "third" ? t("৩য়", "3rd") : t("১ম", "1st")}</button>
              {view === "top" ? <button type="button" className="ab-ic tilt" onClick={() => cycleTilt()} aria-label={t("ক্যামেরা কোণ", "Camera angle")} title="T">{tilt}°</button> : null}
              <button type="button" className="ab-ic tilt" onClick={togglePmd} aria-label={t("স্প্রাইট: PMD / SDN (Showdown)", "Sprites: PMD / SDN (Showdown)")} title={t("স্প্রাইট বদলান", "Switch sprites")}>{pmdOn ? "PMD" : "SDN"}</button>
              <button type="button" className="ab-ic" onClick={() => setZoom(zoom - 0.15)} aria-label={t("ছোট করুন", "Zoom out")}><ZoomOut size={16} /></button>
              <button type="button" className="ab-ic wide" onClick={() => setZoom(ZOOM0)} aria-label={t("জুম রিসেট", "Reset zoom")}>×{zoom.toFixed(2).replace(/\.?0+$/, "")}</button>
              <button type="button" className="ab-ic" onClick={() => setZoom(zoom + 0.15)} aria-label={t("বড় করুন", "Zoom in")}><ZoomIn size={16} /></button>
              <button type="button" className="ab-ic" onClick={() => (fs ? exitFs() : void enterFs(false))} aria-label={fs ? t("ফুল স্ক্রিন থেকে বের হন", "Exit full screen") : t("ফুল স্ক্রিন", "Full screen")}>{fs ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
              <MusicControl t={t} />
              <button type="button" className="ab-ic" onClick={() => { const v = !sfx.isMuted(); sfx.setMuted(v); setMuted(v); }} aria-label={t("শব্দ", "Sound")}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
              <button type="button" className="ab-ic" onClick={() => setPausedBoth(!paused)} aria-label={t("বিরতি", "Pause")}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
            </div>

            <div className="ab-ctl">
            <div className="ab-joyzone" onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); joyMove(e, true); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture?.(e.pointerId)) joyMove(e); }} onPointerUp={joyEnd} onPointerCancel={joyEnd} />
            <div ref={joyEl} className="ab-joy">
              <i />
            </div>

            <div className="ab-pad">
              {padBtn(0, "m1")}
              {padBtn(1, "m2")}
              {padBtn(2, "m3")}
              {padBtn(3, "m4")}
              <button
                type="button"
                className={`ab-pb dodge ${(hud.dodge ?? 0) <= 0 ? "ready" : ""}`}
                style={{ ["--c" as string]: "#7fe3ff", ["--f" as string]: Math.min(1, hud.dodge) }}
                aria-label={t("গড়ান", "Dodge")}
                onPointerDown={(e) => { e.preventDefault(); rt.current.dodge = true; }}
              >
                <span className="pb-ic">🌀</span>
                <span className="pb-nm">{t("গড়ান", "Roll")}</span>
                <span className="pb-ky">Space</span>
                {hud.dodge > 0 ? <span className="pb-cd">{hud.dodgeLeft.toFixed(1)}</span> : null}
              </button>
              {hud.movAlt ? (
                <button
                  type="button"
                  className="ab-pb mobsw"
                  style={{ ["--c" as string]: TYPE_COLOR[hud.movAlt.type] ?? "#fff" }}
                  aria-label={hud.movAlt.name}
                  title={hud.movAlt.name}
                  onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); rt.current.movSel = 1 - rt.current.movSel; }}
                >
                  <span className="pb-ic">{hud.movAlt.icon}</span>
                  <span className="pb-ky">G ⇄</span>
                </button>
              ) : null}
              <button
                type="button"
                className={`ab-pb mob ${(hud.mov ?? 0) <= 0 && !hud.movOn ? "ready" : ""} ${hud.movOn ? "on" : ""}`}
                style={{ ["--c" as string]: TYPE_COLOR[hud.movType] ?? "#bfe", ["--f" as string]: hud.movOn ? 0 : Math.min(1, hud.mov ?? 0) }}
                aria-label={hud.movName}
                title={hud.movDesc}
                onPointerDown={(e) => { e.preventDefault(); rt.current.mov = true; }}
              >
                <span className="pb-ic">{hud.movIcon}</span>
                <span className="pb-nm">{hud.movName}</span>
                <span className="pb-ky">R</span>
                {(hud.mov ?? 0) > 0 && !hud.movOn ? <span className="pb-cd">{(hud.movLeft ?? 0).toFixed(1)}</span> : null}
              </button>
              <button
                type="button"
                className={`ab-pb fin ${hud.fin > 0 ? "show" : ""}`}
                style={{ ["--c" as string]: "#ffd54a" }}
                aria-label={t("কম্বো ফিনিশার", "Combo finisher")}
                onPointerDown={(e) => { e.preventDefault(); rt.current.fin = true; }}
              >
                <span className="pb-ic">💥</span>
                <span className="pb-nm">{t("ফিনিশ", "FINISH")}</span>
                <span className="pb-ky">E</span>
              </button>
              <button
                type="button"
                className={`ab-pb ult ${hud.ult >= 100 && hud.gimmickT <= 0 ? "ready full" : ""}`}
                style={{ ["--c" as string]: "#ffd54a", ["--f" as string]: hud.gimmickT > 0 ? 0 : 1 - Math.min(1, hud.ult / 100) }}
                aria-label={t(gimInfo(hud.gimmick, hud.origin).bn, gimInfo(hud.gimmick, hud.origin).label)}
                onPointerDown={(e) => { e.preventDefault(); rt.current.ult = true; }}
              >
                <span className="pb-ic">{gimInfo(hud.gimmick, hud.origin).icon}</span>
                <span className="pb-nm">{hud.gimmickT > 0 ? `${hud.gimmickT.toFixed(0)}s` : hud.ult >= 100 ? gimInfo(hud.gimmick, hud.origin).short : `${Math.floor(hud.ult)}%`}</span>
                <span className="pb-ky">Q</span>
              </button>
            </div>
            </div>
          </div>
        ) : null}

        <ArenaManual open={manual} onClose={() => setManual(false)} pad={padName} />
        {padNote && screen === "play" ? (
          <div role="status" style={{ position: "absolute", left: "50%", top: 12, transform: "translateX(-50%)", zIndex: 30, padding: "8px 16px", borderRadius: 999, background: "rgba(12,16,22,.85)", border: "1px solid rgba(201,176,138,.5)", color: "#e6ddd0", fontSize: 13, pointerEvents: "none" }}>
            {t("কন্ট্রোলার সংযুক্ত: ", "Controller connected: ")}{padName}
          </div>
        ) : null}
        {paused && screen === "play" ? (
          <div className="ab-ov">
            <div>
              <h2>{t("বিরতি", "Paused")}</h2>
              <div className="ab-row">
                <button type="button" className="ab-btn" onClick={() => setPausedBoth(false)}>{t("চালিয়ে যান", "Resume")}</button>
                <button type="button" className="ab-btn ghost" onClick={() => setManual(true)}>{t("নির্দেশিকা", "Controls")}</button>
                <button type="button" className="ab-btn ghost" onClick={() => { cancelAnimationFrame(rt.current.raf); exitFs(); setScreen("menu"); }}>{t("মেনু", "Menu")}</button>
              </div>
            </div>
          </div>
        ) : null}

        {screen === "perks" ? (
          <div className="ab-ov">
            <div>
              <h2>{t("ওয়েভ সাফ!", "Wave cleared!")}</h2>
              <p>{t("একটি পার্ক বেছে নিন", "Pick a perk")}</p>
              <div className="ab-perks">
                {perkIds.map((id) => {
                  const pk = PERKS.find((x) => x.id === id)!;
                  return (
                    <button key={id} type="button" className="ab-perk" onClick={() => pickPerk(id)}>
                      <div className="em">{pk.icon}</div>
                      <b>{t(PERK_BN[id]?.[0] ?? pk.name, pk.name)}</b>
                      <span>{t(PERK_BN[id]?.[1] ?? pk.desc, pk.desc)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {screen === "over" && result ? (
          <div className="ab-ov">
            <div>
              <h2 style={{ color: result.win ? "#ffd54a" : "#ff8a8a" }}>
                {rt.current.mode === "royale" ? (result.win ? t("চ্যাম্পিয়ন!", "Champion!") : `${t("স্থান", "Place")} #${result.place}`) : rt.current.mode === "quick" ? (result.win ? t("জয়!", "Victory!") : t("হেরে গেছেন", "Defeated")) : t("হেরে গেছেন", "Defeated")}
              </h2>
              {result.best ? <p style={{ color: "#ffd54a" }}>{t("নতুন সেরা স্কোর!", "New best score!")}</p> : null}
              {gymWon !== null ? <p style={{ color: "#ffd54a" }}>{ALL_GYMS[gymWon]!.badge} {t("ব্যাজ জিতেছেন: ", "Badge earned: ")}{t(ALL_GYMS[gymWon]!.title[1], ALL_GYMS[gymWon]!.title[0])}</p> : null}
              <div className="ab-stats">
                {rt.current.mode === "survival" && !raidInfo && !attackInfo ? <><span>{t("ওয়েভ", "Wave")}</span><b>{result.wave}</b></> : null}
                {attackInfo ? <><span>{t("সময়", "Time")}</span><b>{attackInfo.win ? `${attackInfo.time}s` : t("শেষ হয়নি", "not finished")}</b>{attackInfo.splits.map((x, i) => <React.Fragment key={i}><span>{t("ওয়েভ", "Wave")} {i + 1}</span><b>{x}s</b></React.Fragment>)}{attackInfo.best ? <><span>{t("দ্রুততম", "Fastest")}</span><b>{attackInfo.best}s</b></> : null}</> : null}
                {raidInfo ? <><span>{t("বসের ক্ষতি", "Boss damage")}</span><b>{raidInfo.pct}%</b><span>{t("সময়", "Time")}</span><b>{raidInfo.time}s</b>{raidInfo.best ? <><span>{t("দ্রুততম জয়", "Fastest win")}</span><b>{raidInfo.best}s</b></> : null}</> : null}
                {rt.current.mode === "quick" ? <><span>{t("বেঁচে আছে", "Pokémon left")}</span><b>{result.left}/3</b></> : null}
                <span>{t("স্কোর", "Score")}</span><b>{result.score}</b>
                <span>{t("নক-আউট", "KOs")}</span><b>{result.kos}</b>
                <span>{t("সেরা কম্বো", "Best combo")}</span><b>×{result.combo}</b>
                <span>{t("পারফেক্ট ডজ", "Perfect dodges")}</span><b>{result.perfects}</b>
              </div>
              {dailyInfo ? (
                <div style={{ margin: "10px 0" }}>
                  <p>{dailyInfo.win ? `${t("জিতেছেন! বেঁচে ", "Won! ")}${dailyInfo.left}/3 · ${dailyInfo.time}s` : t("আজ হেরে গেছেন — আবার চেষ্টা করুন।", "Lost today. Try again.")}</p>
                  {dailyInfo.best.left > 0 ? <p>{t("আজকের সেরা: ", "Best today: ")}{dailyInfo.best.left}/3 · {dailyInfo.best.time}s</p> : null}
                </div>
              ) : null}
              {eliteUi ? (
                <div style={{ margin: "10px 0" }}>
                  {eliteUi.kind === "hall" ? <p style={{ color: "#ffd54a", fontSize: 18 }}>🏆 {draft ? t("রান সম্পূর্ণ! আটটি লড়াই জিতেছেন।", "Run complete! All eight fights won.") : t("হল অফ ফেম! আপনি এলিট ফোর ও চ্যাম্পিয়নকে হারিয়েছেন।", "Hall of Fame! You beat the Elite Four and the Champion.")}</p> : null}
                  {eliteUi.kind === "lost" ? <p>{t("রান শেষ — পৌঁছেছেন: ", "Run over. You reached: ")}{draft ? `${t("লড়াই", "fight")} ${eliteUi.reached + 1}/${DRAFT_FIGHTS}` : t(ELITE[Math.min(eliteUi.reached, ELITE.length - 1)]!.title[1], ELITE[Math.min(eliteUi.reached, ELITE.length - 1)]!.title[0])}</p> : null}
                  {eliteUi.kind === "next" ? (
                    <>
                      <p>{t("একটি পুরস্কার বেছে নিন", "Pick a reward")} · {t("পরের লড়াই: ", "Next: ")}<b>{draft ? `${eliteUi.reached + 1}/${DRAFT_FIGHTS}` : t(ELITE[eliteUi.reached]!.name[1], ELITE[eliteUi.reached]!.name[0])}</b></p>
                      <div className="ab-perks">
                        {eliteUi.rewards.map((id) => {
                          const rw = rewardInfo(id);
                          return (
                            <button key={id} type="button" className="ab-perk" disabled={eliteUi.picked !== null} style={{ opacity: eliteUi.picked && eliteUi.picked !== id ? 0.4 : 1, outline: eliteUi.picked === id ? "2px solid #ffd54a" : undefined }} onClick={() => { if (draftRun.current) takeDraftReward(draftRun.current, id); else if (eliteRun.current) takeReward(eliteRun.current, id as RewardId); else return; setEliteUi({ ...eliteUi, picked: id }); }}>
                              <div className="em">{rw.icon}</div>
                              <b>{t(rw.name[1], rw.name[0])}</b>
                              <span>{t(rw.desc[1], rw.desc[0])}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null}
              <div className="ab-row">
                {eliteUi?.kind === "next" ? (
                  <button type="button" className="ab-btn" disabled={eliteUi.picked === null} onClick={() => { eliteNext.current = true; draftNext.current = true; start(); }}>{t("পরের লড়াই", "Next fight")}</button>
                ) : (
                  <button type="button" className="ab-btn" onClick={start}>{eliteUi ? t("নতুন রান", "New run") : t("আবার", "Again")}</button>
                )}
                <button type="button" className="ab-btn ghost" onClick={() => { exitFs(); setScreen("menu"); }}>{t("মেনু", "Menu")}</button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {portraitHint ? <div className="ab-tip">{t("ফোন আড়াআড়ি ঘোরান — সেরা ভিউ পাবেন ↻", "Turn your phone sideways for the best view ↻")}</div> : null}
      <div className="ab-help">
        {rt.current.mode === "quick" ? t("বদল: Z X C · ", "Swap: Z X C · ") : ""}{t("চাল: ১–৪ · গড়ান: Space · জিমিক: Q · জুম: + − বা মাউস হুইল / দুই আঙুল · ফুল স্ক্রিন: F", "Moves 1–4 · Roll: Space · Gimmick: Q · Zoom: + − or mouse wheel / two fingers · Full screen: F")}
      </div>
    </div>
  );
}

/** Name, icon and text of a run reward: an item reward or a perk. */
function rewardInfo(id: string): { icon: string; name: [string, string]; desc: [string, string] } {
  const r = REWARDS.find((x) => x.id === id);
  if (r) return r;
  const pk = PERKS.find((x) => x.id === id);
  if (!pk) return { icon: "🎁", name: [id, id], desc: ["", ""] };
  return { icon: pk.icon, name: [pk.name, PERK_BN[id]?.[0] ?? pk.name], desc: [pk.desc, PERK_BN[id]?.[1] ?? pk.desc] };
}

/** How each kind of Pokémon moves, for the menu. */
const LOCO_LABEL: Record<Loco, { icon: string; bn: string; en: string }> = {
  walk: { icon: "🚶", bn: "হাঁটে", en: "Walks" },
  run: { icon: "🏃", bn: "দৌড়ায়", en: "Runs" },
  fly: { icon: "🪽", bn: "ওড়ে: গর্ত ও নিচু বাধা পার হয়", en: "Flies: crosses pits and low obstacles" },
  float: { icon: "👻", bn: "ভাসে: গর্ত ও নিচু বাধা পার হয়", en: "Floats: crosses pits and low obstacles" },
  surf: { icon: "🌊", bn: "সাঁতরায়", en: "Swims" },
  slither: { icon: "🐍", bn: "এঁকেবেঁকে চলে", en: "Slithers" },
};

/** Bangla names for the perks (the English ones live with the perk data). */
export const PERK_BN: Record<string, [string, string]> = {
  power: ["শক্তি বাড়ান", "+১৮% ড্যামেজ"],
  swift: ["দ্রুত পা", "+১৪% চলার গতি"],
  haste: ["দ্রুত রিচার্জ", "চাল ১৫% দ্রুত তৈরি হয়"],
  vigor: ["তেজ", "+২৫% সর্বোচ্চ HP, সমান HP ফেরত"],
  drain: ["প্রাণ শোষণ", "দেওয়া ড্যামেজের ৭% HP ফেরত"],
  roll: ["চটপটে গড়ান", "ডজ ৩০% দ্রুত তৈরি হয়"],
  crit: ["তীক্ষ্ণ দৃষ্টি", "+১৪% ক্রিটিক্যাল সুযোগ"],
  guardian: ["শক্ত চামড়া", "১২% কম ড্যামেজ নিন"],
};
void ITEMS;
