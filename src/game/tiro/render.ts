/**
 * Disegna il campetto, il canestro, chi tira, il pubblico e il fuoco. I materiali sono quelli del resto del
 * sito (public/scene), qui su superfici vere (scenery.ts, shaders.ts), così la telecamera si muove.
 */
import { lookAt, mul, norm, perspective, program, project, type M4, type V3 } from "@/components/scene/gl";
import { crowd, NO_COURT, type CourtLevels } from "./career";
import type { PlaceId } from "./config";
import type { HumanPose } from "./human";
import type { Net } from "./net";
import { People, type Body } from "./people";
import { buildParts, CROWD_SIZE, seats, type Parts } from "./scenery";
import { FIRE_FS, FIRE_VS, FS, KIND, NET_FS, NET_VS, PLACE_INDEX, VS } from "./shaders";

export interface View {
  eye: V3;
  look: V3;
  fov: number;
  /** spostamento dell'inquadratura, in unità dello schermo */
  sx: number;
  sy: number;
}
export interface BallDraw {
  p: V3;
  spin: M3;
  a: number;
  hot: boolean;
  /** cuoio e cuciture */
  look: [V3, V3];
}
export type M3 = [number, number, number, number, number, number, number, number, number];
export interface Shadow {
  x: number;
  z: number;
  r: number;
  a: number;
}
export interface Flame {
  p: V3;
  v: V3;
  size: number;
  age: number;
  life: number;
  seed: number;
}
export interface Frame {
  view: View;
  /** chi gioca (0) e l'avversario (1) */
  who: { at: V3; yaw: number; pose: HumanPose; shirt: 0 | 1; look: Look; show: number }[];
  balls: BallDraw[];
  net: Net;
  shadows: Shadow[];
  flames: Flame[];
  /** quanto è acceso il fuoco e dove illumina il pavimento */
  fire: number;
  glow: [V3, number];
  clock: number;
  /** 0…1: quanto fa festa il pubblico */
  cheer: number;
  /** bonus acceso sul tabellone: quanti punti; 0 = spento */
  bonus: number;
}
const FLAMES = 184;
const I: M4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const at = (x: number, y: number, z: number): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
/** quello che ha addosso chi tira */
export interface Look {
  /** pallone: cuoio e cuciture */
  ball: [V3, V3];
  body: Body;
  head: string;
}
/** maglie del pubblico: i colori della squadra, qualcuno in bianco */
const SHIRTS = ["#2f8f2c", "#e8791c", "#eceae2", "#23262e", "#7dbddb", "#3aa237", "#f0a12a", "#eceae2"];
export const hex = (h: string): V3 => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)) as V3;

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly main;
  private readonly netProgram;
  private readonly fireProgram;
  private readonly people: People;
  private readonly parts: Parts;
  private place: PlaceId = "palestra";
  private court: CourtLevels = NO_COURT;
  private readonly tex: Record<string, WebGLTexture> = {};
  private readonly netVao: WebGLVertexArrayObject;
  private readonly netBuf: WebGLBuffer;
  private readonly fireVao: WebGLVertexArrayObject;
  private readonly fireBuf: WebGLBuffer;
  private readonly fireData = new Float32Array(FLAMES * 6);
  private readonly aniso: EXT_texture_filter_anisotropic | null;
  /** risoluzione: scende da sola se il telefono non sta dietro */
  private quality = 2;
  private dead = false;
  private warm = false;
  vp: M4 = I;
  loaded: Promise<void>;

  static create(canvas: HTMLCanvasElement, net: Net): Renderer | null {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
    if (!gl) return null;
    try {
      return new Renderer(canvas, gl, net);
    } catch (e) {
      console.error(e);
      return null;
    }
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
    net: Net,
  ) {
    this.gl = gl;
    this.main = program(gl, VS, FS);
    this.netProgram = program(gl, NET_VS, NET_FS);
    this.fireProgram = program(gl, FIRE_VS, FIRE_FS);
    this.people = new People(gl);
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    this.parts = buildParts(gl);

    this.netVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.netVao);
    this.netBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.netBuf);
    gl.bufferData(gl.ARRAY_BUFFER, net.mesh.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, net.index, gl.STATIC_DRAW);

    this.fireVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.fireVao);
    this.fireBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fireBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.fireData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.bindVertexArray(null);

    // finché le immagini non arrivano, un colore pieno al loro posto
    this.loaded = Promise.all([
      this.load("muro", "/scene/mattoni.webp", [150, 70, 45]),
      this.load("resina", "/scene/resina.webp", [45, 110, 84]),
      this.load("fin", "/scene/finestre.webp", [70, 90, 95]),
      this.load("ring", "/scene/ringhiera.webp", [0, 0, 0, 0]),
      this.load("legno", "/scene/legno.webp", [150, 105, 65]),
      this.load("logo", "/brand/logo.png", [0, 0, 0, 0]),
      this.people.loaded,
    ]).then(() => {});
  }

  private load(key: string, src: string, color: number[]) {
    const { gl } = this;
    const t = (this.tex[key] = gl.createTexture()!);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([color[0], color[1], color[2], color[3] ?? 255]));
    return new Promise<void>((done) => {
      const img = new Image();
      img.onerror = () => done();
      img.onload = () => {
        if (!this.dead) {
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        }
        done();
      };
      img.src = src;
    });
  }

  /** la maglia di chi tira: 0 il primo, 1 l'avversario */
  dress(who: 0 | 1, back: HTMLCanvasElement) {
    this.people.dress(`dietro${who}`, back);
  }
  front(who: 0 | 1, art: HTMLCanvasElement) {
    this.people.dress(`davanti${who}`, art);
  }

  /** Cambia campetto (e i suoi miglioramenti). La foto di Bologna si scarica solo se serve. */
  async scenery(place: PlaceId, court: CourtLevels) {
    if ((place === "tetti" || place === "ponte") && !this.tex.foto) await this.load("foto", "/scene/bologna-sera.webp", [150, 80, 40]);
    this.place = place;
    this.court = court;
    const list = seats(court.tribune).slice(0, CROWD_SIZE[crowd(court)]);
    const data = new Float32Array(list.length * 8);
    list.forEach((p, i) => {
      const r = (k: number) => Math.abs(Math.sin((i + 1) * k * 12.9898) * 43758.5453) % 1;
      data.set([p[0] + (r(1) - 0.5) * 0.16, p[1], p[2], r(2), ...hex(SHIRTS[Math.floor(r(3) * SHIRTS.length)]), Math.atan2(-p[0], 5 - p[2]) * 0.7 + (r(4) - 0.5) * 0.3], i * 8);
    });
    this.people.seat(data);
  }

  private shown = 0;
  /** il "+5" dipinto sul tabellone quando il bonus è acceso */
  private number(n: number) {
    const { gl } = this;
    this.shown = n;
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const k = c.getContext("2d")!;
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-maglia").trim() || "sans-serif";
    k.lineWidth = 14;
    k.strokeStyle = "#f58a1f";
    k.beginPath();
    k.arc(128, 128, 112, 0, Math.PI * 2);
    k.fillStyle = "#0a2219e6";
    k.fill();
    k.stroke();
    k.fillStyle = "#ffb35c";
    k.font = `700 190px ${font}`;
    k.textAlign = "center";
    k.fillText(`+${n}`, 124, 192);
    const t = (this.tex.bonus ??= gl.createTexture()!);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  slower() {
    this.quality = Math.max(1, this.quality - 0.35);
  }

  get aspect() {
    return this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
  }

  /** dove cade un punto sullo schermo, in pixel */
  screen(p: V3): [number, number] {
    const q = project(this.vp, p);
    return [((q[0] + 1) / 2) * this.canvas.clientWidth, ((1 - q[1]) / 2) * this.canvas.clientHeight];
  }

  draw(f: Frame) {
    const { gl, canvas, parts, tex, court } = this;
    const { view, net } = f;
    const dpr = Math.min(this.quality, window.devicePixelRatio || 1);
    const [w, h] = [Math.max(1, Math.round(canvas.clientWidth * dpr)), Math.max(1, Math.round(canvas.clientHeight * dpr))];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.02, 0.05, 0.04, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const camera = lookAt(view.eye, view.look);
    const vp = (this.vp = mul(perspective(view.fov, w / h, 0.12, 80, view.sx, view.sy), camera));
    const indoor = this.place === "palestra";

    const { p, u } = this.main;
    const room = (find: (n: string) => WebGLUniformLocation | null) => {
      gl.uniformMatrix4fv(find("uVP"), false, vp);
      gl.uniform3fv(find("uEye"), view.eye);
      gl.uniform1f(find("uFuoco"), f.fire);
      gl.uniform1f(find("uLuci"), court.luci);
      gl.uniform1i(find("uLuogo"), PLACE_INDEX[this.place]);
      gl.uniform1i(find("tTex"), 0);
      gl.uniform1i(find("tMuro"), 1);
      gl.uniform1i(find("tFin"), 2);
      gl.uniform1i(find("tFoto"), 3);
    };
    const bind = (unit: number, t: WebGLTexture | undefined) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t ?? tex.muro);
    };
    bind(1, tex.muro);
    bind(2, tex.fin);
    bind(3, tex.foto);
    bind(0, tex.muro);
    gl.useProgram(p);
    room(u);
    gl.uniform4f(u("uBrace"), ...f.glow[0], f.glow[1]);
    const dark = new Float32Array(32);
    for (let i = 0; i < 8; i++) {
      const s = f.shadows[i];
      dark.set(s ? [s.x, s.z, s.r, s.a] : [0, 0, 1, 0], i * 4);
    }
    gl.uniform4fv(u("uOmbre[0]"), dark);
    const put = (name: string, kind: number, color: V3 = [1, 1, 1], gloss = 40, m: M4 = I) => {
      gl.uniform1i(u("uKind"), kind);
      gl.uniform3fv(u("uColor"), color);
      gl.uniform1f(u("uGloss"), gloss);
      gl.uniformMatrix4fv(u("uW"), false, m);
      gl.bindVertexArray(parts[name].vao);
      gl.drawElements(gl.TRIANGLES, parts[name].count, gl.UNSIGNED_SHORT, 0);
    };
    gl.uniform1f(u("uA"), 1);

    // ---- il posto
    if (indoor) {
      for (const name of ["wallBack", "wallLeft", "wallRight"]) put(name, KIND.wall);
      put("roof", KIND.roof);
      bind(0, tex.ring);
      if (!court.tribune) put("rail", KIND.print);
    } else {
      // il foglio del cielo copre lo schermo, lontano: si costruisce dagli assi della telecamera
      const t = Math.tan(view.fov / 2) * 60;
      const [cx, cy, cz] = [0, 1, 2].map((r): V3 => [camera[r], camera[4 + r], camera[8 + r]]);
      const wide = t * (w / h);
      const c = [0, 1, 2].map((k) => view.eye[k] - cz[k] * 60 - cx[k] * wide * view.sx - cy[k] * t * view.sy);
      gl.depthMask(false);
      put("sky", KIND.sky, [1, 1, 1], 1, new Float32Array([...cx.map((v) => v * wide), 0, ...cy.map((v) => v * t), 0, ...cz, 0, ...c, 1]));
      gl.depthMask(true);
      if (this.place === "cortile") {
        for (const name of ["houses", "housesLeft", "housesRight"]) put(name, KIND.facade);
        put("rope", KIND.metal, hex("#9a9488"), 10);
        ["#e8e4da", "#cf5a2a", "#7fb2cc", "#e9e6de", "#3f8a3c", "#d9a441"].forEach((c, i) => put(`cloth${i}`, KIND.cloth, hex(c)));
        put("lowBrick", KIND.wall);
        put("coping", KIND.metal, hex("#8b8579"), 12);
      } else if (this.place === "itaca") put("dryWall", KIND.stone);
      else if (this.place === "tetti") {
        for (const name of ["parapet", "parapetL", "parapetR"]) put(name, KIND.wall);
        put("parapetTop", KIND.metal, hex("#a08d78"), 12);
      } else {
        put("towers", KIND.metal, hex("#c9c4b8"), 30);
        put("cables", KIND.metal, hex("#b4b0a6"), 40);
      }
    }
    bind(0, this.place === "ponte" ? tex.legno : tex.resina);
    put("floor", KIND.floor);

    // ---- tribune, fari, pubblico
    bind(0, tex.legno);
    if (court.tribune) {
      gl.uniform1f(u("uA"), 0);
      put(`stand${court.tribune}`, KIND.wood);
      gl.uniform1f(u("uA"), 1);
      put(`legs${court.tribune}`, KIND.metal, hex("#5b625f"), 30);
    }
    if (court.luci && !indoor) {
      put("poles", KIND.metal, hex("#59605e"), 30);
      put("lamps", KIND.lamp, [1, 0.95, 0.82], court.luci * 2.6);
    }

    // ---- il canestro: di legno e palo nudo all'inizio, poi vetro e imbottiture
    const blue = hex("#1c4fb4");
    const good = court.tabellone > 0;
    if (good || indoor) put("pillar", KIND.vinyl, indoor ? blue : hex("#1f7a35"), 22);
    else put("pole", KIND.metal, hex("#6d6f6a"), 24);
    if (good || indoor) put("post", KIND.metal, hex("#a3a49c"), 40);
    put("arm", KIND.metal, hex("#8d8f8a"), 40);
    if (good) {
      put("frame", KIND.metal, hex("#e6e6e0"), 60);
      put("pads", KIND.vinyl, indoor ? blue : hex("#1f7a35"), 26);
    } else {
      gl.uniform1f(u("uA"), 0.72);
      put("board", KIND.wood, hex("#d8d3c4"));
      gl.uniform1f(u("uA"), 1);
    }
    if (f.bonus) {
      const beat = 0.75 + 0.25 * Math.sin(f.clock * 7);
      put("frame", KIND.lamp, [1, 0.42, 0.04], 1.5 * beat);
    }
    put("square", KIND.metal, good ? hex("#ee8a1c") : hex("#b5452a"), 40);
    put("bracket", KIND.metal, hex("#e2571a"), 40);
    put("rim", KIND.metal, good ? hex("#f0641c") : hex("#c24a1c"), 70);

    // ---- palloni
    for (const b of f.balls) {
      if (b.a <= 0.01) continue;
      gl.uniform3fv(u("uColor2"), b.look[1]);
      gl.uniformMatrix3fv(u("uBall"), false, b.spin);
      gl.uniform1f(u("uA"), b.a);
      put("ball", KIND.ball, b.look[0], b.hot ? 1 : 0, at(...b.p));
    }
    gl.uniform1f(u("uA"), 1);

    if (f.bonus) {
      // il numero sul tabellone
      if (this.shown !== f.bonus) this.number(f.bonus);
      gl.useProgram(p);
      bind(0, tex.bonus);
      put("bonus", KIND.print, [1.6, 1.6, 1.6]);
    }

    // la luce principale viene da sopra la spalla di chi guarda, così le schiene non sono mai in ombra
    const to = norm([view.eye[0] - view.look[0], 0, view.eye[2] - view.look[2]]);
    const key = norm([to[0] * 0.62 - to[2] * 0.42, 0.78, to[2] * 0.62 + to[0] * 0.42]);
    this.people.crowd(room, key, f.clock, f.cheer);

    gl.useProgram(this.netProgram.p);
    room(this.netProgram.u);
    gl.uniform1i(this.netProgram.u("uRete"), court.retina);
    gl.bindVertexArray(this.netVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.netBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, net.ribbons(view.eye));
    gl.drawElements(gl.TRIANGLES, net.index.length, gl.UNSIGNED_SHORT, 0);

    // il vetro dopo quello che gli sta dietro
    if (good) {
      gl.useProgram(p);
      gl.depthMask(false);
      put("glass", KIND.glass);
      if (court.tabellone > 1) {
        bind(0, tex.logo);
        gl.uniform1f(u("uA"), 0.92);
        put("logo", KIND.print, [1.25, 1.25, 1.25]);
        gl.uniform1f(u("uA"), 1);
      }
      gl.depthMask(true);
    }

    for (const w of f.who) {
      const a = (w.yaw * Math.PI) / 180;
      const turn: M4 = new Float32Array([Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, w.at[0], w.at[1], w.at[2], 1]);
      const j = this.people.draw(room, key, turn, w.shirt, w.pose, w.look.body, w.show);
      if (w.show < 0.5 || w.look.head === "niente") continue;
      // cappelli: il modello è pensato attorno a una testa ovale, un po' più larga di quella vera
      gl.useProgram(p);
      bind(0, tex.legno);
      const t = j.head.turn;
      const K = 0.86;
      const up = 0.128;
      const o = [0, 1, 2].map((k) => j.head.at[k] + t[1][k] * up + t[2][k] * 0.012);
      const head = mul(turn, new Float32Array([...t[0].map((v) => v * K), 0, ...t[1].map((v) => v * K), 0, ...t[2].map((v) => v * K * 1.12), 0, ...o, 1]));
      const wear = (name: string, kind: number, color: string, gloss = 30) => put(name, kind, hex(color), gloss, head);
      const kind = w.look.head;
      if (kind === "fascia") wear("fascia", KIND.metal, "#f07818", 8);
      else if (kind === "corona") {
        wear("corona", KIND.metal, "#e8b32c", 60);
        wear("gemme", KIND.metal, "#c8202c", 90);
      } else if (kind === "colbacco") wear("colbacco", KIND.fur, "#6b4526");
      else if (kind === "tricorno") {
        wear("tricorno", KIND.metal, "#1d1a1c", 8);
        wear("gallone", KIND.metal, "#e0ae35", 50);
      } else if (kind === "casco") {
        wear("casco", KIND.metal, "#58c323", 70);
        wear("prese", KIND.metal, "#0d110f", 20);
      }
    }

    const halo: Flame[] =
      court.luci && !indoor ? [-7.32, 7.32].map((x) => ({ p: [x, 6.9, -3.3], v: [0, 0, 0], size: 1.5 + court.luci * 0.7, age: 0.35 + court.luci * 0.2, life: 1, seed: -1 })) : [];
    const flames = [...halo, ...f.flames];
    // il primo disegno prova anche il fuoco (invisibile): se no il telefono lo prepara a metà partita, con uno scatto
    if (!this.warm) flames.push({ p: view.look, v: [0, 0, 0], size: 0.01, age: 1, life: 1, seed: 0 });
    this.warm = true;
    if (flames.length) {
      const n = Math.min(FLAMES, flames.length);
      for (let i = 0; i < n; i++) {
        const f = flames[flames.length - n + i];
        this.fireData.set([f.p[0], f.p[1], f.p[2], f.size, f.age / f.life, f.seed], i * 6);
      }
      gl.useProgram(this.fireProgram.p);
      gl.uniformMatrix4fv(this.fireProgram.u("uVP"), false, vp);
      gl.uniform1f(this.fireProgram.u("uH"), h / Math.tan(view.fov / 2));
      gl.bindVertexArray(this.fireVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fireBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.fireData, 0, n * 6);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, n);
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }

  destroy() {
    this.dead = true;
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

/** ruota l'orientamento del pallone di w·dt */
export function spun(m: M3, w: V3, dt: number): M3 {
  const speed = Math.hypot(...w);
  if (speed < 1e-4) return m;
  const a = speed * dt;
  const [x, y, z] = norm(w);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const t = 1 - c;
  const r = [t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c];
  const o = new Array(9) as unknown as M3;
  for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) o[col * 3 + row] = r[row] * m[col * 3] + r[3 + row] * m[col * 3 + 1] + r[6 + row] * m[col * 3 + 2];
  return o;
}
