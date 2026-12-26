import type { SceneGame } from "./games";
import { Pace, setEffects } from "./pace";
import { BALL_GLSL, lookAt, Mesh, model, mul, norm, ortho, perspective, program, project, upload, type Drawable, type M4, type V3 } from "./gl";

/*
 * Il ponte della stagione: assi di vetro in fila da sinistra a destra (una per partita, con il risultato inciso), torri ad A
 * come nel logo, cavi e tiranti; dietro, le lame di vetro con i giocatori. Unità: 1 = un'asse.
 */
const DEPTH = 2.7; // lunghezza delle assi, verso il fondo
const FLOOR = -1.15;
const R = 0.35; // pallone
const BLADE = { w: 1.62, h: 5.9, t: 0.12, step: 1.62, turn: 0.55, lean: 0.17, z: -DEPTH / 2 - 0.75, y: -0.75 };
/** una torre ogni quattro lame */
const TOWER = { every: 4, shift: 3, top: 4.5, z: -0.55 };
const RIBBON = { h: 0.42, w: 5 };

const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uVP, uM, uL;
out vec3 vW, vN, vO, vP; out vec2 vT; out vec4 vS;
void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vP=aP; vN=mat3(uM)*aN; vO=aN; vT=aT; vS=uL*w; gl_Position=uVP*w; }`;
const FS = `
in vec3 vW, vN, vO, vP; in vec2 vT; in vec4 vS; out vec4 o;
uniform vec3 uEye, uSun, uColor; uniform int uKind; uniform float uSeed, uLit, uRows, uMirror, uCam, uOn; uniform mat3 uBall;
uniform sampler2D tText, tMan, tRibbon; uniform sampler2DShadow tShadow;
${BALL_GLSL}
float ombra(){
  vec3 s=vS.xyz*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.;
  float a=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++) a+=texture(tShadow,vec3(s.xy+vec2(x,y)/700.,s.z-.004)); return a/9.;
}
// i colori delle lame, dall'alto in basso: azzurro, verde, giallo, arancio
vec3 lama(float t){
  vec3 c=mix(vec3(.04,.24,.74),vec3(.08,.64,.82),smoothstep(0.,.25,t));
  c=mix(c,vec3(.06,.6,.21),smoothstep(.22,.48,t)); c=mix(c,vec3(.48,.64,.05),smoothstep(.45,.72,t));
  return mix(c,vec3(.85,.34,.03),smoothstep(.7,.97,t));
}
vec3 pellicola(vec3 c){ c*=.72; return pow(clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.),vec3(1./2.2)); }
void esci(vec3 c,float a){
  // sotto il pavimento c'è il riflesso: si spegne in fretta
  float k=uMirror>.5?.5*exp(-(vW.y-(${FLOOR.toFixed(2)}))*.62):1.;
  o=vec4(pellicola(c)*k*(uKind==4?a:1.),a*k);
}
void main(){
  vec3 n=normalize(vN), v=normalize(uEye-vW);
  if(uKind==0){
    // ---- lama di vetro con un giocatore dentro (la faccia di dietro non si disegna: sdoppierebbe la figura)
    if(vO.z<-.7) discard;
    vec2 p=vec2(vP.x/${BLADE.w.toFixed(2)}+.5,vP.y/${BLADE.h.toFixed(2)}+.5);
    vec3 L=lama(1.-p.y);
    if(abs(vO.z)<.7){ esci((L*(vO.x<0.?2.3:.9)+vec3(vO.x<0.?.34:.06))*mix(1.,.55,smoothstep(1.4,5.,abs(vW.x-uCam))),1.); return; } // il bordo, dove esce la luce
    vec2 e=vec2(min(p.x,1.-p.x)*${BLADE.w.toFixed(2)},min(p.y,1.-p.y)*${BLADE.h.toFixed(2)});
    float smusso=1.-smoothstep(.0,.085,min(e.x,e.y));
    // vicino al bordo smussato il vetro piega l'immagine
    vec2 q=p; q.x+=(p.x<.5?1.:-1.)*smusso*.075;
    vec4 m=texture(tMan,vec2(q.x,1.-q.y))*uOn;
    // la luce entra dal bordo di sinistra e si spegne dentro il vetro
    float g=pow(1.-p.x,3.2)*.42+.022+.05*pow(p.x,8.);
    // riflessi obliqui, che scorrono quando ci si muove
    float r=p.x*.9+p.y*2.1-(vW.x-uCam)*.16+uSeed*.37;
    float riga=smoothstep(.44,.5,fract(r*.62))*smoothstep(.74,.66,fract(r*.62))+.6*smoothstep(.80,.82,fract(r*.62))*smoothstep(.87,.85,fract(r*.62));
    vec3 c=L*g; c=mix(c,pow(m.rgb,vec3(2.2))*1.12,m.a);
    c+=(L*.30+.05)*riga*.30*(1.-.5*m.a);
    c+=(L*.75+vec3(.10))*smusso*.55;
    c+=vec3(.10,.42,.62)*exp(-e.x*46.)*step(p.x,.5)+vec3(.62,.26,.05)*exp(-e.x*46.)*step(.5,p.x);
    // chi è lontano dal centro resta più in ombra
    c*=mix(1.,.5,smoothstep(1.4,5.,abs(vW.x-uCam)));
    float a=mix(.34+g*.6,.98,m.a); esci(c,max(a,smusso*.7)); return;
  }
  if(uKind==1){
    // ---- asse di vetro: tinta piena se giocata, scura se da giocare
    vec2 p=vec2(vP.x/.88+.5,vP.z/${DEPTH.toFixed(2)}+.5);
    float s=ombra();
    if(vO.y>.7){
      vec2 e=vec2(min(p.x,1.-p.x)*.88,min(p.y,1.-p.y)*${DEPTH.toFixed(2)});
      float d=min(e.x,e.y), bordo=exp(-d*11.), filo=exp(-d*70.);
      // dentro è quasi buio: la tinta sta sui bordi, come nelle lame
      vec3 c=uColor*(.10+.55*bordo+.10*p.y)*(.45+.55*s);
      // le lame dietro si specchiano sull'asse
      c+=lama(.45+.5*p.y)*.20*(1.-p.y)*(.6+.4*sin(vW.x*3.9+1.));
      c+=(uColor*1.1+.20)*filo;
      float t=texture(tText,vec2((mod(uSeed,8.)+clamp(p.x,.02,.98))/8.,(floor(uSeed/8.+.01)+p.y)/uRows)).r;
      c=mix(c,vec3(1.)*(uOn>.5?1.15:.34)*(.7+.3*s),t);
      c+=uLit*(uColor*(.06+1.1*bordo)+.25*filo)*(1.-t);
      esci(c,.90); return;
    }
    float fr=smoothstep(.15,.6,vO.z); vec3 c=uColor*mix(.6,1.5,fr)+vec3(mix(.02,.16,fr)); esci(c*(1.+uLit*1.1),1.); return;
  }
  if(uKind==2){
    // ---- pallone di cuoio, con il controluce delle lame
    vec3 q=transpose(uBall)*normalize(vO), m, b=cuoio(q,.6,m); n=normalize(uBall*m);
    float s=ombra(), d=max(dot(n,uSun),0.);
    vec3 c=b*(d*vec3(2.7,2.5,2.2)*mix(.6,1.,s)+vec3(.26,.32,.3)*(.6+.4*n.y))+vec3(.12)*pow(max(dot(n,normalize(uSun+v)),0.),24.);
    c+=lama(.4+.3*n.x)*pow(1.-max(dot(n,v),0.),2.4)*.9; esci(c,1.); return;
  }
  if(uKind==3){
    // ---- nastro luminoso sul bordo del ponte, come nei palazzetti
    float u=(vW.x-uCam)/${RIBBON.w.toFixed(2)}+.5, y=vP.y/${RIBBON.h.toFixed(2)}+.5;
    vec3 c=vec3(.006,.012,.010);
    if(vO.z>.5&&u>0.&&u<1.) c+=texture(tRibbon,vec2(u,1.-y)).rgb*1.2;
    float filo=smoothstep(.93,.96,y)+smoothstep(.07,.04,y);
    c+=lama(clamp(.5+(vW.x-uCam)*.11,0.,1.))*filo*1.3;
    esci(c,1.); return;
  }
  if(uKind==5){
    // ---- alone di luce attorno alle lame
    float g=exp(-dot(vP.xy*vec2(1.35,.52),vP.xy*vec2(1.35,.52))); o=vec4(pellicola(lama(.5-vP.y*.17)*g*.13),0.); return;
  }
  // ---- acciaio di torri, cavi e tiranti: scuro, con le lame che ci si specchiano sopra
  vec3 h=reflect(-v,n);
  vec3 c=uColor*(.35+.65*max(dot(n,uSun),0.))+lama(clamp(.62-vW.y*.11,0.,1.))*(.18+.95*pow(1.-max(dot(n,v),0.),1.6));
  c+=vec3(.75,.82,.8)*pow(max(dot(h,uSun),0.),18.);
  // il piede davanti e' di vetro: il risultato sotto si legge
  float piede=smoothstep(.2,1.,vW.z)*(1.-smoothstep(.7,1.9,vW.y));
  esci(c,uSeed>.5?uSeed-1.:1.-.68*piede);
}`;

const lin = (hex: string): V3 => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2)) as V3;
const SUN = norm([-0.35, 1, 0.42]);
const LOST = lin("#5c6967");
const TO_PLAY = lin("#1c3a33");
const STEEL: V3 = [0.075, 0.09, 0.092];
/** dalla prima giocata all'ultima: azzurro, verde, giallo, arancio, come le lame e il logo */
const COLOURS = ["#1fa6dc", "#1fb866", "#a9bf14", "#f0801a"];
const STOPS = COLOURS.map(lin);
/** la tinta di un'asse, per quello che la pagina le lega (la targa) */
export function plankColour(games: SceneGame[], i: number) {
  const last = Math.max(0, games.findLastIndex((g) => g.own !== null));
  const g = games[i];
  if (!g || g.own === null || g.own < (g.opp ?? 0)) return "#a9bdb6";
  const x = Math.min(0.999, last ? i / last : 1) * (COLOURS.length - 1);
  const k = Math.floor(x);
  return `color-mix(in srgb, ${COLOURS[k + 1]} ${Math.round((x - k) * 100)}%, ${COLOURS[k]})`;
}
function paint(t: number): V3 {
  const x = Math.min(0.999, Math.max(0, t)) * (STOPS.length - 1);
  const k = Math.floor(x);
  return STOPS[k].map((c, i) => c + (STOPS[k + 1][i] - c) * (x - k)) as V3;
}

const family = () => getComputedStyle(document.documentElement).getPropertyValue("--font-titoli").split(",")[0] || "sans-serif";

/** Le incisioni delle assi, in una griglia larga 8 (una colonna sola supererebbe la misura massima di molti telefoni): i nostri punti grandi e i loro sotto; la data se si deve ancora giocare. */
function engravings(games: SceneGame[]) {
  const [w, h] = [148, 454];
  const c = document.createElement("canvas");
  const small = 0.85;
  c.width = Math.round(w * small) * 8;
  c.height = Math.round(h * small) * Math.ceil(games.length / 8);
  const k = c.getContext("2d")!;
  k.fillRect(0, 0, c.width, c.height);
  k.textAlign = "center";
  k.scale(c.width / (w * 8), c.height / (h * Math.ceil(games.length / 8)));
  games.forEach((g, i) => {
    const x = w * (i % 8);
    const y = h * Math.floor(i / 8);
    const write = (s: string, at: number, size: number, tall: number, light = 1) => {
      k.save();
      k.globalAlpha = light;
      k.fillStyle = "#fff";
      k.translate(x + w / 2, y + at);
      // le assi si vedono di scorcio: le cifre si allungano, così si leggono dritte
      k.scale(1, tall);
      k.font = `${size}px ${family()}`;
      k.fillText(s, 0, 0);
      k.restore();
    };
    if (g.own !== null) {
      write(String(g.own), 262, 122, 2.1);
      write(String(g.opp), 402, 84, 1.9, 0.72);
    } else {
      const [day, month] = g.day.split(" ");
      write(day ?? "", 250, 84, 2, 1);
      write(month ?? "", 372, 54, 2, 1);
    }
  });
  return c;
}

/** Il nastro: posizione e bilancio, sempre al centro dello schermo. */
function ribbonArt(words: string[], tint: string) {
  const [w, h] = [1488, 110];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const k = c.getContext("2d")!;
  k.fillRect(0, 0, w, h);
  k.font = `84px ${family()}`;
  k.letterSpacing = "3px";
  const gap = 64;
  const wide = words.map((x) => k.measureText(x).width);
  const all = wide.reduce((s, x) => s + x, 0) + gap * (words.length - 1);
  k.scale(Math.min(1, (w - 40) / all), 1);
  let x = (Math.max(w, all + 40) - all) / 2;
  words.forEach((s, i) => {
    k.fillStyle = i === 0 ? "#ffffff" : tint;
    k.fillText(s, x, 85);
    x += wide[i] + gap;
    if (i < words.length - 1) {
      k.fillStyle = "#ffffff66";
      k.fillRect(x - gap / 2 - 3, 38, 6, 34);
    }
  });
  return c;
}

export interface Bridge {
  pick(i: number): void;
  /** l'asse sotto il dito */
  at(clientX: number): number;
  /** il dito è appoggiato: la vista aspetta che arrivi vicino al bordo prima di scorrere */
  hold(down: boolean): void;
  destroy(): void;
}

export interface BridgeOptions {
  /** indirizzi delle figure da mettere nelle lame; vuoto = lame di sola luce */
  players: string[];
  /** scritte sul nastro */
  words: string[];
  calm: boolean;
  wait: number;
  /** tutta la stagione in un'immagine sola (archivio) */
  whole?: boolean;
  /** a ogni disegno: dove sta sullo schermo il bordo dell'asse scelta, in pixel da sinistra e dal basso */
  onMove?: (x: number, up: number) => void;
  /** dopo ogni disegno; `still` quando non si muove più niente ed è tutto caricato */
  onDraw?: (still: boolean) => void;
}

/** Disegna il ponte; restituisce null se il telefono non ha WebGL2. */
export function createBridge(canvas: HTMLCanvasElement, games: SceneGame[], opt: BridgeOptions): Bridge | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const n = games.length;
  const last = Math.max(0, games.findLastIndex((g) => g.own !== null));
  const main = program(gl, VS, FS);
  const depth = program(gl, `layout(location=0) in vec3 aP; uniform mat4 uL,uM; void main(){ gl_Position=uL*uM*vec4(aP,1.); }`, "void main(){}");

  const mBlade = upload(gl, new Mesh().box(BLADE.w, BLADE.h, BLADE.t, 0.012));
  const mPlank = upload(gl, new Mesh().box(0.88, 0.15, DEPTH, 0.02));
  const mRibbon = upload(gl, new Mesh().box(n + (opt.whole ? 0.5 : 9), RIBBON.h, 0.1, 0.01));
  const mBall = upload(gl, new Mesh().sphere(R, 32));
  const sheet = new Mesh();
  sheet.quad(...([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => sheet.vert([x * 1.9, y * 4.4, 0], [0, 0, 1], x, y)) as [number, number, number, number]));
  const mGlow = upload(gl, sheet);

  // le lame con i giocatori si dividono la lunghezza del ponte, così ognuno prima o poi si vede intero; oltre i due capi
  // continuano lame di sola luce
  const men0 = opt.players.length;
  const gap = men0 > 1 ? Math.min(1.8, Math.max(1.4, (n - 1 + 3.2) / (men0 - 1))) : BLADE.step;
  const from = men0 > 1 ? (n - 1) / 2 - ((men0 - 1) * gap) / 2 : -1.6;
  const extra = Math.ceil((n + 9) / gap);
  const blades = Array.from({ length: men0 + 2 * extra }, (_, k) => k - extra)
    .map((k) => ({ k, x: from + k * gap, man: k >= 0 && k < men0 ? k : -1 }))
    .filter((b) => b.x > -7 && b.x < n + 6)
    .map((b) => {
      const [c, s] = [Math.cos(BLADE.turn), Math.sin(BLADE.turn)];
      // girata di traverso e inclinata, come una lama di vetro piantata dietro al ponte
      const m = new Float32Array([c, 0, -s, 0, BLADE.lean, 1, 0, 0, s, 0, c, 0, b.x, BLADE.y + BLADE.h / 2, BLADE.z, 1]) as M4;
      return { ...b, m };
    });

  // ---- torri ad A come nel logo: una gamba davanti e una dietro alle assi, che si uniscono in alto. Sono inclinate come le
  // lame e stanno negli spazi fra una e l'altra, così non coprono nessun giocatore
  const EDGE = DEPTH / 2 + 0.06;
  const slit = (x: number, y: number) => x - BLADE.w * 0.5 * Math.cos(BLADE.turn) - 0.36 + BLADE.lean * (y - BLADE.y - BLADE.h / 2);
  const towers = blades
    .filter((b) => (((b.k - TOWER.shift) % TOWER.every) + TOWER.every) % TOWER.every === 0)
    // il piede cade fra un'asse e l'altra
    .map((b) => ({ foot: Math.round(slit(b.x, 0) - 0.5) + 0.5, top: slit(b.x, TOWER.top) }));
  const steel = new Mesh();
  for (const t of towers) {
    const lean = (y: number) => t.foot + ((t.top - t.foot) * y) / TOWER.top;
    for (const s of [-1, 1]) steel.tube([[t.foot, -0.12, s * EDGE], [lean(1.1), 1.1, s * EDGE * 0.8 + TOWER.z * 0.2], [t.top, TOWER.top, TOWER.z + s * 0.06]], 0.062, 14);
    steel.tube([[lean(1.6), 1.6, -EDGE * 0.68 + TOWER.z * 0.32], [lean(1.6), 1.6, EDGE * 0.68 + TOWER.z * 0.32]], 0.036, 10);
    steel.tube([[lean(TOWER.top - 0.15), TOWER.top - 0.15, TOWER.z], [lean(TOWER.top + 0.5), TOWER.top + 0.5, TOWER.z]], 0.042, 10);
  }
  const mSteel = upload(gl, steel);
  // i cavi scendono dalle torri e si aprono verso i lati; quello davanti resta più alto, sopra le cifre
  const cables = new Mesh();
  const rods = new Mesh();
  for (let k = 0; k + 1 < towers.length; k++)
    for (const s of [-1, 1]) {
      const [a, b] = [towers[k], towers[k + 1]];
      const low = s > 0 ? 1.5 : 0.8;
      const at = (u: number): V3 => {
        const q = (2 * u - 1) ** 2;
        return [a.top + (b.top - a.top) * u, low + (TOWER.top - 0.2 - low) * q, s * EDGE * (1 - q) + (TOWER.z + s * 0.06) * q];
      };
      cables.tube(Array.from({ length: 33 }, (_, j) => at(j / 32)), 0.022, 8);
      // i tiranti solo dietro: davanti passerebbero sopra le cifre
      for (let x = a.foot + 1; s < 0 && x < b.foot - 0.5; x++) {
        const p = at((x - a.foot) / (b.foot - a.foot));
        rods.tube([[x, 0.02, s * EDGE], p], 0.009, 5);
      }
    }
  const mCable = upload(gl, cables);
  const mRod = upload(gl, rods);

  let dead = false;
  let waiting = 1;
  const texture = (draw: TexImageSource | null, mip = true) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    if (draw) fill(t, draw, mip);
    return t;
  };
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  const fill = (t: WebGLTexture, img: TexImageSource, mip = true) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (sharp && mip) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 6);
  };
  const tText = texture(null);
  const tRibbon = texture(null);
  void document.fonts.load(`80px ${family()}`).catch(() => []).then(() => {
    if (dead) return;
    const tint = getComputedStyle(document.documentElement).getPropertyValue("--tinta").trim() || "#a3f084";
    fill(tText, engravings(games));
    fill(tRibbon, ribbonArt(opt.words, tint));
    waiting--;
    wake();
  });
  const men = opt.players.map((src) => {
    // ogni figura si scarica solo quando la sua lama sta per entrare nello schermo
    const man = { t: texture(null), on: 0, ready: false, asked: false, ask: () => {} };
    man.ask = () => {
      if (man.asked) return;
      man.asked = true;
      const img = new Image();
      img.onload = () => {
        if (dead) return;
        fill(man.t, img);
        man.ready = true;
        if (opt.calm) man.on = 1;
        wake();
      };
      img.src = src;
    };
    return man;
  });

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

  // ---- movimento
  const planks = games.map((g) => ({ done: g.own !== null, lost: g.own !== null && g.own < (g.opp ?? 0), y: 0, v: 0, to: 0, lit: 0 }));
  let active = opt.calm ? last : -1;
  const hop = { from: opt.calm ? last : 0, to: opt.calm ? last : 0, t: 0, dur: 0.5, h: opt.calm ? 0 : 5, drop: !opt.calm, done: opt.calm };
  let roll = 0.5;
  let held = false;
  const queue: number[] = [];
  if (!opt.calm) {
    const stride = Math.max(1, Math.ceil(last / 12));
    for (let i = stride; i < last; i += stride) queue.push(i);
    if (last > 0) queue.push(last);
  }
  const aim = () => planks.forEach((p, i) => (p.to = (p.lost ? -0.2 : 0) + (active < 0 ? 0 : 0.36 * Math.exp(-((i - active) ** 2) / 1.3))));
  const land = (i: number) => {
    planks[i].v -= 4.2;
    for (const j of [i - 1, i + 1]) if (planks[j]) planks[j].v -= 1.5;
  };
  const nextHop = () => {
    const to = queue.shift();
    if (to === undefined) {
      hop.done = true;
      active = hop.to;
      aim();
    } else Object.assign(hop, { from: hop.to, to, t: 0, dur: Math.max(0.19, Math.min(0.3, 2.6 / Math.max(1, last))), h: 1.25, drop: false, done: false });
  };
  aim();
  planks.forEach((p) => (p.y = p.to));

  // ---- inquadratura: di fronte e un po' di traverso; scorre lungo il ponte con l'asse scelta
  let cam = opt.whole ? (n - 1) / 2 : opt.calm ? last : 0;
  let eye: V3 = [0, 0, 1];
  let vp: M4 = model([0, 0, 0], [1, 1, 1]);
  let aspect = 1;
  const pace = new Pace([2, 1.5, 1.15], (done) => {
    if (done) setEffects(true, "solo");
    size();
  });
  const size = () => {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * pace.ratio));
    canvas.height = Math.max(1, Math.round(r.height * pace.ratio));
    aspect = canvas.width / canvas.height;
  };
  const FOV = 0.42;
  const look = () => {
    // quanto mondo si vede in altezza; nell'archivio il ponte ci sta tutto in larghezza
    const tall = opt.whole ? Math.max(8.6, (n + 1.5) / aspect) : 7.9;
    const d = tall / 2 / Math.tan(FOV / 2);
    const to: V3 = [cam, opt.whole ? 1.7 : 1.62, -0.4];
    const dir = norm([-0.2, 0.44, 1]);
    eye = [to[0] + dir[0] * d, to[1] + dir[1] * d, to[2] + dir[2] * d];
    vp = mul(perspective(FOV, aspect, 1, 200), lookAt(eye, to));
  };

  let raf = 0;
  let before = 0;
  const start = performance.now() + opt.wait;
  const ballX = () => hop.from + (hop.to - hop.from) * (hop.done ? 1 : Math.min(1, hop.t));
  const step = (dt: number, now: number) => {
    let alive = false;
    if (!hop.done) {
      alive = true;
      if (now >= start) {
        hop.t += dt / hop.dur;
        roll -= dt * (hop.drop ? 1.5 : 6.5) * Math.sign(hop.to - hop.from || 1);
        if (hop.t >= 1) {
          hop.t = 1;
          land(hop.to);
          nextHop();
        }
      }
    }
    if (!opt.whole) {
      const x = ballX();
      // col dito appoggiato la vista si muove solo vicino ai bordi, così le assi restano ferme sotto il dito
      const to = held ? Math.min(Math.max(cam, x - 1.7), x + 1.7) : x;
      const go = Math.min(n - 1, Math.max(0, to)) - cam;
      if (Math.abs(go) > 0.004) {
        cam += go * (opt.calm ? 1 : 1 - Math.exp(-dt * (held ? 5 : 6.5)));
        alive = true;
      }
    }
    for (const m of men)
      if (m.ready && m.on < 1) {
        m.on = Math.min(1, m.on + dt * 1.6);
        alive = true;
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
    look();
    const c: V3 = [cam, 0, 0];
    const L = mul(ortho(9, 5, 1, 60), lookAt([c[0] + SUN[0] * 30, c[1] + SUN[1] * 30, c[2] + SUN[2] * 30], c));
    const u = hop.done ? 1 : Math.min(1, hop.t);
    const pos = ballX();
    const under = planks[Math.min(n - 1, Math.max(0, Math.round(pos)))];
    const up = hop.done ? 0 : hop.drop ? hop.h * (1 - u * u) : 4 * hop.h * u * (1 - u);
    // il pallone sta in fondo all'asse: davanti restano le cifre
    const ballM = model([pos, under.y + 0.075 + R + up, -DEPTH / 2 + 0.24], [1, 1, 1]);
    const [co, s] = [Math.cos(roll), Math.sin(roll)];
    type Item = { d: Drawable; m: M4; kind: number; color: V3; seed?: number; lit?: number; on?: number };
    const near = (x: number, more = 0) => opt.whole || Math.abs(x - cam) < 4.6 * Math.max(1, aspect * 1.45) + more;
    const slabs: Item[] = planks.flatMap((p, i) =>
      near(i, 1) ? [{ d: mPlank, m: model([i, p.y, 0], [1, 1, 1], p.v * 0.5, -p.v * 0.5), kind: 1, color: p.done ? (p.lost ? LOST : paint(last ? i / last : 1)) : TO_PLAY, seed: i, lit: p.lit, on: p.done ? 1 : 0 }] : [],
    );
    const ball: Item = { d: mBall, m: ballM, kind: 2, color: [1, 1, 1] };
    const showBall = hop.done || performance.now() >= start;

    // ombre sulle assi
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, SH, SH);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(depth.p);
    gl.uniformMatrix4fv(depth.u("uL"), false, L);
    for (const it of showBall ? [...slabs, ball] : slabs) {
      gl.uniformMatrix4fv(depth.u("uM"), false, it.m);
      gl.bindVertexArray(it.d.vao);
      gl.drawElements(gl.TRIANGLES, it.d.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main.p);
    gl.uniformMatrix4fv(main.u("uL"), false, L);
    gl.uniform3fv(main.u("uEye"), eye);
    gl.uniform3fv(main.u("uSun"), SUN);
    gl.uniform1f(main.u("uRows"), Math.ceil(n / 8));
    gl.uniform1f(main.u("uCam"), cam);
    gl.uniformMatrix3fv(main.u("uBall"), false, [co, s, 0, -s * 0.94, co * 0.94, 0.34, s * 0.34, -co * 0.34, 0.94]);
    [tText, null, tRibbon, shadow].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      if (t) gl.bindTexture(gl.TEXTURE_2D, t);
    });
    gl.uniform1i(main.u("tText"), 0);
    gl.uniform1i(main.u("tMan"), 1);
    gl.uniform1i(main.u("tRibbon"), 2);
    gl.uniform1i(main.u("tShadow"), 3);
    gl.activeTexture(gl.TEXTURE1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const put = (it: Item) => {
      gl.uniformMatrix4fv(main.u("uM"), false, it.m);
      gl.uniform1i(main.u("uKind"), it.kind);
      gl.uniform3fv(main.u("uColor"), it.color);
      gl.uniform1f(main.u("uSeed"), it.seed ?? 0);
      gl.uniform1f(main.u("uLit"), it.lit ?? 0);
      gl.uniform1f(main.u("uOn"), it.on ?? 0);
      gl.bindVertexArray(it.d.vao);
      gl.drawElements(gl.TRIANGLES, it.d.count, gl.UNSIGNED_SHORT, 0);
    };
    const scene = (mirror: boolean) => {
      // il vetro è trasparente: si dipinge da dietro in avanti, senza scrivere la profondità
      gl.depthMask(false);
      blades.forEach((b, k) => {
        if (b.man >= 0 && near(b.x, 3.4)) men[b.man].ask();
        if (!near(b.x, 1.6)) return;
        if (!mirror) put({ d: mGlow, m: model([b.x, BLADE.y + BLADE.h / 2, BLADE.z - 0.5], [1, 1, 1]), kind: 5, color: [0, 0, 0] });
        const man = b.man >= 0 ? men[b.man] : null;
        gl.bindTexture(gl.TEXTURE_2D, man?.t ?? tText);
        put({ d: mBlade, m: b.m, kind: 0, color: [0, 0, 0], seed: k, on: man?.on ?? 0 });
      });
      gl.depthMask(true);
      slabs.forEach(put);
      const still = model([0, 0, 0], [1, 1, 1]);
      put({ d: mSteel, m: still, kind: 4, color: STEEL });
      put({ d: mCable, m: still, kind: 4, color: STEEL });
      if (!mirror) put({ d: mRod, m: still, kind: 4, color: STEEL, seed: 1.55 });
      put({ d: mRibbon, m: model([(n - 1) / 2, -0.33, DEPTH / 2 + 0.02], [1, 1, 1]), kind: 3, color: [0, 0, 0] });
      if (showBall) put(ball);
    };
    // prima il riflesso (la stessa scena capovolta sotto il pavimento), poi la scena
    gl.uniform1f(main.u("uMirror"), 1);
    gl.uniformMatrix4fv(main.u("uVP"), false, mul(vp, model([0, 2 * FLOOR, 0], [1, -1, 1])));
    scene(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(main.u("uMirror"), 0);
    gl.uniformMatrix4fv(main.u("uVP"), false, vp);
    scene(false);
    gl.disable(gl.BLEND);

    if (opt.onMove) {
      const i = Math.min(n - 1, Math.max(0, Math.round(pos)));
      // il bordo davanti dell'asse: da lì parte il filo di luce della targa
      const p = project(vp, [i, planks[i].y - 0.05, DEPTH / 2]);
      const r = canvas.getBoundingClientRect();
      opt.onMove(((p[0] + 1) / 2) * r.width, ((1 + p[1]) / 2) * r.height);
    }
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
    opt.onDraw?.(!alive && waiting <= 0);
    if (alive && !dead) raf = requestAnimationFrame(loop);
    else pace.rest();
  };
  function wake() {
    if (raf || dead) return;
    before = 0;
    raf = requestAnimationFrame(loop);
  }
  const ro = new ResizeObserver(() => {
    size();
    wake();
  });
  ro.observe(canvas);
  size();
  wake();

  return {
    pick(i) {
      queue.length = 0;
      active = i;
      aim();
      const from = ballX();
      const far = Math.abs(i - from);
      Object.assign(hop, { from, to: i, t: 0, dur: 0.24 + Math.min(0.3, far * 0.03), h: 0.7 + Math.min(2.2, far * 0.35), drop: false, done: opt.calm });
      wake();
    },
    at(cx) {
      const r = canvas.getBoundingClientRect();
      const x = ((cx - r.left) / r.width) * 2 - 1;
      let best = 0;
      let dist = 1e9;
      for (let i = 0; i < n; i++) {
        const d = Math.abs(project(vp, [i, 0, 0.3])[0] - x);
        if (d < dist) [dist, best] = [d, i];
      }
      return best;
    },
    hold(down) {
      held = down;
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
