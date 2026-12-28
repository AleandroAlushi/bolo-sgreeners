/**
 * Le persone che rimettono su il banner della partita: giocatori e staff in 3D, con statura, corporatura,
 * viso, capelli e barba misurati sulle loro foto (scripts/scene/persone, corpo di partenza MakeHuman, CC0).
 * Stessa scena e stessa luce del telo; ognuno fa ombra su di sé e sul parquet.
 *
 * I file si scaricano solo quando servono: si chiama `load` appena si sa chi viene.
 */
import { LUCE } from "./cloth-gl";
import { cross, lookAt, model, mul, norm, ortho, programs, sub, type M4, type V3 } from "./gl";
import { PEOPLE_VERSION } from "./people-list";
import { Skeleton, type Pose } from "./people-rig";

export interface PersonPose extends Pose {
  /** dove poggia i piedi (y già sul pavimento), quanto è grande, da che parte è girato (gradi; 0 = verso il muro) */
  at: V3;
  scale: number;
  yaw: number;
  /** 0 invisibile, 1 pieno */
  show: number;
}
/** quello che ha addosso: il disegno visto da davanti e da dietro */
export interface Outfit {
  front: HTMLCanvasElement;
  back: HTMLCanvasElement;
}

const DIR = "/scene/persone";
const LIGHT: V3 = [-0.417, 0.695, 0.585];
const SHADOW = 1024;

// ---------------------------------------------------------------- file
interface Head {
  tables: Record<string, [number, number, "u8" | "u16" | "f32"]>;
}
interface Common extends Head {
  bones: string[];
  parent: number[];
  /** primo vertice, quanti, primo indice, quanti */
  parts: Record<"skin" | "eyes" | "shoes" | "shorts" | "canotta" | "maglietta", [number, number, number, number]>;
}
interface Person extends Head {
  slug: string;
  top: "canotta" | "maglietta";
  tall: number;
  joints: number[];
  skin: V3;
  hair: V3;
  iris: V3;
  shoes: [V3, V3];
  socks: V3;
  strands: [number, number];
  box: number[];
  wide: number;
}
interface Pack<H> {
  head: H;
  u8: (name: string) => Uint8Array;
  u16: (name: string) => Uint16Array;
  f32: (name: string) => Float32Array;
}
async function read<H extends Head>(name: string): Promise<Pack<H>> {
  const res = await fetch(`${DIR}/${name}.bin?v=${PEOPLE_VERSION}`);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const data = await res.arrayBuffer();
  const n = new DataView(data).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n))) as H;
  const at = (k: string) => [data, 4 + n + head.tables[k][0], head.tables[k][1]] as const;
  return { head, u8: (k) => new Uint8Array(...at(k)), u16: (k) => new Uint16Array(...at(k)), f32: (k) => new Float32Array(...at(k)) };
}
const picture = async (name: string) => {
  const img = new Image();
  img.src = `${DIR}/${name}.webp?v=${PEOPLE_VERSION}`;
  await img.decode();
  return img;
};
let shared: Promise<[Pack<Common>, HTMLImageElement, HTMLImageElement]> | null = null;
const common = () =>
  (shared ??= Promise.all([read<Common>("corpo"), picture("pelle"), picture("scarpe")]).catch((e) => {
    shared = null;
    throw e;
  }));

