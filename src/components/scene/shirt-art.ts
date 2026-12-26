/**
 * Quello che è cucito e stampato sulle maglie dello spogliatoio, disegnato in piano: la luce, le
 * pieghe e la trama le mette cloth-gl.ts. La canotta è quella vera della squadra vista da dietro, con le
 * stesse proporzioni: nome piccolo ad arco sotto il collo, numero alto e stretto al centro della schiena,
 * fianchi azzurro-verde-arancio. La maglietta bianca è dello staff, vista davanti.
 */
const NIGHT = "#22252d";
const ORANGE = "#e9681a";
const BLUE = "#6fa9c9";
const GREEN = "#4db02f";
const INK = "#101216";

export interface ShirtPrint {
  kind: "canotta" | "maglietta";
  name: string;
  number?: string | null;
  /** maglietta: il ruolo in una parola */
  role?: string | null;
  /** canotta: quella bianca da trasferta */
  away?: boolean;
}
export interface ShirtCut {
  /** misure della stoffa, in unità del telo */
  width: number;
  height: number;
  /** misure del disegno: 400 punti per unità, uguali per tutte */
  w: number;
  h: number;
  outline: Path2D;
  /** dove stanno le mollette (0…1, v dall'alto) */
  pegs: [number, number][];
}

type Ctx = CanvasRenderingContext2D;

let jersey: ShirtCut | null = null;
let tee: ShirtCut | null = null;

/** La sagoma: serve al disegno e alla simulazione, che non mette stoffa dove non ce n'è. */
export function shirtCut(kind: ShirtPrint["kind"]): ShirtCut {
  if (kind === "canotta") {
    if (jersey) return jersey;
    const [w, h] = [720, 980];
    const r = (x: number) => w - x;
    const p = new Path2D();
    p.moveTo(246, 26);
    p.bezierCurveTo(268, 66, 312, 80, 360, 80);
    p.bezierCurveTo(408, 80, 452, 66, 474, 26);
    p.lineTo(r(142), 48);
    p.bezierCurveTo(r(152), 150, r(146), 262, r(36), 336);
    p.bezierCurveTo(r(40), 540, r(34), 760, r(24), 950);
    p.bezierCurveTo(r(130), 964, 460, 968, 360, 968);
    p.bezierCurveTo(260, 968, 130, 964, 24, 950);
    p.bezierCurveTo(34, 760, 40, 540, 36, 336);
    p.bezierCurveTo(146, 262, 152, 150, 142, 48);
    p.closePath();
    return (jersey = { width: 1.8, height: 2.45, w, h, outline: p, pegs: [[0.268, 0.062], [0.732, 0.062]] });
  }
  if (tee) return tee;
  // il busto è largo e lungo quanto quello della canotta: ai lati ci sono in più solo le maniche
  const [w, h] = [1080, 980];
  const r = (x: number) => w - x;
  const p = new Path2D();
  p.moveTo(424, 28);
  p.bezierCurveTo(356, 44, 300, 58, 252, 78);
  p.bezierCurveTo(168, 124, 92, 246, 30, 372);
  p.bezierCurveTo(78, 412, 140, 440, 200, 452);
  p.bezierCurveTo(214, 412, 224, 380, 232, 350);
  p.bezierCurveTo(238, 560, 230, 760, 222, 950);
  p.bezierCurveTo(330, 966, 440, 968, 540, 968);
  p.bezierCurveTo(640, 968, 750, 966, r(222), 950);
  p.bezierCurveTo(r(230), 760, r(238), 560, r(232), 350);
  p.bezierCurveTo(r(224), 380, r(214), 412, r(200), 452);
  p.bezierCurveTo(r(140), 440, r(78), 412, r(30), 372);
  p.bezierCurveTo(r(92), 246, r(168), 124, r(252), 78);
  p.bezierCurveTo(r(300), 58, r(356), 44, r(424), 28);
  p.bezierCurveTo(610, 50, 470, 50, 424, 28);
  p.closePath();
  return (tee = { width: 2.7, height: 2.45, w, h, outline: p, pegs: [[0.332, 0.07], [0.668, 0.07]] });
}

