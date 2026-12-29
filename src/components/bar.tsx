"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Ball } from "./scene/ball";

export interface BarItem {
  href: string;
  label: string;
  icon: ReactNode;
  className?: string;
}

/** dopo quanti pixel il dito sta scorrendo e non toccando */
const SLOP = 8;
/** di quanto si può uscire dalla barra, in alto o in basso, prima che la scelta si annulli */
const OUT = 24;

/**
 * Barra in basso del telefono (sito e admin): un'isola di vetro staccata dal fondo, con la pagina che continua dietro. Il
 * dito ci scorre sopra: la sezione sotto si accende e si apre alzandolo. Scendendo nella pagina la barra si fa piccola,
 * risalendo o toccandola torna grande, in un movimento solo.
 * `--p` è il punto acceso in numero di sezioni (0 = la prima, anche a metà fra due): da lì il CSS ricava lente e pallone.
 */
export function Bar({ name, items, active, path, ball = false }: { name: string; items: BarItem[]; /** sezione aperta, -1 nessuna */ active: number; path: string; /** il pallone rotola sull'orlo fino alla sezione accesa */ ball?: boolean }) {
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const glass = useRef<HTMLLIElement>(null);
  /** il dito sulla barra; `i` è la sezione accesa sotto di lui (-1 = ci ha ripensato), ed è quella che si apre alzandolo */
  const touch = useRef({ id: -1, x: 0, y: 0, moved: false, i: -1, done: 0 });
  /** sezione sotto il dito */
  const [held, setHeld] = useState<number | null>(null);
  /** sezione appena scelta: si accende subito, senza aspettare la pagina */
  const [goal, setGoal] = useState<{ i: number; path: string } | null>(null);
  if (goal && goal.path !== path) setGoal(null);
  const chosen = goal?.i ?? active;
  const lit = held ?? chosen;

  useEffect(() => {
    let last = window.scrollY;
    let run = 0;
    const onScroll = () => {
      // su iPhone la pagina rimbalza oltre i due capi: non è uno scorrimento
      const y = Math.min(Math.max(0, window.scrollY), document.documentElement.scrollHeight - window.innerHeight);
      const d = y - last;
      last = y;
      run = Math.sign(d) === Math.sign(run) ? run + d : d;
      if (y < 60 || run < -24) nav.current?.removeAttribute("data-piccola");
      else if (run > 48 && !nav.current?.querySelector(":focus-visible")) nav.current?.setAttribute("data-piccola", "");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /** dove cade il dito, in numero di sezioni; `box` è la barra intera o, appena tocca, il vetro com'è in quel momento */
  const at = (x: number, box: Element | null = list.current) => {
    const r = box!.getBoundingClientRect();
    return Math.min(items.length - 1, Math.max(0, ((x - r.left) / r.width) * items.length - 0.5));
  };
  const follow = (p: number | null) => {
    const i = p === null ? -1 : Math.round(p);
    touch.current.i = i;
    if (p === null) nav.current?.style.removeProperty("--dito");
    else nav.current?.style.setProperty("--dito", p.toFixed(3));
    setHeld(p === null ? null : i);
  };
  const release = () => {
    follow(null);
    nav.current?.removeAttribute("data-scorre");
    touch.current.id = -1;
  };

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || touch.current.id !== -1) return;
    touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, i: -1, done: 0 };
    list.current?.setPointerCapture(e.pointerId);
    follow(Math.round(at(e.clientX, glass.current)));
    // da piccola si apre qui e resta aperta: se aspettasse la pagina nuova si allargherebbe due volte
    nav.current?.removeAttribute("data-piccola");
  };
  const move = (e: PointerEvent) => {
    const t = touch.current;
    if (t.id !== e.pointerId) return;
    const [dx, dy] = [Math.abs(e.clientX - t.x), Math.abs(e.clientY - t.y)];
    const r = list.current!.getBoundingClientRect();
    // portando il dito lontano ci si ripensa: torna accesa la sezione aperta. Rientrando si riprende
    const out = (dy > OUT && dy > dx) || e.clientY < r.top - OUT || e.clientY > r.bottom + OUT;
    if (out) {
      t.moved = true;
      nav.current?.removeAttribute("data-scorre");
      if (t.i !== -1) follow(null);
      return;
    }
    if (!t.moved && dx < SLOP) return;
    t.moved = true;
    nav.current?.setAttribute("data-scorre", "");
    follow(at(e.clientX));
  };
  const up = (e: PointerEvent) => {
    const t = touch.current;
    if (t.id !== e.pointerId) return;
    const link = t.i === -1 ? null : list.current!.querySelectorAll("a")[t.i];
    t.done = e.timeStamp;
    release();
    link?.click();
  };
  const lost = (e: PointerEvent) => {
    if (touch.current.id === e.pointerId) release();
  };
  // il clic del browser arriva dopo che il dito ha già scelto: vale solo quello della tastiera o di chi apre in un'altra scheda
  const filter = (e: MouseEvent) => {
    if (!e.nativeEvent.isTrusted || !touch.current.done || e.timeStamp - touch.current.done > 700) return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <nav
      ref={nav}
      aria-label={name}
      className="barra md:hidden"
      data-tocco={held !== null ? "" : undefined}
      style={{ ["--posto" as string]: chosen, ["--n" as string]: items.length } as CSSProperties}
      onFocus={() => nav.current?.removeAttribute("data-piccola")}
    >
      <ul ref={list} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={lost} onLostPointerCapture={lost} onClickCapture={filter} onContextMenu={(e) => touch.current.id !== -1 && e.preventDefault()}>
        <li ref={glass} aria-hidden className="barra-fondo">
          {lit >= 0 && (
            <span className="barra-luce">
              <span key={lit} />
            </span>
          )}
          {ball && lit >= 0 && (
            <span className="barra-palla">
              <Ball size={14} />
            </span>
          )}
        </li>
        {items.map((it, i) => (
          <li key={it.href + it.label} style={{ ["--i" as string]: i } as CSSProperties}>
            <Link
              href={it.href}
              draggable={false}
              className={it.className}
              aria-current={i === active ? "page" : undefined}
              data-accesa={i === lit ? "" : undefined}
              data-verso={active < 0 || i === active ? undefined : i > active ? "avanti" : "indietro"}
              onClick={() => setGoal({ i, path })}
            >
              {it.icon}
              <span className="barra-nome display">{it.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
