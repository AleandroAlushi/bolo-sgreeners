"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";

/**
 * Foto o stemma mostrato in piccolo: arriva già ridotto (l'originale di uno stemma pesa fino a 480 KB
 * per 32 pixel) e solo quando sta per entrare nello schermo. Se la riduzione non riesce, per esempio
 * oltre il limite mensile gratuito di Vercel, si carica l'originale.
 */
export function Thumb({ src, alt = "", size, ratio = 1, eager, className, style }: {
  src: string;
  alt?: string;
  /** larghezza a cui si vede, in pixel */
  size: number;
  /** altezza / larghezza prevista: tiene il posto finché la foto non arriva */
  ratio?: number;
  /** subito, senza aspettare che si veda (es. la striscia del calendario, che scorre da sola) */
  eager?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  // Next prepara la misura 1x e 2x: partendo da una volta e mezza, la seconda è nitida anche sugli schermi 3x
  const width = Math.ceil(size * 1.5);
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={Math.ceil(width * ratio)}
      loading={eager ? "eager" : "lazy"}
      unoptimized={failed === src}
      onError={() => setFailed(src)}
      draggable={false}
      className={className}
      style={style}
    />
  );
}
