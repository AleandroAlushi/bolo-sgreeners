"use client";

import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type ReactNode, type Ref } from "react";
import { teamLogo } from "@/lib/team-logo";
import { Ball } from "./ball";
import { STAGE, playBanner, type BannerGame } from "./banner-game";
import { Cloth } from "./cloth";
import { ClothView } from "./cloth-gl";
import { Pace } from "./pace";
import { People } from "./people";
import { shirtArt } from "./shirt-art";
import { useRevive } from "./use-revive";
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

/** proporzioni del telo, in unità (1 = 100 pixel a 390 di schermo); quanto muro si vede attorno è STAGE in banner-game.ts */
const W = 3.44;
const H = 1.98;
const ROD = 0.13;
const HOOK = 0.52;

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
async function print(canvas: HTMLCanvasElement, plain: BannerPrint) {
  // tutto maiuscolo, come il resto del sito (sulla stoffa il CSS non arriva)
  const up = (s: BannerSide) => ({ ...s, name: s.name.toUpperCase() });
  const p = { ...plain, note: plain.note?.toUpperCase(), left: up(plain.left), right: up(plain.right) };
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
  /** un nome lungo va su due righe, invece di rimpicciolirsi fino a non leggersi */
  const lines = (s: string, x: number, y: number, size: number, max: number) => {
    c.font = `600 ${size}px ${display}`;
    const words = s.split(" ");
    if (words.length < 2 || c.measureText(s).width <= max) return text(s, x, y, size, INK, display, 600, max);
    // si spezza dove le due metà vengono più simili
    const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
    const [one, two] = cuts.reduce((best, q) => (Math.max(...q.map((t) => c.measureText(t).width)) < Math.max(...best.map((t) => c.measureText(t).width)) ? q : best));
    text(one, x, y - size * 0.48, size, INK, display, 600, max);
    text(two, x, y + size * 0.52, size, INK, display, 600, max);
  };
  const badge = (s: BannerSide, img: HTMLImageElement | null, x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    // gli stemmi già tondi riempiono il disco, gli altri ci stanno dentro interi
    const round = img !== null && !s.own && Boolean(teamLogo(s.logo)?.round);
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
      const box = r * (round ? 2 : s.own ? 1.68 : 1.5);
      const f = Math.min(box / img.naturalWidth, box / img.naturalHeight);
      c.drawImage(img, x - (img.naturalWidth * f) / 2, y - (img.naturalHeight * f) / 2, img.naturalWidth * f, img.naturalHeight * f);
      c.restore();
    } else text(initials(s.name), x, y + r * 0.36, r, GREEN, display, 600);
  };

  const played = p.left.score !== null && p.right.score !== null;
  const mid = w / 2;
  if (p.note) {
    // la riga in alto interrompe il filetto
    c.font = `700 62px ${body}`;
    const wide = Math.min(900, c.measureText(p.note).width) + 60;
    c.fillStyle = GREEN;
    c.fillRect(mid - wide / 2, 84, wide, 44);
    text(p.note, mid, 126, 62, INK, body, 700, 900);
  }
  for (const [s, img, side] of [
    [p.left, a, -1],
    [p.right, b, 1],
  ] as const) {
    if (played) {
      const x = mid + side * 318;
      const lost = (s.score ?? 0) < Math.max(p.left.score!, p.right.score!);
      badge(s, img, x - 210, 226, 72);
      lines(s.name, x + 72, 252, 82, 350);
      text(String(s.score), x, 640, 440, lost ? "#b9c4b2" : ORANGE, display, 600);
    } else {
      const x = mid + side * 398;
      badge(s, img, x, 332, 142);
      lines(s.name, x, 574, 66, 440);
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

/** Quello che il resto della pagina può chiedere al banner: far rimbalzare il pallone da un lato. */
export type BannerControl = Pick<BannerGame, "kick">;

/** Chi può rimettere su il banner quando cade: come si chiama e che cosa c'è sulla sua maglia. */
export interface Helper {
  slug: string;
  nick: string;
  name: string;
  /** i giocatori hanno il numero, lo staff la maglietta bianca con il ruolo */
  number?: string;
  role?: string;
  /** in viaggio fino a questa data: non è in palestra */
  away?: string | null;
}
const pickPair = (all: Helper[]) => {
  const today = new Date().toLocaleDateString("sv");
  const left = all.filter((h) => !h.away || h.away < today);
  return [0, 1].flatMap(() => left.splice(Math.floor(Math.random() * left.length), 1));
};

/**
 * Il banner della partita: un telo infilato in un'asta di legno, appesa a un chiodo con una corda. È stoffa
 * simulata (cloth.ts), con il pallone, l'asta e il chiodo nella stessa fisica (banner-game.ts): il pallone si
 * scaglia trascinandolo e lasciandolo andare, o toccando il punto da colpire. Tre colpi sul chiodo e cade.
 * Da fermo non consuma. Senza WebGL resta il testo, che c'è sempre anche per i lettori di schermo.
 */
export function Banner({ children, home, helpers, control, ...data }: BannerPrint & { children: ReactNode; home: number; helpers: Helper[]; control: Ref<BannerControl> }) {
  const play = useRef<BannerGame | null>(null);
  useImperativeHandle(control, () => ({ kick: (side, high) => play.current?.kick(side, high) }), []);
  const stage = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLButtonElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  const show = useRef<((p: BannerPrint) => void) | null>(null);
  const latest = useRef(data);
  const people = useRef(helpers);
  const [pair, setPair] = useState<Helper[]>([]);
  const [fallen, setFallen] = useState(false);
  const key = JSON.stringify(data);
  const flick = useRef<{ x: number; y: number; t: number }[]>([]);
  const dragged = useRef(false);
  const { life, watch } = useRevive();

  useEffect(() => {
    const host = stage.current!;
    const canvas = document.createElement("canvas");
    watch(canvas);
    const button = ball.current!;
    // con "Riduci movimento" il pallone è solo un oggetto di scena
    const inert = lessMotion();
    button.tabIndex = inert ? -1 : 0;
    button.toggleAttribute("aria-hidden", false);
    if (inert) button.setAttribute("aria-hidden", "true");
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
    let gone = false;
    let cloth: Cloth | null = null;
    let view: ClothView | null = null;
    let crew: People | null = null;
    let two: Helper[] = [];
    if (gl)
      try {
        cloth = new Cloth({ width: W, height: H, nx: 45, ny: 27, pins: [], rail: 3, slack: 0.024, stiff: 0.2, bar: true });
        cloth.settle(50);
        view = new ClothView(gl, cloth, { nylon: 1, rod: ROD, hook: HOOK, far: 4.6 });
        crew = new People(gl);
      } catch (e) {
        console.warn("Telo 3D non disponibile", e);
        cloth = null;
        view = null;
        crew = null;
      }
    // il testo piatto si vede solo se il telo non si può disegnare: mostrarlo nell'attesa era un lampo di rettangolo
    if (view) delete host.dataset.piatto;
    else host.dataset.piatto = "";
    // se il telefono non sta dietro si disegnano meno pixel
    const pace = new Pace([3, 2, 1.4], () => size());
    // finché il telo non è stampato si muove solo il pallone
    const game = playBanner({
      parts: {
        host,
        ball: button,
        shade: shade.current!,
        horizon: () => host.closest(".palazzetto")?.querySelector(":scope > .stanza .pavimento")?.getBoundingClientRect().top ?? null,
      },
      cloth,
      view,
      crew,
      rod: ROD,
      hook: HOOK,
      home,
      calm: lessMotion(),
      // al primo colpo sul chiodo si sceglie chi verrà: quando il banner cade è già pronto
      onCrack: () => {
        two = pickPair(people.current);
        two.forEach((h, i) => {
          const art = (worn: "davanti" | "dietro") => shirtArt({ kind: h.number ? "canotta" : "maglietta", name: h.name, number: h.number, role: h.role, worn });
          void crew?.load(i, h.slug, Promise.all([art("davanti"), art("dietro")]).then(([front, back]) => ({ front, back })));
        });
      },
      onFall: () => {
        setFallen(true);
        setPair(two);
      },
      onFixed: () => setFallen(false),
      onFrame: (now) => (now === null ? pace.rest() : pace.tick(now)),
    });
    play.current = game;

    const art = document.createElement("canvas");
    art.width = 1400;
    art.height = Math.round((1400 * H) / W);
    const size = () => {
      const d = pace.ratio;
      const w = host.clientWidth;
      if (!w) return;
      // dove c'è spazio la tela si allarga: chi rimette su il banner entra camminando dai lati
      const unit = w / STAGE.w;
      const extra = Math.max(0, Math.min(1.6, (document.documentElement.clientWidth - w) / 2 / unit));
      const [cw, ch] = [w + extra * 2 * unit, STAGE.h * unit];
      canvas.width = Math.round(cw * d);
      canvas.height = Math.round(ch * d);
      Object.assign(canvas.style, { left: `${-extra * unit}px`, width: `${cw}px`, height: `${ch}px` });
      game.resize(extra);
    };
    let turn = 0;
    show.current = async (p) => {
      if (!view) return;
      const mine = ++turn;
      await print(art, p);
      if (gone || mine !== turn) return;
      view.print(art);
      const first = !canvas.isConnected;
      if (first) {
        host.append(canvas);
        host.dataset.tela = "";
      }
      size();
      game.stir(first ? 1 : 0.18);
    };
    const ro = new ResizeObserver(size);
    ro.observe(host);
    size();
    show.current(latest.current);
    const t = setTimeout(() => game.kick(home, 0), 280);
    return () => {
      gone = true;
      clearTimeout(t);
      ro.disconnect();
      game.destroy();
      crew?.destroy();
      canvas.remove();
      delete host.dataset.tela;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      show.current = null;
      play.current = null;
      // al ritorno il banner è di nuovo appeso
      setFallen(false);
      setPair([]);
    };
  }, [home, life, watch]);

  useEffect(() => {
    const p = JSON.parse(key) as BannerPrint;
    latest.current = p;
    show.current?.(p);
  }, [key]);
  useEffect(() => {
    people.current = helpers;
  }, [helpers]);

  // il pallone segue il dito; al rilascio parte con la velocità degli ultimi istanti
  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragged.current = false;
    flick.current = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
  };
  const move = (e: PointerEvent) => {
    const f = flick.current;
    if (!f.length) return;
    if (!dragged.current && Math.hypot(e.clientX - f[0].x, e.clientY - f[0].y) < 7) return;
    dragged.current = true;
    f.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (f.length > 12) f.shift();
    play.current?.hold(e.clientX, e.clientY);
  };
  const up = () => {
    const f = flick.current;
    flick.current = [];
    if (!dragged.current || f.length < 2) return;
    const b = f[f.length - 1];
    const a = f.find((q) => b.t - q.t < 90) ?? f[0];
    const dt = performance.now() - b.t > 90 ? 1e9 : Math.max(8, b.t - a.t);
    play.current?.release(((b.x - a.x) / dt) * 1000, ((b.y - a.y) / dt) * 1000);
  };

  return (
    <>
      <div ref={stage} className="banner" onClick={(e) => play.current?.aim(e.clientX, e.clientY)}>
        <div className="banner-testo">{children}</div>
      </div>
      <div className="partita-parquet">
        <span ref={shade} className="ombra" aria-hidden />
        <button
          ref={ball}
          type="button"
          className="partita-palla"
          aria-label="Tira il pallone contro il banner (freccia su: contro il chiodo)"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={() => {
            // il clic che chiude un trascinamento non è un altro tiro
            if (!dragged.current) play.current?.shoot("telo");
            dragged.current = false;
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp") return;
            e.preventDefault();
            play.current?.shoot("chiodo");
          }}
        >
          <Ball size={46} />
        </button>
      </div>
      <p className="aiutanti-nomi" aria-live="polite">
        {fallen && pair.length === 2 ? `Ci pensano ${pair[0].nick} e ${pair[1].nick}` : ""}
      </p>
    </>
  );
}
