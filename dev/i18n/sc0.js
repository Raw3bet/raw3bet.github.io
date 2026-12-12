
{
const BASE='https://claude.ai/artifact/V1VaAiXpZYVziivLPbSKce';
/*__EVAL__*/
/*__ENGINE__*/
/*__BRAIN__*/
/*__FACES__*/
init(document.getElementById('eqdata').textContent.trim());
const RK='23456789TJQKA',SU='cdhs',SYM={c:'♣',d:'♦',h:'♥',s:'♠'};
// ================= chiffrement (poker mental, SRA) =================
const P=BigInt('0x__PRIME__'),PM1=P-1n,Q=PM1/2n;
function mp(b,e){let r=1n;b%=P;while(e>0n){if(e&1n)r=r*b%P;b=b*b%P;e>>=1n;}return r;}
function rnd(n){const a=new Uint8Array(n);crypto.getRandomValues(a);return BigInt('0x'+[...a].map(x=>x.toString(16).padStart(2,'0')).join(''));}
function inv(a,m){let r0=a,r1=m,s0=1n,s1=0n;while(r1){const q=r0/r1;[r0,r1]=[r1,r0-q*r1];[s0,s1]=[s1,s0-q*s1];}return((s0%m)+m)%m;}
function keygen(){for(;;){let e=rnd(96)%PM1;if(!(e&1n))e+=1n;if(e<3n||e>=PM1||e%Q===0n)continue;return{e,d:inv(e,PM1)};}}
const MSG=[...Array(52)].map((_,i)=>BigInt(i+2)**2n%P),MAP=new Map(MSG.map((m,i)=>[m.toString(16),i]));
const rint=n=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n;};
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=rint(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
const big=x=>{if(typeof x!=='string'||!/^[0-9a-f]{1,200}$/.test(x))throw new Error('bad');return BigInt('0x'+x);};
function dec(m){const i=MAP.get(m.toString(16));if(i===undefined)throw new Error('carte invalide');return i;}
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
   case 'hi':this.prof[f]={nick:String(m.nick||'').slice(0,16).trim()||'Player',av:avOk(m.av)?m.av:AVS[0]};break;
   case 'd1':case 'd2':{if((m.t==='d1')!==(f===0)||!Array.isArray(m.v))break;const a=this.hs(h)[m.t];const i=m.i|0;if(i<0||i>3)break;m.v.slice(0,13).forEach((x,j)=>{big(x);a[i*13+j]=x;});break;}
   case 'pt':if(m.p&&typeof m.p==='object')for(const k in m.p){const n=+k;if(n>=0&&n<9){big(m.p[k]);this.hs(h).pt[f][n]=m.p[k];}}break;
   case 'key':big(m.d);this.hs(h).key[f]=m.d;break;
   case 'act':{const H=this.hs(h),n=m.n|0;if(n>=0&&n<400&&!H.acts[n]&&['f','k','c','r'].includes(m.a))H.acts[n]={f,a:m.a,x:+m.x||0};break;}
   case 'nx':this.hs(h).nx[f]=1;break;
  }}catch(e){}
  this.advance();}
 advance(){if(this.busy){this.dirty=true;return;}this.busy=true;let g=0;do{this.dirty=false;try{this.step();}catch(e){this.err=e.message||'erreur';}}while(this.dirty&&g++<60);this.busy=false;this.onChange&&this.onChange(this);}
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
  while(s.phase==='bet'&&H.acts[s.n]){const a=H.acts[s.n];if(!this.apply(a.f,a.a,a.x)){this.err='invalid action received';break;}}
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
  this.hist.unshift(`Main ${s.h} : `+(w.length>1?`split of ${T}`:`${nm(w[0])} gagne ${T}`)+(sd?` (${describe(sd.v[w[0]],best5(sd.c[w[0]].concat(sd.bd)).five)})`:` (${nm(s.folded)} folds)`));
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
 if(window.claude&&claude.use){try{return await claude.use('room');}catch(e){}}return null;})();return roomP;}
