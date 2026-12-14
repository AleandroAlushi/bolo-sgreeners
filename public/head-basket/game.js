"use strict";
/* Sgreeners Head Basket — gioco originale di Filippo Bertuzzi, sistemato per il sito. */
const IMG={
  "andrea-maccaferri": "teste/andrea-maccaferri.webp",
  "davide-nanni": "teste/davide-nanni.webp",
  "federico-hrvatin": "teste/federico-hrvatin.webp",
  "filippo-bertuzzi": "teste/filippo-bertuzzi.webp",
  "filippo-corriere": "teste/filippo-corriere.webp",
  "francesco-carini": "teste/francesco-carini.webp",
  "francesco-giordani": "teste/francesco-giordani.webp",
  "gianmarco-tomba": "teste/gianmarco-tomba.webp",
  "luca-biolchini": "teste/luca-biolchini.webp",
  "marcello-lagna": "teste/marcello-lagna.webp",
  "matteo-mazzanti": "teste/matteo-mazzanti.webp",
  "samuele-morando": "teste/samuele-morando.webp",
  "simone-trisolini": "teste/simone-trisolini.webp",
  "simone-venturi": "teste/simone-venturi.webp",
  "tommaso-biscarini": "teste/tommaso-biscarini.webp",
  "tommaso-pedretti": "teste/tommaso-pedretti.webp",
  "francesco-cassanelli": "teste/francesco-cassanelli.webp",
  "cesare-betti": "teste/cesare-betti.webp",
  "pietro-venturi": "teste/pietro-venturi.webp",
  "aleandro-alushi": "teste/aleandro-alushi.webp",
  "francesco-cassanelli-evil": "teste/francesco-cassanelli-evil.webp",
  "cesare-betti-evil": "teste/cesare-betti-evil.webp"
};
/* id, nome, soprannome, numero, ruolo, colore, mossa, descrizione, tipo */
const ROSTER=[
["simone-trisolini","Simone Trisolini","Triso","00","Playmaker","#7cff3a","Miracolo divino","Una luce dal cielo sigilla il tuo canestro.","miracle"],
["matteo-mazzanti","Matteo Mazzanti","Teo","1","Centro","#b58cff","Carica dei gattini","Una banda di gatti corre in campo, travolge l'avversario e gli fa perdere palla.","cats"],
["francesco-carini","Francesco Carini","Caro","2","Ala piccola","#ff5a4d","Masso preistorico","Il prossimo tiro è un macigno: non si stoppa e non sbaglia.","rock"],
["marcello-lagna","Marcello Lagna","Marçelo","3","Ala piccola","#8fd3ff","Asado rovente","La brace sotto i piedi: l'avversario saltella e non riesce a tirare.","burn"],
["andrea-maccaferri","Andrea Maccaferri","Macca","11","Ala piccola","#d98b4a","Stallone impazzito","Galoppa come un matto, travolge e strappa il pallone.","rush"],
["filippo-bertuzzi","Filippo Bertuzzi","Bertuz","13","Ala grande","#7ac74f","Consegna Deliveroo","Si fa consegnare il pallone: non glielo rubi e il tiro va a segno.","carry"],
["simone-venturi","Simone Venturi","Simo","14","Playmaker","#36c5ff","Scheggia surfista","Sale sulla tavola e scatena un'onda che spazza via l'avversario.","surf"],
["luca-biolchini","Luca Biolchini","Biolco","15","Ala piccola","#ffd23a","Anestesia del maratoneta","Si cura da ogni malus, corre di più e addormenta l'avversario.","doctor"],
["gianmarco-tomba","Gianmarco Tomba","Giamma","18","Ala grande","#b7ff3a","Volata in bici","Inforca la bici: velocissimo e investe chi ha davanti.","bike"],
["tommaso-pedretti","Tommaso Pedretti","Pony","20","Centro","#ff6b6b","Esproprio fumoso","Si prende pallone e barra speciale dell'avversario, nel fumo rosso.","seize"],
["samuele-morando","Samuele Morando","Sammy","21","Guardia","#ffcf40","Tripla del pirata","Tira solo da 3. La mossa: tripla perfetta da qualsiasi punto.","triple"],
["davide-nanni","Davide Nanni","Dede","22","Playmaker","#c9b08a","Scalata","Tieni premuto salto per arrampicarti fino al ferro.","climb"],
["tommaso-biscarini","Tommaso Biscarini","King","23","Centro","#ffd700","Editto del King","L'avversario si inchina e il canestro del re si restringe.","edict"],
["filippo-corriere","Filippo Corriere","Speedy","30","Playmaker","#ffef5a","Taser e Iqos","Spara una scarica che paralizza e fa cadere la palla.","taser"],
["federico-hrvatin","Federico Hrvatin","Chicco","32","Ala piccola","#d65cff","Bava di larva","La metà campo avversaria diventa viscida: si scivola e si salta poco.","slime"],
["francesco-giordani","Francesco Giordani","J","9","Personaggio segreto","#4de8ff","Pozione","La testa dell'avversario si rimpicciolisce.","shrink"],
/* staff (teste fatte con data/private/caricature/teste-gioco/staff.py) */
["francesco-cassanelli","Francesco Cassanelli","Cassa","8","Allenatore","#19d35e","Time-out!","Fischia il time-out: l'avversario resta congelato e perde palla.","timeout"],
["cesare-betti","Cesare Betti","Ceso","21","Vice allenatore","#ff9f1a","Il gigante col boombox","Altissimo: per qualche secondo ha la testa enorme e stoppa tutto.","giant"],
["pietro-venturi","Pietro Venturi","Peppo","","Dirigente","#9dff3a","Maui all'attacco","Il barboncino Maui attraversa il campo, travolge l'avversario e porta via la palla.","maui"],
["aleandro-alushi","Aleandro Alushi","Aleandro","69","Statistiche","#36c5ff","Catapulta","Il prossimo tiro parte dalla catapulta: non si stoppa e va dentro.","catapult"],
/* versioni evil: si sbloccano facendo arrabbiare il coach ai tiri liberi della pagina Staff del sito */
["francesco-cassanelli-evil","Cassa evil","Cassa evil","8","Evil","#ff3b3b","Furia del trapianto","Carica a testa bassa e rallenta l'avversario.","fury"],
["cesare-betti-evil","Cesare evil","Ceso evil","21","Evil","#9aa39a","Nube tossica","Una nube di fumo copre la metà campo avversaria: l'altro si muove a fatica.","toxic"]
].map(a=>({id:a[0],name:a[1],nick:a[2],num:a[3],role:a[4],col:a[5],move:a[6],desc:a[7],type:a[8],evil:a[4]==="Evil"}));
const SECRET="francesco-giordani";
const byId=id=>ROSTER.find(p=>p.id===id)||ROSTER[0];
/* velocità, salto, potenza, testa */
const ROLE={"Playmaker":[1.12,1,.95,.95],"Guardia":[1.06,1.02,1.05,.98],"Ala piccola":[1.02,1.09,1,1],"Ala grande":[.98,1,1.1,1.04],"Centro":[.93,.97,1.14,1.09],"Personaggio segreto":[1.08,1.08,1.08,1],
  "Allenatore":[1,1,1.06,1.02],"Vice allenatore":[.95,1.13,1.04,1.06],"Dirigente":[1,1,1.03,1.02],"Statistiche":[1.05,1.04,.98,.98],"Evil":[1.06,1.04,1.08,1.03]};
const pics={};for(const p of ROSTER){const i=new Image();i.src=IMG[p.id]||"";pics[p.id]=i}
/* Maui, il barboncino di Peppo, ritagliato dalla sua caricatura */
pics.maui=new Image();pics.maui.src="teste/maui.webp";

const store={get(k,d){try{return localStorage.getItem("shs_"+k)??d}catch{return d}},set(k,v){try{localStorage.setItem("shs_"+k,v)}catch{}}};
let unlocked=store.get("bsecret","0")==="1";
/* evil: stesso sblocco del sito (localStorage "sg-staff-evil", tiri liberi della pagina Staff) */
const evilUnlocked=()=>{try{return localStorage.getItem("sg-staff-evil")==="1"}catch{return false}};
const isLocked=p=>(p.id===SECRET&&!unlocked)||(p.evil&&!evilUnlocked());

/* ---------- partita online (Supabase Realtime, via WebSocket) ----------
   Chi crea la sfida ("host") fa girare la partita e manda lo stato 20 volte al secondo;
   l'amico ("guest") manda solo i tasti e disegna quello che riceve. */
const NET={role:null,ws:null,topic:"",code:"",me:Math.random().toString(36).slice(2,10),peer:null,pick:null,
  ev:[],remote:{l:false,r:false,j:false,k:0,s:0},last:0,sendT:0,inT:0,lastIn:"",heart:null,joinT:null,waitT:0,target:null};
const online=()=>NET.role!==null;
const isHost=()=>NET.role==="host";
const isGuest=()=>NET.role==="guest";
/* gli effetti (suoni, scritte, scintille) che l'host deve far vedere anche all'amico */
const share=(f,a)=>{if(isHost()&&(state==="play"||state==="goal"))NET.ev.push([f,...a])};

/* ---------- audio ---------- */
let ac=null,muted=false;
function tone(f,d=.08,type="square",vol=.05,slide=0){
  share("t",[f,d,type,vol,slide]);
  if(muted)return;
  try{ac=ac||new AudioContext();if(ac.state==="suspended")ac.resume();
  const o=ac.createOscillator(),gn=ac.createGain(),t=ac.currentTime;
  o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);
  gn.gain.setValueAtTime(vol,t);gn.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(gn).connect(ac.destination);o.start(t);o.stop(t+d)}catch{}
}
const whistle=()=>{tone(2100,.18,"square",.03);setTimeout(()=>tone(2100,.35,"square",.03),220)};

