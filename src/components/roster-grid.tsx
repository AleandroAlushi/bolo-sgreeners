"use client";

import { useRef, useSyncExternalStore } from "react";
import { takesBrick } from "@/lib/domain/brick";
import { jerseyRank } from "@/lib/domain/roster";
import { publicMediaUrl } from "@/lib/media";
import { SwapIcon } from "./done-button";
import { setVideosStopped, useVideosStopped } from "./loop-video";
import { LockedPlayer } from "./odyssey";
import { PhotoButton, PhotoViewer } from "./photo-viewer";
import { HungBrick, RosterCard, type RosterBadge } from "./player";
import { rampColour } from "./scene/ramp";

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
  /** in viaggio fino a questa data (aaaa-mm-gg), con la nota per la lama */
  awayUntil?: string | null;
  awayNote?: string | null;
}

/** La rosa in ordine di numero: una lama di vetro a testa, dall'azzurro all'arancio come le assi del ponte. */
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
      {hasVideos && (
        <div className="lame-video">
          <button type="button" onClick={replay} aria-label="Fai ripartire i video" title="Fai ripartire i video">
            <svg viewBox="0 0 24 24" aria-hidden><path d="M5 12a7 7 0 1 0 2.2-5.1M7 3v4.2h4.2" /></svg>
          </button>
          <button type="button" onClick={() => setVideosStopped(!stopped)} aria-pressed={stopped} aria-label={stopped ? "Fai muovere i video" : "Ferma i video"} title={stopped ? "Fai muovere i video" : "Ferma i video"}>
            <SwapIcon on={stopped} off={<svg viewBox="0 0 24 24"><path d="M8.5 6v12M15.5 6v12" /></svg>}>
              <svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z" className="fill-current" /></svg>
            </SwapIcon>
          </button>
        </div>
      )}
      <div ref={grid} className="lame-parete">
        {sorted.map(({ awayUntil: until, awayNote: note, ...p }, i) => {
          const tint = { ["--asse" as string]: rampColour(i / Math.max(1, sorted.length - 1)) };
          const awayUntil = trial === p.slug ? "9999-12-31" : until;
          const awayNote = trial === p.slug ? (note ?? "Torno a marzo") : note;
          // lontano per un po': personaggio da sbloccare con il minigioco; dopo la data torna normale
          if (awayUntil && (today === null || today <= awayUntil)) {
            return (
              <div key={p.slug} style={tint}>
              <LockedPlayer
                slug={p.slug}
                name={p.nickname ?? p.firstName}
                silhouette={publicMediaUrl(`easter-egg/sagome/${p.slug}.png`)!}
                photo={publicMediaUrl(p.photoPath)}
                note={`${awayNote ?? "Torno presto"} ✈️`}
                trial={trial === p.slug}
                unlocked={<RosterCard {...p} badges={[...p.badges, "unlocked"]} />}
              />
              </div>
            );
          }
          if (!p.videoPath && takesBrick(p.photoPath)) {
            // la lama porta al profilo, il mattoncino alla sorpresa
            const name = `${p.firstName} ${p.lastName}`;
            return (
              <div key={p.slug} className="relative" style={tint}>
                <PhotoViewer photos={[{ url: publicMediaUrl(p.photoPath)!, caption: name }]}>
                  <RosterCard {...p} />
                  <HungBrick />
                  <PhotoButton index={0} label={`Un mattone sopra la testa di ${p.nickname ?? p.firstName}`} className="mattoncino-tasto" />
                </PhotoViewer>
              </div>
            );
          }
          return (
            <div key={p.slug} style={tint}>
              <RosterCard {...p} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
