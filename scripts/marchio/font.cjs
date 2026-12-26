/**
 * "Sgreeners": il carattere dei titoli e dei numeri. Maiuscole e numeri sono del Dangior di Tommaso Pedretti;
 * qui si disegnano, con gli stessi spessori e le stesse aste svasate, quelli che mancano: minuscole, 6 e 9,
 * punteggiatura, segni e accenti. Scrive due pesi: normale e grassetto.
 * Uso: node scripts/marchio/font.cjs <Dangior.otf> <cartella di opentype.js> <cartella di uscita>
 */
const [, , SRC, LIB, OUT] = process.argv;
const opentype = require(LIB);
const src = opentype.loadSync(SRC);

// ---------------------------------------------------------------- pezzi
const X = 500; // altezza delle minuscole
const W = 102; // spessore delle aste
const LSB = 44;
const path = () => new opentype.Path();
const poly = (p, pts) => {
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.close();
};
const area = (pts) => pts.reduce((s, [x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; return s + x * b - a * y; }, 0) / 2;
/** contorno pieno: sempre nello stesso verso, così le parti sovrapposte si sommano */
const solid = (p, pts) => poly(p, area(pts) > 0 ? [...pts].reverse() : pts);
/** curva morbida per i punti (Catmull-Rom), con gli angoli vivi dove serve */
function smooth(p, pts, sharp) {
  const n = pts.length;
  if (area(pts) > 0) { pts = [...pts].reverse(); sharp = new Set([...sharp].map((i) => n - 1 - i)); }
  p.moveTo(...pts[0]);
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at2(i - 1), at2(i), at2(i + 1), at2(i + 2)];
    const t1 = sharp.has(i % n) ? [0, 0] : [(c[0] - a[0]) / 6, (c[1] - a[1]) / 6];
    const t2 = sharp.has((i + 1) % n) ? [0, 0] : [(d[0] - b[0]) / 6, (d[1] - b[1]) / 6];
    p.curveTo(b[0] + t1[0], b[1] + t1[1], c[0] - t2[0], c[1] - t2[1], c[0], c[1]);
  }
  p.close();
  function at2(i) { return pts[(i + n * 2) % n]; }
}
/** asta verticale svasata come quelle del Dangior; svasa: sotto, sopra */
function stem(p, x, y0, y1, w = W, flare = [1, 1]) {
  const f = 17;
  const c = Math.min(150, (y1 - y0) * 0.3);
  const [b, t] = [f * flare[0], f * flare[1]];
  p.moveTo(x - b, y0);
  p.curveTo(x - b, y0, x - 1, y0 + c * 0.55, x, y0 + c);
  p.lineTo(x, y1 - c);
  p.curveTo(x - 1, y1 - c * 0.55, x - t, y1, x - t, y1);
  p.lineTo(x + w + t, y1);
  p.curveTo(x + w + t, y1, x + w + 1, y1 - c * 0.55, x + w, y1 - c);
  p.lineTo(x + w, y0 + c);
  p.curveTo(x + w + 1, y0 + c * 0.55, x + w + b, y0, x + w + b, y0);
  p.close();
}
const K = 0.5523;
function oval(p, cx, cy, rx, ry, hole = false, k = 0.585) {
  // un po' più squadrato di un'ellisse, come la O maiuscola
  const s = hole ? -1 : 1;
  const [a, b] = [rx * k, ry * k];
  p.moveTo(cx, cy + ry);
  p.curveTo(cx + s * a, cy + ry, cx + s * rx, cy + b, cx + s * rx, cy);
  p.curveTo(cx + s * rx, cy - b, cx + s * a, cy - ry, cx, cy - ry);
  p.curveTo(cx - s * a, cy - ry, cx - s * rx, cy - b, cx - s * rx, cy);
  p.curveTo(cx - s * rx, cy + b, cx - s * a, cy + ry, cx, cy + ry);
  p.close();
}
const ring = (p, cx, cy, rx, ry, w = W, h = 98) => { oval(p, cx, cy, rx, ry); oval(p, cx, cy, rx - w, ry - h, true); };
/** tratto lungo una linea fatta di curve [p0,c1,c2,p1]…, con spessore che cambia (0…1) */
function stroke(p, curves, width, ends = [0, 0]) {
  const line = [];
  curves.forEach((c, k) => {
    const N = 7;
    for (let i = k ? 1 : 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      const q = (d) => u * u * u * c[0][d] + 3 * u * u * t * c[1][d] + 3 * u * t * t * c[2][d] + t * t * t * c[3][d];
      const g = (d) => 3 * u * u * (c[1][d] - c[0][d]) + 6 * u * t * (c[2][d] - c[1][d]) + 3 * t * t * (c[3][d] - c[2][d]);
      let [dx, dy] = [g(0), g(1)];
      if (Math.hypot(dx, dy) < 1e-3) [dx, dy] = i ? [c[3][0] - c[1][0], c[3][1] - c[1][1]] : [c[2][0] - c[0][0], c[2][1] - c[0][1]];
      line.push([q(0), q(1), dx, dy]);
    }
  });
  const n = line.length;
  const [l, r] = [[], []];
  line.forEach(([x, y, dx, dy], i) => {
    const m = Math.hypot(dx, dy) || 1;
    const w = width(i / (n - 1)) / 2;
    l.push([x - (dy / m) * w, y + (dx / m) * w]);
    r.push([x + (dy / m) * w, y - (dx / m) * w]);
  });
  // estremità tagliate di sbieco, come la C e la S
  const cut = (i, k) => { const [x, y, dx, dy] = line[i]; const m = Math.hypot(dx, dy) || 1; void x; void y; return [(dx / m) * k, (dy / m) * k]; };
  const [a, b] = [cut(0, -ends[0]), cut(n - 1, ends[1])];
  l[0] = [l[0][0] + a[0], l[0][1] + a[1]];
  r[n - 1] = [r[n - 1][0] + b[0], r[n - 1][1] + b[1]];
  const pts = [...l, ...r.reverse()];
  smooth(p, pts, new Set([0, n - 1, n, 2 * n - 1]));
}
const bar = (p, x0, x1, y, h = 88) => solid(p, [[x0, y], [x1, y], [x1, y + h], [x0, y + h]]);
/** diagonale con i tagli orizzontali */
const slash = (p, x0, y0, x1, y1, w) => solid(p, [[x0, y0], [x0 + w, y0], [x1 + w, y1], [x1, y1]]);
const dot = (p, cx, cy, r = 66) => oval(p, cx, cy, r, r, false, K);

