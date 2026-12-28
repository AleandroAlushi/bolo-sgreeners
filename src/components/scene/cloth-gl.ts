/**
 * Disegna un telo (cloth.ts) con la luce della palestra: trama, orli cuciti, asta di legno,
 * corda e ombra morbida sul muro. Quello che c'è stampato arriva da un canvas 2D, così scritte e
 * loghi prendono le stesse pieghe e la stessa luce della stoffa.
 */
import type { Cloth } from "./cloth";
import { Mesh, lookAt, mul, perspective, program, upload, type Drawable, type M4, type V3 } from "./gl";

export const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in float aC;
uniform mat4 uM; uniform vec3 uBuco; out vec3 vP,vN; out vec2 vT; out float vC;
// uBuco: dove il telo affonda (x, y) e quanto si stringe lì: visto di fronte, un avvallamento si capisce solo così
void main(){ vP=aP; vN=aN; vT=aT; vC=aC; vec3 p=aP; p.xy=mix(p.xy,uBuco.xy,uBuco.z*smoothstep(.02,1.1,-p.z)); gl_Position=uM*vec4(p,1.); }`;

export const LUCE = `
// fari in alto a sinistra, muro caldo dietro, un po' di rimbalzo dal parquet
const vec3 L=vec3(-.417,.695,.585);
vec3 ambiente(vec3 n){ return mix(vec3(.3,.17,.09),vec3(.36,.37,.36),n.y*.5+.5); }
vec3 pellicola(vec3 c){ c*=.62; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;

export const FS = `${LUCE}
in vec3 vP,vN; in vec2 vT; in float vC; out vec4 o;
uniform sampler2D uTex; uniform vec2 uSize; uniform float uRod, uNylon, uDritto, uMaglia; uniform vec2 uPins[4]; uniform int uPinCount;
void main(){
  vec4 t=texture(uTex,vT); if(t.a<.004) discard;
  vec2 m=vT*uSize; vec3 n=normalize(vN); if(n.z<0.&&uDritto<.5) n=-n; vec2 b=vec2(0.); // il rovescio della stoffa prende la luce come il dritto
  // trama: si vede solo da vicino, quando i fili sono piu' larghi di un pixel
  vec2 f=m*mix(330.,390.,uNylon); float fine=1.-smoothstep(1.1,2.3,max(fwidth(f.x),fwidth(f.y))); vec2 filo=vec2(cos(f.x+3.14159*floor(f.y/3.14159)),cos(f.y)); b+=filo*mix(.008,.1,uNylon)*fine;
  float mosso=rum(m*9.)+.5*rum(m*23.); b+=(vec2(rum(m*9.+vec2(.4,0.)),rum(m*9.+vec2(0.,.4)))-rum(m*9.))*.13;
  if(uRod>0.){
    // orlo ripiegato e cucito: un gradino di stoffa doppia attorno; in alto la tasca che avvolge l'asta
    vec2 q=min(m,uSize-m); float giu=uSize.y-m.y; bool fianco=q.x<giu; float d=min(q.x,giu); vec2 verso=fianco?vec2(m.x<uSize.x*.5?-1.:1.,0.):vec2(0.,-1.);
    b+=verso*smoothstep(.014,0.,d)*1.1; b-=verso*exp(-pow((d-.075)*95.,2.))*.5;
    float punti=step(.42,fract((fianco?m.y:m.x)*24.)), cuc=exp(-pow((d-.06)*190.,2.))*punti;
    float t0=m.y/uRod; if(t0<1.){ float y=1.-2.*t0; b.y+=y*1.25/max(.35,sqrt(1.-y*y*.9)); b.x+=.22*sin(m.x*61.+3.*rum(vec2(m.x*7.,0.)))*(1.-abs(y)); }
    // sotto la tasca la cucitura tira e fa grinze corte
    float sotto=max(0.,m.y-uRod); b.x+=sin(m.x*38.+4.*rum(vec2(m.x*5.,2.)))*exp(-sotto*7.)*.3*step(uRod,m.y); t.rgb*=1.-.4*exp(-pow((m.y-uRod)*60.,2.));
    float c2=exp(-pow((m.y-uRod-.03)*190.,2.))*step(.42,fract(m.x*24.)); cuc=max(cuc*step(uRod,m.y),c2); b.y+=cuc*.35; t.rgb*=1.-.3*cuc;
  }
  for(int i=0;i<uPinCount;i++){
    // la stoffa tira verso i punti a cui e' appesa
    vec2 r=m-uPins[i]*uSize; float l=length(r), a=atan(r.y,abs(r.x)); vec2 lato=vec2(-r.y,-r.x)/max(l,.001);
    b+=lato*sin(a*13.+2.*rum(r*3.))*exp(-l*2.6)*smoothstep(0.,.2,l)*.1;
  }
  float fondo=0.;
  if(uMaglia>.0){
    // una canotta vera appesa: pieghe lunghe che scendono dalle spalle e si aprono verso l'orlo, piu' grinze corte ai fianchi
    float giu=smoothstep(.1,.95,vT.y), s=uMaglia*17.3; vec2 q=vec2(m.x*mix(6.2,4.2,giu)+.55*sin(m.y*1.3+s)+s,m.y*.55);
    float e=.06, a=rum(q)+.45*rum(q*vec2(2.3,1.6)+7.), a1=rum(q+vec2(e,0.))+.45*rum((q+vec2(e,0.))*vec2(2.3,1.6)+7.);
    b.x-=(a1-a)/e*mix(.26,.62,giu); fondo=smoothstep(.78,.30,a)*mix(.35,.8,giu);
    vec2 g=vec2(m.x*3.1+m.y*4.2,m.y*3.4-m.x*2.1)+s; float k0=rum(g*1.7), k1=rum(g*1.7+vec2(.12,.12)); b+=vec2(k1-k0)*1.1*(1.-giu*.6);
  }
  n=normalize(n+vec3(b,0.));
  vec3 base=pow(t.rgb/max(t.a,.001),vec3(2.2));
  float d=dot(n,L), luce=pow(max(0.,(d+.22)/1.22),1.35); vec3 h=normalize(L+vec3(0,0,1)); float ha=max(dot(n,h),0.);
  float faro=mix(.72,1.1,exp(-dot(vP.xy-vec2(-.5,.6),vP.xy-vec2(-.5,.6))*.16));
  float buio=(1.-.55*vC)*mix(1.06,1.,uNylon); luce=mix(pow(luce,1.7)*1.12,luce,uNylon); base*=mix(vec3(.95,1.,1.09),vec3(1.),uNylon);
  vec3 c=base*(luce*vec3(2.5,2.28,1.95)*faro+ambiente(n)*.82)*buio*(.94+.06*mosso);
  // dove la stoffa affonda all'indietro la luce dei fari non arriva
  c*=mix(1.,.34,smoothstep(-.06,-.75,vP.z)); c*=1.-.28*smoothstep(.0,.5,uRod)*smoothstep(uRod*1.9,uRod,m.y)*step(uRod,m.y);
  if(uMaglia>.0){
    c*=1.-.62*fondo;
    // rete traspirante: file sfalsate di forellini, solo dove i pixel bastano a disegnarli
    vec2 r=m*vec2(31.,36.); r.x+=.5*mod(floor(r.y),2.); float px=max(fwidth(m.x)*31.,fwidth(m.y)*36.);
    float foro=1.-smoothstep(.10,.34,length(fract(r)-.5)); c*=1.-.50*foro*(1.-smoothstep(.30,.62,px));
  }
  // il nylon ha un velo lucido largo, il cotone quasi niente
  c+=vec3(1.,.93,.82)*(pow(ha,9.)*.075+pow(ha,40.)*.05)*uNylon*(uMaglia>.0?.42:1.)*faro*buio+vec3(.6,.42,.26)*pow(1.-max(n.z,0.),3.)*.1;
  o=vec4(pellicola(c)*t.a,t.a);
}`;

export const CORDA = `${LUCE}
in vec3 vP,vN; in vec2 vT; in float vC; out vec4 o; uniform int uMat;
void main(){
  vec3 n=normalize(vN); vec3 b; float gl=0.;
  if(uMat==0){ // corda di cotone ritorta: tre capi che girano
    float g=vT.x*3.+vT.y*.62, k=fract(g)-.5; n=normalize(n+vec3(.55,.3,0.)*k*1.7); b=vec3(.62,.52,.37)*(1.-1.5*k*k*1.6)*(.85+.3*h2(floor(vec2(vT.x*40.,vT.y*9.)))); }
  else if(uMat==2){ // frassino verniciato
    float ve=rum(vec2(vP.x*3.,atan(vN.y,vN.z)*5.+rum(vec2(vP.x*9.,1.))*1.5)*vec2(1.,3.)); b=mix(vec3(.5,.27,.1),vec3(.3,.135,.04),ve); }
  else if(uMat==3){ // faggio delle mollette, con la vena in verticale
    float ve=rum(vec2(vP.x*70.,vP.y*6.)); b=mix(vec3(.72,.5,.29),vec3(.52,.32,.16),ve); }
  else { b=vec3(.5,.51,.5); gl=1.; }
  float d=max(dot(n,L),0.); vec3 r=reflect(vec3(0,0,-1),n);
  vec3 c=b*(pow(d,1.1)*vec3(2.3,2.1,1.8)+ambiente(n)*.8); if(uMat==1) c=b*(.18+d*.7+1.7*smoothstep(.75,.96,dot(r,L))+.25*smoothstep(0.,.9,r.y));
  if(uMat>=2) c+=vec3(1.,.9,.75)*pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),26.)*.22;
  o=vec4(pellicola(c),1.);
}`;

export const QUAD = `out vec2 q; void main(){ q=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(q*2.-1.,0.,1.); }`;
export const SAGOMA = `in vec3 vP,vN; in vec2 vT; in float vC; out vec4 o; uniform sampler2D uTex; uniform float uFoto; void main(){ o=vec4(uFoto>.5?texture(uTex,vT).a:1.); }`;
export const SFOCA = `in vec2 q; out vec4 o; uniform sampler2D uTex; uniform vec2 uPasso; void main(){ float s=0.,w=0.; for(int i=-8;i<=8;i++){ float k=exp(-float(i*i)/26.); s+=texture(uTex,q+uPasso*float(i)).r*k; w+=k; } o=vec4(s/w); }`;
export const OMBRA = `in vec2 q; out vec4 o; uniform sampler2D uTex; uniform vec2 uSposta; void main(){ float a=texture(uTex,q-uSposta).r; a=pow(a,.9)*.74; o=vec4(vec3(.07,.022,.006)*a,a); }`;

export interface HangOptions {
  /** nylon lucido (banner) o cotone opaco (maglietta) */
  nylon: number;
  /** altezza della tasca con l'asta di legno; 0 = niente asta né corda */
  rod: number;
  /** distanza di chi guarda: più è vicino, più si vede la stoffa che affonda */
  far?: number;
  /** quanto sta sopra l'asta il gancio a cui è legata la corda */
  hook?: number;
}

/** dove stanno asta, chiodo e corde in questo momento; senza, tutto al suo posto */
export interface HangPose {
  rod: M4;
  nail: M4;
  /** la corda, da un nodo all'altro passando per il chiodo */
  rope: V3[];
  /** altre corde tese (chi tira su il banner) */
  pulls: V3[][];
  /** dove il pallone affonda nel telo: x, y e quanto lo stringe attorno a sé */
  dent: V3;
}

/** Un tubo che cambia forma a ogni fotogramma: sempre lo stesso numero di punti, quindi gli stessi buffer. */
class Cord {
  private vao: WebGLVertexArrayObject;
  private buffer: WebGLBuffer;
  private count = 0;
  private static readonly N = 90;
  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly r: number,
  ) {
    this.vao = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
  }
  /** ridistribuisce i punti a distanza costante: la torsione resta regolare */
  shape(pts: V3[]) {
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    const all = len[len.length - 1] || 1;
    const out: V3[] = [];
    for (let k = 0, i = 1; k < Cord.N; k++) {
      const d = (all * k) / (Cord.N - 1);
      while (i < pts.length - 1 && len[i] < d) i++;
      const u = Math.min(1, Math.max(0, (d - len[i - 1]) / (len[i] - len[i - 1] || 1)));
      const [a, b] = [pts[i - 1], pts[i]];
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
    }
    const m = new Mesh().tube(out, this.r, 8);
    const { gl } = this;
    // un giro di corda ogni tre centesimi, qualunque sia la distanza fra i punti
    const turn = all / (Cord.N - 1) / 0.03;
    for (let q = 7; q < m.v.length; q += 8) m.v[q] *= turn;
    if (!this.count) {
      const d = upload(gl, m);
      gl.bindVertexArray(d.vao);
      this.buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.DYNAMIC_DRAW);
      [3, 3, 2].reduce((off, size, k) => {
        gl.vertexAttribPointer(k, size, gl.FLOAT, false, 32, off);
        return off + size * 4;
      }, 0);
      gl.bindVertexArray(null);
      this.vao = d.vao;
      this.count = d.count;
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(m.v));
    }
  }
  get drawable(): Drawable {
    return { vao: this.vao, count: this.count };
  }
}

