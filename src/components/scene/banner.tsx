"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { Cloth } from "./cloth";
import { ClothView } from "./cloth-gl";
import { lessMotion } from "./use-scene";

export interface BannerSide {
  name: string;
  /** indirizzo del logo; senza, le iniziali */
  logo: string | null;
  own: boolean;
  score: number | null;
}
export interface BannerPrint {
  left: BannerSide;
  right: BannerSide;
  /** riga in alto: campionato, o il quarto mentre si rivive la partita */
  note: string;
  /** al centro quando non si è ancora giocato: "tra", "22", "giorni" */
  middle: string[];
}

/** proporzioni del telo e quanto muro si vede attorno, in unità del telo (1 = 100 pixel a 390 di schermo) */
const W = 3.44;
const H = 1.98;
const ROD = 0.13;
const HOOK = 0.52;
const STAGE = { w: 3.9, h: 2.84, cy: 0.22 };

const INK = "#f3ead6";
const ORANGE = "#ec6f0d";
const GREEN = "#0d4631";

const loaded = new Map<string, Promise<HTMLImageElement | null>>();
const image = (src: string) => {
  let p = loaded.get(src);
  if (!p) {
    p = new Promise((done) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = src;
    });
    loaded.set(src, p);
  }
  return p;
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** La stampa sul telo: colori pieni da serigrafia, un po' consumati. Luce e pieghe le mette cloth-gl.ts. */
async function print(canvas: HTMLCanvasElement, p: BannerPrint) {
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display") || "sans-serif";
  const body = css.getPropertyValue("--font-body") || "sans-serif";
  const [a, b] = await Promise.all([p.left, p.right].map((s) => (s.logo ? image(s.logo) : null)));
  await Promise.all([document.fonts.load(`600 100px ${display}`), document.fonts.load(`700 40px ${body}`)]).catch(() => {});

  const cw = canvas.width;
  const ch = canvas.height;
  const k = cw / 1400;
  const c = canvas.getContext("2d")!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = GREEN;
  c.fillRect(0, 0, cw, ch);
  c.scale(k, k);
  const [w, h] = [1400, ch / k];
  // fascia arancio cucita in basso e filetto, come i gagliardetti da palestra
  c.fillStyle = ORANGE;
  c.fillRect(0, h - 74, w, 74);
  c.fillStyle = INK;
  c.fillRect(0, h - 86, w, 8);
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.globalAlpha = 0.9;
  c.strokeRect(58, 104, w - 116, h - 104 - 86 - 30);
  c.globalAlpha = 1;

  const text = (s: string, x: number, y: number, size: number, color: string, font: string, weight: number, max = 9999) => {
    c.font = `${weight} ${size}px ${font}`;
    const wide = c.measureText(s).width;
    if (wide > max) c.font = `${weight} ${(size * max) / wide}px ${font}`;
    c.fillStyle = color;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillText(s, x, y);
  };
  const badge = (s: BannerSide, img: HTMLImageElement | null, x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = s.own ? "#0b100d" : img ? "#ffffff" : INK;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = INK;
    c.stroke();
    if (img) {
      c.save();
      c.beginPath();
      c.arc(x, y, r - 3, 0, Math.PI * 2);
      c.clip();
      const box = r * (s.own ? 1.68 : 1.5);
      const f = Math.min(box / img.naturalWidth, box / img.naturalHeight);
      c.drawImage(img, x - (img.naturalWidth * f) / 2, y - (img.naturalHeight * f) / 2, img.naturalWidth * f, img.naturalHeight * f);
      c.restore();
    } else text(initials(s.name), x, y + r * 0.36, r, GREEN, display, 600);
  };

  const played = p.left.score !== null && p.right.score !== null;
  const mid = w / 2;
  if (p.note) {
    // la riga in alto interrompe il filetto
    c.font = `700 50px ${body}`;
    const wide = Math.min(820, c.measureText(p.note).width) + 60;
    c.fillStyle = GREEN;
    c.fillRect(mid - wide / 2, 84, wide, 44);
    text(p.note, mid, 122, 50, INK, body, 700, 820);
  }
  for (const [s, img, side] of [
    [p.left, a, -1],
    [p.right, b, 1],
  ] as const) {
    if (played) {
      const x = mid + side * 318;
      const lost = (s.score ?? 0) < Math.max(p.left.score!, p.right.score!);
      badge(s, img, x - 210, 226, 72);
      text(s.name, x + 66, 244, 54, INK, body, 700, 370);
      text(String(s.score), x, 640, 440, lost ? "#b9c4b2" : ORANGE, display, 600);
    } else {
      const x = mid + side * 398;
      badge(s, img, x, 332, 142);
      text(s.name, x, 584, 62, INK, body, 700, 480);
    }
  }
  if (played) {
    c.fillStyle = INK;
    c.globalAlpha = 0.85;
    c.fillRect(mid - 3, 340, 6, 270);
    c.globalAlpha = 1;
  } else if (p.middle.length === 3) {
    text(p.middle[0].toUpperCase(), mid, 238, 92, INK, display, 600);
    text(p.middle[1], mid, 494, 330, ORANGE, display, 600, 400);
    text(p.middle[2].toUpperCase(), mid, 612, 118, INK, display, 600, 400);
  } else if (p.middle.length) text(p.middle.join(" ").toUpperCase(), mid, 440, 210, ORANGE, display, 600, 400);

  // serigrafia: l'inchiostro non copre in modo perfetto
  const seed = (n: number) => {
    const x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  c.fillStyle = GREEN;
  for (let i = 0; i < 900; i++) {
    c.globalAlpha = 0.16 + seed(i + 0.3) * 0.3;
    const r = 0.7 + seed(i + 0.7) * 1.9;
    c.fillRect(seed(i) * w, seed(i + 0.5) * h, r, r * (0.6 + seed(i + 0.9)));
  }
  c.globalAlpha = 1;
}

/**
 * Il banner della partita: un telo infilato in un'asta di legno, appesa al muro con una corda. È stoffa simulata (cloth.ts), quindi
 * ondeggia all'apertura, quando cambia il punteggio e se lo si tocca; poi si ferma e non consuma più.
 * Senza WebGL resta il testo, che c'è sempre anche per i lettori di schermo.
 */
export function Banner({ children, ...data }: BannerPrint & { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const api = useRef<{ show: (p: BannerPrint) => void; touch: (x: number, y: number) => void } | null>(null);
  const latest = useRef(data);
  const key = JSON.stringify(data);

  useEffect(() => {
    const host = stage.current!;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return;
    let view: ClothView;
    let raf = 0;
    let gone = false;
    let calm = 0;
    let drawn = 0;
    const cloth = new Cloth({ width: W, height: H, nx: 45, ny: 27, pins: [], rail: true, slack: 0.024, stiff: 0.2, bar: true });
    try {
      cloth.settle(50);
      view = new ClothView(gl, cloth, { nylon: 1, rod: ROD, hook: HOOK });
      view.draw(STAGE.w, STAGE.h, STAGE.cy);
    } catch (e) {
      console.warn("Telo 3D non disponibile", e);
      return;
    }
    const art = document.createElement("canvas");
    art.width = 1400;
    art.height = Math.round((1400 * H) / W);

    const paint = () => {
      cloth.shade();
      view.draw(STAGE.w, STAGE.h, STAGE.cy);
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // un passo ogni sessantesimo di secondo, anche sugli schermi a 120
      if (now - drawn < 13) return;
      drawn = now;
      const energy = cloth.step();
      calm = energy < 2.5e-9 ? calm + 1 : 0;
      paint();
      if (calm > 20) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const wake = () => {
      calm = 0;
      if (!raf && !gone && !lessMotion()) raf = requestAnimationFrame(tick);
    };
    const size = () => {
      const d = Math.min(3, window.devicePixelRatio || 1);
      const w = host.clientWidth;
      if (!w) return;
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(((w * STAGE.h) / STAGE.w) * d);
      paint();
    };
    let turn = 0;
    const show = async (p: BannerPrint) => {
      const mine = ++turn;
      await print(art, p);
      if (gone || mine !== turn) return;
      view.print(art);
      paint();
      if (!canvas.isConnected) {
        host.append(canvas);
        host.dataset.tela = "";
        cloth.gust(1);
      } else cloth.gust(0.35);
      wake();
    };
    api.current = {
      show,
      touch: (x, y) => {
        const r = host.getBoundingClientRect();
        const wx = ((x - r.left) / r.width - 0.5) * STAGE.w;
        const wy = STAGE.cy - ((y - r.top) / r.height - 0.5) * STAGE.h;
        cloth.poke(wx / W + 0.5, 0.5 - wy / H, 0.03);
        wake();
      },
    };
    const ro = new ResizeObserver(size);
    ro.observe(host);
    size();
    void show(latest.current);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.remove();
      delete host.dataset.tela;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      api.current = null;
    };
  }, []);

  useEffect(() => {
    const p = JSON.parse(key) as BannerPrint;
    latest.current = p;
    api.current?.show(p);
  }, [key]);

  const touch = (e: PointerEvent) => api.current?.touch(e.clientX, e.clientY);
  return (
    <div ref={stage} className="banner" onPointerDown={touch} onPointerMove={(e) => e.buttons > 0 && touch(e)}>
      <div className="banner-testo">{children}</div>
    </div>
  );
}
