"use client";

import { useEffect, useRef, useState } from "react";
import { Icona } from "@/components/scene/icona";
import { maxTotal, points, sequence } from "@/game/tiro/challenge";
import { FAIR } from "@/game/tiro/career";
import { CONFIG, DISTANCES } from "@/game/tiro/config";
import { forgetMe, handIn, leaderboard, OnlineError, seeChallenge, startChallenge, type Ranked, type Seen } from "@/lib/tiro/online";
import { useCourt, useTiro } from "./context";
import { NameForm, ShareButton } from "./friends";
import { Photo, Sheet } from "./parts";

/** in sfida il campetto è uguale per tutti: la palestra di casa, piena */
const HOME = { retina: 1, tabellone: 2, luci: 1, tribune: 2, pubblico: 3 };
const message = (e: unknown) => (e instanceof OnlineError ? e.message : "Qualcosa è andato storto: riprova.");

type Phase = { at: "invito" } | { at: "tiri"; id: string; seed: number } | { at: "consegna"; id: string; seed: number } | { at: "esito"; id: string; seed: number | null; mine: number | null };

/** La sfida a distanza: dieci tiri uguali per tutti, poi il link all'amico. */
export function Challenge({ board }: { board: boolean }) {
  return board ? <Board /> : <Duel />;
}

function Duel() {
  const { game, player, go, say, focus, leaveRef } = useTiro();
  const [invited] = useState(() => new URLSearchParams(window.location.search).get("sfida"));
  const [phase, setPhase] = useState<Phase>({ at: "invito" });
  const [seen, setSeen] = useState<Seen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shots, setShots] = useState<number[]>([]);
  const holds = useRef<number[]>([]);
  const fired = useRef(0);

  useEffect(() => {
    void game.scenery("palestra", HOME);
    game.accept(false);
    game.view("campetto");
    return () => game.accept(false);
  }, [game]);
  // chi arriva dal link vede subito chi deve battere; se l'ha già giocata, il confronto
  useEffect(() => {
    if (!invited) return;
    let gone = false;
    seeChallenge(invited).then(
      (s) => {
        if (gone) return;
        if (!s) return setError("Questa sfida non c'è più: creane una tu.");
        setSeen(s);
        if (s.giocata) setPhase({ at: "esito", id: invited, seed: null, mine: s.prove.find((p) => p.io)?.punti ?? null });
      },
      (e) => !gone && setError(message(e)),
    );
    return () => {
      gone = true;
    };
  }, [invited]);

  const running = phase.at === "tiri" || phase.at === "consegna";
  useEffect(() => {
    leaveRef.current = running ? "Lasci la sfida? I tiri fatti si perdono." : null;
    return () => {
      leaveRef.current = null;
    };
  }, [running, leaveRef]);

  const begin = async (id: string | null, name: string) => {
    setBusy(true);
    setError(null);
    try {
      const s = await startChallenge(id, name, player?.slug ?? null);
      // il link resta nell'indirizzo: ricaricando si torna alla stessa sfida
      window.history.replaceState(null, "", `/gioco?sfida=${s.sfida}`);
      holds.current = [];
      fired.current = 0;
      setShots([]);
      const first = sequence(s.seme)[0];
      game.reset();
      game.who(0);
      game.play(FAIR);
      game.view("gioco");
      game.goTo(first.d, first.a);
      game.accept(true, false);
      setPhase({ at: "tiri", id: s.sfida, seed: s.seme });
      focus();
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  };
  const submit = async (id: string, seed: number) => {
    setError(null);
    try {
      const mine = await handIn(id, holds.current);
      const s = await seeChallenge(id);
      setSeen(s);
      game.view("mostra");
      game.celebrate("pugno", 2);
      setPhase({ at: "esito", id, seed, mine });
    } catch (e) {
      setError(message(e));
    }
  };

  useCourt({
    shot: () => {
      if (phase.at !== "tiri") return;
      // il posto del tiro dopo è già deciso: ci si va appena si può
      const next = sequence(phase.seed)[++fired.current];
      if (next) game.goTo(next.d, next.a);
      else game.accept(false);
    },
    result: (s) => {
      if (phase.at !== "tiri") return;
      holds.current.push(s.held);
      const n = points(s.d, s.held);
      if (n) say(`+${n}`, s.grade === "perfetto" ? "bene" : "oro");
      setShots((x) => [...x, n]);
      if (s.made) game.sound.crowd(3);
      if (holds.current.length < 10) return;
      game.sound.horn();
      setPhase({ at: "consegna", id: phase.id, seed: phase.seed });
      void submit(phase.id, phase.seed);
    },
  });

  if (phase.at === "invito") {
    const best = seen?.prove[0];
    const fresh = !invited || (!seen && !!error);
    return (
      <Sheet title={best ? `${best.nome} ti sfida` : "Sfida un amico"}>
        {best ? (
          <p className="tiro-intro">
            Ha fatto <b className="display">{best.punti}</b> punti in dieci tiri. Tu tiri dagli stessi posti, nello stesso ordine.
          </p>
        ) : (
          <p className="tiro-intro">Dieci tiri dalla palestra di casa. Poi mandi il link: chi lo apre tira dagli stessi posti, nello stesso ordine.</p>
        )}
        {error && <p className="tiro-errore" role="alert">{error}</p>}
        {invited && !seen && !error ? <p>Un attimo…</p> : <NameForm button={best ? "Accetta la sfida" : "Comincia"} busy={busy} onGo={(n) => begin(fresh ? null : invited, n)} />}
      </Sheet>
    );
  }
  if (phase.at === "esito") {
    const rows = seen?.prove ?? [];
    const me = rows.findIndex((r) => r.io);
    const title = rows.length < 2 ? "Fatto!" : me === 0 ? "Sei davanti a tutti" : `Ti ha battuto ${rows[0].nome}`;
    return (
      <Sheet title={title}>
        <p className="tiro-intro">
          <b className="display">{phase.mine ?? "–"}</b> punti{phase.seed !== null && ` su ${maxTotal(phase.seed)}`}
        </p>
        <Rows rows={rows.map((r, i) => ({ ...r, posto: i + 1 }))} />
        <ShareButton kind="sfida" id={phase.id} label="Manda la sfida" text={`Ho fatto ${phase.mine} punti in dieci tiri con gli Sgreeners. Fai meglio?`} />
        <div className="tiro-due">
          <button
            type="button"
            className="tasto-piccolo press"
            onClick={() => {
              window.history.replaceState(null, "", "/gioco");
              setSeen(null);
              setError(null);
              const name = rows[me]?.nome;
              if (name) void begin(null, name);
              else go("menu");
            }}
          >
            Nuova sfida
          </button>
          <button type="button" className="tasto-piccolo press" onClick={() => go("classifica")}>
            Classifica
          </button>
        </div>
      </Sheet>
    );
  }
  const seq = sequence(phase.seed);
  const target = seen?.prove[0];
  return (
    <>
      <dl className="tiro-punti">
        <div>
          <dt>Tiro</dt>
          <dd className="display">
            {Math.min(10, shots.length + 1)}
            <small>/10</small>
          </dd>
        </div>
        <div>
          <dt>Punti</dt>
          <dd className="display">{shots.reduce((a, b) => a + b, 0)}</dd>
        </div>
        {target && (
          <div>
            <dt>{target.nome}</dt>
            <dd className="display">{target.punti}</dd>
          </div>
        )}
      </dl>
      <div className="tiro-comandi">
        {phase.at === "tiri" && !shots.length && <p>{CONFIG.testi.aiuto}</p>}
        <ol className="tiro-dieci" aria-label="I tuoi dieci tiri">
          {seq.map((s, i) => (
            <li key={i} data-esito={shots[i] === undefined ? (i === shots.length ? "ora" : undefined) : shots[i] ? "dentro" : "fuori"} aria-label={`${DISTANCES[s.d].nome}: ${shots[i] ?? "da tirare"}`}>
              {shots[i] ?? DISTANCES[s.d].valore}
            </li>
          ))}
        </ol>
        {phase.at === "consegna" && (
          <p role="status">
            {error ?? "Conto i punti…"}
            {error && (
              <button type="button" className="tasto-piccolo press" onClick={() => submit(phase.id, phase.seed)}>
                Riprova
              </button>
            )}
          </p>
        )}
      </div>
    </>
  );
}

