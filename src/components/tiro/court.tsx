"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { shirtArt, shirtFront } from "@/components/scene/shirt-art";
import { lessMotion } from "@/components/scene/use-scene";
import type { Player } from "@/game/tiro/career";
import { CONFIG, DISTANCES, PLACES, byId, type Distance, type PlaceId } from "@/game/tiro/config";
import { Game, type MeterView, type ShotInfo } from "@/game/tiro/game";
import { Match } from "@/game/tiro/match";
import { hex, type Look } from "@/game/tiro/render";
import { Force, Sheet } from "./parts";

const P = CONFIG.partita;
/** campetti di prova: quelli veri della squadra arrivano dalle foto (docs/note/gioco-tiro.md) */
const COURT = { retina: 1, tabellone: 1, luci: 1, tribune: 2, pubblico: 3 };
const PLAIN = { retina: 0, tabellone: 0, luci: 0, tribune: 0, pubblico: 0 };

const LOOKS: [Look, Look] = [
  { ball: [[0.62, 0.185, 0.035], [0.018, 0.014, 0.012]], head: "niente", body: { skin: hex("#c99272"), hair: hex("#3b2417"), shoe: [hex("#f3f2ec"), hex("#f07818")], away: false } },
  { ball: [[0.05, 0.22, 0.55], [0.85, 0.5, 0.05]], head: "niente", body: { skin: hex("#a9704f"), hair: hex("#15100d"), shoe: [hex("#1c1f24"), hex("#e9ebe8")], away: true } },
];

type Phase = "menu" | "maglia" | "campetto" | "via" | "gioco" | "sirena" | "fine";
interface Board {
  points: [number, number];
  left: number;
  bonus: number;
  hot: [boolean, boolean];
}
const ZERO: Board = { points: [0, 0], left: P.secondi, bonus: 0, hot: [false, false] };

