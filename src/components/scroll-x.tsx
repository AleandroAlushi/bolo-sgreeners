"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Contenitore che scorre di lato: finché c'è altro da vedere a destra il bordo sfuma, così si capisce che continua. */
export function ScrollX({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const check = () => el.toggleAttribute("data-continua", el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    el.addEventListener("scroll", check, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, []);
  // overscroll-x-none: su iPhone, a fine corsa, la tabella non "rimbalza" lasciando una banda vuota ai lati
  return (
    <div ref={ref} className="scorre overflow-x-auto overscroll-x-none">
      {children}
    </div>
  );
}
