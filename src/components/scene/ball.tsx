import type { CSSProperties } from "react";

/** Il pallone di cuoio (public/scene/pallone.webp): 24 fotogrammi di un giro, generati con scripts/scene/render.mts. */
export const BALL_FRAMES = 24;

/** Fotogramma per un giro in senso orario di tanti gradi: la luce resta ferma, gira solo il cuoio. */
export const ballFrame = (deg: number) => ((Math.round((-deg / 360) * BALL_FRAMES) % BALL_FRAMES) + BALL_FRAMES) % BALL_FRAMES;

export function Ball({ size = 40, frame = 3, className, style }: { size?: number; frame?: number; className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={`palla ${className ?? ""}`} style={{ ["--d" as string]: `${size}px`, ["--f" as string]: frame, ...style }} />;
}
