/**
 * Pezzi del corpo per Head Basket, dal foglio disegnato da Gemini (pezzi separati su sfondo magenta).
 *
 *   npx tsx scripts/head-basket/corpo.ts [foglio.png] [cartella di uscita]
 *
 * Predefiniti: data/private/caricature/corpo/pezzi.png (divisa nera) e, se c'è, pezzi-bianca.png
 * (lo stesso foglio con la divisa bianca, sempre da Gemini) → public/head-basket/corpo/{nera,bianca}
 *
 * 1. Toglie lo sfondo (il colore lo misura dai bordi: Gemini non dà sempre un magenta puro), con
 *    i bordi morbidi e senza alone rosa.
 * 2. Trova i pezzi (zone staccate tra loro), li mette in ordine di lettura (righe dall'alto, poi da
 *    sinistra) e li salva uno per uno con il loro nome.
 * 3. Divisa bianca: dal foglio bianco di Gemini, se c'è. Altrimenti la ricava ricolorando i pezzi
 *    neri (stoffa nera → bianca con le pieghe, bordi verdi della canotta → azzurri), come riserva.
 * 4. Salva un'anteprima di tutti i pezzi, nere e bianche, accanto al foglio.
 */
import fs from "node:fs";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";

/** nomi dei pezzi, nell'ordine del prompt dato a Gemini (righe dall'alto, poi da sinistra) */
const NAMES = ["busto", "pantaloncini", "coscia", "gamba", "scarpa", "braccio", "avambraccio-aperta", "avambraccio-coppa", "avambraccio-pugno"];
/** pezzi con la divisa (si ricolorano per la versione bianca) */
const KIT = new Set(["busto", "pantaloncini", "coscia"]);

const input = process.argv[2] ?? "data/private/caricature/corpo/pezzi.png";
const outDir = process.argv[3] ?? "public/head-basket/corpo";

type RGB = [number, number, number];

function hsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  h *= 60;
  return [h, s, l];
}

function rgbFromHsl(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** colore dello sfondo: mediana dei pixel sul bordo del foglio */
function backgroundColor(px: Buffer, w: number, h: number): RGB {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const take = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    rs.push(px[i]);
    gs.push(px[i + 1]);
    bs.push(px[i + 2]);
  };
  for (let x = 0; x < w; x += 3) {
    take(x, 2);
    take(x, h - 3);
  }
  for (let y = 0; y < h; y += 3) {
    take(2, y);
    take(w - 3, y);
  }
  const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1];
  return [med(rs), med(gs), med(bs)];
}

/** toglie lo sfondo: alfa dalla distanza dal colore di sfondo, e niente alone rosa sui bordi */
function keyOut(px: Buffer, w: number, h: number, bg: RGB) {
  // sotto `near` è sfondo, sopra `far` è disegno pieno; in mezzo il bordo morbido
  const near = 70;
  const far = 190;
  for (let i = 0; i < w * h * 4; i += 4) {
    const d = Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]);
    const a = Math.max(0, Math.min(1, (d - near) / (far - near)));
    px[i + 3] = Math.round(a * 255);
    if (a > 0 && a < 1) {
      // il pixel di bordo è un misto di disegno e sfondo: tolgo la parte di sfondo (niente alone viola)
      for (let c = 0; c < 3; c++) px[i + c] = Math.max(0, Math.min(255, Math.round((px[i + c] - (1 - a) * bg[c]) / a)));
    }
  }
}

interface Piece {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  area: number;
  label: number;
}