// ---------------------------------------------------------------- disegno
const BONES = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in vec4 aB; layout(location=4) in vec4 aW; layout(location=5) in vec2 aL;
uniform vec4 uB[159]; uniform mat4 uW;
mat3x4 ossa(){ mat3x4 m=mat3x4(0.); for(int k=0;k<4;k++){ int i=int(aB[k]+.5)*3; m+=aW[k]*mat3x4(uB[i],uB[i+1],uB[i+2]); } return m; }`;
const VS = `${BONES}
// centroid: con triangoli più piccoli di un pixel i valori non devono uscire dal triangolo (puntini scuri)
uniform mat4 uM; centroid out vec3 vP,vN,vO; centroid out vec2 vT,vL;
void main(){ mat3x4 b=ossa(); vec4 w=uW*vec4(vec4(aP,1.)*b,1.); vP=w.xyz; vN=mat3(uW)*(vec4(aN,0.)*b); vO=aN; vT=aT; vL=aL; gl_Position=uM*w; }`;
const VS_OMBRA = `${BONES}
uniform mat4 uS; void main(){ gl_Position=uS*(uW*vec4(vec4(aP,1.)*ossa(),1.)); }`;
const VUOTO = `void main(){}`;

/** l'ombra che una persona fa su di sé: sfumata, letta dalla profondità vista dai fari */
const OMBRA = `
uniform sampler2DShadow uOmbra; uniform mat4 uS;
float ombra(vec3 p,vec3 n,float largo){
  vec4 q=uS*vec4(p+n*.012,1.); vec3 c=q.xyz*.5+.5; if(c.x<0.||c.x>1.||c.y<0.||c.y>1.) return 1.;
  float a=h2(gl_FragCoord.xy)*6.2832, s=0.; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int k=0;k<8;k++){ float t=(float(k)+.5)/8.; vec2 d=r*(sqrt(t)*vec2(cos(float(k)*2.39996),sin(float(k)*2.39996))); s+=texture(uOmbra,vec3(c.xy+d*largo,c.z-.0016)); }
  return s/8.;
}`;

const CORPO = `${LUCE}${OMBRA}
centroid in vec3 vP,vN,vO; centroid in vec2 vT,vL; out vec4 o;
uniform int uMat; uniform float uVela,uSopra,uSeme; uniform vec3 uTinta,uIride,uScarpa,uScarpa2,uCalza;
uniform sampler2D uPelle,uViso,uDavanti,uDietro;
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
void main(){
  vec3 n=normalize(vN), v=vec3(0.,0.,1.), b; float luceVera=vL.x; float s=ombra(vP,n,.0032);
  float d=dot(n,L); vec3 h=normalize(L+v); float ha=max(dot(n,h),0.), bordo=1.-max(n.z,0.);
  vec3 sole=vec3(2.5,2.28,1.95), c; float spec=0.;
  if(uMat==0){ // pelle: la luce entra e sfuma verso il rosso dove comincia l'ombra
    vec2 st=vec2(vT.x,1.-vT.y); b=lin(texture(uPelle,st).rgb)/vec3(.80,.47,.31)*lin(uTinta);
    // il viso di ognuno, misurato e dipinto da volti.py: sopracciglia, barba, labbra, attaccatura dei capelli
    vec2 q=(vT-vec2(.632,.14))/vec2(.368,.68); float lucido=1.;
    if(q.x>0.&&q.y>0.&&q.y<1.){
      vec3 viso=lin(texture(uViso,vec2(q.x,1.-q.y)).rgb); float dentro=smoothstep(0.,.03,q.x)*smoothstep(0.,.03,q.y);
      b=mix(b,viso,dentro); lucido=mix(1.,smoothstep(.1,.75,dot(viso,vec3(.3,.6,.1))/dot(lin(uTinta),vec3(.3,.6,.1))),dentro);
    }
    b=mix(vec3(dot(b,vec3(.3,.6,.1))),b,.86);
    vec3 giro=vec3(.30,.225,.19), dif=pow(max(vec3(0.),(d+giro)/(1.+giro)),vec3(1.2)); vec3 om=vec3(mix(s,1.,.06),s,s);
    vec3 cavo=pow(vec3(luceVera),vec3(.8,1.1,1.25));
    c=b*(dif*om*vec3(1.86,1.83,1.76)+(ambiente(n)*vec3(.86,1.,1.12)+vec3(.05,.06,.065))*cavo); c+=vec3(.4,.16,.1)*b*pow(bordo,2.5)*.2*s;
    spec=(pow(ha,14.)*.055+pow(ha,48.)*.075)*lucido*(.4+.6*rum(vT*240.));
    c+=vec3(1.,.95,.88)*spec*s*sole*.42;
  } else if(uMat==1){ // occhi
    vec3 q=normalize(vO); float a=acos(clamp(q.z,-1.,1.));
    b=mix(vec3(.50,.47,.44),vec3(.42,.27,.23),smoothstep(.55,1.05,a)); b=mix(lin(uIride)*(1.25-.75*smoothstep(.24,.44,a)),b,smoothstep(.41,.47,a)); b=mix(vec3(.004),b,smoothstep(.13,.18,a));
    // la palpebra di sopra fa ombra sull'occhio
    float palpebra=mix(.32,1.,smoothstep(.42,.02,q.y)); c=b*(max(0.,d*.45+.5)*mix(.55,1.,s)*sole*.62+ambiente(n)*.7)*palpebra+vec3(.9)*smoothstep(.985,.995,dot(q,normalize(vec3(-.16,.2,1.))))*.55;
  } else if(uMat==2){ // scarpe da ginnastica e calzini
    vec3 t=texture(uPelle,vec2(vT.x,1.-vT.y)).rgb; float nitido=t.r*2.; bool suola=vT.y>.71&&vT.x>.2; bool calza=vT.x>.775&&vT.y<.147;
    b=mix(lin(uScarpa2),lin(uScarpa),t.g)*mix(.62,1.12,t.b*1.2); if(suola) b=lin(vec3(.86,.84,.8))*.7;
    if(calza){ b=lin(uCalza); n=normalize(n+vec3(.16*sin(vT.x*700.),0.,0.)); d=dot(n,L); }
    b*=mix(1.,nitido,calza?.12:.75);
    c=b*(pow(max(0.,(d+.2)/1.2),1.3)*s*sole+ambiente(n)*.85*luceVera); c+=vec3(1.,.95,.88)*pow(ha,30.)*(calza?0.:.09)*s*nitido;
  } else { // stoffa: canotta o maglietta (3) e pantaloncini (4)
    bool fuori=gl_FrontFacing; if(!fuori) n=-n;
    vec4 t; vec2 m; float nylon=1.;
    if(uMat==3){ t=vL.y>.5?texture(uDietro,vT):texture(uDavanti,vT); b=lin(t.rgb/max(t.a,.001)); m=vT*vec2(1.8,2.45)*vec2(uSopra>.5?1.5:1.,1.); nylon=uSopra>.5?0.:1.; }
    else {
      // neri, fascia di lato arancio e verde bordata d'azzurro, orlo azzurro
      vec2 p=vT*vec2(800.,660.); float x=abs(p.x-400.), orlo=p.y<170.?mix(195.,234.,p.y/170.):p.y<390.?mix(234.,268.,(p.y-170.)/220.):mix(268.,292.,(p.y-390.)/190.);
      float dentro=orlo-x, fascia=mix(44.,74.,p.y/600.), g=p.y/600.;
      b=vec3(.0125,.0135,.017); vec3 lato=mix(vec3(.80,.17,.012),vec3(.075,.36,.03),smoothstep(.34,.56,g)); vec3 azzurro=vec3(.16,.4,.58);
      b=mix(b,azzurro,smoothstep(fascia+9.,fascia+6.,dentro)); b=mix(b,lato,smoothstep(fascia+1.,fascia-2.,dentro)); float fine=mix(644.,580.,clamp((x-18.)/274.,0.,1.))-28.; b=mix(b,azzurro,smoothstep(fine,fine+4.,p.y)); m=vT*vec2(2.,1.6);
      b*=1.-.55*exp(-pow((p.y-fine)*.35,2.));
    }
    // pieghe lunghe che scendono e grinze corte ai fianchi, come sulle maglie dello spogliatoio
    float giu=smoothstep(.05,.95,vT.y), sm=uSeme*17.3+vL.y*5.; vec2 q=vec2(m.x*mix(5.2,3.8,giu)+.55*sin(m.y*1.3+sm)+sm,m.y*.62); float e=.06;
    float a0=rum(q)+.45*rum(q*vec2(2.3,1.6)+7.), a1=rum(q+vec2(e,0.))+.45*rum((q+vec2(e,0.))*vec2(2.3,1.6)+7.); float piega=(a1-a0)/e;
    vec2 g2=vec2(m.x*3.1+m.y*4.2,m.y*3.4-m.x*2.1)+sm; float grinza=rum(g2*1.7+vec2(.12,.12))-rum(g2*1.7);
    vec3 lungo=normalize(cross(vec3(0.,1.,0.),n)+vec3(1e-4,0.,0.)); n=normalize(n-lungo*piega*mix(.16,.34,giu)*(fuori?1.:-1.)+vec3(grinza,grinza,0.)*.8); float fondo=smoothstep(.72,.3,a0)*mix(.2,.42,giu);
    d=dot(n,L); ha=max(dot(n,h),0.);
    c=b*(pow(max(0.,(d+.22)/1.22),1.35)*s*sole+ambiente(n)*.85*luceVera)*(1.-.55*fondo);
    vec2 rete=vec2(31.,36.)*(uMat==4?1.7:1.), r=m*rete; r.x+=.5*mod(floor(r.y),2.); float px=max(fwidth(m.x)*rete.x,fwidth(m.y)*rete.y); c*=1.-.32*nylon*(1.-smoothstep(.10,.34,length(fract(r)-.5)))*(1.-smoothstep(.30,.62,px));
    c+=vec3(1.,.93,.82)*(pow(ha,9.)*.032+pow(ha,40.)*.02)*nylon*s+vec3(.6,.42,.26)*pow(1.-max(n.z,0.),3.)*.07*luceVera;
    if(!fuori) c*=.32;
  }
  o=vec4(pellicola(c)*uVela,uVela);
}`;

/** una ciocca è un nastro sottile girato verso chi guarda */
const CIOCCA = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aD; layout(location=2) in vec4 aQ; // aQ: lato, lungo, aperto, seme
uniform vec4 uTesta[3]; uniform mat4 uW,uM; uniform vec3 uVerso; uniform float uLargo,uPunto; // uPunto: quanto è grande un pixel
vec3 osso(vec4 p){ return vec3(dot(uTesta[0],p),dot(uTesta[1],p),dot(uTesta[2],p)); }
vec4 nastro(out vec3 t,out vec3 w){ t=normalize(mat3(uW)*osso(vec4(aD,0.))); w=(uW*vec4(osso(vec4(aP,1.)),1.)).xyz; vec3 l=normalize(cross(t,uVerso));
  float s=mix(.75,1.,smoothstep(0.,.25,aQ.y))*mix(1.,.12,smoothstep(.5,1.,aQ.y)); return vec4(w+l*aQ.x*max(uLargo*s*length(uW[0].xyz),uPunto*1.5)*.5,1.); }`;