/* ---------- mondo ---------- */
const W=1280,H=640,FLOOR=568,BR=23,STEP=1/120,G=1350,RIM_Y=FLOOR-262,BOARD=34,ARC=430;
const DUNK=130,DUNK_T=.42,BODY=50,SHOT_WIN=.6;
const cv=document.getElementById("c"),g=cv.getContext("2d");
/* la tela si disegna alla risoluzione vera dello schermo (Retina, monitor grandi): K = pixel per unità di gioco */
let K=1,bg=null;
/* spazio libero: senza le zone di notch e Dynamic Island (padding di #stage con le safe area) */
const stage=document.getElementById("stage");
function fit(){const cs=getComputedStyle(stage),aw=stage.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),ah=stage.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
  const s=Math.min((aw||innerWidth)/W,(ah||innerHeight)/H);cv.style.width=W*s+"px";cv.style.height=H*s+"px";
  const k=Math.min(2.5,Math.max(1,s*(window.devicePixelRatio||1)));
  if(Math.abs(k-K)>.01||cv.width!==Math.round(W*k)){K=k;cv.width=Math.round(W*K);cv.height=Math.round(H*K);bg=null}
  /* sui telefoni Audio/Pausa/Schermo intero vanno in alto, sotto il tabellone: in basso coprivano i tasti */
  const hud=document.getElementById("hudbtn");
  if(hud&&document.body.classList.contains("touch"))hud.style.top=Math.round(cv.offsetTop+cv.offsetHeight*.17)+"px"}
/* misure vere dello schermo per il gioco girato con il CSS (100vh sui telefoni conta anche la barra del browser) */
function screenVars(){const r=document.documentElement.style;r.setProperty("--vw",innerWidth+"px");r.setProperty("--vh",innerHeight+"px")}
addEventListener("resize",()=>{screenVars();fit()});screenVars();fit();
/* da che lato sta la Dynamic Island (iPhone in orizzontale): 90 = telefono girato a sinistra, isola a sinistra */
function islandSide(){
  const o=typeof window.orientation==="number"?window.orientation:screen.orientation?({90:90,270:-90}[screen.orientation.angle]??0):0;
  document.body.classList.toggle("island-left",o===90);document.body.classList.toggle("island-right",o===-90);
}
islandSide();fit();
/* su iPhone le safe area cambiano un attimo dopo la rotazione */
addEventListener("orientationchange",()=>{islandSide();setTimeout(fit,350)});
/* nel browser dell'iPhone (non dall'app): suggerimento per giocare a tutto schermo */
if(/iPhone|iPod/.test(navigator.userAgent)&&!navigator.standalone&&!matchMedia("(display-mode: standalone)").matches&&!matchMedia("(display-mode: fullscreen)").matches)document.body.classList.add("browser-ios");

let state="menu",mode="cpu",diff=+store.get("diff","1"),P=[],ball,extras=[],parts=[],time=60,golden=false,freeze=0,banner="",bannerT=0,shake=0,cup=null,picks=[],picking=0,cursor=0,lastPair=null,toward=0;

function mkPlayer(def,side,cpu){
  const r=ROLE[def.role];
  return {def,side,cpu,dir:side?-1:1,spd:390*r[0],jmp:800*r[1],pow:r[2],base:64*r[3],
    x:side?W-300:300,y:FLOOR,vx:0,vy:0,kick:0,meter:0,fx:{},score:0,armed:0,think:0,ai:{},noPick:0,dunk:null,hold:0,stepback:0,ramT:0};
}
const headR=p=>p.base*(p.fx.big?1.55:1)*(p.fx.shrink?.62:1);
const headC=p=>({x:p.x,y:p.y-52-headR(p)*.86});
const rimW=side=>P[side]&&P[side].fx.king?64:96;
/* canestro "side": quello difeso dal giocatore side */
const rimBack=side=>side?W-BOARD-12:BOARD+12;
const rimFront=side=>side?rimBack(side)-rimW(side):rimBack(side)+rimW(side);
const hoopX=side=>(rimBack(side)+rimFront(side))/2;
const has=p=>ball.held===p.side;
/* linea da 3, uguale per tutti e due i canestri (il King restringe solo il ferro) */
const hoopX0=side=>side?W-BOARD-12-48:BOARD+12+48;

function resetKickoff(owner=-1){
  P.forEach((p,i)=>{p.x=i?W-360:360;p.y=FLOOR;p.vx=p.vy=0;p.kick=0;p.fx={};p.armed=0;p.noPick=0;p.dunk=null;p.hold=0;p.stepback=0;p.ramT=0;p.ai={};p.think=0});
  ball={x:W/2,y:170,vx:0,vy:-200,a:0,held:owner,shot:null,rock:false,last:-1};
  if(owner>=0)P[owner].hold=0;
  extras=[];freeze=.9;
}
function startMatch(a,b){
  lastPair=[a,b];
  P=[mkPlayer(a,0,false),mkPlayer(b,1,mode!=="duo"&&mode!=="online")];
  time=60;golden=false;parts=[];NET.ev=[];resetKickoff();
  if(isHost())send("start",{to:NET.peer,a:a.id,b:b.id});
  show(null);state="play";whistle();
  say(mode==="cup"?["Ottavi","Quarti","Semifinale","Finale"][cup.round]:"Palla a due!",1.2);
}
const say=(t,d=1.4)=>{banner=t;bannerT=d;share("s",[t,d])};

/* ---------- comandi ---------- */
const keys={},pressed={};
const MAP=[{l:["KeyA"],r:["KeyD"],j:["KeyW"],k:["Space"],s:["KeyS"]},{l:["ArrowLeft"],r:["ArrowRight"],j:["ArrowUp"],k:["Enter","KeyM","NumpadEnter"],s:["ArrowDown"]}];
const touch={};
addEventListener("keydown",e=>{
  if(e.code==="Escape"||e.code==="KeyP"){togglePause();return}
  if(state==="play"&&(e.code.startsWith("Arrow")||e.code==="Space"||e.code==="Enter"))e.preventDefault();
  if(!e.repeat)pressed[e.code]=true;keys[e.code]=true});
addEventListener("keyup",e=>keys[e.code]=false);
addEventListener("blur",()=>{for(const k in keys)keys[k]=false;if(state==="play"&&!online())togglePause()});
if(matchMedia("(pointer:coarse)").matches){document.body.classList.add("touch");fit()}
/* tasti touch: ogni dito vale per il tasto più vicino (anche nello spazio tra due tasti), il dito può
   scivolare da un tasto all'altro (es. da ◀ a ▶) e più dita insieme premono più tasti */
const tbtns=[...document.querySelectorAll("#touch button")],fingers=new Map();
function keyAt(x,y){let best=null,bd=1e9;
  for(const b of tbtns){const r=b.getBoundingClientRect();if(!r.width)continue;
    const d=Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));if(d<bd){bd=d;best=b}}
  return bd<=24?best.dataset.k:null}
function syncTouch(){const held=new Set(fingers.values());
  for(const k of["l","r","j","k","s"]){const on=held.has(k);if(on&&!touch[k])touch["p"+k]=true;touch[k]=on}
  tbtns.forEach(b=>b.classList.toggle("on",held.has(b.dataset.k)))}
const pad=document.getElementById("touch");
pad.addEventListener("pointerdown",e=>{const k=keyAt(e.clientX,e.clientY);if(!k)return;e.preventDefault();
  try{e.target.setPointerCapture(e.pointerId)}catch{}fingers.set(e.pointerId,k);syncTouch()});
pad.addEventListener("pointermove",e=>{if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,keyAt(e.clientX,e.clientY));syncTouch()});
for(const ev of["pointerup","pointercancel","lostpointercapture"])pad.addEventListener(ev,e=>{if(fingers.delete(e.pointerId))syncTouch()});
/* su iPhone: niente zoom col doppio tocco, lente o menu del tocco lungo sui tasti */
pad.addEventListener("touchstart",e=>e.preventDefault(),{passive:false});
/* i tasti di chi gioca su questo dispositivo: in 2 giocatori ognuno ha i suoi, altrimenti valgono tutti */
function localInput(sets,withTouch){
  const down=a=>sets.some(m=>m[a].some(c=>keys[c]))||(withTouch&&touch[a]);
  const hit=a=>sets.some(m=>m[a].some(c=>pressed[c]))||(withTouch&&touch["p"+a]);
  return{l:down("l"),r:down("r"),j:down("j"),k:hit("k"),s:hit("s")};
}
function humanInput(i){
  if(isHost()&&i===1){const R=NET.remote,k=R.k>0,s=R.s>0;if(k)R.k--;if(s)R.s--;return{l:R.l,r:R.r,j:R.j,k,s}}
  return localInput(mode==="duo"?[MAP[i]]:MAP,i===0);
}
function clearPressed(){for(const k in pressed)delete pressed[k];for(const k of["pk","ps","pl","pr","pj"])delete touch[k]}
function cpuInput(p,o,dt){
  const lvl=[{react:.28,speed:.74,steal:.15,jump:.35,special:.25,apex:.2},{react:.15,speed:.9,steal:.3,jump:.65,special:.7,apex:.6},{react:.07,speed:1,steal:.6,jump:.9,special:1,apex:.95}][mode==="cup"?Math.min(2,Math.floor((cup.round+diff)/2)):diff];
  p.think-=dt;
  const mine=hoopX(p.side),theirs=hoopX(1-p.side),dist=Math.abs(theirs-p.x),sammy=p.def.type==="triple";
  if(p.think<=0){
    p.think=lvl.react;
    const a=p.ai={l:false,r:false,j:false,k:false,s:false,spot:p.ai.spot,apex:p.ai.apex};
    const go=x=>{a.l=x<p.x-16;a.r=x>p.x+16};
    if(has(p)){
      if(a.spot===undefined){a.spot=sammy?ARC+30+Math.random()*90:Math.random()<.4?110:200+Math.random()*420;a.apex=Math.random()<lvl.apex}
      const x=theirs-p.dir*a.spot;go(x);
      const there=Math.abs(x-p.x)<45,blocked=Math.abs(o.x-p.x)<125&&(o.x-p.x)*p.dir>0,hurry=p.hold>5.5;
      if(a.spot<=110&&dist<DUNK+60&&!sammy)a.j=true;
      else if(there||hurry||(blocked&&Math.random()<.35)){a.j=true;if(!a.apex)a.k=true}
    }else{
      a.spot=undefined;
      if(ball.held===o.side){
        go(o.x+(mine-o.x)*.25);
        if(Math.abs(o.x-p.x)<120&&Math.random()<lvl.steal)a.k=true;
        if((o.y<FLOOR-25||o.dunk)&&Math.abs(o.x-p.x)<190&&Math.random()<lvl.jump)a.j=true;
      }else{
        const lead=ball.x+ball.vx*(ball.shot?.35:.2);
        go(Math.max(60,Math.min(W-60,lead)));
        if(Math.abs(ball.x-p.x)<110&&ball.y<p.y-170&&Math.random()<lvl.jump)a.j=true;
      }
    }
    a.s=p.meter>=1&&Math.random()<lvl.special*.5&&(["rock","triple","catapult"].includes(p.def.type)?has(p):p.def.type==="miracle"?!!ball.shot||ball.held===o.side:true);
  }
  const a=p.ai,out={...a};a.k=a.s=false;
  /* rilascio in cima al salto, schiacciata quando è vicino al ferro */
  if(has(p)&&p.y<FLOOR-30&&((a.apex&&p.vy>-170)||(!sammy&&dist<DUNK-10)))out.k=true;
  out.slow=lvl.speed;return out;
}

