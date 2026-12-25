"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ScoreFlow } from "@/lib/live/flow";
import { Ball, ballFrame } from "./ball";
import { Roll } from "./roll";
import { lessMotion } from "./use-scene";

interface Side {
  name: string;
  own: boolean;
  badge: ReactNode;
  score: number | null;
}

/**
 * Il tabellone della partita, appeso al muro del palazzetto, e il pallone sul parquet: rimbalza
 * verso la squadra che segna. Dove c'è l'andamento, "Rivivi la partita" rifà tutti i canestri.
 */
export function Scoreboard({ left, right, flow, middle, info }: { left: Side; right: Side; flow: ScoreFlow | null; middle: ReactNode; info: ReactNode }) {
  const floor = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLSpanElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  const kick = useRef<(side: number, high: number) => void>(() => {});
  const replay = useRef({ raf: 0, timer: 0 });
  const [live, setLive] = useState<{ l: number; r: number; label: string } | null>(null);
  const winner = left.score === null || right.score === null ? 0 : Math.sign(right.score - left.score);

  useEffect(() => {
    // x in frazioni di mezza larghezza (-1 a sinistra, 1 a destra), y in pixel sopra il parquet
    const s = { x: 0, to: 0, y: 150, vy: 0, deg: 0, raf: 0, before: 0 };
    const draw = () => {
      const half = (floor.current?.clientWidth ?? 360) / 2 - 30;
      if (ball.current) {
        ball.current.style.transform = `translate(${(s.x * half).toFixed(1)}px, ${(-s.y).toFixed(1)}px)`;
        (ball.current.firstElementChild as HTMLElement).style.setProperty("--f", String(ballFrame(s.deg)));
      }
      if (shade.current) {
        shade.current.style.transform = `translateX(${(s.x * half).toFixed(1)}px) scale(${(1 - Math.min(0.5, s.y / 260)).toFixed(3)})`;
        shade.current.style.opacity = (0.8 - Math.min(0.5, s.y / 240)).toFixed(2);
      }
    };
    if (lessMotion()) {
      s.y = 0;
      s.x = winner * 0.42;
      draw();
      return;
    }
    const tick = (now: number) => {
      const dt = Math.min(0.032, s.before ? (now - s.before) / 1000 : 0.016);
      s.before = now;
      s.vy -= 1500 * dt;
      s.y += s.vy * dt;
      if (s.y <= 0) {
        s.y = 0;
        s.vy = s.vy < -110 ? -s.vy * 0.62 : 0;
      }
      const dx = (s.to - s.x) * Math.min(1, dt * 3.4);
      s.x += dx;
      s.deg += dx * 420;
      draw();
      const still = s.y === 0 && s.vy === 0 && Math.abs(s.to - s.x) < 0.004;
      s.raf = still ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (s.raf) return;
      s.before = 0;
      s.raf = requestAnimationFrame(tick);
    };
    kick.current = (side, high) => {
      s.to = side;
      s.vy = Math.max(s.vy, high);
      wake();
    };
    draw();
    const t = setTimeout(() => {
      s.to = winner * 0.42;
      wake();
    }, 280);
    const r = replay.current;
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(s.raf);
      cancelAnimationFrame(r.raf);
      clearTimeout(r.timer);
    };
  }, [winner]);

  const relive = () => {
    if (!flow) return;
    cancelAnimationFrame(replay.current.raf);
    clearTimeout(replay.current.timer);
    if (live) {
      setLive(null);
      kick.current(winner * 0.42, 260);
      return;
    }
    const ends = [...flow.periodEnds.map((p) => p.x), flow.maxX];
    const labels = [...flow.periodEnds.map((p) => p.label), flow.lastLabel];
    const dur = 11000;
    let t0 = 0;
    let shown = -2;
    let own = 0;
    const step = (now: number) => {
      t0 ||= now;
      const x = Math.min(1, (now - t0) / dur) * flow.maxX;
      let i = shown < 0 ? -1 : shown;
      while (i + 1 < flow.points.length && flow.points[i + 1].x <= x) i++;
      if (i !== shown) {
        shown = i;
        const p = i < 0 ? { own: 0, opp: 0 } : flow.points[i];
        const q = ends.findIndex((e) => x <= e);
        setLive({ l: left.own ? p.own : p.opp, r: left.own ? p.opp : p.own, label: labels[q < 0 ? labels.length - 1 : q] });
        // il pallone va dalla parte di chi ha segnato
        const ours = p.own > own;
        own = p.own;
        kick.current(i < 0 ? 0 : ours === left.own ? -0.42 : 0.42, 420);
      }
      if (now - t0 < dur) replay.current.raf = requestAnimationFrame(step);
      else replay.current.timer = window.setTimeout(() => setLive(null), 1200);
    };
    replay.current.raf = requestAnimationFrame(step);
  };

  const played = left.score !== null && right.score !== null;
  const l = live ? live.l : left.score;
  const r = live ? live.r : right.score;
  return (
    <section className="scena partita" aria-label="Il tabellone">
      <div className="tabellone">
        <div className="tabellone-info">{live ? <span className="display">{live.label}</span> : info}</div>
        <div className="tabellone-lato" data-perde={played && (l ?? 0) < (r ?? 0) ? "" : undefined}>
          {left.badge}
          <span>{left.name}</span>
          {played && (
            <strong className="display">
              <Roll text={l ?? 0} />
            </strong>
          )}
        </div>
        <div className="tabellone-lato" data-perde={played && (r ?? 0) < (l ?? 0) ? "" : undefined}>
          {right.badge}
          <span>{right.name}</span>
          {played && (
            <strong className="display">
              <Roll text={r ?? 0} />
            </strong>
          )}
        </div>
        {!played && <p className="tabellone-attesa display">{middle}</p>}
      </div>
      <div ref={floor} className="partita-parquet" aria-hidden>
        <span ref={shade} className="ombra" />
        <span ref={ball}>
          <Ball size={46} />
        </span>
      </div>
      {flow && played && (
        <button type="button" className="bottone press" onClick={relive}>
          {live ? "Torna al finale" : "Rivivi la partita"}
        </button>
      )}
    </section>
  );
}