const VS_CAPELLI = `${CIOCCA}
uniform vec3 uCentro; centroid out vec3 vT,vP,vN; centroid out vec4 vQ;
void main(){ vec4 p=nastro(vT,vP); vQ=aQ; vN=normalize(mat3(uW)*osso(vec4(aP-uCentro,0.))); gl_Position=uM*p; }`;
const VS_CAPELLI_OMBRA = `${CIOCCA}
void main(){ vec3 t,w; gl_Position=uM*nastro(t,w); }`;
const CAPELLI = `${LUCE}${OMBRA}
centroid in vec3 vT,vP,vN; centroid in vec4 vQ; out vec4 o; uniform vec3 uCapelli; uniform float uVela,uFine; // uFine: 0 = una ciocca è più sottile di un pixel, 1 = si vede bene
void main(){
  vec3 t=normalize(vT), n=normalize(vN), v=vec3(0.,0.,1.), h=normalize(L+v); float caso=mix(.5,fract(vQ.w*7.31),mix(.35,1.,uFine)), aperto=mix(sqrt(vQ.z),vQ.z,uFine);
  vec3 b=pow(uCapelli,vec3(2.2))*mix(.72,1.35,caso)*mix(.62,1.12,vQ.y)*(1.-.25*vQ.x*vQ.x);
  float s=mix(1.,ombra(vP,n,mix(.012,.006,uFine)),mix(.6,.8,uFine));
  float tl=dot(t,L), seno=sqrt(max(0.,1.-tl*tl)), faccia=pow(max(0.,(dot(n,L)+.35)/1.35),1.2), dif=mix(seno*faccia,faccia,.45);
  float th=dot(t,h), th2=dot(normalize(t+n*(.1+.12*caso)),h);
  float r1=pow(sqrt(max(0.,1.-th*th)),70.)*.10, r2=pow(sqrt(max(0.,1.-th2*th2)),22.)*.32;
  vec3 c=b*(dif*vec3(2.05,1.9,1.68)*s*aperto+ambiente(n)*.85*aperto*aperto);
  c+=(vec3(1.,.92,.8)*r1*mix(.35,1.,uFine)+b*r2*2.2)*faccia*s*aperto;
  o=vec4(pellicola(c)*uVela,uVela);
}`;

