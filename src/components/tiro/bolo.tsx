"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { canUse, computerHold, computerSpot, newBolo, play, SPOTS, type Bolo as State, type Spot } from "@/game/tiro/bolo";
import { FAIR, type Player } from "@/game/tiro/career";
import { COMPUTERS, CONFIG, DISTANCES, byId } from "@/game/tiro/config";
import { createMatch, joinMatch, myMatches, OnlineError, rememberMatch, seeMatch, shootMatch, type Match } from "@/lib/tiro/online";
import { useCourt, useTiro } from "./context";
import { NameForm, ShareButton } from "./friends";
import { Photo, Sheet, lockedAway } from "./parts";
import { useDialogFocus } from "@/components/use-dialog-focus";

type Side = 0 | 1;
interface Setup {
  kind: "computer" | "telefono" | "online";
  names: [string, string];
  shirts: [Player, Player];
  level: string;
}
const code = (s: Spot) => s.d * 5 + s.a;
const uncode = (n: number): Spot => ({ d: Math.floor(n / 5), a: n % 5 });
const message = (e: unknown) => (e instanceof OnlineError ? e.message : "Qualcosa è andato storto: riprova.");
/** la partita del database, nella forma che usa il gioco */
const fromMatch = (m: Match): State => ({
  word: m.parola,
  letters: m.lettere,
  leader: m.comanda,
  turn: m.tocca,
  target: m.bersaglio?.length ? uncode(m.bersaglio[0]) : null,
  used: m.usati.map(uncode),
  winner: m.vince,
  last: m.ultimo && { who: m.ultimo.chi, spot: uncode(m.ultimo.posto), made: m.ultimo.dentro, letter: m.ultimo.lettera },
});

/** il posto da cui si può tirare adesso: quello dove si è, o il primo libero */
const openSpot = (b: State, at: Spot): Spot => (canUse(b, at) ? at : SPOTS.find((s) => canUse(b, s))!);