const G = {};
const def = (ch, adv, draw) => { const p = path(); draw(p); G[ch] = { p, adv }; };
const R = 246;
const mid = X / 2;

// ---------------------------------------------------------------- minuscole
const L = LSB + 14;
const bowl = (p, cx) => ring(p, cx, mid, R, 263);
def('a', 2 * R + 116, (p) => { bowl(p, LSB - 18 + R); stem(p, LSB - 18 + 2 * R - W + 22, 0, X); });
def('b', 2 * R + 116, (p) => { stem(p, L, 0, 720); bowl(p, L + R - 22); });
def('d', 2 * R + 116, (p) => { bowl(p, LSB - 18 + R); stem(p, LSB - 18 + 2 * R - W + 22, 0, 720); });
def('q', 2 * R + 116, (p) => { bowl(p, LSB - 18 + R); stem(p, LSB - 18 + 2 * R - W + 22, -200, X); });
def('p', 2 * R + 116, (p) => { stem(p, L, -200, X); bowl(p, L + R - 22); });
def('o', 2 * R + 52, (p) => bowl(p, 26 + R));
const arc = (cx, rx, ry, a0, a1) => {
  // arco di ellisse in tratti da 45 gradi
  const out = []; const n = Math.ceil(Math.abs(a1 - a0) / 45); const d = ((a1 - a0) / n) * (Math.PI / 180); const k = (4 / 3) * Math.tan(d / 4);
  for (let i = 0; i < n; i++) { const s = (a0 * Math.PI) / 180 + d * i, e = s + d; const P = (t) => [cx + rx * Math.cos(t), mid + ry * Math.sin(t)], T = (t) => [-rx * Math.sin(t), ry * Math.cos(t)]; const [p0, p1, t0, t1] = [P(s), P(e), T(s), T(e)]; out.push([p0, [p0[0] + t0[0] * k, p0[1] + t0[1] * k], [p1[0] - t1[0] * k, p1[1] - t1[1] * k], p1]); }
  return out;
};
const [cr, cy] = [R - 51, 263 - 49];
def('c', 2 * R + 6, (p) => stroke(p, arc(26 + R, cr, cy, 48, 312), (t) => 98 + 12 * Math.abs(t - 0.5) * 2, [22, 22]));
def('e', 2 * R + 40, (p) => { stroke(p, arc(26 + R, cr, cy, 0, 318), (t) => 100 + 8 * Math.abs(t - 0.5), [0, 22]); bar(p, 26 + 70, 26 + 2 * R - 2, mid - 42, 84); });
const arch = (p, x0, x1) => stroke(p, [
  [[x0 + 40, 300], [x0 + 52, 400], [x0 + 110, 463], [(x0 + x1) / 2 + 62, 463]],
  [[(x0 + x1) / 2 + 62, 463], [x1 - 10, 463], [x1 + 51, 405], [x1 + 51, 300]],
  [[x1 + 51, 300], [x1 + 51, 240], [x1 + 51, 200], [x1 + 51, 150]],
], (t) => (t < 0.33 ? 62 + 36 * (t / 0.33) : W - 2 + 2 * t));
const leg = (p, x) => stem(p, x, 0, 300, W, [1, 0]);
const nw = 316;
def('n', L + nw + W + L, (p) => { stem(p, L, 0, X); arch(p, L, L + nw); leg(p, L + nw); });
def('h', L + nw + W + L, (p) => { stem(p, L, 0, 720); arch(p, L, L + nw); leg(p, L + nw); });
def('m', L + 2 * 296 + W + L, (p) => { stem(p, L, 0, X); arch(p, L, L + 296); leg(p, L + 296); arch(p, L + 296, L + 592); leg(p, L + 592); });
def('u', L + nw + W + L, (p) => { // la n capovolta
  const q = path(); stem(q, L, 0, X); arch(q, L, L + nw); leg(q, L + nw); const w = L + nw + W + L; q.commands.forEach((c) => { for (const k of ['x', 'x1', 'x2']) if (c[k] !== undefined) c[k] = w - c[k]; for (const k of ['y', 'y1', 'y2']) if (c[k] !== undefined) c[k] = X - c[k]; p.commands.push(c); }); });
