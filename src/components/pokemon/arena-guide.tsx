import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { MANUAL_CSS } from "@/components/pokemon/arena-manual";
import { useT } from "@/components/pokemon/ui";
import { GIMMICKS, PERKS } from "@/lib/pokemon/arena-data";
import { TYPE_COLOR } from "@/lib/pokemon/shared";

/** Strategy guide for Arena Brawl: what each mode is for, the battle gimmicks, the perks, the type chart and some habits that win fights. */
const STRONG: [string, string[]][] = [
  ["Normal", []],
  ["Fire", ["Grass", "Ice", "Bug", "Steel"]],
  ["Water", ["Fire", "Ground", "Rock"]],
  ["Electric", ["Water", "Flying"]],
  ["Grass", ["Water", "Ground", "Rock"]],
  ["Ice", ["Grass", "Ground", "Flying", "Dragon"]],
  ["Fighting", ["Normal", "Ice", "Rock", "Dark", "Steel"]],
  ["Poison", ["Grass", "Fairy"]],
  ["Ground", ["Fire", "Electric", "Poison", "Rock", "Steel"]],
  ["Flying", ["Grass", "Fighting", "Bug"]],
  ["Psychic", ["Fighting", "Poison"]],
  ["Bug", ["Grass", "Psychic", "Dark"]],
  ["Rock", ["Fire", "Ice", "Flying", "Bug"]],
  ["Ghost", ["Psychic", "Ghost"]],
  ["Dragon", ["Dragon"]],
  ["Dark", ["Psychic", "Ghost"]],
  ["Steel", ["Ice", "Rock", "Fairy"]],
  ["Fairy", ["Fighting", "Dragon", "Dark"]],
];

const MODES: { icon: string; name: [string, string]; text: [string, string] }[] = [
  { icon: "🌊", name: ["সারভাইভাল", "Survival"], text: ["ওয়েভ ধরে টিকে থাকুন; প্রতি ওয়েভের পর একটি পার্ক। ৫ম ও ১০ম ওয়েভে বস। ভিড় সামলাতে সবসময় চলতে থাকুন।", "Hold out wave after wave and pick a perk between waves. Bosses on waves 5 and 10. Keep moving to handle crowds."] },
  { icon: "⚔️", name: ["কুইক ব্যাটল ৩ভি৩", "Quick Battle 3v3"], text: ["তিনজনের দল; ডি-প্যাড বা নিচের বোতামে পোকেমন বদলান। আহত পোকেমন বদলে সুস্থ জনকে আনুন।", "A team of three; swap with the D-pad or the squad buttons. Rotate a hurt Pokémon out before it faints."] },
  { icon: "🏆", name: ["জিম / এলিট ফোর", "Gym & Elite Four"], text: ["একের পর এক লিডার। এলিট ফোরে HP চলতে থাকে, প্রতি জয়ের পর একটি পুরস্কার বেছে নিন।", "Leader after leader. In the Elite Four your HP carries over and you pick a reward after every win."] },
  { icon: "🐉", name: ["বস রেইড", "Boss Raid"], text: ["এক বিশাল বস, সময়ের সীমা। ৬৬% ও ৩৩% এ ঢাল ও সঙ্গী আসে; সময় শেষ হলে বস ক্ষিপ্ত হয়।", "One huge boss on a clock. A shield and minions appear at 66% and 33%; it enrages when time runs out."] },
  { icon: "📅", name: ["আজকের চ্যালেঞ্জ", "Daily Challenge"], text: ["সবার জন্য আজ একই লড়াই ও একটি নিয়ম-বদল। বেশি পোকেমন বাঁচিয়ে দ্রুত জিতলে স্কোরবোর্ডে উঠবেন।", "Everyone gets the same fight and a rule twist today. Win with more Pokémon left, faster, to climb the leaderboard."] },
  { icon: "🎴", name: ["ড্রাফট রান", "Draft Run"], text: ["নিজের দল বেছে আটটি লড়াই; প্রতি লড়াইয়ের পর পার্ক, পোশন বা রিভাইভ।", "Draft your own team and fight eight times; after each win take a perk, potion or revive."] },
  { icon: "⏱️", name: ["টাইম অ্যাটাক", "Time Attack"], text: ["পাঁচটি ওয়েভ, ঘড়ির বিরুদ্ধে। কম্বো ধরে রাখুন, অপ্রয়োজনীয় ডজ করবেন না।", "Five waves against the clock. Keep your combo up and don't waste time."] },
  { icon: "🌐", name: ["অনলাইন", "Online"], text: ["র‍্যাঙ্কড ১ভি১/২ভি২, টুর্নামেন্ট, ড্রাফট ব্যাটল, কো-অপ রেইড। চলমান ম্যাচ দেখা ও শেষ লড়াইয়ের রিপ্লে করা যায়।", "Ranked 1v1/2v2, tournaments, Draft Battle and co-op raids. You can also spectate live matches and replay your last fight."] },
];

