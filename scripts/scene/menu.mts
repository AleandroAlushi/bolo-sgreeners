/**
 * Compone le immagini del menu (public/scene/menu) con i materiali e gli stili delle scene.
 * Serve il sito acceso: npx tsx scripts/scene/menu.mts <cartella di playwright> http://localhost:3000 [verde|azzurro|arancio]
 * Una volta per colore: l'arancio scrive i file senza suffisso.
 */
import { createRequire } from "node:module";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)(process.argv[2] ?? "playwright");
const base = process.argv[3] ?? "http://localhost:3000";
const colour = process.argv[4] ?? "arancio";
const suffix = colour === "arancio" ? "" : `-${colour}`;
const OUT = new URL("../../public/scene/menu/", import.meta.url).pathname;

const ball = (x: number, y: number, d: number, f = 3, extra = "") => `<span class="palla" style="position:absolute;left:${x}px;top:${y}px;--d:${d}px;--f:${f};${extra}"></span>`;
const shade = (x: number, y: number, w: number, h: number) => `<span class="ombra" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px"></span>`;
const jersey = (x: number, y: number, w: number, n: string, r = 0) =>
  `<span style="position:absolute;left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg);transform-origin:50% 0"><i class="maglia-ombra" style="translate:12px 15px"></i><span class="maglia"><img src="/scene/maglia.webp"><b class="maglia-numero maglia-bordo">${n}</b><b class="maglia-numero">${n}</b></span></span>`;
const wall = `<div class="muro"></div>`;
const floor = (h: number) => `<div class="pavimento" style="height:${h}px"><div></div></div>`;
const horizon = `<div class="pavimento" style="height:52px"><div></div></div>`;
const row = (y: number, h: number, q: number, big = false) => `<span style="position:absolute;left:16px;top:${y}px;width:${h}px;height:${h}px;border-radius:50%;background:${big ? 'url(/brand/logo-160.png) 50% 50%/82% auto no-repeat,#0a2219' : 'radial-gradient(circle at 35% 28%,#fff,#cfd3cf)'};box-shadow:0 0 0 1px #fff3"></span><span style="position:absolute;left:${h + 34}px;top:${y + h / 2 - 7}px;width:${q}px;height:14px;border-radius:7px;background:${big ? '#f58a1f' : '#4a7564'}"></span>`;
const paint = (d: string, w = 7, c = "#fffaf0") => `<svg style="position:absolute;inset:0;opacity:.93" width="320" height="240" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

const ART: Record<string, string> = {
  profilo: wall + jersey(62, -34, 200, "7"),
  squadra: wall + horizon + jersey(70, 14, 180, "23"),
  giocatori: wall + horizon + jersey(-22, 34, 128, "9") + jersey(214, 34, 128, "1") + jersey(88, 22, 146, "11"),
  sempre: wall + floor(82) + [[42, 1], [124, 2], [206, 3]].map(([x, n]) => shade(x - 4, 196, 78, 20) + Array.from({ length: n }, (_, i) => ball(x, 138 - i * 68, 70, (x + i * 7) % 24)).join("")).join(""),
  calendario: wall + floor(84) + `<svg style="position:absolute;inset:0" width="320" height="240"><path d="M-30 168Q40 -90 112 168Q168 10 226 168" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 12" opacity=".85"/></svg>` + shade(182, 182, 100, 22) + ball(186, 102, 92, 5),
  classifica: wall + `<div class="pannello" style="position:absolute;inset:22px 22px -20px;padding:0">${row(18, 62, 176, true)}${row(98, 42, 128)}${row(156, 42, 92)}</div>`,
  area: `<div style="position:absolute;inset:0;background:radial-gradient(90% 90% at 40% 25%,#2f6b50,#12382b)"></div>` + paint("M96 -8V92H224V-8M48 -8C48 200 272 200 272 -8", 5, "#eef6ee") + paint("M58 176l26 26m0-26l-26 26M232 168l26 26m0-26l-26 26", 8, "#ffa347") + paint("M100 184C150 170 190 200 196 122M178 136L197 118L212 140", 7, "#9bdaf0"),
  idee: wall + `<div style="position:absolute;left:74px;top:26px;width:172px;height:196px;transform:rotate(-4deg);background:linear-gradient(160deg,#fffdf6,#e9e3d2);box-shadow:10px 14px 16px #160702b0"><svg width="172" height="196" fill="none" stroke="#1d3b57" stroke-width="5" stroke-linecap="round"><path d="M26 66c12-9 16 9 28 0s16 9 28 0 16 9 28 0 14 6 24 1M26 96c12-9 16 9 28 0s16 9 28 0 12 6 20 1M26 126c12-9 16 9 28 0s16 9 28 0 16 9 28 0"/><path d="M28 160h52" stroke="#ee7a16" stroke-width="7"/></svg></div>` + ball(143, 12, 38, 4, "filter:drop-shadow(5px 7px 5px #160702b0)"),
};

const browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 });
await page.addInitScript((c: string) => {
  sessionStorage.setItem("sg-intro", "1");
  localStorage.setItem("sg-novita-vista", "x");
  localStorage.setItem("sg-colore", c);
}, colour);
// con l'arancio il pavimento è quello del Salvemini, come nel calendario (scene.css): resina verde e riga di fondo campo
const GYM = `
  #tavolo .pavimento { background: #2a6450; box-shadow: 0 -3px 0 #120a06, 0 -12px 18px #0008; }
  #tavolo .pavimento > div { background: linear-gradient(transparent 34px, #eef3ec 34px 46px, transparent 46px), url("/scene/resina.webp") 0 0 / 300px; }
  #tavolo .pavimento::after { background: linear-gradient(#03140f99, transparent 30%), radial-gradient(75% 130% at 50% 40%, #e8fff026, #03140f66); }`;
// finestre e avvisi non devono finire nelle immagini
const clean = () => page.addStyleTag({ content: "nextjs-portal { display: none !important } body > div:has([role=dialog]), [role=dialog], [role=region] { visibility: hidden !important }" + (colour === "arancio" ? GYM : "") });
await page.goto(`${base}/privacy`);
await clean();
await page.waitForTimeout(1500);
const save = async (name: string, png: Buffer) => sharp(png).resize(360, 270).webp({ quality: 74 }).toFile(`${OUT}${name}${suffix}.webp`);
for (const [name, html] of Object.entries(ART)) {
  await page.evaluate((h: string) => {
    document.getElementById("tavolo")?.remove();
    const d = document.createElement("div");
    d.id = "tavolo";
    d.style.cssText = "position:fixed;left:0;top:0;width:320px;height:240px;z-index:9999;overflow:hidden;isolation:isolate;background:#3a1809";
    d.innerHTML = h;
    document.body.append(d);
  }, html);
  await page.waitForTimeout(350);
  await save(name, await page.locator("#tavolo").screenshot());
}
// l'archivio è il ponte vero
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/`);
await clean();
await page.waitForTimeout(7000);
await save("archivio", await page.screenshot({ clip: { x: 0, y: 300, width: 372, height: 279 } }));
await browser.close();
