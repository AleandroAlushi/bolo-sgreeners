"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { StaffCard } from "./player";
import { Ball } from "./scene/ball";
import { FreeThrows } from "./scene/free-throws";
import { PhotoViewer } from "./photo-viewer";

/**
 * Easter egg della pagina Staff: due tiri liberi davanti al coach. Basta sbagliarne uno e si
 * sbloccano le versioni "evil" del coach e del vice, che restano visibili (su quel telefono)
 * sotto lo staff. Il gioco si apre da solo alla prima visita, poi dal pallone in fondo alla pagina.
 */

export interface EvilCard {
  firstName: string;
  lastName: string;
  role: string;
  photoPath: string;
  url: string;
}

const SEEN_KEY = "sg-tiri-liberi-visto";
const UNLOCK_KEY = "sg-staff-evil";
const UNLOCK_EVENT = "sg-staff-evil";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* navigazione privata: vale solo per questa visita */
  }
};
const subscribeUnlock = (cb: () => void) => {
  window.addEventListener(UNLOCK_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(UNLOCK_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

export function StaffEasterEgg({ evil }: { evil: EvilCard[] }) {
  const unlocked = useSyncExternalStore(subscribeUnlock, () => read(UNLOCK_KEY) === "1", () => false);
  const [open, setOpen] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  // alla prima visita il gioco si apre da solo, dopo che la pagina si è vista
  useEffect(() => {
    if (read(SEEN_KEY)) return;
    const t = window.setTimeout(() => {
      write(SEEN_KEY, "1");
      setOpen(true);
    }, 900);
    return () => window.clearTimeout(t);
  }, []);

  const unlock = useCallback(() => {
    write(UNLOCK_KEY, "1");
    window.dispatchEvent(new Event(UNLOCK_EVENT));
  }, []);

  return (
    <>
      {unlocked && (
        <section ref={sectionRef} className="mt-8">
          <p className="eyebrow text-loss">Sbloccate ai tiri liberi</p>
          <h2 className="display mt-1 text-3xl">Versioni evil</h2>
          <PhotoViewer photos={evil.map((e) => ({ url: e.url, caption: `${e.firstName} ${e.lastName} · versione evil` }))}>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {evil.map((e, i) => (
                <div key={e.photoPath} className="rounded-2xl shadow-[0_0_28px_-6px_rgba(239,68,68,0.75)] ring-2 ring-loss/70">
                  <StaffCard firstName={e.firstName} lastName={e.lastName} role={e.role} photoPath={e.photoPath} photoIndex={i} extra={<span className="font-semibold text-loss">Versione evil</span>} />
                </div>
              ))}
            </div>
          </PhotoViewer>
        </section>
      )}
      <div className="mt-8 flex justify-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Tiri liberi davanti al coach"
          title="Tiri liberi"
          className="press grid size-14 place-items-center rounded-full"
        >
          <Ball size={44} />
        </button>
      </div>
      {open &&
        createPortal(
          <FreeThrows
            evil={evil}
            alreadyUnlocked={unlocked}
            onMiss={unlock}
            onClose={() => setOpen(false)}
            onShowEvil={() => {
              setOpen(false);
              window.setTimeout(() => sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
            }}
          />,
          document.body,
        )}
    </>
  );
}
