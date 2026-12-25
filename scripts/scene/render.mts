/**
 * Genera le immagini realistiche delle scene (public/scene): il pallone che rotola, il canestro a strati con il pilone (la maglia è in maglia.mts).
 * Uso: npx tsx scripts/scene/render.mts <cartella di playwright>
 * La luce e il cuoio sono gli stessi del ponte 3D (src/components/scene/gl.ts).
 */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { BALL_GLSL } from "../../src/components/scene/gl";

const { chromium } = createRequire(import.meta.url)(process.argv[2] ?? "playwright");
const OUT = new URL("../../public/scene/", import.meta.url).pathname;
const FRAMES = 24;
const SIZE = 136;

const BALL = `${BALL_GLSL}
uniform vec2 uRes; uniform float uA; out vec4 o;
void main(){
  vec4 somma=vec4(0.);
  for(int i=0;i<3;i++)for(int j=0;j<3;j++){
    vec2 q=((gl_FragCoord.xy+vec2(i,j)/3.-.33)/uRes*2.-1.)*1.015; float r2=dot(q,q); if(r2>1.) continue;
    vec3 n=vec3(q,sqrt(1.-r2));
    float c=cos(uA),s=sin(uA); mat3 giro=mat3(c,-s,0,s,c,0,0,0,1);
    float t=.52,u=.38; mat3 inc=mat3(cos(u),0,-sin(u),0,1,0,sin(u),0,cos(u))*mat3(1,0,0,0,cos(t),sin(t),0,-sin(t),cos(t));
    vec3 p=inc*(giro*n), m; vec3 base=cuoio(p,1.,m); vec3 N=normalize(transpose(giro)*(transpose(inc)*m));
    vec3 L=normalize(vec3(-.5,.78,.62)), H=normalize(L+vec3(0,0,1));
    float d=max(dot(N,L),0.), k=max(dot(N,H),0.);
    vec3 cielo=mix(vec3(.17,.1,.06),vec3(.5,.46,.44),N.y*.5+.5);
    float bordo=pow(1.-n.z,3.);
    vec3 col=base*(d*vec3(2.5,2.25,1.9)+cielo)+vec3(1.,.93,.84)*(.2*pow(k,16.)+.1*pow(k,70.))+vec3(.55,.34,.18)*bordo*.16*(N.y*.5+.5);
    col*=.62*(1.-.34*smoothstep(.55,1.,-n.y+.35*length(q)));
    col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
    somma+=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
  }
  o=vec4(somma.rgb/9.,somma.a/9.);
}`;

const CLOSE = BALL.replace("uniform vec2 uRes;", "uniform vec2 uRes;").replace(
  /vec2 q=[^;]+;/,
  "vec2 q=((gl_FragCoord.xy+vec2(i,j)/3.-.33)/uRes.x*2.-vec2(1.,.46))*.62+vec2(-.02,.05);",
);

