/**
 * Genera la maglia della squadra vista da dietro, senza nome e numero (public/scene/maglia.webp), la sua
 * luce per stamparci sopra le scritte (maglia-luce.webp) e l'ombra (maglia-ombra.webp). È la stessa stoffa
 * simulata dello spogliatoio (cloth.ts, shirt-art.ts): serve alle immagini del menu e dove manca WebGL.
 * Uso: npx tsx scripts/scene/maglia.mts <cartella di playwright>, poi menu.mts per le illustrazioni.
 */
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { build } from "esbuild";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)(process.argv[2] ?? "playwright");
const ROOT = new URL("../../", import.meta.url).pathname;

const entry = `
import { Cloth } from "${ROOT}src/components/scene/cloth";
import { ClothView } from "${ROOT}src/components/scene/cloth-gl";
import { folds } from "${ROOT}src/components/scene/cloth-line";
import { shirtArt, shirtCut } from "${ROOT}src/components/scene/shirt-art";
window.maglia = async (white) => {
  const cut = shirtCut("canotta");
  const art = await shirtArt({ kind: "canotta", name: "", number: null });
  if (white) { const c = art.getContext("2d"); c.globalCompositeOperation = "source-atop"; c.fillStyle = "#d8d8d8"; c.fillRect(0, 0, art.width, art.height); }
  const probe = document.createElement("canvas").getContext("2d");
  const inside = (u, v) => { for (const a of [-0.03, 0, 0.03]) for (const b of [-0.024, 0, 0.024]) if (probe.isPointInPath(cut.outline, (u + a) * cut.w, (v + b) * cut.h)) return true; return false; };
  const cloth = new Cloth({ width: cut.width, height: cut.height, nx: 72, ny: 98, pins: cut.pegs.flatMap(([u, v]) => [[u - 0.022, v], [u, v], [u + 0.022, v]]), slack: 0.02, stiff: 0.14, hold: 0.06, weight: 0.4, relief: folds(3, cut.pegs), inside });
  cloth.settle(160, 6);
  const canvas = document.createElement("canvas");
  canvas.width = 1120; canvas.height = Math.round((1120 * cut.height) / cut.width);
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true });
  const view = new ClothView(gl, cloth, { nylon: 0.95, rod: 0 });
  view.print(art);
  view.draw(cut.width * 1.03, cut.height * 1.03, 0, false);
  return canvas.toDataURL("image/png").split(",")[1];
};`;

const bundle = await build({ stdin: { contents: entry, resolveDir: ROOT, loader: "js" }, bundle: true, write: false, format: "iife", target: "es2022", alias: { "@": `${ROOT}src` } });
const browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
page.on("pageerror", (e: Error) => console.log(e.message));
await page.addScriptTag({ content: bundle.outputFiles[0].text });
const shot = async (white: boolean) => Buffer.from((await page.evaluate((w: boolean) => (window as unknown as { maglia: (w: boolean) => Promise<string> }).maglia(w), white)) as string, "base64");
const [shirt, light] = [await shot(false), await shot(true)];
await browser.close();

const OUT = `${ROOT}public/scene/`;
writeFileSync(`${OUT}maglia.webp`, await sharp(shirt).resize(560).webp({ quality: 84, alphaQuality: 92 }).toBuffer());
writeFileSync(`${OUT}maglia-luce.webp`, await sharp(light).resize(280).flatten({ background: "#c8c8c8" }).greyscale().linear(0.82, 0).webp({ quality: 72 }).toBuffer());
writeFileSync(`${OUT}maglia-ombra.webp`, await sharp(shirt).resize(280).extend({ top: 16, bottom: 16, left: 16, right: 16, background: "#0000" }).ensureAlpha().linear([0, 0, 0, 0.62], [8, 4, 2, 0]).blur(7).webp({ quality: 50, alphaQuality: 70 }).toBuffer());
const { width, height } = await sharp(`${OUT}maglia.webp`).metadata();
console.log("maglia", width, height);
