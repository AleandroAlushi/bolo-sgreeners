"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { dropBrick, type BrickGame, type BrickPhase, type Face } from "./brick-game";
import { lessMotion } from "./use-scene";

const DIR = "/scene/mattone/";
const FACES: Face[] = ["testa", "botta", "urlo", "sillaba"];

/**
 * La caricatura di Alu aperta in grande, con un mattone appeso sopra la testa: si taglia la corda, gli cade addosso e lui
 * dice "Governo ladro!". Sorpresa: sul sito non è spiegata da nessuna parte. Sta dentro PhotoViewer, al posto della foto.
 */
export function BrickDrop({ caption }: { caption: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const bump = useRef<HTMLImageElement>(null);
  const game = useRef<BrickGame>(null);
  const [phase, setPhase] = useState<BrickPhase>("su");
  const [face, setFace] = useState<Face>("testa");
  const [shout, setShout] = useState(false);

  useEffect(() => {
    const g = dropBrick({
      canvas: canvas.current!,
      frame: frame.current!,
      head: head.current!,
      bump: bump.current!,
      calm: lessMotion(),
      onPhase: setPhase,
      onFace: (f) => {
        setFace(f);
        if (f === "testa") setShout(false);
      },
      onShout: () => setShout(true),
    });
    game.current = g;
    const resize = () => g.resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      g.destroy();
    };
  }, []);

  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const over = phase === "mancato" || (phase === "colpito" && shout);
  return (
    <div
      className="mattone-palco"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        if ((e.target as Element).closest("button")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        game.current?.down(...at(e));
      }}
      onPointerMove={(e) => game.current?.move(...at(e))}
      onPointerUp={() => game.current?.up()}
      onPointerCancel={() => game.current?.up()}
    >
      <div className="mattone-posto">
        <div ref={frame} className="mattone-quadro">
          {/* eslint-disable-next-line @next/next/no-img-element -- strati della caricatura, già ridotti */}
          <img src={`${DIR}corpo.webp`} alt={caption} width={900} height={1125} draggable={false} />
          <div ref={head} className="mattone-testa" data-viso={face} aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={bump} src={`${DIR}bernoccolo.webp`} alt="" className="mattone-bernoccolo" draggable={false} />
            {FACES.map((f) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f} src={`${DIR}${f}.webp`} alt="" data-e={f} decoding="sync" draggable={false} />
            ))}
          </div>
        </div>
        <div className="mattone-fumetto" data-detto={shout ? "" : undefined} role="status">
          <svg viewBox="0 0 300 196" aria-hidden>
            <defs>
              <linearGradient id="fumetto-vetro" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#1c5a43" />
                <stop offset="0.42" stopColor="#0b2a1f" />
                <stop offset="1" stopColor="#0d3a2a" />
              </linearGradient>
              <linearGradient id="fumetto-orlo">
                <stop offset="0" stopColor="#6fcdf5" />
                <stop offset="0.45" stopColor="#7ee08a" />
                <stop offset="0.72" stopColor="#d8dc55" />
                <stop offset="1" stopColor="#f3964a" />
              </linearGradient>
            </defs>
            <path d="M25 5H290q7 0 6 7L281 143q-1 8-9 8H203L169 192l-7-41H12q-8 0-7-8L17 12q1-7 8-7Z" fill="url(#fumetto-vetro)" stroke="url(#fumetto-orlo)" strokeWidth="4" strokeLinejoin="round" />
            <path d="M28 11H284" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
            <path d="M190 9H238L206 147H158ZM250 9H262L230 147H218Z" fill="#fff" fillOpacity="0.06" />
          </svg>
          {shout && (
            <p className="display">
              Governo
              <b>ladro!</b>
            </p>
          )}
        </div>
      </div>
      <canvas ref={canvas} aria-hidden />
      <div className="mattone-sotto">
        <button type="button" className="bottone press" disabled={phase === "cade" || (phase === "colpito" && !shout)} onClick={() => (over ? game.current?.again() : game.current?.cut())}>
          {over ? "Un altro mattone" : "Taglia la corda"}
        </button>
        <p>{caption}</p>
      </div>
    </div>
  );
}
