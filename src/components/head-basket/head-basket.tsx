"use client";

/**
 * Sgreeners Head Basket: tela del gioco, tasti touch e schermate. Il gioco vero sta in
 * src/game/head-basket (la simulazione in sim/, che gira anche senza tela).
 */
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { CHARACTERS, characterById, headSrc } from "@/game/head-basket/characters";
import { Game, type EndInfo, type NetUi, type UiState } from "@/game/head-basket/game";
import { POWERS } from "@/game/head-basket/sim/powers";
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
  // la squadra di chi guarda questo schermo (chi entra in una sfida online gioca a destra)
  const hud0 = ui?.hud?.[ui.me];
  const powerInfo = hud0 ? POWERS.find((p) => p.id === hud0.power) : undefined;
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
        {/* in mezzo: superpotere (una volta) e mossa personale (quando la stella è piena) */}
        <div className="hb-mid">
          <button data-k="p" className="hb-small" data-off={hud0?.powerUsed ? "" : undefined} aria-label="Superpotere">
            <span className="text-2xl">{powerInfo?.icon ?? "⚡"}</span>
          </button>
          <button data-k="m" className="hb-small hb-star" data-ready={(hud0?.meter ?? 0) >= 1 ? "" : undefined} style={{ "--p": `${Math.round((hud0?.meter ?? 0) * 100)}%` } as CSSProperties} aria-label="Mossa personale">
            <span className="text-2xl">★</span>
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

      {/* cambi: nei secondi dopo un canestro */}
      {playing && g && ui?.subWindow && hud0 && hud0.bench.length > 1 && (
        <div className="hb-subs" role="group" aria-label="Cambio">
          <p className="display text-lg tracking-wide text-[#f5c518]">Cambio?</p>
          {hud0.bench.map((b, i) =>
            b.active ? null : (
              <button key={b.id} type="button" onClick={(e) => (e.currentTarget.blur(), g.requestSub(i))}>
                {/* eslint-disable-next-line @next/next/no-img-element -- teste piccole (webp) */}
                <img src={headSrc(b.id)} alt="" />
                <span className="display">{b.nick}</span>
                <i style={{ width: `${b.energy}%`, background: b.energy > 60 ? "#3ddc5a" : b.energy >= 30 ? "#f5c518" : "#ff4b3e" }} />
                {!env.touch && <kbd>{i + 1}</kbd>}
              </button>
            ),
          )}
        </div>
      )}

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

      {g && ui?.screen === "menu" && <Menu g={g} ui={ui} />}
      {g && ui?.screen === "team" && <Team g={g} ui={ui} touch={env.touch} />}
      {g && ui?.screen === "help" && <Help g={g} />}

      {g && ui?.screen === "pause" && (
        <Screen label="Pausa">
          <h2 className="display text-5xl">Pausa</h2>
          {ui.mode === "online" && <p className="text-[#98a398]">Sei in una sfida online: la partita va avanti.</p>}
          <div className="flex gap-2">
            <button type="button" className={primary} onClick={() => g.togglePause()} autoFocus>
              Riprendi
            </button>
            <button type="button" className={btn} onClick={() => g.toggleMute()}>
              {ui.muted ? "🔇 Audio no" : "🔊 Audio sì"}
            </button>
            <button type="button" className={btn} onClick={() => g.goMenu()}>
              Esci
            </button>
          </div>
        </Screen>
      )}

      {g && ui?.screen === "end" && ui.end && <End g={g} end={ui.end} online={ui.mode === "online"} status={ui.net?.status ?? ""} />}
      {g && ui?.screen === "lobby" && ui.net && <Lobby g={g} net={ui.net} />}
    </div>
  );
}

const DIFF = ["Facile", "Medio", "Difficile"];

