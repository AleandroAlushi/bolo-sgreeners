"use client";

import { useRef, useSyncExternalStore } from "react";
import { jerseyRank } from "@/lib/domain/roster";
import { publicMediaUrl } from "@/lib/media";
import { setVideosStopped, useVideosStopped } from "./loop-video";
import { LockedPlayer } from "./odyssey";
import { RosterCard, type RosterBadge } from "./player";

export interface RosterGridItem {
  slug: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
  jersey: string | null;
  role: string | null;
  photoPath: string | null;
  /** video in loop della stagione, al posto della foto */
  videoPath?: string | null;
  badges: RosterBadge[];
  /** in viaggio fino a questa data (aaaa-mm-gg), con la nota per la figurina */
  awayUntil?: string | null;
  awayNote?: string | null;
}

/** Le figurine della rosa, in ordine di numero (la vista per ruolo è il campo: squadra/ruolo). */
export function RosterGrid({ items }: { items: RosterGridItem[] }) {
  const hasVideos = items.some((i) => i.videoPath);
  const grid = useRef<HTMLDivElement>(null);
  // prova del minigioco senza i dati nel database: ?prova-odissea=<slug> nell'indirizzo
  const trial = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("prova-odissea"),
    () => null,
  );
  // data di oggi nel browser (sul server si considera ancora in viaggio): dopo awayUntil torna normale
  const today = useSyncExternalStore(
    () => () => {},
    () => new Date().toISOString().slice(0, 10),
    () => null,
  );
  // fa ripartire tutti i video insieme (e li avvia se il telefono, per esempio in risparmio energetico, non l'ha fatto)
  const stopped = useVideosStopped();
  const replay = () => {
    setVideosStopped(false);
    grid.current?.querySelectorAll("video").forEach((v) => {
      v.currentTime = 0;
      // gli altri partono da soli quando si arriva a vederli (loop-video.tsx)
      const { top, bottom } = v.getBoundingClientRect();
      if (bottom > 0 && top < window.innerHeight) void v.play().catch(() => {});
    });
  };
  const sorted = [...items].sort((a, b) => jerseyRank(a.jersey) - jerseyRank(b.jersey) || a.lastName.localeCompare(b.lastName));
  return (
    <div>
      <div className="figurine-testa">
        <div className="flex items-center gap-2">
          <p>{items.length === 1 ? "1 giocatore" : `${items.length} giocatori`}</p>
          {hasVideos && (
            <button
              type="button"
              onClick={replay}
              aria-label="Fai ripartire i video"
              title="Fai ripartire i video"
              className="grid size-10 place-items-center rounded-full bg-surface text-base text-muted hover:border-primary/60 hover:text-text"
            >
              ↻
            </button>
          )}
          {hasVideos && (
            <button
              type="button"
              onClick={() => setVideosStopped(!stopped)}
              aria-pressed={stopped}
              aria-label={stopped ? "Fai muovere i video" : "Ferma i video"}
              title={stopped ? "Fai muovere i video" : "Ferma i video"}
              className="grid size-10 place-items-center rounded-full bg-surface text-xs text-muted hover:border-primary/60 hover:text-text"
            >
              <span aria-hidden>{stopped ? "▶" : "❚❚"}</span>
            </button>
          )}
        </div>
      </div>
      <div ref={grid} className="parete-foto">
        {sorted.map(({ awayUntil: until, awayNote: note, ...p }) => {
          const awayUntil = trial === p.slug ? "9999-12-31" : until;
          const awayNote = trial === p.slug ? (note ?? "Torno a marzo") : note;
          // lontano per un po': personaggio da sbloccare con il minigioco; dopo la data torna normale
          if (awayUntil && (today === null || today <= awayUntil)) {
            return (
              <LockedPlayer
                key={p.slug}
                slug={p.slug}
                name={p.nickname ?? p.firstName}
                silhouette={publicMediaUrl(`easter-egg/sagome/${p.slug}.png`)!}
                photo={publicMediaUrl(p.photoPath)}
                note={`${awayNote ?? "Torno presto"} ✈️`}
                trial={trial === p.slug}
                unlocked={<RosterCard {...p} badges={[...p.badges, "unlocked"]} />}
              />
            );
          }
          return <RosterCard key={p.slug} {...p} />;
        })}
      </div>
    </div>
  );
}
