/** Componenti giocatore e staff: avatar, lame della squadra e dello staff. */
import Link from "next/link";
import type { ReactNode } from "react";
import { takesBrick } from "@/lib/domain/brick";
import { publicMediaUrl, videoPosterUrl } from "@/lib/media";
import { LoopVideo } from "./loop-video";
import { PhotoButton } from "./photo-viewer";
import { Thumb } from "./thumb";
import { cx } from "./ui";

/** Ritaglio del viso per il tondino: angolo e lato del quadrato in frazioni della larghezza della foto. */
export type AvatarCrop = { x: number; y: number; s: number };

export function parseAvatarCrop(value: unknown): AvatarCrop | null {
  if (!value || typeof value !== "object") return null;
  const { x, y, s } = value as Record<string, unknown>;
  return typeof x === "number" && typeof y === "number" && typeof s === "number" && s > 0 ? { x, y, s } : null;
}

export function PlayerAvatar({
  name,
  photoPath,
  jersey,
  size = 56,
  crop,
  decorative = false,
}: {
  name: string;
  photoPath?: string | null;
  jersey?: string | null;
  size?: number;
  /** ritaglio del viso (season_rosters.avatar_crop); senza, si mostra la parte alta della foto */
  crop?: unknown;
  /** il nome è già scritto accanto: il lettore di schermo non lo ripete */
  decorative?: boolean;
}) {
  const url = publicMediaUrl(photoPath);
  const c = parseAvatarCrop(crop);
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {url ? (
        <span className="relative block h-full w-full overflow-hidden rounded-full bg-surface-3">
          <Thumb
            src={url}
            alt={decorative ? "" : name}
            // con il ritaglio la foto è più larga del tondino; le figurine sono 4:5
            size={c ? size / c.s : size}
            ratio={c ? 1.25 : 1}
            className={c ? "absolute max-w-none" : "h-full w-full object-cover object-[50%_18%]"}
            // il quadrato del viso riempie il tondino: la foto si ingrandisce di 1/s e si sposta
            style={c ? { width: `${100 / c.s}%`, left: `${(-c.x / c.s) * 100}%`, top: `${(-c.y / c.s) * 100}%` } : undefined}
          />
        </span>
      ) : (
        <span
          aria-hidden={decorative || undefined}
          className="display flex h-full w-full items-center justify-center rounded-full bg-surface-3 text-muted"
          style={{ fontSize: size * 0.36 }}
        >
          {initials}
        </span>
      )}
      {jersey !== null && jersey !== undefined && (
        <span className="display absolute -bottom-1 -right-1 min-w-[1.6rem] rounded-full bg-primary px-1 text-center text-xs leading-5 text-primary-ink">
          {jersey}
        </span>
      )}
    </span>
  );
}

export function PlayerCard({
  slug,
  firstName,
  lastName,
  nickname,
  jersey,
  role,
  photoPath,
  avatarCrop,
  meta,
  inactive,
  href,
}: {
  slug: string;
  firstName: string;
  lastName: string;
  nickname?: string | null;
  jersey?: string | null;
  role?: string | null;
  photoPath?: string | null;
  avatarCrop?: unknown;
  meta?: string;
  inactive?: boolean;
  /** dove porta la card (predefinito: il profilo del giocatore) */
  href?: string;
}) {
  return (
    <Link
      href={href ?? `/giocatori/${slug}`}
      className={cx("riga-giocatore press", inactive && "opacity-60")}
    >
      <PlayerAvatar name={`${firstName} ${lastName}`} photoPath={photoPath} crop={avatarCrop} jersey={jersey} size={68} decorative />
      <span>
        <b className="display">
          {firstName} {lastName}
        </b>
        {[nickname, role, meta].filter(Boolean).join(", ")}
      </span>
    </Link>
  );
}

export type RosterBadge = "captain" | "vice" | "new" | "staff" | "unlocked";
const BADGE_LABEL: Record<RosterBadge, string> = { captain: "Capitano", vice: "Vice capitano", new: "Nuovo", staff: "Staff", unlocked: "Sbloccato" };

/**
 * La lama di una persona, come quelle del ponte della Home: un vetro inclinato con il video (o la foto) dentro e, davanti,
 * la sua asse di vetro con numero e cognome incisi. La tinta (--asse) la mette la griglia, dall'azzurro all'arancio.
 */
export function Blade({ media, number, name, line, top, corner }: { media: ReactNode; number?: ReactNode; name: ReactNode; /** riga piccola sotto il nome */ line?: ReactNode; /** il soprannome, inciso nello spessore del vetro: mai sopra il video, dove i ragazzi muovono le mani */ top?: ReactNode; corner?: ReactNode }) {
  return (
    <>
      <span className="vetro">
        <span className="vetro-costa display">{top}</span>
        <span className="vetro-quadro">
          <span className="vetro-dentro">{media}</span>
          <span aria-hidden className="vetro-luce" />
        </span>
      </span>
      {corner && <span className="lama-angolo">{corner}</span>}
      <span className="lama-asse">
        {number && <b className="display">{number}</b>}
        <span>
          <strong className="display">{name}</strong>
          {line && <small>{line}</small>}
        </span>
      </span>
    </>
  );
}