export class ClothView {
  private cord: Cord | null = null;
  private readonly pulls: Cord[] = [];
  private readonly main;
  private readonly rope;
  private readonly flat;
  private readonly blur;
  private readonly shadow;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffers: WebGLBuffer[];
  private readonly tex: WebGLTexture;
  private readonly soft: { fb: WebGLFramebuffer; tex: WebGLTexture }[];
  private ropes: Drawable | null = null;
  private iron: Drawable | null = null;
  private wood: Drawable | null = null;
  private static readonly S = 256;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly cloth: Cloth,
    private readonly o: HangOptions,
  ) {
    this.main = program(gl, VS, FS);
    this.rope = program(gl, VS, CORDA);
    this.flat = program(gl, VS, SAGOMA);
    this.blur = program(gl, QUAD, SFOCA);
    this.shadow = program(gl, QUAD, OMBRA);

    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.buffers = [cloth.pos, cloth.normal, cloth.uv, cloth.crease].map((data, k) => {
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

    this.tex = gl.createTexture()!;
    this.soft = [0, 1].map(() => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ClothView.S, ClothView.S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { fb, tex };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (o.rod > 0) this.hang(o.hook ?? 0.7);
  }

  /** asta, corda, nodi e gancio: fermi, perché l'orlo in alto del telo non si muove */
  private hang(up: number) {
    const { width, height } = this.cloth.o;
    const y = height / 2 - this.o.rod / 2;
    // l'asta sta un filo più indietro: davanti ha la stoffa della tasca
    const Z = -0.035;
    const end = width / 2 + 0.085;
    const wood = new Mesh();
    const bar: V3[] = [];
    for (let i = 0; i <= 60; i++) bar.push([-end + (2 * end * i) / 60, y, Z]);
    wood.tube(bar, this.o.rod * 0.36, 20);
    const ball = (m: Mesh, c: V3, r: V3) => {
      const s = new Mesh().sphere(1, 14);
      const base = m.v.length / 8;
      for (let q = 0; q < s.v.length; q += 8) m.v.push(c[0] + s.v[q] * r[0], c[1] + s.v[q + 1] * r[1], c[2] + s.v[q + 2] * r[2], s.v[q + 3], s.v[q + 4], s.v[q + 5], 0, 0);
      m.i.push(...s.i.map((x) => x + base));
    };
    for (const side of [-1, 1]) ball(wood, [side * end, y, Z], [0.05, 0.056, 0.056]);

    const rope = new Mesh();
    const R = 0.0175;
    const line = (pts: V3[], r: number, step = 0.03) => {
      // punti a distanza costante: la torsione della corda resta regolare
      const out: V3[] = [];
      pts.slice(1).forEach((q, k) => {
        const p = pts[k];
        const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
        for (let i = k ? 1 : 0; i <= n; i++) out.push([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n, p[2] + ((q[2] - p[2]) * i) / n]);
      });
      rope.tube(out, r, 10);
    };
    const top: V3 = [0, y + up, 0.02];
    for (const side of [-1, 1]) {
      const x = side * (end - 0.055);
      // tre giri attorno all'asta e il nodo
      const wrap: V3[] = [];
      for (let a = 0; a <= 54; a++) {
        const t = (a / 18) * Math.PI * 2;
        wrap.push([x + side * (a / 54 - 0.5) * 0.075, y + Math.cos(t) * (this.o.rod * 0.36 + R), Z + Math.sin(t) * (this.o.rod * 0.36 + R)]);
      }
      rope.tube(wrap, R, 10);
      const knot: V3 = [x - side * 0.035, y + 0.085, 0.05];
      ball(rope, knot, [0.034, 0.03, 0.032]);
      // capo libero
      line([knot, [x + side * 0.012, y - 0.02, 0.085], [x + side * 0.02, y - 0.17, 0.08]], R * 0.92, 0.02);
      ball(rope, [x + side * 0.02, y - 0.18, 0.08], [0.021, 0.026, 0.021]);
    }
    // la corda è a parte: si muove (ferma, è tesa fra i nodi e il gancio)
    this.cord = new Cord(this.gl, R);
    const tied = (side: number): V3 => [side * (end - 0.09), y + 0.085, 0.05];
    this.cord.shape([tied(-1), top, tied(1)]);
    // gancio a vite nel mattone, con la rosetta
    const iron = new Mesh();
    ball(iron, [0, top[1] + 0.075, -0.05], [0.05, 0.05, 0.022]);
    const bend: V3[] = [[0, top[1] + 0.075, -0.05], [0, top[1] + 0.075, 0.03]];
    for (let a = 0; a <= 16; a++) {
      const t = Math.PI * 0.5 - (a / 16) * Math.PI * 1.5;
      bend.push([Math.cos(t) * 0.042, top[1] + 0.028 + Math.sin(t) * 0.047, 0.04]);
    }
    iron.tube(bend, 0.0135, 10);
    this.ropes = upload(this.gl, rope);
    this.iron = upload(this.gl, iron);
    this.wood = upload(this.gl, wood);
  }

  /** quello che è stampato sul telo */
  print(source: TexImageSource) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }

  /** pixel della tela in altezza */
  get tall() {
    return this.gl.drawingBufferHeight;
  }
  /** w, h: grandezza della tela in unità del telo; cy: altezza del centro della tela */
  draw(w: number, h: number, cy: number, withShadow = true, pose?: HangPose, also?: (camera: M4) => void) {
    const { gl, cloth } = this;
    [cloth.pos, cloth.normal, null, cloth.crease].forEach((data, k) => {
      if (!data) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[k]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    });
    const FAR = this.o.far ?? 13;
    const m = mul(perspective(2 * Math.atan(h / 2 / FAR), w / h, 1, 40), lookAt([0, cy, FAR], [0, cy, 0]));
    type Program = ReturnType<typeof program>;
    const at = (p: Program, name: string) => p.u(name);
    const fabric = (p: Program, mvp: M4) => {
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(at(p, "uM"), false, mvp);
      gl.uniform3fv(at(p, "uBuco"), pose?.dent ?? [0, 0, 0]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(at(p, "uTex"), 0);
      gl.bindVertexArray(this.vao);
      gl.drawElements(gl.TRIANGLES, cloth.index.length, gl.UNSIGNED_SHORT, 0);
    };
    if (pose) {
      this.cord?.shape(pose.rope);
      pose.pulls.forEach((pts, k) => (this.pulls[k] ??= new Cord(gl, 0.02)).shape(pts));
    }
    const [rodM, nailM] = pose ? [mul(m, pose.rod), mul(m, pose.nail)] : [m, m];
    const cords = [this.cord, ...this.pulls.slice(0, pose?.pulls.length ?? 0)];
    const solid = (d: Drawable | null, p: Program, mvp: M4) => {
      if (!d) return;
      gl.uniformMatrix4fv(at(p, "uM"), false, mvp);
      gl.bindVertexArray(d.vao);
      gl.vertexAttrib1f(3, 0);
      gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_SHORT, 0);
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);

    if (withShadow) {
      const S = ClothView.S;
      gl.viewport(0, 0, S, S);
      gl.clearColor(0, 0, 0, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.soft[0].fb);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.flat.p);
      gl.uniform1f(at(this.flat, "uFoto"), 1);
      fabric(this.flat, m);
      gl.uniform1f(at(this.flat, "uFoto"), 0);
      solid(this.wood, this.flat, rodM);
      solid(this.ropes, this.flat, rodM);
      solid(this.iron, this.flat, nailM);
      for (const c of cords) if (c) solid(c.drawable, this.flat, m);
      gl.disable(gl.BLEND);
      gl.useProgram(this.blur.p);
      gl.bindVertexArray(null);
      for (const [from, to, x, y] of [
        [0, 1, 0.055 / w, 0],
        [1, 0, 0, 0.055 / h],
      ]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.soft[to].fb);
        gl.bindTexture(gl.TEXTURE_2D, this.soft[from].tex);
        gl.uniform2f(at(this.blur, "uPasso"), x / 2.4, y / 2.4);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (withShadow) {
      gl.useProgram(this.shadow.p);
      gl.bindVertexArray(null);
      gl.bindTexture(gl.TEXTURE_2D, this.soft[0].tex);
      gl.uniform2f(at(this.shadow, "uSposta"), 0.1 / w, -0.15 / h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.rope.p);
    gl.uniform1i(at(this.rope, "uMat"), 1);
    solid(this.iron, this.rope, nailM);
    gl.uniform1i(at(this.rope, "uMat"), 2);
    solid(this.wood, this.rope, rodM);
    gl.uniform1i(at(this.rope, "uMat"), 0);
    solid(this.ropes, this.rope, rodM);
    for (const c of cords) if (c) solid(c.drawable, this.rope, m);
    gl.useProgram(this.main.p);
    gl.uniform2f(at(this.main, "uSize"), cloth.o.width, cloth.o.height);
    gl.uniform1f(at(this.main, "uRod"), this.o.rod);
    gl.uniform1f(at(this.main, "uNylon"), this.o.nylon);
    // con l'asta il peso è distribuito: niente grinze attorno ai punti
    gl.uniform1i(at(this.main, "uPinCount"), this.o.rod > 0 ? 0 : Math.min(4, cloth.o.pins.length));
    cloth.o.pins.slice(0, 4).forEach(([u, v], k) => gl.uniform2f(at(this.main, `uPins[${k}]`), u, v));
    fabric(this.main, m);
    also?.(m);
    gl.bindVertexArray(null);
  }
}