/** zone di pixel pieni collegate tra loro (i pezzi) */
function components(px: Buffer, w: number, h: number): { pieces: Piece[]; labels: Int32Array } {
  const labels = new Int32Array(w * h).fill(-1);
  const pieces: Piece[] = [];
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (labels[start] !== -1 || px[start * 4 + 3] < 128) continue;
    const id = pieces.length;
    const p: Piece = { x0: w, y0: h, x1: 0, y1: 0, area: 0, label: id };
    labels[start] = id;
    stack.push(start);
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % w;
      const y = (k - x) / w;
      p.area++;
      if (x < p.x0) p.x0 = x;
      if (x > p.x1) p.x1 = x;
      if (y < p.y0) p.y0 = y;
      if (y > p.y1) p.y1 = y;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (labels[n] === -1 && px[n * 4 + 3] >= 128) {
            labels[n] = id;
            stack.push(n);
          }
        }
    }
    pieces.push(p);
  }
  return { pieces, labels };
}

/**
 * Un pezzo disegnato può risultare diviso in più parti (un collo che tocca appena la canotta, i
 * lacci della scarpa): le parti vicine (riquadri a meno di `gap` pixel) si uniscono in un pezzo solo.
 */
function mergeNear(pieces: Piece[], labels: Int32Array, gap: number): Piece[] {
  const root = pieces.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  const box = pieces.map((p) => ({ ...p }));
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < box.length; i++)
      for (let j = i + 1; j < box.length; j++) {
        const a = find(i);
        const b = find(j);
        if (a === b) continue;
        const A = box[a];
        const B = box[b];
        if (A.x0 - gap <= B.x1 && B.x0 - gap <= A.x1 && A.y0 - gap <= B.y1 && B.y0 - gap <= A.y1) {
          root[b] = a;
          A.x0 = Math.min(A.x0, B.x0);
          A.y0 = Math.min(A.y0, B.y0);
          A.x1 = Math.max(A.x1, B.x1);
          A.y1 = Math.max(A.y1, B.y1);
          A.area += B.area;
          changed = true;
        }
      }
  }
  for (let k = 0; k < labels.length; k++) if (labels[k] >= 0) labels[k] = find(labels[k]);
  // ogni pezzo unito tiene l'etichetta della sua prima parte (quella usata in `labels`)
  return box.filter((_, i) => find(i) === i);
}

/** ordine di lettura: righe (pezzi che si sovrappongono in altezza), poi da sinistra */
function readingOrder(pieces: Piece[]) {
  const sorted = [...pieces].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const rows: Piece[][] = [];
  for (const p of sorted) {
    const cy = (p.y0 + p.y1) / 2;
    const row = rows.find((r) => r.some((q) => cy > q.y0 && cy < q.y1));
    if (row) row.push(p);
    else rows.push([p]);
  }
  return rows.flatMap((r) => r.sort((a, b) => a.x0 - b.x0));
}

/**
 * Divisa bianca: la stoffa nera (grigio scuro, poco colorato) diventa bianca mantenendo le pieghe;
 * il verde della canotta diventa azzurro. I contorni (quasi neri) e la pelle restano come sono.
 */
function whiteKit(px: Buffer, name: string) {
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const [hh, s, l] = hsl(px[i], px[i + 1], px[i + 2]);
    let out: RGB | null = null;
    if (s < 0.3 && l > 0.055 && l < 0.5) {
      // stoffa: dal grigio scuro al bianco, le zone più scure restano un grigio chiaro (pieghe)
      const k = Math.min(1, (l - 0.055) / 0.3);
      const v = Math.round(205 + 50 * k);
      out = [v, v, Math.min(255, v + 4)];
    } else if (name === "busto" && hh > 65 && hh < 160 && s > 0.35 && l > 0.2) {
      // bordi verde neon della canotta → azzurro
      out = rgbFromHsl(198, Math.min(1, s * 0.95), Math.min(0.62, l * 0.95));
    }
    if (out) {
      px[i] = out[0];
      px[i + 1] = out[1];
      px[i + 2] = out[2];
    }
  }
}

interface Cut {
  name: string;
  w: number;
  h: number;
  px: Buffer;
}

