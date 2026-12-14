"use strict";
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
  "tommaso-pedretti": "teste/tommaso-pedretti.webp"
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
["francesco-giordani","Francesco Giordani","???","9","Personaggio segreto","#4de8ff","Pozione","La testa dell'avversario si rimpicciolisce.","shrink"]
].map(a=>({id:a[0],name:a[1],nick:a[2],num:a[3],role:a[4],col:a[5],move:a[6],desc:a[7],type:a[8]}));
const SECRET="francesco-giordani";
/* velocità, salto, potenza, testa */
const ROLE={"Playmaker":[1.12,1,.95,.95],"Guardia":[1.06,1.02,1.05,.98],"Ala piccola":[1.02,1.09,1,1],"Ala grande":[.98,1,1.1,1.04],"Centro":[.93,.97,1.14,1.09],"Personaggio segreto":[1.08,1.08,1.08,1]};
const pics={};for(const p of ROSTER){const i=new Image();i.src=IMG[p.id]||"";pics[p.id]=i}

const store={get(k,d){try{return localStorage.getItem("shs_"+k)??d}catch{return d}},set(k,v){try{localStorage.setItem("shs_"+k,v)}catch{}}};
let unlocked=store.get("bsecret","0")==="1";

/* ---------- audio ---------- */
let ac=null,muted=false;
function tone(f,d=.08,type="square",vol=.05,slide=0){
  if(muted)return;
  try{ac=ac||new AudioContext();if(ac.state==="suspended")ac.resume();
  const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;
  o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}catch{}
}
const whistle=()=>{tone(2100,.18,"square",.03);setTimeout(()=>tone(2100,.35,"square",.03),220)};

/* ---------- mondo ---------- */
const W=1280,H=640,FLOOR=568,BR=23,STEP=1/120,G=1350,RIM_Y=FLOOR-262,BOARD=34,ARC=470;
const cv=document.getElementById("c"),g=cv.getContext("2d");
function fit(){const s=Math.min(innerWidth/W,innerHeight/H);cv.style.width=W*s+"px";cv.style.height=H*s+"px"}
addEventListener("resize",fit);fit();

let state="menu",mode="cpu",diff=+store.get("diff","1"),P=[],ball,extras=[],parts=[],time=60,golden=false,freeze=0,banner="",bannerT=0,shake=0,cup=null,picks=[],picking=0,cursor=0,lastPair=null;

function mkPlayer(def,side,cpu){
  const r=ROLE[def.role];
  return {def,side,cpu,dir:side?-1:1,spd:390*r[0],jmp:800*r[1],pow:r[2],base:64*r[3],
    x:side?W-300:300,y:FLOOR,vx:0,vy:0,kick:0,kickHit:false,meter:0,fx:{},score:0,armed:0,think:0,ai:{},prev:{}};
}
const headR=p=>p.base*(p.fx.big?1.55:1)*(p.fx.shrink?.62:1);
const headC=p=>({x:p.x,y:p.y-52-headR(p)*.86});
const rimW=side=>P[side]&&P[side].fx.king?64:96;
/* canestro "side": quello difeso dal giocatore side */
const rimBack=side=>side?W-BOARD-12:BOARD+12;
const rimFront=side=>side?rimBack(side)-rimW(side):rimBack(side)+rimW(side);
const hoopX=side=>(rimBack(side)+rimFront(side))/2;
const has=p=>ball.held===p.side;

function resetKickoff(owner=-1){
  P.forEach((p,i)=>{p.x=i?W-360:360;p.y=FLOOR;p.vx=p.vy=0;p.kick=0;p.fx={};p.armed=0;p.noPick=0;p.dunk=null;p.hold=0;p.stepback=0;p.ramT=0;p.ai={};p.think=0});
  ball={x:W/2,y:170,vx:0,vy:-200,a:0,held:owner,shot:null,rock:false,last:-1};
  extras=[];freeze=.9;
}
function startMatch(a,b){
  lastPair=[a,b];
  P=[mkPlayer(a,0,false),mkPlayer(b,1,mode!=="duo")];
  time=60;golden=false;parts=[];resetKickoff();
  say(mode==="cup"?["Ottavi","Quarti","Semifinale","Finale"][cup.round]:"Palla a due!",1.2);
  show(null);state="play";whistle();
}
const say=(t,d=1.4)=>{banner=t;bannerT=d};

