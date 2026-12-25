import { Ball } from "./ball";

/**
 * Introduzione: tre palloni rimbalzano sul parquet, poi appare il logo e si entra.
 * Solo CSS (scene.css), senza aspettare il JavaScript; parte se themeBootScript mette data-intro.
 */
export function Intro() {
  return (
    <div className="intro" aria-hidden>
      <div className="pavimento">
        <div />
      </div>
      <div className="intro-campo">
        <span className="intro-palla intro-uno">
          <Ball size={64} frame={9} className="rotola" />
        </span>
        <span className="intro-palla intro-due">
          <Ball size={104} className="rotola" />
        </span>
        <span className="intro-palla intro-tre">
          <Ball size={52} frame={16} className="rotola" />
        </span>
      </div>
      <div className="intro-logo">
        {/* eslint-disable-next-line @next/next/no-img-element -- prima di tutto il resto */}
        <img src="/brand/logo-160.png" alt="" width={160} height={118} decoding="sync" />
        <p className="display">Bolo Sgreeners</p>
      </div>
    </div>
  );
}