def('r', 392, (p) => { stem(p, L, 0, X); stroke(p, [[[L + 40, 270], [L + 54, 395], [L + 120, 462], [L + 262, 458]]], (t) => 62 + 44 * t, [0, 26]); });
def('i', 2 * L + W, (p) => { stem(p, L, 0, X); dot(p, L + W / 2, 645); });
def('l', 2 * L + W, (p) => stem(p, L, 0, 720));
const hook = (p, x, y) => stroke(p, [[[x + 51, y], [x + 51, -20], [x + 51, -60], [x + 51, -70]], [[x + 51, -70], [x + 51, -150], [x, -178], [x - 118, -160]]], (t) => W - 6 * t, [0, 22]);
def('j', 2 * L + W + 14, (p) => { stem(p, L + 14, 60, X, W, [0, 1]); hook(p, L + 14, 100); dot(p, L + 14 + W / 2, 645); });
def('g', 2 * R + 116, (p) => { const x = LSB - 18 + 2 * R - W + 22; bowl(p, LSB - 18 + R); stem(p, x, 60, X, W, [0, 1]); stroke(p, [[[x + 51, 100], [x + 51, 20], [x + 51, -20], [x + 51, -40]], [[x + 51, -40], [x + 51, -140], [x - 30, -166], [x - 130, -166]], [[x - 130, -166], [x - 200, -166], [x - 260, -152], [x - 312, -126]]], (t) => W - 8 * t, [0, 22]); });
def('f', 384, (p) => { const x = 104; stem(p, x, 0, 470, W, [1, 0]); stroke(p, [[[x + 51, 440], [x + 51, 520], [x + 51, 540], [x + 51, 560]], [[x + 51, 560], [x + 51, 660], [x + 110, 690], [x + 246, 672]]], (t) => W - 4 * t, [0, 22]); bar(p, 24, 344, X - 88); });
def('t', 384, (p) => { const x = 104; solid(p, [[x, 640], [x + W, 660], [x + W, 100], [x, 100]]); stroke(p, [[[x + 51, 240], [x + 51, 200], [x + 51, 180], [x + 51, 160]], [[x + 51, 160], [x + 51, 60], [x + 120, 26], [x + 244, 50]]], (t) => W - 4 * t, [0, 22]); bar(p, 24, 344, X - 88); });
def('s', 456, (p) => stroke(p, [
  [[400, 408], [340, 452], [280, 462], [226, 462]],
  [[226, 462], [120, 462], [84, 420], [84, 370]],
  [[84, 370], [84, 300], [160, 278], [228, 262]],
  [[228, 262], [310, 242], [374, 212], [374, 142]],
  [[374, 142], [374, 80], [316, 38], [222, 38]],
  [[222, 38], [150, 38], [96, 56], [46, 98]],
], (t) => 100 - 8 * Math.abs(t - 0.5), [16, 16]));
def('v', 512, (p) => { slash(p, 196, 0, 22, X, 122); slash(p, 194, 0, 376, X, 118); });
def('w', 776, (p) => { slash(p, 158, 0, 20, X, 116); slash(p, 158, 0, 318, X, 108); slash(p, 494, 0, 340, X, 112); slash(p, 494, 0, 640, X, 114); });
def('x', 520, (p) => { slash(p, 20, 0, 366, X, 130); slash(p, 366, 0, 20, X, 132); });
def('y', 512, (p) => { slash(p, 196, 0, 22, X, 122); slash(p, 110, -200, 376, X, 118); });
def('z', 478, (p) => { bar(p, 44, 432, X - 92, 92); bar(p, 36, 444, 0, 92); slash(p, 40, 60, 296, X - 60, 136); });
def('k', 540, (p) => { stem(p, L, 0, 720); slash(p, L + 80, 190, 344, X, 140); slash(p, 376, 0, L + 172, 290, 142); });