/* ---------- mosse speciali ---------- */
function burst(x,y,col,n=18,sp=320){
  share("b",[Math.round(x),Math.round(y),col,n,sp]);
  for(let i=0;i<n;i++){const a=Math.random()*7,v=Math.random()*sp;parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:.3+Math.random()*.5,c:col,r:2+Math.random()*5})}
}
function smoke(x,y){
  share("k",[Math.round(x),Math.round(y)]);
  for(let i=0;i<30;i++)parts.push({x:x+(Math.random()-.5)*130,y:y-Math.random()*150,vx:(Math.random()-.5)*60,vy:-30-Math.random()*60,t:.8+Math.random(),c:"rgba(225,230,235,.5)",r:10+Math.random()*14});
}
const BAD=["root","slow","lag","slime","burn","high","bow","shrink","smoke","flat","zap"];
function drop(o,vx,vy){
  if(!has(o))return;
  ball.held=-1;ball.vx=vx;ball.vy=vy;ball.shot=null;ball.rock=false;o.noPick=.8;o.dunk=null;
}
function give(p){ball.held=p.side;ball.shot=null;ball.rock=false;p.hold=0;ball.last=p.side;p.ai.spot=undefined}
function special(p){
  const o=P[1-p.side],t=p.def.type;
  p.meter=0;say(p.def.move+"!",1.2);tone(300,.4,"sawtooth",.07,900);
  const h=headC(p);burst(h.x,h.y,p.def.col,34,460);shake=.25;
  const buff=(k,s)=>p.fx[k]=s, debuff=(k,s)=>o.fx[k]=s;
  if(t==="miracle"){buff("shield",4.5);[523,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.5,"sine",.05),i*90))}
  else if(t==="cats"){for(let i=0;i<4;i++)extras.push({kind:"cat",owner:p.side,dir:p.dir,x:(p.dir>0?-40:W+40)-p.dir*i*130,hitP:false,hitB:false});tone(700,.3,"sine",.07,400)}
  else if(t==="burn")debuff("burn",3.8);
  else if(t==="rush")buff("rush",4);
  else if(t==="carry"){o.dunk=null;give(p);buff("carry",4);buff("speed",4);burst(p.x,p.y-60,"#00ccbc",22)}
  else if(t==="surf"){buff("board",3.5);extras.push({kind:"wave",owner:p.side,dir:p.dir,x:p.x,hitP:false,hitB:false});tone(200,.9,"sawtooth",.04,300)}
  else if(t==="doctor"){BAD.forEach(k=>delete p.fx[k]);buff("speed",5);debuff("slow",3.5)}
  else if(t==="bike")buff("bike",5);
  else if(t==="seize"){p.meter=o.meter*.8;o.meter=0;if(has(o)){o.noPick=1;o.dunk=null;give(p)}debuff("high",4);debuff("smoke",4)}
  else if(t==="climb")buff("climb",6);
  else if(t==="edict"){buff("king",6);debuff("root",1.9);debuff("bow",1.9);drop(o,p.dir*-200,-300)}
  else if(t==="taser"){const c=headC(o),sx=p.x+p.dir*60,dx=c.x-sx,dy=c.y+25-h.y,d=Math.hypot(dx,dy)||1;
    extras.push({kind:"bolt",owner:p.side,x:sx,y:h.y,vx:dx/d*1150,vy:dy/d*1150,life:1.2});smoke(p.x,p.y)}
  else if(t==="slime")debuff("slime",5);
  else if(t==="shrink")debuff("shrink",6);
  else if(t==="timeout"){whistle();debuff("root",2);if(has(o)){o.noPick=1;o.dunk=null;give(p)}}
  else if(t==="giant"){buff("big",6);tone(90,.6,"square",.06,60)}
  else if(t==="maui"){extras.push({kind:"cat",maui:true,owner:p.side,dir:p.dir,x:p.dir>0?-60:W+60,hitP:false,hitB:false});tone(900,.2,"square",.05,500)}
  else if(t==="fury"){buff("rush",4.5);debuff("slow",3.5)}
  else if(t==="toxic"){debuff("smoke",4.5);debuff("slow",3.5);smoke(p.x,p.y)}
  else p.armed=7; /* masso, tripla e catapulta: al prossimo tiro */
}
function ram(p,o){
  if(p.ramT>0||Math.abs(p.x-o.x)>105||Math.abs(p.y-o.y)>100)return;
  p.ramT=1;drop(o,p.dir*120,-480);o.vx=p.dir*850;o.vy=-520;o.fx.root=.6;shake=.3;burst(o.x,o.y-70,"#fff",14);tone(80,.25,"sawtooth",.1,-30);
}
function updateExtras(dt){
  for(const e of extras){
    const o=P[1-e.owner];
    if(e.kind==="bolt"){e.x+=e.vx*dt;e.y+=e.vy*dt;e.life-=dt;
      const c=headC(o);
      if(Math.hypot(e.x-c.x,e.y-c.y-20)<headR(o)+12){drop(o,-o.dir*150,-350);o.fx.root=2.1;o.fx.zap=2.1;e.life=0;shake=.35;tone(1700,.5,"sawtooth",.05,-900)}
      continue;
    }
    e.x+=e.dir*(e.kind==="cat"?620:780)*dt;
    const tall=e.kind==="wave";
    if(!e.hitP&&Math.abs(e.x-o.x)<50&&o.y>FLOOR-(tall?150:55)){e.hitP=true;drop(o,-e.dir*180,-450);
      o.vx=e.dir*(tall?800:260);o.vy=tall?-480:-430;o.fx.root=tall?.8:.55;tone(tall?150:900,.15,"triangle",.08)}
    if(!e.hitB&&ball.held<0&&!ball.shot&&Math.abs(e.x-ball.x)<55&&ball.y>FLOOR-(tall?230:100)){e.hitB=true;ball.vx=e.dir*420;ball.vy=-500}
  }
  extras=extras.filter(e=>e.kind==="bolt"?e.life>0:(e.dir>0?e.x<W+80:e.x>-80));
}

/* ---------- tiro, schiacciata, palla rubata ---------- */
function shootBall(p){
  const o=P[1-p.side],side=1-p.side,type=p.def.type;
  const rock=p.armed>0&&(type==="rock"||type==="catapult"),pirate=p.armed>0&&type==="triple";
  const x=p.x+p.dir*24,y=p.y-168,dist=Math.abs(hoopX(side)-p.x),three=Math.abs(hoopX0(side)-p.x)>ARC;
  const apex=p.y<FLOOR-45&&Math.abs(p.vy)<260;
  /* difesa: un avversario vicino e davanti disturba molto, se salta ancora di più */
  const near=Math.abs(o.x-p.x)<140&&Math.abs(o.y-p.y)<160&&!o.fx.root,front=(o.x-p.x)*p.dir>-10;
  const contest=!near?1:!front?1.4:o.y<FLOOR-40?3:2.1;
  const skill={"Playmaker":.85,"Guardia":.8,"Ala piccola":.95,"Ala grande":1.05,"Centro":1.15}[p.def.role]||.9;
  let err=(12+dist*.17)*skill*contest*(apex?.6:1)*(type==="triple"?.75:1)*(p.fx.high?1.8:1);
  if(rock||pirate||p.fx.carry)err=0;
  const tx=hoopX(side)+(Math.random()*2-1)*err,T=.72+dist/1500;
  ball.held=-1;ball.x=x;ball.y=y;ball.vx=(tx-x)/T;ball.vy=(RIM_Y-y-.5*G*T*T)/T;
  ball.shot={side:p.side,pts:pirate||three?3:2,t:0,hard:rock||pirate};
  ball.rock=rock;ball.last=p.side;p.noPick=.55;p.kick=.28;p.armed=0;delete p.fx.carry;
  if(apex&&err>0&&contest<2)say("Rilascio perfetto!",.7);
  else if(contest>=2&&err>0)say("Tiro contestato",.6);
  tone(420,.12,"sine",.05,200);
}
function action(p){
  const o=P[1-p.side];
  if(has(p)){
    const side=1-p.side,dist=Math.abs(hoopX(side)-p.x),sammy=p.def.type==="triple";
    if(sammy&&Math.abs(hoopX0(side)-p.x)<ARC&&!(p.armed>0)){p.stepback=.9;return}
    if(!sammy&&p.y<FLOOR-30&&dist<DUNK){p.dunk={t:0,x:p.x,y:p.y};delete p.fx.carry;return}
    shootBall(p);
  }else{
    p.kick=.28;tone(90,.05,"square",.04);
    /* palla rubata: si prende con la mano, meglio quando l'avversario palleggia basso e lo hai davanti */
    if(has(o)&&!o.dunk&&!o.fx.carry&&p.noPick<=0){
      const hx=p.x+p.dir*48,hy=p.y-80;
      if(Math.abs(ball.x-hx)<95&&Math.abs(ball.y-hy)<120){
        p.noPick=.3;
        const front=(ball.x-p.x)*p.dir>-20,low=o.y>=FLOOR-4&&ball.y>FLOOR-80;
        let ch=low?.5:.22;if(!front)ch*=.45;if(p.fx.rush)ch=Math.min(.9,ch*1.7);
        if(Math.random()<ch){drop(o,(p.x<o.x?-1:1)*260,-420);p.meter=Math.min(1,p.meter+.15);say("Palla rubata!",.8);tone(600,.1,"square",.06)}
      }
    }
  }
}
function doDunk(p,dt){
  const side=1-p.side,o=P[side],d=p.dunk;d.t+=dt;
  const k=Math.min(1,d.t/DUNK_T),ex=hoopX(side)-p.dir*52,ey=RIM_Y+138;
  p.x=d.x+(ex-d.x)*k;p.y=d.y+(ey-d.y)*k-Math.sin(k*Math.PI)*50;p.vx=p.vy=0;
  ball.x=p.x+p.dir*50;ball.y=p.y-170;
  /* stoppata: basta essere in aria vicino al ferro mentre l'altro sale */
  const blocked=o.fx.shield||(k>.2&&o.y<FLOOR-45&&Math.abs(o.x-hoopX(side))<120&&!o.fx.root);
  if(blocked){p.dunk=null;ball.held=-1;ball.vx=-p.dir*420;ball.vy=-380;p.noPick=.8;p.vx=-p.dir*300;o.meter=Math.min(1,o.meter+.2);say("Stoppata!",1);shake=.3;tone(100,.2,"sawtooth",.1,-40);return}
  if(k>=1){
    p.dunk=null;ball.held=-1;ball.x=hoopX(side);ball.y=RIM_Y+30;ball.vx=0;ball.vy=520;shake=.5;tone(70,.3,"sawtooth",.12,-30);
    score(p.side,2,"Schiacciata!");
  }
}