const curve = (c: Ctx, draw: () => void, width: number, color: string, dash: number[] = []) => {
  c.beginPath();
  draw();
  c.lineWidth = width;
  c.strokeStyle = color;
  c.setLineDash(dash);
  c.stroke();
  c.setLineDash([]);
};

const sheet = (w: number, h: number) => {
  const s = document.createElement("canvas");
  s.width = w;
  s.height = h;
  return s;
};

/**
 * Una stampa a più strati: il pieno e, attorno, i bordi. Il bordo si ottiene allargando la sagoma tutto
 * attorno, così ha lo stesso spessore anche dove le lettere sono state strette.
 */
function layered(c: Ctx, w: number, h: number, draw: (k: Ctx) => void, fill: string, rims: [number, string][]) {
  const mask = sheet(w, h);
  draw(mask.getContext("2d")!);
  const tint = (color: string) => {
    const t = sheet(w, h);
    const k = t.getContext("2d")!;
    k.drawImage(mask, 0, 0);
    k.globalCompositeOperation = "source-in";
    k.fillStyle = color;
    k.fillRect(0, 0, w, h);
    return t;
  };
  for (const [r, color] of rims) {
    const t = tint(color);
    const n = Math.max(16, Math.round(r * 3));
    for (let i = 0; i < n; i++) c.drawImage(t, Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r);
  }
  c.drawImage(tint(fill), 0, 0);
}