/** l'ombra sul parquet: più lontano è chi la fa, più è sfumata */
const VS_TERRA = `layout(location=0) in vec2 aP; uniform mat4 uM; uniform vec4 uQuadro; uniform vec2 uPiano; out vec3 vP;
void main(){ vec2 q=mix(uQuadro.xy,uQuadro.zw,aP); vP=vec3(q.x,uPiano.x-uPiano.y*q.y,q.y); gl_Position=uM*vec4(vP,1.); }`;
const TERRA = `${LUCE}
in vec3 vP; out vec4 o; uniform sampler2DShadow uOmbra; uniform mat4 uS; uniform float uVela; uniform vec4 uPiedi; uniform float uScala;
void main(){
  vec4 q=uS*vec4(vP+vec3(0.,.004,0.),1.); vec3 c=q.xyz*.5+.5; float a=h2(gl_FragCoord.xy)*6.2832, s=0., lontano=clamp(length(vP.xz-uPiedi.xz)/(1.3*uScala),0.,1.), largo=mix(.004,.03,lontano);
  for(int k=0;k<20;k++){ float t=(float(k)+.5)/20.; float g=a+float(k)*2.39996; s+=1.-texture(uOmbra,vec3(c.xy+sqrt(t)*vec2(cos(g),sin(g))*largo,c.z-.001)); }
  s/=20.; vec2 p=(vP.xz-uPiedi.xz)/(vec2(.30,.24)*uScala); float vicino=exp(-dot(p,p))*.34;
  float buio=(1.-(1.-s*.62*mix(1.,.55,lontano))*(1.-vicino))*uVela; o=vec4(vec3(.03,.014,.006)*buio,buio);
}`;

