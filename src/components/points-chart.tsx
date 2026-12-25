"use client";

import { useEffect, useRef, useState } from "react";

export interface PointsGame {
  id: string;
  points: number;
  won: boolean;
  title: string;
}

/** Punti partita per partita: il disegno prende la larghezza che c'è, scritte e linee restano della stessa misura. */
export function PointsChart({ games, label }: { games: PointsGame[]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setWidth] = useState(326);
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => el.clientWidth && setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W > 700 ? 250 : 185;
  const pad = { l: 28, r: 10, t: 14, b: 14 };
  const max = Math.max(10, ...games.map((g) => g.points));
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (games.length - 1);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const avg = games.reduce((a, g) => a + g.points, 0) / games.length;
  const path = games.map((g, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(g.points).toFixed(1)}`).join(" ");
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
        <defs>
          <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--sg-accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--sg-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, Math.round(max / 2), max].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--sg-border)" />
            <text x={pad.l - 7} y={y(v) + 5} textAnchor="end" fontSize="13" fill="var(--sg-muted)">
              {v}
            </text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={y(avg)} y2={y(avg)} stroke="var(--sg-secondary)" strokeDasharray="4 4" opacity="0.7" />
        <path d={`${path} L${x(games.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`} fill="url(#trend-fill)" />
        <path className="traccia" pathLength={1} d={path} fill="none" stroke="var(--sg-accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {games.map((g, i) => (
          <circle key={g.id} cx={x(i)} cy={y(g.points)} r="4.5" fill={g.won ? "var(--sg-win)" : "var(--sg-loss)"}>
            <title>{g.title}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
