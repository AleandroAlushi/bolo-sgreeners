"use client";

import { useEffect, useRef, useState } from "react";
import type { ScoreFlow } from "@/lib/live/flow";
import { Banner, type BannerControl, type BannerSide, type Helper } from "./banner";
import { daysWords, useDaysTo } from "./countdown";

/**
 * Il banner della partita appeso al muro, e il pallone sul parquet: si può scagliare contro il telo, e
 * rimbalza verso la squadra che segna. Dove c'è l'andamento, "Rivivi la partita" rifà tutti i canestri.
 */
export function Scoreboard({ left, right, flow, date, note, helpers }: { left: BannerSide; right: BannerSide; flow: ScoreFlow | null; date: string | null; note: string; helpers: Helper[] }) {
  const days = useDaysTo(date);
  const game = useRef<BannerControl | null>(null);
  const replay = useRef({ raf: 0, timer: 0 });
  const [live, setLive] = useState<{ l: number; r: number; label: string } | null>(null);
  const winner = left.score === null || right.score === null ? 0 : Math.sign(right.score - left.score);

  useEffect(() => {
    const r = replay.current;
    return () => {
      cancelAnimationFrame(r.raf);
      clearTimeout(r.timer);
      // Next tiene in memoria la pagina: al ritorno ci deve essere il finale
      setLive(null);
    };
  }, []);

  const relive = () => {
    if (!flow) return;
    cancelAnimationFrame(replay.current.raf);
    clearTimeout(replay.current.timer);
    if (live) {
      setLive(null);
      game.current?.kick(winner * 0.42, 260);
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
        game.current?.kick(i < 0 ? 0 : ours === left.own ? -0.42 : 0.42, 420);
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
    <section className="scena partita" aria-label="Il banner della partita">
      <Banner left={{ ...left, score: l }} right={{ ...right, score: r }} note={live ? live.label : note} middle={played ? [] : date ? daysWords(days) : ["da", "fissare"]} home={winner * 0.42} helpers={helpers} control={game}>
        <p>{note}</p>
        <p>
          {left.name}
          {played && <strong className="display">{l}</strong>}
        </p>
        <p>
          {right.name}
          {played && <strong className="display">{r}</strong>}
        </p>
        {!played && <p className="display">{date ? daysWords(days).join(" ") : "da fissare"}</p>}
      </Banner>
      {flow && played && (
        <button type="button" className="bottone press" onClick={relive}>
          {live ? "Torna al finale" : "Rivivi la partita"}
        </button>
      )}
    </section>
  );
}
