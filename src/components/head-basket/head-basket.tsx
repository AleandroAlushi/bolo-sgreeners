"use client";

/**
 * Sgreeners Head Basket: la tela del gioco, i tasti touch e le schermate (menu, scelta del
 * giocatore, comandi, sfida online, pausa, fine partita). Il gioco vero sta in src/game/head-basket.
 */
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Game, type Mode, type UiState } from "@/game/head-basket/game";
import { ROSTER, headSrc } from "@/game/head-basket/roster";
import "./head-basket.css";

const noop = () => () => {};

function useGameUi(game: Game | null): UiState | null {
  return useSyncExternalStore(game ? game.subscribe : noop, game ? game.getUi : () => null, () => null);
}

const btn = "display rounded-full border border-[#273027] bg-[#121712] px-5 py-2 text-xl tracking-wide text-[#f2f5f0] transition hover:border-[#5ed16a] focus-visible:outline-2 focus-visible:outline-[#5ed16a] disabled:opacity-40 [@media(max-height:500px)]:text-lg";
const primary = "display rounded-full border border-[#5ed16a] bg-[#5ed16a] px-5 py-2 text-xl tracking-wide text-[#08120a] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-white";

function Screen({ children, menu, label }: { children: ReactNode; menu?: boolean; label: string }) {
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

export function HeadBasket() {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [turned, setTurned] = useState(false);
  const [island, setIsland] = useState<"" | "left" | "right">("");
  const [env, setEnv] = useState({ touch: false, full: false, iosBrowser: false });
  const [copied, setCopied] = useState(false);
  const ui = useGameUi(game);

  useEffect(() => {
    const invite = /sfida=([a-z0-9]{6})/i.exec(location.hash)?.[1]?.toLowerCase() ?? null;
    const g = new Game(canvasRef.current!, invite);
    // font del sito (Bebas Neue) anche per le scritte disegnate sulla tela
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim();
    const font = `${family ? family + ", " : ""}"Bebas Neue", Impact, "Arial Narrow", sans-serif`;
    g.setFont(font);
    if (family) void document.fonts.load(`30px ${family}`).then(() => g.setFont(font + " ")).catch(() => {});
    setGame(g);
    // in sviluppo il gioco si raggiunge dalla console (prove automatiche)
    if (process.env.NODE_ENV === "development") (window as unknown as { __hb?: Game }).__hb = g;

    // misure della tela; le safe area cambiano un attimo dopo la rotazione (iPhone)
    const fit = () => {
      const st = stageRef.current;
      if (!st) return;
      const cs = getComputedStyle(st);
      const w = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      g.resize(w || innerWidth, h || innerHeight, devicePixelRatio || 1);
      const root = rootRef.current;
      root?.style.setProperty("--hb-vw", `${innerWidth}px`);
      root?.style.setProperty("--hb-vh", `${innerHeight}px`);
    };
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
    const standalone = matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    setEnv({ touch: matchMedia("(pointer: coarse)").matches, full: canFullscreen(), iosBrowser: /iPhone|iPod/.test(navigator.userAgent) && !standalone });
    // pausa quando si cambia app
    const vis = () => {
      if (document.hidden && g.ui.screen === null && g.ui.mode !== "online") g.togglePause();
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
  // inizio partita: si chiede l'orizzontale (dopo il tocco su "Conferma" il browser lo permette)
  useEffect(() => {
    if (playing) toLandscape(false);
  }, [playing]);
  // il gioco girato cambia le misure della tela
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
        <canvas ref={canvasRef} className="hb-canvas" width={1280} height={640} aria-label="Campo di gioco" />
      </div>

      {playing && g && (
        <div className="hb-hud" style={{ top: env.touch ? "calc(env(safe-area-inset-top) + 16%)" : undefined, bottom: env.touch ? undefined : "max(8px, env(safe-area-inset-bottom))" }}>
          <button type="button" onClick={(e) => (e.currentTarget.blur(), g.toggleMute())}>
            {ui.muted ? "Audio no" : "Audio sì"}
          </button>
          {ui.mode !== "online" && (
            <button type="button" onClick={(e) => (e.currentTarget.blur(), g.togglePause())}>
              Pausa
            </button>
          )}
          {env.full && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                if (document.fullscreenElement) void document.exitFullscreen();
                else toLandscape(true);
                if (!document.fullscreenElement && !matchMedia("(pointer: coarse)").matches) void document.documentElement.requestFullscreen?.();
              }}
            >
              Schermo intero
            </button>
          )}
        </div>
      )}

      <div ref={padRef} className="hb-pad" style={{ display: playing && env.touch ? "flex" : "none" }} aria-hidden>
        <div>
          <button data-k="l">◀</button>
          <button data-k="r">▶</button>
        </div>
        <div>
          <button data-k="s" className="hb-special">
            ★
          </button>
          <button data-k="k">Tiro</button>
          <button data-k="j">▲</button>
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

      {g && ui && ui.screen === "menu" && <Menu g={g} ui={ui} iosBrowser={env.iosBrowser} />}
      {g && ui && ui.screen === "help" && <Help g={g} touch={env.touch} />}
      {g && ui && ui.screen === "select" && <Select g={g} ui={ui} />}
      {g && ui && ui.screen === "lobby" && (
        <Screen label="Sfida un amico">
          <h2 className="display text-4xl text-[#d7d83a]">{ui.lobby.title}</h2>
          <p className="max-w-xl text-center text-[#98a398]">{ui.lobby.text}</p>
          {ui.lobby.url && (
            <div className="flex w-full max-w-xl flex-col items-center gap-3">
              <code className="block w-full select-all break-all rounded-xl border border-[#273027] bg-[#121712] px-4 py-2 text-center text-sm text-[#d7d83a]">{ui.lobby.url}</code>
              <div className="flex flex-wrap justify-center gap-2">
                {typeof navigator !== "undefined" && "share" in navigator && (
                  <button type="button" className={primary} onClick={() => navigator.share({ title: "Sgreeners Head Basket", text: "Ti sfido a Sgreeners Head Basket! 🏀", url: ui.lobby.url! }).catch(() => {})}>
                    Condividi
                  </button>
                )}
                <button
                  type="button"
                  className={btn}
                  onClick={() =>
                    navigator.clipboard
                      ?.writeText(ui.lobby.url!)
                      .then(() => {
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      })
                      .catch(() => {})
                  }
                >
                  {copied ? "Copiato!" : "Copia link"}
                </button>
              </div>
              <p className="text-[#5ed16a]">{ui.lobby.status}</p>
            </div>
          )}
          <button type="button" className={btn} onClick={() => g.goMenu()}>
            Annulla
          </button>
        </Screen>
      )}
      {g && ui && ui.screen === "pause" && (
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
      {g && ui && ui.screen === "end" && (
        <Screen label="Fine partita">
          <h1 className="display text-6xl text-[#d7d83a] [@media(max-height:500px)]:text-5xl">{ui.end.title}</h1>
          <p className="whitespace-pre-line text-center text-lg text-[#c8d0c6]">{ui.end.text}</p>
          <div className="flex gap-2">
            {ui.end.again && (
              <button type="button" className={primary} onClick={() => g.again()} autoFocus>
                {ui.end.again}
              </button>
            )}
            <button type="button" className={btn} onClick={() => g.goMenu()}>
              Menu
            </button>
          </div>
        </Screen>
      )}
    </div>
  );
}

const MODES: [Mode, string][] = [
  ["cpu", "1 giocatore"],
  ["online", "Sfida un amico"],
  ["duo", "2 sulla tastiera"],
  ["cup", "Torneo"],
];

function Menu({ g, ui, iosBrowser }: { g: Game; ui: UiState; iosBrowser: boolean }) {
  const [heads] = useState(() => ROSTER.filter((c) => !g.isLocked(c) && !c.evil).sort(() => Math.random() - 0.5).slice(0, 7));
  return (
    <Screen menu label="Menu">
      <div className="flex justify-center -space-x-3">
        {heads.map((c) => (
          // eslint-disable-next-line @next/next/no-img-element -- teste piccole e già ottimizzate (webp)
          <img key={c.id} src={headSrc(c.id)} alt="" className="h-14 w-14 object-contain drop-shadow-lg sm:h-16 sm:w-16 [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10" />
        ))}
      </div>
      <h1 className="display text-center text-6xl leading-[.9] [@media(max-height:500px)]:text-4xl">
        Sgreeners
        <br />
        <span className="text-[#5ed16a]">Head Basket</span>
      </h1>
      <div className="flex flex-wrap justify-center gap-2">
        {MODES.map(([m, label], i) => (
          <button key={m} type="button" className={i === 0 ? primary : btn} onClick={() => g.setMode(m)}>
            {label}
          </button>
        ))}
        <button type="button" className={btn} onClick={() => g.show("help")}>
          Comandi
        </button>
      </div>
      <div className="flex items-center gap-1" role="group" aria-label="Difficoltà del computer">
        {["Facile", "Normale", "Difficile"].map((n, i) => (
          <button
            key={n}
            type="button"
            aria-pressed={ui.difficulty === i}
            className={`display rounded-full border px-3 py-1 text-base tracking-wide ${ui.difficulty === i ? "border-[#5ed16a] text-[#5ed16a]" : "border-[#273027] text-[#98a398]"}`}
            onClick={() => g.setDifficulty(i as 0 | 1 | 2)}
          >
            {n}
          </button>
        ))}
      </div>
      {iosBrowser && (
        <p className="max-w-md text-center text-sm text-[#98a398]">
          📲 Per giocare a tutto schermo aprilo dall&apos;app Sgreeners, oppure da Safari: <b>Condividi → Aggiungi alla schermata Home</b>.
        </p>
      )}
      <Link href="/" className="text-sm text-[#98a398] underline-offset-4 hover:underline">
        ← Torna al sito
      </Link>
    </Screen>
  );
}

function Help({ g, touch }: { g: Game; touch: boolean }) {
  const k = "rounded border border-[#273027] bg-[#121712] px-1.5 py-0.5 font-mono text-sm";
  return (
    <Screen label="Comandi">
      <h2 className="display text-4xl">Comandi</h2>
      {touch ? (
        <p className="max-w-xl text-center text-[#c8d0c6]">
          ◀ ▶ per muoverti (doppio tocco: scatto), ▲ per saltare (tienilo premuto per saltare più in alto), <b>Tiro</b> per tirare o rubare, ★ per la mossa speciale.
        </p>
      ) : (
        <table className="text-left">
          <thead>
            <tr className="display text-[#98a398]">
              <td />
              <td className="px-3">Giocatore 1</td>
              <td className="px-3">Giocatore 2</td>
            </tr>
          </thead>
          <tbody className="[&_td]:px-3 [&_td]:py-1">
            <tr>
              <td>Muovi (doppio tocco: scatto)</td>
              <td>
                <kbd className={k}>A</kbd> <kbd className={k}>D</kbd>
              </td>
              <td>
                <kbd className={k}>←</kbd> <kbd className={k}>→</kbd>
              </td>
            </tr>
            <tr>
              <td>Salta</td>
              <td>
                <kbd className={k}>W</kbd>
              </td>
              <td>
                <kbd className={k}>↑</kbd>
              </td>
            </tr>
            <tr>
              <td>Tira / ruba</td>
              <td>
                <kbd className={k}>Spazio</kbd>
              </td>
              <td>
                <kbd className={k}>Invio</kbd> o <kbd className={k}>M</kbd>
              </td>
            </tr>
            <tr>
              <td>Mossa speciale</td>
              <td>
                <kbd className={k}>S</kbd>
              </td>
              <td>
                <kbd className={k}>↓</kbd>
              </td>
            </tr>
          </tbody>
        </table>
      )}
      <ul className="max-w-2xl list-disc space-y-1.5 pl-5 text-[#c8d0c6] marker:text-[#5ed16a]">
        <li>
          <b className="text-white">Tiro.</b> Da fermo il giocatore salta e tira da solo. Se salti tu e tiri in cima al salto, è un <b>rilascio perfetto</b>: molto più preciso. Oltre l&apos;arco vale 3. Hai 8 secondi.
        </li>
        <li>
          <b className="text-white">Sotto canestro.</b> Da terra vicino al ferro fai il terzo tempo; in aria vicino al ferro schiacci.
        </li>
        <li>
          <b className="text-white">Scatto.</b> Doppio tocco verso il canestro: crossover (se il difensore è sbilanciato, cade). Doppio tocco all&apos;indietro: step-back, e il tiro dopo è più libero.
        </li>
        <li>
          <b className="text-white">Difesa.</b> Chi ha la palla non ti passa attraverso. Tiro senza palla: provi a rubarla (meglio mentre palleggia basso). Salta davanti a un tiro per stopparlo, ma sul pallone che scende nel ferro è interferenza.
        </li>
        <li>
          <b className="text-white">Mossa speciale.</b> Quando la barra è piena. Stoppate, rubate e caviglie rotte la caricano di più.
        </li>
      </ul>
      <button type="button" className={primary} onClick={() => g.show("menu")} autoFocus>
        Indietro
      </button>
    </Screen>
  );
}

function Select({ g, ui }: { g: Game; ui: UiState }) {
  const c = ROSTER[ui.cursor];
  const locked = g.isLocked(c);
  const title = ui.mode === "duo" ? `Giocatore ${ui.picking + 1}: scegli` : ui.mode === "cup" ? "Torneo: scegli il tuo Sgreener" : ui.mode === "online" ? (ui.guest ? "Ti hanno sfidato! Scegli il tuo Sgreener" : "Sfida un amico: scegli il tuo Sgreener") : "Scegli il giocatore";
  return (
    <Screen label="Scelta del giocatore">
      <h2 className="display text-3xl">{title}</h2>
      <div className="hb-grid">
        {ROSTER.map((p, i) => {
          const lock = g.isLocked(p);
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={i === ui.cursor}
              aria-label={lock ? "Personaggio bloccato" : `${p.name}, ${p.role}`}
              onClick={() => g.setCursor(i)}
              onDoubleClick={() => g.confirmPick()}
              className={`relative flex flex-col items-center rounded-xl border bg-[#121712] px-1 pb-1 pt-1 text-xs transition ${i === ui.cursor ? "border-[#5ed16a] bg-[#163a1d]" : "border-[#273027]"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- teste piccole (webp) */}
              <img src={headSrc(p.id)} alt="" className={`aspect-square w-full object-contain [@media(max-height:500px)]:h-[12vh] ${lock ? "brightness-0 opacity-60" : ""}`} />
              <span className="display absolute right-1 top-0.5 text-sm text-[#f5a00f]">{lock ? "?" : p.num}</span>
              <span className="display truncate text-sm tracking-wide">{lock ? "???" : p.nick}</span>
            </button>
          );
        })}
      </div>
      <div className="min-h-[4.5rem] max-w-2xl text-center [@media(max-height:500px)]:min-h-0 [@media(max-height:500px)]:text-sm" aria-live="polite">
        {locked ? (
          c.evil ? (
            <>
              <h3 className="display text-xl">Versione evil</h3>
              <p className="text-[#98a398]">Fai arrabbiare il coach ai tiri liberi della pagina Staff del sito per sbloccarla.</p>
            </>
          ) : (
            <>
              <h3 className="display text-xl">Personaggio segreto</h3>
              <p className="text-[#98a398]">Vinci il torneo per sbloccarlo.</p>
            </>
          )
        ) : (
          <>
            <h3 className="display text-xl">
              {c.name}
              {c.num ? ` · #${c.num}` : ""} · {c.role}
            </h3>
            <p>
              <b className="text-[#d7d83a]">★ {c.move}</b> <span className="text-[#c8d0c6]">{c.desc}</span>
            </p>
          </>
        )}
      </div>
      <div className="flex gap-2">
        <button type="button" className={btn} onClick={() => g.goMenu()}>
          Menu
        </button>
        <button type="button" className={btn} onClick={() => g.randomPick()}>
          A caso
        </button>
        <button type="button" className={primary} disabled={locked} onClick={() => g.confirmPick()}>
          Conferma
        </button>
      </div>
    </Screen>
  );
}
