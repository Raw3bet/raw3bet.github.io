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
  const all=()=>[{peer:meId,presence:pres,sameTab:true,isMe:true},...peers.values()];let fT=0,fL=0;const fire0=()=>{fT=0;fL=Date.now();pl.forEach(f=>f({peers:all(),joined:[],left:[],updated:[]}));};const fire=()=>{if(fT)return;const w=Math.max(0,300-(Date.now()-fL));fT=setTimeout(fire0,w);};// affichages regroupés : une rafale de faux joueurs ne fige plus l'onglet
  mq.sub(topic,s=>{if(typeof s!=='string'||s.length>200000)return;let d;try{d=JSON.parse(s);}catch(e){return;}if(!d||d.from===meId)return;
   if(d.k==='p'){if(typeof d.from!=='string'||d.from.length>16)return;const old=peers.get(d.from);if(!old&&peers.size>=80)return;peers.set(d.from,{peer:d.from,presence:d.p||{},sameTab:false,isMe:false,t:Date.now()});if(!old||JSON.stringify(old.presence)!==JSON.stringify(d.p))fire();}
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
