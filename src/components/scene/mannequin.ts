/**
 * I manichini di legno snodati che rimettono su il banner: visti di spalle, con la maglia della squadra
 * (shirt-art.ts), nella stessa scena e con la stessa luce del telo. Braccia e gambe non hanno pose
 * disegnate: si dice dove vanno mani e piedi, e gomiti e ginocchia si piegano di conseguenza.
 *
 * Misure con il manichino alto 1,85; guarda verso il muro (−z) e ha la schiena verso chi guarda.
 */
import { FS, LUCE } from "./cloth-gl";
import { Mesh, cross, model, mul, norm, program, sub, upload, type Drawable, type M4, type V3 } from "./gl";

const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in float aC;
uniform mat4 uM,uW; out vec3 vP,vN,vO,vL; out vec2 vT; out float vC;
void main(){ vec4 w=uW*vec4(aP,1.); vP=w.xyz; vN=mat3(uW)*aN; vO=aP; vL=aN; vT=aT; vC=0.; gl_Position=uM*w; }`;

const CORPO = `${LUCE}
in vec3 vP,vN,vO,vL; in vec2 vT; out vec4 o; uniform int uMat; uniform float uLato,uSeme,uVela;
void main(){
  vec3 n=normalize(vN), b; float lustro=0.;
  if(uMat==0){ // acero tornito e lucidato: la vena corre lungo l'arto
    vec2 q=vec2(vO.x*30.+vO.z*21.+uSeme*7.,vO.y*3.4+uSeme*3.); float ve=rum(q+rum(q*.6)*1.6), fine=rum(vec2(q.x*5.,q.y*2.));
    b=mix(vec3(.8,.56,.32),vec3(.62,.37,.17),smoothstep(.25,.85,ve)*.75+fine*.12); lustro=1.; }
  else { // pantaloncini: neri, fascia di lato verde e arancio, orlo azzurro
    b=vec3(.016,.018,.023); float g=clamp(-vO.y/.32,0.,1.); float fascia=smoothstep(.62,.7,vL.x*uLato);
    b=mix(b,mix(vec3(.85,.2,.02),vec3(.09,.42,.05),smoothstep(.2,.55,g)),fascia); b=mix(b,vec3(.2,.44,.6),smoothstep(.9,.915,g));
    n=normalize(n+vec3(.22*sin(vT.x*37.+vO.y*9.),0.,0.)*(.4+g)); }
  float d=dot(n,L), luce=pow(max(0.,(d+.2)/1.2),1.3); vec3 h=normalize(L+vec3(0.,0.,1.)); float ha=max(dot(n,h),0.);
  vec3 c=b*(luce*vec3(2.4,2.2,1.9)+ambiente(n)*.8);
  c+=lustro*vec3(1.,.93,.82)*(pow(ha,60.)*.34+pow(ha,12.)*.07)+vec3(.7,.45,.25)*pow(1.-max(n.z,0.),3.)*.12*lustro;
  o=vec4(pellicola(c)*uVela,uVela);
}`;
const TERRA = `in vec3 vP,vN,vO,vL; in vec2 vT; in float vC; out vec4 o; uniform float uVela; void main(){ float d=length(vT*2.-1.); float a=(1.-smoothstep(.1,1.,d))*.62*uVela; o=vec4(vec3(.05,.018,.005)*a,a); }`;

/** cosa sta facendo un manichino in questo momento */
export interface MannequinPose {
  /** dove poggia i piedi (y già sul pavimento), quanto è grande, da che parte è girato (gradi; 0 = verso il muro) */
  at: V3;
  scale: number;
  yaw: number;
  /** quanto si abbassa sulle ginocchia e quanto si sbilancia all'indietro (gradi) */
  crouch: number;
  lean: number;
  /** passo: fase in radianti e ampiezza 0…1 */
  walk: { phase: number; size: number };
  /** le mani, rispetto ai piedi; null = braccia che accompagnano il passo */
  hands: [V3 | null, V3 | null];
  /** 0 invisibile, 1 pieno */
  show: number;
  /** solo nel gioco del tiro: quanto è staccato da terra (0…1, punte in giù); l'ombra la disegna il gioco */
  air?: number;
}

/** dove sono finiti testa e piedi: chi disegna può metterci cappelli e scarpe */
export interface MannequinJoints {
  head: M4;
  feet: M4[];
}

const HIP = 0.95;
const SHOULDER = 1.5;
const [UPPER, FORE] = [0.31, 0.29];
const [THIGH, SHIN] = [0.45, 0.43];

/** solido di rotazione attorno a y, dal profilo (y, raggio); flat schiaccia in profondità */
export function lathe(profile: [number, number][], sides = 20, flat = 1) {
  const m = new Mesh();
  const rows = profile.map(([y, r], j) => {
    const [a, b] = [profile[Math.max(0, j - 1)], profile[Math.min(profile.length - 1, j + 1)]];
    const slope = (b[1] - a[1]) / (b[0] - a[0] || 1e-6);
    return Array.from({ length: sides + 1 }, (_, i) => {
      const t = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      return m.vert([c * r, y, s * r * flat], norm([c, -slope, s / flat]), i / sides, j / (profile.length - 1));
    });
  });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < sides; i++) m.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
  return m;
}
/** un arto: parte da un'articolazione a sfera, si gonfia e si assottiglia */
const limb = (len: number, top: number, belly: number, end: number) =>
  lathe(
    Array.from({ length: 15 }, (_, k): [number, number] => {
      const u = k / 14;
      const body = top + (belly - top) * Math.sin(Math.min(1, u * 1.9) * Math.PI * 0.5) + (end - belly) * Math.max(0, (u - 0.35) / 0.65) ** 1.4;
      // le due estremità sono arrotondate, con un respiro prima della sfera
      const cap = Math.min(1, Math.sqrt(Math.max(0, Math.min(u, 1 - u) / 0.09)));
      return [-(0.035 + u * (len - 0.07)), Math.max(0.004, body * (0.45 + 0.55 * cap))];
    }),
  );

/**
 * La maglia indossata: il disegno piano, gonfiato attorno al busto. Davanti e dietro sono due pezzi che si
 * toccano sulla cucitura delle spalle e lungo i fianchi, sotto le braccia: lì la profondità è zero per entrambi.
 */
function shirtMesh(back: boolean) {
  const m = new Mesh();
  const [nu, nv] = [40, 44];
  const at = (u: number, s: number): V3 => {
    const x = (u - 0.5) * 2;
    // la cucitura della spalla scende verso il braccio (shirt-art.ts), un filo dentro il bordo del disegno
    const seam = 0.044 + 0.0225 * Math.max(0, Math.min(1, (Math.abs(x) - 0.317) / 0.289));
    // file più fitte vicino alla spalla, dove la stoffa gira
    const v = seam + (1 - seam) * s ** 1.6;
    const over = Math.min(1, Math.sqrt((v - seam) / 0.1));
    const side = 0.885 + 0.033 * Math.max(0, (v - 0.343) / 0.627);
    const round = Math.sqrt(Math.max(0, 1 - (x / side) ** 2));
    const depth = 0.172 * over * (1 - 0.1 * Math.exp(-(((v - 0.62) / 0.2) ** 2)));
    const folds = (0.007 * Math.sin(x * 9 + v * 7) * v + 0.006 * Math.sin(x * 17 - v * 4) * v * v) * Math.min(1, round * 3);
    return [x * 0.325 * (1 - 0.05 * Math.exp(-(((v - 0.6) / 0.2) ** 2))), SHOULDER + 0.092 - v * 0.8 - 0.03 * Math.abs(x) * Math.max(0, 1 - s * 3), (back ? 1 : -1) * (depth * round + folds)];
  };
  /** a che altezza del disegno corrisponde una fila */
  const row = (u: number, s: number) => {
    const seam = 0.044 + 0.0225 * Math.max(0, Math.min(1, (Math.abs(u - 0.5) * 2 - 0.317) / 0.289));
    return seam + (1 - seam) * s ** 1.6;
  };
  const e = 0.012;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const [u, v] = [i / nu, j / nv];
      const n = cross(sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), sub(at(u, Math.max(0, v - e)), at(u, Math.min(1, v + e))));
      const p = norm(n);
      m.vert(at(u, v), back ? p : [-p[0], -p[1], -p[2]], back ? u : 1 - u, row(u, v));
    }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) m.quad(j * (nu + 1) + i, (j + 1) * (nu + 1) + i, (j + 1) * (nu + 1) + i + 1, j * (nu + 1) + i + 1);
  return m;
}

/** matrice che porta l'asse −y dell'arto lungo from→to, con il lato piegato verso pole */
function along(from: V3, to: V3, pole: V3): M4 {
  const y = norm(sub(from, to));
  const x = norm(cross(y, pole));
  const z = cross(x, y);
  return new Float32Array([...x, 0, ...y, 0, ...z, 0, ...from, 1]);
}
/** due ossa da a verso la meta: dove sta il gomito (o il ginocchio) e dove arriva davvero l'estremità */
function bend(a: V3, goal: V3, l1: number, l2: number, pole: V3): [V3, V3] {
  const d = sub(goal, a);
  const far = Math.hypot(...d) || 1e-6;
  const reach = Math.min(far, (l1 + l2) * 0.998);
  const dir = d.map((v) => v / far) as V3;
  const cos = (l1 * l1 + reach * reach - l2 * l2) / (2 * l1 * reach);
  const along1 = l1 * Math.max(-1, Math.min(1, cos));
  const out = Math.sqrt(Math.max(0, l1 * l1 - along1 * along1));
  const dot = pole[0] * dir[0] + pole[1] * dir[1] + pole[2] * dir[2];
  const side = norm([pole[0] - dir[0] * dot, pole[1] - dir[1] * dot, pole[2] - dir[2] * dot]);
  return [[0, 1, 2].map((k) => a[k] + dir[k] * along1 + side[k] * out) as V3, [0, 1, 2].map((k) => a[k] + dir[k] * reach) as V3];
}
const turnY = (deg: number): M4 => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
};

export class Mannequins {
  private readonly body;
  private readonly cloth;
  private readonly floor;
  private readonly parts: Record<string, Drawable>;
  /** le due maglie viste da dietro, e il davanti senza scritte uguale per tutti e due */
  private readonly shirts: (WebGLTexture | null)[] = [null, null, null];

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.body = program(gl, VS, CORPO);
    this.cloth = program(gl, VS, FS);
    this.floor = program(gl, VS, TERRA);
    const ball = (r: number) => new Mesh().sphere(r, 12);
    const egg: [number, number][] = Array.from({ length: 19 }, (_, k) => {
      const t = (k / 18) * Math.PI;
      // più stretta verso il mento
      return [0.158 * Math.cos(t), Math.max(0.002, 0.116 * Math.sin(t) * (1 + 0.13 * Math.cos(t)))];
    });
    const quad = new Mesh();
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => quad.vert([x, y, 0], [0, 0, 1], (x + 1) / 2, (y + 1) / 2));
    quad.quad(q[0], q[1], q[2], q[3]);
    const m: Record<string, Mesh> = {
      head: lathe(egg, 24),
      neck: lathe([[0.1, 0.044], [0.05, 0.04], [0, 0.046], [-0.06, 0.066]]),
      chest: lathe([[0.03, 0.02], [0.01, 0.17], [-0.05, 0.235], [-0.18, 0.235], [-0.34, 0.19], [-0.46, 0.165]], 22, 0.6),
      pelvis: lathe([[0.1, 0.1], [0.04, 0.168], [-0.04, 0.182], [-0.1, 0.15], [-0.14, 0.04]], 22, 0.76),
      upper: limb(UPPER, 0.046, 0.05, 0.034),
      fore: limb(FORE, 0.036, 0.042, 0.024),
      thigh: limb(THIGH, 0.074, 0.08, 0.05),
      shin: limb(SHIN, 0.05, 0.06, 0.03),
      shorts: lathe([[0.05, 0.085], [0, 0.112], [-0.1, 0.122], [-0.2, 0.13], [-0.32, 0.138]], 24, 1.02),
      hand: lathe([[0.012, 0.012], [-0.012, 0.03], [-0.05, 0.037], [-0.09, 0.031], [-0.118, 0.008]], 14, 0.72),
      foot: lathe([[0.075, 0.012], [0.055, 0.036], [0, 0.048], [-0.08, 0.052], [-0.15, 0.036], [-0.172, 0.006]], 16, 0.7),
      shoulder: ball(0.052),
      elbow: ball(0.037),
      wrist: ball(0.024),
      knee: ball(0.05),
      ankle: ball(0.032),
      back: shirtMesh(true),
      front: shirtMesh(false),
      quad,
    };
    this.parts = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, upload(gl, v)]));
  }

  plain(art: HTMLCanvasElement) {
    this.dress(2, art);
  }

  /** la maglia del manichino 0 (sinistra) o 1 (destra) */
  dress(which: number, art: HTMLCanvasElement) {
    const { gl } = this;
    const tex = (this.shirts[which] ??= gl.createTexture()!);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  get ready() {
    return this.shirts.every(Boolean);
  }

  /** m: la telecamera; il test di profondità è già acceso */
  draw(m: M4, which: number, p: MannequinPose): MannequinJoints | null {
    const tex = this.shirts[which];
    if (!tex || p.show <= 0.01) return null;
    const { gl, parts } = this;
    const root = mul(model(p.at, [p.scale, p.scale, p.scale]), turnY(p.yaw));

    // ombra a terra, morbida
    if (p.air === undefined) {
      gl.useProgram(this.floor.p);
      gl.uniformMatrix4fv(this.floor.u("uM"), false, m);
      gl.uniform1f(this.floor.u("uVela"), p.show);
      gl.uniformMatrix4fv(this.floor.u("uW"), false, model([p.at[0] + 0.05, p.at[1] - 0.005, p.at[2]], [p.scale * 0.42, p.scale * 0.085, 1]));
      gl.depthMask(false);
      gl.bindVertexArray(parts.quad.vao);
      gl.drawElements(gl.TRIANGLES, parts.quad.count, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
    }

    // ---- posa: bacino, busto, poi braccia e gambe fino a mani e piedi
    const bob = p.walk.size * 0.018 * Math.abs(Math.cos(p.walk.phase));
    const drop = p.crouch + p.walk.size * 0.025 - bob;
    const hipY = HIP - drop;
    const shift = p.crouch * 0.55;
    const torso = mul(model([0, hipY, shift], [1, 1, 1], p.lean, 0), model([0, -HIP, 0], [1, 1, 1]));
    const inTorso = (v: V3): V3 => [0, 1, 2].map((k) => torso[k] * v[0] + torso[4 + k] * v[1] + torso[8 + k] * v[2] + torso[12 + k]) as V3;

    gl.useProgram(this.body.p);
    gl.uniformMatrix4fv(this.body.u("uM"), false, m);
    gl.uniform1f(this.body.u("uVela"), p.show);
    const put = (name: string, local: M4, mat = 0, seed = 0, side = 0) => {
      gl.uniform1i(this.body.u("uMat"), mat);
      gl.uniform1f(this.body.u("uSeme"), seed);
      gl.uniform1f(this.body.u("uLato"), side);
      gl.uniformMatrix4fv(this.body.u("uW"), false, mul(root, local));
      gl.bindVertexArray(parts[name].vao);
      gl.drawElements(gl.TRIANGLES, parts[name].count, gl.UNSIGNED_SHORT, 0);
    };
    const one: V3 = [1, 1, 1];
    put("chest", mul(torso, model([0, SHOULDER, 0], one)), 0, 1);
    put("neck", mul(torso, model([0, SHOULDER + 0.06, 0], one)), 0, 2);
    // la testa guarda dove lavorano le mani
    const look = p.hands[0] && p.hands[1] ? Math.max(-8, Math.min(26, ((p.hands[0][1] + p.hands[1][1]) / 2 - 1.1) * 44)) : 0;
    const head = mul(torso, model([0, SHOULDER + 0.255, -0.012], one, look - p.lean * 0.6));
    const feet: M4[] = [];
    put("head", head, 0, 3);
    put("pelvis", model([0, hipY + 0.02, shift], one), 1, 0, 0);
    [-1, 1].forEach((s, i) => {
      // gamba
      const a = p.walk.phase + (i ? Math.PI : 0);
      const hip: V3 = [s * 0.092, hipY, shift];
      const foot: V3 = [s * (0.092 + 0.028 * (1 - p.walk.size)), 0.085 + p.walk.size * 0.1 * Math.max(0, Math.sin(a)), -p.walk.size * 0.23 * Math.cos(a) + (1 - p.walk.size) * (i ? 0.05 : -0.05)];
      const [knee, ankle] = bend(hip, foot, THIGH, SHIN, [s * 0.12, 0, -1]);
      put("thigh", along(hip, knee, [0, 0, -1]), 0, 4 + i);
      put("shorts", along(hip, knee, [0, 0, -1]), 1, 0, -s);
      put("knee", model(knee, one), 0, 6 + i);
      put("shin", along(knee, ankle, [0, 0, -1]), 0, 8 + i);
      put("ankle", model(ankle, one), 0, 10);
      // il piede: disteso in avanti, si alza di tallone mentre cammina
      const heel = 90 - p.walk.size * 24 * Math.max(0, Math.sin(a)) - (p.air ?? 0) * 52;
      feet.push(mul(root, model([ankle[0], ankle[1] - 0.045, ankle[2] - 0.01], one, heel)));
      put("foot", model([ankle[0], ankle[1] - 0.045, ankle[2] - 0.01], one, heel), 0, 11 + i);

      // braccio
      const joint = inTorso([s * 0.262, SHOULDER - 0.045, 0]);
      const rest: V3 = [joint[0] + s * 0.07, joint[1] - 0.55, joint[2] - 0.05 + p.walk.size * 0.24 * Math.cos(a)];
      const goal = p.hands[i] ?? rest;
      const [elbow, wrist] = bend(joint, goal, UPPER, FORE, [s * 0.75, -0.7, 0.55]);
      put("shoulder", model(joint, one), 0, 13);
      put("upper", along(joint, elbow, [0, 0, 1]), 0, 14 + i);
      put("elbow", model(elbow, one), 0, 16);
      put("fore", along(elbow, wrist, [0, 0, 1]), 0, 17 + i);
      put("wrist", model(wrist, one), 0, 19);
      const d = norm(sub(wrist, elbow));
      put("hand", along(wrist, [wrist[0] + d[0], wrist[1] + d[1], wrist[2] + d[2]], [1, 0, 0]), 0, 20 + i);
    });

    // la maglia sopra a tutto, con la stessa stoffa di quelle appese
    gl.useProgram(this.cloth.p);
    gl.uniformMatrix4fv(this.cloth.u("uM"), false, m);
    gl.uniformMatrix4fv(this.cloth.u("uW"), false, mul(root, torso));
    gl.uniform2f(this.cloth.u("uSize"), 1.8, 2.45);
    gl.uniform1f(this.cloth.u("uRod"), 0);
    gl.uniform1f(this.cloth.u("uNylon"), 0.95);
    gl.uniform1i(this.cloth.u("uPinCount"), 0);
    gl.uniform1f(this.cloth.u("uDritto"), 1);
    gl.uniform1f(this.cloth.u("uVela"), p.show);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.cloth.u("uTex"), 0);
    for (const side of ["front", "back"]) {
      gl.bindTexture(gl.TEXTURE_2D, side === "front" ? this.shirts[2] : tex);
      gl.bindVertexArray(parts[side].vao);
      gl.drawElements(gl.TRIANGLES, parts[side].count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
    return { head: mul(root, head), feet };
  }
}