/** BOLO: chi segna obbliga l'altro a rifare lo stesso tiro; chi sbaglia prende una lettera. */
export function Bolo() {
  const { game, players, player, dress, say, focus } = useTiro();
  const mine = player ?? players[0];
  const [invited] = useState(() => new URLSearchParams(window.location.search).get("bolo"));
  const [setup, setSetup] = useState<Setup | null>(null);
  const [b, setB] = useState<State>(() => newBolo(CONFIG.bolo.parola));
  const [match, setMatch] = useState<Match | null>(null);
  /** il telefono va passato all'altro */
  const [pass, setPass] = useState(false);
  /** si sta rivedendo il tiro dell'amico: poi arriva la partita aggiornata */
  const [replay, setReplay] = useState<Match | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** il tiro fatto e non ancora arrivato al database */
  const [unsent, setUnsent] = useState<{ spot: number; held: number } | null>(null);
  const robotShot = useRef(false);
  const online = setup?.kind === "online";
  const me: Side = online ? (match?.io ?? 0) : 0;
  const human = setup && b.winner === null && !pass && !replay && !unsent && (setup.kind === "telefono" || b.turn === me) && (!online || (match?.nomi.length ?? 0) > 1 || (match?.mosse === 0 && b.turn === me));
  const robot = setup?.kind === "computer" && b.turn === 1 && b.winner === null;

  useEffect(() => {
    game.play(FAIR);
    game.accept(false);
    game.view("campetto");
    return () => {
      game.accept(false);
      game.who(0);
    };
  }, [game]);

  const start = useCallback(
    async (s: Setup, state: State) => {
      await Promise.all([dress(0, s.shirts[0]), dress(1, s.shirts[1])]);
      game.reset();
      game.play(FAIR);
      game.view("gioco");
      setB(state);
      setSetup(s);
      setPass(false);
    },
    [dress, game],
  );

  useEffect(() => {
    if (setup && !pass) focus();
  }, [setup, pass, focus]);

  // ---- a chi tocca, e da dove
  const { turn, target, winner } = b;
  useEffect(() => {
    if (!setup || winner !== null || replay || pass) return;
    game.who(turn);
    if (target) game.goTo(target.d, target.a);
    else if (setup.kind === "computer" && turn === 1) {
      const s = computerSpot(byId(COMPUTERS, setup.level), b, Math.random);
      game.goTo(s.d, s.a);
    } else {
      const s = openSpot(b, game.spot);
      game.goTo(s.d, s.a);
    }
    robotShot.current = false;
  }, [setup, b, turn, target, winner, replay, pass, game]);
  useEffect(() => game.accept(!!human, false), [game, human]);
  useEffect(() => {
    if (!setup || winner === null) return;
    game.view("mostra");
    game.who(winner);
    const id = setTimeout(() => game.celebrate("pugno", 2.2), 500);
    return () => clearTimeout(id);
  }, [setup, winner, game]);

  // ---- online: si guarda ogni pochi secondi se l'altro ha tirato
  const matchId = match?.id;
  const moves = match?.mosse ?? 0;
  const waiting = online && match && winner === null && !replay && !unsent && (match.tocca !== me || match.nomi.length < 2);
  const receive = useCallback(
    (m: Match) => {
      setMatch(m);
      setB(fromMatch(m));
    },
    [setMatch],
  );
  useEffect(() => {
    if (!waiting || !matchId) return;
    let gone = false;
    const look = async () => {
      if (document.hidden) return;
      try {
        const m = await seeMatch(matchId);
        if (gone || !m) return;
        setError(null);
        if (m.nomi.length > 1) {
          const other = players.find((p) => p.slug === m.maglie[1 - me]) ?? players[1] ?? players[0];
          setSetup((s) => {
            if (!s || (s.names[1 - me] === m.nomi[1 - me] && s.shirts[1 - me].slug === other.slug)) return s;
            void dress((1 - me) as Side, other);
            const names: [string, string] = [m.nomi[0], m.nomi[1]];
            const shirts: [Player, Player] = me === 0 ? [s.shirts[0], other] : [other, s.shirts[1]];
            return { ...s, names, shirts };
          });
        }
        if (m.mosse > moves && m.ultimo && m.ultimo.chi !== me) {
          // prima si rivede il suo tiro, con la sua maglia
          const s = uncode(m.ultimo.posto);
          setReplay(m);
          game.view("gioco");
          game.who(m.ultimo.chi);
          robotShot.current = false;
          game.goTo(s.d, s.a);
        } else setMatch(m);
      } catch (e) {
        if (!gone) setError(message(e));
      }
    };
    void look();
    const id = setInterval(look, 4000);
    document.addEventListener("visibilitychange", look);
    return () => {
      gone = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", look);
    };
  }, [waiting, matchId, moves, me, game, players, dress]);

  /** la risposta al tiro partito: arriva prima del pallone, si mostra quando il pallone è arrivato */
  const flying = useRef<Promise<Match> | null>(null);
  const send = useCallback(
    async (m: Match, spot: number, held: number) => {
      setUnsent({ spot, held });
      try {
        const next = await (flying.current ?? shootMatch(m, spot, held));
        setError(null);
        setUnsent(null);
        receive(next);
      } catch (e) {
        setError(message(e));
      }
      flying.current = null;
    },
    [receive],
  );

  useCourt({
    // un tiro alla volta: finché non si sa com'è andata non si tira ancora
    shot: (_, s) => {
      game.accept(false);
      // online il tiro vale da quando lascia le mani: chiudere la pagina non lo cancella
      if (online && match && !replay) {
        flying.current = shootMatch(match, code(s), s.held);
        flying.current.catch(() => {});
      }
    },
    ready: () => {
      if (replay?.ultimo) {
        if (robotShot.current) return;
        robotShot.current = true;
        const held = replay.ultimo.tenuto / 1000;
        setTimeout(() => game.auto(held), 550);
      } else if (robot && !robotShot.current && setup) {
        robotShot.current = true;
        const held = computerHold(byId(COMPUTERS, setup.level), DISTANCES[game.spot.d], Math.random);
        setTimeout(() => game.auto(held), 480);
      }
    },
    result: (s) => {
      if (!setup) return;
      if (replay) {
        const m = replay;
        setReplay(null);
        receive(m);
        if (m.ultimo?.lettera) say(m.parola[m.lettere[m.ultimo.chi] - 1], "oro", `Lettera a ${m.nomi[m.ultimo.chi]}`);
        return;
      }
      const spot = { d: s.d, a: s.a };
      const next = play(b, spot, s.made);
      if (next.last?.letter) say(b.word[next.letters[b.turn] - 1], "male", `Lettera a ${setup.names[b.turn]}`);
      if (online && match) {
        void send(match, code(spot), s.held);
        return;
      }
      setB(next);
      if (setup.kind === "telefono" && next.turn !== b.turn && next.winner === null) setPass(true);
    },
  });

  // ---- entrare in una partita online, nuova o già cominciata
  const enter = useCallback(
    async (m: Match) => {
      rememberMatch(m.id);
      window.history.replaceState(null, "", `/gioco?bolo=${m.id}`);
      const at = m.io ?? 0;
      const find = (slug: string | undefined) => players.find((p) => p.slug === slug) ?? players.find((p) => p.slug !== mine.slug)!;
      setMatch(m);
      await start({ kind: "online", names: [m.nomi[0], m.nomi[1] ?? "L'amico"], shirts: at === 0 ? [mine, find(m.maglie[1])] : [find(m.maglie[0]), mine], level: "" }, fromMatch(m));
    },
    [players, mine, start],
  );
  const resume = useCallback(
    async (id: string) => {
      const m = await seeMatch(id);
      if (m && m.io !== null) await enter(m);
      return m;
    },
    [enter],
  );
  // chi riapre il link di una sua partita ci torna dentro senza rimettere il nome
  const asked = useRef(false);
  useEffect(() => {
    if (!invited || asked.current) return;
    asked.current = true;
    resume(invited).then(
      (m) => !m && setError("Questa partita non c'è più: creane una tu."),
      (e) => setError(message(e)),
    );
  }, [invited, resume]);

  // ---------------------------------------------------------------- prima di giocare
  if (!setup)
    return (
      <Start
        invited={invited}
        mine={mine}
        error={error}
        onResume={(id) => void resume(id).catch((e) => setError(message(e)))}
        onLocal={(s) => start(s, newBolo(CONFIG.bolo.parola))}
        onOnline={async (word, name) => {
          setError(null);
          try {
            await enter(invited ? await joinMatch(invited, name, mine.slug) : await createMatch(word, name, mine.slug));
          } catch (e) {
            setError(message(e));
          }
        }}
      />
    );

  const name = (i: Side) => (online && i === me ? "Tu" : setup.names[i]);
  if (winner !== null)
    return (
      <Sheet title={online || setup.kind === "computer" ? (winner === me ? "Hai vinto!" : `Vince ${setup.names[winner]}`) : `Vince ${setup.names[winner]}`}>
        <Letters b={b} setup={setup} name={name} />
        <p className="tiro-intro">
          {setup.names[(1 - winner) as Side]} ha completato {b.word}.
        </p>
        <button
          type="button"
          className="bottone"
          onClick={() => {
            if (online) {
              window.history.replaceState(null, "", "/gioco");
              setMatch(null);
              setSetup(null);
              game.view("campetto");
            } else void start(setup, newBolo(b.word, (1 - winner) as Side));
          }}
        >
          {online ? "Un'altra partita" : "Rivincita"}
        </button>
      </Sheet>
    );

  const line = pass
    ? ""
    : replay
      ? `Guarda il tiro di ${setup.names[replay.ultimo!.chi]}`
      : robot
        ? target
          ? `${setup.names[1]} deve rifare il tuo tiro`
          : `Comanda ${setup.names[1]}`
        : online && match!.nomi.length < 2 && match!.mosse > 0
          ? "Adesso tocca al tuo amico: mandagli il link"
          : online && turn !== me
            ? `Aspetto il tiro di ${setup.names[turn]}. Puoi anche chiudere e tornare dal link.`
            : target
              ? `${setup.kind === "telefono" ? `${setup.names[turn]}, rifai` : "Rifai"} questo tiro o prendi una lettera`
              : `${setup.kind === "telefono" ? `${setup.names[turn]}, scegli` : "Comandi tu: scegli"} da dove tirare`;
  return (
    <>
      <Letters b={b} setup={setup} name={name} corner />
      {pass && (
        <Pass player={setup.shirts[turn]} name={setup.names[turn]} text={target ? "Deve rifare il tiro appena segnato." : "Adesso comanda, e sceglie da dove tirare."} onReady={() => setPass(false)} />
      )}
      <div className="tiro-comandi">
        <p role="status">{unsent ? (error ?? "Mando il tiro…") : line}</p>
        {unsent && error && (
          <button type="button" className="tasto-piccolo press" onClick={() => send(match!, unsent.spot, unsent.held)}>
            Riprova
          </button>
        )}
        {online && match!.nomi.length < 2 && match!.mosse > 0 && <ShareButton kind="bolo" id={match!.id} label="Manda il link" text={`Ti sfido a ${b.word}: se sbagli i miei tiri prendi le lettere.`} />}
        {human && !b.last && <p>{CONFIG.testi.aiuto}</p>}
        {human && !target && <Picker key={`${b.used.length}-${b.letters}-${b.leader}`} b={b} at={openSpot(b, game.spot)} onPick={(s) => game.goTo(s.d, s.a)} />}
      </div>
    </>
  );
}

