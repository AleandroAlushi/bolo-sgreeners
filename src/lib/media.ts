import { env } from "./env";

/** URL pubblico di un file nel bucket "media" di Supabase Storage. */
export function publicMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${env.supabaseUrl}/storage/v1/object/public/media/${path}`;
}

/** Copertina di un video in loop: stesso nome del video, estensione .jpg (scripts/video-loop/carica.ts). */
export function videoPosterUrl(videoPath: string | null | undefined): string | null {
  return videoPath ? publicMediaUrl(videoPath.replace(/\.mp4$/i, ".jpg")) : null;
}

/** Mezzo busto scontornato del giocatore, per il campo (scripts/scene/carica-figure.ts). Può non esserci. */
export const figureUrl = (slug: string) => publicMediaUrl(`players/figure/${slug}.webp`)!;