/* ---------- fisica ---------- */
function movePlayer(p,inp,dt){
  for(const k in p.fx){p.fx[k]-=dt;if(p.fx[k]<=0)delete p.fx[k]}
  if(p.armed>0)p.armed-=dt;
  if(p.noPick>0)p.noPick-=dt;
  if(p.ramT>0)p.ramT-=dt;
  if(p.kick>0)p.kick-=dt;
  if(p.dunk){doDunk(p,dt);return}
  let{l,r,j,k,s}=inp;
  if(p.fx.lag){[l,r]=[r,l]}
  const slow=(p.fx.slow?.42:1)*(p.fx.high?.65:1)*(inp.slow||1);
  let target=((r?1:0)-(l?1:0))*p.spd*slow*(p.fx.rush?1.85:p.fx.bike?1.75:p.fx.speed||p.fx.board?1.5:1);
  if(has(p))target*=.88;
  if(p.fx.high)target+=Math.sin(clock/260)*190;
  if(p.fx.burn){k=false;if(p.y>=FLOOR)j=true}
  if(p.fx.root){target=0;j=k=s=false;p.stepback=0}
  /* il pirata dentro l'arco fa un passo indietro e tira da 3 */
  if(p.stepback>0){
    p.stepback-=dt;target=-p.dir*p.spd*2.1;k=false;
    if(!has(p))p.stepback=0;
    else if(Math.abs(hoopX0(1-p.side)-p.x)>=ARC+8||p.stepback<=0){p.stepback=0;p.vx=0;shootBall(p)}
  }
  p.vx+=(target-p.vx)*Math.min(1,dt*(p.fx.slime?1.3:p.y>=FLOOR?16:7));
  if(j&&p.y>=FLOOR){p.vy=-p.jmp*(p.fx.burn?.6:1)*(p.fx.slime?.72:1)*(p.fx.slow?.72:1);tone(330,.09,"sine",.04,250)}
  else if(j&&p.fx.climb&&p.y>290&&p.vy>-260)p.vy=-430;
  p.vy+=2150*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
  if(p.y>FLOOR){p.y=FLOOR;p.vy=0}
  p.x=Math.max(70,Math.min(W-70,p.x));
  if(k)action(p);
  if(s&&p.meter>=1)special(p);
}
/* i corpi non si attraversano: chi difende resta piantato, chi ha la palla viene fermato (si può saltare sopra) */
function bodies(a,b){
  if(a.dunk||b.dunk||Math.abs(a.y-b.y)>70)return;
  const dx=b.x-a.x,ad=Math.abs(dx);
  if(ad>=BODY)return;
  const s=dx>=0?1:-1,over=BODY-ad,ka=has(a)?1:has(b)?0:.5;
  a.x-=s*over*ka;b.x+=s*over*(1-ka);
  if(has(a)&&a.vx*s>0)a.vx*=.2;
  if(has(b)&&b.vx*s<0)b.vx*=.2;
  for(const p of[a,b])p.x=Math.max(70,Math.min(W-70,p.x));
}
function footPos(p){
  const t=p.kick>0?Math.sin((1-p.kick/.28)*Math.PI):0;
  return{x:p.x+p.dir*14,y:p.y-13,t};
}
/* dove sta la palla quando la tieni: palleggio a terra, sopra la testa in aria */
function handPos(p,now){
  if(p.dunk)return{x:p.x+p.dir*50,y:p.y-170};
  if(p.y<FLOOR-12)return{x:p.x+p.dir*headR(p)*.55,y:p.y-52-headR(p)*1.75};
  const moving=Math.abs(p.vx)>40,ph=now/(moving?110:170);
  return{x:p.x+p.dir*(headR(p)*.6+30),y:FLOOR-BR-Math.abs(Math.sin(ph))*62};
}
function bounceOff(cx,cy,r,e){
  const dx=ball.x-cx,dy=ball.y-cy,d=Math.hypot(dx,dy),min=BR+r;
  if(d>=min||d===0)return false;
  const nx=dx/d,ny=dy/d;ball.x=cx+nx*min;ball.y=cy+ny*min;
  const rel=ball.vx*nx+ball.vy*ny;
  if(rel<0){ball.vx-=(1+e)*rel*nx;ball.vy-=(1+e)*rel*ny;if(rel<-120)tone(520,.07,"triangle",.08,-80)}
  return true;
}
function updateBall(dt){
  if(ball.held>=0){
    const p=P[ball.held],h=handPos(p,clock);
    if(!p.dunk){ball.x=Math.max(BR,Math.min(W-BR,h.x));ball.y=h.y;ball.vx=p.vx;ball.vy=0;
      p.hold+=dt;
      if(p.hold>8){const o=P[1-p.side];p.noPick=1.2;give(o);say("8 secondi! Palla persa",1.1);whistle()}}
    return;
  }
  const sh=ball.shot;if(sh)sh.t+=dt;
  const py=ball.y;
  ball.vy+=G*dt;if(!sh)ball.vx*=1-.2*dt;
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.a+=ball.vx*dt/BR;
  if(sh)trail(sh.pts,ball.rock);

  for(const side of[0,1]){
    const owner=P[side];
    /* miracolo: il canestro è sigillato */
    if(owner.fx.shield&&Math.abs(ball.x-hoopX(side))<85&&ball.y<RIM_Y+20&&ball.y>RIM_Y-120){
      ball.y=Math.min(ball.y,RIM_Y-40);ball.vx=(side?-1:1)*(Math.abs(ball.vx)*.5+360);ball.vy=-380;ball.shot=null;ball.rock=false;
      burst(ball.x,ball.y,"#fff2a8",12);tone(1046,.25,"sine",.07)}
    /* tabellone */
    const bx=side?W-BOARD:BOARD;
    if(ball.y>RIM_Y-122&&ball.y<RIM_Y+26&&Math.abs(ball.x-bx)<BR+5){
      ball.x=bx+(side?-1:1)*(BR+5);const v=Math.abs(ball.vx);ball.vx=(side?-1:1)*v*.55;if(v>120)tone(260,.08,"square",.06)}
    /* ferro: un tiro in salita ci passa attraverso */
    if(!(ball.shot&&ball.vy<0)){
      const a=bounceOff(rimFront(side),RIM_Y,6,.55),b=bounceOff(rimBack(side),RIM_Y,6,.55);
      if((a||b)&&ball.shot){ball.shot.loose=true;ball.rock=false}
    }
    const lo=Math.min(rimBack(side),rimFront(side)),hi=Math.max(rimBack(side),rimFront(side));
    if(py<RIM_Y&&ball.y>=RIM_Y&&ball.vy>0&&ball.x>lo&&ball.x<hi){
      const scorer=1-side,pts=ball.shot&&ball.shot.side===scorer?ball.shot.pts:2;
      ball.vx*=.15;ball.vy*=.45;ball.shot=null;ball.rock=false;
      score(scorer,pts,pts===3?"TRIPLA!":"Canestro!");return;
    }
  }
  if(ball.y>FLOOR-BR){ball.y=FLOOR-BR;if(ball.vy>130)tone(110,.05,"sine",.08,-30);ball.vy=-Math.abs(ball.vy)*.7;if(Math.abs(ball.vy)<60)ball.vy=0;ball.vx*=.98;ball.shot=null;ball.rock=false}
  if(ball.y<BR){ball.y=BR;ball.vy=Math.abs(ball.vy)*.6}
  if(ball.x<BR){ball.x=BR;ball.vx=Math.abs(ball.vx)*.7}
  if(ball.x>W-BR){ball.x=W-BR;ball.vx=-Math.abs(ball.vx)*.7}

  /* stoppate e prese */
  for(const p of P){
    const h=headC(p),reach=Math.hypot(ball.x-h.x,ball.y-h.y)<headR(p)+BR+20||Math.hypot(ball.x-p.x,ball.y-(p.y-40))<BR+38;
    if(!reach)continue;
    const s=ball.shot;
    if(s&&!s.loose){
      if(s.side===p.side||s.t>SHOT_WIN)continue;
      if(s.hard){p.vx=-p.dir*650;p.vy=-300;p.fx.root=1.3;p.fx.flat=1.3;shake=.4;continue}
      if(p.y<FLOOR-35&&!p.fx.root){ball.shot=null;ball.rock=false;ball.vx=p.dir*(280+Math.random()*200);ball.vy=-260;p.noPick=.25;
        p.meter=Math.min(1,p.meter+.2);say("Stoppata!",1);shake=.2;tone(100,.2,"sawtooth",.1,-40)}
      continue;
    }
    if(p.noPick<=0&&!p.fx.root){give(p);tone(200,.05,"triangle",.07);return}
  }
}
function trail(pts,rock){
  if(Math.random()<.35)parts.push({x:ball.x,y:ball.y,vx:(Math.random()-.5)*40,vy:(Math.random()-.5)*40-30,t:.3,c:rock?"#8b8580":pts===3?"#f5a00f":"rgba(255,255,255,.5)",r:4+Math.random()*5});
}
let clock=0; /* tempo di gioco in ms (palleggio), uguale per host e amico */
function updateParts(dt){
  if(bannerT>0)bannerT-=dt;
  if(shake>0)shake-=dt;
  for(const q of parts){q.t-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=500*dt}
  parts=parts.filter(q=>q.t>0);
}
function update(dt){
  clock+=dt*1000;
  updateParts(dt);
  if(state==="goal"){
    freeze-=dt;
    /* la palla continua a cadere dalla retina */
    ball.vy+=G*dt;ball.y+=ball.vy*dt;ball.x+=ball.vx*dt;if(ball.y>FLOOR-BR){ball.y=FLOOR-BR;ball.vy*=-.6}
    if(freeze<=0){
      if(golden||(time<=0&&P[0].score!==P[1].score))return finish();
      if(time<=0){golden=true;say("Golden basket",1.4)}
      resetKickoff(toward);state="play";whistle();
    }
    return;
  }
  if(freeze>0){freeze-=dt;if(ball.held>=0){const h=handPos(P[ball.held],clock);ball.x=h.x;ball.y=h.y}return}
  if(!golden){
    time-=dt;
    /* un tiro già partito si aspetta, anche a tempo scaduto */
    if(time<=0){time=0;
      if(!(ball.shot&&!ball.shot.loose)&&!P.some(p=>p.dunk)){
        if(P[0].score===P[1].score){golden=true;say("Golden basket",1.6);whistle();resetKickoff()}
        else{whistle();return finish()}}}
  }
  P.forEach((p,i)=>{
    const inp=p.cpu?cpuInput(p,P[1-i],dt):humanInput(i);
    if(state==="play")movePlayer(p,inp,dt);
    p.meter=Math.min(1,p.meter+dt/17);
  });
  if(state!=="play")return;
  const[a,b]=P;
  bodies(a,b);
  const ha=headC(a),hb=headC(b),min=(headR(a)+headR(b))*.8,dx=hb.x-ha.x,d=Math.hypot(dx,hb.y-ha.y);
  if(d<min&&!a.dunk&&!b.dunk){const push=(min-d)/2,s=dx>=0?1:-1;a.x-=s*push;b.x+=s*push}
  if(a.fx.rush||a.fx.bike)ram(a,b);
  if(b.fx.rush||b.fx.bike)ram(b,a);
  updateExtras(dt);
  updateBall(dt);
}
function score(who,pts,label){
  P[who].score+=pts;P[1-who].meter=Math.min(1,P[1-who].meter+.2);
  state="goal";freeze=1.7;toward=1-who;say(label+" +"+pts,1.7);shake=Math.max(shake,.25);
  for(let i=0;i<4;i++)burst(hoopX(1-who)+(Math.random()-.5)*120,RIM_Y+Math.random()*60,["#5ed16a","#d7d83a","#f5a00f"][i%3],18,360);
  [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.18,"square",.06),i*100));
}

