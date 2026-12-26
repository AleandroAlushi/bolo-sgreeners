/**
 * I tre colori del sito (verde, azzurro, arancio) cambiano anche la luce del palazzetto. L'arancio usa le immagini di
 * partenza; per gli altri due si rifanno muro, pavimento, sfondo e foto di Bologna: stessa luce, altra vernice.
 * Uso: npx tsx scripts/marchio/atmosfere.mts
 */
import sharp from "sharp";

const DIR = new URL("../../public/scene/", import.meta.url).pathname;
type C = [number, number, number];
const hex = (h: string): C => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as C;
/** colori dal buio alla luce, e quanto resta di quelli veri */
interface Ramp {
  stops: [number, string][];
  keep: number;
}
const RAMPS: Record<string, Record<string, Ramp>> = {
  verde: {
    mattoni: { stops: [[0, "#04120b"], [0.3, "#12402b"], [0.55, "#1f6342"], [0.8, "#4f9a6c"], [1, "#cfe8cf"]], keep: 0.1 },
    parquet: { stops: [[0, "#0a130c"], [0.35, "#3a3825"], [0.65, "#857a50"], [1, "#e0d3a6"]], keep: 0.28 },
    fondale: { stops: [[0, "#020b07"], [0.3, "#092418"], [0.7, "#14432e"], [1, "#266048"]], keep: 0.06 },
    cuoio: { stops: [[0, "#020a06"], [0.35, "#0d3a27"], [0.7, "#1f6b48"], [1, "#6fb58a"]], keep: 0.04 },
    "bologna-sera": { stops: [[0, "#03100b"], [0.22, "#0b3325"], [0.5, "#2c7a55"], [0.78, "#9ccf8c"], [1, "#eef3c4"]], keep: 0.2 },
  },
  azzurro: {
    mattoni: { stops: [[0, "#030d14"], [0.3, "#123a50"], [0.55, "#1d5c7c"], [0.8, "#5295b4"], [1, "#d3e9f2"]], keep: 0.1 },
    parquet: { stops: [[0, "#0a1014"], [0.35, "#36424a"], [0.65, "#7d868a"], [1, "#dcd9cf"]], keep: 0.22 },
    fondale: { stops: [[0, "#02090e"], [0.3, "#09212e"], [0.7, "#123d50"], [1, "#245a72"]], keep: 0.06 },
    cuoio: { stops: [[0, "#020a10"], [0.35, "#0d364c"], [0.7, "#1f6687"], [1, "#74b2cd"]], keep: 0.04 },
    "bologna-sera": { stops: [[0, "#030c14"], [0.22, "#0e2f47"], [0.5, "#2f7296"], [0.78, "#92c8dd"], [1, "#f4ead2"]], keep: 0.18 },
  },
};
for (const [theme, set] of Object.entries(RAMPS))
  for (const [name, { stops, keep }] of Object.entries(set)) {
    const { data, info } = await sharp(`${DIR}${name}.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    // la luce si misura fra il punto più scuro e il più chiaro di questa immagine
    const lum = (i: number) => (data[i] * 0.35 + data[i + 1] * 0.5 + data[i + 2] * 0.15) / 255;
    const all: number[] = [];
    for (let i = 0; i < data.length; i += 3 * 97) all.push(lum(i));
    all.sort((a, b) => a - b);
    const [lo, hi] = [all[Math.floor(all.length * 0.01)], all[Math.floor(all.length * 0.995)]];
    const table = stops.map(([at, c]) => [at, hex(c)] as const);
    const out = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i += 3) {
      const t = Math.max(0, Math.min(1, (lum(i) - lo) / (hi - lo)));
      const k = Math.max(1, table.findIndex(([at]) => at >= t));
      const [[a, ca], [b, cb]] = [table[k - 1], table[k]];
      const u = (t - a) / (b - a || 1);
      for (let c = 0; c < 3; c++) out[i + c] = Math.round((ca[c] + (cb[c] - ca[c]) * u) * (1 - keep) + data[i + c] * keep);
    }
    const file = await sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: name === "bologna-sera" ? 74 : name === "parquet" ? 50 : 64, effort: 6 }).toFile(`${DIR}${name}-${theme}.webp`);
    console.log(theme, name, Math.round(file.size / 1024), "KB");
  }