// ---------------------------------------------------------------- numeri mancanti e larghezza unica
const NUM = 589;
const six = (p) => { ring(p, NUM / 2, 226, 262, 242, 112, 104); stroke(p, [[[NUM / 2 - 206, 240], [NUM / 2 - 206, 440], [NUM / 2 - 110, 652], [NUM / 2 + 178, 656]]], (t) => 112 - 6 * t, [0, 24]); };
def('6', NUM, six);
def('9', NUM, (p) => { const q = path(); six(q); q.commands.forEach((c) => { for (const k of ['x', 'x1', 'x2']) if (c[k] !== undefined) c[k] = NUM - c[k]; for (const k of ['y', 'y1', 'y2']) if (c[k] !== undefined) c[k] = 700 - c[k]; p.commands.push(c); }); });

// ---------------------------------------------------------------- segni
def('.', 210, (p) => dot(p, 105, 62));
def(',', 210, (p) => { dot(p, 105, 62); solid(p, [[70, 30], [170, 62], [104, -128], [40, -128]]); });
def(':', 210, (p) => { dot(p, 105, 62); dot(p, 105, 402); });
def(';', 210, (p) => { dot(p, 105, 402); dot(p, 105, 62); solid(p, [[70, 30], [170, 62], [104, -128], [40, -128]]); });
def('!', 220, (p) => { dot(p, 110, 62); solid(p, [[74, 200], [146, 200], [174, 700], [46, 700]]); });
def('?', 470, (p) => { dot(p, 220, 62); stroke(p, [[[52, 560], [90, 630], [150, 652], [222, 652]], [[222, 652], [330, 652], [384, 596], [384, 516]], [[384, 516], [384, 400], [220, 400], [220, 200]]], (t) => 100 - 10 * t, [18, 0]); });
def('·', 210, (p) => dot(p, 105, 300, 62));
def('-', 380, (p) => bar(p, 50, 330, 254, 92));
def('–', 560, (p) => bar(p, 40, 520, 258, 88));
def('—', 860, (p) => bar(p, 40, 820, 258, 88));
const tick = (p, x) => solid(p, [[x, 700], [x + 110, 700], [x + 66, 470], [x + 12, 470]]);
def("'", 200, (p) => tick(p, 45));
def('’', 200, (p) => tick(p, 45));
def('‘', 200, (p) => tick(p, 45));
def('"', 350, (p) => { tick(p, 45); tick(p, 195); });
def('“', 350, (p) => { tick(p, 45); tick(p, 195); });
def('”', 350, (p) => { tick(p, 45); tick(p, 195); });
const angle = (p, x, s) => { const f = (a) => (s > 0 ? x + a : x + 190 - a); solid(p, [[f(0), 250], [f(110), 430], [f(200), 430], [f(96), 250]]); solid(p, [[f(0), 250], [f(110), 70], [f(200), 70], [f(96), 250]]); };
def('«', 480, (p) => { angle(p, 30, 1); angle(p, 220, 1); });
def('»', 480, (p) => { angle(p, 50, -1); angle(p, 240, -1); });
def('(', 330, (p) => stroke(p, [[[276, 740], [120, 620], [106, 470], [106, 320]], [[106, 320], [106, 170], [120, 20], [276, -100]]], (t) => 70 + 34 * Math.sin(Math.PI * t)));
def(')', 330, (p) => stroke(p, [[[54, 740], [210, 620], [224, 470], [224, 320]], [[224, 320], [224, 170], [210, 20], [54, -100]]], (t) => 70 + 34 * Math.sin(Math.PI * t)));
def('/', 440, (p) => slash(p, 20, -60, 316, 740, 104));
def('+', 560, (p) => { bar(p, 50, 510, 256, 88); solid(p, [[236, 70], [324, 70], [324, 530], [236, 530]]); });
def('=', 560, (p) => { bar(p, 50, 510, 356, 82); bar(p, 50, 510, 162, 82); });
def('×', 520, (p) => { slash(p, 60, 110, 360, 490, 104); slash(p, 360, 110, 60, 490, 104); });
def('°', 330, (p) => ring(p, 165, 560, 140, 140, 74, 74));
def('%', 830, (p) => { ring(p, 196, 512, 172, 188, 84, 80); ring(p, 634, 188, 172, 188, 84, 80); slash(p, 210, 0, 520, 700, 96); });
def('→', 700, (p) => { bar(p, 40, 600, 256, 88); solid(p, [[400, 520], [520, 520], [672, 300], [566, 300]]); solid(p, [[400, 80], [520, 80], [672, 300], [566, 300]]); });
def('…', 630, (p) => { for (const x of [105, 315, 525]) dot(p, x, 62); });
def('&', 690, (p) => { stroke(p, [[[640, 20], [500, 160], [300, 380], [230, 460]], [[230, 460], [150, 560], [190, 656], [306, 656]], [[306, 656], [420, 656], [440, 540], [350, 468]], [[350, 468], [270, 404], [90, 350], [90, 190]], [[90, 190], [90, 90], [170, 44], [280, 44]], [[280, 44], [440, 44], [560, 170], [600, 340]]], () => 98); });

