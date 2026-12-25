/** Prima della partita: le due squadre a confronto e i precedenti. */
import type { CompetitionStandings } from "@/lib/data/standings";
import type { MatchView } from "@/lib/data/matches";
import type { TeamGame } from "@/lib/data/teams";
import { Duel } from "./duel";
import { MatchRow } from "./match";
import { SectionTitle } from "./ui";

const played = (g: TeamGame) => g.scoreFor !== null && g.scoreAgainst !== null;
const won = (g: TeamGame) => g.scoreFor! > g.scoreAgainst!;
const mean = (games: TeamGame[], key: "scoreFor" | "scoreAgainst") => games.reduce((s, g) => s + g[key]!, 0) / games.length;

export interface PreviewSide {
  id: string;
  name: string;
  games: TeamGame[];
}

export function MatchPreview({ own, opponent, standings, previous }: { own: PreviewSide; opponent: PreviewSide; standings: CompetitionStandings | null; previous: MatchView[] }) {
  const a = own.games.filter(played);
  const b = opponent.games.filter(played);
  const place = (id: string) => {
    const at = standings?.rows.find((r) => r.team_id === id)?.position;
    return at ? `${at}° posto` : null;
  };
  const rows =
    a.length && b.length
      ? [
          { label: "Partite vinte", a: a.filter(won).length, b: b.filter(won).length },
          { label: "Punti fatti a partita", a: mean(a, "scoreFor"), b: mean(b, "scoreFor"), digits: 1 },
          { label: "Punti subiti a partita", a: mean(a, "scoreAgainst"), b: mean(b, "scoreAgainst"), digits: 1, lower: true },
        ]
      : [];
  return (
    <>
      {rows.length > 0 && (
        <section>
          <SectionTitle>A confronto</SectionTitle>
          <Duel left={{ name: own.name, note: place(own.id) }} right={{ name: opponent.name, note: place(opponent.id) }} rows={rows}>
            <div className="confronto-forma">
              <Form games={a} name={own.name} />
              <span>Ultime cinque</span>
              <Form games={b} name={opponent.name} />
            </div>
          </Duel>
        </section>
      )}
      {previous.length > 0 && (
        <section>
          <SectionTitle>Precedenti</SectionTitle>
          <div className="pannello">
            {previous.map((m) => (
              <MatchRow key={m.id} match={m} season showPhase={false} name={opponent.name} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** Le ultime cinque, dalla più vecchia: V o S, con il risultato per chi usa il lettore di schermo. */
function Form({ games, name }: { games: TeamGame[]; name: string }) {
  return (
    <ol aria-label={`Ultime partite di ${name}`}>
      {games.slice(-5).map((g) => (
        <li key={g.id} data-esito={won(g) ? "V" : "S"}>
          <span aria-hidden>{won(g) ? "V" : "S"}</span>
          <span className="sr-only">
            {won(g) ? "vinta" : "persa"} {g.scoreFor} a {g.scoreAgainst} contro {g.opponentName}
          </span>
        </li>
      ))}
    </ol>
  );
}