/* ---------- comandi ---------- */
const keys={},pressed={};
const MAP=[{l:["KeyA"],r:["KeyD"],j:["KeyW"],k:["Space"],s:["KeyS"]},{l:["ArrowLeft"],r:["ArrowRight"],j:["ArrowUp"],k:["Enter","KeyM","NumpadEnter"],s:["ArrowDown"]}];
const touch={};
addEventListener("keydown",e=>{
  if(e.code==="Escape"||e.code==="KeyP"){togglePause();return}
  if(state==="play"&&(e.code.startsWith("Arrow")||e.code==="Space"||e.code==="Enter"))e.preventDefault();
  if(!e.repeat)pressed[e.code]=true;keys[e.code]=true});
addEventListener("keyup",e=>keys[e.code]=false);
addEventListener("blur",()=>{for(const k in keys)keys[k]=false;if(state==="play")togglePause()});
if(matchMedia("(pointer:coarse)").matches)document.body.classList.add("touch");
document.querySelectorAll("#touch button").forEach(b=>{
  const k=b.dataset.k;
  b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch[k]=true;touch["p"+k]=true});
  for(const ev of["pointerup","pointercancel"])b.addEventListener(ev,()=>touch[k]=false);
});
function humanInput(i){
  const sets=mode==="duo"?[MAP[i]]:MAP;
  const down=a=>sets.some(m=>m[a].some(c=>keys[c]))||(i===0&&touch[a]);
  const hit=a=>sets.some(m=>m[a].some(c=>pressed[c]))||(i===0&&touch["p"+a]);
  return{l:down("l"),r:down("r"),j:down("j"),k:hit("k"),s:hit("s")};
}
function cpuInput(p,o,dt){
  const lvl=[{react:.28,speed:.74,steal:.15,jump:.35,special:.25,apex:.2},{react:.15,speed:.9,steal:.3,jump:.65,special:.7,apex:.6},{react:.07,speed:1,steal:.5,jump:.9,special:1,apex:.95}][mode==="cup"?Math.min(2,Math.floor((cup.round+diff)/2)):diff];
  p.think-=dt;
  const mine=hoopX(p.side),theirs=hoopX(1-p.side),dist=Math.abs(theirs-p.x),sammy=p.def.type==="triple";
  if(p.think<=0){
    p.think=lvl.react;
    const a=p.ai={l:false,r:false,j:false,k:false,s:false,spot:p.ai.spot,apex:p.ai.apex};
    const go=x=>{a.l=x<p.x-16;a.r=x>p.x+16};
    if(has(p)){
      if(a.spot===undefined){a.spot=sammy?ARC+30+Math.random()*90:Math.random()<.4?130:200+Math.random()*420;a.apex=Math.random()<lvl.apex}
      const x=theirs-p.dir*a.spot;go(x);
      const there=Math.abs(x-p.x)<45,pressed=Math.abs(o.x-p.x)<125&&(o.x-p.x)*p.dir>0,hurry=p.hold>5.5;
      if(a.spot<=130&&dist<230&&!sammy)a.j=true;
      else if(there||hurry||(pressed&&Math.random()<.35)){a.j=true;if(!a.apex)a.k=true}
    }else{
      a.spot=undefined;
      if(ball.held===o.side){
        go(o.x+(mine-o.x)*.25);
        if(Math.abs(o.x-p.x)<120&&Math.random()<lvl.steal)a.k=true;
        if((o.y<FLOOR-25||o.dunk)&&Math.abs(o.x-p.x)<190&&Math.random()<lvl.jump)a.j=true;
      }else{
        const lead=ball.shot?theirs*0+ball.x+ball.vx*.35:ball.x+ball.vx*.2;
        go(Math.max(60,Math.min(W-60,lead)));
        if(Math.abs(ball.x-p.x)<110&&ball.y<p.y-170&&Math.random()<lvl.jump)a.j=true;
      }
    }
    a.s=p.meter>=1&&Math.random()<lvl.special*.5&&(["rock","triple"].includes(p.def.type)?has(p):p.def.type==="miracle"?!!ball.shot||ball.held===o.side:true);
  }
  const a=p.ai,out={...a};a.k=a.s=false;
  /* rilascio in cima al salto, schiacciata quando è vicino al ferro */
  if(has(p)&&p.y<FLOOR-30&&((a.apex&&p.vy>-170)||(!sammy&&dist<185)))out.k=true;
  out.slow=lvl.speed;return out;
}