/* ---------- disegno ---------- */

/* il campo visto di lato, con il parquet in prospettiva: area, linea da 3, centrocampo */
function makeBg(){
  bg=document.createElement("canvas");bg.width=Math.round(W*K);bg.height=Math.round(H*K);const c=bg.getContext("2d");c.scale(K,K);
  const TOP=FLOOR-48; /* fondo del parquet, dietro ai giocatori */
  /* palazzetto */
  const wall=c.createLinearGradient(0,0,0,TOP);wall.addColorStop(0,"#060906");wall.addColorStop(.55,"#0d1a10");wall.addColorStop(1,"#173020");
  c.fillStyle=wall;c.fillRect(0,0,W,TOP);
  /* luci */
  for(let i=0;i<6;i++){const x=110+i*212,gr=c.createRadialGradient(x,0,0,x,0,260);gr.addColorStop(0,"rgba(255,250,220,.16)");gr.addColorStop(1,"rgba(255,250,220,0)");c.fillStyle=gr;c.fillRect(x-260,0,520,260)}
  /* tribune con il pubblico */
  for(let row=0;row<4;row++){const y=TOP-66-row*44;c.fillStyle=`rgba(0,0,0,${.35-row*.06})`;c.fillRect(0,y,W,44);
    for(let x=10+(row%2)*18;x<W;x+=36){const sh=(x*7+row*13)%5;c.fillStyle=["#14281a","#18301e","#102016","#1d3824","#122619"][sh];
      c.beginPath();c.arc(x,y+16,11,0,7);c.fill();c.fillRect(x-13,y+25,26,19)}}
  /* tabellone luminoso a bordo campo */
  c.fillStyle="#050805";c.fillRect(0,TOP-22,W,22);
  c.fillStyle="#5ed16a";c.fillRect(0,TOP-22,W,2);
  c.save();c.font="bold 17px 'Bebas Neue','Arial Narrow',Impact,sans-serif";c.textAlign="left";c.fillStyle="rgba(124,240,106,.75)";
  for(let x=8,i=0;x<W;i++){const s=i%2?"HEAD BASKET  ·  ":"BOLO SGREENERS  ·  ";c.fillText(s,x,TOP-5);x+=c.measureText(s).width}c.restore();
  /* parquet */
  const wood=c.createLinearGradient(0,TOP,0,H);wood.addColorStop(0,"#9a6331");wood.addColorStop(.4,"#c3843f");wood.addColorStop(1,"#d99a52");
  c.fillStyle=wood;c.fillRect(0,TOP,W,H-TOP);
  for(let y=TOP,i=0;y<H;y+=7+i*.9,i++){c.fillStyle=i%2?"rgba(0,0,0,.06)":"rgba(255,255,255,.05)";c.fillRect(0,y,W,2)}
  for(let i=0;i<70;i++){const y=TOP+Math.random()*(H-TOP),x=Math.random()*W;c.fillStyle="rgba(60,30,10,.18)";c.fillRect(x,y,1.5,4+((y-TOP)/(H-TOP))*6)}
  const midY=FLOOR, ry=(H-TOP)/2+2;
  const line=(w=4,col="rgba(255,255,255,.9)")=>{c.strokeStyle=col;c.lineWidth=w;c.stroke()};
  for(const side of[0,1]){
    const o=side?-1:1,base=side?W-12:12,hx=side?W-(BOARD+60):BOARD+60;
    /* area pitturata (verde Sgreeners) */
    c.beginPath();c.moveTo(base,TOP+6);c.lineTo(hx+o*170,TOP+6);c.lineTo(hx+o*170,H-6);c.lineTo(base,H-6);c.closePath();
    c.fillStyle="rgba(46,130,62,.55)";c.fill();line(3);
    /* linea da 3: un arco in prospettiva attorno al canestro, la zona da 3 è fuori */
    c.save();c.beginPath();c.rect(side?hx-ARC-20:0,TOP+2,side?W:hx+ARC+20,H-TOP);c.clip();
    c.beginPath();c.ellipse(hx,midY,ARC,ry,0,0,7);c.fillStyle="rgba(255,240,210,.10)";c.fill();line(5);c.restore();
    /* scritte sul parquet */
    c.font="bold 24px 'Bebas Neue','Arial Narrow',Impact,sans-serif";c.textAlign="center";
    c.fillStyle="rgba(255,255,255,.9)";c.fillText("3 PT",hx+o*(ARC+30),TOP+24);
    c.fillStyle="rgba(255,255,255,.6)";c.fillText("2 PT",hx+o*(ARC-34),TOP+24);
  }
  /* centrocampo */
  c.beginPath();c.moveTo(W/2,TOP+2);c.lineTo(W/2,H);line(3);
  c.beginPath();c.ellipse(W/2,midY,110,ry-6,0,0,7);c.fillStyle="rgba(94,209,106,.22)";c.fill();line(3);
  c.font="bold 30px 'Bebas Neue','Arial Narrow',Impact,sans-serif";c.textAlign="center";c.fillStyle="rgba(255,255,255,.6)";c.fillText("SGR",W/2,midY+10);
  /* bordo vicino */
  c.fillStyle="rgba(0,0,0,.25)";c.fillRect(0,H-5,W,5);
  /* ombra del fondo campo per dare profondità */
  const sh=c.createLinearGradient(0,TOP,0,TOP+30);sh.addColorStop(0,"rgba(0,0,0,.45)");sh.addColorStop(1,"rgba(0,0,0,0)");c.fillStyle=sh;c.fillRect(0,TOP,W,30);
}
function drawGoal(side){
  const bx=side?W-BOARD:BOARD,back=rimBack(side),front=rimFront(side);
  g.lineCap="round";
  g.fillStyle="#2b322c";g.fillRect(side?bx+6:bx-20,RIM_Y-70,14,FLOOR-RIM_Y+70);
  g.fillStyle="rgba(230,245,255,.85)";g.fillRect(bx-6,RIM_Y-122,12,148);
  g.strokeStyle="#5ed16a";g.lineWidth=3;g.strokeRect(bx-6,RIM_Y-122,12,148);
  g.strokeStyle="rgba(245,245,245,.75)";g.lineWidth=1.8;g.beginPath();
  for(let i=0;i<=5;i++){const x=back+(front-back)*i/5,u=back+(front-back)*(.18+.64*i/5),v=back+(front-back)*(.18+.64*(5-i)/5);g.moveTo(x,RIM_Y);g.lineTo(u,RIM_Y+56);g.moveTo(x,RIM_Y);g.lineTo(v,RIM_Y+56)}
  g.stroke();
  g.strokeStyle=P[side]&&P[side].fx.king?"#ffd700":"#ff7a1a";g.lineWidth=8;g.beginPath();g.moveTo(bx,RIM_Y);g.lineTo(front,RIM_Y);g.stroke();
}
function drawBall(x,y,a){
  g.save();g.translate(x,y);g.rotate(a);
  if(ball.rock){g.fillStyle="#7d766f";g.strokeStyle="#2b2825";g.lineWidth=4;g.beginPath();
    for(let i=0;i<9;i++){const q=i/9*7,R=36*(i%2?.88:1.08);g.lineTo(Math.cos(q)*R,Math.sin(q)*R)}
    g.closePath();g.fill();g.stroke();g.restore();return}
  g.fillStyle="#e8741d";g.beginPath();g.arc(0,0,BR,0,7);g.fill();
  g.strokeStyle="#2a1204";g.lineWidth=2.2;g.stroke();
  g.beginPath();g.moveTo(-BR,0);g.lineTo(BR,0);g.moveTo(0,-BR);g.lineTo(0,BR);g.stroke();
  g.beginPath();g.arc(-BR*1.25,0,BR*.95,-.85,.85);g.stroke();
  g.beginPath();g.arc(BR*1.25,0,BR*.95,Math.PI-.85,Math.PI+.85);g.stroke();
  g.restore();
}
function drawPlayer(p){
  const h=headC(p),r=headR(p),f=footPos(p),d=p.dir;
  g.fillStyle="rgba(0,0,0,.3)";g.beginPath();g.ellipse(p.x,FLOOR+6,Math.max(8,r*.85*(1-(FLOOR-p.y)/700)),9,0,0,7);g.fill();
  if(p.fx.rush||p.fx.speed||p.armed>0){g.globalAlpha=.35+.2*Math.sin(performance.now()/70);g.fillStyle=p.def.col;g.beginPath();g.arc(h.x,h.y,r*1.3,0,7);g.fill();g.globalAlpha=1}
  /* canotta */
  g.fillStyle="#151b1c";g.strokeStyle="#7cf06a";g.lineWidth=3;
  g.beginPath();g.roundRect(p.x-26,p.y-56,52,38,[14,14,9,9]);g.fill();g.stroke();
  g.fillStyle="#f5a00f";g.font="bold 22px 'Bebas Neue','Arial Narrow',Impact,sans-serif";g.textAlign="center";g.fillText(p.def.num,p.x,p.y-25);
  /* scarpe */
  const shoe=(x,y,ang)=>{g.save();g.translate(x,y);g.scale(d,1);g.rotate(ang);
    g.fillStyle="#8df02f";g.strokeStyle="#0a1205";g.lineWidth=3;g.beginPath();g.roundRect(-17,-10,40,20,[9,13,6,6]);g.fill();g.stroke();
    g.fillStyle="#fff";g.fillRect(-15,4,36,4);g.restore()};
  if(p.fx.bike){
    g.strokeStyle="#e9efe9";g.lineWidth=5;const spin=p.x/24;
    for(const wx of[-44,44]){g.beginPath();g.arc(p.x+wx,p.y-20,24,0,7);
      for(let i=0;i<3;i++){const q=spin+i*2.1;g.moveTo(p.x+wx,p.y-20);g.lineTo(p.x+wx+Math.cos(q)*23,p.y-20+Math.sin(q)*23)}g.stroke()}
    g.strokeStyle="#8df02f";g.beginPath();g.moveTo(p.x-44,p.y-20);g.lineTo(p.x-4,p.y-20);g.lineTo(p.x+24*d,p.y-54);g.lineTo(p.x-20*d,p.y-54);g.lineTo(p.x-4,p.y-20);g.moveTo(p.x+24*d,p.y-54);g.lineTo(p.x+44*d,p.y-20);g.stroke();
  }else{shoe(p.x-d*17,p.y-10,0);shoe(f.x,f.y,0)}
  if(p.fx.board){g.fillStyle="#36c5ff";g.strokeStyle="#fff";g.lineWidth=3;g.beginPath();g.ellipse(p.x,p.y+2,78,11,-.06*d,0,7);g.fill();g.stroke()}
  /* testa */
  const im=pics[p.def.id];
  if(im.complete&&im.naturalWidth){
    const k=r*2.3/Math.max(im.naturalWidth,im.naturalHeight),w=im.naturalWidth*k,ht=im.naturalHeight*k;
    g.save();g.translate(h.x,h.y);
    if(p.fx.flat){g.translate(0,r*.55);g.scale(1.3,.5)}
    if(p.fx.bow)g.rotate(.55*d);
    if(p.def.id==="matteo-mazzanti"&&d>0)g.scale(-1,1);
    g.rotate(Math.max(-.14,Math.min(.14,p.vx/2600))*(p.def.id==="matteo-mazzanti"&&d>0?-1:1));
    g.drawImage(im,-w/2,-ht/2,w,ht);g.restore();
  }else{g.fillStyle=p.def.col;g.beginPath();g.arc(h.x,h.y,r,0,7);g.fill()}
  const tag=p.fx.zap?"⚡":p.fx.bow?"🙇":p.fx.flat?"💫":p.fx.burn?"🔥":p.fx.high?"🌿":p.fx.slime?"🐛":p.fx.slow?"💤":p.fx.shrink?"🧪":p.fx.climb?"⛏️":p.fx.carry?"🛵":p.fx.king?"👑":p.fx.shield?"✝️":"";
  if(tag){g.font="30px sans-serif";g.textAlign="center";g.fillText(tag,h.x,h.y-r-14)}
  /* chi ha la palla oltre la linea: il tiro vale 3 */
  if(has(p)&&!p.dunk&&(Math.abs(hoopX0(1-p.side)-p.x)>ARC||(p.armed>0&&p.def.type==="triple"))){
    const y=h.y-r-(tag?52:20);g.fillStyle="#f5a00f";g.beginPath();g.roundRect(h.x-24,y-17,48,24,12);g.fill();
    g.fillStyle="#1a0f02";g.font="bold 20px 'Bebas Neue','Arial Narrow',Impact,sans-serif";g.fillText("3PT",h.x,y+2)}
  if(mine(p)&&(mode==="online"||mode==="cpu"||mode==="cup")){
    g.fillStyle="rgba(255,255,255,.85)";g.beginPath();const y=p.y+20;g.moveTo(p.x-8,y+10);g.lineTo(p.x+8,y+10);g.lineTo(p.x,y);g.fill()}
}
const mine=p=>isGuest()?p.side===1:p.side===0;
/* mani "volanti" in stile cartone: niente braccio che si allunga */
function glove(x,y,big=1){
  g.fillStyle="#eab08a";g.strokeStyle="#1a120c";g.lineWidth=3;
  g.beginPath();g.arc(x,y,11*big,0,7);g.fill();g.stroke();
  g.beginPath();g.arc(x-6*big,y-7*big,5*big,0,7);g.fill();g.stroke();
}
function drawHands(p){
  const d=p.dir,r=headR(p);
  if(has(p)){
    if(p.dunk)glove(ball.x-d*6,ball.y-BR-4,1.1);
    else if(p.y<FLOOR-12){glove(ball.x-15,ball.y+BR*.55);glove(ball.x+15,ball.y+BR*.55)}
    else{glove(ball.x,Math.min(p.y-98,ball.y-BR-7));glove(p.x-d*32,p.y-38,.9)}
    return;
  }
  if(p.kick>0){const t=Math.sin((1-p.kick/.28)*Math.PI);glove(p.x+d*(30+t*58),p.y-80-t*6,1.1);glove(p.x-d*32,p.y-38,.9);return}
  if(p.y<FLOOR-12){glove(p.x+d*(r*.7),p.y-52-r*1.6);glove(p.x-d*(r*.7),p.y-52-r*1.5);return}
  glove(p.x+d*34,p.y-40,.9);glove(p.x-d*32,p.y-38,.9);
}
function emoji(e,x,y,size,flip){
  g.save();g.translate(x,y);if(flip)g.scale(-1,1);g.font=size+"px sans-serif";g.textAlign="center";g.fillStyle="#fff";g.fillText(e,0,0);g.restore();
}
function drawEffects(){
  const now=performance.now();
  P.forEach(p=>{
    const x0=p.side?W/2:0;
    if(p.fx.slime){g.fillStyle="rgba(150,230,60,.6)";g.beginPath();g.moveTo(x0,FLOOR+22);
      for(let x=0;x<=W/2;x+=40)g.quadraticCurveTo(x0+x+10,FLOOR-9-Math.sin(now/200+x)*5,x0+x+40,FLOOR+2);
      g.lineTo(x0+W/2,FLOOR+22);g.fill()}
    if(p.fx.burn){for(let i=0;i<9;i++)emoji("🔥",x0+35+i*71,FLOOR+14,34+Math.sin(now/90+i*2)*8)}
    if(p.fx.shield){const x=hoopX(p.side),top=RIM_Y-60;
      const gr=g.createLinearGradient(0,0,0,FLOOR);gr.addColorStop(0,"rgba(255,244,170,0)");gr.addColorStop(1,"rgba(255,244,170,.6)");
      g.fillStyle=gr;g.fillRect(x-55,0,110,RIM_Y+60);
      g.fillStyle="#fff6bd";g.fillRect(x-6,top-80,12,110);g.fillRect(x-30,top-55,60,12)}
  });
  for(const e of extras){
    if(e.kind==="cat"&&e.maui&&pics.maui.complete&&pics.maui.naturalWidth){
      /* guarda a sinistra nel disegno: verso destra si specchia */
      const im=pics.maui,h=118,w=im.naturalWidth*h/im.naturalHeight,y=FLOOR-h/2-2-Math.abs(Math.sin(e.x/40))*18;
      g.save();g.translate(e.x,y);if(e.dir>0)g.scale(-1,1);g.drawImage(im,-w/2,-h/2,w,h);g.restore()}
    else if(e.kind==="cat")emoji("🐈",e.x,FLOOR-4-Math.abs(Math.sin(e.x/45))*14,62,e.dir>0);
    else if(e.kind==="wave"){g.save();g.translate(e.x,FLOOR+6);g.scale(e.dir,1);
      g.fillStyle="rgba(54,197,255,.82)";g.beginPath();g.moveTo(-190,0);g.quadraticCurveTo(-40,-30,0,-160);g.quadraticCurveTo(75,-175,62,-95);g.quadraticCurveTo(38,-128,22,-100);g.quadraticCurveTo(10,-45,55,0);g.fill();
      g.strokeStyle="#fff";g.lineWidth=5;g.stroke();g.restore()}
    else{g.strokeStyle="#fff35a";g.lineWidth=5;g.beginPath();g.moveTo(e.x,e.y);
      for(let i=1;i<6;i++)g.lineTo(e.x-e.vx*i*.014+(Math.random()-.5)*28,e.y-e.vy*i*.014+(Math.random()-.5)*28);g.stroke()}
  }
}
function txt(s,x,y,size,col="#fff",align="center"){
  g.font=`bold ${size}px 'Bebas Neue',Oswald,'Avenir Next Condensed','Arial Narrow',Impact,sans-serif`;g.textAlign=align;
  g.lineWidth=size/9;g.strokeStyle="rgba(0,0,0,.75)";g.lineJoin="round";g.strokeText(s,x,y);g.fillStyle=col;g.fillText(s,x,y);
}
function hud(){
  g.fillStyle="rgba(5,8,5,.82)";g.beginPath();g.roundRect(W/2-150,12,300,88,16);g.fill();
  txt(P[0].score,W/2-95,77,66,"#fff");txt(P[1].score,W/2+95,77,66,"#fff");
  txt(golden?"GOLDEN":Math.ceil(time),W/2,64,golden?26:46,golden?"#f5a00f":"#d7d83a");
  P.forEach((p,i)=>{
    const x=i?W-30:30,al=i?"right":"left";
    txt(p.def.name+(online()&&mine(p)?" (tu)":""),x,44,32,"#fff",al);
    const key=p.cpu?"CPU":mode==="duo"&&i?"↓":online()&&!mine(p)?"":"S";
    txt(p.meter>=1?`★ ${p.def.move.toUpperCase()}${key?" — "+key:""}`:p.def.move,x,92,18,p.meter>=1?"#d7d83a":"#98a398",al);
    const bw=300,bx=i?W-30-bw:30;
    g.fillStyle="rgba(0,0,0,.6)";g.fillRect(bx,54,bw,14);
    g.fillStyle=p.meter>=1&&Math.floor(performance.now()/180)%2?"#fff":p.def.col;
    g.fillRect(i?bx+bw*(1-p.meter):bx,54,bw*p.meter,14);
  });
}
function draw(){
  if(!bg)makeBg();
  g.setTransform(K,0,0,K,0,0);g.imageSmoothingQuality="high";
  g.save();
  if(shake>0)g.translate((Math.random()-.5)*shake*26,(Math.random()-.5)*shake*26);
  g.drawImage(bg,0,0,W,H);
  if(P.length&&ball){
    hud();drawGoal(0);drawGoal(1);
    P.forEach(drawPlayer);
    drawEffects();
    drawBall(ball.x,ball.y,ball.a);
    P.forEach(drawHands);
    if(ball.held>=0){const p=P[ball.held],left=Math.ceil(8-p.hold);if(left<=3)txt(left,p.x,headC(p).y-headR(p)-42,34,"#ff5a4d")}
    for(const q of parts){g.globalAlpha=Math.min(1,q.t*2.5);g.fillStyle=q.c;g.beginPath();g.arc(q.x,q.y,q.r,0,7);g.fill()}
    g.globalAlpha=1;
    P.forEach(p=>{if(p.fx.smoke){
      /* il fumo copre la metà campo di chi lo subisce */
      const cx=p.side?W*.77:W*.23,t=performance.now()/600,a=Math.min(1,p.fx.smoke)*.82;
      for(let i=0;i<14;i++){g.fillStyle=p.fx.high?`rgba(214,80,70,${a*.5})`:`rgba(190,192,188,${a*.55})`;g.beginPath();g.arc(cx+Math.sin(t+i*2.1)*190+((i%3)-1)*60,FLOOR-60-(i%5)*66+Math.cos(t*1.3+i)*22,82,0,7);g.fill()}
    }});
    if(bannerT>0)txt(banner,W/2,230,70,"#d7d83a");
  }
  g.restore();
}

