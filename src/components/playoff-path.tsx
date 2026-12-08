import type { CompetitionGroup } from "@/lib/data/groups";
import { buildBracket, pathAs, type OwnPath, type PlayoffFormat, type SeedTeam } from "@/lib/domain/playoff";
import { TeamBadge } from "./match";
import { Badge, SectionTitle, cx } from "./ui";

/** "D2" → "2ª girone D" */
const seedLabel = (seed: string) => `${seed.slice(1)}ª girone ${seed[0]}`;

function Team({ t, seed, size = 28, compact = false }: { t: SeedTeam | null; seed?: string; size?: number; compact?: boolean }) {
  if (!t) return <span className="text-sm text-muted">{seed ? seedLabel(seed) : "da definire"}</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <TeamBadge name={t.name} own={t.isOwn} logo={t.logo} size={size} />
      <span className="min-w-0">
        <span className={cx("block truncate font-semibold leading-tight", compact ? "text-[0.8rem]" : "text-sm", t.isOwn && "text-primary")}>{t.name}</span>
        {!compact && <span className="block text-[0.7rem] text-muted">{seedLabel(t.seed)}</span>}
      </span>
    </span>
  );
}

/** Il nostro percorso se finissimo 1° o 2°: quarti, possibili semifinaliste, possibili finaliste. */
function PathCard({ path, position, group, current }: { path: OwnPath; position: number; group: string; current: boolean }) {
  const steps = [
    { label: "Quarti", hint: "al meglio delle 3", teams: [path.quarterOpponent], intro: null },
    { label: "Semifinale", hint: "al meglio delle 3", teams: path.semiOpponents, intro: "Una tra" },
    { label: "Finale", hint: "gara secca", teams: path.finalOpponents, intro: "Una tra" },
  ];
  return (
    <article className={cx("card relative overflow-hidden p-4", current && "border-primary/50")}>
      {current && <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-primary" />}
      <header className="mb-3 flex items-center justify-between gap-2">
        <p className="display text-2xl leading-none">
          Da {position}° nel {group}
        </p>
        {current ? <Badge tone="primary">Oggi</Badge> : <Badge>Ipotesi</Badge>}
      </header>
      <ol className="relative space-y-3 border-l border-border pl-4">
        {steps.map((s) => (
          <li key={s.label} className="relative">
            <span aria-hidden className={cx("absolute -left-[1.3rem] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-surface", s.label === "Finale" ? "bg-gold" : "bg-primary")} />
            <p className="eyebrow text-[0.62rem] text-muted">
              {s.label} · {s.hint}
            </p>
            {s.intro && <p className="mt-0.5 text-xs text-muted">{s.intro}</p>}
            <div className={cx("mt-1.5", s.teams.length > 2 ? "grid grid-cols-2 gap-x-3 gap-y-2" : "space-y-1.5")}>
              {s.teams.map((t, i) => (
                <Team key={i} t={t} size={s.teams.length > 2 ? 22 : 28} compact={s.teams.length > 2} />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}

function MatchSlot({ home, away, homeSeed, awaySeed }: { home: SeedTeam | null; away: SeedTeam | null; homeSeed: string; awaySeed: string }) {
  const row = (t: SeedTeam | null, seed: string) => (
    <div className={cx("flex items-center gap-2 rounded-lg px-2 py-1.5", t?.isOwn && "bg-primary/10")}>
      <span className="display w-7 shrink-0 text-center text-sm text-muted">{seed}</span>
      <Team t={t} seed={seed} size={22} compact />
    </div>
  );
  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-1">
      {row(home, homeSeed)}
      {row(away, awaySeed)}
    </div>
  );
}

export function PlayoffPath({ format, groups }: { format: PlayoffFormat; groups: CompetitionGroup[] }) {
  const input = groups.map((g) => ({
    name: g.name,
    rows: g.rows.map((r) => ({ position: r.position, name: r.isOwn ? r.name : r.shortName, logo: r.logo, isOwn: r.isOwn, played: r.played })),
  }));
  const bracket = buildBracket(format, input);
  const ownGroup = groups.find((g) => g.rows.some((r) => r.isOwn));
  const ownPos = ownGroup?.rows.find((r) => r.isOwn)?.position ?? null;
  const paths = ownGroup ? [1, 2].map((p) => ({ position: p, path: pathAs(format, input, p) })) : [];
  const teams = ownGroup?.rows.length ?? 10;
  const played = Math.max(0, ...(ownGroup?.rows.map((r) => r.played) ?? [0]));
  const totalRounds = (teams - 1) * 2;
  const asOf = groups[0]?.asOf;

  return (
    <section>
      <SectionTitle eyebrow="Se il campionato finisse oggi">Verso i playoff</SectionTitle>
      <p className="mb-4 text-sm text-muted">
        Le prime due di ogni girone vanno ai <span className="font-semibold text-text">{format.bracket.name}</span>, il tabellone più alto.
        {ownGroup && ownPos !== null && (
          <>
            {" "}
            Oggi siamo <span className="font-semibold text-primary">{ownPos}° nel {ownGroup.name}</span>
            {ownPos > 2 ? ": ecco cosa succederebbe se finissimo primi o secondi." : "."}
          </>
        )}{" "}
        Classifiche dopo {played} giornate su {totalRounds}
        {asOf ? ` (aggiornate al ${new Date(asOf).toLocaleDateString("it-IT", { day: "numeric", month: "long" })})` : ""}: è tutto provvisorio.
      </p>

      {ownGroup && (
        <div className="grid gap-3 sm:grid-cols-2">
          {paths.map(({ position, path }) =>
            path ? <PathCard key={position} path={path} position={position} group={ownGroup.name.replace(/^Girone/, "girone")} current={ownPos === position} /> : null,
          )}
        </div>
      )}

      <div className="card mt-4 p-4">
        <p className="display mb-3 text-2xl leading-none">Il tabellone di oggi</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {format.bracket.semis.map((semi, i) => (
            <div key={i} className="space-y-2">
              <p className="eyebrow text-[0.62rem] text-muted">Semifinale {i + 1}: chi vince questi due quarti</p>
              {semi.map((q) => (
                <MatchSlot key={q} {...bracket.quarters[q]} />
              ))}
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-2 text-sm">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold" aria-hidden />
          <span>
            <span className="font-semibold">Finale:</span> <span className="text-muted">la vincente della semifinale 1 contro quella della semifinale 2.</span>
          </span>
        </p>
      </div>

      <div className="mt-4 space-y-2 text-xs text-muted">
        <ul className="list-disc space-y-0.5 pl-4">
          <li>{format.bracket.rounds.quarters}; gara 1 e l&apos;eventuale gara 3 in casa della prima classificata.</li>
          <li>{format.bracket.rounds.semis}.</li>
          <li>{format.bracket.rounds.final}.</li>
        </ul>
        <p>{format.basedOn}</p>
      </div>
    </section>
  );
}

