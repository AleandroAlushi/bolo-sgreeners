"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { courtOf, crowd, finish, pay, reachable, rulesFor, skillsOf, worn, type Tally } from "@/game/tiro/career";
import { CONFIG, PLACES, byId, DISTANCES } from "@/game/tiro/config";
import { readSave, writeSave } from "@/game/tiro/save";
import { useCourt, useSave, useTiro } from "./context";
import { Paste, Sheet, num } from "./parts";

const NOTHING: Tally = { paste: 0, shots: 0, made: 0, perfect: 0, best: 0 };
/** quanto spesso esce ogni distanza */
const WEIGHTS: Record<string, number> = { sotto: 2, media: 4, tre: 4, meta: 1.4 };

/** Una partita: 75 secondi, si cambia posto ogni pochi canestri, ogni canestro vale paste. */
export function Career({ hot }: { hot: boolean }) {
  const { game, player, go, say, focus } = useTiro();
  const save = useSave();
  const [left, setLeft] = useState(CONFIG.carriera.secondi);
  const [tally, setTally] = useState<Tally>(NOTHING);
  const [streak, setStreak] = useState(0);
  const [perfects, setPerfects] = useState(0);
  const [phase, setPhase] = useState<"pronti" | "via" | "sirena" | "fine">("pronti");
  const [record, setRecord] = useState(false);
  const count = useRef<Tally>(NOTHING);
  const here = useRef({ made: 0, missed: 0 });
  /** le paste di questa partita sono già nella borsa */
  const banked = useRef(true);

  const begin = useCallback(() => {
    const s = readSave();
    const place = byId(PLACES, s.campetto);
    game.reset();
    game.who(0);
    game.view("gioco");
    game.play(rulesFor(player, skillsOf(s, s.giocatore), place, courtOf(s), worn(s)));
    game.goTo(1, 0);
    game.accept(true, true);
    count.current = NOTHING;
    banked.current = false;
    here.current = { made: 0, missed: 0 };
    setTally(NOTHING);
    setStreak(0);
    setPerfects(0);
    setLeft(CONFIG.carriera.secondi);
    setPhase("pronti");
    focus();
  }, [game, player, focus]);
  useEffect(() => {
    // al primo disegno la partita si prepara da sola
    const id = requestAnimationFrame(begin);
    return () => {
      cancelAnimationFrame(id);
      game.accept(false);
      // chi esce a metà si tiene quello che ha guadagnato
      if (!banked.current && count.current.shots) writeSave((s) => finish(s, count.current).save);
      banked.current = true;
    };
  }, [begin, game]);

  // ---- il cronometro parte con il primo tiro e si ferma se si lascia la pagina
  useEffect(() => {
    if (phase !== "via") return;
    let last = performance.now();
    let rest = CONFIG.carriera.secondi;
    const id = setInterval(() => {
      const now = performance.now();
      if (!document.hidden) {
        const before = Math.ceil(rest);
        rest -= Math.min(0.4, (now - last) / 1000);
        if (Math.ceil(rest) < before && rest > 0 && rest <= 5) game.sound.tick();
      }
      last = now;
      setLeft(Math.max(0, rest));
      if (rest > 0) return;
      clearInterval(id);
      game.accept(false);
      game.sound.horn();
      setPhase("sirena");
    }, 100);
    return () => clearInterval(id);
  }, [phase, game]);
  // ---- dopo la sirena valgono i palloni già in aria
  useEffect(() => {
    if (phase !== "sirena") return;
    const id = setInterval(() => {
      if (game.busy) return;
      clearInterval(id);
      const r = finish(readSave(), count.current);
      banked.current = true;
      writeSave(() => r.save);
      setRecord(r.record);
      game.reset();
      game.view("mostra");
      if (count.current.made) game.celebrate(r.save.indossa.esultanza, 2.2);
      setPhase("fine");
    }, 120);
    return () => clearInterval(id);
  }, [phase, game]);

  useCourt({
    shot: () => phase === "pronti" && setPhase("via"),
    result: (s) => {
      const now = readSave();
      const court = courtOf(now);
      const place = byId(PLACES, now.campetto);
      const n = pay({ distance: DISTANCES[s.d], grade: s.grade, made: s.made, hot: s.hot, streak: s.streak }, place, court, worn(now));
      const c = count.current;
      count.current = { paste: c.paste + n, shots: c.shots + 1, made: c.made + (s.made ? 1 : 0), perfect: c.perfect + (s.grade === "perfetto" ? 1 : 0), best: Math.max(c.best, s.streak) };
      setTally(count.current);
      setStreak(s.streak);
      setPerfects(s.perfects);
      if (s.made) {
        say(`+${num(n)}`, s.hot ? "oro" : "bene", s.streak % CONFIG.carriera.serie.ogni === 0 ? `${s.streak} di fila!` : undefined);
        game.sound.crowd(crowd(court));
      }
      if (phase === "sirena") return;
      const h = here.current;
      h[s.made ? "made" : "missed"]++;
      if (h.made < CONFIG.carriera.canestriPerSpostarsi && h.missed < CONFIG.carriera.erroriPerSpostarsi) return;
      here.current = { made: 0, missed: 0 };
      // un posto nuovo, mai quello dove si è già
      const where = game.spot;
      const all = reachable(skillsOf(now, now.giocatore)).flatMap((d) => d.angoli.map((_, a) => ({ d: DISTANCES.indexOf(d), a, w: WEIGHTS[d.id] / d.angoli.length }))).filter((p) => p.d !== where.d || p.a !== where.a);
      let dice = Math.random() * all.reduce((a, p) => a + p.w, 0);
      const next = all.find((p) => (dice -= p.w) <= 0) ?? all[0];
      game.goTo(next.d, next.a);
    },
  });

  if (phase === "fine")
    return (
      <Sheet title={record ? "Nuovo record!" : "Fine!"}>
        <div className="tiro-esito">
          <Paste n={tally.paste} size={58} plus />
          <dl>
            <div>
              <dt>Canestri</dt>
              <dd className="display">
                {tally.made}
                <small>/{tally.shots}</small>
              </dd>
            </div>
            <div>
              <dt>Perfetti</dt>
              <dd className="display">{tally.perfect}</dd>
            </div>
            <div>
              <dt>Serie</dt>
              <dd className="display">{tally.best}</dd>
            </div>
          </dl>
          <button type="button" className="bottone" onClick={begin}>
            Ancora
          </button>
          <button type="button" className="tasto-piccolo press" onClick={() => go("migliora")}>
            Spendi le tue {num(save.paste)} {save.paste === 1 ? CONFIG.moneta.una : CONFIG.moneta.tante}
          </button>
        </div>
      </Sheet>
    );

  const place = byId(PLACES, save.campetto);
  return (
    <>
      <dl className="tiro-punti">
        <div>
          <dt>Tempo</dt>
          <dd className="display" data-fretta={left <= 10 ? "" : undefined}>
            {Math.ceil(left)}
          </dd>
        </div>
        <div>
          <dt>Paste</dt>
          <dd className="display">{num(tally.paste)}</dd>
        </div>
        <div>
          <dt>Di fila</dt>
          <dd className="display">{streak}</dd>
        </div>
        <Fire hot={hot} perfects={perfects} />
      </dl>
      {phase === "pronti" && (
        <div className="tiro-comandi">
          <p>
            {CONFIG.testi.aiuto}
            <small>
              {save.numeri.partite ? `${place.variante.nome}: ${place.variante.testo.toLowerCase()}` : `Ogni canestro vale ${CONFIG.moneta.tante}: sono le monete del gioco`}
            </small>
          </p>
        </div>
      )}
    </>
  );
}

/** tre perfetti di fila e si va on fire: le tacche, poi la miccia che si consuma */
export function Fire({ hot, perfects }: { hot: boolean; perfects: number }) {
  return (
    <div className="tiro-perfetti" data-acceso={hot ? "" : undefined}>
      <dt>{hot ? CONFIG.testi.fuoco : "Perfetti"}</dt>
      <dd>
        {hot ? (
          <span className="tiro-miccia" />
        ) : (
          <span className="tiro-tacche" role="img" aria-label={`${perfects} di ${CONFIG.fuoco.perfettiDiFila} per andare on fire`}>
            {Array.from({ length: CONFIG.fuoco.perfettiDiFila }, (_, i) => (
              <i key={i} data-piena={i < perfects ? "" : undefined} />
            ))}
          </span>
        )}
      </dd>
    </div>
  );
}