const HOOP = `
uniform vec2 uRes; uniform int uParte; out vec4 o;
// strati, dal fondo: 0 tabellone e mezzo ferro dietro, 1 retina dietro, (il pallone), 2 retina davanti, 3 mezzo ferro davanti
const float PI=3.14159;
// ferro a 0; il tabellone sta dietro (z<0). Misure in metri.
float retina(vec3 p,out float v){
  v=clamp(-p.y/.44,0.,1.); float R=mix(.222,.115,pow(v,.7)), r=length(p.xz), a=atan(p.z,p.x), d=1.;
  for(int k=-1;k<=1;k+=2){ float t=a*12./(2.*PI)+float(k)*v*2.6; float arco=(abs(fract(t)-.5)-.5)*-1.; arco=(.5-abs(fract(t)-.5))*2.*PI/12.*r*.86; d=min(d,length(vec2(r-R,arco))); }
  float fuori=max(p.y,-.44-p.y); return max(d-.0062,fuori);
}
float ferro(vec3 p){ return length(vec2(length(p.xz)-.225,p.y))-.0125; }
float staffa(vec3 p){ vec3 q=abs(p-vec3(0,-.03,-.31))-vec3(.075,.045,.085); return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.008; }
vec4 colpo(vec3 ro,vec3 rd){
  float t=0.,v; int m=-1;
  for(int i=0;i<150;i++){ vec3 p=ro+rd*t; float a=ferro(p),b=retina(p,v)*.62,c=staffa(p);
    if(uParte==0){ a=max(a,p.z); b=9.; } else if(uParte==3){ a=max(a,-p.z); b=9.; c=9.; } else { a=9.; c=9.; b=max(b,uParte==1?p.z:-p.z); }
    float d=min(a,min(b,c)); if(d<.0007){ m=a<=min(b,c)?0:(b<=c?1:2); break; } t+=d; if(t>9.) break; }
  if(m>=0){ vec3 p=ro+rd*t; vec2 e=vec2(.0012,0.); float w; vec3 n;
    #define F(q) (m==0?ferro(q):m==1?retina(q,w):staffa(q))
    n=normalize(vec3(F(p+e.xyy)-F(p-e.xyy),F(p+e.yxy)-F(p-e.yxy),F(p+e.yyx)-F(p-e.yyx)));
    vec3 L=normalize(vec3(-.5,.8,.6)), H=normalize(L-rd); float d=max(dot(n,L),0.), sp=pow(max(dot(n,H),0.),m==1?8.:50.);
    vec3 b=m==0?vec3(.85,.16,.02):m==1?vec3(.86,.84,.78):vec3(.7,.13,.02);
    vec3 cielo=mix(vec3(.28,.17,.1),vec3(.5,.46,.44),n.y*.5+.5); if(m==1) cielo*=mix(1.,.72,step(p.z,0.));
    return vec4(b*(d*vec3(1.9,1.7,1.45)+cielo)+sp*(m==1?.05:.5),1.); }
  if(uParte>0) return vec4(0.);
  float z=(-.4-ro.z)/rd.z; vec3 q=ro+rd*z; vec2 c=q.xy-vec2(0.,.375); vec2 h=vec2(.9,.525);
  // la gomma blu avvitata sotto il tabellone, che risale agli angoli come nella palestra di casa
  vec2 kk=abs(c)-(h+.012)+.07; float est=length(max(kk,0.))+min(max(kk.x,kk.y),0.)-.07; float alto=-h.y+.36;
  float mezzo=.047, giro=abs(est+.03)-mezzo; vec2 fine=vec2(max(giro,-mezzo),c.y-alto+mezzo); float gomma=c.y>alto-mezzo?length(max(vec2(giro+mezzo,c.y-alto+mezzo),0.))-mezzo:giro;
  if(gomma<0.){
    float lato=smoothstep(-.05,.05,kk.x-kk.y); float t=clamp((est+.03)/mezzo,-1.,1.); vec2 dir=mix(vec2(0.,-1.),vec2(sign(c.x),0.),lato);
    vec3 n=normalize(vec3(dir*t*1.15,sqrt(max(0.,1.-t*t))+.25)); vec3 L=normalize(vec3(-.5,.8,.6)), H=normalize(L+vec3(0,0,1));
    float grana=fract(sin(dot(floor(q.xy*260.),vec2(12.9898,78.233)))*43758.5453);
    vec3 b=vec3(.014,.066,.3)*(.9+.2*grana); float d=max(dot(n,L),0.), sp=pow(max(dot(n,H),0.),22.);
    vec3 col=b*(d*vec3(1.75,1.6,1.4)+vec3(.42,.4,.42))+vec3(.55,.65,.85)*sp*.13;
    float passo=.225, u=lato>.5?c.y+h.y-.13:c.x; float vite=length(vec2(mod(u+passo*.5,passo)-passo*.5,est+.03)); if(c.y<alto-.08){ col*=mix(.22,1.,smoothstep(.0085,.0125,vite)); col+=vec3(.07,.1,.16)*smoothstep(.004,.0,abs(vite-.014)); }
    return vec4(col,1.); }
  vec2 g=abs(c)-h; float f=max(g.x,g.y); if(f>0.) return vec4(0.);
  float ombraGomma=1.-.35*smoothstep(.05,0.,gomma);
  float bordo=smoothstep(-.052,-.046,f); vec2 k=abs(q.xy-vec2(0.,.225))-vec2(.295,.225); float quad=max(k.x,k.y); float riga=smoothstep(.006,0.,abs(quad+.025)-.025);
  float lustro=smoothstep(.0,.5,sin((c.x*1.1+c.y)*4.2+.6))*.09+.05;
  vec4 vetro=vec4(vec3(.8,.9,.95)*(.22+lustro),.2+lustro); vec3 bianco=vec3(.78,.76,.72)*(.72+.3*(c.y/h.y*.5+.5));
  vec4 col=mix(vetro,vec4(bianco,1.),max(bordo,0.)); col=mix(col,vec4(vec3(.9,.28,.03)*.95,1.),riga*.96); col.rgb*=ombraGomma; return col;
}
void main(){
  vec4 s=vec4(0.);
  for(int i=0;i<3;i++)for(int j=0;j<3;j++){
    vec2 q=((gl_FragCoord.xy+vec2(i,j)/3.-.33)-.5*uRes)/uRes.y*1.52; vec3 ro=vec3(q.x*.55,.2+q.y*.55-.55,5.2), ce=vec3(q.x,q.y+.2,-.2); vec3 rd=normalize(ce-ro);
    vec4 c=colpo(ro,rd); vec3 x=c.rgb*.72; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); s+=vec4(pow(clamp(x,0.,1.),vec3(1./2.2))*c.a,c.a);
  }
  o=s/9.;
}`;

