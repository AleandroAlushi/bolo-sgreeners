/**
 * Le maglie appese: ognuna è un telo simulato (cloth.ts) tenuto da due mollette a una corda. Un solo
 * disegno WebGL per tutte: si muovono e si disegnano solo quelle in vista, e da ferme non consumano.
 * Lo usano lo spogliatoio (jersey-line.tsx) e il retro del quadro del giocatore (jersey-flip.tsx).
 */
import { Cloth } from "./cloth";
import { CORDA, FS, OMBRA, QUAD, SAGOMA, SFOCA, VS } from "./cloth-gl";
import { Mesh, lookAt, model, mul, perspective, program, upload, type Drawable, type M4, type V3 } from "./gl";
import { Pace } from "./pace";
import { shirtArt, shirtCut, type ShirtCut, type ShirtPrint } from "./shirt-art";

export interface HungShirt {
  print: ShirtPrint;
  /** centro in pixel, lungo tutta la corda */
  x: number;
}
export interface LineOptions {
  /** pixel per un'unità di stoffa */
  unit: number;
  /** altezza della corda, in pixel dall'alto, per ogni x */
  rope: (x: number) => number;
  /** da dove a dove va la corda */
  span: [number, number];
  /** dove la corda è agganciata al muro */
  hooks: number[];
  calm: boolean;
  /** il telefono non sta dietro nemmeno alla risoluzione più bassa */
  tired?: () => void;
}
export interface Line {
  /** scorre la corda: le maglie restano indietro e dondolano */
  scroll(left: number): void;
  /** qualcuno tocca la stoffa */
  touch(clientX: number, clientY: number): void;
  /** un colpo d'aria su tutte */
  gust(force: number): void;
  /** tutto quello a cui sono appese accelera di lato */
  sway(ax: number): void;
  /**
   * Fotografa le maglie una per una, con il loro pezzo di corda e la loro ombra: poi si mostrano le foto e la pagina
   * scorre senza disegnare niente. wide: quanti pixel di corda per ognuna.
   */
  photos(wide: (i: number) => [from: number, to: number], each: (i: number, photo: HTMLCanvasElement) => void): Promise<void>;
  destroy(): void;
}

interface Item extends HungShirt {
  n: number;
  /** la stoffa, da quando si è vista la prima volta */
  body: { cloth: Cloth; vao: WebGLVertexArrayObject; buffers: WebGLBuffer[] } | null;
  tex: WebGLTexture | null;
  half: number;
  calm: number;
  /** centro della stoffa (in unità) e inclinazione della corda */
  at: { y: number; tilt: number };
}

type Sewn = Item & { body: NonNullable<Item["body"]> };

const FAR = 13;

/**
 * Le pieghe di una maglia appesa: scendono a ventaglio dalle due mollette, si allargano verso l'orlo, e in
 * mezzo la stoffa fa la pancia. Ogni maglia ha le sue.
 */
export function folds(n: number, pegs: [number, number][]) {
  const a = n * 1.7;
  return (u: number, v: number) => {
    let z = 0.1 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - pegs[0][0]) / (pegs[1][0] - pegs[0][0])))) * Math.exp(-(((v - 0.2) / 0.22) ** 2));
    pegs.forEach(([pu, pv], k) => {
      const dv = v - pv + 0.09;
      const angle = Math.atan2((u - pu) * 0.8, Math.max(0.02, dv));
      const far = Math.hypot(u - pu, dv);
      z += 0.062 * Math.sin(angle * (9.5 + Math.sin(a + k) * 1.5) + a * (k + 1)) * Math.min(1, far * 3.2) * Math.exp(-far * 0.7);
    });
    // verso l'orlo le pieghe diventano poche e larghe
    return z + 0.075 * v * v * Math.sin(u * (13 + 2 * Math.sin(a)) + 1.2 * Math.sin(v * 2.6 + a) + a);
  };
}