function paintJersey(c: Ctx, p: ShirtPrint, cut: ShirtCut, font: string) {
  const { w, h, outline } = cut;
  // la bianca da trasferta: stesso taglio, bordi e scritte azzurri
  const [cloth, trim, seam, fill, rim] = p.away ? ["#eceeea", "#5f9dc0", "#b9c4c6", "#4f97bd", "#f7f8f5"] : [NIGHT, "#0b0c0f", "#444954", ORANGE, BLUE];
  c.save();
  c.clip(outline);
  c.fillStyle = cloth;
  c.fillRect(0, 0, w, h);
  // fianchi: azzurro sotto il braccio, poi verde, poi arancio all'orlo
  for (const side of [1, -1]) {
    c.save();
    if (side < 0) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const g = c.createLinearGradient(0, 330, 0, 968);
    g.addColorStop(0, BLUE);
    g.addColorStop(0.3, "#7bb4cf");
    g.addColorStop(0.46, "#6fb98c");
    g.addColorStop(0.58, GREEN);
    g.addColorStop(0.8, "#3f9a28");
    g.addColorStop(0.88, "#b8801f");
    g.addColorStop(0.95, "#e2621a");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 300);
    c.lineTo(70, 300);
    c.bezierCurveTo(98, 430, 104, 700, 92, 980);
    c.lineTo(0, 980);
    c.closePath();
    c.fill();
    // la cucitura del fianco
    curve(c, () => { c.moveTo(70, 300); c.bezierCurveTo(98, 430, 104, 700, 92, 980); }, 5, "#0a0b0d");
    curve(c, () => { c.moveTo(80, 300); c.bezierCurveTo(108, 430, 114, 700, 102, 980); }, 1.6, "#3a3e47", [9, 6]);
    // giromanica: bordo a coste
    const arm = (d: number) => () => { c.moveTo(142 + d, 40); c.bezierCurveTo(152 + d, 150, 146 + d, 262 + d * 0.5, 36, 336 + d); };
    curve(c, arm(4), 30, trim);
    curve(c, arm(20), 1.8, seam, [8, 6]);
    curve(c, arm(9), 1.4, "#272a31");
    c.restore();
  }
  // collo dietro, basso e tondo
  const neck = (d: number) => () => { c.moveTo(246 - d, 18); c.bezierCurveTo(268 - d * 0.6, 66 + d, 312, 80 + d, 360, 80 + d); c.bezierCurveTo(408, 80 + d, 452 + d * 0.6, 66 + d, 474 + d, 18); };
  curve(c, neck(5), 34, trim);
  curve(c, neck(11), 1.4, "#272a31");
  curve(c, neck(25), 1.8, seam, [8, 6]);
  // orlo doppio
  for (const d of [26, 34]) curve(c, () => { c.moveTo(20, 950 - d); c.bezierCurveTo(130, 964 - d, 590, 964 - d, 700, 950 - d); }, 1.7, "#4a4f5a", [9, 6]);

  // il nome: piccolo, su un arco largo, sempre alto uguale; i cognomi lunghi si stringono, non si rimpiccioliscono
  const name = [...p.name.toUpperCase()];
  if (name.length) {
    layered(
      c,
      w,
      h,
      (k) => {
        k.font = `700 92px ${font}`;
        k.textAlign = "center";
        k.textBaseline = "alphabetic";
        const gap = 9;
        const wide = name.reduce((s, ch) => s + k.measureText(ch).width + gap, -gap);
        const squeeze = Math.min(0.92, 330 / wide);
        const R = 1250;
        let at = (-wide * squeeze) / 2;
        for (const ch of name) {
          const cw = k.measureText(ch).width * squeeze;
          const a = (at + cw / 2) / R;
          at += cw + gap * squeeze;
          k.save();
          k.translate(w / 2 + Math.sin(a) * R, 236 + (1 - Math.cos(a)) * R);
          k.rotate(a);
          k.scale(squeeze, 1);
          k.fillText(ch, 0, 0);
          k.restore();
        }
      },
      fill,
      [
        [5.5, rim],
        [2, INK],
      ],
    );
  }
  // il numero: alto e stretto come sulla maglia vera, della stessa altezza per tutti
  if (p.number) {
    const digits = [...p.number];
    layered(
      c,
      w,
      h,
      (k) => {
        k.font = `700 560px ${font}`;
        k.textAlign = "center";
        k.textBaseline = "alphabetic";
        const squeeze = 0.62;
        const gap = 46;
        // si centra l'inchiostro, non lo spazio attorno: un "1" ha più vuoto da un lato che dall'altro
        const ink = digits.map((d) => {
          const m = k.measureText(d);
          return { left: -m.actualBoundingBoxLeft * squeeze, right: m.actualBoundingBoxRight * squeeze };
        });
        const wide = ink.reduce((s, q) => s + q.right - q.left + gap, -gap);
        let at = w / 2 - wide / 2;
        digits.forEach((d, i) => {
          k.save();
          k.translate(at - ink[i].left, 694);
          at += ink[i].right - ink[i].left + gap;
          k.scale(squeeze, 1);
          k.fillText(d, 0, 0);
          k.restore();
        });
      },
      fill,
      [
        [15, rim],
        [6.5, INK],
      ],
    );
  }
  // rete del tessuto tecnico: forellini appena visibili
  c.globalAlpha = 0.16;
  c.fillStyle = "#000";
  for (let y = 0; y < h; y += 7) for (let x = (y / 7) % 2 ? 3.5 : 0; x < w; x += 7) c.fillRect(x, y, 2.4, 2.4);
  c.globalAlpha = 1;
  c.restore();
}