class Link{
 constructor(code,host,cfg){Object.assign(this,{code,host,cfg,seat:host?0:1,g:null,seq:0,box:[],got:new Set(),ack:0,oppAck:0,opp:null,game:null});}
 async init(){const room=await getRoom();if(!room)throw new Error('room');this.r=await room.join('t-'+this.code);
  this.r.on('m',m=>this.onMsg(m));this.r.on('emo',m=>{if(!m.sameTab&&this.opp&&m.peer===this.opp)showEmo(1,m.data&&m.data.e);});
  this.r.onPeers(c=>this.onPeers(c.peers));this.pic=picShare(this.r);if(this.host)this.newGame();this.pres();this.iv=setInterval(()=>this.resend(),1200);}
 pres(){this.r&&this.r.presence({app:'hu1',host:this.host,g:this.g||'',ack:this.ack,dec:this.host?me.decor:''}).catch(e=>{if(e&&e.code==='not_permitted'){netProblem();if(!this.host)$('waitmsg').innerHTML="<b>Read-only access.</b> Your account can view this page but can't play. The creator needs to invite you by email with the “Editor” role (Share menu).";}});}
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
function nickOf(side){const p=G&&G.prof[side?1-G.seat:G.seat];return p?p.nick:(side?'Opponent':(me.nick||'Me'));}
function addChat(side,text){const log=$('chatlog'),d=document.createElement('div');d.className='cm'+(side?'':' me');const b=document.createElement('b');b.textContent=nickOf(side)+' : ';d.append(b,document.createTextNode(text));log.append(d);while(log.children.length>80)log.firstChild.remove();log.scrollTop=log.scrollHeight;}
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
function applyHide(){document.body.classList.toggle('hidec',!!me.hide);if(!me.hide)document.body.classList.remove('peek');}
(function(){const on=e=>{if(!me.hide)return;const t=e.target.closest&&e.target.closest('#peekb,#c0,.ms.me .mc');if(!t)return;e.preventDefault();document.body.classList.add('peek');},off=()=>document.body.classList.remove('peek');
 document.addEventListener('pointerdown',on);for(const ev of['pointerup','pointercancel','blur'])window.addEventListener(ev,off);document.addEventListener('visibilitychange',off);
 document.addEventListener('contextmenu',e=>{if(me.hide&&e.target.closest&&e.target.closest('#peekb,#c0,.ms.me .mc'))e.preventDefault();});})();
function applyLook(){applyHide();const hd=link&&!link.host&&link.hostDec;document.body.dataset.decor=hd||me.decor;if(link&&link.host)link.pres();document.body.classList.toggle('four',!!me.four);document.body.dataset.cards=me.cards||'jb';}
function chips(el,items,get,set,cls){el.innerHTML='';for(const[v,l,bg]of items){const b=document.createElement('button');b.type='button';b.className=cls||'chip';b.textContent=l;if(bg)b.style.background=bg;b.setAttribute('aria-pressed',String(JSON.stringify(get())===JSON.stringify(v)));if(!l)b.setAttribute('aria-label',String(v));b.onclick=()=>{set(v);saveMe();lobbyUI();};el.appendChild(b);}}
const DEC=[['vert','','#0e6b47','Casino green'],['bleu','','#11577f','Midnight blue'],['bordeaux','','#7a1a2a','Burgundy'],['carbone','','#2a2d31','Carbon'],['violet','','#5b2a86','Royal purple'],['turquoise','','#0f7d7a','Turquoise'],['rouge','','#b01e23','Bright red'],['roi','','#1d4fd6','Royal blue'],['gris','','#4b5560','Steel gray'],['ambre','','#a8601c','Amber']];
const CST=[['jb','Large index'],['cl','Classic'],['ce','Centered'],['fc','Solid colors']];
function lobbyUI(){$('nick').value=me.nick;progUI();
 chips($('avs'),AVS.map(a=>[a,'']),()=>me.av,v=>me.av=v,'chip av');[...$('avs').children].forEach((b,k)=>{b.innerHTML=FACES.svg(AVS[k]);b.title=FACES.name(AVS[k]);b.setAttribute('aria-label',FACES.name(AVS[k]));});picChips();
 chips($('decors'),DEC.map(d=>[d[0],'',d[2]]),()=>me.decor,v=>me.decor=v,'sw');[...$('decors').children].forEach((b,i)=>b.setAttribute('aria-label',DEC[i][3]));
 chips($('frcs'),[['en','J · Q · K (like online)'],['fr','V · D · R (Valet, Dame, Roi)']],()=>me.frc?'fr':'en',v=>me.frc=v==='fr');chips($('cstyles'),CST.map(x=>[x[0],x[1]]),()=>me.cards||'jb',v=>me.cards=v,'cdeck');[...$('cstyles').children].forEach((b,k)=>{const st=CST[k][0];b.innerHTML=`<span class="pv cs-${st}${me.four||st==='fc'?' four':''}">${cardEl(51)}${cardEl(46)}${cardEl(33)}</span>${CST[k][1]}`;});
 chips($('hides'),[[false,'Visible'],[true,'Hidden (tap to see)']],()=>!!me.hide,v=>me.hide=v);chips($('decks'),[[false,'Classiques (2 couleurs)'],[true,'4 couleurs']],()=>me.four,v=>me.four=v);
 chips($('fmts'),[['hu','Heads-up'],['x3','Expresso (3)'],['m6','6 max'],['m10','10-max table']],()=>me.fmt||'hu',v=>me.fmt=v);chips($('skills'),[['deb','Beginner'],['reg','Regular'],['exp','Expert'],['pro','Champion 👑'],['mix','Mixed']],()=>me.skill||'exp',v=>me.skill=v);
 $('skh').textContent={deb:"Beginners: they play too many hands, call a lot and rarely bluff. Great for learning to bet for value.",reg:"Regulars: solid, serious play, but predictable: they rarely bluff and don't adapt to you.",exp:"Experts: Nash push/fold when short-stacked, ranges and equity, balanced bluffs; they adapt to your style.",pro:"Champions 👑: the toughest level. They compare several bet sizes on every hand, pick the most profitable one and spot when you fold too often so they can exploit it. Tested over thousands of hands: they beat the Experts. Good luck!",mix:"Mixed: beginners, regulars and experts at the same table (heads-up: random level). Each player's level is shown on their portrait."}[me.skill||'exp'];
 $('bot').textContent={hu:'Play the bot '+{deb:'beginner',reg:'regular',exp:'expert',pro:'champion',mix:'(niveau surprise)'}[me.skill||'exp'],x3:'Start an Express',m6:'Start a 6-max table',m10:'Start a 10-max table'}[me.fmt||'hu'];
 chips($('modes'),[['t','Tournament'],['c','Cash game']],()=>me.mode,v=>me.mode=v);chips($('modes2'),[['t','🏆 Tournoi'],['c','💵 Cash game']],()=>me.mode,v=>me.mode=v);
 chips($('stacks'),[[500,'500 (Expresso)'],[1500,'1 500'],[3000,'3 000']],()=>me.stack,v=>me.stack=v);
 chips($('speeds'),[[5,'Turbo (5 mains)'],[10,'Normale (10 mains)'],[20,'Lente (20 mains)']],()=>me.speed,v=>me.speed=v);
 chips($('cblinds'),[[[1,2],'1 / 2'],[[5,10],'5 / 10'],[[25,50],'25 / 50']],()=>me.bl,v=>me.bl=v);
 chips($('timers'),[[0,'Unlimited'],[30,'30 s'],[15,'15 s']],()=>me.timer,v=>me.timer=v);
 chips($('pauses'),[[8,'8 secondes'],[15,'15 secondes'],[0,"Until I stop it"]],()=>me.pause,v=>me.pause=v);
 $('opt-t').hidden=me.mode!=='t';$('opt-c').hidden=me.mode!=='c';applyLook();}
$('nick').addEventListener('input',()=>{me.nick=$('nick').value.slice(0,16);saveMe();applyLook();});

const cfgFromMe=()=>({mode:me.mode,stack:me.stack,speed:me.speed,bl:me.bl,timer:me.timer});
const needNick=()=>{if(!me.nick.trim()){me.nick='Player';$('nick').value=me.nick;saveMe();}};
function netProblem(){const w=$('netwarn');w.hidden=false;w.textContent="Can't send moves: your friend must be invited to this page with play access (not just view access).";}
async function host(){needNick();const code=String(1000+Math.floor(Math.random()*4000));try{sessionStorage.setItem('hu-host-'+code,'1')}catch(e){}location.hash='t-'+code;await enter(code,true);}
async function enter(code,isHost){if(link)link.close();if(MT)mStop();mForget();solo=false;link=new Link(code,isHost,cfgFromMe());
 $('wait').hidden=false;$('wait').querySelector('.linkbox').hidden=!isHost;$('wait').querySelector('.hostkeep').hidden=!isHost;$('code').textContent=code;$('link').value=(BASE.startsWith('http')?BASE:location.href.split('#')[0])+'#t-'+code;$('waitmsg').textContent=isHost?'Waiting for your friend…':'Connecting to the table…';
 const L0=link;try{await link.init();}catch(e){link=null;const w=$('netwarn');w.hidden=false;w.textContent=e&&e.code==='not_permitted'?"Read-only access: the creator needs to invite you by email with the “Editor” role (Share menu), then reopen the link.":"Two-player games work on claude.ai while you're signed in.";$('waitmsg').textContent='Couldn\'t connect to the table.';return;}
 if(!isHost)setTimeout(()=>{if(link===L0&&!L0.opp&&!$('wait').hidden)$('waitmsg').innerHTML="<b>The table creator isn't on the page.</b> They need to keep the poker page open with the screen on. As soon as they're back, the game starts automatically.";},8000);}
$('create').onclick=host;
// chaque bouton de l'accueil ouvre son propre écran (comme une appli), « ‹ Accueil » pour revenir
function showView(id){const L=$('lobby');document.querySelectorAll('#lobby .vsel,#lobby .vin').forEach(e=>e.classList.remove('vsel','vin'));const t=id&&$(id);L.classList.toggle('one',!!t);
 if(t){t.classList.add('vsel');if(t.parentElement&&t.parentElement.classList.contains('choices'))t.parentElement.classList.add('vin');}try{window.scrollTo(0,0);}catch(e){}}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>showView(b.dataset.go));$('hub-calc').onclick=()=>calcOpen();$('hub-share').onclick=()=>shareOpen();$('vback').onclick=()=>showView(null);setTimeout(()=>funTip(),0);