function Menu({ g, ui }: { g: Game; ui: UiState }) {
  const team = ui.teams[0];
  return (
    <Screen menu label="Menu">
      <div className="flex justify-center -space-x-4">
        {team.map((id) => (
          // eslint-disable-next-line @next/next/no-img-element -- teste piccole (webp)
          <img key={id} src={headSrc(id)} alt="" className="h-20 w-20 object-contain drop-shadow-lg [@media(max-height:500px)]:h-14 [@media(max-height:500px)]:w-14" />
        ))}
      </div>
      <h1 className="display text-center text-6xl leading-[.9] [@media(max-height:500px)]:text-5xl">
        Sgreeners <span className="text-[#5ed16a]">Head Basket</span>
      </h1>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className={primary} onClick={() => g.chooseMode("cpu")} autoFocus>
          Gioca contro il computer
        </button>
        <button type="button" className={btn} onClick={() => g.chooseMode("online")}>
          Sfida un amico
        </button>
        <button type="button" className={btn} onClick={() => g.chooseMode("duo")}>
          Due giocatori
        </button>
        <button type="button" className={btn} onClick={() => g.show("help")}>
          Comandi
        </button>
      </div>
      <div className="flex items-center gap-1" role="group" aria-label="Difficoltà del computer">
        {DIFF.map((n, i) => (
          <button key={n} type="button" aria-pressed={ui.difficulty === i} onClick={() => g.setDifficulty(i as 0 | 1 | 2)} className={`display rounded-full border px-3 py-1 text-base tracking-wide ${ui.difficulty === i ? "border-[#5ed16a] text-[#5ed16a]" : "border-[#273027] text-[#98a398]"}`}>
            {n}
          </button>
        ))}
      </div>
      <Link href="/" className="text-sm text-[#98a398] underline-offset-4 hover:underline">
        ← Torna al sito
      </Link>
    </Screen>
  );
}

