"use client";

import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "./ui";

/** Due icone nello stesso posto: una sfuma e rimpicciolisce mentre arriva l'altra. */
export function SwapIcon({ on, off, children }: { /** quale si vede: false = `off`, true = `children` */ on: boolean; off: ReactNode; children: ReactNode }) {
  return (
    <span className="scambio" data-on={on ? "" : undefined} aria-hidden>
      <span>{off}</span>
      <span>{children}</span>
    </span>
  );
}

/** La spunta che si disegna. */
const Check = ({ size = 18 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className="spunta">
    <path d="m5 12.5 4.6 4.6L19 7.6" pathLength={1} />
  </svg>
);

/** true per un paio di secondi dopo che qualcosa è riuscito: `show()` lo accende. */
export function useDone(ms = 1900) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = useCallback(() => {
    clearTimeout(timer.current);
    setDone(true);
    timer.current = setTimeout(() => setDone(false), ms);
  }, [ms]);
  return [done, show] as const;
}

/**
 * Un pulsante che conferma: quando `done` è vero la scritta cambia, la spunta si disegna e il pulsante pulsa una volta.
 * Largo quanto la scritta più lunga, così non si sposta niente. Solo per azioni di ogni tanto (copiare, salvare, attivare):
 * quello che si tocca di continuo non deve fare scena.
 */
export function DoneButton({ done, doneLabel, icon, children, quiet, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { done: boolean; doneLabel: string; icon?: ReactNode; /** l'esito è già scritto accanto, il lettore di schermo non lo ripete */ quiet?: boolean }) {
  return (
    <button type="button" {...props} className={cx("conferma", className)} data-fatto={done ? "" : undefined}>
      {icon && (
        <SwapIcon on={done} off={icon}>
          <Check />
        </SwapIcon>
      )}
      <span className="conferma-testi">
        <span aria-hidden={done || undefined}>{children}</span>
        <span aria-hidden={!done || undefined}>
          {!icon && <Check />}
          {doneLabel}
        </span>
      </span>
      {!quiet && (
        <span className="sr-only" role="status">
          {done ? doneLabel : ""}
        </span>
      )}
    </button>
  );
}
