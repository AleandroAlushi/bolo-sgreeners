/** Disegna le persone: chi tira (scheletro in human.ts) e il pubblico. I modelli li prepara scripts/tiro/persona.mts. */
import { program, type M4, type V3 } from "@/components/scene/gl";
import { BONES, pose, type HumanPose, type Joints } from "./human";
import REST from "./human-rest.json";
import { ROOM } from "./shaders";

const rest = REST as unknown as Joints;

const VS = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aB; layout(location=3) in vec4 aW; layout(location=4) in vec3 aC;
uniform mat4 uVP,uM; uniform vec4 uOssa[${BONES.length * 3}]; out vec3 vW,vN,vP,vR,vC; out float vBraccio; flat out int vK;
void main(){ vBraccio=0.; for(int i=0;i<4;i++){ int b=int(aB[i]); if((b>=7&&b<=9)||(b>=11&&b<=13)) vBraccio+=aW[i]/255.; } vec4 p=vec4(aP,1.); vec3 n=aN.xyz/127., q=vec3(0.), m=vec3(0.);
  for(int i=0;i<4;i++){ float w=aW[i]/255.; if(w==0.) continue; int b=int(aB[i])*3; vec4 x=uOssa[b],y=uOssa[b+1],z=uOssa[b+2]; q+=w*vec3(dot(x,p),dot(y,p),dot(z,p)); m+=w*vec3(dot(x.xyz,n),dot(y.xyz,n),dot(z.xyz,n)); }
  vec4 w=uM*vec4(q,1.); vW=w.xyz; vN=mat3(uM)*m; vP=aP; vR=n; vC=aC/128.; vK=int(aN.w); gl_Position=uVP*w; }`;

/** la luce sulle persone: una principale di tre quarti da dove si guarda, il cielo, e un filo di controluce */
const LUCE = `uniform vec3 uFaro;
vec3 illumina(vec3 b,vec3 n,vec3 v,float pelle,float lucido){
  float d=dot(n,uFaro), w=pelle*.34; float k=max(0.,(d+w)/(1.+w)); vec3 su=mix(vec3(.2,.19,.17),vec3(.5,.49,.47),n.y*.5+.5)*ombraCielo();
  vec3 c=b*(k*vec3(2.05,1.88,1.66)*sole()+su);
  c+=pelle*b*vec3(.5,.13,.06)*pow(1.-abs(d),4.)*.5; vec3 h=normalize(uFaro+v); c+=sole()*lucido*pow(max(dot(n,h),0.),mix(28.,14.,pelle));
  float f=pow(1.-max(dot(n,v),0.),3.2); c+=f*(.1+.14*max(0.,dot(n,L)))*ombraCielo()*(b+.12)*1.8; return c*chiaro(); }`;

const FS = `${ROOM}${LUCE}
in vec3 vW,vN,vP,vR,vC; in float vBraccio; flat in int vK; out vec4 o; uniform sampler2D tDietro,tDavanti; uniform vec3 uPelle,uCapelli,uScarpa,uSuola; uniform int uBianca; uniform float uVedo;
void main(){ vec3 n=normalize(vN), v=normalize(uEye-vW), c; int k=vK;
  if(k==1){ // la canotta: fuori dalla sagoma si vede la spalla nuda
    bool dietro=vP.z>mix(.012,.04,smoothstep(1.3,1.4,vP.y)); float x=dietro?vP.x:-vP.x; float y=(1.5-vP.y)/.56; float u=.5+x/.52; float giu=smoothstep(.33,.36,y); u=mix(u,clamp(u,.075,.925),giu); vec4 t=dietro?texture(tDietro,vec2(u,clamp(y,.0,.965))):texture(tDavanti,vec2(u,clamp(y,.0,.965)));
    float a=mix(t.a,1.,giu); a*=smoothstep(.62,.5,vBraccio+smoothstep(.2,.235,abs(vP.x))*.6); vec3 s=lin(t.rgb/max(t.a,.02));
    // pieghe leggere e rete del tessuto
    float pi=rum(vP.xy*vec2(14.,5.))-.5; vec3 m=normalize(n+vec3(pi*.22,0.,0.)); vec3 stoffa=illumina(s,m,v,0.,.1); vec3 pelle=illumina(uPelle*vC,n,v,1.,.07); float orlo=smoothstep(.03,.06,y)*smoothstep(.1,.5,a)*(1.-smoothstep(.5,.98,a))*(1.-smoothstep(.2,.5,vBraccio)); c=mix(pelle*(1.-.35*orlo),stoffa,smoothstep(.45,.55,a)); }
  else if(k==2){ // pantaloncini neri: fascia di lato dall'arancio al verde, orlo azzurro
    float g=clamp((.98-vP.y)/.43,0.,1.); vec3 b=uBianca==1?vec3(.8,.82,.8):vec3(.017,.019,.024); float fa=smoothstep(.66,.74,vR.x*sign(vP.x)); b=mix(b,mix(vec3(.86,.2,.02),vec3(.08,.4,.05),smoothstep(.25,.6,g)),fa); b=mix(b,vec3(.2,.44,.6),smoothstep(.915,.925,g)*(1.-smoothstep(.985,.99,g)));
    float pi=rum(vP.xy*vec2(17.,4.))-.5; c=illumina(b,normalize(n+vec3(pi*.3,0.,0.)),v,0.,.07); }
  else if(k==3){ float ci=rum(vec2(atan(vP.x,vP.z)*26.,vP.y*14.)); c=illumina(uCapelli*mix(vec3(1.),vC,.8)*(.6+.8*ci),normalize(n+vec3(ci-.5,0.,0.)*.5),v,0.,.12); }
  else if(k==4){ // scarpe: suola, tomaia, puntale e lacci
    float s=smoothstep(.034,.03,vP.y); vec3 b=mix(uScarpa,uSuola,s); float z=-vP.z; b=mix(b,uSuola,(1.-s)*smoothstep(.128,.134,vP.y)*.9); float lac=step(.045,z)*step(z,.12)*smoothstep(.5,.75,vR.y)*step(.5,fract(z*62.)); b=mix(b,uSuola,lac*(1.-s)); b=mix(b,uScarpa*.45,(1.-s)*smoothstep(.006,.0,abs(vP.y-.062-.25*z*z))*step(z,.05)*.8); c=illumina(b,n,v,0.,.2); }
  else if(k==5){ c=illumina(vec3(.78,.78,.76)*(.86+.14*sin(vP.y*900.)),n,v,0.,.02); }
  else c=illumina(uPelle*mix(vec3(1.),vC,1.15),n,v,1.,.085);
  c+=uFuoco*vec3(.5,.16,.03)*pow(1.-max(dot(n,v),0.),2.)*.5; o=vec4(pellicola(c)*uVedo,uVedo); }`;

const CROWD_VS = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in float aB; layout(location=5) in vec4 aDove; layout(location=6) in vec4 aCome;
uniform mat4 uVP; uniform float uOra,uFesta; out vec3 vN,vC,vW; out float vPelle; float h(float n){ return fract(sin(n*91.7)*4375.5); }
void main(){ vec3 p=aP,n=aN.xyz/127.; float f=aDove.w, su=clamp(uFesta*1.6-f*.6,0.,1.)*aB/255.; int k=int(aN.w);
  float g=-su*(2.2+.22*sin(uOra*9.+f*40.)), co=cos(g), si=sin(g); vec2 s=vec2(.9,0.); p.yz=mat2(co,si,-si,co)*(p.yz-s)+s; n.yz=mat2(co,si,-si,co)*n.yz;
  float tutto=clamp(uFesta*1.6-f*.6,0.,1.); p.x+=.025*sin(uOra*(1.1+f)+f*50.)*max(0.,p.y-.5);
  float c=cos(aCome.w),q=sin(aCome.w); p.xz=mat2(c,-q,q,c)*p.xz; n.xz=mat2(c,-q,q,c)*n.xz; vec3 w=p*(.92+.12*h(f))+aDove.xyz+vec3(0.,tutto*abs(sin(uOra*7.5+f*21.))*.14,0.);
  vec3 pelle=mix(vec3(.62,.37,.24),vec3(.2,.09,.045),pow(h(f+3.),2.6)); vec3 cap=mix(vec3(.035,.02,.012),vec3(.3,.16,.06),pow(h(f+5.),2.)); vec3 pan=mix(vec3(.03,.045,.09),vec3(.16,.15,.13),h(f+7.));
  vPelle=k==0?1.:0.; vC=k==1?aCome.xyz:k==2?pan:k==3?cap:k==4?vec3(.5):k==5?pan:pelle; vN=n; vW=w; gl_Position=uVP*vec4(w,1.); }`;
