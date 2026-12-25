"use client";

import { useEffect, useRef } from "react";

const W = 420;
const H = 550;

let shirt: Promise<HTMLImageElement> | null = null;
const loadShirt = () =>
  (shirt ??= new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = fail;
    img.src = "/scene/maglietta.webp";
  }));

/**
 * Stampa il nome nel cotone invece di appoggiarci sopra un testo: ogni punto dell'inchiostro si sposta
 * con le pieghe (lette dalla luce della foto), prende la loro ombra e ha i vuoti della serigrafia.
 */
function stamp(canvas: HTMLCanvasElement, img: HTMLImageElement, name: string, font: string) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(img, 0, 0, W, H);
  const ink = document.createElement("canvas");
  ink.width = W;
  ink.height = H;
  const k = ink.getContext("2d", { willReadFrequently: true })!;
  const text = name.toUpperCase().split("").join(" ");
  let size = 34;
  k.font = `500 ${size}px ${font}`;
  const wide = k.measureText(text).width;
  if (wide > 168) k.font = `500 ${(size *= 168 / wide)}px ${font}`;
  k.textAlign = "center";
  k.textBaseline = "middle";
  k.fillStyle = "#000";
  k.fillText(text, W / 2, 282);

  const [x0, y0, w, h] = [W / 2 - 100, 252, 200, 60];
  const cloth = c.getImageData(x0, y0, w, h);
  const print = k.getImageData(x0, y0, w, h);
  const at = (x: number, y: number) => (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4;
  // luce media attorno al punto: la pendenza dice dove va la piega
  const light = (x: number, y: number) => {
    let s = 0;
    for (const [dx, dy] of [
      [-6, 0],
      [6, 0],
      [0, -6],
      [0, 6],
      [0, 0],
    ])
      s += cloth.data[at(x + dx, y + dy) + 1];
    return s / 5;
  };
  const rough = (x: number, y: number) => {
    const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const out = c.createImageData(w, h);
  out.data.set(cloth.data);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const gx = (light(x + 5, y) - light(x - 5, y)) * 0.16;
      const gy = (light(x, y + 5) - light(x, y - 5)) * 0.16;
      const a = print.data[at(Math.round(x + gx), Math.round(y + gy)) + 3] / 255;
      if (!a) continue;
      const worn = 0.8 + 0.2 * rough(x >> 1, y >> 1) - (rough(x, y) > 0.955 ? 0.4 : 0);
      const q = at(x, y);
      // l'inchiostro è trasparente alla trama: la stoffa si moltiplica, non si copre
      [38, 84, 64].forEach((ch, n) => {
        const base = cloth.data[q + n];
        out.data[q + n] = base * (1 - a * worn) + ((base * ch) / 226) * a * worn;
      });
    }
  c.putImageData(out, x0, y0);
}

/** La maglietta bianca dello staff, vista davanti: logo nel tessuto (scripts/scene/maglietta.mts) e nome in piccolo. */
export function StaffShirt({ name }: { name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let gone = false;
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif";
    Promise.all([loadShirt(), document.fonts.load(`500 34px ${font}`).catch(() => [])])
      .then(([img]) => !gone && canvas.current && stamp(canvas.current, img, name, font))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [name]);
  return (
    <span className="maglia maglietta" aria-hidden>
      <canvas ref={canvas} width={W} height={H} />
    </span>
  );
}
