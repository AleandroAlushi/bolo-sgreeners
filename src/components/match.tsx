/** Componenti per partite: badge squadra/risultato, righe calendario, card, parziali. */
import Image from "next/image";
import Link from "next/link";
import type { MatchView, PeriodScore } from "@/lib/data/matches";
import { formatDate, formatTime } from "@/lib/domain/format";
import { teamLogo } from "@/lib/team-logo";
import { ScrollX } from "./scroll-x";
import { Figure, fitColumn } from "./table-cells";
import { Thumb } from "./thumb";
import { Badge } from "./ui";

const STOP = new Set(["csi", "basket", "basketball", "the", "di", "la", "le", "il", "e", "snc", "bar", "a"]);

function initials(name: string) {
  const words = name
    .replace(/.*\s[-/]\s/, "") // "Sponsor - Nome squadra" → "Nome squadra"
    .split(/[\s/]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((w) => w && !STOP.has(w.toLowerCase()));
  return ((words[0]?.[0] ?? "?") + (words[1]?.[0] ?? words[0]?.[1] ?? "")).toUpperCase();
}

function hue(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/** Badge squadra: il nostro logo, quello dell'avversario (tondo pieno, o intero su bianco se è nuovo), altrimenti le iniziali. */
export function TeamBadge({ name, slug, own, logo, size = 40 }: { name: string; slug?: string | null; own?: boolean | null; logo?: string | null; size?: number }) {
  if (own) {
    return (
      <span
        aria-hidden
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#070907] ring-1 ring-primary/40"
        style={{ width: size, height: size }}
      >
        <Image src="/brand/logo-320.webp" alt="" width={320} height={238} style={{ width: size * 0.82, height: "auto" }} />
      </span>
    );
  }
  const crest = teamLogo(logo);
  if (crest?.round) {
    return (
      <span aria-hidden className="inline-flex shrink-0 overflow-hidden rounded-full ring-1 ring-white/20" style={{ width: size, height: size, minWidth: size }}>
        <Thumb src={crest.src} size={size} className="h-full w-full" />
      </span>
    );
  }
  if (crest) {
    return (
      <span aria-hidden className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white" style={{ width: size, height: size, minWidth: size }}>
        <Thumb src={crest.src} size={size * 0.8} style={{ width: size * 0.8, height: size * 0.8, objectFit: "contain" }} />
      </span>
    );
  }
  const h = hue(slug ?? name);
  return (
    <span
      aria-hidden
      className="display inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size, background: `hsl(${h} 30% 17%)`, color: `hsl(${h} 70% 78%)`, fontSize: size * 0.46 }}
    >
      {initials(name)}
    </span>
  );
}

export function ResultBadge({ result }: { result: string | null | undefined }) {
  if (result === "W") return <Badge tone="win">V</Badge>;
  if (result === "L") return <Badge tone="loss">S</Badge>;
  return null;
}

/** Solo le fasi dei playoff ("Quarti · gara 1"): le giornate della regular season non si mostrano. */
function roundText(m: MatchView) {
  if (m.round_label && !/giornata/i.test(m.round_label)) return m.round_label;
  return null;
}

export function matchSubtitle(m: MatchView) {
  return [m.competition_short_name ?? m.competition_name, roundText(m)].filter(Boolean).join(" · ");
}

/** Il risultato in una riga: verde il punteggio di chi ha vinto, rosso quello di chi ha perso. */
export function RowScore({ a, b }: { a: number | null; b: number | null }) {
  const side = (mine: number | null, other: number | null) => (mine === null || other === null || mine === other ? undefined : mine > other ? "vince" : "perde");
  return (
    <b className="display tabular-nums">
      <span data-lato={side(a, b)}>{a}</span>–<span data-lato={side(b, a)}>{b}</span>
    </b>
  );
}

/** Riga del calendario: data grande, avversario, risultato. Le nostre partite hanno più peso delle altre. */
export function MatchRow({ match: m, showPhase = true, season = false, name }: { match: MatchView; showPhase?: boolean; season?: boolean; /** nome breve dell'avversaria, senza sponsor */ name?: string }) {
  const own = m.involves_own_team;
  const [day, month] = m.match_date ? formatDate(m.match_date, "day-month").split(" ") : ["—", "da fissare"];
  const played = m.status === "played" || m.status === "forfeit";
  return (
    <Link href={`/partite/${m.id}`} className="riga-partita press" data-nostra={own ? "" : undefined} data-esito={own ? (m.own_result ?? undefined) : undefined}>
      <span className="riga-data">
        <b className="display">{day}</b>
        {month ?? ""}
      </span>
      {own && m.opponent_name ? (
        <TeamBadge name={m.opponent_name} slug={m.opponent_slug} logo={m.own_side === "home" ? m.away_team_logo : m.home_team_logo} size={40} />
      ) : (
        <span />
      )}
      <span className="riga-chi">
        <b>{own ? (name ?? m.opponent_name) : `${m.home_team_name} – ${m.away_team_name}`}</b>
        {[season && m.season_slug, showPhase && matchSubtitle(m), own && m.home_away_confirmed && (m.own_side === "home" ? "in casa" : "in trasferta")].filter(Boolean).join(", ")}
        {m.verification === "to_verify" && <span className="text-warning"> da verificare</span>}
      </span>
      <span className="riga-esito">
        {played ? (
          <>
            <RowScore a={own ? m.own_score : m.home_score} b={own ? m.opponent_score : m.away_score} />
            {own && m.own_result && <span>{m.own_result === "W" ? "vinta" : "persa"}</span>}
          </>
        ) : (
          <span className="tabular-nums">{m.status === "scheduled" ? (formatTime(m.start_time) ?? "da giocare") : statusLabel(m.status)}</span>
        )}
      </span>
    </Link>
  );
}

export function statusLabel(status: string | null | undefined) {
  switch (status) {
    case "played":
      return "Finale";
    case "scheduled":
      return "In programma";
    case "postponed":
      return "Rinviata";
    case "cancelled":
      return "Annullata";
    case "forfeit":
      return "A tavolino";
    default:
      return "";
  }
}

/** Tabella dei punteggi per periodo. */
export function PeriodScores({ match: m, periods }: { match: Pick<MatchView, "home_team_id" | "away_team_id" | "home_team_name" | "away_team_name" | "home_is_own" | "away_is_own" | "home_score" | "away_score">; periods: Pick<PeriodScore, "team_id" | "period" | "points">[] }) {
  const maxPeriod = Math.max(0, ...periods.map((p) => p.period));
  if (maxPeriod === 0) return null;
  const labels = Array.from({ length: maxPeriod }, (_, i) => (i < 4 ? `Q${i + 1}` : `OT${i - 3}`));
  const rows = [
    { id: m.home_team_id!, name: m.home_team_name!, own: m.home_is_own, total: m.home_score },
    { id: m.away_team_id!, name: m.away_team_name!, own: m.away_is_own, total: m.away_score },
  ];
  /** i punti di un periodo; dopo l'ultimo, il totale */
  const text = (r: (typeof rows)[number], i: number) => String((i === maxPeriod ? r.total : periods.find((p) => p.team_id === r.id && p.period === i + 1)?.points) ?? "–");
  const fits = Array.from({ length: maxPeriod + 1 }, (_, i) => fitColumn(rows.map((r) => text(r, i))));
  return (
    <ScrollX>
      <table className="stat-table">
        <thead>
          <tr>
            <th>Squadra</th>
            {labels.map((l) => (
              <th key={l}>{l}</th>
            ))}
            <th>Tot</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.own ? "is-own" : undefined}>
              <td className="parziali-nome font-semibold">{r.name}</td>
              {labels.map((l, i) => (
                <td key={l} className="tabular-nums">
                  <Figure text={text(r, i)} fit={fits[i]} />
                </td>
              ))}
              <td className="font-bold tabular-nums">
                <Figure text={text(r, maxPeriod)} fit={fits[maxPeriod]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollX>
  );
}

/** Il risultato in una riga, sopra le schede della partita che non hanno il banner. */
export function ScoreLine({ left, right, date }: { left: LineSide; right: LineSide; date: string | null }) {
  const done = left.score !== null && right.score !== null;
  return (
    <div className="riga-risultato">
      <Crest side={left} />
      <b className="display">{left.name}</b>
      {done ? (
        <strong className="display tabular-nums">
          <span data-perde={left.score! < right.score! ? "" : undefined}>{left.score}</span>
          <i aria-hidden />
          <span data-perde={right.score! < left.score! ? "" : undefined}>{right.score}</span>
        </strong>
      ) : (
        <strong className="display" data-data="">
          {formatDate(date, "day-month")}
        </strong>
      )}
      <b className="display">{right.name}</b>
      <Crest side={right} />
    </div>
  );
}
interface LineSide {
  name: string;
  own: boolean;
  score: number | null;
  logo: string | null;
}
function Crest({ side }: { side: LineSide }) {
  if (side.own) return <TeamBadge name={side.name} own size={42} />;
  return <TeamBadge name={side.name} logo={side.logo} size={42} />;
}
