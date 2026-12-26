import type { SceneGame } from "./games";
import { Pace, setEffects } from "./pace";
import { BALL_GLSL, lookAt, Mesh, model, mul, norm, ortho, perspective, program, project, upload, type Drawable, type M4, type V3 } from "./gl";

const PITCH = 0.92;
const W = 4.4;
const TOWER = 8.2;
const SAG = 1.5;
const R = 0.62;

const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uVP, uM, uL;
out vec3 vW, vN, vO; out vec2 vT; out vec4 vS;
void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vN=mat3(uM)*aN; vO=aN; vT=aT; vS=uL*w; gl_Position=uVP*w; }`;
const FS = `
in vec3 vW, vN, vO; in vec2 vT; in vec4 vS; out vec4 o;
uniform vec3 uEye, uSun, uSunC, uSky, uLow, uColor, uFog; uniform int uKind; uniform float uSeed, uLit; uniform mat3 uBall;
uniform sampler2D tWood, tFloor; uniform sampler2DShadow tShadow; uniform float uFloor, uMirror; uniform vec3 uMid, uRim, uRimDir;
${BALL_GLSL}
float ombra(vec3 n){
  vec3 s=vS.xyz*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.;
  float b=.0012+.003*(1.-max(dot(n,uSun),0.)), a=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) a+=texture(tShadow,vec3(s.xy+vec2(x,y)/1024.,s.z-b));
  return a/9.;
}
void main(){
  vec3 n=normalize(vN), v=normalize(uEye-vW), base; float gloss=20., spec=.05, ao=1.;
  if(uKind==3){
    // il pavimento: prende l'ombra vera del ponte e si perde nel buio tutto attorno
    float s=ombra(vec3(0.,1.,0.)), r=length((vW-uMid)*vec3(1.15,0.,.82))/15.;
    float luce=exp(-r*r*2.1);
    vec3 f=uSeed>.5?pow(texture(tFloor,vW.xz*.085).rgb,vec3(2.2))*(uSunC*(.10+.30*s)+uSky*.2)*luce:uColor*(.35+.65*s)*luce;
    f*=uEsp*1.4; f=(f*(2.51*f+.03))/(f*(2.43*f+.59)+.14);
    float a=(uSeed>.5?.86:.62)*smoothstep(1.25,.35,r);
    o=vec4(pow(clamp(f,0.,1.),vec3(1./2.2))*a,a); return;
  }
  if(uKind==2){ vec3 q=transpose(uBall)*normalize(vO), m; base=cuoio(q,.6,m); n=normalize(uBall*m); gloss=22.; spec=.11; ao=.62+.38*smoothstep(-1.,.35,n.y); }
  else if(uKind==1){
    vec2 t=vec2(vT.x*.82+uSeed*.37,vT.y*.14+uSeed*.173);
    vec3 legno=pow(texture(tWood,t).rgb,vec3(2.2));
    float vena=texture(tWood,t*vec2(1.,2.6)+.31).g, bordo=min(min(vT.x,1.-vT.x)*9.,min(vT.y,1.-vT.y)*2.6);
    float vernice=smoothstep(.2,.36,vena*.62+min(bordo,1.)*.3-.16*texture(tWood,t*.4+.7).r);
    vec3 pitta=uColor*(.5+.95*dot(legno,vec3(.6)));
    base=uFloor>-50.?mix(legno*uColor*2.1,legno*.8,.12):mix(legno*1.05,pitta,vernice*.93); spec=uFloor>-50.?.12:mix(.02,.09,vernice); gloss=28.;
    ao=n.y>.3?1.:.62;
  } else { base=uColor; spec=.28; gloss=46.; }
  float s=ombra(n), d=max(dot(n,uSun),0.)*s; vec3 h=normalize(uSun+v);
  vec3 cielo=mix(uLow,uSky,n.y*.5+.5);
  float f=pow(1.-max(dot(n,v),0.),4.);
  vec3 c=base*(d*uSunC+cielo*ao)+uSunC*s*spec*pow(max(dot(n,h),0.),gloss)*3.+cielo*f*(spec*2.2);
  c+=base*uLit*(uFloor>-50.?1.1:.35);
  // controluce colorato: stacca il ponte dal fondo scuro
  c+=uRim*pow(1.-max(dot(n,v),0.),2.2)*(.25+.75*max(dot(n,uRimDir),0.));
  float nebbia=1.-exp(-max(length(uEye-vW)-uFogDa,0.)*.021);
  c=mix(c,uFog,nebbia);
  c*=uEsp;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  float a=uFloor>-50.?1.:smoothstep(-6.6,-3.2,vW.y);
  if(uMirror>.5) a*=uMirror*.5*exp(-(vW.y-uFloor)*.30);
  o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*a,a);
}`.replace("uniform float uSeed", "uniform float uFogDa, uEsp, uSeed");

interface Mood {
  sun: V3;
  sunC: V3;
  sky: V3;
  low: V3;
  fog: V3;
  esp: number;
  /** solo per gli aspetti nuovi, con il pavimento */
  rim?: V3;
  rimDir?: V3;
  floor?: "parquet" | "lucido";
  tower?: string;
  cable?: V3;
  planks?: string[];
  lost?: string;
}
export type Look = "foto" | "luci" | "palestra" | "buio";
const MOODS: Record<"day" | "dusk", Mood> = {
  day: { sun: norm([0.5, 0.95, 0.42]), sunC: [2.6, 2.3, 1.85], sky: [0.34, 0.44, 0.6], low: [0.2, 0.13, 0.09], fog: [0.3, 0.38, 0.5], esp: 0.62 },
  dusk: { sun: norm([0.75, 0.62, -0.42]), sunC: [3.9, 1.95, 0.8], sky: [0.4, 0.34, 0.36], low: [0.2, 0.11, 0.06], fog: [0.5, 0.24, 0.07], esp: 0.6 },
};

const lin = (hex: string): V3 => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2)) as V3;
/** gli aspetti senza la foto di Bologna */
const LOOKS: Record<Exclude<Look, "foto">, Mood> = {
  luci: { sun: norm([0.55, 0.9, 0.25]), sunC: [2.5, 2.45, 2.3], sky: [0.16, 0.24, 0.26], low: [0.05, 0.08, 0.05], fog: [0.01, 0.02, 0.02], esp: 0.66, rim: [0.2, 0.75, 0.62], rimDir: norm([-0.8, 0.35, -0.5]), floor: "lucido", tower: "#46545a", cable: [0.3, 0.33, 0.34], planks: ["#5cc6ea", "#62d08e", "#cfd84a", "#f59a35"], lost: "#5d6462" },
  palestra: { sun: norm([0.42, 1, 0.3]), sunC: [3.1, 2.75, 2.2], sky: [0.2, 0.24, 0.2], low: [0.12, 0.09, 0.05], fog: [0.02, 0.05, 0.03], esp: 0.64, rim: [0.22, 0.34, 0.2], rimDir: norm([-0.7, 0.5, -0.5]), floor: "parquet", tower: "#3b4a43", cable: [0.27, 0.28, 0.26], planks: ["#d8bd98", "#d8bd98"], lost: "#6a5644" },
  buio: { sun: norm([0.5, 1, 0.1]), sunC: [2.9, 2.85, 2.6], sky: [0.12, 0.2, 0.15], low: [0.03, 0.06, 0.04], fog: [0.01, 0.03, 0.02], esp: 0.66, rim: [0.28, 0.6, 0.34], rimDir: norm([-0.75, 0.45, -0.5]), floor: "lucido", tower: "#2c3833", cable: [0.34, 0.37, 0.34], planks: ["#dcc3a0", "#dcc3a0"], lost: "#5a4e42" },
};

const STOPS = ["#1f8f2c", "#6fae22", "#f09a12", "#ee6a06"].map(lin);
/** dalla prima giocata (verde) all'ultima (arancio), come i colori del logo */
function paint(t: number, stops = STOPS): V3 {
  const x = Math.min(0.999, Math.max(0, t)) * (stops.length - 1);
  const k = Math.floor(x);
  return stops[k].map((c, i) => c + (stops[k + 1][i] - c) * (x - k)) as V3;
}

export interface Bridge {
  pick(i: number): void;
  at(clientX: number, clientY: number): number;
  mood(m: "day" | "dusk"): void;
  destroy(): void;
}

/**
 * Il ponte della stagione in 3D: assi di legno verniciato (una per partita giocata), torri e cavi
 * d'acciaio, pallone di cuoio che ci rimbalza. Il fondo è trasparente: dietro c'è la foto di Bologna.
 * Restituisce null se il telefono non ha WebGL2.
 */
export function createBridge(canvas: HTMLCanvasElement, games: SceneGame[], opt: { look?: Look; mood: "day" | "dusk"; top: number; calm: boolean; wait: number; /** dopo ogni disegno; `still` quando non si muove più niente e il legno è caricato */ onDraw?: (still: boolean) => void }): Bridge | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const n = games.length;
  const last = Math.max(0, games.findLastIndex((g) => g.own !== null));
  const len = n * PITCH;
  const main = program(gl, VS, FS);
  const depth = program(gl, `layout(location=0) in vec3 aP; uniform mat4 uL,uM; void main(){ gl_Position=uL*uM*vec4(aP,1.); }`, "void main(){}");

  const zOf = (i: number) => -(i + 0.5) * PITCH;
  const cable = (z: number) => SAG + (TOWER - 0.5 - SAG) * Math.pow((2 * -z) / len - 1, 2);
  const E = W / 2 + 0.12;
  const look = opt.look && opt.look !== "foto" ? LOOKS[opt.look] : null;
  const slim = look !== null;
  const ground = look ? -3.1 : -99;
  const stops = look?.planks?.map(lin);
  // i cavi partono dalla cima delle torri e si aprono verso i lati, come nel logo
  const wide = (z: number) => E - (E - 0.24) * Math.pow(Math.abs((2 * -z) / len - 1), 2.4);
  const line = (x: (z: number) => number, y: (z: number) => number): V3[] => Array.from({ length: 49 }, (_, k) => [x((-k / 48) * len), y((-k / 48) * len), (-k / 48) * len]);
  const steel = new Mesh();
  for (const s of [-1, 1]) steel.tube(line((z) => s * wide(z), cable), slim ? 0.05 : 0.075).tube(line(() => s * E, () => -0.2), slim ? 0.07 : 0.09);
  const frame = new Mesh();
  for (const z of [0.25, -len - 0.25]) {
    for (const s of [-1, 1]) frame.tube([[s * (E + (look ? 0.5 : 0.75)), look ? ground : -7, z], [s * (E + 0.18), -0.2, z], [s * 0.2, TOWER, z]], look ? 0.15 : 0.2, 14);
    frame.tube([[-E * 0.56, TOWER * 0.42, z], [E * 0.56, TOWER * 0.42, z]], 0.13, 10).tube([[0, TOWER - 0.4, z], [0, TOWER + 1.5, z]], 0.12, 10);
  }
  const mSteel = upload(gl, steel);
  const mFrame = upload(gl, frame);
  const mPlank = upload(gl, new Mesh().box(W, 0.2, PITCH * 0.86, 0.035));
  const mBar = upload(gl, new Mesh().box(W + 0.2, 0.09, 0.12, 0.02));
  const mRod = upload(gl, new Mesh().tube([[0, 0, 0], [0, 1, 0]], slim ? 0.021 : 0.032, 6));
  const mBall = upload(gl, new Mesh().sphere(R));
  const plane = new Mesh();
  plane.quad(...([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => plane.vert([x * 34, 0, z * 34], [0, 1, 0], x, z)) as [number, number, number, number]));
  const mFloor = upload(gl, plane);

  const wood = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, wood);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([170, 120, 80, 255]));
  const img = new Image();
  let woodReady = false;
  img.onload = () => {
    if (dead) return;
    woodReady = true;
    gl.bindTexture(gl.TEXTURE_2D, wood);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    wake();
  };
  img.src = "/scene/legno.webp";
  const boards = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, boards);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([90, 70, 45, 255]));
  if (look?.floor === "parquet") {
    const p = new Image();
    p.onload = () => {
      if (dead) return;
      gl.bindTexture(gl.TEXTURE_2D, boards);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      wake();
    };
    p.src = /url\("?([^")]+)/.exec(getComputedStyle(document.documentElement).getPropertyValue("--img-parquet"))?.[1] ?? "/scene/parquet-verde.webp";
  }

  const SH = 1024;
  const shadow = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadow);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
  for (const [k, v] of [
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // ---- inquadratura: la distanza giusta perché tutto il ponte stia nello spazio sotto il titolo
  const mid: V3 = [0, 1.6, -len / 2];
  const dir = norm([0.86, 0.62, 1.02]);
  let eye: V3 = [0, 0, 1];
  let vp: M4 = model([0, 0, 0], [1, 1, 1]);
  let near = 10;
  const pace = new Pace([2, 1.5, 1.15], (done) => {
    if (done) setEffects(true, "solo");
    frameUp();
  });
  const frameUp = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = pace.ratio;
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    const aspect = canvas.width / canvas.height;
    const pts: V3[] = [];
    for (const z of [0.25, -len - 0.25]) pts.push([E + 0.6, look ? ground : -1.4, z], [-E - 0.6, look ? ground : -1.4, z], [0, TOWER + 1.5, z]);
    const room = 2 - opt.top * 2;
    let x0 = 0;
    let y0 = 0;
    for (let d = 14; d < 120; d += 0.5) {
      eye = [mid[0] + dir[0] * d, mid[1] + dir[1] * d, mid[2] + dir[2] * d];
      const m = mul(perspective(0.56, aspect, 1, 200), lookAt(eye, mid));
      const seen = pts.map((p) => project(m, p));
      const xs = seen.map((p) => p[0]);
      const ys = seen.map((p) => p[1]);
      x0 = (Math.min(...xs) + Math.max(...xs)) / 2;
      y0 = (Math.min(...ys) + Math.max(...ys)) / 2;
      near = d - len * 0.45;
      if (Math.max(...xs) - Math.min(...xs) < 1.93 && Math.max(...ys) - Math.min(...ys) < room * 0.98) break;
    }
    vp = mul(perspective(0.56, aspect, 1, 200, -x0, -1 + room / 2 - y0), lookAt(eye, mid));
  };

  let mood = look ?? MOODS[opt.mood];
  const lightVP = () => {
    const c: V3 = [0, 0, -len / 2];
    const s = mood.sun;
    return mul(ortho(len * 0.62 + 3, len * 0.62 + 3, 1, 90), lookAt([c[0] + s[0] * 40, c[1] + s[1] * 40, c[2] + s[2] * 40], c));
  };

  // ---- movimento
  const planks = games.map((g, i) => ({ done: g.own !== null, lost: g.own !== null && g.own < (g.opp ?? 0), y: 0, v: 0, to: 0, tilt: (Math.sin(i * 12.9) * 43758) % 1, lit: 0 }));
  let active = opt.calm ? last : -1;
  const hop = { from: opt.calm ? last : 0, to: opt.calm ? last : 0, t: 0, dur: 0.5, h: opt.calm ? 0 : 7, drop: !opt.calm, done: opt.calm };
  let roll = 0.5;
  const queue: number[] = [];
  if (!opt.calm) {
    const stride = Math.max(1, Math.ceil(last / 14));
    for (let i = stride; i < last; i += stride) queue.push(i);
    if (last > 0) queue.push(last);
  }
  const aim = () => planks.forEach((p, i) => (p.to = (p.lost ? -0.55 : 0) + (active < 0 ? 0 : 0.42 * Math.exp(-((i - active) ** 2) / 1.5))));
  const land = (i: number) => {
    planks[i].v -= 5.4;
    for (const j of [i - 1, i + 1]) if (planks[j]) planks[j].v -= 1.9;
  };
  const nextHop = () => {
    const to = queue.shift();
    if (to === undefined) {
      hop.done = true;
      active = hop.to;
      aim();
    } else Object.assign(hop, { from: hop.to, to, t: 0, dur: Math.max(0.17, Math.min(0.27, 2.2 / Math.max(1, last))), h: 1.55, drop: false, done: false });
  };
  aim();
  planks.forEach((p) => (p.y = p.to));

  let raf = 0;
  let before = 0;
  let dead = false;
  const start = performance.now() + opt.wait;
  const step = (dt: number, now: number) => {
    let alive = false;
    if (!hop.done) {
      alive = true;
      if (now >= start) {
        hop.t += dt / hop.dur;
        roll += dt * (hop.drop ? 2 : 7.5) * Math.sign(hop.to - hop.from || 1);
        if (hop.t >= 1) {
          hop.t = 1;
          land(hop.to);
          nextHop();
        }
      }
    }
    planks.forEach((p, i) => {
      p.v += (-190 * (p.y - p.to) - 11 * p.v) * dt;
      p.y += p.v * dt;
      const lit = i === active ? 1 : 0;
      p.lit += (lit - p.lit) * Math.min(1, dt * 12);
      if (Math.abs(p.v) > 0.01 || Math.abs(p.y - p.to) > 0.002 || Math.abs(p.lit - lit) > 0.02) alive = true;
    });
    return alive;
  };

  const draw = () => {
    const L = lightVP();
    const u = hop.done ? 1 : Math.min(1, hop.t);
    const pos = hop.from + (hop.to - hop.from) * u;
    const k = Math.min(n - 1, Math.max(0, Math.round(pos)));
    const up = hop.done ? 0 : hop.drop ? hop.h * (1 - u * u) : 4 * hop.h * u * (1 - u);
    const ballM = model([0, planks[k].y + 0.1 + R + up, zOf(pos)], [1, 1, 1]);
    const [c, s] = [Math.cos(roll), Math.sin(roll)];
    const items: { d: Drawable; m: M4; kind: number; color: V3; seed?: number; lit?: number }[] = [
      { d: mSteel, m: model([0, 0, 0], [1, 1, 1]), kind: 0, color: look?.cable ?? [0.36, 0.38, 0.4] },
      { d: mFrame, m: model([0, 0, 0], [1, 1, 1]), kind: 0, color: lin(look?.tower ?? "#4fb3da") },
    ];
    planks.forEach((p, i) => {
      const z = zOf(i);
      const y = p.done ? p.y : -0.12;
      items.push(
        p.done
          ? { d: mPlank, m: model([0, p.y, z], [1, 1, 1], p.v * 0.9 + (p.tilt - 0.5) * 0.8, (p.tilt - 0.5) * 0.9), kind: 1, color: p.lost ? lin(look?.lost ?? "#e9e4d4") : paint(last ? i / last : 1, stops), seed: i, lit: p.lit }
          : { d: mBar, m: model([0, y, z], [1, 1, 1]), kind: 0, color: [0.3, 0.31, 0.32], lit: p.lit * 1.6 },
      );
      for (const s of [-1, 1]) {
        // il tirante va dal bordo dell'asse al cavo, un po' inclinato
        const m = model([s * E, y - 0.05, z], [1, Math.max(0.05, cable(z) - y + 0.05), 1]);
        m[4] = s * (wide(z) - E);
        items.push({ d: mRod, m, kind: 0, color: look?.cable ?? [0.4, 0.42, 0.44] });
      }
    });
    if (hop.done || performance.now() >= start) items.push({ d: mBall, m: ballM, kind: 2, color: [1, 1, 1] });

    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, SH, SH);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(depth.p);
    gl.uniformMatrix4fv(depth.u("uL"), false, L);
    for (const it of items) {
      gl.uniformMatrix4fv(depth.u("uM"), false, it.m);
      gl.bindVertexArray(it.d.vao);
      gl.drawElements(gl.TRIANGLES, it.d.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main.p);
    gl.uniformMatrix4fv(main.u("uVP"), false, vp);
    gl.uniformMatrix4fv(main.u("uL"), false, L);
    gl.uniform3fv(main.u("uEye"), eye);
    gl.uniform3fv(main.u("uSun"), mood.sun);
    gl.uniform3fv(main.u("uSunC"), mood.sunC);
    gl.uniform3fv(main.u("uSky"), mood.sky);
    gl.uniform3fv(main.u("uLow"), mood.low);
    gl.uniform3fv(main.u("uFog"), mood.fog);
    gl.uniform1f(main.u("uFogDa"), near);
    gl.uniform1f(main.u("uEsp"), mood.esp);
    gl.uniformMatrix3fv(main.u("uBall"), false, [0.94, 0.34 * c, 0.34 * s, -0.34, 0.94 * c, 0.94 * s, 0, -s, c]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, wood);
    gl.uniform1i(main.u("tWood"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, shadow);
    gl.uniform1i(main.u("tShadow"), 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(main.u("uFloor"), ground);
    gl.uniform1f(main.u("uMirror"), 0);
    gl.uniform3fv(main.u("uMid"), [0, ground, -len / 2]);
    gl.uniform3fv(main.u("uRim"), look?.rim ?? [0, 0, 0]);
    gl.uniform3fv(main.u("uRimDir"), look?.rimDir ?? [0, 1, 0]);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, boards);
    gl.uniform1i(main.u("tFloor"), 2);
    gl.activeTexture(gl.TEXTURE0);
    const paintAll = () => {
    for (const it of items) {
      gl.uniformMatrix4fv(main.u("uM"), false, it.m);
      gl.uniform1i(main.u("uKind"), it.kind);
      gl.uniform3fv(main.u("uColor"), it.color);
      gl.uniform1f(main.u("uSeed"), it.seed ?? 0);
      gl.uniform1f(main.u("uLit"), it.lit ?? 0);
      gl.bindVertexArray(it.d.vao);
      gl.drawElements(gl.TRIANGLES, it.d.count, gl.UNSIGNED_SHORT, 0);
    }
    };
    if (look) {
      // prima il riflesso (lo stesso ponte, capovolto sotto il pavimento), poi il pavimento, poi il ponte
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(main.u("uVP"), false, mul(vp, model([0, 2 * ground, 0], [1, -1, 1])));
      gl.uniform1f(main.u("uMirror"), look.floor === "parquet" ? 0.8 : 1.3);
      paintAll();
      gl.uniform1f(main.u("uMirror"), 0);
      gl.uniformMatrix4fv(main.u("uVP"), false, vp);
      gl.uniformMatrix4fv(main.u("uM"), false, model([0, ground, -len / 2], [1, 1, 1]));
      gl.uniform1i(main.u("uKind"), 3);
      gl.uniform1f(main.u("uSeed"), look.floor === "parquet" ? 1 : 0);
      gl.uniform3fv(main.u("uColor"), [0.028, 0.045, 0.036]);
      gl.bindVertexArray(mFloor.vao);
      gl.drawElements(gl.TRIANGLES, mFloor.count, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.BLEND);
    }
    paintAll();
  };

  const loop = (now: number) => {
    raf = 0;
    if (dead) return;
    let left = Math.min(0.05, before ? (now - before) / 1000 : 0.016);
    before = now;
    pace.tick(now);
    let alive = false;
    // passi piccoli: la molla resta stabile anche se il telefono perde fotogrammi
    while (left > 0) {
      alive = step(Math.min(0.008, left), now) || alive;
      left -= 0.008;
    }
    draw();
    opt.onDraw?.(!alive && woodReady);
    if (alive && !dead) raf = requestAnimationFrame(loop);
    else pace.rest();
  };
  function wake() {
    if (raf || dead) return;
    before = 0;
    raf = requestAnimationFrame(loop);
  }
  const ro = new ResizeObserver(() => {
    frameUp();
    wake();
  });
  ro.observe(canvas);
  frameUp();
  wake();

  return {
    pick(i) {
      queue.length = 0;
      active = i;
      aim();
      const from = hop.done ? hop.to : hop.from + (hop.to - hop.from) * Math.min(1, hop.t);
      const far = Math.abs(i - from);
      Object.assign(hop, { from, to: i, t: 0, dur: 0.3 + Math.min(0.32, far * 0.03), h: 1.3 + Math.min(3.6, far * 0.45), drop: false, done: opt.calm });
      wake();
    },
    at(cx, cy) {
      const r = canvas.getBoundingClientRect();
      const x = ((cx - r.left) / r.width) * 2 - 1;
      const y = 1 - ((cy - r.top) / r.height) * 2;
      let best = 0;
      let dist = 1e9;
      for (let i = 0; i < n; i++) {
        const p = project(vp, [0, 0, zOf(i)]);
        const d = ((p[0] - x) * r.width) ** 2 + ((p[1] - y) * r.height) ** 2;
        if (d < dist) [dist, best] = [d, i];
      }
      return best;
    },
    mood(m) {
      mood = MOODS[m];
      wake();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
