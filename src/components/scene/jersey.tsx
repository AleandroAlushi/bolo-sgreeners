/** Il nome stampato sulla maglia, quando non è il cognome: quella di J dice "Jordan". */
const PRINTED: Record<string, string> = { "francesco-giordani": "Jordan" };
export const jerseyName = (slug: string, lastName: string) => PRINTED[slug] ?? lastName;

/**
 * La maglia vista da dietro: tessuto con le pieghe (public/scene/maglia.webp, scripts/scene/render.mts)
 * e sopra nome e numero, che prendono le stesse pieghe da maglia-luce.webp.
 */
export function Jersey({ number, name, staff, className }: { number?: string | null; name?: string | null; staff?: string; className?: string }) {
  // lo staff ha la maglietta bianca con le maniche, e il ruolo dove i giocatori hanno il numero
  if (staff)
    return (
      <span className={`maglia maglietta ${className ?? ""}`} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- immagine già leggera */}
        <img src="/scene/maglietta.webp" alt="" width={560} height={734} draggable={false} />
        {name && <b className="maglia-nome" style={{ fontSize: `${Math.min(8.5, 82 / name.length)}cqw` }}>{name}</b>}
        <b className="maglia-ruolo" style={{ fontSize: `${Math.min(25, 118 / staff.length)}cqw` }}>{staff}</b>
      </span>
    );
  return (
    <span className={`maglia ${className ?? ""}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- immagine già leggera */}
      <img src="/scene/maglia.webp" alt="" width={560} height={734} draggable={false} />
      {name && <b className="maglia-nome" style={name.length > 9 ? { fontSize: `${100 / name.length}cqw` } : undefined}>{name}</b>}
      {number && (
        <>
          <b className="maglia-numero maglia-bordo">{number}</b>
          <b className="maglia-numero">{number}</b>
        </>
      )}
    </span>
  );
}