$('exob').onclick=()=>{needNick();exoOpen();};
$('ccreate').onclick=()=>clubHost();
$('board-me').onchange=()=>{me.board=$('board-me').checked;saveMe();CLD.lastBoard='';boardWrite(progLoad()).catch(()=>{});};
$('nick').addEventListener('change',()=>cloudDirty());
$('join').onclick=()=>{const raw=$('joincode').value.replace(/\s+/g,'').toLowerCase();if(/^\d{4}$/.test(raw)){needNick();if(raw[0]>='5'){location.hash='c-'+raw;clubEnter(raw,false);}else{location.hash='t-'+raw;$('wait').hidden=true;enter(raw,false);}return;}const cm=raw.match(/(?:^|#|\b)c-([a-z0-9]{4,10})$/);if(cm){needNick();location.hash='c-'+cm[1];clubEnter(cm[1],false);return;}const c=raw.replace(/^.*#?t-/,'');if(!/^[a-z0-9]{4,10}$/.test(c)){$('joincode').focus();return;}needNick();location.hash='t-'+c;$('wait').hidden=true;enter(c,false);};
$('copy').onclick=()=>{const v=$('link').value;try{navigator.clipboard.writeText(v).then(()=>{$('copy').textContent='Copied!';},()=>{$('link').select();});}catch(e){$('link').select();}};
$('bot').onclick=()=>{if(!me.goldSeen)setTimeout(()=>goldShow(true),700);if(MF[me.fmt||'hu']){mStart(me.fmt||'hu');return;}if(MT)mStop();mForget();needNick();if(link){link.close();link=null;}history.replaceState(null,'',location.pathname+location.search);solo=true;
 Object.assign(sess,{dec:0,good:0,hands:0,list:[]});
 botSk=me.skill==='mix'?['deb','reg','exp'][rint(3)]:(me.skill||'exp');
 const c=Object.assign(cfgFromMe(),{b0:rint(2)});let g0,g1;g0=new Game(0,m=>setTimeout(()=>g1.recv(0,m),30),render);
 g1=new Game(1,m=>setTimeout(()=>g0.recv(1,m),30),g=>{botTurn(g);const s=g.s;if(s&&s.phase==='done'&&!g.hs(g.h).sent.nx){g.hs(g.h).sent.nx=1;learnFrom(s,0);setTimeout(()=>g.out({t:'nx',h:s.h}),600);}});
 G=g0;bot=g1;g0.out({t:'cfg',c});g0.out({t:'hi',nick:me.nick,av:me.av});g1.out({t:'hi',nick:'Bot '+SKN[botSk].toLowerCase(),av:'bot'});showTable();};
// ---- partager l'appli à un ami ----
const SHARE_URL=/github\.io$/.test(location.hostname)?location.origin+location.pathname.replace(/index\.html$/,''):'https://raw3bet.github.io/';
const SHARE_TXT="Come play poker with me on 3Bet-poker 🃏♠️ Free, play money, with friends or against bots, plus a coach to help you improve.";
function shareOpen(url0,txt0){const SU=typeof url0==='string'?url0:SHARE_URL,ST=typeof txt0==='string'?txt0:SHARE_TXT;let el=$('share');if(!el){el=document.createElement('div');el.id='share';el.setAttribute('role','dialog');el.setAttribute('aria-label','Share the app');document.body.appendChild(el);}
 const u=encodeURIComponent(SU),t=encodeURIComponent(ST),tu=encodeURIComponent(ST+' '+SU),sub=encodeURIComponent('Up for some poker?');
 const O=[['WhatsApp','#25d366','💬',`https://wa.me/?text=${tu}`],['SMS','#34a853','✉️',`sms:?&body=${tu}`],['E-mail','#4a8cff','📧',`mailto:?subject=${sub}&body=${tu}`],['Messenger','#0084ff','⚡',`fb-messenger://share/?link=${u}`],['Telegram','#29a9eb','✈️',`https://t.me/share/url?url=${u}&text=${t}`],['Facebook','#1877f2','f',`https://www.facebook.com/sharer/sharer.php?u=${u}`],['X','#111','𝕏',`https://twitter.com/intent/tweet?text=${t}&url=${u}`]];
 const nat=!!navigator.share;
 el.innerHTML=`<div class="shc"><div class="shg"></div><div class="shh"><img src="${(document.querySelector('link[rel=apple-touch-icon]')||document.querySelector('link[rel=icon]')||{}).href||''}" alt="" onerror="this.remove()"><div><b>Share 3Bet-poker</b><small>Invite your friends to join you</small></div><button class="x" id="sh-x" aria-label="Close">✕</button></div>\n <div class="shl">${O.map(o=>`<a class="sho" href="${o[3]}" target="_blank" rel="noopener"><i style="background:${o[1]}">${o[2]}</i>${o[0]}</a>`).join('')}<button class="sho" id="sh-more" type="button"><i style="background:#5b6470">${nat?'⋯':'🔗'}</i>${nat?'More…':'Copy'}</button></div>\n <div class="shk"><span>${SU.replace(/^https?:\/\//,'')}</span><button type="button" id="sh-copy">Copy link</button></div>\n <p class="shn">To play together: create a game in “Play with friends”, then send the table code.</p></div>`;
 el.classList.add('on');const close=()=>el.classList.remove('on');$('sh-x').onclick=close;el.onclick=e=>{if(e.target===el)close();};
 const copy=async b=>{try{await navigator.clipboard.writeText(SU);}catch(e){const i=document.createElement('textarea');i.value=SU;document.body.appendChild(i);i.select();try{document.execCommand('copy');}catch(_){}i.remove();}const o=b.innerHTML;b.textContent='✓ Copied';setTimeout(()=>b.innerHTML=o,1600);};
 $('sh-copy').onclick=e=>copy(e.currentTarget);$('sh-more').onclick=async e=>{if(nat){try{await navigator.share({title:'3Bet-poker',text:ST,url:SU});}catch(_){}}else copy($('sh-copy'));};}
// bilan quand on quitte une partie solo en cours (cash game ou tournoi abandonné)
function quitReport(){if(MT&&MT.club&&!MT.reported&&MT.s&&MT.s.h>=3){if(CL&&CL.host&&!MT.over&&!confirm('Leave the game? It will end for all players.'))return true;MT.qok=true;clubReport(MT,false,()=>$('quit').click());return true;}
 if(!solo||!me.coach)return false;
 if(MT&&!MT.reported&&sess.dec>=5){const T=MT,s=T.s;T.reported=true;const cash=T.cash,d=T.seats[0].stack+(s&&s.phase!=='done'?s.contrib[0]:0)-T.seats[0].buy*T.bl[1]*100;
  showReport({fmt:T.fk,mode:cash?'c':'t',skill:me.skill||'exp',N:T.N,abandon:!cash,hands:s?s.h:0,cashBB:cash?d/T.bl[1]:0},sess.list,null,()=>$('quit').click());return true;}
 if(bot&&G&&!G.reported&&!G.over&&sess.dec>=5){G.reported=true;const c=G.cfg||{},m=G.seat,cash=c.mode==='c',bb=cash&&c.bl?c.bl[1]:1;
  showReport({fmt:'hu',mode:cash?'c':'t',skill:botSk,N:2,abandon:!cash,hands:G.h,cashBB:cash?(G.stack[m]-((G.reb&&G.reb[m])||0)*bb*100-bb*100)/bb:0},sess.list,null,()=>$('quit').click());return true;}
 return false;}
$('quit').onclick=()=>{if(quitReport())return;if(CL){if(CL.host&&MT&&MT.club&&!MT.over&&!MT.qok&&!confirm('Leave the game? It will end for all players.'))return;if(CL.host)clForget(CL.code);else try{localStorage.removeItem('hu-clast');}catch(e){}clubLeave();}if(MT)mStop();if(link){link.close();link=null;}G=null;bot=null;solo=false;$('game').classList.remove('on');$('lobby').style.display='';progUI();history.replaceState(null,'',location.pathname+location.search);$('wait').hidden=true;};
function showTable(){$('lobby').style.display='none';$('game').classList.add('on');$('o-coachl').hidden=!solo;$('o-voxl').hidden=!solo;$('chat').hidden=!link;syncOpts();applyLook();render();}
// options en jeu
$('o-decor').innerHTML=DEC.map(d=>`<option value="${d[0]}">${d[3]}</option>`).join('');
$('chatf').onsubmit=e=>{e.preventDefault();sendChat($('chatin').value);$('chatin').value='';dictBase='';};
$('ttsOn').checked=!!me.tts;$('ttsOn').onchange=()=>{me.tts=$('ttsOn').checked;saveMe();if(!me.tts&&ttsApi)ttsApi.stop();};
$('mic').onclick=()=>{if(!dictApi)return;if(listening){dictApi.stop().then(()=>{sendChat($('chatin').value);$('chatin').value='';dictBase='';}).catch(()=>{});return;}
 const v=$('chatin').value.trim();dictBase=v?v+' ':'';dictApi.start().catch(e=>{if(e&&e.code==='not_granted')$('mic').hidden=true;});};
(async()=>{if(!(window.claude&&claude.use))return;try{dictApi=await claude.use('dictation');}catch(e){}
 if(dictApi){$('mic').hidden=false;dictApi.onPartial(({text})=>{$('chatin').value=dictBase+text;});dictApi.onFinal(({text})=>{dictBase+=text+' ';$('chatin').value=dictBase;});dictApi.onState(({state})=>{listening=state==='listening';$('mic').classList.toggle('on',listening);});}
 try{ttsApi=await claude.use('tts');}catch(e){}if(ttsApi)$('ttsl').hidden=false;})();
var syncOpts=()=>{$('o-hide').checked=!!me.hide;applyHide();const gu=!!(link&&!link.host);$('o-decor').value=(gu&&link.hostDec)||me.decor;$('o-decor').disabled=gu;$('o-decnote').hidden=!gu;$('o-four').checked=!!me.four;$('o-bb').checked=!!me.inBB;$('o-cards').value=me.cards||'jb';$('o-frc').checked=!!me.frc;$('o-pause').value=String(me.pause);$('o-coach').checked=!!me.coach;if($('o-vox'))$('o-vox').checked=!!me.voxAuto;$('o-hand').checked=me.showHand!==false;$('o-snd').checked=me.sound!==false;$('o-handl').hidden=!solo;sndIcon();};syncOpts();
$('o-decor').onchange=()=>{me.decor=$('o-decor').value;saveMe();applyLook();};
$('o-cards').onchange=()=>{me.cards=$('o-cards').value;saveMe();applyLook();};
$('o-frc').onchange=()=>{me.frc=$('o-frc').checked;saveMe();if(MT)mRender();else if(G)render(G);};
$('o-four').onchange=()=>{me.four=$('o-four').checked;saveMe();applyLook();};$('o-bb').onchange=()=>{me.inBB=$('o-bb').checked;saveMe();if(typeof MT!=='undefined'&&MT)mRender();else if(typeof render==='function')try{render();}catch(e){}};

$('o-pause').onchange=()=>{me.pause=+$('o-pause').value;saveMe();};
$('o-hide').onchange=()=>{me.hide=$('o-hide').checked;saveMe();applyHide();};
$('o-hand').onchange=()=>{me.showHand=$('o-hand').checked;saveMe();render();};
$('o-snd').onchange=()=>{me.sound=$('o-snd').checked;saveMe();sndIcon();if(me.sound)SND.play('k');};
$('sndb').onclick=()=>{me.sound=me.sound===false;saveMe();syncOpts();if(me.sound)SND.play('k');};
$('o-coach').onchange=()=>{me.coach=$('o-coach').checked;saveMe();render();};$('o-vox').onchange=()=>{me.voxAuto=$('o-vox').checked;if(me.voxAuto&&!me.coach){me.coach=true;$('o-coach').checked=true;render();}saveMe();if(me.voxAuto)voxSay('The coach will read its tips out loud.');else voxStop();};
$('emos').innerHTML=['Good luck','Well played','Nice play','GG','Lucky…','Bluffing?','Thinking…','Ouch!','Nice hand','Allez, tapis !','Not bad…','Respect'].map((e,i)=>`<button type="button" data-e="${i}">${e}</button>`).join('');
const EMO=[...$('emos').children].map(b=>b.textContent);
$('emos').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.e;showEmo(0,i);if(link)link.emo(i);else if(bot&&Math.random()<.4)setTimeout(()=>showEmo(1,[1,3,10,11][rint(4)]),900);};
function showEmo(side,i){if(!(i>=0&&i<EMO.length))return;if(link)addChat(side,EMO[i]);showBub(side,EMO[i]);}
function showBub(side,txt){const el=$('p'+side).querySelector('.bub');el.textContent=txt.length>48?txt.slice(0,46)+'…':txt;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),txt.length>20?4000:2200);}
const cardEl=(c,cls='')=>{if(c==null)return`<div class="cd back ${cls}"></div>`;const r=RK[c>>2],u=SU[c&3];return`<div class="cd ${u} ${cls}" aria-label="${RN[c>>2]} de ${SUN[c&3]}"><b>${r==='T'?'10':me.frc?({J:'V',Q:'D',K:'R'}[r]||r):r}</b><i>${SYM[u]}</i><em>${SYM[u]}</em></div>`;};
const fmt=n=>Math.round(n).toLocaleString('en-US');
function legal(){const s=G.s,m=G.seat,o=1-m,st=G.stack,toCall=Math.max(0,s.bet[o]-s.bet[m]),max=s.bet[m]+st[m];
 return{toCall:Math.min(toCall,st[m]),canCheck:toCall===0,canRaise:st[m]>toCall&&st[o]>0,min:Math.min(max,s.bet[o]+Math.max(s.lastRaise,s.bb)),max,T:s.pot+s.bet[0]+s.bet[1]};}
