"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { hangShirts, type Line } from "./cloth-line";
import { Jersey } from "./jersey";
import { lightEffects } from "./pace";
import { useRevive } from "./use-revive";
import { lessMotion } from "./use-scene";

/**
 * Davanti il giocatore, dietro la sua maglia. Si gira trascinando: segue il dito uno a uno e al
 * rilascio una molla finisce il giro con la velocità del dito. C'è anche il pulsante.
 */
export function JerseyFlip({ front, surname, number, since }: { front: ReactNode; surname: string; number: string | null; since: string | null }) {
  const card = useRef<HTMLDivElement>(null);
  const s = useRef({ a: 0, to: 0, start: 0, v: 0, x: 0, t: 0, down: false, moved: false, raf: 0 });
  const [back, setBack] = useState(false);
  const [hung, setHung] = useState(false);
  const shirt = useRef<HTMLSpanElement>(null);
  const line = useRef<Line | null>(null);
  const { life, watch } = useRevive();

  // la maglia in stoffa vera si appende la prima volta che si gira il quadro
  useEffect(() => {
    const host = shirt.current;
    if (!hung || !host) return;
    const c = document.createElement("canvas");
    host.append(c);
    watch(c);
    const w = host.clientWidth;
    try {
      line.current = hangShirts(c, [{ x: w / 2, print: { kind: "canotta", name: surname, number } }], {
        unit: 86,
        rope: (x) => 20 + 16 * (x / w) * (1 - x / w),
        span: [-20, w + 20],
        hooks: [],
        calm: lessMotion() || lightEffects(),
      });
    } catch (e) {
      console.warn("Maglia 3D non disponibile", e);
    }
    if (line.current) host.dataset.tela = "";
    return () => {
      delete host.dataset.tela;
      line.current?.destroy();
      line.current = null;
      c.remove();
    };
  }, [hung, surname, number, life, watch]);

  const draw = () => {
    if (card.current) card.current.style.transform = `rotateY(${s.current.a}deg)`;
  };
  const settle = () => {
    const q = s.current;
    cancelAnimationFrame(q.raf);
    if (lessMotion()) {
      q.a = q.to;
      draw();
      return;
    }
    let before = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - before) / 1000);
      before = now;
      q.v += (-150 * (q.a - q.to) - 17 * q.v) * dt;
      q.a += q.v * dt;
      // girando il quadro la maglia resta indietro
      line.current?.sway(Math.max(-0.02, Math.min(0.02, q.v * 0.00006)));
      if (Math.abs(q.a - q.to) < 0.1 && Math.abs(q.v) < 1) q.a = q.to;
      draw();
      if (q.a !== q.to) q.raf = requestAnimationFrame(step);
    };
    q.raf = requestAnimationFrame(step);
  };
  useEffect(() => {
    const q = s.current;
    const el = card.current;
    return () => {
      cancelAnimationFrame(q.raf);
      // chi se ne va mentre gira, al ritorno lo trova dritto e non di taglio
      Object.assign(q, { a: q.to, v: 0, down: false, moved: false });
      if (el) el.style.transform = `rotateY(${q.to}deg)`;
    };
  }, []);

  const turnTo = (deg: number) => {
    s.current.to = deg;
    setHung(true);
    setBack(Math.abs(Math.round(deg / 180)) % 2 === 1);
    settle();
  };
  const down = (e: PointerEvent) => {
    const q = s.current;
    Object.assign(q, { down: true, moved: false, start: q.to, x: e.clientX, t: performance.now(), v: 0 });
  };
  const move = (e: PointerEvent) => {
    const q = s.current;
    if (!q.down) return;
    const dx = e.clientX - q.x;
    if (!q.moved) {
      if (Math.abs(dx) < 6) return;
      q.moved = true;
      setHung(true);
      cancelAnimationFrame(q.raf);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const now = performance.now();
    const by = dx * 0.62;
    q.a += by;
    q.v = by / Math.max(0.008, (now - q.t) / 1000);
    q.x = e.clientX;
    q.t = now;
    draw();
  };
  const up = () => {
    const q = s.current;
    if (!q.down) return;
    q.down = false;
    if (!q.moved) return;
    q.v = Math.max(-900, Math.min(900, q.v));
    const end = Math.round((q.a + q.v * 0.18) / 180) * 180;
    turnTo(Math.max(q.start - 180, Math.min(q.start + 180, end)));
  };
  return (
    <section className="scena gira" aria-label="La sua maglia">
      <div
        className="gira-scena"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(e) => {
          if (!s.current.moved) return;
          e.preventDefault();
          e.stopPropagation();
          s.current.moved = false;
        }}
      >
        <div className="gira-carta" ref={card}>
          <div className="gira-davanti" inert={back}>
            {front}
          </div>
          <div className="gira-dietro" aria-hidden={!back}>
            <span ref={shirt} className="gira-maglia" onPointerMove={(e) => line.current?.touch(e.clientX, e.clientY)}>
              {/* si vede solo dove il 3D non c'è */}
              <Jersey number={number} name={surname} />
            </span>
            {since && <p>{since}</p>}
          </div>
        </div>
      </div>
      <button type="button" className="bottone press" onClick={() => turnTo(s.current.to + (back ? -180 : 180))}>
        {back ? "Torna al giocatore" : "Gira la maglia"}
      </button>
    </section>
  );
}