def('−', 560, (p) => bar(p, 50, 510, 256, 88));
def('•', 330, (p) => dot(p, 165, 300, 96));
def('*', 380, (p) => { for (const a of [90, 210, 330]) { const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]; solid(p, [[190 - s * 40, 560 + c * 40], [190 + s * 40, 560 - c * 40], [190 + c * 160 + s * 40, 560 + s * 160 - c * 40], [190 + c * 160 - s * 40, 560 + s * 160 + c * 40]]); } });
def('_', 500, (p) => bar(p, 0, 500, -140, 72));
def('|', 240, (p) => bar(p, 78, 162, -140, 900));
def('#', 640, (p) => { slash(p, 130, 0, 220, 700, 88); slash(p, 350, 0, 440, 700, 88); bar(p, 56, 590, 196, 84); bar(p, 78, 612, 430, 84); });
def('@', 900, (p) => { ring(p, 450, 270, 410, 410, 74, 74); ring(p, 440, 270, 170, 180, 80, 78); solid(p, [[540, 450], [624, 450], [624, 210], [540, 210]]); stroke(p, [[[582, 230], [582, 130], [700, 120], [790, 250]]], () => 80); });
def('€', 620, (p) => { stroke(p, arc(356, 236, 300, 52, 308).map((c) => c.map(([x, y]) => [x, y + 100])), () => 100, [16, 16]); bar(p, 34, 420, 378, 72); bar(p, 34, 400, 256, 72); });
def('←', 700, (p) => { bar(p, 100, 660, 256, 88); solid(p, [[300, 520], [180, 520], [28, 300], [134, 300]]); solid(p, [[300, 80], [180, 80], [28, 300], [134, 300]]); });
const tri = (p, x0, y0, x1, y1, x2, y2) => solid(p, [[x0, y0], [x1, y1], [x2, y2]]);
def('▾', 700, (p) => tri(p, 70, 500, 630, 500, 350, 100));
def('▼', 700, (p) => tri(p, 50, 560, 650, 560, 350, 70));
def('▲', 700, (p) => tri(p, 50, 70, 650, 70, 350, 560));
def('▶', 700, (p) => tri(p, 100, -20, 100, 660, 640, 320));
def('‹', 330, (p) => angle(p, 60, 1));
def('›', 330, (p) => angle(p, 60, -1));
def('✓', 640, (p) => { slash(p, 210, 40, 470, 600, 110); solid(p, [[60, 330], [170, 370], [320, 40], [210, 40]]); });
def('❚', 300, (p) => bar(p, 70, 230, -40, 680));
def('↻', 960, (p) => { stroke(p, arc(460, 320, 310, 40, 330), () => 110); tri(p, 540, 640, 890, 700, 820, 370); });
// ordinali: a e o piccole, in alto
for (const [ch, from] of [['ª', 'a'], ['º', 'o']]) { const g = G[from]; const p = path(); const k = 0.58; p.commands = g.p.commands.map((c) => { const o = { ...c }; for (const q of ['x', 'x1', 'x2']) if (o[q] !== undefined) o[q] *= k; for (const q of ['y', 'y1', 'y2']) if (o[q] !== undefined) o[q] = o[q] * k + 410; return o; }); G[ch] = { p, adv: g.adv * k }; }