/** Dove c'è stoffa, sulla griglia della simulazione: la sagoma un poco allargata, il bordo netto lo dà il disegno. */
function shape(cut: ShirtCut, nx: number, ny: number) {
  const c = document.createElement("canvas");
  [c.width, c.height] = [cut.w / 4, cut.h / 4];
  const k = c.getContext("2d", { willReadFrequently: true })!;
  k.scale(0.25, 0.25);
  k.lineWidth = Math.max(cut.w / nx, cut.h / ny) * 2.6;
  k.lineJoin = "round";
  k.fill(cut.outline);
  k.stroke(cut.outline);
  const { data, width, height } = k.getImageData(0, 0, c.width, c.height);
  return (u: number, v: number) => data[(Math.min(height - 1, Math.floor(v * height)) * width + Math.min(width - 1, Math.floor(u * width))) * 4 + 3] > 100;
}
const ready: Partial<Record<ShirtPrint["kind"], { inside: (u: number, v: number) => boolean; settled: Cloth }>> = {};

/** Una maglia di stoffa. La prima di ogni tipo si assesta davvero, le altre partono da quella posa. */
function makeShirt(kind: ShirtPrint["kind"], n: number) {
  const cut = shirtCut(kind);
  const [nx, ny] = kind === "maglietta" ? [42, 38] : [28, 38];
  const build = (inside: (u: number, v: number) => boolean) =>
    new Cloth({
      width: cut.width,
      height: cut.height,
      nx,
      ny,
      // ogni molletta stringe un pezzetto di stoffa, non un punto
      pins: cut.pegs.flatMap(([u, v]): [number, number][] => [[u - 0.022, v], [u, v], [u + 0.022, v], [u, v - 0.02]]),
      slack: 0.02,
      stiff: kind === "maglietta" ? 0.2 : 0.14,
      hold: 0.012,
      weight: 0.7,
      relief: folds(n, cut.pegs),
      inside,
    });
  let first = ready[kind];
  if (!first) {
    const inside = shape(cut, nx, ny);
    const settled = build(inside);
    settled.settle(45, 4);
    first = ready[kind] = { inside, settled };
  }
  const cloth = build(first.inside);
  cloth.adopt(first.settled);
  cloth.settle(6, 4);
  return cloth;
}

