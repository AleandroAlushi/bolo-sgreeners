/**
 * Come si colorano le superfici dei cinque campetti. Un programma solo: uLuogo dice dove siamo, uKind che
 * cosa si sta disegnando. Le righe del campo sono calcolate, non disegnate: restano nitide da ogni distanza.
 */
import { BALL_GLSL } from "@/components/scene/gl";
import { GYM } from "./sim";

export const PLACE_INDEX = { cortile: 0, palestra: 1, itaca: 2, tetti: 3, ponte: 4 } as const;
export const KIND = { floor: 0, wall: 1, roof: 2, print: 3, ball: 4, glass: 5, metal: 6, vinyl: 7, sky: 8, cloth: 9, wood: 10, fur: 11, lamp: 12, facade: 13, stone: 14 } as const;

export const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uVP,uW; out vec3 vW,vN,vO,vL; out vec2 vT;
void main(){ vec4 w=uW*vec4(aP,1.); vW=w.xyz; vN=mat3(uW)*aN; vO=aN; vL=aP; vT=aT; gl_Position=uVP*w; }`;

/** quello che tutti sanno del posto: luci, pellicola, cielo, e cosa si vede guardando in una direzione */
export const ROOM = `
uniform vec3 uEye; uniform float uFuoco,uLuci; uniform int uLuogo; uniform sampler2D tMuro,tFin,tFoto;
const vec3 L=vec3(-.36,.85,.385);
const float MZ=${GYM.back.toFixed(1)}, LX=${GYM.side.toFixed(1)}, FZ=${GYM.front.toFixed(1)}, TY=${GYM.top.toFixed(1)};
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 pellicola(vec3 c){ c*=.66; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float nubi(vec2 p){ float a=0.,w=.5; for(int i=0;i<5;i++){ a+=w*rum(p); p=p*2.03+vec2(7.1,3.7); w*=.5; } return a; }
// colore della luce: bianca in palestra, piena a Itaca, dorata al tramonto
vec3 sole(){ vec3 c=uLuogo==1?vec3(1.,.93,.82):uLuogo==0?vec3(1.,.95,.88):uLuogo==2?vec3(1.12,1.04,.9):vec3(1.12,.8,.52); return mix(c,vec3(1.,.72,.42),uFuoco*.4); }
vec3 ombraCielo(){ return uLuogo==1?vec3(1.):uLuogo==0?vec3(.86,.95,1.08):uLuogo==2?vec3(.9,1.02,1.2):vec3(.98,.8,.84); }
// plafoniere: due file, una ogni quattro metri e mezzo
float lampada(vec2 p,float m){ float z=mod(p.y+1.2,4.5)-2.25, x=abs(p.x)-3.4; return smoothstep(m,-m,abs(x)-.95)*smoothstep(m,-m,abs(z)-.2); }
float sulMuro(float y,float lato){ return mix(.5,1.12,smoothstep(TY,3.6,y))*mix(.62,1.,smoothstep(0.,1.5,y))*mix(.72,1.,smoothstep(0.,1.4,lato)); }
vec3 foto(vec3 d){ // Bologna al tramonto, larga quanto serve: ai lati si specchia
  float a=atan(d.x,-d.z)/.98+.5, e=atan(d.y,length(d.xz))-.155; float u=abs(mod(a+1.,2.)-1.);
  float v=.36-e/.75; vec3 c=lin(textureGrad(tFoto,vec2(u,clamp(v,.015,.985)),vec2(.0007,0.),vec2(0.,.0007)).rgb);
  // sopra la foto il cielo continua, sempre più viola
  vec3 alto=mix(vec3(.62,.3,.12),vec3(.1,.07,.15),smoothstep(.3,1.1,e)); return mix(c,alto+vec3(.12,.05,.02)*nubi(d.xz/max(d.y,.1)*1.3),smoothstep(.12,.36,e)); }
vec3 cielo(vec3 d){
  if(uLuogo==0){ float e=max(d.y,0.); vec3 c=mix(vec3(.72,.76,.78),vec3(.26,.42,.66),smoothstep(0.,.7,e)); float n=nubi(d.xz/max(d.y+.12,.1)*1.1); return mix(c,vec3(.86,.85,.83)*(.75+.3*n),smoothstep(.42,.72,n)*.8); }
  if(uLuogo==2){
    vec3 s=normalize(vec3(.45,.5,-.74)); 
    if(d.y>0.){ vec3 c=mix(vec3(.6,.76,.88),vec3(.09,.27,.62),smoothstep(0.,.75,d.y)); float n=nubi(vec2(atan(d.x,-d.z)*3.1,d.y*9.)+3.); c=mix(c,vec3(.95,.95,.94),smoothstep(.52,.8,n)*.75*smoothstep(.5,.08,d.y)*smoothstep(.01,.06,d.y));
      // isole all'orizzonte, velate dall'aria
      float a=atan(d.x,-d.z); float m=.035*rum(vec2(a*4.+2.,1.))+.018*rum(vec2(a*13.,4.))+.05*exp(-pow((a+.42)*3.2,2.))+.034*exp(-pow((a-.55)*4.,2.))-.022; float k=smoothstep(m+.0022,m-.0022,d.y); c=mix(c,mix(vec3(.3,.42,.52),vec3(.2,.27,.26),smoothstep(0.,.06,d.y)*.6+.2*rum(vec2(a*60.,d.y*160.))),k*.86);
      return c+vec3(1.,.9,.7)*pow(max(dot(d,s),0.),300.)*2.; }
    float t=9./max(-d.y,.004); vec2 p=vec2(d.x,d.z)*t; float lon=smoothstep(900.,30.,t); vec2 g=vec2(rum(p*.22)-.5+.6*(rum(p*.7+3.)-.5),rum(p*.22+9.)-.5+.6*(rum(p*.7+5.)-.5));
    vec3 n=normalize(vec3(g.x*.34*lon,1.,g.y*.5*lon)); vec3 r=reflect(d,n); float f=.03+.8*pow(1.-max(dot(-d,n),0.),5.); vec3 mare=mix(vec3(.012,.1,.17),vec3(.03,.25,.28),smoothstep(60.,14.,t)); 
    vec3 c=mix(mare,mix(vec3(.6,.76,.88),vec3(.12,.32,.66),clamp(r.y*1.4,0.,1.)),f); c+=vec3(1.,.9,.7)*pow(max(dot(r,s),0.),130.)*1.6*lon; return mix(vec3(.55,.72,.84),c,smoothstep(1400.,120.,t)*.9+.1); }
  return foto(d)*(uLuogo==4?.8:1.);
}
vec3 vetrata(vec2 q){ return lin(texture(tFin,vec2(q.x/5.4,(q.y-4.75)/1.52)).rgb); }
/** la stanza sfocata (o il cielo), per i riflessi */
vec3 stanza(vec3 p,vec3 r){
  if(uLuogo!=1){ vec3 d=normalize(vec3(r.x,abs(r.y)*.8+.12,r.z)); return uLuogo==0?mix(vec3(.6,.64,.68),vec3(.26,.42,.66),d.y):uLuogo==2?mix(vec3(.6,.76,.88),vec3(.1,.28,.62),d.y):mix(vec3(.85,.4,.12),vec3(.14,.09,.17),d.y); }
  float tz=r.z<0.?(MZ-p.z)/r.z:(FZ-p.z)/max(r.z,1e-4), tx=r.x<0.?(-LX-p.x)/min(r.x,-1e-4):(LX-p.x)/max(r.x,1e-4), ty=r.y>0.?(TY-p.y)/max(r.y,1e-4):1e4;
  float t=min(tz,min(tx,ty)); vec3 h=p+r*t;
  if(ty<=t) return vec3(.012,.02,.017)+lampada(h.xz,.35)*sole()*(3.4+uLuci*1.1);
  vec2 q=tz<=t?h.xy:h.zy; vec3 c=vec3(.27,.072,.03)*sulMuro(h.y,2.);
  float f=smoothstep(4.55,4.95,h.y)*smoothstep(6.5,6.1,h.y); return mix(c,vec3(.16,.22,.27),f*.9);
}
float chiaro(){ return (uLuogo==1?.9:uLuogo==2?1.12:uLuogo==0?.92:.82)+uLuci*.09; }`;

export const FS = `${ROOM}
in vec3 vW,vN,vO,vL; in vec2 vT; out vec4 o;
uniform int uKind; uniform vec3 uColor,uColor2; uniform float uGloss,uA; uniform sampler2D tTex;
uniform vec4 uOmbre[8]; uniform vec4 uBrace; uniform mat3 uBall;
${BALL_GLSL}
float riga(float d,float w){ float a=max(fwidth(d),1e-4); return clamp((w-abs(d))/a+.5,0.,1.)*min(1.,2.*w/a); }
float righe(vec2 p,float w){ float k=0.;
  k=max(k,riga(p.y+1.575,w)*step(abs(p.x),7.5)); k=max(k,riga(abs(p.x)-7.5,w)*step(-1.6,p.y));
  k=max(k,riga(p.y-12.425,w)*step(abs(p.x),7.5)); k=max(k,riga(length(p-vec2(0.,12.425))-1.8,w));
  k=max(k,riga(abs(p.x)-2.45,w)*step(-1.575,p.y)*step(p.y,4.25)); k=max(k,riga(p.y-4.225,w)*step(abs(p.x),2.47));
  k=max(k,riga(length(p-vec2(0.,4.225))-1.8,w)*step(4.225,p.y));
  k=max(k,p.y>1.415?riga(length(p)-6.75,w):riga(abs(p.x)-6.6,w)*step(-1.575,p.y));
  return max(k,riga(length(p)-1.25,w)*step(0.,p.y)); }
// crepe dell'asfalto: il confine fra due macchie
float crepe(vec2 p){ p+=vec2(rum(p*2.1),rum(p*2.1+5.))*.35; vec2 i=floor(p); float a=9.,b=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 g=i+vec2(x,y); float d=length(g+vec2(h2(g),h2(g+3.))-p); if(d<a){ b=a; a=d; } else b=min(b,d); } return b-a; }
void main(){
  vec3 v=normalize(uEye-vW), n=normalize(vN), c; float a=1.;
  if(uKind==0){
    vec2 p=vW.xz; vec3 b; float lucido=0., k, area=step(abs(p.x),2.45)*step(p.y,4.225)*step(-1.575,p.y);
    float far=length(uEye-vW); float fine=smoothstep(14.,3.,far); vec3 riga1=vec3(.86,.84,.76);
    if(uLuogo==1){ b=lin(texture(tTex,p/3.1).rgb)*.95; b*=.86+.22*rum(p*.35); b=mix(b,vec3(.012,.055,.036),area*.72);
      // le righe degli altri sport, come in palestra
      b=mix(b,vec3(.02,.09,.42),.6*max(riga(abs(p.x)-4.5,.024)*step(.2,p.y),max(riga(p.y-3.,.024),riga(p.y-9.,.024))*step(abs(p.x),4.5))); k=righe(p,.026)*.94; lucido=1.; }
    else if(uLuogo==0){ // asfalto vecchio: ghiaia, toppe più scure, crepe, vernice mangiata
      float g=h2(floor(p*150.)), m=nubi(p*.7); b=vec3(.085,.087,.09)*(.72+.6*m); b*=1.+(g-.5)*.7*fine; b+=vec3(.12)*step(.965,g)*fine;
      vec2 t=p-vec2(2.6,5.1); b*=1.-.4*smoothstep(.04,-.02,max(abs(t.x+.3*rum(p*3.))-1.5,abs(t.y)-1.1)); float cr=crepe(p*.42); b*=1.-.75*smoothstep(.03,.0,cr)*smoothstep(.45,.6,rum(p*.3+4.));
      b=mix(b,vec3(.05,.16,.11),area*.5*smoothstep(.28,.55,nubi(p*1.7+2.))); k=righe(p,.033)*smoothstep(.3,.52,nubi(p*3.1))*.86; }
    else if(uLuogo==2){ // terra battuta chiara, con i sassolini e le righe di calce
      float m=nubi(p*.8), g=rum(p*26.); b=mix(vec3(.5,.27,.13),vec3(.66,.42,.24),m); b*=.86+.24*g*fine+.12*rum(p*7.); vec2 si=floor(p*17.), sf=fract(p*17.)-.5; float s=h2(si); b=mix(b,mix(vec3(.72,.66,.56),vec3(.4,.33,.26),h2(si+5.)),smoothstep(.3*h2(si+2.)+.08,.02,length(sf+vec2(h2(si+7.)-.5,h2(si+8.)-.5)*.5))*step(.955,s)*fine); b*=mix(1.,.82,area);
      k=righe(p,.036)*smoothstep(.16,.42,nubi(p*5.))*.92; riga1=vec3(.95,.93,.88); b=mix(b,vec3(.33,.33,.16)*(.7+.6*rum(p*18.)),smoothstep(7.9,8.6,abs(p.x)+rum(p*1.6)*.9)); }
    else if(uLuogo==3){ // terrazza di cotto
      vec2 q=p/.42, i=floor(q), f=abs(fract(q)-.5); float fuga=smoothstep(.485-min(.2,fwidth(q.x)),.5,max(f.x,f.y)); float t=h2(i); b=mix(vec3(.3,.105,.05),vec3(.46,.19,.09),t)*(.8+.35*rum(p*9.)); b=mix(b,vec3(.2,.17,.15),fuga*.75); b*=.8+.35*nubi(p*.6);
      b=mix(b,vec3(.03,.1,.07),area*.62); k=righe(p,.03)*.88; lucido=.22; }
    else { // le assi del ponte, verniciate dal verde all'arancio come nella pagina delle stagioni
      float z=p.y/.62, i=floor(z); vec2 q=vec2(p.x*.42+h2(vec2(i,1.))*7.,fract(z)*.32+h2(vec2(i,2.))); vec3 l=lin(texture(tTex,q.yx).rgb); float u=clamp((p.y+2.)/17.,0.,1.);
      vec3 t=u<.42?mix(vec3(.62,.115,.02),vec3(.6,.24,.02),u/.42):mix(vec3(.6,.24,.02),vec3(.035,.2,.04),smoothstep(.42,.8,u)); float ver=smoothstep(.2,.42,texture(tTex,q.yx*1.7+.3).g*.7+.25*rum(p*3.)); b=mix(l*.8,t*(.42+1.1*dot(l,vec3(.6))),ver*.86);
      float f=min(fract(z),1.-fract(z)); b*=mix(.16,1.,smoothstep(.0,.05+fwidth(z),f)); b*=.82+.3*h2(vec2(i,5.)); b=mix(b,b*vec3(.3,.42,.36),area*.6); k=righe(p,.03)*.9; lucido=.32; }
    b=mix(b,riga1*(.86+.14*rum(p*14.)),k);
    float luce; vec3 col;
    if(uLuogo==1){ luce=(.72+.06*uLuci)+(.28+.05*uLuci)*lampada(p*vec2(.62,1.)+vec2(p.x>0.?1.3:-1.3,0.),2.2); luce*=mix(.5,1.,smoothstep(0.,1.6,p.y-MZ))*mix(.6,1.,smoothstep(0.,1.6,LX-abs(p.x))); col=vec3(1.75,1.62,1.42)*mix(vec3(1.),sole(),.5); }
    else { luce=chiaro()*(uLuogo>2?mix(.78,1.12,exp(-dot(p,p)*.012)+uLuci*.1):1.); col=vec3(1.75,1.66,1.5)*sole(); if(uLuogo==0) luce*=mix(.66,1.,smoothstep(-.3,.5,p.x*.32+p.y*.2+.4+.2*nubi(p*.3))); luce*=mix(.62,1.,smoothstep(0.,.9,p.y-MZ)); }
    for(int i=0;i<8;i++){ vec4 s=uOmbre[i]; vec2 d=p-s.xy; luce*=1.-s.w*exp(-dot(d,d)/(s.z*s.z)); }
    c=b*luce*col;
    // il pavimento lucido riflette quello che ha attorno, un po' mosso
    if(lucido>0.){ vec3 m=normalize(vec3((rum(p*2.3)-.5)*.03,1.,(rum(p*2.3+7.)-.5)*.05)); vec3 r=reflect(-v,m); r.y=max(r.y,.002);
      float f=.035+.5*pow(1.-max(dot(v,m),0.),4.5); c+=stanza(vW,r)*f*(1.-.35*k)*lucido; }
    vec2 g=p-uBrace.xz; c+=vec3(1.5,.42,.06)*uBrace.w*exp(-dot(g,g)*1.4)*b*3.;
  } else if(uKind==1){ // muro di mattoni
    bool fronte=abs(n.z)>.5; vec2 q=fronte?vW.xy:vec2(vW.z,vW.y); float lato=fronte?LX-abs(vW.x):min(vW.z-MZ,FZ-vW.z);
    vec3 b=lin(texture(tMuro,vec2(q.x,-q.y)/2.7).rgb); b=mix(b,vec3(dot(b,vec3(.4))),.1)*vec3(.86,.74,.72); float luce; vec3 col=vec3(1.95,1.78,1.55);
    if(uLuogo==1){ float z=smoothstep(.004,-.004,q.y-.16); b=mix(b,vec3(.012,.05,.036),z); luce=sulMuro(q.y,lato)*(.86+.2*rum(q*.4))*(.96+.05*uLuci); col*=mix(vec3(1.),sole(),.5); }
    else { b=mix(b,vec3(.2,.19,.17),.35*smoothstep(.45,.75,nubi(q*.9))+.3*smoothstep(.5,0.,q.y)); luce=chiaro()*mix(.55,1.,smoothstep(0.,.8,q.y))*(.8+.3*rum(q*.5)); col*=sole()*(uLuogo>2?.78:.8); }
    if(fronte&&vW.z<0.){ vec2 d=abs(vW.xy-vec2(.55,2.75))-vec2(.8,.42); luce*=1.-.42*smoothstep(.55,-.35,max(d.x,d.y)); }
    c=b*luce*col;
    if(uLuogo==1){ float fy=(q.y-4.75)/1.52; if(fy>-.05&&fy<1.05){ if(fy>0.&&fy<1.) c=vetrata(q)*vec3(1.05,1.1,1.12)*1.25; else c*=.45; } else if(fy<=-.05&&fy>-.2) c*=.55+.45*smoothstep(-.05,-.2,fy); }
  } else if(uKind==2){ // soffitto: lamiera scura, travi e plafoniere
    float trave=smoothstep(.16,.13,abs(mod(vW.z+3.,4.5)-2.25-1.9)); c=vec3(.016,.026,.022)*(1.+.35*sin(vW.x*21.))+trave*vec3(.02,.028,.026);
    float s=lampada(vW.xz,.03), alone=lampada(vW.xz,1.1); c+=alone*sole()*(.13+.05*uLuci)+s*sole()*5.;
  } else if(uKind==3){ // disegni con trasparenza (ringhiera, logo)
    vec4 t=texture(tTex,vT); if(t.a<.05) discard; c=lin(t.rgb/max(t.a,.01))*uColor*1.15; a=t.a*uA;
  } else if(uKind==4){ // pallone
    vec3 q=transpose(uBall)*normalize(vO), m; vec3 b=cuoio(q,.75,m); float pelle=smoothstep(.02,.034,cucitura(q)); b=mix(uColor2,uColor*(b.r/.62),pelle); n=normalize(uBall*m); vec3 h=normalize(L+v);
    float d=max(dot(n,L),0.); vec3 su=mix(vec3(.1,.13,.09),vec3(.46,.42,.37),n.y*.5+.5)*ombraCielo();
    c=(b*(d*vec3(2.5,2.25,1.9)*sole()+su)+sole()*(.17*pow(max(dot(n,h),0.),18.)+.08*pow(max(dot(n,h),0.),70.)))*chiaro()*1.08;
    c*=mix(.62,1.,smoothstep(-1.,.2,n.y)); c+=uFuoco*uGloss*vec3(1.1,.3,.03)*(.25+pow(1.-max(dot(n,v),0.),2.)*1.6); a=uA;
  } else if(uKind==5){ // vetro del tabellone
    vec3 r=reflect(-v,n); float f=.05+.6*pow(1.-abs(dot(n,v)),4.); float s=smoothstep(.12,0.,abs(fract((vW.x+vW.y*.7)*.55)-.42)-.06);
    c=stanza(vW,r)*f*2.+vec3(.5,.56,.55)*(.05+.07*s); a=.13+.1*s+f*.4; c/=max(a,.01);
  } else if(uKind==8){ c=cielo(-v)/.66*(uLuogo==2?.9:.8);
  } else if(uKind==9){ // panni stesi e bandierine: stoffa con le pieghe
    float g=sin(vT.x*17.+sin(vT.y*5.)*1.3)*.5+.5; c=uColor*(.42+.75*g)*chiaro()*1.25*sole(); c*=.8+.2*smoothstep(0.,.25,vT.y);
  } else if(uKind==12){ c=mix(uColor,sole(),.35)*uGloss;
  } else if(uKind==13){ // facciate del cortile: intonaco vecchio e persiane verdi
    bool fronte=abs(n.z)>.5; vec2 q=fronte?vW.xy+vec2(1.3,0.):vec2(vW.z,vW.y); float casa=floor((q.x+40.)/9.5); vec3 b=mix(vec3(.62,.29,.13),vec3(.74,.47,.2),h2(vec2(casa,fronte?1.:2.))); b=mix(b,vec3(.5,.18,.11),step(.66,h2(vec2(casa,7.)))*.8);
    float m=nubi(q*.8); b*=.72+.5*m; b=mix(b,vec3(.42,.36,.29),smoothstep(.58,.72,nubi(q*1.7+8.))*.6); b*=1.-.35*smoothstep(.45,.9,rum(vec2(q.x*2.6,q.y*.2)))*smoothstep(3.,11.,q.y);
    vec2 w=vec2(mod(q.x+40.,3.1)-1.55,mod(q.y-1.1,3.3)-1.75); vec2 cella=vec2(floor((q.x+40.)/3.1),floor((q.y-1.1)/3.3)); float aperta=step(.45,h2(cella+3.)); float lar=aperta>.5?1.02:.5; float e=max(abs(w.x)-lar,abs(w.y)-.82);
    float cor=smoothstep(.13,.11,max(abs(w.x)-.5,abs(w.y)-.82))*step(aperta>.5?0.:9.,1.); b=mix(b,vec3(.55,.47,.36),cor*.8);
    if(e<0.&&q.y>1.1){ bool vano=aperta>.5&&abs(w.x)<.48; if(vano){ vec2 t=vec2(w.x/.48,w.y/.82); b=mix(vec3(.02,.025,.03),vec3(.12,.15,.18),.5+.5*rum(q*1.4+cella)); float te=smoothstep(.07,.04,min(abs(t.x),abs(t.y-.2))); b=mix(b,vec3(.5,.44,.34),te); b=mix(b,vec3(.55,.52,.46),smoothstep(.1,0.,abs(abs(t.x)-.62)-.3)*step(.4,h2(cella+9.))*.55); }
      else { float st=sin(w.y*62.); vec3 pe=mix(vec3(.02,.12,.07),vec3(.03,.1,.13),step(.7,h2(vec2(casa,4.)))); b=pe*(.7+.5*smoothstep(-.4,.5,st)*step(abs(abs(abs(w.x)-(aperta>.5?.76:.25))-.0),.19)); } }
    b*=1.-.4*smoothstep(.16,0.,e)*step(0.,e)*smoothstep(-.3,.3,-w.y); c=b*chiaro()*1.3*sole()*mix(.55,1.,smoothstep(0.,5.,q.y))*(fronte?1.:.72);
  } else if(uKind==14){ // muretto a secco di Itaca
    vec2 q=abs(n.z)>.5?vW.xy:abs(n.y)>.5?vW.xz:vec2(vW.z,vW.y); q*=vec2(2.6,4.2); q.x+=.5*floor(q.y)+.4*rum(vec2(floor(q.y),1.)); vec2 i=floor(q),f=fract(q); float t=h2(i); float bo=min(min(f.x,1.-f.x)*.9,min(f.y,1.-f.y)); bo+=.1*(rum(q*3.)-.5);
    vec3 b=mix(vec3(.5,.45,.37),vec3(.72,.67,.57),t)*(.72+.45*rum(q*5.)); b*=smoothstep(-.02,.16,bo)*.8+.2; float d=max(dot(n,L),0.); c=b*(d*1.1+.75)*sole()*ombraCielo();
  } else { // metallo verniciato, vinile, legno, pelliccia
    vec3 b=uColor; float sp=.35; if(!gl_FrontFacing) n=-n;
    if(uKind==7){ float g=rum(vec2(vO.x*3.+vW.x*5.,vW.y*7.)*2.2)-.5; n=normalize(n+vec3(g*.22,g*.3,0.)); float cuc=smoothstep(.012,.0,abs(mod(vW.y,.72)-.02)); b*=1.-.65*cuc; sp=.2; }
    else if(uKind==10){ vec2 q=abs(n.y)>.6?vW.xz:vW.xy; vec3 l=lin(texture(tTex,q*vec2(.45,1.1)).rgb); b=mix(l,uColor*(.5+1.1*l.g*2.),uA); sp=.06; }
    else if(uKind==11){ float g=rum(vL.xy*90.)*.6+rum(vec2(atan(vL.z,vL.x)*34.,vL.y*120.))*.6; n=normalize(n+vec3(g-.6,.3*g,0.)*.9); b*=.45+.9*g; sp=.02; }
    vec3 h=normalize(L+v); float d=max(dot(n,L),0.); vec3 r=reflect(-v,n);
    c=(b*(d*vec3(1.75,1.6,1.38)*sole()+mix(vec3(.12,.15,.11),vec3(.5,.47,.42),n.y*.5+.5)*ombraCielo())+sole()*sp*pow(max(dot(n,h),0.),uGloss)+stanza(vW,r)*(sp>.1?.03+.25*pow(1.-max(dot(n,v),0.),4.):0.))*chiaro()*1.08;
  }
  o=vec4(pellicola(c)*a,a);
}`;

export const NET_VS = `layout(location=0) in vec4 aP; uniform mat4 uVP; out float vS; out vec3 vW; void main(){ vS=aP.w; vW=aP.xyz; gl_Position=uVP*vec4(aP.xyz,1.); }`;
export const NET_FS = `${ROOM}
in float vS; in vec3 vW; uniform int uRete; out vec4 o; void main(){ float t=sqrt(max(0.,1.-vS*vS)); float g=.88+.12*sin((vW.y*3.+vW.x+vW.z)*240.); vec3 b=uRete==0?vec3(.5,.46,.38):vec3(.8,.77,.7);
  if(uRete==3){ float u=(3.05-vW.y)/.45; b=u<.34?vec3(.06,.42,.07):u<.67?vec3(.85,.68,.08):vec3(.88,.26,.03); }
  vec3 c=b*(.42+.95*t)*g*mix(vec3(1.),sole(),.6)*chiaro()*1.08; c*=mix(.72,1.,smoothstep(-.25,.2,vW.z)); o=vec4(pellicola(c),1.); }`;

export const FIRE_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec2 aA; uniform mat4 uVP; uniform float uH; out vec2 vA;
void main(){ vA=aA; gl_Position=uVP*vec4(aP.xyz,1.); gl_PointSize=min(240.,aP.w*uH/gl_Position.w); }`;
/** lingue di fuoco: macchie mosse dal rumore, dal bianco-giallo al rosso, poi fumo. Seme negativo = alone di un faro */
export const FIRE_FS = `in vec2 vA; out vec4 o;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float rum(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 q=gl_PointCoord*2.-1.; if(vA.y<0.){ float r=length(q); float g=pow(max(0.,1.-r),2.6)*.5+exp(-r*r*60.)*.6; o=vec4(vec3(1.,.9,.72)*g*vA.x,0.); return; }
  float s=vA.y*37.; q+=(vec2(rum(q*2.2+s),rum(q*2.2+s+9.))-.5)*(.5+vA.x*.9);
  float r=length(q), d=smoothstep(1.,.05,r)*(.55+.45*rum(q*3.+s*2.)), u=vA.x; d*=(1.-u)*smoothstep(0.,.08,u+.03);
  vec3 c=mix(vec3(1.,.86,.45),vec3(1.,.42,.06),smoothstep(0.,.4,u)); c=mix(c,vec3(.55,.08,.02),smoothstep(.4,.9,u)); o=vec4(c*d,d*.25*smoothstep(.3,1.,u)); }`;