// ---------------------------------------------------------------- accenti
const MARK = {
  grave: (p, x, y) => solid(p, [[x - 130, y + 170], [x - 6, y + 170], [x + 84, y], [x - 6, y]]),
  acute: (p, x, y) => solid(p, [[x + 130, y + 170], [x + 6, y + 170], [x - 84, y], [x + 6, y]]),
  circ: (p, x, y) => { solid(p, [[x - 150, y], [x - 54, y], [x + 40, y + 170], [x - 40, y + 170]]); solid(p, [[x + 150, y], [x + 54, y], [x - 40, y + 170], [x + 40, y + 170]]); },
  dier: (p, x, y) => { dot(p, x - 104, y + 80, 58); dot(p, x + 104, y + 80, 58); },
  cedil: (p, x) => stroke(p, [[[x + 6, 10], [x + 6, -40], [x + 90, -30], [x + 90, -110]], [[x + 90, -110], [x + 90, -190], [x - 10, -200], [x - 80, -168]]], () => 62),
};
const base = (ch) => G[ch] ?? (() => { const g = src.charToGlyph(ch); const p = path(); p.commands = g.path.commands.map((c) => ({ ...c })); return { p, adv: g.advanceWidth }; })();
const centre = (p) => { const b = p.getBoundingBox(); return (b.x1 + b.x2) / 2; };
const dress = (ch, from, mark) => { const g = base(from); const p = path(); let cmds = g.p.commands.map((c) => ({ ...c }));
  // la i perde il puntino sotto l'accento
  if (from === 'i') { const q = path(); stem(q, L, 0, X); cmds = q.commands; }
  p.commands = cmds; const up = from === from.toUpperCase(); MARK[mark](p, centre(p), mark === 'cedil' ? 0 : up ? 752 : 566); G[ch] = { p, adv: g.adv }; };
