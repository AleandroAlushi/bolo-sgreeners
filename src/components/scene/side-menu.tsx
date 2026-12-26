"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useSignedIn } from "@/components/account/account-link";
import { ColourPicker, EffectsSwitch } from "@/components/colour-switch";
import { MenuArt, type ArtName } from "./menu-art";

/**
 * Cassetto che entra da sinistra (menu del sito e dell'admin). Si chiude toccando fuori, con Esc
 * o spingendolo via verso sinistra (segue il dito).
 */
export function Drawer({ title, children }: { title: string; children: (close: () => void) => ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, lock: false, x: 0, y: 0, dx: 0, t: 0 });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = dialog.current!;
    if (open) {
      if (!d.open) d.showModal();
      // il disegno successivo fa partire l'entrata
      const id = requestAnimationFrame(() => d.setAttribute("data-open", ""));
      return () => cancelAnimationFrame(id);
    }
    d.removeAttribute("data-open");
    if (panel.current) panel.current.style.transform = "";
    if (!d.open) return;
    const id = setTimeout(() => d.close(), 260);
    return () => clearTimeout(id);
  }, [open]);

  const down = (e: PointerEvent) => Object.assign(drag.current, { on: true, lock: false, x: e.clientX, y: e.clientY, dx: 0, t: performance.now() });
  const move = (e: PointerEvent) => {
    const g = drag.current;
    const p = panel.current;
    if (!g.on || !p) return;
    const dx = e.clientX - g.x;
    if (!g.lock) {
      if (Math.abs(e.clientY - g.y) > 10) g.on = false;
      if (dx > -8) return;
      g.lock = true;
      p.setPointerCapture(e.pointerId);
      p.style.transition = "none";
    }
    g.dx = Math.min(0, dx);
    p.style.transform = `translateX(${g.dx}px)`;
  };
  const up = () => {
    const g = drag.current;
    const p = panel.current;
    g.on = false;
    if (!g.lock || !p) return;
    p.style.transition = "";
    const speed = -g.dx / Math.max(1, performance.now() - g.t);
    if (-g.dx > p.offsetWidth * 0.4 || speed > 0.45) setOpen(false);
    else p.style.transform = "";
  };

  return (
    <>
      <button type="button" className="menu-apri press" aria-haspopup="dialog" aria-expanded={open} aria-label="Apri il menu" onClick={() => setOpen(true)}>
        <span />
        <span />
        <span />
      </button>
      <dialog
        ref={dialog}
        className="menu"
        aria-label="Menu"
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
      >
        <div
          ref={panel}
          className="menu-pannello"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClickCapture={(e) => {
            // dopo uno strappo il dito non apre anche la voce su cui si trovava
            if (drag.current.lock) {
              e.preventDefault();
              e.stopPropagation();
              drag.current.lock = false;
            }
          }}
        >
          <div className="menu-testa">
            <p className="display">{title}</p>
            <button type="button" className="menu-chiudi press" onClick={() => setOpen(false)}>
              Chiudi
            </button>
          </div>
          {children(() => setOpen(false))}
        </div>
      </dialog>
    </>
  );
}

/** Menu laterale: tutto quello che non sta nella barra in basso. */
export function SideMenu({ seasonSlug }: { seasonSlug: string | null }) {
  const signedIn = useSignedIn();
  const items: { href: string; art: ArtName; name: string; text: string }[] = [
    { href: signedIn ? "/account" : "/accedi", art: "profilo", name: signedIn ? "Il tuo profilo" : "Accedi", text: signedIn ? "Dati e preferenze" : "Entra o crea il profilo" },
    { href: "/area-squadra", art: "area", name: "Area squadra", text: "Riservata a giocatori e staff" },
    { href: seasonSlug ? `/stagioni/${seasonSlug}` : "/stagioni", art: "calendario", name: "Stagione in corso", text: "Il cammino, partita per partita" },
    { href: "/stagioni", art: "archivio", name: "Archivio stagioni", text: "Tutti gli anni, uno per uno" },
    { href: "/giocatori", art: "giocatori", name: "Sgreeners di sempre", text: "Chi ha vestito la maglia" },
    { href: "/statistiche", art: "sempre", name: "Statistiche di sempre", text: "Classifiche e record all time" },
    { href: "/feedback", art: "idee", name: "Idee e segnalazioni", text: "Scrivici cosa manca" },
  ];

  return (
    <Drawer title="Bolo Sgreeners">
      {(close) => (
        <>
          <ul>
            {items.map((it, i) => (
              <li key={it.name} style={{ ["--i" as string]: i }}>
                <Link href={it.href} onClick={close} className="press" draggable={false}>
                  <MenuArt name={it.art} />
                  <span>
                    <strong>{it.name}</strong>
                    {it.text}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <ColourPicker />
          <EffectsSwitch />
          <Link href="/privacy" className="menu-privacy" onClick={close}>
            Privacy e cookie
          </Link>
        </>
      )}
    </Drawer>
  );
}