/** Il logo a colori sulla stoffa bianca: ogni linea ha solo un filo nero attorno, in mezzo si vede la maglietta. */
function colorLogo(c: Ctx, logo: HTMLImageElement, x: number, y: number, wide: number) {
  const tall = (wide * logo.naturalHeight) / logo.naturalWidth;
  const pad = 12;
  const lines = sheet(Math.ceil(wide) + pad * 2, Math.ceil(tall) + pad * 2);
  const k = lines.getContext("2d")!;
  // le linee sottili si ingrossano un filo, se no da lontano spariscono
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.drawImage(logo, pad + Math.cos(a) * 1.5, pad + Math.sin(a) * 1.5, wide, tall);
  }
  // i colori del logo sono pensati per il nero: sul bianco si fanno più pieni
  const full = sheet(lines.width, lines.height);
  const f = full.getContext("2d")!;
  f.drawImage(lines, 0, 0);
  f.globalCompositeOperation = "multiply";
  f.drawImage(lines, 0, 0);
  f.globalCompositeOperation = "destination-in";
  f.drawImage(lines, 0, 0);
  const black = sheet(lines.width, lines.height);
  const b = black.getContext("2d")!;
  b.drawImage(lines, 0, 0);
  b.globalCompositeOperation = "source-in";
  b.fillStyle = INK;
  b.fillRect(0, 0, black.width, black.height);
  const [x0, y0] = [x - wide / 2 - pad, y - pad];
  for (let i = 0; i < 20; i++) c.drawImage(black, x0 + Math.cos((i / 20) * Math.PI * 2) * 2.6, y0 + Math.sin((i / 20) * Math.PI * 2) * 2.6);
  c.drawImage(full, x0, y0);
}

function paintTee(c: Ctx, p: ShirtPrint, cut: ShirtCut, font: string, logo: HTMLImageElement | null) {
  const { w, h, outline } = cut;
  const flip = (x: number) => w - x;
  c.save();
  c.clip(outline);
  c.fillStyle = "#f5f4f0";
  c.fillRect(0, 0, w, h);
  // dentro il collo si vede il dietro, in ombra, con l'etichetta
  c.save();
  c.beginPath();
  c.moveTo(424, 28);
  c.bezierCurveTo(470, 50, 610, 50, 656, 28);
  c.bezierCurveTo(640, 118, 440, 118, 424, 28);
  c.closePath();
  c.clip();
  const g = c.createLinearGradient(0, 30, 0, 110);
  g.addColorStop(0, "#a9a59d");
  g.addColorStop(1, "#6d6962");
  c.fillStyle = g;
  c.fillRect(400, 0, 280, 140);
  c.fillStyle = INK;
  c.fillRect(516, 54, 48, 24);
  c.restore();
  const neck = (d: number) => () => { c.moveTo(418 - d, 26); c.bezierCurveTo(436 - d, 124 + d * 1.1, 644 + d, 124 + d * 1.1, 662 + d, 26); };
  curve(c, neck(4), 28, "#dedbd4");
  curve(c, neck(19), 3, "#b3aea4");
  curve(c, neck(25), 1.7, "#a8a399", [8, 6]);
  for (const x of [(v: number) => v, flip]) {
    // attaccatura e orlo della manica
    curve(c, () => { c.moveTo(x(258), 76); c.bezierCurveTo(x(290), 160, x(276), 270, x(232), 352); }, 3, "#b7b2a8");
    curve(c, () => { c.moveTo(x(267), 74); c.bezierCurveTo(x(300), 160, x(286), 270, x(242), 352); }, 1.6, "#aaa59b", [8, 6]);
    for (const d of [0, 9]) curve(c, () => { c.moveTo(x(44 + d * 0.5), 346 - d); c.bezierCurveTo(x(92), 384 - d, x(150), 412 - d, x(208), 424 - d); }, 1.8, "#a9a49a", [8, 6]);
  }
  for (const d of [24, 33]) curve(c, () => { c.moveTo(214, 950 - d); c.bezierCurveTo(330, 966 - d, 750, 966 - d, 866, 950 - d); }, 1.8, "#a9a49a", [8, 6]);

  // la stampa: logo, cognome e ruolo, uno sotto l'altro
  if (logo) colorLogo(c, logo, w / 2, 176, 470);
  // il cognome è quello delle maglie dei giocatori: arancio, filo nero, bordo azzurro
  const spaced = (k: Ctx, text: string, size: number, gap: number, max: number, y: number) => {
    k.font = `700 ${size}px ${font}`;
    k.textAlign = "center";
    k.textBaseline = "alphabetic";
    const letters = [...text];
    const wide = letters.reduce((q, ch) => q + k.measureText(ch).width + gap, -gap);
    // tutti alti uguale: i cognomi lunghi si stringono
    const squeeze = Math.min(1, max / wide);
    let at = w / 2 - (wide * squeeze) / 2;
    for (const ch of letters) {
      const cw = k.measureText(ch).width * squeeze;
      k.save();
      k.translate(at + cw / 2, y);
      k.scale(squeeze, 1);
      k.fillText(ch, 0, 0);
      k.restore();
      at += cw + gap * squeeze;
    }
  };
  layered(c, w, h, (k) => spaced(k, p.name.toUpperCase(), 168, 13, 470, 684), ORANGE, [
    [9, BLUE],
    [4, INK],
  ]);
  if (p.role) {
    c.fillStyle = INK;
    spaced(c, p.role.toUpperCase(), 72, 11, 400, 764);
  }
  // i fianchi e le maniche girano verso dietro (a strisce sempre più strette: Safari non sfuma i disegni)
  c.strokeStyle = "#6f6d69";
  c.globalAlpha = 0.045;
  for (let k = 14; k > 0; k--) {
    c.lineWidth = k * 6;
    c.stroke(outline);
  }
  c.globalAlpha = 1;
  c.restore();
}