/* ---------- online: messaggi ---------- */
function send(ev,payload){
  if(NET.ws&&NET.ws.readyState===1)NET.ws.send(JSON.stringify({topic:NET.topic,event:"broadcast",ref:null,payload:{type:"broadcast",event:ev,payload:{...payload,from:NET.me}}}));
}
function netConnect(onReady){
  fetch("config.json").then(r=>{if(!r.ok)throw 0;return r.json()}).then(c=>{
    if(!c.url||!c.key)throw 0;
    const ws=new WebSocket(c.url.replace(/^http/,"ws")+"/realtime/v1/websocket?apikey="+encodeURIComponent(c.key)+"&vsn=1.0.0");
    NET.ws=ws;NET.topic="realtime:hb-"+NET.code;
    ws.onopen=()=>ws.send(JSON.stringify({topic:NET.topic,event:"phx_join",ref:"1",payload:{config:{broadcast:{self:false,ack:false},presence:{key:""},private:false},access_token:c.key}}));
    ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}
      if(m.event==="phx_reply"&&m.ref==="1"){m.payload.status==="ok"?onReady():netLost("Non riesco a collegarmi.")}
      else if(m.event==="broadcast")onNet(m.payload.event,m.payload.payload||{})};
    ws.onclose=()=>{if(NET.ws===ws&&online())netLost("Connessione persa.")};
    clearInterval(NET.heart);
    NET.heart=setInterval(()=>ws.readyState===1&&ws.send(JSON.stringify({topic:"phoenix",event:"heartbeat",payload:{},ref:"h"})),25000);
  }).catch(()=>netLost("La sfida online funziona solo dal sito degli Sgreeners."));
}
function netClose(){
  if(NET.ws){try{send("bye",{})}catch{}const ws=NET.ws;NET.ws=null;setTimeout(()=>{try{ws.close()}catch{}},150)}
  clearInterval(NET.heart);clearInterval(NET.joinT);NET.role=null;NET.peer=null;NET.target=null;
}
function netLost(msg){
  const was=online();netClose();
  if(!was&&state!=="lobby")return;
  state="end";$("endTitle").textContent="Partita interrotta";$("endText").textContent=msg;$("again").style.display="none";show("end");
}
function onNet(ev,d){
  if(d.from===NET.me)return;
  if(isHost()){
    if(ev==="join"){
      if(NET.peer&&NET.peer!==d.from)return send("full",{to:d.from});
      NET.peer=d.from;NET.last=performance.now();
      if(state==="lobby")startMatch(NET.pick,byId(d.pick));
      else if(lastPair)send("start",{to:NET.peer,a:lastPair[0].id,b:lastPair[1].id});
    }else if(d.from!==NET.peer)return;
    NET.last=performance.now();
    if(ev==="in"){const R=NET.remote;R.l=!!d.l;R.r=!!d.r;R.j=!!d.j;R.k+=d.k|0;R.s+=d.s|0}
    else if(ev==="again"&&state==="end")startMatch(...lastPair);
    else if(ev==="bye")netLost("Il tuo amico è uscito dalla partita.");
  }else if(isGuest()){
    if(ev==="full"&&d.to===NET.me)return netLost("Questa sfida è già cominciata con qualcun altro.");
    if(ev==="start"&&d.to===NET.me){
      clearInterval(NET.joinT);NET.peer=d.from;NET.last=performance.now();
      lastPair=[byId(d.a),byId(d.b)];
      P=[mkPlayer(lastPair[0],0,false),mkPlayer(lastPair[1],1,false)];
      resetKickoff();parts=[];NET.target=null;time=60;golden=false;
      show(null);state="play";return;
    }
    if(d.from!==NET.peer)return;
    NET.last=performance.now();
    if(ev==="s")applySnap(d);
    else if(ev==="end")guestEnd(d.sc);
    else if(ev==="bye")netLost("Il tuo amico è uscito dalla partita.");
  }
}
const R1=v=>Math.round(v),R2=v=>Math.round(v*100)/100;
function snap(){
  const fx=p=>{const o={};for(const k in p.fx)o[k]=Math.round(p.fx[k]*10)/10;return o};
  return{t:R2(time),g:golden?1:0,st:state,sh:R2(Math.max(0,shake)),c:R1(clock),
    b:[R1(ball.x),R1(ball.y),R2(ball.a),ball.held,ball.shot?ball.shot.pts:0,ball.rock?1:0],
    p:P.map(p=>[R1(p.x),R1(p.y),R1(p.vx),R2(Math.max(0,p.kick)),R2(p.meter),p.score,fx(p),R2(Math.max(0,p.armed)),R2(p.hold),p.dunk?1:0]),
    e:extras.map(e=>[e.kind,R1(e.x),R1(e.y||0),e.dir||0,R1(e.vx||0),R1(e.vy||0)]),
    ev:NET.ev.splice(0)};
}
function applySnap(d){
  if(!P.length)return;
  time=d.t;golden=!!d.g;shake=Math.max(shake,d.sh);clock=d.c;
  const[bx,by,ba,held,pts,rock]=d.b;
  ball.a=ba;ball.held=held;ball.shot=pts?{pts}:null;ball.rock=!!rock;
  NET.target={b:[bx,by],p:d.p.map(q=>[q[0],q[1]])};
  d.p.forEach((q,i)=>{const p=P[i];p.vx=q[2];p.kick=q[3];p.meter=q[4];p.score=q[5];p.fx=q[6];p.armed=q[7];p.hold=q[8];p.dunk=q[9]?{}:null});
  extras=d.e.map(e=>({kind:e[0],x:e[1],y:e[2],dir:e[3],vx:e[4],vy:e[5]}));
  for(const[f,...a]of d.ev){
    if(f==="t")tone(...a);else if(f==="b")burst(...a);else if(f==="s")say(...a);else if(f==="k")smoke(...a);
  }
  if(d.st==="goal"||d.st==="play")state=d.st;
}
/* l'amico: avvicina i giocatori alla posizione ricevuta (niente scatti) e manda i suoi tasti */
function guestUpdate(dt){
  updateParts(dt);
  const T=NET.target;
  if(T){
    const k=Math.min(1,dt*18),near=(a,b)=>Math.abs(a-b)>220?b:a+(b-a)*k;
    P.forEach((p,i)=>{p.x=near(p.x,T.p[i][0]);p.y=near(p.y,T.p[i][1])});
    ball.x=near(ball.x,T.b[0]);ball.y=near(ball.y,T.b[1]);
    if(ball.shot)trail(ball.shot.pts,ball.rock);
  }
  const inp=localInput(MAP,true),now=performance.now();
  NET.remoteK=(NET.remoteK||0)+(inp.k?1:0);NET.remoteS=(NET.remoteS||0)+(inp.s?1:0);
  const sig=`${+inp.l}${+inp.r}${+inp.j}`;
  if(NET.remoteK||NET.remoteS||sig!==NET.lastIn||now-NET.inT>200){
    if(now-NET.inT>30){send("in",{l:inp.l,r:inp.r,j:inp.j,k:NET.remoteK,s:NET.remoteS});NET.remoteK=NET.remoteS=0;NET.lastIn=sig;NET.inT=now}
  }
}
function guestEnd(sc){
  state="end";
  const[a,b]=P,me=b,win=sc[1]>sc[0];
  $("endTitle").textContent=win?"Hai vinto!":"Hai perso";
  $("endText").textContent=`${a.def.nick} ${sc[0]} – ${sc[1]} ${b.def.nick}`;
  $("again").style.display="";$("again").textContent="Rivincita";show("end");
}

