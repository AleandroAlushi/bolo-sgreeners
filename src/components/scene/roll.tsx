"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { lessMotion } from "./use-scene";

const DIGITS = "0123456789";
const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Un numero che gira come il segnapunti di una palestra: ogni cifra scorre fino al suo valore quando
 * entra in vista, e quando cambia. Senza JavaScript (o con "riduci movimento") si vede subito il numero.
 */
export function Roll({ text }: { text: string | number }) {
  const value = String(text);
  const ref = useRef<HTMLSpanElement>(null);

  useBrowserLayout(() => {
    const el = ref.current;
    if (!el || lessMotion()) return;
    el.setAttribute("data-fermo", "");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        // un fotogramma a zero, poi le cifre partono
        requestAnimationFrame(() => requestAnimationFrame(() => el.removeAttribute("data-fermo")));
        io.disconnect();
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.removeAttribute("data-fermo");
    };
  }, []);

  return (
    <span ref={ref} className="rullo">
      <span className="sr-only">{value}</span>
      <span aria-hidden>
        {[...value].map((c, i) => {
          const d = DIGITS.indexOf(c);
          // le cifre si contano da destra: aggiungendo una cifra davanti le altre restano al loro posto
          const key = value.length - i;
          return d < 0 ? (
            <span key={`s${key}`}>{c}</span>
          ) : (
            <span key={key} className="rullo-cifra">
              <span style={{ ["--n" as string]: d, ["--i" as string]: i }}>
                {[...DIGITS].map((x) => (
                  <i key={x}>{x}</i>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
