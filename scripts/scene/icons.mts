/**
 * Genera le icone del sito (public/scene/icone) come oggetti veri, con la stessa luce del pallone:
 * campanella, coppa, lucchetto, segnaposto, cronometro, fischietto, cornetto, torta, mattone. Al posto delle emoji del telefono.
 * Uso: npx tsx scripts/scene/icons.mts <cartella di playwright>
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";
import { BALL_GLSL } from "../../src/components/scene/gl";

const { chromium } = createRequire(import.meta.url)(process.argv[2] ?? "playwright");
const OUT = new URL("../../public/scene/icone/", import.meta.url).pathname;
const NAMES = ["campanella", "coppa", "lucchetto", "segnaposto", "cronometro", "fischietto", "cornetto", "torta", "mattone"];

const FS = `${BALL_GLSL}
uniform vec2 uRes; uniform int uI; out vec4 o;
mat2 R(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float palla(vec3 p,float r){ return length(p)-r; }
float toro(vec3 p,float R0,float r){ return length(vec2(length(p.xy)-R0,p.z))-r; }
float scatola(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cil(vec3 p,float r,float h,float k){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h)+k; return min(max(d.x,d.y),0.)+length(max(d,0.))-k; }
vec2 u(vec2 a,vec2 b){ return a.x<b.x?a:b; }
// materiali: 1 ottone, 2 arancio lucido, 3 acciaio, 4 nero, 5 quadrante, 6 cuoio, 7 azzurro, 8 sfoglia, 9 glassa, 10 fiamma, 11 terracotta, 12 pan di Spagna
vec2 mondo(vec3 p){
  if(uI==0){
    vec3 q=p-vec3(0.,.06,0.); float y=clamp((q.y+.62)/1.12,0.,1.);
    float r=mix(.72,.3,smoothstep(0.,.42,y))-.12*smoothstep(.55,1.,y)-.16*pow(y,9.);
    vec2 d=vec2(max(length(q.xz)-r,abs(q.y+.06)-.56)*.55-.025,2.);
    d=u(d,vec2(length(vec2(length(q.xz)-.735,q.y+.6))-.065,1.));
    d=u(d,vec2(length(vec2(length(q.xz)-.375,q.y-.02))-.026,1.));
    d=u(d,vec2(palla(q-vec3(0.,-.76,.02),.17),1.));
    return u(d,vec2(toro(q-vec3(0.,.68,0.),.135,.05),1.));
  }
  if(uI==1){
    vec3 q=p; float y=clamp((q.y+.18)/.62,0.,1.);
    float r=mix(.13,.5,pow(y,.46));
    vec2 d=vec2(max(length(q.xz)-r,abs(q.y-.13)-.31)*.6-.02,1.);
    d=u(d,vec2(length(vec2(length(q.xz)-.52,q.y-.45))-.04,1.));
    vec3 a=vec3(abs(q.x)-.55,q.y-.2,q.z); d=u(d,vec2(max(toro(a,.2,.045),-(a.x+.09)),1.));
    d=u(d,vec2(smin(cil(q-vec3(0.,-.36,0.),.075,.2,.02),cil(q-vec3(0.,-.55,0.),.25,.05,.03),.1),1.));
    d=u(d,vec2(scatola(q-vec3(0.,-.77,0.),vec3(.4,.16,.34),.04),4.));
    d=u(d,vec2(scatola(q-vec3(0.,-.77,.345),vec3(.23,.075,.012),.01),1.));
    return u(d,vec2(palla(q-vec3(0.,.66,0.),.34),6.));
  }
  if(uI==2){
    vec2 d=vec2(scatola(p-vec3(0.,-.3,0.),vec3(.6,.5,.24),.13),2.);
    vec3 a=p-vec3(0.,.24,0.); float g=max(toro(a,.38,.095),-a.y); g=min(g,cil(vec3(abs(p.x)-.38,p.y-.12,p.z),.095,.16,.01));
    d=u(d,vec2(g,3.));
    float buco=min(length(vec2(p.x,p.y+.22))-.105,scatola(p-vec3(0.,-.42,.2),vec3(.048,.16,.3),.01));
    if(d.y==2.&&p.z>.12&&buco<.012) return vec2(max(d.x,-max(buco,-(p.z-.17))),4.);
    return u(d,vec2(length(vec2(length(vec2(p.x,p.y+.3)*vec2(.83,1.))-.42,p.z-.235))-.018,1.));
  }
  if(uI==3){
    vec2 d=vec2(palla(p-vec3(0.,.38,0.),.5),6.);
    float y=clamp((p.y+.98)/.95,0.,1.); d=u(d,vec2(max(length(p.xz)-mix(.012,.085,y),abs(p.y+.5)-.48)*.8,3.));
    return u(d,vec2(length(vec2(length(p.xz)-.2,p.y+.085))-.045,1.));
  }
  if(uI==4){
    vec3 q=p-vec3(0.,-.1,0.); vec3 k=q.xzy;
    vec2 d=vec2(cil(k,.74,.15,.07),7.);
    d=u(d,vec2(toro(q-vec3(0.,0.,.13),.665,.06),3.));
    if(length(q.xy)<.62&&q.z>.1) d=u(d,vec2(cil(k-vec3(0.,.1,0.),.62,.06,.01),5.));
    d=u(d,vec2(cil(q-vec3(0.,.86,0.),.1,.12,.02),3.)); d=u(d,vec2(cil(q-vec3(0.,1.,0.),.17,.065,.03),2.));
    vec3 b=q; b.xy=R(-.72)*b.xy; d=u(d,vec2(cil(b-vec3(0.,.84,0.),.075,.1,.02),3.));
    vec3 l=q-vec3(0.,0.,.185); l.xy=R(-.85)*l.xy; d=u(d,vec2(scatola(l-vec3(0.,.2,0.),vec3(.032,.28,.014),.01),2.));
    return u(d,vec2(palla(q-vec3(0.,0.,.18),.075),4.));
  }
  if(uI==6){
    vec3 q=p-vec3(0.,-.32,0.); float a=atan(q.x,q.y), k=clamp(1.-abs(a)/2.05,0.,1.);
    float s=a*2.1+q.z*.55, f=fract(s+.5)-.5;
    float r=.44*pow(k,.62)*(1.-.62*f*f)+.045*(f+.5)*k-.06*step(k,.03);
    return vec2((length(vec2(length(q.xy)-.55,q.z*.92))-r)*.5,8.);
  }
  if(uI==7){
    vec3 q=p-vec3(0.,-.3,0.); float a=atan(q.x,q.z), giu=.1+.085*sin(a*7.)+.04*sin(a*3.+1.);
    vec2 d=vec2(cil(q-vec3(0.,-.13,0.),.66,.3,.05),12.);
    d=u(d,vec2(max(cil(q-vec3(0.,.0,0.),.7,.24,.07),-(q.y-.12+giu))*.6,9.));
    d=u(d,vec2(cil(q-vec3(0.,-.46,0.),.88,.035,.03),3.));
    for(int i=0;i<3;i++){ float b=float(i)*2.0944+.35; vec3 c=q-vec3(sin(b)*.34,.45,cos(b)*.34);
      d=u(d,vec2(cil(c,.05,.24,.015),i==1?7.:2.)); c.y-=.36; d=u(d,vec2(length(c*vec3(1.,.55,1.))-.062*(1.-.5*clamp(c.y*5.,0.,1.)),10.)); }
    return d;
  }
  if(uI==8){
    float g=scatola(p,vec3(.86,.34,.44),.045);
    for(int i=-1;i<2;i++) g=max(g,-(length((p-vec3(float(i)*.5,0.,0.)).xz*vec2(1.,.8))-.15));
    return vec2(g,11.);
  }
  vec3 q=p-vec3(-.2,-.12,0.);
  float corpo=cil(q.xzy,.56,.26,.06), bocca=scatola(q-vec3(.55,.36,0.),vec3(.56,.17,.2),.05);
  float f=smin(corpo,bocca,.06); f=max(f,-scatola(q-vec3(.3,.56,0.),vec3(.12,.2,.17),.02));
  vec2 d=vec2(f,2.);
  d=u(d,vec2(toro(q-vec3(0.,0.,.262),.33,.035),1.));
  d=u(d,vec2(palla(q-vec3(.3,.36,0.),.13),6.));
  return u(d,vec2(length(vec2(length((q-vec3(-.66,.2,0.)).xz*vec2(1.,1.))-.14,q.y-.2))-.032,3.));
}
vec3 norma(vec3 p){ vec2 e=vec2(.0015,0.); return normalize(vec3(mondo(p+e.xyy).x-mondo(p-e.xyy).x,mondo(p+e.yxy).x-mondo(p-e.yxy).x,mondo(p+e.yyx).x-mondo(p-e.yyx).x)); }
// quello che si riflette sul metallo: fari in alto a sinistra, muro caldo, parquet sotto
vec3 palestra(vec3 r){
  vec3 c=mix(vec3(.2,.075,.03),vec3(.34,.17,.09),smoothstep(-.2,.5,r.y));
  c=mix(c,vec3(.5,.24,.08),smoothstep(-.1,-.7,r.y));
  c+=vec3(2.6,2.3,1.9)*smoothstep(.8,.93,dot(r,normalize(vec3(-.5,.75,.45))));
  c+=vec3(.75,.8,.9)*smoothstep(.72,.95,dot(r,normalize(vec3(.8,.35,.4))))*.6;
  return c;
}
vec4 colpo(vec2 q){
  vec3 ro=vec3(q*1.22,4.), rd=vec3(0.,0.,-1.);
  float ay=uI==4?-.3:uI==5?-.42:uI==6?.12:-.46, ax=uI==4?-.16:uI==6?-.34:uI==7?.36:uI==8?.55:-.24;
  mat2 A=R(ax), B=R(ay);
  ro.yz=A*ro.yz; rd.yz=A*rd.yz; ro.xz=B*ro.xz; rd.xz=B*rd.xz;
  float t=2.; vec2 h=vec2(1.,0.); bool ok=false;
  for(int i=0;i<220;i++){ h=mondo(ro+rd*t); if(h.x<.0012){ ok=true; break; } t+=h.x*.75; if(t>6.5) break; }
  if(!ok) return vec4(0.);
  vec3 p=ro+rd*t, n=norma(p); int m=int(h.y+.5);
  vec3 L=vec3(-.5,.78,.62); L.yz=A*L.yz; L.xz=B*L.xz; L=normalize(L);
  float ombra=1.,s=.04; for(int i=0;i<40;i++){ float d=mondo(p+n*.01+L*s).x; ombra=min(ombra,9.*d/s); s+=clamp(d,.02,.15); if(ombra<.02||s>2.) break; } ombra=clamp(ombra,0.,1.);
  float ao=0.; for(int i=1;i<5;i++){ float e=.07*float(i); ao+=(e-mondo(p+n*e).x)/float(i); } ao=clamp(1.-1.5*ao,.25,1.);
  float gl=0.; vec3 b;
  if(m==6){ vec3 c=uI==1?vec3(0.,.66,0.):uI==3?vec3(0.,.38,0.):p-n; vec3 k=normalize(p-c),mm; if(uI!=5){ k.xy=R(.5)*k.xy; k.yz=R(.6)*k.yz; b=cuoio(k,.7,mm); mm.yz=R(-.6)*mm.yz; mm.xy=R(-.5)*mm.xy; n=normalize(mm);} else b=vec3(.5,.36,.2); gl=.04; }
  else if(m==1){ b=vec3(.95,.56,.16); gl=.85; } else if(m==2){ b=vec3(.8,.2,.015); gl=.2; } else if(m==3){ b=vec3(.72,.76,.78); gl=.9; }
  else if(m==4){ b=vec3(.025,.022,.02); gl=.12; } else if(m==7){ b=vec3(.1,.42,.6); gl=.35; }
  else if(m==8){ vec3 q=p-vec3(0.,-.32,0.); float a=atan(q.x,q.y), f=fract(a*2.1+q.z*.55+.5), v=.5+.5*sin(a*90.+q.z*30.+sin(q.z*40.));
    b=mix(vec3(.78,.42,.12),vec3(.4,.135,.02),smoothstep(.05,.75,f)); b*=.86+.2*v; gl=.16; }
  else if(m==9){ b=vec3(.95,.86,.76); gl=.12; } else if(m==12){ b=mix(vec3(.62,.3,.1),vec3(.85,.52,.22),smoothstep(.02,.0,abs(p.y+.42)-.03)); }
  else if(m==11){ float g=fract(sin(dot(floor(p.xy*38.)+floor(p.z*38.),vec2(12.9898,78.233)))*43758.5453); b=mix(vec3(.62,.15,.055),vec3(.42,.085,.035),g*.6); b*=1.-.18*smoothstep(.2,-.34,p.y); }
  else if(m==10) return vec4(mix(vec3(1.,.93,.6),vec3(1.,.55,.12),smoothstep(-.05,.16,p.y-.5)),1.);
  else { b=vec3(.86,.84,.78); vec2 z=(p-vec3(0.,-.1,0.)).xy; float a=atan(z.x,z.y)*12./6.2832, r=length(z); float tacca=smoothstep(.055,.035,abs(fract(a+.5)-.5)*r*1.05)*step(.44,r)*step(r,.56); b=mix(b,vec3(.05),tacca); gl=.03; }
  float d=max(dot(n,L),0.)*ombra, f=pow(1.-max(dot(n,-rd),0.),4.);
  vec3 r=reflect(rd,n); r.xz=r.xz*B; r.yz=r.yz*A; vec3 nn=n; nn.xz=nn.xz*B; nn.yz=nn.yz*A;
  vec3 cielo=mix(vec3(.26,.13,.07),vec3(.5,.46,.44),nn.y*.5+.5);
  vec3 dif=b*(d*vec3(2.4,2.15,1.8)+cielo*ao), rif=palestra(r)*mix(ao,1.,.4);
  vec3 c=m==1||m==3?mix(dif*.35,rif*b*1.25,.86)+rif*f*.4:dif+rif*(gl*.5+f*.45);
  c+=vec3(1.,.93,.84)*pow(max(dot(n,normalize(L-rd)),0.),m==6?18.:60.)*ombra*(m==6?.14:.55)*(m==5?.1:1.);
  c*=.62; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}
void main(){ vec4 s=vec4(0.); for(int i=0;i<3;i++)for(int j=0;j<3;j++) s+=colpo((gl_FragCoord.xy+vec2(i,j)/3.-.33)/uRes*2.-1.); o=s/9.; }`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.evaluate("globalThis.__name = (f) => f");
for (const [i, name] of NAMES.entries()) {
  const b64 = (await page.evaluate(
    async ({ FS, i }: { FS: string; i: number }) => {
      const c = new OffscreenCanvas(256, 256);
      const gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true })!;
      const p = gl.createProgram()!;
      for (const [t, s] of [
        [gl.VERTEX_SHADER, "void main(){ vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0,1); }"],
        [gl.FRAGMENT_SHADER, FS],
      ] as const) {
        const sh = gl.createShader(t)!;
        gl.shaderSource(sh, `#version 300 es\nprecision highp float;\n${s}`);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)!);
        gl.attachShader(p, sh);
      }
      gl.linkProgram(p);
      gl.useProgram(p);
      gl.uniform2f(gl.getUniformLocation(p, "uRes"), 256, 256);
      gl.uniform1i(gl.getUniformLocation(p, "uI"), i);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const b = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer());
      let s = "";
      for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode(...b.subarray(k, k + 8192));
      return btoa(s);
    },
    { FS, i },
  )) as string;
  const info = await sharp(await sharp(Buffer.from(b64, "base64")).trim().toBuffer()).resize(168, 168, { fit: "contain", background: "#0000" }).webp({ quality: 84, alphaQuality: 90 }).toFile(`${OUT}${name}.webp`);
  console.log(name, Math.round(info.size / 1024), "KB");
}
await browser.close();
