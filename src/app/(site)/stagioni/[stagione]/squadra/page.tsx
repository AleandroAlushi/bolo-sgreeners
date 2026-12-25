import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import type { RosterBadge } from "@/components/player";
import { RosterGrid } from "@/components/roster-grid";
import { Court } from "@/components/scene/court";
import { jerseyName } from "@/components/scene/jersey";
import { JerseyLine } from "@/components/scene/jersey-line";
import { Room } from "@/components/scene/room";
import { TeamTabs } from "@/components/team-tabs";
import { EmptyState, SectionTitle } from "@/components/ui";
import { resolveSeason } from "@/lib/data/params";
import { getSeasonRoster } from "@/lib/data/players";
import { getSeasons } from "@/lib/data/seasons";
import type { CourtLineup } from "@/lib/domain/lineups";
import { publicMediaUrl, videoPosterUrl } from "@/lib/media";

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/squadra">): Promise<Metadata> {
  const { stagione } = await params;
  return { title: `Squadra ${stagione}`, description: `Roster e staff dei Bolo Sgreeners nella stagione ${stagione}.` };
}

async function Roster({ params }: { params: Promise<{ stagione: string }> }) {
  const [season, seasons] = await Promise.all([resolveSeason(params), getSeasons()]);
  // il roster contiene già solo chi ha giocato, più le eccezioni indicate dalla squadra (import storico)
  // chi non è attivo (es. uno dello staff che gioca una partita perché mancano giocatori) non ha la figurina
  const roster = (await getSeasonRoster(season.id)).filter((p) => p.is_active !== false);
  const firstSeason = seasons.map((s) => s.slug).sort()[0];
  const here = roster.filter((p) => p.jersey_number && p.player_slug);
  const jerseys = [...here]
    .sort((a, b) => Number(a.jersey_number) - Number(b.jersey_number) || b.jersey_number!.length - a.jersey_number!.length)
    .map((p) => ({ slug: p.player_slug!, number: p.jersey_number!, name: jerseyName(p.player_slug!, p.last_name!) }));
  const lineups = (
    [
      ["play", "Playmaker", /^play/i],
      ["guardie", "Guardie", /^(guardia|combo)/i],
      ["ali", "Ali piccole", /^ala( piccola)?$/i],
      ["lunghi", "Ali grandi", /^ala (grande|\/)/i],
      ["centri", "Centri", /^(centro|pivot)/i],
    ] as const
  ).flatMap(([id, label, match]): CourtLineup[] => {
    const players = here
      .filter((p) => match.test(p.role ?? ""))
      .sort((a, b) => (b.games ?? 0) - (a.games ?? 0) || Number(a.jersey_number) - Number(b.jersey_number))
      .slice(0, 5)
      .map((p) => ({
        slug: p.player_slug!,
        name: p.nickname ?? p.last_name!,
        role: p.role,
        value: p.jersey_number!,
        score: null,
        detail: [`${p.first_name} ${p.last_name}`, p.games ? `${p.games} ${p.games === 1 ? "partita" : "partite"}` : null, p.is_captain ? "capitano" : p.is_vice_captain ? "vice capitano" : null].filter(Boolean).join(", "),
        photo: videoPosterUrl(p.season_video_path) ?? publicMediaUrl(p.season_photo_path ?? p.photo_path),
      }));
    return players.length ? [{ id, label: players.length === 1 && id === "guardie" ? "Guardia" : label, caption: "Tocca un giocatore per aprire il suo profilo.", players }] : [];
  });
  return (
    <>
      {lineups.length > 1 && <Court lineups={lineups} title="La squadra in campo, ruolo per ruolo" />}
      {jerseys.length > 2 && (
        <section className="mt-10">
          <SectionTitle>Lo spogliatoio</SectionTitle>
          <div className="finestra spogliatoio">
            <Room />
            <JerseyLine jerseys={jerseys} />
          </div>
        </section>
      )}
      <TeamTabs seasonSlug={season.slug} active="roster" />
      {roster.length === 0 ? (
        <EmptyState title="Roster non disponibile">I giocatori di questa stagione non sono ancora stati inseriti.</EmptyState>
      ) : (
        <RosterGrid
          items={roster.map((p) => {
            const badges: RosterBadge[] = [];
            if (p.is_captain) badges.push("captain");
            if (p.is_vice_captain) badges.push("vice");
            if (p.staff_role) badges.push("staff");
            else if (p.first_season_slug === season.slug && season.slug !== firstSeason) badges.push("new");
            return {
              slug: p.player_slug!,
              firstName: p.first_name!,
              lastName: p.last_name!,
              nickname: p.nickname,
              jersey: p.jersey_number,
              role: p.role,
              // solo la foto di questa stagione: senza, la figurina resta vuota
              photoPath: p.season_photo_path,
              videoPath: p.season_video_path,
              badges,
              awayUntil: p.away_until,
              awayNote: p.away_note,
            };
          })}
        />
      )}
    </>
  );
}

export default function SquadPage(props: PageProps<"/stagioni/[stagione]/squadra">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <Roster params={props.params} />
    </Suspense>
  );
}