function Rows({ rows }: { rows: { posto: number; nome: string; maglia: string | null; punti: number; io: boolean }[] }) {
  const { players } = useTiro();
  return (
    <ol className="tiro-classifica">
      {rows.map((r) => {
        const p = players.find((x) => x.slug === r.maglia);
        return (
          <li key={`${r.posto}-${r.nome}`} data-io={r.io ? "" : undefined}>
            <span className="display">{r.posto}</span>
            {p ? <Photo player={p} /> : <span className="tiro-foto" />}
            <b>{r.nome}</b>
            <strong className="display">{r.punti}</strong>
          </li>
        );
      })}
    </ol>
  );
}

function Board() {
  const { go } = useTiro();
  const [rows, setRows] = useState<Ranked[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [who, setWho] = useState<"tutti" | "squadra" | "tifosi">("tutti");
  useEffect(() => {
    let gone = false;
    leaderboard().then(
      (r) => !gone && setRows(r),
      (e) => !gone && setError(message(e)),
    );
    return () => {
      gone = true;
    };
  }, []);
  const list = (rows ?? []).filter((r) => who === "tutti" || r.squadra === (who === "squadra")).map((r, i) => ({ ...r, posto: i + 1 }));
  return (
    <Sheet title="Classifica della settimana">
      <div className="linguette" role="group" aria-label="Chi mostrare">
        {(["tutti", "squadra", "tifosi"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={who === k} onClick={() => setWho(k)}>
            {k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>
      {error ? (
        <p className="tiro-errore" role="alert">{error}</p>
      ) : !rows ? (
        <p>Un attimo…</p>
      ) : list.length ? (
        <Rows rows={list} />
      ) : (
        <div className="tiro-vuoto">
          <Icona name="coppa" size={84} />
          <p>Questa settimana non ha ancora tirato nessuno. Il primo posto è libero.</p>
        </div>
      )}
      <button type="button" className="bottone" onClick={() => go("sfida")}>
        Gioca una sfida
      </button>
      {list.some((r) => r.io) && (
        <button
          type="button"
          className="tiro-dimentica"
          onClick={async () => {
            if (!window.confirm("Togliere dal gioco il tuo nome, le tue sfide e le tue partite online?")) return;
            try {
              await forgetMe();
              setRows((x) => (x ?? []).filter((r) => !r.io));
            } catch (e) {
              setError(message(e));
            }
          }}
        >
          Togli il mio nome e le mie sfide
        </button>
      )}
    </Sheet>
  );
}
