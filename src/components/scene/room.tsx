/**
 * Il palazzetto: la stanza in cui sta tutto il sito. Muro, parquet e luce sono gli stessi in ogni
 * pagina e restano fermi mentre si cambia sezione (view-transition-name in scene.css); cambia solo
 * quello che c'è dentro. L'altezza dell'orizzonte è --orizzonte.
 */
export function Room() {
  return (
    <div className="stanza" aria-hidden>
      <div className="muro" />
      <div className="pavimento">
        <div />
      </div>
    </div>
  );
}
