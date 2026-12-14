import { useCallback, useEffect, useRef, useState } from "react";
import { dbattleAct, dbattleCreate, dbattleGet, dbattleJoin, dbattleLeave, dbattleLobby, type DraftLobby, type DraftView } from "@/lib/arena-dbattle-api";
import { loadMoves } from "@/components/pokemon/move-picker";
import { Sprite } from "@/components/pokemon/ui";
import { speciesOf } from "@/lib/pokemon/arena-data";
import type { ArenaPick } from "@/lib/arena-room-api";

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A drafted Pokémon, ready to fight: the member's own saved moves for it, no gimmick tricks that need a choice. */
export const draftedPick = (species: string): ArenaPick => ({ species, gimmick: "awaken", mega: "", tera: speciesOf(species).types[0] ?? "Normal", moves: [...loadMoves(species)] });

/**
 * Draft Battle: two members take turns banning and picking from twelve random Pokémon, then fight with the squads they drafted.
 * When the draft is finished `onFight` gets the room and your three drafted Pokémon.
 */
export function DraftPanel({ t, onFight, onError }: { t: (bn: string, en: string) => string; onFight: (roomId: number, squad: ArenaPick[]) => void; onError: (m: string) => void }) {
  const [lobby, setLobby] = useState<DraftLobby | null>(null);
  const [id, setId] = useState<number | null>(null);
  const [view, setView] = useState<DraftView | null>(null);
  const [busy, setBusy] = useState(false);
  const entered = useRef<number | null>(null);

  const loadLobby = useCallback(() => {
    void dbattleLobby()
      .then((l) => {
        setLobby(l);
        setId((cur) => cur ?? l.mine);
      })
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    loadLobby();
    const tm = setInterval(() => {
      if (id === null) loadLobby();
    }, 4000);
    return () => clearInterval(tm);
  }, [loadLobby, id]);

  useEffect(() => {
    if (id === null) {
      setView(null);
      return;
    }
    let dead = false;
    const poll = () =>
      void dbattleGet({ data: { id } })
        .then((v) => {
          if (dead) return;
          if (!v) {
            setId(null);
            setView(null);
            return;
          }
          setView(v);
          if (v.myRoom && entered.current !== v.myRoom) {
            entered.current = v.myRoom;
            onFight(v.myRoom, (v.you === "a" ? v.picksA : v.picksB).map(draftedPick));
          }
        })
        .catch(() => undefined);
    poll();
    const tm = setInterval(poll, 1200);
    return () => {
      dead = true;
      clearInterval(tm);
    };
  }, [id, onFight]);

  // closing the page in the middle of a draft leaves it
  const live = useRef<{ id: number | null; status: string }>({ id: null, status: "" });
  live.current = { id, status: view?.status ?? "" };
  useEffect(() => () => {
    const l = live.current;
    if (l.id !== null && l.status !== "fight") void dbattleLeave({ data: { id: l.id } }).catch(() => undefined);
  }, []);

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

  if (view && id !== null) {
    const mine = view.you === "a" ? view.picksA : view.picksB;
    const theirs = view.you === "a" ? view.picksB : view.picksA;
    const myTurn = view.turn === view.you;
    const taken = new Set([...view.bans, ...view.picksA, ...view.picksB]);
    const leave = () => void run(async () => { await dbattleLeave({ data: { id: view.id } }); setId(null); setView(null); entered.current = null; loadLobby(); });
    if (view.status === "open") {
      return (
        <div className="am-create">
          <b>⚔️ {t("ড্রাফট ব্যাটল", "Draft Battle")}</b>
          <small>{t("প্রতিপক্ষের অপেক্ষা…", "Waiting for an opponent…")}</small>
          <button type="button" className="ab-btn ghost" onClick={leave}>{t("বাতিল", "Cancel")}</button>
        </div>
      );
    }
    const label = (sp: string) => speciesOf(sp).name;
    return (
      <div className="am-create" style={{ borderColor: myTurn ? "#ffd54a" : undefined }}>
        <b>⚔️ {t("ড্রাফট ব্যাটল", "Draft Battle")} · {view.aName} vs {view.bName}</b>
        {view.status === "drafting" ? (
          <div className="am-names" style={{ fontSize: 15 }}>
            {myTurn ? <b style={{ color: "#ffd54a" }}>{view.action === "ban" ? t("আপনার পালা: একজনকে নিষিদ্ধ করুন", "Your turn: ban one") : t("আপনার পালা: একজনকে বেছে নিন", "Your turn: pick one")}</b> : <span>{(view.turn === "a" ? view.aName : view.bName)} {view.action === "ban" ? t("নিষিদ্ধ করছে…", "is banning…") : t("বাছছে…", "is picking…")}</span>}
            {" "}· {view.left}s · {view.step + 1}/{view.total}
          </div>
        ) : (
          <div className="am-names">{t("ড্রাফট শেষ — লড়াই শুরু হচ্ছে…", "Draft done. The fight is starting…")}</div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(92px,1fr))", gap: 6 }}>
          {view.pool.map((sp) => {
            const banned = view.bans.includes(sp);
            const mineP = mine.includes(sp);
            const theirsP = theirs.includes(sp);
            return (
              <button key={sp} type="button" className="ab-chip" disabled={busy || !myTurn || taken.has(sp)} style={{ padding: 6, opacity: banned || theirsP ? 0.4 : 1, outline: mineP ? "2px solid #7fe08a" : theirsP ? "2px solid #ff9a9a" : undefined, textDecoration: banned ? "line-through" : undefined }} onClick={() => void run(async () => { const v = await dbattleAct({ data: { id: view.id, species: sp } }); if (v) setView(v); })}>
                <Sprite info={{ id: sp, num: speciesOf(sp).num, types: speciesOf(sp).types }} still alt={label(sp)} style={{ width: 44, height: 44 }} />
                <small style={{ display: "block" }}>{label(sp)}</small>
                <small style={{ display: "block", opacity: 0.8 }}>{banned ? t("নিষিদ্ধ", "banned") : mineP ? t("আপনার", "yours") : theirsP ? t("ওদের", "theirs") : speciesOf(sp).types.join("/")}</small>
              </button>
            );
          })}
        </div>
        <small>{t("আপনার টিম: ", "Your squad: ")}{mine.map(label).join(", ") || "—"}</small>
        <small>{t("ওদের টিম: ", "Their squad: ")}{theirs.map(label).join(", ") || "—"}</small>
        {view.status === "drafting" ? <button type="button" className="ab-btn ghost" onClick={leave}>{t("বেরিয়ে যান", "Leave")}</button> : null}
      </div>
    );
  }

  return (
    <div className="am-create">
      <b>⚔️ {t("ড্রাফট ব্যাটল", "Draft Battle")}</b>
      <small>{t("১২টি এলোমেলো পোকেমন থেকে পালা করে নিষিদ্ধ করুন ও ৩টি বেছে নিন, তারপর সেই টিম নিয়ে ১ বনাম ১ লড়াই।", "Take turns banning and picking 3 from 12 random Pokémon, then fight 1v1 with the squad you drafted.")}</small>
      <button type="button" className="ab-btn" disabled={busy} onClick={() => void run(async () => { const v = await dbattleCreate(); setId(v.id); setView(v); })}>{t("চ্যালেঞ্জ খুলুন", "Open a challenge")}</button>
      {lobby?.open.length ? (
        <div className="am-rooms">
          {lobby.open.map((r) => (
            <div key={r.id} className="am-room">
              <div><b>{r.host}</b></div>
              <button type="button" className="ab-btn ghost" disabled={busy} onClick={() => void run(async () => { const v = await dbattleJoin({ data: { id: r.id } }); setId(v.id); setView(v); })}>{t("লড়ুন", "Accept")}</button>
            </div>
          ))}
        </div>
      ) : (
        <small>{t("এখন কোনো খোলা চ্যালেঞ্জ নেই।", "No open challenges right now.")}</small>
      )}
    </div>
  );
}
