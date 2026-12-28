/**
 * I 478 punti del viso di ogni foto, e con --capelli anche dove sono capelli e pelle. Lo chiama volti.py.
 *
 *   node scripts/scene/persone/punti.cjs [--capelli] <uscita.json> <foto…>
 *
 * Usa MediaPipe (Apache 2.0) dentro un browser senza finestra, tutto in locale: le foto non escono dal computer. Servono
 * Playwright (PLAYWRIGHT=<cartella>, se non è fra i pacchetti) e due modelli in MODELLI (~/.cache/sg-persone/misure), da
 * storage.googleapis.com/mediapipe-models: face_landmarker/face_landmarker/float16/latest/face_landmarker.task e
 * image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite (qui selfie_multiclass.tflite).
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { chromium } = require(process.env.PLAYWRIGHT ?? path.join(os.homedir(), ".local/share/browser-tools/node_modules/playwright"));
const LIB = path.join(__dirname, "../../../node_modules/@mediapipe/tasks-vision");
const MODELS = process.env.MODELLI ?? path.join(os.homedir(), ".cache/sg-persone/misure");
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const address = (file) => `http://locale/foto${encodeURI(path.resolve(file))}`;

/** tutti i punti di una foto, in pixel della foto */
async function detect(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * k;
  c.height = img.height * k;
  const g = c.getContext("2d");
  g.fillStyle = "#7a8078";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  const r = window.points.detect(c);
  if (!r.faceLandmarks.length) return null;
  return { w: img.width, h: img.height, p: r.faceLandmarks[0].map((q) => [q.x * img.width, q.y * img.height, q.z * img.width]) };
}

/** il riquadro attorno alla testa come tavola png: rosso i capelli, verde la pelle del viso, blu il resto della persona */
async function segment([url, x, y, side]) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  const k = 1024 / side;
  g.fillStyle = "#8a9088";
  g.fillRect(0, 0, 1024, 1024);
  g.drawImage(img, -x * k, -y * k, img.width * k, img.height * k);
  const masks = window.parts.segment(c).confidenceMasks;
  const [w, h] = [masks[0].width, masks[0].height];
  const m = masks.map((q) => q.getAsFloat32Array());
  const out = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) out.data.set([m[1][i] * 255, m[3][i] * 255, (m[2][i] + m[4][i] + m[5][i]) * 255, 255], i * 4);
  c.width = w;
  c.height = h;
  g.putImageData(out, 0, 0);
  return c.toDataURL("image/png").split(",")[1];
}

async function main() {
  const hair = process.argv[2] === "--capelli";
  const [out, ...files] = process.argv.slice(hair ? 3 : 2);
  const browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-swiftshader"] });
  const page = await browser.newPage();
  await page.route("http://locale/**", (route) => {
    const url = decodeURIComponent(new URL(route.request().url()).pathname);
    if (url === "/") return route.fulfill({ contentType: "text/html", body: "<html></html>" });
    const file = url.startsWith("/lib/") ? LIB + url.slice(4) : url.startsWith("/modelli/") ? MODELS + url.slice(8) : url.slice(5);
    return route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] ?? "application/octet-stream" });
  });
  await page.goto("http://locale/");
  await page.evaluate(async (hair) => {
    const v = await import("http://locale/lib/vision_bundle.mjs");
    const files = await v.FilesetResolver.forVisionTasks("http://locale/lib/wasm");
    const from = (name) => ({ baseOptions: { modelAssetPath: `http://locale/modelli/${name}`, delegate: "CPU" }, runningMode: "IMAGE" });
    window.points = await v.FaceLandmarker.createFromOptions(files, { ...from("face_landmarker.task"), numFaces: 1, minFaceDetectionConfidence: 0.3 });
    if (hair) window.parts = await v.ImageSegmenter.createFromOptions(files, { ...from("selfie_multiclass.tflite"), outputCategoryMask: false, outputConfidenceMasks: true });
  }, hair);

  const found = {};
  for (const file of files) {
    const r = (found[file] = await page.evaluate(detect, address(file)));
    if (!r || !hair) continue;
    const [xs, ys] = [0, 1].map((k) => r.p.map((q) => q[k]));
    const wide = Math.max(...xs) - Math.min(...xs);
    const side = wide * 2.5;
    r.riquadro = [(Math.max(...xs) + Math.min(...xs) - side) / 2, (Math.max(...ys) + Math.min(...ys) - side) / 2 - wide * 0.28, side];
    r.maschera = await page.evaluate(segment, [address(file), ...r.riquadro]);
  }
  await browser.close();
  fs.writeFileSync(out, JSON.stringify(found));
}
main();