const CROWD_FS = `${ROOM}${LUCE}
in vec3 vN,vC,vW; in float vPelle; out vec4 o; void main(){ vec3 n=normalize(vN); o=vec4(pellicola(illumina(vC,n,normalize(uEye-vW),vPelle,.03)*.86),1.); }`;

export interface Body {
  /** carnagione e capelli */
  skin: V3;
  hair: V3;
  shoe: [V3, V3];
  away: boolean;
}

export class People {
  private readonly one;
  private readonly many;
  private vao: WebGLVertexArrayObject | null = null;
  private count = 0;
  private crowdVao: WebGLVertexArrayObject | null = null;
  private crowdCount = 0;
  private readonly crowdBuf: WebGLBuffer;
  private seats = 0;
  private readonly art: Record<string, WebGLTexture> = {};
  private readonly bones = new Float32Array(BONES.length * 12);
  loaded: Promise<void>;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.one = program(gl, VS, FS);
    this.many = program(gl, CROWD_VS, CROWD_FS);
    this.crowdBuf = gl.createBuffer()!;
    this.loaded = Promise.all([this.load("/gioco/persona.bin", 28), this.load("/gioco/pubblico.bin", 20)]).then(([a, b]) => {
      [this.vao, this.count] = a;
      [this.crowdVao, this.crowdCount] = b;
    });
  }
  private async load(src: string, stride: number): Promise<[WebGLVertexArrayObject, number]> {
    const { gl } = this;
    const data = await (await fetch(src)).arrayBuffer();
    const [n, m] = new Uint32Array(data, 0, 2);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, 8, n * stride), gl.STATIC_DRAW);
    const attr = (k: number, size: number, type: number, at: number) => {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, size, type, false, stride, at);
    };
    attr(0, 3, gl.FLOAT, 0);
    attr(1, 4, gl.BYTE, 12);
    if (stride === 28) {
      attr(2, 4, gl.UNSIGNED_BYTE, 16);
      attr(3, 4, gl.UNSIGNED_BYTE, 20);
      attr(4, 3, gl.UNSIGNED_BYTE, 24);
    } else {
      attr(2, 1, gl.UNSIGNED_BYTE, 16);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.crowdBuf);
      for (const k of [0, 1]) {
        gl.enableVertexAttribArray(5 + k);
        gl.vertexAttribPointer(5 + k, 4, gl.FLOAT, false, 32, k * 16);
        gl.vertexAttribDivisor(5 + k, 1);
      }
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(data, 8 + n * stride, m * 2), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return [vao, m];
  }

  /** la maglia: 0 chi gioca, 1 l'avversario; "davanti" è senza scritte */
  dress(key: string, art: HTMLCanvasElement) {
    const { gl } = this;
    const t = (this.art[key] ??= gl.createTexture()!);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }

  /** room: imposta quello che tutti gli shader sanno del posto (render.ts) */
  draw(room: (u: (n: string) => WebGLUniformLocation | null) => void, light: V3, world: M4, who: 0 | 1, p: HumanPose, body: Body, show = 1) {
    const { gl } = this;
    const { p: prog, u } = this.one;
    const joints = pose(rest, p, this.bones);
    const back = this.art[`dietro${who}`];
    if (!this.vao || !back || show < 0.02) return joints;
    gl.useProgram(prog);
    room(u);
    gl.uniformMatrix4fv(u("uM"), false, world);
    gl.uniform4fv(u("uOssa[0]"), this.bones);
    gl.uniform3fv(u("uFaro"), light);
    gl.uniform3fv(u("uPelle"), body.skin);
    gl.uniform3fv(u("uCapelli"), body.hair);
    gl.uniform3fv(u("uScarpa"), body.shoe[0]);
    gl.uniform3fv(u("uSuola"), body.shoe[1]);
    gl.uniform1i(u("uBianca"), body.away ? 1 : 0);
    gl.uniform1f(u("uVedo"), show);
    [back, this.art[`davanti${who}`] ?? back].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE4 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(u(i ? "tDavanti" : "tDietro"), 4 + i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
    return joints;
  }

  /** otto numeri a testa: dove siede (3), un numero a caso, colore della maglia (3), da che parte guarda */
  seat(data: Float32Array) {
    const { gl } = this;
    this.seats = data.length / 8;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.crowdBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  }
  crowd(room: (u: (n: string) => WebGLUniformLocation | null) => void, light: V3, clock: number, cheer: number) {
    if (!this.seats || !this.crowdVao) return;
    const { gl } = this;
    const { p, u } = this.many;
    gl.useProgram(p);
    room(u);
    gl.uniform3fv(u("uFaro"), light);
    gl.uniform1f(u("uOra"), clock);
    gl.uniform1f(u("uFesta"), cheer);
    gl.bindVertexArray(this.crowdVao);
    gl.drawElementsInstanced(gl.TRIANGLES, this.crowdCount, gl.UNSIGNED_SHORT, 0, this.seats);
    gl.bindVertexArray(null);
  }
}