const pictures = new Map<string, Promise<HTMLImageElement | null>>();
const picture = (src: string) => {
  let p = pictures.get(src);
  if (!p) {
    p = new Promise((done) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = src;
    });
    pictures.set(src, p);
  }
  return p;
};

/** Il davanti della canotta, come quella vera: il ponte del logo sul petto e il numero piccolo sopra. */
export async function shirtFront(number: string | null, away = false): Promise<HTMLCanvasElement> {
  const [art, logo] = await Promise.all([shirtArt({ kind: "canotta", name: "", number: null, away }), picture("/brand/logo.png")]);
  const c = art.getContext("2d")!;
  const [w, h] = [art.width, art.height];
  if (logo) {
    const wide = 400;
    const tall = (wide * logo.naturalHeight) / logo.naturalWidth;
    c.drawImage(logo, (w - wide) / 2, 390, wide, tall);
    // sul bianco le linee chiare del logo si perdono: si ripassano
    if (away) {
      c.globalCompositeOperation = "multiply";
      c.drawImage(logo, (w - wide) / 2, 390, wide, tall);
      c.globalCompositeOperation = "source-over";
    }
  }
  if (number) {
    const kit = getComputedStyle(document.documentElement).getPropertyValue("--font-maglia").trim() || "sans-serif";
    layered(
      c,
      w,
      h,
      (k) => {
        k.font = `700 150px ${kit}`;
        k.textAlign = "center";
        k.fillText(number, w / 2, 330);
      },
      away ? "#4f97bd" : ORANGE,
      [
        [5, away ? "#f7f8f5" : BLUE],
        [2, INK],
      ],
    );
  }
  return art;
}

/** Il disegno completo, pronto da stampare sulla stoffa. */
export async function shirtArt(p: ShirtPrint): Promise<HTMLCanvasElement> {
  const cut = shirtCut(p.kind);
  const css = getComputedStyle(document.documentElement);
  const family = (name: string) => css.getPropertyValue(name).trim();
  // numeri e nomi hanno il carattere della divisa, qualunque sia quello dei titoli
  const kit = family("--font-maglia") || family("--font-display") || "sans-serif";
  const [logo] = await Promise.all([p.kind === "maglietta" ? picture("/brand/logo.png") : null, document.fonts.load(`700 100px ${kit}`, "ABC123").catch(() => [])]);
  const art = sheet(cut.w, cut.h);
  const c = art.getContext("2d")!;
  if (p.kind === "canotta") paintJersey(c, p, cut, kit);
  else paintTee(c, p, cut, kit, logo);
  return art;
}
