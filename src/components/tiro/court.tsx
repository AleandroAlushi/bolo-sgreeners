"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ball, ballFrame } from "@/components/scene/ball";
import { shirtArt } from "@/components/scene/shirt-art";
import { lessMotion } from "@/components/scene/use-scene";
import { courtOf, type Player } from "@/game/tiro/career";
import { CONFIG, DISTANCES, ITEMS, byId, type Distance } from "@/game/tiro/config";
import { Game, type MeterView } from "@/game/tiro/game";
import { hex, type Look } from "@/game/tiro/render";
import { readSave, writeSave } from "@/game/tiro/save";
import type { Grade } from "@/game/tiro/sim";
import type { V3 } from "@/components/scene/gl";
import { Bolo } from "./bolo";
import { Career } from "./career";
import { Challenge } from "./challenge";
import { TiroContext, useSave, type Listener, type Screen, type Tiro } from "./context";
import { Menu } from "./menu";
import { METER_H, METER_W, Meter, Paste, meterPoint, meterTurn } from "./parts";
import { Courts, Players, Shop, Upgrades, Wardrobe } from "./sheets";

const MODES: Screen[] = ["carriera", "bolo", "sfida"];
/** dove si apre il gioco: un link di sfida porta dritto lì */
function firstScreen(): Screen {
  const q = new URLSearchParams(window.location.search);
  return q.has("sfida") ? "sfida" : q.has("bolo") ? "bolo" : "menu";
}

