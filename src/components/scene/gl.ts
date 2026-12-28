/** Il minimo di WebGL2 che serve alle scene 3D: matrici, solidi e programmi. Nessuna libreria. */

export type V3 = [number, number, number];
export type M4 = Float32Array;

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function mul(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export function lookAt(eye: V3, to: V3): M4 {
  const z = norm(sub(eye, to));
  const x = norm(cross([0, 1, 0], z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
/** sx, sy: spostamento dell'obiettivo, in unità dello schermo (-1…1) */
export function perspective(fovY: number, aspect: number, near: number, far: number, sx = 0, sy = 0): M4 {
  const f = 1 / Math.tan(fovY / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}
export function ortho(r: number, t: number, near: number, far: number): M4 {
  return new Float32Array([1 / r, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
}
export function project(m: M4, p: V3): V3 {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, w];
}
/** posizione, scala e rotazione (gradi) attorno all'asse x e poi z */
export function model(p: V3, s: V3, rx = 0, rz = 0): M4 {
  const a = (rx * Math.PI) / 180;
  const b = (rz * Math.PI) / 180;
  const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  return new Float32Array([cb * s[0], sb * ca * s[0], sb * sa * s[0], 0, -sb * s[1], cb * ca * s[1], cb * sa * s[1], 0, 0, -sa * s[2], ca * s[2], 0, p[0], p[1], p[2], 1]);
}

/** vertici: posizione (3), normale (3), coordinate della texture (2) */
export class Mesh {
  v: number[] = [];
  i: number[] = [];
  vert(p: V3, n: V3, u: number, w: number) {
    this.v.push(...p, ...n, u, w);
    return this.v.length / 8 - 1;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.i.push(a, b, c, a, c, d);
  }
  /** scatola con gli spigoli smussati, centrata nell'origine */
  box(w: number, h: number, d: number, bevel: number) {
    const [x, y, z, b] = [w / 2, h / 2, d / 2, bevel];
    const corner = (sx: number, sy: number, sz: number, axis: number) => {
      const p: V3 = [sx * (axis === 0 ? x : x - b), sy * (axis === 1 ? y : y - b), sz * (axis === 2 ? z : z - b)];
      const n: V3 = [axis === 0 ? sx : 0, axis === 1 ? sy : 0, axis === 2 ? sz : 0];
      return this.vert(p, n, p[0] / w + 0.5, axis === 1 ? p[2] / d + 0.5 : p[1] / h + 0.5);
    };
    const id: Record<string, number> = {};
    const at = (sx: number, sy: number, sz: number, axis: number) => (id[`${sx}${sy}${sz}${axis}`] ??= corner(sx, sy, sz, axis));
    for (const s of [-1, 1]) {
      this.quad(at(s, -1, -1, 0), at(s, 1, -1, 0), at(s, 1, 1, 0), at(s, -1, 1, 0));
      this.quad(at(-1, s, -1, 1), at(1, s, -1, 1), at(1, s, 1, 1), at(-1, s, 1, 1));
      this.quad(at(-1, -1, s, 2), at(1, -1, s, 2), at(1, 1, s, 2), at(-1, 1, s, 2));
      for (const t of [-1, 1]) {
        this.quad(at(s, t, -1, 0), at(s, t, 1, 0), at(s, t, 1, 1), at(s, t, -1, 1));
        this.quad(at(s, -1, t, 0), at(s, 1, t, 0), at(s, 1, t, 2), at(s, -1, t, 2));
        this.quad(at(-1, s, t, 1), at(1, s, t, 1), at(1, s, t, 2), at(-1, s, t, 2));
        for (const q of [-1, 1]) this.i.push(at(s, t, q, 0), at(s, t, q, 1), at(s, t, q, 2));
      }
    }
    return this;
  }
  /** tubo lungo una linea */
  tube(pts: V3[], r: number, sides = 8) {
    let before: number[] | null = null;
    pts.forEach((p, k) => {
      const dir = norm(sub(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]));
      const a = norm(cross(dir, Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
      const b = cross(a, dir);
      const ring: number[] = [];
      for (let j = 0; j < sides; j++) {
        const t = (j / sides) * Math.PI * 2;
        const n: V3 = [a[0] * Math.cos(t) + b[0] * Math.sin(t), a[1] * Math.cos(t) + b[1] * Math.sin(t), a[2] * Math.cos(t) + b[2] * Math.sin(t)];
        ring.push(this.vert([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, j / sides, k));
      }
      if (before) for (let j = 0; j < sides; j++) this.quad(before[j], before[(j + 1) % sides], ring[(j + 1) % sides], ring[j]);
      before = ring;
    });
    return this;
  }
  sphere(r: number, n = 40) {
    for (let a = 0; a <= n; a++)
      for (let b = 0; b <= n * 2; b++) {
        const [t, f] = [(a / n) * Math.PI, (b / n) * Math.PI];
        const d: V3 = [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)];
        this.vert([d[0] * r, d[1] * r, d[2] * r], d, b / n / 2, a / n);
      }
    const w = n * 2 + 1;
    for (let a = 0; a < n; a++) for (let b = 0; b < n * 2; b++) this.quad(a * w + b, a * w + b + 1, (a + 1) * w + b + 1, (a + 1) * w + b);
    return this;
  }
}

export interface Drawable {
  vao: WebGLVertexArrayObject;
  count: number;
}
export function upload(gl: WebGL2RenderingContext, m: Mesh): Drawable {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.STATIC_DRAW);
  [3, 3, 2].reduce((off, size, k) => {
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k, size, gl.FLOAT, false, 32, off);
    return off + size * 4;
  }, 0);
  gl.bindVertexArray(null);
  return { vao, count: m.i.length };
}

type Program = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null };
/** comincia a compilare; `check` dice com'è andata e, se la scheda non ha finito, la aspetta */
function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  const parts = [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ].map(([type, src]) => {
    const s = gl.createShader(type as number)!;
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp sampler2DShadow;\n${src}`);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.linkProgram(p);
  const check = (): Program => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(parts.map((s) => gl.getShaderInfoLog(s)).find(Boolean) ?? gl.getProgramInfoLog(p) ?? "program");
    const cache = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      u: (name) => {
        if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
        return cache.get(name)!;
      },
    };
  };
  return { p, check };
}
export const program = (gl: WebGL2RenderingContext, vs: string, fs: string) => compile(gl, vs, fs).check();

/** Come `program`, ma la compilazione va avanti mentre la scena si muove: niente scatto quando servono disegni nuovi. */
export async function programs<K extends string>(gl: WebGL2RenderingContext, sources: Record<K, [string, string]>): Promise<Record<K, Program>> {
  const ext = gl.getExtension("KHR_parallel_shader_compile");
  const all = (Object.keys(sources) as K[]).map((k) => [k, compile(gl, sources[k][0], sources[k][1])] as const);
  while (ext && !gl.isContextLost() && !all.every(([, c]) => gl.getProgramParameter(c.p, ext.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 24));
  return Object.fromEntries(all.map(([k, c]) => [k, c.check()])) as Record<K, Program>;
}

/** Il pallone di cuoio: cuciture incise e grana. p è il punto sulla sfera (raggio 1), nel suo sistema. */
export const BALL_GLSL = `
float cella(vec3 p){ vec3 i=floor(p), f=fract(p); float d=1.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 h=fract(sin(vec3(dot(i+g,vec3(127.1,311.7,74.7)),dot(i+g,vec3(269.5,183.3,246.1)),dot(i+g,vec3(113.5,271.9,124.6))))*43758.5453); d=min(d,length(g+h*.7+.15-f)); } return d; }
float cucitura(vec3 p){
  float a=min(abs(p.x),abs(p.y));
  float k=abs(p.x)-(.5+.52*p.y*p.y);
  float c=abs(k)/sqrt(1.+1.08*p.y*p.y);
  return min(a,c);
}
float rilievo(vec3 p,float grana){
  float s=smoothstep(.014,.05,cucitura(p));
  return s*(1.+grana*.16*(1.-smoothstep(.1,.62,cella(p*30.))));
}
vec3 cuoio(vec3 p,float grana,out vec3 n){
  float e=.006; float h=rilievo(p,grana);
  vec3 g=vec3(rilievo(p+vec3(e,0,0),grana)-h,rilievo(p+vec3(0,e,0),grana)-h,rilievo(p+vec3(0,0,e),grana)-h)/e;
  n=normalize(p-.05*(g-dot(g,p)*p));
  float s=smoothstep(.02,.034,cucitura(p));
  float macchia=cella(p*3.1)*.16+.9;
  return mix(vec3(.018,.014,.012),vec3(.62,.185,.035)*macchia*(1.-grana*.12*smoothstep(.35,.7,cella(p*30.))),s);
}`;
