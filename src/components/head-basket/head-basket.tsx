"use client";

/**
 * Sgreeners Head Basket: tela del gioco, tasti touch e schermate. Il gioco vero sta in
 * src/game/head-basket (la simulazione in sim/, che gira anche senza tela).
 */
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { CHARACTERS, headSrc } from "@/game/head-basket/characters";
import { Game, type UiState } from "@/game/head-basket/game";
import "./head-basket.css";

const noop = () => () => {};
function useGameUi(game: Game | null): UiState | null {
  return useSyncExternalStore(game ? game.subscribe : noop, game ? game.getUi : () => null, () => null);
}

const btn = "display rounded-full border border-white/15 bg-[#151b18] px-5 py-2 text-xl tracking-wide text-[#f2f5f0] transition hover:border-[#5ed16a] focus-visible:outline-2 focus-visible:outline-[#5ed16a] disabled:opacity-40";
const primary = "display rounded-full border border-[#5ed16a] bg-gradient-to-b from-[#7cf06a] to-[#2fae46] px-6 py-2 text-2xl tracking-wide text-[#06140a] shadow-[0_4px_0_#1d6b2b] transition hover:brightness-110 active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-white";

function Screen({ children, label, menu }: { children: ReactNode; label: string; menu?: boolean }) {
  return (
    <section className={`hb-screen ${menu ? "hb-menu-screen" : ""}`} data-hb-screen aria-label={label}>
      {children}
    </section>
  );
}

/** Android: la rotazione si blocca solo a schermo intero, e lo schermo intero solo dopo un tocco */
function canFullscreen() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  return !!(el.requestFullscreen || el.webkitRequestFullscreen);
}
function toLandscape(fromTap: boolean) {
  if (!matchMedia("(orientation: portrait) and (pointer: coarse)").matches) return;
  const so = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  const lock = () => (so && so.lock ? so.lock("landscape") : Promise.reject(new Error("no")));
  lock().catch(() => {
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
    const active = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation?.isActive;
    if (!canFullscreen() || document.fullscreenElement || !(fromTap || active)) return;
    const r = (el.requestFullscreen ?? el.webkitRequestFullscreen)?.call(el);
    if (r && typeof r.then === "function") r.then(lock).catch(() => {});
  });
}