function myTurn(){if(!G||!G.s)return false;const s=G.s,H=G.hs(G.h);if(s.phase!=='bet'||s.toAct!==G.seat||!H.hole)return false;return STP.slice(1,s.street+1).flat().every(k=>H.board[k]!==undefined);}
// ---- coach ----
let coachKey='',coachPol=null,coachVd=null,hintOn=false;
function coachCompute(){if(!solo||!me.coach||!myTurn())return;const s=G.s,key=s.h+'-'+s.n;if(key===coachKey)return;coachKey=key;coachPol=null;hintOn=false;
 setTimeout(()=>{if(coachKey!==key||!myTurn())return;const v=viewOf(G,G.seat,G.hs(G.h).hole);coachPol=policy(v);coachPol.v=v;renderCoach();},20);}
function act(a,x){if(!myTurn())return;const s=G.s,H0=G.hs(G.h),Lh0=legal();
 if(solo&&me.coach&&coachPol&&coachKey===s.h+'-'+s.n){const vd=verdict(coachPol,a,x);vd.st=s.street;coachVd=vd;sess.dec++;if(vd.lvl==='ok')sess.good++;else if(vd.lvl==='mid')sess.good+=0.5;sess.list.push({h:s.h,st:s.street,a,x,vd,hole:H0.hole.slice(),board:[4,5,6,7,8].map(k=>H0.board[k]).filter(c=>c!==undefined),ai:a==='c'&&(Lh0.toCall>=G.stack[G.seat]||G.stack[1-G.seat]===0)});}
 G.out({t:'act',h:G.h,n:s.n,a,x:x||0});}