// il pilone che regge il canestro: palo d'acciaio e imbottitura blu, dal pavimento fin sotto il tabellone
const POST = `
uniform vec2 uRes; out vec4 o;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return rum(p)*.55+rum(p*2.1+3.)*.28+rum(p*4.3+9.)*.17; }
const float A=2.75;
float bozze(vec2 p){ float g=.5*fbm(p*vec2(2.4,1.5))+.3*(1.-abs(2.*fbm(p*vec2(5.,2.2)+4.)-1.)); for(int i=1;i<3;i++){ float y=A*float(i)/3.; g-=.32*exp(-pow((p.y-y)*26.,2.)); } return g; }
vec4 colpo(vec2 p){
  vec3 L=normalize(vec3(-.5,.8,.6)), H=normalize(L+vec3(0,0,1));
  // imbottitura: davanti piana, spigoli molto tondi
  float w=.6, x=abs(p.x), giu=max(p.y-A,.07-p.y); vec2 k=vec2(x-w+.12,abs(p.y-(A+.07)*.5)-(A-.07)*.5+.09); float f=length(max(k,0.))+min(max(k.x,k.y),0.)-.1;
  if(f<0.){
    float e=.012, b0=bozze(p); vec3 n=vec3(-(bozze(p+vec2(e,0))-b0)/e*.055,-(bozze(p+vec2(0,e))-b0)/e*.055,1.);
    float sp=smoothstep(.24,0.,w-x); n.x+=sign(p.x)*sp*sp*1.9; n.y+=smoothstep(.1,0.,A-p.y)*1.1; n=normalize(n);
    vec3 b=vec3(.014,.066,.3)*(.88+.24*h2(floor(p*180.)))*(.85+.3*fbm(p*3.));
    float cuc=0.; for(int i=1;i<3;i++) cuc=max(cuc,smoothstep(.013,.006,abs(p.y-A*float(i)/3.)));
    float d=max(dot(n,L),0.), s=pow(max(dot(n,H),0.),18.);
    vec3 c=b*(d*vec3(1.75,1.6,1.4)+vec3(.4,.38,.4))+vec3(.55,.65,.85)*s*.12;
    c*=1.-.65*cuc; c*=mix(.5,1.,smoothstep(0.,.9,p.y)); c*=1.-.3*smoothstep(.5,0.,A-p.y);
    return vec4(c,1.); }
  // palo sopra l'imbottitura, con la piastra che tiene il tabellone
  float palo=max(x-.17,max(p.y-4.1,A-.1-p.y)), piastra=max(x-.42,abs(p.y-4.)-.16); float a=min(palo,piastra);
  if(a<0.){ float t=piastra<0.?p.x/.42*.35:p.x/.17; vec3 n=normalize(vec3(t*.9,.12,sqrt(max(.05,1.-t*t*.8)))); float d=max(dot(n,L),0.); vec3 b=vec3(.32,.33,.3)*(.8+.35*fbm(p*vec2(9.,3.)));
    return vec4(b*(d*vec3(1.3,1.2,1.05)+.22)+pow(max(dot(n,H),0.),30.)*.16,1.); }
  // base di ferro
  if(p.y<.09&&p.y>0.&&x<.66) return vec4(vec3(.03,.032,.035)*(.7+p.y*9.),1.);
  return vec4(0.);
}
void main(){ vec4 s=vec4(0.); for(int i=0;i<3;i++)for(int j=0;j<3;j++){ vec2 p=(gl_FragCoord.xy+vec2(i,j)/3.-.33)/uRes*vec2(1.5,4.3)-vec2(.75,0.); vec4 c=colpo(p); vec3 x=c.rgb*.72; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); s+=vec4(pow(clamp(x,0.,1.),vec3(1./2.2))*c.a,c.a); } o=s/9.; }`;

