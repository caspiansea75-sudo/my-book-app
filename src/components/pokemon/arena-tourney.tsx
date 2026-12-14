import { useCallback, useEffect, useRef, useState } from "react";
import { tourneyCreate, tourneyGet, tourneyJoin, tourneyLeave, tourneyLobby, tourneyStart, type TourneyLobby, type TourneyMatch, type TourneyView } from "@/lib/arena-tourney-api";
import type { ArenaPick } from "@/lib/arena-room-api";

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Tournament bracket (3 to 8 members, single elimination). A host opens one, members join, the host starts it and the server pairs the
 * members. When your match is ready `onFight` walks you into its room; when it ends you come back here to the bracket.
 */
export function TourneyPanel({ pick, t, onFight, onError }: { pick: ArenaPick; t: (bn: string, en: string) => string; onFight: (roomId: number) => void; onError: (m: string) => void }) {
  const [lobby, setLobby] = useState<TourneyLobby | null>(null);
  const [tid, setTid] = useState<number | null>(null);
  const [view, setView] = useState<TourneyView | null>(null);
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState(8);
  const entered = useRef<number | null>(null);

  const loadLobby = useCallback(() => {
    void tourneyLobby()
      .then((l) => {
        setLobby(l);
        setTid((cur) => cur ?? l.mine);
      })
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    loadLobby();
    const id = setInterval(() => {
      if (tid === null) loadLobby();
    }, 4000);
    return () => clearInterval(id);
  }, [loadLobby, tid]);

  // the bracket: polled every moment while you are in one
  useEffect(() => {
    if (tid === null) {
      setView(null);
      return;
    }
    let dead = false;
    const poll = () =>
      void tourneyGet({ data: { id: tid } })
        .then((v) => {
          if (dead) return;
          if (!v) {
            setTid(null);
            setView(null);
            return;
          }
          setView(v);
          if (v.myRoom && entered.current !== v.myRoom) {
            entered.current = v.myRoom;
            onFight(v.myRoom);
          }
        })
        .catch(() => undefined);
    poll();
    const id = setInterval(poll, 2000);
    return () => {
      dead = true;
      clearInterval(id);
    };
  }, [tid, onFight]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      onError(msg(e));
    } finally {
      setBusy(false);
    }
  };

  const nameOf = (id: number | null) => (id === null ? "—" : view?.players.find((p) => p.memberId === id)?.name ?? "?");

  if (view && tid !== null) {
    const host = view.hostId === view.you;
    const champ = view.champion;
    const rounds = Array.from({ length: view.rounds }, (_, r) => view.matches.filter((m) => m.round === r));
    const roundName = (r: number) => (r === view.rounds - 1 ? t("ফাইনাল", "Final") : r === view.rounds - 2 && view.rounds > 2 ? t("সেমিফাইনাল", "Semi-finals") : `${t("রাউন্ড", "Round")} ${r + 1}`);
    const cell = (m: TourneyMatch, id: number | null) => {
      const won = m.winner !== null && m.winner === id;
      const lost = m.winner !== null && id !== null && m.winner !== id;
      return (
        <div style={{ opacity: lost ? 0.45 : 1, fontWeight: won ? 700 : 400, color: id === view.you ? "#ffd54a" : undefined }}>
          {won ? "✓ " : ""}{id === null ? (m.winner !== null ? t("বাই", "BYE") : t("অপেক্ষায়", "TBD")) : nameOf(id)}
        </div>
      );
    };
    return (
      <div className="am-create" style={{ borderColor: "#ffd54a" }}>
        <b>🏆 {t("টুর্নামেন্ট", "Tournament")} #{view.id}</b>
        {view.status === "open" ? (
          <>
            <small>{t("সদস্যরা যোগ দিন; হোস্ট ৩–৮ জন হলে শুরু করবেন।", "Members join; the host starts it with 3 to 8 players.")}</small>
            <div className="am-names">{view.players.map((p) => p.name + (p.host ? " ★" : "")).join(", ")} ({view.players.length}/{view.size})</div>
            <div className="ab-row">
              {host ? <button type="button" className="ab-btn" disabled={busy || view.players.length < 3} onClick={() => void run(async () => setView(await tourneyStart({ data: { id: view.id } })))}>{t("শুরু করুন", "Start")}</button> : <span>{t("হোস্টের শুরুর অপেক্ষা…", "Waiting for the host…")}</span>}
              <button type="button" className="ab-btn ghost" onClick={() => void run(async () => { await tourneyLeave({ data: { id: view.id } }); setTid(null); setView(null); loadLobby(); })}>{t("বেরিয়ে যান", "Leave")}</button>
            </div>
          </>
        ) : (
          <>
            {view.status === "done" ? <p style={{ color: "#ffd54a", fontSize: 18 }}>👑 {t("চ্যাম্পিয়ন: ", "Champion: ")}<b>{nameOf(champ)}</b></p> : <small>{view.myRoom ? t("আপনার ম্যাচ প্রস্তুত!", "Your match is ready!") : t("অন্য ম্যাচের অপেক্ষা…", "Waiting for the other matches…")}</small>}
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${view.rounds}, minmax(0,1fr))`, gap: 8 }}>
              {rounds.map((ms, r) => (
                <div key={r} style={{ display: "grid", alignContent: "space-around", gap: 8 }}>
                  <small style={{ opacity: 0.7 }}>{roundName(r)}</small>
                  {ms.map((m) => (
                    <div key={m.idx} className="am-room" style={{ display: "block", padding: 6, borderColor: m.a === view.you || m.b === view.you ? "#ffd54a" : undefined }}>
                      {cell(m, m.a)}
                      {cell(m, m.b)}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="ab-row">
              {view.myRoom ? <button type="button" className="ab-btn" onClick={() => onFight(view.myRoom!)}>{t("লড়াইয়ে যান", "Go to my match")}</button> : null}
              <button type="button" className="ab-btn ghost" onClick={() => void run(async () => { if (view.status === "running") await tourneyLeave({ data: { id: view.id } }); setTid(null); setView(null); entered.current = null; loadLobby(); })}>{view.status === "done" ? t("বন্ধ", "Close") : t("ছেড়ে দিন (হার)", "Quit (forfeit)")}</button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="am-create">
      <b>🏆 {t("টুর্নামেন্ট", "Tournament")}</b>
      <small>{t("৩–৮ জন সদস্যের নকআউট ব্র্যাকেট। প্রতিটি ম্যাচ ১ বনাম ১ কুইক ব্যাটল; জিতলে পরের রাউন্ড।", "A knockout bracket for 3 to 8 members. Every match is a 1v1 Quick Battle; win to move on.")}</small>
      <div className="ab-row">
        {[4, 8].map((n) => (
          <button key={n} type="button" className={`ab-chip ${size === n ? "on" : ""}`} onClick={() => setSize(n)}>{n} {t("জন", "players")}</button>
        ))}
        <button type="button" className="ab-btn" disabled={busy} onClick={() => void run(async () => { const v = await tourneyCreate({ data: { size, pick } }); setTid(v.id); setView(v); })}>{t("টুর্নামেন্ট খুলুন", "Open a tournament")}</button>
      </div>
      {lobby?.open.length ? (
        <div className="am-rooms">
          {lobby.open.map((r) => (
            <div key={r.id} className="am-room">
              <div><b>{r.host}</b> · {r.count}/{r.size} <small>{r.names.join(", ")}</small></div>
              <button type="button" className="ab-btn ghost" disabled={busy || r.count >= r.size} onClick={() => void run(async () => { const v = await tourneyJoin({ data: { id: r.id, pick } }); setTid(v.id); setView(v); })}>{t("যোগ দিন", "Join")}</button>
            </div>
          ))}
        </div>
      ) : (
        <small>{t("এখন কোনো খোলা টুর্নামেন্ট নেই।", "No open tournaments right now.")}</small>
      )}
    </div>
  );
}
