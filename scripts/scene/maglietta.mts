/**
 * Genera la maglietta bianca dello staff vista davanti (public/scene/maglietta.webp e la sua ombra):
 * cotone pesante appeso a due mollette, simulato con lo stesso telo del banner (cloth.ts), con il logo
 * stampato nel tessuto. Il nome lo aggiunge il sito (components/scene/jersey.tsx).
 * Uso: npx tsx scripts/scene/maglietta.mts <cartella di playwright>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { build } from "esbuild";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)(process.argv[2] ?? "playwright");
const ROOT = new URL("../../", import.meta.url).pathname;

const entry = `
import { Cloth } from "${ROOT}src/components/scene/cloth";
import { ClothView } from "${ROOT}src/components/scene/cloth-gl";
const W = 2.3, H = 2.6, PX = 1000;
const X = (x) => x * PX, S = PX / 100;
// metà sinistra della sagoma, in centesimi della larghezza; l'altra metà è allo specchio
const half = (m) => {
  const x = (v) => (m ? 100 - v : v) * S;
  return { x };
};
const outline = () => {
  const p = new Path2D(), l = half(false).x, r = half(true).x, y = (v) => v * S;
  p.moveTo(l(37), y(5));
  p.bezierCurveTo(l(31), y(7), l(25), y(9.2), l(21.5), y(11.5));
  p.bezierCurveTo(l(14), y(16), l(7), y(28), l(1.5), y(41));
  p.bezierCurveTo(l(7), y(45.5), l(13.5), y(48.6), l(19), y(50));
  p.bezierCurveTo(l(20.6), y(46), l(22), y(42.5), l(23.6), y(39.5));
  p.bezierCurveTo(l(24.4), y(62), l(23.6), y(86), l(23), y(108));
  p.bezierCurveTo(l(36), y(110.4), r(36), y(110.4), r(23), y(108));
  p.bezierCurveTo(r(23.6), y(86), r(24.4), y(62), r(23.6), y(39.5));
  p.bezierCurveTo(r(22), y(42.5), r(20.6), y(46), r(19), y(50));
  p.bezierCurveTo(r(13.5), y(48.6), r(7), y(45.5), r(1.5), y(41));
  p.bezierCurveTo(r(7), y(28), r(14), y(16), r(21.5), y(11.5));
  p.bezierCurveTo(r(25), y(9.2), r(31), y(7), r(37), y(5));
  p.bezierCurveTo(r(42), y(7.6), l(42), y(7.6), l(37), y(5));
  p.closePath();
  return p;
};
window.maglietta = async (logoUrl) => {
  const art = document.createElement("canvas");
  art.width = PX; art.height = Math.round((PX * H) / W);
  const c = art.getContext("2d");
  const shape = outline();
  const l = half(false).x, r = half(true).x, y = (v) => v * S;
  c.save(); c.clip(shape);
  c.fillStyle = "#f4f4f2"; c.fillRect(0, 0, art.width, art.height);
  // sfumature minime del cotone lavato
  for (let i = 0; i < 26; i++) { const g = c.createRadialGradient((i * 379) % PX, (i * 613) % art.height, 0, (i * 379) % PX, (i * 613) % art.height, 190); g.addColorStop(0, i % 2 ? "#ffffff2e" : "#c9c5bc22"); g.addColorStop(1, "#ffffff00"); c.fillStyle = g; c.fillRect(0, 0, PX, art.height); }
  const curve = (pts, w, col, dash) => { c.beginPath(); pts(); c.lineWidth = w; c.strokeStyle = col; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); };
  // dietro del collo, all'interno: in ombra, con l'etichetta
  c.save(); c.beginPath(); c.moveTo(l(37), y(5)); c.bezierCurveTo(l(42), y(7.6), r(42), y(7.6), r(37), y(5)); c.bezierCurveTo(r(38.5), y(14.8), l(38.5), y(14.8), l(37), y(5)); c.closePath(); c.clip();
  const ig = c.createLinearGradient(0, y(5), 0, y(14)); ig.addColorStop(0, "#a9a59d"); ig.addColorStop(1, "#6d6962"); c.fillStyle = ig; c.fillRect(0, 0, PX, y(20));
  curve(() => { c.moveTo(l(37), y(6.6)); c.bezierCurveTo(l(42), y(9.2), r(42), y(9.2), r(37), y(6.6)); }, 4, "#8e8a82");
  c.fillStyle = "#17191c"; c.fillRect(PX / 2 - 24, y(8), 48, 26); c.restore();
  // collo a coste
  const neck = (d) => () => { c.moveTo(l(36.4 - d * 0.55), y(5.2 + d * 0.25)); c.bezierCurveTo(l(38.2 - d * 0.7), y(15.6 + d * 1.15), r(38.2 - d * 0.7), y(15.6 + d * 1.15), r(36.4 - d * 0.55), y(5.2 + d * 0.25)); };
  curve(neck(0), 34, "#dedbd4");
  for (let i = -7; i < 8; i++) curve(neck(i * 0.2), 1.1, i % 2 ? "#c3beb4" : "#efede8");
  curve(neck(1.95), 3.2, "#b3aea4"); curve(neck(2.5), 1.6, "#a8a399", [7, 5]);
  for (const x of [l, r]) {
    // cuciture: spalla, attaccatura e orlo della manica, fianco
    curve(() => { c.moveTo(x(22), y(11.6)); c.bezierCurveTo(x(26.6), y(20), x(26), y(31), x(23.4), y(40)); }, 3, "#b7b2a8");
    curve(() => { c.moveTo(x(22.8), y(11.4)); c.bezierCurveTo(x(27.5), y(20), x(26.9), y(31), x(24.2), y(40)); }, 1.4, "#aaa59b", [7, 5]);
    for (const d of [0, 0.8]) curve(() => { c.moveTo(x(2.9 + d * 0.1), y(37.9 - d)); c.bezierCurveTo(x(8.4), y(42.2 - d), x(14.6), y(45.3 - d), x(20.2), y(46.8 - d)); }, 1.6, "#a9a49a", [7, 5]);
  }
  for (const d of [0, 0.8]) curve(() => { c.moveTo(l(22), y(104.6 - d)); c.bezierCurveTo(l(36), y(107 - d), r(36), y(107 - d), r(22), y(104.6 - d)); }, 1.6, "#a9a49a", [7, 5]);
  // il logo: inchiostro che entra nel cotone, quindi moltiplicato e un filo consumato
  const img = new Image(); img.src = logoUrl; await img.decode();
  const lw = 400, lh = (lw * img.naturalHeight) / img.naturalWidth;
  const ink = document.createElement("canvas"); ink.width = PX; ink.height = art.height;
  const k = ink.getContext("2d");
  k.filter = "saturate(1.35) brightness(.8) contrast(1.12)";
  k.drawImage(img, PX / 2 - lw / 2, y(27), lw, lh); k.drawImage(img, PX / 2 - lw / 2, y(27), lw, lh);
  k.filter = "none"; k.globalCompositeOperation = "destination-out";
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5200; i++) { k.globalAlpha = 0.25 + rnd() * 0.4; const q = 0.8 + rnd() * 1.9; k.fillRect(PX / 2 - lw / 2 + rnd() * lw, y(27) + rnd() * lh, q, q); }
  c.globalCompositeOperation = "multiply"; c.globalAlpha = 0.95; c.drawImage(ink, 0, 0);
  // volume: i fianchi e le maniche girano verso dietro
  c.globalAlpha = 1; c.filter = "blur(26px)"; c.strokeStyle = "#a5a4a3"; c.lineWidth = 30; c.stroke(shape);
  c.filter = "blur(18px)"; c.lineWidth = 26; for (const x of [l, r]) { c.beginPath(); c.moveTo(x(24), y(33)); c.lineTo(x(23.4), y(56)); c.stroke(); }
  c.filter = "none"; c.restore();

  // dove c'è stoffa: un poco più larga della sagoma, il bordo netto lo dà la trasparenza
  const probe = document.createElement("canvas").getContext("2d");
  const inside = (u, v) => { for (const [a, b] of [[0, 0], [0.026, 0], [-0.026, 0], [0, 0.024], [0, -0.024], [0.018, 0.018], [-0.018, 0.018], [0.018, -0.018], [-0.018, -0.018]]) if (probe.isPointInPath(shape, (u + a) * PX, (v + b) * art.height)) return true; return false; };
  const cloth = new Cloth({ width: W, height: H, nx: 100, ny: 112, pins: [[0.265, 0.072], [0.285, 0.072], [0.275, 0.09], [0.735, 0.072], [0.715, 0.072], [0.725, 0.09]], slack: 0.022, stiff: 0.12, hold: 0.08, weight: 0.35, wave: 0.05, inside });
  cloth.settle(160, 8);
  const canvas = document.createElement("canvas");
  canvas.width = 1120; canvas.height = 1468;
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true });
  const view = new ClothView(gl, cloth, { nylon: 0, rod: 0 });
  view.print(art);
  view.draw(W * 1.02, W * 1.02 * (1468 / 1120), -0.17, false);
  return canvas.toDataURL("image/png").split(",")[1];
};`;

const bundle = await build({ stdin: { contents: entry, resolveDir: ROOT, loader: "js" }, bundle: true, write: false, format: "iife", target: "es2022" });
const browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
page.on("pageerror", (e: Error) => console.log(e.message));
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const logo = `data:image/png;base64,${readFileSync(`${ROOT}public/brand/logo.png`).toString("base64")}`;
const png = Buffer.from((await page.evaluate((l: string) => (window as unknown as { maglietta: (l: string) => Promise<string> }).maglietta(l), logo)) as string, "base64");
await browser.close();

const OUT = `${ROOT}public/scene/`;
const shirt = await sharp(png).resize(560).webp({ quality: 84, alphaQuality: 92 }).toBuffer();
writeFileSync(`${OUT}maglietta.webp`, shirt);
const shade = await sharp(png).resize(280).extend({ top: 16, bottom: 16, left: 16, right: 16, background: "#0000" }).ensureAlpha().linear([0, 0, 0, 0.62], [8, 4, 2, 0]).blur(7).webp({ quality: 50, alphaQuality: 70 }).toBuffer();
writeFileSync(`${OUT}maglietta-ombra.webp`, shade);
console.log("maglietta", Math.round(shirt.length / 1024), "KB");