const browser = await chromium.launch({ channel: "chromium" });
const page = await browser.newPage();
// tsx aggiunge questa funzione al codice che finisce nella pagina
await page.evaluate("globalThis.__name = (f) => f");
const png = (await page.evaluate(
  async ({ BALL, CLOSE, HOOP, POST, FRAMES, SIZE }: { BALL: string; CLOSE: string; HOOP: string; POST: string; FRAMES: number; SIZE: number }) => {
    const make = (w: number, h: number, fs: string) => {
      const c = new OffscreenCanvas(w, h);
      const gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true })!;
      const p = gl.createProgram()!;
      for (const [t, s] of [
        [gl.VERTEX_SHADER, "void main(){ vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0,1); }"],
        [gl.FRAGMENT_SHADER, fs],
      ] as const) {
        const sh = gl.createShader(t)!;
        gl.shaderSource(sh, `#version 300 es\nprecision highp float;\n${s}`);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)!);
        gl.attachShader(p, sh);
      }
      gl.linkProgram(p);
      gl.useProgram(p);
      gl.uniform2f(gl.getUniformLocation(p, "uRes"), w, h);
      return { c, gl, p };
    };
    const out = async (c: OffscreenCanvas) => {
      const b = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer());
      let s = "";
      for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
      return btoa(s);
    };
    const strip = new OffscreenCanvas(SIZE * FRAMES, SIZE);
    const x = strip.getContext("2d")!;
    const b = make(SIZE, SIZE, BALL);
    for (let i = 0; i < FRAMES; i++) {
      b.gl.uniform1f(b.gl.getUniformLocation(b.p, "uA"), (i / FRAMES) * Math.PI * 2);
      b.gl.drawArrays(b.gl.TRIANGLES, 0, 3);
      x.drawImage(b.c, i * SIZE, 0);
    }
    const close = make(1100, 520, CLOSE);
    close.gl.uniform1f(close.gl.getUniformLocation(close.p, "uA"), 0.5);
    close.gl.drawArrays(close.gl.TRIANGLES, 0, 3);
    const hoop = make(760, 560, HOOP);
    const layer = (n: number) => {
      hoop.gl.uniform1i(hoop.gl.getUniformLocation(hoop.p, "uParte"), n);
      hoop.gl.clear(hoop.gl.COLOR_BUFFER_BIT);
      hoop.gl.drawArrays(hoop.gl.TRIANGLES, 0, 3);
    };
    // retina e ferro davanti: tre strisce una sopra l'altra, solo la parte sotto il tabellone (scene.css)
    const net = new OffscreenCanvas(240, 3 * 210);
    const nx = net.getContext("2d")!;
    for (const n of [1, 2, 3]) {
      layer(n);
      nx.drawImage(hoop.c, 260, 325, 240, 210, 0, (n - 1) * 210, 240, 210);
    }
    layer(0);
    const post = make(200, 573, POST);
    post.gl.drawArrays(post.gl.TRIANGLES, 0, 3);
    return { ball: await out(strip), close: await out(close.c), hoop: await out(hoop.c), net: await out(net), post: await out(post.c) };
  },
  { BALL, CLOSE, HOOP, POST, FRAMES, SIZE },
)) as Record<string, string>;
await browser.close();

for (const [name, q, w] of [
  ["ball", 62, 0],
  ["close", 68, 0],
  ["hoop", 80, 0],
  ["net", 82, 0],
  ["post", 80, 0],
] as const) {
  const img = sharp(Buffer.from(png[name], "base64"));
  const file = { ball: "pallone", close: "cuoio", hoop: "canestro", net: "retina", post: "pilone" }[name];
  const data = await (w ? img.resize(w) : img).webp({ quality: q, alphaQuality: 90 }).toBuffer();
  writeFileSync(`${OUT}${file}.webp`, data);
  console.log(file, Math.round(data.length / 1024), "KB");
}