/* ---------- mosse speciali ---------- */
function burst(x,y,col,n=18,sp=320){for(let i=0;i<n;i++){const a=Math.random()*7,v=Math.random()*sp;parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:.3+Math.random()*.5,c:col,r:2+Math.random()*5})}}
function shoot(p,kind,vx,vy){ball.held=-1;ball.r=kind==="rock"?36:BR;ball.vx=p.dir*vx;ball.vy=vy;ball.sp={kind,t:2.2,owner:p.side,col:p.def.col,ph:0}}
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
  else if(t==="seize"){p.meter=o.meter*.8;o.meter=0;if(has(o)){o.noPick=1;give(p)}debuff("high",4);debuff("smoke",4)}
  else if(t==="climb")buff("climb",6);
  else if(t==="edict"){buff("king",6);debuff("root",1.9);debuff("bow",1.9);drop(o,p.dir*-200,-300)}
  else if(t==="taser"){const c=headC(o),sx=p.x+p.dir*60,dx=c.x-sx,dy=c.y+25-h.y,d=Math.hypot(dx,dy)||1;
    extras.push({kind:"bolt",owner:p.side,x:sx,y:h.y,vx:dx/d*1150,vy:dy/d*1150,life:1.2});
    for(let i=0;i<30;i++)parts.push({x:p.x+(Math.random()-.5)*130,y:p.y-Math.random()*150,vx:(Math.random()-.5)*60,vy:-30-Math.random()*60,t:.8+Math.random(),c:"rgba(225,230,235,.5)",r:10+Math.random()*14})}
  else if(t==="slime")debuff("slime",5);
  else if(t==="shrink")debuff("shrink",6);
  else p.armed=7; /* masso e tripla: al prossimo tiro */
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
  extras=extras.filter(e=>e.kind==="bolt"?e.life>0:e.x>-600&&e.x<W+600&&(e.dir>0?e.x<W+80:e.x>-80));
}