export function TiroCourt({ players }: { players: Player[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLElement>(null);
  const match = useRef<Match | null>(null);
  const spots = useRef<[number, number]>([0, 0]);
  const phaseRef = useRef<Phase>("menu");
  const line = useRef<{ pts: [number, number][]; age: number }>({ pts: [], age: 9 });
  const [game, setGame] = useState<Game | null>(null);
  const [fault, setFault] = useState(false);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>("menu");
  const [muted, setMuted] = useState(false);
  const [distance, setDistance] = useState<Distance>(DISTANCES[1]);
  const [board, setBoard] = useState<Board>(ZERO);
  const [word, setWord] = useState<{ text: string; tone: string; small?: string; n: number } | null>(null);
  const [rivalWord, setRivalWord] = useState<{ text: string; n: number } | null>(null);
  const [shirt, setShirt] = useState(() => players[0]?.slug ?? "");
  const [level, setLevel] = useState(P.avversari[0].id);
  const [place, setPlace] = useState<PlaceId>("palestra");
  const [taught, setTaught] = useState(false);
  /** la partita appena finita */
  const [M, setM] = useState<Pick<Match, "points" | "numbers"> | null>(null);
  const me = players.find((p) => p.slug === shirt) ?? players[0];
  const rival = P.avversari.find((a) => a.id === level) ?? P.avversari[0];

  const go = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);
  const say = useCallback((text: string, tone: string, small?: string) => setWord((w) => ({ text, tone, small, n: (w?.n ?? 0) + 1 })), []);

  /** il posto dopo. L'avversario sta più vicino al canestro e un passo di lato: lo si vede tirare senza che copra */
  const move = useCallback((g: Game, who: 0 | 1, now = false) => {
    const at = spots.current;
    if (who === 0) at[0] = now ? 0 : (at[0] + 1) % P.posti.length;
    const [d, a] = P.posti[at[0]];
    if (who === 0) g.goTo(0, d, a, now);
    const mine = DISTANCES[d].angoli[a];
    const d2 = Math.max(0, d - 1);
    // cambia lato ogni volta che si sposta, restando nel campo
    at[1] = at[1] ? 0 : 1;
    const step = (Math.asin(1.3 / DISTANCES[d2].metri) * 180) / Math.PI;
    let angle = mine + (at[1] ? step : -step);
    if (Math.abs(angle) > 74) angle = mine - Math.sign(angle) * step;
    g.goTo(1, d2, 0, now, angle);
  }, []);

  const result = useCallback(
    (g: Game, s: ShotInfo) => {
      const m = match.current;
      if (!m) return;
      const r = m.score(s);
      g.heat(0, m.heat[0], m.hot[0]);
      g.heat(1, m.heat[1], m.hot[1]);
      g.board = m.bonus;
      setBoard({ points: [...m.points], left: m.left, bonus: m.bonus, hot: [...m.hot] });
      const T = CONFIG.testi;
      if (s.who === 1) {
        if (r.points) setRivalWord((w) => ({ text: `+${r.points}`, n: (w?.n ?? 0) + 1 }));
      } else if (r.points) {
        say(r.kind === "perfetto" ? T.perfetto : r.kind === "tabellone" ? T.tabellone : T.canestro, r.kind === "perfetto" ? "bene" : r.kind === "tabellone" ? "viola" : "oro", `+${r.points}${s.lucky ? " con la palla fortunata" : s.hot ? " doppi!" : ""}`);
        g.sound.crowd(3);
      } else {
        // cosa correggere: prima la direzione, se è quella che ha rovinato il tiro
        const off = Math.abs(s.angle) > CONFIG.gesto.gradi * 1.25;
        say(off ? (s.angle > 0 ? T.destra : T.sinistra) : s.zone === "corto" ? T.corto : s.zone === "verde" ? T.canestro.replace("!", "… no") : T.lungo, "male");
      }
      if (s.made && phaseRef.current === "gioco") move(g, s.who);
    },
    [move, say],
  );

  // ---- il campo: si costruisce una volta sola
  useEffect(() => {
    const box = stage.current!;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    let gone = false;
    canvas.addEventListener("webglcontextlost", () => !gone && setRound((n) => n + 1));
    box.prepend(canvas);
    let burning = false;
    let shown = 0;
    const drawTrail = (dt: number) => {
      const c = trail.current;
      const l = line.current;
      if (!c || l.age > 0.6) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(c.clientWidth * dpr)) {
        c.width = Math.round(c.clientWidth * dpr);
        c.height = Math.round(c.clientHeight * dpr);
      }
      const k = c.getContext("2d")!;
      k.setTransform(dpr, 0, 0, dpr, 0, 0);
      k.clearRect(0, 0, c.clientWidth, c.clientHeight);
      l.age += dt;
      const a = 1 - Math.max(0, l.age - 0.1) / 0.45;
      const n = l.pts.length;
      if (n < 2 || a <= 0) return;
      k.lineCap = "round";
      for (const [wide, color] of [[20, `rgba(255,163,71,${0.3 * a})`], [9, `rgba(255,244,224,${0.95 * a})`]] as const)
        for (let i = 1; i < n; i++) {
          k.lineWidth = wide * (0.25 + (0.75 * i) / n);
          k.strokeStyle = color;
          k.beginPath();
          k.moveTo(...l.pts[i - 1]);
          k.lineTo(...l.pts[i]);
          k.stroke();
        }
    };
    const g = Game.create(
      canvas,
      {
        shot: (who) => who === 0 && setTaught(true),
        result: (s) => g && result(g, s),
        ball: (who) => match.current?.nextBall(who) ?? false,
        distance: setDistance,
        meter: (m: MeterView) => {
          const el = bar.current;
          if (!el) return;
          el.style.setProperty("--forza", m.force.toFixed(4));
          el.dataset.zona = m.zone ?? "";
          el.dataset.vivo = m.live ? "si" : "no";
        },
        tick: (dt) => {
          drawTrail(dt);
          const m = match.current;
          if (!m || !g || phaseRef.current !== "gioco") return;
          const before = Math.ceil(m.left);
          const bonus = m.bonus;
          m.tick(dt);
          root.current?.style.setProperty("--caldo", m.heat[0].toFixed(3));
          root.current?.style.setProperty("--caldo2", m.heat[1].toFixed(3));
          g.heat(0, m.heat[0], m.hot[0]);
          g.heat(1, m.heat[1], m.hot[1]);
          if (burning !== m.hot[0] || m.bonus !== bonus || Math.ceil(m.left) !== shown) {
            burning = m.hot[0];
            shown = Math.ceil(m.left);
            g.board = m.bonus;
            setBoard({ points: [...m.points], left: m.left, bonus: m.bonus, hot: [...m.hot] });
          }
          if (shown < before && shown <= 5 && shown > 0) g.sound.tick();
          if (m.left <= 0) {
            g.accept(false);
            g.sound.horn();
            phaseRef.current = "sirena";
            setPhase("sirena");
          }
        },
      },
      lessMotion(),
    );
    const ready = async () => {
      if (!g) return setFault(true);
      setMuted(g.sound.muted);
      g.wear(0, LOOKS[0]);
      g.wear(1, LOOKS[1]);
      await g.scenery("palestra", COURT);
      await g.loaded;
      if (gone) return;
      g.goTo(0, 1, 0, true);
      g.start();
      setGame(g);
      if (process.env.NODE_ENV === "development") (window as unknown as { __tiro: Game }).__tiro = g;
    };
    ready().catch(() => !gone && setFault(true));
    const pause = () => (document.hidden ? g?.stop() : gone || g?.start());
    const leave = () => g?.cancel();
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", pause);
    return () => {
      gone = true;
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", pause);
      setGame(null);
      g?.destroy();
      canvas.remove();
    };
  }, [round, result]);

  // ---- maglie: la mia nera con nome e numero, l'avversario in bianco con un compagno a caso
  useEffect(() => {
    if (!game || !me) return;
    let gone = false;
    const other = players[(players.indexOf(me) + 3) % players.length] ?? me;
    void Promise.all([
      shirtArt({ kind: "canotta", name: me.shirt, number: me.number }),
      shirtFront(me.number),
      shirtArt({ kind: "canotta", name: other.shirt, number: other.number, away: true }),
      shirtFront(other.number, true),
    ]).then(([a, b, c, d]) => {
      if (gone) return;
      game.dress(0, a, b);
      game.dress(1, c, d);
    });
    return () => {
      gone = true;
    };
  }, [game, me, players]);
  useEffect(() => {
    if (game) void game.scenery(place, place === "cortile" ? PLAIN : COURT);
  }, [game, place]);
  useEffect(() => {
    if (!game) return;
    if (phase === "menu" || phase === "maglia") game.view("mostra");
    if (phase === "campetto") game.view("campetto");
  }, [game, phase]);

  const start = () => {
    if (!game) return;
    match.current = new Match(Math.random);
    game.clear();
    move(game, 0, true);
    game.against(rival);
    game.view("gioco");
    setBoard(ZERO);
    setWord(null);
    setRivalWord(null);
    root.current?.style.setProperty("--caldo", "0");
    root.current?.style.setProperty("--caldo2", "0");
    go("via");
  };
  // «Pronti… via!»
  useEffect(() => {
    if (phase !== "via" || !game) return;
    const id = setTimeout(() => {
      game.accept(true);
      game.sound.shoe();
      go("gioco");
    }, 1300);
    return () => clearTimeout(id);
  }, [phase, game, go]);
  // dopo la sirena valgono i palloni già in aria
  useEffect(() => {
    if (phase !== "sirena" || !game) return;
    const id = setInterval(() => {
      if (game.busy) return;
      clearInterval(id);
      const m = match.current!;
      game.against(null);
      game.clear();
      game.view("mostra");
      if (m.points[0] >= m.points[1]) game.celebrate(0, "pugno", 2.4);
      setM({ points: [...m.points], numbers: { ...m.numbers } });
      go("fine");
    }, 150);
    return () => clearInterval(id);
  }, [phase, game, go]);

  const leave = () => {
    game?.accept(false);
    game?.against(null);
    game?.clear();
    go("menu");
  };

  // ---- da tastiera: la barra spaziatrice riempie la forza, le frecce spostano la mira
  useEffect(() => {
    if (!game || phase !== "gioco") return;
    let raf = 0;
    let x = 0;
    let y = 0;
    let side = 0;
    const keys = new Set<string>();
    const run = () => {
      y -= game.debug.bar / 62;
      side += (keys.has("ArrowRight") ? 1.4 : 0) - (keys.has("ArrowLeft") ? 1.4 : 0);
      game.drag(x + side, y);
      raf = requestAnimationFrame(run);
    };
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.(".tiro-angoli")) return;
      keys.add(e.code);
      if (e.code !== "Space" || e.repeat) return;
      e.preventDefault();
      x = window.innerWidth / 2;
      y = window.innerHeight * 0.85;
      // parte già diretta verso il canestro
      const drift = Math.tan((game.bearing() * Math.PI) / 180) * game.debug.bar * distance.forza;
      side = drift;
      game.press(x, y, e.timeStamp);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(run);
    };
    const up = (e: KeyboardEvent) => {
      keys.delete(e.code);
      if (e.code !== "Space") return;
      cancelAnimationFrame(raf);
      game.release();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [game, phase, distance]);

  const playing = phase === "gioco" || phase === "via" || phase === "sirena";
  const T = CONFIG.testi;
  return (
    <main ref={root} className="tiro" data-fuoco={board.hot[0] && playing ? "" : undefined}>
      <div ref={stage} className="tiro-scena" data-stato={game ? "pronto" : "carica"} />
      <canvas ref={trail} className="tiro-scia" aria-hidden />
      {/* tutto il campo è il comando */}
      <button
        type="button"
        className="tiro-tocco"
        aria-label={`${T.aiuto}. Da tastiera: tieni premuta la barra spaziatrice per la forza, con le frecce correggi la mira.`}
        disabled={!game || !playing}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          line.current = { pts: [[e.clientX, e.clientY]], age: 0 };
          game?.press(e.clientX, e.clientY, e.timeStamp);
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const l = line.current;
          l.age = 0;
          l.pts.push([e.clientX, e.clientY]);
          if (l.pts.length > 40) l.pts.shift();
          game?.drag(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => e.isPrimary && game?.release()}
        onPointerCancel={() => game?.cancel()}
        onContextMenu={(e) => e.preventDefault()}
      />
      {playing && (
        <div ref={bar} className="tiro-forza" aria-hidden>
          <Force d={distance} bonus={board.bonus} />
        </div>
      )}

      <div className="tiro-angoli">
        {playing ? (
          <button type="button" className="tiro-tasto press" aria-label="Lascia la partita" onClick={leave}>
            <Cross />
          </button>
        ) : (
          <Link href="/" aria-label="Esci dal gioco" className="tiro-tasto press">
            <Cross />
          </Link>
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
        <div className="tiro-tabellone">
          <div data-caldo={board.hot[0] ? "" : undefined}>
            <span>Tu</span>
            <strong className="display">{board.points[0]}</strong>
            <i className="tiro-calore" />
          </div>
          <time className="display" data-fretta={board.left <= 10 ? "" : undefined}>
            {Math.ceil(board.left)}
          </time>
          <div data-caldo={board.hot[1] ? "" : undefined}>
            <span>{rival.nome}</span>
            <strong className="display">{board.points[1]}</strong>
            <i className="tiro-calore" />
            {rivalWord && <em key={rivalWord.n}>{rivalWord.text}</em>}
          </div>
        </div>
      )}
      {playing && (
        <p className="tiro-parola display" aria-live="polite">
          {phase === "via" ? (
            <span key="via" data-tono="oro">
              Pronti…
            </span>
          ) : (
            word && (
              <span key={word.n} data-tono={word.tone}>
                {word.text}
                {word.small && <small>{word.small}</small>}
              </span>
            )
          )}
        </p>
      )}
      {playing && !taught && (
        <div className="tiro-lezione">
          <p>
            {T.aiuto}
            <small>Verde è retina, viola è tabellone</small>
          </p>
        </div>
      )}
      {!game && <p className="tiro-attesa">{fault ? "Questo telefono non riesce ad aprire il campo in 3D." : "Si accendono le luci…"}</p>}

      {game && phase === "menu" && (
        <>
          <div className="tiro-insegna">
            <h1 className="display murale">{CONFIG.nome}</h1>
          </div>
          <Sheet title="Uno contro uno">
            <div className="tiro-scelte" role="group" aria-label="Avversario">
              {P.avversari.map((a) => (
                <button key={a.id} type="button" aria-pressed={a.id === level} onClick={() => setLevel(a.id)}>
                  {a.nome}
                </button>
              ))}
            </div>
            <button type="button" className="bottone" onClick={start}>
              Gioca
            </button>
            <div className="tiro-due">
              <button type="button" className="tasto-piccolo press" onClick={() => go("maglia")}>
                Maglia: {me?.name} {me?.number}
              </button>
              <button type="button" className="tasto-piccolo press" onClick={() => go("campetto")}>
                Campetto
              </button>
            </div>
          </Sheet>
        </>
      )}
      {phase === "maglia" && (
        <Sheet title="Che maglia metti?" onBack={() => go("menu")}>
          <ul className="tiro-maglie">
            {players.map((p) => (
              <li key={p.slug}>
                <button type="button" aria-pressed={p.slug === shirt} onClick={() => setShirt(p.slug)}>
                  <b className="display">{p.number}</b>
                  <span>{p.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      {phase === "campetto" && (
        <Sheet title="Campetti di prova" onBack={() => go("menu")}>
          <div className="tiro-scelte" role="group" aria-label="Campetto">
            {PLACES.map((p) => (
              <button key={p.id} type="button" aria-pressed={p.id === place} onClick={() => setPlace(p.id)}>
                {byId(PLACES, p.id).nome}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {phase === "fine" && M && (
        <Sheet title={M.points[0] > M.points[1] ? "Hai vinto!" : M.points[0] === M.points[1] ? "Pari" : `Vince ${rival.nome}`} onBack={() => go("menu")}>
          <div className="tiro-esito">
            <p className="tiro-finale display">
              {M.points[0]} <i>–</i> {M.points[1]}
            </p>
            <dl>
              <div>
                <dt>Canestri</dt>
                <dd className="display">
                  {M.numbers.made}
                  <small>/{M.numbers.shots}</small>
                </dd>
              </div>
              <div>
                <dt>Perfetti</dt>
                <dd className="display">{M.numbers.perfect}</dd>
              </div>
              <div>
                <dt>Di fila</dt>
                <dd className="display">{M.numbers.best}</dd>
              </div>
            </dl>
            <button type="button" className="bottone" onClick={start}>
              Rivincita
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

const Cross = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
