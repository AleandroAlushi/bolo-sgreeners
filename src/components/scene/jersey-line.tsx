"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Jersey } from "./jersey";
import { StaffShirt } from "./staff-shirt";
import { lessMotion } from "./use-scene";

export interface HungJersey {
  id: string;
  href: string;
  name: string;
  number?: string;
  /** maglietta dello staff: il ruolo, per chi usa il lettore di schermo */
  staff?: string;
}

const W = 138;
const SPAN = 4;
const DIP = 26;

/** Lo spogliatoio: le maglie appese in fila. Scorrendo dondolano, ognuna con il suo peso; un tocco apre il profilo. */
export function JerseyLine({ jerseys }: { jerseys: HungJersey[] }) {
  const road = useRef<HTMLDivElement>(null);
  const width = jerseys.length * W + 48;
  const yAt = (x: number) => {
    const u = (x % (W * SPAN)) / (W * SPAN);
    return 14 + 4 * DIP * u * (1 - u);
  };

  useEffect(() => {
    const el = road.current!;
    if (lessMotion()) return;
    const items = [...el.querySelectorAll<HTMLElement>("[data-maglia]")].map((node, i) => ({ node, a: 0, v: (i % 2 ? 70 : 115) * (1 - i * 0.04), k: 42 + ((i * 7) % 5) * 4 }));
    let raf = 0;
    let left = el.scrollLeft;
    let before = 0;
    let quiet = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.032, before ? (now - before) / 1000 : 0.016);
      before = now;
      const dx = el.scrollLeft - left;
      left = el.scrollLeft;
      let moving = Math.abs(dx) > 0;
      for (const j of items) {
        j.v += dx * 5 + (-j.k * j.a - 2 * j.v) * dt;
        j.a = Math.max(-30, Math.min(30, j.a + j.v * dt));
        if (Math.abs(j.a) > 0.15 || Math.abs(j.v) > 1.5) moving = true;
        j.node.style.transform = `rotate(${j.a.toFixed(2)}deg)`;
      }
      quiet = moving ? 0 : quiet + 1;
      raf = quiet > 12 ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (raf) return;
      before = 0;
      quiet = 0;
      raf = requestAnimationFrame(tick);
    };
    // un soffio d'aria quando lo spogliatoio entra in vista
    const io = new IntersectionObserver(([e]) => e.isIntersecting && wake(), { threshold: 0.3 });
    io.observe(el);
    el.addEventListener("scroll", wake, { passive: true });
    return () => {
      io.disconnect();
      el.removeEventListener("scroll", wake);
      cancelAnimationFrame(raf);
    };
  }, [jerseys]);

  let d = "";
  for (let x = 0; x <= width; x += 14) d += `${x ? "L" : "M"}${x} ${yAt(x).toFixed(1)}`;
  return (
    <div className="scena filo">
      <div ref={road} className="strada" tabIndex={0} role="group" aria-label="Le maglie: scorri e tocca per aprire il profilo">
        <div className="filo-pista" style={{ width }}>
          <svg width={width} height={250} aria-hidden>
            <path className="filo-ombra" d={d} />
            <path className="filo-cavo" d={d} />
            <path className="filo-luce" d={d} />
          </svg>
          <ul>
            {jerseys.map((j, i) => (
              <li key={j.id} data-staff={j.staff ? "" : undefined} style={{ left: 24 + i * W, top: yAt(24 + i * W + W / 2) - 6 }}>
                <Link href={j.href} aria-label={`${j.number ?? j.staff}, ${j.name}`} draggable={false}>
                  <span data-maglia>
                    <i className={j.staff ? "maglia-ombra maglietta-ombra" : "maglia-ombra"} />
                    {j.staff ? <StaffShirt name={j.name} /> : <Jersey number={j.number} name={j.name} />}
                    <i className="molletta" />
                    <i className="molletta" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
