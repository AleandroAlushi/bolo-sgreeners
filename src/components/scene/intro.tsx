/**
 * Introduzione: nel buio si accendono tre fasci di luce, azzurro, verde e arancio come nel logo. Si incrociano, il ponte
 * si disegna dal basso verso l'alto e si entra. Solo CSS (scene.css), senza aspettare il JavaScript; parte se bootScript
 * mette data-intro.
 */
export function Intro() {
  return (
    <div className="intro" aria-hidden>
      <span className="intro-fascio intro-azzurro" />
      <span className="intro-fascio intro-verde" />
      <span className="intro-fascio intro-arancio" />
      <div className="intro-logo">
        <span className="intro-riflesso" />
        {/* eslint-disable-next-line @next/next/no-img-element -- prima di tutto il resto */}
        <img src="/brand/logo-grande.webp" alt="" width={800} height={594} decoding="sync" />
        <p className="display">Bolo Sgreeners</p>
        <i />
      </div>
    </div>
  );
}