let last=0,acc=0;
function frame(t){
  acc+=Math.min(.05,(t-last)/1000||0);last=t;
  if(isGuest()){
    if(state==="play"||state==="goal"){while(acc>=STEP){guestUpdate(STEP);clearPressed();acc-=STEP}}
    else acc=0;
  }else{
    while(acc>=STEP){
      if(state==="play"||state==="goal"){update(STEP);clearPressed()}
      acc-=STEP;
    }
    if(isHost()&&(state==="play"||state==="goal")&&t-NET.sendT>=50){NET.sendT=t;send("s",snap())}
  }
  if(online()&&(state==="play"||state==="goal")&&performance.now()-NET.last>7000)netLost("Il tuo amico non risponde più.");
  if(state==="lobby"&&isGuest()&&NET.waitT&&performance.now()-NET.waitT>15000){NET.waitT=0;$("lobbyText").textContent="Il tuo amico non risponde: forse ha chiuso la sfida. Chiedigli un link nuovo."}
  draw();requestAnimationFrame(frame);
}

/* ---------- schermate ---------- */
const $=id=>document.getElementById(id);
function show(id){
  document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("on",s.id===id));
  document.body.classList.toggle("playing",id===null);
  /* in partita si chiede l'orizzontale (nell'app del sito su Android il manifest blocca il verticale) */
  if(id===null)toLandscape(false);
  document.body.classList.toggle("online",online());
}
function goMenu(){
  if(online())netClose();
  state="menu";P=[];ball=null;cup=null;show("menu");menuHeads();clearInvite();
}
function menuHeads(){
  const list=ROSTER.filter(p=>!isLocked(p)&&!p.evil).sort(()=>Math.random()-.5).slice(0,7);
  $("heads").innerHTML=list.map(p=>`<img src="${IMG[p.id]||""}" alt="${p.name}">`).join("");
}
function togglePause(){
  if(online())return;
  if(state==="play"||state==="goal"){togglePause.was=state;state="pause";show("pause")}
  else if(state==="pause"){state=togglePause.was;show(null)}
}
const available=()=>ROSTER.filter(p=>!isLocked(p));
const pickRandom=(excl=[])=>{const l=available().filter(p=>!excl.includes(p));return l[Math.floor(Math.random()*l.length)]};
function openSelect(){
  state="select";show("select");
  $("selTitle").textContent=mode==="duo"?`Giocatore ${picking+1}: scegli`:mode==="cup"?"Torneo: scegli il tuo Sgreener":
    mode==="online"?(isGuest()?"Ti hanno sfidato! Scegli il tuo Sgreener":"Sfida un amico: scegli il tuo Sgreener"):"Scegli il giocatore";
  renderGrid();
}
function renderGrid(){
  $("grid").innerHTML="";
  ROSTER.forEach((p,i)=>{
    const lock=isLocked(p),b=document.createElement("button");
    b.className="pl"+(i===cursor?" sel":"")+(lock?" locked":"");
    b.innerHTML=`<img src="${IMG[p.id]||""}" alt=""><span class="n">${lock?"?":p.num}</span><span>${lock?"???":p.nick}</span>`;
    b.onclick=()=>{cursor=i;tone(500,.05,"sine",.05);renderGrid()};
    b.ondblclick=confirmPick;
    $("grid").appendChild(b);
  });
  const p=ROSTER[cursor],lock=isLocked(p);
  $("ok").disabled=lock;$("ok").style.opacity=lock?.4:1;
  $("info").innerHTML=lock?(p.evil?`<h3>Versione evil</h3><p>Fai arrabbiare il coach ai tiri liberi della pagina Staff del sito per sbloccarla.</p>`:`<h3>Personaggio segreto</h3><p>Vinci il torneo per sbloccarlo.</p>`)
    :`<h3>${p.name}${p.num?` · #${p.num}`:""} · ${p.role}</h3><b>★ ${p.move}</b><p>${p.desc}</p>`;
}
function confirmPick(){
  const p=ROSTER[cursor];if(isLocked(p))return;
  if(mode==="duo"){
    picks[picking]=p;
    if(picking===0){picking=1;cursor=(cursor+1)%ROSTER.length;if(isLocked(ROSTER[cursor]))cursor=0;openSelect()}else startMatch(picks[0],picks[1]);
  }else if(mode==="cup"){
    const foes=available().filter(q=>q!==p).sort(()=>Math.random()-.5).slice(0,4);
    cup={me:p,foes,round:0};startMatch(p,foes[0]);
  }else if(mode==="online")openLobby(p);
  else startMatch(p,pickRandom([p]));
}
/* ---------- sfida online: link d'invito ---------- */
function baseURL(){try{if(top!==self&&top.location.origin===location.origin)return top.location.href.split("#")[0]}catch{}return location.href.split("#")[0]}
function readInvite(){let h=location.hash;try{if(!h&&top!==self)h=top.location.hash}catch{}const m=/sfida=([a-z0-9]{6})/i.exec(h||"");return m?m[1].toLowerCase():null}
function clearInvite(){try{history.replaceState(null,"",location.pathname+location.search)}catch{}try{if(top!==self&&/sfida=/.test(top.location.hash))top.history.replaceState(null,"",top.location.pathname+top.location.search)}catch{}}
const inviteURL=()=>baseURL()+"#sfida="+NET.code;
function openLobby(p){
  NET.pick=p;state="lobby";show("lobby");$("again").style.display="";
  if(isGuest()){
    $("lobbyTitle").textContent="Ti stai collegando…";$("lobbyText").textContent="Aspetta un attimo: parte appena il tuo amico è pronto.";$("lobbyLink").hidden=true;
    netConnect(()=>{NET.waitT=performance.now();const j=()=>send("join",{pick:p.id});j();NET.joinT=setInterval(j,1000)});
  }else{
    NET.role="host";NET.code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>"abcdefghjkmnpqrstuvwxyz23456789"[v%31]).join("");
    $("lobbyTitle").textContent="Sfida un amico";$("lobbyText").textContent="Mandagli questo link: la partita comincia appena lo apre.";
    $("lobbyLink").hidden=false;$("lobbyUrl").textContent=inviteURL();$("share").hidden=!navigator.share;
    netConnect(()=>{$("lobbyStatus").textContent="In attesa del tuo amico…"});
    $("lobbyStatus").textContent="Preparo la sfida…";
  }
}
$("copy").onclick=()=>{const u=inviteURL();(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>{$("copy").textContent="Copiato!";setTimeout(()=>$("copy").textContent="Copia link",1500)}).catch(()=>{const r=document.createRange();r.selectNodeContents($("lobbyUrl"));const s=getSelection();s.removeAllRanges();s.addRange(r)})};
$("share").onclick=()=>navigator.share({title:"Sgreeners Head Basket",text:`${NET.pick.nick} ti sfida a Sgreeners Head Basket! 🏀`,url:inviteURL()}).catch(()=>{});
$("lobbyBack").onclick=goMenu;