export function TiroCourt({ players }: { players: Player[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLElement>(null);
  const listenerRef = useRef<Listener>({});
  const leaveRef = useRef<string | null>(null);
  const touch = useRef<HTMLButtonElement>(null);
  const focus = useCallback(() => touch.current?.focus({ preventScroll: true }), []);
  const [game, setGame] = useState<Game | null>(null);
  const [fault, setFault] = useState(false);
  /** se il telefono spegne il 3D (succede tornando da un'altra app) si ricostruisce il campo */
  const [round, setRound] = useState(0);
  const [hot, setHot] = useState(false);
  const [word, setWord] = useState<{ text: string; tone: string; small?: string; n: number } | null>(null);
  const [windows, setWindows] = useState<Distance>(DISTANCES[1]);
  const [muted, setMuted] = useState(false);
  const [screen, setScreen] = useState<Screen>(firstScreen);
  const go = useCallback((s: Screen) => {
    // uscendo da una sfida il suo link non deve restare nell'indirizzo
    if (s !== "sfida" && s !== "bolo" && window.location.search) window.history.replaceState(null, "", "/gioco");
    setScreen(s);
  }, []);
  const save = useSave();
  const player = players.find((p) => p.slug === save.giocatore) ?? null;

  const say = useCallback((text: string, tone: "bene" | "male" | "oro", small?: string) => setWord((w) => ({ text, tone, small, n: (w?.n ?? 0) + 1 })), []);

  // ---- il campo: si costruisce una volta sola
  useEffect(() => {
    const box = stage.current!;
    // un foglio nuovo ogni volta: uno già chiuso non si può riaprire
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    box.prepend(canvas);
    let gone = false;
    canvas.addEventListener("webglcontextlost", () => !gone && setRound((n) => n + 1));
    let burning = false;
    const T = CONFIG.testi;
    const tone: Record<Grade, "bene" | "male" | "oro"> = { perfetto: "bene", buono: "oro", presto: "male", tardi: "male" };
    const g = Game.create(
      canvas,
      {
        shot: (grade, s) => {
          say(T[grade], tone[grade]);
          listenerRef.current.shot?.(grade, s);
        },
        result: (s) => listenerRef.current.result?.(s),
        ready: () => listenerRef.current.ready?.(),
        windows: setWindows,
        meter: (m: MeterView) => {
          const [el, c] = [meter.current, cursor.current];
          if (!el || !c) return;
          el.dataset.vista = m.show ? "si" : "no";
          el.dataset.esito = m.grade ?? "";
          if (!m.show) return;
          const small = Math.min(1, window.innerHeight / 680);
          const x = Math.min(window.innerWidth - METER_W * small - 4, Math.max(4, m.x));
          el.style.transform = `translate(${x.toFixed(1)}px, ${(m.y - (METER_H * small) / 2).toFixed(1)}px) scale(${small.toFixed(3)})`;
          el.querySelector("g")?.setAttribute("transform", meterTurn(m.shift));
          const [px, py] = meterPoint(m.u);
          c.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
          c.style.opacity = String(m.light);
          (c.firstElementChild as HTMLElement).style.setProperty("--f", String(ballFrame(m.u * 420)));
        },
        fire: (left) => {
          if (left > 0) root.current?.style.setProperty("--resta", left.toFixed(3));
          if (left > 0 !== burning) setHot((burning = left > 0));
        },
      },
      lessMotion(),
    );
    const ready = async () => {
      if (!g) return setFault(true);
      setMuted(g.sound.muted);
      const s = readSave();
      const [front] = await Promise.all([shirtArt({ kind: "canotta", name: "", number: null }), g.scenery(s.campetto, courtOf(s))]);
      if (gone) return;
      await g.front(front);
      if (gone) return;
      g.start();
      setGame(g);
      if (process.env.NODE_ENV === "development") (window as unknown as { __tiro: Game }).__tiro = g;
    };
    void ready();

    // la barra spaziatrice tira, tranne quando si sta usando un pulsante o un campo
    // (la distanza già scelta del BOLO non ha altro da fare: anche da lì si tira)
    const isSpace = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      return e.code === "Space" && (!!el.closest?.('.tiro-posto [aria-pressed="true"]') || !el.closest?.("a, input, select, .tiro-foglio, .tiro-angoli, .tiro-passa, .tiro-comandi, .tiro-menu"));
    };
    const down = (e: KeyboardEvent) => {
      if (!isSpace(e)) return;
      e.preventDefault();
      if (!e.repeat) g?.press(e.timeStamp);
    };
    const up = (e: KeyboardEvent) => {
      if (!isSpace(e)) return;
      e.preventDefault();
      g?.release(e.timeStamp);
    };
    let running = false;
    const pause = () => {
      if (document.hidden) {
        g?.stop();
        running = true;
      } else if (running) g?.start();
    };
    const leave = () => g?.cancel();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", pause);
    return () => {
      gone = true;
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", pause);
      setGame(null);
      g?.destroy();
      canvas.remove();
    };
  }, [say, round]);

  const away = save.indossa.divisa === "bianca";
  const dress = useCallback(
    async (who: 0 | 1, p: Player) => {
      const art = await shirtArt({ kind: "canotta", name: p.shirt, number: p.number, away: who === 0 ? away : !away });
      game?.dress(who, art);
    },
    [game, away],
  );

  // ---- chi tira e cosa indossa
  const shown = player ?? players[0];
  useEffect(() => {
    if (game && shown && !MODES.includes(screen)) void dress(0, shown);
  }, [game, shown, dress, screen]);
  const { pallone, scarpe, testa } = save.indossa;
  useEffect(() => {
    if (!game) return;
    const pair = (id: string): [V3, V3] | null => {
      const c = byId(ITEMS, id).colori;
      return c && c.length > 1 ? [hex(c[0]), hex(c[1])] : null;
    };
    const look: Look = { ball: pallone === "cuoio" ? [[0.62, 0.185, 0.035], [0.018, 0.014, 0.012]] : pair(pallone)!, shoes: pair(scarpe), head: testa };
    game.wear(look);
  }, [game, pallone, scarpe, testa]);

  // ---- il campetto con i suoi miglioramenti: sfide e BOLO decidono da sole
  const court = JSON.stringify(courtOf(save));
  useEffect(() => {
    if (game && screen !== "sfida") void game.scenery(save.campetto, JSON.parse(court));
  }, [game, save.campetto, court, screen]);
  useEffect(() => {
    if (!game || MODES.includes(screen)) return;
    game.accept(false);
    game.reset();
    game.who(0);
    game.goTo(1, 0);
    game.view(screen === "campetti" || screen === "migliora" ? "campetto" : "mostra");
  }, [game, screen]);

  const value = useMemo<Tiro | null>(() => game && { game, players, player, go, listenerRef, leaveRef, focus, dress, say }, [game, players, player, go, focus, dress, say]);
  const playing = MODES.includes(screen);

  return (
    <main ref={root} className="tiro" data-fuoco={hot ? "" : undefined} data-schermata={screen}>
      <div ref={stage} className="tiro-scena" data-stato={game ? "pronto" : "carica"} />
      {/* tutta la palestra è il pulsante */}
      <button
        ref={touch}
        type="button"
        className="tiro-tocco"
        aria-label={`${CONFIG.testi.aiuto}. Da tastiera, tieni premuta la barra spaziatrice.`}
        disabled={!game || !playing}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          game?.press(e.timeStamp);
        }}
        onPointerUp={(e) => e.isPrimary && game?.release(e.timeStamp)}
        onPointerCancel={() => game?.cancel()}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div ref={meter} className="tiro-guida" data-vista="no" aria-hidden>
        <Meter d={windows} />
        <span ref={cursor}>
          <Ball size={30} />
        </span>
      </div>

      <div className="tiro-angoli">
        {playing ? (
          <button type="button" className="tiro-tasto press" aria-label="Torna al menu" onClick={() => (!leaveRef.current || window.confirm(leaveRef.current)) && go("menu")}>
            <Cross />
          </button>
        ) : (
          <Link href="/" aria-label="Esci dal gioco" className="tiro-tasto press">
            <Cross />
          </Link>
        )}
        {!playing && game && (
          <span className="tiro-borsa">
            <Paste n={save.paste} />
          </span>
        )}
        <button
          type="button"
          className="tiro-tasto press"
          aria-pressed={!muted}
          aria-label="Suoni"
          onClick={() => {
            game?.sound.mute(!muted);
            setMuted(!muted);
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
            {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" />}
          </svg>
        </button>
      </div>

      {playing && (
        <p className="tiro-parola display" aria-live="polite">
          {word && (
            <span key={word.n} data-tono={word.tone}>
              {word.text}
              {word.small && <small>{word.small}</small>}
            </span>
          )}
        </p>
      )}
      {!game && <p className="tiro-attesa">{fault ? "Questo telefono non riesce ad aprire il campetto in 3D." : "Si accendono le luci…"}</p>}

      {value && (
        <TiroContext value={value}>
          {screen === "menu" && (player ? <Menu /> : <Players first onPick={(slug) => writeSave((s) => ({ ...s, giocatore: slug }))} />)}
          {screen === "giocatore" && <Players onPick={(slug) => writeSave((s) => ({ ...s, giocatore: slug }))} />}
          {screen === "campetti" && <Courts />}
          {screen === "migliora" && <Upgrades />}
          {screen === "spogliatoio" && <Wardrobe />}
          {screen === "negozio" && <Shop />}
          {screen === "carriera" && <Career hot={hot} />}
          {screen === "bolo" && <Bolo />}
          {(screen === "sfida" || screen === "classifica") && <Challenge key={screen} board={screen === "classifica"} />}
        </TiroContext>
      )}
    </main>
  );
}

const Cross = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
