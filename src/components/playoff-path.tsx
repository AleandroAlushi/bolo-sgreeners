import type { CompetitionGroup } from "@/lib/data/groups";
import { buildBracket, zoneOf, type OwnPath, type PlayoffFormat, type SeedTeam } from "@/lib/domain/playoff";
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
        <span className={cx("block truncate font-semibold leading-tight", compact ? "text-[1.0625rem]" : "text-lg", t.isOwn && "text-primary")}>{t.name}</span>
        {!compact && <span className="block text-[0.9375rem] text-muted">{seedLabel(t.seed)}</span>}
      </span>
    </span>
  );
}

/** Il nostro percorso se finissimo 1° o 2°: quarti, possibili semifinaliste, possibili finaliste. */
function PathCard({ path, position, group }: { path: OwnPath; position: number; group: string }) {
  const steps = [
    { label: "Quarti", hint: "al meglio delle 3", teams: [path.quarterOpponent], intro: null },
    { label: "Semifinale", hint: "al meglio delle 3", teams: path.semiOpponents, intro: "Una tra" },
    { label: "Finale", hint: "gara secca", teams: path.finalOpponents, intro: "Una tra" },
  ];
  return (
    <article className="pannello">
      <header className="mb-4">
        <p className="display text-4xl leading-none">Il nostro percorso</p>
        <p className="font-semibold text-primary">
          {position === 1 ? "Da primi" : position === 2 ? "Da secondi" : `Da ${position}° posto`} nel {group}
        </p>
      </header>
      <ol className="tappe">
        {steps.map((s) => (
          <li key={s.label} className="relative">
            <span aria-hidden className={cx("tappa", s.label === "Finale" ? "bg-gold" : "bg-primary")} />
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="display text-2xl leading-none">{s.label}</span>
              <span className="text-[0.9375rem] text-muted">{s.hint}</span>
            </p>
            {s.intro && <p className="text-[0.9375rem] text-muted">{s.intro}</p>}
            <div className="mt-2 space-y-2.5">
              {s.teams.map((t, i) => (
                <Team key={i} t={t} size={34} />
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
    <div className="incrocio-squadra" data-nostra={t?.isOwn ? "" : undefined}>
      <span className="display">{seed}</span>
      <Team t={t} seed={seed} size={34} compact />
    </div>
  );
  return (
    <div className="incrocio">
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
  const zone = ownPos !== null ? zoneOf(format, ownPos) : null;

  return (
    <section>
      <SectionTitle eyebrow="Se il campionato finisse oggi">Verso i playoff</SectionTitle>
      {ownGroup && ownPos !== null && (
        <p className="mb-4 text-sm text-muted">
          Oggi siamo <span className="font-semibold text-primary">{ownPos}° nel {ownGroup.name}</span>
          {zone ? (
            <>
              : <span className="font-semibold text-text">{zone.label}</span>.
            </>
          ) : (
            "."
          )}
        </p>
      )}

      {ownGroup && bracket.own && <PathCard path={bracket.own} position={ownPos!} group={ownGroup.name.replace(/^Girone/, "girone")} />}

      <div className="pannello mt-4">
        <p className="display mb-3 text-4xl leading-none">{format.bracket.name}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {format.bracket.semis.map((semi, i) => (
            <div key={i} className="semifinale">
              <p className="font-semibold text-muted">Semifinale {i + 1}: chi vince questi due quarti</p>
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
      </div>
    </section>
  );
}

