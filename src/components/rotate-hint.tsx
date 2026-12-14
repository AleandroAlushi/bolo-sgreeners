/**
 * Telefono in orizzontale: il sito (e l'app installata) è fatto per il verticale, e su iPhone la
 * rotazione non si può bloccare. Copre tutto e chiede di girarlo (regole in .rotate-hint).
 * Eccezione: le pagine con data-allow-landscape (la diretta delle statistiche, vedi il suo layout).
 * Solo CSS, senza leggere l'indirizzo: nel layout principale non si può (blocca il prerender).
 */
export function RotateHint() {
  return (
    <div className="rotate-hint" role="alert">
      <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="7" y="2.5" width="10" height="19" rx="2" />
        <path d="M11 18.5h2" />
        <path d="M3.5 9a8 8 0 0 1 3-4.5M3 5.5l.5 3.5 3.3-1" />
      </svg>
      <p>Gira il telefono in verticale</p>
    </div>
  );
}
