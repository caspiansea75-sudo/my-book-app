import { useCallback, useEffect, useRef, useState } from "react";
import { rankedBoard, rankedCancel, rankedFind, rankedPoll, type RankedBoard, type RankedPoll } from "@/lib/arena-ranked-api";
import { ranked2Board, ranked2Cancel, ranked2Find, ranked2Poll } from "@/lib/arena-ranked2-api";
import type { ArenaPick } from "@/lib/arena-room-api";

/** Rating tiers: name, lowest rating, colour. */
const TIERS: { en: string; bn: string; min: number; col: string }[] = [
  { en: "Bronze", bn: "ব্রোঞ্জ", min: 0, col: "#c58b5a" },
  { en: "Silver", bn: "সিলভার", min: 1000, col: "#c0c8d4" },
  { en: "Gold", bn: "গোল্ড", min: 1150, col: "#ffd54a" },
  { en: "Platinum", bn: "প্ল্যাটিনাম", min: 1300, col: "#7fe0d4" },
  { en: "Diamond", bn: "ডায়মন্ড", min: 1450, col: "#8ab4ff" },
  { en: "Master", bn: "মাস্টার", min: 1600, col: "#ff8ad8" },
];
export const tierOf = (rating: number) => [...TIERS].reverse().find((x) => rating >= x.min) ?? TIERS[0]!;

/**
 * Ranked 1v1: a rating, a leaderboard and a "Find match" button. Searching pings the server every moment; when a rival is found the
 * server has already opened the room, so `onMatched` just walks into it. The squad used is the one set up above this panel.
 */
export function RankedPanel({ pick, t, onMatched, onError, kind = "1v1" }: { pick: ArenaPick; t: (bn: string, en: string) => string; onMatched: (roomId: number) => void; onError: (m: string) => void; kind?: "1v1" | "2v2" }) {
  // the 2v2 ladder has its own rating and queue; the panel is the same
  const two = kind === "2v2";
  const api = two ? { board: ranked2Board, find: ranked2Find, poll: ranked2Poll, cancel: ranked2Cancel } : { board: rankedBoard, find: rankedFind, poll: rankedPoll, cancel: rankedCancel };
  const [board, setBoard] = useState<RankedBoard | null>(null);
  const [poll, setPoll] = useState<RankedPoll | null>(null);
  const [busy, setBusy] = useState(false);
  const searching = poll?.state === "searching";
  const done = useRef(false);

  const loadBoard = useCallback(() => void api.board().then(setBoard).catch(() => undefined), []);
  useEffect(loadBoard, [loadBoard]);

  useEffect(() => {
    if (!searching) return;
    let dead = false;
    const id = setInterval(() => {
      void api.poll()
        .then((p) => {
          if (dead) return;
          setPoll(p);
          if (p.state === "matched" && p.roomId && !done.current) {
            done.current = true;
            onMatched(p.roomId);
          }
        })
        .catch(() => undefined);
    }, 1500);
    return () => {
      dead = true;
      clearInterval(id);
    };
  }, [searching, onMatched]);

  // leaving the page while searching takes you out of the queue
  useEffect(() => () => void api.cancel().catch(() => undefined), []);

  const find = async () => {
    setBusy(true);
    done.current = false;
    try {
      const p = await api.find({ data: { pick } });
      setPoll(p);
      if (p.state === "matched" && p.roomId) {
        done.current = true;
        onMatched(p.roomId);
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    await api.cancel().catch(() => undefined);
    setPoll(null);
  };

  const me = board?.me;
  const tier = me ? tierOf(me.rating) : null;
  return (
    <div className="am-create" style={{ borderColor: tier?.col }}>
      <b>{two ? t("র‍্যাঙ্কড ২ বনাম ২", "Ranked 2v2") : t("র‍্যাঙ্কড ১ বনাম ১", "Ranked 1v1")}</b>
      {me && tier ? (
        <div className="am-names" style={{ fontSize: 15 }}>
          <b style={{ color: tier.col }}>{t(tier.bn, tier.en)} · {me.rating}</b>
          {" "}· {me.wins}{t("জ", "W")} {me.losses}{t("হা", "L")} · #{me.rank}
          {me.streak >= 3 ? ` · 🔥 ${me.streak}` : ""}
        </div>
      ) : null}
      {two ? <small>{t("চারজন সদস্য কাছাকাছি র‍্যাটিংয়ে মিলে ২ বনাম ২ লড়াই করে; সঙ্গী সার্ভার ঠিক করে দেয়। আলাদা র‍্যাটিং।", "Four members with close ratings are paired by the server for a 2v2 team fight. It has its own rating.")}</small> :       <small>{t("আপনার ৩ জনের স্কোয়াড নিয়ে কাছাকাছি র‍্যাটিংয়ের কারও সঙ্গে লড়ুন। জিতলে র‍্যাটিং বাড়ে।", "Fight someone close to your rating with your 3-Pokémon squad. Wins raise your rating, losses lower it.")}</small>}
      {searching ? (
        <div className="ab-row">
          <span>{t("প্রতিপক্ষ খোঁজা হচ্ছে…", "Searching…")} {poll!.waited}s · {poll!.waiting} {t("জন অপেক্ষায়", "waiting")}</span>
          <button type="button" className="ab-btn ghost" onClick={cancel}>{t("বাতিল", "Cancel")}</button>
        </div>
      ) : (
        <button type="button" className="ab-btn" disabled={busy} onClick={find}>{t("ম্যাচ খুঁজুন", "Find match")}</button>
      )}
      {board?.top.length ? (
        <div className="am-rooms">
          <b>{t("সেরা খেলোয়াড়", "Leaderboard")}</b>
          {board.top.map((r, i) => (
            <div key={i} className="am-room">
              <div><b>#{i + 1} {r.name}</b> <small style={{ color: tierOf(r.rating).col }}>{r.rating}</small></div>
              <small>{r.wins}{t("জ", "W")} {r.losses}{t("হা", "L")}</small>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