const TIPS: [string, string][] = [
  ["দাঁড়িয়ে থাকবেন না — চলন্ত লক্ষ্যে বড় আক্রমণ কম লাগে।", "Never stand still: big attacks miss moving targets."],
  ["ডজ শত্রুর আক্রমণ শুরুর ঠিক মুহূর্তে দিলে পারফেক্ট ডজ হয়, কুলডাউনও কমে।", "Dodge right as an attack lands for a perfect dodge."],
  ["ক্রোধ বার ভরলে আলটিমেট রাখুন সেই মুহূর্তের জন্য যখন শত্রুর HP কম।", "Save your ultimate for when the foe is low."],
  ["গিমিক (মেগা, টেরা…) একবারই; ঝুঁকিপূর্ণ মুহূর্তের আগে নয়, লড়াইয়ের মাঝামাঝি ব্যবহার করুন।", "Your gimmick is once per fight: use it in the middle of the fight, not at the start."],
  ["টাইপ চার্ট দেখে চাল বেছে নিন: সুবিধাজনক টাইপে ক্ষতি অনেক বেশি।", "Check the type chart: super-effective hits do far more damage."],
  ["পার্কে ভাগ্যের চেয়ে মিল গুরুত্বপূর্ণ — বেঁচে থাকার পার্ক আগে, ক্ষতির পার্ক পরে।", "Pick perks that fit: survival first, damage after."],
];

export function ArenaGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT();
  const [tab, setTab] = useState<"modes" | "gim" | "perks" | "types" | "tips">("modes");
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [open, onClose]);
  if (!open) return null;
  const tabs: [typeof tab, string][] = [
    ["modes", t("মোড", "Modes")],
    ["gim", t("গিমিক", "Gimmicks")],
    ["perks", t("পার্ক", "Perks")],
    ["types", t("টাইপ চার্ট", "Type chart")],
    ["tips", t("কৌশল", "Tips")],
  ];
  const card: React.CSSProperties = { display: "grid", gridTemplateColumns: "34px 1fr", gap: 10, padding: "10px 12px", marginBottom: 8, borderRadius: 12, background: "rgba(230,221,208,.05)", border: "1px solid rgba(230,221,208,.1)" };
  return (
    <div className="am-wrap" role="dialog" aria-modal="true" aria-label={t("গাইড", "Guide")} onClick={onClose}>
      <style>{MANUAL_CSS}</style>
      <div className="am-box" onClick={(e) => e.stopPropagation()}>
        <header className="am-h">
          <div>
            <p className="am-eye">{t("অ্যারেনা ব্রল", "ARENA BRAWL")}</p>
            <h2>{t("গাইড", "Guide")}</h2>
          </div>
          <button type="button" className="am-x" onClick={onClose} aria-label={t("বন্ধ করুন", "Close")}><X size={18} /></button>
        </header>
        <nav className="am-tabs">
          {tabs.map(([id, label]) => <button key={id} type="button" className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>)}
        </nav>
        <div className="am-body">
          {tab === "modes" ? MODES.map((m) => (
            <div key={m.name[1]} style={card}><span style={{ fontSize: 24 }}>{m.icon}</span><div><b>{t(m.name[0], m.name[1])}</b><div style={{ opacity: 0.85 }}>{t(m.text[0], m.text[1])}</div></div></div>
          )) : null}
          {tab === "gim" ? (
            <>
              <p className="am-note">{t("প্রতি লড়াইয়ে একটি গিমিক বেছে নেওয়া যায়। কোন পোকেমনে কোনটি পাওয়া যায় তা পোকেমন বাছাইয়ের পাতায় দেখুন।", "You choose one gimmick per fight. Which ones a Pokémon can use shows on the picker screen.")}</p>
              {Object.values(GIMMICKS).map((g) => (
                <div key={g.label} style={card}><span style={{ fontSize: 24 }}>{g.icon}</span><div><b>{t(g.bn, g.label)}</b><div style={{ opacity: 0.85 }}>{t(g.blurbBn, g.blurb)}</div></div></div>
              ))}
            </>
          ) : null}
          {tab === "perks" ? PERKS.map((p) => (
            <div key={p.id} style={card}><span style={{ fontSize: 22 }}>{p.icon}</span><div><b>{p.name}</b><div style={{ opacity: 0.85 }}>{p.desc}</div></div></div>
          )) : null}
          {tab === "types" ? (
            <>
              <p className="am-note">{t("প্রতিটি টাইপ যাদের বিরুদ্ধে বেশি ক্ষতি করে (২×)।", "What each type hits for double damage.")}</p>
              {STRONG.map(([ty, list]) => (
                <div key={ty} style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, padding: "5px 0", borderBottom: "1px solid rgba(230,221,208,.07)" }}>
                  <span style={{ width: 84, fontWeight: 700, color: (TYPE_COLOR as Record<string, string>)[ty] ?? "inherit" }}>{ty}</span>
                  {list.length === 0 ? <small style={{ opacity: 0.6 }}>{t("কারও বিরুদ্ধে বিশেষ সুবিধা নেই", "no special advantage")}</small> : list.map((d) => (
                    <span key={d} style={{ padding: "2px 9px", borderRadius: 99, fontSize: 12, background: "rgba(230,221,208,.08)", borderLeft: `3px solid ${(TYPE_COLOR as Record<string, string>)[d] ?? "#999"}` }}>{d}</span>
                  ))}
                </div>
              ))}
            </>
          ) : null}
          {tab === "tips" ? (
            <ul>{TIPS.map((x, i) => <li key={i} style={{ marginBottom: 8 }}>{t(x[0], x[1])}</li>)}</ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}