/** Il pubblico: tanti manichini in maglietta, disegnati in un colpo solo. aT.x dice che pezzo è, le braccia si alzano. */
export const CROWD_VS = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in vec4 aDove; layout(location=4) in vec4 aCome;
uniform mat4 uVP; uniform float uOra,uFesta; out vec3 vN,vC; out float vY;
void main(){ vec3 p=aP,n=aN; float f=aDove.w, su=clamp(uFesta*1.6-f*.6,0.,1.);
  if(aT.x>1.5){ // braccia: dal grembo a sopra la testa
    vec2 s=vec2(aT.y,1.02); float g=-su*(2.35+.25*sin(uOra*9.+f*40.)); float co=cos(g),si=sin(g); p.yz=mat2(co,si,-si,co)*(p.yz-vec2(s.y,0.))+vec2(s.y,0.); n.yz=mat2(co,si,-si,co)*n.yz; p.x+=su*sign(p.x)*.06*max(0.,p.y-1.); }
  float salto=su*abs(sin(uOra*7.5+f*21.))*.17+.008*sin(uOra*1.7+f*30.); float dondola=.03*sin(uOra*(1.1+f)+f*50.); p.x+=dondola*max(0.,p.y-.5);
  float c=cos(aCome.w),s=sin(aCome.w); p.xz=mat2(c,-s,s,c)*p.xz; n.xz=mat2(c,-s,s,c)*n.xz;
  vec3 w=p*(.94+.1*f)+aDove.xyz+vec3(0.,salto,0.); vN=n; vY=aP.y; vC=aT.x<.5?mix(vec3(.74,.5,.27),vec3(.6,.36,.17),f):aT.x<1.5?aCome.xyz:mix(vec3(.74,.5,.27),vec3(.6,.36,.17),f); gl_Position=uVP*vec4(w,1.); }`;
export const CROWD_FS = `${ROOM}
in vec3 vN,vC; in float vY; out vec4 o; void main(){ vec3 n=normalize(vN); float d=max(dot(n,L),0.); vec3 c=vC*(d*vec3(1.7,1.55,1.35)*sole()+mix(vec3(.14,.14,.12),vec3(.5,.47,.42),n.y*.5+.5)*ombraCielo())*chiaro(); c*=mix(.45,1.,smoothstep(.3,.95,vY)); c+=.12*pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),24.); o=vec4(pellicola(c),1.); }`;
