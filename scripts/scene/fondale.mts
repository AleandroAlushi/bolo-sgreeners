/**
 * Genera quello che si vede dietro i pannelli di vetro (public/scene): la palestra di notte fuori fuoco,
 * come in una foto con l'obiettivo aperto sui pannelli, e la grana finissima che toglie l'aria "digitale"
 * alle sfumature. È già sfocata qui: sul telefono non serve nessun filtro, che scaldarebbe e scatterebbe.
 * Uso: npx tsx scripts/scene/fondale.mts <cartella di playwright>
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)(process.argv[2] ?? "playwright");
const OUT = new URL("../../public/scene/", import.meta.url).pathname;
const img = (f: string) => `url(data:image/webp;base64,${readFileSync(`${OUT}${f}.webp`).toString("base64")})`;

// fari accesi in alto: fuori fuoco diventano dischi
const LIGHTS = [
  [70, 40, 46],
  [214, 74, 34],
  [352, 30, 52],
  [140, 150, 20],
  [300, 164, 22],
];
const html = `<style>
body{margin:0;width:420px;height:900px;overflow:hidden;background:#07130e;position:relative}
div{position:absolute}
.muro{inset:0 0 430px;background:linear-gradient(#0a0402c9,#1a0a0459 60%,#0a0402b3),${img("mattoni")} 0 0/210px}
.finestre{left:-20px;right:-20px;top:150px;height:92px;background:${img("finestre")} 0 0/auto 100%}
.ringhiera{left:0;right:0;bottom:400px;height:92px;background:${img("ringhiera")} 0 0/auto 100%}
.campo{inset:470px 0 0;background:radial-gradient(60% 40% at 50% 26%,#dfffe93d,transparent),linear-gradient(#0008,transparent 20%,#03120caa),${img("resina")} 0 0/300px}
.riga{left:-40px;width:520px;height:5px;background:#fff9;bottom:300px;transform:rotate(-7deg)}
.riga+.riga{bottom:160px;transform:rotate(11deg);background:#f58a1fcc}
.buio{inset:0;background:radial-gradient(90% 60% at 50% 40%,transparent,#04100bcc)}
</style><div class=muro></div><div class=finestre></div><div class=ringhiera></div><div class=campo></div><div class=riga></div><div class=riga></div><div class=buio></div>`;

const browser = await chromium.launch({ channel: "chromium" });
const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
await page.setContent(html);
await page.waitForTimeout(400);
const sharpRoom = await page.screenshot();
await browser.close();

const disc = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="900">${LIGHTS.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? "#ffe2b0" : "#fff1d6"}" opacity="${0.16 + (i % 3) * 0.05}"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="1.6"/>`).join("")}</svg>`,
);
const blurred = await sharp(await sharp(sharpRoom).blur(19).toBuffer())
  .composite([{ input: await sharp(disc).blur(2.2).png().toBuffer(), blend: "screen" }])
  .modulate({ saturation: 1.12, brightness: 0.86 })
  .webp({ quality: 82 })
  .toFile(`${OUT}fondale.webp`);
console.log("fondale", Math.round(blurred.size / 1024), "KB");

// grana: rumore neutro, trasparente
const S = 128;
const noise = Buffer.alloc(S * S * 4);
let seed = 9;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < S * S; i++) {
  const v = (rnd() + rnd() + rnd()) / 3 - 0.5;
  noise.fill(v > 0 ? 255 : 0, i * 4, i * 4 + 3);
  noise[i * 4 + 3] = Math.round(Math.min(1, Math.abs(v) * 2) * 26);
}
const grain = await sharp(noise, { raw: { width: S, height: S, channels: 4 } }).png({ palette: true, colours: 32 }).toFile(`${OUT}grana.png`);
console.log("grana", Math.round(grain.size / 1024), "KB");