/** Il mattoncino appeso accanto alla caricatura di Alu: lascia intuire la sorpresa (scene/brick-drop.tsx). */
export function HungBrick() {
  return (
    <span aria-hidden className="mattoncino">
      {/* eslint-disable-next-line @next/next/no-img-element -- immagine già leggera */}
      <img src="/scene/mattone/intero.webp" alt="" width={417} height={481} loading="lazy" draggable={false} />
    </span>
  );
}

function BladeMedia({ photoUrl, videoPath, initials }: { photoUrl: string | null; /** video in loop della stagione: se c'è, prende il posto della foto */ videoPath?: string | null; initials: string }) {
  // senza audio, in loop e dentro la pagina: su iPhone parte da solo come una GIF
  if (videoPath) return <LoopVideo src={publicMediaUrl(videoPath)!} poster={videoPosterUrl(videoPath) ?? undefined} />;
  // eslint-disable-next-line @next/next/no-img-element -- foto su Supabase Storage
  if (photoUrl) return <img src={photoUrl} alt="" loading="lazy" />;
  return (
    <span aria-hidden className="vetro-iniziali display">
      {initials}
    </span>
  );
}

const initialsOf = (...parts: string[]) =>
  parts
    .map((w) => w.trim()[0] ?? "")
    .join("")
    .toUpperCase();

/** Un giocatore della rosa: tocca la lama e si apre il profilo. */
export function RosterCard({
  slug,
  firstName,
  lastName,
  nickname,
  jersey,
  role,
  photoPath,
  videoPath,
  badges,
}: {
  slug: string;
  firstName: string;
  lastName: string;
  nickname?: string | null;
  jersey?: string | null;
  role?: string | null;
  photoPath?: string | null;
  videoPath?: string | null;
  badges: RosterBadge[];
}) {
  return (
    <Link href={`/giocatori/${slug}`} className="lama press" aria-label={[jersey, `${firstName} ${lastName}`, nickname, role, ...badges.map((b) => BADGE_LABEL[b])].filter(Boolean).join(", ")}>
      <Blade
        media={<BladeMedia photoUrl={publicMediaUrl(photoPath)} videoPath={videoPath} initials={initialsOf(firstName, lastName)} />}
        number={jersey}
        name={lastName}
        line={role}
        top={nickname}
        corner={badges.length > 0 ? badges.map((b) => <span key={b} data-segno={b}>{BADGE_LABEL[b]}</span>) : undefined}
      />
    </Link>
  );
}

/** Nome breve del ruolo sull'asse: su una riga. */
const SHORT_ROLES: Record<string, string> = {
  "dirigente accompagnatore": "Accompagnatore",
  "vice allenatore": "Vice",
  "preparatore atletico": "Preparatore",
};
export const shortRole = (role: string) => SHORT_ROLES[role.trim().toLowerCase()] ?? role;

/** Un membro dello staff: la stessa lama dei giocatori, con il ruolo sull'asse. */
export function StaffCard({
  firstName,
  lastName,
  nickname,
  role,
  photoPath,
  videoPath,
  playerSlug,
  gamesAsPlayer,
  extra,
  photoIndex,
}: {
  firstName: string;
  lastName: string;
  nickname?: string | null;
  role: string;
  photoPath?: string | null;
  videoPath?: string | null;
  playerSlug?: string | null;
  gamesAsPlayer?: number | null;
  extra?: ReactNode;
  /** posizione della foto nel PhotoViewer della pagina: toccandola si apre in grande */
  photoIndex?: number;
}) {
  return (
    <div className="lama lama-staff">
      <Blade
        media={<BladeMedia photoUrl={publicMediaUrl(photoPath)} videoPath={videoPath} initials={initialsOf(firstName, lastName)} />}
        name={lastName}
        line={
          <>
            <span title={role}>{shortRole(role)}</span>
            {extra && <span className="block">{extra}</span>}
          </>
        }
        top={nickname ?? firstName}
      />
      {!videoPath && photoIndex !== undefined && takesBrick(photoPath) && <HungBrick />}
      {photoPath && !videoPath && photoIndex !== undefined && (
        <PhotoButton index={photoIndex} label={`Apri la foto di ${firstName} ${lastName}`} className="absolute inset-0 z-[5] cursor-zoom-in" />
      )}
      {playerSlug && (
        <Link href={`/giocatori/${playerSlug}`} className="lama-link">
          {gamesAsPlayer ? `${gamesAsPlayer} ${gamesAsPlayer === 1 ? "partita giocata" : "partite giocate"}` : "Scheda giocatore"}
        </Link>
      )}
    </div>
  );
}
