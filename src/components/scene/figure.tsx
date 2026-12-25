"use client";

import { useState } from "react";
import { figureUrl } from "@/lib/media";

/** Foto del giocatore: il mezzo busto scontornato o, se non c'è, un tondo con la foto che si ha. */
export function Figure({ slug, name, photo }: { slug: string; name: string; photo: string | null }) {
  const [missing, setMissing] = useState(false);
  if (missing) {
    // eslint-disable-next-line @next/next/no-img-element -- foto su Supabase Storage
    return photo ? <img className="campo-tondo" src={photo} alt="" /> : <span className="campo-tondo display">{name.slice(0, 1)}</span>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- mezzo busto già ridotto
    <img
      src={figureUrl(slug)}
      alt=""
      width={460}
      height={454}
      draggable={false}
      onError={() => setMissing(true)}
      // l'errore può arrivare prima che React sia pronto: si controlla anche quando la foto entra nella pagina
      ref={(el) => {
        if (el?.complete && el.naturalWidth === 0) setMissing(true);
      }}
    />
  );
}
