"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { WHATS_NEW } from "@/lib/whats-new";
import { useDialogFocus } from "./use-dialog-focus";

const KEY = "sg-novita-vista";

/**
 * Finestra "Novità": alla prima apertura del sito dopo un aggiornamento mostra cosa è cambiato,
 * una volta sola per telefono (localStorage). Non compare nella schermata delle statistiche live.
 */
export function WhatsNew({ seasonSlug }: { seasonSlug: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const dialog = useDialogFocus<HTMLDivElement>(open);

  useEffect(() => {
    if (pathname.startsWith("/area-squadra/live")) return;
    try {
      if (localStorage.getItem(KEY) === WHATS_NEW.id) return;
    } catch {
      return; // senza memoria del browser meglio non mostrarla a ogni pagina
    }
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, [pathname]);

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(KEY, WHATS_NEW.id);
    } catch {
      /* niente: la finestra si richiude comunque */
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/70 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center" onClick={close}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="novita-titolo"
        onClick={(e) => e.stopPropagation()}
        className="card relative max-h-[85dvh] w-full max-w-md overflow-y-auto p-5 shadow-2xl shadow-black/50 [animation:novita-in_.35s_ease-out]"
      >
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 rounded-t-[inherit] bg-[image:var(--sg-neon-line)]" />
        <p className="eyebrow text-secondary">Aggiornamento · {WHATS_NEW.date}</p>
        <h2 id="novita-titolo" className="display mt-1 text-4xl leading-none">
          Novità sul sito
        </h2>
        <ul className="mt-4 space-y-3.5">
          {WHATS_NEW.items.map((item) => {
            const href = item.section && seasonSlug ? `/stagioni/${seasonSlug}/${item.section}` : null;
            const body = (
              <>
                <span aria-hidden className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-lg">
                  {item.emoji}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-tight">{item.title}</span>
                  <span className="mt-0.5 block text-sm text-muted">{item.text}</span>
                </span>
              </>
            );
            return (
              <li key={item.title}>
                {item.href ? (
                  // pagina statica fuori dal sito Next (es. il gioco): link normale
                  <a href={item.href} onClick={close} className="-m-1.5 flex gap-3 rounded-xl p-1.5 transition-colors hover:bg-surface-2">
                    {body}
                  </a>
                ) : href ? (
                  <Link href={href} onClick={close} className="-m-1.5 flex gap-3 rounded-xl p-1.5 transition-colors hover:bg-surface-2">
                    {body}
                  </Link>
                ) : (
                  <div className="flex gap-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={close}
          className="press mt-5 w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-ink hover:opacity-90"
        >
          Ok, fammi vedere!
        </button>
      </div>
    </div>,
    document.body,
  );
}
