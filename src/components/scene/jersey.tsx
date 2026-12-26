/**
 * Il nome stampato sulla maglia vera (elenco della squadra, 26/12/2026). Non sempre è il soprannome del
 * sito: Caro ha "Chicchi", Pony "Drunz", J "Jordan". Chi arriva nuovo va aggiunto qui; chi non c'è ha il cognome.
 */
const PRINTED: Record<string, string> = {
  "simone-trisolini": "Triso",
  "matteo-mazzanti": "Teo",
  "francesco-carini": "Chicchi",
  "marcello-lagna": "Marçelo",
  "francesco-giordani": "Jordan",
  "andrea-maccaferri": "Macca",
  "filippo-bertuzzi": "Bertuz",
  "simone-venturi": "Simo",
  "luca-biolchini": "Biolco",
  "gianmarco-tomba": "Giamma",
  "tommaso-pedretti": "Drunz",
  "samuele-morando": "Sammy",
  "davide-nanni": "Dede",
  "tommaso-biscarini": "King",
  "filippo-corriere": "Speedy",
  "federico-hrvatin": "Chicco",
  "aleandro-alushi": "Alu",
  // magliette dello staff
  "francesco-cassanelli": "Cassa",
  "cesare-betti": "Ceso",
  "pietro-venturi": "Peppo",
};
export const jerseyName = (slug: string, lastName: string) => PRINTED[slug] ?? lastName;

/**
 * La maglia vista da dietro: tessuto con le pieghe (public/scene/maglia.webp, scripts/scene/maglia.mts)
 * e sopra nome e numero, che prendono le stesse pieghe da maglia-luce.webp.
 */
export function Jersey({ number, name, className }: { number?: string | null; name?: string | null; className?: string }) {
  return (
    <span className={`maglia ${className ?? ""}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- immagine già leggera */}
      <img src="/scene/maglia.webp" alt="" width={560} height={762} draggable={false} />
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