function Pass({ player, name, text, onReady }: { player: Player; name: string; text: string; onReady(): void }) {
  const ref = useDialogFocus<HTMLDivElement>();
  return (
    <div ref={ref} className="tiro-passa" role="dialog" aria-modal="true" aria-labelledby="tiro-passa">
      <Photo player={player} />
      <p id="tiro-passa" className="display">
        Passa il telefono a {name}
      </p>
      <p>{text}</p>
      <button type="button" className="bottone bottone-corto" onClick={onReady}>
        Ci sono
      </button>
    </div>
  );
}

/** Da dove tirare: distanza, e a sinistra o a destra. */
function Picker({ b, at, onPick }: { b: State; at: Spot; onPick(s: Spot): void }) {
  const { game } = useTiro();
  const [s, setS] = useState(at);
  // gli angoli in ordine da sinistra a destra
  const order = DISTANCES[s.d].angoli.map((g, a) => ({ g, a })).sort((x, y) => x.g - y.g).map((x) => x.a);
  const pick = (n: Spot) => {
    setS(n);
    onPick(n);
    game.accept(canUse(b, n), false);
  };
  const side = (k: number) => pick({ d: s.d, a: order[Math.max(0, Math.min(order.length - 1, order.indexOf(s.a) + k))] });
  const at5 = order.indexOf(s.a);
  return (
    <div className="tiro-posto">
      <div className="linguette" role="group" aria-label="Distanza">
        {DISTANCES.map((d, i) => (
          <button key={d.id} type="button" aria-pressed={i === s.d} onClick={() => pick({ d: i, a: s.a })}>
            {d.nome}
          </button>
        ))}
      </div>
      <div className="tiro-lato">
        <button type="button" className="tiro-tasto press" aria-label="Più a sinistra" disabled={at5 === 0} onClick={() => side(-1)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <span data-usato={canUse(b, s) ? undefined : ""}>{canUse(b, s) ? SIDES[at5] : "Da qui hai già segnato"}</span>
        <button type="button" className="tiro-tasto press" aria-label="Più a destra" disabled={at5 === order.length - 1} onClick={() => side(1)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
    </div>
  );
}
const SIDES = ["Tutto a sinistra", "A sinistra", "Di fronte", "A destra", "Tutto a destra"];

function Letters({ b, setup, name, corner = false }: { b: State; setup: Setup; name(i: Side): string; corner?: boolean }) {
  return (
    <ul className={corner ? "tiro-lettere tiro-punti" : "tiro-lettere"}>
      {([0, 1] as const).map((i) => (
        <li key={i} data-tocca={b.turn === i && b.winner === null ? "" : undefined} aria-label={`${setup.names[i]}: ${b.letters[i]} lettere su ${b.word.length}`}>
          <b>{name(i)}</b>
          <span className="display" aria-hidden data-lunga={b.word.length > 5 ? "" : undefined}>
            {[...b.word].map((c, k) => (
              <i key={k} data-presa={k < b.letters[i] ? "" : undefined}>
                {c}
              </i>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Le partite online ancora aperte: chi deve tirare le ritrova qui, senza cercare il link. */
function Open({ onResume }: { onResume(id: string): void }) {
  const [list, setList] = useState<Match[]>([]);
  useEffect(() => {
    let gone = false;
    void Promise.all(myMatches().map((id) => seeMatch(id).catch(() => null))).then((all) => !gone && setList(all.filter((m): m is Match => !!m && m.vince === null && m.io !== null)));
    return () => {
      gone = true;
    };
  }, []);
  if (!list.length) return null;
  return (
    <ul className="tiro-voci" aria-label="Partite aperte">
      {list.map((m) => (
        <li key={m.id}>
          <div>
            <b className="display">{m.nomi[1 - m.io!] ? `Contro ${m.nomi[1 - m.io!]}` : "In attesa di un amico"}</b>
            <p className="tiro-variante">{m.tocca === m.io ? "Tocca a te" : m.nomi.length > 1 ? "Tocca all'altro" : "Manda di nuovo il link"}</p>
          </div>
          <button type="button" className="tasto-piccolo press" onClick={() => onResume(m.id)}>
            Riprendi
          </button>
        </li>
      ))}
    </ul>
  );
}

function Start({ invited, mine, error, onLocal, onOnline, onResume }: { invited: string | null; mine: Player; error: string | null; onResume(id: string): void; onLocal(s: Setup): void; onOnline(word: string, name: string): Promise<void> }) {
  const { players } = useTiro();
  const [kind, setKind] = useState<Setup["kind"]>(invited ? "online" : "computer");
  const [level, setLevel] = useState(COMPUTERS[0].id);
  const [word, setWord] = useState(CONFIG.bolo.parola);
  const [busy, setBusy] = useState(false);
  const others = players.filter((p) => p.slug !== mine.slug && !lockedAway(p));
  const [rival, setRival] = useState(() => others[Math.floor(Math.random() * others.length)]?.slug ?? mine.slug);
  const other = players.find((p) => p.slug === rival) ?? mine;
  return (
    <Sheet title={invited ? `Ti sfidano a ${CONFIG.bolo.parola}` : CONFIG.bolo.parola}>
      <p className="tiro-intro">Chi segna obbliga l&apos;altro a rifare lo stesso tiro. Chi lo sbaglia prende una lettera: chi completa la parola ha perso.</p>
      {!invited && (
        <div className="linguette" data-fitta role="group" aria-label="Contro chi">
          {([["computer", "Computer"], ["telefono", "Qui in due"], ["online", "Con un link"]] as const).map(([k, n]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {n}
            </button>
          ))}
        </div>
      )}
      {error && <p className="tiro-errore" role="alert">{error}</p>}
      {kind === "online" && !invited && <Open onResume={onResume} />}
      {kind === "online" ? (
        <NameForm
          button={invited ? "Entra in partita" : "Crea la partita"}
          busy={busy}
          onGo={async (n) => {
            setBusy(true);
            await onOnline(word, n);
            setBusy(false);
          }}
        >
          {!invited && (
            <fieldset className="tiro-scelte">
              <legend>Parola</legend>
              {CONFIG.bolo.parole.map((p) => (
                <button key={p} type="button" aria-pressed={p === word} onClick={() => setWord(p)}>
                  {p}
                </button>
              ))}
            </fieldset>
          )}
        </NameForm>
      ) : (
        <>
          <div className="tiro-contro">
            <span>
              <Photo player={mine} />
              <b className="display">{mine.name}</b>
            </span>
            <span className="display">contro</span>
            <label>
              <Photo player={other} />
              <select value={rival} onChange={(e) => setRival(e.target.value)} aria-label="Avversario">
                {others.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {kind === "computer" && (
            <fieldset className="tiro-scelte">
              <legend>Livello</legend>
              {COMPUTERS.map((c) => (
                <button key={c.id} type="button" aria-pressed={c.id === level} onClick={() => setLevel(c.id)}>
                  {c.nome}
                </button>
              ))}
            </fieldset>
          )}
          <button type="button" className="bottone" onClick={() => onLocal({ kind, names: [mine.name, other.name], shirts: [mine, other], level })}>
            Comincia
          </button>
        </>
      )}
    </Sheet>
  );
}
