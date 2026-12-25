import type { SceneGame } from "./games";

/** La stagione in piccolo: un'asse per partita, verde se vinta, bianca e più bassa se persa. */
export function SeasonPlanks({ games }: { games: SceneGame[] }) {
  const played = games.filter((g) => g.own !== null);
  if (!played.length) return null;
  const n = played.length;
  return (
    <span className="assi" role="img" aria-label={`${played.filter((g) => g.own! > g.opp!).length} vinte su ${n}`}>
      <span className="assi-cavo" />
      {played.map((g, i) => {
        const dip = 1 - Math.pow((2 * (i + 0.5)) / n - 1, 2);
        return <i key={g.id} className={g.own! > g.opp! ? "asse-vinta" : "asse-persa"} style={{ ["--i" as string]: i, ["--giu" as string]: `${dip * 14}px`, backgroundPosition: `${i * 53}px ${i * 31}px` }} />;
      })}
    </span>
  );
}