for (const [mark, set] of [['grave', 'àaèeìiòoùuÀAÈEÌIÒOÙU'], ['acute', 'áaéeíióoúuÁAÉEÍIÓOÚU'], ['circ', 'âaêeîiôoûuÂAÊEÎIÔOÛU'], ['dier', 'äaëeïiöoüuÄAËEÏIÖOÜU'], ['cedil', 'çcÇC']]) for (let i = 0; i < set.length; i += 2) dress(set[i], set[i + 1], mark);

// ---------------------------------------------------------------- tutto insieme
const glyphs = [src.glyphs.get(0)];
const add = (ch, p, adv) => glyphs.push(new opentype.Glyph({ name: `u${ch.codePointAt(0).toString(16)}`, unicode: ch.codePointAt(0), advanceWidth: Math.round(adv), path: p }));
add(' ', path(), 240);
G[' '] = { p: path(), adv: 240 };
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!G[ch]) { const g = src.charToGlyph(ch); add(ch, g.path, g.advanceWidth); }
// i numeri del Dangior sono larghi: stretti un poco stanno meglio nelle tabelle, e l'altezza non cambia
const TIGHT = 0.9;
const tight = (p) => { p.commands.forEach((c) => { for (const k of ['x', 'x1', 'x2']) if (c[k] !== undefined) c[k] = 265 + (c[k] - NUM / 2) * TIGHT; }); return p; };
for (const ch of '69') { tight(G[ch].p); G[ch].adv = 530; }
for (const ch of '01234578') { // i numeri del Dangior, tutti larghi uguale: così le colonne restano in riga
  const g = src.charToGlyph(ch); const b = g.getBoundingBox(); const p = path(); const dx = NUM / 2 - (b.x1 + b.x2) / 2; p.commands = g.path.commands.map((c) => { const o = { ...c }; for (const k of ['x', 'x1', 'x2']) if (o[k] !== undefined) o[k] += dx; return o; }); add(ch, tight(p), 530); }