/* ---------- tiro, schiacciata, palla rubata ---------- */
function shootBall(p){
  const o=P[1-p.side],side=1-p.side,type=p.def.type;
  const rock=p.armed>0&&type==="rock",pirate=p.armed>0&&type==="triple";
  const x=p.x+p.dir*24,y=p.y-168,dist=Math.abs(hoopX(side)-p.x);
  const apex=p.y<FLOOR-45&&Math.abs(p.vy)<260,contested=Math.abs(o.x-p.x)<135;
  const skill={"Playmaker":.85,"Guardia":.8,"Ala piccola":.95,"Ala grande":1.05,"Centro":1.15}[p.def.role]||.9;
  let err=(12+dist*.17)*skill*(contested?1.5:1)*(apex?.52:1)*(type==="triple"?.75:1)*(p.fx.high?1.8:1);
  if(rock||pirate||p.fx.carry)err=0;
  const tx=hoopX(side)+(Math.random()*2-1)*err,T=.72+dist/1500;
  ball.held=-1;ball.x=x;ball.y=y;ball.vx=(tx-x)/T;ball.vy=(RIM_Y-y-.5*G*T*T)/T;
  ball.shot={side:p.side,pts:pirate||dist>ARC?3:2,t:0,hard:rock||pirate};
  ball.rock=rock;ball.last=p.side;p.noPick=.55;p.kick=.28;p.armed=0;delete p.fx.carry;
  if(apex&&err>0)say("Rilascio perfetto!",.7);
  tone(420,.12,"sine",.05,200);
}
function action(p){
  const o=P[1-p.side];
  if(has(p)){
    const side=1-p.side,dist=Math.abs(hoopX(side)-p.x),sammy=p.def.type==="triple";
    if(sammy&&dist<ARC&&!(p.armed>0)){p.stepback=.9;return}
    if(!sammy&&p.y<FLOOR-30&&dist<190){p.dunk={t:0,x:p.x,y:p.y};delete p.fx.carry;return}
    shootBall(p);
  }else{
    p.kick=.28;tone(90,.05,"square",.04);
    if(has(o)&&!o.dunk&&!o.fx.carry&&p.noPick<=0&&Math.abs(o.x-p.x)<125&&Math.abs(o.y-p.y)<110){
      p.noPick=.45;
      if(Math.random()<.34*(p.fx.rush?2:1)){drop(o,(p.x<o.x?-1:1)*260,-420);say("Palla rubata!",.8);tone(600,.1,"square",.06)}
    }
  }
}
function doDunk(p,dt){
  const side=1-p.side,o=P[side],d=p.dunk;d.t+=dt;
  const k=Math.min(1,d.t/.34),ex=hoopX(side)-p.dir*52,ey=RIM_Y+138;
  p.x=d.x+(ex-d.x)*k;p.y=d.y+(ey-d.y)*k-Math.sin(k*Math.PI)*50;p.vx=p.vy=0;
  ball.x=p.x+p.dir*50;ball.y=p.y-170;
  const blocked=o.fx.shield||(k>.45&&o.y<FLOOR-70&&Math.abs(o.x-hoopX(side))<95&&!o.fx.root);
  if(blocked){p.dunk=null;ball.held=-1;ball.vx=-p.dir*420;ball.vy=-380;p.noPick=.8;p.vx=-p.dir*300;say("Stoppata!",1);shake=.3;tone(100,.2,"sawtooth",.1,-40);return}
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
  if(p.fx.high)target+=Math.sin(performance.now()/260)*190;
  if(p.fx.burn){k=false;if(p.y>=FLOOR)j=true}
  if(p.fx.root){target=0;j=k=s=false;p.stepback=0}
  /* il pirata dentro l'arco fa un passo indietro e tira da 3 */
  if(p.stepback>0){
    p.stepback-=dt;target=-p.dir*p.spd*2.1;k=false;
    if(!has(p))p.stepback=0;
    else if(Math.abs(hoopX(1-p.side)-p.x)>=ARC+8){p.stepback=0;p.vx=0;shootBall(p)}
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
function footPos(p){
  const t=p.kick>0?Math.sin((1-p.kick/.28)*Math.PI):0;
  return{x:p.x+p.dir*(14+t*16),y:p.y-13,t};
}
function handPos(p){
  if(p.dunk)return{x:p.x+p.dir*50,y:p.y-170};
  if(p.y<FLOOR-12)return{x:p.x+p.dir*headR(p)*.55,y:p.y-52-headR(p)*1.75};
  const moving=Math.abs(p.vx)>40,ph=performance.now()/(moving?110:170);
  return{x:p.x+p.dir*(headR(p)*.9),y:FLOOR-BR-Math.abs(Math.sin(ph))*66};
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
    const p=P[ball.held],h=handPos(p);
    if(!p.dunk){ball.x=Math.max(BR,Math.min(W-BR,h.x));ball.y=h.y;ball.vx=p.vx;ball.vy=0;
      p.hold+=dt;
      if(p.hold>8){const o=P[1-p.side];p.noPick=1.2;give(o);say("8 secondi! Palla persa",1.1);whistle()}}
    return;
  }
  const sh=ball.shot;if(sh)sh.t+=dt;
  const py=ball.y;
  ball.vy+=G*dt;if(!sh)ball.vx*=1-.2*dt;
  ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.a+=ball.vx*dt/BR;
  if(sh&&Math.random()<.35)parts.push({x:ball.x,y:ball.y,vx:(Math.random()-.5)*40,vy:(Math.random()-.5)*40-30,t:.3,c:ball.rock?"#8b8580":sh.pts===3?"#f5a00f":"rgba(255,255,255,.5)",r:4+Math.random()*5});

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
    const h=headC(p),reach=Math.hypot(ball.x-h.x,ball.y-h.y)<headR(p)+BR+14||Math.hypot(ball.x-p.x,ball.y-(p.y-40))<BR+38;
    if(!reach)continue;
    const s=ball.shot;
    if(s&&!s.loose){
      if(s.side===p.side||s.t>.45)continue;
      if(s.hard){p.vx=-p.dir*650;p.vy=-300;p.fx.root=1.3;p.fx.flat=1.3;shake=.4;continue}
      if(p.y<FLOOR-35&&!p.fx.root){ball.shot=null;ball.rock=false;ball.vx=p.dir*(280+Math.random()*200);ball.vy=-260;p.noPick=.25;
        p.meter=Math.min(1,p.meter+.12);say("Stoppata!",1);shake=.2;tone(100,.2,"sawtooth",.1,-40)}
      continue;
    }
    if(p.noPick<=0&&!p.fx.root){give(p);tone(200,.05,"triangle",.07);return}
  }
}
function update(dt){
  if(bannerT>0)bannerT-=dt;
  if(shake>0)shake-=dt;
  for(const q of parts){q.t-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=500*dt}
  parts=parts.filter(q=>q.t>0);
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
  if(freeze>0){freeze-=dt;if(ball.held>=0){const h=handPos(P[ball.held]);ball.x=h.x;ball.y=h.y}return}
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
  const[a,b]=P,ha=headC(a),hb=headC(b),min=(headR(a)+headR(b))*.8,dx=hb.x-ha.x,d=Math.hypot(dx,hb.y-ha.y);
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
let bg=null;
function makeBg(){
  bg=document.createElement("canvas");bg.width=W;bg.height=H;const c=bg.getContext("2d");
  c.fillStyle="#d8b49a";c.fillRect(0,0,W,FLOOR);
  const tones=["#c2694a","#b85f43","#cc7452","#ad563c"];
  for(let r=0,y=0;y<FLOOR;r++,y+=30)for(let x=(r%2)*-45,i=0;x<W;x+=90,i++){
    c.fillStyle=r===13?"#b9791f":tones[(i*7+r*3)%4];c.fillRect(x+3,y+3,84,24)}
  const sh=c.createLinearGradient(0,0,0,FLOOR);sh.addColorStop(0,"rgba(5,8,5,.93)");sh.addColorStop(.45,"rgba(6,14,7,.66)");sh.addColorStop(1,"rgba(8,20,9,.25)");
  c.fillStyle=sh;c.fillRect(0,0,W,FLOOR);
  c.fillStyle="#c98a45";c.fillRect(0,FLOOR,W,H-FLOOR);
  for(let x=0,i=0;x<W;x+=64,i++){c.fillStyle=i%2?"rgba(0,0,0,.08)":"rgba(255,255,255,.07)";c.fillRect(x,FLOOR,64,H-FLOOR)}
  c.fillStyle="#1f7a35";c.fillRect(0,FLOOR,W,8);
  c.strokeStyle="rgba(255,255,255,.7)";c.lineWidth=3;
  c.beginPath();c.moveTo(W/2,FLOOR+8);c.lineTo(W/2,H);c.stroke();
  c.beginPath();c.ellipse(W/2,FLOOR+44,120,30,0,0,7);c.stroke();
  for(const side of[0,1]){const x=(side?W-BOARD-60:BOARD+60)+(side?-1:1)*ARC,o=side?-1:1;
    c.beginPath();c.moveTo(x-o*34,FLOOR+8);c.quadraticCurveTo(x+o*8,FLOOR+34,x-o*4,H);c.stroke();
    c.fillStyle="rgba(255,255,255,.75)";c.font="bold 22px 'Bebas Neue','Arial Narrow',Impact,sans-serif";c.textAlign="center";c.fillText("3",x-o*30,FLOOR+44);c.fillText("2",x+o*26,FLOOR+44)}
}
function drawGoal(side){
  const o=side?-1:1,bx=side?W-BOARD:BOARD,back=rimBack(side),front=rimFront(side);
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
  g.fillStyle="rgba(0,0,0,.3)";g.beginPath();g.ellipse(p.x,FLOOR+6,r*.85*(1-(FLOOR-p.y)/700),9,0,0,7);g.fill();
  if(has(p)&&p.armed>0||p.fx.rush||p.fx.speed||p.armed>0){g.globalAlpha=.35+.2*Math.sin(performance.now()/70);g.fillStyle=p.def.col;g.beginPath();g.arc(h.x,h.y,r*1.3,0,7);g.fill();g.globalAlpha=1}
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
  }else{shoe(p.x-d*17,p.y-10,0);shoe(f.x,f.y,-f.t*.9)}
  if(p.fx.board){g.fillStyle="#36c5ff";g.strokeStyle="#fff";g.lineWidth=3;g.beginPath();g.ellipse(p.x,p.y+2,78,11,-.06*d,0,7);g.fill();g.stroke()}
  /* testa */
  const im=pics[p.def.id];
  if(im.complete&&im.naturalWidth){
    const k=r*2.25/Math.max(im.naturalWidth,im.naturalHeight),w=im.naturalWidth*k,ht=im.naturalHeight*k;
    g.save();g.translate(h.x,h.y);
    if(p.fx.flat){g.translate(0,r*.55);g.scale(1.3,.5)}
    if(p.fx.bow)g.rotate(.55*d);
    if(p.def.id==="matteo-mazzanti"&&d>0)g.scale(-1,1);
    g.rotate(Math.max(-.14,Math.min(.14,p.vx/2600))*(p.def.id==="matteo-mazzanti"&&d>0?-1:1));
    g.drawImage(im,-w/2,-ht/2,w,ht);g.restore();
  }else{g.fillStyle=p.def.col;g.beginPath();g.arc(h.x,h.y,r,0,7);g.fill()}
  if(has(p)||p.kick>0){
    const hx=has(p)?ball.x-d*14:p.x+d*(r+34),hy=has(p)?ball.y+(p.y<FLOOR-12?14:-14):p.y-70;
    g.strokeStyle="#eab08a";g.lineWidth=12;g.lineCap="round";g.beginPath();g.moveTo(p.x+d*20,p.y-46);g.quadraticCurveTo(p.x+d*(r+22),p.y-40,hx,hy);g.stroke();
    g.fillStyle="#eab08a";g.beginPath();g.arc(hx,hy,10,0,7);g.fill()}
  const tag=p.fx.zap?"⚡":p.fx.bow?"🙇":p.fx.flat?"💫":p.fx.burn?"🔥":p.fx.high?"🌿":p.fx.slime?"🐛":p.fx.slow?"💤":p.fx.shrink?"🧪":p.fx.climb?"⛏️":p.fx.carry?"🛵":p.fx.king?"👑":p.fx.shield?"✝️":"";
  if(tag){g.font="30px sans-serif";g.fillText(tag,h.x,h.y-r-14)}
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
    if(e.kind==="cat")emoji("🐈",e.x,FLOOR-4-Math.abs(Math.sin(e.x/45))*14,62,e.dir>0);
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
    txt(p.def.name,x,44,32,"#fff",al);
    txt(p.meter>=1?`★ ${p.def.move.toUpperCase()} — ${p.cpu?"CPU":mode==="duo"&&i?"↓":"S"}`:p.def.move,x,92,18,p.meter>=1?"#d7d83a":"#98a398",al);
    const bw=300,bx=i?W-30-bw:30;
    g.fillStyle="rgba(0,0,0,.6)";g.fillRect(bx,54,bw,14);
    g.fillStyle=p.meter>=1&&Math.floor(performance.now()/180)%2?"#fff":p.def.col;
    g.fillRect(i?bx+bw*(1-p.meter):bx,54,bw*p.meter,14);
  });
}
function draw(){
  if(!bg)makeBg();
  g.save();
  if(shake>0)g.translate((Math.random()-.5)*shake*26,(Math.random()-.5)*shake*26);
  g.drawImage(bg,0,0);
  if(P.length){
    hud();drawGoal(0);drawGoal(1);
    P.forEach(drawPlayer);
    drawEffects();
    drawBall(ball.x,ball.y,ball.a);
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
let last=0,acc=0,toward=0;
function frame(t){
  acc+=Math.min(.05,(t-last)/1000||0);last=t;
  while(acc>=STEP){
    if(state==="play"||state==="goal"){update(STEP);for(const k in pressed)delete pressed[k];for(const k of["pk","ps","pl","pr","pj"])delete touch[k]}
    acc-=STEP;
  }
  draw();requestAnimationFrame(frame);
}

/* ---------- schermate ---------- */
const $=id=>document.getElementById(id);
function show(id){
  document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("on",s.id===id));
  document.body.classList.toggle("playing",id===null);
}
function goMenu(){state="menu";P=[];cup=null;show("menu");menuHeads()}
function menuHeads(){
  const list=ROSTER.filter(p=>p.id!==SECRET).sort(()=>Math.random()-.5).slice(0,7);
  $("heads").innerHTML=list.map(p=>`<img src="${IMG[p.id]||""}" alt="${p.name}">`).join("");
}
function togglePause(){
  if(state==="play"||state==="goal"){togglePause.was=state;state="pause";show("pause")}
  else if(state==="pause"){state=togglePause.was;show(null)}
}
const available=()=>ROSTER.filter(p=>p.id!==SECRET||unlocked);
const pickRandom=(excl=[])=>{const l=available().filter(p=>!excl.includes(p));return l[Math.floor(Math.random()*l.length)]};
function openSelect(){
  state="select";show("select");
  $("selTitle").textContent=mode==="duo"?`Giocatore ${picking+1}: scegli`:mode==="cup"?"Torneo: scegli il tuo Sgreener":"Scegli il giocatore";
  renderGrid();
}
function renderGrid(){
  $("grid").innerHTML="";
  ROSTER.forEach((p,i)=>{
    const lock=p.id===SECRET&&!unlocked,b=document.createElement("button");
    b.className="pl"+(i===cursor?" sel":"")+(lock?" locked":"");
    b.innerHTML=`<img src="${IMG[p.id]||""}" alt=""><span class="n">${lock?"?":p.num}</span><span>${lock?"???":p.nick}</span>`;
    b.onclick=()=>{cursor=i;tone(500,.05,"sine",.05);renderGrid()};
    b.ondblclick=confirmPick;
    $("grid").appendChild(b);
  });
  const p=ROSTER[cursor],lock=p.id===SECRET&&!unlocked;
  $("ok").disabled=lock;$("ok").style.opacity=lock?.4:1;
  $("info").innerHTML=lock?`<h3>Personaggio segreto</h3><p>Vinci il torneo per sbloccarlo.</p>`
    :`<h3>${p.name} · #${p.num} · ${p.role}</h3><b>★ ${p.move}</b><p>${p.desc}</p>`;
}
function confirmPick(){
  const p=ROSTER[cursor];if(p.id===SECRET&&!unlocked)return;
  if(mode==="duo"){
    picks[picking]=p;
    if(picking===0){picking=1;cursor=(cursor+1)%15;openSelect()}else startMatch(picks[0],picks[1]);
  }else if(mode==="cup"){
    const foes=available().filter(q=>q!==p).sort(()=>Math.random()-.5).slice(0,4);
    cup={me:p,foes,round:0};startMatch(p,foes[0]);
  }else startMatch(p,pickRandom([p]));
}
function finish(){
  state="end";const[a,b]=P,win=a.score>b.score?a:b,res=`${a.def.nick} ${a.score} – ${b.score} ${b.def.nick}`;
  let title=win.def.nick+" vince!",text=res,again="Rivincita";
  if(mode==="cup"){
    if(win===a){
      if(cup.round===3){title="Campione!";text=res+". Hai vinto il torneo.";again="Nuovo torneo";
        if(!unlocked){unlocked=true;store.set("bsecret","1");text+=" Hai sbloccato il personaggio segreto: Francesco Giordani."}}
      else{title="Passi il turno";text=res+`. Prossimo avversario: ${cup.foes[cup.round+1].name}.`;again="Continua"}
    }else{title="Eliminato";text=res+". Il torneo finisce qui.";again="Riprova"}
  }else if(mode==="cpu"){title=win===a?"Hai vinto!":"Hai perso"}
  $("endTitle").textContent=title;$("endText").textContent=text;$("again").textContent=again;
  show("end");
}
$("again").onclick=()=>{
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
document.querySelectorAll("#hudbtn button").forEach(b=>b.addEventListener("click",()=>b.blur()));
renderDiff();menuHeads();requestAnimationFrame(frame);