interface Body {
  head: Person;
  skeleton: Skeleton;
  vao: WebGLVertexArrayObject;
  hair: { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number; centre: V3 };
  art: [WebGLTexture, WebGLTexture];
  face: WebGLTexture;
  map: { fb: WebGLFramebuffer; tex: WebGLTexture };
  /** la memoria della scheda da liberare quando il posto passa a un altro */
  free: () => void;
  /** la posa di questo fotogramma */
  now: { root: M4; sun: M4; bones: Float32Array; pose: PersonPose } | null;
}

export class People {
  private readonly bodies: (Body | null)[] = [null, null];
  private readonly waiting = [true, true];
  private kit: Awaited<ReturnType<People["prepareKit"]>> | null = null;
  private setup: ReturnType<People["prepareKit"]> | null = null;
  private dead = false;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  /** ci sono tutti e due; vale anche se il telefono non è riuscito a scaricarli: il banner sale lo stesso */
  get ready() {
    return !this.waiting.some(Boolean);
  }
  /** quanta strada fa in due passi chi sta al posto `which`, in metri */
  stride(which: number) {
    return this.bodies[which]?.skeleton.stride ?? 1.2;
  }
  destroy() {
    this.dead = true;
  }

  /** scarica e prepara la persona al posto 0 (sinistra) o 1 (destra) */
  async load(which: number, slug: string, clothes: Promise<Outfit>) {
    this.waiting[which] = true;
    try {
      const [body, person, face, outfit] = await Promise.all([common(), read<Person>(slug), picture(slug), clothes]);
      if (this.dead || this.gl.isContextLost()) return;
      this.kit = await (this.setup ??= this.prepareKit(...body));
      if (this.dead || this.gl.isContextLost()) return;
      this.bodies[which]?.free();
      this.bodies[which] = this.build(body[0], person, face, outfit);
    } catch (e) {
      console.warn("Persone del banner non disponibili", e);
    }
    this.waiting[which] = false;
  }

