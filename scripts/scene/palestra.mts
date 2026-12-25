/**
 * Genera i materiali della palestra di casa (ITCS Salvemini) per il campo con i giocatori
 * (components/scene/court.tsx): resina verde, ringhiera rossa, finestre alte. Disegnati da zero
 * guardando la palestra, non ricavati da foto. Si ripetono tutti in orizzontale.
 * Uso: npx tsx scripts/scene/palestra.mts <cartella di playwright>
 */
import { createRequire } from "node:module";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)(process.argv[2] ?? "playwright");
const OUT = new URL("../../public/scene/", import.meta.url).pathname;

const COMUNE = `uniform vec2 uRes; out vec4 o;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
// rumore che si ripete ogni "n" celle
float rum(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(mod(i,n)),h2(mod(i+vec2(1,0),n)),f.x),mix(h2(mod(i+vec2(0,1),n)),h2(mod(i+vec2(1,1),n)),f.x),f.y); }
float fbm(vec2 p,vec2 n){ return rum(p*n,n)*.5+rum(p*n*2.,n*2.)*.27+rum(p*n*4.,n*4.)*.15+rum(p*n*8.,n*8.)*.08; }
vec4 fuori(vec3 c,float a){ return vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*a,a); }
`;

const RESINA = `${COMUNE}
void main(){
  vec2 p=gl_FragCoord.xy/uRes;
  float grande=fbm(p+.13,vec2(3.)), medio=fbm(p,vec2(9.)), fine=h2(gl_FragCoord.xy);
  vec3 c=vec3(.036,.185,.105)*(.34+.8*grande+.62*medio)*(.88+.24*fine);
  // zone consumate, piu' chiare e opache
  c=mix(c,vec3(.11,.27,.19),.34*smoothstep(.56,.78,fbm(p+.41,vec2(5.))));
  // strisciate di scarpe: archi sottili, solo in qualche punto
  float a=fbm(p+.7,vec2(4.,6.)); float seg=smoothstep(.006,.0,abs(a-.5))*smoothstep(.55,.75,fbm(p+.2,vec2(7.)));
  c*=1.-.45*seg;
  float b=fbm(p+.33,vec2(6.,4.)); c+=vec3(.05,.07,.06)*smoothstep(.004,.0,abs(b-.47))*smoothstep(.6,.75,fbm(p+.9,vec2(6.)));
  o=fuori(c,1.);
}`;

const RINGHIERA = `${COMUNE}
// tubo quadro verniciato: faccia di sopra chiara, davanti con un riflesso, sotto in ombra
vec3 vernice(float v,float lungo,float n){
  vec3 b=vec3(.5,.018,.022);
  float sopra=smoothstep(.74,.8,v), sotto=smoothstep(.16,.0,v);
  float luce=mix(.62+.32*v,1.75,sopra)*(1.-.62*sotto);
  float riflesso=.16*smoothstep(.12,.0,abs(v-.56))*(.6+.4*n);
  return b*luce*(.9+.2*n)+vec3(1.,.82,.72)*(riflesso+sopra*.11*(.5+n));
}
void main(){
  vec2 px=gl_FragCoord.xy; float n=fbm(px/uRes,vec2(6.,3.)); vec3 c=vec3(0.); float a=0.;
  float x=abs(px.x-uRes.x*.5);
  // montante
  float w=13.; float am=smoothstep(w+.7,w-.7,x)*step(8.,px.y)*step(px.y,uRes.y-14.);
  float vx=(px.x-uRes.x*.5+w)/(2.*w); vec3 m=vec3(.5,.018,.022)*(1.15-.75*vx)*(.9+.2*n)+vec3(1.,.8,.7)*.1*smoothstep(.12,.0,abs(vx-.22));
  float ombra=smoothstep(uRes.y-80.,uRes.y-44.,px.y); m*=1.-.5*ombra; c=m; a=am;
  // corrimano, traversa e zoccolo
  vec3 fasce[3]; fasce[0]=vec3(uRes.y-42.,34.,0.); fasce[1]=vec3(uRes.y*.47,20.,0.); fasce[2]=vec3(3.,46.,0.);
  for(int i=0;i<3;i++){ float v=(px.y-fasce[i].x)/fasce[i].y; float f=smoothstep(-.02,.02,v)*smoothstep(1.02,.98,v); vec3 k=vernice(clamp(v,0.,1.),px.x,n); if(i==1){ float d=smoothstep(w+.7,w-.7,x); k=mix(k,m,d);} c=mix(c,k,f); a=max(a,f); }
  c*=.86;
  o=fuori(c,a);
}`;

const FINESTRE = `${COMUNE}
void main(){
  vec2 px=gl_FragCoord.xy, p=px/uRes; float n=fbm(p,vec2(5.,2.));
  // due ante per modulo, telaio di ferro verde scuro
  float u=fract(p.x*2.); vec2 q=vec2(abs(u-.5)*uRes.x*.5,abs(p.y-.5)*uRes.y); vec2 lato=vec2(uRes.x*.25-9.,uRes.y*.5-13.);
  vec2 d=q-lato; float f=max(d.x,d.y);
  float vetro=fbm(p+.3,vec2(4.,3.)); vec3 v=mix(vec3(.05,.075,.085),vec3(.19,.235,.24),smoothstep(.25,.8,vetro*.65+p.y*.42));
  v+=vec3(.42,.4,.34)*exp(-pow((p.x-.31+.12*(p.y-.5))*13.,2.))*.42+vec3(.3,.3,.26)*exp(-pow((p.x-.82+.12*(p.y-.5))*17.,2.))*.3;
  v*=1.-.55*smoothstep(-16.,0.,f);
  vec3 t=vec3(.016,.05,.04)*(.8+.5*n); float smusso=(px.y/uRes.y>.5?1.:-1.)*step(d.x,d.y); t*=1.+.7*smusso*smoothstep(7.,0.,abs(f-6.));
  t+=vec3(.12,.17,.15)*smoothstep(1.6,.0,abs(f-1.5))*.5;
  o=fuori(mix(v,t,smoothstep(-.8,.8,f)),1.);
}`;

const browser = await chromium.launch({ channel: "chromium" });
const page = await browser.newPage();
// tsx aggiunge questa funzione al codice che finisce nella pagina
await page.evaluate("globalThis.__name = (f) => f");
for (const [name, fs, w, h, quality] of [
  ["resina", RESINA, 768, 768, 82],
  ["ringhiera", RINGHIERA, 480, 260, 84],
  ["finestre", FINESTRE, 640, 180, 80],
] as const) {
  const b64 = (await page.evaluate(
    async ({ fs, w, h }: { fs: string; w: number; h: number }) => {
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
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const b = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer());
      let s = "";
      for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode(...b.subarray(k, k + 8192));
      return btoa(s);
    },
    { fs, w, h },
  )) as string;
  const info = await sharp(Buffer.from(b64, "base64")).webp({ quality, alphaQuality: 90 }).toFile(`${OUT}${name}.webp`);
  console.log(name, Math.round(info.size / 1024), "KB");
}
await browser.close();