function Team({ g, ui, touch }: { g: Game; ui: UiState; touch: boolean }) {
  const side = ui.picking;
  const team = ui.teams[side];
  const duo = ui.mode === "duo";
  const last = !duo || side === 1;
  const online = ui.mode === "online";
  const guest = online && ui.net?.role === "guest";
  const title = duo ? `Giocatore ${side + 1}: squadra e superpotere` : guest ? "Ti hanno sfidato! Scegli squadra e superpotere" : online ? "Sfida un amico: squadra e superpotere" : "La tua squadra e il superpotere";
  return (
    <Screen label="Squadra e superpotere">
      <h2 className="display text-center text-3xl [@media(max-height:500px)]:text-2xl">{title}</h2>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {/* squadra: il primo parte in campo, gli altri in panchina */}
        <div className="flex gap-2">
          {[0, 1, 2].map((k) => {
            const id = team[k];
            return (
              <button
                key={k}
                type="button"
                disabled={!id || k === 0}
                aria-label={id ? (k === 0 ? `${characterById(id).nick}, in campo` : `${characterById(id).nick}, in panchina: tocca per farlo partire in campo`) : "Posto libero"}
                onClick={() => id && g.makeStarter(id)}
                className={`relative flex h-24 w-20 flex-col items-center justify-end rounded-xl border-2 disabled:opacity-100 [@media(max-height:500px)]:h-20 [@media(max-height:500px)]:w-16 ${id ? (k === 0 ? "border-[#f5c518] bg-[#3a3410]" : "border-[#5ed16a] bg-[#163a1d]") : "border-dashed border-[#3a463a]"}`}
              >
                {id ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- teste piccole (webp) */}
                    <img src={headSrc(id)} alt="" className="absolute -top-3 h-20 w-20 object-contain [@media(max-height:500px)]:h-16 [@media(max-height:500px)]:w-16" />
                    <span className="display relative z-10 text-sm">{characterById(id).nick}</span>
                    <span className="display relative z-10 pb-1 text-[10px] text-[#98a398]">{k === 0 ? "IN CAMPO" : "PANCHINA"}</span>
                  </>
                ) : (
                  <span className="pb-8 text-2xl text-[#3a463a]">+</span>
                )}
              </button>
            );
          })}
        </div>
        {/* superpotere della squadra */}
        <div className="flex gap-1.5" role="radiogroup" aria-label="Superpotere">
          {POWERS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={ui.powers[side] === p.id} title={p.text} onClick={() => g.setPower(side, p.id)} className={`flex w-[4.6rem] flex-col items-center rounded-xl border-2 px-1 py-1.5 ${ui.powers[side] === p.id ? "border-[#f5c518] bg-[#3a3410]" : "border-[#273027] bg-[#121712]"}`}>
              <span className="text-2xl">{p.icon}</span>
              <span className="display text-sm">{p.name}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="max-w-xl text-center text-sm text-[#98a398]">{POWERS.find((p) => p.id === ui.powers[side])!.text} Tocca i personaggi per fare la squadra (2 o 3) e di nuovo per toglierli; in alto, tocca chi è in panchina per farlo partire in campo.</p>
      <div className="hb-grid">
        {CHARACTERS.map((c) => {
          const lock = g.isLocked(c);
          const pos = team.indexOf(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={pos >= 0}
              aria-label={lock ? "Personaggio bloccato" : `${c.name}, ${c.role}. Mossa: ${c.moveName}`}
              disabled={lock}
              title={lock ? (c.lock === "secret" ? "Vinci una partita a Difficile per sbloccarlo" : "Fai arrabbiare il coach ai tiri liberi della pagina Staff") : `${c.moveName}: ${c.moveText}`}
              onClick={() => g.toggleMember(c.id)}
              className={`relative flex flex-col items-center rounded-xl border bg-[#121712]/90 px-1 pb-1 pt-1 text-xs transition ${pos >= 0 ? "border-[#5ed16a] bg-[#163a1d]" : "border-[#273027]"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- teste piccole (webp) */}
              <img src={headSrc(c.id)} alt="" className={`aspect-square w-full object-contain [@media(max-height:500px)]:h-[10vh] ${lock ? "brightness-0 opacity-50" : ""}`} />
              <span className="display truncate text-sm tracking-wide">{lock ? "???" : c.nick}</span>
              {pos >= 0 && <span className="display absolute left-1 top-0.5 rounded-full bg-[#5ed16a] px-1.5 text-xs text-[#06140a]">{pos + 1}</span>}
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        <button type="button" className={btn} onClick={() => (side === 1 ? g.chooseMode("duo") : g.goMenu())}>
          Indietro
        </button>
        <button type="button" className={btn} onClick={() => g.randomTeamFor(side)}>
          A caso
        </button>
        <button type="button" className={primary} disabled={team.length < 2} onClick={() => g.confirmTeam()} autoFocus>
          {guest ? "Entra in partita" : online ? "Crea il link" : last ? "Palla a due!" : "Avanti"}
        </button>
      </div>
      {!touch && <p className="text-xs text-[#5f6b5f]">Comandi: {duo ? "G1 A/D W F G H J (cambi 1 2 3) · G2 frecce ↑ K L M N (cambi 8 9 0)" : "A/D W F G H J (cambi 1 2 3) o frecce ↑ K L M N"}</p>}
    </Screen>
  );
}

function Help({ g }: { g: Game }) {
  const k = "rounded border border-[#273027] bg-[#121712] px-1.5 py-0.5 font-mono text-sm";
  const rows: [string, string, string][] = [
    ["Muovi", "A D", "← →"],
    ["Salto (in difesa stoppa)", "W", "↑"],
    ["Mano: tiro, o rubata in difesa", "F", "K"],
    ["Scatto", "G", "L"],
    ["Superpotere (una volta)", "H", "M"],
    ["Mossa personale (stella piena)", "J", "N"],
    ["Cambio, dopo un canestro", "1 2 3", "8 9 0"],
  ];
  return (
    <Screen label="Comandi">
      <h2 className="display text-4xl">Comandi</h2>
      <table className="text-left">
        <thead>
          <tr className="display text-[#98a398]">
            <td />
            <td className="px-3">Giocatore 1</td>
            <td className="px-3">Giocatore 2</td>
          </tr>
        </thead>
        <tbody className="[&_td]:px-3 [&_td]:py-0.5">
          {rows.map(([a, b, c]) => (
            <tr key={a}>
              <td>{a}</td>
              <td>
                <kbd className={k}>{b}</kbd>
              </td>
              <td>
                <kbd className={k}>{c}</kbd>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="max-w-2xl list-disc space-y-1 pl-5 text-sm text-[#c8d0c6] marker:text-[#5ed16a]">
        <li>Partita da 90 secondi. Dalla tua metà campo il tiro vale 3, oltre la metà 2; la schiacciata 2. In parità, golden basket.</li>
        <li>
          <b className="text-white">Schiacciata:</b> scatto verso il ferro e poi salto, oppure due volte Mano, quando sei vicino.
        </li>
        <li>
          <b className="text-white">Energia:</b> tirare, scattare e schiacciare stanca; sotto il verde si sbaglia di più. In panchina si recupera: cambia dopo un canestro.
        </li>
        <li>Sul telefono: frecce a sinistra, Scatto · Mano · Salto a destra, superpotere e mossa in mezzo.</li>
        <li>
          <b className="text-white">Sfida un amico:</b> crei un link e glielo mandi; ognuno gioca dal suo telefono.
        </li>
      </ul>
      <button type="button" className={primary} onClick={() => g.show("menu")} autoFocus>
        Indietro
      </button>
    </Screen>
  );
}

function End({ g, end, online, status }: { g: Game; end: EndInfo; online: boolean; status: string }) {
  return (
    <Screen label="Fine partita">
      <h1 className="display text-6xl text-[#f5c518] [@media(max-height:500px)]:text-5xl">{end.title}</h1>
      <p className="display text-4xl">
        {end.names[0]} {end.score[0]} – {end.score[1]} {end.names[1]}
      </p>
      {end.unlocked && <p className="rounded-xl border border-[#f5c518] bg-[#3a3410] px-4 py-2 text-center text-[#f5c518]">🔓 {end.unlocked}</p>}
      <div className="flex flex-wrap items-center justify-center gap-6">
        {end.mvp && (
          <div className="flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- testa piccola (webp) */}
            <img src={headSrc(end.mvp.id)} alt="" className="h-24 w-24 object-contain drop-shadow-lg [@media(max-height:500px)]:h-16 [@media(max-height:500px)]:w-16" />
            <span className="display text-xl text-[#f5c518]">MVP · {end.mvp.nick}</span>
            <span className="text-sm text-[#98a398]">{end.mvp.pts} punti</span>
          </div>
        )}
        <table className="text-center text-lg">
          <thead>
            <tr className="display text-[#98a398]">
              <th className="px-4">{end.names[0]}</th>
              <th className="px-4" />
              <th className="px-4">{end.names[1]}</th>
            </tr>
          </thead>
          <tbody>
            {end.rows.map((r) => (
              <tr key={r.label}>
                <td className="px-4 py-0.5">{r.a}</td>
                <td className="display px-4 py-0.5 text-[#98a398]">{r.label}</td>
                <td className="px-4 py-0.5">{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className={primary} onClick={() => g.again()} autoFocus>
          Rivincita
        </button>
        {!online && (
          <button type="button" className={btn} onClick={() => g.changeTeam()}>
            Cambia squadra
          </button>
        )}
        <button type="button" className={btn} onClick={() => g.goMenu()}>
          Menu
        </button>
      </div>
      {online && status && <p className="text-sm text-[#98a398]">{status}</p>}
    </Screen>
  );
}

/** sfida online: il link da mandare all'amico, o l'attesa di chi l'ha aperto */
function Lobby({ g, net }: { g: Game; net: NetUi }) {
  const [copied, setCopied] = useState(false);
  const host = net.role === "host" && !net.error;
  const canShare = typeof navigator !== "undefined" && !!navigator.share;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(net.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // niente appunti (browser vecchi): si seleziona il link, da copiare a mano
      const el = document.getElementById("hb-link");
      if (el) getSelection()?.selectAllChildren(el);
    }
  };
  const share = () => navigator.share({ title: "Sgreeners Head Basket", text: "Ti sfido a Sgreeners Head Basket! 🏀", url: net.link }).catch(() => {});
  const title = net.error ? "Partita interrotta" : host ? "Sfida un amico" : "Ti stai collegando…";
  return (
    <Screen label="Sfida online">
      <h2 className="display text-5xl [@media(max-height:500px)]:text-4xl">{title}</h2>
      {host && (
        <>
          <p className="text-center text-[#c8d0c6]">Mandagli questo link: la partita comincia appena lo apre e sceglie la squadra.</p>
          <p id="hb-link" className="max-w-full select-all break-all rounded-xl border border-[#273027] bg-[#121712] px-4 py-2 font-mono text-sm text-[#5ed16a]">
            {net.link}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {canShare && (
              <button type="button" className={primary} onClick={share} autoFocus>
                Condividi
              </button>
            )}
            <button type="button" className={canShare ? btn : primary} onClick={copy} autoFocus={!canShare}>
              {copied ? "Copiato!" : "Copia link"}
            </button>
          </div>
        </>
      )}
      <p role="status" className={`text-center ${net.error ? "text-[#ff8a7a]" : "text-[#98a398]"}`}>
        {!net.error && <span className="hb-dot" aria-hidden />}
        {net.status}
      </p>
      <button type="button" className={btn} onClick={() => g.goMenu()}>
        {net.error ? "Menu" : "Indietro"}
      </button>
    </Screen>
  );
}