/** taglia un foglio: sfondo tolto, pezzi separati in ordine di lettura */
async function cutSheet(file: string): Promise<Cut[]> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const px = Buffer.from(data);
  const bg = backgroundColor(px, w, h);
  console.log(`${path.basename(file)}: ${w}×${h}, sfondo rgb(${bg.join(", ")})`);
  keyOut(px, w, h, bg);
  const found = components(px, w, h);
  const labels = found.labels;
  const pieces = mergeNear(found.pieces, labels, Math.round(Math.max(w, h) * 0.008));
  const big = readingOrder(pieces.filter((p) => p.area >= w * h * 0.002));
  if (big.length !== NAMES.length) console.warn(`  attenzione: trovati ${big.length} pezzi invece di ${NAMES.length} (controlla l'anteprima)`);
  return big.map((p, n) => {
    const pad = 4;
    const x0 = Math.max(0, p.x0 - pad);
    const y0 = Math.max(0, p.y0 - pad);
    const cw = Math.min(w, p.x1 + pad + 1) - x0;
    const ch = Math.min(h, p.y1 + pad + 1) - y0;
    const crop = Buffer.alloc(cw * ch * 4);
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const si = (y0 + y) * w + (x0 + x);
        // solo i pixel di questo pezzo (e il bordo morbido intorno), niente pezzi vicini
        const lab = labels[si];
        if (lab !== -1 && lab !== p.label) continue;
        px.copy(crop, (y * cw + x) * 4, si * 4, si * 4 + 4);
      }
    return { name: NAMES[n] ?? `pezzo-${n + 1}`, w: cw, h: ch, px: crop };
  });
}

const png = (c: Cut) => sharp(c.px, { raw: { width: c.w, height: c.h, channels: 4 } }).png({ compressionLevel: 9 });
/** per il sito: WebP con la trasparenza, molto più leggero del PNG */
const webp = (c: Cut) => sharp(c.px, { raw: { width: c.w, height: c.h, channels: 4 } }).webp({ quality: 88, alphaQuality: 90, effort: 6 });

async function main() {
  if (!fs.existsSync(input)) {
    console.error(`Non trovo ${input}. Mandalo con scp in data/private/caricature/corpo/pezzi.png`);
    process.exit(1);
  }
  const black = await cutSheet(input);
  const whiteFile = input.replace(/\.png$/, "-bianca.png");
  let white: Cut[];
  if (fs.existsSync(whiteFile)) {
    white = await cutSheet(whiteFile);
    if (white.length !== black.length) console.warn("  attenzione: i due fogli hanno un numero diverso di pezzi");
  } else {
    console.log("niente foglio bianco: ricavo la divisa bianca ricolorando quella nera");
    white = black.map((c) => {
      const px = Buffer.from(c.px);
      if (KIT.has(c.name)) whiteKit(px, c.name);
      return { ...c, px };
    });
  }

  for (const [kit, cuts] of [
    ["nera", black],
    ["bianca", white],
  ] as const) {
    fs.mkdirSync(path.join(outDir, kit), { recursive: true });
    for (const c of cuts) await webp(c).toFile(path.join(outDir, kit, `${c.name}.webp`));
  }
  for (const c of black) console.log(`  ${c.name}: ${c.w}×${c.h}`);

  // anteprima: pezzi neri in alto, bianchi sotto, su sfondo grigio
  const cell = 260;
  const cols = Math.max(black.length, white.length);
  const layers: OverlayOptions[] = [];
  for (const [row, cuts] of [black, white].entries())
    for (const [i, c] of cuts.entries()) {
      const fit = await png(c).resize(cell - 20, cell - 20, { fit: "inside" }).toBuffer();
      layers.push({ input: fit, left: i * cell + 10, top: row * cell + 10 });
    }
  const preview = path.join(path.dirname(input), "anteprima-pezzi.png");
  await sharp({ create: { width: cell * cols, height: cell * 2, channels: 4, background: { r: 70, g: 80, b: 76, alpha: 1 } } })
    .composite(layers)
    .png()
    .toFile(preview);
  console.log(`pezzi in ${outDir}/nera e ${outDir}/bianca, anteprima in ${preview}`);
}

void main();