// ---- actions anticipées ----
let pre={k:'',v:null,tc:0,fired:''};
function preCtx(){if(MT){const T=MT,s=T.s;if(!s||s.phase!=='bet'||!s.hole[0]||s.folded[0]||s.allin[0]||T.seats[0].out)return null;return{key:'m'+s.h+'-'+s.street,toCall:Math.max(0,s.cur-s.bet[0])};}
 if(!G||!G.s)return null;const s=G.s,m=G.seat,H=G.hs(G.h);if(s.phase!=='bet'||!H.hole||s.folded===m||G.stack[m]===0)return null;return{key:G.h+'-'+s.street,toCall:Math.max(0,s.bet[1-m]-s.bet[m])};}
function renderPre(my){const c=my?null:preCtx(),acts=$('acts');acts.classList.toggle('pre',!!c);
 if(c){if(pre.k!==c.key)pre={k:c.key,v:null,tc:c.toCall,fired:''};if(pre.v==='k'&&c.toCall>0)pre.v=null;if(pre.v==='c'&&c.toCall!==pre.tc)pre.v=null;
  const B=[['a-f','cf',c.toCall>0?'Fold':'Check / Fold'],['a-c',c.toCall>0?'c':'k',c.toCall>0?'Call '+fmt(c.toCall):'Check'],['a-r','ca','Call any']];
  for(const[id,v,l]of B){const b=$(id);b.disabled=false;b.textContent=l;b.dataset.pv=v;b.setAttribute('aria-pressed',String(pre.v===v));}
  if(pre.v==='c')pre.tc=c.toCall;return;}
 for(const id of['a-f','a-c','a-r'])$(id).removeAttribute('aria-pressed');$('a-f').textContent='Fold';
 if(my&&pre.v){const cur=MT?'m'+MT.s.h+'-'+MT.s.street:G.h+'-'+G.s.street;if(pre.k===cur&&pre.fired!==cur+'#'+(MT?MT.s.n:G.s.n)){const v=pre.v;pre.v=null;pre.fired=cur+'#'+(MT?MT.s.n:G.s.n);
   setTimeout(()=>{const L=MT?mLegalFor(0):legal();if(!(MT?mMyTurn():myTurn()))return;
    if(v==='cf')(L.canCheck?$('a-c'):$('a-f')).click();else if(v==='k'){if(L.canCheck)$('a-c').click();}else if(v==='c'){if(!L.canCheck&&L.toCall===pre.tc)$('a-c').click();}else if(v==='ca')$('a-c').click();},380);}}}
function preClick(id){if(!$('acts').classList.contains('pre'))return false;const v=$(id).dataset.pv;pre.v=pre.v===v?null:v;if(v==='c'){const c=preCtx();if(c)pre.tc=c.toCall;}render();return true;}
$('a-f').onclick=()=>{if(preClick('a-f'))return;if(MT)return mHuman('f');act('f');};
$('a-c').onclick=()=>{if(preClick('a-c'))return;if(MT){const L=mLegalFor(0);return mHuman(L.canCheck?'k':'c');}const L=legal();act(L.canCheck?'k':'c');};
$('a-r').onclick=()=>{if(preClick('a-r'))return;if(MT){const L=mLegalFor(0);return mHuman('r',Math.max(L.min,Math.min(L.max,+$('slider').value)));}const L=legal();act('r',Math.max(L.min,Math.min(L.max,+$('slider').value)));};
$('slider').oninput=()=>{const v=+$('slider').value,L=MT?mLegalFor(0):legal();const bb=MT&&MT.s?MT.s.bb:0,F=x=>MT?mAmt(x,bb):fmt(x);$('amt').textContent=F(v);$('a-r').textContent=v>=L.max?'All-in '+F(v):(L.canCheck?'Bet ':'Raise to ')+F(v);};
$('rz').onclick=e=>{const b=e.target.closest('.q');if(!b)return;if(MT){if(!mMyTurn())return;const L=mLegalFor(0),c0=MT.s.cur,pot=L.T+L.toCall;const v={min:L.min,half:c0+pot/2,tq:c0+pot*0.75,pot:c0+pot,max:L.max}[b.dataset.q];$('slider').value=Math.round(Math.max(L.min,Math.min(L.max,v)));$('slider').oninput();return;}if(!myTurn())return;const L=legal(),s=G.s,o=1-G.seat,pot=L.T+L.toCall;
 const v={min:L.min,half:s.bet[o]+pot/2,tq:s.bet[o]+pot*0.75,pot:s.bet[o]+pot,max:L.max}[b.dataset.q];$('slider').value=Math.round(Math.max(L.min,Math.min(L.max,v)));$('slider').oninput();};
document.addEventListener('keydown',e=>{if((!G&&!MT)||document.querySelector('#replay.on,#report.on,#exo.on')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(k==='f')$('a-f').click();else if(k==='c'||k===' '){e.preventDefault();$('a-c').click();}else if(k==='r')$('a-r').click();else if(k==='enter'&&!$('result').hidden){const b=$('result').querySelector('[data-next]');if(b)b.click();}});
const tagOf=(e,bb)=>!e?'':e.a==='f'?'SE COUCHE':e.a==='k'?'PAROLE':e.a==='c'?(e.allin?'SUIT · TAPIS':'SUIT'):e.allin?'TAPIS':(e.bet?'MISE ':'RELANCE ')+fmt(e.x);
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
 return`<div class="mh c${Math.min(L.cat,4)}${pop?' pop':''}${L.onBoard?' ob':''}" title="${CATN[L.cat]} : ${CATX[L.cat]}"><b>${L.t}</b>${L.sub?`<i>${L.sub}</i>`:''}</div>`;}
