"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ball, ballFrame } from "./ball";
import type { SceneGame } from "./games";
import { lessMotion } from "./use-scene";

const W = 104;
const H = 236;
const GROUND = 206;
const R = 21;

/**
 * La stagione a rimbalzi: ogni partita è un rimbalzo, alto quanto lo scarto. Il pallone resta al
 * centro e rimbalza davvero mentre si scorre; all'apertura corre dalla prima all'ultima giocata.
 */
export function BounceCalendar({ games }: { games: SceneGame[] }) {
  const road = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  const lastPlayed = Math.max(0, games.findLastIndex((g) => g.own !== null));
  const [here, setHere] = useState(lastPlayed);

  const arcs = useMemo(
    () =>
      games.map((g, i) => {
        const diff = g.own !== null ? g.own - (g.opp ?? 0) : null;
        const h = diff === null ? 42 : diff > 0 ? 52 + Math.min(54, diff) * 2 : 30;
        const x0 = (i - 0.5) * W;
        return { diff, h, d: `M${x0} ${GROUND - R}Q${x0 + W / 2} ${GROUND - R - 2 * h} ${x0 + W} ${GROUND - R}` };
      }),
    [games],
  );

  useEffect(() => {
    const el = road.current!;
    // muro e parquet sono quelli della stanza (room.tsx): scorrono insieme alla strada
    const room = [...document.querySelectorAll<HTMLElement>(".stanza > .muro, .stanza > .pavimento > div")];
    const place = () => {
      const x = el.scrollLeft / W; // 0 = prima partita al centro
      const seg = Math.min(games.length - 1, Math.max(0, Math.ceil(x)));
      const u = x <= 0 ? 1 : x - (seg - 1);
      const y = 4 * arcs[seg].h * u * (1 - u);
      const up = Math.max(0, y);
      if (ball.current) {
        ball.current.style.transform = `translateY(${(GROUND - 2 * R - up).toFixed(1)}px)`;
        (ball.current.firstElementChild as HTMLElement).style.setProperty("--f", String(ballFrame(x * 300)));
      }
      if (shade.current) {
        shade.current.style.transform = `scale(${(1 - Math.min(0.55, up / 260)).toFixed(3)})`;
        shade.current.style.opacity = (0.75 - Math.min(0.5, up / 200)).toFixed(2);
      }
      for (const r of room) r.style.backgroundPositionX = `${-el.scrollLeft.toFixed(1)}px`;
      setHere(Math.min(games.length - 1, Math.max(0, Math.round(x))));
    };
    el.addEventListener("scroll", place, { passive: true });
    const target = lastPlayed * W;
    let raf = 0;
    const stop = () => {
      cancelAnimationFrame(raf);
      el.classList.add("rimbalzi-scatto");
    };
    if (lessMotion() || lastPlayed === 0) {
      el.scrollLeft = target;
      stop();
    } else {
      const dur = Math.min(2600, 500 + lastPlayed * 230);
      let t0 = 0;
      const run = (now: number) => {
        t0 ||= now;
        const u = Math.min(1, (now - t0) / dur);
        el.scrollLeft = target * (1 - Math.pow(1 - u, 1.7));
        if (u < 1) raf = requestAnimationFrame(run);
        else stop();
      };
      raf = requestAnimationFrame(run);
    }
    place();
    el.addEventListener("pointerdown", stop);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", place);
      for (const r of room) r.style.backgroundPositionX = "";
      el.removeEventListener("pointerdown", stop);
    };
  }, [arcs, games.length, lastPlayed]);

  const g = games[here];
  const done = g.own !== null;
  return (
    <section className="scena rimbalzi" aria-label="La stagione a rimbalzi">
      <Link href={`/partite/${g.id}`} className="rimbalzi-ora press">
        <strong className="display">{g.opponent}</strong>
        <span className="display tabular-nums">{done ? `${g.own}–${g.opp}` : (g.time ?? "")}</span>
        <small>
          {g.date}
          {g.home ? ", in casa" : ", in trasferta"}
        </small>
      </Link>
      <div className="rimbalzi-campo">
        <div ref={road} className="strada" tabIndex={0} role="group" aria-label="Scorri le partite">
          <div className="rimbalzi-pista" style={{ width: games.length * W }}>
            <svg width={games.length * W} height={H} aria-hidden>
              {arcs.map((a, i) => (
                <g key={games[i].id} className={a.diff === null ? "arco arco-futuro" : a.diff < 0 ? "arco arco-perso" : "arco"}>
                  <path d={a.d} />
                  {a.diff !== null && (
                    <text x={i * W} y={GROUND - R - a.h - 9} textAnchor="middle">
                      {a.diff > 0 ? `+${a.diff}` : a.diff}
                    </text>
                  )}
                </g>
              ))}
            </svg>
            <ol>
              {games.map((x, i) => (
                <li key={x.id} style={{ width: W }} aria-current={i === here ? "true" : undefined}>
                  <Link href={`/partite/${x.id}`} aria-label={`${x.opponent}, ${x.date}`}>
                    {x.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- logo dal bucket media di Supabase
                      <img src={x.logo} alt="" loading="lazy" width={44} height={44} />
                    ) : (
                      <span className="display">{x.opponent.slice(0, 2)}</span>
                    )}
                    {x.day}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <span ref={shade} className="rimbalzi-ombra ombra" style={{ top: GROUND - 7 }} />
        <span ref={ball} className="rimbalzi-palla">
          <Ball size={R * 2} />
        </span>
      </div>
      <p className="scena-nota">Più alto il rimbalzo, più largo lo scarto.</p>
    </section>
  );
}
