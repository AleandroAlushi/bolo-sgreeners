/**
 * La palestra di casa in 3D: muro di mattoni, resina, finestre alte, ringhiera, canestro imbottito.
 * Stessi materiali del resto del sito (public/scene), qui su superfici vere, così la telecamera si muove.
 */
import { BALL_GLSL, Mesh, lookAt, mul, norm, perspective, program, project, upload, type Drawable, type M4, type V3 } from "@/components/scene/gl";
import { Mannequins, type MannequinPose } from "@/components/scene/mannequin";
import type { Net } from "./net";
import { BALL_R, BOARD, GYM, RIM_R, RIM_Y, TUBE } from "./sim";

const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uVP,uW; out vec3 vW,vN,vO; out vec2 vT;
void main(){ vec4 w=uW*vec4(aP,1.); vW=w.xyz; vN=mat3(uW)*aN; vO=aN; vT=aT; gl_Position=uVP*w; }`;

/** quello che tutti gli oggetti sanno della palestra: luci, pellicola, e cosa si vede guardando in una direzione */
const ROOM = `
uniform vec3 uEye; uniform float uFuoco; uniform sampler2D tMuro,tFin;
const vec3 L=vec3(-.36,.85,.385);
const float MZ=${GYM.back.toFixed(1)}, LX=${GYM.side.toFixed(1)}, FZ=${GYM.front.toFixed(1)}, TY=${GYM.top.toFixed(1)};
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 pellicola(vec3 c){ c*=.66; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
// plafoniere: due file, una ogni quattro metri e mezzo
float lampada(vec2 p,float m){ float z=mod(p.y+1.2,4.5)-2.25, x=abs(p.x)-3.4; return smoothstep(m,-m,abs(x)-.95)*smoothstep(m,-m,abs(z)-.2); }
vec3 calda(){ return mix(vec3(1.,.93,.82),vec3(1.,.72,.42),uFuoco*.55); }
// luce che arriva sul muro: piena a mezza altezza, più scura in alto e negli angoli
float sulMuro(float y,float lato){ return mix(.5,1.12,smoothstep(TY,3.6,y))*mix(.62,1.,smoothstep(0.,1.5,y))*mix(.72,1.,smoothstep(0.,1.4,lato)); }
vec3 vetrata(vec2 q){ return lin(texture(tFin,vec2(q.x/5.4,(q.y-4.75)/1.52)).rgb); }
/** la stanza sfocata, per i riflessi */
vec3 stanza(vec3 p,vec3 r){
  float tz=r.z<0.?(MZ-p.z)/r.z:(FZ-p.z)/max(r.z,1e-4), tx=r.x<0.?(-LX-p.x)/min(r.x,-1e-4):(LX-p.x)/max(r.x,1e-4), ty=r.y>0.?(TY-p.y)/max(r.y,1e-4):1e4;
  float t=min(tz,min(tx,ty)); vec3 h=p+r*t;
  if(ty<=t) return vec3(.012,.02,.017)+lampada(h.xz,.35)*calda()*4.2;
  vec2 q=tz<=t?h.xy:h.zy; vec3 c=vec3(.27,.072,.03)*sulMuro(h.y,2.);
  float f=smoothstep(4.55,4.95,h.y)*smoothstep(6.5,6.1,h.y); return mix(c,vec3(.16,.22,.27),f*.9);
}`;

const FS = `${ROOM}
in vec3 vW,vN,vO; in vec2 vT; out vec4 o;
uniform int uKind; uniform vec3 uColor; uniform float uGloss,uA; uniform sampler2D tTex;
uniform vec4 uOmbre[8]; uniform vec4 uBrace; uniform mat3 uBall;
${BALL_GLSL}
float riga(float d,float w){ float a=max(fwidth(d),1e-4); return clamp((w-abs(d))/a+.5,0.,1.)*min(1.,2.*w/a); }
void main(){
  vec3 v=normalize(uEye-vW), n=normalize(vN), c; float a=1.;
  if(uKind==0){ // pavimento in resina con le righe
    vec2 p=vW.xz; vec3 b=lin(texture(tTex,p/3.1).rgb)*.95; b*=.86+.22*rum(p*.35);
    float w=.026, k=0.;
    float area=step(abs(p.x),2.45)*step(p.y,4.225)*step(-1.575,p.y); b=mix(b,vec3(.012,.055,.036),area*.72);
    // le righe degli altri sport, come in palestra
    b=mix(b,vec3(.02,.09,.42),.6*max(riga(abs(p.x)-4.5,.024)*step(.2,p.y),max(riga(p.y-3.,.024),riga(p.y-9.,.024))*step(abs(p.x),4.5)));
    k=max(k,riga(p.y+1.575,w)*step(abs(p.x),7.5)); k=max(k,riga(abs(p.x)-7.5,w)*step(-1.6,p.y));
    k=max(k,riga(p.y-12.425,w)*step(abs(p.x),7.5)); k=max(k,riga(length(p-vec2(0.,12.425))-1.8,w));
    k=max(k,riga(abs(p.x)-2.45,w)*step(-1.575,p.y)*step(p.y,4.25)); k=max(k,riga(p.y-4.225,w)*step(abs(p.x),2.47));
    k=max(k,riga(length(p-vec2(0.,4.225))-1.8,w)*step(4.225,p.y));
    k=max(k,p.y>1.415?riga(length(p)-6.75,w):riga(abs(p.x)-6.6,w)*step(-1.575,p.y));
    k=max(k,riga(length(p)-1.25,w)*step(0.,p.y));
    b=mix(b,vec3(.86,.84,.76)*(.86+.14*rum(p*14.)),k*.94);
    float luce=.78+.3*lampada(p*vec2(.62,1.)+vec2(p.x>0.?1.3:-1.3,0.),2.2);
    luce*=mix(.5,1.,smoothstep(0.,1.6,p.y-MZ))*mix(.6,1.,smoothstep(0.,1.6,LX-abs(p.x)));
    for(int i=0;i<8;i++){ vec4 s=uOmbre[i]; vec2 d=p-s.xy; luce*=1.-s.w*exp(-dot(d,d)/(s.z*s.z)); }
    c=b*luce*vec3(1.75,1.62,1.42)*mix(vec3(1.),calda(),.5);
    // la resina è lucida: riflette muro, finestre e lampade, un po' mossi
    vec3 m=normalize(vec3((rum(p*2.3)-.5)*.03,1.,(rum(p*2.3+7.)-.5)*.05)); vec3 r=reflect(-v,m); r.y=max(r.y,.002);
    float f=.035+.5*pow(1.-max(dot(v,m),0.),4.5); c+=stanza(vW,r)*f*(1.-.35*k);
    vec2 g=p-uBrace.xz; c+=vec3(1.5,.42,.06)*uBrace.w*exp(-dot(g,g)*1.4)*b*3.;
  } else if(uKind==1){ // muro di mattoni
    bool fronte=abs(n.z)>.5; vec2 q=fronte?vW.xy:vec2(vW.z,vW.y); float lato=fronte?LX-abs(vW.x):min(vW.z-MZ,FZ-vW.z);
    vec3 b=lin(texture(tTex,vec2(q.x,-q.y)/2.7).rgb); b=mix(b,vec3(dot(b,vec3(.4))),.1)*vec3(.86,.74,.72);
    // zoccolo verde scuro
    float z=smoothstep(.004,-.004,q.y-.16); b=mix(b,vec3(.012,.05,.036),z);
    float luce=sulMuro(q.y,lato)*(.86+.2*rum(q*.4));
    if(fronte&&vW.z<0.){ // ombra del tabellone sul muro
      vec2 d=abs(vW.xy-vec2(.55,2.75))-vec2(.8,.42); luce*=1.-.42*smoothstep(.55,-.35,max(d.x,d.y)); }
    c=b*luce*vec3(1.95,1.78,1.55)*mix(vec3(1.),calda(),.5);
    float fy=(q.y-4.75)/1.52; if(fy>-.05&&fy<1.05){ if(fy>0.&&fy<1.) c=vetrata(q)*vec3(1.05,1.1,1.12)*1.25; else c*=.45; } else if(fy<=-.05&&fy>-.2) c*=.55+.45*smoothstep(-.05,-.2,fy);
  } else if(uKind==2){ // soffitto: lamiera scura, travi e plafoniere
    float trave=smoothstep(.16,.13,abs(mod(vW.z+3.,4.5)-2.25-1.9)); c=vec3(.016,.026,.022)*(1.+.35*sin(vW.x*21.))+trave*vec3(.02,.028,.026);
    float s=lampada(vW.xz,.03), alone=lampada(vW.xz,1.1); c+=alone*calda()*.16+s*calda()*5.;
  } else if(uKind==3){ // ringhiera (disegno con trasparenza)
    vec4 t=texture(tTex,vT); if(t.a<.05) discard; c=lin(t.rgb/max(t.a,.01))*1.15; a=t.a;
  } else if(uKind==4){ // pallone
    vec3 q=transpose(uBall)*normalize(vO), m; vec3 b=cuoio(q,.75,m); n=normalize(uBall*m); vec3 h=normalize(L+v);
    float d=max(dot(n,L),0.); vec3 cielo=mix(vec3(.1,.13,.09),vec3(.46,.42,.37),n.y*.5+.5);
    c=b*(d*vec3(2.5,2.25,1.9)+cielo)+calda()*(.17*pow(max(dot(n,h),0.),18.)+.08*pow(max(dot(n,h),0.),70.));
    c*=mix(.62,1.,smoothstep(-1.,.2,n.y)); c+=uFuoco*uGloss*vec3(1.1,.3,.03)*(.25+pow(1.-max(dot(n,v),0.),2.)*1.6); a=uA;
  } else if(uKind==5){ // vetro del tabellone
    vec3 r=reflect(-v,n); float f=.05+.6*pow(1.-abs(dot(n,v)),4.); float s=smoothstep(.12,0.,abs(fract((vW.x+vW.y*.7)*.55)-.42)-.06);
    c=stanza(vW,r)*f*2.+vec3(.5,.56,.55)*(.05+.07*s); a=.13+.1*s+f*.4; c/=max(a,.01);
  } else { // metallo verniciato e vinile
    vec3 b=uColor; float sp=.35; if(uKind==7){ float g=rum(vec2(vO.x*3.+vW.x*5.,vW.y*7.)*2.2)-.5; n=normalize(n+vec3(g*.22,g*.3,0.)); float cuc=smoothstep(.012,.0,abs(mod(vW.y,.72)-.02)); b*=1.-.65*cuc; sp=.2; }
    if(!gl_FrontFacing) n=-n; vec3 h=normalize(L+v); float d=max(dot(n,L),0.); vec3 r=reflect(-v,n);
    c=b*(d*vec3(1.75,1.6,1.38)+mix(vec3(.12,.15,.11),vec3(.5,.47,.42),n.y*.5+.5))+calda()*sp*pow(max(dot(n,h),0.),uGloss)+stanza(vW,r)*(.03+.25*pow(1.-max(dot(n,v),0.),4.));
  }
  o=vec4(pellicola(c)*a,a);
}`;

const NET_VS = `layout(location=0) in vec4 aP; uniform mat4 uVP; out float vS; out vec3 vW; void main(){ vS=aP.w; vW=aP.xyz; gl_Position=uVP*vec4(aP.xyz,1.); }`;
const NET_FS = `${ROOM}
in float vS; in vec3 vW; out vec4 o; void main(){ float t=sqrt(max(0.,1.-vS*vS)); float g=.88+.12*sin((vW.y*3.+vW.x+vW.z)*240.); vec3 c=vec3(.8,.76,.68)*(.42+.95*t)*g*mix(vec3(1.),calda(),.6); c*=mix(.72,1.,smoothstep(-.25,.2,vW.z)); o=vec4(pellicola(c),1.); }`;

const FIRE_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec2 aA; uniform mat4 uVP; uniform float uH; out vec2 vA;
void main(){ vA=aA; gl_Position=uVP*vec4(aP.xyz,1.); gl_PointSize=min(220.,aP.w*uH/gl_Position.w); }`;
/** lingue di fuoco: macchie mosse dal rumore, dal bianco-giallo al rosso, poi fumo */
const FIRE_FS = `in vec2 vA; out vec4 o;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 q=gl_PointCoord*2.-1.; float s=vA.y*37.; q+=(vec2(rum(q*2.2+s),rum(q*2.2+s+9.))-.5)*(.5+vA.x*.9);
  float r=length(q), d=smoothstep(1.,.05,r)*(.55+.45*rum(q*3.+s*2.)), u=vA.x; d*=(1.-u)*smoothstep(0.,.08,u+.03);
  vec3 c=mix(vec3(1.,.86,.45),vec3(1.,.42,.06),smoothstep(0.,.4,u)); c=mix(c,vec3(.55,.08,.02),smoothstep(.4,.9,u)); o=vec4(c*d,d*.25*smoothstep(.3,1.,u)); }`;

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
const FLAMES = 180;
const I: M4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const at = (x: number, y: number, z: number): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const hex = (h: string): V3 => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)) as V3;

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly main;
  private readonly netProgram;
  private readonly fireProgram;
  private readonly people: Mannequins;
  private readonly parts: Record<string, Drawable> = {};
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
    this.people = new Mannequins(gl);
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    this.build();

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
    ]).then(() => {});
  }

  private build() {
    const { gl, parts } = this;
    const quad = (o: V3, u: V3, v: V3, n: V3, tu = 1, tv = 1) => {
      const m = new Mesh();
      const p = (a: number, b: number): V3 => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
      m.quad(m.vert(p(0, 0), n, 0, tv), m.vert(p(1, 0), n, tu, tv), m.vert(p(1, 1), n, tu, 0), m.vert(p(0, 1), n, 0, 0));
      return upload(gl, m);
    };
    const { back, side, front, top } = GYM;
    const deep = front - back;
    parts.floor = quad([-side, 0, front], [side * 2, 0, 0], [0, 0, -deep], [0, 1, 0]);
    parts.roof = quad([-side, top, back], [side * 2, 0, 0], [0, 0, deep], [0, -1, 0]);
    parts.wallBack = quad([-side, 0, back], [side * 2, 0, 0], [0, top, 0], [0, 0, 1]);
    parts.wallLeft = quad([-side, 0, front], [0, 0, -deep], [0, top, 0], [1, 0, 0]);
    parts.wallRight = quad([side, 0, back], [0, 0, deep], [0, top, 0], [-1, 0, 0]);
    const RAIL = 1.05;
    parts.rail = quad([-side, 0, back + 0.35], [side * 2, 0, 0], [0, RAIL, 0], [0, 0, 1], (side * 2) / (RAIL * 1.846), 1);

    // il canestro. Tutto a partire dal centro del ferro (0, RIM_Y, 0)
    const boxes = (list: [V3, V3, number][]) => {
      const m = new Mesh();
      for (const [c, s, bevel] of list) {
        const b = new Mesh().box(s[0], s[1], s[2], bevel);
        const base = m.v.length / 8;
        for (let i = 0; i < b.v.length; i += 8) m.v.push(b.v[i] + c[0], b.v[i + 1] + c[1], b.v[i + 2] + c[2], ...b.v.slice(i + 3, i + 8));
        m.i.push(...b.i.map((k) => k + base));
      }
      return upload(gl, m);
    };
    const z = BOARD.z - BOARD.thick / 2;
    const mid = (BOARD.y0 + BOARD.y1) / 2;
    const tall = BOARD.y1 - BOARD.y0;
    const E = 0.045;
    parts.glass = boxes([[[0, mid, z], [1.76, tall - 0.04, 0.012], 0.002]]);
    parts.frame = boxes([
      [[0, BOARD.y1 - E / 2, z], [1.8, E, 0.05], 0.008],
      [[-0.9 + E / 2, mid, z], [E, tall, 0.05], 0.008],
      [[0.9 - E / 2, mid, z], [E, tall, 0.05], 0.008],
    ]);
    const S = 0.05;
    parts.square = boxes([
      [[0, 3.5 - S / 2, z + 0.012], [0.59, S, 0.012], 0.002],
      [[0, 3.05 + S / 2, z + 0.012], [0.59, S, 0.012], 0.002],
      [[-0.295 + S / 2, 3.275, z + 0.012], [S, 0.45, 0.012], 0.002],
      [[0.295 - S / 2, 3.275, z + 0.012], [S, 0.45, 0.012], 0.002],
    ]);
    // gomma blu sul bordo basso e sugli spigoli
    parts.pads = boxes([
      [[0, BOARD.y0, z], [1.86, 0.08, 0.09], 0.03],
      [[-0.9, BOARD.y0 + 0.17, z], [0.07, 0.38, 0.09], 0.03],
      [[0.9, BOARD.y0 + 0.17, z], [0.07, 0.38, 0.09], 0.03],
    ]);
    const ring: V3[] = Array.from({ length: 49 }, (_, k) => {
      const a = (k / 48) * Math.PI * 2;
      return [Math.cos(a) * RIM_R, RIM_Y, Math.sin(a) * RIM_R];
    });
    parts.rim = upload(gl, new Mesh().tube(ring, TUBE, 10).tube([[-0.07, RIM_Y - 0.03, -0.2], [-0.07, RIM_Y - 0.09, BOARD.z]], 0.009, 8).tube([[0.07, RIM_Y - 0.03, -0.2], [0.07, RIM_Y - 0.09, BOARD.z]], 0.009, 8));
    parts.bracket = boxes([[[0, RIM_Y - 0.04, -0.3], [0.16, 0.1, 0.17], 0.012]]);
    parts.arm = upload(
      gl,
      new Mesh()
        .tube([[-0.28, 3.1, -0.46], [-0.1, 2.75, -2.2]], 0.032, 10)
        .tube([[0.28, 3.1, -0.46], [0.1, 2.75, -2.2]], 0.032, 10)
        .tube([[0, 3.75, -0.46], [0, 3.1, -2.2]], 0.032, 10)
        .tube([[-0.4, 3.75, -0.46], [0.4, 3.75, -0.46]], 0.025, 8)
        .tube([[-0.4, 3.1, -0.46], [0.4, 3.1, -0.46]], 0.025, 8),
    );
    parts.post = boxes([[[0, 2.62, -2.3], [0.17, 1.4, 0.17], 0.02]]);
    parts.pillar = boxes([[[0, 1.08, -2.3], [0.44, 2.16, 0.44], 0.07]]);
    parts.ball = upload(gl, new Mesh().sphere(BALL_R, 26));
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

  dress(back: HTMLCanvasElement, front: HTMLCanvasElement) {
    this.people.dress(0, back);
    this.people.plain(front);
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

  draw(view: View, who: { at: V3; yaw: number; pose: MannequinPose }, balls: BallDraw[], net: Net, shadows: Shadow[], flames: Flame[], fire: number, glow: [V3, number]) {
    const { gl, canvas, parts, tex } = this;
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
    const vp = (this.vp = mul(perspective(view.fov, w / h, 0.12, 60, view.sx, view.sy), lookAt(view.eye, view.look)));

    const { p, u } = this.main;
    const room = (find: (n: string) => WebGLUniformLocation | null) => {
      gl.uniformMatrix4fv(find("uVP"), false, vp);
      gl.uniform3fv(find("uEye"), view.eye);
      gl.uniform1f(find("uFuoco"), fire);
      gl.uniform1i(find("tTex"), 0);
      gl.uniform1i(find("tMuro"), 1);
      gl.uniform1i(find("tFin"), 2);
    };
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex.muro);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, tex.fin);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(p);
    room(u);
    gl.uniform4f(u("uBrace"), ...glow[0], glow[1]);
    const dark = new Float32Array(32);
    shadows.slice(0, 8).forEach((s, i) => dark.set([s.x, s.z, s.r, s.a], i * 4));
    for (let i = shadows.length; i < 8; i++) dark[i * 4 + 2] = 1;
    gl.uniform4fv(u("uOmbre[0]"), dark);
    const put = (name: string, kind: number, color: V3 = [1, 1, 1], gloss = 40, m: M4 = I) => {
      gl.uniform1i(u("uKind"), kind);
      gl.uniform3fv(u("uColor"), color);
      gl.uniform1f(u("uGloss"), gloss);
      gl.uniformMatrix4fv(u("uW"), false, m);
      gl.bindVertexArray(parts[name].vao);
      gl.drawElements(gl.TRIANGLES, parts[name].count, gl.UNSIGNED_SHORT, 0);
    };
    gl.bindTexture(gl.TEXTURE_2D, tex.muro);
    for (const name of ["wallBack", "wallLeft", "wallRight"]) put(name, 1);
    put("roof", 2);
    gl.bindTexture(gl.TEXTURE_2D, tex.resina);
    put("floor", 0);
    gl.bindTexture(gl.TEXTURE_2D, tex.ring);
    put("rail", 3);
    const blue = hex("#1c4fb4");
    put("pillar", 7, blue, 22);
    put("post", 6, hex("#a3a49c"), 40);
    put("arm", 6, hex("#8d8f8a"), 40);
    put("frame", 6, hex("#e6e6e0"), 60);
    put("square", 6, hex("#ee8a1c"), 40);
    put("pads", 7, blue, 26);
    put("bracket", 6, hex("#e2571a"), 40);
    put("rim", 6, hex("#f0641c"), 70);

    const shoot = balls.filter((b) => b.a > 0.01);
    for (const b of shoot) {
      gl.uniformMatrix3fv(u("uBall"), false, b.spin);
      gl.uniform1f(u("uA"), b.a);
      put("ball", 4, [1, 1, 1], b.hot ? 1 : 0, at(...b.p));
    }

    gl.useProgram(this.netProgram.p);
    room(this.netProgram.u);
    gl.bindVertexArray(this.netVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.netBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, net.ribbons(view.eye));
    gl.drawElements(gl.TRIANGLES, net.index.length, gl.UNSIGNED_SHORT, 0);

    // il vetro dopo quello che gli sta dietro
    gl.useProgram(p);
    gl.depthMask(false);
    put("glass", 5);
    gl.depthMask(true);

    // chi tira, nel suo sistema: così la luce sulla maglia è sempre quella di chi lo guarda da dietro
    const a = (who.yaw * Math.PI) / 180;
    const turn: M4 = new Float32Array([Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, who.at[0], who.at[1], who.at[2], 1]);
    this.people.draw(mul(vp, turn), 0, who.pose);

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