function render(){if(MT){mRender();return;}{const mm=$('memos');if(mm)mm.hidden=true;}if(!G||!$('game').classList.contains('on'))return;const s=G.s,m=G.seat,o=1-m,H=s?G.hs(G.h):null;applyLook();
 if(!G.prof[0]||!G.prof[1]||!s){$('msg').textContent=link&&!link.opp?'Waiting for your friend…':'Shuffling…';drawSeats();return;}
 const c=G.cfg,P=G.prof;
 const lv=c.mode==='t'?`<span>Tournament · Hand <b>${G.h}</b></span><span>Blinds <b>${s.sb}/${s.bb}</b></span><span>Blinds up in ${c.speed-((G.h-1)%c.speed)} hand(s)</span>`:`<span>Cash game · Hand <b>${G.h}</b></span><span>Blinds <b>${c.bl[0]}/${c.bl[1]}</b></span><span>Result <b>${(G.stack[m]+(s.phase==='done'?0:s.bet[m])-(G.reb[m]+1)*c.bl[1]*100>=0?'+':'')+fmt(G.stack[m]+(s.phase==='done'?0:s.bet[m]+0)-(G.reb[m]+1)*c.bl[1]*100)}</b></span>`;
 $('info').innerHTML=lv+(solo&&sess.dec?`<span>Coach: <b>${Math.round(sess.good/sess.dec*100)}%</b> good decisions</span>`:'');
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
 const T=s.pot+s.bet[0]+s.bet[1];$('pot').innerHTML=`<span class="stackc"><i></i><i></i><i></i></span>Pot ${fmt(s.phase==='done'?s.res.T:T)}`;
 for(const[i,side]of[[m,0],[o,1]]){const b=$('b'+side);if(s.bet[i]>0&&s.phase!=='done'){b.hidden=false;b.innerHTML=`<span class="stackc"><i></i><i></i><i></i></span>${fmt(s.bet[i])}`;}else b.hidden=true;}
 let msg='';const nm=i=>P[i].nick;
 if(G.err)msg='Sync problem: '+G.err+'. Leave and create the table again.';
 else if(link&&!link.opp)msg='Your friend left the table. Waiting for them to come back…';
 else if(s.phase==='done')msg=s.res.w.length>1?'Split pot':(s.res.w[0]===m?'You win ':nm(s.res.w[0])+' gagne ')+fmt(s.res.T);
 else if(s.phase==='show')msg=s.allin?'All-in and called: turning all the cards over…':'Showdown…';
 else if(!H.hole)msg='Encrypted shuffle…';
 else if(s.toAct===m)msg=myTurn()?STN[s.street]+' · your turn':'Dealing…';
 else msg=nm(o)+' is thinking…';
 $('msg').textContent=msg;
 const ov=$('over');if(G.over){ov.classList.add('on');ov.innerHTML=`<h2>${G.over.w===m?'Victoire ! 🏆':'Perdu… 😢'}</h2><p></p><button class="big b-gold" id="again" style="max-width:280px">Revanche</button>`;ov.querySelector('p').textContent=(G.over.w===m?'You win the tournament':P[o].nick+' wins the tournament')+` en ${G.h} mains.`;if(solo&&bot&&!G.reported){G.reported=true;const g0=G,win=G.over.w===m;setTimeout(()=>{if(G===g0)showReport({fmt:'hu',mode:'t',skill:botSk,place:win?1:2,N:2,win,itm:win,hands:G.h},sess.list,()=>$('bot').click(),()=>$('quit').click());},700);}$('again').onclick=()=>{if(bot)$('bot').click();else if(link&&link.host)link.newGame();else $('msg').textContent='Your friend can start the rematch.';};}else ov.classList.remove('on');
 const my=myTurn(),done=s.phase==='done';$('acts').hidden=done;
 for(const id of['a-f','a-c','a-r'])$(id).disabled=!my;$('rz').style.visibility=my?'visible':'hidden';
 if(my){const L=legal();$('a-c').textContent=L.canCheck?'Check':'Call '+fmt(L.toCall)+(L.toCall>=G.stack[m]?' (tapis)':'');
  $('a-r').disabled=!L.canRaise;$('rz').style.visibility=L.canRaise?'visible':'hidden';const sl=$('slider'),key=s.h+'-'+s.n;if(key!==lastKey){lastKey=key;sl.min=L.min;sl.max=L.max;sl.step=1;sl.value=L.min;}$('slider').oninput();}
 else{$('a-c').textContent='Check';$('a-r').textContent='Raise';}
 renderPre(my);
 $('hist').innerHTML='';for(const h of G.hist.slice(0,40)){const li=document.createElement('li');li.textContent=h;$('hist').appendChild(li);}
 renderResult();coachCompute();renderCoach();
 clearTimeout(timerT);if(c.timer&&s.phase==='bet'&&!G.err){const left=c.timer*1000-(Date.now()-s.turnAt);if(left<=0&&my){act(legal().canCheck?'k':'f');}else timerT=setTimeout(render,250);}
}
function drawSeats(){const m=G.seat,s=G.s;for(const[i,side]of[[m,0],[1-m,1]]){const p=$('p'+side),pr=G.prof[i];{const av=p.querySelector('.ava'),k=pr?pr.av:'';const kk=k+(PICS.has(k)?'+':'');if(av._k!==kk){av._k=kk;av.innerHTML=k?FACES.svg(k):'⌛';}}p.querySelector('.nk').textContent=pr?pr.nick:'Waiting';
  p.querySelector('.st').textContent=s?mAmt(G.stack[i],s.bb):'';p.classList.toggle('turn',!!s&&s.phase==='bet'&&s.toAct===i);p.classList.toggle('win',!!s&&s.phase==='done'&&s.res.w.includes(i));
  let d=p.querySelector('.dealer');if(s&&s.b===i){if(!d){d=document.createElement('div');d.className='dealer';d.textContent='D';d.title='Button (small blind)';p.appendChild(d);}}else if(d)d.remove();
  let t=p.querySelector('.tag');const last=s&&s.phase!=='done'?s.log.filter(e=>e.f===i&&e.st===s.street).slice(-1)[0]:null;const tx=last?tagOf(last,s.bb):'';
  if(tx){if(!t){t=document.createElement('div');t.className='tag';p.appendChild(t);}t.textContent=tx;}else if(t)t.remove();
  const ring=s&&G.cfg.timer&&s.phase==='bet'&&s.toAct===i?Math.max(0,100-(Date.now()-s.turnAt)/(G.cfg.timer*10)):100;p.querySelector('.ava').style.setProperty('--t',ring+'%');}}
