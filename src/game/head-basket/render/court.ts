/**
 * Il palazzetto visto di lato: tribune con il pubblico, luci, cartelloni, parquet in prospettiva
 * con l'area verde Sgreeners, la linea da 3 e il cerchio di centrocampo. Si disegna una volta sola
 * su una tela a parte e poi si copia a ogni fotogramma.
 */
import { ARC, BOARD_X, FLOOR, H, W } from "../config";

export function drawCourt(c: CanvasRenderingContext2D, font: string) {
  const TOP = FLOOR - 50; // fondo del parquet, dietro ai giocatori

  // parete del palazzetto
  const wall = c.createLinearGradient(0, 0, 0, TOP);
  wall.addColorStop(0, "#040604");
  wall.addColorStop(0.5, "#0b160e");
  wall.addColorStop(1, "#14291a");
  c.fillStyle = wall;
  c.fillRect(0, 0, W, TOP);

  // fari dal soffitto
  for (let i = 0; i < 7; i++) {
    const x = 90 + i * 183;
    const g = c.createRadialGradient(x, -10, 0, x, -10, 300);
    g.addColorStop(0, "rgba(255,250,225,.20)");
    g.addColorStop(1, "rgba(255,250,225,0)");
    c.fillStyle = g;
    c.fillRect(x - 300, 0, 600, 320);
    c.fillStyle = "rgba(255,252,235,.9)";
    c.beginPath();
    c.ellipse(x, 6, 22, 5, 0, 0, Math.PI * 2);
    c.fill();
  }

  // tribune: file di tifosi in ombra, qualcuno con la sciarpa verde
  for (let row = 0; row < 5; row++) {
    const y = TOP - 70 - row * 40;
    c.fillStyle = `rgba(0,0,0,${0.38 - row * 0.06})`;
    c.fillRect(0, y, W, 40);
    for (let x = 8 + (row % 2) * 17; x < W; x += 34) {
      const h = (x * 7 + row * 13) % 7;
      const tone = ["#13261a", "#183020", "#0f2015", "#1c3724", "#11241a", "#20402a", "#162c1e"][h];
      c.fillStyle = tone;
      c.beginPath();
      c.arc(x, y + 14, 10, 0, Math.PI * 2);
      c.fill();
      c.fillRect(x - 12, y + 22, 24, 18);
      if (h === 3) {
        c.fillStyle = "rgba(94,209,106,.55)";
        c.fillRect(x - 12, y + 22, 24, 4);
      }
    }
  }

  // cartelloni a bordo campo
  c.fillStyle = "#040704";
  c.fillRect(0, TOP - 24, W, 24);
  const led = c.createLinearGradient(0, TOP - 24, 0, TOP);
  led.addColorStop(0, "rgba(94,209,106,.18)");
  led.addColorStop(1, "rgba(94,209,106,0)");
  c.fillStyle = led;
  c.fillRect(0, TOP - 24, W, 24);
  c.fillStyle = "#5ed16a";
  c.fillRect(0, TOP - 24, W, 2);
  c.save();
  c.font = `18px ${font}`;
  c.textBaseline = "alphabetic";
  c.fillStyle = "rgba(124,240,106,.8)";
  for (let x = 10, i = 0; x < W; i++) {
    const s = i % 2 ? "HEAD BASKET  ·  " : "BOLO SGREENERS  ·  ";
    c.fillText(s, x, TOP - 6);
    x += c.measureText(s).width;
  }
  c.restore();

  // parquet
  const wood = c.createLinearGradient(0, TOP, 0, H);
  wood.addColorStop(0, "#8e5a2c");
  wood.addColorStop(0.35, "#bd7f3d");
  wood.addColorStop(1, "#dba05a");
  c.fillStyle = wood;
  c.fillRect(0, TOP, W, H - TOP);
  for (let y = TOP, i = 0; y < H; y += 6 + i * 0.9, i++) {
    c.fillStyle = i % 2 ? "rgba(0,0,0,.06)" : "rgba(255,255,255,.05)";
    c.fillRect(0, y, W, 2);
  }
  // venature (sempre uguali: niente Math.random, così non cambiano a ogni ridisegno)
  for (let i = 0; i < 90; i++) {
    const x = (i * 211) % W;
    const y = TOP + ((i * 37) % (H - TOP));
    c.fillStyle = "rgba(60,30,10,.16)";
    c.fillRect(x, y, 1.5, 4 + ((y - TOP) / (H - TOP)) * 6);
  }
  // riflesso delle luci sul parquet
  for (let i = 0; i < 7; i++) {
    const x = 90 + i * 183;
    const g = c.createRadialGradient(x, FLOOR + 10, 0, x, FLOOR + 10, 120);
    g.addColorStop(0, "rgba(255,245,220,.13)");
    g.addColorStop(1, "rgba(255,245,220,0)");
    c.fillStyle = g;
    c.fillRect(x - 120, TOP, 240, H - TOP);
  }

  const midY = FLOOR;
  const ry = (H - TOP) / 2 + 2;
  const line = (w = 4, col = "rgba(255,255,255,.9)") => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  };
  for (const side of [0, 1]) {
    const o = side ? -1 : 1;
    const base = side ? W - 12 : 12;
    const hx = side ? W - (BOARD_X + 60) : BOARD_X + 60;
    // area pitturata (verde Sgreeners)
    c.beginPath();
    c.moveTo(base, TOP + 6);
    c.lineTo(hx + o * 170, TOP + 6);
    c.lineTo(hx + o * 170, H - 6);
    c.lineTo(base, H - 6);
    c.closePath();
    c.fillStyle = "rgba(46,130,62,.58)";
    c.fill();
    line(3);
    // lunetta dei tiri liberi
    c.beginPath();
    c.ellipse(hx + o * 170, midY, 60, ry - 8, 0, side ? Math.PI / 2 : -Math.PI / 2, side ? (Math.PI * 3) / 2 : Math.PI / 2);
    line(3);
    // linea da 3: arco in prospettiva attorno al canestro
    c.save();
    c.beginPath();
    c.rect(side ? hx - ARC - 20 : 0, TOP + 2, side ? W : hx + ARC + 20, H - TOP);
    c.clip();
    c.beginPath();
    c.ellipse(hx, midY, ARC, ry, 0, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,240,210,.09)";
    c.fill();
    line(5);
    c.restore();
    c.font = `24px ${font}`;
    c.textAlign = "center";
    c.fillStyle = "rgba(255,255,255,.9)";
    c.fillText("3 PT", hx + o * (ARC + 32), TOP + 24);
    c.fillStyle = "rgba(255,255,255,.55)";
    c.fillText("2 PT", hx + o * (ARC - 36), TOP + 24);
  }
  // centrocampo con il logo
  c.beginPath();
  c.moveTo(W / 2, TOP + 2);
  c.lineTo(W / 2, H);
  line(3);
  c.beginPath();
  c.ellipse(W / 2, midY, 112, ry - 6, 0, 0, Math.PI * 2);
  c.fillStyle = "rgba(94,209,106,.24)";
  c.fill();
  line(3);
  c.font = `32px ${font}`;
  c.textAlign = "center";
  c.fillStyle = "rgba(255,255,255,.65)";
  c.fillText("SGR", W / 2, midY + 11);

  c.fillStyle = "rgba(0,0,0,.25)";
  c.fillRect(0, H - 5, W, 5);
  const sh = c.createLinearGradient(0, TOP, 0, TOP + 34);
  sh.addColorStop(0, "rgba(0,0,0,.45)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = sh;
  c.fillRect(0, TOP, W, 34);
}
