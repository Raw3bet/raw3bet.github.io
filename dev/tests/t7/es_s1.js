
{
const BASE='';window.SA=1;
// ================= version indépendante : relais public (MQTT sur WebSocket), sans compte =================
const SA_BROKERS=window.SA_BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const SA_NS='pokerclubfr7/v1/';
// une connexion par relais ; on se connecte à TOUS les relais en même temps et on publie sur tous :
// deux téléphones se retrouvent même si l'un d'eux n'arrive pas à joindre un des relais
function saConn(url,onMsg){
 const enc=new TextEncoder(),dec=new TextDecoder();let ws=null,ok=false,buf=new Uint8Array(0),pid=1,tries=0,timer=null,rx=Date.now();const subs=new Set(),wait=[];
 const vlen=n=>{const o=[];do{let b=n%128;n=Math.floor(n/128);if(n>0)b|=128;o.push(b);}while(n>0);return o;};
 const str=s=>{const b=enc.encode(s);return[b.length>>8,b.length&255,...b];};
 const pkt=(h,body)=>{const L=vlen(body.length),a=new Uint8Array(1+L.length+body.length);a[0]=h;a.set(L,1);a.set(body,1+L.length);return a;};
 const send=a=>{if(ws&&ws.readyState===1)try{ws.send(a);}catch(e){}};
 const subPkt=t=>{const id=pid++&65535||1;return pkt(0x82,new Uint8Array([id>>8,id&255,...str(t),0]));};
 function onData(d){rx=Date.now();const n=new Uint8Array(buf.length+d.length);n.set(buf);n.set(d,buf.length);buf=n;
  for(;;){if(buf.length<2)return;let m=1,v=0,i=1,b;do{if(i>=buf.length)return;b=buf[i++];v+=(b&127)*m;m*=128;}while(b&128);
   if(buf.length<i+v)return;const h=buf[0],body=buf.subarray(i,i+v);buf=buf.slice(i+v);const ty=h>>4;
   if(ty===2){if(body[1]===0){ok=true;tries=0;for(const t of subs)send(subPkt(t));wait.splice(0).forEach(f=>f());}}
   else if(ty===3){const tl=(body[0]<<8)|body[1],t=dec.decode(body.subarray(2,2+tl));let p=2+tl;if((h>>1)&3)p+=2;try{onMsg(t,dec.decode(body.subarray(p)));}catch(e){}}}}
 function connect(){if(ws)return;clearTimeout(timer);let s;try{s=new WebSocket(url,'mqtt');}catch(e){retry();return;}ws=s;s.binaryType='arraybuffer';
  const to=setTimeout(()=>{if(!ok&&ws===s){try{s.close();}catch(e){}}},8000);
  s.onopen=()=>{rx=Date.now();send(pkt(0x10,new Uint8Array([...str('MQTT'),4,2,0,30,...str('pk'+Math.random().toString(36).slice(2,12))])));};
  s.onmessage=e=>onData(new Uint8Array(e.data));
  s.onclose=s.onerror=()=>{clearTimeout(to);if(ws!==s)return;ws=null;ok=false;buf=new Uint8Array(0);retry();};}
 function retry(){tries++;clearTimeout(timer);timer=setTimeout(connect,Math.min(5000,400*tries));}
 setInterval(()=>{if(!ok)return;if(Date.now()-rx>45000&&ws){const s=ws;ws=null;ok=false;buf=new Uint8Array(0);try{s.close();}catch(e){}retry();return;}send(new Uint8Array([0xC0,0]));},15000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(ws&&ws.readyState>1){ws=null;ok=false;}if(!ws)connect();else if(ok)send(new Uint8Array([0xC0,0]));}});
 addEventListener('online',()=>{if(!ws)connect();});
 connect();
 return{url,get ok(){return ok;},onReady:f=>wait.push(f),sub(t){subs.add(t);if(ok)send(subPkt(t));},unsub(t){subs.delete(t);},
  pub(t,p,ret){if(!ok)return false;send(pkt(ret?0x31:0x30,new Uint8Array([...str(t),...p])));return true;}};}
function saMqtt(){const enc=new TextEncoder();const subs=new Map(),seen=new Map();
 const wm=(pat,t)=>{const a=pat.split('/'),b=t.split('/');if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!=='+'&&a[i]!==b[i])return false;return true;};
 const onMsg=(t,s)=>{let f=subs.get(t);if(!f)for(const[k,v]of subs)if(k.includes('+')&&wm(k,t)){f=v;break;}if(!f)return;const k=t+'|'+s.slice(0,64)+'|'+s.length;// le même message arrive par plusieurs relais : on ne le traite qu'une fois
  const now=Date.now();if(seen.has(k)&&now-seen.get(k)<20000)return;seen.set(k,now);if(seen.size>3000){for(const[q,v]of seen)if(now-v>20000)seen.delete(q);}f(s,t);};
 const C=SA_BROKERS.map(u=>saConn(u,onMsg));const any=()=>C.some(c=>c.ok);
 return{ready:()=>any()?Promise.resolve(true):new Promise(r=>{let done=false;const fin=v=>{if(!done){done=true;r(v);}};C.forEach(c=>c.onReady(()=>fin(true)));setTimeout(()=>fin(any()),15000);}),
  sub(t,f){subs.set(t,f);C.forEach(c=>c.sub(t));},unsub(t){subs.delete(t);C.forEach(c=>c.unsub(t));},
  pub(t,s){const p=enc.encode(s);let n=0;for(const c of C)if(c.pub(t,p))n++;return n>0;},pubR(t,s){const p=enc.encode(s);let n=0;for(const c of C)if(c.pub(t,p,1))n++;return n>0;},get ok(){return any();},get n(){return C.filter(c=>c.ok).length;}};}
let SA_MQ=null;
function saRoom(){if(!SA_MQ)SA_MQ=saMqtt();const mq=SA_MQ,meId=Math.random().toString(36).slice(2,10);
 return{join:async name=>{if(!await mq.ready()){const e=new Error('offline');e.code='unavailable';throw e;}
  const topic=SA_NS+name;let pres={},alive=true;const peers=new Map(),lis={},pl=[];
  let seq=0;const post=o=>mq.pub(topic,JSON.stringify(Object.assign({from:meId,q:++seq+'.'+Date.now().toString(36)},o)));
  const all=()=>[{peer:meId,presence:pres,sameTab:true,isMe:true},...peers.values()];const fire=()=>pl.forEach(f=>f({peers:all(),joined:[],left:[],updated:[]}));
  mq.sub(topic,s=>{let d;try{d=JSON.parse(s);}catch(e){return;}if(!d||d.from===meId)return;
   if(d.k==='p'){const old=peers.get(d.from);peers.set(d.from,{peer:d.from,presence:d.p||{},sameTab:false,isMe:false,t:Date.now()});if(!old||JSON.stringify(old.presence)!==JSON.stringify(d.p))fire();}
   else if(d.k==='x'){if(peers.delete(d.from))fire();}
   else if(d.k==='e'&&lis[d.t])lis[d.t].forEach(f=>f({peer:d.from,sameTab:false,isMe:false,data:d.d}));});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&alive&&pres.app){post({k:'p',p:pres});setTimeout(()=>{if(alive&&pres.app)post({k:'p',p:pres});},1200);}});
  const iv=setInterval(()=>{if(!alive)return;if(pres.app)post({k:'p',p:pres});const now=Date.now();let ch=false;for(const[k,v]of peers)if(now-v.t>7000){peers.delete(k);ch=true;}if(ch)fire();},1500);
  return{emit:async(t,d)=>{if(!post({k:'e',t,d})){const e=new Error('offline');e.code='unavailable';throw e;}},on:(t,f)=>{(lis[t]=lis[t]||[]).push(f);return()=>{};},
   presence:async p=>{pres=Object.assign({},pres,p);post({k:'p',p:pres});},onPeers:f=>{pl.push(f);setTimeout(fire,0);return()=>{};},peers:all,connected:()=>mq.ok,
   leave:async()=>{alive=false;clearInterval(iv);post({k:'x'});mq.unsub(topic);}};}};}
// appli installable
if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{});});}).catch(()=>{}));
window.saInstall=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.saInstall=e;const b=document.getElementById('sainst');if(b)b.hidden=false;});

// 7-card evaluator: cards 0..51, rank = c>>2 (0=2 .. 12=A), suit = c&3
function evalHand(cs){ // cs array of 7
  const rc=new Array(13).fill(0), sc=[0,0,0,0], sm=[0,0,0,0]; let rm=0;
  for(const c of cs){const r=c>>2,s=c&3;rc[r]++;sc[s]++;sm[s]|=1<<r;rm|=1<<r;}
  const straight=m=>{ if((m&0x100F)===0x100F) {/*wheel candidate*/} for(let h=12;h>=4;h--){const mk=0x1F<<(h-4);if((m&mk)===mk)return h;} if((m&0x100F)===0x100F)return 3; return -1;};
  for(let s=0;s<4;s++) if(sc[s]>=5){const st=straight(sm[s]); if(st>=0) return 8<<20|st; let k=0,v=0;for(let r=12;r>=0&&k<5;r--) if(sm[s]>>r&1){v=v<<4|r;k++;} return 5<<20|v;}
  let quad=-1,trips=[],pairs=[],singles=[];
  for(let r=12;r>=0;r--){const n=rc[r]; if(n===4)quad=r; else if(n===3)trips.push(r); else if(n===2)pairs.push(r); else if(n===1)singles.push(r);}
  if(quad>=0){let k=-1;for(let r=12;r>=0;r--) if(r!==quad&&rc[r]){k=r;break;} return 7<<20|quad<<4|k;}
  if(trips.length&&(trips.length>1||pairs.length)){const t=trips[0];const p=trips.length>1?Math.max(trips[1],pairs[0]??-1):pairs[0];return 6<<20|t<<4|p;}
  const st=straight(rm); if(st>=0) return 4<<20|st;
  if(trips.length){const k=[...pairs,...singles].sort((a,b)=>b-a);return 3<<20|trips[0]<<8|k[0]<<4|k[1];}
  if(pairs.length>=2){const k=[...pairs.slice(2),...singles].sort((a,b)=>b-a);return 2<<20|pairs[0]<<8|pairs[1]<<4|k[0];}
  if(pairs.length){return 1<<20|pairs[0]<<12|singles[0]<<8|singles[1]<<4|singles[2];}
  return singles[0]<<16|singles[1]<<12|singles[2]<<8|singles[3]<<4|singles[4];
}

// ---- ENGINE (shared with page) ----
const R='AKQJT98765432';
function name(k){const i=Math.floor(k/13),j=k%13;return i===j?R[i]+R[i]:i<j?R[i]+R[j]+'s':R[j]+R[i]+'o';}
function combos(k){const i=Math.floor(k/13),j=k%13,ri=12-i,rj=12-j,out=[];
 if(i===j){for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)out.push([ri*4+a,ri*4+b]);}
 else if(i<j){for(let s=0;s<4;s++)out.push([ri*4+s,rj*4+s]);}
 else{for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(a!==b)out.push([rj*4+a,ri*4+b]);}
 return out;}
let EQ,W,CMB,ORDER,RANKPCT;
function init(b64){
  const bin=typeof atob!=='undefined'?Uint8Array.from(atob(b64),c=>c.charCodeAt(0)):new Uint8Array(Buffer.from(b64,'base64'));
  const u=new Uint16Array(bin.buffer,bin.byteOffset,169*169);EQ=new Float64Array(169*169);for(let i=0;i<u.length;i++)EQ[i]=u[i]/10000;
  CMB=[];for(let k=0;k<169;k++)CMB.push(combos(k));
  W=new Float64Array(169*169);
  for(let a=0;a<169;a++){const x=CMB[a][0];for(let b=0;b<169;b++){let n=0;for(const y of CMB[b])if(y[0]!==x[0]&&y[0]!==x[1]&&y[1]!==x[0]&&y[1]!==x[1])n++;W[a*169+b]=n;}}
  // order by equity vs random
  const ev=[];for(let a=0;a<169;a++){let s=0,t=0;for(let b=0;b<169;b++){s+=W[a*169+b]*EQ[a*169+b];t+=W[a*169+b];}ev.push(s/t);}
  ORDER=[...Array(169).keys()].sort((a,b)=>ev[b]-ev[a]);
  RANKPCT=new Float64Array(169);let c=0;for(const k of ORDER){c+=CMB[k].length;RANKPCT[k]=c/1326*100;}
}
function topRange(pct){const r=new Float64Array(169);for(const k of ORDER)if(RANKPCT[k]-CMB[k].length/1326*100<pct-1e-9)r[k]=1;return r;}
function pct(r){let c=0;for(let k=0;k<169;k++)c+=r[k]*CMB[k].length;return c/1326*100;}
// eq of hand a vs range r (with removal); returns [eq, weight]
function eqVs(a,r){let s=0,t=0;const o=a*169;for(let b=0;b<169;b++){if(!r[b])continue;const w=r[b]*W[o+b];s+=w*EQ[o+b];t+=w;}return [t?s/t:0.5,t];}
// game: S stack, c[] investments per seat, hero seat, callers ordered seats, restrict{seat:range}, bf
function solve(g,iters=80){
  const {S,c,hero,callers,restrict={},bf=1}=g;const tot=c.reduce((a,b)=>a+b,0);
  const H=new Float64Array(169).fill(1);const C=callers.map(j=>{const r=topRange(20);if(restrict[j])for(let k=0;k<169;k++)r[k]=Math.min(r[k],restrict[j][k]);return r;});
  let res;
  const brHero=()=>{const ev=new Float64Array(169);
    for(let h=0;h<169;h++){let pf=1,e=0;
      callers.forEach((j,ix)=>{const [q,t]=eqVs(h,C[ix]);const all=restrict[j]?eqVs(h,restrict[j])[1]:1326-(CMB[h].length?0:0);const tw=restrict[j]?all:sumW(h);
        const pc=tw?t/tw:0;const pot=2*S+tot-c[hero]-c[j];const win=pot-(S-c[hero]),lose=-(S-c[hero]);
        e+=pf*pc*(q*win+(1-q)*lose*bf);pf*=(1-pc);});
      e+=pf*tot;ev[h]=e;}
    return ev;};
  const brCall=(ix)=>{const j=callers[ix];const ev=new Float64Array(169);
    for(let b=0;b<169;b++){const [q]=eqVs(b,H);const pot=2*S+tot-c[hero]-c[j];ev[b]=q*(pot-(S-c[j]))+(1-q)*(-(S-c[j]))*bf;if(restrict[j]&&!restrict[j][b])ev[b]=-1e9;}
    return ev;};
  for(let t=1;t<=iters;t++){const a=1/(t+1);
    const eh=brHero();for(let k=0;k<169;k++)H[k]+=((eh[k]>0?1:0)-H[k])*a;
    callers.forEach((j,ix)=>{const ec=brCall(ix);for(let k=0;k<169;k++)C[ix][k]+=((ec[k]>0?1:0)-C[ix][k])*a;});
  }
  const eh=brHero();const hero01=new Float64Array(169);for(let k=0;k<169;k++)hero01[k]=eh[k]>0?1:0;
  const Hs=H.slice();H.set(hero01);
  const callR=callers.map((j,ix)=>{const ec=brCall(ix);const r=new Float64Array(169);for(let k=0;k<169;k++)r[k]=ec[k]>0?1:0;return {seat:j,range:r,ev:ec};});
  return {push:hero01,pushEV:eh,calls:callR};
}
const SW=new Float64Array(169);function sumW(h){if(!SW[h]){let t=0;for(let b=0;b<169;b++)t+=W[h*169+b];SW[h]=t;}return SW[h];}

// ================= cerveau : description des mains, tirages, ranges, robot expert, coach =================
// dépend de : evalHand, init/solve/topRange/pct/RANKPCT (moteur Nash)
const RN=['2','3','4','5','6','7','8','9','10','jota','reina','rey','as'];
const RNP=['doses','treses','cuatros','cincos','seises','sietes','ochos','nueves','dieces','jotas','reinas','reyes','ases'];
const SUN=['tréboles','diamantes','corazones','picas'];
const CATN=['Carta alta','Pareja','Doble pareja','Trío','Escalera','Color','Full','Póker','Escalera de color'];
const CATX=["ninguna combinación: cuenta la carta más alta",'dos cartas del mismo valor','dos parejas distintas','tres cartas del mismo valor','cinco cartas consecutivas','cinco cartas del mismo palo','un trío y una pareja','cuatro cartas del mismo valor','cinco cartas consecutivas, todas del mismo palo'];
const deDe=r=>'de '+RNP[r];
function best5(c){if(c.length<=5)return{v:evalHand(c),five:c.slice()};let best=-1,bf=null;const n=c.length;
 const rec=(s,arr)=>{if(arr.length===5){const f=arr.map(i=>c[i]),v=evalHand(f);if(v>best){best=v;bf=f;}return;}for(let i=s;i<n;i++){arr.push(i);rec(i+1,arr);arr.pop();}};rec(0,[]);return{v:best,five:bf};}
function describe(v,five){const cat=v>>20;
 switch(cat){
  case 8:{const h=v&15;return h===12?'Escalera real':'Escalera de color al '+RN[h];}
  case 7:return 'Póker '+deDe((v>>4)&15);
  case 6:return 'Full de '+RNP[(v>>4)&15]+' y '+RNP[v&15];
  case 5:return 'Color al '+RN[(v>>16)&15];
  case 4:return 'Escalera al '+RN[v&15];
  case 3:return 'Trío '+deDe((v>>8)&15);
  case 2:return 'Doble pareja de '+RNP[(v>>8)&15]+' y '+RNP[(v>>4)&15];
  case 1:return 'Pareja '+deDe((v>>12)&15);
  default:return 'Carta alta: '+RN[(v>>16)&15];}}
// cartes d'une combinaison, dans l'ordre de lecture (groupes puis hauteur)
function sortFive(f){const cnt={};for(const c of f)cnt[c>>2]=(cnt[c>>2]||0)+1;return f.slice().sort((a,b)=>(cnt[b>>2]-cnt[a>>2])||((b>>2)-(a>>2)));}
// pourquoi A bat B (scores 7 cartes)
function whyWins(va,vb,fa,fb){const ca=va>>20,cb=vb>>20;
 if(ca!==cb)return `${CATN[ca]==='Full'?'Un full':CATN[ca]==='Póker'?'Un póker':CATN[ca]==='Trío'?'Un trío':CATN[ca]==='Escalera'?'Una escalera':CATN[ca]==='Color'?'Un color':CATN[ca]==='Pareja'?'Una pareja':CATN[ca]==='Doble pareja'?'Una doble pareja':CATN[ca]==='Escalera de color'?'Una escalera de color':'La carta alta'} gana a ${({0:'una simple carta alta',1:'una pareja',2:'una doble pareja',3:'un trío',4:'una escalera',5:'un color',6:'un full',7:'un póker'})[cb]}.`;
 const ra=sortFive(fa).map(c=>c>>2),rb=sortFive(fb).map(c=>c>>2);
 for(let i=0;i<5;i++)if(ra[i]!==rb[i]){
  if(ca===1&&i<2||ca===2&&i<4||ca===3&&i<3||ca===6||ca===7&&i<4)return `Mismo tipo de jugada, pero más alta: ${RN[ra[i]]} contra ${RN[rb[i]]}.`;
  if(ca===4||ca===8)return `Los dos tienen escalera: gana la más alta (${RN[ra[0]===12&&ra[1]===3?3:ra[0]]} contra ${RN[rb[0]===12&&rb[1]===3?3:rb[0]]}).`;
  return `Misma jugada: desempata la carta acompañante (el «kicker»): ${RN[ra[i]]} contra ${RN[rb[i]]}.`;}
 return 'Exactamente la misma mano: el bote se divide.';}
// tirages
function draws(hole,board){if(board.length<3||board.length>4)return{fd:false,sd:null,outs:0};const all=hole.concat(board);
 const sc=[0,0,0,0];for(const c of all)sc[c&3]++;let fd=false;for(let s=0;s<4;s++)if(sc[s]===4&&hole.some(c=>(c&3)===s))fd=true;
 const has=new Set(all.map(c=>c>>2));
 const st5=set=>{const L=r=>r<0?12:r;for(let h=12;h>=3;h--){let ok=true;for(let k=0;k<5;k++)if(!set.has(L(h-k))){ok=false;break;}if(ok)return true;}return false;};
 let sd=null,outsR=0,shared=false;const oR=[];if(!st5(has)){for(let r=0;r<13;r++){if(has.has(r))continue;const s2=new Set(has);s2.add(r);if(st5(s2)){
   // la quinte doit utiliser une carte du joueur
   const sb=new Set(board.map(c=>c>>2));sb.add(r);if(!st5(sb)){outsR++;oR.push(r);}else shared=true;}}}
 if(outsR>=2)sd=(oR.length===2&&(Math.abs(oR[1]-oR[0])===5||oR.includes(12)&&oR.includes(4)))?'oesd':'dgut';else if(outsR===1)sd='gut';
 let outs=(fd?9:0)+(sd==='oesd'||sd==='dgut'?8:sd==='gut'?4:0);if(fd&&sd)outs-=sd==='gut'?1:2;
 return{fd,sd,outs,shared};}
function drawText(d){const p=[];if(d.fd)p.push('proyecto de color');if(d.sd==='oesd')p.push('proyecto de escalera abierta');if(d.sd==='dgut')p.push('doble proyecto de escalera interna');if(d.sd==='gut')p.push('proyecto de escalera interna');return p.join(' + ');}
// ---- combinaisons 1326 et classes ----
const ALLC=[];for(let a=0;a<52;a++)for(let b=a+1;b<52;b++)ALLC.push([a,b]);
function clsOf(c){const ra=c[0]>>2,rb=c[1]>>2,hi=Math.max(ra,rb),lo=Math.min(ra,rb),i=12-hi,j=12-lo;if(ra===rb)return i*13+i;return (c[0]&3)===(c[1]&3)?i*13+j:j*13+i;}
const ALLCLS=ALLC.map(clsOf);
// ---- Nash heads-up (cache) ----
const NC=new Map();
function nashHU(S){S=Math.max(1,Math.min(25,Math.round(S*2)/2));if(!NC.has(S))NC.set(S,solve({S,c:[0.5,1],hero:0,callers:[1]},60));return NC.get(S);}
const RSC=new Map();
function restealHU(S,open){S=Math.max(2,Math.min(25,Math.round(S*2)/2));open=Math.max(2,Math.min(S,Math.round(open*2)/2));const k=S+'|'+open;
 if(!RSC.has(k)){const r=S<=open+0.01?null:solve({S,c:[open,1],hero:1,callers:[0],restrict:{0:topRange(70)}},60);RSC.set(k,r);}return RSC.get(k);}
// ---- range d'un joueur d'après ses actions publiques ----
// log : [{f,a,st,x (mise totale de la rue après l'action), toCall, lvl (relances préflop avant), eff (BB)}]
function prePct(e){const allin=e.allin;
 if(e.a==='r'){if(e.lvl===0)return allin?pct(nashHU(e.eff).push):78;if(e.lvl===1)return allin?Math.max(10,Math.min(35,pct(nashHU(e.eff).push)*0.55)):16;if(e.lvl===2)return allin?8:6;return 3.5;}
 if(e.a==='c'){if(e.lvl===0)return 92;if(e.lvl===1)return allin?Math.max(8,pct(nashHU(e.eff).calls[0].range)):62;if(e.lvl===2)return allin?12:26;return 7;}
 return 100;}
function rangeOf(log,seat,boards,known){const kn=new Set(known);const w=new Float64Array(1326);
 for(let i=0;i<1326;i++){const c=ALLC[i];w[i]=kn.has(c[0])||kn.has(c[1])?0:1;}
 let pc=100,capTop=0;
 for(const e of log)if(e.f===seat&&e.st===0){pc=Math.min(pc,prePct(e));if((e.a==='c'&&e.lvl===0)||(e.a==='k'&&e.lvl===0))capTop=Math.max(capTop,e.a==='c'?14:22);if(e.a==='c'&&e.lvl>=1)capTop=Math.max(capTop,e.lvl===1?6:2);}
 for(let i=0;i<1326;i++)if(w[i]){const p=RANKPCT[ALLCLS[i]];if(p>pc)w[i]*=0.03;else if(p<=capTop)w[i]*=0.35;}
 for(const e of log){if(e.f!==seat||e.st===0||e.a==='f')continue;const bd=boards[e.st];if(!bd)continue;
  const idx=[],sc=[];let tot=0;for(let i=0;i<1326;i++)if(w[i]){const c=ALLC[i];if(bd.includes(c[0])||bd.includes(c[1])){w[i]=0;continue;}idx.push(i);sc.push(evalHand(c.concat(bd)));tot+=w[i];}
  const ord=idx.map((x,k)=>k).sort((a,b)=>sc[a]-sc[b]);let cum=0;const pctl=new Float64Array(idx.length);for(const k of ord){cum+=w[idx[k]];pctl[k]=cum/tot;}
  for(let k=0;k<idx.length;k++){const i=idx[k],s=pctl[k],dr=e.st<3&&draws(ALLC[i],bd).outs>=8;let m=1;
   m=actW(e.a,s,dr,e.toCall>0,(e.x||0)/Math.max(1,e.pot||1));
   w[i]*=m;}}
 return w;}
// équité contre une range (Monte-Carlo)
function eqVsRange(hole,board,w,it){const used=new Set(hole.concat(board));const cum=[],ids=[];let t=0;
 for(let i=0;i<1326;i++)if(w[i]>0){const c=ALLC[i];if(used.has(c[0])||used.has(c[1]))continue;t+=w[i];cum.push(t);ids.push(i);}
 if(!t)return 0.5;let win=0;const deck=[];for(let c=0;c<52;c++)if(!used.has(c))deck.push(c);
 for(let n=0;n<it;n++){let r=Math.random()*t,lo=0,hi=cum.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cum[m]<r)lo=m+1;else hi=m;}const o=ALLC[ids[lo]];
  const b=board.slice();let g=0;while(b.length<5&&g<60){g++;const c=deck[(Math.random()*deck.length)|0];if(c===o[0]||c===o[1]||b.includes(c))continue;b.push(c);}
  const a=evalHand(hole.concat(b)),v=evalHand(o.concat(b));win+=a>v?1:a===v?0.5:0;}
 return win/it;}
// poids d'une action après le flop selon la force relative s (0..1) de la main :
// une relance (face à une mise) est presque toujours de la valeur ; une grosse mise est polarisée ; une petite mise est large
function actW(a,s,dr,raise,size){if(a==='r'){if(raise)return s>0.8?1:s>0.62?0.4:dr?0.22:0.03;
  if(size>=0.6)return s>0.62?1:dr?0.7:s>0.35?0.18:0.1;return s>0.55?1:dr?0.9:0.5;}
 if(a==='c')return s>0.93?0.45:s>0.35?1:dr?0.9:0.12;if(a==='k')return s>0.85?0.4:1;return 1;}
// ---- politique experte ----
// v : {hole,board,st,stack,stackO,bet,betO,pot,bb,sb,btn,lastRaise,log,me,range,stats,agg}
function policy(v){const toCall=Math.max(0,Math.min(v.betO-v.bet,v.stack)),T=v.pot+v.bet+Math.min(v.betO,v.bet+v.stack),maxTo=v.bet+v.stack,eff=Math.min(v.stack+v.bet,v.stackO+v.betO)/v.bb;
 const canR=v.stack>toCall&&v.stackO>0,minTo=Math.min(maxTo,v.betO+Math.max(v.lastRaise,v.bb));
 const R=(to,p,why)=>{to=Math.round(to);if(to>=maxTo*0.8)to=maxTo;to=Math.max(minTo,Math.min(maxTo,to));return{a:'r',to,p,why,allin:to>=maxTo,bet:toCall===0};};
 const F=(p,why)=>({a:toCall>0?'f':'k',p,why}),C=(p,why)=>({a:toCall>0?'c':'k',p,why});
 const out=[];const info={toCall,T,req:toCall>0?toCall/(T+toCall):0,eff};
 if(v.st===0){const cls=clsOf(v.hole),p=RANKPCT[cls];info.p=p;
  const lvl=v.log.filter(e=>e.st===0&&e.a==='r').length;const first=v.log.filter(e=>e.st===0).length===0;
  const facingAllin=v.stackO===0||toCall>=v.stack;
  if(facingAllin&&toCall>0){const eq=eqVsRange(v.hole,[],v.range,1500);info.eq=eq;
   return fin(eq>info.req?[C(1,`${pc(eq)} de probabilidades contra sus manos probables; se necesita ${pc(info.req)} para pagar.`)]:[F(1,`${pc(eq)} de probabilidades: insuficiente, se necesita ${pc(info.req)}.`)],info);}
  if(eff<=16){
   if(v.btn&&first){const N=nashHU(eff);info.nash=pct(N.push);return fin(N.push[cls]?[R(maxTo,1,`Con ${f1(eff)} BB, la estrategia Nash va all-in con el ${f1(pct(N.push))} % de las manos, incluida esta.`)]:[F(1,`Con ${f1(eff)} BB, la estrategia Nash no juega esta mano (solo el top ${f1(pct(N.push))} %).`)],info);}
   if(!v.btn&&lvl===0){const N=nashHU(eff),lim=pct(N.push)*0.5;return fin(p<=lim&&canR?[R(maxTo,1,`Tras un simple «call» del botón, se va all-in con las mejores manos (top ${f1(lim)} %).`)]:[C(1,'Vemos el flop gratis.')],info);}
   if(lvl===1&&toCall>0){const rs=restealHU(eff,v.betO/v.bb);if(rs){info.nash=pct(rs.push);if(rs.push[cls]&&canR)return fin([R(maxTo,1,`Resteal: contra una subida, all-in con el top ${f1(pct(rs.push))} % con ${f1(eff)} BB.`)],info);}
    const eq=eqVsRange(v.hole,[],v.range,900);info.eq=eq;return fin(eq>info.req+0.08?[C(1,`Buen precio: ${pc(eq)} de probabilidades frente al ${pc(info.req)} necesario.`)]:[F(1,'Mano demasiado débil para pagar o ir all-in.')],info);}
  }
  if(v.btn&&first){if(p<=72)out.push(R(2.5*v.bb,p<=5?0.88:1,`Subida estándar: en el botón en heads-up, se abre con un 70 % de las manos aprox.`));if(p<=5)out.push(C(0.12,'Trampa ocasional.'));
   if(p>72&&p<=88){out.push(C(0.35,'Mano marginal: un «limp» de vez en cuando.'));out.push(F(0.65,'Mano demasiado débil para subir.'));}if(p>88)out.push(F(1,'Mano demasiado débil: la tiramos.'));return fin(out,info);}
  if(!v.btn&&lvl===0){if(p<=28&&canR)out.push(R(4*v.bb,1,'Mano fuerte: subimos para castigar el «limp».'));else if(p>=55&&p<=75&&canR){out.push(R(4*v.bb,0.15,'Subida de farol ocasional.'));out.push(C(0.85,'Vemos el flop gratis.'));}else out.push(C(1,'Vemos el flop gratis.'));return fin(out,info);}
  const r=v.betO/v.bb;
  if(lvl===1){const callP=Math.max(25,Math.min(82,82-10*(r-2)));
   if(p<=8&&canR)out.push(v.betO*3>=0.35*maxTo?R(maxTo,1,'Mano premium: subida all-in.'):R(v.betO*3,1,'Mano premium: resubida (3-bet) por valor.'));
   else if(p<=callP){if(p>=30&&p<=45&&canR){out.push(R(v.betO*3,0.2,'3-bet de farol ocasional.'));out.push(C(0.8,`Defensa: pagamos con el top ${f1(callP)} % frente a este tamaño.`));}else out.push(C(1,`Defensa: pagamos con el top ${f1(callP)} % frente a una subida a ${f1(r)} BB.`));}
   else out.push(F(1,`Fuera del top ${f1(callP)} % que defendemos frente a esta subida.`));return fin(out,info);}
  if(lvl===2){if(eff<40||toCall>=0.35*v.stack){if(p<=4.5&&canR)out.push(R(maxTo,1,'Contra un 3-bet, all-in con las mejores manos.'));else if(p<=10&&toCall<0.35*v.stack)out.push(C(1,'Pagamos para ver el flop.'));else out.push(F(1,'Mano no lo bastante fuerte contra una resubida.'));}
   else{if(p<=3&&canR)out.push(R(v.betO*2.3,1,'4-bet por valor.'));else if(p<=22){if(p>=12&&p<=20&&canR){out.push(R(v.betO*2.3,0.1,'4-bet de farol poco frecuente.'));out.push(C(0.9,'Pagamos el 3-bet.'));}else out.push(C(1,'Pagamos el 3-bet.'));}else out.push(F(1,'Mano no lo bastante fuerte contra un 3-bet.'));}
   return fin(out,info);}
  if(p<=2.5&&canR)out.push(R(maxTo,1,'Mano monstruo: all-in.'));else{const eq=eqVsRange(v.hole,[],v.range,900);info.eq=eq;out.push(eq>info.req?C(1,'Las cuotas del bote justifican pagar.'):F(1,'Demasiado caro contra un rango tan fuerte.'));}
  return fin(out,info);}
 // ---- après le flop ----
 const eq=eqVsRange(v.hole,v.board,v.range,700);info.eq=eq;const d=draws(v.hole,v.board);info.dr=d;
 const fr=v.stats?v.stats.foldRate:0.45,ag=v.stats?v.stats.aggr:0.35,boost=Math.max(-0.12,Math.min(0.2,(fr-0.45)*0.7));
 const bet=(f,p,why)=>R(v.betO+f*(T+toCall),p,why);
 const pfa=v.log.filter(e=>e.st===0&&e.a==='r').slice(-1)[0];const iAgg=pfa&&pfa.f===v.me;const firstStreetBet=v.log.filter(e=>e.st===v.st&&e.a==='r').length===0;
 if(toCall===0){
  if(eq>0.85){out.push(bet(v.st===3?0.9:0.75,0.8,`Mano muy fuerte (${pc(eq)}): apostamos fuerte por valor.`));out.push(C(0.2,'Trampa: dejamos que el rival apueste.'));}
  else if(eq>0.67){out.push(bet(0.6,0.85,`Mano fuerte (${pc(eq)}): apuesta de valor, las manos peores pagan.`));out.push(C(0.15,'Control del bote.'));}
  else if(eq>0.52){out.push(bet(0.4,0.5,'Apuesta pequeña de protección y de valor.'));out.push(C(0.5,'Mano media: controlamos el tamaño del bote.'));}
  else if(d.outs>=8&&v.st<3){out.push(bet(0.6,0.62+boost/2,`Semifarol: ${drawText(d)} (${d.outs} outs), podemos ganar ya o ligar la jugada.`));out.push(C(0.38-boost/2,'Tomamos la carta gratis.'));}
  else if(iAgg&&v.st===1&&firstStreetBet){const p0=Math.max(0.2,Math.min(0.85,0.55+boost));out.push(bet(0.33,p0,'Apuesta de continuación: subimos antes del flop, una apuesta pequeña suele bastar.'));out.push(C(1-p0,'Sin apuesta de continuación en esta mesa.'));}
  else{const p0=Math.max(0.05,Math.min(0.45,(v.st===3?0.22:0.16)+boost));out.push(bet(0.66,p0,`Farol: el rival se retira a menudo (${pc(fr)}).`));out.push(C(1-p0,'Mano débil: pasamos.'));}
 }else{const req=info.req,impl=v.st<3&&d.outs>=8?0.06:0,adj=(ag-0.35)*0.15;
  if(eq>0.82&&canR){out.push(R(v.betO*3,0.6,`Mano muy fuerte (${pc(eq)}): resubimos por valor.`));out.push(C(0.4,'Pagamos para tender una trampa.'));}
  else if(eq>0.66&&canR&&v.st<3){out.push(R(v.betO*3,0.25,'Subida de valor/protección.'));out.push(C(0.75,`Equity ${pc(eq)} > ${pc(req)} necesario: pagamos.`));}
  else if(eq+impl>req+0.06){if(d.outs>=8&&canR&&v.st<3){out.push(R(v.betO*3,0.15,'Semifarol subiendo.'));out.push(C(0.85,`Pagamos: ${drawText(d)}, ${d.outs} outs.`));}else out.push(C(1,`${pc(eq)} de probabilidades contra sus manos probables, se necesita ${pc(req)}: pagamos.`));}
  else if(eq+impl>req-0.05-adj){const p0=Math.max(0.2,Math.min(0.8,0.55+adj*3));out.push(C(p0,'Decisión ajustada: defendemos una parte de las veces.'));out.push(F(1-p0,`Equity algo justa (${pc(eq)} para ${pc(req)} necesario).`));}
  else{out.push(F(canR&&v.st<3?0.95:1,`${pc(eq)} de probabilidades, se necesita ${pc(req)}: nos retiramos.`));if(canR&&v.st<3)out.push(R(v.betO*3,0.05,'Farol-subida muy poco frecuente.'));}}
 return fin(out,info);}
const pc=x=>Math.round(x*100)+' %',f1=x=>(Math.round(x*10)/10).toLocaleString('es-ES');
function fin(o,info){if(info&&info.toCall===0)for(const x of o)if(x.a==='f'){x.a='k';x.why='No hay nada que pagar: pasamos (check), nunca nos retiramos gratis.';}const t=o.reduce((a,b)=>a+b.p,0)||1;o.forEach(x=>x.p/=t);o.sort((a,b)=>b.p-a.p);return{opts:o,info};}
function pick(pol){let r=Math.random();for(const o of pol.opts){r-=o.p;if(r<=0)return o;}return pol.opts[0];}
// verdict du coach sur l'action du joueur
function verdict(pol,a,to){const kind=x=>x==='k'||x==='c'?'c':x;const same=pol.opts.filter(o=>kind(o.a)===kind(a)&&(a!=='r'||Math.abs(Math.log((to||1)/(o.to||1)))<0.8||o.allin&&to>=o.to));
 const best=pol.opts[0],p=same.reduce((s,o)=>s+o.p,0),i=pol.info;let lvl=p>=0.25?'ok':p>0?'mid':'bad';let why='';
 if(i.evs&&i.evs.length&&i.T>0){// après le flop : on juge l'écart d'espérance avec la meilleure option
  const kk=a==='f'?'fold':a==='k'?'check':a==='c'?'call':i.toCall>0?'raise':'bet';let c=i.evs.filter(e=>e.k===kk);
  if(kk==='bet'&&c.length>1&&to){const b=to/i.T;c=[c.slice().sort((x,y)=>Math.abs(x.b-b)-Math.abs(y.b-b))[0]];}
  if(c.length){const top=Math.max(...i.evs.map(e=>e.ev)),mine=Math.max(...c.map(e=>e.ev)),loss=(top-mine)/i.T;
   lvl=loss<0.03?'ok':loss<0.1?'mid':'bad';if(lvl==='bad'&&p>0)lvl='mid';
   const fe=i.evs.filter(e=>e.k==='fold').map(e=>e.ev),ev0=fe.length?Math.max(...fe):0;if(a==='c'&&mine>ev0+0.01*i.T&&lvl!=='ok'){why=`Pagar es rentable, pero ${best.a==='r'?(best.allin?'faire tapis':'relancer'):'otra opción'} rinde aproximadamente un ${Math.round(loss*100)} % del bote más: con ${i.eq!=null?pc(i.eq)+' de probabilidades, ':'una mano igual de fuerte, '}haz crecer el bote.`;if(lvl==='bad')lvl='mid';}
   if(lvl==='bad'&&a==='f')why=`Retirarse aquí cuesta de media un ${Math.round(loss*100)} % del bote: ${i.eq!=null?pc(i.eq)+' de probabilidades contra sus manos probables, ':''}es suficiente para continuar.`;
   if(lvl==='bad'&&a==='c'&&i.eq!=null&&!why){const nd=Math.max(i.need!=null?i.need:i.req,i.adj||0);why=i.eq<nd?`Necesitabas un ${pc(nd)} de probabilidades para pagar y solo tenías ${pc(i.eq)}: a largo plazo, pagar aquí pierde un ${Math.round(loss*100)} % del bote aprox.`:`Pagar aquí pierde de media un ${Math.round(loss*100)} % del bote: frente a esta apuesta, sus manos son más fuertes que la media, así que tu ${pc(i.eq)} de probabilidades es demasiado optimista.`;}}}
 else if(i.eq!=null&&i.toCall>0){const nd=Math.max(i.need!=null?i.need:i.req,i.adj||0),icm=i.need!=null&&i.need>i.req+0.005;if(a==='f'&&i.eq>nd+0.05&&best.a!=='f'&&best.a!=='k'){lvl='bad';why=`Tenías ${pc(i.eq)} de probabilidades contra sus manos probables y se necesitaba ${pc(nd)}${icm?' (con el ICM)':''} para pagar: retirarse es demasiado prudente.`;}
  if(a==='c'&&i.eq<nd-0.06&&lvl!=='ok'){lvl='bad';why=`Necesitabas ${pc(nd)} de probabilidades para pagar${icm?' (con el ICM: '+pc(i.req)+' solo en fichas)':''} y solo tenías ${pc(i.eq)}: a largo plazo, pagar aquí ${icm?'pierde dinero':'pierde fichas'}.`;}}
 if(a==='c'&&i.eq!=null&&i.toCall>0){const nd=Math.max(i.need!=null?i.need:i.req,i.adj||0);if(i.eq<0.6*nd&&nd-i.eq>0.08&&best.a!=='c'){lvl='bad';if(!why)why=`Necesitabas un ${pc(nd)} de probabilidades para pagar y solo tenías ${pc(i.eq)}: pagar aquí pierde fichas a largo plazo.`;}}
 if(lvl==='bad'&&!i.evs&&a!=='f'&&best.a!=='f'&&kind(best.a)!==kind(a)&&!(a==='c'&&i.eq!=null&&i.eq<0.6*Math.max(i.req||0,i.need||0,i.adj||0)))lvl='mid';
 if(!why&&lvl!=='ok')why='Un experto preferiría '+label(best)+'. '+best.why;
 if(!why)why=same[0]?same[0].why:best.why;
 return{lvl,why,best};}
function label(o){if(o.a==='r')return o.allin?'ir all-in':(o.bet?'apostar ':'subir a ')+Math.round(o.to||0).toLocaleString('es-ES').replace(/^(-?\d)(\d{3})$/,'$1.$2');return{f:'retirarse',k:'pasar (check)',c:'pagar'}[o.a]||'';}


// ---- combinaison en temps réel (affichée sur les cartes du joueur) ----
function handLabel(hole,board){if(!hole||hole.length<2)return null;const r=hole.map(c=>c>>2).sort((a,b)=>b-a),su=(hole[0]&3)===(hole[1]&3);
 if(board.length<3){if(r[0]===r[1])return{t:'Pareja '+deDe(r[0]),sub:'servida',cat:1,pre:1};
  return{t:r.map(k=>RN[k][0].toUpperCase()+RN[k].slice(1)).join('-'),sub:su?'mismo palo':(r[0]-r[1]===1?'conectadas':''),cat:0,pre:1};}
 const b5=best5(hole.concat(board)),cat=b5.v>>20,f=b5.five;const cnt={};for(const c of f)cnt[c>>2]=(cnt[c>>2]||0)+1;
 const core=[1,2,3,6,7].includes(cat)?f.filter(c=>cnt[c>>2]>=2):cat===0?[]:f;
 const onBoard=core.length>0&&core.every(c=>board.includes(c));
 let sub=onBoard?'en la mesa':'';
 if(board.length<5){const d=draws(hole,board);if(d.outs&&cat<4){const dt=d.fd?'proyecto de color':d.sd==='oesd'?'proyecto de escalera':'proyecto de escalera interna';sub=sub?sub+' · '+dt:dt;}}
 return{t:describe(b5.v,f),sub,cat,onBoard};}
// ---- niveaux des robots : débutant (joueur loose-passif), régulier (solide, prévisible), expert ----
const SKN={deb:'Principiante',reg:'Intermedio',exp:'Experto',pro:'Campeón'},SKS={deb:'PRIN',reg:'INT',exp:'EXP',pro:'CHAMP'};
const UNIW=new Float64Array(1326).fill(1);
// c : {hole,board,st,toCall,T,stack,maxTo,minTo,canR,bb,cur,n,eqR:fn(it)->équité contre des mains au hasard}
function novicePol(c){const{toCall,T,stack,maxTo,minTo,canR,bb}=c,out=[],info={toCall,T,req:toCall>0?toCall/(T+toCall):0};
 const R=(to,p,why)=>{to=Math.round(to);if(to>=maxTo*0.85)to=maxTo;to=Math.max(minTo,Math.min(maxTo,to));return{a:'r',to,p,why,allin:to>=maxTo,bet:toCall===0};};
 const F=(p,why)=>({a:toCall>0?'f':'k',p,why}),C=(p,why)=>({a:toCall>0?'c':'k',p,why});
 const big=toCall>=0.45*stack;
 if(c.st===0){const p=RANKPCT[clsOf(c.hole)];info.p=p;
  if(p<=4){if(canR){out.push(R(Math.max(3*bb,c.cur*3),0.75,'Manaza: ¡subo!'));out.push(C(0.25,'Pago para tender una trampa.'));}else out.push(C(1,'Pago.'));}
  else if(p<=13){if(toCall<=bb&&canR){out.push(R(3*bb,0.4,'Buena mano, subo.'));out.push(C(0.6,'Voy.'));}else if(!big||p<=8)out.push(C(1,'Pago, mi mano está bien.'));else out.push(F(1,'Demasiado caro.'));}
  else if(p<=55){if(toCall<=bb)out.push(C(1,'Quiero ver el flop.'));else if(toCall<=0.12*stack){out.push(C(0.75,'Esto puede ligar…'));out.push(F(0.25,'Bah.'));}else if(big&&p<=20)out.push(C(1,'¡Venga, pago!'));else out.push(F(1,'Demasiado caro para mí.'));}
  else{if(toCall===0)out.push(C(1,'Paso.'));else if(toCall<=bb){out.push(C(0.4,'Barato, completo.'));out.push(F(0.6,'Lo dejo.'));}else out.push(F(1,'La tiro.'));}
  return fin(out,info);}
 const e=c.eqR(220),rel=e*c.n,d=draws(c.hole,c.board),dr=c.st<3&&d.outs>=4;info.eq=e;
 if(toCall===0){if(rel>1.6&&canR){out.push(R(T*0.55,0.7,'Apuesto con mi buena mano.'));out.push(C(0.3,'Te tiendo una trampa.'));}
  else if(rel>1.15&&canR){out.push(R(T*0.33,0.35,'Apuesta pequeña para ver.'));out.push(C(0.65,'Paso.'));}
  else{if(canR)out.push(R(T*0.5,0.06,'¡Un farolito!'));out.push(C(0.94,'Paso.'));}}
 else{if(rel>1.75&&canR){out.push(R(c.cur*2.5,0.35,'¡Subo, voy por delante!'));out.push(C(0.65,'Pago.'));}
  else if(rel>1||dr){if(big&&rel<1.3){out.push(C(0.4,'No puedo soltar esto…'));out.push(F(0.6,'Demasiado caro.'));}else out.push(C(1,dr?'Pago por mi proyecto.':'Algo tengo, pago.'));}
  else if(rel>0.7&&!big){out.push(C(0.45,'Quiero ver…'));out.push(F(0.55,'Lo dejo.'));}
  else if(!big&&toCall<=0.35*T){out.push(C(0.12,'¡No te creo!'));out.push(F(0.88,'Me retiro.'));}
  else out.push(F(1,'Me retiro.'));}
 return fin(out,info);}
// le régulier suit les bons principes mais bluffe peu et ne s'adapte pas
const BLUFFY=/bluff|Bluff|Piège|piège|Resteal|occasionnel|rare|Continuation/;
function regularize(pol){const o=pol.opts.map(x=>Object.assign({},x,{p:x.p*(BLUFFY.test(x.why)?0.3:1)}));return fin(o,pol.info);}
function skillPick(sk,expert,novice){const r=Math.random();
 if(sk==='deb')return pick(r<0.12?expert():novice());
 if(sk==='reg')return pick(r<0.15?novice():regularize(expert()));
 return pick(expert());}

/* Portraits SVG de joueurs de poker (style Las Vegas) */
const FACES=(function(){
const SK=['#f1c6a5','#e0a982','#c68863','#9a6440','#6e4429'];
function body(c,extra){return `<path d="M6 66C8 50 20 45 32 45S56 50 58 66Z" fill="${c}"/>${extra||''}`;}
function head(s){return `<rect x="27" y="36" width="10" height="11" rx="3" fill="${s}"/><circle cx="20" cy="31" r="3" fill="${s}"/><circle cx="44" cy="31" r="3" fill="${s}"/><ellipse cx="32" cy="30" rx="12" ry="14" fill="${s}"/>`;}
const eyes=`<circle cx="27" cy="30" r="1.5" fill="#1b1b1b"/><circle cx="37" cy="30" r="1.5" fill="#1b1b1b"/>`;
const brows=c=>`<path d="M24 26.5Q27 25 30 26.5M34 26.5Q37 25 40 26.5" stroke="${c}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
const smirk=`<path d="M28 38Q32 39.5 36.5 37" stroke="#5a2e22" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
const flat=`<path d="M28.5 38.5H35.5" stroke="#5a2e22" stroke-width="1.3" stroke-linecap="round"/>`;
const lips=c=>`<path d="M28 37.5Q32 36 36 37.5Q32 40.5 28 37.5Z" fill="${c}"/>`;
const shades=(c,h)=>`<rect x="21.5" y="26" width="9.5" height="7" rx="2.5" fill="${c}"/><rect x="33" y="26" width="9.5" height="7" rx="2.5" fill="${c}"/><path d="M31 28.5H33M21.5 28L19 27M42.5 28L45 27" stroke="${c}" stroke-width="1.4"/><path d="M23 27.5L26 27.5M34.5 27.5L37.5 27.5" stroke="${h||'#ffffff55'}" stroke-width="1.2" stroke-linecap="round"/>`;
const aviator=(c,f)=>`<path d="M21 27Q26 25 31 27Q31 34 26 34Q21 33 21 27ZM33 27Q38 25 43 27Q43 33 38 34Q33 34 33 27Z" fill="${f}" stroke="${c}" stroke-width="1.1"/><path d="M31 27.5Q32 26.5 33 27.5M21 27L19 26.5M43 27L45 26.5" stroke="${c}" stroke-width="1.1" fill="none"/><path d="M23 28.5L25.5 28" stroke="#ffffff80" stroke-width="1.1" stroke-linecap="round"/>`;
const round=c=>`<circle cx="27" cy="30" r="4.3" fill="#ffffff22" stroke="${c}" stroke-width="1.3"/><circle cx="37" cy="30" r="4.3" fill="#ffffff22" stroke="${c}" stroke-width="1.3"/><path d="M31.3 30H32.7" stroke="${c}" stroke-width="1.3"/>`;
const beard=(c,o)=>`<path d="M20 31Q20.5 46 32 47.5Q43.5 46 44 31Q42 39 37 39.5Q32 38 27 39.5Q22 39 20 31Z" fill="${c}" opacity="${o||1}"/>`;
const mous=c=>`<path d="M27 36.5Q32 34 37 36.5Q32 35.8 27 36.5Z" fill="${c}" stroke="${c}" stroke-width="1.2"/>`;
const hairShort=c=>`<path d="M20 27Q18 13 32 13Q46 13 44 27Q42 19 32 18.5Q22 19 20 27Z" fill="${c}"/>`;
const hairLongBack=c=>`<path d="M16 54Q13 28 20 17Q32 6 44 17Q51 28 48 54Q40 50 44 34L20 34Q24 50 16 54Z" fill="${c}"/>`;
const fringe=c=>`<path d="M20 28Q20 14 32 14Q44 14 44 28Q40 19 31 19.5Q25 21 20 28Z" fill="${c}"/>`;
const sideFringe=c=>`<path d="M20 29Q19 14 33 13.5Q45 14 44 26Q38 17 28 21Q23 23 20 29Z" fill="${c}"/>`;
const curls=c=>{let s='';[[18,22],[22,15],[29,12],[36,12],[43,15],[46,22],[47,30],[17,30],[16,38],[48,38],[18,45],[46,45]].forEach(([x,y])=>s+=`<circle cx="${x}" cy="${y}" r="5.5" fill="${c}"/>`);return s;};
const bun=c=>`<circle cx="32" cy="11" r="5.5" fill="${c}"/>`+hairShort(c);
const earrings=`<circle cx="20" cy="35.5" r="1.6" fill="#f5c84c"/><circle cx="44" cy="35.5" r="1.6" fill="#f5c84c"/>`;
const cowboy=(c,b)=>`<path d="M21 20Q21 7 32 7.5Q43 7 43 20Z" fill="${c}"/><path d="M27 8.5Q32 12 37 8.5" stroke="#00000040" stroke-width="1.5" fill="none"/><rect x="21.3" y="16.5" width="21.4" height="3" fill="${b}"/><path d="M8 19Q14 24 32 22Q50 24 56 19Q52 23.5 32 24.5Q12 23.5 8 19Z" fill="${c}"/><path d="M8 19Q13 18 21 20.5L43 20.5Q51 18 56 19" stroke="${c}" stroke-width="2" fill="none"/>`;
const fedora=(c,b)=>`<path d="M22.5 19L24 9Q32 6 40 9L41.5 19Z" fill="${c}"/><path d="M28 7.6Q32 10 36 7.6" stroke="#00000040" stroke-width="1.4" fill="none"/><rect x="22.6" y="15.5" width="18.8" height="3.2" fill="${b}"/><ellipse cx="32" cy="19.5" rx="17" ry="3" fill="${c}"/>`;
const cap=(c,logo)=>`<path d="M19.5 24Q19 10 32 10Q45 10 44.5 24Z" fill="${c}"/><path d="M19.5 23Q32 20 47 22Q54 23 54 25.5Q44 27 19.5 25Z" fill="${c}" stroke="#0000004d" stroke-width=".8"/>${logo?`<text x="32" y="20" font-size="6" font-weight="800" text-anchor="middle" fill="${logo}" font-family="Arial">♠</text>`:''}`;
const capBack=c=>`<path d="M19.5 24Q19 10 32 10Q45 10 44.5 24Z" fill="${c}"/><path d="M19.5 22Q14 21 10 23Q13 25.5 20 24.5Z" fill="${c}" stroke="#0000004d" stroke-width=".8"/><circle cx="32" cy="10.5" r="1.3" fill="#00000055"/>`;
const visor=c=>`<rect x="19.5" y="18" width="25" height="3.5" rx="1.5" fill="#222"/><path d="M19.5 21.5Q32 19 44.5 21.5L50 26Q32 22.5 14 26Z" fill="${c}" opacity=".85"/>`;
const phones=c=>`<path d="M18 31Q17 9 32 9Q47 9 46 31" stroke="${c}" stroke-width="3" fill="none"/><rect x="14.5" y="26" width="6" height="11" rx="3" fill="${c}"/><rect x="43.5" y="26" width="6" height="11" rx="3" fill="${c}"/>`;
const hood=c=>`<path d="M14 66Q12 40 18 26Q22 12 32 11Q42 12 46 26Q52 40 50 66Z" fill="${c}"/><path d="M19 66Q20 46 22 40Q32 50 42 40Q44 46 45 66" fill="#00000030"/>`;
const suit=(j,s,t)=>body(j,`<path d="M25 45L32 58L39 45Z" fill="${s}"/>${t?`<path d="M30.5 47L33.5 47L34.3 58L32 61L29.7 58Z" fill="${t}"/>`:''}<path d="M25 45L29 64M39 45L35 64" stroke="#00000055" stroke-width="1"/>`);
const scarf=c=>`<path d="M21 43Q32 52 43 43L45 48Q32 56 19 48Z" fill="${c}"/>`;
const bowtie=`<path d="M28 47L32 49L36 47L36 52L32 50L28 52Z" fill="#b8121b"/>`;
const L={
 a0:{n:'El Vaquero',bg:'#7a4a24',p:s=>body('#2b2b2b',`<path d="M25 45L32 54L39 45Z" fill="#d9d4c8"/>`)+bowtie+head(s)+beard('#5a3a22',.35)+brows('#5a3a22')+aviator('#c89b3c','#2a2a2acc')+mous('#5a3a22')+flat+cowboy('#8a5a2b','#3a2414'),s:2},
 a1:{n:'La Reina',bg:'#6b1f3a',p:s=>hairLongBack('#141014')+body('#141418',`<path d="M24 46Q32 54 40 46" stroke="#e8c15a" stroke-width="1.4" fill="none"/><circle cx="32" cy="53.5" r="1.8" fill="#e8c15a"/>`)+head(s)+sideFringe('#141014')+shades('#0d0d0d')+lips('#b0122a')+earrings,s:0},
 a2:{n:'El Grinder',bg:'#1f3a5a',p:s=>hood('#3b3f46')+head(s)+hairShort('#2a1d14')+eyes+brows('#2a1d14')+flat+beard('#2a1d14',.25)+cap('#111','#e8c15a')+phones('#16181b'),s:1},
 a3:{n:'La Rubia',bg:'#4a3b6b',p:s=>hairLongBack('#e3c06d')+body('#c8202f')+head(s)+fringe('#e3c06d')+aviator('#d4af37','#5b3a1acc')+lips('#d0344a')+fedora('#f0ead8','#1a1a1a')+earrings,s:0},
 a4:{n:'El Padrino',bg:'#2d2d2d',p:s=>suit('#1d1d22','#f3f0ea','#5a0f16')+head(s)+beard('#bdbdbd')+eyes+brows('#d8d8d8')+mous('#cfcfcf')+fedora('#2b2b2f','#7a1420'),s:1},
 a5:{n:'La Matemática',bg:'#1f5a4a',p:s=>curls('#b5461d')+body('#2b4a7a',`<path d="M24 45L32 52L40 45" stroke="#fff" stroke-width="1.5" fill="none"/>`)+head(s)+eyes+brows('#8a3214')+round('#1a1a1a')+smirk,s:0},
 a6:{n:'El Tiburón',bg:'#123a4a',p:s=>suit('#22252b','#111','')+head(s)+beard('#151515')+shades('#050505','#6ec6ff66')+mous('#151515')+flat,s:3},
 a7:{n:'La Crupier',bg:'#16503a',p:s=>body('#f4f1ea',`<path d="M25 45L32 51L39 45" fill="#1a1a1a"/>`)+bowtie+head(s)+bun('#2a1710')+eyes+brows('#2a1710')+lips('#a8323e')+visor('#1a8a52')+earrings,s:4},
 a8:{n:'El Joven Lobo',bg:'#5a2a1a',p:s=>hood('#b5452a')+head(s)+hairShort('#d9b25f')+capBack('#151515')+shades('#2a6fd1','#ffffffaa')+smirk,s:0},
 a9:{n:'La Pro',bg:'#3a2a5a',p:s=>body('#111',`<path d="M23 45Q32 52 41 45" stroke="#e8c15a" stroke-width="1.6" fill="none"/>`)+scarf('#6b2fa8')+head(s)+hairShort('#1b1b1b')+`<path d="M20 31Q19 38 21 42L23 31Z" fill="#1b1b1b"/>`+cap('#1b1b1b','#c0c0c0')+aviator('#bbb','#9b6bd6aa')+lips('#8a2f5a'),s:3},
 bot:{n:'Bot experto',bg:'#22313f',p:()=>`<path d="M6 66C8 50 20 45 32 45S56 50 58 66Z" fill="#3a4450"/><rect x="28" y="38" width="8" height="9" fill="#5b6672"/><line x1="32" y1="10" x2="32" y2="15" stroke="#9aa6b2" stroke-width="2"/><circle cx="32" cy="9" r="2.5" fill="#f0c35a"/><rect x="18" y="15" width="28" height="25" rx="8" fill="#9aa6b2"/><rect x="20.5" y="23" width="23" height="8" rx="4" fill="#0b0f14"/><rect x="23" y="25.5" width="7" height="3" rx="1.5" fill="#3fe0ff"/><rect x="34" y="25.5" width="7" height="3" rx="1.5" fill="#3fe0ff"/><path d="M27 35H37" stroke="#4b5560" stroke-width="2" stroke-linecap="round"/><circle cx="16.5" cy="27" r="2.5" fill="#7b8794"/><circle cx="47.5" cy="27" r="2.5" fill="#7b8794"/><text x="32" y="58" font-size="9" text-anchor="middle" fill="#f0c35a" font-family="Arial">♠</text>`}
};
let n=0;
function svg(id){const f=L[id]||L.a0;const k='fc'+(n++);return `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><defs><radialGradient id="${k}" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="${f.bg}"/><stop offset="1" stop-color="#0b0b0c"/></radialGradient><clipPath id="${k}c"><circle cx="32" cy="32" r="32"/></clipPath></defs><g clip-path="url(#${k}c)"><rect width="64" height="64" fill="url(#${k})"/>${f.p(SK[f.s||0])}</g></svg>`;}
return {ids:Object.keys(L).filter(k=>k!=='bot'),all:Object.keys(L),svg,name:id=>(L[id]||L.a0).n};
})();

// ================= photos de profil : chaque joueur peut jouer avec son image =================
const PICS=new Map();// id -> image (data URL)
const PIC_RE=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const isPicId=a=>typeof a==='string'&&/^p:[a-z0-9]{4,16}$/.test(a);
const avOk=a=>AVS.includes(a)||isPicId(a);
function picHash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return 'p:'+h.toString(36)+s.length.toString(36);}
(function(){const o=FACES.svg,on=FACES.name;FACES.svg=id=>{if(isPicId(id)){const d=PICS.get(id);return d?`<img class="avpic" src="${d}" alt="">`:o('a0');}return o(id);};FACES.name=id=>isPicId(id)?'Mi foto':on(id);})();
function picBoot(){if(me.pic&&PIC_RE.test(me.pic)&&me.pic.length<30000)PICS.set(picHash(me.pic),me.pic);else delete me.pic;}
let picT=null;
function picDirty(){clearTimeout(picT);picT=setTimeout(()=>{try{if(typeof MT!=='undefined'&&MT)mRender();else if(G&&link)render();if(typeof CL!=='undefined'&&CL&&!(typeof MT!=='undefined'&&MT))clubWaitUI();}catch(e){}},150);}
// échange des photos entre joueurs d'une même table
function picShare(r){if(!r||!r.on)return null;
 r.on('pic',m=>{const d=m.data;if(m.sameTab||!d||!isPicId(d.id)||typeof d.d!=='string'||d.d.length>30000||!PIC_RE.test(d.d)||picHash(d.d)!==d.id)return;if(!PICS.has(d.id)){PICS.set(d.id,d.d);picDirty();}});
 let n=0;const send=()=>{if(isPicId(me.av)&&PICS.has(me.av))r.emit('pic',{id:me.av,d:PICS.get(me.av)}).catch(()=>{});};
 setTimeout(send,300);const iv=setInterval(()=>{n++;if(n<6||n%4===0)send();},3000);return{stop:()=>clearInterval(iv),send};}
// choisir une image sur le téléphone : recadrée en carré, réduite et compressée
function picPick(){let inp=document.getElementById('picin');if(!inp){inp=document.createElement('input');inp.id='picin';inp.type='file';inp.accept='image/*';inp.hidden=true;document.body.appendChild(inp);}inp.value='';
 inp.onchange=()=>{const f=inp.files&&inp.files[0];if(!f)return;const url=URL.createObjectURL(f),img=new Image();
  img.onload=()=>{const S=Math.min(img.naturalWidth,img.naturalHeight),N=128,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');
   x.fillStyle='#111';x.fillRect(0,0,N,N);x.imageSmoothingQuality='high';x.drawImage(img,(img.naturalWidth-S)/2,(img.naturalHeight-S)/2,S,S,0,0,N,N);URL.revokeObjectURL(url);
   let d='';for(const q of[0.82,0.7,0.55,0.4]){d=c.toDataURL('image/jpeg',q);if(d.length<24000)break;}
   if(!PIC_RE.test(d)){alert("No se ha podido usar esta imagen.");return;}
   me.pic=d;const id=picHash(d);PICS.set(id,d);me.av=id;saveMe();lobbyUI();picSendNow();};
  img.onerror=()=>{URL.revokeObjectURL(url);alert("No se ha podido abrir esta imagen. Prueba con una foto JPEG o PNG.");};img.src=url;};
 inp.click();}
function picSendNow(){try{if(link&&link.pic)link.pic.send();if(typeof CL!=='undefined'&&CL&&CL.pic)CL.pic.send();}catch(e){}}
function picChips(){const avs=$('avs');if(!avs)return;
 if(me.pic&&PIC_RE.test(me.pic)){const id=picHash(me.pic);const b=document.createElement('button');b.type='button';b.className='chip av';b.innerHTML=FACES.svg(id);b.title='Mi foto';b.setAttribute('aria-label','Mi foto');b.setAttribute('aria-pressed',String(me.av===id));b.onclick=()=>{me.av=id;saveMe();lobbyUI();};avs.prepend(b);}
 const lg=(document.documentElement.lang||'fr').slice(0,2),T=(f,e,s)=>lg==='en'?e:lg==='es'?s:f,has=!!(me.pic&&PIC_RE.test(me.pic));
 const old=document.getElementById('pf-up');if(old)old.remove();
 const up=document.createElement('button');up.type='button';up.id='pf-up';up.className='pf-up';
 up.innerHTML=`<span class="pu-i" aria-hidden="true">${has?FACES.svg(picHash(me.pic)):'📷'}</span><span class="pu-t"><b>${has?T('Votre photo de profil','Your profile photo','Tu foto de perfil'):T('Mettez votre photo !','Add your photo!','¡Pon tu foto!')}</b><small>${T('Utilisez votre photo ou votre logo comme avatar : les autres joueurs la verront à table.','Use your photo or logo as your avatar: other players will see it at the table.','Usa tu foto o tu logo como avatar: los demás jugadores la verán en la mesa.')}</small><span class="pu-a">${has?T('Changer','Change','Cambiar'):T('📷 Choisir une photo','📷 Choose a photo','📷 Elegir una foto')}</span></span>`;
 up.setAttribute('aria-label',has?T('Changer ma photo','Change my photo','Cambiar mi foto'):T('Utiliser ma photo ou mon logo','Use my photo or logo','Usar mi foto o mi logo'));up.onclick=picPick;const fw=avs.parentElement;fw.parentElement.insertBefore(up,fw);}

init(document.getElementById('eqdata').textContent.trim());
const RK='23456789TJQKA',SU='cdhs',SYM={c:'♣',d:'♦',h:'♥',s:'♠'};
// ================= chiffrement (poker mental, SRA) =================
const P=BigInt('0xffffffffffffffffc90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74020bbea63b139b22514a08798e3404ddef9519b3cd3a431b302b0a6df25f14374fe1356d6d51c245e485b576625e7ec6f44c42e9a63a3620ffffffffffffffff'),PM1=P-1n,Q=PM1/2n;
function mp(b,e){let r=1n;b%=P;while(e>0n){if(e&1n)r=r*b%P;b=b*b%P;e>>=1n;}return r;}
function rnd(n){const a=new Uint8Array(n);crypto.getRandomValues(a);return BigInt('0x'+[...a].map(x=>x.toString(16).padStart(2,'0')).join(''));}
function inv(a,m){let r0=a,r1=m,s0=1n,s1=0n;while(r1){const q=r0/r1;[r0,r1]=[r1,r0-q*r1];[s0,s1]=[s1,s0-q*s1];}return((s0%m)+m)%m;}
function keygen(){for(;;){let e=rnd(96)%PM1;if(!(e&1n))e+=1n;if(e<3n||e>=PM1||e%Q===0n)continue;return{e,d:inv(e,PM1)};}}
const MSG=[...Array(52)].map((_,i)=>BigInt(i+2)**2n%P),MAP=new Map(MSG.map((m,i)=>[m.toString(16),i]));
const rint=n=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n;};
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=rint(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
const big=x=>{if(typeof x!=='string'||!/^[0-9a-f]{1,200}$/.test(x))throw new Error('bad');return BigInt('0x'+x);};
function dec(m){const i=MAP.get(m.toString(16));if(i===undefined)throw new Error('carta no válida');return i;}
// ================= moteur de jeu (identique chez les deux joueurs) =================
const LV=[[10,20],[15,30],[25,50],[40,80],[60,120],[100,200],[150,300],[250,500],[400,800],[600,1200],[1000,2000],[1500,3000],[2500,5000],[4000,8000]];
const POS=[[0,1],[2,3]],STP=[[],[4,5,6],[7],[8]];
const AVS=FACES.ids;
const full=a=>{for(let i=0;i<52;i++)if(a[i]===undefined)return false;return true;};
class Game{
 constructor(seat,send,onChange){Object.assign(this,{seat,send,onChange,cfg:null,prof:[null,null],H:{},h:0,s:null,stack:[0,0],reb:[0,0],over:null,hist:[],err:null});}
 hs(h){return this.H[h]||(this.H[h]={d1:[],d2:[],pt:[{},{}],key:[null,null],acts:[],nx:[0,0],sent:{},hole:null,board:{},oppHole:null,mine:null});}
 out(m){this.send(m);this.recv(this.seat,m);}
 recv(f,m){try{if(!m||typeof m!=='object')return;const h=m.h|0;
  switch(m.t){
   case 'cfg':if(f===0&&!this.cfg&&m.c&&typeof m.c==='object')this.cfg=sanCfg(m.c);break;
   case 'hi':this.prof[f]={nick:String(m.nick||'').slice(0,16).trim()||'Jugador',av:avOk(m.av)?m.av:AVS[0]};break;
   case 'd1':case 'd2':{if((m.t==='d1')!==(f===0)||!Array.isArray(m.v))break;const a=this.hs(h)[m.t];const i=m.i|0;if(i<0||i>3)break;m.v.slice(0,13).forEach((x,j)=>{big(x);a[i*13+j]=x;});break;}
   case 'pt':if(m.p&&typeof m.p==='object')for(const k in m.p){const n=+k;if(n>=0&&n<9){big(m.p[k]);this.hs(h).pt[f][n]=m.p[k];}}break;
   case 'key':big(m.d);this.hs(h).key[f]=m.d;break;
   case 'act':{const H=this.hs(h),n=m.n|0;if(n>=0&&n<400&&!H.acts[n]&&['f','k','c','r'].includes(m.a))H.acts[n]={f,a:m.a,x:+m.x||0};break;}
   case 'nx':this.hs(h).nx[f]=1;break;
  }}catch(e){}
  this.advance();}
 advance(){if(this.busy){this.dirty=true;return;}this.busy=true;let g=0;do{this.dirty=false;try{this.step();}catch(e){this.err=e.message||'error';}}while(this.dirty&&g++<60);this.busy=false;this.onChange&&this.onChange(this);}
 step(){
  if(!this.cfg||!this.prof[0]||!this.prof[1]||this.over)return;
  if(this.h===0){this.start(1);this.dirty=true;return;}
  const h=this.h,H=this.hs(h),s=this.s,me=this.seat,op=1-me;
  if(!H.mine&&(me===0||full(H.d1))){H.mine=keygen();const src=me===0?MSG:H.d1.map(big);const enc=shuffle(src.map(x=>mp(x,H.mine.e).toString(16)));
   for(let i=0;i<4;i++)this.out({t:me===0?'d1':'d2',h,i,v:enc.slice(i*13,i*13+13)});return;}
  if(!H.mine||!full(H.d2))return;
  const D=k=>big(H.d2[k]);
  const sendPt=ks=>{const p={};let any=false;for(const k of ks)if(!H.sent['p'+k]){H.sent['p'+k]=1;p[k]=mp(D(k),H.mine.d).toString(16);any=true;}if(any)this.out({t:'pt',h,p});};
  sendPt(POS[op]);
  if(!H.hole&&POS[me].every(k=>H.pt[op][k]))H.hole=POS[me].map(k=>dec(mp(big(H.pt[op][k]),H.mine.d)));
  while(s.phase==='bet'&&H.acts[s.n]){const a=H.acts[s.n];if(!this.apply(a.f,a.a,a.x)){this.err='acción no válida recibida';break;}}
  if(s.folded==null){const need=STP.slice(1,s.street+1).flat();sendPt(need);
   for(const k of need)if(H.board[k]===undefined&&H.pt[op][k])H.board[k]=dec(mp(big(H.pt[op][k]),H.mine.d));}
  if(s.phase==='show'){const bk=[4,5,6,7,8];
   if(!H.sent.key){H.sent.key=1;this.out({t:'key',h,d:H.mine.d.toString(16)});}
   if(H.key[op]&&bk.every(k=>H.board[k]!==undefined)&&H.hole){
    H.oppHole=POS[op].map(k=>dec(mp(mp(D(k),H.mine.d),big(H.key[op]))));
    const bd=bk.map(k=>H.board[k]),c=[];c[me]=H.hole;c[op]=H.oppHole;
    const v=[evalHand(c[0].concat(bd)),evalHand(c[1].concat(bd))];
    this.finish(v[0]>v[1]?[0]:v[1]>v[0]?[1]:[0,1],{v,c,bd});}}
  if(s.phase==='done'&&H.nx[0]&&H.nx[1]&&!this.over){this.start(h+1);this.dirty=true;}
 }
 start(h){const c=this.cfg,st=this.stack;
  if(h===1){st[0]=st[1]=c.mode==='t'?c.stack:c.bl[1]*100;}
  if(c.mode==='c')for(let i=0;i<2;i++)if(st[i]<=0){st[i]=c.bl[1]*100;this.reb[i]++;}
  const lv=c.mode==='t'?Math.min(LV.length-1,Math.floor((h-1)/c.speed)):0,[sb,bb]=c.mode==='t'?LV[lv]:c.bl,b=(c.b0+h-1)%2;
  const s={h,b,sb,bb,lv,bet:[0,0],pot:0,street:0,phase:'bet',toAct:b,acted:[false,false],lastRaise:bb,n:0,folded:null,res:null,turnAt:Date.now(),log:[],start:st.slice()};
  this.h=h;this.s=s;const post=(i,a)=>{a=Math.min(a,st[i]);st[i]-=a;s.bet[i]+=a;};post(b,sb);post(1-b,bb);s.start=[st[0]+s.bet[0],st[1]+s.bet[1]];
  if(st[b]===0||st[1-b]===0){if(st[b]===0||s.bet[b]>=s.bet[1-b])this.endRound();}}
 apply(f,a,x){const s=this.s,st=this.stack,o=1-f;if(f!==s.toAct)return false;const toCall=s.bet[o]-s.bet[f];
  const e={f,a,st:s.street,toCall,lvl:s.log.filter(q=>q.st===0&&q.a==='r').length,eff:Math.min(st[f]+s.bet[f],st[o]+s.bet[o])/s.bb,pot:s.pot+s.bet[0]+s.bet[1]};
  if(a==='f'){s.folded=f;s.n++;s.last={f,a};e.x=s.bet[f];s.log.push(e);this.finish([o],null);return true;}
  if(a==='k'){if(toCall!==0)return false;}
  else if(a==='c'){if(toCall<=0)return false;const m=Math.min(toCall,st[f]);st[f]-=m;s.bet[f]+=m;}
  else if(a==='r'){x=Math.floor(x);const max=s.bet[f]+st[f];if(st[o]===0||!(x>s.bet[o])||x>max)return false;if(x-s.bet[o]<s.lastRaise&&x!==max)return false;
   s.lastRaise=Math.max(s.lastRaise,x-s.bet[o]);st[f]-=x-s.bet[f];s.bet[f]=x;s.acted[o]=false;}
  else return false;
  e.x=s.bet[f];e.allin=st[f]===0;e.bet=a==='r'&&toCall===0;s.log.push(e);
  s.acted[f]=true;s.n++;s.last={f,a,x:s.bet[f]};s.turnAt=Date.now();
  const done=(st[0]===0&&st[1]===0)||(s.bet[0]===s.bet[1]&&((s.acted[0]&&s.acted[1])||st[0]===0||st[1]===0))||(s.bet[f]<s.bet[o]&&st[f]===0)||(s.bet[o]<s.bet[f]&&st[o]===0);
  if(done)this.endRound();else s.toAct=o;return true;}
 endRound(){const s=this.s,st=this.stack;
  if(s.bet[0]!==s.bet[1]){const hi=s.bet[0]>s.bet[1]?0:1,d=s.bet[hi]-s.bet[1-hi];st[hi]+=d;s.bet[hi]-=d;}
  s.pot+=s.bet[0]+s.bet[1];s.bet=[0,0];s.acted=[false,false];s.lastRaise=s.bb;s.turnAt=Date.now();
  if(s.street===3||st[0]===0||st[1]===0){s.allin=s.street<3;s.street=3;s.phase='show';}else{s.street++;s.toAct=1-s.b;}}
 finish(w,sd){const s=this.s,st=this.stack,T=s.pot+s.bet[0]+s.bet[1];s.bet=[0,0];s.pot=0;
  if(w.length===1)st[w[0]]+=T;else{const half=Math.floor(T/2);st[0]+=half;st[1]+=half;st[1-s.b]+=T-2*half;}
  s.phase='done';s.res={w,T,sd};s.doneAt=Date.now();
  const nm=i=>this.prof[i].nick;
  this.hist.unshift(`Mano ${s.h}: `+(w.length>1?`reparto de ${T}`:`${nm(w[0])} gana ${T}`)+(sd?` (${describe(sd.v[w[0]],best5(sd.c[w[0]].concat(sd.bd)).five)})`:` (${nm(s.folded)} se retira)`));
  if(this.cfg.mode==='t'&&(st[0]===0||st[1]===0))this.over={w:st[0]>0?0:1};}
}
function sanCfg(c){const o={mode:c.mode==='c'?'c':'t',stack:[500,1500,3000].includes(+c.stack)?+c.stack:500,speed:[5,10,20].includes(+c.speed)?+c.speed:10,timer:[0,15,30].includes(+c.timer)?+c.timer:0,b0:c.b0?1:0};
 const BL={'1':[1,2],'5':[5,10],'25':[25,50]};o.bl=BL[String(c.bl&&c.bl[0])]||[1,2];return o;}
const boardsOf=(g)=>{const H=g.hs(g.h),b={};for(let st=1;st<=3;st++){const ks=STP.slice(1,st+1).flat();if(ks.every(k=>H.board[k]!==undefined))b[st]=ks.map(k=>H.board[k]);}return b;};
// vue d'un joueur pour le cerveau
function viewOf(g,seat,hole){const s=g.s,o=1-seat,bds=boardsOf(g),board=bds[s.street]||[];
 const range=rangeOf(s.log,o,bds,hole.concat(board));
 return{hole,board,st:s.street,stack:g.stack[seat],stackO:g.stack[o],bet:s.bet[seat],betO:s.bet[o],pot:s.pot,bb:s.bb,sb:s.sb,btn:s.b===seat,lastRaise:s.lastRaise,log:s.log,me:seat,range};}
// ================= robot expert =================
const botStats={faced:0,folds:0,ag:0,pa:0};let botSk='exp';
const statsView=()=>({foldRate:botStats.faced>=6?botStats.folds/botStats.faced:0.45,aggr:botStats.pa>=6?botStats.ag/botStats.pa:0.35});
function learnFrom(s,human){for(const e of s.log){if(e.f!==human||e.st===0)continue;if(e.toCall>0){botStats.faced++;if(e.a==='f')botStats.folds++;}if(e.a==='r'||e.a==='c'){botStats.pa++;if(e.a==='r')botStats.ag++;}}}
function botTurn(g){const s=g.s,H=g.hs(g.h);if(!s||s.phase!=='bet'||s.toAct!==g.seat||!H.hole||g.thinking===s.h+'-'+s.n)return;
 const bk=STP.slice(1,s.street+1).flat();if(bk.some(k=>H.board[k]===undefined))return;g.thinking=s.h+'-'+s.n;const key=g.thinking;
 setTimeout(()=>{if(g.thinking!==key||s!==g.s||s.toAct!==g.seat||s.phase!=='bet')return;
  const v=viewOf(g,g.seat,H.hole);v.stats=botSk==='exp'||botSk==='pro'?statsView():null;
  const toCall=Math.max(0,Math.min(v.betO-v.bet,v.stack)),maxTo=v.bet+v.stack;
  const o=skillPick(botSk,()=>policy(v),()=>novicePol({hole:v.hole,board:v.board,st:v.st,toCall,T:v.pot+v.bet+v.betO,stack:v.stack,maxTo,minTo:Math.min(maxTo,v.betO+Math.max(v.lastRaise,v.bb)),canR:v.stack>toCall&&v.stackO>0,bb:v.bb,cur:v.betO,n:2,eqR:it=>eqVsRange(v.hole,v.board,UNIW,it)}));
  g.out({t:'act',h:g.h,n:s.n,a:o.a,x:o.to||0});},900+Math.random()*900);}
// ================= réseau : salle à deux avec renvoi automatique =================
function fakeRoom(){const bc=new BroadcastChannel('hu-local'),me=Math.random().toString(36).slice(2,10),drop=+(new URLSearchParams(location.search).get('drop')||0);
 return{join:async name=>{let pres={};const peers=new Map(),lis={},pl=[];
  const post=o=>{if(o.k==='e'&&Math.random()<drop)return;bc.postMessage(Object.assign({n:name,from:me},o));};
  const all=()=>[{peer:me,presence:pres,sameTab:true,isMe:true},...peers.values()];const fire=()=>pl.forEach(f=>f({peers:all(),joined:[],left:[],updated:[]}));
  bc.onmessage=e=>{const d=e.data;if(d.n!==name||d.from===me)return;if(d.k==='p'){const old=peers.get(d.from);peers.set(d.from,{peer:d.from,presence:d.p,sameTab:false,isMe:false,t:Date.now()});if(!old||JSON.stringify(old.presence)!==JSON.stringify(d.p))fire();}
   else if(d.k==='e'&&lis[d.t])lis[d.t].forEach(f=>f({peer:d.from,sameTab:false,isMe:false,data:d.d}));};
  setInterval(()=>{post({k:'p',p:pres});const now=Date.now();let ch=false;for(const[k,v]of peers)if(now-v.t>3000){peers.delete(k);ch=true;}if(ch)fire();},500);
  return{emit:async(t,d)=>post({k:'e',t,d}),on:(t,f)=>{(lis[t]=lis[t]||[]).push(f);return()=>{};},presence:async p=>{pres=Object.assign({},pres,p);post({k:'p',p:pres});},onPeers:f=>{pl.push(f);setTimeout(fire,0);return()=>{};},peers:all,connected:()=>true,leave:async()=>{}};}};}
let roomP=null;
function getRoom(){if(!roomP)roomP=(async()=>{if(location.protocol==='file:'||/[?&]local/.test(location.search))return fakeRoom();
 return saRoom();})();return roomP;}
class Link{
 constructor(code,host,cfg){Object.assign(this,{code,host,cfg,seat:host?0:1,g:null,seq:0,box:[],got:new Set(),ack:0,oppAck:0,opp:null,game:null});}
 async init(){const room=await getRoom();if(!room)throw new Error('room');this.r=await room.join('t-'+this.code);
  this.r.on('m',m=>this.onMsg(m));this.r.on('emo',m=>{if(!m.sameTab&&this.opp&&m.peer===this.opp)showEmo(1,m.data&&m.data.e);});
  this.r.onPeers(c=>this.onPeers(c.peers));this.pic=picShare(this.r);if(this.host)this.newGame();this.pres();this.iv=setInterval(()=>this.resend(),1200);}
 pres(){this.r&&this.r.presence({app:'hu1',host:this.host,g:this.g||'',ack:this.ack,dec:this.host?me.decor:''}).catch(e=>{if(e&&e.code==='not_permitted'){netProblem();if(!this.host)$('waitmsg').innerHTML="<b>Acceso de solo lectura.</b> Tu cuenta puede ver esta página, pero no jugar. El creador debe invitarte por e-mail con el permiso «Editor» (menú Compartir).";}});}
 newGame(g){this.g=g||Math.random().toString(36).slice(2,10);this.seq=0;this.box=[];this.got=new Set();this.ack=0;this.oppAck=0;
  G=new Game(this.seat,m=>this.send(m),render);this.game=G;if(this.host){const c=Object.assign({},this.cfg,{b0:rint(2)});G.out({t:'cfg',c});}G.out({t:'hi',nick:me.nick,av:me.av});this.pres();if(this.opp)showTable();}
 onPeers(peers){const o=peers.find(p=>!p.sameTab&&p.presence&&p.presence.app==='hu1'&&!!p.presence.host!==this.host);
  if(!o){if(this.opp){this.opp=null;this.oppGone=true;render();}return;}
  if(o.peer!==this.opp){const had=this.opp||this.oppGone;this.opp=o.peer;this.oppGone=false;if(this.host){if(had||(G&&G.h>0))this.newGame();else showTable();}}
  if(!this.host&&o.presence.g&&o.presence.g!==this.g){this.newGame(o.presence.g);showTable();}
  if(!this.host){const dc=DEC.some(d=>d[0]===o.presence.dec)?o.presence.dec:'';if(dc!==this.hostDec){this.hostDec=dc;applyLook();syncOpts();}}this.oppAck=o.presence.g===this.g?(o.presence.ack|0):0;this.box=this.box.filter(b=>b.s>this.oppAck);render();}
 onMsg(msg){if(msg.sameTab||!this.opp||msg.peer!==this.opp)return;const d=msg.data;if(!d||d.g!==this.g)return;const s=d.s|0;if(s<1||this.got.has(s))return;
  this.got.add(s);while(this.got.has(this.ack+1))this.ack++;this.pres();if(d.m&&d.m.t==='chat'){onChat(String(d.m.x||'').slice(0,200));return;}this.game.recv(1-this.seat,d.m);}
 send(m){const s=++this.seq;this.box.push({s,m});this.emit(s,m);}
 emit(s,m){this.r.emit('m',{g:this.g,s,m}).catch(e=>{if(e&&e.code==='not_permitted')netProblem();});}
 resend(){if(!this.opp)return;for(const b of this.box.filter(b=>b.s>this.oppAck).slice(0,6))this.emit(b.s,b.m);}
 emo(e){this.r&&this.r.emit('emo',{g:this.g,e}).catch(()=>{});}
 close(){clearInterval(this.iv);this.pic&&this.pic.stop();this.r&&this.r.leave&&this.r.leave().catch(()=>{});}
}
// ================= chat et voix =================
function nickOf(side){const p=G&&G.prof[side?1-G.seat:G.seat];return p?p.nick:(side?'Rival':(me.nick||'Yo'));}
function addChat(side,text){const log=$('chatlog'),d=document.createElement('div');d.className='cm'+(side?'':' me');const b=document.createElement('b');b.textContent=nickOf(side)+': ';d.append(b,document.createTextNode(text));log.append(d);while(log.children.length>80)log.firstChild.remove();log.scrollTop=log.scrollHeight;}
function sendChat(text){text=String(text||'').replace(/\s+/g,' ').trim().slice(0,200);if(!text)return;if(CL&&MT&&MT.club){clubChat(text);return;}if(!link)return;link.send({t:'chat',x:text});addChat(0,text);showBub(0,text);}
let ttsApi=null,dictApi=null,listening=false,dictBase='';
function onChat(text){if(!text)return;addChat(1,text);showBub(1,text);if(ttsApi&&$('ttsOn').checked)ttsApi.speak(nickOf(1)+' : '+text).catch(()=>{});}
// ================= interface =================
const $=id=>document.getElementById(id);
const LS=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(e){return d;}};
const me=Object.assign({nick:'',felt:'',av:'a0',decor:'vert',four:false,mode:'t',stack:1500,speed:10,bl:[1,2],timer:0,pause:15,coach:true,skill:'deb',sound:true,showHand:true,cards:'jb'},LS('hu-me',{}));picBoot();if(!avOk(me.av))me.av='a0';
const saveMe=()=>{try{localStorage.setItem('hu-me',JSON.stringify(me))}catch(e){}};
let G=null,link=null,bot=null,lastKey='',solo=false;
const sess={dec:0,good:0,hands:0,startStack:0,bb:0,list:[]};
// le bouton « Voir » se place juste au-dessus de mes cartes : il ne cache aucun autre joueur
function placePeek(){const b=$('peekb');if(!b||!me.hide||!$('game').classList.contains('on'))return;const tb=b.offsetParent;const c=[...document.querySelectorAll('.ms.me .mc,#c0')].find(e=>e.offsetParent&&e.getBoundingClientRect().width>0);if(!tb||!c)return;
 const R=tb.getBoundingClientRect(),r=c.getBoundingClientRect(),w=b.offsetWidth||70,h=b.offsetHeight||30;let x=r.left-R.left+r.width/2-w/2,y=r.top-R.top-h-6;if(y<4)y=r.bottom-R.top+4;
 x=Math.max(4,Math.min(R.width-w-4,x));b.style.left=Math.round(x)+'px';b.style.top=Math.round(y)+'px';b.style.bottom='auto';}
setInterval(placePeek,500);addEventListener('resize',placePeek);
function applyHide(){document.body.classList.toggle('hidec',!!me.hide);if(!me.hide)document.body.classList.remove('peek');}
// voir ses cartes cachées : maintenir le doigt (elles se recachent en relâchant) ou simple toucher (visibles 4 secondes, re-toucher pour cacher)
(function(){let t0=0,tm=null,wasOn=false;const B=document.body,hide=()=>{clearTimeout(tm);tm=null;B.classList.remove('peek');};
 const hit=e=>me.hide&&e.target.closest&&e.target.closest('#peekb,#c0,.ms.me .mc,.ms.me .pod,#p0');
 const on=e=>{if(!hit(e))return;e.preventDefault();wasOn=!!tm;clearTimeout(tm);tm=null;t0=Date.now();B.classList.add('peek');};
 const off=()=>{if(!t0)return;const held=Date.now()-t0;t0=0;if(held<350&&!wasOn){tm=setTimeout(hide,4000);}else hide();};
 // toucher le coach flouté le dévoile (avec vos cartes) 8 secondes, et le bouton Conseil marche du premier coup
 document.addEventListener('pointerdown',e=>{if(!me.hide||!e.target.closest||!e.target.closest('#coach,#cline'))return;if(!B.classList.contains('peek')||tm){clearTimeout(tm);B.classList.add('peek');tm=setTimeout(hide,8000);}},true);
 document.addEventListener('pointerdown',on,true);for(const ev of['pointerup','pointercancel'])window.addEventListener(ev,off,true);window.addEventListener('blur',hide);document.addEventListener('visibilitychange',hide);
 document.addEventListener('contextmenu',e=>{if(me.hide&&e.target.closest&&e.target.closest('#peekb,#c0,.ms.me .mc'))e.preventDefault();});})();
function applyLook(){applyHide();const hd=link&&!link.host&&link.hostDec;document.body.dataset.decor=hd||me.decor;if(link&&link.host)link.pres();document.body.classList.toggle('four',!!me.four);document.body.dataset.cards=me.cards||'jb';}
function chips(el,items,get,set,cls){el.innerHTML='';for(const[v,l,bg]of items){const b=document.createElement('button');b.type='button';b.className=cls||'chip';b.textContent=l;if(bg)b.style.background=bg;b.setAttribute('aria-pressed',String(JSON.stringify(get())===JSON.stringify(v)));if(!l)b.setAttribute('aria-label',String(v));b.onclick=()=>{set(v);saveMe();lobbyUI();};el.appendChild(b);}}
const DEC=[['vert','','#0e6b47','Verde casino'],['bleu','','#11577f','Azul noche'],['bordeaux','','#7a1a2a','Burdeos'],['carbone','','#2a2d31','Carbono'],['violet','','#5b2a86','Violeta real'],['turquoise','','#0f7d7a','Turquesa'],['rouge','','#b01e23','Rojo vivo'],['roi','','#1d4fd6','Azul real'],['gris','','#4b5560','Gris acero'],['ambre','','#a8601c','Ámbar']];
const CST=[['jb','Índice grande'],['cl','Clásico'],['ce','Centrado'],['fc','Colores sólidos']];
function lobbyUI(){$('nick').value=me.nick;progUI();try{homeCard();}catch(e){}
 chips($('avs'),AVS.map(a=>[a,'']),()=>me.av,v=>me.av=v,'chip av');[...$('avs').children].forEach((b,k)=>{b.innerHTML=FACES.svg(AVS[k]);b.title=FACES.name(AVS[k]);b.setAttribute('aria-label',FACES.name(AVS[k]));});picChips();
 chips($('decors'),DEC.map(d=>[d[0],'',d[2]]),()=>me.decor,v=>me.decor=v,'tsw');[...$('decors').children].forEach((b,i)=>{b.setAttribute('aria-label',DEC[i][3]);b.style.background='';b.innerHTML=`<span class="tsw-t"><i style="--c:${DEC[i][2]}"></i></span><b></b>`;b.querySelector('b').textContent=DEC[i][3];});
 chips($('frcs'),[['en','J · Q · K (como online)'],['fr','V · D · R (letras en francés)']],()=>me.frc?'fr':'en',v=>me.frc=v==='fr');chips($('cstyles'),CST.map(x=>[x[0],x[1]]),()=>me.cards||'jb',v=>me.cards=v,'cdeck');[...$('cstyles').children].forEach((b,k)=>{const st=CST[k][0];b.innerHTML=`<span class="pv cs-${st}${me.four||st==='fc'?' four':''}">${cardEl(51)}${cardEl(46)}${cardEl(33)}</span>${CST[k][1]}`;});
 chips($('hides'),[[false,'Visibles'],[true,'Ocultas (pulsa para verlas)']],()=>!!me.hide,v=>me.hide=v);chips($('decks'),[[false,'Clásicas (2 colores)'],[true,'4 colores']],()=>me.four,v=>me.four=v);
 if(me.mode==='c'&&me.fmt==='x3')me.fmt='m6';chips($('fmts'),[['hu','Heads-up'],...(me.mode==='c'?[]:[['x3','Exprés (3)']]),['m6','6 max'],['m10','Mesa de 10']],()=>me.fmt||'hu',v=>{me.fmt=v;if(v==='x3')me.mode='t';});chips($('skills'),[['deb','Principiante'],['reg','Intermedio'],['exp','Experto'],['pro','Campeón 👑'],['mix','Mezcla']],()=>me.skill||'exp',v=>me.skill=v);
 $('skh').textContent={deb:"Principiantes: juegan demasiadas manos, pagan mucho y casi nunca farolean. Para aprender a apostar por valor.",reg:"Intermedios: juego sólido y serio, pero previsible: farolean poco y no se adaptan a ti.",exp:"Expertos: estrategia Nash con stack corto, rangos y equity, faroles equilibrados; se adaptan a tu estilo.",pro:"Campeones 👑: el nivel más fuerte. Comparan varios tamaños de apuesta en cada jugada, eligen el más rentable y detectan si te retiras demasiado para aprovecharlo. Probados en miles de manos: ganan a los Expertos. ¡Buena suerte!",mix:"Mezcla: principiantes, intermedios y expertos en la misma mesa (en heads-up, nivel al azar). El nivel de cada uno aparece en su retrato."}[me.skill||'exp'];
 $('bot').textContent={hu:'Jugar contra el bot '+{deb:'principiante',reg:'intermedio',exp:'experto',pro:'campeón',mix:'(nivel sorpresa)'}[me.skill||'exp'],x3:'Jugar un Exprés',m6:'Jugar una mesa 6-max',m10:'Jugar una mesa de 10'}[me.fmt||'hu'];
 chips($('modes'),[['t','Torneo'],['c','Cash game']],()=>me.mode,v=>me.mode=v);chips($('modes2'),[['t','🏆 Torneo'],['c','💵 Cash game']],()=>me.mode,v=>me.mode=v);
 chips($('stacks'),[[500,'500 (Expresso)'],[1500,'1 500'],[3000,'3 000'],[5000,'5 000']],()=>me.stack,v=>me.stack=v);
 {const so=$('solo-t');if(so){const tour=me.mode!=='c';so.hidden=!tour;if(tour){if(me.fmt==='x3'){so.innerHTML=`<p class="note" style="margin:0 0 10px">⚡ ${L3('Expresso : structure hyper-turbo fixe (500 jetons, blindes toutes les 6 mains).','Expresso: fixed hyper-turbo structure (500 chips, blinds up every 6 hands).','Expresso: estructura hiper-turbo fija (500 fichas, ciegas cada 6 manos).')}</p>`;}
  else{so.innerHTML=`${L3('Vitesse du tournoi','Tournament speed','Velocidad del torneo')}<div class="chips" id="sspeeds"></div>${L3('Stack inicial','Starting stack','Stack inicial')}<div class="chips" id="sstacks" style="margin-bottom:8px"></div>`;
  chips($('sspeeds'),[[3,L3('⚡ Hyper-turbo · 3 mains','⚡ Hyper-turbo · 3 hands','⚡ Hiper-turbo · 3 manos')],[5,L3('🔥 Turbo · 5 mains','🔥 Turbo · 5 hands','🔥 Turbo · 5 manos')],[10,L3('Normal · 10 mains','Regular · 10 hands','Normal · 10 manos')],[20,L3('🐢 Lent · 20 mains','🐢 Slow · 20 hands','🐢 Lento · 20 manos')]],()=>me.speed,v=>me.speed=v);
  chips($('sstacks'),[[500,'500'],[1500,'1 500'],[3000,'3 000'],[5000,L3('5 000 (deep)','5,000 (deep)','5.000 (deep)')]],()=>me.stack,v=>me.stack=v);
  const n=document.createElement('p');n.className='note';n.style.margin='-2px 0 10px';n.textContent=L3('Les blindes montent toutes les '+me.speed+' mains.','Blinds go up every '+me.speed+' hands.','Las ciegas suben cada '+me.speed+' manos.');so.appendChild(n);}}}}
 chips($('speeds'),[[3,'Hyper-turbo (3 mains)'],[5,'Turbo (5 mains)'],[10,'Normale (10 mains)'],[20,'Lente (20 mains)']],()=>me.speed,v=>me.speed=v);
 chips($('cblinds'),BK_TIERS.map(x=>[[x[1],x[2]],bkTn(x)+' '+x[1]+' / '+x[2]]),()=>me.bl,v=>me.bl=v);
 chips($('timers'),[[0,'Ilimitado'],[30,'30 s'],[15,'15 s']],()=>me.timer,v=>me.timer=v);
 chips($('pauses'),[[8,'8 segundos'],[15,'15 segundos'],[0,"Hasta que toque la pantalla"]],()=>me.pause,v=>me.pause=v);
 $('opt-t').hidden=me.mode!=='t';$('opt-c').hidden=me.mode!=='c';try{bkUI();}catch(e){}applyLook();}
$('nick').addEventListener('input',()=>{me.nick=$('nick').value.slice(0,16);saveMe();applyLook();});

const cfgFromMe=()=>({mode:me.mode,stack:me.stack,speed:me.speed,bl:me.bl,timer:me.timer});
const needNick=()=>{if(!me.nick.trim()){me.nick=L3('Jugador','Player','Jugador')+' '+(10+Math.floor(Math.random()*90));$('nick').value=me.nick;saveMe();try{nickAsk({cur:''});}catch(e){}}};
function netProblem(){const w=$('netwarn');w.hidden=false;w.textContent="No se pueden enviar las jugadas: tu amigo debe estar invitado a esta página con permiso para participar (no solo de lectura).";}
async function host(){needNick();const code=String(1000+Math.floor(Math.random()*4000));try{sessionStorage.setItem('hu-host-'+code,'1')}catch(e){}location.hash='t-'+code;await enter(code,true);}
async function enter(code,isHost){if(link)link.close();if(MT)mStop();mForget();solo=false;link=new Link(code,isHost,cfgFromMe());
 $('wait').hidden=false;$('wait').querySelector('.linkbox').hidden=!isHost;$('wait').querySelector('.hostkeep').hidden=!isHost;$('code').textContent=code;$('link').value=(BASE.startsWith('http')?BASE:location.href.split('#')[0])+'#t-'+code;$('waitmsg').textContent=isHost?'Esperando a tu amigo…':'Conectando a la mesa…';
 const L0=link;try{await link.init();}catch(e){link=null;const w=$('netwarn');w.hidden=false;w.textContent=e&&e.code==='not_permitted'?"Acceso de solo lectura: el creador debe invitarte por e-mail con el permiso «Editor» (menú Compartir); después vuelve a abrir el enlace.":"No hay conexión con el servidor de juego. Comprueba tu conexión a internet y vuelve a intentarlo.";$('waitmsg').textContent='No se puede conectar a la mesa.';return;}
 if(!isHost)setTimeout(()=>{if(link===L0&&!L0.opp&&!$('wait').hidden)$('waitmsg').innerHTML="<b>El creador de la mesa no está en la página.</b> Debe mantener abierta la página del póker, con la pantalla encendida. En cuanto vuelva, la partida empezará sola.";},8000);}
$('create').onclick=host;
// chaque bouton de l'accueil ouvre son propre écran (comme une appli), « ‹ Accueil » pour revenir
function showView(id){if(!id)setTimeout(()=>{try{homeCard();}catch(e){}},0);if(id==='ch-reg')setTimeout(()=>{try{profHead();}catch(e){console.error(e)}},0);if(id==='ch-mtt')setTimeout(()=>{try{if(!$('mtcr').children.length)mtCreateUI();}catch(e){}},0);const L=$('lobby');document.querySelectorAll('#lobby .vsel,#lobby .vin').forEach(e=>e.classList.remove('vsel','vin'));const t=id&&$(id);L.classList.toggle('one',!!t);
 if(t){t.classList.add('vsel');if(t.parentElement&&t.parentElement.classList.contains('choices'))t.parentElement.classList.add('vin');const h2=t.querySelector('h2');if(h2){h2.tabIndex=-1;try{h2.focus({preventScroll:true});}catch(e){}}}try{window.scrollTo(0,0);}catch(e){}}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>showView(b.dataset.go));$('hub-calc').onclick=()=>calcOpen();$('hub-bank').onclick=()=>{showView('ch-open');try{saleUI();}catch(e){}};$('hub-share').onclick=()=>shareOpen();$('vback').onclick=()=>showView(null);setTimeout(()=>funTip(),0);
$('exob').onclick=()=>{needNick();exoOpen();};
$('ccreate').onclick=()=>clubHost();
$('o-showlv').checked=me.showLv!==false;$('o-showlv').onchange=()=>{me.showLv=$('o-showlv').checked;saveMe();myLvC.t=0;if(typeof clubPres==='function'&&CL)clubPres();if(MT)mRender();};
// ---- règles du poker + texte plus grand (ajoutés après les retours des testeurs débutants) ----
setTimeout(function(){
 const nav=document.querySelector('#lobby .hub'),lk=nav&&nav.querySelector('.hubl');
 if(nav&&lk&&!$('hub-rules')){const b=document.createElement('button');b.className='hubt h-rules';b.id='hub-rules';b.type='button';b.dataset.go='ch-rules';
  b.innerHTML=`<span class="hi">📖</span><span class="hx"><b>${L3('Règles du poker','Poker rules','Reglas del póquer')}</b><small>${L3('Débuter en 5 minutes : le déroulement d\'une main et l\'ordre des combinaisons.','Start in 5 minutes: how a hand goes and the hand rankings.','Empieza en 5 minutos: cómo va una mano y el orden de las jugadas.')}</small></span><span class="hc">›</span>`;
  nav.insertBefore(b,nav.querySelector('.h-quiz')||lk);b.onclick=()=>showView('ch-rules');}
 const op=$('ch-open');if(op&&!$('ch-rules')){const p=document.createElement('div');p.className='panel';p.id='ch-rules';
  const c=(s)=>`<span class="rlc">${s.replace(/([♥♦])/g,'<i>$1</i>')}</span>`;
  const H=[[L3('Quinte flush royale','Royal flush','Escalera real'),'A♠ K♠ Q♠ J♠ 10♠',L3('As, Roi, Dame, Valet, 10 de la même couleur.','Ace to 10, all the same suit.','As, Rey, Reina, Jota y 10 del mismo palo.')],
   [L3('Quinte flush','Straight flush','Escalera de color'),'9♥ 8♥ 7♥ 6♥ 5♥',L3('5 cartes qui se suivent, de la même couleur.','5 cards in a row, same suit.','5 cartas seguidas del mismo palo.')],
   [L3('Carré','Four of a kind','Póquer'),'Q♠ Q♥ Q♦ Q♣ 7♠',L3('4 cartes de même valeur.','4 cards of the same rank.','4 cartas del mismo valor.')],
   [L3('Full','Full house','Full'),'K♠ K♥ K♦ 4♣ 4♠',L3('Un brelan + une paire.','Three of a kind + a pair.','Un trío + una pareja.')],
   [L3('Couleur','Flush','Color'),'A♦ J♦ 9♦ 6♦ 2♦',L3('5 cartes de la même couleur (♠, ♥, ♦ ou ♣).','5 cards of the same suit.','5 cartas del mismo palo.')],
   [L3('Quinte (suite)','Straight','Escalera'),'10♠ 9♥ 8♦ 7♣ 6♠',L3('5 cartes qui se suivent, couleurs mélangées.','5 cards in a row, mixed suits.','5 cartas seguidas, palos mezclados.')],
   [L3('Brelan','Three of a kind','Trío'),'7♠ 7♥ 7♦ K♣ 2♠',L3('3 cartes de même valeur.','3 cards of the same rank.','3 cartas del mismo valor.')],
   [L3('Double paire','Two pair','Doble pareja'),'J♠ J♥ 5♦ 5♣ A♠',L3('Deux paires différentes.','Two different pairs.','Dos parejas distintas.')],
   [L3('Paire','One pair','Pareja'),'10♠ 10♥ K♦ 8♣ 3♠',L3('2 cartes de même valeur.','2 cards of the same rank.','2 cartas del mismo valor.')],
   [L3('Carte haute','High card','Carta alta'),'A♠ Q♥ 9♦ 6♣ 3♠',L3('Rien de tout ça : la plus haute carte compte.','None of the above: the highest card counts.','Nada de lo anterior: cuenta la carta más alta.')]];
  p.innerHTML=`<h2>📖 ${L3('Les règles du Texas Hold\'em','Texas Hold\'em rules','Reglas del Texas Hold\'em')}</h2>
<div class="rules">
<h3>${L3('Le but','The goal','El objetivo')}</h3>
<p>${L3('Gagner les jetons des autres. Pour gagner un coup (le « pot »), il faut soit avoir la meilleure combinaison de 5 cartes à la fin, soit que tous les autres abandonnent avant.','Win the other players\' chips. You win a hand (the “pot”) either with the best 5-card combination at the end, or when everyone else gives up before.','Ganar las fichas de los demás. Ganas una mano (el «bote») con la mejor combinación de 5 cartas al final, o cuando todos los demás abandonan antes.')}</p>
<p class="note">${L3('Ici tout est gratuit : ce sont des jetons fictifs, sans argent réel.','Everything here is free: play chips only, no real money.','Aquí todo es gratis: fichas ficticias, sin dinero real.')}</p>
<h3>${L3('Une main, étape par étape','A hand, step by step','Una mano, paso a paso')}</h3>
<ol>
<li>${L3('<b>Les blindes</b> : deux joueurs mettent une petite mise obligatoire, pour qu\'il y ait quelque chose à gagner.','<b>Blinds</b>: two players put in a small forced bet, so there is something to win.','<b>Ciegas</b>: dos jugadores ponen una pequeña apuesta obligatoria, para que haya algo que ganar.')}</li>
<li>${L3('<b>Vos 2 cartes</b> : chacun reçoit 2 cartes cachées, rien qu\'à lui. Premier tour de mises.','<b>Your 2 cards</b>: each player gets 2 hidden cards. First betting round.','<b>Tus 2 cartas</b>: cada jugador recibe 2 cartas ocultas. Primera ronda de apuestas.')}</li>
<li>${L3('<b>Le flop</b> : 3 cartes communes au milieu, pour tout le monde. Tour de mises.','<b>The flop</b>: 3 shared cards in the middle. Betting round.','<b>El flop</b>: 3 cartas comunes en el centro. Ronda de apuestas.')}</li>
<li>${L3('<b>Le turn</b> : une 4<sup>e</sup> carte commune. Tour de mises.','<b>The turn</b>: a 4th shared card. Betting round.','<b>El turn</b>: una 4.ª carta común. Ronda de apuestas.')}</li>
<li>${L3('<b>La river</b> : une 5<sup>e</sup> et dernière carte commune. Dernier tour de mises.','<b>The river</b>: a 5th and last shared card. Last betting round.','<b>El river</b>: una 5.ª y última carta común. Última ronda de apuestas.')}</li>
<li>${L3('<b>L\'abattage</b> : ceux qui restent montrent leurs cartes. Chacun garde la meilleure combinaison de 5 cartes parmi ses 2 cartes et les 5 du milieu.','<b>Showdown</b>: the remaining players show their cards. Each keeps the best 5 cards out of their 2 and the 5 in the middle.','<b>Enfrentamiento</b>: los que quedan muestran sus cartas. Cada uno se queda con las 5 mejores entre sus 2 y las 5 del centro.')}</li>
</ol>
<h3>${L3('Ce que vous pouvez faire à votre tour','What you can do on your turn','Lo que puedes hacer en tu turno')}</h3>
<ul>
<li>${L3('<b>Parole (checker)</b> : ne rien miser, si personne n\'a misé avant vous.','<b>Check</b>: bet nothing, if nobody has bet before you.','<b>Pasar</b>: no apostar, si nadie ha apostado antes.')}</li>
<li>${L3('<b>Suivre</b> : mettre la même mise que le joueur précédent.','<b>Call</b>: match the previous bet.','<b>Pagar (igualar)</b>: poner lo mismo que la apuesta anterior.')}</li>
<li>${L3('<b>Miser / Relancer</b> : mettre plus, pour que les autres paient pour continuer.','<b>Bet / Raise</b>: put in more, so others must pay to continue.','<b>Apostar / Subir</b>: poner más, para que los demás paguen por seguir.')}</li>
<li>${L3('<b>Se coucher</b> : abandonner la main. Vous perdez ce que vous avez déjà mis, rien de plus.','<b>Fold</b>: give up the hand. You lose what you already put in, nothing more.','<b>Retirarse</b>: abandonar la mano. Pierdes lo que ya pusiste, nada más.')}</li>
<li>${L3('<b>Tapis (all-in)</b> : miser tous ses jetons.','<b>All-in</b>: bet all your chips.','<b>All-in</b>: apostar todas tus fichas.')}</li>
</ul>
<h3>${L3('L\'ordre des combinaisons (de la plus forte à la plus faible)','Hand rankings (strongest to weakest)','Orden de las jugadas (de la más fuerte a la más débil)')}</h3>
<ol class="rk">${H.map(h=>`<li><b>${h[0]}</b> ${c(h[1])}<small>${h[2]}</small></li>`).join('')}</ol>
<p class="note">${L3('<b>Égalité :</b> si deux joueurs ont la même combinaison, on compare les cartes restantes de leurs 5 meilleures cartes, les « kickers » (par exemple, paire d\'As avec un Roi bat paire d\'As avec une Dame). Si les 5 cartes ont la même valeur, le pot est partagé. Les couleurs (♠ ♥ ♦ ♣) ne départagent jamais.','<b>Ties:</b> if two players have the same combination, compare the remaining cards of their best 5, the “kickers” (for example, a pair of Aces with a King beats a pair of Aces with a Queen). If all 5 cards have the same values, the pot is split. Suits (♠ ♥ ♦ ♣) never break a tie.','<b>Empates:</b> si dos jugadores tienen la misma jugada, se comparan las cartas restantes de sus 5 mejores, los «kickers» (por ejemplo, pareja de Ases con Rey gana a pareja de Ases con Dama). Si las 5 cartas tienen el mismo valor, el bote se reparte. Los palos (♠ ♥ ♦ ♣) nunca desempatan.')}</p>
<p class="note">${L3('Astuce : à table, le coach vous dit à chaque fois quelle combinaison vous avez. Le quiz « Quelle main gagne ? » vous entraîne à les reconnaître.','Tip: at the table, the coach always tells you which combination you have. The “Which hand wins?” quiz trains you to spot them.','Consejo: en la mesa, el coach siempre te dice qué jugada tienes. El quiz «¿Qué mano gana?» te entrena a reconocerlas.')}</p>
<button class="big b-gold" type="button" id="rules-go">${L3('Essayer contre des robots débutants','Try against beginner bots','Probar contra bots principiantes')}</button>
</div>`;
  op.parentElement.insertBefore(p,op.nextSibling);
  $('rules-go').onclick=()=>{try{me.skill='deb';saveMe();lobbyUI();}catch(e){}showView('ch-solo');};}
 // installer l'appli : bouton toujours présent dans l'accueil
 if(nav&&lk&&!$('hub-inst')){const b=document.createElement('button');b.className='hubt h-inst';b.id='hub-inst';b.type='button';
  b.innerHTML=`<span class="hi">📲</span><span class="hx"><b>${L3('Installer l\'appli','Install the app','Instalar la app')}</b><small>${L3('Un raccourci sur votre écran d\'accueil, comme une vraie appli.','A shortcut on your home screen, like a real app.','Un acceso en tu pantalla de inicio, como una app de verdad.')}</small></span><span class="hc">›</span>`;
  nav.insertBefore(b,lk);b.onclick=()=>instOpen();}
 window.instOpen=async()=>{const st=matchMedia('(display-mode: standalone)').matches||navigator.standalone;const I=window.saInstall;
  if(!st&&I){I.prompt();try{await I.userChoice;}catch(e){}window.saInstall=null;return;}
  let el=$('instset');if(!el){el=document.createElement('div');el.id='instset';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  el.innerHTML=`<div class="pts"><div class="pth"><b>📲 ${L3('Installer l\'appli','Install the app','Instalar la app')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div>
  ${st?`<p>✅ ${L3('L\'appli est déjà installée sur ce téléphone : vous l\'utilisez en ce moment.','The app is already installed on this phone: you are using it right now.','La app ya está instalada en este teléfono: la estás usando ahora.')}</p>`:''}
  <h4>🍎 iPhone / iPad (Safari)</h4><ol><li>${L3('Touchez le bouton <b>Partager</b> ⬆️ en bas de l\'écran.','Tap the <b>Share</b> button ⬆️ at the bottom of the screen.','Toca el botón <b>Compartir</b> ⬆️ abajo de la pantalla.')}</li><li>${L3('Choisissez <b>« Sur l\'écran d\'accueil »</b>.','Choose <b>“Add to Home Screen”</b>.','Elige <b>«Añadir a pantalla de inicio»</b>.')}</li><li>${L3('Touchez <b>Ajouter</b>.','Tap <b>Add</b>.','Toca <b>Añadir</b>.')}</li></ol>
  <h4>🤖 Android (Chrome)</h4><ol><li>${L3('Touchez le menu <b>⋮</b> en haut à droite.','Tap the <b>⋮</b> menu at the top right.','Toca el menú <b>⋮</b> arriba a la derecha.')}</li><li>${L3('Choisissez <b>« Installer l\'application »</b> ou <b>« Ajouter à l\'écran d\'accueil »</b>.','Choose <b>“Install app”</b> or <b>“Add to Home screen”</b>.','Elige <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.')}</li></ol>
  <p class="note">${ios?L3('Sur iPhone, utilisez Safari : les autres navigateurs ne proposent pas toujours cette option.','On iPhone, use Safari: other browsers don\'t always offer this option.','En iPhone, usa Safari: otros navegadores no siempre ofrecen esta opción.'):L3('L\'icône 3Bet-poker apparaît ensuite sur votre écran d\'accueil.','The 3Bet-poker icon then appears on your home screen.','Luego aparece el icono de 3Bet-poker en tu pantalla de inicio.')}</p>
  <button type="button" class="big b-gold" data-x="1">OK</button></div>`;
  el.classList.add('on');el.querySelectorAll('[data-x]').forEach(x=>x.onclick=()=>el.classList.remove('on'));};
 // texte plus grand
 const ref=$('o-showlv')&&$('o-showlv').closest('label');
 if(ref&&!$('o-big')){const l=document.createElement('label');l.className='f bdopt';l.innerHTML=`<span><input type="checkbox" id="o-big"> ${L3('Texte plus grand','Larger text','Texto más grande')}</span><small>${L3('Agrandit tout l\'affichage (textes, boutons et cartes) pour mieux lire.','Enlarges everything (text, buttons and cards) for easier reading.','Agranda todo (textos, botones y cartas) para leer mejor.')}</small>`;
  ref.parentElement.insertBefore(l,ref.nextSibling);}
 const big=()=>document.documentElement.classList.toggle('bigtxt',!!me.big);
 if($('o-big')){$('o-big').checked=!!me.big;$('o-big').onchange=()=>{me.big=$('o-big').checked;saveMe();big();};}big();
},0);
$('board-me').onchange=()=>{me.board=$('board-me').checked;saveMe();CLD.lastBoard='';boardWrite(progLoad()).catch(()=>{});};
$('nick').addEventListener('change',()=>cloudDirty());
$('join').onclick=()=>{const raw=$('joincode').value.replace(/\s+/g,'').toLowerCase();if(/^\d{6}$/.test(raw)){mtJoin(raw,false);return;}if(/^\d{4}$/.test(raw)){needNick();if(raw[0]>='5'){location.hash='c-'+raw;clubEnter(raw,false);}else{location.hash='t-'+raw;$('wait').hidden=true;enter(raw,false);}return;}const cm=raw.match(/(?:^|#|\b)c-([a-z0-9]{4,10})$/);if(cm){needNick();location.hash='c-'+cm[1];clubEnter(cm[1],false);return;}const c=raw.replace(/^.*#?t-/,'');if(!/^[a-z0-9]{4,10}$/.test(c)){$('joincode').focus();return;}needNick();location.hash='t-'+c;$('wait').hidden=true;enter(c,false);};
$('copy').onclick=()=>{const v=$('link').value;try{navigator.clipboard.writeText(v).then(()=>{$('copy').textContent='¡Copiado!';},()=>{$('link').select();});}catch(e){$('link').select();}};
$('bot').onclick=()=>{if(!me.goldSeen)setTimeout(()=>goldShow(true),700);if(MF[me.fmt||'hu']){mStart(me.fmt||'hu');return;}if(MT)mStop();mForget();needNick();if(link){link.close();link=null;}history.replaceState(null,'',location.pathname+location.search);solo=true;
 Object.assign(sess,{dec:0,good:0,hands:0,list:[]});
 botSk=me.skill==='mix'?['deb','reg','exp'][rint(3)]:(me.skill||'exp');
 const c=Object.assign(cfgFromMe(),{b0:rint(2)});let g0,g1;g0=new Game(0,m=>setTimeout(()=>g1.recv(0,m),30),render);
 g1=new Game(1,m=>setTimeout(()=>g0.recv(1,m),30),g=>{botTurn(g);const s=g.s;if(s&&s.phase==='done'&&!g.hs(g.h).sent.nx){g.hs(g.h).sent.nx=1;learnFrom(s,0);setTimeout(()=>g.out({t:'nx',h:s.h}),600);}});
 G=g0;bot=g1;g0.out({t:'cfg',c});g0.out({t:'hi',nick:me.nick,av:me.av});g1.out({t:'hi',nick:'Bot '+SKN[botSk].toLowerCase(),av:'bot'});showTable();};
// ---- partager l'appli à un ami ----
const SHARE_URL=/github\.io$/.test(location.hostname)?location.origin+location.pathname.replace(/index\.html$/,''):'https://raw3bet.github.io/';
const SHARE_TXT="Vente a jugar al póker conmigo en 3Bet-poker 🃏♠️ Gratis, con fichas ficticias, entre amigos o contra bots, con un coach para mejorar.";
function shareOpen(url0,txt0){const SU=typeof url0==='string'?url0:SHARE_URL,ST=typeof txt0==='string'?txt0:SHARE_TXT;let el=$('share');if(!el){el=document.createElement('div');el.id='share';el.setAttribute('role','dialog');el.setAttribute('aria-label','Compartir la app');document.body.appendChild(el);}
 const u=encodeURIComponent(SU),t=encodeURIComponent(ST),tu=encodeURIComponent(ST+' '+SU),sub=encodeURIComponent('¿Una partida de póker?');
 const O=[['WhatsApp','#25d366','💬',`https://wa.me/?text=${tu}`],['SMS','#34a853','✉️',`sms:?&body=${tu}`],['E-mail','#4a8cff','📧',`mailto:?subject=${sub}&body=${tu}`],['Messenger','#0084ff','⚡',`fb-messenger://share/?link=${u}`],['Telegram','#29a9eb','✈️',`https://t.me/share/url?url=${u}&text=${t}`],['Facebook','#1877f2','f',`https://www.facebook.com/sharer/sharer.php?u=${u}`],['X','#111','𝕏',`https://twitter.com/intent/tweet?text=${t}&url=${u}`]];
 const nat=!!navigator.share;
 el.innerHTML=`<div class="shc"><div class="shg"></div><div class="shh"><img src="${(document.querySelector('link[rel=apple-touch-icon]')||document.querySelector('link[rel=icon]')||{}).href||''}" alt="" onerror="this.remove()"><div><b>Compartir 3Bet-poker</b><small>Invita a tus amigos a unirse</small></div><button class="x" id="sh-x" aria-label="Cerrar">✕</button></div>\n <div class="shl">${O.map(o=>`<a class="sho" href="${o[3]}" target="_blank" rel="noopener"><i style="background:${o[1]}">${o[2]}</i>${o[0]}</a>`).join('')}<button class="sho" id="sh-more" type="button"><i style="background:#5b6470">${nat?'⋯':'🔗'}</i>${nat?'Otros…':'Copiar'}</button></div>\n <div class="shk"><span>${SU.replace(/^https?:\/\//,'')}</span><button type="button" id="sh-copy">Copiar enlace</button></div>\n <p class="shn">Para jugar juntos: crea una partida en «Jugar con amigos» y envía el código de la mesa.</p></div>`;
 el.classList.add('on');const close=()=>el.classList.remove('on');$('sh-x').onclick=close;el.onclick=e=>{if(e.target===el)close();};
 const copy=async b=>{try{await navigator.clipboard.writeText(SU);}catch(e){const i=document.createElement('textarea');i.value=SU;document.body.appendChild(i);i.select();try{document.execCommand('copy');}catch(_){}i.remove();}const o=b.innerHTML;b.textContent='✓ Copiado';setTimeout(()=>b.innerHTML=o,1600);};
 $('sh-copy').onclick=e=>copy(e.currentTarget);$('sh-more').onclick=async e=>{if(nat){try{await navigator.share({title:'3Bet-poker',text:ST,url:SU});}catch(_){}}else copy($('sh-copy'));};}
// bilan quand on quitte une partie solo en cours (cash game ou tournoi abandonné)
function quitReport(){if(MT&&MT.club&&!CLREP.has(MT.gid)&&MT.s&&MT.s.h>=3){if(CL&&CL.host&&!MT.over){if(!confirm('¿Terminar la partida para todos y salir? Las cuentas se muestran a cada jugador.'))return true;clubEndNow();}else if(CL&&!CL.host&&!MT.over&&!MT.seats[0].out&&!confirm('¿Salir de la mesa? Tus fichas se quedan en tu sitio: podrás volver con el código de la mesa.'))return true;MT.qok=true;clubReport(MT,false,()=>$('quit').click());return true;}
 if(!solo||!me.coach)return false;
 if(MT&&!MT.reported&&sess.dec>=5){const T=MT,s=T.s;T.reported=true;const cash=T.cash,d=T.seats[0].stack+(s&&s.phase!=='done'?s.contrib[0]:0)-T.seats[0].buy*T.bl[1]*(T.cave||100);
  showReport({fmt:T.fk,mode:cash?'c':'t',skill:me.skill||'exp',N:T.N,abandon:!cash,hands:s?s.h:0,cashBB:cash?d/T.bl[1]:0},sess.list,null,()=>$('quit').click());return true;}
 if(bot&&G&&!G.reported&&!G.over&&sess.dec>=5){G.reported=true;const c=G.cfg||{},m=G.seat,cash=c.mode==='c',bb=cash&&c.bl?c.bl[1]:1;
  showReport({fmt:'hu',mode:cash?'c':'t',skill:botSk,N:2,abandon:!cash,hands:G.h,cashBB:cash?(G.stack[m]-((G.reb&&G.reb[m])||0)*bb*100-bb*100)/bb:0},sess.list,null,()=>$('quit').click());return true;}
 return false;}
$('quit').onclick=()=>{if(CL&&CL.mtt){mtQuit();return;}if(!CL&&!$('quit').dataset.ok&&((MT&&!MT.club&&!MT.over)||(bot&&G&&!G.over))&&!confirm(L3('Quitter la partie contre les robots ? Elle sera terminée.','Leave the game against the bots? It will end.','¿Salir de la partida contra los bots? Se terminará.')))return;$('quit').dataset.ok='1';setTimeout(()=>{delete $('quit').dataset.ok;},1500);if(quitReport())return;if(CL){if(CL.host&&MT&&MT.club&&!MT.over&&!MT.qok){if(!confirm('¿Terminar la partida para todos y salir?'))return;clubEndNow();setTimeout(()=>$('quit').click(),900);return;}if(CL.host)clForget(CL.code);else try{localStorage.removeItem('hu-clast');}catch(e){}clubLeave();}if(MT)mStop();if(link){link.close();link=null;}G=null;bot=null;solo=false;$('game').classList.remove('on');$('lobby').style.display='';progUI();history.replaceState(null,'',location.pathname+location.search);$('wait').hidden=true;};
function showTable(){$('lobby').style.display='none';$('game').classList.add('on');$('o-coachl').hidden=!solo;$('o-voxl').hidden=!solo;$('chat').hidden=!link;syncOpts();applyLook();render();}
// options en jeu
{const g=$('gear'),cl=()=>{g.open=false;};$('gearx').onclick=cl;$('gearbg').onclick=cl;document.addEventListener('keydown',e=>{if(e.key==='Escape'&&g.open)cl();});}
$('o-decor').innerHTML=DEC.map(d=>`<option value="${d[0]}">${d[3]}</option>`).join('');
$('chatf').onsubmit=e=>{e.preventDefault();sendChat($('chatin').value);$('chatin').value='';dictBase='';};
$('ttsOn').checked=!!me.tts;$('ttsOn').onchange=()=>{me.tts=$('ttsOn').checked;saveMe();if(!me.tts&&ttsApi)ttsApi.stop();};
$('mic').onclick=()=>{if(!dictApi)return;if(listening){dictApi.stop().then(()=>{sendChat($('chatin').value);$('chatin').value='';dictBase='';}).catch(()=>{});return;}
 const v=$('chatin').value.trim();dictBase=v?v+' ':'';dictApi.start().catch(e=>{if(e&&e.code==='not_granted')$('mic').hidden=true;});};
(async()=>{if(!(window.claude&&claude.use))return;try{dictApi=await claude.use('dictation');}catch(e){}
 if(dictApi){$('mic').hidden=false;dictApi.onPartial(({text})=>{$('chatin').value=dictBase+text;});dictApi.onFinal(({text})=>{dictBase+=text+' ';$('chatin').value=dictBase;});dictApi.onState(({state})=>{listening=state==='listening';$('mic').classList.toggle('on',listening);});}
 try{ttsApi=await claude.use('tts');}catch(e){}if(ttsApi)$('ttsl').hidden=false;})();
var syncOpts=()=>{$('o-hide').checked=!!me.hide;applyHide();const gu=!!(link&&!link.host);$('o-decor').value=(gu&&link.hostDec)||me.decor;$('o-decor').disabled=gu;$('o-decnote').hidden=!gu;$('o-four').checked=!!me.four;$('o-bb').checked=!!me.inBB;try{let l=$('o-oddsl');if(!l){l=document.createElement('label');l.id='o-oddsl';l.innerHTML=L3('📐 Cote du pot sous mes boutons','📐 Pot odds under my buttons','📐 Pot odds bajo mis botones')+'<input type="checkbox" id="o-odds">';$('o-bb').parentElement.after(l);$('o-odds').onchange=()=>{me.potOdds=$('o-odds').checked;saveMe();if(typeof MT!=='undefined'&&MT)mRender();};}$('o-odds').checked=!!me.potOdds;}catch(e){}$('o-cards').value=me.cards||'jb';$('o-frc').checked=!!me.frc;$('o-pause').value=String(me.pause);$('o-coach').checked=!!me.coach;if($('o-vox'))$('o-vox').checked=!!me.voxAuto;$('o-hand').checked=me.showHand!==false;$('o-snd').checked=me.sound!==false;$('o-handl').hidden=!solo;sndIcon();};syncOpts();
$('o-decor').onchange=()=>{me.decor=$('o-decor').value;saveMe();applyLook();};
$('o-cards').onchange=()=>{me.cards=$('o-cards').value;saveMe();applyLook();};
$('o-frc').onchange=()=>{me.frc=$('o-frc').checked;saveMe();if(MT)mRender();else if(G)render(G);};
$('o-four').onchange=()=>{me.four=$('o-four').checked;saveMe();applyLook();};$('o-bb').onchange=()=>{me.inBB=$('o-bb').checked;saveMe();if(typeof MT!=='undefined'&&MT)mRender();else if(typeof render==='function')try{render();}catch(e){}};

$('o-pause').onchange=()=>{me.pause=+$('o-pause').value;saveMe();};
$('o-hide').onchange=()=>{me.hide=$('o-hide').checked;saveMe();applyHide();};
$('o-hand').onchange=()=>{me.showHand=$('o-hand').checked;saveMe();render();};
$('o-snd').onchange=()=>{me.sound=$('o-snd').checked;saveMe();sndIcon();if(me.sound)SND.play('k');};
$('sndb').onclick=()=>{me.sound=me.sound===false;saveMe();syncOpts();if(me.sound)SND.play('k');};
$('o-coach').onchange=()=>{me.coach=$('o-coach').checked;saveMe();render();};$('o-vox').onchange=()=>{me.voxAuto=$('o-vox').checked;if(me.voxAuto&&!me.coach){me.coach=true;$('o-coach').checked=true;render();}saveMe();if(me.voxAuto)voxSay('El coach te leerá sus consejos en voz alta.');else voxStop();};
$('emos').innerHTML=['Buena suerte','Bien jugado','Buena jugada','GG','Qué suerte…','¿Vas de farol?','Estoy pensando','¡Ay!','Nice hand','¡Vamos, all-in!','Nada mal…','Respeto'].map((e,i)=>`<button type="button" data-e="${i}">${e}</button>`).join('');
const EMO=[...$('emos').children].map(b=>b.textContent);
$('emos').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.e;showEmo(0,i);if(link)link.emo(i);else if(bot&&Math.random()<.4)setTimeout(()=>showEmo(1,[1,3,10,11][rint(4)]),900);};
function showEmo(side,i){if(!(i>=0&&i<EMO.length))return;if(link)addChat(side,EMO[i]);showBub(side,EMO[i]);}
function showBub(side,txt){const el=$('p'+side).querySelector('.bub');el.textContent=txt.length>48?txt.slice(0,46)+'…':txt;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),txt.length>20?4000:2200);}
const cardEl=(c,cls='')=>{if(c==null)return`<div class="cd back ${cls}"></div>`;const r=RK[c>>2],u=SU[c&3];return`<div class="cd ${u} ${cls}" aria-label="${RN[c>>2]} de ${SUN[c&3]}"><b>${r==='T'?'10':me.frc?({J:'V',Q:'D',K:'R'}[r]||r):r}</b><i>${SYM[u]}</i><em>${SYM[u]}</em></div>`;};
const fmtN=n=>Math.round(n).toLocaleString('es-ES'),fmt=n=>(typeof MT!=='undefined'&&MT&&MT.eur&&typeof eurF==='function')?eurF(n):fmtN(n);
function legal(){const s=G.s,m=G.seat,o=1-m,st=G.stack,toCall=Math.max(0,s.bet[o]-s.bet[m]),max=s.bet[m]+st[m];
 return{toCall:Math.min(toCall,st[m]),canCheck:toCall===0,canRaise:st[m]>toCall&&st[o]>0,min:Math.min(max,s.bet[o]+Math.max(s.lastRaise,s.bb)),max,T:s.pot+s.bet[0]+s.bet[1]};}
function myTurn(){if(!G||!G.s)return false;const s=G.s,H=G.hs(G.h);if(s.phase!=='bet'||s.toAct!==G.seat||!H.hole)return false;return STP.slice(1,s.street+1).flat().every(k=>H.board[k]!==undefined);}
// ---- coach ----
let coachKey='',coachPol=null,coachVd=null,hintOn=false;
function coachCompute(){if(!solo||!me.coach||!myTurn())return;const s=G.s,key=s.h+'-'+s.n;if(key===coachKey)return;coachKey=key;coachPol=null;hintOn=false;
 setTimeout(()=>{if(coachKey!==key||!myTurn())return;const v=viewOf(G,G.seat,G.hs(G.h).hole);coachPol=policy(v);coachPol.v=v;renderCoach();},20);}
function act(a,x){if(!myTurn())return;const s=G.s,H0=G.hs(G.h),Lh0=legal();
 if(solo&&me.coach&&coachPol&&coachKey===s.h+'-'+s.n){const vd=verdict(coachPol,a,x);vd.st=s.street;coachVd=vd;sess.dec++;if(vd.lvl==='ok')sess.good++;else if(vd.lvl==='mid')sess.good+=0.5;sess.list.push({h:s.h,st:s.street,a,x,vd,help:!!hintOn,hole:H0.hole.slice(),board:[4,5,6,7,8].map(k=>H0.board[k]).filter(c=>c!==undefined),ai:a==='c'&&(Lh0.toCall>=G.stack[G.seat]||G.stack[1-G.seat]===0),w:decW(a,x,Lh0.toCall,G.stack[G.seat])});}
 G.out({t:'act',h:G.h,n:s.n,a,x:x||0});}
// ---- actions anticipées ----
let pre={k:'',v:null,tc:0,fired:''};
function preCtx(){if(MT){const T=MT,s=T.s;if(!s||s.phase!=='bet'||!s.hole[0]||s.folded[0]||s.allin[0]||T.seats[0].out)return null;return{key:'m'+s.h+'-'+s.street,toCall:Math.max(0,s.cur-s.bet[0])};}
 if(!G||!G.s)return null;const s=G.s,m=G.seat,H=G.hs(G.h);if(s.phase!=='bet'||!H.hole||s.folded===m||G.stack[m]===0)return null;return{key:G.h+'-'+s.street,toCall:Math.max(0,s.bet[1-m]-s.bet[m])};}
function renderPre(my){const c=my?null:preCtx(),acts=$('acts');acts.classList.toggle('pre',!!c);
 if(c){if(pre.k!==c.key)pre={k:c.key,v:null,tc:c.toCall,fired:''};if(pre.v==='k'&&c.toCall>0)pre.v=null;if(pre.v==='c'&&c.toCall!==pre.tc)pre.v=null;
  const B=[['a-f','cf',c.toCall>0?'Retirarse':'Pasar / Retirarse'],['a-c',c.toCall>0?'c':'k',c.toCall>0?'Pagar '+fmt(c.toCall):'Pasar'],['a-r','ca','Pagar todo']];
  for(const[id,v,l]of B){const b=$(id);b.disabled=false;b.textContent=l;b.dataset.pv=v;b.setAttribute('aria-pressed',String(pre.v===v));}
  if(pre.v==='c')pre.tc=c.toCall;return;}
 for(const id of['a-f','a-c','a-r'])$(id).removeAttribute('aria-pressed');$('a-f').textContent='Retirarse';
 if(my&&pre.v){const cur=MT?'m'+MT.s.h+'-'+MT.s.street:G.h+'-'+G.s.street;if(pre.k===cur&&pre.fired!==cur+'#'+(MT?MT.s.n:G.s.n)){const v=pre.v;pre.v=null;pre.fired=cur+'#'+(MT?MT.s.n:G.s.n);
   setTimeout(()=>{const L=MT?mLegalFor(0):legal();if(!(MT?mMyTurn():myTurn()))return;
    if(v==='cf')(L.canCheck?$('a-c'):$('a-f')).click();else if(v==='k'){if(L.canCheck)$('a-c').click();}else if(v==='c'){if(!L.canCheck&&L.toCall===pre.tc)$('a-c').click();}else if(v==='ca')$('a-c').click();},380);}}}
function preClick(id){if(!$('acts').classList.contains('pre'))return false;const v=$(id).dataset.pv;pre.v=pre.v===v?null:v;if(v==='c'){const c=preCtx();if(c)pre.tc=c.toCall;}render();return true;}
$('a-f').onclick=()=>{if(preClick('a-f'))return;if(MT)return mHuman('f');act('f');};
$('a-c').onclick=()=>{if(preClick('a-c'))return;if(MT){const L=mLegalFor(0);return mHuman(L.canCheck?'k':'c');}const L=legal();act(L.canCheck?'k':'c');};
$('a-r').onclick=()=>{if(preClick('a-r'))return;if(MT){const L=mLegalFor(0);return mHuman('r',Math.max(L.min,Math.min(L.max,+$('slider').value)));}const L=legal();act('r',Math.max(L.min,Math.min(L.max,+$('slider').value)));};
$('slider').oninput=()=>{const v=+$('slider').value,L=MT?mLegalFor(0):legal();const bb=MT&&MT.s?MT.s.bb:0,F=x=>MT?mAmt(x,bb):fmt(x);$('amt').textContent=F(v);$('a-r').textContent=v>=L.max?'All-in '+F(v):(L.canCheck?'Apostar ':'Subir a ')+F(v);};
$('rz').onclick=e=>{const b=e.target.closest('.q');if(!b)return;if(MT){if(!mMyTurn())return;const L=mLegalFor(0),c0=MT.s.cur,pot=L.T+L.toCall;const v={min:L.min,half:c0+pot/2,tq:c0+pot*0.75,pot:c0+pot,max:L.max}[b.dataset.q];$('slider').value=Math.round(Math.max(L.min,Math.min(L.max,v)));$('slider').oninput();return;}if(!myTurn())return;const L=legal(),s=G.s,o=1-G.seat,pot=L.T+L.toCall;
 const v={min:L.min,half:s.bet[o]+pot/2,tq:s.bet[o]+pot*0.75,pot:s.bet[o]+pot,max:L.max}[b.dataset.q];$('slider').value=Math.round(Math.max(L.min,Math.min(L.max,v)));$('slider').oninput();};
document.addEventListener('keydown',e=>{if((!G&&!MT)||document.querySelector('#replay.on,#report.on,#exo.on')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(k==='f')$('a-f').click();else if(k==='c'||k===' '){e.preventDefault();$('a-c').click();}else if(k==='r')$('a-r').click();else if(k==='enter'&&!$('result').hidden){const b=$('result').querySelector('[data-next]');if(b)b.click();}});
const tagOf=(e,bb)=>!e?'':e.a==='f'?'SE RETIRA':e.a==='k'?'PASA':e.a==='c'?(e.allin?'PAGA · ALL-IN':'PAGA'):e.allin?'ALL-IN':(e.bet?'APUESTA ':'SUBE ')+fmt(e.x);
const STN=['Preflop','Flop','Turn','River'];
let timerT=null,nextT=null,resKey='';
// ================= sons (synthétisés, aucun fichier) =================
const SND=(()=>{let ac=null,master=null,nb=null;const last={};
 const ctx=()=>{if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=0.55;master.connect(ac.destination);
   nb=ac.createBuffer(1,ac.sampleRate*0.5,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}catch(e){ac=null;return null;}}
  if(ac.state==='suspended')ac.resume();return ac;};
 addEventListener('pointerdown',()=>{if(me.sound!==false)ctx();},{capture:true,passive:true});
 const env=(g,t,v,d)=>{g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+0.004);g.gain.exponentialRampToValueAtTime(0.0001,t+d);};
 function tone(f,t0,d,v,type,f2){const a=ac,t=a.currentTime+t0,o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);env(g,t,v,d);o.connect(g);g.connect(master);o.start(t);o.stop(t+d+0.03);}
 function noise(t0,d,v,f,q,type,f2){const a=ac,t=a.currentTime+t0,src=a.createBufferSource(),fl=a.createBiquadFilter(),g=a.createGain();src.buffer=nb;fl.type=type||'bandpass';fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+d);fl.Q.value=q||1;env(g,t,v,d);src.connect(fl);fl.connect(g);g.connect(master);src.start(t,Math.random()*0.3);src.stop(t+d+0.03);}
 const chip=t=>{noise(t,0.035,0.28,5200,3);tone(3000+Math.random()*900,t,0.07,0.07);tone(4700+Math.random()*500,t+0.004,0.045,0.035);};
 const S={
  k:()=>{noise(0,0.06,0.6,520,1.5,'lowpass');tone(170,0,0.06,0.12);noise(0.12,0.06,0.5,520,1.5,'lowpass');tone(160,0.12,0.06,0.1);},
  c:()=>{chip(0);chip(0.075);},
  r:()=>{for(let i=0;i<4;i++)chip(i*0.06);tone(520,0.02,0.16,0.05,'triangle',780);},
  a:()=>{for(let i=0;i<8;i++)chip(i*0.045+Math.random()*0.02);tone(110,0,0.45,0.22,'triangle',62);noise(0,0.35,0.15,180,0.7,'lowpass');},
  f:()=>{noise(0,0.2,0.16,900,0.8,'bandpass',4200);},
  d:()=>{noise(0,0.05,0.22,3600,1.2);},
  turn:()=>{tone(880,0,0.16,0.09);tone(1318,0.11,0.26,0.09);},
  win:()=>{[523,659,784,1047].forEach((f,i)=>tone(f,i*0.085,0.22,0.1,'triangle'));for(let i=0;i<6;i++)chip(0.32+i*0.05);},
  lose:()=>{tone(392,0,0.2,0.07,'triangle');tone(311,0.16,0.32,0.07,'triangle');},
  up:()=>{tone(1175,0,0.12,0.07);tone(1568,0.07,0.12,0.07);tone(2093,0.14,0.2,0.06);},
 };
 return{play(k,delay){if(me.sound===false||!S[k])return;const now=performance.now();if(last[k]&&now-last[k]<70)return;last[k]=now;
   const run=()=>{if(!ctx())return;try{S[k]();}catch(e){}};delay?setTimeout(run,delay):run();}};})();
function sndIcon(){const on=me.sound!==false;$('sndb').innerHTML=`<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/>${on?'<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>':'<path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'}</svg>`;$('sndb').classList.toggle('off',!on);}
// suivi de l'état de la table pour jouer les sons au bon moment
let sndSt=null;
function sndTrack(t){// t:{h,log:[{me,a,allin}],nb,hole,done,win,turn,cat}
 const p=sndSt;sndSt=t;if(!p||p.h!==t.h){if(t.hole&&(!p||p.h!==t.h||!p.hole)){SND.play('d');SND.play('d',110);}if(t.nb){SND.play('d',260);}return;}
 for(let i=p.nlog;i<t.log.length;i++){const e=t.log[i];SND.play(e.allin&&e.a!=='f'?'a':e.a==='r'?'r':e.a==='c'?'c':e.a==='k'?'k':'f');}
 if(t.hole&&!p.hole){SND.play('d');SND.play('d',110);}
 for(let k=p.nb;k<t.nb;k++)SND.play('d',140+(k-p.nb)*110);
 if(t.done&&!p.done){if(t.win)SND.play('win',350);else if(t.inHand)SND.play('lose',350);}
 if(t.turn&&!p.turn)SND.play('turn',t.log.length>p.nlog?260:0);
 if(t.cat!=null&&p.cat!=null&&t.cat>p.cat&&t.cat>=1&&t.nb>=3)SND.play('up',t.nb>p.nb?520:150);}
// étiquette de la combinaison du joueur, posée sur ses cartes
let pillKey='';
function handPill(hole,board,h){const L=handLabel(hole,board);if(!L)return'';const k=h+'|'+L.t;const pop=pillKey&&pillKey!==k&&pillKey.split('|')[0]===String(h);pillKey=k;
 return`<div class="mh c${Math.min(L.cat,4)}${pop?' pop':''}${L.onBoard?' ob':''}" title="${CATN[L.cat]}: ${CATX[L.cat]}"><b>${L.t}</b>${L.sub?`<i>${L.sub}</i>`:''}</div>`;}
function render(){if(MT){mRender();return;}{const mm=$('memos');if(mm)mm.hidden=true;}if(!G||!$('game').classList.contains('on'))return;const s=G.s,m=G.seat,o=1-m,H=s?G.hs(G.h):null;applyLook();
 if(!G.prof[0]||!G.prof[1]||!s){$('msg').textContent=link&&!link.opp?'Esperando a tu amigo…':'Barajando las cartas…';drawSeats();return;}
 const c=G.cfg,P=G.prof;
 const lv=c.mode==='t'?`<span>Torneo · Mano <b>${G.h}</b></span><span>Ciegas <b>${s.sb}/${s.bb}</b></span><span>Suben en ${c.speed-((G.h-1)%c.speed)} mano(s)</span>`:`<span>Cash game · Mano <b>${G.h}</b></span><span>Ciegas <b>${c.bl[0]}/${c.bl[1]}</b></span><span>Resultado <b>${(G.stack[m]+(s.phase==='done'?0:s.bet[m])-(G.reb[m]+1)*c.bl[1]*100>=0?'+':'')+fmt(G.stack[m]+(s.phase==='done'?0:s.bet[m]+0)-(G.reb[m]+1)*c.bl[1]*100)}</b></span>`;
 $('info').innerHTML=lv+(solo&&sess.dec?`<span>Coach: <b>${Math.round(sess.good/sess.dec*100)} %</b> de decisiones buenas</span>`:'');
 drawSeats();
 const sd=s.res&&s.res.sd;let hlSet=null;
 if(sd){const w=s.res.w[0];hlSet=new Set(best5(sd.c[w].concat(sd.bd)).five);}
 const cls=x=>hlSet?(hlSet.has(x)?'hl':'dim'):'';
 const reveal=solo&&bot&&(s.phase==='done'||(s.phase==='show'&&s.allin&&s.folded==null))?bot.hs(bot.h).hole:null;
 const hbd=[4,5,6,7,8].map(k=>H.board[k]).filter(x=>x!==undefined);
 $('c0').innerHTML=(H.hole?H.hole.map(x=>cardEl(x,cls(x))):[cardEl(null),cardEl(null)]).join('')+(solo&&me.showHand!==false&&H.hole&&s.folded!==m?handPill(H.hole,hbd,G.h):'');
 sndTrack({h:G.h,log:s.log.map(e=>({a:e.a,allin:e.allin})),nlog:s.log.length,nb:hbd.length,hole:!!H.hole,done:s.phase==='done',win:s.phase==='done'&&s.res.w.includes(m),inHand:s.folded!==m,turn:myTurn(),cat:H.hole&&hbd.length>=3?best5(H.hole.concat(hbd)).v>>20:null});
 $('c1').innerHTML=(sd?sd.c[o].map(x=>cardEl(x,cls(x))):reveal?reveal.map(x=>cardEl(x,s.phase==='show'?cls(x):'dim')):s.folded===o?[]:[cardEl(null),cardEl(null)]).join('');
 const bk=[4,5,6,7,8];$('board').innerHTML=bk.map(k=>H.board[k]!==undefined?cardEl(H.board[k],cls(H.board[k])):'<div class="cd slot"></div>').join('');
 const T=s.pot+s.bet[0]+s.bet[1];$('pot').innerHTML=`<span class="stackc"><i></i><i></i><i></i></span>Bote ${fmt(s.phase==='done'?s.res.T:T)}`;
 for(const[i,side]of[[m,0],[o,1]]){const b=$('b'+side);if(s.bet[i]>0&&s.phase!=='done'){b.hidden=false;b.innerHTML=`<span class="stackc"><i></i><i></i><i></i></span>${fmt(s.bet[i])}`;}else b.hidden=true;}
 let msg='';const nm=i=>P[i].nick;
 if(G.err)msg='Problema de sincronización: '+G.err+'. Sal y vuelve a crear la mesa.';
 else if(link&&!link.opp)msg='Tu amigo ha dejado la mesa. Esperando a que vuelva…';
 else if(s.phase==='done')msg=s.res.w.length>1?'Bote dividido':(s.res.w[0]===m?'Ganas ':nm(s.res.w[0])+' gana ')+fmt(s.res.T);
 else if(s.phase==='show')msg=s.allin?'All-in y pagado: se muestran todas las cartas…':'Showdown…';
 else if(!H.hole)msg='Barajado cifrado de las cartas…';
 else if(s.toAct===m)msg=myTurn()?STN[s.street]+' · te toca':'Repartiendo…';
 else msg=nm(o)+' está pensando…';
 $('msg').textContent=msg;
 const ov=$('over');if(G.over){ov.classList.add('on');ov.innerHTML=`<h2>${G.over.w===m?'¡Victoria! 🏆':'Derrota… 😢'}</h2><p></p><button class="big b-gold" id="again" style="max-width:280px">Revancha</button>`;ov.querySelector('p').textContent=(G.over.w===m?'Has ganado el torneo':P[o].nick+' gana el torneo')+` en ${G.h} manos.`;if(solo&&bot&&!G.reported){G.reported=true;const g0=G,win=G.over.w===m;setTimeout(()=>{if(G===g0)showReport({fmt:'hu',mode:'t',skill:botSk,place:win?1:2,N:2,win,itm:win,hands:G.h},sess.list,()=>$('bot').click(),()=>$('quit').click());},700);}$('again').onclick=()=>{if(bot)$('bot').click();else if(link&&link.host)link.newGame();else $('msg').textContent='Tu amigo puede lanzar la revancha.';};}else ov.classList.remove('on');
 const my=myTurn(),done=s.phase==='done';$('acts').hidden=done;
 for(const id of['a-f','a-c','a-r'])$(id).disabled=!my;$('rz').style.visibility=my?'visible':'hidden';
 if(my){const L=legal();$('a-c').textContent=L.canCheck?'Pasar':'Pagar '+fmt(L.toCall)+(L.toCall>=G.stack[m]?' (all-in)':'');
  $('a-r').disabled=!L.canRaise;$('rz').style.visibility=L.canRaise?'visible':'hidden';const sl=$('slider'),key=s.h+'-'+s.n;if(key!==lastKey){lastKey=key;sl.min=L.min;sl.max=L.max;sl.step=1;sl.value=L.min;}$('slider').oninput();}
 else{$('a-c').textContent='Pasar';$('a-r').textContent='Subir';}
 renderPre(my);
 $('hist').innerHTML='';for(const h of G.hist.slice(0,40)){const li=document.createElement('li');li.textContent=h;$('hist').appendChild(li);}
 renderResult();coachCompute();renderCoach();
 clearTimeout(timerT);if(c.timer&&s.phase==='bet'&&!G.err){const left=c.timer*1000-(Date.now()-s.turnAt);if(left<=0&&my){act(legal().canCheck?'k':'f');}else timerT=setTimeout(render,250);}
}
function drawSeats(){const m=G.seat,s=G.s;for(const[i,side]of[[m,0],[1-m,1]]){const p=$('p'+side),pr=G.prof[i];{const av=p.querySelector('.ava'),k=pr?pr.av:'';const kk=k+(PICS.has(k)?'+':'');if(av._k!==kk){av._k=kk;av.innerHTML=k?FACES.svg(k):'⌛';}}p.querySelector('.nk').textContent=pr?pr.nick:'Esperando';
  p.querySelector('.st').textContent=s?mAmt(G.stack[i],s.bb):'';p.classList.toggle('turn',!!s&&s.phase==='bet'&&s.toAct===i);p.classList.toggle('win',!!s&&s.phase==='done'&&s.res.w.includes(i));
  let d=p.querySelector('.dealer');if(s&&s.b===i){if(!d){d=document.createElement('div');d.className='dealer';d.textContent='D';d.title='Botón (ciega pequeña)';p.appendChild(d);}}else if(d)d.remove();
  let t=p.querySelector('.tag');const last=s&&s.phase!=='done'?s.log.filter(e=>e.f===i&&e.st===s.street).slice(-1)[0]:null;const tx=last?tagOf(last,s.bb):'';
  if(tx){if(!t){t=document.createElement('div');t.className='tag';p.appendChild(t);}t.textContent=tx;}else if(t)t.remove();
  const ring=s&&G.cfg.timer&&s.phase==='bet'&&s.toAct===i?Math.max(0,100-(Date.now()-s.turnAt)/(G.cfg.timer*10)):100;p.querySelector('.ava').style.setProperty('--t',ring+'%');}}
// ---- résultat de la main (expliqué) ----
function renderResult(){const s=G.s,el=$('result');if(!s||s.phase!=='done'||G.over){el.hidden=true;clearInterval(nextT);return;}
 const key=G.h+'';if(resKey===key&&!el.hidden)return;resKey=key;el.hidden=false;const sd=$('side2');if(sd&&sd.scrollHeight>sd.clientHeight)sd.scrollTop=0;const m=G.seat,o=1-m,P=G.prof,r=s.res,H=G.hs(G.h);
 const box=[];const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const winnerName=r.w.length>1?'Bote dividido':(r.w[0]===m?'Ganas':esc(P[r.w[0]].nick)+' gana');
 box.push(`<h3>${winnerName}${r.w.length>1?':':''} ${fmt(r.T)} fichas</h3>`);
 if(r.sd){const bd=r.sd.bd,b=[0,1].map(i=>best5(r.sd.c[i].concat(bd)));const order=[m,o];
  for(const i of order){const cat=r.sd.v[i]>>20,win=r.w.includes(i);
   box.push(`<div class="hand${win?' w':''}"><div class="mini">${sortFive(b[i].five).map(x=>cardEl(x)).join('')}</div><div><div class="who">${esc(P[i].nick)}${i===m?' (tú)':''}</div><div class="what">${describe(r.sd.v[i],b[i].five)}</div><div class="ex">${CATN[cat]} = ${CATX[cat]}</div></div>${win?'<span class="badge">GANA</span>':''}</div>`);}
  const w=r.w[0],l=1-w;box.push(`<p class="why"><b>¿Por qué?</b> ${r.w.length>1?'Los dos jugadores tienen exactamente la misma mano de 5 cartas: el bote se divide.':whyWins(r.sd.v[w],r.sd.v[l],b[w].five,b[l].five)} <span class="note">Siempre cuenta la mejor combinación de 5 cartas entre las 2 cartas del jugador y las 5 de la mesa (en verde en la mesa).</span></p>`);
  const cats=new Set([r.sd.v[0]>>20,r.sd.v[1]>>20]);box.push(`<div class="ladder" aria-label="Orden de las manos, de la más débil a la más fuerte">${CATN.map((n,i)=>`<span class="${cats.has(i)?'on':''}">${n}</span>`).join('')}</div>`);}
 else{const f=s.folded;box.push(`<p class="why">${f===m?'Te has retirado':esc(P[f].nick)+' se retira'}: ${f===m?esc(P[o].nick)+' se lleva':'te llevas'} el bote <b data-${f===m?'':'z'}s="">sin enseñar las cartas</b>. <span class="note">En el póker, cuando un jugador abandona, el otro gana el bote sin showdown.</span></p>`);
  if(solo&&bot){const bh=bot.hs(bot.h).hole;if(bh){const bd=[4,5,6,7,8].map(k=>H.board[k]).filter(x=>x!==undefined);const b5=bd.length>=3?best5(bh.concat(bd)):null;box.push(`<div class="hand"><div class="mini">${bh.map(x=>cardEl(x)).join('')}</div><div><div class="who">El bot tenía (mostrado para practicar)</div><div class="what">${b5?describe(b5.v,b5.five):'Mano inicial'}</div></div></div>`);}}}
 if(solo&&me.coach){const L=sess.list.filter(x=>x.h===G.h);if(L.length){box.push(`<div class="note vxh" style="margin:8px 0">Tus decisiones en esta mano: ${L.map(x=>(x.vd.lvl==='ok'?'✓':x.vd.lvl==='mid'?'≈':'✗')+' '+STN[x.st].toLowerCase()).join(' · ')} ${voxHandBtn(L)}</div>`);setTimeout(()=>voxHand('s'+G.h+'-'+sess.dec,L),350);}}
 const auto=me.pause>0;box.push(`<div class="next"><button class="big b-gold" data-next="1">Siguiente mano${auto?` <span id="cd">(${me.pause})</span>`:''}</button></div>`);
 el.innerHTML=box.join('');let left=me.pause;const go=()=>{clearInterval(nextT);const H2=G.hs(G.h);if(!H2.sent.nx){H2.sent.nx=1;G.out({t:'nx',h:G.h});}const b=el.querySelector('[data-next]');if(b&&G.s.phase==='done'){b.disabled=true;b.textContent=link?'Esperando a '+P[o].nick+'…':'…';}};
 el.querySelector('[data-next]').onclick=go;clearInterval(nextT);if(auto)nextT=setInterval(()=>{if(voxBusy())return;left--;const cd=$('cd');if(cd)cd.textContent='('+left+')';if(left<=0)go();},1000);}
// ---- ligne compacte du coach (téléphone) ----
function renderCline(){const el=$('cline');if(!solo||!me.coach||!G||!G.s||!myTurn()||!coachPol||coachKey!==G.s.h+'-'+G.s.n){el.hidden=true;return;}
 const i=coachPol.info,H=G.hs(G.h);let main='';if(H.hole){const bd=[4,5,6,7,8].map(k=>H.board[k]).filter(x=>x!==undefined);main=bd.length?describe(best5(H.hole.concat(bd)).v,best5(H.hole.concat(bd)).five):'top '+f1(RANKPCT[clsOf(H.hole)])+' %';}
 const bits=[`<b>${main}</b>`];if(i.eq!=null)bits.push(`probabilidades <b>${pc(i.eq)}</b>`);if(i.toCall>0)bits.push(`necesitas <b>${pc(i.req)}</b>`);
 const k='cl'+G.s.h+'-'+G.s.n+hintOn;if(el._k===k&&!el.hidden)return;el._k=k;el.hidden=false;
 el.innerHTML=`<span>${bits.join(' · ')}</span><button type="button" id="clbtn">${hintOn?'Experto: '+label(coachPol.opts[0]):'Consejo'}</button>`;
 $('clbtn').onclick=()=>{if(!hintOn){hintOn=true;renderCoach();}else $('coach').scrollIntoView({behavior:'smooth',block:'start'});};}
// ---- panneau du coach ----
function renderCoach(){const el=$('coach');renderCline();if(!solo||!me.coach||!G||!G.s){el.hidden=true;return;}el.hidden=false;const s=G.s,H=G.hs(G.h);
 const parts=[`<h3>Coach <button type="button" class="goldb" data-gold="1">📌 Reglas de oro</button><small>${sess.dec?`${Math.round(sess.good)}/${sess.dec} decisiones buenas`:'Analiza cada una de tus decisiones'}</small></h3>`];
 if(H.hole){const bd=[4,5,6,7,8].map(k=>H.board[k]).filter(x=>x!==undefined);const b5=best5(H.hole.concat(bd));
  const d=draws(H.hole,bd);parts.push(`<dl class="kv"><dt>Tu mano</dt><dd>${bd.length?describe(b5.v,b5.five):'Mano inicial: top '+f1(RANKPCT[clsOf(H.hole)])+' %'}</dd>${d.outs?`<dt>Proyecto</dt><dd>${drawText(d)}: ${d.outs} outs ≈ ${Math.min(99,d.outs*(bd.length===3&&!(coachPol&&coachPol.info.toCall>0)?4:2))} %${bd.length===3?(coachPol&&coachPol.info.toCall>0?' para la siguiente carta (pagas carta a carta: ×2)':' hasta el river (×4)'):''}</dd>`:''}</dl>`);}
 if(myTurn()&&coachPol&&coachKey===s.h+'-'+s.n){const i=coachPol.info;
  if(i.toCall>0)parts.push(`<dl class="kv" style="margin-top:6px"><dt>Cuotas del bote</dt><dd>pagar ${fmt(i.toCall)} por un bote de ${fmt(i.T+i.toCall)} → necesitas <span style="white-space:nowrap">${pc(i.req)}</span></dd></dl>`);
  if(i.eq!=null)parts.push(`<div class="note" style="margin-top:8px">Tus probabilidades contra las manos probables del bot: <b style="color:var(--ink)">${pc(i.eq)}</b></div><div class="meter"><i style="width:${Math.round(i.eq*100)}%"></i>${i.toCall>0?`<u style="left:${Math.round(i.req*100)}%" title="Mínimo para pagar"></u>`:''}</div>`);
  if(i.nash!=null)parts.push(`<div class="note">Teoría Nash con ${f1(i.eff)} BB: top ${f1(i.nash)} % de las manos.</div>`);
  if(hintOn){const b=coachPol.opts[0];parts.push(`<div class="vd ok"><b>Un experto jugaría: ${label(b)}</b>${b.why}${(()=>{const o=coachPol.opts.slice(1).find(x=>label(x)!==label(b));return o?` <span class="note">(a veces: ${label(o)})</span>`:'';})()}</div>`);}
  else parts.push(`<button class="hint" id="hint">¿Qué haría un experto?</button>`);}
 else if(myTurn())parts.push('<div class="note">El coach está calculando…</div>');
 if(coachVd){const v=coachVd;parts.push(`<div class="vd ${v.lvl}"><b>${v.lvl==='ok'?'✓ Buena decisión':v.lvl==='mid'?'≈ Defendible':'✗ A mejorar'}${v.st!=null?' <small style="opacity:.7;font-weight:400">(tu decisión '+(STN[v.st]||'').toLowerCase()+')</small>':''}</b>${v.why}</div>`);}
 el.innerHTML=lexify(parts.join(''));const hb=$('hint');if(hb)hb.onclick=()=>{hintOn=true;renderCoach();};}

// ---- plein écran à l'horizontale ----
function fsOn(){return!!(document.fullscreenElement||document.webkitFullscreenElement);}
function fsMsg(t){const d=document.createElement('div');d.className='fsmsg';d.innerHTML=`<div><span class="ph">📱</span><p>${t}</p><button class="big b-gold" type="button">OK</button></div>`;d.onclick=()=>d.remove();document.body.appendChild(d);}
async function fsToggle(){const de=document.documentElement;
 if(fsOn()){try{screen.orientation&&screen.orientation.unlock&&screen.orientation.unlock();}catch(e){}try{await(document.exitFullscreen||document.webkitExitFullscreen).call(document);}catch(e){}return;}
 const rq=de.requestFullscreen||de.webkitRequestFullscreen;let ok=false;
 if(rq){try{await rq.call(de,{navigationUI:'hide'});ok=fsOn();}catch(e){}}
 let locked=false;if(ok&&screen.orientation&&screen.orientation.lock){try{await screen.orientation.lock('landscape');locked=true;}catch(e){}}
 if(!ok)fsMsg(/iphone|ipod/i.test(navigator.userAgent)?'En iPhone, la pantalla completa funciona desde la app instalada (botón «Instalar» en la pantalla de inicio). <b>Luego gira el móvil en horizontal</b>: la mesa se adapta sola.':'La pantalla completa no está permitida aquí. Abre el juego en el navegador o en la app instalada y vuelve a intentarlo. <b>Gira el móvil en horizontal</b>: la mesa se adapta sola.');
 else if(!locked&&innerHeight>innerWidth)fsMsg('<b>Gira el móvil en horizontal</b> para ver mejor la mesa.');}
{const fb=document.getElementById('fsb');if(fb){fb.onclick=fsToggle;const up=()=>{fb.textContent=fsOn()?'✕':'⛶';fb.title=fsOn()?'Salir de pantalla completa':'Pantalla completa';};document.addEventListener('fullscreenchange',up);document.addEventListener('webkitfullscreenchange',up);}}
// ---- coach vocal : la voix du téléphone lit les conseils (aucune installation, fonctionne hors connexion) ----
const VOX_OK=typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined';let voxCur=null,voxV=null;
function voxVoice(){if(!VOX_OK)return null;if(voxV)return voxV;const L=speechSynthesis.getVoices().filter(v=>/^es/i.test(v.lang));if(!L.length)return null;
 const sc=v=>(/es[-_]ES/i.test(v.lang)?4:0)+(/natural|neural|premium|enhanced|google|mónica|monica|jorge|lucía|lucia|elvira|álvaro|alvaro/i.test(v.name)?3:0)+(v.localService?1:0);voxV=L.sort((a,b)=>sc(b)-sc(a))[0];return voxV;}
if(VOX_OK&&speechSynthesis.addEventListener)speechSynthesis.addEventListener('voiceschanged',()=>{voxV=null;});
const VOX_R={A:'As',K:'Rey',Q:'Reina',J:'Jota',T:'10'},VOX_S={'♠':'picas','♥':'corazones','♦':'diamantes','♣':'tréboles'};
function voxClean(t){return String(t).replace(/\b(10|[2-9TJQKA])\s?([♠♥♦♣])/g,(m,r,s)=>(VOX_R[r]||r)+' de '+VOX_S[s]).replace(/[♠♥♦♣]/g,m=>' '+VOX_S[m]+' ')
 .replace(/(\d)\s?BB\b/g,'$1 ciegas grandes').replace(/\bBB\b/g,'ciega grande').replace(/(\d),(\d)/g,'$1 coma $2').replace(/\s?%/g,' por ciento').replace(/≈/g,'aproximadamente ').replace(/×/g,' por ').replace(/÷/g,' dividido entre ').replace(/→/g,', ')
 .replace(/\bvs\b/g,'contra').replace(/\b3-bet\b/gi,'3 bet').replace(/\bc-bet\b/gi,'c bet').replace(/\bAKs\b/g,'As Rey del mismo palo').replace(/\bAKo\b/g,'As Rey de distinto palo')
 .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}✓✗●○▶]/gu,' ').replace(/\s*\n+\s*/g,'. ').replace(/\s{2,}/g,' ').trim();}
function voxStop(){if(VOX_OK)speechSynthesis.cancel();if(voxCur)voxCur.classList.remove('on');voxCur=null;}
function voxSay(t,btn){if(!VOX_OK||!t)return;voxStop();try{speechSynthesis.resume();}catch(e){}const parts=voxClean(t).match(/[^.!?;:]+[.!?;:]?/g)||[];let k=0;if(btn){btn.classList.add('on');voxCur=btn;}
 const next=()=>{if(k>=parts.length){if(btn&&voxCur===btn)voxStop();return;}const u=new SpeechSynthesisUtterance(parts[k++].trim());u.lang='es-ES';const v=voxVoice();if(v)u.voice=v;u.rate=me.voxRate||1.03;u.pitch=1;u.onend=next;u.onerror=()=>{if(voxCur===btn)voxStop();};speechSynthesis.speak(u);};next();}
function voxBtn(){return VOX_OK?'<button type="button" class="vox" aria-label="Escuchar al coach" title="Escuchar">🔊</button>':'';}
function voxText(b){if(b.dataset&&b.dataset.t)return b.dataset.t;const box=b.closest('[data-vox]')||b.parentElement;const c=box.cloneNode(true);c.querySelectorAll('.vox,button,.ex-rule span,.note').forEach(e=>{if(e.matches('.ex-rule span'))e.textContent='Recuerda: ';else e.remove();});return c.innerText;}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.vox');if(!b)return;e.preventDefault();e.stopPropagation();if(voxCur===b){voxStop();return;}voxSay(voxText(b),b);},true);
function voxAuto(t){if(me.voxAuto&&VOX_OK)voxSay(t);}
// fin de main : le coach lit ses verdicts sur les décisions de la main
// ---- les 5 règles d'or du débutant (aide-mémoire, montré avant la 1re partie) ----
const GOLD=[['🃏','Juega pocas manos','Más o menos 1 mano de cada 4: las parejas, As con una carta alta, dos figuras. Mira el «top x %» encima de los botones: por encima del 25 %, tírala (en el botón, hasta el 44 %; en cara a cara, hasta el 80 %). Todo está en la tabla de manos, en los ejercicios.'],
 ['⬆️','Entra subiendo','Si tu mano es buena, sube en vez de pagar: a menudo ganas el bote en el acto y, si no, tienes la iniciativa.'],
 ['🎯','Apuesta cuando ligas','Pareja máxima o mejor: apuesta entre ½ y ¾ del bote. Si no tienes nada y el rival apuesta: retírate sin remordimientos.'],
 ['⚖️','Compara dos cifras','Paga solo si tus «probabilidades» superan el «necesitas x %» que muestra el coach. Es la regla que te hace ganar a la larga.'],
 ['🌊','Los proyectos','Con 8 outs o más (color, escalera abierta), pagar una apuesta pequeña es rentable. Cuenta: outs × 2 ≈ % para la siguiente carta.']];
function goldShow(first){me.goldSeen=1;try{saveMe();}catch(e){}let d=document.getElementById('gold');if(d)d.remove();d=document.createElement('div');d.id='gold';d.className='lxpop gold';
 d.innerHTML=`<div><b>${first?'Antes de jugar: ':''}las 5 reglas de oro</b><ol>${GOLD.map(([i,t,x])=>`<li><span>${i}</span><div><strong>${t}</strong><br>${x}</div></li>`).join('')}</ol><p class="note">El coach te corrige al final de cada mano: toca sus indicadores ✓ ≈ ✗ para entenderlo. Las palabras subrayadas con puntos se explican con un toque.</p><button type="button" class="chip">¡Vamos!</button></div>`;
 d.onclick=ev=>{if(ev.target===d||ev.target.tagName==='BUTTON')d.remove();};document.body.appendChild(d);}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-gold]');if(b){e.preventDefault();goldShow(false);}},true);
function vdRule(x){const a=x.a,b=x.vd&&x.vd.best?x.vd.best.a:null,k=y=>y==='k'||y==='c'?'c':y,pre=x.st===0;if(!b||x.vd.lvl==='ok')return'';
 if(pre){if(k(a)==='c'&&b==='r')return'Con una buena mano antes del flop, sube en vez de pagar: tomas la iniciativa y a menudo ganas el bote en el acto.';
  if(a!=='f'&&b==='f')return'Antes del flop, tira las manos débiles: jugar menos manos, pero jugarlas fuerte, es el secreto n.º 1. Mira el «top x %» encima de los botones.';
  if(a==='f'&&b!=='f')return'Esta mano era lo bastante fuerte para jugarla aquí. Cuanto más cerca estés del botón (y menos jugadores queden detrás), más manos puedes jugar.';
  if(a==='r'&&k(b)==='c')return'Subir aquí no aporta nada: pagar mantiene en juego las manos más débiles.';}
 if(k(a)==='c'&&b==='f')return'Paga solo si tus probabilidades superan el «necesitas x %» que muestra el coach.';
 if(a==='f'&&k(b)==='c')return'Tus probabilidades superaban el «necesitas x %»: pagar era rentable a largo plazo.';
 if(a==='f'&&b==='r')return'Mano demasiado fuerte para abandonar: con una mano grande o un buen proyecto, se sube.';
 if(k(a)==='c'&&b==='r')return'Con una mano fuerte, apuesta o sube por valor: los rivales pagan con manos peores. Pagar o pasar deja escapar fichas.';
 if(a==='r'&&k(b)==='c')return'Apostar aquí hace huir a las manos más débiles y solo deja en juego las mejores: pasa o paga.';
 if(a==='r'&&b==='f')return'Este farol sale demasiado caro: mejor farolea con un proyecto (semifarol), que aún puede ganar si te pagan.';
 return'';}
function vdExpHTML(x){const v=x.vd,lv=v.lvl==='ok'?'✓ Buena decisión':v.lvl==='mid'?'≈ Defendible':'✗ A mejorar',r=vdRule(x);const t=typeof lexify==='function'?lexify:(s=>s);
 return`<div class="rs-exp ${v.lvl}"><b>${lv} · ${STN[x.st]}</b> ${t(String(v.why))}${r?`<div class="rs-rule">📌 <b>Recuerda:</b> ${t(r)}</div>`:''}</div>`;}
function voxHandTxt(L){return L.map(x=>{const r=vdRule(x);return STN[x.st]+': '+(x.vd.lvl==='ok'?'buena decisión':x.vd.lvl==='mid'?'decisión defendible':'a mejorar')+'. '+String(x.vd.why).replace(/<[^>]+>/g,' ')+(r?' Recuerda: '+r:'');}).join(' ');}
let voxHK='';function voxHand(k,L){if(!L.length||voxHK===k)return;voxHK=k;voxAuto(voxHandTxt(L));}
function voxHandBtn(L){return VOX_OK&&L.length?`<button type="button" class="vox" aria-label="Escuchar al coach" title="Escuchar" data-t="${voxHandTxt(L).replace(/"/g,'&quot;')}">🔊</button>`:'';}
const voxBusy=()=>VOX_OK&&(speechSynthesis.speaking||speechSynthesis.pending);
// téléphones (iPhone surtout) : la voix doit être « débloquée » par un premier toucher de l'écran
let voxUnl=false;document.addEventListener('pointerdown',()=>{if(voxUnl||!VOX_OK||!me.voxAuto)return;voxUnl=true;try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;u.lang='es-ES';speechSynthesis.speak(u);}catch(e){}},true);
// ================= progression : bilan de partie, expérience, écussons =================
const PROG_KEY='hu-prog';
function progLoad(){try{const p=JSON.parse(localStorage.getItem(PROG_KEY));if(p&&typeof p.xp==='number')return Object.assign(progEmpty(),p);}catch(e){}return progEmpty();}
function progEmpty(){return{xp:0,games:0,wins:0,itm:0,fmt:{},grades:[],tot:{dec:0,ok:0,mid:0,bad:0,folds:0,aiCalls:0},badges:{},streak:0};}
function progStore(p){try{localStorage.setItem(PROG_KEY,JSON.stringify(p));}catch(e){}cloudDirty();}
// niveaux : il faut 120, puis 120+60, puis 120+120… points d'expérience
const lvlNeed=n=>120+60*(n-1);
let myLvC={t:0,v:0};function myLvl(){if(me.showLv===false)return 0;const n=Date.now();if(n-myLvC.t>4000){myLvC={t:n,v:lvlOf(progLoad().xp||0).n};}return myLvC.v;}
function lvlOf(xp){let n=1,left=xp;while(left>=lvlNeed(n)){left-=lvlNeed(n);n++;}return{n,cur:left,need:lvlNeed(n)};}
const LVT=[[1,'Principiante'],[4,'Aficionado'],[8,'Habitual'],[13,'Grinder'],[19,'Tiburón'],[26,'Pro'],[35,'Leyenda']];
const lvlTitle=n=>LVT.filter(x=>n>=x[0]).slice(-1)[0][1];
// écussons
const BADGES=[
 {id:'first',t:'Primer paso',d:'Terminar una primera partida de entrenamiento.',k:'b',g:'♣'},
 {id:'games10',t:'Habitual del club',d:'Jugar 10 partidas de entrenamiento.',k:'b',g:'10'},
 {id:'win1',t:'Primera victoria',d:'Ganar un torneo contra los bots.',k:'s',g:'★'},
 {id:'hero',t:'Buen call',d:'Pagar con acierto un all-in rival (el coach lo valida).',k:'s',g:'✓'},
 {id:'disc',t:'Disciplina',d:'Acertar 50 decisiones de retirarse.',k:'s',g:'50'},
 {id:'itm10',t:'En los premios',d:'Terminar en puestos de premio en una mesa de 10.',k:'s',g:'$'},
 {id:'streak3',t:'Racha sólida',d:'Sacar 14/20 o más en tres partidas seguidas.',k:'s',g:'×3'},
 {id:'lvl10',t:'Nivel 10',d:'Alcanzar el nivel 10.',k:'s',g:'X'},
 {id:'expresso5',t:'Rey del Exprés',d:'Ganar 5 Exprés.',k:'g',g:'♛'},
 {id:'shark',t:'Cazador de tiburones',d:'Ganar un torneo contra bots expertos.',k:'g',g:'♠'},
 {id:'grade16',t:'Sobresaliente',d:'Sacar 16/20 o más en una partida (10 decisiones como mínimo).',k:'g',g:'16'},
 {id:'perfect',t:'Sin fallos',d:'Ningún error en una partida de al menos 10 decisiones.',k:'g',g:'✦'},
 {id:'prog',t:'Progresando',d:'Media de tus 5 últimas notas 2 puntos por encima de la de tus 5 primeras.',k:'g',g:'↗'},
 {id:'exo1',t:'Estudioso',d:'Terminar una serie de ejercicios.',k:'b',g:'✎'},
 {id:'exo10',t:'Examen perfecto',d:'Sacar 10/10 en una serie de ejercicios.',k:'s',g:'10'},
 {id:'exoall',t:'Vuelta completa',d:'Sacar al menos 8/10 en cada uno de los temas de ejercicios.',k:'g',g:'8'},
 {id:'games50',t:'Pilar del club',d:'Jugar 50 partidas de entrenamiento.',k:'g',g:'50'},
];
const BKC={b:['#d79a5d','#8a5228'],s:['#e3e9ef','#8d99a6'],g:['#ffe08a','#c18a12']};
function badgeSvg(b,on){const[c1,c2]=on?BKC[b.k]:['#4a5058','#2b2f34'],id='bg'+b.id+(on?1:0);
 return`<svg viewBox="0 0 48 56" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
 <path d="M24 2 L44 9 V27 C44 41 35 49 24 54 C13 49 4 41 4 27 V9 Z" fill="url(#${id})" stroke="${on?'#fff8':'#ffffff22'}" stroke-width="1.5"/>
 <path d="M24 7 L39 12.5 V27 C39 38 32 44.5 24 48.5 C16 44.5 9 38 9 27 V12.5 Z" fill="none" stroke="${on?'#0004':'#0003'}" stroke-width="1.2"/>
 <text x="24" y="${b.g.length>1?33:35}" text-anchor="middle" font-family="Barlow Condensed,Barlow,sans-serif" font-weight="800" font-size="${b.g.length>2?13:b.g.length>1?15:20}" fill="${on?'#1d1508':'#7d858e'}">${b.g}</text></svg>`;}
// ---- analyse des décisions d'une partie ----
const PKIND={tight:'Demasiado prudente',loose:'Demasiado loose',passive:'Demasiado pasivo',aggro:'Agresividad mal colocada'};
const PADV={
 tight:"Te retiras en situaciones rentables. Compara tus probabilidades con las cuotas del bote: si tus probabilidades superan el porcentaje necesario, pagar es rentable a largo plazo.",
 loose:"Pagas o subes demasiado a menudo con manos insuficientes. Antes de pagar, comprueba que tus probabilidades superan las cuotas del bote, y desconfía de los all-in: rara vez son faroles.",
 passive:"Con tus buenas manos, apuesta y sube para que te paguen las manos más débiles: limitarte a pagar deja valor sobre la mesa.",
 aggro:"Tus subidas caen en spots donde era mejor pagar o pasar. Reserva tus subidas para las manos fuertes y los buenos proyectos."};
function kindOf(x){const k=a=>a==='k'||a==='c'?'c':a,me=k(x.a),b=k(x.vd.best.a);if(me===b)return null;
 if(me==='f')return'tight';if(b==='f')return'loose';if(me==='c'&&b==='r')return'passive';if(me==='r'&&b==='c')return'aggro';return null;}
// poids d'une décision : une petite décision (se coucher avec une main faible) compte 1, un tapis ou un gros paiement jusqu'à 5
function decW(a,x,toCall,stack){const st=Math.max(1,+stack||0),amt=a==='r'?(+x||0):a==='k'?0:(+toCall||0);return Math.round((1+4*Math.min(1,amt/st))*10)/10;}
// note pondérée : les grosses erreurs (tapis mal joués…) pèsent lourd, et chacune retire encore 1 point
function gradeW(L){if(!L.length)return null;let sw=0,sc=0,big=0;for(const x of L){const w=x.w||1,v=x.vd.lvl==='ok'?1:x.vd.lvl==='mid'?0.5:0;sw+=w;sc+=w*v;if(x.vd.lvl==='bad'&&w>=3)big++;}return Math.max(0,Math.round(40*sc/sw)/2-big);}
function analyse(list){const n=list.length,ok=list.filter(x=>x.vd.lvl==='ok').length,mid=list.filter(x=>x.vd.lvl==='mid').length,bad=n-ok-mid;
 let grade=gradeW(list);const bigBad=list.filter(x=>x.vd.lvl==='bad'&&(x.w||1)>=3).length;
 const sl=list.filter(x=>!x.help),ns=sl.length,nh=n-ns,gs=gradeW(sl);
 const pre=list.filter(x=>x.st===0),post=list.filter(x=>x.st>0),acc=L=>L.length?Math.round(100*L.filter(x=>x.vd.lvl!=='bad').length/L.length):null;
 const kinds={};for(const x of list)if(x.vd.lvl!=='ok'){const k=kindOf(x);if(k)kinds[k]=(kinds[k]||0)+(x.vd.lvl==='bad'?1:0.5);}
 const top=Object.entries(kinds).sort((a,b)=>b[1]-a[1]);
 const worst=list.filter(x=>x.vd.lvl==='bad').slice(-12).sort((a,b)=>(b.ai?1:0)-(a.ai?1:0)).slice(0,3);
 return{n,ok,mid,bad,grade,bigBad,ns,nh,gs,pre:acc(pre),post:acc(post),npre:pre.length,npost:post.length,top,worst,folds:list.filter(x=>x.a==='f'&&x.vd.lvl==='ok').length,aiCalls:list.filter(x=>x.ai&&x.a==='c'&&x.vd.lvl==='ok').length};}
const mention=g=>g>=17?'Excelente':g>=15?'Muy bien':g>=13?'Bien':g>=11?'Bastante bien':g>=9?'Suficiente':'Por mejorar';
// ---- enregistrement d'une partie terminée ----
// ctx : {fmt, mode:'t'|'c', skill, place, N, win, itm, abandon, hands, cashBB}
function progRecord(ctx,list){const p=progLoad(),A=analyse(list),lv0=lvlOf(p.xp).n,had=new Set(Object.keys(p.badges));
 let xp=0;const det=[];const add=(v,t)=>{if(v>0){xp+=v;det.push([t,v]);}};
 if(A.n>=3||ctx.win||ctx.itm){add(ctx.abandon?8:20,ctx.abandon?'Partida interrumpida':'Partida terminada');add(A.ok*3+A.mid,'Decisiones buenas');
  if(ctx.win)add(ctx.N>=6?80:50,'Victoria');else if(ctx.itm)add(30,'Puestos de premio');
  if(A.grade!=null&&A.n>=6&&A.grade>10)add(Math.round((A.grade-10)*4*(1-0.6*(A.nh||0)/A.n)),'Nota '+fmt20(A.grade)+(A.nh?' (con Consejo '+A.nh+'/'+A.n+')':''));
  if(ctx.skill==='pro'&&!ctx.abandon)add(15,'Bots campeones');else if(ctx.skill==='exp'&&!ctx.abandon)add(10,'Bots expertos');}
 else if(!ctx.abandon)add(5,'Partida terminada');
 p.xp+=xp;if(A.n>=3)p.lastGame=Date.now();if(!ctx.abandon||ctx.hands>=10)p.games++;if(ctx.win)p.wins++;if(ctx.itm)p.itm++;
 const f=p.fmt[ctx.fmt]||(p.fmt[ctx.fmt]={g:0,w:0});if(!ctx.abandon||ctx.hands>=10)f.g++;if(ctx.win)f.w++;
 Object.assign(p.tot,{dec:p.tot.dec+A.n,ok:p.tot.ok+A.ok,mid:p.tot.mid+A.mid,bad:p.tot.bad+A.bad,folds:p.tot.folds+A.folds,aiCalls:p.tot.aiCalls+A.aiCalls});
 if(A.n>=3){p.kd=p.kd||{};for(const k in p.kd)p.kd[k]=Math.round(p.kd[k]*0.75*10)/10;for(const[k,w]of A.top)p.kd[k]=Math.round(((p.kd[k]||0)+w)*10)/10;}
 if(A.grade!=null&&A.n>=6){p.grades.push({t:Date.now(),g:A.grade,f:ctx.fmt,n:A.n,nh:A.nh||0,gs:A.ns>=6?A.gs:null});if(p.grades.length>60)p.grades.shift();p.streak=A.grade>=14?(p.streak||0)+1:0;}
 const give=id=>{if(!p.badges[id])p.badges[id]=Date.now();};
 if(p.games>=1)give('first');if(p.games>=10)give('games10');if(p.games>=50)give('games50');
 if(p.wins>=1)give('win1');if((p.fmt.x3||{}).w>=5)give('expresso5');if(ctx.win&&(ctx.skill==='exp'||ctx.skill==='pro')&&ctx.N>=3)give('shark');
 if(ctx.fmt==='m10'&&ctx.itm)give('itm10');if(p.tot.aiCalls>=1)give('hero');if(p.tot.folds>=50)give('disc');
 if(A.n>=10&&A.grade>=16)give('grade16');if(A.n>=10&&A.bad===0&&A.mid<=1)give('perfect');if(p.streak>=3)give('streak3');
 if(p.grades.length>=10){const m=L=>L.reduce((a,b)=>a+b.g,0)/L.length;if(m(p.grades.slice(-5))>=m(p.grades.slice(0,5))+2)give('prog');}
 if(lvlOf(p.xp).n>=10)give('lvl10');
 progStore(p);const nb=Object.keys(p.badges).filter(x=>!had.has(x));
 return{A,xp,det,lv0,lv1:lvlOf(p.xp).n,p,nb};}
const fmt20=g=>(Math.round(g*2)/2).toLocaleString('es-ES')+'/20';
const FMTN={club:'Entre amigos',hu:'Heads-up',x3:'Exprés',m6:'6 max',m10:'Mesa de 10'};
// ---- écran de bilan ----
const REPS_KEY='hu-reps';function repsLoad(){try{const r=JSON.parse(localStorage.getItem(REPS_KEY)||'[]');return Array.isArray(r)?r:[];}catch(e){return[];}}
function repsSave(ctx,R){try{const c={};for(const k in ctx)if(k[0]!=='_')c[k]=ctx[k];const L=repsLoad();L.unshift({at:Date.now(),ctx:c,R:{A:R.A,xp:R.xp,det:R.det,lv0:R.lv0,lv1:R.lv1,nb:R.nb}});localStorage.setItem(REPS_KEY,JSON.stringify(L.slice(0,15)));}catch(e){}}
function repsOpen(i){const e=repsLoad()[i];if(!e)return;showReport(Object.assign({},e.ctx,{_view:1,_R:Object.assign({},e.R,{p:progLoad()})}),[],null,null);}
function showReport(ctx,list,onAgain,onMenu){if(!ctx._R&&!ctx._view){const l0=repsLoad()[0];if(l0&&Date.now()-l0.at<120000&&l0.ctx.fmt===ctx.fmt&&l0.ctx.hands===ctx.hands&&!!l0.ctx.club===!!ctx.club&&(l0.ctx.gid||0)===(ctx.gid||0)){ctx=Object.assign({},l0.ctx,ctx,{_R:Object.assign({},l0.R,{p:progLoad()})});}}
 const fresh=!ctx._R,R=ctx._R||(ctx._R=progRecord(ctx,list));if(fresh)repsSave(ctx,R);const A=R.A,p=R.p,L=lvlOf(p.xp),esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const head=ctx.club?(ctx.win?'¡Victoria! 🏆':ctx.out?'Has quedado eliminado':'Tu resumen'):ctx.abandon?'Partida interrumpida':ctx.mode==='c'?'Fin de la sesión':ctx.win?'¡Victoria!':ctx.itm?'¡En los premios!':'Partida terminada';
 const sub=ctx.club?`${ctx.sale?(ctx.sale==='c'?'Cash game en línea':'Sit & Go en línea'):'Partida entre amigos'} · ${ctx.mode==='c'?`${ctx.hands} mano${ctx.hands===1?'':'s'} · ${ctx.cashBB>=0?'+':''}${f1(ctx.cashBB||0)} BB`:`${ctx.place?ctx.place+'.º de '+ctx.N+' · ':''}${ctx.hands} mano${ctx.hands===1?'':'s'}`}`:ctx.abandon?`${FMTN[ctx.fmt]||''} · ${ctx.hands||0} manos jugadas`:ctx.mode==='c'?`${FMTN[ctx.fmt]} · cash game · ${ctx.hands} manos · ${ctx.cashBB>=0?'+':''}${f1(ctx.cashBB||0)} BB`:`${FMTN[ctx.fmt]} · ${ctx.win?1:ctx.place}.º de ${ctx.N} · ${ctx.hands} mano${ctx.hands===1?'':'s'}`;
 const g=A.n>=6?A.grade:null,ring=g==null?0:g/20,col=g==null?'#6b737c':g>=15?'#5fcf8a':g>=11?'#f0c45c':'#e56a5a';
 const H=[];
 H.push(`<div class="rp-top"><div class="rp-grade" style="--p:${ring};--gc:${col}"><div>${g==null?'—':`<b>${(Math.round(g*2)/2).toLocaleString('es-ES')}</b><small>/20</small>`}</div></div>\n  <div class="rp-h"><small>Resumen del coach</small><h2>${head}</h2><p>${esc(sub)}</p>${g!=null?`<div class="rp-men" style="color:${col}">${mention(g)}</div>${A.n<6?'<div class="note">Partida demasiado corta para contar en tu media (6 decisiones como mínimo).</div>':''}${A.n>=6?`<div class="rp-help">${A.nh?L3(`💡 Conseil utilisé sur <b>${A.nh}</b> décision${A.nh>1?'s':''} sur ${A.n}. ${A.ns>=6?`<b>Sans aide : ${fmt20(A.gs)}</b> (sur vos ${A.ns} décisions prises seul).`:'Pas assez de décisions prises seul pour une note sans aide (6 minimum).'}`,`💡 Hint used on <b>${A.nh}</b> decision${A.nh>1?'s':''} out of ${A.n}. ${A.ns>=6?`<b>Without help: ${fmt20(A.gs)}</b> (on your ${A.ns} decisions made alone).`:'Not enough decisions made alone for a no-help grade (6 minimum).'}`,`💡 Consejo usado en <b>${A.nh}</b> decisión${A.nh>1?'es':''} de ${A.n}. ${A.ns>=6?`<b>Sin ayuda: ${fmt20(A.gs)}</b> (sobre tus ${A.ns} decisiones tomadas solo).`:'No hay suficientes decisiones tomadas solo para una nota sin ayuda (mínimo 6).'}`):L3('✓ Partie jouée sans le Conseil : cette note est 100 % la vôtre.','✓ Played without hints: this grade is 100% yours.','✓ Partida jugada sin Consejo: esta nota es 100 % tuya.')}</div>`:''}${!ctx.win&&!ctx.itm&&ctx.mode!=='c'&&!ctx.abandon&&g>=14&&!A.bigBad?'<div class="note">Has perdido, pero has jugado bien: a corto plazo, la suerte suele decidir. Sigue así, que dará sus frutos.</div>':''}${A.bigBad?`<div class="note">⚠️ ${A.bigBad>1?L3(A.bigBad+' grosses erreurs',A.bigBad+' big mistakes',A.bigBad+' errores graves'):L3('1 grosse erreur','1 big mistake','1 error grave')} ${L3('(tapis ou gros paiement mal joué) : elles comptent beaucoup plus dans la note, et chacune retire 1 point.','(all-in or big call misplayed): they weigh much more in the grade, and each one costs 1 point.','(all-in o pago grande mal jugado): pesan mucho más en la nota y cada uno resta 1 punto.')}</div>`:''}`:`<div class="rp-men">Muy pocas decisiones para poner nota${me.coach||ctx.club?'':' (coach desactivado)'}</div>`}</div></div>`);
 if(A.n){H.push(`<div class="rp-stats"><div><b>${A.n}</b><span>decisiones</span></div><div><b class="ok">${A.ok}</b><span>buenas</span></div><div><b class="mid">${A.mid}</b><span>defendibles</span></div><div><b class="bad">${A.bad}</b><span>a mejorar</span></div></div>`);
  const bar=(t,v,n)=>v==null?'':`<div class="rp-bar"><span>${t} <small>(${n})</small></span><i><u style="width:${v}%;background:${v>=75?'#5fcf8a':v>=55?'#f0c45c':'#e56a5a'}"></u></i><b>${v} %</b></div>`;
  H.push(`<div class="rp-sec"><h3>Precisión</h3>${bar('Antes del flop',A.pre,A.npre)}${bar('Después del flop',A.post,A.npost)}</div>`);
  const strong=[];if(A.pre!=null&&A.pre>=80&&A.npre>=4)strong.push('Buena selección de manos iniciales');if(A.post!=null&&A.post>=80&&A.npost>=3)strong.push('Buena lectura después del flop');if(A.folds>=3)strong.push(`${A.folds} buenos abandonos: sabes soltar una mano`);if(A.aiCalls)strong.push('Un all-in pagado con acierto');if(!A.top.length&&A.n>=4)strong.push('Ningún fallo recurrente');
  if(strong.length)H.push(`<div class="rp-sec"><h3>Tus puntos fuertes</h3><ul class="rp-ul ok">${strong.map(x=>`<li>${x}</li>`).join('')}</ul></div>`);
  if(A.top.length){const[k]=A.top[0];H.push(`<div class="rp-sec"><h3>Por mejorar: ${PKIND[k].toLowerCase()}</h3><p class="rp-adv">${PADV[k]}</p>${(()=>{const OPP={tight:'loose',loose:'tight',passive:'aggro',aggro:'passive'},m=A.top[0],o=A.top.slice(1).filter(x=>x[0]!==OPP[m[0]]&&x[1]>=Math.max(2,m[1]*0.4));return o.length?`<p class="note">También: ${o.map(x=>PKIND[x[0]].toLowerCase()).join(', ')}.</p>`:'';})()}${A.pre!=null&&A.post!=null&&A.npre>=4&&A.pre+15<A.post?'<p class="note">Tus decisiones antes del flop son tu punto débil: sigue el porcentaje de manos jugables que el coach muestra según tu posición.</p>':''}</div>`);}
  if(A.worst.length)H.push(`<div class="rp-sec"><h3>Tus errores más caros</h3>${A.worst.map(x=>`<div class="rp-err"><div class="rp-cards">${x.hole?x.hole.map(c=>cardEl(c)).join(''):''}</div><div><b>Mano ${x.h} · ${STN[x.st]}${x.board&&x.board.length?' <span class="note">('+x.board.map(cardTxt).join(' ')+')</span>':''}</b><p>Elegiste: <em>${label({a:x.a,to:x.x,allin:false,bet:false})}</em> · un experto: <em>${label(x.vd.best)}</em></p><p class="note">${esc(String(x.vd.why).replace(/^Un experto preferiría [^.]*(?:\.\d[^.]*)*\. ?/,''))}</p>${x.gid&&handById(x.gid+'-'+x.h)?`<button type="button" class="rv-btn" data-rid="${x.gid}-${x.h}">▶ Repasar la mano</button>`:''}</div></div>`).join('')}</div>`);}
 // style, statistiques de la partie et conseils
 {const S=styleOf(p.st);if(S)H.push(`<div class="rp-sec"><h3>Tu estilo de juego</h3>${styleHTML(p.st,p.styH)}</div>`);
  if(ctx.gid!=null){const z=statEmpty();for(const r of handsLoad())if(r.gid===ctx.gid&&r.N>2)statOf(r,z);if(z.h>=10)H.push(`<div class="rp-sec"><h3>Tus estadísticas en esta partida <small class="note">(${z.h} manos)</small></h3>${statsHTML(z)}</div>`);}
  H.push(`<div class="rp-sec"><h3>Para mejorar</h3>${coachHTML(p)}${typeof lexHTML==='function'?lexHTML():''}</div>`);}
 // expérience
 const pct=Math.round(100*L.cur/L.need);
 H.push(`<div class="rp-sec rp-xp"><h3>Experiencia <span class="rp-gain">+${R.xp} XP</span></h3><div class="rp-lv"><b>Nivel ${L.n}</b> · ${lvlTitle(L.n)}${R.lv1>R.lv0?' <span class="rp-up">¡Subes de nivel!</span>':''}</div><div class="xpbar"><i style="width:${pct}%"></i></div><small class="note">${L.cur} / ${L.need} XP para el nivel ${L.n+1}</small>${R.det.length?`<ul class="rp-det">${R.det.map(d=>`<li><span>${d[0]}</span><b>+${d[1]}</b></li>`).join('')}</ul>`:''}</div>`);
 if(R.nb.length)H.push(`<div class="rp-sec"><h3>¡${R.nb.length>1?'Nuevas insignias':'Nueva insignia'}!</h3><div class="rp-badges">${R.nb.map(id=>{const b=BADGES.find(x=>x.id===id);return`<div class="bdg on new">${badgeSvg(b,1)}<b>${b.t}</b><small>${b.d}</small></div>`;}).join('')}</div></div>`);
 H.push(`<div class="rp-btns">${onAgain?'<button class="big b-gold" id="rp-again">Jugar otra vez</button>':''}<button class="big b-dark" id="rp-menu">${onAgain?'Menú':'Continuar'}</button></div>`);
 let el=$('report');if(!el){el=document.createElement('div');el.id='report';el.setAttribute('role','dialog');el.setAttribute('aria-label','Resumen de la partida');document.body.appendChild(el);}
 el.innerHTML=`<div class="rp-card">${H.join('')}</div>`;el.classList.add('on');el.scrollTop=0;
 if(!ctx._view&&(R.lv1>R.lv0||R.nb.length))SND.play('win',300);
 const close=()=>{el.classList.remove('on');};
 bindHands(el);try{coachBind(el);}catch(e){}if(onAgain)$('rp-again').onclick=()=>{close();onAgain();};$('rp-menu').onclick=()=>{close();onMenu&&onMenu();};
 return R;}
// ---- « Mon parcours » dans le menu ----
function progUI(){const el=$('prog');if(!el)return;const p=progLoad(),L=lvlOf(p.xp),pct=Math.round(100*L.cur/L.need);
 const gs=p.grades.slice(-20),avg=gs.length?gs.slice(-5).reduce((a,b)=>a+b.g,0)/Math.min(5,gs.length):null,acc=p.tot.dec?Math.round(100*(p.tot.ok+0.5*p.tot.mid)/p.tot.dec):null;
 let chart='';if(gs.length>=2){const W=300,Hh=70,x=i=>8+i*(W-16)/(gs.length-1),y=g=>Hh-6-(g/20)*(Hh-12);
  chart=`<svg class="pg-chart" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" aria-label="Evolución de tus notas"><line x1="0" x2="${W}" y1="${y(10)}" y2="${y(10)}" stroke="#ffffff22" stroke-dasharray="3 4"/><polyline fill="none" stroke="var(--gold)" stroke-width="2.2" stroke-linejoin="round" points="${gs.map((g,i)=>x(i)+','+y(g.g)).join(' ')}"/>${gs.map((g,i)=>`<circle cx="${x(i)}" cy="${y(g.g)}" r="3" fill="${g.g>=15?'#5fcf8a':g.g>=11?'#f0c45c':'#e56a5a'}"><title>${fmt20(g.g)} · ${FMTN[g.f]||''}</title></circle>`).join('')}</svg>`;}
 const nb=Object.keys(p.badges).length;
 el.innerHTML=`<div class="pg-head"><div class="pg-lvl"><div class="pg-num">${L.n}</div><div><small>Nivel</small><b>${lvlTitle(L.n)}</b></div></div><div class="pg-xp"><div class="xpbar"><i style="width:${pct}%"></i></div><small>${L.cur} / ${L.need} XP · ${p.xp} XP en total</small></div></div>\n <div class="pg-stats"><div><b>${p.games}</b><span>partidas</span></div><div><b>${p.wins}</b><span>victorias</span></div><div><b>${avg==null?'—':(Math.round(avg*2)/2).toLocaleString('es-ES')}</b><span>nota media (últimas 5)</span></div><div><b>${acc==null?'—':acc+' %'}</b><span>buenas decisiones</span></div></div>\n ${(()=>{const S=gs.filter(g=>g.gs!=null).slice(-5);if(!S.length)return'';const m=S.reduce((a,b)=>a+b.gs,0)/S.length,H=gs.slice(-5).filter(g=>g.nh).length;return`<p class="note pg-solo">${L3(`💡 <b>Sans le Conseil : ${fmt20(m)}</b> de moyenne (${S.length} dernière${S.length>1?'s':''} partie${S.length>1?'s':''}). C'est votre vrai niveau : essayez de le faire monter en jouant seul.`,`💡 <b>Without hints: ${fmt20(m)}</b> on average (last ${S.length} game${S.length>1?'s':''}). That's your real level: try to raise it by playing on your own.`,`💡 <b>Sin Consejo: ${fmt20(m)}</b> de media (${S.length} última${S.length>1?'s':''} partida${S.length>1?'s':''}). Es tu nivel real: intenta subirlo jugando solo.`)}</p>`;})()}${typeof bkHTML==='function'?bkHTML():''}${coachHTML(p)}${chart?`<div class="pg-ch"><small>Tus últimas notas</small>${chart}</div>`:gs.length===1?`<p class="note">Primera nota: <b>${fmt20(gs[0].g)}</b>. Juega otra partida para ver la curva de tu progreso.</p>`:`<p class="note">Termina una partida contra los bots (con el coach activado) para obtener tu primera nota.</p>`}\n ${repsHTML()}\n <div class="pg-bh"><small>Insignias · ${nb}/${BADGES.length}</small></div><div class="pg-badges">${BADGES.map(b=>{const on=!!p.badges[b.id];return`<button type="button" class="bdg${on?' on':''}" data-b="${b.id}" aria-label="${b.t}${on?' (obtenu)':' (por desbloquear)'}">${badgeSvg(b,on)}<b>${b.t}</b></button>`;}).join('')}</div><p class="note pg-bd" id="pg-bd" aria-live="polite">Toca una insignia para ver cómo conseguirla.</p><div class="pg-bh"><small>Tu estilo de juego</small></div>${styleHTML(p.st,p.styH)||'<p class="note">Tu perfil de jugador (tight o loose, agresivo o pasivo) aparecerá tras unas diez manos jugadas contra los bots.</p>'}<div class="pg-bh"><small>Tus estadísticas de juego</small></div>${statsHTML(p.st,p.stHU,p.sth)}${typeof lexHTML==='function'?lexHTML():''}<div class="pg-bh"><small>Tus últimas manos</small></div>${handsListHTML()}`;bindHands(el);coachBind(el);
 el.querySelectorAll('[data-rep]').forEach(b=>b.onclick=()=>repsOpen(+b.dataset.rep));el.querySelectorAll('.bdg').forEach(b=>b.onclick=()=>{const B=BADGES.find(x=>x.id===b.dataset.b),got=p.badges[B.id];$('pg-bd').innerHTML=`<b>${B.t}</b> : ${B.d}${got?` <span style="color:#5fcf8a">Conseguida el ${new Date(got).toLocaleDateString('es-ES')}.</span>`:''}`;});}

function repsHTML(){const L=repsLoad();if(!L.length)return'';const d=x=>new Date(x).toLocaleDateString('es-ES',{day:'numeric',month:'short'});
 return`<div class="pg-bh"><small>📋 Mis resúmenes de partida</small></div><div class="pg-reps">${L.map((e,i)=>{const c=e.ctx,g=e.R&&e.R.A?e.R.A.grade:null,col=g==null?'#6b737c':g>=15?'#5fcf8a':g>=11?'#f0c45c':'#e56a5a';
  const t=c.club?(c.sale?(c.sale==='c'?'Cash game en línea':(c.win?'Sit & Go ganado 🏆':'Sit & Go en línea')):c.win?'Victoria entre amigos 🏆':'Partida entre amigos'):(FMTN[c.fmt]||'Partida')+(c.mode==='c'?' · cash':'');const sub=c.mode==='c'?`${c.hands||0} mano${c.hands===1?'':'s'} · ${(c.cashBB||0)>=0?'+':''}${f1(c.cashBB||0)} BB`:`${c.place?c.place+'.º de '+c.N+' · ':''}${c.hands||0} mano${c.hands===1?'':'s'}`;
  return`<button type="button" class="pg-rep" data-rep="${i}"><span class="pg-rg" style="color:${col}">${g==null?'—':fmt20(g)}</span><span class="pg-rt"><b>${t}</b><small>${d(e.at)} · ${sub}</small></span><span class="pg-ra">›</span></button>`;}).join('')}</div>`;}

// ================= mains enregistrées, statistiques, revoir une main =================
const HANDS_KEY='hu-hands',HANDS_MAX=40;
const rkS=r=>{const x=RK[r];return x==='T'?'10':me.frc?({J:'V',Q:'D',K:'R'}[x]||x):x;};
const cardTxt=c=>rkS(c>>2)+SYM[SU[c&3]];
function handsLoad(){try{const a=JSON.parse(localStorage.getItem(HANDS_KEY));return Array.isArray(a)?a:[];}catch(e){return[];}}
function handsStore(a){try{localStorage.setItem(HANDS_KEY,JSON.stringify(a.slice(-HANDS_MAX)));}catch(e){}cloudDirty();}
// enregistre la main qui vient de se terminer (table multi, siège 0 = joueur)
function recHand(T,s,list){if(!T||!s||!s.dealt.includes(0))return null;
 const vds=list.filter(x=>x.gid===T.gid&&x.h===s.h).map(x=>({st:x.st,a:x.a,x:x.x,lvl:x.vd.lvl,best:x.vd.best,why:x.vd.why}));
 const r=s.res,main=r.pots.filter(p=>!p.solo)[0]||r.pots[0];
 const rec={id:T.gid+'-'+s.h,gid:T.gid,h:s.h,fk:T.fk,cash:T.cash,t:Date.now(),N:T.N,btn:s.btn,sbS:s.sbS,bbS:s.bbS,sb:s.sb,bb:s.bb,ante:s.ante||0,
  dealt:s.dealt.slice(),names:T.seats.map(x=>x.name),avs:T.seats.map(x=>x.av),start:s.startStack.slice(),pos:s.pos,
  hole:s.hole.map((h,j)=>h&&(j===0||(r.sd&&r.shown.includes(j)))?h.slice():null),board:s.board.slice(),
  log:s.log.map(e=>({p:e.p,st:e.st,a:e.a,x:e.x,allin:!!e.allin})),sd:!!r.sd,win:main.win.slice(),pot:r.T,net:T.seats[0].stack-s.startStack[0],vds};
 const a=handsLoad();a.push(rec);handsStore(a);statAdd(rec);return rec;}
// ---- statistiques du joueur ----
const STAT_REF={vpip:[20,30,'Manos jugadas voluntariamente (VPIP)','Porcentaje de manos en las que pones dinero antes del flop sin estar obligado. Demasiado alto: juegas demasiadas manos débiles; demasiado bajo: eres demasiado prudente.'],
 pfr:[15,24,'Subida antes del flop (PFR)','Porcentaje de manos en las que subes antes del flop. Cerca del VPIP = juego agresivo, y eso es bueno: se entra en un bote subiendo, rara vez pagando.'],
 tb:[6,11,'Resubida (3-bet)','Cuando alguien ha subido antes que tú, porcentaje de veces que resubes.'],
 cb:[50,72,'Apuesta de continuación (c-bet)','Tras subir antes del flop, porcentaje de flops en los que apuestas cuando te pasan.'],
 af:[1.8,3.5,'Factor de agresividad (AF)','Después del flop: (apuestas + subidas) ÷ pagos. Por debajo de 1,5: demasiado pasivo; los buenos jugadores apuestan más de lo que pagan.'],
 wtsd:[24,33,'Va al showdown (WTSD)','De las manos en las que ves el flop, porcentaje de las que juegas hasta el showdown. Demasiado alto: pagas hasta el final demasiado a menudo.'],
 wsd:[48,58,'Gana en el showdown (W$SD)','Porcentaje de showdowns que ganas. Bajo con un WTSD alto = pagas demasiadas manos perdedoras.']};
function statEmpty(){return{h:0,vpip:0,pfr:0,tbo:0,tb:0,cbo:0,cb:0,br:0,ca:0,sf:0,sd:0,wsd:0};}
function statOf(rec,z){const L=rec.log.filter(e=>e.p===0),pre=L.filter(e=>e.st===0);z.h++;
 if(pre.some(e=>e.a==='c'||e.a==='r'))z.vpip++;if(pre.some(e=>e.a==='r'))z.pfr++;
 const fi=rec.log.findIndex(e=>e.p===0&&e.st===0);if(fi>=0&&rec.log.slice(0,fi).filter(e=>e.a==='r').length===1){z.tbo++;if(rec.log[fi].a==='r')z.tb++;}
 const fp=pre.some(e=>e.a==='f');const sawF=!fp&&rec.board.length>=3&&rec.log.some(e=>e.st>=1);
 if(sawF){z.sf++;const lastR=rec.log.filter(e=>e.st===0&&e.a==='r').pop();if(lastR&&lastR.p===0){const fl=rec.log.filter(e=>e.st===1),i0=fl.findIndex(e=>e.p===0);if(i0>=0&&!fl.slice(0,i0).some(e=>e.a==='r')){z.cbo++;if(fl[i0].a==='r')z.cb++;}}
  const folded=L.some(e=>e.a==='f');if(rec.sd&&!folded){z.sd++;if(rec.win.includes(0))z.wsd++;}}
 for(const e of L)if(e.st>0){if(e.a==='r')z.br++;else if(e.a==='c')z.ca++;}return z;}
function statAdd(rec){const p=progLoad();if(rec.N<=2){p.stHU=(p.stHU||0)+1;const zh=Object.assign(statEmpty(),p.sth||{});if(zh.h>=120)for(const k in zh)zh[k]*=0.5;p.sth=statOf(rec,zh);progStore(p);return;}const z0=Object.assign(statEmpty(),p.st||{});if(z0.h>=120)for(const k in z0)z0[k]*=0.5;p.st=statOf(rec,z0);try{pfAdd(rec,p);}catch(e){}try{styTrack(p);}catch(e){}progStore(p);}
function styTrack(p){const S=styleOf(p.st);if(!S)return;const H=p.styH||(p.styH=[]),l=H[H.length-1];if(l&&Math.abs(l.v-S.vpip)+100*Math.abs(l.a-S.agg)<2)return;H.push({v:S.vpip,a:+S.agg.toFixed(3),t:Date.now()});if(H.length>60)H.splice(1,1);}
function statVals(z){const P=(a,b)=>b>=3?Math.round(100*a/b):null;return{vpip:P(z.vpip,z.h),pfr:P(z.pfr,z.h),tb:P(z.tb,z.tbo),cb:P(z.cb,z.cbo),af:z.ca+z.br>=5?Math.round(10*z.br/Math.max(1,z.ca))/10:null,wtsd:P(z.sd,z.sf),wsd:P(z.wsd,z.sd)};}
const STAT_MAX={vpip:60,pfr:50,tb:25,cb:100,af:5,wtsd:60,wsd:100};
const STAT_DO={vpip:['Puedes jugar algunas manos más, sobre todo en el botón y en el cutoff.','Juega menos manos: tira las manos débiles antes del flop, sobre todo en primeras posiciones.'],
 pfr:['Cuando entres en un bote, hazlo mejor subiendo que pagando.','Subes demasiadas manos: reserva tus subidas para las mejores manos de tu selección.'],
 tb:['Con tus manos muy buenas, resube en vez de limitarte a pagar.','Resubes demasiado a menudo: resérvalo para las manos grandes y algunos faroles bien elegidos.'],
 cb:['Tras subir antes del flop, apuesta más a menudo en el flop: el rival suele fallar.','Apuestas casi siempre en el flop: en las mesas peligrosas, pasa más a menudo.'],
 af:['Después del flop, apuesta y sube más, paga menos.','Apuestas muchísimo: frena con las manos medias.'],
 wtsd:['Abandonas a menudo antes del showdown: paga un poco más con tus manos decentes.','Llegas demasiado a menudo hasta el final: retírate más con las manos medias frente a apuestas grandes.'],
 wsd:['Pierdes muchos showdowns: paga hasta el final con menos frecuencia con manos medias.','Excelente: ganas la mayoría de tus showdowns (seguramente puedes pagar un poco más).']};
const STAT_HU={vpip:[60,85],pfr:[45,75],tb:[10,22],cb:[55,80],af:[2,4.5],wtsd:[33,45],wsd:[48,58]},STAT_HUMAX={vpip:100,pfr:100,tb:40,cb:100,af:6,wtsd:70,wsd:100};
function statsHTML(z,hu,zh){let HUm=false;if((!z||z.h<10)&&zh&&zh.h>=10){z=zh;HUm=true;}if(!z||z.h<10)return`<p class="note">Tus estadísticas aparecerán tras unas diez manos jugadas contra los bots${z&&z.h?` (${z.h} por ahora)`:''}.</p>`+(hu&&!(zh&&zh.h>=10)?`<p class="note">${L3(`Les statistiques du tête-à-tête sont désormais calculées avec leurs propres repères : elles apparaîtront après une dizaine de nouvelles mains à deux.`,`Heads-up stats are now calculated with their own benchmarks: they will appear after about ten new heads-up hands.`,`Las estadísticas del mano a mano ahora se calculan con sus propias referencias: aparecerán tras unas diez manos nuevas entre dos.`)}</p>`:'');
 const v=statVals(z);return`<p class="stleg"><span class="g">● en la norma</span> <span class="o">● algo desviado</span> <span class="r">● a corregir</span></p><div class="sts">${Object.keys(STAT_REF).map(k=>{const[lo,hi]=HUm?STAT_HU[k]:STAT_REF[k],[,,t,d]=STAT_REF[k],x=v[k];if(x==null)return'';
  const max=HUm?STAT_HUMAX[k]:STAT_MAX[k],ok=x>=lo&&x<=hi,far=x<lo?x<lo*0.6:x>hi*1.3,cl=ok?'ok':far?'far':'near',nf=y=>k==='af'?String(y).replace('.',','):y+' %',P=y=>Math.max(0,Math.min(100,100*y/max));
  const tag=ok?'✔ Bien':x<lo?(far?'▼ Demasiado bajo':'▼ Algo bajo'):(far?'▲ Demasiado alto':'▲ Algo alto'),nm=t.replace(/ \(.*\)/,''),ab=(t.match(/\((.*)\)/)||[])[1]||'';
  return`<details class="st ${cl}"><summary><div class="st1"><span class="stn">${nm}${ab?` <small>${ab}</small>`:''}</span><span class="stp">${tag}</span></div>\n  <div class="stg" aria-hidden="true"><i style="left:${P(lo)}%;width:${P(hi)-P(lo)}%"></i><u style="left:${P(x)}%"></u></div>\n  <div class="st3"><span>Tú: <b>${nf(x)}</b></span><span>Norma: <b>${nf(lo).replace(' %','')} a ${nf(hi)}</b></span></div></summary>\n  <p>${d}</p>${(k==='vpip'||k==='pfr')?'<button type="button" class="rv-btn st-grid">🃏 Ver mis manos en la tabla</button>':''}${ok?'<p class="stdo ok">👍 Estás dentro de la norma de los buenos jugadores: sigue así.</p>':`<p class="stdo">👉 ${STAT_DO[k][x<lo?0:1]}</p>`}</details>`;}).join('')}<p class="note">${HUm?L3(`Sur vos ${Math.round(z.h)} dernières mains en tête-à-tête, comparées aux repères du tête-à-tête (à deux, on joue beaucoup plus de mains).`,`Based on your last ${Math.round(z.h)} heads-up hands, compared with heads-up benchmarks (with two players you play far more hands).`,`Sobre tus últimas ${Math.round(z.h)} manos en mano a mano, comparadas con las referencias del mano a mano (entre dos se juegan muchas más manos).`):`Sobre tus últimas ${Math.round(z.h)} manos con 3 jugadores o más (el mano a mano se juega mucho más abierto y no se cuenta).`} Franja verde = la norma de los buenos jugadores, punto = tú. Toca una estadística para ver la explicación y el consejo.</p></div>`;}
// ---- revoir une main ----
const ACTN={f:'se retira',k:'pasa',c:'paga',r:'sube'};
function rpSteps(rec){const N=rec.N,stack=rec.start.slice(),bet=Array(N).fill(0),fold=Array(N).fill(false),steps=[];let pot=0;
 const snap=(txt,extra)=>steps.push(Object.assign({stack:stack.slice(),bet:bet.slice(),fold:fold.slice(),pot:pot+bet.reduce((a,b)=>a+b,0),txt,nb:0},extra));
 const pay=(j,x)=>{x=Math.min(x,stack[j]);stack[j]-=x;bet[j]+=x;};
 if(rec.ante)for(const j of rec.dealt){const x=Math.min(rec.ante,stack[j]);stack[j]-=x;pot+=x;}
 pay(rec.sbS,rec.sb);pay(rec.bbS,rec.bb);snap(`Ciegas ${fmtN(rec.sb)}/${fmtN(rec.bb)}${rec.ante?' · ante '+fmtN(rec.ante):''}. Tu posición: ${MPOS_FR[rec.pos[0]]||rec.pos[0]}.`,{st:0});
 let st=0;const nbOf=s=>s===0?0:s+2;const vds=rec.vds.slice();
 for(const e of rec.log){if(e.st!==st){pot+=bet.reduce((a,b)=>a+b,0);bet.fill(0);st=e.st;snap(`${STN[st]}: ${rec.board.slice(0,nbOf(st)).map(cardTxt).join(' ')}`,{st,street:1});}
  if(e.a==='f')fold[e.p]=true;else if(e.a==='c'||e.a==='r')pay(e.p,e.x-bet[e.p]);
  const who=e.p===0?'Tú':rec.names[e.p],verb=e.p===0?{f:'te retiras',k:'pasas',c:'pagas',r:'subes'}[e.a]:ACTN[e.a];
  let vd=null;if(e.p===0){const i=vds.findIndex(v=>v.st===e.st);if(i>=0)vd=vds.splice(i,1)[0];}
  snap(`${who} ${e.allin?(e.p===0?'faites tapis':'fait tapis'):verb}${e.a==='r'&&!e.allin?' à '+fmtN(e.x):e.a==='c'?' '+fmtN(bet[e.p]):''}`,{st,act:e.p,vd});}
 const last=Math.max(st,rec.sd?3:st);pot+=bet.reduce((a,b)=>a+b,0);bet.fill(0);
 if(rec.sd&&last>st)for(let k=st+1;k<=3;k++)snap(`${STN[k]}: ${rec.board.slice(0,nbOf(k)).map(cardTxt).join(' ')}`,{st:k,street:1});
 const wn=rec.win.map(j=>j===0?'Tú':rec.names[j]).join(' y ');
 snap(`${rec.sd?'Showdown. ':''}${wn} ${rec.win.length>1?'se reparten':rec.win[0]===0?'ganas':'gana'} ${fmtN(rec.pot)}. ${rec.net>=0?'Ganancia':'Pérdida'} para ti: ${rec.net>=0?'+':''}${fmtN(rec.net)}.`,{st:last,end:1});
 steps.forEach(x=>{x.nb=nbOf(x.st);});return steps;}
function showReplay(rec){if(!rec)return;const S=rpSteps(rec);let k=0;
 let el=$('replay');if(!el){el=document.createElement('div');el.id='replay';el.setAttribute('role','dialog');el.setAttribute('aria-label','Repasar la mano');document.body.appendChild(el);}
 const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const draw=()=>{const x=S[k],end=k===S.length-1;
  const rows=rec.dealt.map(j=>{const h=rec.hole[j],show=j===0||(end&&h);return`<div class="rr${x.fold[j]?' fo':''}${x.act===j?' on':''}"><div class="rn">${j===0?'Tú':esc(rec.names[j])} <small>${esc(rec.pos[j]||'')}</small></div><div class="rc">${show&&h?h.map(c=>cardEl(c,'sm')).join(''):'<div class="cd back sm"></div><div class="cd back sm"></div>'}</div><div class="rs">${fmtN(x.stack[j])}${x.bet[j]?`<em>${fmtN(x.bet[j])}</em>`:''}</div></div>`;}).join('');
  const v=x.vd;const lv=v?{ok:['Buena decisión','#5fcf8a'],mid:['Defendible','#f0c45c'],bad:['A mejorar','#e56a5a']}[v.lvl]:null;
  el.innerHTML=`<div class="rp-card rpl"><div class="rpl-h"><div><small>Repasar la mano</small><h2>Mano ${rec.h} · ${FMTN[rec.fk]||''}</h2></div><button class="x" id="rpl-x" aria-label="Cerrar">✕</button></div>\n  <div class="rpl-b"><div class="rpl-board">${[0,1,2,3,4].map(i=>i<x.nb?cardEl(rec.board[i]):'<div class="cd ph"></div>').join('')}</div><div class="rpl-pot">Bote ${fmtN(x.pot)}</div></div>\n  <div class="rpl-rows">${rows}</div>\n  <div class="rpl-txt" aria-live="polite"><b>${esc(x.txt)}</b>${v?`<div class="rpl-vd" style="--c:${lv[1]}"><span>${lv[0]}</span>${v.lvl!=='ok'?` · un experto: <em>${esc(label(v.best))}</em>`:''}<p>${esc(String(v.why||'').replace(/^Un experto preferiría [^.]*(?:\.\d[^.]*)*\. ?/,''))}</p></div>`:''}</div>\n  ${x.nb>=0&&rec.hole[0]?`<button type="button" class="rv-btn rpl-calc" id="rpl-c">🧮 Calcular este momento</button>`:''}<div class="rpl-nav"><button class="big b-dark" id="rpl-0" aria-label="Inicio">⏮</button><button class="big b-dark" id="rpl-p">◀ Anterior</button><span>${k+1}/${S.length}</span><button class="big b-gold" id="rpl-n">Siguiente ▶</button><button class="big b-dark" id="rpl-e" aria-label="Final">⏭</button></div></div>`;
  $('rpl-x').onclick=()=>el.classList.remove('on');if($('rpl-c'))$('rpl-c').onclick=()=>calcFromReplay(rec,x);$('rpl-0').onclick=()=>{k=0;draw();};$('rpl-e').onclick=()=>{k=S.length-1;draw();};
  $('rpl-p').onclick=()=>{if(k>0){k--;draw();}};$('rpl-n').onclick=()=>{if(k<S.length-1){k++;draw();}};$('rpl-p').disabled=k===0;$('rpl-n').disabled=end;};
 // aller directement à la première décision discutable
 const first=S.findIndex(x=>x.vd&&x.vd.lvl!=='ok');k=first>0?first-1:0;draw();el.classList.add('on');el.scrollTop=0;
 el.onkeydown=e=>{if(e.key==='ArrowRight')$('rpl-n').click();else if(e.key==='ArrowLeft')$('rpl-p').click();else if(e.key==='Escape')el.classList.remove('on');};el.tabIndex=-1;el.focus();}
const handById=id=>handsLoad().find(r=>r.id===id);
function handsListHTML(){const a=handsLoad().slice(-12).reverse();if(!a.length)return'<p class="note">Tus últimas manos contra los bots aparecerán aquí: podrás repasarlas jugada a jugada con la opinión del coach.</p>';
 return`<div class="hl">${a.map(r=>{const bad=r.vds.filter(v=>v.lvl==='bad').length;return`<button type="button" class="hlr" data-rid="${r.id}"><span class="hlc">${r.hole[0]?r.hole[0].map(c=>cardEl(c,'sm')).join(''):''}</span><span class="hlt"><b>Mano ${r.h}</b> · ${FMTN[r.fk]||''}<small>${r.board.length?r.board.map(cardTxt).join(' '):'Preflop'}</small></span><span class="hln ${r.net>0?'p':r.net<0?'m':''}">${r.net>0?'+':''}${fmtN(r.net)}${bad?`<i title="decisiones por revisar">${bad} ⚠</i>`:''}</span></button>`;}).join('')}</div>`;}
function bindHands(root){root.querySelectorAll('[data-rid]').forEach(b=>b.onclick=()=>showReplay(handById(b.dataset.rid)));}
// ---- profil de joueur (style) et mot du coach ----
const STYLES={
 tag:{n:'Tight-agresivo',s:'TAG',ic:'🦈',d:"Eliges tus manos y las juegas con autoridad. Es el estilo de los buenos jugadores: pocas manos, pero jugadas subiendo.",ok:1},
 lag:{n:'Loose-agresivo',s:'LAG',ic:'🔥',d:"Juegas muchas manos y metes presión. Rentable en manos expertas, pero caro si tus manos iniciales son demasiado débiles."},
 mani:{n:'Maníaco',s:'muy loose y muy agresivo',ic:'🌪️',d:"Subes casi todo. Los rivales acabarán pagándote con buenas manos: sé más selectivo con tus manos iniciales."},
 rock:{n:'Tight-pasivo',s:'la «roca»',ic:'🪨',d:"Juegas pocas manos y prefieres pagar antes que apostar. Es prudente, pero dejas escapar ganancias: con tus buenas manos, ¡apuesta!"},
 nit:{n:'Ultra-tight',s:'«nit»',ic:'🧊',d:"Solo juegas manos muy grandes. Los rivales lo notan y se retiran en cuanto apuestas: abre un poco más, sobre todo en el botón."},
 stat:{n:'Loose-pasivo',s:'«calling station»',ic:'📞',d:"Entras en muchos botes pagando y a menudo pagas hasta el final. Es el perfil más caro: juega menos manos y sube las que juegues."},
 bal:{n:'Equilibrado',s:'en construcción',ic:'⚖️',d:"Ni demasiado loose, ni demasiado tight, ni demasiado pasivo: tu juego está equilibrado. Para ser tight-agresivo, sube más a menudo las manos que decidas jugar."},
 tim:{n:'Prudente',s:'tendencia pasiva',ic:'🐢',d:"Juegas un número razonable de manos, pero sobre todo pagando. Toma la iniciativa: subir en vez de pagar te hace ganar más botes."},
 lpa:{n:'Loose',s:'tendencia agresiva',ic:'🎲',d:"Juegas demasiadas manos, aunque las juegues con energía. Mantén la agresividad y sé más selectivo con tus manos iniciales."}};
function styleOf(z){if(!z||z.h<10)return null;const v=statVals(z);if(v.vpip==null)return null;
 const ratio=v.vpip?Math.min(1,(v.pfr||0)/v.vpip):0,ia=v.af==null?ratio/0.8:0.5*ratio/0.8+0.5*v.af/3.5,agg=Math.max(0,Math.min(1,ia));
 const W=v.vpip<13?'nit':v.vpip<24?'tight':v.vpip<=33?'mid':v.vpip<=46?'loose':'vloose',A=agg>=0.62?'agg':agg<0.4?'pas':'mod';
 let k;if(W==='nit')k=A==='pas'?'nit':(A==='agg'?'tag':'nit');
 else if(W==='tight')k=A==='agg'?'tag':A==='pas'?'rock':'bal';
 else if(W==='mid')k=A==='agg'?'tag':A==='pas'?'tim':'bal';
 else if(W==='loose')k=A==='agg'?'lag':A==='pas'?'stat':'lpa';
 else k=A==='agg'?'mani':A==='pas'?'stat':'lpa';
 if(k==='tag'&&W==='mid'&&v.vpip>33)k='lag';
 return{k,...STYLES[k],vpip:v.vpip,agg,h:z.h,prov:z.h<30};}
function styleHTML(z,trk){const S=styleOf(z);if(!S)return'';const TR=(trk||[]).slice(-40);
 const W=260,H=150,x=v=>12+Math.min(60,v)/60*(W-24),y=a=>H-12-a*(H-24),zx0=x(18),zx1=x(28),zy0=y(1),zy1=y(0.62);
 const lab=(t,X,Y,a)=>`<text x="${X}" y="${Y}" text-anchor="${a||'middle'}" fill="#ffffffaa" font-size="10" stroke="#0d1a13" stroke-width="3" paint-order="stroke">${t}</text>`;
 return`<div class="sty"><div class="sty-h"><span class="sty-ic" aria-hidden="true">${S.ic}</span><div><small>Tu perfil de jugador${S.prov?' (provisional)':''}</small><b>${S.n}</b> <em>${S.s}</em></div></div>\n <p>${S.d}</p>\n <svg class="sty-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de estilos: eres ${S.n}"><rect x="12" y="12" width="${W-24}" height="${H-24}" rx="8" fill="#ffffff08"/>\n <line x1="${x(26)}" x2="${x(26)}" y1="12" y2="${H-12}" stroke="#ffffff22" stroke-dasharray="3 4"/><line x1="12" x2="${W-12}" y1="${y(0.5)}" y2="${y(0.5)}" stroke="#ffffff22" stroke-dasharray="3 4"/>\n <rect x="${zx0}" y="${zy0}" width="${zx1-zx0}" height="${zy1-zy0}" rx="5" fill="#5fcf8a33" stroke="#5fcf8a88"/>\n  ${TR.length>=2?(()=>{const P=TR.map(q=>[x(q.v),y(q.a)]).concat([[x(S.vpip),y(S.agg)]]);return`<polyline points="${P.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')}" fill="none" stroke="#f0c45c" stroke-opacity=".55" stroke-width="2" stroke-linejoin="round" stroke-dasharray="4 3"/><circle cx="${P[0][0]}" cy="${P[0][1]}" r="4" fill="#1d1508" stroke="#f0c45c" stroke-width="1.5"/>${lab('inicio',P[0][0]+(P[0][0]>W-40?4:P[0][0]<40?-4:0),P[0][1]<28?P[0][1]+16:P[0][1]-8,P[0][0]>W-40?'end':P[0][0]<40?'start':'middle')}`;})():''}<circle cx="${x(S.vpip)}" cy="${y(S.agg)}" r="7" fill="var(--gold)" fill-opacity=".85" stroke="#1d1508" stroke-width="2"/>${lab('Tight-agresivo',x(29)+4,24,'start')}${lab('Loose-agresivo',W-18,40,'end')}${lab('Tight-pasivo',18,H-17,'start')}${lab('Loose-pasivo',W-18,H-17,'end')}</svg>\n <p class="note">Horizontal: número de manos jugadas (${S.vpip} %). Vertical: agresividad (subir y apostar en vez de pagar). La zona verde, tight-agresivo, es el objetivo de los buenos jugadores.${TR.length>=2?' La línea de puntos muestra tu evolución desde que empezaste: apunta a la zona verde.':''}${S.prov?` Perfil calculado sobre ${S.h} manos: se irá afinando con las próximas partidas.`:` Calculado sobre tus ${Math.round(S.h)} últimas manos con 3 jugadores o más.`}</p></div>`;}
// conseils du coach : jamais décourageant, toujours une piste concrète
function coachAdvice(p){const z=p.st,ex=p.exo||{},S=styleOf(z),v=z&&z.h>=10?statVals(z):null,kd=p.kd||{},gaps=[],good=[];
 const T=id=>EXO_THEMES.find(t=>t.id===id);const add=(th,w,why)=>{if(!T(th))return;const g=gaps.find(x=>x.th===th);if(g){g.w+=w;if(!g.whys.includes(why))g.whys.push(why);}else gaps.push({th,w,whys:[why]});};
 if(v){const R=STAT_REF,ok=[];for(const k of Object.keys(R)){const x=v[k];if(x!=null&&x>=R[k][0]&&x<=R[k][1])ok.push('« '+R[k][2].replace(/ \(.*\)/,'').toLowerCase()+' »');}if(ok.length)good.push(ok.length>1?`tus estadísticas ${ok.slice(0,3).join(', ')} están en el objetivo`:`tu estadística ${ok[0]} está en el objetivo`);
  if(v.vpip>33)add('ouv',1+(v.vpip-33)/8,`juegas muchas manos (${v.vpip} %)`);
  if(v.vpip<17)add('ouv',1+(17-v.vpip)/6,`juegas pocas manos (${v.vpip} %), incluso en las buenas posiciones`);
  if(S&&S.agg<0.42)add('val',1.4,'pagas a menudo donde apostar sería más rentable');
  if(v.af!=null&&v.af<1.4)add('flop',1,'después del flop, pagas más de lo que apuestas');
  if(v.wtsd!=null&&v.wtsd>36)add('call',1+(v.wtsd-36)/8,'llegas a menudo hasta el showdown');
  if(v.wsd!=null&&v.wsd<45&&z.sd>=6)add('cote',1,'pierdes buena parte de tus showdowns');
  if(v.cb!=null&&v.cb<45)add('flop',0.8,'rara vez apuestas en el flop tras haber subido');}
 const KT={loose:['call','pagas apuestas con manos demasiado débiles'],tight:['cote','te retiras en situaciones rentables'],passive:['val','con tus buenas manos, pagas en vez de apostar'],aggro:['flop','tus subidas a veces llegan en mal momento']};
 const kd2=Object.assign({},kd);if(kd2.loose&&kd2.tight){if(kd2.loose>=kd2.tight)delete kd2.tight;else delete kd2.loose;}
 for(const[k,w]of Object.entries(kd2))if(KT[k]&&w>=1)add(KT[k][0],Math.min(2.5,w/2),KT[k][1]);
 for(const t of EXO_THEMES){const e=ex[t.id];if(e&&e.n>=10){const r=e.ok/e.n;if(r<0.6)add(t.id,1+(0.6-r)*4,`en el quiz «${t.t}», aciertas el ${Math.round(r*100)} % de las respuestas`);else if(e.best>=8)good.push(`sacaste ${e.best}/10 en el quiz «${t.t}»`);}}
 const tried=EXO_THEMES.filter(t=>ex[t.id]).length;
 if(tried<2){add('gagne',0.9,'es la base para leer cada mano');add('outs',0.8,'saber calcular tus probabilidades lo cambia todo en el flop');}
 else{const next=EXO_THEMES.find(t=>!ex[t.id]);if(next)add(next.id,0.5,'todavía no has probado este tema');}
 const gs=p.grades||[];if(gs.length>=4){const m=L=>L.reduce((a,b)=>a+b.g,0)/L.length,a=m(gs.slice(-3)),b=m(gs.slice(0,Math.min(3,gs.length-3)));if(a>=b+1)good.push(`tus notas mejoran (de ${fmt20(b)} a ${fmt20(a)} de media)`);}
 const fresh=[];for(const g of gaps){const e=ex[g.th];if(e&&e.last>=9&&e.at&&(!p.lastGame||e.at>p.lastGame)){g.w*=0.15;fresh.push(g.th);}else if(e&&e.last>=9)g.w*=0.35;}
 gaps.sort((a,b)=>b.w-a.w);const lg=gs.length?gs[gs.length-1]:null;if(lg&&lg.g>=14)good.unshift(`tu última partida tuvo ${fmt20(lg.g)}`);
 return{S,good:[...new Set(good)].slice(0,3),gaps:gaps.filter(g=>g.w>=0.3).slice(0,2),played:z?z.h:0,fresh};}
function coachHTML(p,short){const A=coachAdvice(p),T=id=>EXO_THEMES.find(t=>t.id===id);
 const open=A.played<10&&!(p.games>0)&&!Object.keys(p.exo||{}).length?"¡Bienvenido! Empieza con un quiz y luego juega una partida contra los bots principiantes: después te diré en qué centrar tus esfuerzos.":
  A.good.length?`Muy bien: ${A.good.length>1?A.good.slice(0,-1).join(', ')+' y '+A.good.slice(-1):A.good[0]}.`:A.played>=10?"Ya has jugado "+A.played+" manos: cada partida te hace mejorar.":"¡Buen comienzo!";
 const fr=A.fresh.length?`<p>👏 ¡Enhorabuena por superar el quiz «${T(A.fresh[0]).t}»! Ahora ponlo en práctica: juega una partida contra los bots y te diré si lo dominas.</p>`:'';
 const tips=A.gaps.map(g=>`<li><b>${T(g.th).ic} ${T(g.th).t}</b> <span>Por qué: ${g.whys.slice(0,2).join(' ; ')}.</span><button type="button" class="chip cch-go" data-th="${g.th}">Hacer este quiz</button>${g.th==='ouv'?'<button type="button" class="chip cch-grid">🃏 Ver mi tabla</button>':''}</li>`).join('');
 const solo=A.played<30?`<p class="note">${A.played<10?'Juega también una partida contra los bots (con el coach activado)':'Unas cuantas partidas más contra los bots'}: tu perfil de jugador y mis consejos serán más precisos.</p>`:'';
 return`<div class="cch" data-vox><div class="cch-h"><span aria-hidden="true">🧑‍🏫</span><b>El consejo del coach</b>${voxBtn()}</div><p>${open}</p>${fr}${tips?`<p>${A.good.length?'Para dar el siguiente paso, te recomiendo:':'Para mejorar rápido, te recomiendo:'}</p><ol>${tips}</ol>`:'<p>Nada que destacar: sigue así y ponte a prueba contra bots más fuertes.</p>'}${short?'':solo}<p class="cch-enc">${['Cada error que detectas es un avance: ¡ánimo!','Los mejores jugadores también pasaron por aquí. Vas por buen camino.','Un tema cada vez: la constancia marca la diferencia.'][Math.floor(Date.now()/864e5)%3]}</p></div>`;}
function coachBind(el){el.querySelectorAll('.cch-go').forEach(b=>b.onclick=()=>{exoOpen();exoStart(b.dataset.th);});el.querySelectorAll('.cch-grid,.st-grid').forEach(b=>b.onclick=e=>{e.preventDefault();calcGrid(null,true);});}

// ================= mode exercices =================
const EXO_THEMES=[
 {id:'gagne',t:'¿Qué mano gana?',d:'Leer la mesa y decidir entre dos manos.',ic:'🃏',lv:1},
 {id:'outs',t:'Contar tus outs',d:'Cuántas cartas mejoran tu proyecto y qué probabilidades tienes de ligarlo.',ic:'🎯',lv:1},
 {id:'cote',t:'Las cuotas del bote',d:'El porcentaje de probabilidades que necesitas para pagar una apuesta.',ic:'⚖️',lv:2},
 {id:'ouv',t:'Abrir según tu posición',d:'Qué manos subir primero, de UTG al botón.',ic:'🪑',lv:2},
 {id:'push',t:'All-in o retirarse',d:'Con pocas fichas en un torneo: ir all-in en el momento justo.',ic:'💥',lv:2},
 {id:'call',t:'¿Pagar un all-in?',d:'Tus probabilidades contra las manos del rival, frente a las cuotas.',ic:'🛡️',lv:3},
 {id:'flop',t:'Frente a una apuesta',d:'En el flop y en el turn: retirarse, pagar o subir.',ic:'🔥',lv:3},
 {id:'val',t:'Apostar por valor',d:'En el river: apostar o pasar con una mano media o fuerte.',ic:'💰',lv:3},
 {id:'chance',t:'Calcula tus probabilidades',d:'Mano contra mano: adivina quién es favorito y por cuánto, y compruébalo con la calculadora.',ic:'🧮',lv:2}];
const EXO_N=10;
const exR=n=>Math.floor(Math.random()*n),exPick=a=>a[exR(a.length)];
function exDeal(n,used){const u=new Set(used||[]),o=[];while(o.length<n){const c=exR(52);if(!u.has(c)){u.add(c);o.push(c);}}return o;}
const exPc=x=>Math.round(x*100)+' %';
const exHand=h=>{const l=handLabel(h,[]);return l.t+(l.sub?' ('+l.sub+')':'');};
const exCards=(a,cls='')=>`<div class="ex-cards ${cls}">${a.map(c=>cardEl(c)).join('')}</div>`;
const exShuffle=a=>{for(let i=a.length-1;i>0;i--){const j=exR(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};
const POSN={UTG:{k:5,n:'UTG (primero en hablar)'},MP:{k:4,n:'posición media (MP)'},CO:{k:3,n:'cutoff (CO)'},BTN:{k:2,n:'botón (BTN)'},SB:{k:1,n:'ciega pequeña (SB)',f:1}};
// une main dont le rang (top x %) tombe près d'une frontière, pour des questions qui font réfléchir
function exNear(lim,spread){for(let g=0;g<400;g++){const h=exDeal(2),p=RANKPCT[clsOf(h)];if(Math.abs(p-lim)<=spread)return h;}return exDeal(2);}
// ---- générateurs : chacun renvoie {q, vis, opts:[{t,ok}], ex, rule} ----
const EXO_GEN={
 gagne(){for(let g=0;g<300;g++){const b=exDeal(5),a=exDeal(2,b),c=exDeal(2,b.concat(a));const A=best5(a.concat(b)),B=best5(c.concat(b));const ca=A.v>>20,cb=B.v>>20;
   if(ca===0&&cb===0)continue;if(Math.random()<0.45&&ca!==cb)continue;if(Math.max(ca,cb)<4&&g<200&&Math.random()<0.55)continue;// des cas serrés, et plus de quintes, couleurs et fulls
   const w=A.v>B.v?0:A.v<B.v?1:2;const wt=w===2?whyWins(A.v,B.v,A.five,B.five):w===0?whyWins(A.v,B.v,A.five,B.five):whyWins(B.v,A.v,B.five,A.five);
   return{q:'La mesa está completa. ¿Qué mano se lleva el bote?',vis:`<div class="ex-row"><span class="ex-l">Mesa</span>${exCards(b)}</div><div class="ex-duo"><div><span class="ex-l">Mano A</span>${exCards(a)}</div><div><span class="ex-l">Mano B</span>${exCards(c)}</div></div>`,
    calc:{hero:a.slice(),board:b.slice(),vil:c.slice(),opp:'hand'},opts:[{t:'Mano A',ok:w===0},{t:'Mano B',ok:w===1},{t:'Empate',ok:w===2}],
    ex:`Mano A: <b>${describe(A.v,A.five)}</b>. Mano B: <b>${describe(B.v,B.five)}</b>. ${wt}`,
    rule:'Siempre se juegan las 5 mejores cartas de las 7 (tus 2 + las 5 de la mesa). Con la misma combinación, deciden las cartas restantes, los «kickers»; si las 5 cartas son idénticas, se reparte el bote.'};}},
 outs(){for(let g=0;g<2000;g++){const h=exDeal(2),b=exDeal(Math.random()<0.7?3:4,h),d=draws(h,b),cat=best5(h.concat(b)).v>>20;if(d.outs<4||cat>1||d.shared)continue;if(d.sd==='gut'&&!d.fd&&Math.random()<0.6)continue;
   const turn=b.length===4,left=turn?46:47,one=d.outs/left,two=turn?one:1-(1-d.outs/47)*(1-d.outs/46);
   const set=new Set([d.outs]);for(const x of exShuffle([d.outs-1,d.outs+1,d.outs+2,d.outs-2,d.outs*2,Math.max(2,d.outs-4),d.outs+4]))if(x>0&&set.size<4)set.add(x);
   const o=[...set].sort((a,b)=>a-b);
   return{q:`Tienes un <b>${drawText(d)}</b>. ¿Cuántas cartas (outs) completan tu proyecto?`,vis:`<div class="ex-row"><span class="ex-l">Tu mano</span>${exCards(h)}</div><div class="ex-row"><span class="ex-l">${turn?'Turn':'Flop'}</span>${exCards(b)}</div>`,
    calc:{hero:h.slice(),board:b.concat(b.length===3?[null,null]:[null]),opp:'rnd'},opts:o.map(x=>({t:x+' outs',ok:x===d.outs})),
    ex:`${d.fd?'Proyecto de color: 13 cartas del palo, menos las 4 ya visibles = 9 outs. ':''}${d.sd==='oesd'?'Escalera abierta: 4 cartas por cada extremo = 8 outs. ':''}${d.sd==='dgut'?'Doble escalera interna: falta un valor en dos sitios, 4 + 4 = 8 outs. ':''}${d.sd==='gut'?'Escalera interna (gutshot): falta un solo valor, 4 cartas = 4 outs. ':''}${d.fd&&d.sd?'Algunas cartas sirven para los dos proyectos: solo se cuentan una vez. ':''}Total: <b>${d.outs} outs</b>. ${turn?`Queda una carta: ${d.outs} × 2 ≈ ${d.outs*2} %, exactamente ${exPc(one)}.`:`Con dos cartas por salir: ${d.outs} × 4 ≈ ${Math.min(100,d.outs*4)} %, exactamente ${exPc(two)}; solo para la siguiente carta: ${d.outs} × 2 ≈ ${d.outs*2} %.`}`,
    rule:'La regla del 2 y el 4: multiplica tus outs por 4 en el flop (quedan dos cartas por ver) y por 2 en el turn (una sola carta) para estimar tus probabilidades en porcentaje.'};}},
 chance(){for(let g=0;g<200;g++){const fl=Math.random()<0.55,h=exDeal(2),v=exDeal(2,h),b=fl?exDeal(3,h.concat(v)):[];let w=0,ti=0,n=0;
   if(fl){const dead=new Set(h.concat(v,b)),d=[];for(let c=0;c<52;c++)if(!dead.has(c))d.push(c);for(let i=0;i<d.length;i++)for(let j=i+1;j<d.length;j++){const bb=b.concat([d[i],d[j]]),x=evalHand(h.concat(bb)),y=evalHand(v.concat(bb));if(x>y)w++;else if(x===y)ti++;n++;}}
   else{for(let k=0;k<2500;k++){const bb=exDeal(5,h.concat(v)),x=evalHand(h.concat(bb)),y=evalHand(v.concat(bb));if(x>y)w++;else if(x===y)ti++;n++;}}
   const eq=(w+ti/2)/n,B=[[0,0.3,'Menos del 30 %'],[0.3,0.5,'30 à 50 %'],[0.5,0.7,'50 à 70 %'],[0.7,1.01,'Más del 70 %']],k=B.findIndex(x=>eq>=x[0]&&eq<x[1]);
   if(B.some(x=>Math.abs(eq-x[0])<0.03&&x[0]>0))continue;
   const hv=best5(h.concat(b)),vv=best5(v.concat(b)),d=fl?draws(h,b):null;
   const tip=fl?(hv.v>vv.v?`Vas por delante con ${describe(hv.v,hv.five).toLowerCase()} contra ${describe(vv.v,vv.five).toLowerCase()}.`:`Él va por delante con ${describe(vv.v,vv.five).toLowerCase()}.`)+(d&&d.outs?` Tienes un ${drawText(d)} (${d.outs} outs: ≈ ${d.outs*4} % con la regla del 4).`:'')+(fl&&hv.v>vv.v&&(()=>{const dv=draws(v,b);return dv.outs?` Pero él tiene un ${drawText(dv)}: eso es lo que le da opciones.`:'';})()||''):'Antes del flop, las diferencias suelen ser menores de lo que se cree: una pareja contra dos cartas más altas es más o menos 55 % contra 45 %; una mano dominada (misma carta alta, kicker más bajo) solo tiene alrededor de un 30 %.';
   return{q:`${fl?'En el flop':'Antes del flop'}, estás all-in contra esta mano. ¿Qué probabilidades tienes <b>tú</b> de ganar?`,
    vis:`<div class="ex-duo"><div><span class="ex-l">Tú</span>${exCards(h)}</div><div><span class="ex-l">Él</span>${exCards(v)}</div></div>${fl?`<div class="ex-row"><span class="ex-l">Flop</span>${exCards(b)}</div>`:''}`,
    calc:{hero:h.slice(),vil:v.slice(),opp:'hand',board:fl?b.concat([null,null]):[null,null,null,null,null]},
    opts:B.map((x,i)=>({t:x[2],ok:i===k})),
    ex:`Tus probabilidades exactas: <b>${Math.round(eq*100)} %</b>. ${tip}`,
    rule:'Referencias: pareja contra dos cartas más altas ≈ 55/45; pareja contra pareja menor ≈ 80/20; mano dominada ≈ 30 %; proyecto de color en el flop ≈ 35 %.'};}
  return EXO_GEN.outs();},
 cote(){const P=exPick([40,60,80,100,120,150,200]),B=Math.round(P*exPick([0.25,0.33,0.5,0.66,0.75,1,1.5])/5)*5||5,need=B/(P+2*B);
  if(Math.random()<0.5){const c=Math.round(need*100);const set=new Set([c]);for(const x of exShuffle([Math.round(100*B/(P+B)),Math.round(100*B/P),c+8,c-7,c+15]))if(x>0&&x<100&&set.size<4)set.add(x);
   return{q:`El bote es de <b>${P}</b>. Tu rival apuesta <b>${B}</b>. ¿Qué probabilidades de ganar necesitas, como mínimo, para que pagar sea rentable?`,vis:exPot(P,B),
    opts:[...set].sort((a,b)=>a-b).map(x=>({t:x+' %',ok:x===c})),
    ex:`Pagas ${B} por un bote final de ${P} + ${B} + ${B} = ${P+2*B}. Así que necesitas ${B} ÷ ${P+2*B} = <b>${c} %</b> de probabilidades.`,
    rule:'Probabilidades necesarias = lo que pagas ÷ (bote + apuesta del rival + lo que pagas). Una apuesta de medio bote exige un 25 %; una apuesta del tamaño del bote, un 33 %.'};}
  const D=exPick([['proyecto de color',9],['proyecto de escalera abierta',8],['proyecto de escalera interna',4],['proyecto de color + escalera',15],['dos overcards',6]]);const eq=D[1]/46,ok=eq>need;
  if(Math.abs(eq-need)<0.025||!exBal('cote',ok))return EXO_GEN.cote();
  return{q:`En el turn, tienes un <b>${D[0]}</b> (${D[1]} outs). El bote es de <b>${P}</b>, el rival apuesta <b>${B}</b> y solo queda una carta por salir. ¿Pagar o retirarse?`,vis:exPot(P,B),
   opts:[{t:'Pagar',ok},{t:'Retirarse',ok:!ok}],
   ex:`Tus probabilidades: ${D[1]} outs de 46 cartas desconocidas = <b>${exPc(eq)}</b> (regla del 2: ≈ ${D[1]*2} %). Necesitas ${B} ÷ ${P+2*B} = <b>${exPc(need)}</b>. ${ok?'Tus probabilidades son suficientes: pagar es rentable a largo plazo.':'Tus probabilidades no son suficientes: retirarse es la decisión correcta, aunque a veces ligues la carta.'}`,
   rule:'Compara siempre tus probabilidades (outs × 2 en el turn) con las probabilidades necesarias (cuotas del bote). Cuanto mayor es la apuesta, más probabilidades necesitas.'};},
 ouv(){const pos=exPick(Object.keys(POSN)),k=POSN[pos].k,op=openPct(k),h=exNear(op,Math.max(6,op*0.45)),p=RANKPCT[clsOf(h)],ok=p<=op;
  return{q:`Mesa de 6. Todos se han retirado antes que tú, estás ${POSN[pos].f?'en la':'en el'} <b>${POSN[pos].n}</b> y ${k} oponente${k>1?'s':''} habla${k>1?'n':''} después de ti. ¿Qué haces?`,vis:`<div class="ex-row"><span class="ex-l">Tu mano</span>${exCards(h)}<span class="ex-hn">${exHand(h)}</span></div>`,
   calc:{tab:'grid',gpos:pos,hero:h.slice()},opts:[{t:'Subir',ok},{t:'Pagar (limp)',ok:false},{t:'Retirarse',ok:!ok}],
   ex:`${exHand(h)} está en el <b>top ${f1(p)} %</b> de las manos iniciales. ${POSN[pos].f?'En la':'En el'} ${POSN[pos].n}, un buen jugador abre aproximadamente el <b>top ${op} %</b>: ${ok?'la mano es suficientemente fuerte: se sube (unas 2,5 ciegas grandes).':'aquí es demasiado débil: te retiras.'} Limitarse a pagar («limpear») es casi siempre un error cuando nadie ha entrado en el bote: o subes o te retiras.`,
   rule:'Cuantos más jugadores quedan por hablar detrás de ti, más probable es que alguno tenga una mano fuerte: abre con un rango cerrado en primeras posiciones (≈ 17 % en UTG) y amplio en el botón (≈ 45 %).'};},
 push(){const S=exPick([3,4,5,6,7,8,10,12,15]),k=exPick([1,1,2,3]),pp=pushPct(S,k),h=exNear(pp,Math.max(5,pp*0.4)),p=RANKPCT[clsOf(h)],ok=p<=pp;
  const where=k===1?'en la ciega pequeña, solo contra la ciega grande':`con ${k} jugadores todavía por hablar detrás de ti`;
  return{q:`Torneo: te quedan <b>${S} ciegas grandes</b>. Todos se han retirado y estás ${where}. ¿All-in o retirarse?`,vis:`<div class="ex-row"><span class="ex-l">Tu mano</span>${exCards(h)}<span class="ex-hn">${exHand(h)}</span></div>`,
   opts:[{t:'All-in',ok},{t:'Retirarse',ok:!ok}],
   ex:`${exHand(h)} está en el <b>top ${f1(p)} %</b>. Con ${S} BB ${k===1?'en heads-up':'con '+k+' jugadores detrás'}, la estrategia óptima va all-in con aproximadamente el <b>top ${f1(pp)} %</b>: ${ok?'¡vas all-in!':'demasiado débil: te retiras.'} ${S<=6?'Con tan pocas fichas, esperar sale caro: las ciegas te van comiendo y hay que actuar con muchas manos.':'Ir all-in te permite ganar las ciegas a menudo sin pelear, y conservas opciones cuando te pagan.'}`,
   rule:'Por debajo de 15 BB, ya no se hacen subidas pequeñas: es all-in o retirarse. Cuantas menos fichas tienes y menos jugadores quedan detrás, más manos puedes jugar all-in.'};},
 call(){for(let g=0;g<60;g++){const S=exPick([6,8,10,12,15,20]),pc=Math.max(8,pct(nashHU(S).push)),h=exDeal(2),w=topW(pc,h),eq=eqVsRange(h,[],w,2500),need=(S-1)/(2*S),ok=eq>need;
   if(Math.abs(eq-need)<0.03||!exBal('tapis',ok))continue;
   return{q:`Heads-up, stacks de <b>${S} BB</b> cada uno. El botón va all-in y tú estás en la ciega grande (1 BB ya puesta). ¿Pagar o retirarse?`,vis:`<div class="ex-row"><span class="ex-l">Tu mano</span>${exCards(h)}<span class="ex-hn">${exHand(h)}</span></div>`,
    opts:[{t:'Pagar',ok},{t:'Retirarse',ok:!ok}],
    ex:`Con ${S} BB, un buen jugador va all-in con aproximadamente el <b>top ${f1(pc)} %</b>. Contra esas manos, ${exHand(h)} gana el <b>${exPc(eq)}</b> de las veces. Pagas ${S-1} BB por un bote de ${2*S} BB: necesitas <b>${exPc(need)}</b>. ${ok?'Tienes suficientes probabilidades: pagas.':'No tienes suficientes probabilidades: te retiras, aunque la mano parezca bonita.'}`,
    rule:'Frente a un all-in, no te preguntes «¿mi mano es buena?», sino «¿con qué manos va all-in y qué probabilidades tengo contra ellas?». Cuanto más corto es su stack, más amplio es su rango.'};}
  return EXO_GEN.cote();},
 flop(){for(let g=0;g<80;g++){const st=Math.random()<0.65?1:2,h=exDeal(2),b=exDeal(st===1?3:4,h);const r0=topW(45,h.concat(b));
   const P=exPick([60,80,100]),B=Math.round(P*exPick([0.33,0.5,0.75,1])/5)*5,keep=Math.min(0.75,0.35+0.35/(B/P+0.5));
   const br=contRange(r0,b,keep,h.concat(b)).w;const eq=eqVsRange(h,b,br,1600),need=B/(P+2*B);const d=draws(h,b);
   const best=eq<need?'f':eq>0.64?'r':'c';if(Math.abs(eq-need)<0.05||(best!=='f'&&Math.abs(eq-0.64)<0.05)||(best==='f'&&Math.random()<0.55))continue;
   const hl=handLabel(h,b);
   return{q:`Has pagado una subida antes del flop. ${st===1?'En el flop':'En el turn'}, el bote es de <b>${P}</b> y tu rival apuesta <b>${B}</b>. ¿Qué haces?`,vis:`<div class="ex-row"><span class="ex-l">Tu mano</span>${exCards(h)}<span class="ex-hn">${hl.t}${hl.sub?' · '+hl.sub:''}</span></div><div class="ex-row"><span class="ex-l">${st===1?'Flop':'Turn'}</span>${exCards(b)}</div>`+exPot(P,B),
    opts:[{t:'Retirarse',ok:best==='f'},{t:'Pagar',ok:best==='c'},{t:'Subir',ok:best==='r'}],
    ex:`Cuando apuesta el ${Math.round(100*B/P)} % del bote, el rival tiene sobre todo sus mejores manos y sus proyectos. Contra ellas, tus probabilidades son del <b>${exPc(eq)}</b>${d.outs?` (con un ${drawText(d)}, ${d.outs} outs)`:''}. Las cuotas exigen <b>${exPc(need)}</b>. ${best==='f'?'No es suficiente: te retiras, sin lamentarte.':best==='c'?'Suficiente para pagar, pero no para subir: pagas.':'Vas claramente por delante: sube para que te paguen las manos más débiles y para proteger tu mano.'}`,
    rule:'Retírate si tus probabilidades están por debajo de las cuotas del bote, paga si las superan y sube cuando seas claro favorito (alrededor del 65 % o más) contra sus manos de apuesta.'};}
  return EXO_GEN.cote();},
 val(){for(let g=0;g<120;g++){const h=exDeal(2),b=exDeal(5,h),kn=h.concat(b);const r0=topW(50,kn);const chk=contRange(r0,b,0.9,kn).w;// il a parlé : on retire ses toutes meilleures mains
   const all=eqVsRange(h,b,chk,1400);if(all<0.35)continue;const call=contRange(chk,b,0.6,kn).w,eqc=eqVsRange(h,b,call,1400);
   const ok=eqc>=0.55;if(!ok&&eqc>0.44)continue;const hl=handLabel(h,b);
   return{q:`River. El bote es de <b>100</b> y tu rival pasa (check). Eres el último en hablar. ¿Apostar medio bote o pasar también?`,vis:`<div class="ex-row"><span class="ex-l">Tu mano</span>${exCards(h)}<span class="ex-hn">${hl.t}${hl.sub?' · '+hl.sub:''}</span></div><div class="ex-row"><span class="ex-l">Mesa</span>${exCards(b)}</div>`,
    opts:[{t:'Apostar 50',ok},{t:'Pasar (check)',ok:!ok}],
    ex:`Contra todas sus manos, ganas el ${exPc(all)}. Pero si paga una apuesta de medio bote, solo lo hará con sus mejores manos (alrededor del 60 % de su rango): contra esas, ganas el <b>${exPc(eqc)}</b>. ${ok?'Sigues siendo favorito cuando te paga: es una apuesta de valor rentable.':'Cuando te paga, a menudo vas perdiendo, y las manos más débiles se retirarán: pasa y llega al showdown gratis.'}`,
    rule:'Una apuesta de valor solo es rentable si las manos que pagan son, más de la mitad de las veces, peores que la tuya. Con una mano media, pasar suele ganar más.'};}
  return EXO_GEN.flop();}};
function exPot(P,B){return`<div class="ex-pot"><span>Bote <b>${P}</b></span><span>Apuesta del rival <b>${B}</b></span></div>`;}
// ---- progression des exercices (dans « hu-prog ») ----
function exoSave(th,score){const p=progLoad();p.exo=p.exo||{};const e=p.exo[th]=p.exo[th]||{best:0,runs:0,ok:0,n:0};const rec=score>e.best;e.runs++;e.ok+=score;e.n+=EXO_N;e.best=Math.max(e.best,score);e.last=score;e.at=Date.now();
 const xp=(5+score*3+(score===EXO_N?10:0))*(th==='hard'?2:1);p.xp+=xp;const nb=[];const give=id=>{if(!p.badges[id]){p.badges[id]=Date.now();nb.push(id);}};
 give('exo1');if(score===EXO_N)give('exo10');if(EXO_THEMES.every(t=>p.exo[t.id]&&p.exo[t.id].best>=8))give('exoall');progStore(p);return{xp,nb,best:e.best,rec};}
// ---- interface ----
let EX=null;
function exoOpen(){let el=$('exo');if(!el){el=document.createElement('div');el.id='exo';el.setAttribute('role','dialog');el.setAttribute('aria-label','Ejercicios');document.body.appendChild(el);}
 el.classList.add('on');exoMenu();}
function exoClose(){voxStop();try{exTmStop();}catch(e){}const el=$('exo');if(el)el.classList.remove('on');EX=null;progUI();}
const LEXIQUE=[['BB','ciega grande: la apuesta obligatoria que sirve de unidad. «20 BB» = un stack de 20 ciegas grandes.'],['Outs','las cartas que quedan en la baraja y que completan tu mano.'],['Equity / probabilidades','tu porcentaje de probabilidades de ganar la mano si se reparten todas las cartas.'],['Cuotas del bote','lo que pagas comparado con lo que puedes ganar. Pagar 10 por un bote de 40: necesitas ganar al menos el 20 % de las veces.'],['Rango (range)','el conjunto de manos que un jugador puede tener en una situación, no una sola mano concreta.'],['Top 20 %','el 20 % de las mejores manos iniciales de las 169 posibles (parejas altas, As-Rey…).'],['Posición','tu lugar respecto al botón. Hablar el último (botón) es una gran ventaja.'],['VPIP','% de manos en las que pones dinero voluntariamente antes del flop. Lo normal: del 18 al 28 %.'],['PFR','% de manos en las que subes antes del flop. Lo normal: del 14 al 22 %.'],['3-bet','volver a subir a alguien que ya ha subido.'],['C-bet','apostar en el flop después de haber sido el último en subir antes del flop.'],['AF (agresividad)','número de apuestas y subidas dividido entre el número de veces que pagas. Por encima de 2: agresivo.'],['WTSD / W$SD','% de manos que llegan al showdown / % de showdowns ganados.'],['Control del bote','no inflar el bote con una mano media: mejor pasar que apostar.'],['Subida de valor','apostar porque te pagarán manos peores que la tuya.'],['Bluff / semi-bluff','apostar con una mano débil para que el rival se retire / con un proyecto que todavía puede mejorar.'],['Nash','estrategia de all-in «inexplotable» calculada por ordenador, para stacks cortos (menos de 15 BB).'],['ICM','en torneo, el valor de tus fichas en dinero real: perder fichas cuesta más de lo que aporta ganarlas, así que se juega un poco más cerrado.']];
LEXIQUE.push(['Necesitas X %','el mínimo de probabilidades de ganar para que pagar sea rentable. Se calcula con las cuotas del bote: lo que pagas ÷ el bote total una vez pagado. Si tus probabilidades están por encima: paga. Por debajo: retírate (salvo un gran proyecto o un farol del rival).']);
const LXK=[[/(?<![\wÀ-ÿ])ICM(?![\wÀ-ÿ])/,'ICM'],[/(?<![\wÀ-ÿ])Nash(?![\wÀ-ÿ])/,'Nash'],[/(?<![\wÀ-ÿ])equity(?![\wÀ-ÿ])/i,'Equity / probabilidades'],[/(?<![\wÀ-ÿ])outs(?![\wÀ-ÿ])/i,'Outs'],[/(?<![\wÀ-ÿ])top \d+(?:,\d+)?\s?%/,'Top 20 %'],[/(?<![\wÀ-ÿ])necesitas? (?:<[^>]+>)?(?:el )?\d+(?:,\d+)?\s?%/i,'Necesitas X %'],[/(?<![\wÀ-ÿ])cuotas? del bote(?![\wÀ-ÿ])/i,'Cuotas del bote'],[/(?<![\wÀ-ÿ])(?:rangos?|ranges?)(?![\wÀ-ÿ])/i,'Rango (range)'],[/(?<![\wÀ-ÿ])c-bet(?![\wÀ-ÿ])/i,'C-bet'],[/(?<![\wÀ-ÿ])3-bet(?![\wÀ-ÿ])/i,'3-bet'],[/(?<![\wÀ-ÿ])(?:semifarol|semi-bluff)(?![\wÀ-ÿ])/i,'Bluff / semi-bluff'],[/(?<![\wÀ-ÿ])posición(?![\wÀ-ÿ])/i,'Posición']];
// rend les mots techniques touchables : une bulle explique le mot
function lexify(h){if(!h)return h;const used=new Set(),ph=[];const out=String(h).replace(/(<[^>]+>)|([^<]+)/g,(m,tag,txt)=>{if(tag)return tag;for(const[re,k]of LXK){if(used.has(k))continue;txt=txt.replace(re,w=>{used.add(k);ph.push(`<button type="button" class="lxw" data-lx="${k}">${w}</button>`);return'\u0001'+(ph.length-1)+'\u0002';});}return txt;});return out.replace(/\u0001(\d+)\u0002/g,(m,i)=>ph[+i]);}
function lexPop(k){const e=LEXIQUE.find(x=>x[0]===k);if(!e)return;let d=document.getElementById('lxpop');if(d)d.remove();d=document.createElement('div');d.id='lxpop';d.className='lxpop';d.innerHTML=`<div><b>${e[0]}</b><p>${e[1]}</p><button type="button" class="chip">Entendido</button></div>`;d.onclick=ev=>{if(ev.target===d||ev.target.tagName==='BUTTON')d.remove();};document.body.appendChild(d);}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.lxw');if(!b)return;e.preventDefault();e.stopPropagation();lexPop(b.dataset.lx);},true);
function lexHTML(){return`<details class="lex"><summary>📖 Glosario: las palabras del póker explicadas</summary><dl>${LEXIQUE.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></details>`;}
const EXO_BAL={};function exBal(k,v){const b=EXO_BAL[k]||(EXO_BAL[k]=[0,0]),i=v?1:0;if(b[i]>b[1-i]&&Math.random()<0.85)return false;b[i]++;return true;}
function exoMenu(){const el=$('exo'),p=progLoad(),ex=p.exo||{};EX=null;
 const card=t=>{const e=ex[t.id];return`<button type="button" class="ex-th" data-th="${t.id}"><span class="ex-ic" aria-hidden="true">${t.ic}</span><span class="ex-tt"><b>${t.t}</b><small>${t.d}</small></span><span class="ex-bs">${e?`<b>${e.best}/10</b><small>récord</small>`:`<small>${'●'.repeat(t.lv)}${'○'.repeat(3-t.lv)}</small>`}</span></button>`;};
 const weak=EXO_THEMES.filter(t=>ex[t.id]&&ex[t.id].n).sort((a,b)=>ex[a.id].ok/ex[a.id].n-ex[b.id].ok/ex[b.id].n)[0];
 el.innerHTML=`<div class="rp-card exc"><div class="rpl-h"><div><small>Entraînement ciblé</small><h2>Exercices</h2></div><button class="x" id="ex-x" aria-label="Fermer">✕</button></div>
 <p class="note">Séries de ${EXO_N} questions, avec l'explication et le principe à retenir après chaque réponse. Les situations changent à chaque fois. ●○○ = facile, ●●● = avancé.</p>
 ${typeof VOX_OK!=='undefined'&&VOX_OK?`<label class="ex-voxt">🔊 Leer las explicaciones en voz alta<input type="checkbox" id="ex-vox"${me.voxAuto?' checked':''}></label>`:''}${coachHTML(p,1)}
 <button type="button" class="ex-th ex-mix" data-th="mix"><span class="ex-ic" aria-hidden="true">🎲</span><span class="ex-tt"><b>Mélange</b><small>${weak?`Un poco de todo, con más preguntas sobre tu punto débil: ${weak.t.toLowerCase()}.`:'Un poco de todo, para repasar todos los temas.'}</small></span></button>
 ${(()=>{const un=Object.values(ex).some(e=>e&&e.best>=EXO_N),h=ex.hard;return`<button type="button" class="ex-th ex-hard" id="ex-hard"${un?'':' disabled'}><span class="ex-ic" aria-hidden="true">🔥</span><span class="ex-tt"><b>${L3('Défi expert','Expert challenge','Desafío experto')}</b><small>${un?L3('Questions avancées, 25 secondes par réponse, XP doublés.','Advanced questions, 25 seconds per answer, double XP.','Preguntas avanzadas, 25 segundos por respuesta, XP doble.'):L3('🔒 Se débloque après un 10/10 dans un thème.','🔒 Unlocks after a 10/10 in any topic.','🔒 Se desbloquea tras un 10/10 en un tema.')}</small></span><span class="ex-bs">${h?`<b>${h.best}/10</b><small>${L3('meilleur','best','mejor')}</small>`:'<small>●●●</small>'}</span></button>`;})()}
 <button type="button" class="ex-th" id="ex-grid"><span class="ex-ic" aria-hidden="true">🗺️</span><span class="ex-tt"><b>${L3('Grille des mains par position','Hands grid by position','Tabla de manos por posición')}</b><small>${L3('Les mains à relancer de UTG au bouton, et en tête-à-tête.','The hands to raise from UTG to the button, and heads-up.','Las manos para subir de UTG al botón, y en cara a cara.')}</small></span></button>
 <div class="ex-list">${EXO_THEMES.map(card).join('')}</div><button type="button" class="ex-th" id="ex-calc"><span class="ex-ic" aria-hidden="true">🧮</span><span class="ex-tt"><b>Calculateur</b><small>Testez vos mains : chances de gagner, outs, cote du pot, mains à jouer selon la place.</small></span></button>${lexHTML()}</div>`;
 $('ex-x').onclick=exoClose;{const xv=$('ex-vox');if(xv)xv.onchange=()=>{me.voxAuto=xv.checked;saveMe();if(me.voxAuto)voxSay('El coach te leerá las explicaciones en voz alta.');else voxStop();};}$('ex-calc').onclick=()=>calcOpen();$('ex-grid').onclick=()=>gridOpen('BTN',1);if($('ex-hard'))$('ex-hard').onclick=()=>exoStart('hard');coachBind(el);el.querySelectorAll('[data-th]').forEach(b=>b.onclick=()=>exoStart(b.dataset.th));el.scrollTop=0;}
function exoStart(th){const p=progLoad(),ex=p.exo||{};let seq;
 if(th==='mix'){const w=EXO_THEMES.map(t=>{const e=ex[t.id];return e&&e.n?1.4-e.ok/e.n:1;});seq=[];for(let i=0;i<EXO_N;i++){let x=Math.random()*w.reduce((a,b)=>a+b,0),k=0;while(x>w[k]){x-=w[k];k++;}seq.push(EXO_THEMES[Math.min(k,EXO_THEMES.length-1)].id);}}
 else if(th==='hard'){const H=['cote','push','call','flop','val','ouv','chance'];seq=Array.from({length:EXO_N},()=>exPick(H));}
 else seq=Array(EXO_N).fill(th);
 exTmStop();EX={th,seq,i:0,score:0,ans:null,q:null,miss:[],hard:th==='hard'};exoQ();}
let EXTM=null;function exTmStop(){if(EXTM){clearInterval(EXTM);EXTM=null;}}
function exoQ(){const el=$('exo');const id=EX.seq[EX.i],T=EXO_THEMES.find(t=>t.id===id);let q;EX.seen=EX.seen||new Set();for(let k=0;k<12;k++){try{q=EXO_GEN[id]();}catch(e){q=EXO_GEN.cote();}const sig=String(q.q+q.vis).replace(/<[^>]+>/g,'');if(!EX.seen.has(sig)){EX.seen.add(sig);break;}}
 q.opts=q.opts.filter(Boolean);EX.q=q;EX.ans=null;
 el.innerHTML=`<div class="rp-card exc"><div class="rpl-h"><div><small>${T.ic} ${T.t}</small><h2>Pregunta ${EX.i+1}/${EXO_N}</h2></div><button class="x" id="ex-x" aria-label="Volver a los temas">✕</button></div>
 <div class="ex-prog" aria-hidden="true">${EX.seq.map((x,k)=>`<i class="${k<EX.i?(EX.res&&EX.res[k]?'ok':'ko'):k===EX.i?'cur':''}"></i>`).join('')}</div>
 ${EX.hard?'<div class="ex-timer" aria-hidden="true"><i id="ex-tm" style="width:100%"></i></div>':''}<p class="ex-q">${q.q}</p><div class="ex-vis">${q.vis}</div>
 <div class="ex-opts">${q.opts.map((o,k)=>`<button type="button" class="ex-o" data-k="${k}">${o.t}</button>`).join('')}</div><div id="ex-fb" aria-live="polite"></div></div>`;
 $('ex-x').onclick=()=>{exTmStop();exoMenu();};el.querySelectorAll('.ex-o').forEach(b=>b.onclick=()=>exoAnswer(+b.dataset.k));el.scrollTop=0;
 exTmStop();if(EX.hard){let left=25;EXTM=setInterval(()=>{left--;const b=$('ex-tm');if(b)b.style.width=Math.max(0,left/25*100)+'%';if(left<=0){exTmStop();if(EX&&EX.ans==null)exoAnswer(-1);}},1000);}}
function exoAnswer(k){if(EX.ans!=null)return;exTmStop();const q=EX.q,ok=k>=0&&!!q.opts[k].ok;EX.ans=k;EX.res=EX.res||[];EX.res[EX.i]=ok;if(ok)EX.score++;else EX.miss.push(EX.seq[EX.i]);
 SND.play(ok?'win':'lose');const el=$('exo');
 el.querySelectorAll('.ex-o').forEach((b,j)=>{b.disabled=true;if(q.opts[j].ok)b.classList.add('ok');else if(j===k)b.classList.add('ko');});
 const last=EX.i===EXO_N-1;
 setTimeout(()=>{const f=document.querySelector('#ex-fb [data-vox] .vox');if(f&&me.voxAuto)voxSay(voxText(f),f);},60);
 $('ex-fb').innerHTML=`<div class="ex-fb ${ok?'ok':'ko'}" data-vox>${voxBtn()}<b>${ok?exPick(['¡Respuesta correcta!','¡Exacto!','¡Bien visto!','¡Perfecto!']):k<0?L3('⏱ Temps écoulé !','⏱ Time\'s up!','⏱ ¡Se acabó el tiempo!'):'No del todo.'}</b><p>${q.ex}</p><div class="ex-rule"><span>Para recordar</span>${q.rule}</div>${q.calc?'<button type="button" class="rv-btn" id="ex-cc">🧮 Comprobar con la calculadora</button>':''}</div><button class="big b-gold" id="ex-n">${last?'Ver mi resultado':'Siguiente pregunta'}</button>`;
 $('ex-n').onclick=()=>{voxStop();if(last)exoEnd();else{EX.i++;exoQ();}};if($('ex-cc'))$('ex-cc').onclick=()=>calcOpen(Object.assign({focus:'none'},JSON.parse(JSON.stringify(q.calc))));$('ex-n').focus({preventScroll:true});
 setTimeout(()=>{const f=$('ex-fb');if(f)f.scrollIntoView({behavior:'smooth',block:'nearest'});},60);}
function exoEnd(){const el=$('exo'),s=EX.score,R=exoSave(EX.th==='mix'?'mix':EX.th,s),T=EX.hard?{t:L3('🔥 Défi expert','🔥 Expert challenge','🔥 Desafío experto')}:EXO_THEMES.find(t=>t.id===EX.th);
 const msg=s===EXO_N?'¡Sin fallos, enhorabuena!':s>=8?'Muy bien, dominas el principio.':s>=6?'¡No está mal! Repasa las explicaciones de los errores y vuelve a intentarlo.':'Este tema todavía necesita trabajo: haz otra serie, las explicaciones te ayudarán.';
 const miss=[...new Set(EX.miss)].map(id=>EXO_THEMES.find(t=>t.id===id).t);
 const col=s>=8?'#5fcf8a':s>=6?'#f0c45c':'#e56a5a';
 el.innerHTML=`<div class="rp-card exc"><div class="rp-top"><div class="rp-grade" style="--p:${s/EXO_N};--gc:${col}"><div><b>${s}</b><small>/${EXO_N}</small></div></div><div class="rp-h"><small>Exercices</small><h2>${T?T.t:'Mezcla'}</h2><p>${msg}</p></div></div>
 ${miss.length&&EX.th==='mix'?`<p class="note">Para repasar: ${miss.join(', ')}.</p>`:''}
 <div class="rp-sec rp-xp"><h3>Expérience <span class="rp-gain">+${R.xp} XP</span></h3>${R.rec&&s>0?'<p class="note">¡Nueva mejor puntuación en este tema!</p>':''}</div>
 ${R.nb.length?`<div class="rp-sec"><h3>¡${R.nb.length>1?'Nuevas insignias':'Nueva insignia'}!</h3><div class="rp-badges">${R.nb.map(id=>{const b=BADGES.find(x=>x.id===id);return`<div class="bdg on new">${badgeSvg(b,1)}<b>${b.t}</b><small>${b.d}</small></div>`;}).join('')}</div></div>`:''}
 ${s===EXO_N&&!EX.hard?`<div class="rp-sec ex-up"><h3>🔥 ${L3('Prêt pour plus difficile ?','Ready for harder?','¿Listo para algo más difícil?')}</h3><p class="note">${L3('Sans faute ! Le défi expert vous attend : questions avancées, 25 secondes par réponse, XP doublés.','Perfect score! The expert challenge awaits: advanced questions, 25 seconds per answer, double XP.','¡Sin fallos! Te espera el desafío experto: preguntas avanzadas, 25 segundos por respuesta, XP doble.')}</p><button class="big b-gold" id="ex-up">🔥 ${L3('Lancer le défi expert','Start the expert challenge','Empezar el desafío experto')}</button></div>`:''}<div class="rp-btns"><button class="big b-gold" id="ex-again">Nouvelle série</button><button class="big b-dark" id="ex-m">Autres thèmes</button></div></div>`;
 if(R.nb.length||s>=8)SND.play('win',300);
 const th=EX.th;$('ex-again').onclick=()=>exoStart(th);if($('ex-up'))$('ex-up').onclick=()=>exoStart('hard');$('ex-m').onclick=exoMenu;el.scrollTop=0;}
window.__exo=EXO_GEN;

// ================= calculateur : chances de gagner, outs, cote du pot, mains à jouer =================
const CK={hero:[null,null],board:[null,null,null,null,null],vil:[null,null],opp:'mid',pot:100,bet:50,tab:'eq',focus:'h0',rank:null,gpos:'CO',mine:false,job:0,res:null};
const COPP={mid:['Jugador medio',25,'un jugador medio (25 % de las manos)'],loose:['Jugador loose',45,'un jugador que juega muchas manos (45 %)'],rnd:['Mano aleatoria',100,'una mano aleatoria (demasiado optimista en una partida real)'],tight:['Jugador tight',10,'un jugador tight (el 10 % de las mejores manos)'],hand:['Sus 2 cartas',0,'su mano exacta']};
const GPOS={UTG:['Inicio',17,'primero en hablar'],MP:['Media',21,'posición media'],CO:['Cutoff',28,'cutoff (2 puestos antes del botón)'],BTN:['Botón',44,'botón'],SB:['C. pequeña',45,'ciega pequeña (todos se han retirado)']};
const RNK='AKQJT98765432';
const gName=k=>{const n=name(k),m=ch=>ch==='T'?'10':me.frc?({J:'V',Q:'D',K:'R'}[ch]||ch):ch;return m(n[0])+m(n[1])+(n[2]||'');};
const calcKnown=()=>CK.hero.concat(CK.board,CK.opp==='hand'?CK.vil:[]).filter(c=>c!=null);
const slotGet=id=>id[0]==='h'?CK.hero[+id[1]]:id[0]==='b'?CK.board[+id[1]]:CK.vil[+id[1]];
function slotSet(id,c){if(id[0]==='h')CK.hero[+id[1]]=c;else if(id[0]==='b')CK.board[+id[1]]=c;else CK.vil[+id[1]]=c;}
const SLOTS=()=>['h0','h1','b0','b1','b2','b3','b4'].concat(CK.opp==='hand'?['v0','v1']:[]);
function calcNextFocus(){const s=SLOTS();const i=s.indexOf(CK.focus);for(let k=1;k<=s.length;k++){const id=s[(i+k)%s.length];if(slotGet(id)==null){CK.focus=id;return;}}CK.focus=null;}
// --- calculs ---
function calcRangeW(p){const w=new Float64Array(1326);for(let i=0;i<1326;i++)w[i]=p>=100||RANKPCT[ALLCLS[i]]<=p?1:0;return w;}
function boardsLeft(dead,need){const d=[];for(let c=0;c<52;c++)if(!dead.has(c))d.push(c);const out=[];
 if(need===0)return[[]];if(need===1)return d.map(c=>[c]);if(need===2){for(let a=0;a<d.length;a++)for(let b=a+1;b<d.length;b++)out.push([d[a],d[b]]);return out;}return null;}
// renvoie une promesse {w,t,l,n,approx}
function calcEquity(){const H=CK.hero,B=CK.board.filter(c=>c!=null),id=++CK.job;
 return new Promise(res=>{let w=0,t=0,l=0,n=0;
  if(CK.opp==='hand'){const V=CK.vil;const dead=new Set(H.concat(B,V));const need=5-B.length;const L=boardsLeft(dead,need);
   if(L){for(const x of L){const b=B.concat(x),a=evalHand(H.concat(b)),v=evalHand(V.concat(b));if(a>v)w++;else if(a===v)t++;else l++;}n=L.length;return res({w:w/n,t:t/n,l:l/n,n,approx:false});}
   const deck=[];for(let c=0;c<52;c++)if(!dead.has(c))deck.push(c);let it=0;const TOT=24000;
   const step=()=>{if(id!==CK.job)return;for(let k=0;k<4000;k++){const b=B.slice();while(b.length<5){const c=deck[(Math.random()*deck.length)|0];if(!b.includes(c))b.push(c);}const a=evalHand(H.concat(b)),v=evalHand(V.concat(b));if(a>v)w++;else if(a===v)t++;else l++;it++;}
    if(it<TOT)setTimeout(step,0);else res({w:w/it,t:t/it,l:l/it,n:it,approx:true});};step();return;}
  const p=COPP[CK.opp][1];
  if(!B.length&&typeof eqVs==='function'&&p<100){const[e]=eqVs(clsOf(H),topRange(p));return res({w:e,t:0,l:1-e,n:0,approx:true,pre:true});}
  const wR=calcRangeW(p),used=new Set(H.concat(B)),cum=[],ids=[];let tw=0;
  for(let i=0;i<1326;i++)if(wR[i]){const c=ALLC[i];if(used.has(c[0])||used.has(c[1]))continue;tw+=wR[i];cum.push(tw);ids.push(i);}
  if(!tw)return res({w:0.5,t:0,l:0.5,n:0,approx:true});
  const deck=[];for(let c=0;c<52;c++)if(!used.has(c))deck.push(c);let it=0;const TOT=B.length>=4?6000:12000;
  const step=()=>{if(id!==CK.job)return;for(let k=0;k<2000;k++){let r=Math.random()*tw,lo=0,hi=cum.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cum[m]<r)lo=m+1;else hi=m;}const o=ALLC[ids[lo]];
    const b=B.slice();while(b.length<5){const c=deck[(Math.random()*deck.length)|0];if(c===o[0]||c===o[1]||b.includes(c))continue;b.push(c);}
    const a=evalHand(H.concat(b)),v=evalHand(o.concat(b));if(a>v)w++;else if(a===v)t++;else l++;it++;}
   if(it<TOT)setTimeout(step,0);else res({w:w/it,t:t/it,l:l/it,n:it,approx:true});};step();});}
// outs : cartes qui améliorent vraiment VOTRE main (ou qui vous font passer devant sa main connue)
function calcOuts(){const H=CK.hero,B=CK.board.filter(c=>c!=null);if(B.length<3||B.length>4)return null;
 const V=CK.opp==='hand'&&CK.vil.every(c=>c!=null)?CK.vil:null,dead=new Set(H.concat(B,V||[]));const unseen=52-dead.size;
 const cur=evalHand(H.concat(B)),cat=cur>>20,groups={},bad=[];let n=0;
 if(V){const vcur=evalHand(V.concat(B)),ahead=cur>vcur;
  for(let c=0;c<52;c++){if(dead.has(c))continue;const a=evalHand(H.concat(B,[c])),v=evalHand(V.concat(B,[c]));
   if(!ahead&&a>v){const k=CATN[a>>20];(groups[k]=groups[k]||[]).push(c);n++;}if(ahead&&v>a)bad.push(c);}
  return{mode:'vs',ahead,groups,n,bad,unseen,street:B.length,cat};}
 for(let c=0;c<52;c++){if(dead.has(c))continue;const a=evalHand(H.concat(B,[c])),na=a>>20;if(na<=cat)continue;
  const bb=evalHand(B.concat([c]).length>=5?B.concat([c]):B.concat([c])),nb=bb>>20;
  if(na<=nb)continue; // le tableau seul donne déjà ça : la carte aide tout le monde
  if(na===1&&cat===0){const pr=(c>>2);if(!H.some(h=>(h>>2)===pr))continue;if(pr<Math.max(...B.map(x=>x>>2)))continue;} // seulement la paire la plus haute
  if(na===2&&cat<=1){const pr=c>>2;if(!H.some(h=>(h>>2)===pr))continue;}
  const k=CATN[na];(groups[k]=groups[k]||[]).push(c);n++;}
 return{mode:'self',groups,n,unseen,street:B.length,cat};}
const pTurn=(o,u)=>o/u,pBoth=(o,u)=>1-((u-o)*(u-o-1))/(u*(u-1));
// --- interface ---
function calcOpen(pre){let el=$('calc');if(!el){el=document.createElement('div');el.id='calc';el.setAttribute('role','dialog');el.setAttribute('aria-label','Calculadora');document.body.appendChild(el);}
 if(pre){Object.assign(CK,{hero:[null,null],board:[null,null,null,null,null],vil:[null,null],opp:'mid',mine:false},pre);}
 if(pre&&!pre.tab)CK.tab='eq';
 if(pre&&pre.focus==='none')CK.focus=null;else if(!pre||!pre.focus){CK.focus=null;calcNextFocus();}
 el.classList.add('on');CK.rank=null;calcDraw();el.scrollTop=0;}
function calcClose(){const el=$('calc');if(el)el.classList.remove('on');CK.job++;}
const cSlot=(id,lab)=>{const c=slotGet(id);return`<button type="button" class="cs${CK.focus===id?' on':''}${c==null?' em':''}" data-s="${id}" aria-label="${lab}${c==null?': vacía':''}">${c==null?'<span>+</span>':cardEl(c)}</button>`;};
function calcDraw(){const el=$('calc');if(!el)return;const T=CK.tab;
 el.innerHTML=`<div class="rp-card ccard"><div class="rpl-h"><div><small>Herramienta</small><h2>🧮 Calculadora</h2></div><button class="x" id="cc-x" aria-label="Cerrar">✕</button></div>\n <div class="ctabs" role="tablist"><button role="tab" data-t="eq" aria-selected="${T==='eq'}">🎯 Mis probabilidades</button><button role="tab" data-t="grid" aria-selected="${T==='grid'}">🃏 ¿Qué manos jugar?</button></div>\n <div id="cc-body"></div></div>`;
 $('cc-x').onclick=calcClose;el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{CK.tab=b.dataset.t;calcDraw();});
 if(T==='eq')calcEqUI();else calcGridUI();}
function calcEqUI(){const b=$('cc-body');const nb=CK.board.filter(c=>c!=null).length;
 b.innerHTML=`<div class="crow"><div class="cgrp"><small>Mi mano</small><div class="cslots">${cSlot('h0','Mi carta 1')}${cSlot('h1','Mi carta 2')}</div></div>\n  <div class="cgrp"><small>Mesa ${nb?'('+['','','','flop','turn','river'][nb]+')':''}</small><div class="cslots bd">${[0,1,2,3,4].map(i=>cSlot('b'+i,'Mesa '+(i+1))).join('')}</div></div></div>\n <div class="cgrp"><small>Contra</small><div class="copp">${Object.entries(COPP).map(([k,v])=>`<button type="button" class="chip${CK.opp===k?' on':''}" data-o="${k}">${v[0]}</button>`).join('')}</div>\n  ${CK.opp==='hand'?`<div class="cslots vil">${cSlot('v0','Su carta 1')}${cSlot('v1','Su carta 2')}</div>`:''}</div>\n <div id="cc-pick"></div>\n <div class="ctools"><button type="button" class="chip" id="cc-rnd">🎲 Al azar</button><button type="button" class="chip" id="cc-clr">Borrar</button></div>\n <div id="cc-res"></div>`;
 b.querySelectorAll('[data-s]').forEach(x=>x.onclick=()=>{const id=x.dataset.s;if(CK.focus===id&&slotGet(id)!=null){slotSet(id,null);}CK.focus=id;CK.rank=null;calcEqUI();});
 b.querySelectorAll('[data-o]').forEach(x=>x.onclick=()=>{CK.opp=x.dataset.o;if(CK.opp==='hand'&&CK.vil.some(c=>c==null)&&CK.hero.every(c=>c!=null))CK.focus=CK.vil[0]==null?'v0':'v1';calcEqUI();});
 $('cc-clr').onclick=()=>{CK.hero=[null,null];CK.board=[null,null,null,null,null];CK.vil=[null,null];CK.focus='h0';CK.rank=null;calcEqUI();};
 $('cc-rnd').onclick=()=>{const used=new Set();const pk=()=>{let c;do c=(Math.random()*52)|0;while(used.has(c));used.add(c);return c;};CK.hero=[pk(),pk()];const n=[0,3,3,4][(Math.random()*4)|0];CK.board=[0,1,2,3,4].map(i=>i<n?pk():null);CK.vil=CK.opp==='hand'?[pk(),pk()]:[null,null];CK.focus=null;calcEqUI();};
 calcPicker();calcResult();}
function calcPicker(){const p=$('cc-pick');if(!CK.focus){p.innerHTML='';return;}const used=new Set(calcKnown());const cur=slotGet(CK.focus);if(cur!=null)used.delete(cur);
 const lab={h0:'tu 1.ª carta',h1:'tu 2.ª carta',v0:'su 1.ª carta',v1:'su 2.ª carta'}[CK.focus]||['la 1.ª carta del flop','la 2.ª carta del flop','la 3.ª carta del flop','el turn','el river'][+CK.focus[1]];
 if(CK.rank==null){p.innerHTML=`<div class="cpick"><small>Elige ${lab}: el valor</small><div class="cranks">${[...RNK].map((r,i)=>{const rr=12-i,free=[0,1,2,3].some(s=>!used.has(rr*4+s));return`<button type="button" data-r="${rr}"${free?'':' disabled'}>${r==='T'?'10':me.frc?({J:'V',Q:'D',K:'R'}[r]||r):r}</button>`;}).join('')}</div></div>`;
  p.querySelectorAll('[data-r]').forEach(x=>x.onclick=()=>{CK.rank=+x.dataset.r;calcPicker();});}
 else{const r=CK.rank;p.innerHTML=`<div class="cpick"><small>Luego el palo</small><div class="csuits">${[3,2,1,0].map(s=>{const c=r*4+s;return`<button type="button" class="${SU[s]}" data-c="${c}"${used.has(c)?' disabled':''} aria-label="${SUN[s]}">${SYM[SU[s]]}</button>`;}).join('')}<button type="button" class="cback" id="cc-bk">↩</button></div></div>`;
  p.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>{slotSet(CK.focus,+x.dataset.c);CK.rank=null;calcNextFocus();
   const nb=CK.board.filter(c=>c!=null).length;if(CK.focus&&CK.focus[0]==='b'&&CK.hero.every(c=>c!=null)&&(nb===3||nb===4)&&CK.board.slice(0,nb).every(c=>c!=null))CK.focus=null;calcEqUI();});
  $('cc-bk').onclick=()=>{CK.rank=null;calcPicker();};}}
const pc0=x=>Math.round(x*100)+' %';
function calcResult(){const R=$('cc-res');if(!R)return;const H=CK.hero,nb=CK.board.filter(c=>c!=null).length,bOk=CK.board.slice(0,nb).every(c=>c!=null);
 if(H.some(c=>c==null)){R.innerHTML='<p class="note cmsg">Toca las casillas para elegir tus 2 cartas y, si quieres, la mesa (flop, turn, river).</p>';return;}
 if(!bOk||nb===1||nb===2){R.innerHTML='<p class="note cmsg">Pon al menos 3 cartas en la mesa (el flop), en orden.</p>';return;}
 if(CK.opp==='hand'&&CK.vil.some(c=>c==null)){R.innerHTML='<p class="note cmsg">Elige las 2 cartas del rival.</p>';return;}
 R.innerHTML='<div class="cbig"><div class="cwait">Calculando…</div></div>';
 calcEquity().then(e=>{if(!$('cc-res'))return;CK.res=e;const W=Math.round(e.w*100),T=Math.round(e.t*100),L=Math.max(0,100-W-T),eq=e.w+e.t/2;
  const mine=best5(H.concat(CK.board.filter(c=>c!=null)));const now=nb?describe(mine.v,mine.five):null;
  const verdict=eq>=0.65?['Vas muy por delante','#5fcf8a']:eq>=0.5?['Vas ligeramente por delante','#9fe0b6']:eq>=0.35?['Vas un poco por detrás','#f0c45c']:['Vas claramente por detrás','#ff7a6a'];
  let vtxt='';if(CK.opp==='hand'){const vb=best5(CK.vil.concat(CK.board.filter(c=>c!=null)));vtxt=nb?` · él: ${describe(vb.v,vb.five)}`:'';}
  const O=calcOuts();
  let outs='';if(O){const u=O.unseen,grp=Object.entries(O.groups);
   if(O.mode==='vs'&&O.ahead){outs=`<div class="csec"><h3>Cartas peligrosas <small>${O.bad.length} carta${O.bad.length>1?'s':''}</small></h3>${O.bad.length?`<div class="couts">${O.bad.map(c=>cardEl(c,'sm')).join('')}</div><p class="note">Vas por delante. Estas cartas lo pondrían por delante${O.street===3?' en el turn':''}: ${pc0(O.bad.length/u)} de riesgo en la próxima carta.</p>`:'<p class="note">Ninguna carta lo pone por delante en la próxima carta.</p>'}</div>`;}
   else{outs=`<div class="csec"><h3>Cartas que te ayudan <small>(tus «outs»): ${O.n}</small></h3>${O.n?grp.map(([k,cs])=>`<div class="cog"><b>${k}</b> <small>${cs.length} carta${cs.length>1?'s':''}</small><div class="couts">${cs.map(c=>cardEl(c,'sm')).join('')}</div></div>`).join('')+`<div class="cpills"><span>En el ${O.street===3?'turn':'river'}: <b>${pc0(pTurn(O.n,u))}</b></span>${O.street===3?`<span>Turn o river: <b>${pc0(pBoth(O.n,u))}</b></span>`:''}</div><details class="crule"><summary>Regla rápida para calcular de cabeza</summary><p>${O.n} outs × ${O.street===3?'4':'2'} ≈ <b>${O.n*(O.street===3?4:2)} %</b>${O.street===3?' para ligar en el turn o en el river (×2 para una sola carta)':' para ligar en el river'}. El cálculo exacto da ${pc0(O.street===3?pBoth(O.n,u):pTurn(O.n,u))}.</p></details>`:`<p class="note">${O.mode==='vs'?'Ninguna carta te pone por delante en la próxima carta.':'Ninguna carta mejora realmente tu mano.'}</p>`}${O.mode==='self'?'<p class="note">Solo cuentan las cartas que mejoran <b>tu</b> mano (no las que ayudan a todos).</p>':''}</div>`;}}
  const need=CK.bet/(CK.pot+2*CK.bet),ok=eq>need;
  R.innerHTML=`<div class="cbig"><div class="cpct" style="color:${verdict[1]}">${e.approx&&nb<5?'≈ ':''}${Math.round(eq*100)} %</div><div class="cvd"><b>${verdict[0]}</b><small>Tus probabilidades de ganar contra ${COPP[CK.opp][2]}${nb<5?', si se llega hasta el river':''}.</small>${now?`<small>Tienes: <b>${now}</b>${vtxt}</small>`:''}</div></div>\n  <div class="cbar" aria-hidden="true"><i class="w" style="width:${W}%"></i><i class="t" style="width:${T}%"></i><i class="l" style="width:${L}%"></i></div><div class="cbl"><span class="w">Gana ${W} %</span>${T?`<span class="t">Empate ${T} %</span>`:''}<span class="l">Pierde ${L} %</span></div>\n  ${outs}\n  <div class="csec"><h3>¿Pagar o retirarse?</h3><div class="cpo"><label>Bote <span class="cstep"><button type="button" data-k="pot" data-d="-10">−</button><b>${CK.pot}</b><button type="button" data-k="pot" data-d="10">+</button></span></label><label>Apuesta a pagar <span class="cstep"><button type="button" data-k="bet" data-d="-5">−</button><b>${CK.bet}</b><button type="button" data-k="bet" data-d="5">+</button></span></label></div>\n   <div class="cquick">${[['½ bote',0.5],['⅔ bote',2/3],['Bote',1]].map(([t,f])=>`<button type="button" class="chip" data-f="${f}">${t}</button>`).join('')}</div>\n   <div class="cscale"><div><small>Necesitas</small><b>${pc0(need)}</b></div><div class="${ok?'ok':'ko'}">${ok?'✔ PAYER':'✘ RETIRARSE'}</div><div><small>Tienes</small><b>${pc0(eq)}</b></div></div>\n   <p class="note">Pagas ${CK.bet} por un bote final de ${CK.pot+2*CK.bet}: necesitas ganar al menos el ${pc0(need)} de las veces para que pagar sea rentable. ${nb&&nb<5?'Atención: si queda una carta y vuelve a subir, este cálculo ya no basta.':''}</p></div>`;
  R.querySelectorAll('[data-k]').forEach(x=>x.onclick=()=>{const k=x.dataset.k;CK[k]=Math.max(k==='pot'?10:5,CK[k]+(+x.dataset.d));calcResult();});
  R.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>{CK.bet=Math.max(5,Math.round(CK.pot*(+x.dataset.f)));calcResult();});});}
// --- grille des mains de départ ---
function pfOppPos(rec){const L=['UTG','UTG+1','UTG+2','MP','LJ','HJ','CO','BTN','SB','BB'],have=new Set(Object.values(rec.pos||{}).filter(Boolean)),ord=L.filter(x=>have.has(x)),me0=rec.pos&&rec.pos[0];if(!me0||me0==='BB'||rec.N<=2)return null;const i=ord.indexOf(me0);return i<0?null:ord.length-1-i;}
function gposOf(k){return k<=1?'SB':k===2?'BTN':k===3?'CO':k===4?'MP':'UTG';}
function calcGridUI(){const b=$('cc-body'),gp=CK.gpos,op=GPOS[gp][1],pf=pfList(),hc=CK.hero.every(c=>c!=null)?clsOf(CK.hero):null;
 const marks={};let nIn=0,nOut=0,nMiss=0;if(CK.mine)for(const x of pf){if(gposOf(x.k)!==gp)continue;const inR=RANKPCT[x.c]<=op,pl=x.a!=='f';if(pl&&inR)nIn++;else if(pl)nOut++;else if(inR)nMiss++;else continue;const m=marks[x.c]=marks[x.c]||{i:0,o:0,m:0};if(pl&&inR)m.i++;else if(pl)m.o++;else m.m++;}
 let cells='';for(let i=0;i<13;i++)for(let j=0;j<13;j++){const k=i*13+j,nm=name(k),on=RANKPCT[k]<=op,m=marks[k];
  cells+=`<button type="button" class="gc${on?' on':''}${i===j?' pr':i<j?' su':''}${hc===k?' me':''}" data-k="${k}">${gName(k)}${m?`<i class="${m.o?'o':m.i?'i':'m'}"></i>`:''}</button>`;}
 b.innerHTML=`<p class="note">Cuando nadie ha subido antes que tú, en una mesa de 6, estas son las manos que hay que <b>subir</b> (en verde) según tu posición. Con las demás: te retiras.</p>\n <div class="gpos">${Object.entries(GPOS).map(([k,v])=>`<button type="button" class="chip${gp===k?' on':''}" data-p="${k}">${v[0]}</button>`).join('')}</div>\n <div class="gleg"><span><i class="sw on"></i> subir (${Math.round(op)} % de las manos)</span><span><i class="sw"></i> retirarse</span></div>\n <div class="grid13">${cells}</div>\n <p class="note">Arriba a la derecha: manos <b>suited</b> (mismo palo, «s»). Abajo a la izquierda: <b>offsuit</b> (de distinto palo, «o»). Diagonal: las parejas.</p>\n <label class="gmine"><input type="checkbox" id="cc-mine"${CK.mine?' checked':''}> <span>Mostrar <b>mis manos</b> jugadas en esta posición (partidas contra los bots)</span></label>\n ${CK.mine?(pf.length?`<div class="gleg"><span><i class="dot i"></i> jugada, dentro de la tabla: bien (${nIn})</span><span><i class="dot o"></i> jugada fuera de la tabla: demasiado débil (${nOut})</span><span><i class="dot m"></i> retirada cuando había que subir (${nMiss})</span></div>${nIn+nOut+nMiss?`<p class="cmine">${nOut>nIn?(nIn+nOut===1?'Atención: la mano que jugaste aquí estaba fuera de la tabla.':`Atención: ${nOut} de tus ${nIn+nOut} manos jugadas aquí estaban fuera de la tabla.`)+' Jugar menos manos te hará ganar más.':nMiss>nIn?`Aquí eres muy prudente: te retiraste con ${nMiss} manos que había que subir. ¡Atrévete!`:`Bien: la mayoría de tus manos jugadas aquí están dentro de la tabla.`}</p>`:'<p class="note">Todavía no has jugado ninguna mano en esta posición.</p>'}`:'<p class="note">Juega algunas partidas contra los bots: tus manos aparecerán aquí.</p>'):''}\n <div id="cc-gi" class="note" aria-live="polite">Toca una mano para ver desde qué posición jugarla.</div>`;
 b.querySelectorAll('[data-p]').forEach(x=>x.onclick=()=>{CK.gpos=x.dataset.p;calcGridUI();});
 $('cc-mine').onchange=e=>{CK.mine=e.target.checked;calcGridUI();};
 b.querySelectorAll('.gc').forEach(x=>x.onclick=()=>{const k=+x.dataset.k,p=RANKPCT[k],from=Object.entries(GPOS).find(([,v])=>p<=v[1]);const m=marks[k];
  $('cc-gi').innerHTML=`<b>${gName(k)}</b> está en el top ${Math.round(p)} % de las manos. ${from?`Para subir a partir de: <b>${from[1][0]}</b> (${from[1][2]}).`:'Demasiado débil para abrir subiendo: te retiras, sea cual sea la posición.'}${m?` Te ha tocado ${m.i+m.o+m.m} veces en esta posición.`:''}`;});}
// --- ponts depuis le reste de l'appli ---
function calcFromReplay(rec,x){const h=rec.hole[0];if(!h)return;const board=[0,1,2,3,4].map(i=>i<x.nb?rec.board[i]:null);
 const shown=rec.dealt.filter(j=>j!==0&&rec.hole[j]&&!x.fold[j]);const vil=shown.length===1?rec.hole[shown[0]].slice():null;
 const toCall=Math.max(0,Math.max(...x.bet)-x.bet[0]);
 calcOpen({tab:'eq',hero:h.slice(),board,vil:vil||[null,null],opp:vil?'hand':'mid',pot:Math.max(10,x.pot-toCall)||100,bet:toCall||Math.max(5,Math.round(x.pot/2)),focus:'none'});}
function calcGrid(gp,mine){calcOpen({tab:'grid',gpos:gp||CK.gpos,mine:!!mine,focus:'none'});}
// enregistre les occasions d'ouvrir (personne n'est entré avant le joueur)
function pfAdd(rec,p){const h=rec.hole&&rec.hole[0];if(!h)return;const k=pfOppPos(rec);if(k==null)return;
 const pre=rec.log.filter(e=>e.st===0),i=pre.findIndex(e=>e.p===0);if(i<0)return;if(pre.slice(0,i).some(e=>e.a==='r'))return; // personne n'a relancé avant le joueur
 p.pf=p.pf||[];p.pf.push({c:clsOf(h),k,a:pre[i].a});if(p.pf.length>400)p.pf.splice(0,p.pf.length-400);}

// historique des occasions ; reconstruit depuis les dernières mains enregistrées si besoin
function pfList(){const p=progLoad();if(p.pf&&p.pf.length)return p.pf;const q={pf:[]};try{for(const r of handsLoad())pfAdd(r,q);}catch(e){}return q.pf;}

// ================= progression sur tous vos appareils + classement du club =================
const CLD={db:null,id:null,dirty:false,busy:false,t:null,board:[],unsub:null,lastBoard:''};
async function cloudInit(){if(window.SA){saCloudInit();return;}if(!(window.claude&&claude.use)||(/[?&]local/.test(location.search)&&!/[?&]cloud/.test(location.search)))return;
 let db=null,user=null;try{[db,user]=await Promise.all([claude.use('db'),claude.use('user')]);}catch(e){}
 if(!db||!user)return;let id=null;try{id=await user.id();}catch(e){}if(!id)return;CLD.db=db;CLD.id=id;
 // 1) récupérer la progression enregistrée ailleurs et fusionner
 try{const[a,b]=await Promise.all([db.doc('data/users/'+id+'/prog').get(),db.doc('data/users/'+id+'/hands').get()]);
  let changed=false;
  if(a.exists){const r=a.data().p;const l=progLoad();if(r&&typeof r.xp==='number'){const m=progMerge(l,r);if(JSON.stringify(m)!==JSON.stringify(l)){try{localStorage.setItem(PROG_KEY,JSON.stringify(m));}catch(e){}changed=true;}if(JSON.stringify(m)!==JSON.stringify(r))CLD.dirty=true;}}
  else CLD.dirty=progLoad().xp>0;
  if(b.exists){const r=b.data().a;if(Array.isArray(r)){const l=handsLoad(),seen=new Set(l.map(x=>x.id));const all=l.concat(r.filter(x=>x&&x.id&&!seen.has(x.id))).sort((x,y)=>x.t-y.t).slice(-HANDS_MAX);if(all.length!==l.length){try{localStorage.setItem(HANDS_KEY,JSON.stringify(all));}catch(e){}changed=true;}}}
  if(changed)progUI();if(CLD.dirty)cloudSoon();}catch(e){}
 // 2) classement
 boardSub();}
// garder le meilleur des deux : plus d'XP, écussons et notes réunis
function progMerge(l,r){const base=(r.xp||0)>(l.xp||0)?r:l,o=JSON.parse(JSON.stringify(base));o.badges=Object.assign({},r.badges||{},l.badges||{});
 const gs=[...(l.grades||[]),...(r.grades||[])],seen=new Set();o.grades=gs.filter(g=>{const k=g.t+'|'+g.g;if(seen.has(k))return false;seen.add(k);return true;}).sort((a,b)=>(a.t||0)-(b.t||0)).slice(-60);
 o.exo=Object.assign({},r.exo||{},l.exo||{});for(const k in r.exo||{})if(l.exo&&l.exo[k])o.exo[k]=(r.exo[k].runs||0)>(l.exo[k].runs||0)?r.exo[k]:l.exo[k];
 // compteurs : on garde toujours la plus grande valeur des deux côtés (aucune partie perdue)
 const mx=(a,b)=>{if(typeof a==='number'&&typeof b==='number')return Math.max(a,b);if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){const z=Object.assign({},b,a);for(const k in b)if(k in a)z[k]=mx(a[k],b[k]);return z;}return a!==undefined?a:b;};
 for(const k of new Set(Object.keys(l).concat(Object.keys(r))))if(!['grades','exo','badges','lastGame'].includes(k))o[k]=mx(o[k],(base===l?r:l)[k]);
 return Object.assign(progEmpty(),o);}
function cloudDirty(){if(CLD.sa){clearTimeout(SAC.pingT);SAC.pingT=setTimeout(()=>{saPing();CLD.lastBoard='';boardWrite(progLoad()).catch(()=>{});},3000);bkSoon();return;}if(!CLD.db)return;CLD.dirty=true;cloudSoon();}
function cloudSoon(){clearTimeout(CLD.t);CLD.t=setTimeout(cloudPush,3000);}
async function cloudPush(){if(!CLD.db||!CLD.dirty)return;if(CLD.busy){cloudSoon();return;}CLD.busy=true;CLD.dirty=false;const db=CLD.db,id=CLD.id;
 try{const p=progLoad(),jp=JSON.stringify(p);if(jp!==CLD.lp){await db.doc('data/users/'+id+'/prog').set({p,at:Date.now()});CLD.lp=jp;}
  const h=handsLoad().slice(-HANDS_MAX),jh=JSON.stringify(h);if(jh!==CLD.lh){await db.doc('data/users/'+id+'/hands').set({a:h});CLD.lh=jh;}
  await boardWrite(p);}catch(e){if(e&&e.code==='unavailable')CLD.dirty=true;}finally{CLD.busy=false;}}
async function boardWrite(p){if(!CLD.db&&!CLD.sa)return;const ref=CLD.db?CLD.db.doc('board/'+CLD.id):null;
 if(me.board===false){if(CLD.lastBoard!=='off'){CLD.lastBoard='off';if(ref)await ref.delete();else saBoardWrite(null);}return;}
 const gs=(p.grades||[]).slice(-5),L=lvlOf(p.xp);const ex=p.exo||{};
 const row={nick:String(me.nick||'Jugador').slice(0,16),av:me.av,lvl:L.n,xp:p.xp,games:p.games||0,wins:p.wins||0,avg:gs.length?Math.round(gs.reduce((a,b)=>a+b.g,0)/gs.length*2)/2:null,exo:EXO_THEMES.reduce((a,t)=>a+((ex[t.id]&&ex[t.id].best)||0),0),badges:Object.keys(p.badges||{}).length};
 const key=JSON.stringify(row);if(key===CLD.lastBoard)return;if(ref)await ref.set(Object.assign({at:Date.now()},row));else saBoardWrite(row);CLD.lastBoard=key;}
function boardSub(){if(CLD.sa){if(!CLD.unsub){CLD.unsub=1;saBoardSub();}return;}if(!CLD.db||CLD.unsub)return;const el=$('board-l');if(el)el.innerHTML='<p class="note">Cargando la clasificación…</p>';
 const tm=setTimeout(()=>{const e=$('board-l');if(e&&!CLD.board.length)e.innerHTML='<p class="note">La clasificación no está accesible en este momento.</p>';},10000);
 try{CLD.unsub=CLD.db.collection('board').orderBy('xp','desc').limit(100).onSnapshot(s=>{if(!s.metadata.fromCache)clearTimeout(tm);CLD.board=s.docs.map(d=>Object.assign({id:d.id},d.data()));boardUI();},()=>{clearTimeout(tm);boardUI(true);});}catch(e){clearTimeout(tm);}}
function boardUI(err){const box=$('cboard');if(!box)return;const on=!!(CLD.db||CLD.sa);box.hidden=!on;{const hb=$('hub-board');if(hb)hb.hidden=!on;}if(!on)return;const el=$('board-l'),myId=CLD.sa?SAC.did:CLD.id;
 if(CLD.sa&&!box.dataset.sa){box.dataset.sa=1;box.querySelector('h2').textContent=L3('🏆 Classement des joueurs','🏆 Player rankings','🏆 Clasificación de jugadores');box.querySelector('p.note').textContent=L3('Les 100 meilleurs joueurs de 3Bet-poker, classés par expérience (XP). On gagne de l\'XP en jouant et en progressant avec le coach.','The top 100 3Bet-poker players, ranked by experience (XP). You earn XP by playing and improving with the coach.','Los 100 mejores jugadores de 3Bet-poker, por experiencia (XP). Ganas XP jugando y progresando con el coach.');const lb=box.querySelector('.bdopt');if(lb&&lb.lastChild)lb.lastChild.textContent=' '+L3('Apparaître dans le classement (pseudo, personnage, niveau et expérience visibles par tous)','Appear in the rankings (nickname, character, level and experience visible to everyone)','Aparecer en la clasificación (apodo, personaje, nivel y experiencia visibles para todos)');}
 $('board-me').checked=me.board!==false;
 if(err&&!CLD.board.length){el.innerHTML='<p class="note">La clasificación no está disponible.</p>';return;}
 if(!CLD.board.length){el.innerHTML='<p class="note">Todavía no hay nadie en la clasificación: termina una partida o una serie de ejercicios para aparecer.</p>';return;}
 el.innerHTML='';const all=CLD.board.filter(r=>(+r.xp||0)>0||r.id===myId),mk=all.findIndex(r=>r.id===myId);if(CLD.sa){const h=document.createElement('p');h.className='note bdme';h.textContent=mk>=0?L3(`Votre place : ${mk+1}e sur ${all.length} joueurs`,`Your rank: #${mk+1} of ${all.length} players`,`Tu puesto: ${mk+1}.º de ${all.length} jugadores`)+((+(all[mk]||{}).xp||0)>0?'':L3(' — les autres joueurs vous verront dès votre première partie terminée.',' — other players will see you after your first finished game.',' — los demás te verán en cuanto termines tu primera partida.')):me.board===false?L3('Vous n\'apparaissez pas dans le classement.','You are hidden from the rankings.','No apareces en la clasificación.'):L3('Terminez une partie pour entrer au classement.','Finish a game to enter the rankings.','Termina una partida para entrar en la clasificación.');el.appendChild(h);}
 all.slice(0,100).forEach((r,k)=>{const d=document.createElement('div');d.className='bdr'+(r.id===myId?' me':'');
  d.innerHTML=`<span class="bdk">${k<3?['🥇','🥈','🥉'][k]:k+1}</span><span class="cav">${FACES.svg(AVS.includes(r.av)?r.av:'a0')}</span><span class="bdn"><b></b><small></small></span><span class="bdx"><b></b><small>XP</small></span>`;
  const n=+r.lvl||1;d.querySelector('.bdn b').textContent=String(r.nick||'Jugador').slice(0,16)+(r.id===myId?' (tú)':'');
  d.querySelector('.bdn small').textContent=`Niv. ${n} · ${lvlTitle(n)} · ${+r.games||0} partida${+r.games===1?'':'s'}${r.avg!=null?' · media '+String(r.avg).replace('.',',')+'/20':''}${r.exo?' · ejercicios '+(+r.exo)+'/80':''}`;
  d.querySelector('.bdx b').textContent=fmt(+r.xp||0);el.appendChild(d);});}
// ================= version installée (GitHub) : classement, statistiques anonymes, sauvegarde =================
// pas de serveur : on publie des messages « retenus » sur les relais publics ; chaque appareil republie les siens à chaque ouverture
const SAC={did:null,rows:new Map(),st:new Map(),bk:null,bkT:null,pingT:null,crSub:false};
function saDid(){let d=null;try{d=localStorage.getItem('hu-did');}catch(e){}if(!d||!/^[a-z0-9]{12,32}$/.test(d)){const a=new Uint8Array(10);crypto.getRandomValues(a);d=[...a].map(x=>x.toString(36).padStart(2,'0')).join('').slice(0,20);try{localStorage.setItem('hu-did',d);}catch(e){}}return d;}
const saT=k=>(typeof SA_NS==='string'?SA_NS:'pokerclubfr7/v1/')+k;
const saBuild=()=>{const m=document.querySelector('meta[name=build]');return m?m.content:'';};
async function saCloudInit(){if(!window.SA||typeof saMqtt!=='function')return;if(!SA_MQ)SA_MQ=saMqtt();CLD.sa=true;SAC.did=saDid();
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}
 try{const o=+(localStorage.getItem('hu-opens')||0)+1;localStorage.setItem('hu-opens',String(o));if(!localStorage.getItem('hu-first'))localStorage.setItem('hu-first',String(Date.now()));}catch(e){}
 try{SAC.cr=await crOk(localStorage.getItem('hu-cr'));}catch(e){}boardUI();bkUI();if(!await SA_MQ.ready())return;saPing();boardSub();CLD.lastBoard='';boardWrite(progLoad()).catch(()=>{});bkSoon(4000);}
function saRegion(){const tz=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){return'';}})();
 const TZ={'Europe/Paris':'FR','Europe/Brussels':'BE','Europe/Zurich':'CH','Europe/Luxembourg':'LU','Europe/Monaco':'MC','America/Montreal':'CA','America/Toronto':'CA','America/Vancouver':'CA','Europe/Madrid':'ES','Atlantic/Canary':'ES','Europe/London':'GB','Europe/Dublin':'IE','Europe/Berlin':'DE','Europe/Rome':'IT','Europe/Lisbon':'PT','Europe/Amsterdam':'NL','America/New_York':'US','America/Chicago':'US','America/Denver':'US','America/Los_Angeles':'US','America/Phoenix':'US','America/Mexico_City':'MX','America/Bogota':'CO','America/Argentina/Buenos_Aires':'AR','America/Santiago':'CL','America/Lima':'PE','America/Caracas':'VE','Africa/Casablanca':'MA','Africa/Algiers':'DZ','Africa/Tunis':'TN','Africa/Dakar':'SN','Africa/Abidjan':'CI','Indian/Reunion':'RE','America/Martinique':'MQ','America/Guadeloupe':'GP','Pacific/Tahiti':'PF','Pacific/Noumea':'NC','America/Cayenne':'GF','Australia/Sydney':'AU','Asia/Tokyo':'JP'};
 if(TZ[tz])return TZ[tz];try{const r=new Intl.Locale(navigator.language||'fr').maximize().region;if(r)return r;}catch(e){}return'';}
function saPlat(){const u=navigator.userAgent||'';return/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1)?'ios':/Android/.test(u)?'android':'pc';}
// statistiques anonymes (aucun pseudo) pour l'espace créateur
function saPing(){if(!CLD.sa||!SA_MQ)return;const p=progLoad();let first=0,opens=0;try{first=+localStorage.getItem('hu-first')||Date.now();opens=+localStorage.getItem('hu-opens')||1;}catch(e){}
 const inst=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone?1:0;
 const row={v:1,at:Date.now(),first,opens,games:p.games||0,wins:p.wins||0,xp:p.xp||0,hands:(()=>{try{return handsLoad().length;}catch(e){return 0;}})(),lang:typeof APP_LANG==='string'?APP_LANG:'fr',reg:saRegion(),plat:saPlat(),inst,ver:saBuild()};
 SA_MQ.pubR(saT('st/'+SAC.did),JSON.stringify(row));}
function saBoardWrite(row){if(!SA_MQ)return;const t=saT('lb/'+SAC.did);if(!row){SA_MQ.pubR(t,'');return;}if(/^\s*raw\s*3\s*bet\s*$/i.test(row.nick||'')&&!SAC.cr){row=Object.assign({},row,{nick:'Jugador '+SAC.did.slice(0,4)});}SA_MQ.pubR(t,JSON.stringify(Object.assign({at:Date.now()},row)));}
function saRowOk(r){return r&&typeof r==='object'&&typeof r.nick==='string'&&Number.isFinite(+r.xp)&&+r.xp>=0&&+r.xp<5e6&&+r.lvl>=1&&+r.lvl<=300&&Date.now()-(+r.at||0)<240*864e5;}
function saBoardSub(){SA_MQ.sub(saT('lb/+'),(s,t)=>{const id=String(t||'').split('/').pop();if(!id)return;if(!s){SAC.rows.delete(id);}else{let r=null;try{r=JSON.parse(s);}catch(e){}if(!saRowOk(r))return;const o=SAC.rows.get(id);if(o&&(o.at||0)>(r.at||0))return;SAC.rows.set(id,r);}
  clearTimeout(SAC.bt);SAC.bt=setTimeout(()=>{{const seen=new Set();CLD.board=[...SAC.rows.entries()].map(([id,r])=>Object.assign({id},r)).sort((a,b)=>(+b.xp||0)-(+a.xp||0)||(a.id===SAC.did?-1:1)).filter(r=>{const k=String(r.nick).trim().toLowerCase();if(seen.has(k))return false;seen.add(k);return true;});}boardUI();},250);});}
// ---- sauvegarde de la progression (chiffrée, retrouvable avec un code) ----
const BKA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function bkCode(){let c=null;try{c=localStorage.getItem('hu-bk');}catch(e){}if(!c||!/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c)){const a=new Uint8Array(12);crypto.getRandomValues(a);const s=[...a].map(x=>BKA[x%BKA.length]).join('');c=s.slice(0,4)+'-'+s.slice(4,8)+'-'+s.slice(8,12);try{localStorage.setItem('hu-bk',c);}catch(e){}}return c;}
async function bkKeys(code){const c=String(code).toUpperCase().replace(/[^A-Z2-9]/g,'');const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('raw3bet-bk1:'+c)));
 const topic=[...h.slice(0,12)].map(x=>x.toString(16).padStart(2,'0')).join('');const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode('raw3bet-key1:'+c)),'AES-GCM',false,['encrypt','decrypt']);return{topic:saT('bk/'+topic),key};}
function bkData(){const M={};for(const k of ['nick','av','decor','cstyle','deck','frc','hide','coach','skill','speed','board','showLv'])if(me[k]!==undefined)M[k]=me[k];return{v:1,at:Date.now(),prog:progLoad(),hands:(()=>{try{return handsLoad();}catch(e){return[];}})(),me:M,reps:(()=>{try{return JSON.parse(localStorage.getItem('hu-reps')||'[]');}catch(e){return[];}})(),bank:(()=>{try{const b=bkLoad();return{bal:b.bal,peak:b.peak,n:b.n,last:b.last,streak:b.streak,hist:(b.hist||[]).slice(0,30),inPlay:!!(b.seat||b.reg)};}catch(e){return null;}})()};}
function bkSoon(ms){if(!CLD.sa)return;clearTimeout(SAC.bkT);SAC.bkT=setTimeout(bkPush,ms||8000);}
async function bkPush(){if(!CLD.sa||!SA_MQ||!SA_MQ.ok)return;try{const d=bkData();if(!d.prog||(!d.prog.xp&&!(d.hands||[]).length))return;const js=JSON.stringify(d);if(js.length>180000)d.hands=d.hands.slice(-20);
 const{topic,key}=await bkKeys(bkCode());const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(d))));
 const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(s);};SA_MQ.pubR(topic,JSON.stringify({iv:b64(iv),c:b64(ct)}));try{localStorage.setItem('hu-bkat',String(Date.now()));}catch(e){}}catch(e){}}
function bkMerge(d){if(!d||!d.prog)return false;const l=progLoad(),m=progMerge(l,d.prog);try{localStorage.setItem(PROG_KEY,JSON.stringify(m));}catch(e){}
 try{const lh=handsLoad(),seen=new Set(lh.map(x=>x.id));const all=lh.concat((d.hands||[]).filter(x=>x&&x.id&&!seen.has(x.id))).sort((x,y)=>x.t-y.t).slice(-HANDS_MAX);localStorage.setItem(HANDS_KEY,JSON.stringify(all));}catch(e){}
 try{const lr=JSON.parse(localStorage.getItem('hu-reps')||'[]'),k=new Set(lr.map(x=>x.at));const all=lr.concat((d.reps||[]).filter(x=>x&&!k.has(x.at))).sort((a,b)=>b.at-a.at).slice(0,15);localStorage.setItem('hu-reps',JSON.stringify(all));}catch(e){}
 // bankroll : on garde la plus récente (jamais d'addition, pour qu'on ne puisse pas la doubler) ; la recharge gratuite reste bloquée si elle a été prise sur l'un des deux
 try{const c=d.bank;if(c&&typeof c.bal==='number'&&isFinite(c.bal)&&c.bal>=0&&c.bal<1e9){const b=bkLoad(),at=x=>(x.hist&&x.hist[0]&&+x.hist[0].t)||0;b.last=Math.max(+b.last||0,+c.last||0);
  const fresh=(b.hist||[]).length<=1&&b.bal===BK_START&&!(b.n>0);if(!b.seat&&!b.reg&&!c.inPlay&&(fresh||at(c)>at(b))){b.bal=Math.round(c.bal);b.peak=Math.max(+c.peak||0,b.bal);b.n=+c.n||0;b.streak=+c.streak||0;b.hist=Array.isArray(c.hist)?c.hist.slice(0,60):[];}bkSave(b);}}catch(e){}
 if(d.me){for(const k in d.me)if(me[k]===undefined||k==='nick'&&!me.nick||k==='av')me[k]=d.me[k];saveMe();}
 return true;}
async function bkRestore(code){if(!CLD.sa||!SA_MQ)return{err:'off'};if(!await SA_MQ.ready())return{err:'net'};const{topic,key}=await bkKeys(code);
 return await new Promise(res=>{let done=false;const fin=v=>{if(done)return;done=true;try{SA_MQ.unsub(topic);}catch(e){}res(v);};
  SA_MQ.sub(topic,async s=>{if(!s)return;try{const o=JSON.parse(s);const ub=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:ub(o.iv)},key,ub(o.c));const d=JSON.parse(new TextDecoder().decode(pt));
   if(bkMerge(d)){try{localStorage.setItem('hu-bk',String(code).toUpperCase().replace(/[^A-Z2-9]/g,'').replace(/^(.{4})(.{4})(.{4})$/,'$1-$2-$3'));}catch(e){}fin({ok:1,d});}else fin({err:'bad'});}catch(e){fin({err:'bad'});}});
  setTimeout(()=>fin({err:'none'}),6000);});}
// copie de secours dans un fichier
function bkFile(){const d=bkData(),b=new Blob([JSON.stringify(d)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='3bet-poker-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}
function bkFileLoad(f,cb){const r=new FileReader();r.onload=()=>{let ok=false;try{ok=bkMerge(JSON.parse(String(r.result)));}catch(e){}cb(ok);};r.readAsText(f);}
// ---- bloc « Ma progression est sauvegardée » dans le profil (version installée) ----
function bkUI(){if(!CLD.sa)return;const host=$('ch-reg');if(!host)return;let el=$('bkbox');if(!el){el=document.createElement('div');el.id='bkbox';el.className='bkbox';host.appendChild(el);}
 const code=bkCode(),at=+(localStorage.getItem('hu-bkat')||0),p=progLoad();const ni=$('nick');if(ni&&!ni._bk){ni._bk=1;ni.addEventListener('input',()=>{clearTimeout(SAC.nt);SAC.nt=setTimeout(bkUI,400);});}const creator=pttKey(ni&&ni.value||me.nick)==='raw3bet';
 el.innerHTML=`<h3>💾 ${L3('Ma progression','My progress','Mi progreso')}</h3>
 <p class="note">${L3('Vos parties, votre niveau, vos bilans et vos statistiques restent sur ce téléphone, même après les mises à jour. Une copie chiffrée est aussi gardée en ligne : avec votre code, vous la retrouvez sur un autre téléphone ou après avoir effacé l\'appli.','Your games, level, reports and stats stay on this phone, even after updates. An encrypted copy is also kept online: with your code, you can get it back on another phone or after deleting the app.','Tus partidas, nivel, resúmenes y estadísticas se quedan en este teléfono, incluso tras las actualizaciones. También se guarda una copia cifrada en línea: con tu código la recuperas en otro teléfono o tras borrar la app.')}</p>
 <div class="bkrow"><span>${L3('Votre code de sauvegarde','Your backup code','Tu código de copia de seguridad')}</span><b class="bkc">${code}</b><button type="button" class="chip" id="bkcopy">${L3('Copier','Copy','Copiar')}</button></div>
 <p class="note">${p.games||0} ${(p.games||0)>1?L3('parties','games','partidas'):L3('partie','game','partida')} · ${L3('niveau','level','nivel')} ${lvlOf(p.xp||0).n} · ${at?L3('dernière sauvegarde : ','last backup: ','última copia: ')+new Date(at).toLocaleString(LOC[APP_LANG]||'es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):L3('sauvegarde après votre première partie','backed up after your first game','copia tras tu primera partida')}</p>
 <details class="bkmore"><summary>${L3('Récupérer une progression','Restore progress','Recuperar mi progreso')}</summary>
  <form id="bkf" class="bkf"><input id="bki" autocomplete="off" placeholder="XXXX-XXXX-XXXX" maxlength="14" aria-label="${L3('Code de sauvegarde','Backup code','Código de copia')}"><button class="chip" type="submit">${L3('Récupérer','Restore','Recuperar')}</button></form><p class="note" id="bkmsg" aria-live="polite">${SAC.msg||''}</p>
  <div class="bkrow"><button type="button" class="chip" id="bkdl">⬇ ${L3('Télécharger une copie (fichier)','Download a copy (file)','Descargar una copia (archivo)')}</button><label class="chip bkup">⬆ ${L3('Charger un fichier','Load a file','Cargar un archivo')}<input type="file" id="bkfile" accept="application/json,.json" hidden></label></div></details>
 ${creator?`<button type="button" class="big b-dark" id="crbtn" style="margin-top:12px">📊 ${L3('Espace créateur','Creator area','Espacio del creador')}</button>`:''}`;
 $('bkcopy').onclick=async e=>{try{await navigator.clipboard.writeText(code);e.target.textContent='✓';}catch(_){}};
 $('bkf').onsubmit=async e=>{e.preventDefault();const c=$('bki').value.trim();const m=$('bkmsg');if(c.replace(/[^A-Za-z0-9]/g,'').length<12){m.textContent=L3('Le code a 12 caractères.','The code has 12 characters.','El código tiene 12 caracteres.');return;}m.textContent=L3('Recherche…','Searching…','Buscando…');
  const r=await bkRestore(c);m.textContent=r.ok?L3('✓ Progression récupérée !','✓ Progress restored!','✓ ¡Progreso recuperado!'):r.err==='none'?L3('Aucune sauvegarde trouvée pour ce code.','No backup found for this code.','No se encontró ninguna copia con este código.'):r.err==='net'?L3('Pas de connexion internet.','No internet connection.','Sin conexión a internet.'):L3('Code incorrect.','Wrong code.','Código incorrecto.');if(r.ok){try{progUI();}catch(_){}SAC.msg=$('bkmsg').textContent;setTimeout(()=>{bkUI();const d=document.querySelector('#bkbox .bkmore');if(d)d.open=true;},1500);}};
 $('bkdl').onclick=bkFile;$('bkfile').onchange=e=>{const f=e.target.files[0];if(f)bkFileLoad(f,ok=>{$('bkmsg').textContent=ok?L3('✓ Progression récupérée !','✓ Progress restored!','✓ ¡Progreso recuperado!'):L3('Fichier non reconnu.','File not recognized.','Archivo no reconocido.');if(ok){try{progUI();}catch(_){}SAC.msg=$('bkmsg').textContent;setTimeout(()=>{bkUI();const d=document.querySelector('#bkbox .bkmore');if(d)d.open=true;},1500);}});};
 if($('crbtn'))$('crbtn').onclick=crOpen;}
// ================= espace créateur : statistiques de l'appli =================
const CR_H='7e03661d4fc0fed756a06b6b152afa38b2f71cd9a806e30cf80014422b274ac7';const crH=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function crTok(code){return crH('raw3bet-creator:'+String(code).toUpperCase().replace(/[^A-Z0-9]/g,''));}
async function crOk(tok){return!!tok&&await crH(tok)===CR_H;}
async function crCheck(code){const t=await crTok(code);return await crOk(t)?t:null;}
async function crOpen(){let ok=false;try{ok=await crOk(localStorage.getItem('hu-cr'));}catch(e){}
 if(!ok){const c=prompt('Code créateur :');if(!c)return;const t=await crCheck(c);if(!t){alert('Code incorrect.');return;}try{localStorage.setItem('hu-cr',t);}catch(e){}}
 let el=$('crpage');if(!el){el=document.createElement('div');el.id='crpage';el.setAttribute('role','dialog');el.setAttribute('aria-label','Espace créateur');document.body.appendChild(el);}
 el.classList.add('on');el.innerHTML='<div class="crw"><div class="crh"><h2>📊 Espace créateur</h2><button type="button" class="x" id="crx" aria-label="Cerrar">✕</button></div><p class="note">Connexion aux relais…</p></div>';$('crx').onclick=()=>el.classList.remove('on');
 if(!SAC.crSub&&SA_MQ){SAC.crSub=true;SA_MQ.sub(saT('st/+'),(s,t)=>{const id=String(t||'').split('/').pop();if(!s||!id)return;let r=null;try{r=JSON.parse(s);}catch(e){return;}if(!r||!r.at||!r.first)return;SAC.st.set(id,r);clearTimeout(SAC.crt);SAC.crt=setTimeout(crDraw,300);});}
 setTimeout(crDraw,2500);}
function crDraw(){const el=$('crpage');if(!el||!el.classList.contains('on'))return;const R=[...SAC.st.values()].filter(r=>r.at>Date.now()-400*864e5),N=R.length,now=Date.now(),D=864e5;
 const cnt=f=>R.filter(f).length,sum=k=>R.reduce((a,r)=>a+(+r[k]||0),0);
 const by=k=>{const m={};for(const r of R){const v=r[k]||'?';m[v]=(m[v]||0)+1;}return Object.entries(m).sort((a,b)=>b[1]-a[1]);};
 const flag=c=>/^[A-Z]{2}$/.test(c)?String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0))):'🌐';let dn=null;try{dn=new Intl.DisplayNames(['fr'],{type:'region'});}catch(e){}
 const days=30,bins=Array(days).fill(0),act=Array(days).fill(0);for(const r of R){const a=Math.floor((now-r.first)/D);if(a>=0&&a<days)bins[days-1-a]++;const b=Math.floor((now-r.at)/D);if(b>=0&&b<days)act[days-1-b]++;}
 const mx=Math.max(1,...bins),W=600,H=110,bw=W/days;
 const chart=`<svg viewBox="0 0 ${W} ${H+18}" class="crch" aria-label="Nouveaux appareils par jour">${bins.map((v,i)=>`<rect x="${i*bw+2}" y="${H-v/mx*H}" width="${bw-4}" height="${v/mx*H}" rx="2" fill="#e8c15a"><title>${v}</title></rect>`).join('')}<text x="0" y="${H+15}" fill="#9aa4ad" font-size="11">il y a 30 jours</text><text x="${W}" y="${H+15}" fill="#9aa4ad" font-size="11" text-anchor="end">aujourd'hui</text></svg>`;
 const card=(v,t)=>`<div class="crc"><b>${v}</b><span>${t}</span></div>`;const pc=v=>N?Math.round(v/N*100)+' %':'—';
 const LG={fr:'🇫🇷 Français',en:'🇬🇧 English',es:'🇪🇸 Español'},PL={android:'🤖 Android',ios:'🍏 iPhone / iPad',pc:'💻 Ordinateur'};
 const list=(rows,lab)=>rows.slice(0,12).map(([k,v])=>`<div class="crl"><span>${lab(k)}</span><i style="width:${Math.max(4,v/N*100)}%"></i><b>${v}</b></div>`).join('');
 el.innerHTML=`<div class="crw"><div class="crh"><h2>📊 Espace créateur</h2><button type="button" class="x" id="crx" aria-label="Cerrar">✕</button></div>
 <div class="crg">${card(N,'appareils au total')}${card(cnt(r=>r.inst),'appli installée')}${card(cnt(r=>now-r.at<D),'actifs aujourd\'hui')}${card(cnt(r=>now-r.at<7*D),'actifs sur 7 jours')}${card(cnt(r=>now-r.at<30*D),'actifs sur 30 jours')}${card(cnt(r=>now-r.first<7*D),'nouveaux sur 7 jours')}${card(cnt(r=>(+r.games||0)>0),'ont fini une partie')}${card(sum('games'),'parties terminées')}${card(sum('opens'),'ouvertures de l\'appli')}</div>
 <h3>Nouveaux appareils par jour</h3>${chart}
 <div class="cr2"><div><h3>Pays</h3>${list(by('reg'),k=>flag(k)+' '+(dn&&/^[A-Z]{2}$/.test(k)?dn.of(k):'Inconnu'))}</div><div><h3>Langue de l'appli</h3>${list(by('lang'),k=>LG[k]||k)}<h3>Appareils</h3>${list(by('plat'),k=>PL[k]||k)}</div></div>
 <p class="note">Chaque appareil (téléphone, tablette, ordinateur) qui ouvre l'appli envoie de façon anonyme : sa langue, son pays (déduit du fuseau horaire), son type, s'il a installé l'appli, et son nombre de parties. Aucun pseudo ni aucune adresse. Les « téléchargements » ne se comptent pas directement : « appli installée » = ajoutée à l'écran d'accueil. Les relais publics peuvent perdre des données ; chaque appareil renvoie les siennes à chaque ouverture.</p>
 <button type="button" class="chip" id="crout">Se déconnecter de l'espace créateur</button></div>`;
 $('crx').onclick=()=>el.classList.remove('on');$('crout').onclick=()=>{try{localStorage.removeItem('hu-cr');}catch(e){}el.classList.remove('on');};}

// ================= tables à plusieurs joueurs (entraînement solo contre des robots) =================
// Expresso (3 joueurs), 6 max, table de 10 · tournoi (sit & go) ou cash game
const MF={hu:{n:2,name:'Heads-up',paid:[100]},x3:{n:3,name:'Exprés',paid:[100]},m6:{n:6,name:'6 max',paid:[65,35]},m10:{n:10,name:'Mesa de 10',paid:[50,30,20]}};
const MLV=[[10,20],[15,30],[20,40],[30,60],[40,80],[50,100],[60,120],[80,160],[100,200],[120,240],[150,300],[200,400],[250,500],[300,600],[400,800],[500,1000],[600,1200],[800,1600],[1000,2000],[1500,3000],[2000,4000]];
const MPOS_FR={BTN:'botón',SB:'ciega pequeña',BB:'ciega grande',UTG:'primero en hablar (UTG)','UTG+1':'UTG+1','UTG+2':'UTG+2',MP:'posición media',LJ:'lojack',HJ:'hijack',CO:'cutoff'};
let mNxAt=null,MT=null,mBotT=null,mNextT=null,mResKey='',mCoachKey='',mLastKey='';
const mStats={faced:0,folds:0,ag:0,pa:0};

// ---------- cerveau multi-joueurs ----------
const OPENP=[0,45,44,28,21,17,14,12,11,10,10];
const openPct=(k,hu)=>hu?80:OPENP[Math.max(1,Math.min(10,k))];
function pushPct(S,k){const hu=pct(nashHU(Math.max(1,Math.min(25,S))).push);return Math.min(100,hu*Math.pow(1/Math.max(1,k),0.75));}
function topW(pc,known){const kn=new Set(known),w=new Float64Array(1326);for(let i=0;i<1326;i++){const c=ALLC[i];if(kn.has(c[0])||kn.has(c[1]))continue;w[i]=RANKPCT[ALLCLS[i]]<=pc?1:0.02;}return w;}
// estimation de la range d'un joueur à partir de ses actions
function rangeM(log,seat,boards,known){let pc=100,capTop=0;
 for(const e of log){if(e.p!==seat||e.st!==0)continue;
  if(e.a==='r'){if(e.lvl===0)pc=Math.min(pc,e.allin&&e.S<=22?Math.max(6,pushPct(e.S,e.k)):openPct(e.k,e.hu)*(e.lim?0.7:1));else if(e.lvl===1)pc=Math.min(pc,e.allin&&e.S<=25?Math.max(5,pushPct(e.S,e.k)*0.55):7);else pc=Math.min(pc,3.5);}
  else if(e.a==='c'){if(e.lvl===0){pc=Math.min(pc,e.bb?100:48);capTop=Math.max(capTop,5);}else{pc=Math.min(pc,e.lvl===1?(e.bb?60:30):11);capTop=Math.max(capTop,e.lvl===1?3:1.5);}}}
 const w=topW(pc,known);if(capTop)for(let i=0;i<1326;i++)if(w[i]&&RANKPCT[ALLCLS[i]]<=capTop)w[i]*=0.35;
 for(const e of log){if(e.p!==seat||e.st===0||e.a==='f')continue;const bd=boards[e.st];if(!bd)continue;
  const idx=[],sc=[];let tot=0;for(let i=0;i<1326;i++)if(w[i]){const c=ALLC[i];if(bd.includes(c[0])||bd.includes(c[1])){w[i]=0;continue;}idx.push(i);sc.push(evalHand(c.concat(bd)));tot+=w[i];}
  if(!tot)continue;const ord=idx.map((x,k)=>k).sort((a,b)=>sc[a]-sc[b]);let cum=0;const pl=new Float64Array(idx.length);for(const k of ord){cum+=w[idx[k]];pl[k]=cum/tot;}
  for(let k=0;k<idx.length;k++){const i=idx[k],s=pl[k],dr=e.st<3&&draws(ALLC[i],bd).outs>=8;let m=1;
   m=actW(e.a,s,dr,(e.cur0||0)>0,((e.x||0)-(e.cur0||0))/Math.max(1,e.pot0||1));w[i]*=m;}}
 return{w,pc};}
// équité contre plusieurs ranges (Monte-Carlo)
function eqMulti(hole,board,ws,it){const used=new Set(hole.concat(board));const R=ws.map(w=>{const cum=[],ids=[];let t=0;for(let i=0;i<1326;i++)if(w[i]>0){const c=ALLC[i];if(used.has(c[0])||used.has(c[1]))continue;t+=w[i];cum.push(t);ids.push(i);}return{cum,ids,t};}).filter(r=>r.t>0);
 if(!R.length)return 1;const deck=[];for(let c=0;c<52;c++)if(!used.has(c))deck.push(c);let win=0,n=0;
 for(let it2=0;it2<it;it2++){const taken=new Set();const opp=[];let ok=true;
  for(const r of R){let o=null;for(let g=0;g<25&&!o;g++){let x=Math.random()*r.t,lo=0,hi=r.cum.length-1;while(lo<hi){const m=(lo+hi)>>1;if(r.cum[m]<x)lo=m+1;else hi=m;}const c=ALLC[r.ids[lo]];if(!taken.has(c[0])&&!taken.has(c[1]))o=c;}
   if(!o){ok=false;break;}taken.add(o[0]);taken.add(o[1]);opp.push(o);}
  if(!ok)continue;const b=board.slice();let g=0;while(b.length<5&&g<80){g++;const c=deck[(Math.random()*deck.length)|0];if(taken.has(c)||b.includes(c))continue;b.push(c);}
  const a=evalHand(hole.concat(b));let best=0,ties=0;for(const o of opp){const v=evalHand(o.concat(b));if(v>best){best=v;ties=0;}if(v===best)ties++;}
  win+=a>best?1:a===best?1/(ties+1):0;n++;}
 return n?win/n:0.5;}
// ICM (Malmuth-Harville) : valeur de chaque tapis en part du prix total
function icmEV(st,pay){const n=st.length,ev=Array(n).fill(0),left=st.map(x=>x>0?1:0);
 const rec=(tot,pr,k)=>{if(k>=pay.length||pr<1e-7||tot<=0)return;for(let i=0;i<n;i++){if(!left[i])continue;const p=pr*st[i]/tot;ev[i]+=p*pay[k];left[i]=0;rec(tot-st[i],p,k+1);left[i]=1;}};
 rec(st.reduce((a,b)=>a+b,0),1,0);return ev;}
// équité nécessaire pour payer (ou faire payer) un tapis contre l'adversaire o, en ICM
function icmNeed(v,o){const I=v.icm;if(!I||!o)return null;const me=I.seats.indexOf(v.seat),oi=I.seats.indexOf(o.seat);if(me<0||oi<0)return null;
 const M=I.tot[me],O=I.tot[oi],risk=Math.min(M,O),dead=v.pot-I.con[me]-I.con[oi];
 const base=I.tot.map((x,k)=>x-I.con[k]),win=base.slice(),lose=base.slice(),fold=base.slice();
 win[me]=M+risk+dead;win[oi]=O-risk;lose[me]=M-risk;lose[oi]=O+risk+dead;fold[me]=M-I.con[me];fold[oi]=O+dead+I.con[me];
 const ew=icmEV(win,I.pay)[me],el=icmEV(lose,I.pay)[me],ef=icmEV(fold,I.pay)[me];if(ew-el<=1e-9)return null;
 return Math.max(0,Math.min(1,(ef-el)/(ew-el)));}
// ---------- jeu après le flop, version experte : chaque option est évaluée en espérance de gain ----------
// range qui continue face à une mise de taille b (fraction du pot) : le haut de la range (fréquence minimale de défense 1/(1+b))
// + les tirages ; renvoie aussi la part de la range qui se couche
function contRange(w,board,keep,known){const kn=new Set(known),idx=[],sc=[];let tot=0;
 for(let i=0;i<1326;i++){if(!(w[i]>0))continue;const c=ALLC[i];if(kn.has(c[0])||kn.has(c[1]))continue;idx.push(i);sc.push(evalHand(c.concat(board)));tot+=w[i];}
 const o=new Float64Array(1326);if(!tot)return{w:o,fold:0};const ord=idx.map((x,k)=>k).sort((a,b)=>sc[b]-sc[a]);let cum=0,kept=0;
 for(const k of ord){const i=idx[k];if(cum/tot<keep){o[i]=w[i];kept+=w[i];}else if(board.length<5&&draws(ALLC[i],board).outs>=8){o[i]=w[i];kept+=w[i];}cum+=w[i];}
 return{w:o,fold:1-kept/tot};}
function boardWet(b){const su=[0,0,0,0];for(const c of b)su[c&3]++;const r=[...new Set(b.map(c=>c>>2))].sort((x,y)=>x-y);let con=0;for(let k=1;k<r.length;k++)if(r[k]-r[k-1]<=2)con++;return Math.max(...su)>=2&&b.length<5||con>=2;}
// Champion : mesuré contre l'Expert (robots contre robots) : environ +9 bb/100 en 6 max (24 000 mains, deux séries : +11 et +7,5), +31 bb/100 en tête-à-tête (18 000 mains ; avant : -26)
const PROK={pre:1,sz:1,r2:1,ab:0.3,cm:0.02,rm:0.04,bs:0.02,hcm:0.02,hrm:0.04,hbs:0.02,vm:0.08,fa:0.4,ag:0.3,pb:0.9,op:1,tb:1.4,cp:1.15,b3:0.35};
// classement des mains de départ pour le niveau Champion : équité brute corrigée de la jouabilité
// (assorties, connecteurs, paires, kicker faible dépareillé), en pourcentage cumulé des combinaisons
let RANKM=null;function rankM(){if(RANKM)return RANKM;const sc=[],cm=[];for(let k=0;k<169;k++){const i=Math.floor(k/13),j=k%13;let s=-RANKPCT[k],c;
 if(i===j){s+=10;c=6;}else{const hi=12-Math.min(i,j),lo=12-Math.max(i,j),gap=hi-lo-1,suit=i<j;c=suit?4:12;
  if(suit){s+=7;if(gap===0)s+=10;else if(gap===1)s+=5;if(hi===12)s+=4;}else{if(lo<8&&gap>0)s-=7;if(lo>=8)s+=4;if(gap===0&&lo>=6)s+=2;}}sc.push(s);cm.push(c);}
 const ord=[...Array(169).keys()].sort((a,b)=>sc[b]-sc[a]);RANKM=new Float64Array(169);let cum=0;for(const k of ord){cum+=cm[k];RANKM[k]=cum/1326*100;}return RANKM;}
const isAxs=k=>{const i=Math.floor(k/13),j=k%13;return i===0&&j>=8&&i<j;};// A5s-A2s
const isSC=k=>{const i=Math.floor(k/13),j=k%13;return i<j&&j-i<=2&&i>=3;};// connecteurs assortis
function postV2(v,c){const{R,F,C,info,T,toCall,canR,maxTo}=c;const n=v.n,st=v.st,known=v.hole.concat(v.board);const P=v.pro?Object.assign({},PROK,window.__kp||{}):null;
 const its=(n>3?260:380)*(P?1.5:1),eq=eqMulti(v.hole,v.board,v.opps.map(o=>o.w),its*2);info.eq=eq;const d=draws(v.hole,v.board);info.dr=d;
 const real=(v.ip?1:0.88)*(st===3?1:1)+(d.outs>=8&&st<3?0.06:0);// réalisation de l'équité
 const hum=v.opps.find(o=>o.seat===v.heroSeat&&v.seat!==v.heroSeat),fr=v.stats&&hum?v.stats.foldRate:null;
 const wet=boardWet(v.board),sizes=P&&P.sz?(st===3?[0.33,0.66,1,1.5]:st===2?[0.5,0.75,1.1]:wet?[0.5,0.75,1]:[0.33,0.66]):st===3?[0.5,0.75,1.1]:st===2?[0.5,0.75]:wet?[0.5,0.75]:[0.33,0.66];
 const live=v.opps.filter(o=>!o.allin),evs=[];
 // ---- personne n'a misé : parole ou mise ----
 if(toCall===0){const evCheck=Math.max(0,Math.min(1,eq*real))*T;evs.push({o:C(0,''),ev:evCheck,k:'check'});
  if(canR&&live.length)for(const b of sizes){const bet=Math.min(maxTo,b*T);if(bet<v.bb)continue;const bb=bet/T;
   let pf=1;const ws=[];for(const o of v.opps){if(o.allin){ws.push(o.w);pf=0;continue;}let r=contRange(o.w,v.board,1/(1+bb)*(st===3?0.95:1.05),known);let fo=r.fold;
    if(P){if(o.fr!=null)fo=Math.max(0.03,Math.min(0.92,fo+(o.fr-0.45)*(o.hm?0.6:P.fa)));}else if(fr!=null&&o===hum)fo=Math.max(0.05,Math.min(0.9,fo+(fr-0.45)*0.6));pf*=fo;ws.push(r.w);}
   const eqc=eqMulti(v.hole,v.board,ws,its);const potWhenCalled=T+bet*(1+Math.max(1,live.length*(1-pf)*0.8));
   const ev=pf*T+(1-pf)*(Math.min(1,Math.max(0,eqc-(P?P.vm:((window.__k||{}).vm??0.08)))*real)*potWhenCalled-bet);evs.push({o:R(v.cur+bet,0,''),ev,k:'bet',b,eqc,pf});}
 }else{// ---- face à une mise ----
  const need=c.needOf?((v.opps.some(o=>o.allin)||toCall>=v.stack)?c.needOf(c.shover()):info.req):info.req;
  let K=window.__k||{cm:0.07,rm:0.11,bs:0.06};if(P){const hb=v.opps.some(o=>o.hm&&o.bet>=v.cur&&o.bet>0);K=hb?{cm:P.hcm,rm:P.hrm,bs:P.hbs}:{cm:P.cm,rm:P.rm,bs:P.bs};const bt=v.opps.filter(o=>o.bet>=v.cur&&o.agr!=null);if(bt.length){const ag=Math.max(...bt.map(o=>o.agr)),dl=(P.ab-ag)*P.ag;K.cm+=dl;K.rm+=dl;}}const eqF=Math.max(0,eq-(st===3?K.rm:K.cm)-(toCall/T>0.45?K.bs:0));// marge : les mises adverses sont plus souvent fortes que le modèle
  {const mg=eq-eqF;info.adj=Math.min(0.95,need/Math.max(0.5,real)+mg);}
  const evCall=Math.min(1,eqF*real+(d.outs>=8&&st<3&&!v.opps.every(o=>o.allin)?0.04:0))*(T+toCall)-toCall-(need-info.req)*(T+toCall);
  evs.push({o:F(0,''),ev:0,k:'fold'});evs.push({o:C(0,''),ev:evCall,k:'call'});
  if(canR&&live.length)for(const mul of P&&P.r2?[2.6,3.6]:[3]){const to=Math.min(maxTo,v.cur*mul+T*0.15),add=to-v.bet,rb=(to-v.cur)/(T+toCall);
   let pf=1;const ws=[];for(const o of v.opps){if(o.allin){ws.push(o.w);pf=0;continue;}const r=contRange(o.w,v.board,Math.min(0.95,1/(1+rb)*1.15),known);let fo=r.fold;if(P&&o.fr!=null)fo=Math.max(0.03,Math.min(0.92,fo+(o.fr-0.45)*(o.hm?0.6:P.fa)*0.7));pf*=fo;ws.push(r.w);}
   const eqc=eqMulti(v.hole,v.board,ws,its);const ev=pf*(T+toCall*0)+(1-pf)*(Math.min(1,eqc*real)*(T+add+(to-v.cur))-add);
   evs.push({o:R(to,0,''),ev,k:'raise',eqc,pf});if(to>=maxTo)break;}
  info.need=need>info.req+0.005?need:undefined;}
 evs.sort((a,b)=>b.ev-a.ev);const best=evs[0],second=evs[1];
 // pièges : avec une main très forte sur tableau sec, parfois parole/suivre pour garder les bluffs adverses
 const why=e=>{const P=x=>pc(Math.max(0,Math.min(1,x)));
  if(e.k==='check')return eq>0.55?`Control del bote: tu ${P(eq)} de probabilidades está bien, pero apostar solo haría pagar a manos mejores.`:`Mano demasiado débil para apostar: solo pagarían los rivales que van mejor (${P(eq)} de probabilidades).`;
  if(e.k==='bet')return e.eqc>0.5?`Apuesta de valor (${Math.round(e.b*100)} % del bote): contra las manos que pagan, mantienes un ${P(e.eqc)} de probabilidades.`:e.pf>0.4?`Apuesta de presión (${Math.round(e.b*100)} % del bote): los rivales se retiran alrededor del ${P(e.pf)} de las veces${d.outs>=8&&st<3?`, y tienes ${d.outs} outs si te pagan`:''}.`:d.outs>=4&&st<3?`Semifarol: ${d.outs} outs; la apuesta puede ganar ya o ligar más tarde.`:`Farol: la apuesta hace retirarse a suficientes manos mejores (${P(e.pf)}) para ser rentable.`;
  if(e.k==='fold')return info.adj&&eq>=(info.need||info.req)?`No tienes suficientes probabilidades: ${P(eq)} contra sus manos probables. Las cuotas del bote exigen ${P(info.need||info.req)}, pero frente a una apuesta sus manos suelen ser más fuertes de lo estimado${v.ip?'':' y, fuera de posición, no aprovechas todas tus probabilidades'}: en realidad necesitas alrededor de ${P(info.adj)}.`:`No tienes suficientes probabilidades: ${P(eq)} contra sus manos probables, necesitas ${P(info.adj||info.need||info.req)}.`;
  if(e.k==='call'){const th=coachThr(info);const dr=d.outs>=8&&st<3?` (con un ${drawText(d)})`:'';
   if(Math.round(eq*100)>=Math.round(th*100))return`Pagas: ${P(eq)} de probabilidades contra sus manos probables, necesitas alrededor de ${P(th)}${dr}.`;
   if(th-eq<=0.04)return`Decisión al límite: ${P(eq)} de probabilidades para alrededor de ${P(th)} necesario${dr}. Pagar y retirarse valen casi lo mismo.`;
   return eq>=info.req?`Pagas: ${P(eq)} de probabilidades, y las cuotas del bote solo exigen ${P(info.req)}${dr}. Cuidado, está ajustado: frente a una apuesta, sus manos suelen ser más fuertes de lo estimado (haría falta más bien ${P(th)}).`:`Pagas por las ganancias posibles en las siguientes calles${dr}: ${P(eq)} de probabilidades ahora, las cuotas del bote exigen ${P(info.req)}.`;}
  return e.eqc>0.5?`Subida de valor: incluso contra las manos que continúan, mantienes un ${P(e.eqc)} de probabilidades.`:`Subida de presión: el rival debería retirarse alrededor del ${P(e.pf)} de las veces.`;};
 const gap=second?(best.ev-second.ev)/Math.max(1,T):1;let pb=gap>0.12?0.97:gap>0.05?0.8:0.62;if(P)pb=gap>0.12?1:gap>0.04?0.97:0.65;
 best.o.p=pb;best.o.why=why(best);const opts=[best.o];if(second){second.o.p=1-pb;second.o.why=why(second);opts.push(second.o);}
 info.evs=evs.map(e=>({k:e.k,ev:Math.round(e.ev),b:e.b}));
 if(window.__dbg&&v.seat!==0)window.__dbg.push({st,eq:+eq.toFixed(2),n,tc:toCall>0,k:best.k,b:best.b,eqc:best.eqc&&+best.eqc.toFixed(2),pf:best.pf&&+best.pf.toFixed(2),evs:evs.map(e=>e.k+(e.b||'')+':'+Math.round(e.ev/Math.max(1,T)*100)).join(' '),T,ip:v.ip});
 return fin(opts,info);}
// politique experte multi-joueurs
function policyM(v){const P=v.pro?Object.assign({},PROK,window.__kp||{}):null;const toCall=v.toCall,T=v.pot,maxTo=v.bet+v.stack,eff=v.eff,n=v.n;
 const canR=v.stack>toCall&&v.opps.some(o=>!o.allin);const minTo=v.minTo;
 const R=(to,p,why)=>{to=Math.round(to);if(to>=maxTo*0.8)to=maxTo;to=Math.max(minTo,Math.min(maxTo,to));return{a:'r',to,p,why,allin:to>=maxTo,bet:v.cur===0};};
 const F=(p,why)=>({a:toCall>0?'f':'k',p,why}),C=(p,why)=>({a:toCall>0?'c':'k',p,why});
 // cote du pot réelle : on ne peut gagner de chaque adversaire que ce qu'on mise soi-même (le surplus d'un gros tapis lui revient)
 const myFin=(v.con||0)+toCall,Teff=v.con!=null?v.pot-v.opps.reduce((a,o)=>a+Math.max(0,(o.con||0)-myFin)-(o.stack>0?0:0),0):T;
 const out=[];const info={toCall,T:Teff,req:toCall>0?toCall/(Teff+toCall):0,eff,n,pos:v.pos};
 const pad=0;const shover=()=>v.opps.filter(o=>o.bet>=v.cur&&o.bet>0).sort((a,b)=>(b.stack+b.bet)-(a.stack+a.bet))[0];
 const needOf=o=>{if(toCall<0.35*v.stack)return info.req;const n=icmNeed(v,o);if(n!=null&&n>info.req){info.need=n;return n;}return info.req;};
 const eqOf=it=>eqMulti(v.hole,v.board,v.opps.map(o=>o.w),it);
 if(v.st===0){const cls=clsOf(v.hole),pre=P&&P.pre,p=pre?rankM()[cls]:RANKPCT[cls];info.p=p;
  const lvl=v.lvl,raiser=v.raiser,facingAllin=toCall>0&&(toCall>=v.stack||v.opps.some(o=>o.allin&&o.bet>=v.cur));
  if(facingAllin||lvl>=3){const inn=v.opps.filter(o=>o.bet>=v.cur||o.allin),behind=v.opps.length-inn.length;const eq=inn.length?eqMulti(v.hole,v.board,inn.map(o=>o.w),1200):eqOf(1200);info.eq=eq;if(behind)info.n=inn.length+1;const need=(facingAllin?needOf(shover()):info.req)+0.025*behind;if(behind&&info.need!=null)info.need=need;const icmT=info.need!=null?` (ICM: ${pc(info.req)} en fichas, pero perder cuesta más de lo que aporta ganar)`:'';
   if(lvl>=3&&p<=2&&canR&&!facingAllin)return fin([R(maxTo,1,'Mano monstruo: all-in.')],info);
   return fin(eq>need?[C(1,`${pc(eq)} de probabilidades contra las manos probables; necesitas ${pc(need)}${icmT} para pagar.`)]:[F(1,`${pc(eq)} de probabilidades: insuficiente, necesitas ${pc(need)}${icmT}.`)],info);}
  if(lvl===0&&v.limpers===0){// personne n'a relancé ni suivi : on ouvre ou on se couche
   if(v.isBB&&toCall===0)return fin(p<=15&&canR?[R(3*v.bb,1,'Todos han hecho limp: sube con una buena mano.')]:[C(1,'Ves el flop gratis.')],info);
   if(!canR&&toCall>0){const eq=eqOf(800);info.eq=eq;return fin(eq>(info.req||0)?[C(1,`Solo quedan ${f1(toCall/v.bb)} BB por pagar: con ${pc(eq)} de probabilidades para ${pc(info.req)} necesario, pagas.`)]:[F(1,`Incluso por ${f1(toCall/v.bb)} BB, ${pc(eq)} de probabilidades no basta (necesitas ${pc(info.req)}).`)],info);}
   if(v.k===0&&toCall>0){const eq=eqOf(800);info.eq=eq;return fin(eq>(info.req||0)?[C(1,`Nadie detrás y solo quedan ${f1(toCall/v.bb)} BB por pagar: con ${pc(eq)} de probabilidades para ${pc(info.req)} necesario, pagas.`)]:[F(1,`${pc(eq)} de probabilidades y necesitas ${pc(info.req)}: te retiras.`)],info);}
   if(eff<=15){let pp=pushPct(eff,v.k);if(v.icm){const big=v.opps.slice().sort((a,b)=>(b.stack+b.bet)-(a.stack+a.bet))[0];const n=icmNeed(v,big);if(n!=null){const cn=Math.min(v.stack+v.bet,big.stack+big.bet)/(2*Math.min(v.stack+v.bet,big.stack+big.bet)+v.pot-v.bet-big.bet);const rp=Math.max(0,n-cn);if(rp>0.01){pp*=Math.max(0.45,1-2.2*rp);info.icmRP=rp;}}}info.push=pp;return fin(p<=pp&&canR?[R(maxTo,1,`Con ${f1(eff)} BB y ${v.k} oponente${v.k>1?'s':''} detrás, se va all-in con el top ${f1(pp)} %: esta mano está dentro.`)]:[F(1,`Con ${f1(eff)} BB y ${v.k} oponente${v.k>1?'s':''} detrás, solo se va all-in con el top ${f1(pp)} %.`)],info);}
   const op=openPct(v.k,v.hu)*(P&&v.k<=3?P.op:1);info.open=op;const size=(eff<=25?2.1:v.k<=2?2.3:2.5)*v.bb;
   if(p<=op){out.push(R(size,1,`Apertura: ${v.pos?'en '+({BTN:'el botón',SB:'la ciega pequeña',BB:'la ciega grande',MP:'posición media',LJ:'el lojack',HJ:'el hijack',CO:'el cutoff'}[v.pos]||v.pos)+', ':''}se sube el top ${f1(op)} % de las manos.`));if(p<=3&&v.k>3)out.push(C(0.08,'Trampa ocasional.'));}
   else out.push(F(1,`Demasiado débil para abrir ${v.pos?'en '+(MPOS_FR[v.pos]||v.pos):''}: solo se abre el top ${f1(op)} %.`));
   return fin(out,info);}
  if(lvl===0){// des joueurs ont complété (limp)
   const op=openPct(v.k+v.limpers);
   if(eff<=15&&p<=pushPct(eff,v.k+v.limpers)*0.8&&canR)return fin([R(maxTo,1,'All-in por encima de los jugadores que han hecho limp.')],info);
   if(p<=op*0.55&&canR)out.push(R((3+v.limpers)*v.bb,1,`Subida de aislamiento: ${v.limpers>1?v.limpers+' jugadores han':'un jugador ha'} entrado solo con limp; castígalo con una buena mano.`));
   else if(p<=op*1.2&&toCall<=v.bb){out.push(C(1,toCall?'Haces limp detrás: mano jugable en un bote multijugador.':'Ves el flop gratis.'));}
   else out.push(F(1,'Mano demasiado débil, incluso para hacer limp.'));return fin(out,info);}
  const rp=raiser?Math.max(4,raiser.pc):20,r=v.cur/v.bb,callers=v.callers;
  if(lvl===1){
   if(eff<=25){const sh=Math.max(4,rp*0.4)/(1+0.3*callers);info.push=sh;if(p<=sh&&canR)return fin([R(maxTo,1,`Resteal: con ${f1(eff)} BB, all-in por encima de la subida con el top ${f1(sh)} %.`)],info);
    const eq=eqOf(700);info.eq=eq;return fin(eq>info.req+0.06+pad&&toCall<0.3*v.stack?[C(1,`Buenas cuotas: ${pc(eq)} de probabilidades para ${pc(info.req)} necesario.`)]:[F(1,'Demasiado débil para pagar o ir all-in con este stack.')],info);}
   const tb=Math.max(2.5,rp*0.16)*(P?P.tb:1);let callP=Math.min(v.isBB?65:45,rp*(v.isBB?1.3:0.6))*(callers?0.7:1)*Math.max(0.5,Math.min(1.2,3/r))*(P?P.cp:1);
   if(pre){const sb=v.sbAmt>0&&!v.isBB;let tb2=Math.max(2.5,rp*(sb?0.22:0.17)),cp2=v.isBB?Math.min(65,rp*(rp<=20?2:1.3)):Math.min(45,rp*0.6);if(sb)cp2*=0.25;cp2*=(callers?0.7:1)*Math.max(0.5,Math.min(1.2,3/r));
    if(p<=tb2&&canR)out.push(R(v.cur*(v.inPos?3:3.8)+callers*v.cur,1,`Mano premium contra una apertura del ${f1(rp)} %: resubida (3-bet) por valor.`));
    else if(canR&&!callers&&(isAxs(cls)||isSC(cls))&&p>tb2&&p<=Math.max(45,cp2*1.3)&&(v.late||sb||v.isBB)){out.push(R(v.cur*(v.inPos?3:3.8),0.5,'3-bet de farol con una mano con potencial (as suited o conectores).'));out.push((p<=cp2?C:F)(0.5,p<=cp2?'Pagas con una mano jugable.':'Si no, te retiras.'));}
    else if(p<=cp2)out.push(C(1,`Pagas: mano dentro del top ${f1(cp2)} % que se defiende${v.isBB?' desde la ciega grande':''} frente a una subida a ${f1(r)} BB.`));
    else out.push(F(1,`Fuera del top ${f1(cp2)} % que se puede defender frente a esta subida.`));return fin(out,info);}
   if(p<=tb&&canR)out.push(R(v.cur*(v.inPos?3:3.6)+callers*v.cur,1,`Mano premium contra una apertura del ${f1(rp)} %: resubida (3-bet) por valor.`));
   else if(p<=callP){if(p>tb&&p<=tb*2.2&&canR&&!callers&&v.late){out.push(R(v.cur*3,P?P.b3:0.2,'3-bet de farol ocasional en posiciones finales.'));out.push(C(P?1-P.b3:0.8,`Pagas: mano dentro del top ${f1(callP)} % que se defiende frente a esta subida.`));}
    else out.push(C(1,`Pagas: mano dentro del top ${f1(callP)} % que se defiende${v.isBB?' desde la ciega grande':''} frente a una subida a ${f1(r)} BB.`));}
   else out.push(F(1,`Fuera del top ${f1(callP)} % que se puede defender frente a esta subida${callers?' (ya pagada por '+callers+' jugador'+(callers>1?'es':'')+')':''}.`));
   return fin(out,info);}
  // lvl 2 : face à une sur-relance
  if(pre&&lvl===2){const cont=Math.max(9,0.45*openPct(v.k+1,v.hu));
   if(p<=2.3&&canR)out.push(R(eff<45?maxTo:v.cur*2.3,1,'Contra un 3-bet, vuelves a subir (4-bet) con las mejores manos.'));
   else if(isAxs(cls)&&canR&&eff>=45){out.push(R(v.cur*2.3,0.35,'4-bet de farol con un as suited: bloquea las mejores manos del rival.'));out.push(F(0.65,'Si no, te retiras.'));}
   else if(p<=cont&&toCall<0.3*v.stack&&(v.ip||p<=cont*0.6))out.push(C(1,'Pagas el 3-bet con una mano jugable.'));
   else out.push(F(1,'La mano no es lo bastante fuerte contra una resubida.'));return fin(out,info);}
  if(p<=3.5&&canR)out.push(R(eff<45?maxTo:v.cur*2.3,1,'Contra un 3-bet, vuelves a subir con las mejores manos.'));
  else if(p<=9&&toCall<0.25*v.stack)out.push(C(1,'Pagas el 3-bet con una buena mano.'));
  else out.push(F(1,'La mano no es lo bastante fuerte contra una resubida.'));
  return fin(out,info);}
 // ---- après le flop ----
 if(!v.simple)return postV2(v,{R,F,C,info,T,toCall,canR,maxTo,needOf,shover,out});
 const eq=eqOf(n>3?450:650);info.eq=eq;const d=draws(v.hole,v.board);info.dr=d;const rel=eq*n;
 const fr=v.stats?v.stats.foldRate:0.45,boost=n===2?Math.max(-0.12,Math.min(0.2,(fr-0.45)*0.7)):0;
 const bet=(f,p,why)=>R(v.cur+f*(T+toCall),p,why);
 if(toCall===0){
  if(eq>0.8||rel>=1.8){out.push(bet(v.st===3?0.85:0.7,0.8,`Mano muy fuerte (${pc(eq)} contra ${n} jugadores): apuesta grande por valor.`));out.push(C(0.2,'Trampa: dejas apostar.'));}
  else if(rel>=1.35){out.push(bet(0.55,0.8,`Mano fuerte (${pc(eq)}; la parte equitativa es ${pc(1/n)}): apuesta de valor.`));out.push(C(0.2,'Control del bote.'));}
  else if(rel>=1.08&&n===2){out.push(bet(0.4,0.5,'Pequeña apuesta de protección.'));out.push(C(0.5,'Mano media: controlas el bote.'));}
  else if(d.outs>=8&&v.st<3&&n<=3){out.push(bet(0.6,0.55+boost/2,`Semifarol: ${drawText(d)} (${d.outs} outs).`));out.push(C(0.45-boost/2,'Te llevas la carta gratis.'));}
  else if(v.pfAggr&&v.st===1&&v.firstBet&&n<=3){const p0=n===2?Math.max(0.25,Math.min(0.8,0.55+boost)):0.3;out.push(bet(0.33,p0,`Apuesta de continuación: fuiste el que subió antes del flop${n>2?', pero con '+n+' jugadores se apuesta con menos frecuencia':''}.`));out.push(C(1-p0,'Sin apuesta de continuación en esta mesa.'));}
  else if(n===2){const p0=Math.max(0.05,Math.min(0.4,(v.st===3?0.2:0.14)+boost));out.push(bet(0.66,p0,'Farol ocasional en heads-up.'));out.push(C(1-p0,'Mano débil: pasas.'));}
  else out.push(C(1,`Mano débil con ${n} jugadores: pasas.`));
  return fin(out,info);}
 const need=v.opps.some(o=>o.allin)||toCall>=v.stack?needOf(shover()):info.req,implied=d.outs>=8&&v.st<3&&!v.opps.every(o=>o.allin)?0.05:0;
 if((eq>0.78||rel>=1.9)&&canR){out.push(R(v.cur*2.8+T*0.3,0.65,`Mano muy fuerte (${pc(eq)}): subes por valor.`));out.push(C(0.35,'Pagas para mantener sus faroles.'));}
 else if(eq+implied>need){out.push(C(1,`Pagas: ${pc(eq)} de probabilidades${implied?' (+ proyecto)':''} para ${pc(need)} necesario.`));}
 else out.push(F(1,`No tienes suficientes probabilidades: ${pc(eq)} para ${pc(need)} necesario.`));
 return fin(out,info);}

// ---------- moteur de table ----------
const mAlive=()=>MT.seats.map((x,i)=>i).filter(i=>!MT.seats[i].out);
function mNext(i,f){const N=MT.N;for(let k=1;k<=N;k++){const j=(i+k)%N;if(f(j))return j;}return -1;}
function mShuffle(){const d=[...Array(52).keys()];for(let i=51;i>0;i--){const j=rint(i+1);[d[i],d[j]]=[d[j],d[i]];}return d;}
function mPositions(s){const al=s.dealt,n=al.length,pos={};const order=[];let i=s.btn;for(let k=0;k<n;k++){order.push(i);i=mNext(i,j=>al.includes(j));}
 if(n===2){pos[order[0]]='BTN';pos[order[1]]='BB';return pos;}
 const mid=['UTG+1','UTG+2','MP','LJ','HJ','CO'],m=n-3,names=['BTN','SB','BB'].concat(m>=1?['UTG'].concat(mid.slice(6-(m-1))):[]);order.forEach((x,k)=>pos[x]=names[k]);return pos;}
// niveau de blindes d'une partie : il monte toutes les T.speed mains, ou toutes les T.lvM minutes ; liste de niveaux de la structure (T.lvs) ou liste par défaut
function mLvN(T,h){if(T.cash)return 0;const L=T.lvs||MLV;let i=T.lvM>0&&T.t0?Math.floor((Date.now()-T.t0)/(T.lvM*60000)):Math.floor(h/(T.speed||me.speed));return Math.min(L.length-1,Math.max(0,i));}
function mLvB(T,lv){if(T.lvs){const x=T.lvs[Math.min(lv,T.lvs.length-1)];return{sb:x[0],bb:x[1],ante:x[2]||0};}const b=MLV[lv];return{sb:b[0],bb:b[1],ante:lv>=3?Math.max(1,Math.round(b[1]/10)):0};}
function mStart(fk){needNick();if(link){link.close();link=null;}G=null;bot=null;solo=true;history.replaceState(null,'',location.pathname+location.search);
 Object.assign(sess,{dec:0,good:0,hands:0,list:[]});const f=MF[fk],N=f.n,cash=me.mode==='c'&&fk!=='x3';
 const bl=cash?me.bl:MLV[0],st=cash?bl[1]*100:(fk==='x3'?500:me.stack);
 const gid=Date.now().toString(36);if(cash&&!bkSit(gid,bl))return;const buyin=!cash&&BK_BUYS.includes(me.buyin)?me.buyin:0;if(buyin&&!bkBuyIn(gid,buyin))return;
 const ids=FACES.ids.filter(x=>x!==me.av);for(let i=ids.length-1;i>0;i--){const j=rint(i+1);[ids[i],ids[j]]=[ids[j],ids[i]];}
 const sks=mSkills(N-1);
 const seats=[{name:me.nick||'Jugador',av:me.av,bot:false,stack:st,buy:1,out:false}];for(let i=1;i<N;i++)seats.push({name:FACES.name(ids[i-1]),av:ids[i-1],bot:true,sk:sks[i-1],stack:st,buy:1,out:false});
 MT={gid,bank:cash,eur:cash,buyin,fk,f,N,cash,speed:fk==='x3'?6:(cash?undefined:(+me.speed||10)),seats,btn:rint(N),h:0,start:st,bl,hist:[],over:null,s:null};mResKey='';
 $('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=false;$('o-voxl').hidden=false;$('chat').hidden=true;$('emos').hidden=true;syncOpts();applyLook();mNewHand();}
// niveaux des robots : un seul niveau, ou un mélange (au moins un de chaque à partir de 3 robots)
function mSkills(k){const m=me.skill||'exp';if(m!=='mix')return Array(k).fill(m);
 const base=['deb','reg','exp'],a=[];for(let i=0;i<k;i++)a.push(i<3&&k>=3?base[i]:base[rint(3)]);for(let i=a.length-1;i>0;i--){const j=rint(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function mNovCtx(v){return{hole:v.hole,board:v.board,st:v.st,toCall:v.toCall,T:v.pot,stack:v.stack,maxTo:v.bet+v.stack,minTo:v.minTo,canR:v.stack>v.toCall&&v.opps.some(o=>!o.allin),bb:v.bb,cur:v.cur,n:v.n,
 eqR:it=>eqMulti(v.hole,v.board,v.opps.map(()=>UNIW),it)};}
// ---- sauvegarde de la partie (reprise après un rechargement de la page) ----
let mSaveT=null;
function mSave(){if(!MT||MT.club)return;clearTimeout(mSaveT);mSaveT=setTimeout(()=>{if(!MT)return;try{
 localStorage.setItem('hu-mt',JSON.stringify({at:Date.now(),T:MT,sess:{dec:sess.dec,good:sess.good,hands:sess.hands,list:sess.list}},(k,v)=>v instanceof Set?{__set:[...v]}:k==='f'&&v&&v.paid?undefined:v));}catch(e){}},150);}
function mSaved(){try{const o=JSON.parse(localStorage.getItem('hu-mt'),(k,v)=>v&&v.__set?new Set(v.__set):v);if(!o||!o.T||!MF[o.T.fk]||o.T.over||Date.now()-o.at>24*3600e3)return null;o.T.f=MF[o.T.fk];return o;}catch(e){return null;}}
function mForget(){clearTimeout(mSaveT);try{localStorage.removeItem('hu-mt');}catch(e){}}
function mResume(o){if(!o)return false;needNick();if(link){link.close();link=null;}G=null;bot=null;solo=true;
 MT=o.T;Object.assign(sess,{list:[]},o.sess||{});mResKey='';mCoachKey='';mLastKey='';const T=MT,s=T.s;
 $('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=false;$('o-voxl').hidden=false;$('chat').hidden=true;$('emos').hidden=true;syncOpts();applyLook();
 if(!s){mNewHand();return true;}
 sndSt=null;
 if(s.phase==='bet'){if(s.runout||s.toAct<0){mRender();mBotT=setTimeout(()=>{if(MT===T)mEndStreet();},900);}else mStep();}
 else mRender();
 return true;}
// montant en jetons, ou en grosses blindes si le joueur l'a choisi dans les options
// réserve de temps (club) : 60 s par joueur pour toute la partie, utilisée quand le chrono normal est écoulé
const MTB=60;
// seuil affiché par le coach (le même dans la ligne, le panneau et les explications)
const coachThr=i=>{const b=i.need!=null?i.need:i.req;return i.adj!=null&&i.adj>b+0.02?i.adj:b;};
// cote du pot : ce qu'on doit payer comparé à ce qu'il y a à gagner
function mOdds(L,s){let el=$('podds');if(!el){el=document.createElement('div');el.id='podds';el.className='podds';$('acts').appendChild(el);}
 if(!me.potOdds||!L||!(L.toCall>0)||!s){el.hidden=true;return;}const P=mPot(s),c=Math.min(L.toCall,MT.seats[0].stack),r=P/c,need=Math.round(100*c/(P+c));
 el.hidden=false;el.innerHTML=`📐 ${L3('Cote du pot','Pot odds','Pot odds')} <b>${(Math.round(r*10)/10).toLocaleString(typeof APP_LANG!=='undefined'&&APP_LANG==='en'?'en-GB':'es-ES')} ${L3('contre','to','a')} 1</b> · ${L3('payer','call','pagar')} ${mAmt(c,s.bb)} ${L3('pour gagner','to win','para ganar')} ${mAmt(P,s.bb)} · ${L3('il vous faut','you need','necesitas')} <b>${need} %</b> ${L3('de chances','equity','de probabilidad')}`;}
const mAmt=(v,bb)=>me.inBB&&bb?(Math.round(v/bb*10)/10).toLocaleString('es-ES')+' BB':fmt(v);
function mStop(){{const rb=$('rbuy');if(rb)rb.hidden=true;}if(MT&&MT.bank)try{bkLeave(MT);}catch(e){}mForget();clearTimeout(mBotT);clearTimeout(mNextT);MT=null;$('game').classList.remove('multi','elim');$('emos').hidden=false;$('mseats').innerHTML='';}
function mNewHand(){if(!MT||MT.over||MT.view)return;const T=MT;if(T.s&&T.s.phase==='bet')return;clearTimeout(mNextT);
 if(T.club&&T.club.host){if(T.mtt){if(!mtHand(T)){mRender();return;}}else{clKickApply(T);if(T.over){mRender();return;}clSeatNew(T);}}
 if(T.club&&T.club.host&&clPrep(T)){T.wantNext=true;mRender();return;}T.wantNext=false;
 if(T.bank&&!T.club){const x0=T.seats[0];if(!x0.out&&x0.stack<T.bl[1]){mRender();bkRbShow(T);return;}}if(T.bank&&!T.club&&!bkHand(T)){setTimeout(()=>{alert(L3('Votre bankroll ne suffit plus pour vous recaver à cette table. Vous quittez la table : choisissez une table moins chère, ou revenez récupérer vos euros gratuits du jour.','Your bankroll is no longer enough to rebuy at this table. You leave the table: pick a cheaper table, or come back for your free daily money.','Tu bankroll ya no alcanza para recomprar en esta mesa. Dejas la mesa: elige una mesa más barata, o vuelve a recoger tu dinero gratis del día.'));const q=$('quit');q.dataset.ok='1';q.click();delete q.dataset.ok;},400);return;}
 if(T.cash)for(const x of T.seats){const full=T.bl[1]*(T.cave||100);if(!x.out&&x.stack<T.bl[1]){if(T.club&&T.pre&&!x.bot){if(x.rbReq){x.stack=full;x.buy++;delete x.rbReq;delete x.sit0;(T.hist=T.hist||[]).unshift(`${x.name} se recave.`);}else x.sit0=true;}else{x.stack=full;x.buy++;}}else if(x.top&&!x.out&&x.stack<full){const add=full-x.stack;x.stack=full;x.buy=Math.round((x.buy+add/full)*1000)/1000;(T.hist=T.hist||[]).unshift(`${x.name} recarga hasta ${T.cave||100} BB (+${fmt(add)}).`);}delete x.top;}
 const al=mAlive().filter(i=>!(T.cash&&T.club&&(T.seats[i].away&&T.seats[i].rem||T.seats[i].sit0)));if(al.length<2){if(T.club&&T.club.host&&T.seats.some(x=>x.sit0)){try{clubPush();}catch(e){}setTimeout(()=>{if(MT===T)mRender();},0);}return;}T.h++;sess.hands++;if(T.club&&T.h%10===0)for(const x of T.seats)if(x.tb!=null)x.tb=Math.min(MTB,x.tb+20);// la réserve de temps se recharge
 const mtc=T.mtt?mtClock(T.mtt,Date.now()):null,mtl=mtc?mtLvl(T.mtt.st,mtc.lv):null;
 const lv=mtc?mtc.lv:mLvN(T,T.h-1),lb=mtl||T.cash?null:mLvB(T,lv),bl=mtl?[mtl.sb,mtl.bb]:T.cash?T.bl:[lb.sb,lb.bb],sb=bl[0],bb=bl[1],bbaX=lb&&T.anteT==='bb'?lb.ante:0,ante=mtl?(T.mtt.st.ante==='classic'?mtl.ante:0):lb&&T.anteT!=='bb'&&T.anteT!=='none'?lb.ante:0;
 T.btn=mNext(T.btn,j=>!T.seats[j].out);const N=T.N;
 const s={h:T.h,lv,sb,bb,ante,btn:T.btn,street:0,board:[],deck:mShuffle(),bet:Array(N).fill(0),contrib:Array(N).fill(0),folded:Array(N).fill(true),allin:Array(N).fill(false),hole:Array(N).fill(null),
  startStack:T.seats.map(x=>x.stack),dealt:al.slice(),log:[],n:0,phase:'bet',res:null,lastRaise:bb,cur:0,need:new Set()};
 // tables entre amis : poker mental (le créateur de la table ne connaît pas les cartes des joueurs)
 const mpP=T.club&&T.club.host&&typeof clMpPlan==='function'?clMpPlan(T,s,al):null;if(mpP){s.mp=1;s.deck=null;}
 for(const i of al){s.folded[i]=false;if(!s.mp)s.hole[i]=[s.deck.pop(),s.deck.pop()];}
 const pay=(i,x)=>{x=Math.min(x,T.seats[i].stack);T.seats[i].stack-=x;s.bet[i]+=x;s.contrib[i]+=x;if(T.seats[i].stack===0)s.allin[i]=true;};
 if(ante)for(const i of al){const x=Math.min(ante,T.seats[i].stack);T.seats[i].stack-=x;s.contrib[i]+=x;if(T.seats[i].stack===0)s.allin[i]=true;}
 const sbS=al.length===2?T.btn:mNext(T.btn,j=>al.includes(j)),bbS=mNext(sbS,j=>al.includes(j));s.sbS=sbS;s.bbS=bbS;
 pay(sbS,sb);pay(bbS,bb);
 {const ba=mtl&&T.mtt.st.ante==='bb'?mtl.ante:bbaX;if(ba>0){const x=Math.min(ba,T.seats[bbS].stack);T.seats[bbS].stack-=x;s.contrib[bbS]+=x;s.ante=x;s.bbA=1;if(T.seats[bbS].stack===0)s.allin[bbS]=true;}}s.cur=bb;s.pos=mPositions(s);
 for(const i of al)if(!s.allin[i])s.need.add(i);
 s.toAct=mNext(bbS,j=>s.need.has(j));s.turnAt=Date.now();T.s=s;mResKey='';
 const go=()=>{if(s.need.size===0||(s.need.size===1&&s.bet[[...s.need][0]]>=s.cur))mEndStreet();else mStep();};
 if(s.mp){const ta=s.toAct;s.toAct=-1;s.mpw='deal';mRender();clMpDeal(T,s,mpP,()=>{s.mpw=null;s.toAct=ta;s.turnAt=Date.now();mResKey='';go();});return;}
 go();}
const mPot=s=>s.contrib.reduce((a,b)=>a+b,0);
function mLegalFor(i){const T=MT,s=T&&T.s;if(!s||!s.bet||!T.seats[i])return{toCall:0,canCheck:false,canRaise:false,min:0,max:0,T:0};const st=T.seats[i].stack,toCall=Math.min(Math.max(0,s.cur-s.bet[i]),st),max=s.bet[i]+st;
 const others=s.dealt.filter(j=>j!==i&&!s.folded[j]&&!s.allin[j]);
 return{toCall,canCheck:toCall===0,canRaise:st>toCall&&others.length>0,min:Math.min(max,s.cur+Math.max(s.lastRaise,s.bb)),max,T:mPot(s)};}
function mAct(i,a,to){const T=MT;if(!T)return;const s=T.s;if(!s||s.phase!=='bet'||s.toAct!==i)return;const L=mLegalFor(i),x=T.seats[i];
 if(T.club&&!x.bot&&s.turnAt&&x.tb!=null){const over=(Date.now()-s.turnAt)/1000-((T.rules&&T.rules.tm)||60);if(over>0)x.tb=Math.max(0,Math.round(x.tb-over));}// réserve de temps entamée
 if(a==='k'&&L.toCall>0)a='c';if(a==='c'&&L.toCall===0)a='k';if(a==='r'&&!L.canRaise)a=L.toCall?'c':'k';
 const lvl=s.log.filter(e=>e.st===s.street&&e.a==='r').length,lim=s.street===0&&lvl===0?s.log.filter(e=>e.st===0&&e.a==='c').length:0;
 const opps=s.dealt.filter(j=>j!==i&&!s.folded[j]).map(j=>T.seats[j].stack+s.bet[j]);const S=Math.min(x.stack+s.bet[i],Math.max(0,...opps))/s.bb;
 const e={p:i,st:s.street,a,lvl,k:Math.max(0,s.need.size-1),S,lim,bb:i===s.bbS,cur0:s.cur,pot0:mPot(s),hu:s.dealt.length===2};
 if(a==='f'){s.folded[i]=true;}
 else if(a==='c'){const pay=Math.min(L.toCall,x.stack);x.stack-=pay;s.bet[i]+=pay;s.contrib[i]+=pay;e.x=s.bet[i];}
 else if(a==='r'){to=Math.max(L.min,Math.min(L.max,Math.round(to||L.min)));const pay=to-s.bet[i];x.stack-=pay;s.bet[i]+=pay;s.contrib[i]+=pay;const size=to-s.cur;e.bet=s.cur===0;
  if(size>=s.lastRaise){s.lastRaise=size;s.need=new Set(s.dealt.filter(j=>j!==i&&!s.folded[j]&&!s.allin[j]));}else{for(const j of s.dealt)if(j!==i&&!s.folded[j]&&!s.allin[j]&&s.bet[j]<to)s.need.add(j);}
  s.cur=to;e.x=to;}
 if(x.stack===0&&a!=='f'){s.allin[i]=true;e.allin=true;}
 s.need.delete(i);s.log.push(e);s.n++;
 if(s.street>0){const q=x.ps||(x.ps={f:0,ff:0,a:0,ag:0});if(L.toCall>0){q.f++;if(a==='f')q.ff++;}if(a!=='f'){q.a++;if(a==='r')q.ag++;}}
 if(i===0&&s.street>=0){if(true){if(L.toCall>0&&e.st>0){mStats.faced++;if(a==='f')mStats.folds++;}if(a==='r'||a==='c'){mStats.pa++;if(a==='r')mStats.ag++;}}}
 const live=s.dealt.filter(j=>!s.folded[j]);if(live.length===1){mFinish();return;}
 const canAct=live.filter(j=>!s.allin[j]);
 if(s.need.size===0||(canAct.length===1&&s.need.size<=1&&s.bet[canAct[0]]>=s.cur)){mEndStreet();return;}
 s.toAct=mNext(i,j=>s.need.has(j));s.turnAt=Date.now();mStep();}
function mEndStreet(){const T=MT,s=T.s;s.bet.fill(0);s.cur=0;s.lastRaise=s.bb;s.toAct=-1;
 const live=s.dealt.filter(j=>!s.folded[j]),canAct=live.filter(j=>!s.allin[j]);
 if(s.street===3){mShowdown();return;}
 if(!s.runout&&canAct.length<2&&live.length>=2){s.runout=true;const nx=()=>{mBotT=setTimeout(()=>{if(MT===T&&T.s===s)mEndStreet();},1300);};
  if(s.mp){const need=live.filter(j=>!s.hole[j]);if(need.length){s.mpw='sd';mRender();clMpShow(T,s,need,()=>{if(MT!==T||T.s!==s)return;s.mpw=null;mResKey='';mRender();nx();});return;}}
  mRender();nx();return;}// tapis et suivi : on retourne les cartes tout de suite
 s.street++;
 if(s.mp){const st=s.street;s.mpw='b'+st;mRender();clMpBoard(T,s,st,c=>{s.mpw=null;s.board.push(...c);mStreetGo(T,s,canAct);});return;}
 if(s.street===1)s.board.push(s.deck.pop(),s.deck.pop(),s.deck.pop());else s.board.push(s.deck.pop());
 mStreetGo(T,s,canAct);}
function mStreetGo(T,s,canAct){
 if(canAct.length<2){s.runout=true;mRender();mBotT=setTimeout(()=>{if(MT===T)mEndStreet();},1100);return;}
 s.need=new Set(canAct);s.toAct=mNext(s.btn,j=>s.need.has(j));s.turnAt=Date.now();mStep();}
function mShowdown(){const T=MT,s=T.s,live0=s.dealt.filter(j=>!s.folded[j]);
 if(s.mp&&!s.mpsd){const need=live0.filter(j=>!s.hole[j]);if(need.length){s.mpw='sd';mRender();clMpShow(T,s,need,()=>{s.mpsd=1;s.mpw=null;if(MT===T&&T.s===s)mShowdown();});return;}}
 // qui n'a pas dévoilé ses cartes (poker mental, joueur parti) perd ses droits sur le pot
 const live=live0.filter(j=>s.hole[j]);if(!live.length){clVoidHand(T,"Mano anulada: ningún jugador ha mostrado sus cartas. Se devuelven las apuestas.");return;}const sc={};for(const j of live0)sc[j]=s.hole[j]?evalHand(s.hole[j].concat(s.board)):-1;
 const lv=[...new Set(s.contrib.filter(x=>x>0))].sort((a,b)=>a-b);let prev=0;const pots=[];
 for(const l of lv){let amt=0;for(let j=0;j<T.N;j++)amt+=Math.max(0,Math.min(s.contrib[j],l)-prev);const el=live.filter(j=>s.contrib[j]>=l);prev=l;if(!amt)continue;
  if(!el.length){if(pots.length)pots[pots.length-1].amt+=amt;continue;}
  const last=pots[pots.length-1];if(last&&last.el.join()===el.join())last.amt+=amt;else pots.push({amt,el});}
 for(const p of pots){const best=Math.max(...p.el.map(j=>sc[j]));p.win=p.el.filter(j=>sc[j]===best);p.solo=p.el.length===1;
  const share=Math.floor(p.amt/p.win.length);let rest=p.amt-share*p.win.length;const ord=[];let i=s.btn;for(let k=0;k<T.N;k++){i=(i+1)%T.N;if(p.win.includes(i))ord.push(i);}
  for(const j of ord){T.seats[j].stack+=share+(rest>0?1:0);if(rest>0)rest--;}}
 s.res={sd:true,pots,sc,shown:live,T:mPot(s)};mDone();}
function mFinish(){const T=MT,s=T.s,w=s.dealt.find(j=>!s.folded[j]);const amt=mPot(s);T.seats[w].stack+=amt;s.res={sd:false,pots:[{amt,el:[w],win:[w]}],T:amt,w};mDone();}
function mDone(){const T=MT,s=T.s;s.phase='done';s.toAct=-1;clearTimeout(mBotT);
 if(!T.seats[0].bot&&(solo||T.club)){try{const r=recHand(T,s,sess.list);if(r)s.rid=r.id;}catch(e){}}
 try{funStats(T,s);}catch(e){}
 const r=s.res,main=r.pots.filter(p=>!p.solo)[0]||r.pots[0],nm=j=>j===0&&!T.club?'Tú':T.seats[j].name;
 s.elim=[];if(!T.cash){const busted=s.dealt.filter(j=>T.seats[j].stack===0).sort((a,b)=>s.startStack[b]-s.startStack[a]);const before=mAlive().length;
  const bz=busted.filter(j=>!clRbOffer(T,j,s.lv));
  bz.forEach((j,k)=>{T.seats[j].out=true;T.seats[j].place=before-bz.length+1+k;s.elim.push(j);});
  const al=mAlive();if(T.mtt){}else if(T.club){if(al.length===1&&!T.seats.some(x=>x.offer))T.over={place:T.seats[0].place||1,win:!T.seats[0].out,lost:!!T.seats[0].out};}else if(T.seats[0].out)T.over={place:T.seats[0].place,lost:true};else if(al.length===1)T.over={place:1,win:true};if(T.over&&T.buyin)bkPrize(T);}
 const desc=r.sd?main.win.map(j=>describe(r.sc[j],best5(s.hole[j].concat(s.board)).five)).join(' / '):'';
 T.hist.unshift(`Mano ${s.h} — ${main.win.map(nm).join(' y ')} ${main.win.length>1?'se reparten':main.win[0]===0&&nm(0)==='Tú'?'ganas':'gana'} ${fmt(r.T)}${r.sd?' con '+desc:' (todos se retiran)'}${s.elim.length?' · eliminado'+(s.elim.length>1?'s':'')+': '+s.elim.map(j=>T.seats[j].name+' ('+T.seats[j].place+'.º)').join(', '):''}`);
 if(T.mtt&&T.club&&T.club.host)mtReport();
 if(!T.club&&T.over&&!T.recCtx){const pl=T.over.place||1,ctx={fmt:T.fk,mode:'t',skill:me.skill||'exp',place:pl,N:T.N,win:!!T.over.win,itm:pl<=T.f.paid.length,hands:s.h};try{ctx._R=progRecord(ctx,sess.list);repsSave(ctx,ctx._R);}catch(e){}T.recCtx=ctx;try{mSave();}catch(e){}}
 mRender();}
function mContinue(){if(!MT)return;if(MT.over){mRender();return;}mNewHand();}
// vue d'un siège pour le cerveau (robot ou coach)
function mView(i){const T=MT,s=T.s,L=mLegalFor(i),boards={1:s.board.slice(0,3),2:s.board.slice(0,4),3:s.board.slice(0,5)};
 const known=s.hole[i].concat(s.board),live=s.dealt.filter(j=>j!==i&&!s.folded[j]);
 const opps=live.map(j=>{const r=rangeM(s.log,j,boards,known);if(T.seats[j].sk==='deb'&&i!==0){const kn=new Set(known);for(let q=0;q<1326;q++){const c=ALLC[q];if(!kn.has(c[0])&&!kn.has(c[1]))r.w[q]=0.6*r.w[q]+0.15;}}const q=T.seats[j].ps;return{seat:j,hm:!T.seats[j].bot,fr:q&&q.f>=8?q.ff/q.f:null,agr:q&&q.a>=10?q.ag/q.a:null,w:r.w,pc:r.pc,allin:s.allin[j],bet:s.bet[j],stack:T.seats[j].stack,con:s.contrib[j]};});
 const pre=s.log.filter(e=>e.st===0),lvl=s.log.filter(e=>e.st===s.street&&e.a==='r').length,rs=s.log.filter(e=>e.st===0&&e.a==='r'),lastR=rs.slice(-1)[0];
 const raiser=lastR?opps.find(o=>o.seat===lastR.p):null;const callers=lastR?s.log.filter(e=>e.st===0&&e.a==='c'&&s.log.indexOf(e)>s.log.indexOf(lastR)).length:0;
 const eff=Math.min(T.seats[i].stack+s.bet[i],Math.max(0,...live.map(j=>T.seats[j].stack+s.bet[j])))/s.bb;
 const al=mAlive().length,paid=T.f.paid.length;
 const after=[];let j=i;for(let k=0;k<T.N;k++){j=(j+1)%T.N;if(j===s.btn)break;}
 const posOrder=s.dealt.indexOf(i),late=['BTN','CO','HJ'].includes(s.pos[i]);const pord=j=>(j-s.btn-1+2*T.N)%T.N,ip=live.every(j=>pord(j)<pord(i));
 return{hole:s.hole[i],board:s.board.slice(),st:s.street,stack:T.seats[i].stack,bet:s.bet[i],cur:s.cur,toCall:L.toCall,pot:mPot(s),bb:s.bb,minTo:L.min,lastRaise:s.lastRaise,
  log:s.log,k:Math.max(0,s.need.size-1),lvl,limpers:s.street===0&&lvl===0?pre.filter(e=>e.a==='c'&&e.p!==i).length:0,raiser,callers,opps,n:live.length+1,eff,
  hu:s.dealt.length===2,isBB:i===s.bbS,sbAmt:i===s.sbS?s.sb:0,pos:s.pos[i],late,inPos:late,ip,simple:false,heroSeat:0,pfAggr:lastR&&lastR.p===i,firstBet:lvl===0,
  bubble:!T.cash&&al>paid&&al<=paid+1,seat:i,con:s.contrib[i],icm:!T.cash&&paid>1&&al>1&&!(T.club&&typeof clRbOpen==='function'&&T.rules&&T.rules.rb!==0&&clRbOpen(T,mLvN(T,T.h)))?(()=>{const A=mAlive();return{seats:A,tot:A.map(j=>T.seats[j].stack+s.contrib[j]),con:A.map(j=>s.contrib[j]),pay:T.f.paid.map(x=>x/100)};})():null,stats:i===0||(T.seats[i].sk!=='exp'&&T.seats[i].sk!=='pro')?null:{foldRate:mStats.faced>=6?mStats.folds/mStats.faced:0.45}};}
function mStep(){mRender();const T=MT,s=T&&T.s;if(!s||s.phase!=='bet'||s.toAct<0)return;clearTimeout(mBotT);/* ne pas annuler le déroulé d'un tapis */const i=s.toAct;if(!T.seats[i].bot){if(T.club&&(T.seats[i].rem||(i===0&&T.club.host))){const x=T.seats[i];if(x.tb==null)x.tb=MTB;mBotT=setTimeout(()=>{if(MT===T&&T.s===s&&s.toAct===i&&s.phase==='bet'){const L=mLegalFor(i);mAct(i,L.toCall?'f':'k');}},x.away?800:(((T.rules&&T.rules.tm)||60)+x.tb)*1000+1500);}return;}
 const fast=s.folded[0]||T.seats[0].out;mBotT=setTimeout(()=>{if(MT!==T||T.s!==s||s.toAct!==i||s.phase!=='bet')return;
  let o;try{const v=mView(i);v.simple=T.seats[i].sk==='reg'||T.seats[i].sk==='old';v.pro=T.seats[i].sk==='pro';o=skillPick(T.seats[i].sk||'exp',()=>policyM(v),()=>novicePol(mNovCtx(v)));}catch(e){window.__merr=(window.__merr||0)+1;window.__merrMsg=e.message+' '+(e.stack||'').split('\n')[1];o={a:'k'};}mAct(i,o.a,o.to);},window.__mfast?1:fast?260+Math.random()*200:650+Math.random()*750);}
// ---------- côté joueur ----------
const mMyTurn=()=>!!MT&&MT.s&&MT.s.phase==='bet'&&MT.s.toAct===0;
let mCoachPol=null;
function mHuman(a,to){if(!mMyTurn())return;const s=MT.s,Lh=mLegalFor(0);
 if((me.coach||MT.club)&&mCoachPol&&mCoachKey===s.h+'-'+s.n){const vd=verdict(mCoachPol,a,to);vd.st=s.street;coachVd=vd;sess.dec++;if(vd.lvl==='ok')sess.good++;else if(vd.lvl==='mid')sess.good+=0.5;sess.list.push({gid:MT.gid,h:s.h,st:s.street,a,x:to,vd,help:!!hintOn,hole:s.hole[0].slice(),board:s.board.slice(),ai:a==='c'&&(Lh.toCall>=MT.seats[0].stack||s.dealt.some(j=>j&&s.allin[j]&&!s.folded[j])),w:decW(a,to,Lh.toCall,MT.seats[0].stack)});}
 if(MT.view){clubSendAct(a,to);MT.s.toAct=-2;mRender();return;}mAct(0,a,to);}
function mCoachCompute(){if(!(me.coach||(MT&&MT.club))||!mMyTurn())return;const s=MT.s,key=s.h+'-'+s.n;if(key===mCoachKey)return;mCoachKey=key;mCoachPol=null;hintOn=false;
 setTimeout(()=>{if(mCoachKey!==key||!mMyTurn())return;try{mCoachPol=policyM(mView(0));}catch(e){mCoachPol=null;}mRenderCoach();},20);}
const MANG=N=>{const g=Math.max(360/N,50),sp=N>2?(360-2*g)/(N-2):0;return[...Array(N)].map((_,j)=>(j===0?90:90+g+(j-1)*sp)*Math.PI/180);};
function mSeatXY(j,N,f){const a=MANG(N)[j],port=matchMedia('(orientation:portrait) and (max-width:760px)').matches,tiny=matchMedia('(orientation:landscape) and (max-height:380px)').matches;const rx=(port?41:tiny?39:45)*f,ry=(port?44:tiny?40:42)*f;const y=50+ry*Math.sin(a);return[50+rx*Math.cos(a),port&&f===1?Math.max(y,13):y];}
function mRender(){const T=MT;if(!T||!$('game').classList.contains('on'))return;if(T.pre)try{bkClubTick(T);}catch(e){}try{bkRbCheck(T);}catch(e){}{const mm=$('memos');if(mm&&mm.hidden){mm.hidden=false;memoInit();}}const s=T.s;if(!s)return;mSave();applyLook();const N=T.N,nm=j=>T.seats[j].name;if(T.club&&T.club.host)clubPush();
 const al=mAlive().length;
 const lv=T.cash?`<span>Ciegas <b>${T.eur?eurBl([s.sb,s.bb]):s.sb+'/'+s.bb}</b></span><span>Mano <b>${s.h}</b> · cash</span><span>Resultado <b>${(()=>{const d=T.seats[0].stack+(s.phase==='done'?0:s.contrib[0])-T.seats[0].buy*T.bl[1]*(T.cave||100);return(d>=0?'+':'')+fmt(d)+' ('+(d>=0?'+':'')+f1(d/T.bl[1])+' BB)';})()}</b></span>`
  :`<span>${L3('Blindes','Blinds','Ciegas')} <b>${fmt(s.sb)}/${fmt(s.bb)}</b>${s.ante?' · ante '+fmt(s.ante)+(s.bbA?' (BB)':''):''}</span><span>${L3('Main','Hand','Mano')} <b>${s.h}</b>${T.club?'':' · '+T.f.name}</span>${T.mtt||T.cash?'':`<span>${(()=>{const L=T.lvs||MLV;if(mLvN(T,s.h-1)>=L.length-1)return L3('Dernier niveau','Last level','Último nivel');if(T.lvM>0&&T.t0){const r=Math.max(0,T.lvM*60000-((Date.now()-T.t0)%(T.lvM*60000))),m=Math.ceil(r/60000);return L3('Hausse dans ','Blinds up in ','Suben en ')+m+' min';}const n=(T.speed||me.speed)-((s.h-1)%(T.speed||me.speed));return L3('Hausse dans ','Blinds up in ','Suben en ')+n+' '+(n>1?L3('mains','hands','manos'):L3('main','hand','mano'));})()}</span>`}<span class="lx">${L3('Joueurs','Players','Jugadores')} <b>${al}/${N}</b></span><span class="lx">${L3('Payés','Paid','Pagados')}${L3(' : ',': ',': ')}${T.f.paid.map((p,k)=>mtOrd(k+1)+' '+p+L3(' %','%',' %')).join(', ')}</span>`;
 $('info').innerHTML=lv+(sess.dec&&!T.club?`<span class="lx">Coach: <b>${Math.round(sess.good/sess.dec*100)} %</b> de buenas decisiones</span>`:'')+(T.mtt?`<span class="lbs"><button type="button" class="chip lgb" id="lgm">🏆 ${L3('Tournoi','Tournament','Torneo')}</button><button type="button" class="chip lgb" id="lgtv">📺 TV</button></span>`:'')+(T.club&&!T.mtt?`<span class="lbs"><button type="button" class="chip lgb" id="lgb">💰 Las cuentas</button><button type="button" class="chip lgb" id="lgtv">📺 Tele</button>${T.club.host&&!T.over?' <button type="button" class="chip lgb" id="lgp">👥 Jugadores</button>':''}${T.club.host&&!T.over?' <button type="button" class="chip lgb" id="lge">Terminar la partida</button>':''}</span>`:'');
 if(T.mtt){$('lgm').onclick=()=>mtUI(true);$('lgtv').onclick=tvHelp;clOfferUI();mtChip();}else if(T.club){$('lgb').onclick=clLedgerOpen;$('lgtv').onclick=tvHelp;if($('lge'))$('lge').onclick=clubEnd;if($('lgp'))$('lgp').onclick=clPlayersOpen;const lg=$('ledger');if(lg&&lg.classList.contains('on'))clLedgerOpen();clOfferUI();}
 {const won=s.phase==='done'&&s.res.pots.some(p=>p.win.includes(0));sndTrack({h:'m'+s.h,log:s.log,nlog:s.log.length,nb:s.board.length,hole:!!s.hole[0]&&!T.seats[0].out,done:s.phase==='done',win:won,inHand:!!s.hole[0]&&!s.folded[0],turn:mMyTurn(),cat:s.hole[0]&&s.board.length>=3&&!s.folded[0]?best5(s.hole[0].concat(s.board)).v>>20:null});}
 const sd=s.res&&s.res.sd;let hl=null;if(sd){const mp=s.res.pots[0];const w=mp.win[0];hl=new Set(best5(s.hole[w].concat(s.board)).five);}
 const cls=x=>hl?(hl.has(x)?'hl':'dim'):'';
 // animations : une clé par événement ; tant qu'elle est récente, on garde l'animation (retard négatif si l'écran est redessiné)
 const msW=$('mseats').clientWidth||600,msH=$('mseats').clientHeight||400,AN=mRender.an||(mRender.an=new Map());if(AN.size>300)AN.clear();
 const an=(key,delay=0,dur=650)=>{const now=performance.now();let t=AN.get(key);if(t==null){t=now;AN.set(key,t);}const el=now-t;return el>delay+dur?null:Math.round(delay-el);};
 const off=(ax,ay,bx,by)=>`--dx:${Math.round((ax-bx)/100*msW)}px;--dy:${Math.round((ay-by)/100*msH)}px`;
 let html='';for(let j=0;j<N;j++){const x=T.seats[j],[px,py]=mSeatXY(j,N,1),dealt=s.dealt.includes(j),fold=s.folded[j]&&dealt;
  const showC=j===0?s.hole[0]:(sd&&s.res.shown.includes(j))||(s.vsh&&s.vsh.includes(j))||(s.runout&&!s.folded[j])?s.hole[j]:null;
  const cards=x.out?'':j===0&&s.hole[0]?s.hole[0].map(c=>cardEl(c,cls(c))).join(''):showC?showC.map(c=>cardEl(c,cls(c))).join(''):dealt&&!s.folded[j]?cardEl(null)+cardEl(null):'';
  const last=s.phase!=='done'&&!s.runout?s.log.filter(e=>e.p===j&&e.st===s.street).slice(-1)[0]:null,tag=last?tagOf(last,s.bb):'';
  const win=s.phase==='done'&&s.res.pots.some(p=>p.win.includes(j)&&!p.solo||(!s.res.sd&&p.win.includes(j)));
  const turn=s.phase==='bet'&&s.toAct===j;
  const pill=j===0&&s.hole[0]&&!s.folded[0]&&!x.out&&me.showHand!==false?handPill(s.hole[0],s.board,s.h):'';
  const dd=dealt&&cards&&!x.out?an('d'+s.h+'-'+j,((j-s.btn-1+2*N)%N)*70,450):null;
  html+=`<div class="ms${j===0?' me':''}${py<14?' tp':''}${fold?' fold':''}${x.out?' out':''}" data-j="${j}" style="left:${px}%;top:${py}%"><div class="mc${dd!=null?' dl':''}${showC&&j!==0?' up':''}" style="${dd!=null?off(50,48,px,py)+';animation-delay:'+dd+'ms':''}">${cards}${pill}</div><div class="pod${turn?' turn':''}${win?' win':''}"><div class="ava">${turn&&T.club&&!x.bot&&s.turnAt?`<i class="tmr" data-t="${s.turnAt}" data-l="${(T.rules&&T.rules.tm)||60}" data-b="${x.tb==null?MTB:x.tb}"></i>`:''}${T.cash&&T.club&&x.away&&x.rem&&!x.out?'<i class="sitout">ausente</i>':''}${FACES.svg(x.av)}${x.sk?`<b class="lvb lv-${x.sk}" title="${SKN[x.sk]}">${SKS[x.sk]}</b>`:''}${(()=>{const v=j===0&&!T.club?myLvl():+x.lv||0;return v>0&&!x.bot?`<b class="plv" title="${L3('Niveau','Level','Nivel')} ${v}">⭐${v}</b>`:'';})()}</div><div class="plate"><span class="nk"></span><span class="st">${x.out?(T.mtt?(()=>{const g=typeof MTC==='object'&&MTC&&MTC.S&&x.mc&&MTC.S.P[x.mc];return g&&g.o?mtOrd(g.o):'—';})():x.place?x.place+'.º':'—'):s.allin[j]&&s.phase!=='done'?'ALL-IN':mAmt(x.stack,s.bb)}</span></div>${tag?`<div class="tag">${tag}</div>`:''}${s.btn===j?'<div class="dealer" title="Botón">D</div>':''}</div></div>`;
  if(s.bet[j]>0&&s.phase!=='done'){const[bx,by]=mSeatXY(j,N,0.6),ba=an('c'+s.h+'-'+s.street+'-'+j+'-'+s.bet[j],0,380);html+=`<div class="bet mbet${ba!=null?' cin':''}" style="left:${bx}%;top:${by}%;${ba!=null?off(px,py,bx,by)+';animation-delay:'+ba+'ms':''}"><span class="stackc"><i></i><i></i><i></i></span>${mAmt(s.bet[j],s.bb)}</div>`;}}
 if(s.phase==='done'){const ws=[...new Set(s.res.pots.flatMap(p=>p.win))];for(const w of ws){const[wx,wy]=mSeatXY(w,N,1),pa=an('w'+s.h+'-'+w,350,750);if(pa!=null)html+=`<div class="potfly" style="left:${wx}%;top:${wy}%;${off(50,36,wx,wy)};animation-delay:${pa}ms"><span class="stackc"><i></i><i></i><i></i></span></div>`;}}
 $('game').classList.toggle('elim',!!(T.seats[0].out&&!T.over));const ms=$('mseats');ms.innerHTML=html;if(T.club&&typeof clTick==='function')clTick();[...ms.querySelectorAll('.ms .nk')].forEach((el,j)=>el.textContent=T.seats[j].name);
 $('board').innerHTML=[0,1,2,3,4].map(k=>{if(s.board[k]===undefined)return'<div class="cd slot"></div>';const fa=an('b'+s.h+'-'+k,k<3?k*110:0,420);const h=cardEl(s.board[k],cls(s.board[k])+(fa!=null?' flp':''));return fa!=null?h.replace('<div ','<div style="animation-delay:'+fa+'ms" '):h;}).join('');
 const P=mPot(s),inPot=P-s.bet.reduce((a,b)=>a+b,0);$('pot').innerHTML=`<span class="stackc"><i></i><i></i><i></i></span>Bote ${mAmt(s.phase==='done'?s.res.T:P,s.bb)}`;
 let msg='';if(s.phase==='done'){const p0=s.res.pots[0];msg=p0.win.length>1?'Bote repartido':(p0.win[0]===0?'Ganas ':nm(p0.win[0])+' gana ')+fmt(s.res.T);}
 else if(s.runout)msg='All-in y pagado: se destapan las cartas…';else if(s.toAct===0)msg=STN[s.street]+' · te toca jugar'+(s.pos[0]?' · '+(MPOS_FR[s.pos[0]]||s.pos[0]):'');
 else if(s.toAct<0)msg=s.toAct===-2?'Jugada enviada…':'';else if(T.seats[0].out||!s.dealt.includes(0))msg=(T.seats[0].out?'Estás eliminado · ':'Estás mirando · ')+nm(s.toAct)+' está pensando…';else if(s.folded[0])msg='Te has retirado · '+nm(s.toAct)+' está pensando…';else msg=nm(s.toAct)+' está pensando…';
 if(T.club&&T.seats.some(x=>x.offer))msg=T.seats[0].offer?'Te toca elegir…':'Esperando recompras / add-on…';else if(s.phase==='ended')msg='Partida terminada';
 if(s.mpw&&s.phase==='bet')msg=s.mpw==='deal'?'🔒 Reparto seguro de las cartas…':s.mpw==='sd'?'🔒 Showdown: los jugadores muestran sus cartas…':'🔒 Se destapan las cartas…';
 $('msg').textContent=msg;
 const ov=$('over');if(T.club&&T.over&&!T.mtt){ov.classList.add('on');const w=T.over.win;ov.innerHTML=`<div class="ovl"><h2>${T.over.ended?'Fin de la partida':w?'¡Victoria! 🏆':'Partida terminada'}</h2><p class="note"></p>${clLedgerHTML(T)}${funAwardsHTML(T)}<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:10px"><button class="big b-gold" id="m-rep" style="max-width:240px">📋 Mi resumen</button>${T.club.host?'<button class="big b-gold" id="m-again" style="max-width:240px">Nueva partida</button>':''}<button class="big b-dark" id="m-menu" style="max-width:200px">Menú</button></div></div>`;ov.querySelectorAll('.rv[data-rid]').forEach(b=>b.onclick=()=>showReplay(handById(b.dataset.rid)));
  const win=T.seats.find(x=>!x.out&&!T.over.ended);ov.querySelector('p').textContent=T.over.ended?`Partida detenida tras ${s.h} manos.`:`${win?win.name+' gana el torneo':'Torneo terminado'} en ${s.h} manos.`;
  if($('m-again'))$('m-again').onclick=()=>clubNewGame();$('m-rep').onclick=()=>clubReport(T,true);$('m-menu').onclick=()=>$('quit').click();if(!CLREP_CTX.has(T.gid)||!CLREP_CTX.get(T.gid)._R)clubRecord(T);if(!CLREP.has(T.gid))setTimeout(()=>{if(MT&&MT.gid===T.gid&&!CLREP.has(T.gid))clubReport(MT);},1200);}
 else if(T.club&&!T.mtt&&T.seats[0].out&&!CLREP.has(T.gid)&&s.phase==='done'){setTimeout(()=>{if(MT&&MT.gid===T.gid&&!CLREP.has(T.gid))clubReport(MT);},1500);}
 else if(T.over&&T.showOver){ov.classList.add('on');const pl=T.over.place,paid=pl<=T.f.paid.length;
  ov.innerHTML=`<h2>${T.over.win?'¡Victoria! 🏆':paid?'¡En los premios!':'Eliminado'}</h2><p></p><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button class="big b-gold" id="m-again" style="max-width:240px">Volver a jugar</button><button class="big b-dark" id="m-menu" style="max-width:200px">Menú</button></div>`;
  ov.querySelector('p').textContent=T.over.win?`Ganas la partida (${T.f.name}) en ${s.h} manos, con el ${T.f.paid[0]} % del premio.`:`Terminas en el puesto ${pl} de ${N}${paid?': '+T.f.paid[pl-1]+' % del premio':''}, tras ${s.h} manos.`;
  if(T.club&&!T.club.host)$('m-again').hidden=true;else if(T.club)$('m-again').textContent='Nueva partida';$('m-again').onclick=()=>T.club?clubNewGame():mStart(T.fk);$('m-menu').onclick=()=>$('quit').click();
  if(!T.reported&&!T.club){T.reported=true;mSave();const ctx=T.recCtx||{fmt:T.fk,mode:'t',skill:me.skill||'exp',place:pl,N,win:!!T.over.win,itm:paid,hands:s.h};setTimeout(()=>{if(MT===T)showReport(ctx,sess.list,()=>mStart(T.fk),()=>$('quit').click());},700);}}else ov.classList.remove('on');
 const my=mMyTurn(),done=s.phase==='done';$('acts').hidden=done;for(const id of['a-f','a-c','a-r'])$(id).disabled=!my;$('rz').style.visibility=my?'visible':'hidden';
 if(my){const L=mLegalFor(0);$('a-c').textContent=L.canCheck?'Pasar':'Pagar '+mAmt(L.toCall,s.bb)+(L.toCall>=T.seats[0].stack?' (all-in)':'');$('a-r').disabled=!L.canRaise;$('rz').style.visibility=L.canRaise?'visible':'hidden';
  mOdds(L,s);const sl=$('slider'),key='m'+s.h+'-'+s.n;if(key!==mLastKey){mLastKey=key;sl.min=L.min;sl.max=L.max;sl.step=1;sl.value=L.min;}$('slider').oninput();}
 else{$('a-c').textContent='Pasar';$('a-r').textContent='Subir';mOdds(null);}renderPre(my);
 $('hist').innerHTML='';for(const h of T.hist.slice(0,40)){const li=document.createElement('li');li.textContent=h;$('hist').appendChild(li);}
 mRenderResult();mCoachCompute();mRenderCoach();}
function mRenderResult(){const T=MT,s=T.s,el=$('result');if(s.phase!=='done'||(T.club&&T.over&&!T.mtt)||(T.over&&T.showOver&&!T.mtt)){el.hidden=true;mResKey='';clearInterval(mNextT);return;}
 const key='m'+s.h+'-'+(s.vsh||[]).length;if(mResKey===key&&!el.hidden)return;mResKey=key;el.hidden=false;const sd2=$('side2');if(sd2&&sd2.scrollHeight>sd2.clientHeight)sd2.scrollTop=0;
 const r=s.res,esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),nm=j=>j===0?'Tú':esc(T.seats[j].name),box=[];
 const p0=r.pots[0],cv=x=>x.map(c=>cardEl(c)).join(''),meW=r.pots.some(p=>p.win.includes(0));
 box.push(`<div class="rs-head"><span class="rs-t">${meW&&p0.win.length===1?'🏆 Ganas':p0.win.length>1?'🤝 Bote repartido':nm(p0.win[0])+' gana'}</span><span class="rs-amt${meW?' up':''}">${meW&&p0.win.length===1?'+':''}${fmt(r.T)}</span></div>`);
 try{box.push(funNote(T,s));funBig(T,s);memoAfterHand(T,s);const mw=(r.pots.filter(p=>!p.solo)[0]||p0).win;if(T.over&&T.over.win&&!T.cash&&!T.over.ended)setTimeout(()=>funRain(1),300);else if(mw.length===1&&mw[0]===0&&r.T>=40*s.bb)setTimeout(()=>funRain(0),200);}catch(e){}
 const more=[];
 if(r.sd){const b={};for(const j of r.shown){b[j]=best5(s.hole[j].concat(s.board));}
  const contested=r.pots.filter(p=>!p.solo);const mp=contested[0]||p0,w=mp.win[0],losers=mp.el.filter(j=>!mp.win.includes(j)).sort((a,c)=>r.sc[c]-r.sc[a]);
  const why=mp.win.length>1?'Misma mano de 5 cartas: el bote se reparte.':losers.length?whyWins(r.sc[w],r.sc[losers[0]],b[w].five,b[losers[0]].five):'';
  const order=r.shown.slice().sort((a,c)=>r.sc[c]-r.sc[a]);
  box.push('<div class="rs-ps">'+order.map(j=>{const win=r.pots.some(p=>p.win.includes(j)&&!p.solo);return `<div class="rs-p${win?' w':''}${j===0?' me':''}"><span class="rs-n">${nm(j)}</span><span class="rs-c">${cv(s.hole[j])}</span><span class="rs-h">${describe(r.sc[j],b[j].five)}</span>${win?'<span class="rs-b">GANA</span>':''}</div>`;}).join('')+'</div>');
  if(why)box.push(`<p class="rs-why">${why}</p>`);
  if(contested.length>1)box.push(`<p class="rs-why sm">${contested.map((p,k)=>`${k?'Bote secundario '+k:'Bote principal'}: ${fmt(p.amt)} → ${p.win.map(nm).join(' y ')}`).join(' · ')}</p>`);
  for(const j of order){const cat=r.sc[j]>>20;more.push(`<div class="hand${r.pots.some(p=>p.win.includes(j)&&!p.solo)?' w':''}"><div class="mini">${sortFive(b[j].five).map(x=>cardEl(x)).join('')}</div><div><div class="who">${nm(j)}: sus 5 mejores cartas</div><div class="ex">${CATN[cat]} = ${CATX[cat]}</div></div></div>`);}
  const cats=new Set(order.map(j=>r.sc[j]>>20));more.push(`<p class="note">Siempre se juega la mejor combinación de 5 cartas entre tus 2 cartas y las 5 de la mesa. Orden de las manos, de la más débil a la más fuerte:</p><div class="ladder">${CATN.map((n2,i)=>`<span class="${cats.has(i)?'on':''}">${n2}</span>`).join('')}</div>`);}
 else{const w=r.w;box.push(`<p class="rs-why">${w===0?'Todos se han retirado: el bote es tuyo.':nm(w)+' gana el bote: '+(s.folded[0]?'te has retirado.':'todos se han retirado.')}</p>`);
  if(w!==0&&!T.club&&s.hole[w]){const bd=s.board,b5=bd.length>=3?best5(s.hole[w].concat(bd)):null;box.push(`<div class="rs-ps"><div class="rs-p"><span class="rs-n">${nm(w)} tenía</span><span class="rs-c">${cv(s.hole[w])}</span><span class="rs-h">${b5?describe(b5.v,b5.five):'Mano inicial'}</span><span class="rs-b ghost">mostrada</span></div></div>`);}}
 if(T.club&&s.vsh){const V=s.vsh.filter(j=>j!==0&&s.hole[j]);if(V.length)box.push('<div class="rs-ps">'+V.map(j=>`<div class="rs-p vsh"><span class="rs-n">${nm(j)}</span><span class="rs-c">${cv(s.hole[j])}</span><span class="rs-h">muestra sus cartas 👀</span></div>`).join('')+'</div>');}
 if(T.club&&!T.over&&s.dealt.includes(0)&&s.hole[0]&&!(r.sd&&r.shown.includes(0)))box.push((s.vsh||[]).includes(0)?'<p class="note vshok">✓ Tus cartas se han mostrado a la mesa.</p>':`<button type="button" class="chip vshb" id="m-show">👁 Mostrar mis cartas</button>`);
 if(s.elim.length)box.push(`<p class="rs-why sm">Eliminado${s.elim.length>1?'s':''}: ${s.elim.map(j=>nm(j)+' ('+T.seats[j].place+'.º)').join(', ')}</p>`);
 if(me.coach&&!T.club){const L=sess.list.filter(x=>x.h===s.h&&x.gid===T.gid);if(L.length){const wi=Math.max(0,L.findIndex(x=>x.vd.lvl==='bad')>=0?L.findIndex(x=>x.vd.lvl==='bad'):L.findIndex(x=>x.vd.lvl!=='ok'));const op=L.some(x=>x.vd.lvl!=='ok')?wi:-1;box.push(`<div class="rs-co vxh"><span class="rs-cl">Coach</span>${L.map((x,k)=>`<button type="button" class="rs-k ${x.vd.lvl}${k===op?' on':''}" data-k="${k}">${x.vd.lvl==='ok'?'✓':x.vd.lvl==='mid'?'≈':'✗'} ${STN[x.st]}</button>`).join('')}${voxHandBtn(L)}</div><div class="rs-expw">${op>=0?vdExpHTML(L[op]):'<p class="rs-tip">Toca una etiqueta para ver la explicación del coach.</p>'}</div>`);el._L=L;setTimeout(()=>voxHand('m'+T.gid+'-'+s.h,L),350);}}
 if(more.length)box.push(`<details class="rs-more"><summary>Entender la mano</summary>${more.join('')}</details>`);
 {const x0=T.seats[0],full=T.cash?T.bl[1]*(T.cave||100):0;if(T.cash&&!x0.out&&!T.over&&x0.stack<full&&x0.stack>=T.bl[1])box.push(`<p class="note tup">${x0.top?'✓ Tu stack se recargará a 100 BB en la próxima mano.':`Tu stack está en ${f1(x0.stack/T.bl[1])} BB. <button class="chip" data-top="1">Recargar a 100 BB (+${fmt(full-x0.stack)} fichas)</button>`}</p>`);}
 const end=!!T.over,live=!!T.club&&!end,lp=live?(r.sd?6:4):me.pause;const auto=live||(me.pause>0&&!end&&!T.view);box.push(`<div class="next">${live?`<p class="note nxt" style="flex:1;margin:auto 0">Siguiente mano en <b id="cd">${lp}</b> s…</p>`:''}${s.rid?`<button class="big b-dark rv" data-rid="${s.rid}" aria-label="Repasar la mano" title="Repasar la mano">↺ Repasar</button>`:''}<button class="big b-gold nxb" data-next="1"${live||(T.view&&!end)?' hidden':''}>${end?'Ver la clasificación':'Siguiente mano'}${auto&&!live?` <span id="cd">(${me.pause})</span><i class="cdbar" id="cdbar"></i>`:''}</button></div>`);
 el.innerHTML=box.join('');rsFit(el);el.querySelectorAll('.rs-k[data-k]').forEach(b=>b.onclick=()=>{const L=el._L;if(!L)return;el.querySelectorAll('.rs-k').forEach(o=>o.classList.toggle('on',o===b));const w=el.querySelector('.rs-expw');if(w)w.innerHTML=vdExpHTML(L[+b.dataset.k]);});if(live&&(!mNxAt||mNxAt.k!==T.gid+'-'+s.h))mNxAt={k:T.gid+'-'+s.h,at:Date.now()+lp*1000};let left=live?Math.max(0,Math.ceil((mNxAt.at-Date.now())/1000)):lp;{const c0=$('cd');if(live&&c0)c0.textContent=left;}const go=()=>{clearInterval(mNextT);if(end){T.showOver=true;if(T.view&&CL){CL.showOver=true;if(MT)MT.showOver=true;}mRender();return;}mContinue();};
 el.querySelector('[data-next]').onclick=go;{const sb=el.querySelector('#m-show');if(sb)sb.onclick=()=>{sb.disabled=true;sb.textContent='Enviando…';if(typeof clShowMine==='function')clShowMine();};}{const tb=el.querySelector('[data-top]');if(tb)tb.onclick=()=>{if(T.view&&typeof clSendA==='function'){clSendA({t:'tu',h:s.h});}else{T.seats[0].top=true;if(T.club&&T.club.host)clubPush();}tb.parentNode.textContent='✓ Tu stack se recargará a 100 BB en la próxima mano.';};}clearInterval(mNextT);const rv=el.querySelector('.rv');if(rv)rv.onclick=()=>{if(!live){clearInterval(mNextT);const cd=$('cd');if(cd)cd.remove();const cb=$('cdbar');if(cb)cb.remove();}showReplay(handById(rv.dataset.rid));};if(auto)mNextT=setInterval(()=>{if(!live&&voxBusy())return;left=Math.max(0,left-1);const cd=$('cd');if(cd)cd.textContent=live?left:'('+left+')';{const cb=$('cdbar');if(cb)cb.style.transform='scaleX('+(lp?left/lp:0)+')';}if(left<=0){if(live&&T.view){clearInterval(mNextT);return;}go();}},1000);}
// téléphone : le panneau de résultat s'arrête sous le tableau, pour que les cartes restent lisibles
function rsFit(el){el.style.maxHeight='';if(getComputedStyle(el).position!=='fixed')return;const bd=$('board');if(!bd)return;const r=bd.getBoundingClientRect();if(r.bottom>0)el.style.maxHeight=Math.max(230,Math.round(innerHeight-r.bottom-8))+'px';}
addEventListener('resize',()=>{const el=$('result');if(el&&!el.hidden)rsFit(el);});
function mRenderCoach(){const el=$('coach'),cl=$('cline');const T=MT;if(!me.coach||!T||!T.s||T.club){el.hidden=true;cl.hidden=true;return;}el.hidden=false;const s=T.s,h=s.hole[0];
 const parts=[`<h3>Coach <button type="button" class="goldb" data-gold="1">📌 Reglas de oro</button><small>${sess.dec?`${Math.round(sess.good)}/${sess.dec} buenas decisiones`:'Analiza cada una de tus decisiones'}</small></h3>`];
 if(h&&!T.seats[0].out){const b5=best5(h.concat(s.board)),d=draws(h,s.board);
  parts.push(`<dl class="kv"><dt>Tu mano</dt><dd>${s.board.length?describe(b5.v,b5.five):'Mano inicial: top '+f1(RANKPCT[clsOf(h)])+' %'}</dd>${s.pos[0]?`<dt>Posición</dt><dd>${MPOS_FR[s.pos[0]]||s.pos[0]}</dd>`:''}${d.outs&&s.board.length&&s.board.length<5?`<dt>Proyecto</dt><dd>${drawText(d)}: ${d.outs} outs ≈ ${Math.min(99,d.outs*(s.board.length===3&&!(mCoachPol&&mCoachPol.info.toCall>0)?4:2))} %${s.board.length===3?(mCoachPol&&mCoachPol.info.toCall>0?' para la siguiente carta (se paga carta a carta: ×2)':' llegando hasta el river (×4)'):''}</dd>`:''}</dl>`);}
 const key=s.h+'-'+s.n;let line=null;
 if(mMyTurn()&&mCoachPol&&mCoachKey===key){const i=mCoachPol.info;
  if(i.toCall>0)parts.push(`<dl class="kv" style="margin-top:6px"><dt>Cuotas del bote</dt><dd>pagar ${fmt(i.toCall)} por un bote de ${fmt(i.T+i.toCall)} → necesitas <span style="white-space:nowrap">${pc(i.req)}</span></dd>${i.adj!=null&&i.adj>(i.need||i.req)+0.02?`<dt>Frente a una apuesta</dt><dd>más bien necesitas <b>${pc(i.adj)}</b>: sus apuestas suelen ser más fuertes que la media${(i.T&&0)||''}</dd>`:''}${i.need!=null?`<dt>Con el ICM</dt><dd>necesitas <b>${pc(i.need)}</b>: en un torneo, perder tu stack cuesta más de lo que aporta doblarlo</dd>`:''}</dl>`);
  if(i.eq!=null)parts.push(`<div class="note" style="margin-top:8px">Tus probabilidades contra las manos probables ${i.n>2?'de los '+(i.n-1)+' rivales':'del rival'}: <b style="color:var(--ink)">${pc(i.eq)}</b>${i.n>2?` <span class="note">(parte equitativa entre ${i.n}: ${pc(1/i.n)})</span>`:''}</div><div class="meter"><i style="width:${Math.round(i.eq*100)}%"></i>${i.toCall>0?`<u style="left:${Math.round((i.need!=null?i.need:i.req)*100)}%" title="Mínimo para pagar"></u>`:''}</div>`);
  if(i.push!=null)parts.push(`<div class="note">Stack corto: con ${f1(i.eff)} BB, se va all-in con aproximadamente el top ${f1(i.push)} % de las manos (aproximación de Nash${i.icmRP?', ajustada por el ICM':''}).</div>`);
  else if(i.open!=null)parts.push(`<div class="note">Apertura recomendada en esta posición: top ${f1(i.open)} % de las manos.</div>`);
  if(hintOn){const b=mCoachPol.opts[0];parts.push(`<div class="vd ok" data-vox>${voxBtn()}<b>Un experto jugaría: ${label(b)}</b>${b.why}${(()=>{const o=mCoachPol.opts.slice(1).find(x=>label(x)!==label(b));return o?` <span class="note">(a veces: ${label(o)})</span>`:'';})()}</div>`);}
  else parts.push(`<button class="hint" id="hint">¿Qué haría un experto?</button>`);
  const main=h?(s.board.length?describe(best5(h.concat(s.board)).v,best5(h.concat(s.board)).five):'top '+f1(RANKPCT[clsOf(h)])+' %'):'';
  line=[lexify(`<b>${main}</b>`)];if(i.eq!=null)line.push(`<button type="button" class="lxw" data-lx="Equity / probabilidades">probabilidades</button> <b>${pc(i.eq)}</b>`);if(i.toCall>0)line.push(`<button type="button" class="lxw" data-lx="Necesitas X %">necesitas</button> <b>${pc(coachThr(i))}</b>`);}
 if(coachVd){const v=coachVd;parts.push(`<div class="vd ${v.lvl}" data-vox>${voxBtn()}<b>${v.lvl==='ok'?'✓ Buena decisión':v.lvl==='mid'?'≈ Defendible':'✗ Mejorable'}${v.st!=null?' <small style="opacity:.7;font-weight:400">(tu última decisión, '+(STN[v.st]||'').toLowerCase()+')</small>':''}</b>${v.why}</div>`);}
 el.innerHTML=lexify(parts.join(''));const hb=$('hint');if(hb)hb.onclick=()=>{hintOn=true;mRenderCoach();};
 if(line){cl.hidden=false;cl.innerHTML=`<span>${line.join(' · ')}</span><button type="button" id="clbtn">${hintOn?'Experto: '+label(mCoachPol.opts[0]):'Consejo'}</button>`;$('clbtn').onclick=()=>{const o=mCoachPol&&mCoachPol.opts[0],sl=$('slider');if(o&&o.a==='r'&&sl&&o.to){sl.value=o.to;if(sl.oninput)sl.oninput();}if(!hintOn){hintOn=true;mRenderCoach();}else $('coach').scrollIntoView({behavior:'smooth',block:'start'});};}else cl.hidden=true;}
const CLREP=new Set(),CLREP_CTX=new Map();
function clubCtx(T){T.repCtx=CLREP_CTX.get(T.gid)||null;const s=T.s,x0=T.seats[0],cash=!!T.cash;
 if(!T.repCtx)T.repCtx={fmt:T.fk,club:true,sale:T.pre?(T.pre.cash?'c':'s'):undefined,mode:cash?'c':'t',skill:'exp',N:T.N||T.seats.length,place:x0.place||(T.over&&T.over.win?1:0),win:!!(T.over&&T.over.win),out:!!x0.out,itm:false,hands:s?s.h:0,gid:T.gid,abandon:!cash&&!T.over&&!x0.out,cashBB:cash?(x0.stack+(s&&s.phase!=='done'?s.contrib[0]:0)-(x0.buy||0)*T.bl[1]*(T.cave||100))/T.bl[1]:0};
 CLREP_CTX.set(T.gid,T.repCtx);return T.repCtx;}
// la partie entre amis est enregistrée dans « Ma progression » dès la fin, même si on n'ouvre pas son bilan
function clubRecord(T){try{const c=clubCtx(T);if(c._R)return;c._R=progRecord(c,sess.list.filter(x=>x.gid===T.gid));repsSave(c,c._R);}catch(e){}}
function clubReport(T,again,onMenu){if(!T)return;T.reported=true;CLREP.add(T.gid);clubRecord(T);showReport(T.repCtx,sess.list.filter(x=>x.gid===T.gid),null,onMenu||(()=>{}));}
window.__m={get CL(){return CL},clLedger:(...a)=>clLedger(...a),clSettle:(...a)=>clSettle(...a),clLedgerHTML:(...a)=>clLedgerHTML(...a),clRules:()=>clRules(),mSaved,mResume,get MT(){return MT},get sess(){return sess},mStart,mStep,mContinue,mStop,me,mView,policyM,mLegalFor,icmEV,icmNeed};
// ================= bankroll : argent fictif permanent, en euros fictifs (stockés en centimes) =================
// Euros fictifs sans aucune valeur : pas d'achat, pas de transfert, pas d'échange. Les parties privées entre amis n'y touchent jamais.
const BK_KEY='hu-bank',BK_START=20000,BK_REF=5000,BK_REFMAX=10000,BK_DAY=864e5;
// cash game : blindes en centimes (NL2 = 0,01/0,02 €, cave 100 grosses blindes)
const BK_TIERS=[['nl2',1,2,'NL2','NL2','NL2'],['nl5',2,5,'NL5','NL5','NL5'],['nl10',5,10,'NL10','NL10','NL10'],['nl20',10,20,'NL20','NL20','NL20'],['nl50',25,50,'NL50','NL50','NL50'],['nl100',50,100,'NL100','NL100','NL100']];
const BK_BUYS=[0,100,200,500,1000,2000];// prix d'entrée des Sit & Go
const eurF=n=>{const v=Math.round(n)/100,s=v.toLocaleString(L3('es-ES','en-US','es-ES'),{minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:2});return L3(s+' €','€'+s,s+' €');};
const eurBl=bl=>{const f=v=>(v/100).toLocaleString(L3('es-ES','en-US','es-ES'),{minimumFractionDigits:2,maximumFractionDigits:2});return L3(`${f(bl[0])}/${f(bl[1])} €`,`€${f(bl[0])}/${f(bl[1])}`,`${f(bl[0])}/${f(bl[1])} €`);};
const eurBuy=a=>a>0?eurF(a):L3('Gratuit','Free','Gratis');
function bkLoad(){let b=null;try{b=JSON.parse(localStorage.getItem(BK_KEY)||'null');}catch(e){}if(!b||typeof b.bal!=='number'||!isFinite(b.bal)){b={bal:BK_START,peak:BK_START,seat:null,reg:null,last:0,streak:0,n:0,hist:[{t:Date.now(),k:'start',a:BK_START,bal:BK_START}]};bkSave(b);}return b;}
function bkSave(b){try{localStorage.setItem(BK_KEY,JSON.stringify(b));}catch(e){}try{if(typeof cloudDirty==='function')cloudDirty();}catch(e){}}
function bkLog(b,k,a){(b.hist=b.hist||[]).unshift({t:Date.now(),k,a:Math.round(a),bal:Math.round(b.bal)});if(b.hist.length>60)b.hist.length=60;b.peak=Math.max(b.peak||0,b.bal+(b.seat?b.seat.amt:0)+(b.reg&&b.reg.cash?b.reg.amt||0:0));}
const bkTier=bl=>BK_TIERS.find(t=>bl&&t[2]===bl[1]&&t[1]===bl[0])||null,bkTn=t=>L3(t[3],t[4],t[5]);
const bkCanRefill=b=>!b.seat&&!(b.reg&&b.reg.cash)&&b.bal<=BK_REFMAX&&Date.now()-(b.last||0)>=BK_DAY;
function bkRefill(){const b=bkLoad();if(!bkCanRefill(b))return false;b.bal+=BK_REF;b.last=Date.now();bkLog(b,'refill',BK_REF);bkSave(b);return true;}
const bkPoor=(need,b)=>L3(`Pas assez d'argent fictif : il faut ${eurF(need)} et vous avez ${eurF(b.bal)}. Choisissez une table moins chère${bkCanRefill(b)?', ou récupérez vos euros gratuits du jour':''}.`,`Not enough play money: you need ${eurF(need)} and you have ${eurF(b.bal)}. Pick a cheaper table${bkCanRefill(b)?', or collect your free daily money':''}.`,`No tienes suficiente dinero ficticio: necesitas ${eurF(need)} y tienes ${eurF(b.bal)}. Elige una mesa más barata${bkCanRefill(b)?', o recoge tu dinero gratis del día':''}.`);
// se lever de table : l'argent devant soi revient dans la bankroll
function bkLeave(T){const b=bkLoad();if(!b.seat||!T||b.seat.gid!==T.gid)return;const amt=Math.max(0,Math.round(T.seats[0].stack));bkClose(b,amt);}
function bkClose(b,amt){const net=amt-(b.seat.inv||0);b.bal+=amt;b.n=(b.n||0)+1;b.streak=net<0?(b.streak||0)+1:0;b.seat=null;bkLog(b,'leave',net);bkSave(b);}
// une place restée « à table » sans partie à reprendre est rendue (appli fermée, partie abandonnée)
function bkReconcile(){const b=bkLoad();bkRegCheck(b);if(!b.seat)return;if(typeof MT!=='undefined'&&MT&&MT.bank&&MT.gid===b.seat.gid)return;let raw=null;try{raw=JSON.parse(localStorage.getItem('hu-mt')||'null');}catch(e){}
 if(raw&&raw.T&&raw.T.gid===b.seat.gid){if(mSaved())return;try{bkClose(b,Math.max(0,Math.round(raw.T.seats[0].stack)));}catch(e){bkClose(b,b.seat.amt||0);}mForget();return;}bkClose(b,b.seat.amt||0);}
// s'asseoir en cash game contre les robots : la cave (100 grosses blindes) est prise sur la bankroll
function bkSit(gid,bl){bkReconcile();const b=bkLoad(),cave=bl[1]*100;if(b.bal<cave){alert(bkPoor(cave,b));return false;}
 b.bal-=cave;b.seat={gid,amt:cave,inv:cave,bb:bl[1]};bkLog(b,'sit',-cave);bkSave(b);return true;}
// début de main : recave et rechargement payés par la bankroll ; renvoie false si le joueur ne peut plus se recaver
function bkHand(T){const b=bkLoad(),x=T.seats[0];if(!b.seat||b.seat.gid!==T.gid)return true;const full=T.bl[1]*100;
 if(!x.out&&x.stack<T.bl[1]){const add=Math.min(full,b.bal);if(add<T.bl[1]*20){b.seat.amt=x.stack;bkSave(b);return false;}b.bal-=add;b.seat.inv+=add;x.stack+=add;x.buy++;bkLog(b,'rebuy',-add);(T.hist=T.hist||[]).unshift(L3(`Recave de ${eurF(add)} prise sur votre bankroll.`,`Rebuy of ${eurF(add)} taken from your bankroll.`,`Recompra de ${eurF(add)} tomada de tu bankroll.`));}
 else if(x.top&&!x.out&&x.stack<full){const add=Math.min(full-x.stack,b.bal);if(add>0){b.bal-=add;b.seat.inv+=add;x.stack+=add;bkLog(b,'top',-add);(T.hist=T.hist||[]).unshift(L3(`Tapis rechargé de ${eurF(add)} (pris sur votre bankroll).`,`Stack topped up by ${eurF(add)} (from your bankroll).`,`Stack recargado con ${eurF(add)} (de tu bankroll).`));}}
 delete x.top;b.seat.amt=x.stack;bkSave(b);return true;}
// ---- Sit & Go contre les robots avec prix d'entrée ----
function bkBuyIn(gid,amt){bkReconcile();const b=bkLoad();if(b.bal<amt){alert(bkPoor(amt,b));return false;}b.bal-=amt;bkLog(b,'sng',-amt);bkSave(b);return true;}
function bkPrizeAmt(buy,n,paid,place){const p=paid&&place>=1?paid[place-1]:0;return p?Math.round(buy*n*p/100):0;}
function bkPrize(T){if(!T||!T.buyin||T.paidOut||!T.over)return;T.paidOut=true;const b=bkLoad(),pr=bkPrizeAmt(T.buyin,T.N,T.f.paid,T.over.place);b.n=(b.n||0)+1;b.streak=pr<T.buyin?(b.streak||0)+1:0;
 if(pr>0){b.bal+=pr;(T.hist=T.hist||[]).unshift(L3(`🏆 Vous gagnez ${eurF(pr)} (argent fictif).`,`🏆 You win ${eurF(pr)} (play money).`,`🏆 Ganas ${eurF(pr)} (dinero ficticio).`));bkToast(L3(`🏆 +${eurF(pr)} sur votre bankroll`,`🏆 +${eurF(pr)} to your bankroll`,`🏆 +${eurF(pr)} a tu bankroll`));}
 bkLog(b,'prize',pr-T.buyin);bkSave(b);}
function bkToast(txt){let t=$('bktoast');if(!t){t=document.createElement('div');t.id='bktoast';t.className='bktoast';t.setAttribute('role','status');document.body.appendChild(t);}t.textContent=txt;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),4500);}
// ---- tables en ligne de la salle (Sit & Go et cash game) : inscription payée sur la bankroll ----
// b.reg = {cat, cash, amt, gid?, t} : une seule inscription à la fois
function bkRegCheck(b){const r=b.reg;if(!r)return;const live=typeof CL!=='undefined'&&CL&&CL.pre&&CL.pre.id===r.cat;if(live)return;
 if(!r.gid){b.bal+=r.amt;bkLog(b,'unreg',0);b.reg=null;bkSave(b);return;}// pas encore lancé : remboursé
 if(Date.now()-(r.up||r.t)>12*3600e3){if(r.cash){b.bal+=Math.max(0,r.amt);b.n=(b.n||0)+1;bkLog(b,'leave',r.amt-(r.inv||r.amt));}else bkLog(b,'sng',0);b.reg=null;bkSave(b);}}
function bkReg(P){const b=bkLoad();bkRegCheck(b);if(b.reg&&!(typeof CL!=='undefined'&&CL&&CL.pre&&CL.pre.id===b.reg.cat)){const r=b.reg;if(r.gid&&r.cash){b.bal+=Math.max(0,r.amt);b.n=(b.n||0)+1;bkLog(b,'leave',r.amt-r.inv);}else if(!r.gid){b.bal+=r.amt;bkLog(b,'unreg',0);}b.reg=null;bkSave(b);}if(b.reg){alert(L3('Vous êtes déjà inscrit à une autre table. Quittez-la d\'abord.','You are already registered at another table. Leave it first.','Ya estás inscrito en otra mesa. Sal de ella primero.'));return false;}
 if(b.seat){bkReconcile();}const amt=P.cash?P.bl[1]*100:P.buy;if(amt>0&&b.bal<amt){alert(bkPoor(amt,b));return false;}
 b.bal-=amt;b.reg={cat:P.id,cash:!!P.cash,amt,inv:amt,t:Date.now()};bkLog(b,P.cash?'sit':'sng',-amt);bkSave(b);return true;}
function bkUnreg(){const b=bkLoad(),r=b.reg;if(!r)return;if(r.club){if(!r.cash)return;const T=typeof MT!=='undefined'?MT:null;let won=r.amt||0;if(T&&T.club&&T.gid===r.gid){const row=clLedger(T).find(x=>x.j===0);if(row)won=Math.round(row.won*100);}bkFriendFin(b,T||{gid:r.gid},won);bkSave(b);return;}if(r.gid&&!r.cash){const T=typeof MT!=='undefined'?MT:null;if(T&&T.club&&T.gid===r.gid)try{bkClubTick(T);}catch(e){}const b2=bkLoad();if(b2.reg&&b2.reg.gid===r.gid){b2.n=(b2.n||0)+1;b2.streak=(b2.streak||0)+1;bkLog(b2,'prize',-r.amt);b2.reg=null;bkSave(b2);}return;}// Sit & Go lancé et quitté : l'entrée est perdue
 if(r.gid&&r.cash){const T=typeof MT!=='undefined'?MT:null;if(T&&T.club&&T.gid===r.gid)bkClubCash(T,b);else{b.bal+=Math.max(0,r.amt);bkLog(b,'leave',r.amt-r.inv);}}
 else{b.bal+=r.amt;bkLog(b,'unreg',0);}b.reg=null;bkSave(b);}
function bkClubCash(T,b){const x=T.seats[0],s=T.s,cave=T.bl[1]*(T.cave||100),amt=Math.max(0,Math.round(x.stack+(s&&s.phase!=='done'?s.contrib[0]:0)-Math.max(0,(x.buy||1)-1)*cave));
 const net=amt-b.reg.inv;b.bal+=amt;b.n=(b.n||0)+1;b.streak=net<0?(b.streak||0)+1:0;bkLog(b,'leave',net);bkToast(L3(`💰 ${eurF(amt)} reviennent sur votre bankroll`,`💰 ${eurF(amt)} back to your bankroll`,`💰 ${eurF(amt)} vuelven a tu bankroll`));}
// à chaque affichage d'une partie de la salle : relier l'inscription à la partie, payer les places
function bkClubTick(T){if(!T||!T.club||!T.pre)return;if(T.pre.club)return bkFriendTick(T);const b=bkLoad(),r=b.reg;if(!r||r.cat!==T.pre.id)return;
 if(!r.gid){r.gid=T.gid;r.up=Date.now();bkSave(b);}if(r.gid!==T.gid)return;const x=T.seats[0];
 if(r.cash){r.amt=Math.max(0,Math.round(x.stack-Math.max(0,(x.buy||1)-1)*T.bl[1]*(T.cave||100)));r.up=Date.now();if(T.over){bkClubCash(T,b);b.reg=null;}bkSave(b);return;}
 const place=x.out&&x.place?x.place:T.over&&!T.over.ended?T.over.place:0;
 if(T.over&&T.over.ended&&!place){if(T.club&&T.club.host){b.n=(b.n||0)+1;bkLog(b,'prize',-r.amt);}else{b.bal+=r.amt;bkLog(b,'unreg',0);bkToast(L3(`Partie annulée : ${eurF(r.amt)} remboursés`,`Game cancelled: ${eurF(r.amt)} refunded`,`Partida cancelada: ${eurF(r.amt)} devueltos`));}b.reg=null;bkSave(b);return;}
 if(!place)return;const pr=bkPrizeAmt(T.pre.buy,T.pre.n,T.f.paid,place);b.n=(b.n||0)+1;b.streak=pr<r.amt?(b.streak||0)+1:0;
 if(pr>0){b.bal+=pr;bkToast(L3(`🏆 ${place}ᵉ place : +${eurF(pr)} sur votre bankroll`,`🏆 Place ${place}: +${eurF(pr)} to your bankroll`,`🏆 Puesto ${place}: +${eurF(pr)} a tu bankroll`));}
 bkLog(b,'prize',pr-r.amt);b.reg=null;bkSave(b);}
function bkAdvice(b,t){const cave=t[2]*100,nc=b.bal/cave,rec=[...BK_TIERS].reverse().find(x=>b.bal>=x[2]*100*20)||BK_TIERS[0],n=Math.floor(nc*10)/10;
 if(nc<1)return['bad',L3(`Il vous faut ${eurF(cave)} pour cette table.`,`You need ${eurF(cave)} for this table.`,`Necesitas ${eurF(cave)} para esta mesa.`)];
 const base=L3(`Votre bankroll = <b>${String(n).replace('.',',')} cave${n>=2?'s':''}</b> à cette table.`,`Your bankroll = <b>${n} buy-in${n>=2?'s':''}</b> at this table.`,`Tu bankroll = <b>${String(n).replace('.',',')} entrada${n>=2?'s':''}</b> en esta mesa.`);
 if(nc<5)return['bad',base+' '+(rec!==t?L3(`C'est fragile : quelques mauvaises mains et vous seriez à court. Le coach conseille la table <b>${bkTn(rec)}</b>.`,`That's fragile: a few bad hands and you'd be short. The coach suggests the <b>${bkTn(rec)}</b> table.`,`Es frágil: unas pocas malas manos y te quedarías corto. El coach aconseja la mesa <b>${bkTn(rec)}</b>.`):L3(`C'est fragile : jouez prudemment ici le temps de reconstruire votre bankroll, et pensez aux euros fictifs gratuits du jour.`,`That's fragile: play carefully here while you rebuild your bankroll, and remember the free daily play money.`,`Es frágil: juega con prudencia aquí mientras reconstruyes tu bankroll, y recuerda el dinero ficticio gratis del día.`))];
 if(nc<20)return['mid',base+' '+L3(`Prudence : les bons joueurs gardent environ 20 caves pour encaisser la malchance.${rec!==t?` Table conseillée : <b>${bkTn(rec)}</b>.`:''}`,`Be careful: good players keep about 20 buy-ins to absorb bad luck.${rec!==t?` Suggested table: <b>${bkTn(rec)}</b>.`:''}`,`Prudencia: los buenos jugadores guardan unas 20 entradas para aguantar la mala suerte.${rec!==t?` Mesa aconsejada: <b>${bkTn(rec)}</b>.`:''}`)];
 return['ok',base+' '+L3('Réserve confortable : vous pouvez jouer sereinement ici.','Comfortable cushion: you can play here with peace of mind.','Reserva cómoda: puedes jugar aquí con tranquilidad.')+((up=>up&&b.bal>=up[2]*100*20?' '+L3(`Vous pourriez essayer la limite juste au-dessus : <b>${bkTn(up)}</b>. Montez une marche à la fois, et redescendez si vous perdez 5 caves.`,`You could try the next limit up: <b>${bkTn(up)}</b>. Move up one step at a time, and step back down if you lose 5 buy-ins.`,`Podrías probar el límite justo encima: <b>${bkTn(up)}</b>. Sube un escalón cada vez y vuelve a bajar si pierdes 5 entradas.`):'')(BK_TIERS[BK_TIERS.indexOf(t)+1]))];}
// conseil pour un Sit & Go : 1 entrée = 1 % à 3 % de la bankroll
function bkAdvSng(b,buy){if(!buy)return['ok',L3('Partie gratuite : rien n\'est pris sur votre bankroll.','Free game: nothing is taken from your bankroll.','Partida gratis: no se toma nada de tu bankroll.')];const n=Math.floor(b.bal/buy);
 if(n<1)return['bad',L3(`Il vous faut ${eurF(buy)} pour cette entrée.`,`You need ${eurF(buy)} for this entry.`,`Necesitas ${eurF(buy)} para esta entrada.`)];
 const base=L3(`Votre bankroll = <b>${n} entrée${n>=2?'s':''}</b> à ${eurF(buy)}.`,`Your bankroll = <b>${n} entr${n>=2?'ies':'y'}</b> at ${eurF(buy)}.`,`Tu bankroll = <b>${n} entrada${n>=2?'s':''}</b> de ${eurF(buy)}.`);
 return n<20?['bad',base+' '+L3('C\'est risqué : en Sit & Go, gardez au moins 30 entrées. Choisissez un prix plus petit.','That\'s risky: in Sit & Gos, keep at least 30 entries. Pick a lower price.','Es arriesgado: en Sit & Go, guarda al menos 30 entradas. Elige un precio más bajo.')]:n<50?['mid',base+' '+L3('Correct, mais les bons joueurs gardent plutôt 50 entrées.','OK, but good players usually keep about 50 entries.','Correcto, pero los buenos jugadores suelen guardar unas 50 entradas.')]:['ok',base+' '+L3('Réserve confortable pour ce prix.','Comfortable cushion for this price.','Reserva cómoda para este precio.')];}
function bkHTML(){const b=bkLoad();return`<div class="bk-sum">💰 <b>${eurF(b.bal+(b.seat?b.seat.amt:0)+(b.reg?b.reg.amt||0:0))}</b> ${L3('fictifs','play money','ficticios')} <small>· ${L3('record','best','récord')} ${eurF(b.peak||0)}${b.n?` · ${b.n} ${L3('partie(s) avec la bankroll','game(s) with the bankroll','partida(s) con el bankroll')}`:''}</small></div>`;}
const bkNote=()=>`<p class="note bk-n">${L3('Euros fictifs sans aucune valeur : ni achat, ni retrait, ni échange. Ils servent seulement à s\'inscrire aux parties.','Play money with no value at all: no purchase, no withdrawal, no exchange. It is only used to enter games.','Dinero ficticio sin ningún valor: ni compra, ni retirada, ni intercambio. Solo sirve para inscribirse en partidas.')}</p>`;
function bkRefHTML(b){const left=Math.max(0,BK_DAY-(Date.now()-(b.last||0))),hh=Math.ceil(left/36e5);
 return bkCanRefill(b)?`<button type="button" class="chip bk-ref" id="bkref">🎁 ${L3(`Recevoir ${eurF(BK_REF)} gratuits`,`Get ${eurF(BK_REF)} free`,`Recibir ${eurF(BK_REF)} gratis`)}</button>`:b.bal<=BK_REFMAX&&!b.seat&&!(b.reg&&b.reg.cash)?`<small class="note">🎁 ${L3(`Prochains ${eurF(BK_REF)} gratuits dans ${hh} h.`,`Next free ${eurF(BK_REF)} in ${hh} h.`,`Próximos ${eurF(BK_REF)} gratis en ${hh} h.`)}</small>`:'';}
function bkUI(){const el=$('bankbox');if(!el)return;bkReconcile();const b=bkLoad();
 const hs=$('hub-bank-s');if(hs)hs.innerHTML=L3(`<b>${eurF(b.bal)}</b> fictifs · Sit & Go et cash game · ${eurF(BK_REF)} offerts par jour`,`<b>${eurF(b.bal)}</b> play money · Sit & Go and cash games · ${eurF(BK_REF)} free every day`,`<b>${eurF(b.bal)}</b> ficticios · Sit & Go y cash game · ${eurF(BK_REF)} gratis al día`);
 el.hidden=false;const cash=me.mode==='c'&&(me.fmt||'hu')!=='x3',head=`<div class="bk-h">💰 ${L3('Votre bankroll','Your bankroll','Tu bankroll')} : <b>${eurF(b.bal)}</b> ${L3('fictifs','(play money)','ficticios')}</div>`;
 let body;
 if(cash){if(!bkTier(me.bl))me.bl=[BK_TIERS[0][1],BK_TIERS[0][2]];const t=bkTier(me.bl),[lv,adv]=bkAdvice(b,t);
  body=`<div class="f">${L3('Table (blindes)','Table (blinds)','Mesa (ciegas)')}<div class="chips bk-t">${BK_TIERS.map(x=>`<button type="button" class="chip" data-bk="${x[2]}" aria-pressed="${x===t}"${b.bal<x[2]*100?' data-low="1"':''}><b>${bkTn(x)}</b> ${eurBl([x[1],x[2]])}<small>${L3('cave','buy-in','entrada')} ${eurF(x[2]*100)}</small></button>`).join('')}</div></div>
  <p class="bk-adv ${lv}">🧑‍🏫 ${adv}</p>`;}
 else{const buy=BK_BUYS.includes(me.buyin)?me.buyin:0,N=(MF[me.fmt||'hu']||MF.hu).n,paid=(MF[me.fmt||'hu']||MF.hu).paid,[lv,adv]=bkAdvSng(b,buy);
  body=`<div class="f">${L3('Prix d\'entrée','Buy-in','Precio de entrada')}<div class="chips bk-t">${BK_BUYS.map(a=>`<button type="button" class="chip" data-buy="${a}" aria-pressed="${a===buy}"${b.bal<a?' data-low="1"':''}><b>${eurBuy(a)}</b>${a?`<small>🏆 ${eurF(a*N)}</small>`:''}</button>`).join('')}</div></div>
  ${buy?`<p class="note">${L3('Gains','Prizes','Premios')} : ${paid.map((p,k)=>`${L3(k?k+1+'ᵉ':'1er',['1st','2nd','3rd'][k],k+1+'.º')} ${eurF(Math.round(buy*N*p/100))}`).join(' · ')}</p>`:''}<p class="bk-adv ${lv}">🧑‍🏫 ${adv}</p>`;}
 el.innerHTML=head+body+(b.streak>=3?`<p class="bk-adv mid">☕ ${L3(`${b.streak} parties perdantes de suite : c'est souvent le moment de faire une pause, ou de revoir vos mains avec le coach.`,`${b.streak} losing games in a row: often a good time for a break, or to review your hands with the coach.`,`${b.streak} partidas perdedoras seguidas: suele ser buen momento para una pausa, o para repasar tus manos con el coach.`)}</p>`:'')+bkRefHTML(b)+bkNote();
 el.querySelectorAll('[data-bk]').forEach(x=>x.onclick=()=>{const T0=BK_TIERS.find(y=>y[2]===+x.dataset.bk);me.bl=[T0[1],T0[2]];saveMe();lobbyUI();});
 el.querySelectorAll('[data-buy]').forEach(x=>x.onclick=()=>{me.buyin=+x.dataset.buy;saveMe();lobbyUI();});
 const r=$('bkref');if(r)r.onclick=()=>{bkRefill();lobbyUI();try{saleUI();}catch(e){}};}

// ---- partie entre amis (ou table ouverte créée par un joueur) jouée avec la bankroll ----
// les comptes de la table (entrée, recaves, add-on, gains selon la place ou valeur des jetons en cash) sont réglés sur la bankroll de chaque joueur
function bkFriendTick(T){const b=bkLoad();b.done=b.done||[];if(b.done.includes(T.gid))return;let r=b.reg;
 if(!r||r.gid!==T.gid){const amt=Math.round((T.pre.price||0)*100);
  if(r&&r.cat!==T.pre.id){const live=typeof CL!=='undefined'&&CL&&CL.pre&&CL.pre.id===r.cat;if(live){b.done.push(T.gid);bkSave(b);return;}
   if(r.gid&&r.cash)b.bal+=Math.max(0,r.amt||0);else if(!r.gid)b.bal+=r.amt||0;b.reg=null;}
  if(b.bal<amt){b.done.push(T.gid);bkSave(b);setTimeout(()=>alert(L3(`Votre bankroll (${eurF(b.bal)}) ne suffit pas pour l'entrée de ${eurF(amt)} : vous jouez cette partie sans argent fictif.`,`Your bankroll (${eurF(b.bal)}) is not enough for the ${eurF(amt)} entry: you play this game without play money.`,`Tu bankroll (${eurF(b.bal)}) no alcanza para la entrada de ${eurF(amt)}: juegas esta partida sin dinero ficticio.`)),300);return;}
  b.bal-=amt;r=b.reg={cat:T.pre.id,club:1,cash:!!T.cash,gid:T.gid,paid:amt,amt:amt,t:Date.now(),up:Date.now()};bkLog(b,'club',-amt);
  bkToast(L3(`💶 Entrée de ${eurF(amt)} prise sur votre bankroll`,`💶 ${eurF(amt)} entry taken from your bankroll`,`💶 Entrada de ${eurF(amt)} tomada de tu bankroll`));}
 let row=null;try{row=clLedger(T).find(x=>x.j===0);}catch(e){}if(!row){bkSave(b);return;}
 const sp=Math.round(row.spent*100);if(sp>r.paid){const d=sp-r.paid;b.bal-=d;r.paid=sp;bkLog(b,'rebuy',-d);}
 r.up=Date.now();r.amt=row.won!=null?Math.round(row.won*100):0;
 if(T.cash?!!T.over:row.won!=null)bkFriendFin(b,T,Math.round((row.won||0)*100));bkSave(b);}
function bkFriendFin(b,T,won){const r=b.reg;if(!r)return;b.bal+=won;const net=won-(r.paid||0);b.n=(b.n||0)+1;b.streak=net<0?(b.streak||0)+1:0;bkLog(b,'club',net);b.reg=null;(b.done=b.done||[]).push(T.gid);if(b.done.length>30)b.done.shift();
 bkToast(net>=0?L3(`🏆 +${eurF(net)} sur votre bankroll`,`🏆 +${eurF(net)} to your bankroll`,`🏆 +${eurF(net)} a tu bankroll`):L3(`Bilan : ${eurF(net)} sur votre bankroll`,`Result: ${eurF(net)} on your bankroll`,`Balance: ${eurF(net)} en tu bankroll`));}
// ---- bouton « Recaver » quand on n'a plus de jetons en cash game avec la bankroll ----
function bkRbNeed(T){if(!T||T.over||!T.cash)return false;const x=T.seats[0];if(!x||x.out)return false;if(T.bank&&!T.club)return x.stack<T.bl[1]&&!(T.s&&T.s.phase==='bet');return!!(T.club&&T.pre&&x.sit0);}
function bkRbCost(T){if(T.club&&T.pre&&T.pre.club)return Math.round((T.rules?T.rules.price:0)*100);return T.bl[1]*(T.cave||100);}
function bkRbAfford(T){const b=bkLoad(),c=bkRbCost(T);if(T.bank&&!T.club)return b.bal>=Math.min(c,Math.max(T.bl[1]*20,1));if(T.pre&&T.pre.club)return b.bal>=c;const x=T.seats[0];return b.bal-Math.max(0,(x.buy||1)-1)*c>=c;}
function bkRbCheck(T){if(bkRbNeed(T))bkRbShow(T);else{const el=$('rbuy');if(el)el.hidden=true;}}
function bkRbShow(T){let el=$('rbuy');if(!el){el=document.createElement('div');el.id='rbuy';el.className='rbuy';el.setAttribute('role','dialog');document.body.appendChild(el);}
 const c=bkRbCost(T),ok=bkRbAfford(T),b=bkLoad();el.hidden=false;
 el.innerHTML=`<div class="rb-card"><h3>${L3('Plus de jetons !','Out of chips!','¡Sin fichas!')}</h3><p>${ok?L3(`Recavez-vous pour rester à la table. La cave de <b>${eurF(c)}</b> est prise sur votre bankroll (${eurF(b.bal)}).`,`Rebuy to stay at the table. The <b>${eurF(c)}</b> buy-in comes out of your bankroll (${eurF(b.bal)}).`,`Recompra para seguir en la mesa. La entrada de <b>${eurF(c)}</b> sale de tu bankroll (${eurF(b.bal)}).`):L3(`Votre bankroll (${eurF(b.bal)}) ne suffit plus pour une cave de ${eurF(c)}.`,`Your bankroll (${eurF(b.bal)}) is not enough for a ${eurF(c)} buy-in.`,`Tu bankroll (${eurF(b.bal)}) no alcanza para una entrada de ${eurF(c)}.`)}</p>
 <div class="rb-b">${ok?`<button type="button" class="big b-gold" id="rb-go">💶 ${L3('Recaver','Rebuy','Recomprar')} (${eurF(c)})</button>`:''}${!ok&&bkCanRefill(b)&&!(T.club)?`<button type="button" class="big b-gold" id="rb-ref">🎁 ${L3(`Recevoir ${eurF(BK_REF)} gratuits`,`Get ${eurF(BK_REF)} free`,`Recibir ${eurF(BK_REF)} gratis`)}</button>`:''}<button type="button" class="big b-dark" id="rb-q">${L3('Quitter la table','Leave the table','Dejar la mesa')}</button></div></div>`;
 $('rb-q').onclick=()=>{el.hidden=true;const q=$('quit');q.dataset.ok='1';q.click();delete q.dataset.ok;};
 const rf=$('rb-ref');if(rf)rf.onclick=()=>{const bb=bkLoad();if(bb.seat){bb.bal+=0;}if(bkCanRefill(Object.assign({},bb,{seat:null}))){bb.bal+=BK_REF;bb.last=Date.now();bkLog(bb,'refill',BK_REF);bkSave(bb);}bkRbShow(T);};
 const g=$('rb-go');if(g)g.onclick=()=>{g.disabled=true;el.hidden=true;
  if(T.bank&&!T.club){const bb=bkLoad(),x=T.seats[0],full=T.bl[1]*100,add=Math.min(full,bb.bal);if(!bb.seat||bb.seat.gid!==T.gid)return;bb.bal-=add;bb.seat.inv+=add;x.stack+=add;x.buy++;bb.seat.amt=x.stack;bkLog(bb,'rebuy',-add);bkSave(bb);(T.hist=T.hist||[]).unshift(L3(`Recave de ${eurF(add)} prise sur votre bankroll.`,`Rebuy of ${eurF(add)} taken from your bankroll.`,`Recompra de ${eurF(add)} tomada de tu bankroll.`));mNewHand();return;}
  const x=T.seats[0];if(T.club.host){x.rbReq=true;try{clubPush();}catch(e){}if(!T.s||T.s.phase!=='bet')setTimeout(()=>{if(MT===T)mNewHand();},200);}else if(typeof clSendA==='function')clSendA({t:'rb',h:T.s?T.s.h:0});
  bkToast(L3('💶 Recave demandée : vos jetons arrivent à la prochaine main.','💶 Rebuy requested: your chips arrive next hand.','💶 Recompra pedida: tus fichas llegan en la próxima mano.'));};}

// ================= tables entre amis (2 à 10 joueurs) =================
// Le créateur de la table fait tourner la partie (il distribue) ; chaque joueur reçoit ses cartes
// chiffrées avec une clé que lui seul partage avec le créateur (ECDH P-256 + AES-GCM).
let CL=null;
const clRand=()=>{const a=new Uint8Array(12);crypto.getRandomValues(a);return [...a].map(x=>x.toString(16).padStart(2,'0')).join('');};
// retour d'un joueur sous un nouvel identifiant (appli fermée de force) : il prouve son identité avec le jeton secret
// que l'hôte lui a remis chiffré ; ce jeton n'est jamais diffusé en clair
async function clRejoin(){const C=CL;if(!C||!C.r)return;
 if(!C.host){if(!C.rj||C.rc||C.rcBusy)return;let st=null;try{st=JSON.parse(localStorage.getItem('hu-sec-'+C.code)||'null');}catch(e){}
  if(!st||Date.now()-st.t>12*3600e3){C.rj=false;clubPres();return;}
  if(!C.hostPk)return;C.rcBusy=true;try{C.rc=await clEnc(C.hostPk,{sec:st.sec});C.rcK=C.hostPk.x;}catch(e){}C.rcBusy=false;if(CL===C)clubPres();return;}
 const T=MT;if(!T||!T.club)return;
 for(const p of C.peers){const pr=p.presence;if(!pr.rc||!pr.cid||!pr.pk||C.ban.has(pr.cid))continue;const key=pr.cid+':'+(pr.rc.ct||'').slice(0,16);if(C.rcSeen.has(key))continue;C.rcSeen.add(key);
  let d=null;try{d=await clDec(pr.pk,pr.rc);}catch(e){d=null;}if(CL!==C||MT!==T)return;
  const hs=d&&d.sec?await clSha(d.sec):null;if(CL!==C||MT!==T)return;
  const x=hs&&T.seats.find(q=>!q.kick&&q.rem!==null&&(q.sec===d.sec||q.sh===hs));/* jamais le siège de l'hôte lui-même */if(!x){C.rcFail.add(pr.cid);continue;}if(!x.sec)x.sec=d.sec;
  if(x.rem!==pr.cid||!clPkEq(x.pk,pr.pk)){if(x.rem&&x.rem!==pr.cid)C.retired.add(x.rem);x.rem=pr.cid;x.pk=pr.pk;x.spk=pr.spk;x.away=false;T.hist.unshift(`${x.name} vuelve a su sitio.`);mStep();clubPush();}}}
// un siège appartient à la clé publique de son joueur : l'identifiant de connexion seul ne suffit jamais
async function clSha(t){try{const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(t)));return[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');}catch(e){return'p:'+t;}}
const clPkEq=(a,b)=>!!(a&&b&&a.x===b.x&&a.y===b.y);
// identifiant du joueur : gardé après un rechargement ou une réouverture de l'appli (pour retrouver son siège),
// mais différent pour deux onglets ouverts en même temps
const clCid=(()=>{try{let c=sessionStorage.getItem('hu-cid');if(!c){let o=null;try{o=JSON.parse(localStorage.getItem('hu-cid3')||'null');}catch(e){}
  c=o&&o.c&&Date.now()-o.t>6000?o.c:Math.random().toString(36).slice(2,12);sessionStorage.setItem('hu-cid',c);}
 const beat=()=>{try{let o=null;try{o=JSON.parse(localStorage.getItem('hu-cid3')||'null');}catch(e){}if(!o||o.c===c||Date.now()-o.t>6000)localStorage.setItem('hu-cid3',JSON.stringify({c,t:Date.now()}));}catch(e){}};
 beat();setInterval(beat,2000);addEventListener('pagehide',()=>{try{const o=JSON.parse(localStorage.getItem('hu-cid3')||'null');if(o&&o.c===c)localStorage.setItem('hu-cid3',JSON.stringify({c,t:0}));}catch(e){}});return c;}catch(e){return Math.random().toString(36).slice(2,12);}})();
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function clIdb(val){return new Promise(res=>{try{const r=indexedDB.open('raw3bet',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>res(null);
 r.onsuccess=()=>{try{const tx=r.result.transaction('k',val?'readwrite':'readonly'),st=tx.objectStore('k'),q=val?st.put(val,'sig'):st.get('sig');q.onsuccess=()=>res(val?true:q.result||null);q.onerror=()=>res(null);}catch(e){res(null);}};}catch(e){res(null);}setTimeout(()=>res(null),1500);});}
async function clKeys(){if(!(window.crypto&&crypto.subtle))return null;try{const kp=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);const j=await crypto.subtle.exportKey('jwk',kp.publicKey);
 // clé de signature : chaque message du poker mental est signé par son auteur
 // elle est gardée dans l'appareil (IndexedDB) : après un rechargement, les autres reconnaissent toujours la même signature
 let sk=null,spk=null;const sv=await clIdb();if(sv&&sv.sk&&sv.spk&&sv.spk.x){sk=sv.sk;spk=sv.spk;}
 else try{const sp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);const js=await crypto.subtle.exportKey('jwk',sp.publicKey);sk=sp.privateKey;spk={x:js.x,y:js.y};await clIdb({sk,spk});}catch(e){}
 return{kp,pk:{x:j.x,y:j.y},sk,spk};}catch(e){return null;}}
async function clShared(pk){if(!CL.keys||!pk)return null;const k=pk.x+pk.y;if(CL.aes.has(k))return CL.aes.get(k);
 const p=(async()=>{const pub=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:pk.x,y:pk.y,ext:true},{name:'ECDH',namedCurve:'P-256'},false,[]);
  return crypto.subtle.deriveKey({name:'ECDH',public:pub},CL.keys.kp.privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);})();CL.aes.set(k,p);return p;}
async function clEnc(pk,obj){const key=await clShared(pk);if(!key)return{plain:obj};const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(obj)));return{iv:b64(iv),ct:b64(ct)};}
async function clDec(pk,e){if(!e)return null;if(e.plain)return e.plain;const key=await clShared(pk);if(!key)return null;const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:ub64(e.iv)},key,ub64(e.ct));return JSON.parse(new TextDecoder().decode(pt));}
// ---- entrée dans une salle ----
async function clubEnter(code,isHost,pre){if(link){link.close();link=null;}if(MT)mStop();if(CL)clubLeave(true);mForget();solo=false;G=null;bot=null;
 CL={code,host:isHost,pre:pre||null,trust:(()=>{try{return JSON.parse(sessionStorage.getItem('hu-trust-'+code)||'null');}catch(e){return null;}})(),ep:0,peers:[],aes:new Map(),keys:await clKeys(),snapV:0,last:null,pend:null,ban:new Set(),rcSeen:new Set(),rcFail:new Set(),retired:new Set(),rj:!isHost&&(()=>{try{const st=JSON.parse(localStorage.getItem('hu-sec-'+code)||'null');return!!(st&&Date.now()-st.t<12*3600e3);}catch(e){return false;}})(),rc:null,open:pre?true:!!me.clubOpen,bots:pre?0:CL&&CL.bots!=null?CL.bots:0,started:false,showOver:false};
 const room=await getRoom();if(!room){const w=$('netwarn');w.hidden=false;w.textContent="No hay conexión con el servidor de juego. Comprueba tu conexión a internet y vuelve a intentarlo.";CL=null;return;}
 const C=CL;C.t0=Date.now();C.tabOn=true;try{C.r=await room.join('c-'+code);}catch(e){C.err=(e&&e.code)||'x';CL=C;clubWaitUI();return;}
 C.r.on('s',m=>{if(!m.sameTab&&!C.host&&CL===C)clubSnap(m.data,m.peer);});
 C.r.on('a',m=>{if(!m.sameTab&&C.host&&CL===C)clubAct(m.data);});
 C.r.on('mp',m=>{if(!m.sameTab&&CL===C)clMpIn(m.data);});
 C.r.on('c',m=>{if(!m.sameTab&&CL===C&&m.data)clubChatIn(m.data);});
 C.r.on('v',m=>{if(!m.sameTab&&CL===C&&m.data)pttIn(m.data);});
 C.r.on('vt',m=>{if(!m.sameTab&&CL===C&&m.data)pttTx(m.data);});
 C.r.on('qp',m=>{if(!m.sameTab&&CL===C&&m.data)qpIn(m.data);});
 C.r.onPeers(c=>{if(CL!==C)return;C.peers=c.peers.filter(p=>!p.sameTab&&p.presence&&p.presence.app==='club1');clubPeers();});
 C.pic=picShare(C.r);clubPres();C.iv=setInterval(()=>{if(CL!==C)return;if(C.host&&C.last)C.r.emit('s',C.last).catch(()=>{});if(C.pend)clubSendPend();if(C.pendOf)clubSendPendOf();if(C.host){clOfferTick();clWatch();}else{clHostNote();clFailover();}clTick();if(C.pre&&!C.started&&!MT){if(C.host)salAuto();try{salTab();}catch(e){}}clWake(!!(MT&&MT.club&&!MT.over));if(!C.host&&C.rj&&!C.rc)clRejoin();if(MT&&MT.club&&MT.seats[0].offer)clOfferUI();pttUI();{const ct=$('ctab');if(ct&&ct.classList.contains('on')&&ctStarted())ctabUI();}},1000);
 clubWaitUI();if(!isHost)setTimeout(()=>{if(CL===C&&!MT)clubWaitUI();},9000);}
function clHostNote(){const C=CL;let n=$('cnote');const show=!!(C&&!C.host&&MT&&MT.club&&!MT.over&&!C.hostHere);if(!n){if(!show)return;n=document.createElement('div');n.id='cnote';n.className='cnote';n.setAttribute('role','status');document.body.appendChild(n);}if(show)n.textContent=navigator.onLine===false?"📵 Estás sin conexión. Comprueba tu conexión (wifi o datos móviles): la partida se reanuda en cuanto vuelvas a estar conectado. Tus fichas se conservan.":"⚠️ El anfitrión de la mesa se ha desconectado. Si no vuelve en unos veinte segundos, otro jugador se hará cargo de la mesa automáticamente. Tus fichas se conservan.";n.hidden=!show;}
// sauvegarde de la partie chez l'hôte : s'il recharge la page ou rouvre l'appli, la partie reprend
function clSave(){const C=CL,T=MT;if(!C||!C.host||!T||!T.club)return;try{if(T.over){localStorage.removeItem('hu-club-'+C.code);return;}
 localStorage.setItem('hu-club-'+C.code,JSON.stringify({at:Date.now(),v:C.snapV,open:C.open,bots:C.bots,ban:[...C.ban],T,sess:{dec:sess.dec,good:sess.good,hands:sess.hands}},(k,v)=>v instanceof Set?{__set:[...v]}:v));
 localStorage.setItem('hu-clast',JSON.stringify({code:C.code,t:Date.now(),host:1}));}catch(e){}}
function clSaved(code){try{const o=JSON.parse(localStorage.getItem('hu-club-'+code)||'null',(k,v)=>v&&v.__set?new Set(v.__set):v);if(!o||!o.T||o.T.over||Date.now()-o.at>12*3600e3)return null;return o;}catch(e){return null;}}
function clForget(code){try{localStorage.removeItem('hu-club-'+code);localStorage.removeItem('hu-clast');}catch(e){}}
async function clResume(code){const o=clSaved(code);await clubEnter(code,true);const C=CL;if(!o||!C||!C.host)return false;
 // la partie a-t-elle continué sans nous (hôte de secours) ? Alors notre sauvegarde est périmée : on revient comme joueur
 await new Promise(r=>setTimeout(r,2500));if(CL!==C)return false;const ep0=o.T.ep||0;
 if(C.peers.some(p=>{const q=p.presence;return q.cid!==clCid&&((q.host&&q.started&&(q.ep||0)>ep0)||(!q.host&&(q.sep||0)>ep0));})){C.stepping=true;clStepDown(o.T);return false;}
 C.ep=ep0;C.resumeT=Date.now();C.started=true;C.open=!!o.open;C.bots=o.bots||0;o.ban.forEach(x=>C.ban.add(x));C.snapV=(o.v||0)+50;clubPres();
 MT=o.T;MT.club={host:true};Object.assign(sess,{list:[]},o.sess||{});mResKey='';mCoachKey='';mLastKey='';const T=MT,s=T.s;
 for(const x of T.seats)if(x.rem)x.away=true;// ils redeviennent présents dès que leur appli se manifeste
 $('cwait').hidden=true;$('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=true;$('o-voxl').hidden=true;$('chat').hidden=false;$('emos').hidden=true;syncOpts();applyLook();
 clubPeers();if(s&&s.mp&&s.phase==='bet'){clVoidHand(T,"Mano anulada: el anfitrión ha recargado la página durante un reparto seguro. Se devuelven las apuestas.");}else if(!s||s.phase!=='bet')mNewHand();else{s.turnAt=Date.now();if(s.runout||s.toAct<0){mRender();mBotT=setTimeout(()=>{if(MT===T)mEndStreet();},900);}else mStep();}clubPush();return true;}
// ---- hôte de secours : si le créateur disparaît, le premier joueur présent (ordre des sièges) reprend la table ----
// Il ne connaît pas les cartes cachées de la main en cours : cette main est annulée et chacun récupère ses mises.
function clFailover(){const C=CL,d=C&&C.lastD;if(!C||C.host||!d||!MT||!MT.club||MT.over||C.hostHere||!C.keys||(C.mtt&&MTC&&MTC.S&&(MTC.S.ph!=='run'||!MTC.S.TB[C.mtt.k]||MTC.S.TB[C.mtt.k].brk||!MTC.S.TB[C.mtt.k].on))){if(C)C.goneAt=0;return;}
 // un téléphone coupé du réseau ne voit plus personne : il ne doit pas se croire seul et prendre la table
 if(navigator.onLine===false||!(C.r&&C.r.connected&&C.r.connected())||!C.peers.some(p=>p.presence&&p.presence.cid!==clCid&&!p.presence.host)&&d.T.seats.filter(x=>!x.bot&&!x.kick&&x.rem!==null).length>1){C.goneAt=0;return;}
 if(!C.goneAt){C.goneAt=Date.now();return;}
 const here=(x,c)=>c===clCid?clPkEq(x.pk,C.keys.pk):C.peers.some(p=>p.presence.cid===c&&clPkEq(p.presence.pk,x.pk));
 const cand=d.T.seats.map((x,j)=>!x.bot&&!x.kick&&d.cids[j]&&x.rem!==null&&here(x,d.cids[j])?[d.cids[j],x.out?1:0]:null).filter(Boolean).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);// un joueur encore en jeu reprend en priorité
 const k=cand.indexOf(clCid);if(k>=0&&Date.now()-C.goneAt>=20000+15000*k)clTakeOver(d);}// si le premier ne répond pas (téléphone en veille), le suivant prend le relais
function clTakeOver(d){const C=CL;if(!C||C.host)return;if(!d.T.seats.some(x=>x&&x.rem===clCid&&clPkEq(x.pk,C.keys.pk)))return;C.host=true;C.goneAt=0;
 const T=JSON.parse(JSON.stringify(d.T),(k,v)=>v&&v.__set?new Set(v.__set):v);let st=null;try{st=JSON.parse(localStorage.getItem('hu-sec-'+C.code)||'null');}catch(e){}
 if(st&&st.cid!==clCid)st=null;
 T.seats.forEach((x,j)=>{if(x.bot)return;if(x.rem===clCid&&clPkEq(x.pk,C.keys.pk)){x.rem=null;x.pk=C.keys.pk;x.spk=C.keys.spk;x.away=false;if(st&&st.sec)x.sec=st.sec;}else if(x.rem===null){x.rem=d.cids[j]||null;x.away=true;if(!x.rem)x.kick=true;}else if(!x.kick)x.away=!C.peers.some(p=>p.presence.cid===x.rem&&clPkEq(p.presence.pk,x.pk));});
 const s=T.s;let voided=false;if(s&&s.phase!=='done'){T.seats.forEach((x,j)=>{x.stack+=(s.contrib&&s.contrib[j])||0;});voided=true;}
 if(s&&s.phase!=='done')T.s=null;{const k=T.seats.findIndex(x=>x.rem===null&&!x.bot&&!x.kick&&clPkEq(x.pk,C.keys.pk));if(k>0){const ov=T.over;clRot(T,k);T.over=ov;}}// le nouvel hôte s'installe au siège du bas
 T.ep=(T.ep||0)+1;C.ep=T.ep;T.club={host:true};delete T.view;delete T.showOver;
 const me0=T.seats.find(x=>x.rem===null&&!x.bot);T.hist=T.hist||[];T.hist.unshift(`El anfitrión ha dejado la mesa: ${me0?me0.name:'un jugador'} se hace cargo.${voided?' La mano en curso se anula y se devuelven las apuestas.':''}`);
 if(Array.isArray(T.ban))T.ban.forEach(c=>C.ban.add(c));C.started=true;C.snapV=(d.v||0)+100;C.g=d.g;C.pend=null;C.pendOf=null;
 try{sessionStorage.setItem('hu-chost-'+C.code,'1');localStorage.setItem('hu-chost-'+C.code,'1');}catch(e){}
 mStop();MT=T;mResKey='';mCoachKey='';mLastKey='';$('game').classList.add('on','multi');const n=$('cnote');if(n)n.hidden=true;const o=$('offer');if(o)o.hidden=true;
 clubPres();clubPeers();if(!T.s||T.s.phase!=='bet')mNewHand();else mStep();clubPush();if(typeof toast==='function')toast('Te haces cargo de la mesa: el anfitrión se ha ido.');}
// un autre hôte (plus récent) tient déjà la table : on redevient simple joueur, avec son jeton secret pour garder sa place
function clStepDown(T){const C=CL;if(!C)return;const code=C.code;try{if(T&&T.seats){const me0=T.seats.find(x=>x.rem===null&&!x.bot);sessionStorage.setItem('hu-trust-'+code,JSON.stringify({h:me0&&me0.spk?me0.spk.x:'',ep:T.ep||0,s:T.seats.filter(x=>!x.bot&&!x.kick&&x.spk).map(x=>x.spk.x)}));}const hs=localStorage.getItem('hu-hsec-'+code);if(hs)localStorage.setItem('hu-sec-'+code,hs);localStorage.removeItem('hu-hsec-'+code);localStorage.removeItem('hu-club-'+code);sessionStorage.removeItem('hu-chost-'+code);localStorage.removeItem('hu-chost-'+code);localStorage.setItem('hu-clast',JSON.stringify({code,t:Date.now()}));}catch(e){}
 try{C.r.leave();}catch(e){}setTimeout(()=>location.reload(),300);}
// chien de garde de l'hôte : une main ne doit jamais rester figée
function clWatch(){const C=CL,T=MT;if(!C||!C.host||!T||!T.club||T.over)return;const s=T.s;if(!s||s.phase!=='bet'||s.mpw){C.wdK=null;return;}
 const k=[s.h,s.n,s.street,s.board.length,s.toAct].join(':');if(k!==C.wdK){C.wdK=k;C.wdT=Date.now();return;}
 const x=s.toAct>=0?T.seats[s.toAct]:null,lim=!x?5000:x.bot?8000:x.away&&T.mtt?10000:(((T.rules&&T.rules.tm)||60)+(x.tb==null?MTB:x.tb))*1000+6000;
 if(Date.now()-C.wdT<lim)return;C.wdT=Date.now();if(!x)mEndStreet();else if(x.bot)mStep();else{const L=mLegalFor(s.toAct);mAct(s.toAct,L.toCall?'f':'k');}}
function clTick(){for(const e of document.querySelectorAll('#mseats .tmr')){const el=(Date.now()-+e.dataset.t)/1000,L=+e.dataset.l,B=+(e.dataset.b||0);let r=Math.ceil(L-el),bank=false;if(r<=0&&B>0){r=Math.ceil(L+B-el);bank=true;}r=Math.max(0,r);
 e.textContent=bank?'⏳'+r:r;e.title=bank?'Reserva de tiempo':'Tiempo para jugar';e.classList.toggle('low',!bank&&r<=10||bank&&r<=10);e.classList.toggle('bank',bank);}}
function clubPres(){if(!CL||!CL.r)return;CL.r.presence({app:'club1',host:CL.host,cid:clCid,nick:me.nick||'Jugador',av:me.av,lv:myLvl()||undefined,pk:CL.keys?CL.keys.pk:null,spk:CL.keys?CL.keys.spk:null,mp:CL.keys&&CL.keys.sk&&window.BigInt?1:undefined,rj:CL.rj?1:undefined,rc:CL.rc||undefined,started:CL.started,ep:CL.host?CL.ep||0:0,sep:CL.host?undefined:CL.sep||0,ban:CL.host?[...CL.ban]:undefined,sit:CL.host?undefined:1,sw:CL.host&&CL.pre?CL.t0:undefined,bk:CL.host&&!CL.pre&&me.clubBank?1:undefined,seat:Number.isInteger(CL.seatW)?CL.seatW:undefined,smax:CL.host?clStr().seats:undefined,bots:CL.host?CL.bots||0:undefined,smode:CL.host?clStr().seatMode:undefined}).catch(e=>{if(e&&e.code==='not_permitted'){CL.err='not_permitted';netProblem();if(!CL.host)clubWaitUI();}});}
function clubLeave(silent){const C=CL;if(!C)return;if(C.pre||(bkLoad().reg||{}).club)try{bkUnreg();setTimeout(()=>{try{saleUI();bkUI();}catch(e){}},50);}catch(e){}clWake(false);try{pttStop(true);PTT.q=[];if(PTT.au)PTT.au.pause();const w=$('pttw');if(w)w.hidden=true;const f=$('pttfeed');if(f)f.hidden=true;}catch(e){}setTimeout(()=>{try{ctabUI();}catch(e){}},0);clearInterval(C.iv);C.pic&&C.pic.stop();setTimeout(lobbySoon,0);try{C.r&&C.r.leave&&C.r.leave();}catch(e){}CL=null;clHostNote();if(!silent)$('cwait').hidden=true;}
const clHuman=()=>{const C=CL,list=[{cid:clCid,nick:me.nick||'Jugador',av:me.av,pk:C.keys?C.keys.pk:null,spk:C.keys?C.keys.spk:null,me:1}];const seen=new Set([clCid]);
 for(const p of C.peers){const pr=p.presence;if(pr.host||!pr.cid||seen.has(pr.cid)||(C.ban&&C.ban.has(pr.cid)))continue;seen.add(pr.cid);let nk=String(pr.nick||'Jugador').slice(0,16);for(let q=2;list.some(o=>o.nick===nk);q++)nk=String(pr.nick||'Jugador').slice(0,13)+' '+q;list.push({cid:pr.cid,nick:nk,av:avOk(pr.av)?pr.av:'a0',pk:pr.pk,spk:pr.spk,peer:p.peer,seat:Number.isInteger(pr.seat)?pr.seat:undefined});}list[0].seat=Number.isInteger(C.seatW)?C.seatW:undefined;return list;};
function clubPeers(){const C=CL;if(!C)return;clRejoin();
 if(C.host){const now=Date.now(),others=C.peers.filter(p=>p.presence.cid!==clCid);
  if(!others.length){if(!C.aloneSince)C.aloneSince=now;}else{if(C.aloneSince&&now-C.aloneSince>12000)C.wasAway=now;C.aloneSince=0;}
  const away=(C.wasAway&&now-C.wasAway<60000)||(C.resumeT&&now-C.resumeT<30000);
  const seatK=new Set(MT&&MT.club?MT.seats.filter(x=>!x.bot&&!x.kick&&x.rem&&x.spk).map(x=>x.spk.x):[]);
  const other=C.peers.find(p=>{const q=p.presence;return q.host&&q.cid!==clCid&&q.started&&q.spk&&seatK.has(q.spk.x)&&((q.ep||0)>(C.ep||0)||away);});// celui qui était coupé du réseau laisse la main à l'hôte resté en ligne
  if(other&&away&&!C.stepping){C.stepping=true;clStepDown(MT);return;}
  if(MT&&MT.club){for(const x of MT.seats)if(x.rem&&!x.kick){const p=C.peers.find(q=>q.presence.cid===x.rem&&(x.pk?clPkEq(q.presence.pk,x.pk):true));const away=!p;if(away!==!!x.away){x.away=away;if(!away)x.mpFail=0;if(p&&!x.pk&&p.presence.pk)x.pk=p.presence.pk;mStep();}}
   const T=MT;if(!T.over&&(!T.s||T.s.phase!=='bet')&&mAlive().length<2&&clJoinable(T))setTimeout(()=>{if(MT===T&&(!T.s||T.s.phase!=='bet'))mNewHand();},500);lobbySoon();}
  else{clubWaitUI();salAuto();}}
 else{const hp=C.peers.filter(p=>p.presence.host),h=C.trust?hp.find(p=>p.presence.spk&&p.presence.spk.x===C.trust.h):hp.sort((a,b)=>((b.presence.ep||0)-(a.presence.ep||0)))[0];
  if(h&&Array.isArray(h.presence.ban)&&h.presence.ban.includes(clCid)){clubKicked();return;}if(!C.trust)C.hostPk=h?h.presence.pk:null;if(C.rc&&C.hostPk&&C.rcK!==C.hostPk.x){C.rc=null;clRejoin();}C.hostHere=!!h;if(h)C.trustSeen=Date.now();clHostNote();if(!MT)clubWaitUI();else{const n=$('cnote');if(n)n.hidden=C.hostHere;}if(C.pre)salTakeover();}}
// ---- salle d'attente ----
function clubWaitUI(){const C=CL,w=$('cwait');if(!C||!w)return;w.hidden=false;$('wait').hidden=true;if(C.pre){w.innerHTML=`<p class="note">${salName(C.pre)} : ${L3('vous êtes inscrit. Touchez « Voir la table » en bas de l\'écran pour suivre les inscriptions.','you are registered. Tap “View table” at the bottom of the screen to follow registrations.','estás inscrito. Toca «Ver la mesa» abajo para seguir las inscripciones.')}</p>`;try{ctabUI();}catch(e){}return;}
 const url=(BASE.startsWith('http')?BASE:location.href.split('#')[0])+'#c-'+C.code;
 if(C.host){const H=clHuman(),S=clStr(),tot=Math.min(S.seats,H.length+C.bots),R=clRules(),cash=clCashM();
  w.innerHTML=`<div class="linkbox"><input type="text" id="clink" readonly aria-label="Lien d'invitation" value="${url}"><button class="chip" id="ccopy">Copiar</button></div>
  <p class="note">Envía este enlace a tus amigos (hasta ${S.seats-1} invitados). O dales simplemente el código: <b class="bigcode">${C.code}</b></p>
  <div class="cpl">${H.map(p=>`<div class="cpp"><span class="cav">${FACES.svg(p.av)}</span><b></b>${p.me?'<small>tú</small>':''}</div>`).join('')}${Array(Math.max(0,tot-H.length)).fill('<div class="cpp bot"><span class="cav">🤖</span><b>Bot</b></div>').join('')}</div>
  <div class="f">Qui peut venir ?<div class="chips" id="copen"></div><small class="note">${C.open?'🌍 Mesa abierta: aparece en «Mesas abiertas» para todos los jugadores de la app, que pueden sentarse.':'🔒 Mesa privada: solo pueden entrar quienes tengan el enlace o el código.'}</small></div>
  <div class="f">💶 ${L3('Argent fictif','Play money','Dinero ficticio')}<div class="chips" id="cbank"></div><small class="note">${me.clubBank?L3(`Chaque joueur paie l'entrée (et ses recaves) avec sa bankroll, et y reçoit ses gains à la fin : ${clMoney(R.price)} l'entrée.`,`Each player pays the entry (and rebuys) from their bankroll and gets their winnings back into it at the end: ${clMoney(R.price)} per entry.`,`Cada jugador paga la entrada (y sus recompras) con su bankroll y recibe allí sus ganancias al final: ${clMoney(R.price)} la entrada.`):L3('Comptes pour rire : la bankroll de chacun n\'est pas touchée.','Just for fun: nobody\'s bankroll is touched.','Cuentas de broma: no se toca el bankroll de nadie.')}</small></div>
  ${C.open?`<div class="f">🤖 ${L3('Robots','Bots','Bots')}<small class="note">${L3('Table ouverte : uniquement des joueurs humains, pas de robots.','Open table: human players only, no bots.','Mesa abierta: solo jugadores humanos, sin bots.')}</small></div>`:`<div class="f">Bots para completar la mesa<div class="chips" id="cbots"></div></div>`}
  <div class="f">Type de partie<div class="chips" id="cmode"></div></div>
  <div class="f">Temps pour jouer<div class="chips" id="ctm"></div></div>
  <div class="f money"><span>💶 Prix d'entrée par joueur</span><div class="chips" id="cprice"></div><label class="mny">Autre montant <input type="text" id="cpricei" inputmode="decimal" placeholder="ex. 7,50" value="${[5,10,20,50].includes(R.price)?'':String(R.price).replace('.',',')}"> €</label></div>
  <div class="f">${L3('Places à la table','Seats at the table','Plazas en la mesa')}<div class="chips" id="cseats"></div><small class="note">${L3('La table est dessinée pour ce nombre de places.','The table is drawn for this number of seats.','La mesa se dibuja para este número de plazas.')}</small></div>
  <div class="f">${L3('Choix des places','Seating','Elección de sitio')}<div class="chips" id="cseatm"></div><small class="note">${S.seatMode==='draw'?L3('Les places sont tirées au sort au lancement, comme en tournoi.','Seats are drawn at random at the start, as in tournaments.','Los sitios se sortean al empezar, como en los torneos.'):L3('Sur la table, chacun touche la place libre où il veut s\'asseoir.','On the table, everyone taps the free seat they want.','En la mesa, cada uno toca el sitio libre que quiere.')}</small></div>
  ${cash?`<div class="f">${L3('Blindes','Blinds','Ciegas')}<div class="chips" id="cbl"></div><label class="mny">${L3('Autres','Other','Otras')} <input type="number" id="cbl1" min="1" max="100000" value="${me.bl[0]}" style="width:84px" aria-label="${L3('Petite blinde','Small blind','Ciega pequeña')}"> / <input type="number" id="cbl2" min="2" max="200000" value="${me.bl[1]}" style="width:84px" aria-label="${L3('Grosse blinde','Big blind','Ciega grande')}"></label></div>
  <div class="f">${L3('Cave : tapis de chaque joueur','Buy-in: each player\'s stack','Entrada: stack de cada jugador')}<div class="chips" id="ccave"></div></div>`
  :`<div class="f">${L3('Structure du tournoi','Tournament structure','Estructura del torneo')}<div class="chips" id="cstr"></div><small class="note">${S.pid==='custom'?L3('Votre structure sur mesure.','Your custom structure.','Tu estructura personalizada.'):L3(...CLS[S.pid].d)}</small>
  <div class="clsum"><b>${clStrName(S)}</b> · ${fmt(S.stack)} ${L3('jetons','chips','fichas')} · ${S.lvM>0?S.lvM+' min':S.speed+' '+L3('mains','hands','manos')} ${L3('par niveau','per level','por nivel')} · ${S.anteT==='bb'?L3('ante BB','BB ante','ante BB'):S.anteT==='classic'?L3('antes','antes','antes'):L3('sans ante','no ante','sin ante')} · ${L3('payés','paid','pagados')} ${(p=>p.join(' / ')+' %'+(S.pay&&S.pay!=='auto'&&p.length<+S.pay?L3(` (vous avez choisi ${S.pay} places : il faut au moins ${+S.pay+1} joueurs humains)`,` (you chose ${S.pay} places: needs at least ${+S.pay+1} human players)`,` (elegiste ${S.pay} puestos: hacen falta al menos ${+S.pay+1} jugadores humanos)`):''))(clPaid(S,H.length))}
  <details><summary>${L3('Voir les niveaux','Show levels','Ver los niveles')}</summary><ol class="cllv">${S.lvs.slice(0,14).map(l=>`<li>${clLvTxt(l)}</li>`).join('')}</ol></details></div>
  <div class="f" style="margin-top:8px">${L3('Places payées (entre joueurs humains)','Paid places (among human players)','Puestos pagados (entre jugadores humanos)')}<div class="chips" id="cpay"></div></div>
  <button type="button" class="chip" id="cstre" style="margin-top:8px">✏️ ${L3('Créer ma structure (tout personnaliser)','Create my structure (customize everything)','Crear mi estructura (personalizarlo todo)')}</button></div>`}
  ${!cash&&R.rb!==0?`<div class="f money"><span>🔁 Precio de una recompra${R.ao?' (y del add-on)':''}</span><div class="chips" id="crbp"></div><label class="mny">Otra cantidad <input type="text" id="crbpi" inputmode="decimal" placeholder="p. ej. 5" value="${R.rbp!=null&&![R.price,5,10,20].includes(R.rbp)?String(R.rbp).replace('.',','):''}"> €</label></div>`:''}
  <div class="mnysum">${cash?`Una entrada = <b>${clMoney(R.price)}</b> = ${fmt(me.bl[1]*(S.cave||100))} fichas. Cada recompra cuesta también ${clMoney(R.price)}.`:`Entrada <b>${clMoney(R.price)}</b> = ${fmt(S.stack)} fichas${R.rb!==0?` · recompra <b>${clMoney(clRbp(R))}</b> = ${fmt(S.stack)} fichas`:''}. Al final, la app calcula exactamente quién debe cuánto a quién.`}</div>
  ${cash?`<p class="note">Cash game: ciegas ${me.bl[0]}/${me.bl[1]}, entrada de ${fmt(me.bl[1]*(S.cave||100))} fichas. Un jugador que se queda sin fichas recompra automáticamente; cada recompra se contabiliza.</p>`:`<div class="f">Recompras (cuando te quedas sin fichas)<div class="chips" id="crb"></div></div>${R.rb!==0?`<div class="f">Recompras posibles durante<div class="chips" id="crbl"></div></div><div class="f">Add-on al final de las recompras<div class="chips" id="cao"></div></div>`:''}`}
  <p class="note">Vous distribuez les cartes : votre appareil mélange et chiffre les cartes de chaque joueur, eux seuls voient les leurs à l'écran. À la fin, le bilan montre qui est en positif et qui est en négatif.</p>
  <p class="note"><b>Important :</b> gardez cette page ouverte et l'écran allumé. Si vous passez dans une autre appli (pour envoyer le lien), revenez ensuite ici : vos amis ne peuvent entrer que quand vous êtes sur la page.</p>
  ${H.length<2?`<p class="note">${tot>=2?(C.open?'Puedes empezar ya: los jugadores que lleguen se sentarán en la siguiente mano.':'Empieza en cuanto lleguen tus amigos, o añade bots para jugar mientras esperas.'):'Esperando al menos a un amigo, o añade un bot.'}</p>`:''}<button class="big b-gold" id="cstart" ${tot>=2?'':'disabled'}>${tot<2?'Esperando a un 2.º jugador…':'Empezar la partida ('+tot+' jugadores)'}</button>`;
  [...w.querySelectorAll('.cpp b')].forEach((b,k)=>{if(H[k])b.textContent=H[k].nick;});
  [...w.querySelectorAll('.cpp')].forEach((el,k)=>{const h=H[k];if(!h||h.me)return;const x=document.createElement('button');x.type='button';x.className='cpx';x.textContent='×';x.title='Quitar a '+h.nick;x.setAttribute('aria-label','Quitar a '+h.nick);x.onclick=()=>{if(!confirm('¿Quitar a '+h.nick+' de la mesa?'))return;C.ban.add(h.cid);clubPres();clubWaitUI();};el.appendChild(x);});
  {const el=$('copen');for(const[v,l]of[[false,'🔒 Privada'],[true,'🌍 Abierta']]){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=l;b.setAttribute('aria-pressed',String(C.open===v));b.onclick=()=>{C.open=v;me.clubOpen=v;if(v)C.bots=0;saveMe();clubWaitUI();clubPres();try{ctabUI();}catch(e){}};el.appendChild(b);}}lobbySoon();
  const bc=$('cbots');if(bc)for(let k=0;k<=S.seats-1;k++){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=k;b.setAttribute('aria-pressed',String(C.bots===k));b.disabled=H.length+k>S.seats;b.onclick=()=>{C.bots=k;clubWaitUI();clubPres();};bc.appendChild(b);}
  const ch=(id,items,get,set)=>{const el=$(id);if(!el)return;for(const[v,l]of items){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=l;b.setAttribute('aria-pressed',String(get()===v));b.onclick=()=>{set(v);saveMe();clubWaitUI();clubPres();ctabUI();};el.appendChild(b);}};
  const setR=(k,v)=>{me.clubR=Object.assign(clRules(),{[k]:v});};
  ch('cbank',[[false,L3('Sans bankroll','No bankroll','Sin bankroll')],[true,L3('💶 Avec la bankroll','💶 With the bankroll','💶 Con el bankroll')]],()=>!!me.clubBank,v=>{me.clubBank=v;lobbySoon();});
  ch('cmode',[['t','Torneo'],['c','Cash game']],()=>me.mode==='c'?'c':'t',v=>me.mode=v);
  ch('ctm',[[15,'15 s'],[30,'30 s'],[60,'60 s']],()=>R.tm||30,v=>setR('tm',v));
  ch('cprice',[[5,'5 €'],[10,'10 €'],[20,'20 €'],[50,'50 €']],()=>R.price,v=>setR('price',v));
  ch('crbp',[[null,'Mismo precio'],[5,'5 €'],[10,'10 €'],[20,'20 €']],()=>R.rbp==null||R.rbp===R.price?null:R.rbp,v=>setR('rbp',v));
  const setS=(k,v)=>{me.clubS=Object.assign({},CLS0,me.clubS||{},{[k]:v});};
  ch('cseats',[2,3,4,5,6,7,8,9,10].map(n=>[n,n===2?L3('2 (tête-à-tête)','2 (heads-up)','2 (cara a cara)'):String(n)]),()=>S.seats,v=>{setS('seats',v);C.bots=Math.max(0,Math.min(C.bots,v-H.length));});
  ch('cseatm',[['choice',L3('🪑 Au choix','🪑 Free choice','🪑 A elección')],['draw',L3('🎲 Tirage au sort','🎲 Random draw','🎲 Sorteo')]],()=>S.seatMode,v=>setS('seatMode',v));
  ch('cstr',[...Object.keys(CLS).map(k=>[k,L3(...CLS[k].n)]),...(S.pid==='custom'?[['custom','✏️ '+L3('Sur mesure','Custom','Personalizada')]]:[])],()=>S.pid,v=>{setS('pid',v);if(CLS[v]&&CLS[v].rules)me.clubR=Object.assign(clRules(),CLS[v].rules);});
  ch('cbl',[[[1,2],'1 / 2'],[[5,10],'5 / 10'],[[25,50],'25 / 50'],[[50,100],'50 / 100'],[[100,200],'100 / 200']].map(x=>[x[0].join('/'),x[1]]),()=>me.bl.join('/'),v=>{me.bl=v.split('/').map(Number);});
  ch('ccave',[[50,'50 BB'],[100,'100 BB'],[200,'200 BB']].map(x=>[x[0],x[1]+' = '+fmt(me.bl[1]*x[0])]),()=>S.cave||100,v=>setS('cave',v));
  {const b1=$('cbl1'),b2=$('cbl2');if(b1&&b2){const go=()=>{const a=Math.round(+b1.value),b=Math.round(+b2.value);if(a>0&&b>=a&&b<=200000){me.bl=[a,b];saveMe();clubWaitUI();}};b1.onchange=go;b2.onchange=go;}}
  ch('cpay',[['auto',L3('Automatique','Automatic','Automático')],['1',L3('Le gagnant prend tout','Winner takes all','El ganador se lo lleva todo')],['2','65 / 35 %'],['3','50 / 30 / 20 %']],()=>S.pay||'auto',v=>setS('pay',v));
  if($('cstre'))$('cstre').onclick=()=>clStrEdit();
  {const num=(id,k)=>{const i=$(id);if(!i)return;i.onchange=()=>{const v=Math.round(parseFloat(String(i.value).replace(',','.'))*100)/100;if(v>0&&v<100000){setR(k,v);saveMe();clubWaitUI();}};};num('cpricei','price');num('crbpi','rbp');}
  ch('crb',[[0,'No'],[1,'1'],[2,'2'],[3,'3'],[-1,'Ilimitadas']],()=>R.rb,v=>setR('rb',v));
  ch('crbl',[[2,'2 niveles'],[4,'4 niveles'],[6,'6 niveles']],()=>R.rbLv,v=>setR('rbLv',v));
  ch('cao',[[true,'Sí'],[false,'No']],()=>R.ao,v=>setR('ao',v));
  $('ccopy').onclick=()=>{try{navigator.clipboard.writeText(url).then(()=>{$('ccopy').textContent='¡Copiado!';},()=>$('clink').select());}catch(e){$('clink').select();}};
  $('cstart').onclick=()=>clubNewGame();w.insertAdjacentHTML('afterbegin','<button type="button" class="big b-gold" id="cseat" style="margin-bottom:10px">🪑 Ver mi mesa</button>');$('cseat').onclick=()=>{C.tabOn=true;ctabUI();};ctabUI();}
 else{if(C.watch){clubWatchNote(C.watch);return;}const late=Date.now()-(C.t0||0)>8000;const st=C.err==='not_permitted'?'<b>Acceso de solo lectura.</b> Tu cuenta puede ver esta página, pero no jugar online. El creador debe invitarte por e-mail con el permiso «Editor» (menú Compartir); después, vuelve a abrir el enlace.':C.err?'<b>No se puede conectar a la mesa.</b> Comprueba tu conexión a internet y vuelve a abrir el enlace.':C.hostHere?'✅ Conectado a la mesa. Esperando a que el creador empiece la partida…':late?'<b>El creador de la mesa no está en la página.</b> Debe mantener abierta la página del póker, con la pantalla encendida, en la pantalla «Envía el enlace a tus amigos». En cuanto vuelva, te conectarás automáticamente.':'Conectando con la mesa…';
  C.stTxt=st;setTimeout(ctabUI,0);
  w.innerHTML=`<p class="note">${st}</p><div class="cpl">${clHuman().length?'':''}</div><p class="note">El creador de la mesa reparte las cartas desde su dispositivo; tus cartas te llegan cifradas.</p>`;}}

// ---- la table d'attente : on est assis tout de suite, les amis apparaissent à leur place ----
const ctEsc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function ctUrl(){const C=CL;return(BASE.startsWith('http')?BASE:location.href.split('#')[0])+'#c-'+C.code;}
function ctHostPr(){const C=CL;const hp=C&&C.peers.find(p=>p.presence&&p.presence.host);return hp?hp.presence:null;}
function ctSeatsN(){const C=CL;if(!C)return 6;if(C.host)return clStr().seats;const h=ctHostPr();return h&&+h.smax>=2&&+h.smax<=10?+h.smax:10;}
function ctPlayers(){const C=CL;if(!C)return[];const SN=ctSeatsN(),H=clHuman().map(h=>({nick:h.nick,av:h.av,me:!!h.me,seat:h.seat}));
 if(C.host){for(let k=0;k<C.bots&&H.length<SN;k++)H.push({nick:'Bot',bot:1});return H;}
 const hp=ctHostPr();if(hp){H.splice(0,0,{nick:String(hp.nick||'Anfitrión').slice(0,16),av:avOk(hp.av)?hp.av:'a0',host:1,seat:Number.isInteger(hp.seat)?hp.seat:undefined});for(let k=0;k<Math.min(9,+hp.bots||0)&&H.length<SN;k++)H.push({nick:'Bot',bot:1});}return H;}
function ctStarted(){return!!(MT&&MT.club)||$('game').classList.contains('on');}
function ctabUI(){const C=CL;let el=$('ctab');const bar=$('mytbl');
 if(!C||ctStarted()||C.watch){if(el)el.classList.remove('on');if(bar)bar.hidden=true;return;}
 const P=ctPlayers(),n=P.length,hum=P.filter(p=>!p.bot).length,hostNm=C.host?'':(P.find(p=>p.host)||{}).nick;
 const okConn=C.host||P.some(p=>p.host);
 const stat=C.host?(n>=2?`${n} jugadores en la mesa · listo para empezar`:'Esperando jugadores…'):(C.err||!okConn?(C.stTxt||'Conectando con la mesa…'):`Esperando a que ${hostNm||'el creador'} empiece la partida`);
 // bandeau « Ma table » partout dans l'appli
 if(!bar){const b=document.createElement('div');b.id='mytbl';b.setAttribute('role','status');document.body.appendChild(b);}
 const B=$('mytbl');B.hidden=!!C.tabOn;B.innerHTML=`<span class="mtd ${okConn?'ok':''}"></span><span class="mtx"><b>${C.host?'Tu mesa':'Mesa'} ${C.code}</b><small>${stat.replace(/<[^>]+>/g,'')}</small></span><button type="button" class="chip rsm" id="mt-go">Ver la mesa</button>`;
 $('mt-go').onclick=()=>{C.tabOn=true;ctabUI();};
 if(!C.tabOn){if(el)el.classList.remove('on');return;}
 if(!el){el=document.createElement('div');el.id='ctab';el.setAttribute('role','dialog');el.setAttribute('aria-label','Tu mesa');document.body.appendChild(el);}
 const S=ctSeatsN(),hpr=C.host?null:ctHostPr(),choose=(C.host?clStr().seatMode:(hpr&&hpr.smode)||'choice')!=='draw',pos=k=>{const a=Math.PI/2+2*Math.PI*k/S;return[50+44*Math.cos(a),50+(S<=3?36:43)*Math.sin(a)];};
 const map=clSeatMap(P,S);const seats=[];for(let k=0;k<S;k++){const p=map[k],[x,y]=pos(k);seats.push(p?`<div class="cts${p.me?' me':''}" style="left:${x}%;top:${y}%"><span class="cav">${p.bot?'🤖':FACES.svg(p.av)}</span><b>${ctEsc(p.nick)}</b>${p.me?'<small>tú</small>':p.host?'<small>anfitrión</small>':''}</div>`:`<button type="button" class="cts free" data-k="${k}" style="left:${x}%;top:${y}%"><span class="cav">${choose?'🪑':'+'}</span><small>${choose?L3('S\'asseoir ici','Sit here','Sentarse aquí'):'Invitar'}</small></button>`);}
 el.innerHTML=`<div class="ctw"><div class="cth"><div><small>${C.open?'🌍 Mesa abierta a todos':'🔒 Mesa privada'} · código <b>${C.code}</b></small><h2>${C.host?'Tu mesa':'Mesa de '+ctEsc(hostNm||'tu amigo')}</h2></div><button class="x" id="ct-x" aria-label="Minimizar">✕</button></div>
 <div class="ctf">${seats.join('')}<div class="ctc"><b>${stat}</b><small>${C.host?(n>=2?''+(clCashM()?'Empieza cuando quieras: quien llegue después se sienta en la mano siguiente.':'Empieza cuando todos estén.')+'':'Invita a tus amigos o añade un bot para jugar mientras esperas.'):'Tus cartas llegarán cifradas: solo tú las verás.'}</small></div></div>
 <div class="ctb">${C.host?`<button type="button" class="big b-gold" id="ct-go" ${n>=2?'':'disabled'}>${n>=2?'▶ Empezar la partida ('+n+' jugadores)':'Esperando a un 2.º jugador…'}</button>\n  <div class="ctr"><button type="button" class="chip" id="ct-inv">📤 Invitar</button><button type="button" class="chip" id="ct-bot" ${n>=S?'disabled':''}>🤖 + Bot</button>${C.bots?'<button type="button" class="chip" id="ct-botm">🤖 − Bot</button>':''}<button type="button" class="chip" id="ct-set">⚙ Ajustes</button></div>`
  :`<div class="ctr"><button type="button" class="chip" id="ct-inv">📤 Invitar a un amigo</button></div>`}
  <button type="button" class="linkbtn" id="ct-q">${C.host?'Cerrar la mesa':'Salir de la mesa'}</button>
  <p class="note ctn">${C.host?'Mantén la app abierta: es tu teléfono el que reparte las cartas. Puedes moverte por la app; el banner «Tu mesa» te trae de vuelta aquí.':'Puedes moverte por la app: el banner de abajo te trae de vuelta a la mesa.'}</p></div>`;
 el.classList.add('on');
 $('ct-x').onclick=()=>{C.tabOn=false;ctabUI();};
 const inv=()=>shareOpen(ctUrl(),`¡Ven a jugar al póker conmigo en 3Bet-poker! 🃏 Mi mesa te espera (código ${C.code}):`);
 $('ct-inv').onclick=inv;el.querySelectorAll('.cts.free').forEach(b=>b.onclick=()=>{if(!choose){inv();return;}C.seatW=+b.dataset.k;clubPres();if(C.host)clubWaitUI();ctabUI();});
 $('ct-q').onclick=()=>{if(!confirm(C.host?'¿Cerrar tu mesa? Los jugadores sentados serán expulsados.':'¿Salir de esta mesa?'))return;if(C.host)clForget(C.code);else try{localStorage.removeItem('hu-clast');}catch(e){}clubLeave();try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}const w=$('cwait');if(w)w.hidden=true;ctabUI();if(typeof openUI==='function')openUI();};
 if(C.host){$('ct-go').onclick=()=>{C.tabOn=false;clubNewGame();};$('ct-bot').onclick=()=>{if(clHuman().length+C.bots<clStr().seats){C.bots++;clubWaitUI();clubPres();}};if($('ct-botm'))$('ct-botm').onclick=()=>{C.bots=Math.max(0,C.bots-1);clubWaitUI();clubPres();};
  $('ct-set').onclick=()=>{C.tabOn=false;ctabUI();showView('ch-amis');setTimeout(()=>{const w=$('cwait');if(w)w.scrollIntoView({block:'start',behavior:'smooth'});},200);};}}
// ---- partie (côté créateur) ----
function clubNewGame(){const C=CL;if(!C||!C.host)return;setTimeout(()=>{try{ctabUI();}catch(e){}},50);needNick();const H=clHuman(),N=Math.min(clStr().seats,H.length+clBots());if(N<2)return;
 const SC=clStr(),cash=clCashM(),bl=cash?clBl():[SC.lvs[0][0],SC.lvs[0][1]],st=cash?bl[1]*(SC.cave||100):SC.stack;
 const ids=FACES.ids.filter(x=>!H.some(h=>h.av===x));const sks=C.pre&&C.pre.bots?clMixSk(N-H.length,C.pre.lv):mSkills(N-H.length);
 const seats=H.map(h=>({name:h.nick,av:h.av,bot:false,rem:h.me?null:h.cid,pk:h.pk,spk:h.spk,stack:st,buy:1,out:false}));
 for(let i=H.length;i<N;i++){const av=ids[(i-H.length)%ids.length]||'a0';seats.push({name:FACES.name(av)+(i-H.length>=ids.length?' 2':''),av,bot:true,sk:sks[i-H.length],stack:st,buy:1,out:false});}
 let order;if(SC.seatMode==='draw')order=[0].concat(exShuffle(seats.slice(1).map((x,k)=>k+1)));
 else{// chacun à la place choisie ; on garde l'ordre autour de la table, en commençant par l'hôte (siège 0 de son côté)
  const P=seats.map((x,k)=>({k,bot:x.bot,seat:k<H.length?H[k].seat:undefined}));const m=clSeatMap(P,SC.seats).filter(Boolean).map(p=>p.k);const i0=m.indexOf(0);order=m.slice(i0).concat(m.slice(0,i0));}
 const S=order.map(k=>seats[k]);
 C.started=true;clubPres();Object.assign(sess,{dec:0,good:0,hands:0,list:[]});
 const gid0=Date.now().toString(36),R0=clRules();MT={gid:gid0,fk:'club',f:{n:N,name:'Entre amigos',paid:cash?[100]:clPaid(SC,N)},N,cash,seats:S,btn:rint(N),h:0,start:st,bl,hist:[],over:null,s:null,club:{host:true},rules:clRules(),speed:SC.speed,lvM:SC.lvM,lvs:SC.lvs,anteT:SC.anteT,t0:Date.now(),cave:SC.cave||100,maxS:SC.seats,pay:SC.pay||'auto',aoDone:false,pre:C.pre?{id:C.pre.id,buy:C.pre.buy||0,n:N,cash:C.pre.cash?1:0,bots:C.pre.bots?1:0,lv:C.pre.lv}:me.clubBank&&R0.price>0?{id:'k'+gid0,club:1,price:R0.price,n:N,cash:cash?1:0}:undefined,eur:!!(C.pre&&C.pre.cash),ban:[...C.ban],gone:[]};
 mResKey='';$('cwait').hidden=true;$('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=true;$('o-voxl').hidden=true;$('chat').hidden=false;$('emos').hidden=true;syncOpts();applyLook();mNewHand();}
// instantané envoyé à tous : sans le paquet, cartes cachées chiffrées pour chaque joueur
let clPushT=null;
function clubPush(){if(clPushT)return;clPushT=setTimeout(async()=>{clPushT=null;const C=CL,T=MT;if(!C||!C.host||!T||!T.club)return;const s=T.s;
 // chaque siège humain a un jeton secret ; seule son empreinte est publique (elle permet à un hôte de secours de vérifier un retour)
 for(const x of T.seats){if(x.bot||x.kick)continue;if(x.rem===null&&C.keys){x.pk=C.keys.pk;x.spk=C.keys.spk;}if(!x.sec&&!x.sh)x.sec=clRand();if(x.sec&&(!x.sh||x.shOf!==x.sec)){x.sh=await clSha(x.sec);x.shOf=x.sec;}
  if(x.rem===null&&x.sec){try{localStorage.setItem('hu-hsec-'+C.code,JSON.stringify({sec:x.sec,cid:clCid,t:Date.now()}));}catch(e){}}}
 if(CL!==C||MT!==T)return;
 for(const x of T.seats){if(!x||x.bot)continue;if(x.rem===null)x.lv=myLvl()||undefined;else{const pp=C.peers.find(q=>q.presence&&q.presence.cid===x.rem);if(pp){const v=+pp.presence.lv;x.lv=v>0&&v<=300?v|0:undefined;}}}
 const shown=s&&s.res&&s.res.sd?new Set(s.res.shown):new Set();if(s&&s.vsh)for(const j of s.vsh)if(s.hole[j])shown.add(j);if(s&&s.runout)s.dealt.forEach(j=>{if(!s.folded[j]&&s.hole[j])shown.add(j);});
 const cp=JSON.parse(JSON.stringify(T,(k,v)=>v instanceof Set?{__set:[...v]}:(k==='deck'||k==='sec'||k==='shOf')?undefined:v));
 const enc={};if(s){cp.s.hole=s.hole.map((h,j)=>h&&shown.has(j)?h:null);
  await Promise.all(T.seats.map(async(x,j)=>{if(x.rem&&x.pk&&!x.kick){enc[x.rem]=await clEnc(x.pk,{h:s.hole[j]&&!shown.has(j)?s.hole[j]:null,k:s.h,sec:x.sec||undefined});}}));}
 C.snapV++;clSave();const body=JSON.stringify({v:C.snapV,g:T.gid,ep:T.ep||0,T:cp,cids:T.seats.map(x=>x.kick?null:x.rem===null&&!x.bot?clCid:x.rem||null)});
 // instantané signé par la clé de l'hôte : personne ne peut se faire passer pour lui
 let sig='';try{sig=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},C.keys.sk,new TextEncoder().encode(body)));}catch(e){}if(CL!==C)return;
 C.last={p:body,s:sig,enc};C.r.emit('s',C.last).catch(e=>{if(e&&e.code==='not_permitted')netProblem();});lobbySoon();},40);}
// chaque action arrive chiffrée avec la clé du joueur : personne ne peut jouer à la place d'un autre
async function clubAct(m){const T=MT;if(!T||!T.club||!m||!m.cid||!m.e)return;const x=T.seats.find(q=>q.rem===m.cid&&!q.kick);if(!x)return;
 let d=null;if(x.pk){if(m.e.plain)return;try{d=await clDec(x.pk,m.e);}catch(e){d=null;}}else d=m.e.plain;if(!d||MT!==T||x.rem!==m.cid)return;d.cid=m.cid;
 if(d.t==='of'){const i=T.seats.indexOf(x);if(i>=0&&x.offer&&d.h===(T.s?T.s.h:0))clOfferAns(i,!!d.yes);return;}if(d.t==='rb'){if(T.cash&&T.pre&&x.sit0){x.rbReq=true;clubPush();if(!T.s||T.s.phase!=='bet')setTimeout(()=>{if(MT===T)mNewHand();},300);}return;}if(d.t==='tu'){if(T.cash&&!x.out&&T.s&&d.h===T.s.h){x.top=true;clubPush();}return;}if(d.t==='sh'){const i=T.seats.indexOf(x);if(i>=0&&T.s&&T.s.h===d.h&&T.s.phase==='done')clShowReq(T,T.s,i);return;}const s=T.s;if(!s||s.phase!=='bet')return;const i=T.seats.indexOf(x);
 if(i<0||s.toAct!==i||s.h!==d.h||s.n!==d.n)return;T.seats[i].away=false;mAct(i,['f','k','c','r'].includes(d.a)?d.a:'k',+d.to||0);}
// écran allumé pendant une partie en ligne : si le téléphone de l'hôte se met en veille, toute la table attend
let clLock=null;async function clWake(on){try{if(on&&!clLock&&navigator.wakeLock&&!document.hidden){clLock=await navigator.wakeLock.request('screen');clLock.addEventListener('release',()=>{clLock=null;});}else if(!on&&clLock){const l=clLock;clLock=null;await l.release();}}catch(e){clLock=null;}}
let clHid=0;document.addEventListener('visibilitychange',()=>{const C=CL;if(document.hidden){clHid=Date.now();return;}if(!C||!C.r)return;
 if(C.host&&MT&&MT.club&&!MT.over&&clHid&&Date.now()-clHid>5000)pttToast(L3('⚠️ Vous hébergez la table : quand vous quittez l\'appli, les autres joueurs attendent. Gardez-la ouverte pendant la partie.','⚠️ You are hosting the table: when you leave the app, the other players have to wait. Keep it open during the game.','⚠️ Eres el anfitrión: cuando sales de la app, los demás jugadores esperan. Mantenla abierta durante la partida.'),6000);
 // retour dans l'appli : on renvoie tout de suite l'état de la table (hôte) ou son action en attente (invité)
 const go=()=>{if(CL!==C)return;if(C.host&&C.last)C.r.emit('s',C.last).catch(()=>{});if(C.pend)clubSendPend();};setTimeout(go,300);setTimeout(go,1500);});
// ---- côté invité : appliquer l'instantané en se plaçant au siège du bas ----
// qui croire comme hôte ? Celui qu'on suit déjà (même clé), ou, s'il a disparu, un joueur assis à la table (clé connue) avec une époque plus récente
function clTrustSave(C){try{sessionStorage.setItem('hu-trust-'+C.code,JSON.stringify(C.trust));}catch(e){}}
async function clubSnap(m,peer){const C=CL;if(!m||typeof m.p!=='string'||typeof m.s!=='string'||m.p.length>900000)return;let d;try{d=JSON.parse(m.p);}catch(e){return;}if(!d||!d.T||!Array.isArray(d.T.seats)||!Array.isArray(d.cids))return;
 const hj=d.T.seats.findIndex(x=>x&&x.rem===null&&!x.bot),hs=hj>=0?d.T.seats[hj].spk:null;if(!hs||!hs.x)return;
 let ok=false;try{ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await clMpVerKey(hs),ub64(m.s),new TextEncoder().encode(m.p));}catch(e){}if(!ok||CL!==C)return;
 const ep=d.ep||0,tr=C.trust;
 const hsh=d.T.seats[hj].sh||'';
 if(tr){if(hs.x===tr.h){if(ep<tr.ep)return;}
  else if(ep===tr.ep&&tr.hsh&&hsh===tr.hsh&&!C.hostHere){/* même hôte revenu avec une nouvelle clé (appareil sans stockage) */}
  else if(ep<=tr.ep||!tr.s.includes(hs.x)||(C.hostHere&&Date.now()-(C.trustSeen||0)<12000))return;}
 if(ep===(C.sep||0)&&d.v<=C.snapV&&d.g===C.g&&tr&&hs.x===tr.h)return;
 if(ep>(C.sep||0))C.snapV=0;C.sep=ep;C.trust={h:hs.x,hsh,ep,s:d.T.seats.filter(x=>x&&!x.bot&&!x.kick&&x.spk).map(x=>x.spk.x)};clTrustSave(C);C.trustSeen=Date.now();
 C.hostPeer=peer;C.hostPk=d.T.seats[hj].pk;C.hostHere=true;d.enc=m.enc||{};
 C.lastD=d;C.goneAt=0;if(MPX)setTimeout(clMpTick,0);if(C.rc&&C.hostPk&&C.rcK!==C.hostPk.x){C.rc=null;clRejoin();}
 const k=d.cids.indexOf(clCid);if(k>=0){try{localStorage.setItem('hu-clast',JSON.stringify({code:C.code,t:Date.now()}));}catch(e){}}if(k<0){C.g=d.g;C.snapV=d.v;if((Array.isArray(d.T.ban)&&d.T.ban.includes(clCid))||(MT&&MT.club&&!MT.club.host)){let o=null;try{o=JSON.parse(localStorage.getItem('hu-sec-'+C.code)||'null');}catch(e){}clubKicked(!(Array.isArray(d.T.ban)&&d.T.ban.includes(clCid)));return;}clubWatchNote(d.T);return;}
 let mine=null;try{mine=await clDec(C.hostPk,d.enc[clCid]);}catch(e){mine=null;}if(mine&&mine.sec){try{localStorage.setItem('hu-sec-'+C.code,JSON.stringify({sec:mine.sec,cid:clCid,t:Date.now()}));}catch(e){}if(C.rj){C.rj=false;C.rc=null;clubPres();}}else if(d.enc[clCid]&&!C.rj){C.rj=true;C.rc=null;clRejoin();}if(CL!==C||(d.v<=C.snapV&&d.g===C.g))return;
 if(d.g!==C.g){C.g=d.g;C.showOver=false;Object.assign(sess,{dec:0,good:0,hands:0,list:[]});}C.snapV=d.v;
 const T=JSON.parse(JSON.stringify(d.T),(kk,v)=>v&&v.__set?new Set(v.__set):v);if(T.s&&mine&&mine.k===T.s.h&&mine.h)T.s.hole[k]=mine.h;
 const R=clRot(T,k);R.view=true;if(R.s&&MPX&&MPX.g===d.g&&MPX.h===R.s.h&&MPX.hole&&!R.s.hole[0])R.s.hole[0]=MPX.hole;clMpCheck(R,d);R.club={host:false};R.showOver=C.showOver;
 if(R.s&&R.s.phase==='done'&&MT&&MT.s&&MT.s.h===R.s.h&&MT.s.phase!=='done'){R.s.rid=null;}
 if(MT&&MT.s&&R.s&&MT.s.h===R.s.h&&MT.s.rid)R.s.rid=MT.s.rid;
 const was=!!MT;MT=R;
 if(R.s&&R.s.phase==='done'&&!R.s.rid&&!R.seats[0].bot){try{const r=recHand(R,R.s,sess.list);if(r)R.s.rid=r.id;}catch(e){}}
 if(C.pend&&(!R.s||R.s.h!==C.pend.h||R.s.n!==C.pend.n))C.pend=null;if(C.pendOf&&!R.seats[0].offer)C.pendOf=null;
 if(!was||!$('game').classList.contains('on')){$('cwait').hidden=true;$('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=true;$('o-voxl').hidden=true;$('chat').hidden=false;$('emos').hidden=true;syncOpts();applyLook();}
 mRender();}
function clubWatchNote(){const w=$('cwait');if(w&&!MT){w.hidden=false;w.innerHTML='<p class="note">Ya hay una partida en curso en esta mesa: podrás jugar en la próxima partida que empiece su creador.</p>';}}
function clRot(T,k){const N=T.N,m=j=>j==null||j<0?j:(j-k+N)%N,ra=a=>a.map((x,j)=>a[(j+k)%N]);
 T.seats=ra(T.seats);T.btn=m(T.btn);const s=T.s;
 if(s){for(const f of['bet','contrib','folded','allin','hole','startStack'])if(s[f])s[f]=ra(s[f]);
  s.btn=m(s.btn);s.sbS=m(s.sbS);s.bbS=m(s.bbS);s.toAct=m(s.toAct);s.dealt=s.dealt.map(m);s.need=new Set([...(s.need||[])].map(m));
  const pos={};for(const j in s.pos)pos[m(+j)]=s.pos[j];s.pos=pos;s.log=s.log.map(e=>Object.assign({},e,{p:m(e.p)}));if(s.elim)s.elim=s.elim.map(m);if(s.vsh)s.vsh=s.vsh.map(m);
  if(s.res){const r=s.res;r.pots=r.pots.map(p=>Object.assign({},p,{el:p.el.map(m),win:p.win.map(m)}));if(r.sc){const sc={};for(const j in r.sc)sc[m(+j)]=r.sc[j];r.sc=sc;}if(r.shown)r.shown=r.shown.map(m);if(r.w!=null)r.w=m(r.w);}}
 if(T.over)T.over=Object.assign({},T.over,{place:T.over.ended?0:T.seats[0].place||1,win:!T.over.ended&&!T.seats[0].out,lost:!!T.seats[0].out});return T;}
function clubSendAct(a,to){const s=MT.s;if(MPX&&MPX.h===s.h){MPX.acted.add(s.street);const x=MT.seats[0],tc=Math.max(0,s.cur-s.bet[0]);if((a==='c'&&tc>=x.stack)||(a==='r'&&(to||0)>=x.stack+s.bet[0]))MPX.allin=true;}CL.pend={cid:clCid,h:s.h,n:s.n,a,to:to||0};clubSendPend();setTimeout(clubSendPend,450);}
async function clSendA(o){const C=CL;if(!C||!o||!C.hostPk)return;if(o.ek!==C.hostPk.x){const e=await clEnc(C.hostPk,{h:o.h,n:o.n,a:o.a,to:o.to,t:o.t,yes:o.yes});if(CL!==C)return;o.e=e;o.ek=C.hostPk.x;}
 C.r.emit('a',{cid:clCid,e:o.e}).catch(e=>{if(e&&e.code==='not_permitted')netProblem();});}
function clubSendPend(){const C=CL;if(C&&C.pend)clSendA(C.pend);}
// ---- discussion ----
function clubChat(text){const C=CL;if(!C)return;const d={cid:clCid,nick:me.nick||'Jugador',x:text};C.r.emit('c',d).catch(()=>{});clubChatIn(d,true);}
function clubChatIn(d,mine){if(d&&d.e!=null){if(!mine)memoIn(d);return;}const x=String(d.x||'').replace(/\s+/g,' ').trim().slice(0,200);if(!x)return;const log=$('chatlog'),el=document.createElement('div');el.className='cm'+(mine?' me':'');const b=document.createElement('b');b.textContent=String(d.nick||'Jugador').slice(0,16)+': ';el.append(b,document.createTextNode(x));log.append(el);while(log.children.length>80)log.firstChild.remove();log.scrollTop=log.scrollHeight;
 if(!mine&&ttsApi&&$('ttsOn')&&$('ttsOn').checked)ttsApi.speak(String(d.nick||'')+' : '+x).catch(()=>{});}
async function clubHost(){needNick();const code=String(5000+Math.floor(Math.random()*5000));try{sessionStorage.setItem('hu-chost-'+code,'1');localStorage.setItem('hu-chost-'+code,'1');}catch(e){}location.hash='c-'+code;await clubEnter(code,true);}
// ================= recaves, add-on et comptes (argent fictif) =================
const CLR0={price:10,rbp:null,rb:2,rbLv:4,ao:true,tm:30};
const clRbp=R=>R&&R.rbp!=null&&R.rbp>0?R.rbp:(R?R.price:10);
const clRules=()=>Object.assign({},CLR0,CL&&CL.pre?salR(CL.pre):me.clubR||{});
const clBots=()=>CL&&CL.pre&&CL.pre.bots?Math.max(0,CL.pre.n-clHuman().length):CL&&(CL.open||CL.pre)?0:(CL?CL.bots||0:0);
const clCashM=()=>CL&&CL.pre?!!CL.pre.cash:me.mode==='c',clBl=()=>CL&&CL.pre&&CL.pre.cash?CL.pre.bl:me.bl;
// ================= structure de la partie entre amis : prête ou sur mesure =================
// structures conseillées par un joueur de tournoi (niveaux : petite blinde / grosse blinde / ante ; BBA = ante payée par la grosse blinde)
const CLS_L=(s,a)=>s.split(',').map((x,k)=>{const[sb,bb]=x.trim().split('/').map(Number);return[sb,bb,a&&k>=a-1?bb:0];});
const CLS={
 quick:{n:['Rapide (en mains)','Quick (by hands)','Rápida (por manos)'],d:['1 500 jetons, les blindes montent toutes les 10 mains : idéal avec des robots.','1,500 chips, blinds go up every 10 hands: ideal with bots.','1.500 fichas, las ciegas suben cada 10 manos: ideal con bots.'],stack:1500,lvM:0,speed:10,anteT:'classic',lvs:null},
 hyper:{n:['Hyper-turbo','Hyper-turbo','Hiper-turbo'],d:['500 jetons, niveaux de 3 min, sans ante : 15 à 25 minutes.','500 chips, 3-min levels, no ante: 15 to 25 minutes.','500 fichas, niveles de 3 min, sin ante: 15 a 25 minutos.'],stack:500,lvM:3,speed:5,anteT:'none',lvs:CLS_L('10/20,15/30,20/40,30/60,40/80,50/100,75/150,100/200,150/300,200/400,300/600,500/1000')},
 turbo:{n:['Turbo','Turbo','Turbo'],d:['1 500 jetons, niveaux de 6 min, ante BB dès le niveau 5 : environ 1 h.','1,500 chips, 6-min levels, BB ante from level 5: about 1 h.','1.500 fichas, niveles de 6 min, ante BB desde el nivel 5: 1 h aprox.'],stack:1500,lvM:6,speed:8,anteT:'bb',lvs:CLS_L('10/20,15/30,25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,600/1200,800/1600',5)},
 standard:{n:['Standard','Standard','Estándar'],d:['3 000 jetons, niveaux de 12 min, ante BB dès le niveau 5 : 2 h environ.','3,000 chips, 12-min levels, BB ante from level 5: about 2 h.','3.000 fichas, niveles de 12 min, ante BB desde el nivel 5: 2 h aprox.'],stack:3000,lvM:12,speed:12,anteT:'bb',lvs:CLS_L('10/20,15/30,25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,500/1000,700/1400',5)},
 deep:{n:['Deep stack','Deep stack','Deep stack'],d:['10 000 jetons, niveaux de 15 min : beaucoup de jeu, 3 h et plus.','10,000 chips, 15-min levels: lots of play, 3 h or more.','10.000 fichas, niveles de 15 min: mucho juego, 3 h o más.'],stack:10000,lvM:15,speed:15,anteT:'bb',lvs:CLS_L('25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,500/1000,700/1400,1000/2000,1500/3000',4)},
 soiree:{n:['Soirée avec recaves','Party with rebuys','Noche con recompras'],d:['5 000 jetons, niveaux de 15 min, 3 recaves pendant 6 niveaux, puis add-on.','5,000 chips, 15-min levels, 3 rebuys during 6 levels, then add-on.','5.000 fichas, niveles de 15 min, 3 recompras durante 6 niveles y add-on.'],stack:5000,lvM:15,speed:12,anteT:'bb',lvs:CLS_L('25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,600/1200,800/1600,1000/2000,1500/3000',7),rules:{rb:3,rbLv:6,ao:true}}};
const CLS0={pid:'quick',seats:6,seatMode:'choice',cave:100,pay:'auto'};
// au-delà du dernier niveau, les blindes continuent de monter (environ ×1,5)
const clNice=v=>{const p=Math.pow(10,Math.floor(Math.log10(v))),m=v/p;return Math.round((m<1.25?1:m<1.75?1.5:m<2.25?2:m<2.75?2.5:m<3.5?3:m<4.5?4:m<5.5?5:m<7?6:8)*p);};
function clLvExt(L,anteT){const o=L.slice();while(o.length<24){const l=o[o.length-1],bb=clNice(l[1]*1.5),sb=bb/2;o.push([sb,bb,anteT==='bb'?bb:anteT==='classic'?Math.max(1,Math.round(bb/8)):0]);}return o;}
function clStr(){const c=Object.assign({},CLS0,CL&&CL.pre?salS(CL.pre):me.clubS||{}),p=CLS[c.pid];
 if(p&&c.pid!=='custom')Object.assign(c,{stack:p.stack,lvM:p.lvM,speed:p.speed,anteT:p.anteT,lvs:p.lvs});
 if(!c.lvs||!c.lvs.length)c.lvs=MLV.map((b,k)=>[b[0],b[1],c.anteT==='none'?0:k>=3?Math.max(1,Math.round(b[1]/10)):0]);
 c.stack=Math.max(100,+c.stack||1500);c.seats=Math.max(2,Math.min(10,+c.seats||6));c.lvs=clLvExt(c.lvs,c.anteT);return c;}
const clStrName=c=>c.pid==='custom'?L3('Sur mesure','Custom','Personalizada'):(p=>p?L3(...p.n):'')(CLS[c.pid]);
const clPaid=(c,N)=>{const auto=N>=7?[50,30,20]:N>=4?[65,35]:[100],a={'1':[100],'2':[65,35],'3':[50,30,20]}[c.pay]||auto;return a.length<=Math.max(1,N-1)?a:auto;};
const clLvTxt=l=>`${fmt(l[0])} / ${fmt(l[1])}${l[2]?' · ante '+fmt(l[2]):''}`;
// éditeur de structure (feuille à part : elle n'est pas redessinée quand un joueur arrive)
function clStrEdit(){let el=$('clsed');if(!el){el=document.createElement('div');el.id='clsed';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
 el.setAttribute('aria-label',L3('Structure sur mesure','Custom structure','Estructura personalizada'));
 const c=clStr(),lv=c.lvs.slice(0,Math.max(12,(me.clubS&&me.clubS.pid==='custom'&&me.clubS.lvs?me.clubS.lvs.length:12)));
 el.innerHTML=`<div class="pts"><div class="pth"><b>✏️ ${L3('Structure sur mesure','Custom structure','Estructura personalizada')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div>
 <p class="note">${L3('Partez de la structure choisie et changez ce que vous voulez.','Start from the chosen structure and change anything you like.','Parte de la estructura elegida y cambia lo que quieras.')}</p>
 <div class="clsf"><label>${L3('Jetons de départ','Starting chips','Fichas iniciales')}<input type="number" id="cse-st" min="100" max="1000000" step="100" value="${c.stack}"></label>
 <label>${L3('Les blindes montent toutes les','Blinds go up every','Las ciegas suben cada')}<span class="clsr"><input type="number" id="cse-n" min="1" max="120" value="${c.lvM>0?c.lvM:c.speed}"><select id="cse-u"><option value="m"${c.lvM>0?' selected':''}>${L3('minutes','minutes','minutos')}</option><option value="h"${c.lvM>0?'':' selected'}>${L3('mains','hands','manos')}</option></select></span></label>
 <label>${L3('Antes','Antes','Antes')}<select id="cse-a"><option value="none"${c.anteT==='none'?' selected':''}>${L3('Aucune','None','Ninguna')}</option><option value="classic"${c.anteT==='classic'?' selected':''}>${L3('Classique (chaque joueur)','Classic (every player)','Clásica (cada jugador)')}</option><option value="bb"${c.anteT==='bb'?' selected':''}>${L3('Ante BB (payée par la grosse blinde)','BB ante (paid by the big blind)','Ante BB (la paga la ciega grande)')}</option></select></label>
 <label>${L3('Places payées','Paid places','Puestos pagados')}<select id="cse-p"><option value="auto">${L3('Automatique (selon le nombre de joueurs)','Automatic (by number of players)','Automático (según los jugadores)')}</option><option value="1"${c.pay==='1'?' selected':''}>${L3('Le gagnant prend tout','Winner takes all','El ganador se lo lleva todo')}</option><option value="2"${c.pay==='2'?' selected':''}>2 : 65 / 35 %</option><option value="3"${c.pay==='3'?' selected':''}>3 : 50 / 30 / 20 %</option></select></label></div>
 <h4>${L3('Niveaux (petite blinde / grosse blinde / ante)','Levels (small blind / big blind / ante)','Niveles (ciega pequeña / ciega grande / ante)')}</h4>
 <textarea id="cse-lv" rows="9" spellcheck="false">${lv.map(l=>l.join(' / ')).join('\n')}</textarea>
 <div class="ctr"><button type="button" class="chip" id="cse-gen">🪄 ${L3('Niveaux classiques pour ce tapis','Standard levels for this stack','Niveles clásicos para este stack')}</button></div>
 <p class="note">${L3('Une ligne par niveau, par exemple « 50 / 100 / 0 ». Après le dernier niveau, les blindes continuent de monter.','One line per level, e.g. “50 / 100 / 0”. After the last level, blinds keep going up.','Una línea por nivel, p. ej. «50 / 100 / 0». Tras el último nivel, las ciegas siguen subiendo.')}</p>
 <button type="button" class="big b-gold" id="cse-ok">✓ ${L3('Utiliser cette structure','Use this structure','Usar esta estructura')}</button></div>`;
 el.classList.add('on');el.querySelector('[data-x]').onclick=()=>el.classList.remove('on');
 $('cse-gen').onclick=()=>{const S0=Math.max(100,+$('cse-st').value||1500),a=$('cse-a').value,LAD=[2,4,6,10,20,30,40,50,60,80,100,150,200,300,400,500,600,800,1000,1200,1500,2000,2500,3000,4000,5000,6000,8000,10000,12000,15000,20000,25000,30000,40000,50000];let i0=LAD.findIndex(v=>v>=S0/75);if(i0<0)i0=0;
  $('cse-lv').value=LAD.slice(i0,i0+14).map((b,k)=>[b/2,b,a==='none'||k<4?0:a==='bb'?b:Math.max(1,Math.round(b/8))].join(' / ')).join('\n');};
 $('cse-ok').onclick=()=>{const lines=$('cse-lv').value.split('\n').filter(l=>l.trim());const lvs=[];for(const l of lines){const n=l.replace(/\s/g,'').split(/[\/;,]/).map(Number);if(n.length>=2&&n[0]>0&&n[1]>=n[0]&&n.every(Number.isFinite))lvs.push([Math.round(n[0]),Math.round(n[1]),Math.max(0,Math.round(n[2]||0))]);}
  if(!lvs.length){alert(L3('Écrivez au moins un niveau, par exemple « 50 / 100 / 0 ».','Write at least one level, e.g. “50 / 100 / 0”.','Escribe al menos un nivel, p. ej. «50 / 100 / 0».'));return;}
  if(lvs.length<lines.length&&!confirm(L3(`${lines.length-lvs.length} ligne(s) ignorée(s) (format : petite blinde / grosse blinde / ante). Continuer ?`,`${lines.length-lvs.length} line(s) ignored (format: small blind / big blind / ante). Continue?`,`${lines.length-lvs.length} línea(s) ignorada(s) (formato: ciega pequeña / ciega grande / ante). ¿Continuar?`)))return;
  const n=Math.max(1,Math.min(120,Math.round(+$('cse-n').value)||10)),u=$('cse-u').value;
  me.clubS=Object.assign({},me.clubS||{},{pid:'custom',stack:Math.max(100,Math.round(+$('cse-st').value)||1500),lvM:u==='m'?n:0,speed:u==='h'?n:10,anteT:$('cse-a').value,pay:$('cse-p').value,lvs});saveMe();el.classList.remove('on');if(typeof clubWaitUI==='function')clubWaitUI();};}
// la table : qui est assis où (chacun choisit sa place, ou tirage au sort au lancement)
function clSeatMap(P,S){const out=Array(S).fill(null),rest=[];for(const p of P){const k=p.seat;if(!p.bot&&Number.isInteger(k)&&k>=0&&k<S&&!out[k])out[k]=p;else rest.push(p);}rest.sort((a,b)=>(a.bot?1:0)-(b.bot?1:0));for(const p of rest){const k=out.indexOf(null);if(k>=0)out[k]=p;}return out;}

const clRbOpen=(T,lv)=>!!(T.club&&!T.cash&&T.rules&&T.rules.rb!==0&&lv<T.rules.rbLv);
// un joueur sans jetons pendant la période de recave : le robot se recave, le joueur choisit
function clRbOffer(T,j,lv){const x=T.seats[j];if(!clRbOpen(T,lv)||(T.rules.rb>0&&(x.rb||0)>=T.rules.rb))return false;
 if(x.bot){x.rb=(x.rb||0)+1;x.stack=T.start;return true;}x.offer={k:'rb',until:Date.now()+60000};return true;}
// avant de distribuer : add-on à la fin de la période de recave ; on attend les réponses
function clPrep(T){if(!T.cash&&T.rules&&T.rules.rb!==0&&T.rules.ao&&!T.aoDone){const nlv=T.mtt?mtClock(T.mtt,Date.now()).lv:mLvN(T,T.h);
  if(nlv>=T.rules.rbLv){T.aoDone=true;for(const x of T.seats){if(x.out||x.stack<=0)continue;if(x.bot){if(x.stack<2*T.start){x.ao=1;x.stack+=T.mtt&&T.mtt.st.rebuy&&T.mtt.st.rebuy.addonStack||T.start;}}else x.offer={k:'ao',until:Date.now()+30000};}}}
 return T.seats.some(x=>x.offer);}
function clOfferAns(j,yes){const T=MT;if(!T||!T.club||!T.club.host)return;const x=T.seats[j];if(!x||!x.offer)return;const k=x.offer.k;delete x.offer;
 if(k==='rb'){if(yes){x.rb=(x.rb||0)+1;x.stack=T.start;T.hist.unshift(`${x.name} recompra (+${fmt(T.start)}).`);}else{x.place=mAlive().length;x.out=true;T.hist.unshift(`${x.name} no recompra: eliminado (puesto ${x.place}).`);}}
 else if(k==='ao'&&yes){x.ao=1;x.stack+=T.start;T.hist.unshift(`${x.name} toma el add-on (+${fmt(T.start)}).`);}
 if(!T.seats.some(y=>y.offer)){const al=mAlive();if(al.length===1){al.forEach(i=>T.seats[i].place=1);T.over={place:T.seats[0].place||1,win:!T.seats[0].out,lost:!!T.seats[0].out};}
  if(T.wantNext&&!T.over){mRender();setTimeout(()=>{if(MT===T&&T.wantNext)mNewHand();},400);return;}}
 mRender();}
function clOfferTick(){const T=MT;if(!T||!T.club||!T.club.host)return;const now=Date.now();T.seats.forEach((x,j)=>{if(x.offer&&now>x.offer.until)clOfferAns(j,false);});}
// la fenêtre de choix pour le joueur de cet écran
function clOfferUI(){const T=MT;let el=$('offer');const x=T&&T.club?T.seats[0]:null,o=x&&x.offer;
 if(!o||(T.view&&CL&&CL.pendOf)){if(el)el.hidden=true;return;}
 if(!el){el=document.createElement('div');el.id='offer';el.setAttribute('role','dialog');document.body.appendChild(el);}el.hidden=false;
 const pr=T.rules?T.rules.price:10,left=Math.max(0,Math.round((o.until-Date.now())/1000));
 el.innerHTML=`<div class="of-card"><h3>${o.k==='rb'?'¡Sin fichas!':'Add-on'}</h3><p>${o.k==='rb'?`¿Quieres recomprar? Vuelves con <b>${fmt(T.start)}</b> fichas por una entrada de <b>${clMoney(pr)}</b> (dinero ficticio).${T.rules.rb>0?` Recompras usadas: ${x.rb||0}/${T.rules.rb}.`:''}`:`Fin del periodo de recompras. ¿Añadir <b>${fmt(T.start)}</b> fichas a tu stack por <b>${clMoney(pr)}</b> (dinero ficticio)?`}</p><div class="of-b"><button class="big b-gold" id="of-y">${o.k==='rb'?'Recomprar':'Tomar el add-on'}</button><button class="big b-dark" id="of-n">${o.k==='rb'?'No, me retiro':'No, gracias'}</button></div><small>Respuesta automática «no» en ${left} s</small></div>`;
 const ans=yes=>{if(T.view){CL.pendOf={cid:clCid,t:'of',yes,h:MT&&MT.s?MT.s.h:0};clubSendPendOf();el.hidden=true;}else clOfferAns(0,yes);};
 $('of-y').onclick=()=>ans(true);$('of-n').onclick=()=>ans(false);}
function clubSendPendOf(){const C=CL;if(C&&C.pendOf)clSendA(C.pendOf);}
// ---- les comptes ----
const clMoney=v=>(v<0?'-':'')+(Math.round(Math.abs(v)*100)/100).toLocaleString('es-ES',{minimumFractionDigits:Math.round(Math.abs(v)*100)%100?2:0,maximumFractionDigits:2}).replace(/^(-?\d)(\d{3})(?=,|$)/,'$1.$2')+' €';
function clLedger(T){const pr=T.rules?T.rules.price:10,s=T.s,rows=[];
 if(T.cash){const cave=T.bl[1]*(T.cave||100);T.seats.concat(T.gone||[]).forEach((x,j)=>{const chips=x.stack+(s&&s.phase!=='done'&&j<T.N&&s.contrib[j]?s.contrib[j]:0);const spent=x.buy*pr,val=chips/cave*pr;rows.push({j,name:x.name,bot:x.bot,caves:x.buy,spent,won:val,net:val-spent,info:fmt(chips)+' fichas'});});}
 else{// les robots jouent gratuitement : la cagnotte et les places payées ne concernent que les joueurs humains
  let pool=0;const rp=clRbp(T.rules);const AL=T.seats.concat(T.gone||[]),HU=AL.filter(x=>!x.bot);HU.forEach(x=>pool+=pr+((x.rb||0)+(x.ao||0))*rp);
  const paidH=clPaid({pay:T.pay||'auto'},HU.length);
  const alive=HU.filter(x=>!x.out).sort((a,b)=>b.stack-a.stack),outs=HU.filter(x=>x.out).sort((a,b)=>(a.place||99)-(b.place||99));const hr=new Map();alive.forEach((x,i)=>hr.set(x,i+1));outs.forEach((x,i)=>hr.set(x,alive.length+i+1));
  AL.forEach((x,j)=>{const pl=x.out?x.place:T.over?(T.over.ended?null:1):null;
   if(x.bot){rows.push({j,name:x.name,bot:true,caves:0,rb:0,ao:0,spent:0,won:null,net:null,place:pl,info:x.out?pl+'.º':T.over&&!T.over.ended?'1.º':fmt(x.stack)+' fichas'});return;}
   const caves=1+(x.rb||0)+(x.ao||0),spent=pr+((x.rb||0)+(x.ao||0))*rp,r=hr.get(x),known=!!(T.over||x.out),won=known&&r<=paidH.length?pool*paidH[r-1]/100:0;
   rows.push({j,name:x.name,bot:false,caves,rb:x.rb||0,ao:x.ao||0,spent,won:known?won:null,net:known?won-spent:null,place:pl,info:x.out?pl+'.º':T.over?(T.over.ended?fmt(x.stack)+' fichas':'1.º'):fmt(x.stack)+' fichas'});});
  rows.pool=pool;rows.paidH=paidH;}
 rows.sort((a,b)=>(b.net??-1e9)-(a.net??-1e9)||(a.place||99)-(b.place||99));return rows;}
function clSettle(rows){const cr=rows.filter(r=>r.net>0.004).map(r=>({n:r.name,v:r.net})),db=rows.filter(r=>r.net<-0.004).map(r=>({n:r.name,v:-r.net})),out=[];
 cr.sort((a,b)=>b.v-a.v);db.sort((a,b)=>b.v-a.v);let i=0,k=0;while(i<db.length&&k<cr.length){const v=Math.min(db[i].v,cr[k].v);out.push([db[i].n,cr[k].n,v]);db[i].v-=v;cr[k].v-=v;if(db[i].v<0.005)i++;if(cr[k].v<0.005)k++;}return out;}
function clLedgerHTML(T){const caves2=r=>(r.rb||0)+(r.ao||0),rows=clLedger(T),esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),pr=T.rules?T.rules.price:10,fin=!!T.over;
 const sg=v=>v==null?'—':`<b class="${v>0.004?'p':v<-0.004?'m':''}">${v>0.004?'+':''}${clMoney(v)}</b>`;
 let h=`<div class="lg"><p class="note">Dinero ficticio · entrada ${clMoney(pr)}${T.cash?` = ${fmt(T.bl[1]*(T.cave||100))} fichas`:` = ${fmt(T.start)} fichas${clRbp(T.rules)!==pr?` · recompra ${clMoney(clRbp(T.rules))}`:''}`}${rows.pool!=null?` · premios ${clMoney(rows.pool)} (${(rows.paidH||T.f.paid).map((p,k)=>(k+1)+'.º '+p+' %').join(', ')}${T.seats.some(x=>x.bot)?' — entre jugadores humanos: los bots juegan gratis':''})`:''}</p>\n <table><thead><tr><th>Jugador</th><th>${T.cash?'Entradas':'Entradas'}</th><th>Pagado</th><th>${T.cash?'Fichas':'Puesto / premio'}</th><th>Resultado</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.j===0?'me':''}"><td>${esc(r.name)}${r.bot?' <small>bot</small>':''}${r.j===0?' <small>(tú)</small>':''}</td><td>${r.caves}${!T.cash&&(r.rb||r.ao)?`<small> (${r.rb?r.rb+' recompra'+(r.rb>1?'s':''):''}${r.rb&&r.ao?', ':''}${r.ao?'add-on':''})</small>`:''}</td><td>${clMoney(r.spent)}${!T.cash&&caves2(r)?`<small> (${clMoney(pr)} + ${caves2(r)} × ${clMoney(clRbp(T.rules))})</small>`:T.cash&&r.caves>1?`<small> (${r.caves} × ${clMoney(pr)})</small>`:''}</td><td>${T.cash?esc(r.info)+'<small> = '+clMoney(r.won)+'</small>':r.won==null?esc(r.info):esc(r.info)+(r.won?' · '+clMoney(r.won):'')}</td><td>${sg(r.net)}</td></tr>`).join('')}</tbody></table>`;
 if(fin||T.cash){const st=clSettle(rows.filter(r=>r.net!=null));if(st.length)h+=`<h4>${fin?'Quién debe cuánto a quién':'Si paráramos ahora'}</h4><ul class="lg-st">${st.map(([a,b,v])=>`<li><b>${esc(a)}</b> da <b>${clMoney(v)}</b> a <b>${esc(b)}</b></li>`).join('')}</ul><p class="note">Es solo por diversión: es dinero ficticio.</p>`;}
 else h+='<p class="note">Las ganancias se conocerán al final del torneo.</p>';
 return h+'</div>';}
function clLedgerOpen(){let el=$('ledger');if(!el){el=document.createElement('div');el.id='ledger';el.setAttribute('role','dialog');el.setAttribute('aria-label','Las cuentas');document.body.appendChild(el);}
 const draw=()=>{if(!MT||!MT.club){el.classList.remove('on');return;}el.innerHTML=`<div class="rp-card"><div class="rpl-h"><div><small>Partida entre amigos</small><h2>Las cuentas</h2></div><button class="x" id="lg-x" aria-label="Cerrar">✕</button></div>${clLedgerHTML(MT)}${funAwardsHTML(MT)}</div>`;$('lg-x').onclick=()=>el.classList.remove('on');el.querySelectorAll('.rv[data-rid]').forEach(b=>b.onclick=()=>showReplay(handById(b.dataset.rid)));};
 draw();el.classList.add('on');}
function clubEnd(){const T=MT;if(!T||!T.club||!T.club.host||T.over)return;if(!confirm('¿Terminar la partida para todos y mostrar las cuentas?'))return;clubEndNow();}
function clubEndNow(){const T=MT;if(!T||!T.club||!T.club.host||T.over)return;T.over={ended:true,place:0};T.showOver=true;if(T.s&&T.s.phase==='bet'){/* main en cours : on rend les jetons engagés */for(let j=0;j<T.N;j++){T.seats[j].stack+=T.s.contrib[j];T.s.contrib[j]=0;T.s.bet[j]=0;}T.s.phase='ended';T.s.toAct=-1;}clearTimeout(mBotT);mRender();}
// ================= tables ouvertes, arrivées en cours de partie, joueurs exclus =================
// peut-on encore s'asseoir ? cash game : toujours (place libre ou robot à remplacer) ; tournoi : pendant les recaves
function clJoinable(T){if(!T||T.over)return false;const room=T.seats.length<(T.maxS||10)||T.seats.some(x=>x.bot&&(x.out||T.cash));if(!room)return false;
 return T.cash||!!(T.rules&&T.rules.rb!==0&&mLvN(T,T.h)<T.rules.rbLv);}
// avant chaque main (créateur) : retirer les exclus, installer les nouveaux arrivants
function clMixSk(k,lv){return Array.from({length:k},()=>lv&&lv!=='mix'?lv:['deb','reg','reg','exp','exp','pro'][rint(6)]);}
const SAL_LV={deb:()=>[L3('🟢 Débutant','🟢 Beginner','🟢 Novato'),1],reg:()=>[L3('🔵 Régulier','🔵 Regular','🔵 Regular'),2],exp:()=>[L3('🟠 Expert','🟠 Expert','🟠 Experto'),3],pro:()=>[L3('👑 Champion','👑 Champion','👑 Campeón'),4],mix:()=>[L3('🎲 Mélange','🎲 Mixed','🎲 Mezcla'),0]};
function salLvB(lv){lv=lv||'mix';const[n,s]=SAL_LV[lv]();const lab={mix:L3('ROBOTS DE TOUS NIVEAUX','BOTS OF ALL LEVELS','BOTS DE TODO NIVEL'),deb:L3('ROBOTS DÉBUTANTS','BEGINNER BOTS','BOTS PRINCIPIANTES'),reg:L3('ROBOTS RÉGULIERS','REGULAR BOTS','BOTS REGULARES'),exp:L3('ROBOTS EXPERTS','EXPERT BOTS','BOTS EXPERTOS'),pro:L3('ROBOTS CHAMPIONS','CHAMPION BOTS','BOTS CAMPEONES')}[lv];return`<div class="sal-lv"><span class="sal-lvi">${n.split(' ')[0]}</span><b>${lab}</b><span class="sal-lvd" aria-hidden="true">${lv==='mix'?'<i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i>':[1,2,3,4].map(k=>`<i${k<=s?' class="on"':''}></i>`).join('')}</span></div>`;}
const SAL_LVN=lv=>({mix:L3('IA tous niveaux','AI of all levels','IA de todo nivel'),deb:L3('IA débutantes','Beginner AI','IA principiantes'),reg:L3('IA régulières','Regular AI','IA regulares'),exp:L3('IA expertes','Expert AI','IA expertas'),pro:L3('IA champions 👑','Champion AI 👑','IA campeonas 👑')})[lv||'mix'];
function clKickApply(T){if(T.cash&&T.pre&&T.pre.bots){const now=Date.now();for(const x of T.seats){if(x.bot||x.out)continue;if(x.away){if(!x.awayT)x.awayT=now;else if(now-x.awayT>12000&&x.rem)x.kick=true;}else delete x.awayT;}}// table avec robots : un joueur parti depuis 12 s laisse sa place à un robot
 for(const x of T.seats)if(x.kick&&!x.out){delete x.offer;if(!T.cash)x.place=mAlive().length;x.out=true;T.hist.unshift(`${x.name} ha dejado la mesa.`);}
 if(T.cash&&T.pre&&T.pre.bots)T.seats.forEach((x,j)=>{if(x.out&&!x.bot&&x.kick){const used=new Set(T.seats.map(y=>y.av)),av=FACES.ids.find(a=>!used.has(a))||'a0';(T.gone=T.gone||[]).push(x);T.seats[j]={name:FACES.name(av),av,bot:true,sk:clMixSk(1,T.pre.lv)[0],stack:T.bl[1]*(T.cave||100),buy:1,out:false};T.hist.unshift(`${FACES.name(av)} (robot) s'assoit.`);}});
 if(!T.cash){const al=mAlive();if(al.length===1&&!T.seats.some(y=>y.offer)){T.seats[al[0]].place=1;T.over={place:T.seats[0].place||1,win:!T.seats[0].out,lost:!!T.seats[0].out};}}}
function clSeatNew(T){const C=CL;if(!C||!C.host)return;const have=new Set(T.seats.map(x=>x.rem).filter(Boolean));
 for(const p of C.peers){const pr=p.presence;if(pr.host||!pr.cid||!pr.sit||have.has(pr.cid)||C.ban.has(pr.cid))continue;if(!clJoinable(T))break;
  const nk0=String(pr.nick||'Jugador').slice(0,16);if((pr.rj&&!C.rcFail.has(pr.cid))||C.retired.has(pr.cid))continue;// il revient : on attend la preuve (jeton secret) pour lui rendre son siège
  let nk=nk0;for(let q=2;T.seats.concat(T.gone||[]).some(x=>x.name===nk);q++)nk=nk0.slice(0,13)+' '+q;
  const seat={name:nk,av:avOk(pr.av)?pr.av:'a0',bot:false,rem:pr.cid,pk:pr.pk,spk:pr.spk,stack:T.cash?T.bl[1]*(T.cave||100):T.start,buy:1,out:false};
  if(!T.cash)for(const x of T.seats.concat(T.gone||[]))if(x.out&&x.place)x.place++;// un inscrit de plus : les places des éliminés reculent d'un rang
  if(T.seats.length<(T.maxS||10))T.seats.push(seat);else{const b=T.seats.findIndex(x=>x.bot&&(x.out||T.cash));if(b<0)break;(T.gone=T.gone||[]).push(T.seats[b]);T.hist.unshift(`${T.seats[b].name} (bot) deja su sitio.`);T.seats[b]=seat;}
  have.add(pr.cid);T.N=T.seats.length;T.f.n=T.N;// les places payées restent celles annoncées au départ
  T.hist.unshift(`${seat.name} se sienta a la mesa.`);}}
function clKick(j){const T=MT,C=CL;if(!T||!C||!C.host)return;const x=T.seats[j];if(!x||!x.rem||x.kick)return;
 if(!confirm(`¿Quitar a ${x.name} de la mesa?`+(T.cash?' Sus fichas se cuentan en el resumen.':'')))return;
 x.kick=true;x.away=true;C.ban.add(x.rem);T.ban=[...C.ban];clubPres();
 if(T.s&&T.s.phase==='bet'&&T.s.toAct===j)mStep();else mRender();clPlayersOpen();}
function clPlayersOpen(){const T=MT;if(!T||!T.club||!T.club.host)return;let el=$('plist');if(!el){el=document.createElement('div');el.id='plist';el.setAttribute('role','dialog');el.setAttribute('aria-label','Jugadores de la mesa');document.body.appendChild(el);}
 const lvN=T.mtt?mtClock(T.mtt,Date.now()).lv:mLvN(T,T.h),canRb=x=>!T.cash&&!T.mtt&&!T.over&&x.out&&!x.bot&&clRbOpen(T,lvN)&&!(T.rules.rb>0&&(x.rb||0)>=T.rules.rb);
 const L=T.seats.map((x,j)=>[x,j]).filter(([x])=>(x.rem||canRb(x))&&!x.kick&&(!x.out||T.cash||canRb(x)));
 el.innerHTML=`<div class="rp-card"><div class="rpl-h"><div><small>Partida entre amigos</small><h2>Jugadores de la mesa</h2></div><button class="x" id="plx" aria-label="Cerrar">✕</button></div>${L.length?'':'<p class="note">Todavía no hay ningún invitado en la mesa.</p>'}<div class="pll"></div>\n <p class="note">${clJoinable(T)?(CL.open?'Mesa abierta: es visible en «Mesas abiertas». ':'')+'Los recién llegados (enlace o código) reciben sus cartas en la siguiente mano.':'Esta partida ya no acepta nuevos jugadores.'}</p>\n </div>`;el.classList.add('on');
 const box=el.querySelector('.pll');for(const[x,j]of L){const r=document.createElement('div');r.className='plr';r.innerHTML=`<span class="cav">${FACES.svg(x.av)}</span><b></b><small>${x.away?'ausente':x.out?'eliminado':fmt(x.stack)+' fichas'}</small>${canRb(x)?'<button class="chip plrb">Recomprar</button>':''}${x.rem?'<button class="chip plk">Expulsar</button>':''}`;r.querySelector('b').textContent=x.name;if(r.querySelector('.plk'))r.querySelector('.plk').onclick=()=>clKick(j);if(r.querySelector('.plrb'))r.querySelector('.plrb').onclick=()=>{if(!confirm(x.name+' recompra y vuelve a la mesa?'))return;x.out=false;delete x.place;x.rb=(x.rb||0)+1;x.stack=T.start;T.hist.unshift(`${x.name} recompra (+${fmt(T.start)}).`);mRender();clPlayersOpen();};box.appendChild(r);}
 $('plx').onclick=()=>el.classList.remove('on');}
function clubKicked(moved){const w=$('cwait');clubLeave(true);if(MT){mStop();}$('game').classList.remove('on','multi');$('lobby').style.display='';try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
 showView('ch-amis');if(w){w.hidden=false;w.innerHTML=moved?'<p class="note"><b>Tu sitio se ha retomado desde otra pestaña u otro dispositivo.</b> Para jugar aquí, cierra la otra ventana y vuelve a abrir esta mesa con su código.</p>':'<p class="note"><b>El creador de la mesa te ha quitado de la partida.</b></p>';setTimeout(()=>w.scrollIntoView({block:'center'}),50);}}
function clubWatchNote(T){if(CL)CL.watch=T;const w=$('cwait');if(!w||MT)return;w.hidden=false;
 w.innerHTML=`<p class="note">${clJoinable(T)?'✅ <b>Estás en la mesa.</b> El creador te sentará en la próxima mano: tus cartas llegarán en unos segundos.':'Hay una partida en curso en esta mesa y ya no acepta nuevos jugadores (torneo empezado). Podrás jugar en la próxima partida.'}</p>`;}
// ---- liste publique des tables ouvertes (salle « lobby ») ----
const LOB={r:null,p:null,tables:[],sent:''};
const lobOk=t=>t&&/^\d{4}$/.test(String(t.code))&&String(t.code)[0]>='5';
function lobbyJoin(){if(LOB.p)return LOB.p;LOB.p=(async()=>{const room=await getRoom();if(!room)return null;try{LOB.r=await room.join('lobby-v1');}catch(e){return null;}
 LOB.r.onPeers(c=>{LOB.tables=c.peers.filter(p=>!p.isMe&&!p.sameTab&&p.presence&&p.presence.app==='lob1'&&lobOk(p.presence)).map(p=>p.presence);openUI();});lobbySync();openUI();return LOB.r;})();return LOB.p;}
function lobbyInfo(){const C=CL;if(!C||!C.host||!C.open)return null;const T=MT&&MT.club&&MT.club.host?MT:null,base={app:'lob1',cat:C.pre?C.pre.id:undefined,bk:!C.pre&&me.clubBank?clRules().price:undefined,code:C.code,name:String(me.nick||'Jugador').slice(0,16),av:me.av};
 if(T){if(T.over)return null;const lv=mLvN(T,T.h);return Object.assign(base,{cash:T.cash?1:0,bl:T.cash?T.bl:(b=>[b.sb,b.bb])(mLvB(T,lv)),n:T.seats.filter(x=>!x.out&&!x.kick).length,hm:T.seats.filter(x=>!x.bot&&!x.out&&!x.kick).length,started:1,joinable:clJoinable(T)?1:0});}
 const S=clStr(),n=Math.min(S.seats,clHuman().length+C.bots);return Object.assign(base,{cash:clCashM()?1:0,bl:clCashM()?clBl():[S.lvs[0][0],S.lvs[0][1]],n,max:S.seats,started:0,joinable:clHuman().length<S.seats?1:0});}
let lobT=null;function lobbySoon(){clearTimeout(lobT);lobT=setTimeout(lobbySync,400);}
function lobbySync(){if(!LOB.r)return;const i=lobbyInfo(),k=JSON.stringify(i||{});if(k===LOB.sent)return;LOB.sent=k;LOB.r.presence(i||{app:''}).catch(()=>{});}
function openUI(){try{saleUI();}catch(e){}const n=$('open-n'),el=$('open-l');const L=LOB.tables.filter(t=>t.joinable&&!t.cat);if(n){n.textContent=L.length?String(L.length):'';n.hidden=!L.length;}if(!el)return;
 const mine=CL?`<div class="opr mine"><span class="cav">${FACES.svg(avOk(me.av)?me.av:'a0')}</span><span class="opx"><b>${CL.host?'Tu mesa':'Tu sitio'} · código ${CL.code}</b><small>${ctStarted()?'Partida en curso':CL.host?(CL.open?'🌍 Abierta: visible para todos los jugadores':'🔒 Privada: solo la ves tú'):'Esperando el inicio'}</small></span><button class="chip rsm" id="op-mine">Voir</button></div>`:'';
 setTimeout(()=>{const b=$('op-mine');if(b)b.onclick=()=>{if(ctStarted()){$('lobby').style.display='none';$('game').classList.add('on');}else{CL.tabOn=true;ctabUI();}};},0);
 if(!LOB.r){el.innerHTML=mine+'<p class="note">Conectando con la lista de mesas…</p>';return;}
 if(!L.length){el.innerHTML=mine+'<p class="note">'+(mine?'No hay ninguna otra mesa abierta en este momento.':'No hay ninguna mesa abierta en este momento.')+'</p>'+(mine?'':'<p class="note" hidden>');if(mine)return;el.innerHTML='<p class="note">No hay ninguna mesa abierta en este momento. Crea la tuya en «Crear una partida» eligiendo <b>Abierta</b>: todos los jugadores de la app podrán sentarse.</p>';return;}
 el.innerHTML=mine;for(const t of L.sort((a,b)=>(b.n||0)-(a.n||0))){const d=document.createElement('div');d.className='opr';const bl=Array.isArray(t.bl)?t.bl.map(v=>fmt(+v||0)).join('/'):'';
  d.innerHTML=`<span class="cav">${FACES.svg(avOk(t.av)?t.av:'a0')}</span><span class="opx"><b></b><small></small></span><button class="chip rsm"></button>`;
  d.querySelector('b').textContent='Mesa de '+String(t.name||'Jugador').slice(0,16);
  d.querySelector('small').textContent=`${t.bk?`💶 ${L3('Bankroll','Bankroll','Bankroll')} ${clMoney(+t.bk)} · `:''}${t.cash?'Cash game':'Torneo'}${bl?' · ciegas '+bl:''} · ${Math.min(10,+t.n||0)}/10 jugadores · ${t.started?'en curso':'esperando'}`;
  const b=d.querySelector('button');b.textContent=t.started?'Sentarse':'Unirse';b.onclick=()=>{needNick();showView('ch-amis');const c=String(t.code);location.hash='c-'+c;clubEnter(c,false);setTimeout(()=>{const w=$('cwait');if(w)w.scrollIntoView({block:'center'});},300);};el.appendChild(d);}}
// ================= poker mental à plusieurs : personne, pas même l'hôte, ne voit les cartes des autres =================
// 1) chaque joueur chiffre le paquet avec sa clé puis le mélange ; 2) chaque joueur remplace sa clé par une clé différente
// pour chaque carte ; 3) pour ouvrir une carte il faut la clé de chaque joueur : on donne les clés des cartes des autres,
// jamais celles de ses propres cartes (sauf à l'abattage). Chaque message est signé (ECDSA) et vérifié par tous.
let MPX=null;const MPT=15000,mpHex=x=>x.toString(16),clMpVK=new Map();
async function clMpVerKey(k){const id=k.x+k.y;if(!clMpVK.has(id))clMpVK.set(id,crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:k.x,y:k.y,ext:true},{name:'ECDSA',namedCurve:'P-256'},false,['verify']));return clMpVK.get(id);}
async function clMpSend(o){const C=CL;if(!C||!C.keys||!C.keys.sk)return;const p=JSON.stringify(o);let sig;try{sig=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},C.keys.sk,new TextEncoder().encode(p)));}catch(e){return;}
 const m={c:clCid,p,s:sig};if(MPX&&o.g===MPX.g&&o.h===MPX.h)MPX.mine.set(o.k+(o.i!=null?o.i:'')+(o.st||''),m);if(CL===C)C.r.emit('mp',m).catch(()=>{});clMpHandle(o,clCid);}
function clMpSpk(cid){const C=CL;if(!C)return null;if(cid===clCid)return C.keys&&C.keys.spk;
 if(C.host&&MT&&MT.club){const x=MT.seats.find(q=>q.rem===cid&&!q.kick);return x?x.spk:null;}
 const d=C.lastD;if(!d)return null;const j=d.cids.indexOf(cid);return j>=0&&d.T.seats[j]?d.T.seats[j].spk:null;}
function clMpHostCid(){const C=CL;if(!C)return null;if(C.host)return clCid;const d=C.lastD;if(!d)return null;const j=d.T.seats.findIndex(x=>x&&x.rem===null&&!x.bot);return j>=0?d.cids[j]:null;}
async function clMpIn(m){if(!m||typeof m.p!=='string'||typeof m.c!=='string'||typeof m.s!=='string'||m.p.length>60000)return;const spk=clMpSpk(m.c);if(!spk)return;
 let ok=false;try{ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await clMpVerKey(spk),ub64(m.s),new TextEncoder().encode(m.p));}catch(e){}if(!ok)return;
 let o;try{o=JSON.parse(m.p);}catch(e){return;}clMpHandle(o,m.c);}
function clMpPlanOk(o){try{if(!Array.isArray(o.pl)||o.pl.length<2||new Set(o.pl).size!==o.pl.length||!Array.isArray(o.items)||!Array.isArray(o.bd)||o.bd.length!==5)return false;
 const all=o.bd.slice();for(const it of o.items){if(!it||!Array.isArray(it.p)||it.p.length!==2||typeof it.rc!=='string'||!o.pl.includes(it.rc))return false;all.push(...it.p);}
 if(all.some(n=>!Number.isInteger(n)||n<0||n>51)||new Set(all).size!==all.length)return false;
 if(o.pl.includes(clCid)&&!CL.host&&o.items.filter(it=>it.rc===clCid).length!==1)return false;return true;}catch(e){return false;}}
function clMpNew(o){const ck=[];for(let k=0;k<52;k++)ck.push(keygen());
 MPX={g:o.g,h:o.h,pl:o.pl,host:o.pl[0],items:o.items,bd:o.bd,me:o.pl.indexOf(clCid),key:keygen(),ck,sh:[],rk:[],hk:{},bk:{},sk:{},ok:new Map(),go:new Set(),mine:new Map(),pub:new Set(),hole:null,holes:null,err:null,acted:new Set(),allin:false,log:[]};}
function clMpHandle(o,from){if(!o||typeof o!=='object')return;
 if(o.k==='plan'){if(CL.host||from!==clMpHostCid()||!Number.isInteger(o.h))return;if(MPX&&MPX.g===o.g&&MPX.h>=o.h)return;if(!clMpPlanOk(o))return;clMpNew(o);clMpTick();return;}
 const X=MPX;if(!X||o.g!==X.g||o.h!==X.h)return;const pi=X.pl.indexOf(from);
 if(o.k==='nd'){if(pi>=0&&from!==clCid)for(const m of X.mine.values())CL.r.emit('mp',m).catch(()=>{});return;}
 if(o.k==='go'){if(from!==X.host||!['b1','b2','b3','sd'].includes(o.st))return;X.go.add(o.st);clMpTick();return;}
 if(pi<0)return;
 try{if(o.k==='sh'||o.k==='rk'){const i=o.i;if(!Number.isInteger(i)||i<0||i>3||!Array.isArray(o.v)||o.v.length!==13)return;o.v.forEach(big);(X[o.k][pi]=X[o.k][pi]||[])[i]=o.v;}
  else if(o.k==='hk'||o.k==='bk'||o.k==='sk'){if(!o.v||typeof o.v!=='object')return;const t=X[o.k][from]=X[o.k][from]||{};for(const p in o.v){const n=+p;if(Number.isInteger(n)&&n>=0&&n<52){big(o.v[p]);t[n]=o.v[p];}}}
  else if(o.k==='ok')X.ok.set(from,o.v===1?1:-1);else return;}catch(e){return;}
 clMpTick();}
const clMpDeck=parts=>{if(!parts)return null;for(let i=0;i<4;i++)if(!parts[i])return null;return[].concat(...parts);};
function clMpTick(){const X=MPX;if(!X)return;if(X.busy){X.dirty=true;return;}X.busy=true;try{let g=0;do{X.dirty=false;clMpStep(X);}while(X.dirty&&g++<20);}catch(e){X.err=e.message||'error';if(!CL.host&&!X.pub.has('ok')){X.pub.add('ok');clMpSend({g:X.g,h:X.h,k:'ok',v:0});}}X.busy=false;}
// ouvrir la carte p : appliquer les clés des autres (et la sienne)
function clMpOpen(X,D2,p,keys){let x=big(D2[p]);for(const k of keys)x=mp(x,k);return dec(x);}
// ce que le dernier instantané autorise (un hôte ne peut pas obtenir une clé avant le moment prévu)
function clMpSnapS(X){const d=CL.lastD;if(!d||d.g!==X.g||!d.T.s||d.T.s.h!==X.h)return null;return{s:d.T.s,j:d.cids.indexOf(clCid)};}
// règles du joueur : il ne donne la clé d'une carte du tableau qu'une fois sa décision de la rue précédente prise,
// et ne dévoile ses cartes qu'après sa dernière décision, sur un tableau de 5 cartes qu'il a lui-même vérifié
function clMpAllowed(X,tag){if(CL.host)return true;const q=clMpSnapS(X);if(!q||q.s.mpw!==tag||q.j<0)return false;const s=q.s,j=q.j;
 const forced=X.allin||(s.startStack&&s.startStack[j]<=s.bb)||(s.allin&&s.allin[j]&&X.acted.size>0);
 if(tag==='sd'&&s.runout&&s.phase==='bet'){const live=s.dealt.filter(k=>!s.folded[k]),can=live.filter(k=>!s.allin[k]);if(live.length<2||can.length>1||s.folded[j])return false;const nb=s.board.length;for(const st of[1,2,3]){if((st===1?3:st+2)>nb)break;const b=clMpBoardOf(X,st);if(!b)return false;const sh=st===1?s.board.slice(0,3):[s.board[st+1]];if(sh.join()!==b.join())return false;}return true;}
 if(tag==='sd'){for(const st of[1,2,3]){const b=clMpBoardOf(X,st);if(!b)return false;const sh=st===1?s.board.slice(0,3):[s.board[st+1]];if(sh.join()!==b.join())return false;}return X.acted.has(3)||forced||(Array.isArray(s.log)&&s.log.some(e=>e.p===j&&e.st===3));}
 const st=+tag.slice(1);return X.acted.has(st-1)||forced||!!s.runout;}
function clMpReleased(X){if(CL.host)return false;const q=clMpSnapS(X);return!!(q&&q.j>=0&&q.s.folded&&q.s.folded[q.j]&&q.s.dealt&&q.s.dealt.includes(q.j));}
function clMpStep(X){const n=X.pl.length,me=X.me,G={g:X.g,h:X.h};if(me<0)return;
 const chunks=(k,a)=>{for(let i=0;i<4;i++)clMpSend(Object.assign({k,i,v:a.slice(i*13,i*13+13)},G));};
 if(!X.pub.has('sh')){const inp=me===0?MSG.map(mpHex):clMpDeck(X.sh[me-1]);if(inp){if(new Set(inp).size!==52)throw new Error('mazo no válido');X.pub.add('sh');chunks('sh',shuffle(inp.map(x=>mpHex(mp(big(x),X.key.e)))));}}
 const D=clMpDeck(X.sh[n-1]);
 if(D&&!X.pub.has('rk')){const inp=me===0?D:clMpDeck(X.rk[me-1]);if(inp){if(new Set(inp).size!==52)throw new Error('mazo no válido');X.pub.add('rk');chunks('rk',inp.map((x,k)=>mpHex(mp(mp(big(x),X.key.d),X.ck[k].e))));}}
 const D2=clMpDeck(X.rk[n-1]);if(!D2)return;
 if(!X.pub.has('hk')){X.pub.add('hk');const v={};for(const it of X.items)if(it.rc!==clCid)for(const p of it.p)v[p]=mpHex(X.ck[p].d);clMpSend(Object.assign({k:'hk',v},G));}
 if(!X.holes){const others=X.pl.filter(c=>c!==clCid),mine=X.items.map((it,ix)=>[it,ix]).filter(([it])=>it.rc===clCid);
  if(others.every(c=>X.hk[c]&&mine.every(([it])=>it.p.every(p=>X.hk[c][p]!=null)))){const holes={};
   for(const[it,ix]of mine)holes[ix]=it.p.map(p=>clMpOpen(X,D2,p,others.map(c=>big(X.hk[c][p])).concat([X.ck[p].d])));
   const all=Object.values(holes).flat();if(new Set(all).size!==all.length)throw new Error('cartas duplicadas');X.holes=holes;
   if(!CL.host){X.hole=Object.values(holes)[0]||null;clMpShowHole(X);if(!X.pub.has('ok')){X.pub.add('ok');clMpSend(Object.assign({k:'ok',v:1},G));}}}}
 const rel=clMpReleased(X);
 for(const st of[1,2,3]){const tag='b'+st;if(X.pub.has(tag)||!(rel||(X.go.has(tag)&&clMpAllowed(X,tag))))continue;X.pub.add(tag);const v={};for(const p of clMpBd(X,st))v[p]=mpHex(X.ck[p].d);clMpSend(Object.assign({k:'bk',st:tag,v},G));}
 if(!CL.host&&!X.pub.has('sd')&&X.go.has('sd')&&clMpAllowed(X,'sd')&&!rel){const it=X.items.find(it=>it.rc===clCid);if(it){X.pub.add('sd');const v={};for(const p of it.p)v[p]=mpHex(X.ck[p].d);clMpSend(Object.assign({k:'sk',v},G));}}}
const clMpBd=(X,st)=>st===1?X.bd.slice(0,3):[X.bd[st+1]];
function clMpBoardOf(X,st){const D2=clMpDeck(X.rk[X.pl.length-1]);if(!D2)return null;const ps=clMpBd(X,st);if(!X.pl.every(c=>X.bk[c]&&ps.every(p=>X.bk[c][p]!=null)))return null;
 return ps.map(p=>clMpOpen(X,D2,p,X.pl.map(c=>big(X.bk[c][p]))));}
function clMpShowHole(X){const T=MT;if(!T||!T.club||T.club.host||!T.s||T.s.h!==X.h||!X.hole)return;if(!T.s.hole[0]){T.s.hole[0]=X.hole;mRender();}}
// contrôle côté joueur : le tableau affiché doit être celui que les clés ouvrent
function clMpCheck(R,d){const X=MPX;if(!X||!R.s||R.s.h!==X.h||!R.s.mp)return;try{
 // l'historique des actions d'une main ne peut que s'allonger : sinon l'hôte a réécrit la main
 if(d&&d.T.s&&Array.isArray(d.T.s.log)){const L=d.T.s.log.map(e=>[e.p,e.st,e.a,e.x||0].join(':'));if(X.log.some((k,i)=>L[i]!==k))clMpAlert();else X.log=L;}for(const st of[1,2,3]){const b=clMpBoardOf(X,st);if(!b)continue;const sh=st===1?R.s.board.slice(0,3):[R.s.board[st+1]];if(sh.length&&sh[0]!==undefined&&sh.join()!==b.join())clMpAlert();}}catch(e){}}
function clMpAlert(){if(!CL||CL.mpAlerted)return;CL.mpAlerted=true;let n=$('mpwarn');if(!n){n=document.createElement('div');n.id='mpwarn';n.className='cnote';n.setAttribute('role','alert');document.body.appendChild(n);}
 n.hidden=false;n.textContent="⚠️ Atención: la mesa que muestra el creador no coincide con las claves de cifrado de los jugadores. El reparto parece amañado.";}
// ---- côté hôte : le moteur attend le protocole ----
function clMpPlan(T,s,al){const C=CL;if(!C||!C.host||!T.club||!C.keys||!C.keys.sk||!window.BigInt)return null;const pres=new Map(C.peers.map(p=>[p.presence.cid,p.presence]));
 const parts=al.filter(i=>{const x=T.seats[i];if(x.bot||!x.rem||x.away||x.kick||!x.spk||(x.mpFail||0)>=2)return false;const q=pres.get(x.rem);return!!(q&&q.mp&&clPkEq(q.pk,x.pk)&&q.spk&&q.spk.x===x.spk.x);});
 return parts.length?parts:null;}
function clMpWait(T,s,cond,ok,tag,onTimeout){const t0=Date.now();let nd=t0;const iv=setInterval(()=>{if(MT!==T||T.s!==s){clearInterval(iv);return;}const X=MPX;
 let r=false;try{r=!X.err&&cond();}catch(e){r=false;}if(r){clearInterval(iv);ok();return;}
 const bad=X&&(X.err||[...X.ok.values()].includes(-1));if(bad||Date.now()-t0>MPT){clearInterval(iv);if(onTimeout&&!bad)onTimeout();else clMpAbort(T,s,tag);return;}
 if(X&&CL&&Date.now()-t0>2500){const now=Date.now(),live=(CL.r&&CL.r.peers?CL.r.peers():CL.peers),gone=X.pl.slice(1).filter(c=>c!==clCid&&!live.some(p=>p.presence&&p.presence.cid===c&&(!p.t||now-p.t<4500)));if(gone.length){clearInterval(iv);for(const x of T.seats)if(x.rem&&gone.includes(x.rem))x.mpFail=2;if(onTimeout)onTimeout();else clMpAbort(T,s,tag);return;}}
 if(Date.now()-nd>3000){nd=Date.now();clMpSend({g:X.g,h:X.h,k:'nd'});for(const m of X.mine.values())CL.r.emit('mp',m).catch(()=>{});}},150);}
function clMpDeal(T,s,parts,done){const pl=[clCid,...parts.map(i=>T.seats[i].rem)];
 const items=s.dealt.map((i,k)=>({p:[2*k,2*k+1],rc:parts.includes(i)?T.seats[i].rem:clCid})),bd=[0,1,2,3,4].map(q=>2*s.dealt.length+q);
 const o={g:T.gid,h:s.h,k:'plan',pl,items,bd};clMpNew(o);clMpSend(o);clMpTick();
 clMpWait(T,s,()=>MPX.holes&&MPX.pl.slice(1).every(c=>MPX.ok.get(c)===1),()=>{const X=MPX;s.dealt.forEach((i,k)=>{if(X.holes[k])s.hole[i]=X.holes[k];});for(const i of parts)T.seats[i].mpFail=0;done();},'deal');}
function clMpBoard(T,s,st,cb){const X=MPX;clMpSend({g:X.g,h:X.h,k:'go',st:'b'+st});
 clMpWait(T,s,()=>!!clMpBoardOf(X,st),()=>{let c=null;try{c=clMpBoardOf(X,st);}catch(e){}if(!c){clMpAbort(T,s,'b'+st);return;}cb(c);},'b'+st);}
function clMpShow(T,s,need,cb){const X=MPX,D2=clMpDeck(X.rk[X.pl.length-1]);clMpSend({g:X.g,h:X.h,k:'go',st:'sd'});
 const it=j=>X.items[s.dealt.indexOf(j)],has=j=>{const q=it(j);return!!(X.sk[q.rc]&&q.p.every(p=>X.sk[q.rc][p]!=null));};
 const open=()=>{for(const j of need){if(!has(j))continue;const q=it(j);try{s.hole[j]=q.p.map(p=>clMpOpen(X,D2,p,X.pl.filter(c=>c!==q.rc).map(c=>big(X.hk[c][p])).concat([big(X.sk[q.rc][p])])));}catch(e){s.hole[j]=null;}}cb();};
 clMpWait(T,s,()=>need.every(has),open,'sd',open);}// qui ne montre pas ses cartes à temps perd le pot
function clMpAbort(T,s,tag){if(MT!==T||T.s!==s)return;const X=MPX;const late=new Set();
 if(X)for(const c of X.pl.slice(1)){const miss=tag==='deal'?X.ok.get(c)!==1:tag==='sd'?false:!(X.bk[c]&&clMpBd(X,+tag.slice(1)).every(p=>X.bk[c][p]!=null));if(miss)late.add(c);}
 const names=[];for(const x of T.seats)if(x.rem&&late.has(x.rem)){x.mpFail=(x.mpFail||0)+1;names.push(x.name);}
 clVoidHand(T,`Mano anulada${names.length?': '+names.join(', ')+' no responde'+(names.length>1?'n':''):''} (reparto seguro). Se devuelven las apuestas.`);}
// montrer ses cartes après la main (bluff…) : la clé secrète du joueur permet à tous de vérifier les cartes
function clShowReq(T,s,i,tries){if(MT!==T||T.s!==s||!s.dealt.includes(i))return;s.vsh=s.vsh||[];if(s.vsh.includes(i))return;
 if(!s.hole[i]&&s.mp){const X=MPX;if(X&&X.g===T.gid&&X.h===s.h){const q=X.items[s.dealt.indexOf(i)],D2=clMpDeck(X.rk[X.pl.length-1]);if(q&&D2&&X.sk[q.rc]&&q.p.every(p=>X.sk[q.rc][p]!=null)){try{s.hole[i]=q.p.map(p=>clMpOpen(X,D2,p,X.pl.filter(c=>c!==q.rc).map(c=>big(X.hk[c][p])).concat([big(X.sk[q.rc][p])])));}catch(e){s.hole[i]=null;}}}}
 if(!s.hole[i]){if((tries||0)<12)setTimeout(()=>clShowReq(T,s,i,(tries||0)+1),300);return;}
 s.vsh.push(i);mResKey='';mRender();clubPush();}
function clShowMine(){const T=MT;if(!T||!T.club||!T.s||T.s.phase!=='done')return;const s=T.s;
 if(T.club.host){clShowReq(T,s,0);return;}
 const X=MPX;if(X&&X.h===s.h&&!X.pub.has('sd')){const it=X.items.find(it=>it.rc===clCid);if(it){X.pub.add('sd');const v={};for(const p of it.p)v[p]=mpHex(X.ck[p].d);clMpSend({g:X.g,h:X.h,k:'sk',v});}}
 clSendA({t:'sh',h:s.h});}
function clVoidHand(T,msg){const s=T.s;if(s&&s.phase!=='done')T.seats.forEach((x,j)=>{x.stack+=(s.contrib&&s.contrib[j])||0;});T.s=null;(T.hist=T.hist||[]).unshift(msg);clearTimeout(mBotT);clubPush();
 setTimeout(()=>{if(MT===T&&!T.s)mNewHand();if(MT===T&&!T.s)clubPush();},1500);}
// ================= talkie-walkie : maintenir 🎙 pour parler, les autres entendent =================
// message vocal court (15 s max), lecture automatique, son coupé joueur par joueur,
// sous-titres traduits dans la langue de chacun, phrases rapides, voix traduite (option)
const APP_LANG=(document.documentElement.lang||'fr').slice(0,2).toLowerCase();
const LOC={fr:'es-ES',en:'en-US',es:'es-ES'},FLAG={fr:'🇫🇷',en:'🇬🇧',es:'🇪🇸'};
const L3=(fr,en,es)=>(APP_LANG==='en'?en:APP_LANG==='es'?es:fr);
const QP=[['gg','Bien joué !','Well played!','¡Bien jugado!'],['nh','Belle main !','Nice hand!','¡Buena mano!'],['ty','Merci !','Thanks!','¡Gracias!'],['gl','Bonne chance !','Good luck!','¡Buena suerte!'],['go','Allez, on accélère !','Come on, speed up!','¡Vamos, más rápido!'],['bl','Joli bluff !','Nice bluff!','¡Buen farol!'],['lk','Quelle chance…','So lucky…','Qué suerte…'],['br','Je reviens dans 1 minute','Back in 1 minute','Vuelvo en 1 minuto'],['lol','😂 Mdr','😂 LOL','😂 Jajaja'],['ok','D\'accord 👍','OK 👍','Vale 👍'],['hi','Salut tout le monde ! 👋','Hi everyone! 👋','¡Hola a todos! 👋'],['by','Merci pour la partie, à la prochaine !','Thanks for the game, see you next time!','¡Gracias por la partida, hasta la próxima!']];
const qpTxt=(k,lg)=>{const q=QP.find(x=>x[0]===k);if(!q)return null;return q[lg==='en'?2:lg==='es'?3:1];};
const PTT={rec:null,st:null,chunks:[],t0:0,to:null,want:false,q:[],au:null,blocked:null,stt:null,qpAt:0,feed:[],mute:new Set((()=>{try{return JSON.parse(localStorage.getItem('hu-vmute')||'[]');}catch(e){return[];}})())};
const pttKey=n=>String(n||'').trim().toLowerCase();
const pttOK=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
const pttEsc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function pttOn(){return!!(CL&&MT&&MT.club&&$('game')&&$('game').classList.contains('on'));}
function pttToast(msg,ms){let t=$('ptttoast');if(!t){t=document.createElement('div');t.id='ptttoast';t.setAttribute('role','status');document.body.appendChild(t);}t.textContent=msg;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),ms||2600);}
function pttUI(){let w=$('pttw');const on=pttOn();if(!on){if(w)w.hidden=true;const f=$('pttfeed');if(f)f.hidden=true;if(PTT.rec)pttStop(true);return;}
 if(!w){w=document.createElement('div');w.id='pttw';w.innerHTML=`<button type="button" id="ptt" aria-label="${L3('Maintenir pour parler','Hold to talk','Mantén pulsado para hablar')}"><span class="pi">🎙</span><span class="pl"></span></button><div class="ptt2"><button type="button" id="pttq" aria-label="${L3('Phrases rapides','Quick messages','Frases rápidas')}">💬</button><button type="button" id="pttm" aria-label="${L3('Réglages du vocal','Voice settings','Ajustes de voz')}">🔊</button></div>`;document.body.appendChild(w);
  const b=$('ptt');const dn=e=>{e.preventDefault();if(me.micOff){pttSet();return;}pttStart();},up=e=>{e.preventDefault();pttStop();};
  b.addEventListener('pointerdown',dn);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('pointerleave',e=>{if(PTT.rec||PTT.want)up(e);});b.addEventListener('contextmenu',e=>e.preventDefault());
  b.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){dn(e);}});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')up(e);});
  $('pttm').onclick=()=>pttSet();$('pttq').onclick=()=>qpOpen();}
 w.hidden=false;const b=$('ptt');b.classList.toggle('off',!!me.micOff);b.querySelector('.pl').textContent=PTT.rec?L3('Je parle…','Talking…','Hablando…'):me.micOff?L3('Micro coupé','Mic off','Micro apagado'):(L3('Parler','Talk','Hablar')+(trMode()?' 🌍':''));$('pttm').textContent=me.vOff?'🔇':'🔊';
 const f=$('pttfeed');if(f)f.hidden=false;}
// ---- reconnaissance de la parole (sous-titres), sur le téléphone de celui qui parle ----
const SRC=window.SpeechRecognition||window.webkitSpeechRecognition;
function sttStart(){if(!SRC||me.sttOff)return null;try{const r=new SRC();r.lang=LOC[APP_LANG]||'es-ES';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;const o={r,fin:'',tmp:'',done:false,cb:null};
 r.onresult=e=>{let f='',t='';for(let i=0;i<e.results.length;i++){if(e.results[i].isFinal)f+=e.results[i][0].transcript+' ';else t+=e.results[i][0].transcript+' ';}o.fin=f.trim();o.tmp=t.trim();};
 const end=()=>{o.done=true;if(o.cb){const cb=o.cb;o.cb=null;cb((o.fin+' '+o.tmp).trim());}};r.onend=end;r.onerror=end;r.start();return o;}catch(e){return null;}}
function sttStop(o,cb){if(!o){cb('');return;}if(o.done){cb((o.fin+' '+o.tmp).trim());return;}o.cb=cb;try{o.r.stop();}catch(e){}setTimeout(()=>{if(o.cb){const c=o.cb;o.cb=null;c((o.fin+' '+o.tmp).trim());}},2500);}
// ---- traduction : moteur du navigateur s'il existe, sinon service public gratuit ----
const TRC=new Map();
async function trText(t,from,to){if(!t||from===to)return t;const k=from+'>'+to+':'+t;if(TRC.has(k))return TRC.get(k);let r=null;const sig=()=>(window.AbortSignal&&AbortSignal.timeout)?AbortSignal.timeout(6000):undefined;
 const lim=(p,ms)=>Promise.race([p,new Promise(res=>setTimeout(()=>res(null),ms))]);
 try{if(window.Translator&&Translator.create&&Translator.availability){const av=await lim(Translator.availability({sourceLanguage:from,targetLanguage:to}),1200);if(av==='available'){const tr=await lim(Translator.create({sourceLanguage:from,targetLanguage:to}),2000);if(tr)r=await lim(tr.translate(t),3000);}}}catch(e){r=null;}
 if(!r)try{const j=await(await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl='+from+'&tl='+to+'&q='+encodeURIComponent(t),{signal:sig()})).json();r=(j&&j[0]||[]).map(x=>x[0]).join('')||null;}catch(e){r=null;}
 if(!r)try{const j=await(await fetch('https://api.mymemory.translated.net/get?langpair='+from+'|'+to+'&q='+encodeURIComponent(t),{signal:sig()})).json();if(j&&+j.responseStatus===200&&j.responseData)r=j.responseData.translatedText||null;}catch(e){r=null;}
 if(r){TRC.set(k,r);if(TRC.size>200)TRC.delete(TRC.keys().next().value);}return r;}
// ---- fil des sous-titres ----
function feedAdd(o){let f=$('pttfeed');if(!f){f=document.createElement('div');f.id='pttfeed';f.setAttribute('aria-live','polite');document.body.appendChild(f);}
 o.at=Date.now();o.el=document.createElement('div');o.el.className='fm'+(o.mine?' me':'');f.appendChild(o.el);PTT.feed.push(o);while(f.children.length>3)f.firstChild.remove();if(PTT.feed.length>40)PTT.feed.shift();feedDraw(o);
 const el=o.el;setTimeout(()=>{el.classList.add('old');},14000);setTimeout(()=>{el.remove();},15000);}
function feedDraw(o){if(!o.el)return;const fl=FLAG[o.lg]||'';const shown=o.tr||o.tx;const tr=o.tr&&o.tr!==o.tx;
 o.el.innerHTML=`<b>${fl} ${pttEsc(o.nick)}</b> ${o.qp?'💬 ':o.mine?'🎙 ':''}<span class="ft">${pttEsc(shown)}</span>${o.wait?` <small class="fw">${L3('traduction…','translating…','traduciendo…')}</small>`:''}${tr?` <small class="fo" title="${pttEsc(o.tx)}">${L3('traduit','translated','traducido')}</small>`:''}`;
 if(tr){o.el.onclick=()=>{o.el.classList.toggle('orig');const s=o.el.querySelector('.ft');s.textContent=o.el.classList.contains('orig')?o.tx:o.tr;};}}
// ---- voix traduite (lecture de la traduction par la voix du téléphone) ----
function ttsSay(t){if(!t||me.vOff||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;const go=()=>{if(PTT.au||PTT.q.length){setTimeout(go,300);return;}try{const u=new SpeechSynthesisUtterance(t);u.lang=LOC[APP_LANG]||'es-ES';const v=speechSynthesis.getVoices().filter(x=>x.lang&&x.lang.toLowerCase().startsWith(APP_LANG));if(v.length)u.voice=v.find(x=>/google|natural|premium|enhanced/i.test(x.name))||v[0];u.rate=1.05;speechSynthesis.speak(u);}catch(e){}};go();}
// mode « traduction » : seule la reconnaissance vocale écoute (pas d'enregistrement en même temps : sur Android,
// les deux se disputent le micro et l'un des deux reste muet). Le texte part, chacun le lit et l'entend traduit.
function trMode(){return me.vmode==='tr'&&!!SRC;}
function trStart(){if(PTT.rec||PTT.want)return;PTT.want=true;PTT.cancel=false;const o=sttStart();if(!o){PTT.want=false;pttToast(L3('La reconnaissance vocale ne marche pas sur ce navigateur : utilisez Chrome (Android) ou Safari (iPhone).','Speech recognition does not work in this browser: use Chrome (Android) or Safari (iPhone).','El reconocimiento de voz no funciona en este navegador: usa Chrome (Android) o Safari (iPhone).'),4500);return;}
 PTT.rec={state:'recording',tr:1,stop(){this.state='inactive';const d=(Date.now()-PTT.t0)/1000;PTT.rec=null;PTT.stt=null;pttBtn(false);
  sttStop(o,tx=>{tx=String(tx||'').replace(/\s+/g,' ').trim().slice(0,300);if(PTT.cancel)return;if(!tx){pttToast(d<0.8?L3('Maintenez le bouton 🎙 enfoncé pendant que vous parlez.','Keep holding 🎙 while you talk.','Mantén pulsado 🎙 mientras hablas.'):L3('Je n\'ai rien compris : parlez plus près du téléphone et réessayez.','I didn\'t catch that: speak closer to the phone and try again.','No he entendido nada: habla más cerca del teléfono y vuelve a intentarlo.'),3500);return;}
   const C=CL;if(!C||!C.r)return;const id=Math.random().toString(36).slice(2,10);C.r.emit('vt',{id,nick:(me.nick||'Jugador').slice(0,16),lg:APP_LANG,tx,say:1}).then(()=>pttToast(L3('✓ Envoyé : chacun l\'entend dans sa langue','✓ Sent: everyone hears it in their language','✓ Enviado: cada uno lo oye en su idioma'),1600)).catch(()=>pttToast(L3('Envoi impossible : vérifiez votre connexion.','Could not send: check your connection.','No se pudo enviar: revisa tu conexión.')));feedAdd({nick:me.nick||L3('Moi','Me','Yo'),lg:APP_LANG,tx,mine:true});});}};
 PTT.stt=o;PTT.t0=Date.now();pttBtn(true);PTT.to=setTimeout(()=>{pttStop();},15000);}
async function pttStart(){if(trMode()){trStart();return;}if(PTT.rec||PTT.want)return;if(!pttOK()){pttToast(L3('Le micro n\'est pas disponible sur ce navigateur.','The microphone is not available in this browser.','El micrófono no está disponible en este navegador.'));return;}
 PTT.want=true;PTT.cancel=false;let st;$('ptt').classList.add('arm');
 try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});}catch(err){PTT.want=false;$('ptt').classList.remove('arm');pttToast(L3('Micro refusé : autorisez le micro pour 3Bet-poker dans les réglages du téléphone.','Microphone blocked: allow the microphone for 3Bet-poker in your phone settings.','Micrófono bloqueado: permite el micrófono para 3Bet-poker en los ajustes del teléfono.'),4200);return;}
 $('ptt').classList.remove('arm');if(!PTT.want||!pttOn()){st.getTracks().forEach(t=>t.stop());PTT.want=false;return;}
 const mt=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(m=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(m))||'';
 let r;try{r=new MediaRecorder(st,Object.assign({audioBitsPerSecond:24000},mt?{mimeType:mt}:{}));}catch(e){try{r=new MediaRecorder(st);}catch(e2){st.getTracks().forEach(t=>t.stop());PTT.want=false;pttToast(L3('Enregistrement impossible sur ce navigateur.','Recording is not possible in this browser.','No se puede grabar en este navegador.'));return;}}
 PTT.rec=r;PTT.st=st;PTT.chunks=[];PTT.t0=Date.now();if(PTT.au)PTT.au.volume=0.25;const stt=PTT.stt=null;
 r.ondataavailable=ev=>{if(ev.data&&ev.data.size)PTT.chunks.push(ev.data);};
 r.onstop=()=>{st.getTracks().forEach(t=>t.stop());const d=(Date.now()-PTT.t0)/1000,bl=new Blob(PTT.chunks,{type:r.mimeType||mt||'audio/webm'});PTT.rec=null;PTT.st=null;PTT.stt=null;pttBtn(false);if(PTT.au)PTT.au.volume=1;
  if(PTT.cancel||!bl.size){sttStop(stt,()=>{});return;}if(d<0.6){sttStop(stt,()=>{});pttToast(L3('Maintenez le bouton 🎙 enfoncé pendant que vous parlez.','Keep holding 🎙 while you talk.','Mantén pulsado 🎙 mientras hablas.'));return;}
  const id=Math.random().toString(36).slice(2,10);pttSend(bl,d,id);
};
 r.start(250);pttBtn(true);PTT.to=setTimeout(()=>{pttStop();pttToast(L3('15 secondes maximum par message.','15 seconds max per message.','15 segundos como máximo por mensaje.'));},15000);}
function pttStop(cancel){PTT.want=false;clearTimeout(PTT.to);if(cancel)PTT.cancel=true;if(PTT.rec&&PTT.rec.state!=='inactive')try{PTT.rec.stop();}catch(e){}}
function pttBtn(on){const b=$('ptt');if(!b)return;b.classList.toggle('rec',on);b.querySelector('.pl').textContent=on?L3('Je parle…','Talking…','Hablando…'):me.micOff?L3('Micro coupé','Mic off','Micro apagado'):(L3('Parler','Talk','Hablar')+(trMode()?' 🌍':''));if(on&&navigator.vibrate)try{navigator.vibrate(20);}catch(e){}}
function pttSend(bl,d,id){if(bl.size>100000){pttToast(L3('Message trop long, faites plus court.','Message too long, keep it shorter.','Mensaje demasiado largo, hazlo más corto.'));return;}const C=CL;if(!C||!C.r)return;const fr=new FileReader();
 fr.onload=()=>{if(CL!==C)return;C.r.emit('v',{cid:clCid,id,lg:APP_LANG,nick:(me.nick||'Jugador').slice(0,16),a:String(fr.result),d:Math.round(d*10)/10}).then(()=>pttToast(L3('✓ Message vocal envoyé à la table','✓ Voice message sent to the table','✓ Mensaje de voz enviado a la mesa'),1400)).catch(()=>pttToast(L3('Envoi impossible : vérifiez votre connexion.','Could not send: check your connection.','No se pudo enviar: revisa tu conexión.')));};fr.readAsDataURL(bl);}
const pttNick=d=>String(d&&d.nick||'Jugador').replace(/\s+/g,' ').trim().slice(0,16)||'Jugador';
const pttLg=d=>(['fr','en','es'].includes(d&&d.lg)?d.lg:'fr');
function pttIn(d){if(!d||typeof d.a!=='string'||d.a.length>140000||!/^data:audio\/[a-z0-9.+-]+[;,]/i.test(d.a)||!/;base64,/.test(d.a.slice(0,80)))return;
 const nick=pttNick(d);if(me.vOff||PTT.mute.has(pttKey(nick))||!pttOn())return;
 PTT.q.push({nick,a:d.a});if(PTT.q.length>4)PTT.q.shift();pttPlay();}
// sous-titre d'un message vocal reçu
function pttTx(d){if(!d||typeof d.tx!=='string'||!pttOn())return;const nick=pttNick(d),lg=pttLg(d),tx=d.tx.replace(/\s+/g,' ').trim().slice(0,300);if(!tx||me.vOff||PTT.mute.has(pttKey(nick)))return;
 const o={nick,lg,tx,wait:lg!==APP_LANG};feedAdd(o);if(lg===APP_LANG){if(d.say&&me.vtts!==false)ttsSay(nick+' : '+tx);return;}
 trText(tx,lg,APP_LANG).then(t=>{o.wait=false;if(t)o.tr=t;feedDraw(o);if(t&&(d.say?me.vtts!==false:me.vtts))ttsSay(nick+' : '+t);});}
// phrases rapides : chacun les lit dans sa langue, traduction parfaite
function qpIn(d){if(!d||!pttOn())return;const nick=pttNick(d),t=qpTxt(String(d.k||''),APP_LANG);if(!t||PTT.mute.has(pttKey(nick)))return;feedAdd({nick,lg:pttLg(d),tx:t,qp:1});if(window.SND)try{SND.play('chip',0);}catch(e){}
 if(MT&&MT.seats)MT.seats.forEach((x,j)=>{if(x&&pttKey(x.name)===pttKey(nick)){const e=document.querySelector(`#mseats .ms[data-j="${j}"]`);if(e){e.classList.add('spk');setTimeout(()=>e.classList.remove('spk'),1800);}}});}
function qpOpen(){let el=$('qpset');if(!el){el=document.createElement('div');el.id='qpset';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
 el.setAttribute('aria-label',L3('Phrases rapides','Quick messages','Frases rápidas'));
 el.innerHTML=`<div class="pts"><div class="pth"><b>💬 ${L3('Phrases rapides','Quick messages','Frases rápidas')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div><p class="note">${L3('Chaque joueur la lit dans sa langue.','Each player reads it in their own language.','Cada jugador la lee en su idioma.')}</p><div class="qpg">${QP.map(q=>`<button type="button" class="qpb" data-k="${q[0]}">${pttEsc(qpTxt(q[0],APP_LANG))}</button>`).join('')}</div></div>`;
 el.classList.add('on');el.querySelector('[data-x]').onclick=()=>el.classList.remove('on');
 el.querySelectorAll('.qpb').forEach(b=>b.onclick=()=>{const now=Date.now();if(now-PTT.qpAt<1500)return;PTT.qpAt=now;const C=CL;if(!C||!C.r)return;const k=b.dataset.k;C.r.emit('qp',{k,nick:(me.nick||'Jugador').slice(0,16),lg:APP_LANG}).catch(()=>{});feedAdd({nick:me.nick||L3('Moi','Me','Yo'),lg:APP_LANG,tx:qpTxt(k,APP_LANG),qp:1,mine:true});el.classList.remove('on');});}
const SILENT='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
function pttEl(){if(!PTT.el){try{PTT.el=new Audio();PTT.el.preload='auto';PTT.el.setAttribute('playsinline','');}catch(e){PTT.el=null;}}return PTT.el;}
document.addEventListener('pointerdown',()=>{if(PTT.unl||!CL)return;PTT.unl=1;const a=pttEl();if(a&&!PTT.au){try{a.src=SILENT;a.play().catch(()=>{PTT.unl=0;});}catch(e){PTT.unl=0;}}
 try{if(window.speechSynthesis&&window.SpeechSynthesisUtterance){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u);}}catch(e){}},true);
function pttPlay(){if(PTT.au||!PTT.q.length)return;const x=PTT.q.shift();let au=pttEl();try{if(!au)au=new Audio();au.onended=au.onerror=null;au.src=x.a;au.volume=1;}catch(e){return;}PTT.au=au;const tok=PTT.tok=(PTT.tok||0)+1;if(PTT.rec)au.volume=0.25;
 let done=false;const end=()=>{if(done||PTT.tok!==tok)return;done=true;if(PTT.au===au)PTT.au=null;pttSpk(x.nick,false);pttPlay();};au.onended=end;au.onerror=end;setTimeout(end,17000);
 pttSpk(x.nick,true);au.play().catch(()=>{done=true;PTT.au=null;pttSpk(x.nick,false);PTT.blocked=x;pttToast(L3(`🔊 ${x.nick} a parlé : touchez l'écran pour l'écouter`,`🔊 ${x.nick} sent a voice message: tap the screen to listen`,`🔊 ${x.nick} ha hablado: toca la pantalla para escucharlo`),5000);});}
document.addEventListener('pointerdown',e=>{if(!PTT.blocked||(e.target&&e.target.closest&&e.target.closest('#pttw')))return;const x=PTT.blocked;PTT.blocked=null;PTT.q.unshift(x);pttPlay();},true);
function pttSpk(nick,on){let s=$('pttsp');if(!s){s=document.createElement('div');s.id='pttsp';s.setAttribute('aria-live','polite');document.body.appendChild(s);}
 document.querySelectorAll('#mseats .ms.spk').forEach(e=>e.classList.remove('spk'));document.querySelectorAll('#tv .tvs').forEach(e=>e.classList.toggle('spk',!!on&&pttKey(e.dataset.n)===pttKey(nick)));
 if(!on){s.classList.remove('on');return;}const T=MT;if(T&&T.seats)T.seats.forEach((x,j)=>{if(x&&pttKey(x.name)===pttKey(nick)){const e=document.querySelector(`#mseats .ms[data-j="${j}"]`);if(e)e.classList.add('spk');}});
 s.innerHTML='';const i=document.createElement('span');i.className='wv';i.innerHTML='<i></i><i></i><i></i><i></i>';const n=document.createElement('b');n.textContent=nick;const m=document.createElement('button');m.type='button';m.textContent=L3('🔇 Couper','🔇 Mute','🔇 Silenciar');m.setAttribute('aria-label',L3('Couper le son de ','Mute ','Silenciar a ')+nick);
 m.onclick=()=>{pttMute(nick,true);if(PTT.au){PTT.au.pause();PTT.au.onended&&PTT.au.onended();}PTT.q=PTT.q.filter(y=>pttKey(y.nick)!==pttKey(nick));pttToast(L3(`🔇 Vous n'entendez plus ${nick}. Réglages : bouton 🔊`,`🔇 ${nick} is muted. Settings: 🔊 button`,`🔇 ${nick} silenciado. Ajustes: botón 🔊`),3000);};
 s.append(i,n,document.createTextNode(L3(' parle',' is talking',' está hablando')),m);s.classList.add('on');}
function pttMute(nick,on){const k=pttKey(nick);if(on)PTT.mute.add(k);else PTT.mute.delete(k);try{localStorage.setItem('hu-vmute',JSON.stringify([...PTT.mute].slice(-60)));}catch(e){}}
function pttSet(){let el=$('pttset');if(!el){el=document.createElement('div');el.id='pttset';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
 el.setAttribute('aria-label',L3('Vocal','Voice','Voz'));
 const T=MT;const P=T&&T.seats?T.seats.filter((x,j)=>j>0&&x&&!x.bot&&x.name).map(x=>x.name):[];
 const row=(id,on,t,s)=>`<label class="ptr"><span><b>${t}</b><small>${s}</small></span><input type="checkbox" id="${id}"${on?' checked':''}></label>`;
 el.innerHTML=`<div class="pts"><div class="pth"><b>🎙 ${L3('Vocal de la table','Table voice chat','Voz de la mesa')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div>
 <p class="note">${L3('Maintenez le bouton <b>🎙 Parler</b> pendant que vous parlez, relâchez pour envoyer : tous les joueurs de la table vous entendent.','Hold <b>🎙 Talk</b> while you speak and release to send: every player at the table hears you.','Mantén pulsado <b>🎙 Hablar</b> mientras hablas y suelta para enviar: todos los jugadores de la mesa te oyen.')}</p>
 ${row('pt-mic',!me.micOff,L3('Mon micro','My microphone','Mi micrófono'),me.micOff?L3('Coupé : personne ne vous entend','Off: nobody can hear you','Apagado: nadie te oye'):L3('Actif quand vous maintenez 🎙','On while you hold 🎙','Activo mientras mantienes 🎙'))}
 ${row('pt-all',!me.vOff,L3('Entendre les autres','Hear other players','Oír a los demás'),me.vOff?L3('Tous les joueurs sont coupés','All players are muted','Todos los jugadores silenciados'):L3('Les messages se lisent tout seuls','Messages play automatically','Los mensajes se reproducen solos'))}
 <h4>${L3('Quand j\'appuie sur 🎙','When I hold 🎙','Cuando mantengo 🎙')}</h4>
 <label class="ptr"><span><b>🗣 ${L3('Ma voix','My voice','Mi voz')}</b><small>${L3('Les autres entendent votre vraie voix. Idéal entre amis qui parlent la même langue.','Others hear your real voice. Best with friends who speak the same language.','Los demás oyen tu voz real. Ideal entre amigos que hablan el mismo idioma.')}</small></span><input type="radio" name="ptmode" value="voice"${me.vmode!=='tr'?' checked':''}></label>
 <label class="ptr"><span><b>🌍 ${L3('Traduction','Translation','Traducción')}</b><small>${SRC?L3('Le téléphone écrit ce que vous dites. Chaque joueur le lit et l\'entend dans sa langue, avec la voix du téléphone.','Your phone writes down what you say. Each player reads and hears it in their own language, with the phone\'s voice.','El teléfono escribe lo que dices. Cada jugador lo lee y lo oye en su idioma, con la voz del teléfono.'):L3('Pas disponible sur ce navigateur : utilisez Chrome (Android) ou Safari (iPhone).','Not available in this browser: use Chrome (Android) or Safari (iPhone).','No disponible en este navegador: usa Chrome (Android) o Safari (iPhone).')}</small></span><input type="radio" name="ptmode" value="tr"${me.vmode==='tr'?' checked':''}${SRC?'':' disabled'}></label>
 ${row('pt-tts',me.vtts!==false,L3('Lire les messages traduits à voix haute','Read translated messages aloud','Leer en voz alta los mensajes traducidos'),L3('Quand un joueur utilise « Traduction », votre téléphone lit son message dans votre langue','When a player uses “Translation”, your phone reads their message in your language','Cuando un jugador usa «Traducción», tu teléfono lee su mensaje en tu idioma'))}
 <h4>${L3('Couper un joueur','Mute a player','Silenciar a un jugador')}</h4>${P.length?P.map((n,i)=>{const m=PTT.mute.has(pttKey(n));return`<div class="ptp${m?' m':''}"><span>${m?'🔇':'🔊'} ${pttEsc(n)}</span><button type="button" class="chip" data-i="${i}">${m?L3('Réactiver','Unmute','Reactivar'):L3('Couper le son','Mute','Silenciar')}</button></div>`;}).join(''):`<p class="note">${L3('Aucun autre joueur à la table pour l\'instant.','No other players at the table yet.','Todavía no hay otros jugadores en la mesa.')}</p>`}
 <p class="note pts-n">${L3('Les sous-titres utilisent la reconnaissance vocale du téléphone (Google ou Apple) et un service de traduction en ligne.','Subtitles use your phone\'s speech recognition (Google or Apple) and an online translation service.','Los subtítulos usan el reconocimiento de voz del teléfono (Google o Apple) y un servicio de traducción en línea.')}</p></div>`;
 el.classList.add('on');el.querySelector('[data-x]').onclick=()=>el.classList.remove('on');
 $('pt-mic').onchange=e=>{me.micOff=!e.target.checked;saveMe();pttUI();pttSet();};$('pt-all').onchange=e=>{me.vOff=!e.target.checked;saveMe();if(me.vOff){PTT.q=[];if(PTT.au){PTT.au.pause();PTT.au.onended&&PTT.au.onended();}}pttUI();pttSet();};
 el.querySelectorAll('input[name=ptmode]').forEach(x=>x.onchange=()=>{me.vmode=x.value;saveMe();pttToast(x.value==='tr'?L3('🌍 Traduction : maintenez 🎙, parlez, relâchez.','🌍 Translation: hold 🎙, speak, release.','🌍 Traducción: mantén 🎙, habla, suelta.'):L3('🗣 Ma voix : maintenez 🎙, parlez, relâchez.','🗣 My voice: hold 🎙, speak, release.','🗣 Mi voz: mantén 🎙, habla, suelta.'),2600);pttUI();});$('pt-tts').onchange=e=>{me.vtts=e.target.checked;saveMe();if(me.vtts)ttsSay(L3('Voix traduite activée','Translated voice on','Voz traducida activada'));};
 el.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const n=P[+b.dataset.i];pttMute(n,!PTT.mute.has(pttKey(n)));pttSet();});}
// ================= Mode Télé : la télé affiche la table, chaque téléphone garde ses cartes =================
// la télé rejoint la salle comme simple spectateur : elle ne reçoit que l'état public de la table (cartes cachées chiffrées)
const TV={r:null,code:null,d:null,v:-1,ep:-1,at:0,iv:null,lock:null,last:''};
function tvOpen(code){let el=$('tv');if(!el){el=document.createElement('div');el.id='tv';el.setAttribute('role','dialog');el.setAttribute('aria-label',L3('Mode Télé','TV mode','Modo TV'));document.body.appendChild(el);}
 el.classList.add('on');document.body.classList.add('tvon');if(code)tvJoin(String(code));else tvAsk();}
function tvAsk(msg){const el=$('tv');el.innerHTML=`<div class="tvask"><div class="tvlogo">RAW<span>3</span>BET <small>📺 ${L3('Mode Télé','TV mode','Modo TV')}</small></div>
 <p>${L3('La télé affiche la table pour tout le monde. Chaque joueur garde ses cartes et ses boutons sur son téléphone.','The TV shows the table to everyone. Each player keeps their cards and buttons on their phone.','La tele muestra la mesa a todos. Cada jugador tiene sus cartas y botones en su teléfono.')}</p>
 <ol><li>${L3('Sur un téléphone, créez une partie entre amis.','On a phone, create a game with friends.','En un teléfono, crea una partida entre amigos.')}</li><li>${L3('Tapez ici le code de la table (4 chiffres).','Type the table code here (4 digits).','Escribe aquí el código de la mesa (4 cifras).')}</li><li>${L3('Branchez cet écran sur la télé (câble HDMI, Chromecast, AirPlay) ou ouvrez cette page directement sur le navigateur de la télé.','Connect this screen to the TV (HDMI cable, Chromecast, AirPlay) or open this page in the TV\'s own browser.','Conecta esta pantalla a la tele (cable HDMI, Chromecast, AirPlay) o abre esta página en el navegador de la tele.')}</li></ol>
 <form id="tvf" class="tvf"><input id="tvc" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="1234" aria-label="${L3('Code de la table','Table code','Código de la mesa')}"><button class="big b-gold" type="submit">${L3('Afficher la table','Show the table','Mostrar la mesa')}</button></form>
 ${msg?`<p class="tverr">${msg}</p>`:''}<button type="button" class="tvx" id="tvx">✕ ${L3('Quitter le mode Télé','Exit TV mode','Salir del modo TV')}</button></div>`;
 $('tvf').onsubmit=e=>{e.preventDefault();const c=$('tvc').value.replace(/\D/g,'');if(c.length<3){$('tvc').focus();return;}tvJoin(c);};$('tvx').onclick=tvClose;setTimeout(()=>{const i=$('tvc');if(i)i.focus();},50);}
async function tvJoin(code){const el=$('tv');TV.code=code;TV.d=null;TV.v=-1;TV.ep=-1;el.innerHTML=`<div class="tvask"><div class="tvlogo">RAW<span>3</span>BET <small>📺</small></div><p>${L3('Connexion à la table','Connecting to table','Conectando con la mesa')} <b>${pttEsc(code)}</b>…</p></div>`;
 try{history.replaceState(null,'','#tv-'+code);}catch(e){}
 if(TV.r){try{TV.r.leave();}catch(e){}TV.r=null;}
 const room=await getRoom();if(!room){tvAsk(L3('Pas de connexion au serveur de jeu.','Can\'t reach the game server.','No hay conexión con el servidor de juego.'));return;}
 let r;try{r=await room.join('c-'+code);}catch(e){tvAsk(L3('Pas de connexion au serveur de jeu. Vérifiez internet.','Can\'t reach the game server. Check your internet connection.','No hay conexión con el servidor de juego. Revisa internet.'));return;}
 if(TV.code!==code){try{r.leave();}catch(e){}return;}TV.r=r;
 r.on('s',m=>{if(TV.r===r)tvSnap(m.data);});
 r.on('v',m=>{if(TV.r!==r||!m.data||me.vOff)return;const d=m.data;if(typeof d.a!=='string'||d.a.length>140000||!/^data:audio\/[a-z0-9.+-]+[;,]/i.test(d.a))return;const nick=pttNick(d);if(PTT.mute.has(pttKey(nick)))return;PTT.q.push({nick,a:d.a});if(PTT.q.length>4)PTT.q.shift();pttPlay();});
 r.on('vt',m=>{if(TV.r!==r||!m.data)return;const d=m.data;if(typeof d.tx!=='string')return;const nick=pttNick(d),lg=pttLg(d),tx=d.tx.replace(/\s+/g,' ').trim().slice(0,300);if(!tx)return;const o={nick,lg,tx,wait:lg!==APP_LANG};feedAdd(o);if(lg!==APP_LANG)trText(tx,lg,APP_LANG).then(t=>{o.wait=false;if(t)o.tr=t;feedDraw(o);});});
 r.on('qp',m=>{if(TV.r!==r||!m.data)return;const d=m.data,t=qpTxt(String(d.k||''),APP_LANG);if(t)feedAdd({nick:pttNick(d),lg:pttLg(d),tx:t,qp:1});});
 r.onPeers(c=>{if(TV.r!==r)return;TV.peers=c.peers.filter(p=>!p.sameTab&&p.presence&&p.presence.app==='club1').map(p=>String(p.presence.nick||'').slice(0,16));if(!TV.d)tvDraw();});
 try{r.presence({app:'tv1'});}catch(e){}
 clearInterval(TV.iv);TV.iv=setInterval(()=>{if(TV.r!==r)return;tvTick();},500);
 try{if(navigator.wakeLock&&!TV.lock)TV.lock=await navigator.wakeLock.request('screen');}catch(e){}
 tvDraw();}
async function tvSnap(m){if(!m||typeof m.p!=='string'||typeof m.s!=='string'||m.p.length>900000)return;let d;try{d=JSON.parse(m.p);}catch(e){return;}if(!d||!d.T||!Array.isArray(d.T.seats))return;
 const ep=d.ep||0;if(ep<TV.ep||(ep===TV.ep&&d.v<=TV.v&&d.g===(TV.d&&TV.d.g)))return;
 const hj=d.T.seats.findIndex(x=>x&&x.rem===null&&!x.bot),hs=hj>=0?d.T.seats[hj].spk:null;if(!hs||!hs.x)return;
 if(TV.hk&&TV.hk!==hs.x&&ep<=TV.ep)return;
 let ok=false;try{ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await clMpVerKey(hs),ub64(m.s),new TextEncoder().encode(m.p));}catch(e){}if(!ok)return;
 TV.hk=hs.x;TV.ep=ep;TV.v=d.v;TV.at=Date.now();TV.d=d;TV.T=JSON.parse(JSON.stringify(d.T),(k,v)=>v&&v.__set?new Set(v.__set):v);tvDraw();}
function tvClose(){const el=$('tv');if(el){el.classList.remove('on');el.innerHTML='';}document.body.classList.remove('tvon');clearInterval(TV.iv);if(TV.r){try{TV.r.leave();}catch(e){}}TV.r=null;TV.code=null;TV.d=null;PTT.q=[];if(PTT.au)PTT.au.pause();
 try{if(TV.lock){TV.lock.release();TV.lock=null;}}catch(e){}try{if(document.fullscreenElement)document.exitFullscreen();}catch(e){}try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}const f=$('pttfeed');if(f)f.hidden=true;}
const TVACT={f:()=>L3('Couché','Fold','Se retira'),k:()=>L3('Parole','Check','Pasa'),c:()=>L3('Suit','Call','Iguala'),r:()=>L3('Relance','Raise','Sube')};
function tvDraw(){const el=$('tv');if(!el||!el.classList.contains('on')||!TV.code)return;const T=TV.T,esc=pttEsc,url=(location.origin+location.pathname).replace(/index\.html$/,'').replace(/^https?:\/\//,'');
 const head=`<div class="tvh"><div class="tvlogo sm">RAW<span>3</span>BET</div><div class="tvi" id="tvi"></div><div class="tvj">${L3('Unirse','Join','Unirse')}: <b>${esc(url)}</b> · ${L3('code','code','código')} <b class="tvcode">${esc(TV.code)}</b></div><div class="tvbtn"><button type="button" id="tvfs" title="${L3('Plein écran','Full screen','Pantalla completa')}">⛶</button><button type="button" id="tvsnd" title="${L3('Son','Sound','Sonido')}">${me.vOff?'🔇':'🔊'}</button><button type="button" id="tvq" title="${L3('Quitter','Exit','Salir')}">✕</button></div></div>`;
 let body='';
 if(!T||!T.s){const P=TV.peers||[];body=`<div class="tvwait"><h2>${L3('En attente du lancement de la partie','Waiting for the game to start','Esperando a que empiece la partida')}</h2><p>${L3('Les joueurs rejoignent la table avec le code','Players join the table with code','Los jugadores se unen a la mesa con el código')} <b class="tvcode">${esc(TV.code)}</b></p><div class="tvpl">${P.length?P.map(n=>`<span>${esc(n||'?')}</span>`).join(''):`<span class="note">${L3('Aucun joueur détecté pour l\'instant','No players detected yet','Aún no se detectan jugadores')}</span>`}</div></div>`;}
 else body=tvTable(T);
 el.innerHTML=head+body;
 $('tvq').onclick=tvClose;$('tvsnd').onclick=()=>{me.vOff=!me.vOff;saveMe();if(me.vOff){PTT.q=[];if(PTT.au)PTT.au.pause();}tvDraw();};
 $('tvfs').onclick=()=>{try{if(document.fullscreenElement)document.exitFullscreen();else el.requestFullscreen({navigationUI:'hide'}).catch(()=>{});}catch(e){}};tvTick();tvFit();}
function tvPot(s){return(s.contrib||[]).reduce((a,b)=>a+(b||0),0);}
function tvTable(T){const s=T.s,N=T.seats.length,esc=pttEsc,done=s.phase==='done'&&s.res;const r=done?s.res:null;
 const winners=new Set();if(r)for(const p of r.pots)for(const w of p.win)winners.add(w);
 // les sièges autour d'une ellipse, le créateur en bas
 const seats=T.seats.map((x,j)=>{if(!x)return'';const a=Math.PI/2+2*Math.PI*j/N,px=50+44*Math.cos(a),py=47+40*Math.sin(a);
  const fold=s.folded&&s.folded[j],dealt=s.dealt&&s.dealt.includes(j),turn=s.phase==='bet'&&s.toAct===j&&!x.out,win=winners.has(j);
  let last=null;if(s.log)for(let k=s.log.length-1;k>=0;k--){const e=s.log[k];if(e.p===j&&e.st===s.street){last=e;break;}}
  const tag=x.out?'':fold?TVACT.f():s.allin&&s.allin[j]?L3('Tapis','All-in','All-in'):last&&TVACT[last.a]?(last.a==='r'&&last.lvl===0&&!s.street?L3('Mise','Bet','Apuesta'):TVACT[last.a]()):'';
  const hole=s.hole&&s.hole[j];const cards=x.out||!dealt?'':hole?hole.map(c=>cardEl(c)).join(''):fold?'':cardEl(null)+cardEl(null);
  const hn=hole&&s.board&&s.board.length>=3&&!fold?(()=>{try{const b=best5(hole.concat(s.board));return describe(b.v,b.five);}catch(e){return'';}})():'';
  const bet=s.bet&&s.bet[j]&&s.phase==='bet'?`<div class="tvbet" style="left:${50+30*Math.cos(a)}%;top:${50+25*Math.sin(a)}%">${fmt(s.bet[j])}</div>`:'';
  return `${bet}<div class="tvs${fold?' fold':''}${x.out?' out':''}${turn?' turn':''}${win?' win':''}" data-n="${esc(x.name)}" style="left:${px}%;top:${py}%">
   <div class="tvcards${hole?' up':''}">${cards}</div>
   <div class="tvp">${+x.lv>0&&!x.bot?`<b class="tvlv">⭐${+x.lv}</b>`:''}<div class="tvav">${turn&&s.turnAt?`<i class="tvtm" data-t="${s.turnAt}" data-l="${(T.rules&&T.rules.tm)||60}"></i>`:''}${FACES.svg(x.av)}</div><div class="tvpl2"><b>${esc(x.name)}</b><span>${x.out?(x.place?L3(x.place+'e',x.place===1?'1st':x.place===2?'2nd':x.place===3?'3rd':x.place+'th',x.place+'º'):'—'):fmt(x.stack)}</span></div>${s.btn===j?'<i class="tvd">D</i>':''}</div>
   ${tag?`<div class="tvtag${win?' w':''}">${win?L3('Gagne','Wins','Gana'):tag}</div>`:win?`<div class="tvtag w">${L3('Gagne','Wins','Gana')}</div>`:''}${hn?`<div class="tvhn">${esc(hn)}</div>`:''}</div>`;}).join('');
 const board=[0,1,2,3,4].map(k=>s.board&&s.board[k]!=null?cardEl(s.board[k]):'<div class="cd slot"></div>').join('');
 let res='';if(r){try{const p0=r.pots[0],w=p0.win,nm=j=>esc(T.seats[j].name);const ww=w.map(nm).join(' & ');
  let hn='';if(r.sd&&r.sc&&w.length){const b=best5(s.hole[w[0]].concat(s.board));hn=describe(r.sc[w[0]],b.five);}
  res=`<div class="tvres"><b>🏆 ${ww}</b> ${w.length>1?L3('se partagent','split','se reparten'):L3('remporte','wins','gana')} <b>${fmt(r.T)}</b>${hn?` · ${esc(hn)}`:''}</div>`;}catch(e){res='';}}
 let over='';if(T.over){const win=T.seats.find(x=>x&&!x.out&&!T.over.ended);over=`<div class="tvover"><h2>${T.over.ended?L3('Fin de la partie','Game over','Fin de la partida'):`🏆 ${esc(win?win.name:'')}`}</h2><p>${T.over.ended?'':L3('remporte le tournoi','wins the tournament','gana el torneo')}</p></div>`;}
 return `<div class="tvt"><div class="tvfelt"><div class="tvmid"><div class="tvpot">${L3('Pot','Pot','Bote')} <b>${fmt(done?r.T||tvPot(s):tvPot(s))}</b></div><div class="tvboard">${board}</div>${res}</div></div>${seats}</div>${over}`;}
function tvTick(){const T=TV.T,i=$('tvi');if(i&&T&&T.s){const s=T.s;i.innerHTML=`${L3('Blindes','Blinds','Ciegas')} <b>${fmt(s.sb)}/${fmt(s.bb)}</b> · ${L3('Main','Hand','Mano')} <b>${s.h}</b>${Date.now()-TV.at>20000?` · <span class="tvlost">${L3('en attente de l\'hôte…','waiting for the host…','esperando al anfitrión…')}</span>`:''}`;}
 for(const e of document.querySelectorAll('#tv .tvtm')){const left=Math.max(0,+e.dataset.l-(Date.now()-+e.dataset.t)/1000);e.style.setProperty('--p',Math.min(1,left/+e.dataset.l));}}
function tvFit(){const el=$('tv');if(!el)return;const t=el.querySelector('.tvt');if(!t)return;const k=Math.min(innerWidth/1280,innerHeight/720);el.style.setProperty('--k',k);}
addEventListener('resize',()=>{if(TV.code)tvFit();});
// le bouton « Télé » pour les joueurs : explique comment afficher la table
function tvHelp(){const C=CL;if(!C)return;let el=$('tvhelp');if(!el){el=document.createElement('div');el.id='tvhelp';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
 const url=(location.origin+location.pathname).replace(/index\.html$/,''),direct=url+'#tv-'+C.code;
 el.innerHTML=`<div class="pts"><div class="pth"><b>📺 ${L3('Afficher la table sur la télé','Show the table on the TV','Mostrar la mesa en la tele')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div>
 <p>${L3('Sur la télé, ou un ordinateur branché à la télé, ouvrez :','On the TV, or a computer connected to the TV, open:','En la tele, o un ordenador conectado a la tele, abre:')}</p><p class="tvurl"><b>${pttEsc(direct.replace(/^https?:\/\//,''))}</b></p>
 <p>${L3('ou ouvrez l\'appli, touchez <b>📺 Mode Télé</b> et tapez le code','or open the app, tap <b>📺 TV mode</b> and type the code','o abre la app, toca <b>📺 Modo TV</b> y escribe el código')} <b class="tvcode">${pttEsc(C.code)}</b>.</p>
 <p class="note">${L3('La télé montre la table, le tableau et les gains à tout le monde. Vos cartes restent sur votre téléphone : la télé ne les voit jamais, sauf si vous les montrez. Les messages vocaux sortent aussi sur la télé.','The TV shows the table, the board and the winnings to everyone. Your cards stay on your phone: the TV never sees them unless you show them. Voice messages also play on the TV.','La tele muestra la mesa, las cartas comunitarias y las ganancias a todos. Tus cartas se quedan en tu teléfono: la tele nunca las ve, salvo si las enseñas. Los mensajes de voz también suenan en la tele.')}</p>
 <button type="button" class="big b-gold" id="tvcopy">${L3('Copier le lien','Copy link','Copiar enlace')}</button></div>`;
 el.classList.add('on');el.querySelector('[data-x]').onclick=()=>el.classList.remove('on');
 $('tvcopy').onclick=async e=>{try{await navigator.clipboard.writeText(direct);e.target.textContent='✓';}catch(_){}};}
// ouverture directe par le lien …/#tv-1234
function tvBoot(){const m=/^#tv-(\d{3,6})$/.exec(location.hash||'');if(m)setTimeout(()=>tvOpen(m[1]),300);}
if(document.readyState==='complete')tvBoot();else addEventListener('load',tvBoot);

{const b=$('hub-tv');if(b)b.onclick=()=>tvOpen();}
// ================= salle : tables permanentes en ligne (Sit & Go et cash game), payées en euros fictifs =================
const SALE_SP=[['st',3,'Super turbo','Super turbo','Súper turbo'],['tu',5,'Turbo','Turbo','Turbo'],['re',10,'Régulier','Regular','Regular']];
const SALE_LV=CLS_L('10/20,15/30,25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,600/1200,800/1600',5);
const SALE=(()=>{const L=[];for(const n of[2,6,10])for(const sp of SALE_SP)for(const buy of[0,100,200,500,1000])L.push({id:`s${n}${sp[0]}${buy}`,cash:0,n,sp,lvM:sp[1],buy});
 for(const n of[2,6])for(const t of BK_TIERS.slice(0,4))L.push({id:`c${n}${t[0]}`,cash:1,n,bl:[t[1],t[2]],tier:t,buy:t[2]*100});
 // tables avec robots : la partie démarre tout de suite, un joueur qui arrive prend la place d'un robot
 for(const n of[6,10])for(const t of BK_TIERS.slice(0,3))L.push({id:`b${n}${t[0]}`,cash:1,bots:1,lv:'mix',n,bl:[t[1],t[2]],tier:t,buy:t[2]*100});
 for(const lv of['deb','reg','exp','pro'])for(const t of BK_TIERS.slice(0,3))L.push({id:`b6${t[0]}${lv}`,cash:1,bots:1,lv,n:6,bl:[t[1],t[2]],tier:t,buy:t[2]*100});
 // Sit & Go avec robots : tête-à-tête, Expresso (3 joueurs), 6 max et 10, pour chaque niveau d'IA
 for(const n of[2,3,6,10])for(const lv of['mix','deb','reg','exp','pro']){const sp=n===3?SALE_SP[0]:SALE_SP[1];L.push({id:`r${n}${lv}`,cash:0,bots:1,lv,n,sp,lvM:sp[1],buy:100,stack:n===3?500:1500});}return L;})();
const salS=P=>({pid:'custom',seats:P.n,seatMode:'draw',cave:100,pay:'auto',stack:P.stack||1500,lvM:P.cash?0:P.lvM,speed:8,anteT:'bb',lvs:SALE_LV});
const salR=P=>({price:0,rbp:0,rb:0,rbLv:0,ao:false,tm:P.cash?25:P.lvM<=3?15:20});
const salFmt=n=>n===2?L3('Tête-à-tête','Heads-up','Cara a cara'):n===3?'Expresso':n+' max';
const salName=P=>P.cash?`Cash game ${salFmt(P.n)} · ${bkTn(P.tier)}`:`Sit & Go ${salFmt(P.n)} · ${L3(P.sp[2],P.sp[3],P.sp[4])}`;
const salPaid=P=>clPaid({pay:'auto'},P.n);
function salInfo(P){const L=(LOB.tables||[]).filter(t=>t.cat===P.id),wait=L.filter(t=>!t.started&&t.joinable).sort((a,b)=>(b.n||0)-(a.n||0))[0]||null,run=L.filter(t=>t.started);
 const sit=P.cash?run.filter(t=>t.joinable).sort((a,b)=>(b.n||0)-(a.n||0))[0]||null:null;
 return{wait,run,sit,reg:wait?Math.min(P.n,+wait.n||0):0,seated:run.reduce((a,t)=>a+(+t.n||0),0),hum:run.reduce((a,t)=>a+(t.hm!=null?+t.hm:+t.n||0),0)};}
const SAL_WAIT=120000,SAL_BOTW=20000;
function salAuto(){const C=CL;if(!C||!C.pre||!C.host||C.started||MT||C.autoT)return;const H=clHuman().length,need=C.pre.bots?1:C.pre.cash?2:C.pre.n;const dl=C.pre.bots&&!C.pre.cash&&H<C.pre.n?SAL_BOTW:1500;
 const go=fill=>{C.autoAt=Date.now()+dl;C.autoT=setTimeout(()=>{C.autoT=null;if(CL!==C||C.started||MT)return;const h=clHuman().length;if(!fill&&h<need)return;C.bots=fill?Math.max(0,need-h):0;C.tabOn=false;clubNewGame();},dl);};
 if(H>=need)go(false);}
async function salJoin(P){needNick();if(CL&&CL.pre&&CL.pre.id===P.id){CL.tabOn=true;ctabUI();return;}
 if(CL&&!confirm(L3('Quitter votre table actuelle pour celle-ci ?','Leave your current table for this one?','¿Dejar tu mesa actual por esta?')))return;if(CL)clubLeave(true);
 if(!bkReg(P)){saleUI();return;}
 const I=salInfo(P),w=P.cash?(I.sit||I.wait):I.wait;await lobbyJoin();
 if(w)await clubEnter(String(w.code),false,P);
 else{const code=String(5000+Math.floor(Math.random()*5000));try{sessionStorage.setItem('hu-chost-'+code,'1');localStorage.setItem('hu-chost-'+code,'1');}catch(e){}await clubEnter(code,true,P);}
 if(!CL){bkUnreg();saleUI();return;}CL.tabOn=true;try{lobbySoon();ctabUI();}catch(e){}saleUI();try{bkUI();}catch(e){}}
function saleUI(){const el=$('sale-l');if(!el)return;const F=Object.assign({t:'all',n:0,sp:'all',p:-1,sort:'reg'},me.saleF||{}),b=bkLoad();if(F.t==='c'||F.t==='b'){F.sp='all';F.p=-1;}
 const sel=(k,o)=>`<label class="sal-sl${F[k]!=null&&String(F[k])!==String(o[0][0])?' on':''}"><select data-sfs="${k}" aria-label="${String(o[0][1]).replace(/^\S+ /,'')}">${o.map(x=>`<option value="${x[0]}"${String(F[k])===String(x[0])?' selected':''}>${x[1]}</option>`).join('')}</select></label>`;const chip=(k,v,l)=>`<button type="button" class="chip" data-sf="${k}" data-sv="${v}" aria-pressed="${String(F[k])===String(v)}">${l}</button>`;
 let L=SALE.filter(P=>(!P.bots||!F.lv||F.lv==='all'||F.t!=='b'||P.lv===F.lv)&&(F.t==='all'||(F.t==='b'?!!P.bots:F.t==='c'?(!!P.cash&&!P.bots):(!P.cash&&!P.bots)))&&(!+F.n||P.n===+F.n)&&(F.sp==='all'||(!P.cash&&P.sp[0]===F.sp))&&(+F.p<0||(P.cash?false:P.buy===+F.p)));
 if(F.sp!=='all'||+F.p>=0)L=L.filter(P=>!P.cash);
 const I=new Map(L.map(P=>[P.id,salInfo(P)]));
 const key={reg:P=>-(I.get(P.id).reg*10+I.get(P.id).seated)*1e6+P.buy,pu:P=>P.buy,pd:P=>-P.buy,n:P=>P.n*1e6+P.buy}[F.sort]||(P=>P.buy);L.sort((a,c)=>key(a)-key(c));
 const mine=CL&&CL.pre?CL.pre.id:(b.reg&&b.reg.cat);
 el.innerHTML=`<div class="sal-bk">💰 ${L3('Votre bankroll','Your bankroll','Tu bankroll')} : <b>${eurF(b.bal)}</b> ${L3('fictifs','(play money)','ficticios')} ${bkRefHTML(b)}</div>
 <div class="sal-f"><div class="sal-seg">${chip('t','all',L3('Tout','All','Todo'))}${chip('t','s','Sit & Go')}${chip('t','c','Cash')}${chip('t','b',L3('🤖 Robots','🤖 Bots','🤖 Bots'))}</div>
 ${F.t==='b'?`<div class="sal-lvp"><small>${L3('Choisissez le niveau des robots :','Choose the bots\' level:','Elige el nivel de los bots:')}</small><div>${['all','deb','reg','exp','pro','mix'].map(l=>`<button type="button" class="sal-lvc lv-${l}" data-sf="lv" data-sv="${l}" aria-pressed="${(F.lv||'all')===l}">${l==='all'?L3('Tous','All','Todos'):SAL_LV[l]()[0]}</button>`).join('')}</div></div>`:''}<div class="sal-sel">
 ${sel('n',[[0,L3('👥 Taille','👥 Size','👥 Tamaño')],[2,L3('Tête-à-tête','Heads-up','Cara a cara')],[6,'6 max'],[10,L3('Table de 10','10 players','Mesa de 10')],...(F.t==='b'?[[3,'Expresso']]:[])])}
 ${F.t==='c'||F.t==='b'?'':sel('sp',[['all',L3('⏱ Vitesse','⏱ Speed','⏱ Velocidad')],...SALE_SP.map(s=>[s[0],`${L3(s[2],s[3],s[4])} · ${s[1]} min`])])+sel('p',[[-1,L3('💶 Prix','💶 Price','💶 Precio')],...[0,100,200,500,1000].map(a=>[a,eurBuy(a)])])}
 ${sel('sort',[['reg',L3('↕ Plus remplies','↕ Fullest','↕ Más llenas')],['pu',L3('↕ Prix ↑','↕ Price ↑','↕ Precio ↑')],['pd',L3('↕ Prix ↓','↕ Price ↓','↕ Precio ↓')],['n',L3('↕ Joueurs','↕ Players','↕ Jugadores')]])}</div></div>
 <div class="sal-l">${L.map(P=>{const i=I.get(P.id),me1=mine===P.id,pool=P.buy*P.n;
  const fm=P.n===2?'Heads-up':P.n===3?'Expresso':P.n+' max',ttl=P.cash?`${fm} · ${bkTn(P.tier)}`:`${fm} · ${L3(P.sp[2],P.sp[3],P.sp[4])}`;
  const sub=P.cash?`${L3('cave','buy-in','entrada')} ${eurF(P.bl[1]*100)}`:`⏱ ${P.lvM} min${P.buy?` · 🏆 ${eurF(pool)}`:''}${i.run.length?` · ${i.run.length} ${L3('en cours','running','en curso')}`:''}`;
  const cnt=P.bots&&!P.cash?(i.wait?`${i.reg}/${P.n}`:''):P.bots?(i.run.length?`${i.hum} · 🤖 ${Math.max(0,i.seated-i.hum)}`:''):P.cash?(i.seated?String(i.seated):''):`${i.reg}/${P.n}`;
  return`<div class="sal-r${me1?' mine':''}${i.reg||i.seated?' live':''}${P.bots?' bot lv-'+(P.lv||'mix'):''}">${P.bots?salLvB(P.lv):''}<div class="sal-t"><span class="sal-tag ${P.cash?'c':'s'}">${P.cash?'CASH':'SNG'}</span>${P.bots?'<span class="sal-tag b">🤖</span>':''} ${ttl}</div><span class="sal-n">${cnt?'👤 '+cnt:''}</span><div class="sal-d"><span class="sal-p">${P.cash?eurBl(P.bl):eurBuy(P.buy)}</span> · ${sub}</div><button type="button" class="sal-btn" data-sj="${P.id}">${me1?L3('Ma table','My table','Mi mesa'):P.cash?L3('S\'asseoir','Sit','Sentarse'):L3('S\'inscrire','Register','Inscribirse')}</button></div>`;}).join('')||`<p class="note">${L3('Aucune table pour ces filtres.','No table for these filters.','Ninguna mesa con estos filtros.')}</p>`}</div>
 <p class="note">🤖 ${L3('Tables « avec robots » (sans coach). En cash game, la partie démarre tout de suite : chaque joueur qui arrive prend la place d\'un robot, et un robot se rassoit quand un joueur part. En Sit & Go (tête-à-tête, Expresso, 6 max, 10), la partie démarre 20 secondes après votre inscription : d\'autres joueurs peuvent vous rejoindre, et des robots prennent les places libres.','“With bots” tables (no coach). In cash games, the game starts right away: each player who arrives takes a bot\'s seat, and a bot sits back down when a player leaves. In Sit & Go (heads-up, Expresso, 6-max, 10), the game starts 20 seconds after you register: other players can join you, and bots take the empty seats.','Mesas «con bots» (sin coach). En cash game, la partida empieza enseguida: cada jugador que llega ocupa el asiento de un bot, y un bot vuelve a sentarse cuando un jugador se va. En Sit & Go (cara a cara, Expresso, 6 max, 10), la partida empieza 20 segundos después de tu inscripción: otros jugadores pueden unirse y los bots ocupan los asientos libres.')}</p><p class="note">${L3('Un Sit & Go démarre dès que la table est complète. Le prix d\'entrée est pris sur votre bankroll ; vous pouvez vous désinscrire tant que la partie n\'a pas commencé.','A Sit & Go starts as soon as the table is full. The buy-in comes out of your bankroll; you can unregister until the game starts.','Un Sit & Go empieza en cuanto la mesa está completa. La entrada sale de tu bankroll; puedes darte de baja hasta que empiece la partida.')}</p>`;
 el.querySelectorAll('[data-sfs]').forEach(x=>x.onchange=()=>{me.saleF=Object.assign({},F,{[x.dataset.sfs]:x.value});saveMe();saleUI();});el.querySelectorAll('[data-sf]').forEach(x=>x.onclick=()=>{me.saleF=Object.assign({},F,{[x.dataset.sf]:x.dataset.sv});saveMe();saleUI();});
 el.querySelectorAll('[data-sj]').forEach(x=>x.onclick=()=>{const P=SALE.find(q=>q.id===x.dataset.sj);if(P)salJoin(P);});
 const r=$('bkref');if(r&&el.contains(r))r.onclick=()=>{bkRefill();saleUI();try{bkUI();}catch(e){}};}
// salle d'attente d'une table de la salle : pas de réglages, départ automatique
function salTab(){const C=CL,el=$('ctab');if(!C||!C.pre||!el||!el.classList.contains('on')||ctStarted())return;const P=C.pre,n=ctPlayers().length;
 const h=el.querySelector('.cth h2');if(h)h.textContent=salName(P);const sm=el.querySelector('.cth small');if(sm)sm.innerHTML=`🌍 ${L3('Salle','Lobby','Sala')} · ${P.cash?eurBl(P.bl):eurBuy(P.buy)}`;
 for(const id of['ct-go','ct-bot','ct-botm','ct-set']){const b=$(id);if(b)b.style.display='none';}
 const c=el.querySelector('.ctc');if(c)c.innerHTML=P.cash?`<b>${n>=2?L3('La partie commence…','Starting…','Empieza…'):L3('En attente d\'un 2ᵉ joueur','Waiting for a 2nd player','Esperando a un 2.º jugador')}</b><small>${L3('Votre cave','Your buy-in','Tu entrada')} : ${eurF(P.bl[1]*100)}. ${L3('La partie démarre dès qu\'un autre joueur s\'assoit.','The game starts as soon as another player sits down.','La partida empieza en cuanto otro jugador se sienta.')}</small>`
  :P.bots?(()=>{const s=C.autoAt?Math.max(0,Math.ceil((C.autoAt-Date.now())/1000)):0;if(C.salTm)clearTimeout(C.salTm);C.salTm=setTimeout(()=>{try{salTab();}catch(e){}},1000);return`<b>${Math.min(n,P.n)} ${L3('joueur(s) inscrit(s)','player(s) registered','jugador(es) inscrito(s)')} · ${SAL_LVN(P.lv)}</b><small>${s?L3(`Départ dans ${s} s : des robots prennent les places libres.`,`Starts in ${s}s: bots take the empty seats.`,`Empieza en ${s} s: los bots ocupan los asientos libres.`):L3('Départ imminent avec des robots aux places libres.','Starting soon with bots in the empty seats.','Empieza enseguida con bots en los asientos libres.')}${P.buy?' 🏆 '+eurF(P.buy*P.n):''}</small>`;})()
  :`<b>${Math.min(n,P.n)}/${P.n} ${L3('inscrits','registered','inscritos')}</b><small>${L3('La partie démarre automatiquement dès que la table est complète.','The game starts automatically as soon as the table is full.','La partida empieza automáticamente en cuanto la mesa está completa.')}${P.buy?' 🏆 '+eurF(P.buy*P.n):''}</small>`;
 const q=$('ct-q');if(q)q.textContent=P.cash?L3('Quitter la table (cave remboursée)','Leave the table (buy-in refunded)','Dejar la mesa (entrada devuelta)'):L3('Se désinscrire (remboursé)','Unregister (refunded)','Darse de baja (reembolsado)');}
{const _ct=ctabUI;ctabUI=function(){_ct();try{if(CL&&(CL.open||CL.pre))for(const id of['ct-bot','ct-botm']){const b=$(id);if(b)b.style.display='none';}salTab();}catch(e){}};}
// le créateur d'une table de la salle est parti avant le départ : le premier inscrit restant reprend la table
function salTakeover(){const C=CL;if(!C||!C.pre||C.host||MT||C.started)return;if(C.peers.some(p=>p.presence.host)){C.noHost=0;return;}
 if(!C.noHost)C.noHost=Date.now();if(Date.now()-C.noHost<4000){clearTimeout(C.toT);C.toT=setTimeout(()=>{if(CL===C)salTakeover();},4200);return;}
 const ids=[clCid,...C.peers.map(p=>p.presence.cid).filter(Boolean)].sort();if(ids[0]!==clCid)return;
 C.host=true;try{sessionStorage.setItem('hu-chost-'+C.code,'1');}catch(e){}clubPres();lobbyJoin().then(()=>lobbySoon());clubWaitUI();ctabUI();salAuto();}

const MTX={"pre":[{"id":"hyper","n":["Hyper-turbo","Hyper turbo","Hiper turbo"],"d":["Partie express d’environ 30 à 45 min pour 18 joueurs : idéale pour une pause déjeuner ou une revanche rapide.","Express game of about 30–45 min for 18 players: perfect for a lunch break or a quick rematch.","Partida exprés de unos 30–45 min para 18 jugadores: ideal para una pausa o una revancha rápida."],"stack":5000,"lvlMin":3,"ante":"bb","levels":[[50,100,0],[75,150,0],[100,200,200],[150,300,300],[200,400,400],[250,500,500],[300,600,600],[400,800,800],[500,1000,1000],[600,1200,1200],[800,1600,1600],[1000,2000,2000],[1200,2400,2400],[1500,3000,3000],[2000,4000,4000],[2500,5000,5000],[3000,6000,6000],[4000,8000,8000],[5000,10000,10000],[6000,12000,12000],[8000,16000,16000],[10000,20000,20000]],"breakEvery":0,"breakMin":0,"lateReg":2,"rebuy":{"on":false,"levels":0,"max":0,"addon":false,"addonStack":0},"payout":"top10"},{"id":"turbo","n":["Turbo","Turbo","Turbo"],"d":["Environ 1 h pour 18 joueurs : le bon compromis pour une soirée entre amis sans y passer la nuit.","About 1 hour for 18 players: a good balance for an evening with friends without staying up all night.","Alrededor de 1 h para 18 jugadores: el equilibrio perfecto para una noche con amigos sin trasnochar."],"stack":10000,"lvlMin":6,"ante":"bb","levels":[[50,100,0],[75,150,0],[100,200,0],[150,300,300],[200,400,400],[250,500,500],[300,600,600],[400,800,800],[500,1000,1000],[600,1200,1200],[800,1600,1600],[1000,2000,2000],[1200,2400,2400],[1500,3000,3000],[2000,4000,4000],[2500,5000,5000],[3000,6000,6000],[4000,8000,8000],[5000,10000,10000],[6000,12000,12000],[8000,16000,16000],[10000,20000,20000]],"breakEvery":0,"breakMin":0,"lateReg":3,"rebuy":{"on":false,"levels":0,"max":0,"addon":false,"addonStack":0},"payout":"top15"},{"id":"standard","n":["Standard","Standard","Estándar"],"d":["Environ 1 h 45 à 2 h pour 18 joueurs : le tournoi classique, assez de temps pour jouer sans stress.","About 1h45 to 2 hours for 18 players: the classic tournament, with enough time to play without pressure.","Entre 1 h 45 y 2 h para 18 jugadores: el torneo clásico, con tiempo para jugar sin presión."],"stack":20000,"lvlMin":10,"ante":"bb","levels":[[100,200,0],[150,300,0],[200,400,0],[250,500,0],[300,600,600],[400,800,800],[500,1000,1000],[600,1200,1200],[800,1600,1600],[1000,2000,2000],[1200,2400,2400],[1500,3000,3000],[2000,4000,4000],[2500,5000,5000],[3000,6000,6000],[4000,8000,8000],[5000,10000,10000],[6000,12000,12000],[8000,16000,16000],[10000,20000,20000],[12000,24000,24000],[15000,30000,30000]],"breakEvery":6,"breakMin":5,"lateReg":4,"rebuy":{"on":false,"levels":0,"max":0,"addon":false,"addonStack":0},"payout":"top15"},{"id":"deep","n":["Deep stack","Deep stack","Deep stack"],"d":["Environ 3 h pour 18 joueurs : gros tapis et niveaux longs, pour ceux qui aiment réfléchir et jouer beaucoup de mains.","About 3 hours for 18 players: big stacks and long levels, for those who like to think and play lots of hands.","Unas 3 h para 18 jugadores: fichas de sobra y niveles largos, para quien disfruta pensando y jugando muchas manos."],"stack":30000,"lvlMin":12,"ante":"classic","levels":[[100,200,0],[150,300,0],[200,400,0],[250,500,60],[300,600,80],[400,800,100],[500,1000,125],[600,1200,150],[800,1600,200],[1000,2000,250],[1200,2400,300],[1500,3000,400],[2000,4000,500],[2500,5000,600],[3000,6000,800],[4000,8000,1000],[5000,10000,1250],[6000,12000,1500],[8000,16000,2000],[10000,20000,2500],[12000,24000,3000],[15000,30000,4000],[20000,40000,5000],[25000,50000,6000]],"breakEvery":5,"breakMin":10,"lateReg":6,"rebuy":{"on":false,"levels":0,"max":0,"addon":false,"addonStack":0},"payout":"top20"},{"id":"rebuy","n":["Turbo avec recaves","Rebuy turbo","Turbo con recompras"],"d":["Environ 1 h 15 pour 18 joueurs : on peut se recaver au début, idéal pour les débutants et l’ambiance détendue.","About 1h15 for 18 players: you can buy back in early on, great for beginners and a relaxed vibe.","Alrededor de 1 h 15 para 18 jugadores: se puede recomprar al principio, ideal para principiantes y un ambiente relajado."],"stack":10000,"lvlMin":6,"ante":"bb","levels":[[50,100,0],[75,150,0],[100,200,0],[150,300,0],[200,400,0],[250,500,0],[300,600,600],[400,800,800],[500,1000,1000],[600,1200,1200],[800,1600,1600],[1000,2000,2000],[1200,2400,2400],[1500,3000,3000],[2000,4000,4000],[2500,5000,5000],[3000,6000,6000],[4000,8000,8000],[5000,10000,10000],[6000,12000,12000],[8000,16000,16000],[10000,20000,20000]],"breakEvery":6,"breakMin":5,"lateReg":6,"rebuy":{"on":true,"levels":6,"max":3,"addon":true,"addonStack":15000},"payout":"top15"},{"id":"sitgo","n":["Sit & Go express","Express Sit & Go","Sit & Go exprés"],"d":["Une seule table de 6 à 9 joueurs, environ 30 à 40 min : on lance dès que tout le monde est assis.","A single table of 6 to 9 players, about 30–40 min: it starts as soon as everyone is seated.","Una sola mesa de 6 a 9 jugadores, unos 30–40 min: empieza en cuanto todos están sentados."],"stack":5000,"lvlMin":4,"ante":"bb","levels":[[25,50,0],[50,100,0],[75,150,0],[100,200,0],[150,300,300],[200,400,400],[250,500,500],[300,600,600],[400,800,800],[500,1000,1000],[600,1200,1200],[800,1600,1600],[1000,2000,2000],[1200,2400,2400],[1500,3000,3000],[2000,4000,4000],[2500,5000,5000],[3000,6000,6000],[4000,8000,8000],[5000,10000,10000]],"breakEvery":0,"breakMin":0,"lateReg":0,"rebuy":{"on":false,"levels":0,"max":0,"addon":false,"addonStack":0},"payout":"top3"}],"pay":{"top10":{"n":["10 % des joueurs payés","Top 10% paid","Cobra el 10 % de los jugadores"],"t":[[2,5,[100]],[6,10,[65,35]],[11,20,[50,30,20]],[21,30,[45,27,17,11]],[31,40,[40,25,16,11,8]],[41,50,[38,24,15,10,7,6]],[51,60,[36,23,14,10,7,5,5]],[61,70,[34,22,14,9,7,5,5,4]],[71,80,[33,21,13,9,7,5,4,4,4]],[81,100,[31,20,13,9,7,5,4,4,4,3]]]},"top15":{"n":["15 % des joueurs payés","Top 15% paid","Cobra el 15 % de los jugadores"],"t":[[2,4,[100]],[5,7,[65,35]],[8,13,[50,30,20]],[14,20,[42,27,18,13]],[21,27,[38,25,16,12,9]],[28,33,[35,23,15,11,9,7]],[34,40,[33,21,14,11,8,7,6]],[41,47,[31,20,13,10,8,7,6,5]],[48,53,[30,19,13,10,8,6,5,5,4]],[54,60,[29,18,12,9,8,6,5,5,4,4]],[61,70,[27,17,12,9,7,6,5,5,4,4,4]],[71,80,[26,16,11,9,7,6,5,4,4,4,4,4]],[81,100,[25,16,11,8,7,6,5,4,4,4,4,3,3]]]},"top20":{"n":["20 % des joueurs payés","Top 20% paid","Cobra el 20 % de los jugadores"],"t":[[2,3,[100]],[4,6,[65,35]],[7,10,[50,30,20]],[11,15,[42,27,18,13]],[16,20,[38,25,16,12,9]],[21,25,[35,23,15,11,9,7]],[26,30,[33,21,14,11,8,7,6]],[31,35,[31,20,13,10,8,7,6,5]],[36,40,[30,19,13,10,8,6,5,5,4]],[41,50,[29,18,12,9,8,6,5,5,4,4]],[51,60,[27,17,12,9,7,6,5,5,4,4,4]],[61,70,[26,16,11,9,7,6,5,4,4,4,4,4]],[71,80,[24,15,10,8,7,6,5,4,4,4,4,3,3,3]],[81,100,[22,14,10,8,6,5,4,4,3,3,3,3,3,3,3,3,3]]]},"wta":{"n":["Le gagnant rafle tout","Winner takes all","El ganador se lo lleva todo"],"t":[[2,100,[100]]]},"top3":{"n":["Podium (3 premiers)","Top 3 (podium)","Podio (3 primeros)"],"t":[[2,3,[100]],[4,6,[65,35]],[7,100,[50,30,20]]]}},"adv":["Calcula el tiempo que tienes y elige: menos de 45 min → Hiper turbo; 1 h → Turbo; 2 h → Estándar; 3 h o más → Deep stack.", "Cuantos más jugadores, más dura el torneo: añade entre un 15 y un 20 % de tiempo cada vez que se duplica el número de jugadores.", "Para una sola mesa de 6 a 9 amigos, el Sit & Go exprés es lo más sencillo: sin pausas ni mesas que equilibrar.", "Con principiantes, mejor el Turbo con recompras: nadie queda eliminado en las primeras manos.", "Deja de 2 a 4 niveles de inscripción tardía para los que llegan tarde, pero no más: si no, llegan sin fichas suficientes para jugar.", "Una pausa de 5 a 10 min más o menos cada hora mantiene a todos atentos en las partidas largas.", "El ante de ciega grande acelera el final del torneo sin complicar el juego: solo lo paga un jugador por mano.", "Para un ambiente relajado, paga al 15-20 % de los jugadores; para un reto, elige «el ganador se lo lleva todo».", "Si el torneo se alarga, es más justo acortar la duración de los niveles que saltarse niveles a mitad de partida.", "Prueba tu estructura personalizada con pocos jugadores antes de usarla en una gran noche."]};
// ================= tournois multi-tables =================
// L'organisateur (directeur du tournoi) garde l'état officiel : inscrits, tables, tapis, horloge des blindes, places.
// Chaque table est une table entre amis ordinaire, animée par un joueur de la table (son « hôte ») ; l'hôte rend compte au directeur après chaque main.
let MTD=null,MTC=null;
const mtI=()=>({fr:0,en:1,es:2})[typeof APP_LANG==='string'?APP_LANG:'fr']||0;
const mtE=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const mtF=v=>Math.round(+v||0).toLocaleString(typeof LOC==='object'&&LOC[APP_LANG]||'es-ES').replace(/^(-?\d)(\d{3})$/,'$1.$2');
const mtMS=ms=>{ms=Math.max(0,Math.round(ms/1000));const h=Math.floor(ms/3600),m=Math.floor(ms%3600/60),s=ms%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0');};
const mtOrd=n=>mtI()===1?n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th'):mtI()===2?n+'.º':n+(n===1?'er':'e');
function mtPreset(id){const p=MTX.pre.find(x=>x.id===id)||MTX.pre[1];return{pid:p.id,stack:p.stack,lvlMin:p.lvlMin,ante:p.ante,levels:p.levels.map(l=>l.slice()),breakEvery:p.breakEvery,breakMin:p.breakMin,lateReg:p.lateReg,rebuy:Object.assign({},p.rebuy),payout:p.payout,price:10,size:9,tm:25};}
// horloge commune : niveau en cours, pause, temps restant (même calcul sur tous les téléphones)
function mtClock(S,now){const st=S.st,c=S.clock||{};if(!c.t0)return{lv:0,brk:false,left:0,pre:true};now=now||Date.now();if(now<c.t0&&!c.pa)return{lv:0,brk:false,left:c.t0-now,pre:true};
 let e=Math.max(0,(c.pa||now)-c.t0-(c.pm||0));const L=st.lvlMin*60e3,B=(st.breakMin||0)*60e3,n=st.levels.length;
 for(let i=0;i<n;i++){if(e<L||i===n-1)return{lv:i,brk:false,left:i===n-1?0:L-e,paused:!!c.pa};e-=L;if(st.breakEvery>0&&B>0&&(i+1)%st.breakEvery===0){if(e<B)return{lv:i+1,brk:true,left:B-e,paused:!!c.pa};e-=B;}}
 return{lv:n-1,brk:false,left:0,paused:!!c.pa};}
function mtLvl(st,lv){const l=st.levels[Math.min(lv,st.levels.length-1)]||[10,20,0];return{sb:+l[0],bb:+l[1],ante:st.ante==='none'?0:+l[2]||0};}
function mtPayout(S){const P=Object.values(S.P),n=Math.max(2,P.length+(S.ph==='reg'?S.bots||0:0)),tab=(MTX.pay[S.st.payout]||MTX.pay.top15).t,row=(tab.find(r=>n>=r[0]&&n<=r[1])||tab[tab.length-1])[2];
 const ent=(S.ph==='reg'?S.bots||0:0)+P.length+P.reduce((a,p)=>a+(p.rb||0)+(p.ao||0),0),pool=ent*(+S.st.price||0);
 const raw=row.map(p=>pool*p/100),amt=raw.map(Math.floor);let rest=Math.round(pool-amt.reduce((a,b)=>a+b,0));raw.map((v,i)=>[v-amt[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([f,i])=>{if(rest>0){amt[i]++;rest--;}});return{pool,pct:row,amt};}
// ---------- côté directeur ----------
async function mtdCreate(st,name,bots){needNick();const bt=$('mtmk');if(bt){bt.disabled=true;bt.textContent='⏳ '+L3('Création…','Creating…','Creando…');}const code=String(100000+Math.floor(Math.random()*900000));
 MTD={code,keys:await clKeys(),S:{v:1,code,name:String(name||'').trim().slice(0,30)||L3('Tournoi de ','Tournament by ','Torneo de ')+(me.nick||'?'),ph:'reg',st,clock:{},P:{},TB:[],mv:[],td:clCid,seq:0,bots:Math.max(0,Math.min(60,bots|0)),at:Date.now()},rep:{},dirty:true};
 mtdSave();await mtJoin(code,true);}
function mtdSave(){if(!MTD)return;try{localStorage.setItem('hu-mtd',JSON.stringify({code:MTD.code,S:MTD.S,t:Date.now()}));}catch(e){}}
async function mtdResume(code){let o=null;try{o=JSON.parse(localStorage.getItem('hu-mtd')||'null');}catch(e){}if(!o||o.code!==code||Date.now()-o.t>12*3600e3||!o.S||o.S.ph==='over')return false;
 MTD={code,keys:await clKeys(),S:o.S,rep:{},dirty:true};MTD.S.td=clCid;return true;}
function mtdAlive(S,k){return Object.entries(S.P).filter(([c,p])=>!p.o&&(k==null||p.t===k));}
function mtdBotAdd(S,n){const used=new Set(Object.values(S.P).map(p=>p.av));const ids=FACES.ids.filter(x=>!used.has(x));const bs=S.st.bsk||'mix',sk=bs==='mix'?Array.from({length:n},(_,i)=>['deb','reg','exp'][i%3]):Array(n).fill(bs);
 for(let i=0;i<n;i++){const av=ids[i%Math.max(1,ids.length)]||'a0',c='b:'+Math.random().toString(36).slice(2,8);S.P[c]={n:FACES.name(av)+(i>=ids.length?' '+(2+Math.floor(i/ids.length)):''),av,bot:1,sk:sk[i],t:-1,s:0,o:0,rb:0,ao:0};}}
function mtdStart(){const D=MTD;if(!D||D.S.ph!=='reg')return;const S=D.S;
 const hum=Object.keys(S.P).filter(c=>!S.P[c].bot);if(!hum.length)return;
 for(const c of Object.keys(S.P))if(S.P[c].bot)delete S.P[c];mtdBotAdd(S,S.bots);
 let n=Object.keys(S.P).length;if(n<2){alert(L3('Il faut au moins 2 joueurs (vous pouvez ajouter des robots).','You need at least 2 players (you can add bots).','Hacen falta al menos 2 jugadores (puedes añadir bots).'));return;}
 const size=S.st.size||9;let K=Math.min(Math.ceil(n/size),hum.length);
 // pas assez d'hôtes humains : on retire des robots
 while(n>K*size){const b=Object.keys(S.P).find(c=>S.P[c].bot);if(!b)break;delete S.P[b];n--;}
 const hs=exShuffle(hum.slice());S.TB=[];for(let k=0;k<K;k++){S.TB.push({k,code:S.code+'t'+k,h:hs[k],on:1,brk:0,lr:0});S.P[hs[k]].t=k;}
 const rest=exShuffle(Object.keys(S.P).filter(c=>S.P[c].t<0));for(const c of rest){const k=mtdFewest(S,-1);S.P[c].t=k;}
 for(const p of Object.values(S.P)){p.s=S.st.stack;p.o=0;}
 S.ph='run';S.clock={t0:Date.now()+20000,pm:0,pa:0};S.n0=n;D.dirty=true;mtdSave();mtdEmit();}
function mtdFewest(S,ex){let best=-1,bn=1e9;for(const tb of S.TB){if(!tb.on||tb.brk||tb.k===ex)continue;const c=mtdAlive(S,tb.k).length;if(c<bn){bn=c;best=tb.k;}}return best;}
function mtdOnPres(peers){const D=MTD;if(!D)return;const S=D.S,cl=mtClock(S);let ch=false;const here=new Set();
 for(const p of peers){const q=p.presence;if(!q||q.app!=='mtt1'||!q.cid||!q.reg)continue;here.add(q.cid);const P=S.P[q.cid];
  if(P){const nk=String(q.nick||'?').slice(0,16);if(P.n!==nk&&S.ph==='reg'){P.n=nk;ch=true;}if(q.av&&P.av!==q.av&&avOk(q.av)){P.av=q.av;ch=true;}continue;}
  if(Object.keys(S.P).length>=120)continue;
  if(S.ph==='reg'){S.P[q.cid]={n:String(q.nick||'?').slice(0,16),av:avOk(q.av)?q.av:'a0',t:-1,s:0,o:0,rb:0,ao:0};ch=true;}
  else if(S.ph==='run'&&cl.lv<(S.st.lateReg||0)&&!cl.pre){// inscription tardive
   const np={n:String(q.nick||'?').slice(0,16),av:avOk(q.av)?q.av:'a0',t:-1,s:S.st.stack,o:0,rb:0,ao:0,late:1};S.P[q.cid]=np;let k=mtdFewest(S,-1);
   if(k<0||mtdAlive(S,k).length>=(S.st.size||9)){k=S.TB.length;S.TB.push({k,code:S.code+'t'+k,h:q.cid,on:1,brk:0,lr:Date.now()});}np.t=k;ch=true;}}
 if(S.ph==='reg')for(const c of Object.keys(S.P))if(!S.P[c].bot&&c!==S.td&&!here.has(c)){delete S.P[c];ch=true;}
 if(ch){D.dirty=true;mtdEmit();}}
function mtdOnRep(r){const D=MTD;if(!D||!r||typeof r!=='object')return;const S=D.S,tb=S.TB[r.k];if(S.ph!=='run'||!tb||!tb.on)return;
 if(r.from!==tb.h){const P=S.P[r.from];if(!P||P.t!==r.k||(r.h|0)<(tb.lh|0))return;tb.h=r.from;}// un autre joueur a repris la table
 tb.lr=Date.now();tb.lh=r.h|0;tb.hand=r.h|0;let ch=false;
 // tapis
 if(r.se&&typeof r.se==='object')for(const c in r.se){const P=S.P[c],v=r.se[c];if(!P||P.t!==r.k||P.o||!Array.isArray(v))continue;const st=Math.max(0,+v[0]||0);if(P.s!==st||P.rb!==(v[1]|0)||P.ao!==(v[2]|0)){P.s=st;P.rb=v[1]|0;P.ao=v[2]|0;ch=true;}}
 // éliminations (dans l'ordre : le mieux classé d'abord)
 if(Array.isArray(r.el)){const nw=r.el.filter(e=>Array.isArray(e)&&S.P[e[0]]&&!S.P[e[0]].o&&S.P[e[0]].t===r.k).sort((a,b)=>(a[1]||0)-(b[1]||0));
  if(nw.length){const R=mtdAlive(S).length;nw.forEach((e,i)=>{const P=S.P[e[0]];P.o=R-nw.length+1+i;P.s=0;P.oat=Date.now();});ch=true;}}
 // joueurs partis de la table (changement de table ou table cassée)
 if(r.mo&&typeof r.mo==='object')for(const c in r.mo){const P=S.P[c];if(!P||P.t!==r.k||P.o)continue;const m=S.mv.find(x=>x.cid===c&&x.from===r.k);
  let to=m&&S.TB[m.to]&&S.TB[m.to].on&&!S.TB[m.to].brk?m.to:mtdFewest(S,r.k);if(to<0){if(!tb.brk)continue;to=mtdFewest(S,r.k);if(to<0)continue;}
  P.t=to;P.s=Math.max(0,+r.mo[c]||0);S.mv=S.mv.filter(x=>x.cid!==c);ch=true;}
 if(tb.brk&&!mtdAlive(S,r.k).length){tb.on=0;ch=true;}
 if(ch){mtdEnd();mtdBalance();D.dirty=true;}}
function mtdBalance(){const S=MTD.S;if(S.ph!=='run'||S.mv.length||S.TB.some(t=>t.on&&t.brk))return;
 const act=S.TB.filter(t=>t.on);const R=mtdAlive(S).length,size=S.st.size||9,need=Math.max(1,Math.ceil(R/size));if(R<2)return;
 const cnt=t=>mtdAlive(S,t.k).length;
 if(act.length>need){// on casse la table la moins remplie
  const t=act.slice().sort((a,b)=>cnt(a)-cnt(b)||b.k-a.k)[0];t.brk=1;S.feed=[Date.now(),'brk',t.k];return;}
 if(act.length<2)return;const srt=act.slice().sort((a,b)=>cnt(b)-cnt(a));const big=srt[0],small=srt[srt.length-1];
 if(cnt(big)-cnt(small)>=2){const c=mtdAlive(S,big.k).map(e=>e[0]).filter(c=>c!==big.h);if(!c.length)return;const cid=c[Math.floor(Math.random()*c.length)];
  S.mv.push({cid,from:big.k,to:small.k,at:Date.now()});}}
function mtdEnd(){const S=MTD.S;const al=mtdAlive(S);if(S.ph!=='run'||al.length>1)return;if(al.length===1){S.P[al[0][0]].o=1;}
 S.ph='over';S.end=Date.now();S.res=mtPayout(S);mtdSave();}
// une table muette depuis longtemps (hôte parti, personne pour reprendre) : on répartit ses joueurs avec leur dernier tapis connu
function mtdWatch(){const S=MTD.S,now=Date.now();if(S.ph!=='run'||now<(S.clock.t0||0)+30000)return;
 for(const tb of S.TB){if(!tb.on)continue;if(!tb.lr)tb.lr=S.clock.t0;if(now-tb.lr<60000)continue;
  const pl=mtdAlive(S,tb.k);tb.on=0;tb.dead=1;for(const[c,P]of pl){const to=mtdFewest(S,tb.k);if(to<0)continue;P.t=to;}
  // un humain de cette table peut animer une nouvelle table si plus aucune n'est ouverte
  if(!S.TB.some(t=>t.on)){const h=pl.find(([c,P])=>!P.bot);if(h){const k=S.TB.length;S.TB.push({k,code:S.code+'t'+k,h:h[0],on:1,brk:0,lr:now});for(const[c,P]of pl)P.t=k;}}
  S.mv=S.mv.filter(m=>m.from!==tb.k&&m.to!==tb.k);MTD.dirty=true;}
 // une demande de changement de table restée sans réponse : on l'annule
 const old=S.mv.filter(m=>now-m.at>120000);if(old.length){S.mv=S.mv.filter(m=>now-m.at<=120000);MTD.dirty=true;}}
async function mtdEmit(){const D=MTD;if(!D||!MTC||!MTC.r)return;D.S.seq++;const p=JSON.stringify(D.S);let s='';
 try{if(D.keys&&D.keys.sk)s=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},D.keys.sk,new TextEncoder().encode(p)));}catch(e){}
 D.last={p,s};D.emAt=Date.now();MTC.r.emit('ts',D.last).catch(()=>{});mtOnState(D.S);}
function mtdTick(){const D=MTD;if(!D)return;if(D.S.ph==='run'){mtdWatch();mtdBalance();}
 if(D.dirty){D.dirty=false;mtdSave();mtdEmit();}else if(D.last&&Date.now()-D.emAt>2500){D.emAt=Date.now();MTC&&MTC.r&&MTC.r.emit('ts',D.last).catch(()=>{});}}
function mtdPause(){const S=MTD&&MTD.S;if(!S||S.ph!=='run')return;const c=S.clock,now=Date.now();if(c.pa){c.pm+=now-c.pa;c.pa=0;}else c.pa=now;MTD.dirty=true;}
function mtdStop(){const S=MTD&&MTD.S;if(!S||S.ph==='over')return;if(!confirm(L3('Arrêter le tournoi pour tout le monde ? Le classement actuel (par tapis) devient le classement final.','Stop the tournament for everyone? The current standings (by stack) become final.','¿Detener el torneo para todos? La clasificación actual (por fichas) será la final.')))return;
 if(S.ph==='reg'){S.ph='over';S.end=Date.now();S.res=null;MTD.dirty=true;return;}
 const al=mtdAlive(S).sort((a,b)=>b[1].s-a[1].s);al.forEach(([c,P],i)=>P.o=i+1);S.ph='over';S.end=Date.now();S.stopped=1;S.res=mtPayout(S);MTD.dirty=true;}
// ---------- côté joueur (y compris l'organisateur) ----------
async function mtJoin(code,isTd){needNick();if(MTC&&MTC.code===code&&MTC.r)return mtUI();mtLeave(true);
 const room=await getRoom();if(!room){alert(L3('Pas de connexion au serveur de jeu.','Can\'t reach the game server.','No hay conexión con el servidor de juego.'));return;}
 const M=MTC={code,S:null,mo:{},gone:new Set(),rep:null,repAt:0,seen:-1,tdSpk:null,keys:await clKeys()};
 try{M.r=await room.join('mtt-'+code);}catch(e){MTC=null;alert(L3('Impossible de rejoindre ce tournoi.','Can\'t join this tournament.','No se puede entrar en este torneo.'));return;}
 M.r.on('ts',m=>{if(!m.sameTab&&MTC===M&&!MTD)mtIn(m.data);});
 M.r.on('tr',m=>{if(!m.sameTab&&MTD&&MTC===M)mtdOnRep(m.data);});
 M.r.onPeers(c=>{if(MTC!==M)return;M.peers=c.peers.filter(p=>p.presence&&p.presence.app==='mtt1');const td=M.peers.find(p=>p.presence.td);if(td&&!M.tdSpk&&td.presence.spk)M.tdSpk=td.presence.spk;if(MTD)mtdOnPres(M.peers.concat([{presence:mtPres()}]));});
 mtPresSend();try{history.replaceState(null,'','#m-'+code);}catch(e){}
 M.iv=setInterval(mtTick,1000);if(MTD){mtdOnPres([{presence:mtPres()}]);mtdEmit();}mtUI(true);}
function mtPres(){return{app:'mtt1',cid:clCid,nick:me.nick||'Jugador',av:me.av,reg:1,td:MTD?1:undefined,spk:MTD&&MTD.keys?MTD.keys.spk:undefined};}
function mtPresSend(){if(MTC&&MTC.r)MTC.r.presence(mtPres()).catch(()=>{});}
async function mtIn(d){const M=MTC;if(!d||typeof d.p!=='string'||d.p.length>400000)return;let S;try{S=JSON.parse(d.p);}catch(e){return;}if(!S||S.code!==M.code||!S.P||!Array.isArray(S.TB))return;
 if(M.S&&S.seq<=M.S.seq&&S.at===M.S.at)return;
 if(M.tdSpk&&d.s){try{const k=await clMpVerKey(M.tdSpk);if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,ub64(d.s),new TextEncoder().encode(d.p)))return;}catch(e){return;}}
 mtOnState(S);}
function mtOnState(S){const M=MTC;if(!M)return;M.S=S;if(MT&&MT.mtt&&MT.mtt.code===S.code){MT.mtt.clock=S.clock;MT.mtt.st=S.st;}mtTick(true);}
function mtLeave(silent){const M=MTC;if(!M)return;clearInterval(M.iv);try{M.r&&M.r.leave&&M.r.leave();}catch(e){}MTC=null;
 if(CL&&CL.mtt){clubLeave(true);if(MT)mStop();$('game').classList.remove('on','multi');$('lobby').style.display='';}
 const w=$('mtw');if(w)w.hidden=true;const sh=$('mts');if(sh)sh.classList.remove('on');try{if(/^#m-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search);}catch(e){}}
function mtQuit(){const S=MTC&&MTC.S,P=S&&S.P[clCid];if(MTD&&S&&S.ph!=='over'){alert(L3('Vous êtes l\'organisateur : arrêtez d\'abord le tournoi (bouton « Arrêter le tournoi »), ou gardez l\'appli ouverte jusqu\'à la fin.','You are the organizer: stop the tournament first (“Stop the tournament” button), or keep the app open until the end.','Eres el organizador: detén primero el torneo (botón «Detener el torneo») o mantén la app abierta hasta el final.'));return;}
 if(P&&!P.o&&S.ph==='run'&&!confirm(L3('Quitter le tournoi ? Vos jetons restent à table et se couchent automatiquement.','Leave the tournament? Your chips stay at the table and fold automatically.','¿Salir del torneo? Tus fichas se quedan en la mesa y se retiran solas.')))return;
 if(MTD&&S&&S.ph==='over'){try{localStorage.removeItem('hu-mtd');}catch(e){}MTD=null;}
 mtLeave();showView('ch-mtt');}
async function mtEnterTable(tb){const M=MTC,host=tb.h===clCid;await clubEnter(tb.code,host);if(MTC!==M||!CL)return;CL.mtt={code:M.code,k:tb.k};CL.open=false;$('cwait').hidden=true;
 if(!host){const w=$('cwait');w.hidden=false;w.innerHTML='<p class="note">⏳ '+L3('Installation à la table ','Getting you seated at table ','Te sentamos en la mesa ')+(tb.k+1)+'…</p>';showView('ch-amis');}}
function mtTick(fromState){const M=MTC;if(!M)return;if(MTD&&!fromState)mtdTick();const S=M.S;if(!S){mtUI();return;}const P=S.P[clCid],now=Date.now();
 if(!fromState&&now-(M.prAt||0)>20000){M.prAt=now;mtPresSend();}
 // aller à la bonne table
 if(S.ph==='run'&&P&&!P.o&&P.t>=0){const tb=S.TB[P.t];if(tb&&tb.on&&(!CL||CL.code!==tb.code)&&!M.entering){M.entering=true;mtEnterTable(tb).finally(()=>{M.entering=false;});}
  else if(tb&&CL&&CL.code===tb.code&&CL.host&&!MT&&!M.entering&&!tb.brk)mtStartTable(S,tb.k);}
 // devoirs de l'hôte de table
 const T=MT;if(T&&T.mtt&&CL&&CL.host&&CL.mtt){const k=T.mtt.k;for(const c of Object.keys(M.mo))if(!S.P[c]||S.P[c].t!==k){delete M.mo[c];}
  for(const c of [...M.gone])if(!S.P[c]||S.P[c].t!==k)M.gone.delete(c);
  const pr=new Map((CL.peers||[]).map(p=>[p.presence.cid,p.presence]));for(const x of T.seats){if(x.bot||!x.rem)continue;const q=pr.get(x.rem);if(q){if(!x.pk&&q.pk){x.pk=q.pk;x.spk=q.spk;clubPush();}if(x.away){delete x.away;clubPush();}}else if(!x.away&&now-(CL.t0||0)>15000){x.away=now;clubPush();}}
  if(T.mtWait&&(!T.s||T.s.phase!=='bet')&&now-(T.mtWT||0)>1500){T.mtWT=now;mNewHand();}
  if(M.rep&&now-M.repAt>3000)mtReport();}
 if(P&&(P.o||S.ph==='over')&&CL&&CL.mtt){const tb=S.TB[CL.mtt.k];const keep=CL.host&&MT&&MT.mtt&&S.ph==='run'&&tb&&tb.on&&(MT.mtBroken||tb.brk||MT.seats.some(x=>!x.out));if(!keep&&!M.leaving){M.leaving=1;setTimeout(()=>{M.leaving=0;if(CL&&CL.mtt){clubLeave(true);if(MT)mStop();$('game').classList.remove('on','multi');$('lobby').style.display='';showView('ch-mtt');}},4000);}}
 if(!fromState||M.seen!==S.seq){M.seen=S.seq;mtUI();}else mtChip();}
function mtStartTable(S,k){const C=CL;if(!C||!C.host||MT)return;const P=S.P,pl=Object.keys(P).filter(c=>P[c].t===k&&!P[c].o);if(!pl.includes(clCid))return;
 const pr=new Map((C.peers||[]).map(p=>[p.presence.cid,p.presence]));
 const seat=c=>{const p=P[c];if(c===clCid)return{name:me.nick||p.n,av:me.av,bot:false,rem:null,stack:p.s,buy:1,out:false,mc:c};if(p.bot)return{name:p.n,av:p.av,bot:true,sk:p.sk||'exp',stack:p.s,buy:1,out:false,mc:c};
  const q=pr.get(c);return{name:p.n,av:p.av,bot:false,rem:c,pk:q&&q.pk,spk:q&&q.spk,stack:p.s,buy:1,out:false,mc:c};};
 const seats=[seat(clCid)].concat(exShuffle(pl.filter(c=>c!==clCid)).map(seat));const N=seats.length,st=S.st,L0=mtLvl(st,0);
 C.started=true;clubPres();Object.assign(sess,{dec:0,good:0,hands:0,list:[]});
 MT={gid:Date.now().toString(36),fk:'club',f:{n:N,name:S.name,paid:mtPayout(S).pct},N,cash:false,seats,btn:rint(N),h:0,start:st.stack,bl:[L0.sb,L0.bb],hist:[],over:null,s:null,club:{host:true},
  rules:{price:+st.price||0,rbp:null,rb:st.rebuy&&st.rebuy.on?(st.rebuy.max|0)||-1:0,rbLv:st.rebuy&&st.rebuy.on?st.rebuy.levels|0:0,ao:!!(st.rebuy&&st.rebuy.on&&st.rebuy.addon),tm:st.tm||25},speed:me.speed,aoDone:false,ban:[],gone:[],mtt:{code:S.code,k,st,clock:S.clock}};
 mResKey='';$('cwait').hidden=true;$('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=true;$('o-voxl').hidden=true;$('chat').hidden=false;$('emos').hidden=true;syncOpts();applyLook();T_mtWaitStart();}
function T_mtWaitStart(){MT.mtWait=true;MT.mtWT=0;MT.s=null;mtChip();}
// avant chaque main (hôte de table) : départs, arrivées, pause ; renvoie false s'il faut attendre
function mtHand(T){const M=MTC,S=M&&M.S;if(!S||S.ph!=='run'){T.mtWait=true;return false;}const k=T.mtt.k,tb=S.TB[k],now=Date.now();T.mtt.clock=S.clock;T.mtt.st=S.st;
 const outs=new Set(S.mv.filter(m=>m.from===k).map(m=>m.cid));const brk=!tb||!tb.on||tb.brk;if(brk)for(const x of T.seats)if(!x.out)outs.add(x.mc);
 let ch=false;for(let j=T.seats.length-1;j>=0;j--){const x=T.seats[j];if(!x.mc||x.out||!outs.has(x.mc))continue;M.mo[x.mc]=x.stack;M.gone.add(x.mc);ch=true;
  if(j===0){x.out=true;x.moved=1;continue;}T.seats.splice(j,1);if(T.btn>=j&&T.btn>0)T.btn--;T.hist.unshift(x.name+' '+L3('change de table.','moves to another table.','cambia de mesa.'));}
 if(brk){T.N=T.seats.length;mtReport(true);T.mtWait=true;T.mtBroken=true;T.s=null;mtWaitMsg(L3('Cette table ferme : vous changez de table…','This table is closing: moving you…','Esta mesa cierra: te cambiamos de mesa…'));return false;}
 const seated=new Set(T.seats.map(x=>x.mc));const pr=new Map((CL.peers||[]).map(p=>[p.presence.cid,p.presence]));
 for(const c of Object.keys(S.P)){const p=S.P[c];if(p.t!==k||p.o||seated.has(c)||M.gone.has(c)||T.seats.length>=10)continue;const q=pr.get(c);
  T.seats.push(p.bot?{name:p.n,av:p.av,bot:true,sk:p.sk||'exp',stack:p.s,buy:1,out:false,mc:c}:{name:p.n,av:p.av,bot:false,rem:c,pk:q&&q.pk,spk:q&&q.spk,stack:p.s,buy:1,out:false,mc:c});
  T.hist.unshift(p.n+' '+L3('arrive à la table.','joins the table.','llega a la mesa.'));ch=true;}
 if(ch){T.N=T.seats.length;T.f.n=T.N;T.s=null;mtReport();}
 const cl=mtClock(S,now);if(cl.pre||cl.paused||cl.brk){T.mtWait=true;if(!T.s)mtWaitMsg(cl.pre?L3('Le tournoi commence dans ','The tournament starts in ','El torneo empieza en ')+mtMS(cl.left):cl.brk?'☕ '+L3('Pause','Break','Descanso')+' '+mtMS(cl.left):'⏸ '+L3('Tournoi en pause','Tournament paused','Torneo en pausa'));return false;}
 if(T.seats.filter(x=>!x.out).length<2){T.mtWait=true;if(T.s&&ch)T.s=null;mtWaitMsg(L3('En attente d\'autres joueurs (équilibrage des tables)…','Waiting for other players (table balancing)…','Esperando a otros jugadores (equilibrado de mesas)…'));return false;}
 T.mtWait=false;return true;}
function mtReport(end){const T=MT,C=CL,M=MTC;if(!T||!T.mtt||!C||!C.host||!M||!M.r)return;const se={},el=[];
 for(const x of T.seats){if(!x.mc||M.gone.has(x.mc))continue;if(x.out){if(!x.moved)el.push([x.mc,x.place||0]);}else se[x.mc]=[x.stack,x.rb||0,x.ao||0];}
 M.rep={k:T.mtt.k,from:clCid,h:T.h,se,el,mo:Object.assign({},M.mo),end:end?1:0};M.repAt=Date.now();
 if(MTD)mtdOnRep(M.rep);else M.r.emit('tr',M.rep).catch(()=>{});}
// ---------- interface ----------
function mtCss(){if($('mtcss'))return;const s=document.createElement('style');s.id='mtcss';s.textContent=`
#mtw{position:fixed;z-index:40;top:calc(env(safe-area-inset-top,0px) + 6px);left:50%;transform:translateX(-50%);font:700 13px/1 Barlow,system-ui,sans-serif;padding:8px 12px;border-radius:999px;border:1px solid #e8c15a88;background:#111c;color:#ffe9b0;box-shadow:0 2px 10px #0008;cursor:pointer;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}
#mts{position:fixed;inset:0;z-index:85;background:#0d1418;color:#eef;overflow:auto;display:none}#mts.on{display:block}
.mtw2{max-width:760px;margin:0 auto;padding:14px 14px 40px}.mth{display:flex;justify-content:space-between;align-items:center;gap:8px}.mth h2{margin:0;font-size:22px}.mth .x{font-size:22px;background:none;border:0;color:inherit;padding:8px;cursor:pointer}
.mtclk{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:12px 0}.mtclk div{background:#18232a;border-radius:12px;padding:10px}.mtclk b{display:block;font-size:22px;color:#e8c15a}.mtclk span{font-size:12px;color:#9aa4ad}
.mtcode{font:800 30px/1 ui-monospace,monospace;letter-spacing:3px;color:#e8c15a}.mtrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
.mtpl{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}.mtpl div{background:#18232a;border-radius:10px;padding:6px 9px;font-size:14px;display:flex;gap:6px;align-items:center}.mtpl .me{outline:1px solid #e8c15a}.mtpl .out{opacity:.5}
.mttab{width:100%;border-collapse:collapse;font-size:14px}.mttab td,.mttab th{padding:5px 6px;border-bottom:1px solid #ffffff14;text-align:left}.mttab td.n{text-align:right;font-variant-numeric:tabular-nums}.mttab tr.me td{color:#ffe08a;font-weight:700}
.mtpre{display:grid;gap:8px}.mtpre label{display:block;background:#18232a;border-radius:12px;padding:10px 12px;border:1px solid transparent;cursor:pointer}.mtpre input{margin-right:8px}.mtpre label:has(input:checked){border-color:#e8c15a}.mtpre small{display:block;color:#9aa4ad;margin-top:3px}
.mtf{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.mtf label{font-size:13px;color:#cfd6dc}.mtf input,.mtf select,#mtlv{width:100%;box-sizing:border-box;padding:7px;border-radius:8px;border:1px solid #556;background:#111a;color:inherit;font:inherit}
#mtlv{font:13px/1.4 ui-monospace,monospace;min-height:160px}.mtbig{font-size:17px!important}.mtwarn{background:#3a2a10;border-radius:10px;padding:8px 10px;font-size:14px}`;document.head.appendChild(s);}
function mtSheet(){mtCss();let el=$('mts');if(!el){el=document.createElement('div');el.id='mts';el.setAttribute('role','dialog');el.setAttribute('aria-label',L3('Tournoi','Tournament','Torneo'));document.body.appendChild(el);}return el;}
function mtChip(){const M=MTC,S=M&&M.S;const w=$('lgm');if(!w||!S||S.ph!=='run')return;const c=mtClock(S),L=mtLvl(S.st,c.lv),al=mtdAlive(S).filter(e=>e[1].s>0).length;
 w.style.whiteSpace='normal';w.textContent=c.pre?'🏆 '+L3('Début dans ','Starts in ','Empieza en ')+mtMS(c.left):c.paused?'🏆 ⏸ '+L3('Pause','Paused','Pausa'):c.brk?'🏆 ☕ '+L3('Pause','Break','Descanso')+' '+mtMS(c.left):`🏆 ${L3('Niv.','Lvl','Niv.')} ${c.lv+1} · ${mtF(L.sb)}/${mtF(L.bb)} · ${c.left?mtMS(c.left):'∞'} · 👤${al}`;}
function mtUI(open){const M=MTC;mtChip();const el=$('mts');if(!open&&(!el||!el.classList.contains('on'))){mtElim();return;}const sh=mtSheet();sh.classList.add('on');
 if(!M){sh.innerHTML='';sh.classList.remove('on');return;}const S=M.S;const close=`<button type="button" class="x" id="mtx" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button>`;
 if(!S){sh.innerHTML=`<div class="mtw2"><div class="mth"><h2>🏆 ${L3('Tournoi','Tournament','Torneo')} ${mtE(M.code)}</h2>${close}</div><p class="note">${L3('Connexion à l\'organisateur…','Connecting to the organizer…','Conectando con el organizador…')}</p><button type="button" class="chip" id="mtq">${L3('Quitter','Leave','Salir')}</button></div>`;$('mtx').onclick=mtHide;$('mtq').onclick=mtQuit;return;}
 const P=S.P,ids=Object.keys(P),mine=P[clCid],td=!!MTD,c=mtClock(S),L=mtLvl(S.st,c.lv),Ln=mtLvl(S.st,c.lv+1),al=mtdAlive(S),pay=mtPayout(S);
 const url=(location.origin+location.pathname).replace(/index\.html$/,'')+'#m-'+S.code;
 let h=`<div class="mtw2"><div class="mth"><h2>🏆 ${mtE(S.name)}</h2>${close}</div>`;
 const struct=`<details><summary>${L3('Structure des blindes','Blind structure','Estructura de ciegas')} (${S.st.levels.length} ${L3('niveaux de','levels of','niveles de')} ${S.st.lvlMin} min)</summary><table class="mttab"><tr><th>${L3('Niv.','Lvl','Niv.')}</th><th>${L3('Blindes','Blinds','Ciegas')}</th><th>Ante</th></tr>${S.st.levels.map((l,i)=>`<tr${S.ph==='run'&&i===c.lv?' class="me"':''}><td>${i+1}</td><td>${mtF(l[0])}/${mtF(l[1])}</td><td>${S.st.ante==='none'||!+l[2]?'—':mtF(l[2])+(S.st.ante==='bb'?' (BB)':'')}</td></tr>`+(S.st.breakEvery>0&&S.st.breakMin>0&&(i+1)%S.st.breakEvery===0&&i<S.st.levels.length-1?`<tr><td></td><td colspan="2">☕ ${L3('Pause','Break','Descanso')} ${S.st.breakMin} min</td></tr>`:'')).join('')}</table></details>`;
 const payH=`<p class="note">💰 ${L3('Places payées','Paid places','Puestos pagados')}: ${pay.pct.map((p,i)=>`${mtOrd(i+1)} ${p} %${pay.pool?' ('+mtF(pay.amt[i])+' €)':''}`).join(' · ')}${pay.pool?' — '+L3('cagnotte fictive','play-money pool','bote ficticio')+' '+mtF(pay.pool)+' €':''}</p>`;
 if(S.ph==='reg'){h+=`<p class="note">${L3('Code du tournoi','Tournament code','Código del torneo')}</p><div class="mtcode">${S.code}</div>
  <div class="mtrow"><button type="button" class="chip" id="mtsh">📤 ${L3('Inviter (lien)','Invite (link)','Invitar (enlace)')}</button><button type="button" class="chip" id="mtcp">${L3('Copier le lien','Copy link','Copiar enlace')}</button></div>
  <p class="note">${L3('Structure','Structure','Estructura')}: <b>${mtE(MTX.pre.find(p=>p.id===S.st.pid)?MTX.pre.find(p=>p.id===S.st.pid).n[mtI()]:L3('personnalisée','custom','personalizada'))}</b> · ${mtF(S.st.stack)} ${L3('jetons','chips','fichas')} · ${L3('tables de','tables of','mesas de')} ${S.st.size} · ${S.st.rebuy&&S.st.rebuy.on?L3('recaves','rebuys','recompras')+' ✓':L3('sans recave','freezeout','sin recompra')}</p>${struct}
  <h3>${L3('Inscrits','Registered','Inscritos')} (${ids.filter(i=>!P[i].bot).length}${S.bots?' + '+S.bots+' '+L3('robots','bots','bots'):''})</h3><div class="mtpl">${ids.filter(i=>!P[i].bot).map(i=>`<div class="${i===clCid?'me':''}">${typeof avHTML==='function'?'':''}👤 ${mtE(P[i].n)}${i===S.td?' 🎩':''}</div>`).join('')}</div>`;
  if(td)h+=`<div class="mtrow"><label>${L3('Robots en plus','Extra bots','Bots extra')} <input type="number" id="mtbots" min="0" max="60" value="${S.bots}" style="width:70px"></label></div>
   <p class="note">${L3('Une table par joueur humain au maximum : chaque table est animée par le téléphone d\'un joueur.','At most one table per human player: each table runs on a player\'s phone.','Como máximo una mesa por jugador humano: cada mesa funciona en el teléfono de un jugador.')}</p>
   <button type="button" class="big b-gold mtbig" id="mtgo">▶ ${L3('Lancer le tournoi','Start the tournament','Empezar el torneo')}</button>`;
  else h+=`<p class="mtwarn">⏳ ${L3('Vous êtes inscrit. Le tournoi démarre quand l\'organisateur le lance : gardez l\'appli ouverte.','You\'re registered. The tournament starts when the organizer launches it: keep the app open.','Estás inscrito. El torneo empieza cuando el organizador lo lance: mantén la app abierta.')}</p>`;
  h+=payH;}
 else{const tot=ids.length,avg=al.length?Math.round(al.reduce((a,e)=>a+e[1].s,0)/al.length):0;
  if(S.ph==='run')h+=`<div class="mtclk"><div><b>${c.pre?mtMS(c.left):c.paused?'⏸':c.brk?'☕ '+mtMS(c.left):c.left?mtMS(c.left):'∞'}</b><span>${c.pre?L3('avant le début','until start','para empezar'):c.paused?L3('en pause','paused','en pausa'):c.brk?L3('de pause','break','de descanso'):L3('avant le niveau suivant','to next level','para el siguiente nivel')}</span></div>
   <div><b>${mtF(L.sb)}/${mtF(L.bb)}</b><span>${L3('Niveau','Level','Nivel')} ${c.lv+1}${L.ante?' · ante '+mtF(L.ante)+(S.st.ante==='bb'?' (BB)':''):''} → ${mtF(Ln.sb)}/${mtF(Ln.bb)}</span></div>
   <div><b>${al.filter(e=>e[1].s>0).length}/${tot}</b><span>${L3('joueurs restants','players left','jugadores restantes')}</span></div><div><b>${mtF(avg)}</b><span>${L3('tapis moyen','average stack','stack medio')}</span></div></div>`;
  if(S.ph==='over'){const ord=ids.filter(i=>P[i].o).sort((a,b)=>P[a].o-P[b].o);const w=ord[0];
   h+=`<p class="mtwarn" style="font-size:17px">🏁 ${S.res==null?L3('Tournoi annulé.','Tournament cancelled.','Torneo cancelado.'):`${L3('Tournoi terminé !','Tournament over!','¡Torneo terminado!')} 🏆 <b>${mtE(P[w]?P[w].n:'?')}</b> ${L3('gagne','wins','gana')}.`}${mine&&mine.o?' '+L3('Vous terminez','You finish','Terminas')+' <b>'+mtOrd(mine.o)+'</b>.':''}</p>`;}
  const rank=ids.slice().sort((a,b)=>(P[a].o?P[a].o:0)-(P[b].o?P[b].o:0)||(P[b].s-P[a].s));const live=rank.filter(i=>!P[i].o),outs=rank.filter(i=>P[i].o).sort((a,b)=>P[a].o-P[b].o);
  const rows=S.ph==='over'?outs:live.concat(outs);const pr=S.res||pay;
  h+=`<h3>${S.ph==='over'?L3('Classement final','Final standings','Clasificación final'):L3('Classement','Standings','Clasificación')}</h3><table class="mttab"><tr><th>#</th><th>${L3('Joueur','Player','Jugador')}</th><th class="n">${S.ph==='over'?L3('Gain','Prize','Premio'):L3('Jetons','Chips','Fichas')}</th><th>${L3('Table','Table','Mesa')}</th></tr>${rows.slice(0,150).map((i,n)=>{const p=P[i],pl=p.o||n+1;return`<tr class="${i===clCid?'me':''}"><td>${p.o?mtOrd(p.o):n+1}</td><td>${p.bot?'🤖 ':''}${mtE(p.n)}${p.rb?' <small>(+'+p.rb+' '+L3('recave','rebuy','recompra')+(p.rb>1&&mtI()!==1?'s':p.rb>1?'s':'')+')</small>':''}</td><td class="n">${p.o?(pr.pct[p.o-1]!=null?pr.pct[p.o-1]+' %'+(pr.pool?' · '+mtF(pr.amt[p.o-1])+' €':''):'—'):mtF(p.s)}</td><td>${p.o?'':p.t>=0?p.t+1:''}</td></tr>`;}).join('')}</table>`;
  if(S.ph==='run'){h+=`<h3>${L3('Tables','Tables','Mesas')}</h3><div class="mtpl">${S.TB.filter(t=>t.on).map(t=>`<div>🃏 ${L3('Table','Table','Mesa')} ${t.k+1} · ${mtdAlive(S,t.k).length} ${L3('joueurs','players','jugadores')}${t.brk?' · '+L3('fermeture','closing','cerrando'):''}${t.lr&&Date.now()-t.lr>45000?' ⚠️':''}</div>`).join('')}</div>`;
   if(S.mv.length||S.TB.some(t=>t.brk))h+=`<p class="note">🔀 ${L3('Équilibrage des tables en cours : les joueurs concernés changent de table à la fin de la main.','Balancing tables: the players concerned move at the end of the hand.','Equilibrando mesas: los jugadores afectados cambian de mesa al terminar la mano.')}</p>`;
   if(mine&&!mine.o&&CL&&CL.host&&CL.mtt)h+=`<p class="note">📡 ${L3('Votre téléphone sert de table pour les joueurs assis avec vous : gardez l\'appli ouverte et l\'écran allumé jusqu\'à la fin.','Your phone runs your table: keep the app open and the screen on.','Tu teléfono gestiona tu mesa: mantén la app abierta y la pantalla encendida.')}</p>`;}
  h+=payH+struct;
  if(td&&S.ph==='run')h+=`<div class="mtrow"><button type="button" class="chip" id="mtpa">${S.clock.pa?'▶ '+L3('Reprendre','Resume','Reanudar'):'⏸ '+L3('Pause','Pause','Pausa')}</button><button type="button" class="chip" id="mtst">⏹ ${L3('Arrêter le tournoi','Stop the tournament','Detener el torneo')}</button></div>`;}
 h+=`<div class="mtrow" style="margin-top:16px">${S.ph==='run'&&mine&&!mine.o&&MT?`<button type="button" class="big b-dark" id="mtbk">🃏 ${L3('Retour à ma table','Back to my table','Volver a mi mesa')}</button>`:''}${td&&S.ph==='reg'?`<button type="button" class="chip" id="mtst">${L3('Annuler le tournoi','Cancel the tournament','Cancelar el torneo')}</button>`:''}<button type="button" class="chip" id="mtq">${L3('Quitter le tournoi','Leave the tournament','Salir del torneo')}</button></div></div>`;
 sh.innerHTML=h;$('mtx').onclick=mtHide;$('mtq').onclick=mtQuit;if($('mtbk'))$('mtbk').onclick=mtHide;
 if($('mtgo'))$('mtgo').onclick=()=>{mtdStart();mtUI(true);};if($('mtpa'))$('mtpa').onclick=()=>{mtdPause();mtdTick();mtUI(true);};if($('mtst'))$('mtst').onclick=()=>{mtdStop();mtdTick();mtUI(true);};
 if($('mtbots'))$('mtbots').onchange=e=>{MTD.S.bots=Math.max(0,Math.min(60,+e.target.value|0));MTD.dirty=true;};
 if($('mtcp'))$('mtcp').onclick=async e=>{try{await navigator.clipboard.writeText(url);e.target.textContent='✓';}catch(_){prompt('',url);}};
 if($('mtsh'))$('mtsh').onclick=async()=>{const t=L3('Rejoins mon tournoi de poker « ','Join my poker tournament “','Únete a mi torneo de póker «')+S.name+L3(' » sur 3Bet-poker : ','” on 3Bet-poker: ','» en 3Bet-poker: ')+url;try{if(navigator.share){await navigator.share({text:t});return;}}catch(e){return;}try{await navigator.clipboard.writeText(t);alert(L3('Lien copié.','Link copied.','Enlace copiado.'));}catch(e){prompt('',url);}};}
function mtHide(){const el=$('mts');if(el)el.classList.remove('on');const M=MTC;if(M&&M.S&&M.S.ph!=='run'&&!(MT&&MT.mtt)){showView('ch-mtt');}}
// message d'élimination et de fin
function mtElim(){const M=MTC,S=M&&M.S;if(!S)return;const P=S.P[clCid];if(!P)return;
 if((P.o&&!M.elShown)||(S.ph==='over'&&!M.endShown)){M.elShown=!!P.o;if(S.ph==='over')M.endShown=true;
  let rep=null;if(P.o&&!M.saved&&MT&&MT.mtt){M.saved=1;const T=MT,n=Object.keys(S.P).length;T.repCtx={fmt:'club',club:true,mode:'t',skill:'exp',N:n,place:P.o,win:P.o===1,out:P.o>1,itm:P.o<=mtPayout(S).pct.length,hands:T.s?T.s.h:0,gid:T.gid,abandon:false};rep=T;}
  const tb0=CL&&CL.mtt?S.TB[CL.mtt.k]:null,keep=CL&&CL.mtt&&CL.host&&MT&&MT.mtt&&S.ph==='run'&&tb0&&tb0.on&&(MT.mtBroken||tb0.brk||MT.seats.some(x=>!x.out));
  if(rep){try{clubReport(rep,null,()=>mtUI(true));}catch(e){mtUI(true);}}else mtUI(true);
  if(CL&&CL.mtt&&!keep){clubLeave(true);if(MT)mStop();$('game').classList.remove('on','multi');$('lobby').style.display='';}}}
// ---------- création ----------
function mtCustoms(){try{return JSON.parse(localStorage.getItem('hu-mtts')||'[]');}catch(e){return[];}}
function mtCreateUI(){mtCss();const el=$('mtcr');if(!el)return;const i=mtI(),cu=mtCustoms();
 el.innerHTML=`<label class="f">${L3('Nom du tournoi','Tournament name','Nombre del torneo')}<input type="text" id="mtn" maxlength="30" placeholder="${L3('Ex. Tournoi du vendredi','e.g. Friday tournament','p. ej. Torneo del viernes')}"></label>
 <h3>${L3('Choisissez une structure','Choose a structure','Elige una estructura')}</h3><div class="mtpre">${MTX.pre.map((p,k)=>`<label><input type="radio" name="mtp" value="${p.id}"${p.id==='turbo'?' checked':''}><b>${mtE(p.n[i])}</b> · ${mtF(p.stack)} ${L3('jetons','chips','fichas')} · ${p.lvlMin} min<small>${mtE(p.d[i])}</small></label>`).join('')}${cu.map((c,k)=>`<label><input type="radio" name="mtp" value="cu${k}"><b>⭐ ${mtE(c.nm)}</b> · ${mtF(c.st.stack)} ${L3('jetons','chips','fichas')} · ${c.st.lvlMin} min<small>${L3('Votre structure','Your structure','Tu estructura')} <button type="button" class="chip" data-del="${k}">${L3('Supprimer','Delete','Borrar')}</button></small></label>`).join('')}</div>
 <div class="mtf" style="margin-top:10px"><label>${L3('Joueurs par table','Players per table','Jugadores por mesa')}<select id="mtsz"><option value="6">6</option><option value="9" selected>9</option><option value="10">10</option></select></label>
 <label>${L3('Prix d\'entrée (fictif, €)','Buy-in (play money, €)','Entrada (ficticia, €)')}<input type="number" id="mtpr" min="0" max="10000" value="10"></label>
 <label>${L3('Robots en plus','Extra bots','Bots extra')}<input type="number" id="mtb" min="0" max="60" value="0"></label><label>${L3('Niveau des robots','Bot level','Nivel de los bots')}<select id="mtbs"><option value="mix">${L3('Mélangé','Mixed','Mezclado')}</option><option value="deb">${L3('Débutant','Beginner','Principiante')}</option><option value="reg">${L3('Régulier','Regular','Intermedio')}</option><option value="exp">${L3('Expert','Expert','Experto')}</option></select></label></div>
 <details id="mtcu" style="margin-top:10px"><summary><b>⚙️ ${L3('Personnaliser la structure','Customize the structure','Personalizar la estructura')}</b></summary><div class="mtf" style="margin-top:8px">
 <label>${L3('Jetons de départ','Starting chips','Fichas iniciales')}<input type="number" id="mts1" min="100" step="100"></label><label>${L3('Minutes par niveau','Minutes per level','Minutos por nivel')}<input type="number" id="mts2" min="1" max="60"></label>
 <label>Ante<select id="mts3"><option value="none">${L3('Aucune','None','Ninguno')}</option><option value="bb">${L3('Ante big blind (payée par la grosse blinde)','Big blind ante','Ante de ciega grande')}</option><option value="classic">${L3('Ante classique (tout le monde)','Classic ante (everyone)','Ante clásico (todos)')}</option></select></label>
 <label>${L3('Pause tous les … niveaux (0 = jamais)','Break every … levels (0 = never)','Descanso cada … niveles (0 = nunca)')}<input type="number" id="mts4" min="0" max="20"></label><label>${L3('Durée de la pause (min)','Break length (min)','Duración del descanso (min)')}<input type="number" id="mts5" min="0" max="30"></label>
 <label>${L3('Inscription tardive (niveaux)','Late registration (levels)','Inscripción tardía (niveles)')}<input type="number" id="mts6" min="0" max="20"></label>
 <label>${L3('Recaves','Rebuys','Recompras')}<select id="mts7"><option value="0">${L3('Non','No','No')}</option><option value="1">${L3('Oui','Yes','Sí')}</option></select></label><label>${L3('Recaves pendant (niveaux)','Rebuys during (levels)','Recompras durante (niveles)')}<input type="number" id="mts8" min="0" max="20"></label>
 <label>${L3('Recaves max par joueur (0 = illimité)','Max rebuys per player (0 = unlimited)','Recompras máx. por jugador (0 = ilimitado)')}<input type="number" id="mts9" min="0" max="20"></label><label>${L3('Add-on à la fin des recaves','Add-on at end of rebuys','Add-on al final de recompras')}<select id="mts10"><option value="0">${L3('Non','No','No')}</option><option value="1">${L3('Oui','Yes','Sí')}</option></select></label>
 <label>${L3('Jetons de l\'add-on','Add-on chips','Fichas del add-on')}<input type="number" id="mts11" min="0" step="100"></label><label>${L3('Temps pour jouer (secondes)','Time to act (seconds)','Tiempo para actuar (segundos)')}<input type="number" id="mts12" min="10" max="90"></label>
 <label>${L3('Gains','Payouts','Premios')}<select id="mts13">${Object.entries(MTX.pay).map(([k,v])=>`<option value="${k}">${mtE(v.n[i])}</option>`).join('')}</select></label></div>
 <p class="note">${L3('Niveaux : une ligne par niveau, « petite blinde / grosse blinde / ante ».','Levels: one line per level, “small blind / big blind / ante”.','Niveles: una línea por nivel, «ciega pequeña / ciega grande / ante».')}</p><textarea id="mtlv" spellcheck="false"></textarea>
 <div class="mtrow"><button type="button" class="chip" id="mtgen">⚡ ${L3('Recalculer les niveaux depuis le tapis','Rebuild levels from the stack','Recalcular niveles según el stack inicial')}</button><button type="button" class="chip" id="mtsave">💾 ${L3('Enregistrer comme ma structure','Save as my structure','Guardar como mi estructura')}</button></div></details>
 ${i===0?`<details style="margin-top:8px"><summary>💡 ${L3('Conseils de l\'expert','Expert tips','Consejos del experto')}</summary><ul>${MTX.adv.map(a=>'<li>'+mtE(a)+'</li>').join('')}</ul></details>`:''}
 <button type="button" class="big b-gold mtbig" id="mtmk" style="margin-top:12px">🏆 ${L3('Créer le tournoi','Create the tournament','Crear el torneo')}</button>
 <h3 style="margin-top:20px">${L3('Rejoindre un tournoi','Join a tournament','Unirse a un torneo')}</h3><form id="mtjf" class="mtrow"><input id="mtjc" inputmode="numeric" maxlength="6" placeholder="${L3('Code à 6 chiffres','6-digit code','Código de 6 cifras')}" style="flex:1;padding:9px;border-radius:8px;border:1px solid #556;background:#111a;color:inherit;font:600 17px ui-monospace,monospace"><button class="chip" type="submit">${L3('Rejoindre','Join','Unirse')}</button></form>`;
 const fill=st=>{$('mts1').value=st.stack;$('mts2').value=st.lvlMin;$('mts3').value=st.ante;$('mts4').value=st.breakEvery;$('mts5').value=st.breakMin;$('mts6').value=st.lateReg;$('mts7').value=st.rebuy.on?1:0;$('mts8').value=st.rebuy.levels;$('mts9').value=st.rebuy.max;$('mts10').value=st.rebuy.addon?1:0;$('mts11').value=st.rebuy.addonStack||0;$('mts12').value=st.tm||25;$('mts13').value=st.payout;$('mtlv').value=st.levels.map(l=>l.join(' / ')).join('\n');};
 const cur=()=>{const v=(el.querySelector('input[name=mtp]:checked')||{}).value||'turbo';if(/^cu\d+$/.test(v)){const c=mtCustoms()[+v.slice(2)];if(c)return Object.assign(mtPreset('turbo'),JSON.parse(JSON.stringify(c.st)),{pid:''});}return mtPreset(v);};
 fill(cur());el.dataset.ed='';el.querySelectorAll('input[name=mtp]').forEach(r=>r.onchange=()=>{el.dataset.ed='';fill(cur());});$('mtcu').addEventListener('input',()=>{el.dataset.ed='1';});
 el.querySelectorAll('[data-del]').forEach(b=>b.onclick=e=>{e.preventDefault();const c=mtCustoms();c.splice(+b.dataset.del,1);try{localStorage.setItem('hu-mtts',JSON.stringify(c));}catch(_){}mtCreateUI();});
 const read=()=>{const st=cur(),num=(id,lo,hi,d)=>{const v=Math.round(+$(id).value);return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d;};const edited=$('mtcu').open||el.dataset.ed==='1';
  st.size=+$('mtsz').value||9;st.price=num('mtpr',0,10000,10);st.bsk=$('mtbs').value||'mix';if(!edited)return st;
  st.stack=num('mts1',100,1e7,st.stack);st.lvlMin=num('mts2',1,60,st.lvlMin);st.ante=$('mts3').value;st.breakEvery=num('mts4',0,20,0);st.breakMin=num('mts5',0,30,0);st.lateReg=num('mts6',0,20,0);
  st.rebuy={on:$('mts7').value==='1',levels:num('mts8',0,20,0),max:num('mts9',0,20,0),addon:$('mts10').value==='1',addonStack:num('mts11',0,1e7,st.stack)};st.tm=num('mts12',10,90,25);st.payout=$('mts13').value;
  const lv=$('mtlv').value.split('\n').map(l=>l.split(/[\/;,\s]+/).filter(Boolean).map(Number)).filter(a=>a.length>=2&&a.every(n=>Number.isFinite(n)&&n>=0)).map(a=>[Math.round(a[0]),Math.round(a[1]),Math.round(a[2]||0)]).filter(a=>a[1]>0&&a[0]<=a[1]).slice(0,60);
  const nl=$('mtlv').value.split('\n').filter(l=>l.trim()).length;if(nl>lv.length)alert(L3(`${nl-lv.length} ligne(s) de niveaux ignorée(s) : écrivez « petite blinde / grosse blinde / ante », par exemple 50 / 100 / 0.`,`${nl-lv.length} level line(s) ignored: write “small blind / big blind / ante”, e.g. 50 / 100 / 0.`,`${nl-lv.length} línea(s) de niveles ignorada(s): escribe «ciega pequeña / ciega grande / ante», p. ej. 50 / 100 / 0.`));if(lv.length)st.levels=lv;st.pid='';return st;};
 $('mtgen').onclick=()=>{el.dataset.ed='1';const S0=Math.max(100,+$('mts1').value||10000),LAD=[2,4,6,10,20,30,40,50,60,80,100,150,200,300,400,500,600,800,1000,1200,1500,2000,2500,3000,4000,5000,6000,8000,10000,12000,15000,20000,25000,30000,40000,50000,60000,80000,100000,120000,150000,200000];let i0=LAD.findIndex(v=>v>=S0/100);if(i0<0)i0=0;const at0=$('mts3').value;$('mtlv').value=LAD.slice(i0,i0+22).map((b,k)=>[b/2,b,at0==='none'||k<3?0:at0==='bb'?b:Math.max(1,Math.round(b/8))].join(' / ')).join('\n');return;const nice=v=>{const p=Math.pow(10,Math.floor(Math.log10(v)));const m=v/p;return(m<1.25?1:m<1.75?1.5:m<2.25?2:m<2.75?2.5:m<3.5?3:m<4.5?4:m<5.5?5:m<7?6:m<9?8:10)*p;};
  const L=[];let bb=bb0;const at=$('mts3').value;for(let k=0;k<22;k++){const b=nice(bb);L.push([Math.round(b/2),b,at==='none'||k<3?0:at==='bb'?b:Math.max(1,nice(b/8))]);bb=b*1.3;}
  $('mtlv').value=L.map(l=>l.join(' / ')).join('\n');};
 $('mtsave').onclick=()=>{const nm=prompt(L3('Nom de votre structure :','Name of your structure:','Nombre de tu estructura:'),$('mtn').value||'');if(!nm)return;$('mtcu').open=true;const st=read();const c=mtCustoms();c.push({nm:nm.slice(0,30),st});try{localStorage.setItem('hu-mtts',JSON.stringify(c.slice(-10)));}catch(e){}mtCreateUI();};
 $('mtmk').onclick=()=>{const st=read();mtdCreate(st,$('mtn').value,+$('mtb').value||0);};
 $('mtjf').onsubmit=e=>{e.preventDefault();const c=$('mtjc').value.replace(/\D/g,'');if(c.length!==6){alert(L3('Le code a 6 chiffres.','The code has 6 digits.','El código tiene 6 cifras.'));return;}mtJoin(c,false);};}
// ouverture directe par le lien …/#m-123456
function mtBoot(){const m=/^#m-(\d{6})$/.exec(location.hash||'');if(!m)return;setTimeout(async()=>{if(await mtdResume(m[1])){await mtJoin(m[1],true);}else mtJoin(m[1],false);},400);}
if(document.readyState==='complete')mtBoot();else addEventListener('load',mtBoot);
window.__mt=()=>({MTD,MTC,MT,CL,cid:clCid,f:{mtdCreate,mtPreset,mtdStart,mtClock,mtUI,mMyTurn,mLegalFor,mHuman}});

// message pendant l'attente (avant le début, pause, changement de table)
function mtWaitMsg(txt){const g=$('game');if(!g||!g.classList.contains('on'))return;let el=$('mtwait');if(!el){mtCss();el=document.createElement('div');el.id='mtwait';el.setAttribute('role','status');el.style.cssText='position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:30;background:#111d;color:#ffe9b0;border:1px solid #e8c15a88;border-radius:14px;padding:14px 18px;font:700 17px/1.35 Barlow,system-ui,sans-serif;text-align:center;max-width:86vw;pointer-events:none';document.body.appendChild(el);}
 el.textContent=txt;el.hidden=false;clearTimeout(mtWaitMsg.t);mtWaitMsg.t=setTimeout(()=>{el.hidden=true;},2500);}

// ================= convivialité : chance et malchance, encouragements, réactions, trophées, fête =================
// --- chances de gagner à un moment de la main (cartes connues de tous les joueurs restés jusqu'à l'abattage) ---
function funEq(holes,board){const used=new Set(board);holes.forEach(h=>h.forEach(c=>used.add(c)));const rest=[];for(let c=0;c<52;c++)if(!used.has(c))rest.push(c);
 const need=5-board.length,n=holes.length,eq=Array(n).fill(0);let tot=0;
 const score=b=>{let best=-1,ws=[];for(let i=0;i<n;i++){const v=evalHand(holes[i].concat(b));if(v>best){best=v;ws=[i];}else if(v===best)ws.push(i);}for(const i of ws)eq[i]+=1/ws.length;tot++;};
 if(need<=0)score(board.slice(0,5));else if(need===1){for(const c of rest)score(board.concat([c]));}
 else if(need===2){for(let a=0;a<rest.length;a++)for(let b=a+1;b<rest.length;b++)score(board.concat([rest[a],rest[b]]));}
 else{for(let k=0;k<2500;k++){const pick=[],u=new Set();while(pick.length<need){const c=rest[Math.random()*rest.length|0];if(!u.has(c)){u.add(c);pick.push(c);}}score(board.concat(pick));}}
 return eq.map(x=>x/Math.max(1,tot));}
// au moment où l'argent est entré : à l'instant du tapis, ou au tournant si on a encore misé à la rivière
function funLuck(s){const r=s&&s.res;if(!r||!r.sd||!r.shown)return null;const ids=r.shown.filter(j=>s.hole[j]);if(ids.length<2||s.board.length<5)return null;
 const mx=Math.max(0,...s.log.map(e=>e.st|0)),st=mx>=3?2:mx,eqs=funEq(ids.map(j=>s.hole[j]),s.board.slice(0,[0,3,4][st]));
 const main=r.pots.filter(p=>!p.solo)[0]||r.pots[0],eq={};ids.forEach((j,k)=>eq[j]=eqs[k]);
 return{st,eq,ids,win:new Set(main.win),split:main.win.length>1};}
const FUN_ST=['antes del flop','en el flop','en el turn'];
const fpick=a=>a[Math.random()*a.length|0];
const fpct=x=>Math.round(x*100)+' %';
const FUN_BB=[
 p=>`💔 <b>¡Bad beat!</b> Tenías un <b>${p}</b> de probabilidades de ganar. Tomaste la decisión correcta: a largo plazo, esta mano la ganas casi siempre.`,
 p=>`💔 <b>Mala suerte…</b> Con un <b>${p}</b> de probabilidades, ibas muy por delante. En el póker, una decisión no se juzga por una sola mano: esta era la correcta.`,
 p=>`💔 <b>Bad beat.</b> Incluso los mejores jugadores del mundo pierden con la mejor mano. Tenías un <b>${p}</b>: juega esta mano 100 veces y ganarás de sobra.`,
 p=>`💔 <b>¡Ay!</b> Un <b>${p}</b> de probabilidades y salió la carta que no debía. Respira: meter tus fichas con la mejor mano es exactamente lo que te hace ganar a largo plazo.`];
const FUN_AA=['Perder con una pareja de ases le pasa a todo el mundo: gana unas 8 de cada 10 veces contra otra mano, así que… pierde 2 de cada 10.','Los ases siguen siendo la mejor mano inicial. Esta noche han perdido; mañana te harán ganar.'];
const FUN_FLIP=[p=>`🪙 <b>Moneda al aire perdida.</b> Tenías un <b>${p}</b>: era casi un 50/50, nadie era realmente favorito.`,p=>`🪙 <b>Mano ajustada.</b> Con un <b>${p}</b>, el resultado dependía sobre todo de la mesa. No hay nada que lamentar.`];
const FUN_LUCK=[p=>`🍀 <b>¡Gracias, mesa!</b> Solo tenías un <b>${p}</b> de probabilidades. Esta vez ha salido bien… no cuentes demasiado con ello 😉`,p=>`🍀 <b>¡Golpe de suerte!</b> Solo un <b>${p}</b> al principio. Disfrútalo, pero a largo plazo este tipo de jugadas cuesta fichas.`,p=>`🍀 <b>¿La suerte del principiante?</b> Un <b>${p}</b> de probabilidades y, sin embargo… Tu rival sí jugó bien.`];
const FUN_HOLD=[p=>`💪 <b>La mejor mano ha aguantado.</b> Tenías un <b>${p}</b>: por eso se apuesta con las buenas manos.`,p=>`✅ <b>Bien jugado.</b> Favorito con un <b>${p}</b>, cobras: así es como se gana a largo plazo.`];
const FUN_CHEER={fold:['🧘 Retirarse suele ser la mejor jugada del póker: los buenos jugadores tiran la mayoría de sus manos.','🧘 La paciencia tiene premio: esperar una buena mano ya es jugar bien.','🧘 Más vale un buen fold que un mal call.'],
 streak:['🌧️ ¿Una racha de manos perdidas? Le pasa a todo el mundo. Mantén tu juego, la suerte cambia.','🌧️ Las rachas negativas forman parte del póker. Lo que importa es tomar buenas decisiones; lo demás llega solo.','☕ Pequeña mala racha: respira y no intentes recuperarlo todo en la próxima mano.'],
 coach:['🎯 ¡Mano perfecta según el coach, enhorabuena!','🎯 El coach ha validado todas tus decisiones en esta mano. ¡Sigue así!'],
 steal:['😎 Buena apuesta: todos se han retirado. En el póker también se gana sin enseñar las cartas.','😎 Bote ganado sin showdown: tu apuesta ha hecho el trabajo.'],
 win:['🎉 ¡Bonito bote!','🎉 ¡Y otro bote para ti!','🎉 ¡Bien jugado!']};
let funLast='';function funPickNew(a){let x,k=0;do{x=fpick(a);k++;}while(x===funLast&&k<5);funLast=x;return x;}
// --- message de fin de main pour le joueur (siège 0) + chance de la session ---
function funNote(T,s){const r=s.res;if(!r||!s.dealt.includes(0))return'';const key=(T.gid||'')+'|'+s.h;
 if(sess.lkG!==T.gid){sess.lkG=T.gid;sess.lk={bb:0,so:0,seen:{},streak:0,n:0};}const L=sess.lk;const first=!L.seen[key];L.seen[key]=1;
 if(first){const p0=r.pots.some(p=>p.win.includes(0));L.streak=p0?0:(s.folded[0]&&!s.log.some(e=>e.p===0&&e.a!=='f'&&e.a!=='k'))?L.streak:L.streak+1;L.n++;}
 let out='',luck=false;const lk=funLuck(s);
 if(lk&&lk.eq[0]!=null&&!lk.split){const e=lk.eq[0],won=lk.win.has(0),P=fpct(e);
  if(e>=0.7&&!won&&s.log.some(q=>q.st>=1&&q.a==='r')){if(first)L.bb++;luck=true;out=funPickNew(FUN_BB)(P)+` <span class="note">(${FUN_ST[lk.st]})</span>`;const h=s.hole[0];if(h&&(h[0]>>2)===12&&(h[1]>>2)===12)out+=' '+fpick(FUN_AA);}
  else if(e>0.4&&e<0.6&&!won){luck=true;out=funPickNew(FUN_FLIP)(P);}
  else if(e<=0.3&&won){if(first)L.so++;luck=true;out=funPickNew(FUN_LUCK)(P);}
  else if(e>=0.7&&won&&Math.random()<0.5)out=funPickNew(FUN_HOLD)(P);}
 if(!out&&first){const won=r.pots.some(p=>p.win.includes(0)),mine=sess.list.filter(x=>x.h===s.h);
  if(L.streak>=4&&L.streak%2===0)out=funPickNew(FUN_CHEER.streak);
  else if(mine.length>=2&&mine.every(x=>x.vd&&x.vd.lvl==='ok')&&Math.random()<0.6)out=funPickNew(FUN_CHEER.coach);
  else if(won&&!r.sd&&s.log.some(e=>e.p===0&&e.a==='r'&&e.st>=1)&&Math.random()<0.5)out=funPickNew(FUN_CHEER.steal);
  else if(!won&&s.folded[0]&&!mine.some(x=>x.vd&&x.vd.lvl!=='ok')&&s.h-(L.fh??-99)>=20&&Math.random()<0.1){L.fh=s.h;out=funPickNew(FUN_CHEER.fold);}}
 if(out){L.last=out;L.lastLuck=luck;}else if(!first&&L.lastKey===key){out=L.last||'';luck=!!L.lastLuck;}L.lastKey=key;
 const tally=luck&&(L.bb||L.so)?`<div class="lucky">Suerte de la partida: ${L.bb?`💔 ${L.bb} bad beat${L.bb>1?'s':''}`:''}${L.bb&&L.so?' · ':''}${L.so?`🍀 ${L.so} golpe${L.so>1?'s':''} de suerte`:''}</div>`:'';
 return out||tally?`<div class="funbox">${out?`<p>${out}</p>`:''}${tally}</div>`:'';}
// --- statistiques par joueur pour les trophées (calculées par le créateur de la table / en solo) ---
function funStats(T,s){const r=s.res;if(!r)return;let lk=null;try{lk=funLuck(s);}catch(e){}const main=r.pots.filter(p=>!p.solo)[0]||r.pots[0];
 for(const j of s.dealt){const x=T.seats[j];if(!x)continue;const st=x.st||(x.st={h:0,vp:0,w:0,big:0,bl:0,bb:0,so:0});st.h++;
  if(s.log.some(e=>e.p===j&&e.st===0&&(e.a==='c'||e.a==='r')))st.vp++;
  if(r.pots.some(p=>p.win.includes(j))){st.w++;if(main.win.includes(j))st.big=Math.max(st.big,r.T);}
  if(lk&&lk.eq[j]!=null&&!lk.split){if(lk.eq[j]>=0.7&&!lk.win.has(j))st.bb++;if(lk.eq[j]<=0.3&&lk.win.has(j))st.so++;}}
 if(!r.sd&&r.w!=null&&s.board.length>=3&&s.hole[r.w]&&s.log.some(e=>e.p===r.w&&e.a==='r'&&e.st>=1)){try{if((best5(s.hole[r.w].concat(s.board)).v>>20)===0){const st=T.seats[r.w].st;if(st)st.bl++;}}catch(e){}}}
function funAwardsHTML(T){const all=T.seats.concat(T.gone||[]).filter(x=>x.st&&x.st.h>0);if(!all.length)return'';const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const best=(f,min,lo)=>{let b=null,v=lo?1e9:-1e9;for(const x of all){const k=f(x);if(k==null)continue;if(lo?k<v:k>v){v=k;b=x;}}return b&&(lo?v<=min:v>=min)?[b,v]:null;};
 const rows=[];const add=(ic,t,w,why)=>{if(w)rows.push(`<div class="awr"><span class="awi">${ic}</span><span><b>${t}</b> · ${esc(w[0].name)}<small>${why(w[1])}</small></span></div>`);};
 let led=null;try{led=clLedger(T);}catch(e){}const shark=led&&led.filter(r=>r.net!=null&&r.net>0).sort((a,b)=>b.net-a.net)[0];
 if(shark)rows.push(`<div class="awr"><span class="awi">🦈</span><span><b>El Gran Ganador</b> · ${esc(shark.name)}<small>la mayor ganancia de la noche</small></span></div>`);
 add('💰','El bote más grande',best(x=>x.st.big,1),v=>`un bote de ${fmt(v)} fichas`);
 add('🍀','El Afortunado',best(x=>x.st.so,1),v=>`${v} mano${v>1?'s':''} ganada${v>1?'s':''} yendo por detrás`);
 add('💔','Rey del bad beat',best(x=>x.st.bb,1),v=>`${v} mano${v>1?'s':''} perdida${v>1?'s':''} siendo favorito`);
 add('🎭','El Faroleador',best(x=>x.st.bl,1),v=>`${v} bote${v>1?'s':''} ganado${v>1?'s':''} sin nada en la mano`);
 add('🧱','El Muro',best(x=>x.st.h>=8?x.st.vp/x.st.h:null,0.45),v=>`juega el ${Math.round(v*100)} % de las manos y nunca se retira`);
 add('🧘','La Roca',best(x=>x.st.h>=8?x.st.vp/x.st.h:null,0.2,true),v=>`solo juega el ${Math.round(v*100)} % de las manos: la paciencia personificada`);
 const big=sess.big&&sess.bigG===T.gid?sess.big:null;
 return(rows.length?`<div class="aw"><h3>🏆 Los trofeos de la noche${T.over?'':' <small>(provisoires)</small>'}</h3>${rows.join('')}</div>`:'')+
  (big?`<div class="aw"><h3>🎬 La mano de la noche</h3><p class="note">Mano ${big.h} · bote de ${fmt(big.pot)} fichas · ${esc(big.who)}</p><button class="big b-dark rv" data-rid="${big.rid}">Volver a ver esta mano</button></div>`:'');}
function funBig(T,s){if(!s.rid||!s.res)return;const r=s.res;if(sess.bigG!==T.gid){sess.bigG=T.gid;sess.big=null;}if(!sess.big||r.T>sess.big.pot){const w=(r.pots.filter(p=>!p.solo)[0]||r.pots[0]).win;sess.big={rid:s.rid,h:s.h,pot:r.T,who:w.map(j=>j===0?(T.club?T.seats[0].name:'Tú'):T.seats[j].name).join(' y ')};}}
// --- célébration ---
function funRain(big){if(document.querySelector('.rain'))return;const d=document.createElement('div');d.className='rain'+(big?' big':'');d.setAttribute('aria-hidden','true');
 const ic=big?['🏆','🪙','🎉','💰','🪙','✨']:['🪙','🪙','💰','✨'];let h='';for(let i=0;i<(big?40:22);i++)h+=`<i style="left:${Math.random()*100}%;animation-delay:${(Math.random()*0.9).toFixed(2)}s;animation-duration:${(1.6+Math.random()*1.2).toFixed(2)}s;font-size:${18+Math.random()*16|0}px">${fpick(ic)}</i>`;
 d.innerHTML=h+(big?'<b>¡VICTORIA!</b>':'');document.body.appendChild(d);try{SND.play('win');}catch(e){}setTimeout(()=>d.remove(),big?3600:2800);}
// --- réactions rapides (tables à plusieurs) ---
const MEMO=['😂','👏','😱','🔥','🤡','😎','🍀','💔','🙏','GG'];
function memoInit(){const el=$('memos');if(!el||el.childElementCount)return;el.innerHTML=MEMO.map((e,i)=>`<button type="button" data-m="${i}" aria-label="Reacción ${e}">${e}</button>`).join('');
 el.onclick=e=>{const b=e.target.closest('button');if(!b||!MT)return;const i=+b.dataset.m;if(b.dataset.cool)return;b.dataset.cool=1;setTimeout(()=>delete b.dataset.cool,1200);memoShow(0,i);
  if(CL&&MT.club)CL.r.emit('c',{cid:clCid,nick:me.nick||'Jugador',e:i}).catch(()=>{});else if(solo)memoBot(i);};}
function memoShow(j,i){if(!(i>=0&&i<MEMO.length))return;const ms=document.querySelector(`#mseats .ms[data-j="${j}"] .pod`)||document.querySelector(`#mseats .ms[data-j="${j}"]`);if(!ms)return;
 const R=ms.getBoundingClientRect(),b=document.createElement('span');b.className='rx';b.textContent=MEMO[i];b.style.left=(R.left+R.width/2)+'px';b.style.top=(R.top)+'px';document.body.appendChild(b);setTimeout(()=>b.remove(),2600);}
function memoIn(d){const T=MT;if(!T||!T.club)return;let j=T.seats.findIndex(x=>x.rem===d.cid);if(j<0&&!T.club.host)j=T.seats.findIndex((x,k)=>k>0&&x.rem===null&&!x.bot);if(j>=0)memoShow(j,+d.e);}
// les robots réagissent aussi (en solo)
function memoBot(i){const T=MT;if(!T||T.club)return;const bots=T.seats.map((x,j)=>j).filter(j=>j>0&&T.seats[j].bot&&!T.seats[j].out);if(!bots.length||Math.random()<0.4)return;
 const ans={0:[0,9],1:[9,5],2:[0,2],3:[3,5],4:[0,4],5:[5,3],6:[6,0],7:[1,8],8:[8,9],9:[9,1]}[i]||[9];setTimeout(()=>{if(MT===T)memoShow(fpick(bots),fpick(ans));},700+Math.random()*900);}
function memoAfterHand(T,s){if(T.club||!s.res)return;const r=s.res;if(r.T<20*s.bb||Math.random()<0.55)return;const main=(r.pots.filter(p=>!p.solo)[0]||r.pots[0]).win;
 const losers=s.dealt.filter(j=>j>0&&T.seats[j].bot&&!main.includes(j)&&s.contrib[j]>2*s.bb),winners=main.filter(j=>j>0&&T.seats[j].bot);
 setTimeout(()=>{if(MT!==T)return;if(winners.length&&Math.random()<0.5)memoShow(fpick(winners),fpick([5,3,9]));else if(losers.length)memoShow(fpick(losers),fpick([2,7,4,0]));else if(main.includes(0))memoShow(fpick(s.dealt.filter(j=>j>0)),fpick([1,9]));},900);}
// --- le conseil du jour ---
const TIPS=['Juega menos manos, pero juégalas con fuerza: es el secreto n.º 1 de los ganadores.','Cuanto más cerca estás del botón (último en hablar), más manos puedes jugar.','Una pareja de ases gana alrededor del 85 % de las veces contra una mano aleatoria… y aun así a veces pierde. Es normal.','Las cuotas del bote: si pagas 10 para ganar 30, necesitas al menos un 25 % de probabilidades de ganar.','Cuenta tus outs: con un proyecto de color en el flop, ligas aproximadamente 1 de cada 3 veces antes del river.','La regla del 4 y el 2: en el flop, outs × 4 = tus probabilidades en %; en el turn, outs × 2.','Un buen farol cuenta una historia creíble: apuesta como si de verdad tuvieras la mano.','No le tires faroles a un jugador que lo paga todo: contra él, apuesta fuerte con tus buenas manos.','Retirarse no es perder: es ahorrar fichas para un momento mejor.','En un torneo, cuando te quedan menos de 10 ciegas grandes, es all-in o retirarse.','El tilt (jugar enfadado) cuesta más que cualquier bad beat. ¡Tómate un descanso!','Las cartas suited (del mismo palo) solo valen alrededor de un 2 o 3 % más que las demás.','¿Pareja pequeña en mano? Se convierte en trío en el flop aproximadamente 1 de cada 8 veces.','Observa a tus rivales: el que siempre apuesta fuerte suele ir de farol.','En el póker, una decisión se juzga a largo plazo, nunca por una sola mano.','Apostar por valor: cuando tienes la mejor mano, haz que te paguen las manos más débiles.','AK es una mano muy buena… que todavía no ha ligado nada mientras no caiga el flop.','El botón «D» rota en cada mano: la posición cambia, y tu estrategia también.','Una subida antes del flop muestra fuerza: sin una buena mano, a menudo es mejor retirarse.','Doyle Brunson ganó dos veces el campeonato del mundo con 10-2… pero no lo intentes en casa 😉','La palabra «flop» viene del ruido que hacen las tres cartas al caer juntas sobre el tapete.','Mesa con tres cartas del mismo palo: cuidado con los colores de los rivales.','Un trío con una pareja en mano (set) está mucho más escondido que un trío con una pareja en la mesa.','Cuando dudes entre pagar y subir… la subida mete más presión.','En cash game, recompra cuando quieras: no hay ninguna vergüenza en volver a poner fichas.','Los mejores jugadores también pierden sesiones enteras. Lo que importa es la tendencia a lo largo de los meses.','Haz los quiz «Cuotas del bote» y «Outs»: 10 minutos al día bastan para mejorar rápido.','El «check-raise»: dejas que el rival apueste y luego subes. Un arma muy potente con una mano fuerte.','Mano ganadora = la mejor combinación de 5 cartas entre tus 2 cartas y las 5 de la mesa.','Escalera: A-2-3-4-5 cuenta, pero Q-K-A-2-3 no (no se puede dar la vuelta).'];
function funTip(k){const el=$('tip');if(!el)return;const d=new Date(),i=k!=null?k:(d.getFullYear()*372+d.getMonth()*31+d.getDate())%TIPS.length;el.dataset.i=i;
 el.innerHTML=`<span class="tpi">💡</span><span class="tpx"><b>El consejo del día</b><span></span></span><button type="button" class="tpn" aria-label="Otro consejo">›</button>`;el.querySelector('.tpx span').textContent=TIPS[i];
 el.querySelector('.tpn').onclick=()=>funTip((+el.dataset.i+1)%TIPS.length);}

// ================= accueil façon grande salle de poker : barre du haut, carte joueur, rubriques en sections =================
function homeCard(){const el=$('hcard');if(!el)return;let b;try{b=bkLoad();}catch(e){return;}const xp=(()=>{try{return progLoad().xp||0;}catch(e){return 0;}})(),lv=(()=>{try{return lvlOf(xp);}catch(e){return null;}})();
 const ref=bkCanRefill(b);const nick=String(me.nick||L3('Joueur','Player','Jugador')).slice(0,16);
 el.innerHTML=`<button type="button" class="hc-me" id="hc-me" aria-label="${L3('Mon profil','My profile','Mi perfil')}"><span class="cav">${FACES.svg(avOk(me.av)?me.av:'a0')}</span><span class="hc-id"><b></b><small>${lv?L3('Niveau','Level','Nivel')+' '+lv.n+(typeof lvlTitle==='function'?' · '+lvlTitle(lv.n):''):''}</small></span></button>
 <div class="hc-bk"><small>${L3('Bankroll','Bankroll','Bankroll')}</small><b>${eurF(b.bal)}</b>${ref?`<button type="button" class="hc-ref" id="hc-ref">🎁 +${eurF(BK_REF)}</button>`:''}</div>
 ${lv?`<button type="button" class="hc-xp" id="hc-xp" aria-label="${L3('Ma progression','My progress','Mi progreso')}"><span class="hx-t"><b>⭐ ${fmtN(xp)} XP</b><small>${L3(`encore ${fmtN(lv.need-lv.cur)} XP pour le niveau ${lv.n+1}`,`${fmtN(lv.need-lv.cur)} XP to level ${lv.n+1}`,`faltan ${fmtN(lv.need-lv.cur)} XP para el nivel ${lv.n+1}`)}</small></span><span class="hx-bar"><i style="width:${Math.max(3,Math.round(100*lv.cur/lv.need))}%"></i></span><small class="hx-how">${L3('Gagnez des XP en jouant, avec le coach et les quiz','Earn XP by playing, with the coach and the quizzes','Gana XP jugando, con el coach y los quiz')}</small></button>`:''}`;
 el.querySelector('.hc-id b').textContent=nick;
 $('hc-me').onclick=()=>showView('ch-reg');{const x=$('hc-xp');if(x)x.onclick=()=>showView('ch-prog');}
 const r=$('hc-ref');if(r)r.onclick=()=>{bkRefill();homeCard();try{bkUI();}catch(e){}bkToast(L3(`🎁 +${eurF(BK_REF)} sur votre bankroll`,`🎁 +${eurF(BK_REF)} to your bankroll`,`🎁 +${eurF(BK_REF)} a tu bankroll`));};
 const p=$('tb-bk');if(p)p.textContent=eurF(b.bal);try{missUI();}catch(e){}try{resumeUI();}catch(e){}}
function homeLayout(){const lob=$('lobby'),nav=lob&&lob.querySelector('nav.hub');if(!nav||$('home'))return;
 // barre du haut : logo, bankroll, langue, profil
 const tb=document.createElement('div');tb.className='tbar';tb.id='tbar';
 tb.innerHTML=`<div class="tb-l"><span class="tb-logo" aria-hidden="true"></span><b>RAW<span class="r3">3</span>BET</b></div><div class="tb-r"><button type="button" class="tb-pill" id="tb-bkb" aria-label="${L3('Ma bankroll','My bankroll','Mi bankroll')}">💰 <b id="tb-bk"></b></button><button type="button" class="tb-pill tb-lg" id="tb-lg" aria-haspopup="true" aria-expanded="false">${L3('🇫🇷 FR','🇬🇧 EN','🇪🇸 ES')}</button></div><div class="tb-menu" id="tb-menu" hidden></div>`;
 const hero=lob.querySelector('.hero');lob.insertBefore(tb,hero||nav);
 const card=document.createElement('div');card.className='hcard';card.id='hcard';lob.insertBefore(card,hero||nav);
 for(const s of[hero,lob.querySelector('p.sub')])if(s)s.classList.add('h-old');
 $('tb-bkb').onclick=()=>{showView('ch-open');try{saleUI();}catch(e){}};
 const moveLang=()=>{const lp=document.querySelector('.langp');if(!lp){setTimeout(moveLang,300);return;}$('tb-menu').appendChild(lp);};moveLang();
 $('tb-lg').onclick=e=>{e.stopPropagation();const m=$('tb-menu');m.hidden=!m.hidden;$('tb-lg').setAttribute('aria-expanded',String(!m.hidden));};
 document.addEventListener('click',e=>{const m=$('tb-menu');if(m&&!m.hidden&&!e.target.closest('#tb-menu'))m.hidden=true;});
 const sb=$('sabar');if(sb)sb.classList.add('h-old');
 // rubriques regroupées
 const q=s=>nav.querySelector(s),home=document.createElement('div');home.id='home';
 const sec=(id,title,items,cls)=>{const L=items.map(q).filter(Boolean);if(!L.length)return;const s=document.createElement('section');s.className='hsec '+(cls||'');s.id=id;s.innerHTML=`<h2 class="hs-h">${title}</h2><div class="hs-g"></div>`;const g=s.querySelector('.hs-g');L.forEach(x=>g.appendChild(x));home.appendChild(s);};
 const short=(sel,a,b2,c)=>{const x=q(sel);if(x){const sm=x.querySelector('small');if(sm&&!sm.id)sm.textContent=L3(a,b2,c);}};
 short('.h-open','Sit & Go et cash game en ligne','Online Sit & Go and cash games','Sit & Go y cash game en línea');
 short('.h-mtt','Plusieurs tables, jusqu\'à 60 joueurs','Several tables, up to 60 players','Varias mesas, hasta 60 jugadores');
 short('.h-amis','Table privée ou ouverte, 2 à 10','Private or open table, 2 to 10','Mesa privada o abierta, de 2 a 10');
 {const x=q('.h-solo');if(x){const b=x.querySelector('b'),sm=x.querySelector('small');if(b)b.textContent=L3('Entraînement contre l\'IA','Training vs AI','Entrenamiento contra la IA');if(sm){sm.textContent=L3('Jouez pour vous amuser… et progressez : un coach vous conseille pendant la partie, puis note chaque décision.','Play for fun… and improve: a coach advises you during the game, then grades every decision.','Juega por diversión… y progresa: un coach te aconseja durante la partida y luego puntúa cada decisión.');}
  const ch=document.createElement('span');ch.className='h-chips';ch.innerHTML=[['🤖',L3('IA du débutant au champion','AI from beginner to champion','IA de principiante a campeón')],['🧑‍🏫',L3('Coach en direct','Live coach','Coach en directo')],['📝',L3('Note sur 20','Grade out of 20','Nota sobre 20')],['📈',L3('Progression','Progress','Progreso')]].map(([i,s])=>`<i>${i} ${s}</i>`).join('');(sm||b).after(ch);}}
 short('.h-prog','Niveau, badges, statistiques','Level, badges, stats','Nivel, insignias, estadísticas');
 short('.h-quiz','10 questions par thème','10 questions per topic','10 preguntas por tema');
 short('.h-rules','Débuter en 5 minutes','Start in 5 minutes','Empieza en 5 minutos');
 short('.h-calc','Chances, outs, cote du pot','Odds, outs, pot odds','Probabilidades, outs, pot odds');
 short('.h-board','Les 100 meilleurs','The top 100','Los 100 mejores');
 short('.h-share','WhatsApp, SMS, e-mail','WhatsApp, SMS, email','WhatsApp, SMS, e-mail');
 short('.h-tv','La table sur la télé','The table on the TV','La mesa en la tele');
 short('.h-inst','Raccourci sur l\'écran d\'accueil','Home screen shortcut','Acceso en la pantalla de inicio');
 sec('hs-play','🎰 '+L3('Jouer','Play','Jugar'),['.h-solo','.h-open','.h-mtt','.h-amis'],'hs-big');
 sec('hs-learn','🎓 '+L3('Apprendre et progresser','Learn and improve','Aprender y progresar'),['.h-prog','.h-quiz','.h-rules','.h-calc']);
 sec('hs-club','👥 '+L3('Communauté','Community','Comunidad'),['.h-board','.h-share','.h-tv','.h-inst']);
 const bk=q('.h-bank');if(bk)bk.classList.add('h-old');
 const lk=q('.hubl');if(lk)home.appendChild(lk);
 nav.parentNode.insertBefore(home,nav);nav.classList.add('h-old');homeCard();}
function homeOpen(){const x=document.querySelector('.h-open');if(!x||x.classList.contains('ho'))return;const n=$('open-n');x.classList.add('ho');
 let nt=0;try{nt=SALE.length;}catch(e){}
 x.innerHTML=`<span class="ho-art" aria-hidden="true"><span class="ho-felt"><i class="ho-c c1">A<small>♠</small></i><i class="ho-c c2">K<small>♥</small></i><i class="ho-chip"></i><i class="ho-chip k2"></i></span></span>
 <span class="ho-live"><i></i>${L3('EN LIGNE','ONLINE','EN LÍNEA')}</span>
 <span class="ho-tx"><b>${L3('Tables ouvertes','Open tables','Mesas abiertas')}</b><small>${L3('Affrontez de vrais joueurs, à toute heure','Play against real players, any time','Juega contra jugadores reales, a cualquier hora')}</small></span>
 <span class="ho-tags"><i>⚡ Sit &amp; Go</i><i>💵 Cash game</i><i>🤖 ${L3('Robots','Bots','Bots')}</i>${nt?`<i>🃏 ${nt} tables</i>`:''}</span>
 <span class="ho-cta">▶ ${L3('Jouer en ligne','Play online','Jugar en línea')}</span>`;
 if(n){n.classList.add('ho-n');x.querySelector('.ho-tx b').appendChild(n);}}
setTimeout(homeLayout,80);setTimeout(()=>{try{homeOpen();}catch(e){console.error(e)}},160);
// ================= page profil façon grande salle : en-tête joueur, statistiques, bankroll, écussons, dernières parties =================
function profHead(){const reg=$('ch-reg');if(!reg)return;let h=$('prof-head');
 if(!h){h=document.createElement('div');h.id='prof-head';const h2=reg.querySelector('h2');reg.insertBefore(h,h2?h2.nextSibling:reg.firstChild);if(h2)h2.classList.add('pf-h2');profSections();}
 let p,b;try{p=progLoad();}catch(e){p=progEmpty();}try{b=bkLoad();}catch(e){b={bal:0,peak:0,n:0};}
 const L=lvlOf(p.xp||0),pct=Math.min(100,Math.round(100*L.cur/L.need)),nick=String(me.nick||L3('Joueur','Player','Jugador')).slice(0,16);
 const gs=(p.grades||[]),S=gs.filter(g=>g.gs!=null).slice(-5),solo=S.length?S.reduce((a,x)=>a+x.gs,0)/S.length:null,avg=gs.length?gs.slice(-5).reduce((a,x)=>a+x.g,0)/Math.min(5,gs.length):null;
 const acc=p.tot&&p.tot.dec?Math.round(100*(p.tot.ok+0.5*p.tot.mid)/p.tot.dec):null;
 const won=BADGES.filter(x=>p.badges&&p.badges[x.id]);let reps=[];try{reps=repsLoad().slice(0,3);}catch(e){}
 const tile=(v,t,c)=>`<div class="pf-t${c?' '+c:''}"><b>${v}</b><span>${t}</span></div>`;
 h.innerHTML=`<div class="pf-card"><div class="pf-top"><span class="pf-av">${FACES.svg(avOk(me.av)?me.av:'a0')}<i>${L.n}</i></span><div class="pf-id"><b class="pf-nk"></b><span class="pf-lv">${L3('Niveau','Level','Nivel')} ${L.n} · ${lvlTitle(L.n)}</span><span class="pf-bar"><i style="width:${pct}%"></i></span><small class="pf-since">📅 ${L3('Membre depuis','Member since','Miembro desde')} ${sinceTxt()}</small><small>⭐ ${fmtN(p.xp||0)} XP · ${L3(`encore ${fmtN(L.need-L.cur)} XP pour le niveau ${L.n+1}`,`${fmtN(L.need-L.cur)} XP to level ${L.n+1}`,`faltan ${fmtN(L.need-L.cur)} XP para el nivel ${L.n+1}`)}</small></div></div>
 <div class="pf-acts"><button type="button" class="chip" id="pf-edit">✏️ ${L3('Modifier','Edit','Editar')}</button><button type="button" class="chip" id="pf-prog">📈 ${L3('Ma progression','My progress','Mi progreso')}</button></div></div>
 <h3 class="pf-sh">📊 ${L3('Statistiques','Statistics','Estadísticas')}</h3>
 <div class="pf-grid">${tile(fmtN(p.games||0),L3('parties jouées','games played','partidas jugadas'))}${tile(fmtN(p.wins||0),L3('victoires','wins','victorias'))}${tile(fmtN(p.itm||0),L3('places payées','in the money','en premios'))}${tile(acc==null?'—':acc+' %',L3('bonnes décisions','good decisions','buenas decisiones'))}${tile(avg==null?'—':fmt20(avg),L3('note moyenne','average grade','nota media'))}${tile(solo==null?'—':fmt20(solo),L3('note sans Conseil','grade without hints','nota sin Consejo'),'gold')}</div>
 <h3 class="pf-sh">💰 ${L3('Bankroll','Bankroll','Bankroll')} <small>${L3('euros fictifs','play-money euros','euros ficticios')}</small></h3>
 <button type="button" class="pf-bk" id="pf-bk"><span><small>${L3('Solde','Balance','Saldo')}</small><b>${eurF(b.bal)}</b></span><span><small>${L3('Record','Peak','Récord')}</small><b>${eurF(Math.max(b.peak||0,b.bal))}</b></span><span><small>${L3('Sessions','Sessions','Sesiones')}</small><b>${fmtN(b.n||0)}</b></span><i>›</i></button>
 <h3 class="pf-sh">🏅 ${L3('Écussons','Badges','Insignias')} <small>${won.length}/${BADGES.length}</small></h3>
 <button type="button" class="pf-bdg" id="pf-bdg">${won.length?won.slice(-6).map(x=>`<span title="${x.t}">${badgeSvg(x,true).split('bg'+x.id+'1').join('pfbg'+x.id)}</span>`).join(''):`<em>${L3('Aucun écusson pour l\'instant : terminez une partie d\'entraînement pour gagner le premier.','No badges yet: finish a training game to earn your first.','Aún no hay insignias: termina una partida de entrenamiento para ganar la primera.')}</em>`}<i>›</i></button>
 ${reps.length?`<h3 class="pf-sh">🕘 ${L3('Dernières parties','Recent games','Últimas partidas')}</h3><div class="pf-reps">${reps.map((e,i)=>{const g=e.R&&e.R.A?e.R.A.grade:null,c=e.ctx||{},col=g==null?'#6b737c':g>=15?'#5fcf8a':g>=11?'#f0c45c':'#e56a5a';const t=c.club?(c.sale?L3('Partie en ligne','Online game','Partida en línea'):L3('Partie entre amis','Game with friends','Partida con amigos')):(FMTN[c.fmt]||L3('Partie','Game','Partida'))+(c.mode==='c'?' · cash':'');return`<button type="button" class="pf-rep" data-rep="${i}"><b style="color:${col}">${g==null?'—':fmt20(g)}</b><span>${t}<small>${new Date(e.at).toLocaleDateString(document.documentElement.lang||'fr',{day:'numeric',month:'short'})} · ${c.hands||0} ${L3('mains','hands','manos')}</small></span><i>›</i></button>`;}).join('')}</div>`:''}
 <h3 class="pf-sh">🃏 ${L3('Historique des mains','Hand history','Historial de manos')} <small>${L3('touchez une main pour la revoir avec le coach','tap a hand to replay it with the coach','toca una mano para repetirla con el coach')}</small></h3><div class="pf-hands">${handsListHTML()}</div>`;
 try{bindHands(h);}catch(e){}
 h.querySelector('.pf-nk').textContent=nick;
 $('pf-edit').onclick=()=>{const s=$('pf-s-id');if(s)s.scrollIntoView({behavior:'smooth',block:'start'});setTimeout(()=>{try{$('nick').focus({preventScroll:true});}catch(e){}},400);};
 $('pf-prog').onclick=$('pf-bdg').onclick=()=>showView('ch-prog');
 $('pf-bk').onclick=()=>{showView('ch-open');try{saleUI();}catch(e){}};
 h.querySelectorAll('[data-rep]').forEach(x=>x.onclick=()=>{try{repsOpen(+x.dataset.rep);}catch(e){}});}
function profSections(){const reg=$('ch-reg'),col=reg&&reg.querySelector('.settings>div');if(!col||$('pf-s-id'))return;
 const items=[...col.children];const pick=f=>items.filter(f);
 const id=pick(x=>x.id==='pf-up'||x.querySelector('#nick,#avs,#o-showlv')),look=items.filter(x=>!id.includes(x));
 const mk=(sid,title,list)=>{const s=document.createElement('section');s.className='pf-sec';s.id=sid;s.innerHTML=`<h3 class="pf-sh">${title}</h3>`;list.forEach(x=>s.appendChild(x));col.appendChild(s);};
 mk('pf-s-id','🪪 '+L3('Identité','Identity','Identidad'),id);mk('pf-s-look','🎨 '+L3('Table et cartes','Table and cards','Mesa y cartas'),look);}

// ================= idées des testeurs et des audits : pseudo, grille des mains, défi expert, missions, membre depuis =================
// ---- pseudo demandé dans l'appli (plus de fenêtre du navigateur) ----
function nickAsk(opt){opt=opt||{};if($('nickm'))return;const d=document.createElement('div');d.id='nickm';d.className='nickm';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
 d.innerHTML=`<div><span class="nk-ic" aria-hidden="true">👋</span><h3>${L3('Choisissez votre pseudo','Choose your nickname','Elige tu apodo')}</h3><p>${L3('C\'est le nom que les autres joueurs verront à table. Vous pourrez le changer dans Mon profil.','This is the name other players will see at the table. You can change it in My profile.','Es el nombre que verán los demás jugadores en la mesa. Podrás cambiarlo en Mi perfil.')}</p>
 <input id="nickm-i" maxlength="16" autocomplete="nickname" aria-label="${L3('Pseudo','Nickname','Apodo')}" placeholder="${L3('Ex. Nico','e.g. Nico','Ej. Nico')}"><small id="nickm-e" aria-live="polite"></small>
 <button type="button" class="big b-gold" id="nickm-ok">✓ ${L3('C\'est parti !','Let\'s go!','¡Vamos!')}</button>${opt.skip?`<button type="button" class="nickm-s" id="nickm-s">${L3('Plus tard','Later','Más tarde')}</button>`:''}</div>`;
 document.body.appendChild(d);const i=$('nickm-i');i.value=opt.cur||'';setTimeout(()=>{try{i.focus();}catch(e){}},60);
 const ok=()=>{const n=i.value.replace(/\s+/g,' ').trim().slice(0,16);if(n.length<2){$('nickm-e').textContent=L3('Au moins 2 caractères.','At least 2 characters.','Al menos 2 caracteres.');i.focus();return;}
  me.nick=n;me.nickSet=1;try{$('nick').value=n;}catch(e){}saveMe();d.remove();try{homeCard();}catch(e){}try{if($('prof-head'))profHead();}catch(e){}};
 $('nickm-ok').onclick=ok;i.onkeydown=e=>{if(e.key==='Enter')ok();};if($('nickm-s'))$('nickm-s').onclick=()=>{me.nickSkip=Date.now();saveMe();d.remove();};}
const nickTemp=()=>!me.nick||/^(Joueur|Player|Jugador) \d+$/.test(me.nick);
function nickWelcome(){if(!nickTemp()||me.nickSet||me.nickSkip)return;if(document.querySelector('.sanews')||location.hash.length>2){setTimeout(nickWelcome,1500);return;}nickAsk({skip:1,cur:''});}
setTimeout(()=>{try{nickWelcome();}catch(e){}},1800);

// ---- membre depuis ----
function memberSince(){let t=Date.now();const lo=x=>{x=+x;if(x>1.5e12&&x<t)t=x;};
 try{lo(localStorage.getItem('hu-first'));}catch(e){}
 try{const p=progLoad();Object.values(p.badges||{}).forEach(lo);(p.grades||[]).forEach(g=>lo(g.t));Object.values(p.exo||{}).forEach(e=>lo(e.at));}catch(e){}
 try{JSON.parse(localStorage.getItem('hu-reps')||'[]').forEach(r=>lo(r.at));}catch(e){}
 try{handsLoad().forEach(h=>lo(h.t));}catch(e){}return t;}
const sinceTxt=()=>new Date(memberSince()).toLocaleDateString(document.documentElement.lang||'fr',{month:'long',year:'numeric'});

// ---- grille des mains à jouer selon la position (mêmes chiffres que le coach) ----
const GRID_POS=[['UTG',5],['MP',4],['CO',3],['BTN',2],['SB',1],['HU',0]];
const gridPct=k=>k===0?openPct(1,true):openPct(k);
const GRID_NAME=k=>({5:L3('UTG · premier à parler','UTG · first to act','UTG · primero en hablar'),4:L3('MP · milieu de table','MP · middle position','MP · posición media'),3:L3('CO · cutoff, juste avant le bouton','CO · cutoff, just before the button','CO · cutoff, justo antes del botón'),2:L3('BTN · bouton, dernier à parler','BTN · button, last to act','BTN · botón, último en hablar'),1:L3('SB · petite blinde','SB · small blind','SB · ciega pequeña'),0:L3('Tête-à-tête (vous êtes au bouton)','Heads-up (you are on the button)','Cara a cara (estás en el botón)')})[k];
function gridOpen(pos,fromMenu){let el=$('exo');if(!el){el=document.createElement('div');el.id='exo';el.setAttribute('role','dialog');document.body.appendChild(el);}el.classList.add('on');
 pos=pos||'BTN';const k=GRID_POS.find(x=>x[0]===pos)[1],pct=gridPct(k),R='AKQJT98765432';let cells='',combos=0;
 for(let i=0;i<13;i++)for(let j=0;j<13;j++){const c=i*13+j,p=RANKPCT[c],on=p<=pct,lab=i===j?R[i]+R[i]:i<j?R[i]+R[j]+'s':R[j]+R[i]+'o';if(on)combos+=i===j?6:i<j?4:12;
  cells+=`<button type="button" class="hg-c ${i===j?'pr':i<j?'su':'of'}${on?' on':''}" data-p="${p}" data-l="${lab}" aria-label="${lab} ${on?'✓':'✗'}">${lab}</button>`;}
 el.innerHTML=`<div class="rp-card exc hg"><div class="rpl-h"><div><small>${L3('Le repère du coach','The coach\'s guide','La guía del coach')}</small><h2>🗺️ ${L3('Mains à jouer','Hands to play','Manos para jugar')}</h2></div><button class="x" id="hg-x" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div>
 <p class="note">${L3('Choisissez votre place. En couleur : les mains à <b>relancer</b> quand personne n\'a relancé avant vous. En gris : on jette.','Choose your seat. In color: the hands to <b>raise</b> when nobody has raised before you. In gray: fold.','Elige tu posición. En color: las manos para <b>subir</b> cuando nadie ha subido antes que tú. En gris: se tiran.')}</p>
 <div class="hg-pos">${GRID_POS.map(([p,kk])=>`<button type="button" class="chip" data-hp="${p}" aria-pressed="${p===pos}">${p==='HU'?L3('Tête-à-tête','Heads-up','Cara a cara'):p}</button>`).join('')}</div>
 <div class="hg-sum"><b>${GRID_NAME(k)}</b><span>${L3('Top','Top','Top')} <em>${pct} %</em> · ${Math.round(100*combos/1326)} % ${L3('des mains','of hands','de las manos')}</span></div>
 <div class="hg-g" role="grid">${cells}</div>
 <div class="hg-leg"><span><i class="pr"></i>${L3('Paires','Pairs','Parejas')}</span><span><i class="su"></i>${L3('Assorties (s)','Suited (s)','Del mismo palo (s)')}</span><span><i class="of"></i>${L3('Dépareillées (o)','Offsuit (o)','De distinto palo (o)')}</span><span>T = 10</span></div>
 <p class="hg-info" id="hg-i" aria-live="polite">${L3('Touchez une case pour voir sa force.','Tap a cell to see its strength.','Toca una casilla para ver su fuerza.')}</p>
 <p class="note">${L3('Ce sont les chiffres du coach, pour une table de 6. À 10 joueurs, soyez encore plus sélectif aux premières places. Plus vous êtes près du bouton, plus vous pouvez jouer de mains : moins de joueurs parlent après vous.','These are the coach\'s numbers, for a 6-player table. With 10 players, be even tighter in early seats. The closer you are to the button, the more hands you can play: fewer players act after you.','Son las cifras del coach, para una mesa de 6. Con 10 jugadores, sé aún más selectivo en las primeras posiciones. Cuanto más cerca del botón, más manos puedes jugar: hablan menos jugadores después de ti.')}</p></div>`;
 $('hg-x').onclick=()=>{if(fromMenu)exoMenu();else el.classList.remove('on');};
 el.querySelectorAll('[data-hp]').forEach(b=>b.onclick=()=>gridOpen(b.dataset.hp,fromMenu));
 el.querySelectorAll('.hg-c').forEach(b=>b.onclick=()=>{const p=+b.dataset.p,on=b.classList.contains('on');$('hg-i').innerHTML=`<b>${b.dataset.l}</b> : ${L3('top','top','top')} ${f1(p)} % → ${on?`<span class="ok">${L3('à relancer','raise','subir')}</span>`:`<span class="ko">${L3('à jeter','fold','tirar')}</span>`} ${L3('depuis cette place','from this seat','desde esta posición')}`;});el.scrollTop=0;}
// lien depuis la page des règles
setTimeout(()=>{try{const r=$('ch-rules');if(r&&!$('rules-grid')){const b=document.createElement('button');b.type='button';b.id='rules-grid';b.className='big b-dark hg-open';b.innerHTML=`🗺️ ${L3('Voir la grille des mains à jouer selon la position','See the grid of hands to play by position','Ver la tabla de manos para jugar según la posición')}`;b.onclick=()=>gridOpen('BTN');const go=$('rules-go');if(go&&go.parentElement)go.parentElement.insertBefore(b,go);else r.appendChild(b);}}catch(e){}},400);

// ---- missions du jour ----
const MISS_POOL=[
 {id:'g1',ic:'🎮',xp:30,t:()=>L3('Jouer une partie d\'entraînement','Play a training game','Juega una partida de entrenamiento'),n:1,v:(b,c)=>c.games-b.games},
 {id:'g2',ic:'🎮',xp:50,t:()=>L3('Jouer 2 parties d\'entraînement','Play 2 training games','Juega 2 partidas de entrenamiento'),n:2,v:(b,c)=>c.games-b.games},
 {id:'q1',ic:'🧠',xp:30,t:()=>L3('Terminer une série de quiz','Finish a quiz series','Termina una serie de quiz'),n:1,v:(b,c)=>c.exo-b.exo},
 {id:'h20',ic:'🃏',xp:40,t:()=>L3('Jouer 20 mains contre l\'IA','Play 20 hands vs the AI','Juega 20 manos contra la IA'),n:20,v:(b,c)=>c.hands},
 {id:'d15',ic:'✅',xp:40,t:()=>L3('Prendre 15 bonnes décisions','Make 15 good decisions','Toma 15 buenas decisiones'),n:15,v:(b,c)=>c.ok-b.ok},
 {id:'n14',ic:'📝',xp:50,t:()=>L3('Obtenir 14/20 ou plus sur une partie','Score 14/20 or more in a game','Saca 14/20 o más en una partida'),n:1,v:(b,c)=>c.g14},
 {id:'b1',ic:'💰',xp:40,t:()=>L3('Jouer une session avec votre bankroll','Play a session with your bankroll','Juega una sesión con tu bankroll'),n:1,v:(b,c)=>c.bank-b.bank}];
const MISS_BONUS=50;
const dayKey=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
function missNow(){const p=progLoad(),d0=new Date();d0.setHours(0,0,0,0);const t0=d0.getTime();let hands=0,bank=0;
 try{hands=handsLoad().filter(h=>h.t>=t0).length;}catch(e){}try{bank=bkLoad().n||0;}catch(e){}
 return{games:p.games||0,exo:Object.values(p.exo||{}).reduce((a,e)=>a+(e.runs||0),0),ok:(p.tot&&p.tot.ok)||0,hands,bank,g14:(p.grades||[]).filter(g=>g.t>=t0&&g.g>=14).length};}
function missLoad(){let m=null;try{m=JSON.parse(localStorage.getItem('hu-miss'));}catch(e){}const k=dayKey();
 if(!m||m.day!==k){let h=0;for(const ch of k)h=(h*31+ch.charCodeAt(0))>>>0;const pool=MISS_POOL.slice(),ids=[];while(ids.length<3){const i=h%pool.length;ids.push(pool.splice(i,1)[0].id);h=Math.floor(h/7)+13;}
  m={day:k,ids,base:missNow(),got:[],bonus:0};missSave(m);}return m;}
function missSave(m){try{localStorage.setItem('hu-miss',JSON.stringify(m));}catch(e){}}
function missUI(){const home=$('home');if(!home)return;let el=$('miss');if(!el){el=document.createElement('section');el.id='miss';el.className='miss';home.parentElement.insertBefore(el,home);}
 const m=missLoad(),c=missNow(),L=m.ids.map(id=>{const M=MISS_POOL.find(x=>x.id===id);const v=Math.max(0,Math.min(M.n,M.v(m.base,c)));return{M,v,done:v>=M.n,got:m.got.includes(id)};});
 const all=L.every(x=>x.got);
 el.innerHTML=`<div class="miss-h"><h2>🎯 ${L3('Missions du jour','Today\'s missions','Misiones del día')}</h2><small>${L.filter(x=>x.done).length}/3 · ${L3('nouvelles missions demain','new missions tomorrow','nuevas misiones mañana')}</small></div>
 ${L.map(x=>`<div class="miss-r${x.got?' got':x.done?' done':' todo'}" data-mr="${x.got||x.done?'':x.M.id}"><span class="miss-i">${x.got?'✅':x.M.ic}</span><span class="miss-t"><b>${x.M.t()}</b><span class="miss-b"><i style="width:${Math.round(100*x.v/x.M.n)}%"></i></span><small>${x.v}/${x.M.n}</small></span>${x.got?`<span class="miss-x">+${x.M.xp} XP</span>`:x.done?`<button type="button" class="miss-c" data-mc="${x.M.id}">🎁 +${x.M.xp} XP</button>`:`<button type="button" class="miss-go" data-mg="${x.M.id}"><span>+${x.M.xp} XP</span><b>▶ ${L3('Y aller','Go','Ir')}</b></button>`}</div>`).join('')}
 ${all&&!m.bonus?`<button type="button" class="big b-gold miss-bonus" id="miss-bonus">🏆 ${L3('Bonus des 3 missions','3-mission bonus','Bonus de las 3 misiones')} : +${MISS_BONUS} XP</button>`:m.bonus?`<p class="miss-ok">🏆 ${L3('Toutes les missions sont terminées. Revenez demain !','All missions done. Come back tomorrow!','Todas las misiones hechas. ¡Vuelve mañana!')}</p>`:''}`;
 const give=(xp,msg)=>{const p=progLoad();p.xp+=xp;progStore(p);try{SND.play('win');}catch(e){}try{bkToast(msg);}catch(e){}try{homeCard();}catch(e){}};
 el.querySelectorAll('[data-mc]').forEach(b=>b.onclick=()=>{const mm=missLoad();if(mm.got.includes(b.dataset.mc))return;const M=MISS_POOL.find(x=>x.id===b.dataset.mc);mm.got.push(M.id);missSave(mm);give(M.xp,`🎯 ${L3('Mission réussie','Mission complete','Misión cumplida')} : +${M.xp} XP`);});
const go=id=>{if(id==='q1'){showView('ch-exo');try{exoMenu();}catch(e){}}else if(id==='b1'){showView('ch-open');try{saleUI();}catch(e){}}else showView('ch-solo');try{window.scrollTo(0,0);}catch(e){}};
 el.querySelectorAll('[data-mr]').forEach(r=>{if(r.dataset.mr)r.onclick=e=>{if(e.target.closest('[data-mc]'))return;go(r.dataset.mr);};});
 if($('miss-bonus'))$('miss-bonus').onclick=()=>{const mm=missLoad();if(mm.bonus)return;mm.bonus=1;missSave(mm);give(MISS_BONUS,`🏆 +${MISS_BONUS} XP`);};}

// ===== « Reprendre ma partie » sur l'accueil =====
function resumeInfo(){
 let sv=null;try{sv=mSaved();}catch(e){}
 if(sv){const T=sv.T;return{k:'solo',t:L3('Reprendre ma partie','Resume my game','Reanudar mi partida'),s:`${T.f&&T.f.name?T.f.name:L3('Contre l\'IA','Vs AI','Contra la IA')} · ${L3('main','hand','mano')} ${T.s?T.s.h:1}`,
  go:()=>{const iv=$('invite');if(iv&&iv.classList.contains('resume'))iv.hidden=true;mResume(mSaved());},no:()=>{try{mForget();}catch(e){}}};}
 let back=null;try{back=JSON.parse(localStorage.getItem('hu-clast')||'null');}catch(e){}
 if(back&&/^[0-9]{4,10}$/.test(back.code)&&Date.now()-back.t<3*3600e3&&!(typeof CL!=='undefined'&&CL)){
  return{k:'club',t:L3('Revenir à ma table','Back to my table','Volver a mi mesa'),s:`${L3('Table','Table','Mesa')} ${back.code} · ${back.host?L3('vous êtes l\'hôte','you are the host','eres el anfitrión'):L3('entre amis','with friends','entre amigos')}`,
  go:()=>{const iv=$('invite');if(iv&&iv.classList.contains('resume'))iv.hidden=true;showView('ch-amis');needNick();location.hash='c-'+back.code;if(back.host&&clSaved(back.code))clResume(back.code);else clubEnter(back.code,false);},
  no:()=>{try{localStorage.removeItem('hu-clast');}catch(e){}}};}
 return null;}
function resumeUI(){const card=$('hcard');if(!card)return;let el=$('hc-res');const R=resumeInfo();
 if(!R){if(el)el.remove();return;}
 if(!el){el=document.createElement('div');el.id='hc-res';el.className='hc-res';card.after(el);}
 el.innerHTML=`<button type="button" class="hc-rgo"><span class="hc-rpl">▶</span><span class="hc-rtx"><b>${R.t}</b><small>${R.s}</small></span></button><button type="button" class="hc-rno" aria-label="${L3('Abandonner','Discard','Descartar')}" title="${L3('Abandonner','Discard','Descartar')}">✕</button>`;
 el.querySelector('.hc-rgo').onclick=()=>R.go();
 el.querySelector('.hc-rno').onclick=()=>{if(!confirm(R.k==='solo'?L3('Abandonner cette partie ?','Discard this game?','¿Descartar esta partida?'):L3('Oublier cette table ?','Forget this table?','¿Olvidar esta mesa?')))return;R.no();const iv=$('invite');if(iv&&iv.classList.contains('resume'))iv.hidden=true;resumeUI();};
 const iv=$('invite');if(iv&&iv.classList.contains('resume'))iv.hidden=true;}

// ================= démarrage =================
lobbyUI();
const hm=location.hash.match(/^#t-([a-z0-9]{4,10})$/),cm0=location.hash.match(/^#c-([a-z0-9]{4,10})$/);
function joinBtn(iv,target){const st=document.createElement('div');st.className='jst';st.style.marginTop='8px';const b=document.createElement('button');b.className='chip rsm';b.style.marginTop='10px';b.textContent='Unirse a la mesa';
 b.onclick=async()=>{b.disabled=true;st.textContent='Conectando…';const r=await getRoom();b.disabled=false;if(!r){st.innerHTML=NOROOM;return;}st.textContent='';showView('ch-amis');$('join').click();const t=$(target);if(t)t.scrollIntoView({block:'center'});};
 iv.appendChild(document.createElement('br'));iv.appendChild(b);iv.appendChild(st);}
const NOROOM="<b>No hay conexión con el servidor de juego.</b> Comprueba tu conexión a internet y vuelve a intentarlo.";
if(cm0){let isH=false;try{isH=sessionStorage.getItem('hu-chost-'+cm0[1])==='1'||localStorage.getItem('hu-chost-'+cm0[1])==='1';}catch(e){}const iv=$('invite');iv.hidden=false;iv.textContent=isH?'Tu mesa está lista. Envía el enlace a tus amigos.':'¡Tus amigos te invitan a su mesa! Elige un apodo y un avatar, y toca «Unirse».';$('joincode').value=cm0[1];if(!isH){let back=null;try{back=JSON.parse(localStorage.getItem('hu-clast')||'null');}catch(e){}if(back&&back.code===cm0[1]&&Date.now()-back.t<6*3600e3){iv.textContent='Volviendo a tu mesa…';showView('ch-amis');needNick();clubEnter(cm0[1],false);setTimeout(()=>{iv.hidden=true;},4000);}else joinBtn(iv,'cwait');}if(isH){showView('ch-amis');needNick();if(clSaved(cm0[1])){iv.textContent='Retomando tu partida…';clResume(cm0[1]);setTimeout(()=>{iv.hidden=true;},3000);}else clubEnter(cm0[1],true);}}
else if(!hm){const sv=mSaved();let back=null;try{back=JSON.parse(localStorage.getItem('hu-clast')||'null');}catch(e){}if(!sv&&back&&Date.now()-back.t<3*3600e3&&/^[0-9]{4}$/.test(back.code)){const iv=$('invite');iv.hidden=false;iv.classList.add('resume');iv.innerHTML='';const t=document.createElement('span');t.textContent=back.host?`Tu partida en la mesa ${back.code} está en curso. `:`Estabas sentado en la mesa ${back.code}. `;const b1=document.createElement('button');b1.className='chip rsm';b1.textContent='Volver a la mesa';b1.onclick=()=>{iv.hidden=true;showView('ch-amis');needNick();location.hash='c-'+back.code;if(back.host&&clSaved(back.code))clResume(back.code);else clubEnter(back.code,false);};const b2=document.createElement('button');b2.className='chip';b2.textContent='No, gracias';b2.style.marginLeft='6px';b2.onclick=()=>{try{localStorage.removeItem('hu-clast');}catch(e){}iv.hidden=true;};iv.append(t,b1,b2);}
 if(sv){{const iv=$('invite');iv.hidden=false;iv.classList.add('resume');iv.innerHTML='';const t=document.createElement('span');t.textContent=`Hay una partida de ${sv.T.f.name} en curso (mano ${sv.T.s?sv.T.s.h:1}). `;const b1=document.createElement('button');b1.className='chip rsm';b1.textContent='Continuar';b1.onclick=()=>{iv.hidden=true;mResume(mSaved());};const b2=document.createElement('button');b2.className='chip';b2.textContent='Abandonar';b2.style.marginLeft='6px';b2.onclick=()=>{mForget();iv.hidden=true;};iv.append(t,b1,b2);}}}
if(hm){let isHost=false;try{isHost=sessionStorage.getItem('hu-host-'+hm[1])==='1';}catch(e){}
 const iv=$('invite');iv.hidden=false;iv.textContent=isHost?'Tu mesa está lista. Envía el enlace a tu amigo.':'¡Tu amigo te invita a su mesa! Elige un apodo y un avatar, y toca «Unirse».';
 $('joincode').value=hm[1];if(!isHost)joinBtn(iv,'wait');if(isHost){showView('ch-amis');needNick();enter(hm[1],true);}}
getRoom().then(r=>{if(r)lobbyJoin();if(!r){const w=$('netwarn');w.hidden=false;w.innerHTML=NOROOM;$('create').disabled=true;$('ccreate').disabled=true;$('join').onclick=()=>{w.hidden=false;w.scrollIntoView({block:'center'});};}});
cloudInit();
// bouton « retour » du téléphone : pendant une partie, il ramène à l'accueil au lieu de fermer la page
{const g=$('game');let armed=false;
 new MutationObserver(()=>{const on=g.classList.contains('on');if(on&&!armed){armed=true;try{history.pushState({hu:1},'',location.href);}catch(e){}}
  else if(!on&&armed){armed=false;try{history.back();}catch(e){}}}).observe(g,{attributes:true,attributeFilter:['class']});
 addEventListener('popstate',()=>{if(!armed)return;armed=false;$('quit').click();if(g.classList.contains('on')){armed=true;try{history.pushState({hu:1},'',location.href);}catch(e){}}});}
window.__club={get CL(){return CL},get MPX(){return MPX},clMpSend,clubEnter,clubNewGame,clCid,clKick,clLedger,get LOB(){return LOB}};window.__hu={get G(){return G},act,myTurn,legal,get bot(){return bot}};
}