// ---- résultat de la main (expliqué) ----
function renderResult(){const s=G.s,el=$('result');if(!s||s.phase!=='done'||G.over){el.hidden=true;clearInterval(nextT);return;}
 const key=G.h+'';if(resKey===key&&!el.hidden)return;resKey=key;el.hidden=false;const sd=$('side2');if(sd&&sd.scrollHeight>sd.clientHeight)sd.scrollTop=0;const m=G.seat,o=1-m,P=G.prof,r=s.res,H=G.hs(G.h);
 const box=[];const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const winnerName=r.w.length>1?'Split':(r.w[0]===m?'You win':esc(P[r.w[0]].nick)+' gagne');
 box.push(`<h3>${winnerName} ${r.w.length>1?'of the pot of':''} ${fmt(r.T)} jetons</h3>`);
 if(r.sd){const bd=r.sd.bd,b=[0,1].map(i=>best5(r.sd.c[i].concat(bd)));const order=[m,o];
  for(const i of order){const cat=r.sd.v[i]>>20,win=r.w.includes(i);
   box.push(`<div class="hand${win?' w':''}"><div class="mini">${sortFive(b[i].five).map(x=>cardEl(x)).join('')}</div><div><div class="who">${esc(P[i].nick)}${i===m?' (vous)':''}</div><div class="what">${describe(r.sd.v[i],b[i].five)}</div><div class="ex">${CATN[cat]} = ${CATX[cat]}</div></div>${win?'<span class="badge">WINS</span>':''}</div>`);}
  const w=r.w[0],l=1-w;box.push(`<p class="why"><b>Why?</b> ${r.w.length>1?'Both players have exactly the same 5-card hand: the pot is split.':whyWins(r.sd.v[w],r.sd.v[l],b[w].five,b[l].five)} <span class="note">You always keep the best 5-card combination from the player's 2 cards and the 5 on the board (shown in green on the table).</span></p>`);
  const cats=new Set([r.sd.v[0]>>20,r.sd.v[1]>>20]);box.push(`<div class="ladder" aria-label="Ordre des mains, de la plus faible à la plus forte">${CATN.map((n,i)=>`<span class="${cats.has(i)?'on':''}">${n}</span>`).join('')}</div>`);}
 else{const f=s.folded;box.push(`<p class="why">${f===m?'You folded':esc(P[f].nick)+' folds'}: ${f===m?esc(P[o].nick):'vous'} take${f===m?'':'z'} the pot <b>without showing cards</b>. <span class="note">In poker, when a player folds, the other one wins the pot without a showdown.</span></p>`);
  if(solo&&bot){const bh=bot.hs(bot.h).hole;if(bh){const bd=[4,5,6,7,8].map(k=>H.board[k]).filter(x=>x!==undefined);const b5=bd.length>=3?best5(bh.concat(bd)):null;box.push(`<div class="hand"><div class="mini">${bh.map(x=>cardEl(x)).join('')}</div><div><div class="who">The bot had (revealed for practice)</div><div class="what">${b5?describe(b5.v,b5.five):'Starting hand'}</div></div></div>`);}}}
 if(solo&&me.coach){const L=sess.list.filter(x=>x.h===G.h);if(L.length){box.push(`<div class="note vxh" style="margin:8px 0">Your decisions this hand: ${L.map(x=>(x.vd.lvl==='ok'?'✓':x.vd.lvl==='mid'?'≈':'✗')+' '+STN[x.st].toLowerCase()).join(' · ')} ${voxHandBtn(L)}</div>`);setTimeout(()=>voxHand('s'+G.h+'-'+sess.dec,L),350);}}
 const auto=me.pause>0;box.push(`<div class="next"><button class="big b-gold" data-next="1">Next hand${auto?` <span id="cd">(${me.pause})</span>`:''}</button></div>`);
 el.innerHTML=box.join('');let left=me.pause;const go=()=>{clearInterval(nextT);const H2=G.hs(G.h);if(!H2.sent.nx){H2.sent.nx=1;G.out({t:'nx',h:G.h});}const b=el.querySelector('[data-next]');if(b&&G.s.phase==='done'){b.disabled=true;b.textContent=link?'Waiting for '+P[o].nick+'…':'…';}};
 el.querySelector('[data-next]').onclick=go;clearInterval(nextT);if(auto)nextT=setInterval(()=>{if(voxBusy())return;left--;const cd=$('cd');if(cd)cd.textContent='('+left+')';if(left<=0)go();},1000);}
// ---- ligne compacte du coach (téléphone) ----
function renderCline(){const el=$('cline');if(!solo||!me.coach||!G||!G.s||!myTurn()||!coachPol||coachKey!==G.s.h+'-'+G.s.n){el.hidden=true;return;}
 const i=coachPol.info,H=G.hs(G.h);let main='';if(H.hole){const bd=[4,5,6,7,8].map(k=>H.board[k]).filter(x=>x!==undefined);main=bd.length?describe(best5(H.hole.concat(bd)).v,best5(H.hole.concat(bd)).five):'top '+f1(RANKPCT[clsOf(H.hole)])+' %';}
 const bits=[`<b>${main}</b>`];if(i.eq!=null)bits.push(`chances <b>${pc(i.eq)}</b>`);if(i.toCall>0)bits.push(`you need <b>${pc(i.req)}</b>`);
 const k='cl'+G.s.h+'-'+G.s.n+hintOn;if(el._k===k&&!el.hidden)return;el._k=k;el.hidden=false;
 el.innerHTML=`<span>${bits.join(' · ')}</span><button type="button" id="clbtn">${hintOn?'Expert: '+label(coachPol.opts[0]):'Tip'}</button>`;
 $('clbtn').onclick=()=>{if(!hintOn){hintOn=true;renderCoach();}else $('coach').scrollIntoView({behavior:'smooth',block:'start'});};}
// ---- panneau du coach ----
function renderCoach(){const el=$('coach');renderCline();if(!solo||!me.coach||!G||!G.s){el.hidden=true;return;}el.hidden=false;const s=G.s,H=G.hs(G.h);
 const parts=[`<h3>Coach <button type="button" class="goldb" data-gold="1">📌 Golden rules</button><small>${sess.dec?`${Math.round(sess.good)}/${sess.dec} good decisions`:'It analyzes every decision you make'}</small></h3>`];
 if(H.hole){const bd=[4,5,6,7,8].map(k=>H.board[k]).filter(x=>x!==undefined);const b5=best5(H.hole.concat(bd));
  const d=draws(H.hole,bd);parts.push(`<dl class="kv"><dt>Your hand</dt><dd>${bd.length?describe(b5.v,b5.five):'Starting hand: top '+f1(RANKPCT[clsOf(H.hole)])+' %'}</dd>${d.outs?`<dt>Tirage</dt><dd>${drawText(d)} : ${d.outs} outs ≈ ${Math.min(99,d.outs*(bd.length===3&&!(coachPol&&coachPol.info.toCall>0)?4:2))} %${bd.length===3?(coachPol&&coachPol.info.toCall>0?' for the next card (you pay one card at a time: ×2)':' by the river (×4)'):''}</dd>`:''}</dl>`);}
 if(myTurn()&&coachPol&&coachKey===s.h+'-'+s.n){const i=coachPol.info;
  if(i.toCall>0)parts.push(`<dl class="kv" style="margin-top:6px"><dt>Pot odds</dt><dd>call ${fmt(i.toCall)} into a pot of ${fmt(i.T+i.toCall)} → you need <span style="white-space:nowrap">${pc(i.req)}</span></dd></dl>`);
  if(i.eq!=null)parts.push(`<div class="note" style="margin-top:8px">Your equity vs. the bot's likely hands: <b style="color:var(--ink)">${pc(i.eq)}</b></div><div class="meter"><i style="width:${Math.round(i.eq*100)}%"></i>${i.toCall>0?`<u style="left:${Math.round(i.req*100)}%" title="Seuil pour payer"></u>`:''}</div>`);
  if(i.nash!=null)parts.push(`<div class="note">Nash at ${f1(i.eff)} BB: top ${f1(i.nash)}% of hands.</div>`);
  if(hintOn){const b=coachPol.opts[0];parts.push(`<div class="vd ok"><b>An expert would: ${label(b)}</b>${b.why}${coachPol.opts[1]?` <span class="note">(parfois : ${label(coachPol.opts[1])})</span>`:''}</div>`);}
  else parts.push(`<button class="hint" id="hint">What would an expert do?</button>`);}
 else if(myTurn())parts.push('<div class="note">The coach is thinking…</div>');
 if(coachVd){const v=coachVd;parts.push(`<div class="vd ${v.lvl}"><b>${v.lvl==='ok'?'✓ Good decision':v.lvl==='mid'?'≈ Defensible':'✗ Needs work'}${v.st!=null?' <small style="opacity:.7;font-weight:400">(your decision '+(STN[v.st]||'').toLowerCase()+')</small>':''}</b>${v.why}</div>`);}
 el.innerHTML=lexify(parts.join(''));const hb=$('hint');if(hb)hb.onclick=()=>{hintOn=true;renderCoach();};}

