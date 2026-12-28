/**
 * Il mattone che cade in testa ad Alu (src/components/scene/brick-drop.tsx), in public/scene/mattone: intero e appeso con la
 * sua corda da arrampicata e il moschettone, poi le due metà e le schegge. Stessa luce delle icone (icons.mts).
 * Uso: npx tsx scripts/scene/mattone.mts <cartella di playwright>
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)(process.argv[2] ?? "playwright");
const OUT = new URL("../../public/scene/mattone/", import.meta.url).pathname;
const FONT = readFileSync(new URL("../../src/app/fonts/" + (process.argv[3] ?? "BebasNeue.woff2"), import.meta.url)).toString("base64");
const SIZE = 640;
/** nome, larghezza finale; l'ordine è uI nello shader */
const PIECES: [string, number][] = [["intero", 420], ["meta-1", 250], ["meta-2", 250], ["scheggia-1", 72], ["scheggia-2", 72], ["scheggia-3", 72]];

const FS = `
uniform float uRes; uniform int uI; uniform sampler2D uT; out vec4 o;
mat2 R(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float caso(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float rumore(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(caso(i),caso(i+vec3(1,0,0)),f.x),mix(caso(i+vec3(0,1,0)),caso(i+vec3(1,1,0)),f.x),f.y),mix(mix(caso(i+vec3(0,0,1)),caso(i+vec3(1,0,1)),f.x),mix(caso(i+vec3(0,1,1)),caso(i+vec3(1,1,1)),f.x),f.y),f.z); }
float monte(vec3 p){ return rumore(p)*.55+rumore(p*2.3+7.)*.3+rumore(p*5.1+3.)*.15; }
float scatola(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float tubo(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r; }
vec2 u(vec2 a,vec2 b){ return a.x<b.x?a:b; }
const vec3 B=vec3(.9,.37,.42);
const float FUNE=.058;
float stampa(vec3 p){ return texture(uT,vec2(p.x/B.x,p.y/B.y)*.5+.5).r; }
float laterizio(vec3 p){
  float g=scatola(p,B,.05)-.012*(monte(p*7.)-.5);
  // spigoli sbeccati
  g=max(g,-(length(p-vec3(-.93,.36,.44))-.1-.05*monte(p*11.)));
  g=max(g,-(length(p-vec3(.58,-.4,.47))-.075-.05*monte(p*13.)));
  for(int i=-1;i<2;i++) g=max(g,-(length((p-vec3(float(i)*.53,0.,0.)).xz*vec2(1.,.86))-.15));
  if(p.z>.3) g+=.03*stampa(p);
  return g;
}
float taglio(vec3 p){ return p.x+.05+.34*(monte(vec3(p.yz*2.1,1.))-.5)+.1*(monte(vec3(p.yz*8.,4.))-.5); }
// 1 terracotta, 2 terracotta rotta (viva), 3 corda, 4 moschettone
vec3 A0=vec3(-.955,-.42,0.), A1=vec3(-.955,.38,0.), A2=vec3(0.,1.02,0.);
vec2 mondo(vec3 p){
  if(uI==0){
    vec2 d=vec2(laterizio(p),1.);
    vec3 q=vec3(-abs(p.x),p.yz);
    float f=min(tubo(q,A0,A1,FUNE),tubo(q,A1,A2,FUNE)); f=min(f,tubo(q,A0,vec3(0.,-.43,0.),FUNE));
    d=u(d,vec2(f,3.));
    vec3 m=p-vec3(0.,1.2,.0); m.xz=R(.5)*m.xz; m.y-=clamp(m.y,-.13,.13);
    d=u(d,vec2(length(vec2(length(m.xy)-.125,m.z))-.036,4.));
    vec3 g=p-vec3(0.,1.27,.14); g.xz=R(.5)*g.xz; d=u(d,vec2(tubo(g,vec3(-.128,-.06,-.12),vec3(-.128,.06,-.12),.047),4.));
    // il nodo della corda che sale
    vec3 k=p-vec3(0.,1.53,0.);
    for(int i=0;i<3;i++){ vec3 z=k-vec3(0.,float(i)*.095-.03,0.); z.xy=R(i==1?-.35:.3)*z.xy; d=u(d,vec2(length(vec2(length(z.xz)-.075,z.y))-.056,3.)); }
    return d;
  }
  if(uI<3){ vec3 q=p; q.x+=uI==1?-.46:.4; float s=uI==1?1.:-1.; float t=taglio(q)*s*.8; float g=laterizio(q); return t>g-.002?vec2(t,2.):vec2(g,1.); }
  float k=float(uI); vec3 q=p; q.xy=R(k*1.3)*q.xy; q.yz=R(k*.9)*q.yz;
  float g=scatola(q,vec3(.62-.07*k*.5,.34,.42),.03); g=max(g,dot(q,normalize(vec3(.6,.7,.3+.1*k)))-.3); g=max(g,dot(q,normalize(vec3(-.8,.5,-.4)))-.42);
  return vec2((g+.2*(monte(q*3.+k*5.)-.5))*.7,q.y<-.26?1.:2.);
}
vec3 norma(vec3 p){ vec2 e=vec2(.002,0.); return normalize(vec3(mondo(p+e.xyy).x-mondo(p-e.xyy).x,mondo(p+e.yxy).x-mondo(p-e.yxy).x,mondo(p+e.yyx).x-mondo(p-e.yyx).x)); }
vec3 fune(float t,float a){
  // calza intrecciata: arancio, con i fili azzurri e verdi del logo
  float s=t*11., g=a/6.2832*4.;
  vec2 k=vec2(s+g,s-g); vec2 f=abs(fract(k)-.5); vec2 id=floor(k);
  vec3 c=vec3(.86,.15,.008);
  float n=mod(id.x,4.); if(n<1.) c=vec3(.09,.42,.72); if(mod(id.y,6.)<1.) c=vec3(.16,.62,.2);
  return c*(.55+.45*smoothstep(.5,.3,max(f.x,f.y)));
}
vec3 palestra(vec3 r){
  vec3 c=mix(vec3(.12,.13,.09),vec3(.26,.3,.2),smoothstep(-.2,.5,r.y));
  c+=vec3(2.6,2.4,2.)*smoothstep(.8,.93,dot(r,normalize(vec3(-.5,.75,.45))));
  return c+vec3(.5,.8,.7)*smoothstep(.72,.95,dot(r,normalize(vec3(.8,.35,.4))))*.6;
}
vec4 colpo(vec2 q){
  float vista=uI==0?1.5:uI<3?.8:.62;
  vec3 ro=vec3(q*vista+(uI==0?vec2(0.,.62):vec2(0.)),4.), rd=vec3(0.,0.,-1.);
  float ay=uI==0?-.3:uI==1?.5:uI==2?-.55:-.3, ax=uI==0?.3:.42;
  mat2 A=R(ax), Y=R(ay);
  ro.yz=A*ro.yz; rd.yz=A*rd.yz; ro.xz=Y*ro.xz; rd.xz=Y*rd.xz;
  float t=1.5; vec2 h=vec2(1.,0.); bool ok=false;
  for(int i=0;i<260;i++){ h=mondo(ro+rd*t); if(h.x<.0012){ ok=true; break; } t+=h.x*.6; if(t>7.) break; }
  if(!ok) return vec4(0.);
  vec3 p=ro+rd*t, n=norma(p); int m=int(h.y+.5);
  vec3 L=vec3(-.5,.78,.62); L.yz=A*L.yz; L.xz=Y*L.xz; L=normalize(L);
  float ombra=1.,s=.04; for(int i=0;i<40;i++){ float d=mondo(p+n*.012+L*s).x; ombra=min(ombra,9.*d/s); s+=clamp(d,.02,.15); if(ombra<.02||s>2.) break; } ombra=clamp(ombra,0.,1.);
  float ao=0.; for(int i=1;i<5;i++){ float e=.07*float(i); ao+=(e-mondo(p+n*e).x)/float(i); } ao=clamp(1.-1.4*ao,.25,1.);
  float gl=0.; vec3 b;
  if(m==1||m==2){
    float g=caso(floor(p*52.)), w=monte(p*3.4), fine=monte(p*26.);
    b=mix(vec3(.6,.17,.06),vec3(.36,.075,.032),w*.9); b*=.78+.3*g*.5+.3*fine;
    if(m==2) b=mix(b*1.35,vec3(.78,.32,.15),.35);
    // puntini chiari di sabbia e pori scuri
    b=mix(b,vec3(.78,.6,.44),step(.992,caso(floor(p*74.)+3.))*.45);
    b*=1.-.6*smoothstep(.72,.8,monte(p*17.+9.));
    n=normalize(n+.3*(vec3(monte(p*24.),monte(p*24.+5.),monte(p*24.+11.))-.5));
    if(uI==0&&p.z>.3) b*=1.-.5*stampa(p);
  } else if(m==3){
    vec3 z=vec3(-abs(p.x),p.yz); float tt,a;
    if(p.y>1.4){ vec3 k=p-vec3(0.,1.53,0.); tt=atan(k.x,k.z)*.14+k.y; a=k.y*30.; }
    else if(tubo(z,A1,A2,0.)<tubo(z,A0,A1,0.)){ vec3 ax=normalize(A2-A1), r=z-A1; tt=dot(r,ax)+.8; r-=ax*dot(r,ax); a=atan(r.z,dot(r,vec3(-ax.y,ax.x,0.))); }
    else { tt=z.y-A0.y; a=atan(z.z,z.x-A0.x); }
    b=fune(tt,a); gl=.05;
  } else { b=vec3(.55,.6,.62); gl=.9; }
  float d=max(dot(n,L),0.)*ombra, f=pow(1.-max(dot(n,-rd),0.),4.);
  vec3 r=reflect(rd,n); r.xz=r.xz*Y; r.yz=r.yz*A; vec3 nn=n; nn.xz=nn.xz*Y; nn.yz=nn.yz*A;
  vec3 cielo=mix(vec3(.12,.15,.09),vec3(.46,.5,.44),nn.y*.5+.5);
  vec3 dif=b*(d*vec3(2.4,2.2,1.85)+cielo*ao), rif=palestra(r)*mix(ao,1.,.4);
  vec3 c=m==4?mix(dif*.35,rif*b*1.3,.86)+rif*f*.4:dif+rif*(gl*.5+f*.12);
  if(m==4) c+=vec3(1.,.95,.88)*pow(max(dot(n,normalize(L-rd)),0.),60.)*ombra*.6;
  c*=.66; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}
void main(){ vec4 s=vec4(0.); for(int i=0;i<3;i++)for(int j=0;j<3;j++) s+=colpo((gl_FragCoord.xy+vec2(i,j)/3.-.33)/uRes*2.-1.); o=s/9.; }`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chromium", args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
page.setDefaultTimeout(0);
await page.evaluate("globalThis.__name = (f) => f");
for (const [i, [name, wide]] of PIECES.entries()) {
  const b64 = (await page.evaluate(
    async ({ FS, FONT, SIZE, i }: { FS: string; FONT: string; SIZE: number; i: number }) => {
      // il marchio di fabbrica, stampato nell'argilla
      const font = new FontFace("Marchio", `url(data:font/woff2;base64,${FONT})`);
      document.fonts.add(await font.load());
      const t = new OffscreenCanvas(900, 370);
      const x = t.getContext("2d")!;
      x.fillStyle = "#000";
      x.fillRect(0, 0, 900, 370);
      x.filter = "blur(2px)";
      x.fillStyle = "#fff";
      x.font = "190px Marchio";
      x.letterSpacing = "8px";
      x.textAlign = "center";
      x.fillText("SGREENERS", 454, 254);
      const c = new OffscreenCanvas(SIZE, SIZE);
      const gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true })!;
      const p = gl.createProgram()!;
      for (const [k, s] of [
        [gl.VERTEX_SHADER, "void main(){ vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0,1); }"],
        [gl.FRAGMENT_SHADER, FS],
      ] as const) {
        const sh = gl.createShader(k)!;
        gl.shaderSource(sh, `#version 300 es\nprecision highp float;\n${s}`);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)!);
        gl.attachShader(p, sh);
      }
      gl.linkProgram(p);
      gl.useProgram(p);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1f(gl.getUniformLocation(p, "uRes"), SIZE);
      gl.uniform1i(gl.getUniformLocation(p, "uI"), i);
      // a strisce: tutto insieme il disegno senza scheda grafica va oltre il tempo massimo
      gl.enable(gl.SCISSOR_TEST);
      for (let y = 0; y < SIZE; y += 40) {
        gl.scissor(0, y, SIZE, 40);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.finish();
      }
      const b = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer());
      let s = "";
      for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode(...b.subarray(k, k + 8192));
      return btoa(s);
    },
    { FS, FONT, SIZE, i },
  )) as string;
  const trimmed = await sharp(Buffer.from(b64, "base64")).trim().toBuffer({ resolveWithObject: true });
  const info = await sharp(trimmed.data).resize({ width: Math.min(wide, trimmed.info.width) }).webp({ quality: 86, alphaQuality: 92 }).toFile(`${OUT}${name}.webp`);
  console.log(name, `${trimmed.info.width}x${trimmed.info.height}`, `-> ${info.width}x${info.height}`, Math.round(info.size / 1024), "KB");
}
await browser.close();