export default function HeadBasket() {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [turned, setTurned] = useState(false);
  const [island, setIsland] = useState<"" | "left" | "right">("");
  const [env, setEnv] = useState({ touch: false, full: false });
  const ui = useGameUi(game);

  useEffect(() => {
    const g = new Game(canvasRef.current!);
    // font del sito (Bebas Neue) anche per le scritte sulla tela
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim();
    g.setFont(`${family ? family + ", " : ""}Impact, "Arial Narrow", sans-serif`);
    setGame(g);
    if (process.env.NODE_ENV === "development") {
      (window as unknown as { __hb?: Game }).__hb = g;
      // /head-basket#pose=<personaggio>: foglio con tutte le pose (per controllare il corpo)
      const pose = /pose=([a-z-]+)/.exec(location.hash)?.[1];
      if (pose) g.poseSheet = pose;
    }

    const fit = () => {
      const st = stageRef.current;
      if (!st) return;
      const cs = getComputedStyle(st);
      const w = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      g.resize(w || innerWidth, h || innerHeight, devicePixelRatio || 1);
      rootRef.current?.style.setProperty("--hb-vw", `${innerWidth}px`);
      rootRef.current?.style.setProperty("--hb-vh", `${innerHeight}px`);
    };
    // da che lato sta la Dynamic Island (iPhone in orizzontale)
    const side = () => {
      const o = typeof window.orientation === "number" ? window.orientation : ({ 90: 90, 270: -90 } as Record<number, number>)[screen.orientation?.angle ?? 0] ?? 0;
      setIsland(o === 90 ? "left" : o === -90 ? "right" : "");
    };
    const ro = new ResizeObserver(fit);
    ro.observe(stageRef.current!);
    const onOrient = () => {
      side();
      setTimeout(fit, 350);
    };
    addEventListener("orientationchange", onOrient);
    addEventListener("resize", fit);
    side();
    fit();
    const detach = g.controls.attachPad(padRef.current!);
    setEnv({ touch: matchMedia("(pointer: coarse)").matches, full: canFullscreen() });
    const vis = () => {
      if (document.hidden && g.ui.screen === null) g.togglePause();
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      ro.disconnect();
      removeEventListener("orientationchange", onOrient);
      removeEventListener("resize", fit);
      document.removeEventListener("visibilitychange", vis);
      detach();
      g.destroy();
    };
  }, []);

  const playing = ui?.screen === null;
  useEffect(() => {
    if (playing) toLandscape(false);
  }, [playing]);
  useEffect(() => {
    dispatchEvent(new Event("resize"));
  }, [turned, playing]);
  // con "Gira il telefono" davanti la partita non va avanti
  useEffect(() => {
    if (!game) return;
    const mq = matchMedia("(orientation: portrait) and (pointer: coarse)");
    const upd = () => game.setBlocked(mq.matches && !turned);
    upd();
    mq.addEventListener("change", upd);
    return () => mq.removeEventListener("change", upd);
  }, [game, turned]);

  const g = game;
  const cls = ["hb-root", playing ? "hb-playing" : "", turned ? "hb-turned" : "", island === "left" ? "hb-island-left" : island === "right" ? "hb-island-right" : ""].join(" ");

  return (
    <div ref={rootRef} className={cls}>
      <span data-allow-landscape hidden />
      <div ref={stageRef} className="hb-stage">
        <canvas ref={canvasRef} className="hb-canvas" width={1600} height={720} aria-label="Campo di gioco" />
      </div>

      {playing && g && ui && (
        <div className="hb-hud">
          <button type="button" aria-label="Pausa" onClick={(e) => (e.currentTarget.blur(), g.togglePause())}>
            ❚❚
          </button>
          <button type="button" aria-label={ui.muted ? "Attiva l'audio" : "Togli l'audio"} onClick={(e) => (e.currentTarget.blur(), g.toggleMute())}>
            {ui.muted ? "🔇" : "🔊"}
          </button>
        </div>
      )}

      <div ref={padRef} className="hb-pad" style={{ display: playing && env.touch ? "flex" : "none" }} aria-hidden>
        <div>
          <button data-k="l" className="hb-arrow">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 3 5 12l11 9z" />
            </svg>
          </button>
          <button data-k="r" className="hb-arrow">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 3l11 9-11 9z" />
            </svg>
          </button>
        </div>
        <div>
          <button data-k="d" aria-label="Scatto">
            {/* scarpa con le righe della velocità */}
            <svg viewBox="0 0 32 24" fill="currentColor">
              <path d="M10 6c2 0 3 2 5 3l7 3c3 1 6 2 7 4v3H6c-1 0-2-1-2-2v-5l2-5c1-1 2-1 4-1z" />
              <rect x="6" y="19" width="23" height="2.5" rx="1" />
              <rect x="0" y="9" width="5" height="1.8" rx=".9" />
              <rect x="0" y="13" width="4" height="1.8" rx=".9" />
            </svg>
          </button>
          <button data-k="h" aria-label="Mano">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 11V4.5a1.5 1.5 0 0 1 3 0V10h.5V3a1.5 1.5 0 0 1 3 0v7h.5V4.5a1.5 1.5 0 0 1 3 0V11h.3V7.5a1.5 1.5 0 0 1 3 0V15c0 4-3 7-7 7h-1c-2.5 0-4.3-1.2-5.5-3.1L4 13.5a1.6 1.6 0 0 1 2.6-1.8z" />
            </svg>
          </button>
          <button data-k="j" aria-label="Salto">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2 3 12h5.5v9h7v-9H21z" />
            </svg>
          </button>
        </div>
      </div>

      <div className="hb-rotate">
        <div className="text-5xl" aria-hidden>
          📱↻
        </div>
        <p className="text-lg">Gira il telefono in orizzontale</p>
        {env.full && (
          <button type="button" className={primary} onClick={() => toLandscape(true)}>
            Gira lo schermo
          </button>
        )}
        <button type="button" className="display text-lg tracking-wide text-[#98a398]" onClick={() => setTurned(true)}>
          Non si gira? Gira il gioco
        </button>
      </div>

      {g && ui?.screen === "menu" && (
        <Screen menu label="Scegli il giocatore">
          <h1 className="display text-center text-5xl leading-[.9] [@media(max-height:500px)]:text-4xl">
            Sgreeners <span className="text-[#5ed16a]">Head Basket</span>
          </h1>
          <div className="hb-grid">
            {CHARACTERS.map((c, i) => {
              const lock = g.isLocked(c);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={i === ui.cursor}
                  aria-label={lock ? "Personaggio bloccato" : `${c.name}, ${c.role}`}
                  disabled={lock}
                  onClick={() => g.setCursor(i)}
                  onDoubleClick={() => g.play()}
                  className={`relative flex flex-col items-center rounded-xl border bg-[#121712]/90 px-1 pb-1 pt-1 text-xs transition ${i === ui.cursor ? "border-[#5ed16a] bg-[#163a1d]" : "border-[#273027]"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- teste piccole (webp) */}
                  <img src={headSrc(c.id)} alt="" className={`aspect-square w-full object-contain [@media(max-height:500px)]:h-[11vh] ${lock ? "brightness-0 opacity-50" : ""}`} />
                  <span className="display truncate text-sm tracking-wide">{lock ? "???" : c.nick}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="flex gap-1" role="group" aria-label="Difficoltà del computer">
              {["Facile", "Medio", "Difficile"].map((n, i) => (
                <button key={n} type="button" aria-pressed={ui.difficulty === i} onClick={() => g.setDifficulty(i as 0 | 1 | 2)} className={`display rounded-full border px-3 py-1 text-base tracking-wide ${ui.difficulty === i ? "border-[#5ed16a] text-[#5ed16a]" : "border-[#273027] text-[#98a398]"}`}>
                  {n}
                </button>
              ))}
            </div>
            <button type="button" className={primary} onClick={() => g.play()} autoFocus>
              Gioca contro il computer
            </button>
          </div>
          <p className="text-center text-sm text-[#98a398]">
            {env.touch ? "◀ ▶ muovi · Salto · Mano: tiro o rubata · Scatto · schiacciata: scatto verso il ferro e salto, o due volte Mano" : "A/D muovi · W salto · F mano (tiro o rubata) · G scatto · schiacciata: scatto e salto, o due volte F · Esc pausa"}
          </p>
          <Link href="/" className="text-sm text-[#98a398] underline-offset-4 hover:underline">
            ← Torna al sito
          </Link>
        </Screen>
      )}

      {g && ui?.screen === "pause" && (
        <Screen label="Pausa">
          <h2 className="display text-5xl">Pausa</h2>
          <div className="flex gap-2">
            <button type="button" className={primary} onClick={() => g.togglePause()} autoFocus>
              Riprendi
            </button>
            <button type="button" className={btn} onClick={() => g.goMenu()}>
              Esci
            </button>
          </div>
        </Screen>
      )}

      {g && ui?.screen === "end" && ui.end && (
        <Screen label="Fine partita">
          <h1 className="display text-6xl text-[#f5c518]">{ui.end.title}</h1>
          <p className="display text-4xl">
            {ui.end.names[0]} {ui.end.score[0]} – {ui.end.score[1]} {ui.end.names[1]}
          </p>
          <table className="text-center text-lg">
            <thead>
              <tr className="display text-[#98a398]">
                <th className="px-4">{ui.end.names[0]}</th>
                <th className="px-4" />
                <th className="px-4">{ui.end.names[1]}</th>
              </tr>
            </thead>
            <tbody>
              {ui.end.rows.map((r) => (
                <tr key={r.label}>
                  <td className="px-4 py-0.5">{r.a}</td>
                  <td className="display px-4 py-0.5 text-[#98a398]">{r.label}</td>
                  <td className="px-4 py-0.5">{r.b}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex gap-2">
            <button type="button" className={primary} onClick={() => g.again()} autoFocus>
              Rivincita
            </button>
            <button type="button" className={btn} onClick={() => g.goMenu()}>
              Menu
            </button>
          </div>
        </Screen>
      )}
    </div>
  );
}