// ---- plein écran à l'horizontale ----
function fsOn(){return!!(document.fullscreenElement||document.webkitFullscreenElement);}
function fsMsg(t){const d=document.createElement('div');d.className='fsmsg';d.innerHTML=`<div><span class="ph">📱</span><p>${t}</p><button class="big b-gold" type="button">OK</button></div>`;d.onclick=()=>d.remove();document.body.appendChild(d);}
async function fsToggle(){const de=document.documentElement;
 if(fsOn()){try{screen.orientation&&screen.orientation.unlock&&screen.orientation.unlock();}catch(e){}try{await(document.exitFullscreen||document.webkitExitFullscreen).call(document);}catch(e){}return;}
 const rq=de.requestFullscreen||de.webkitRequestFullscreen;let ok=false;
 if(rq){try{await rq.call(de,{navigationUI:'hide'});ok=fsOn();}catch(e){}}
 let locked=false;if(ok&&screen.orientation&&screen.orientation.lock){try{await screen.orientation.lock('landscape');locked=true;}catch(e){}}
 if(!ok)fsMsg(/iphone|ipod/i.test(navigator.userAgent)?'On iPhone, full screen works through the installed app (“Install” button on the home screen). <b>Then turn your phone sideways</b>: the table adjusts automatically.':'Full screen isn\'t allowed here. Open the game in your browser or in the installed app, then try again. <b>Turn your phone sideways</b>: the table adjusts automatically.');
 else if(!locked&&innerHeight>innerWidth)fsMsg('<b>Turn your phone sideways</b> for the best view of the table.');}
{const fb=document.getElementById('fsb');if(fb){fb.onclick=fsToggle;const up=()=>{fb.textContent=fsOn()?'✕':'⛶';fb.title=fsOn()?'Exit full screen':'Full screen';};document.addEventListener('fullscreenchange',up);document.addEventListener('webkitfullscreenchange',up);}}
/*__MULTI__*/
// ================= démarrage =================
lobbyUI();
const hm=location.hash.match(/^#t-([a-z0-9]{4,10})$/),cm0=location.hash.match(/^#c-([a-z0-9]{4,10})$/);
function joinBtn(iv,target){const st=document.createElement('div');st.className='jst';st.style.marginTop='8px';const b=document.createElement('button');b.className='chip rsm';b.style.marginTop='10px';b.textContent='Join the table';
 b.onclick=async()=>{b.disabled=true;st.textContent='Connecting…';const r=await getRoom();b.disabled=false;if(!r){st.innerHTML=NOROOM;return;}st.textContent='';showView('ch-amis');$('join').click();const t=$(target);if(t)t.scrollIntoView({block:'center'});};
 iv.appendChild(document.createElement('br'));iv.appendChild(b);iv.appendChild(st);}
const NOROOM="<b>This account can't play online on this page.</b> Make sure you're signed in to Claude. If you are, your access is read-only: the page creator needs to invite you by email with the “Editor” role (Share menu), then reopen the link.";
if(cm0){let isH=false;try{isH=sessionStorage.getItem('hu-chost-'+cm0[1])==='1'||localStorage.getItem('hu-chost-'+cm0[1])==='1';}catch(e){}const iv=$('invite');iv.hidden=false;iv.textContent=isH?'Your table is ready. Send the link to your friends.':'Your friends are inviting you to their table! Pick a nickname and an avatar, then tap “Join”.';$('joincode').value='c-'+cm0[1];if(!isH){let back=null;try{back=JSON.parse(localStorage.getItem('hu-clast')||'null');}catch(e){}if(back&&back.code===cm0[1]&&Date.now()-back.t<6*3600e3){iv.textContent='Back to your table…';showView('ch-amis');needNick();clubEnter(cm0[1],false);setTimeout(()=>{iv.hidden=true;},4000);}else joinBtn(iv,'cwait');}if(isH){showView('ch-amis');needNick();if(clSaved(cm0[1])){iv.textContent='Resuming your game…';clResume(cm0[1]);setTimeout(()=>{iv.hidden=true;},3000);}else clubEnter(cm0[1],true);}}
else if(!hm){const sv=mSaved();let back=null;try{back=JSON.parse(localStorage.getItem('hu-clast')||'null');}catch(e){}if(!sv&&back&&Date.now()-back.t<3*3600e3&&/^[0-9]{4}$/.test(back.code)){const iv=$('invite');iv.hidden=false;iv.classList.add('resume');iv.innerHTML='';const t=document.createElement('span');t.textContent=back.host?`Your game at table ${back.code} is in progress. `:`You were seated at table ${back.code}. `;const b1=document.createElement('button');b1.className='chip rsm';b1.textContent='Back to the table';b1.onclick=()=>{iv.hidden=true;showView('ch-amis');needNick();location.hash='c-'+back.code;if(back.host&&clSaved(back.code))clResume(back.code);else clubEnter(back.code,false);};const b2=document.createElement('button');b2.className='chip';b2.textContent='No thanks';b2.style.marginLeft='6px';b2.onclick=()=>{try{localStorage.removeItem('hu-clast');}catch(e){}iv.hidden=true;};iv.append(t,b1,b2);}
 if(sv){{const iv=$('invite');iv.hidden=false;iv.classList.add('resume');iv.innerHTML='';const t=document.createElement('span');t.textContent=`A ${sv.T.f.name} game is in progress (hand ${sv.T.s?sv.T.s.h:1}). `;const b1=document.createElement('button');b1.className='chip rsm';b1.textContent='Resume';b1.onclick=()=>{iv.hidden=true;mResume(mSaved());};const b2=document.createElement('button');b2.className='chip';b2.textContent='Quit';b2.style.marginLeft='6px';b2.onclick=()=>{mForget();iv.hidden=true;};iv.append(t,b1,b2);}}}
if(hm){let isHost=false;try{isHost=sessionStorage.getItem('hu-host-'+hm[1])==='1';}catch(e){}
 const iv=$('invite');iv.hidden=false;iv.textContent=isHost?'Your table is ready. Send the link to your friend.':'Your friend is inviting you to their table! Pick a nickname and an avatar, then tap “Join”.';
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