export function hangShirts(canvas: HTMLCanvasElement, shirts: HungShirt[], o: LineOptions): Line | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  const fabric = program(gl, VS, FS);
  const solid = program(gl, VS, CORDA);
  const flat = program(gl, VS, SAGOMA);
  const blur = program(gl, QUAD, SFOCA);
  const shadow = program(gl, QUAD, OMBRA);
  const U = o.unit;

  // ---- le maglie: qui solo dove stanno; la stoffa si cuce la prima volta che si vedono (sew)
  const items: Item[] = shirts.map((s, n) => {
    const cut = shirtCut(s.print.kind);
    // la maglia pende dalla corda: il centro sta sotto le mollette, inclinato come la corda lì
    const dx = (0.5 - cut.pegs[0][0]) * cut.width * U;
    const tilt = Math.atan2(o.rope(s.x - dx) - o.rope(s.x + dx), 2 * dx);
    const under = (o.rope(s.x - dx) + o.rope(s.x + dx)) / 2 / U;
    const y = -under - (0.5 - cut.pegs[0][1]) * cut.height;
    return { ...s, n, body: null, tex: null, half: (cut.width * U) / 2, calm: 0, at: { y, tilt } };
  });
  const sew = (it: Item) => {
    const cloth = makeShirt(it.print.kind, it.n);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buffers = [cloth.pos, cloth.normal, cloth.uv, cloth.crease].map((data, k) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, k === 2 ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, [3, 3, 2, 1][k], gl.FLOAT, false, 0, 0);
      return b;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cloth.index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    it.body = { cloth, vao, buffers };
    if (!o.calm) cloth.gust(it.n % 2 ? 0.7 : 1);
    return print(it);
  };

  // ---- corda, ganci e mollette
  const ropeMesh = new Mesh();
  const pts: V3[] = [];
  for (let x = o.span[0]; x <= o.span[1]; x += 5) pts.push([x / U, -o.rope(x) / U, 0]);
  ropeMesh.tube(pts, 0.021, 8);
  const rope = upload(gl, ropeMesh);
  const iron = upload(
    gl,
    o.hooks.reduce((m, x) => {
      const y = -o.rope(x) / U;
      const c: V3[] = [[x / U, y + 0.09, -0.12], [x / U, y + 0.09, 0.02]];
      for (let a = 0; a <= 14; a++) {
        const t = Math.PI / 2 - (a / 14) * Math.PI * 1.5;
        c.push([x / U + Math.cos(t) * 0.055, y + 0.03 + Math.sin(t) * 0.06, 0.03]);
      }
      return m.tube(c, 0.017, 8);
    }, new Mesh()),
  );
  const peg = upload(gl, new Mesh().box(0.085, 0.33, 0.05, 0.012));
  const slot = upload(gl, new Mesh().box(0.018, 0.13, 0.02, 0.004));
  const spring = new Mesh();
  const coil: V3[] = [];
  for (let a = 0; a <= 44; a++) {
    const t = (a / 11) * Math.PI * 2;
    coil.push([Math.cos(t) * 0.052, (a / 44 - 0.5) * 0.04, Math.sin(t) * 0.04]);
  }
  const wire = upload(gl, spring.tube(coil, 0.008, 6));

  // ---- ombra sul muro
  const SW = 512;
  const SH = 256;
  const soft = [0, 1].map(() => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SW, SH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex };
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let wide = 1;
  let tall = 1;
  let left = 0;
  let speed = 0;
  let raf = 0;
  let dead = false;
  let drawn = 0;
  /** la corda è in vista, o quasi: solo allora si cuce e si muove */
  let near = false;
  /** si stanno facendo le foto: niente altro si muove */
  let photo = false;
  const wideOf = (f: (i: number) => [number, number], i: number) => f(i);

  const seen = () => items.filter((it) => it.x + it.half * 1.25 > left && it.x - it.half * 1.25 < left + wide);
  const print = (it: Item) =>
    shirtArt(it.print).then((art) => {
      if (dead) return;
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      it.tex = tex;
      wake();
    });

  const draw = () => {
    const [w, h] = [wide / U, tall / U];
    // il mondo ha lo zero in alto a sinistra della corda; la telecamera guarda il pezzo in vista
    const cx = (left + wide / 2) / U;
    const vp = mul(perspective(2 * Math.atan(h / 2 / FAR), w / h, 1, 40), lookAt([cx, -h / 2, FAR], [cx, -h / 2, 0]));
    const now = seen();
    const place = (it: Item): M4 => mul(vp, model([it.x / U, it.at.y, 0], [1, 1, 1], 0, (it.at.tilt * 180) / Math.PI));
    const cloth = (p: typeof fabric, it: Sewn) => {
      gl.uniformMatrix4fv(p.u("uM"), false, place(it));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, it.tex);
      gl.uniform1i(p.u("uTex"), 0);
      gl.bindVertexArray(it.body.vao);
      gl.drawElements(gl.TRIANGLES, it.body.cloth.index.length, gl.UNSIGNED_SHORT, 0);
    };
    const mesh = (p: typeof solid, d: Drawable, m: M4) => {
      gl.uniformMatrix4fv(p.u("uM"), false, m);
      gl.bindVertexArray(d.vao);
      gl.vertexAttrib1f(3, 0);
      gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_SHORT, 0);
    };
    const ready = now.filter((it): it is Sewn => Boolean(it.tex && it.body));
    for (const { body } of ready)
      [body.cloth.pos, body.cloth.normal, null, body.cloth.crease].forEach((data, k) => {
        if (!data) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, body.buffers[k]);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      });
    const pegs = ready.flatMap((it) =>
      shirtCut(it.print.kind).pegs.map(([u]) => {
        const x = it.x + (u - 0.5) * shirtCut(it.print.kind).width * U;
        return { m: mul(vp, model([x / U, -o.rope(x) / U - 0.035, 0.075], [1, 1, 1], 0, (it.at.tilt * 180) / Math.PI + (u < 0.5 ? 3 : -4))) };
      }),
    );
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);

    gl.viewport(0, 0, SW, SH);
    gl.clearColor(0, 0, 0, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, soft[0].fb);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // niente texture dell'ombra legata mentre ci si disegna dentro
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(flat.p);
    gl.uniform1f(flat.u("uFoto"), 1);
    for (const it of ready) cloth(flat, it);
    gl.uniform1f(flat.u("uFoto"), 0);
    mesh(flat, rope, vp);
    gl.disable(gl.BLEND);
    gl.useProgram(blur.p);
    gl.bindVertexArray(null);
    for (const [from, to, x, y] of [
      [0, 1, 0.05 / w, 0],
      [1, 0, 0, 0.05 / h],
    ]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, soft[to].fb);
      gl.bindTexture(gl.TEXTURE_2D, soft[from].tex);
      gl.uniform2f(blur.u("uPasso"), x / 2.4, y / 2.4);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(shadow.p);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, soft[0].tex);
    gl.uniform2f(shadow.u("uSposta"), 0.13 / w, -0.16 / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(solid.p);
    gl.uniform1i(solid.u("uMat"), 1);
    if (o.hooks.length) mesh(solid, iron, vp);
    gl.uniform1i(solid.u("uMat"), 0);
    mesh(solid, rope, vp);
    gl.useProgram(fabric.p);
    gl.uniform1f(fabric.u("uRod"), 0);
    for (const it of ready) {
      const cut = shirtCut(it.print.kind);
      gl.uniform2f(fabric.u("uSize"), cut.width, cut.height);
      // la canotta è tessuto tecnico, appena lucido; la maglietta è cotone
      gl.uniform1f(fabric.u("uNylon"), it.print.kind === "canotta" ? 0.95 : 0);
      gl.uniform1f(fabric.u("uMaglia"), it.print.kind === "canotta" ? 0.2 + it.n : 0);
      gl.uniform1i(fabric.u("uPinCount"), 2);
      cut.pegs.forEach(([u, v], k) => gl.uniform2f(fabric.u(`uPins[${k}]`), u, v));
      cloth(fabric, it);
    }
    gl.useProgram(solid.p);
    for (const { m } of pegs) {
      gl.uniform1i(solid.u("uMat"), 3);
      mesh(solid, peg, m);
      gl.uniform1i(solid.u("uMat"), 2);
      mesh(solid, slot, mul(m, model([0, -0.09, 0.018], [1, 1, 1])));
      gl.uniform1i(solid.u("uMat"), 1);
      mesh(solid, wire, mul(m, model([0, 0.03, 0], [1, 1, 1])));
    }
    gl.bindVertexArray(null);
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    // un passo ogni sessantesimo di secondo, anche sugli schermi a 120
    if (now - drawn < 13) return;
    drawn = now;
    pace.tick(now);
    let moving = false;
    let sewn = false;
    for (const it of seen()) {
      if (!it.body) {
        // una per fotogramma; se il telefono fatica, non mentre il dito scorre: la pagina non si ferma ad aspettarle
        if (!sewn && (pace.easy || Math.abs(speed) < 0.12)) void sew(it);
        sewn = moving = true;
        continue;
      }
      if (it.calm > 20) continue;
      const energy = it.body.cloth.step(3);
      it.calm = energy < 4e-9 ? it.calm + 1 : 0;
      it.body.cloth.shade();
      moving = true;
    }
    draw();
    if (!moving && speed === 0) {
      cancelAnimationFrame(raf);
      raf = 0;
      pace.rest();
      ahead();
    }
    speed = 0;
  };
  /** a scena ferma si cuce la maglia più vicina fra quelle ancora da vedere: scorrendo sono già pronte */
  let early = 0;
  const ahead = () => {
    clearTimeout(early);
    early = window.setTimeout(() => {
      if (raf || dead || !near || photo) return;
      const c = left + wide / 2;
      const next = items.filter((it) => !it.body).sort((a, b) => Math.abs(a.x - c) - Math.abs(b.x - c))[0];
      if (!next) return;
      void sew(next);
      ahead();
    }, 140);
  };
  function wake() {
    if (raf || dead || !near || photo) return;
    raf = requestAnimationFrame(tick);
  }
  const stir = (f: (c: Cloth) => void) => {
    if (!o.calm)
      seen().forEach((it) => {
        it.calm = 0;
        if (it.body) f(it.body.cloth);
      });
    wake();
  };

  const pace = new Pace([2, 1.5, 1.15], (done) => {
    if (done) o.tired?.();
    else size();
  });
  const size = () => {
    if (!canvas.clientWidth) return;
    const d = pace.ratio;
    [wide, tall] = [canvas.clientWidth, canvas.clientHeight];
    canvas.width = Math.round(wide * d);
    canvas.height = Math.round(tall * d);
    draw();
    wake();
  };
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  const io = new IntersectionObserver(
    ([e]) => {
      near = e.isIntersecting;
      if (near) return wake();
      cancelAnimationFrame(raf);
      raf = 0;
    },
    { rootMargin: "300px 0px" },
  );
  io.observe(canvas);
  size();

  let last = 0;
  return {
    scroll(to) {
      const d = (to - left) / U;
      left = to;
      speed = d;
      // conta quanto cambia la velocità, non quanto si scorre
      const a = Math.max(-0.05, Math.min(0.05, (d - last) * 0.32));
      last = d;
      stir((c) => c.sway(a, Math.abs(a) * 0.35));
    },
    touch(cx, cy) {
      const r = canvas.getBoundingClientRect();
      const x = cx - r.left + left;
      const it = seen().find((q) => Math.abs(q.x - x) < q.half);
      if (!it?.body || o.calm) return;
      const cut = shirtCut(it.print.kind);
      const u = (x - it.x) / (cut.width * U) + 0.5;
      const v = 0.5 - (-(cy - r.top) / U - it.at.y) / (cut.height);
      it.body.cloth.poke(u, v, 0.045);
      it.calm = 0;
      wake();
    },
    gust: (f) => stir((c) => c.gust(f)),
    sway: (a) => stir((c) => c.sway(a, Math.abs(a) * 0.5)),
    async photos(wide, each) {
      cancelAnimationFrame(raf);
      raf = 0;
      photo = true;
      const back = left;
      for (const it of items) {
        // le vicine entrano appena nella foto con la loro ombra: servono anche loro
        for (const q of items.slice(Math.max(0, it.n - 1), it.n + 2)) if (!q.body) await sew(q);
        if (dead) return;
        const [a, b] = wideOf(wide, it.n);
        left = (a + b) / 2 - canvas.clientWidth / 2;
        draw();
        const c = document.createElement("canvas");
        const k = canvas.width / canvas.clientWidth;
        c.width = Math.round((b - a) * k);
        c.height = canvas.height;
        c.getContext("2d")!.drawImage(canvas, Math.round((a - left) * k), 0, c.width, c.height, 0, 0, c.width, c.height);
        each(it.n, c);
        // un respiro fra una e l'altra
        await new Promise((ok) => setTimeout(ok, 16));
        if (dead) return;
      }
      left = back;
    },
    destroy() {
      dead = true;
      clearTimeout(early);
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