  private texture(source: TexImageSource, unit = 4) {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, unit);
    return tex;
  }

  /** quello che è uguale per tutti e due */
  private async prepareKit(pack: Pack<Common>, skin: HTMLImageElement, shoes: HTMLImageElement) {
    const { gl } = this;
    const buffer = (data: AllowSharedBufferSource, kind: number = gl.ARRAY_BUFFER) => {
      const b = gl.createBuffer()!;
      gl.bindVertexArray(null);
      gl.bindBuffer(kind, b);
      gl.bufferData(kind, data, gl.STATIC_DRAW);
      return b;
    };
    const light = pack.u8("light");
    const side = pack.u8("side");
    const both = new Uint8Array(light.length * 2);
    light.forEach((l, i) => both.set([l, side[i] * 255], i * 2));
    const ready = await programs(gl, { body: [VS, CORPO], cast: [VS_OMBRA, VUOTO], hair: [VS_CAPELLI, CAPELLI], hairCast: [VS_CAPELLI_OMBRA, VUOTO], floor: [VS_TERRA, TERRA] });
    return {
      ...ready,
      index: buffer(pack.u16("index"), gl.ELEMENT_ARRAY_BUFFER),
      uv: buffer(pack.u16("uv")),
      bone: buffer(pack.u8("bone")),
      weight: buffer(pack.u8("weight")),
      light: buffer(both),
      quad: buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])),
      skin: this.texture(skin),
      shoes: this.texture(shoes),
      parts: pack.head.parts,
    };
  }

  private build(pack: Pack<Common>, person: Pack<Person>, face: HTMLImageElement, outfit: Outfit): Body {
    const { gl } = this;
    const kit = this.kit!;
    const { parts, bones, parent } = pack.head;
    const head = person.head;
    const top = parts[head.top];
    const total = parts.maglietta[0] + parts.maglietta[1];

    // ---- posizioni: pelle e occhi in ventesimi di millimetro; il resto a gruppi di 64 vertici, ognuno con il suo zero e il suo passo
    const block = person.f32("block");
    const packed = person.u8("at");
    const common = parts.canotta[0];
    const pos = new Float32Array(total * 3);
    const fine = person.u16("fine");
    fine.forEach((v, i) => (pos[i] = v / 20000 - 1));
    const first = fine.length / 3;
    for (let i = 0; i < packed.length / 3; i++) {
      const b = (i >> 6) * 6;
      const to = i + first < common ? i + first : i + first - common + top[0];
      for (let k = 0; k < 3; k++) pos[to * 3 + k] = block[b + k] + packed[i * 3 + k] * block[b + 3 + k];
    }
    // ---- normali: i vertici divisi solo dalla coordinata della pelle restano un punto solo
    const index = pack.u16("index");
    const weld = pack.u16("weld");
    const normal = new Float32Array(total * 3);
    for (const name of ["skin", "eyes", "shoes", "shorts", head.top] as const) {
      const [v0, n, i0, m] = parts[name];
      const sum = new Float32Array(n * 3);
      const p = (i: number): V3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      for (let t = i0; t < i0 + m; t += 3) {
        const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
        const face = cross(sub(p(b), p(a)), sub(p(c), p(a)));
        for (const q of [a, b, c]) for (let k = 0; k < 3; k++) sum[weld[q] * 3 + k] += face[k];
      }
      for (let i = 0; i < n; i++) {
        const w = weld[v0 + i] * 3;
        normal.set(norm([sum[w], sum[w + 1], sum[w + 2]]), (v0 + i) * 3);
      }
    }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const own: WebGLBuffer[] = [];
    const attribute = (at: number, data: Float32Array | WebGLBuffer, size: number, type: number, unit: boolean) => {
      if (data instanceof Float32Array) {
        own.push(gl.createBuffer()!);
        gl.bindBuffer(gl.ARRAY_BUFFER, own[own.length - 1]);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      } else gl.bindBuffer(gl.ARRAY_BUFFER, data);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, type, unit, 0, 0);
    };
    attribute(0, pos, 3, gl.FLOAT, false);
    attribute(1, normal, 3, gl.FLOAT, false);
    attribute(2, kit.uv, 2, gl.UNSIGNED_SHORT, true);
    attribute(3, kit.bone, 4, gl.UNSIGNED_BYTE, false);
    attribute(4, kit.weight, 4, gl.UNSIGNED_BYTE, true);
    attribute(5, kit.light, 2, gl.UNSIGNED_BYTE, true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, kit.index);
    gl.bindVertexArray(null);

    const rest = Array.from({ length: bones.length }, (_, i) => head.joints.slice(i * 3, i * 3 + 3) as V3);
    const [f, b] = [this.texture(outfit.front), this.texture(outfit.back)];
    const look = this.texture(face);
    const hair = this.locks(person, rest[bones.indexOf("head")]);
    const map = this.shadowMap();
    const free = () => {
      [f, b, look, map.tex].forEach((t) => gl.deleteTexture(t));
      [...own, ...hair.buffers].forEach((x) => gl.deleteBuffer(x));
      [vao, hair.vao].forEach((x) => gl.deleteVertexArray(x));
      gl.deleteFramebuffer(map.fb);
    };
    return { head, skeleton: new Skeleton({ bones, parent, rest }, head.tall), vao, hair, art: [f, b], face: look, map, free, now: null };
  }

  /** i capelli: da linee di punti a nastri */
  private locks(person: Pack<Person>, joint: V3) {
    const { gl } = this;
    const { strands, box } = person.head;
    const [n, k] = strands;
    const [raw, open] = [person.u8("hair"), person.u8("open")];
    const v = new Float32Array(n * k * 2 * 10);
    const index = new Uint16Array(n * (k - 1) * 6);
    const at = (s: number, j: number): V3 => [0, 1, 2].map((c) => box[c] + raw[(s * k + j) * 3 + c] * box[3 + c]) as V3;
    let o = 0;
    let q = 0;
    for (let s = 0; s < n; s++) {
      const seed = ((s * 2654435761) >>> 0) / 4294967296;
      for (let j = 0; j < k; j++) {
        const p = at(s, j);
        const d = norm(sub(at(s, Math.min(k - 1, j + 1)), at(s, Math.max(0, j - 1))));
        const base = o / 10;
        for (const side of [-1, 1]) {
          v.set([...p, ...d, side, j / (k - 1), open[s * k + j] / 255, seed], o);
          o += 10;
        }
        if (j < k - 1) {
          index.set([base, base + 1, base + 2, base + 1, base + 3, base + 2], q);
          q += 6;
        }
      }
    }
    const vao = gl.createVertexArray()!;
    const buffers = [gl.createBuffer()!, gl.createBuffer()!];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    [3, 3, 4].reduce((off, size, a) => {
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, size, gl.FLOAT, false, 40, off);
      return off + size * 4;
    }, 0);
    gl.bindVertexArray(null);
    return { vao, buffers, count: index.length, centre: [joint[0], joint[1] + 0.08, joint[2] + 0.02] as V3 };
  }

  private shadowMap() {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, tex };
  }

  /** mette in posa e calcola le ombre: si chiama prima di disegnare il telo */
  prepare(poses: PersonPose[] | null) {
    const { gl, kit } = this;
    this.bodies.forEach((b, i) => {
      if (b) b.now = null;
      const p = poses?.[i];
      if (!b || !kit || !p || p.show <= 0.01) return;
      // yaw 0 = verso il muro: il corpo a riposo guarda dalla parte opposta
      const a = ((p.yaw + 180) * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const root = mul(model(p.at, [p.scale, p.scale, p.scale]), new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]));
      const middle: V3 = [p.at[0], p.at[1] + 1.02 * p.scale, p.at[2]];
      const half = 1.28 * p.scale;
      const sun = mul(ortho(half, half, 0.5, 6), lookAt([middle[0] + LIGHT[0] * 3, middle[1] + LIGHT[1] * 3, middle[2] + LIGHT[2] * 3], middle));
      const bones = b.skeleton.pose(p);
      b.now = { root, sun, bones, pose: p };

      gl.bindFramebuffer(gl.FRAMEBUFFER, b.map.fb);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      gl.useProgram(kit.cast.p);
      gl.uniform4fv(kit.cast.u("uB[0]"), bones);
      gl.uniformMatrix4fv(kit.cast.u("uW"), false, root);
      gl.uniformMatrix4fv(kit.cast.u("uS"), false, sun);
      gl.bindVertexArray(b.vao);
      for (const name of ["skin", "shoes", "shorts", b.head.top] as const) this.part(name);
      gl.useProgram(kit.hairCast.p);
      this.hairUniforms(kit.hairCast, b, sun, LIGHT, 0);
      gl.bindVertexArray(b.hair.vao);
      gl.drawElements(gl.TRIANGLES, b.hair.count, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindVertexArray(null);
    });
  }

  private part(name: keyof Common["parts"]) {
    const { gl } = this;
    const [, , i0, m] = this.kit!.parts[name];
    gl.drawElements(gl.TRIANGLES, m, gl.UNSIGNED_SHORT, i0 * 2);
  }
  private hairUniforms(p: { u: (name: string) => WebGLUniformLocation | null }, b: Body, m: M4, toward: V3, pixel: number) {
    const { gl } = this;
    const i = b.skeleton.index("head");
    gl.uniform4fv(p.u("uTesta[0]"), b.now!.bones.subarray(i * 12, i * 12 + 12));
    gl.uniformMatrix4fv(p.u("uW"), false, b.now!.root);
    gl.uniformMatrix4fv(p.u("uM"), false, m);
    gl.uniform3fv(p.u("uVerso"), toward);
    gl.uniform1f(p.u("uLargo"), b.head.wide);
    gl.uniform1f(p.u("uPunto"), pixel);
  }

  /** m: la telecamera; floor: altezza del pavimento al muro e quanto scende venendo avanti; pixel: quanto è grande un pixel */
  draw(m: M4, floor: { y: number; slope: number }, pixel: number) {
    const { gl, kit } = this;
    if (!kit) return;
    const bind = (unit: number, tex: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    };
    const live = this.bodies.filter((b): b is Body & { now: NonNullable<Body["now"]> } => Boolean(b?.now));
    // ---- ombre sul parquet
    gl.depthMask(false);
    for (const b of live) {
      const { at, scale, show } = b.now.pose;
      const p = kit.floor;
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u("uM"), false, m);
      gl.uniformMatrix4fv(p.u("uS"), false, b.now.sun);
      gl.uniform4f(p.u("uQuadro"), at[0] - 0.7 * scale, 0.02, at[0] + 1.35 * scale, at[2] + 0.6 * scale);
      gl.uniform2f(p.u("uPiano"), floor.y, floor.slope);
      gl.uniform4f(p.u("uPiedi"), at[0], at[1], at[2], 0);
      gl.uniform1f(p.u("uScala"), scale);
      gl.uniform1f(p.u("uVela"), show);
      gl.uniform1i(p.u("uOmbra"), 1);
      bind(1, b.map.tex);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, kit.quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(0);
    }
    gl.depthMask(true);

    for (const b of live) {
      const { head, now } = b;
      const p = kit.body;
      gl.useProgram(p.p);
      gl.uniform4fv(p.u("uB[0]"), now.bones);
      gl.uniformMatrix4fv(p.u("uW"), false, now.root);
      gl.uniformMatrix4fv(p.u("uM"), false, m);
      gl.uniformMatrix4fv(p.u("uS"), false, now.sun);
      gl.uniform1f(p.u("uVela"), now.pose.show);
      gl.uniform1f(p.u("uSopra"), head.top === "maglietta" ? 1 : 0);
      gl.uniform1f(p.u("uSeme"), (head.tall * 13.7) % 1);
      gl.uniform3fv(p.u("uTinta"), head.skin);
      gl.uniform3fv(p.u("uIride"), head.iris);
      gl.uniform3fv(p.u("uScarpa"), head.shoes[0]);
      gl.uniform3fv(p.u("uScarpa2"), head.shoes[1]);
      gl.uniform3fv(p.u("uCalza"), head.socks);
      ["uPelle", "uOmbra", "uViso", "uDavanti", "uDietro"].forEach((name, k) => gl.uniform1i(p.u(name), k));
      bind(1, b.map.tex);
      bind(2, b.face);
      bind(3, b.art[0]);
      bind(4, b.art[1]);
      gl.bindVertexArray(b.vao);
      (["skin", "eyes", "shoes", head.top, "shorts"] as const).forEach((name, k) => {
        bind(0, name === "shoes" ? kit.shoes : kit.skin);
        gl.uniform1i(p.u("uMat"), k);
        this.part(name);
      });

      const q = kit.hair;
      gl.useProgram(q.p);
      this.hairUniforms(q, b, m, [0, 0, 1], pixel);
      gl.uniform1f(q.u("uFine"), Math.max(0, Math.min(1, (head.wide * now.pose.scale) / pixel / 2.5 - 0.25)));
      gl.uniformMatrix4fv(q.u("uS"), false, now.sun);
      gl.uniform3fv(q.u("uCentro"), b.hair.centre);
      gl.uniform3fv(q.u("uCapelli"), head.hair);
      gl.uniform1f(q.u("uVela"), now.pose.show);
      gl.uniform1i(q.u("uOmbra"), 1);
      gl.bindVertexArray(b.hair.vao);
      gl.drawElements(gl.TRIANGLES, b.hair.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }
}