function finish(){
  state="end";const[a,b]=P,win=a.score>b.score?a:b,res=`${a.def.nick} ${a.score} – ${b.score} ${b.def.nick}`;
  let title=win.def.nick+" vince!",text=res,again="Rivincita";
  if(mode==="cup"){
    if(win===a){
      if(cup.round===3){title="Campione!";text=res+". Hai vinto il torneo.";again="Nuovo torneo";
        if(!unlocked){unlocked=true;store.set("bsecret","1");text+=" Hai sbloccato il personaggio segreto: Francesco Giordani."}}
      else{title="Passi il turno";text=res+`. Prossimo avversario: ${cup.foes[cup.round+1].name}.`;again="Continua"}
    }else{title="Eliminato";text=res+". Il torneo finisce qui.";again="Riprova"}
  }else if(mode==="cpu"||mode==="online"){title=win===a?"Hai vinto!":"Hai perso"}
  if(isHost())send("end",{sc:[a.score,b.score]});
  $("endTitle").textContent=title;$("endText").textContent=text;$("again").textContent=again;$("again").style.display="";
  show("end");
}
$("again").onclick=()=>{
  if(isGuest()){send("again",{});$("endText").textContent="Rivincita chiesta: si riparte appena il tuo amico è pronto.";return}
  if(mode==="cup"){
    const won=P[0].score>P[1].score;
    if(won&&cup.round<3){cup.round++;startMatch(cup.me,cup.foes[cup.round])}
    else{picking=0;openSelect()}
  }else startMatch(...lastPair);
};
document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;picking=0;picks=[];tone(600,.08,"sine",.05);openSelect()});
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>b.dataset.go==="menu"?goMenu():show(b.dataset.go));
function renderDiff(){
  $("diff").innerHTML="";
  ["Facile","Normale","Difficile"].forEach((n,i)=>{const b=document.createElement("button");b.textContent=n;b.className=i===diff?"sel":"";b.style.fontSize="15px";b.style.padding="5px 14px";
    b.onclick=()=>{diff=i;store.set("diff",i);renderDiff()};$("diff").appendChild(b)});
}
$("ok").onclick=confirmPick;
$("rnd").onclick=()=>{cursor=ROSTER.indexOf(pickRandom());renderGrid()};
$("resume").onclick=togglePause;
$("pauseBtn").onclick=togglePause;
$("mute").onclick=()=>{muted=!muted;$("mute").textContent=muted?"Audio no":"Audio sì"};
/* schermo intero, dove il browser lo permette (su iPhone no) */
const fsEl=document.documentElement;
/* orizzontale: Android permette di bloccare la rotazione solo a schermo intero (e lo schermo intero
   solo dopo un tocco). Su iPhone non si può: resta "Gira il telefono" con "Gira il gioco" */
const canFull=!!(fsEl.requestFullscreen||fsEl.webkitRequestFullscreen),isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
const portrait=()=>matchMedia("(orientation:portrait) and (pointer:coarse)").matches;
function lockLandscape(){return screen.orientation&&screen.orientation.lock?screen.orientation.lock("landscape"):Promise.reject()}
function toLandscape(fromTap){
  if(!portrait())return;
  lockLandscape().catch(()=>{
    if(!canFull||isFull()||!(fromTap||(navigator.userActivation&&navigator.userActivation.isActive)))return;
    const r=(fsEl.requestFullscreen||fsEl.webkitRequestFullscreen).call(fsEl);
    if(r&&r.then)r.then(lockLandscape).catch(()=>{});
  });
}
$("rotFull").hidden=!canFull;
$("rotFull").onclick=()=>toLandscape(true);
$("rotCss").onclick=()=>{document.documentElement.classList.add("ruota");screenVars();fit()};
if(!(fsEl.requestFullscreen||fsEl.webkitRequestFullscreen))$("fullBtn").hidden=true;
$("fullBtn").onclick=()=>{
  if(document.fullscreenElement||document.webkitFullscreenElement)(document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else{const r=(fsEl.requestFullscreen||fsEl.webkitRequestFullscreen).call(fsEl);if(r&&r.then)r.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock("landscape").catch(()=>{})).catch(()=>{})}
};
document.querySelectorAll("#hudbtn button").forEach(b=>b.addEventListener("click",()=>b.blur()));
renderDiff();menuHeads();
/* il campo ha scritte in Bebas: lo ridisegno quando il font è pronto */
if(document.fonts)document.fonts.load("30px 'Bebas Neue'").then(()=>{bg=null}).catch(()=>{});
const invite=readInvite();
if(invite){mode="online";NET.role="guest";NET.code=invite;picking=0;openSelect()}
requestAnimationFrame(frame);
