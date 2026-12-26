/**
 * Rifà il logo nitido e più grande dal PNG originale (public/brand/logo.png, 640 pixel): i bordi si
 * ricalcolano a quattro volte la misura, i colori si stendono fin sotto il bordo. Uso: npx tsx scripts/marchio/logo.mts
 */
import sharp from "sharp";

const DIR = new URL("../../public/brand/", import.meta.url).pathname;
const K = 4;
const { data, info } = await sharp(DIR + "logo.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const [w, h] = [info.width, info.height];
const [W, H] = [w * K, h * K];

// ---- forma: ingrandita morbida, poi il bordo torna netto
const alpha = Buffer.alloc(w * h);
for (let i = 0; i < w * h; i++) alpha[i] = data[i * 4 + 3];
const big = await sharp(alpha, { raw: { width: w, height: h, channels: 1 } }).resize(W, H, { kernel: "cubic" }).blur(1.5).toColourspace("b-w").raw().toBuffer();
const edge = Buffer.alloc(W * H);
for (let i = 0; i < edge.length; i++) {
  const v = Math.max(0, Math.min(1, (big[i] / 255 - 0.3) / 0.28));
  edge[i] = Math.round(v * v * (3 - 2 * v) * 255);
}

// ---- colore: solo dai punti pieni, steso verso fuori. Così sul bordo non restano pixel slavati
let rgb = new Float32Array(w * h * 3);
let sure = new Float32Array(w * h);
for (let i = 0; i < w * h; i++) {
  if (alpha[i] < 235) continue;
  sure[i] = 1;
  for (let c = 0; c < 3; c++) rgb[i * 3 + c] = data[i * 4 + c];
}
for (let pass = 0; pass < 14; pass++) {
  const [n, s] = [rgb.slice(), sure.slice()];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let m = 0;
      const v = [0, 0, 0];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [a, b] = [x + dx, y + dy];
          if (a < 0 || b < 0 || a >= w || b >= h) continue;
          const q = b * w + a;
          // chi è già pieno si ammorbidisce appena: toglie i puntini del vecchio salvataggio
          const k = sure[q] * (dx || dy ? (sure[i] ? 0.35 : 1) : sure[i] ? 1.6 : 0);
          m += k;
          for (let c = 0; c < 3; c++) v[c] += rgb[q * 3 + c] * k;
        }
      if (m && (sure[i] ? pass < 4 : true)) {
        s[i] = 1;
        for (let c = 0; c < 3; c++) n[i * 3 + c] = v[c] / m;
      }
    }
  [rgb, sure] = [n, s];
}
const flat = Buffer.from(Uint8ClampedArray.from(rgb).buffer);
const color = await sharp(flat, { raw: { width: w, height: h, channels: 3 } }).resize(W, H, { kernel: "cubic" }).raw().toBuffer();
const out = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  for (let c = 0; c < 3; c++) out[i * 4 + c] = color[i * 3 + c];
  out[i * 4 + 3] = edge[i];
}
const full = sharp(out, { raw: { width: W, height: H, channels: 4 } });
await full.clone().resize(800).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(DIR + "logo-grande.webp");
await full.clone().resize(320).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(DIR + "logo-320.webp");
if (process.argv[2]) await full.clone().resize(1280).flatten({ background: "#07170f" }).png().toFile(process.argv[2]);
