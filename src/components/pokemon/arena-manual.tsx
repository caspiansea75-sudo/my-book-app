import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/components/pokemon/ui";

/** Instruction manual for Arena Brawl: basics, controller, keyboard and mouse, touch, modes. Opens over the menu or the pause screen. */
export function ArenaManual({ open, onClose, pad }: { open: boolean; onClose: () => void; pad?: string }) {
  const { t } = useT();
  const [tab, setTab] = useState<"basics" | "pad" | "kb" | "touch" | "modes">("basics");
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
    ["basics", t("মূল কথা", "Basics")],
    ["pad", t("কন্ট্রোলার", "Controller")],
    ["kb", t("কিবোর্ড ও মাউস", "Keyboard & mouse")],
    ["touch", t("টাচ", "Touch")],
    ["modes", t("মোড", "Modes")],
  ];

  const table = (rows: [string, string][]) => (
    <table className="am-t">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <th scope="row">{k}</th>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="am-wrap" role="dialog" aria-modal="true" aria-label={t("নির্দেশিকা", "Instruction manual")} onClick={onClose}>
      <style>{MANUAL_CSS}</style>
      <div className="am-box" onClick={(e) => e.stopPropagation()}>
        <header className="am-h">
          <div>
            <p className="am-eye">{t("অ্যারেনা ব্রল", "ARENA BRAWL")}</p>
            <h2>{t("নির্দেশিকা", "Instruction manual")}</h2>
          </div>
          <button type="button" className="am-x" onClick={onClose} aria-label={t("বন্ধ করুন", "Close")}>
            <X size={18} />
          </button>
        </header>
        <nav className="am-tabs" aria-label={t("বিভাগ", "Sections")}>
          {tabs.map(([id, label]) => (
            <button key={id} type="button" className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>

        <div className="am-body">
          {tab === "basics" ? (
            <>
              <p>{t("তিন-বনাম-তিন রিয়েল-টাইম লড়াই। আপনি নিজের পোকেমন সরাসরি চালান; প্রতিপক্ষের সব পোকেমন নামিয়ে দিলেই জয়।", "A real-time fight. You steer your own Pokémon live; knock out every opposing Pokémon to win.")}</p>
              <ul>
                <li><b>{t("চলা:", "Move:")}</b> {t("স্টিক, WASD বা স্ক্রিনের জয়স্টিক।", "stick, WASD or the on-screen joystick.")}</li>
                <li><b>{t("চার চাল:", "Four moves:")}</b> {t("আপনার পোকেমনের নিজের চাল। প্রতিটির আলাদা কুলডাউন; ধরন (টাইপ) অনুযায়ী ড্যামেজ কমে-বাড়ে। কিছু চাল লাইনে ছোটে, কিছু ছুড়ে ফেলা যায় (লব), কিছু চারপাশে ছড়ায়।", "your Pokémon's own moves. Each has its own cooldown and damage depends on type matchups. Some travel in a line, some are lobbed, some burst around you.")}</li>
                <li><b>{t("লক্ষ্য:", "Aim:")}</b> {t("কিছু না করলে চাল কাছের শত্রুর দিকে যায়। হাতে লক্ষ্য করতে চাইলে মাউস, ড্র্যাগ বা কন্ট্রোলারের ডান স্টিক ব্যবহার করুন; লব চাল যত দূরে টানবেন তত দূরে পড়ে।", "by default a move goes at the nearest foe. To aim by hand use the mouse, a finger drag or the controller's right stick; a lobbed move lands as far as you pull.")}</li>
                <li><b>{t("ডজ:", "Dodge:")}</b> {t("এক ঝটকায় সরে যান; শত্রুর আক্রমণ এড়াতে সময়মতো দিন।", "a quick burst out of the way; time it against incoming attacks.")}</li>
                <li><b>{t("মোবিলিটি স্কিল:", "Mobility skill:")}</b> {t("পোকেমনের ধরন অনুযায়ী বিশেষ চলার দক্ষতা (ডান পাশে তার কুলডাউন দেখায়)। দুই ধরনের পোকেমনে দুটির মধ্যে বদলানো যায়।", "a special way of moving that depends on your Pokémon's type (its cooldown shows on the button). Two-type Pokémon can switch between the two.")}</li>
                <li><b>{t("ক্রোধ ও আলটিমেট:", "Fury and ultimate:")}</b> {t("লড়তে লড়তে ক্রোধ বার ভরে। \"ক্রোধ পূর্ণ\" দেখালে আলটিমেট ছাড়ুন।", "fury builds as you fight. When it says it is full, unleash your ultimate.")}</li>
                <li><b>{t("কম্বো ফিনিশার:", "Combo finisher:")}</b> {t("পরপর আঘাত হানলে শেষ আঘাতের সুযোগ আসে।", "land hits in a row and a finishing blow becomes available.")}</li>
                <li><b>{t("টিপস:", "Tip:")}</b> {t("চলতে থাকুন। দাঁড়িয়ে থাকলে বড় আক্রমণ সহজে লাগে; কুলডাউন ছাড়ার আগেই পরের চাল ভাবুন।", "keep moving; standing still makes big attacks easy to land on you. Think about your next move while the last one recharges.")}</li>
              </ul>
            </>
          ) : null}

          {tab === "pad" ? (
            <>
              <p className="am-note">
                {pad ? t(`কন্ট্রোলার পাওয়া গেছে: ${pad}`, `Controller found: ${pad}`) : t("কন্ট্রোলার সংযুক্ত করুন (ব্লুটুথ বা USB), তারপর যেকোনো বোতাম একবার চাপুন, তাহলেই ব্রাউজার এটি দেখতে পাবে।", "Connect your controller (Bluetooth or USB), then press any button once so the browser notices it.")}
              </p>
              {table([
                [t("বাম স্টিক", "Left stick"), t("চলা", "Move")],
                [t("ডান স্টিক", "Right stick"), t("লক্ষ্য করা (বেশি ঠেললে লব আরও দূরে যায়)", "Aim (push further and lobs land further away)")],
                ["A / B / X / Y", t("চাল ১ / ২ / ৩ / ৪", "Moves 1 / 2 / 3 / 4")],
                ["RB", t("ডজ", "Dodge")],
                ["RT", t("মোবিলিটি স্কিল", "Mobility skill")],
                ["LT", t("কম্বো ফিনিশার", "Combo finisher")],
                ["LB", t("আলটিমেট (ক্রোধ পূর্ণ হলে)", "Ultimate (when fury is full)")],
                ["R3 (" + t("ডান স্টিক চাপ", "press right stick") + ")", t("দুই ধরনের পোকেমনে মোবিলিটি স্কিল বদল", "Switch mobility skill (two-type Pokémon)")],
                [t("ডি-প্যাড ← ↑ →", "D-pad ← ↑ →"), t("কুইক ব্যাটল/জিম: পোকেমন ১ / ২ / ৩ এ বদল। অন্য মোডে ডি-প্যাড দিয়েও চলা যায়।", "Quick Battle / Gym: swap to Pokémon 1 / 2 / 3. In other modes the d-pad also moves.")],
                ["Start", t("বিরতি / চালু", "Pause / resume")],
                ["Back / L3", t("ক্যামেরা ভিউ বদল", "Change the camera view")],
              ])}
              <p className="am-small">
                {t("মেনু ও বোতামগুলো এখনও টাচ বা মাউসে চালাতে হবে; ম্যাচ শুরু হলে সবকিছু কন্ট্রোলারে। ডান স্টিক লক্ষ্য না করলে কন্ট্রোলারে \"Xbox / X-input\" মোড থাকলে সেটি বেছে নিন (মোড বদলানোর নিয়ম কন্ট্রোলারের বক্সের নির্দেশিকায় থাকে)।", "Menus and buttons are still tapped or clicked; once a match starts everything is on the controller. If the right stick does not aim, switch the controller to its Xbox / X-input mode if it has one (the quick-start card in the box says how). Some pads also rumble when you use your ultimate.")}
              </p>
            </>
          ) : null}

          {tab === "kb" ? (
            <>
              {table([
                ["W A S D", t("চলা", "Move")],
                ["1 2 3 4  /  J K L ;", t("চাল ১–৪", "Moves 1–4")],
                [t("মাউস", "Mouse"), t("লক্ষ্য; বাম ক্লিকে চাল ১", "Aim; left click fires move 1")],
                [t("স্পেস / Shift", "Space / Shift"), t("ডজ", "Dodge")],
                ["R", t("মোবিলিটি স্কিল", "Mobility skill")],
                ["G", t("মোবিলিটি স্কিল বদল", "Switch mobility skill")],
                ["Q", t("আলটিমেট", "Ultimate")],
                ["E", t("কম্বো ফিনিশার", "Combo finisher")],
                ["Z X C", t("কুইক ব্যাটল/জিম: পোকেমন বদল", "Quick Battle / Gym: swap Pokémon")],
                ["P / Esc", t("বিরতি", "Pause")],
                ["F", t("পূর্ণ পর্দা", "Fullscreen")],
                ["+  −  0", t("জুম বাড়ানো / কমানো / আগের মতো", "Zoom in / out / reset")],
                ["T  V", t("ক্যামেরার কোণ / ভিউ বদল", "Camera tilt / view")],
              ])}
            </>
          ) : null}

          {tab === "touch" ? (
            <ul>
              <li><b>{t("জয়স্টিক:", "Joystick:")}</b> {t("পর্দার বাম দিকে আঙুল রেখে টানুন।", "put a finger on the left side and drag.")}</li>
              <li><b>{t("চালের বোতাম:", "Move buttons:")}</b> {t("একবার ট্যাপ করলে কাছের শত্রুর দিকে; চেপে ধরে টেনে ছেড়ে দিলে সেই দিকে (লব চাল যত টানবেন তত দূরে পড়ে)। টানার সময় একটি রেখা বা বৃত্ত দেখায় চাল কোথায় যাবে।", "tap to fire at the nearest foe; press, drag and let go to aim that way (a lob lands as far as you drag). A line or circle shows where it will go while you drag.")}</li>
              <li><b>{t("ডজ, স্কিল, ফিনিশার:", "Dodge, skill, finisher:")}</b> {t("ডান পাশের বোতামে ট্যাপ করুন।", "tap the buttons on the right.")}</li>
              <li><b>{t("জুম:", "Zoom:")}</b> {t("দুই আঙুলে চিমটি কাটুন।", "pinch with two fingers.")}</li>
              <li><b>{t("র‍্যাঙ্কড:", "Ranked:")}</b> {t("ম্যাচ ফুল-স্ক্রিন ল্যান্ডস্কেপে চলে; \"ট্যাপ করে লড়ুন\" চাপলে শুরু হয়।", "matches run fullscreen in landscape; press \"tap to fight\" to start.")}</li>
            </ul>
          ) : null}

          {tab === "modes" ? (
            <ul>
              <li><b>{t("সারভাইভাল:", "Survival:")}</b> {t("ওয়েভের পর ওয়েভ; প্রতি ওয়েভের পর একটি পার্ক বেছে নিন।", "wave after wave; pick a perk after each wave.")}</li>
              <li><b>{t("কুইক ব্যাটল ৩ভি৩:", "Quick Battle 3v3:")}</b> {t("তিনটি পোকেমন বেছে নিন, লড়াইয়ের মাঝে বদলান। প্রত্যেকের নিজের HP।", "pick three Pokémon and swap between them mid-fight. Each has its own HP.")}</li>
              <li><b>{t("জিম চ্যালেঞ্জ:", "Gym Challenge:")}</b> {t("আটটি জিম লিডারকে হারিয়ে ব্যাজ জিতুন, তারপর চ্যাম্পিয়ন। ব্যাজ এই ডিভাইসে জমা থাকে।", "beat eight gym leaders for badges, then the Champion. Badges are kept on this device.")}</li>
              <li><b>{t("র‍্যাঙ্কড ১ভি১:", "Ranked 1v1:")}</b> {t("অনলাইনে সমান র‍্যাঙ্কের কারও সাথে ম্যাচ। জিতলে রেটিং বাড়ে, হারলে কমে; ধাপ ব্রোঞ্জ থেকে মাস্টার।", "an online match against someone of a similar rating. Winning raises your rating, losing lowers it; tiers run from Bronze to Master.")}</li>
              <li><b>{t("অনলাইন রুম:", "Online room:")}</b> {t("বন্ধুদের সাথে লাইভ লড়াই।", "fight friends live.")}</li>
              <li><b>{t("ট্রেনিং:", "Training:")}</b> {t("চাপ ছাড়া চাল চেষ্টা করার জায়গা।", "a place to try moves without pressure.")}</li>
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export const MANUAL_CSS = `
.am-wrap{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,9,14,.78);backdrop-filter:blur(4px);animation:am-in .2s ease both}
.am-box{width:min(680px,100%);max-height:min(640px,100%);display:flex;flex-direction:column;background:#141922;color:#e6ddd0;border:1px solid rgba(230,221,208,.14);border-radius:16px;box-shadow:0 24px 70px rgba(0,0,0,.5);overflow:hidden;animation:am-up .28s cubic-bezier(.2,.7,.2,1) both}
.am-h{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 22px 10px}
.am-eye{margin:0;font-size:11px;letter-spacing:.2em;color:#c9b08a;font-weight:600}
.am-h h2{margin:4px 0 0;font-size:22px;font-weight:600}
.am-x{width:40px;height:40px;border-radius:10px;border:1px solid rgba(230,221,208,.14);background:transparent;color:#e6ddd0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.am-x:hover{background:rgba(230,221,208,.08)}
.am-tabs{display:flex;gap:4px;padding:0 18px;border-bottom:1px solid rgba(230,221,208,.12);overflow-x:auto}
.am-tabs button{flex:none;padding:10px 14px;border:0;border-bottom:2px solid transparent;background:transparent;color:#9a9084;font-size:14px;cursor:pointer;transition:color .2s,border-color .2s}
.am-tabs button:hover{color:#e6ddd0}
.am-tabs button.on{color:#e6ddd0;border-bottom-color:#c9b08a}
.am-body{padding:18px 22px 22px;overflow-y:auto;font-size:14px;line-height:1.6;color:#d9d0c3}
.am-body p{margin:0 0 12px}
.am-body ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px}
.am-body li{padding-left:14px;position:relative}
.am-body li::before{content:"";position:absolute;left:0;top:.65em;width:5px;height:5px;border-radius:50%;background:#c9b08a}
.am-body b{color:#e6ddd0;font-weight:600}
.am-note{padding:10px 14px;border-radius:10px;background:rgba(201,176,138,.1);border:1px solid rgba(201,176,138,.3);color:#e6ddd0}
.am-small{margin-top:14px!important;font-size:13px;color:#9a9084}
.am-t{width:100%;border-collapse:collapse}
.am-t th{width:38%;padding:9px 12px 9px 0;text-align:left;font-weight:600;color:#c9b08a;white-space:nowrap;vertical-align:top;border-bottom:1px solid rgba(230,221,208,.08)}
.am-t td{padding:9px 0;border-bottom:1px solid rgba(230,221,208,.08)}
@keyframes am-in{from{opacity:0}to{opacity:1}}
@keyframes am-up{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.am-wrap,.am-box{animation:none}}
`;