for (const [ch, g] of Object.entries(G)) add(ch, g.p, g.adv);
/** Allarga i contorni di d unità verso fuori (e i vuoti verso dentro): il grassetto. */
function bolder(p, d) {
  const out = path();
  // alcune lettere del Dangior sono disegnate nel verso opposto: comanda il contorno più grande
  let turn = [], most = 0;
  for (const c of [...p.commands, { type: 'M' }]) {
    if (c.type === 'M' && turn.length) { const a = area(turn); if (Math.abs(a) > Math.abs(most)) most = a; turn = []; }
    if (c.x !== undefined) { if (c.type === 'C') turn.push([c.x1, c.y1], [c.x2, c.y2]); turn.push([c.x, c.y]); }
  }
  if (most > 0) d = -d;
  let list = [];
  const flush = () => {
    if (list.length < 2) { list = []; return; }
    // punti sulla curva e maniglie: v[i] arriva dal precedente con (a, b)
    const v = list.map((c) => ({ x: c.x, y: c.y, a: c.type === 'C' ? [c.x1, c.y1] : null, b: c.type === 'C' ? [c.x2, c.y2] : null }));
    // un punto finale uguale al primo è solo la chiusura
    const last = v[v.length - 1];
    if (Math.hypot(last.x - v[0].x, last.y - v[0].y) < 0.6 && v.length > 2) { v[0].a = last.a; v[0].b = last.b; v.pop(); }
    const n = v.length;
    const unit = (x, y) => { const m = Math.hypot(x, y); return m > 0.4 ? [x / m, y / m] : null; };
    const move = v.map((q, i) => {
      const prev = v[(i + n - 1) % n], next = v[(i + 1) % n];
      const into = (q.b && unit(q.x - q.b[0], q.y - q.b[1])) || (q.a && unit(q.x - q.a[0], q.y - q.a[1])) || unit(q.x - prev.x, q.y - prev.y) || [1, 0];
      const from = (next.a && unit(next.a[0] - q.x, next.a[1] - q.y)) || (next.b && unit(next.b[0] - q.x, next.b[1] - q.y)) || unit(next.x - q.x, next.y - q.y) || into;
      // fuori sta a sinistra di chi percorre il contorno in senso orario
      const [n1, n2] = [[-into[1], into[0]], [-from[1], from[0]]];
      const k = Math.max(0.55, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
      return [((n1[0] + n2[0]) / k) * d, ((n1[1] + n2[1]) / k) * d];
    });
    v.forEach((q, i) => {
      const [mx, my] = move[i];
      if (!i) return out.moveTo(q.x + mx, q.y + my);
      seg(v[i], i);
    });
    seg(v[0], 0);
    out.close();
    function seg(q, i) {
      const [mx, my] = move[i], [px, py] = move[(i + n - 1) % n];
      if (q.a) out.curveTo(q.a[0] + px, q.a[1] + py, q.b[0] + mx, q.b[1] + my, q.x + mx, q.y + my);
      else if (i) out.lineTo(q.x + mx, q.y + my);
    }
    list = [];
  };
  for (const c of p.commands) { if (c.type === 'M') flush(); if (c.type === 'Z') flush(); else list.push(c); }
  flush();
  return out;
}
const write = (styleName, weight, list) => {
  const font = new opentype.Font({ familyName: 'Sgreeners', styleName, unitsPerEm: 1000, ascender: 960, descender: -240, designer: 'Tommaso Pedretti (Dangior); minuscole e segni aggiunti per i Bolo Sgreeners', glyphs: list });
  font.tables.os2.usWeightClass = weight;
  require('node:fs').writeFileSync(`${OUT}/Sgreeners-${styleName}.otf`, Buffer.from(font.toArrayBuffer()));
};
write('Regular', 400, glyphs);
write('Bold', 700, glyphs.map((g) => new opentype.Glyph({ name: g.name, unicode: g.unicode, advanceWidth: g.advanceWidth + (g.path.commands.length && !/\d/.test(String.fromCodePoint(g.unicode ?? 32)) ? 14 : 0), path: g.path.commands.length ? bolder(g.path, 15) : g.path })));
console.log(glyphs.length, 'segni, due pesi');
