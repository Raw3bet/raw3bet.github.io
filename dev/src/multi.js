// ================= tables à plusieurs joueurs (entraînement solo contre des robots) =================
// Expresso (3 joueurs), 6 max, table de 10 · tournoi (sit & go) ou cash game
const MF={hu:{n:2,name:'Tête-à-tête',paid:[100]},x3:{n:3,name:'Expresso',paid:[100]},m6:{n:6,name:'6 max',paid:[65,35]},m10:{n:10,name:'Table de 10',paid:[50,30,20]}};
const MLV=[[10,20],[15,30],[20,40],[30,60],[40,80],[50,100],[60,120],[80,160],[100,200],[120,240],[150,300],[200,400],[250,500],[300,600],[400,800],[500,1000],[600,1200],[800,1600],[1000,2000],[1500,3000],[2000,4000]];
const MPOS_FR={BTN:'bouton',SB:'petite blinde',BB:'grosse blinde',UTG:'premier de parole (UTG)','UTG+1':'UTG+1','UTG+2':'UTG+2',MP:'milieu de table',LJ:'lojack',HJ:'hijack',CO:'cutoff'};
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
  if(e.k==='check')return eq>0.55?L3(`Parole pour garder le pot petit : vous êtes probablement devant (${P(eq)} de chances), mais si vous misez, seules des mains plus fortes que la vôtre paieraient.`,`Check to keep the pot small: you are probably ahead (${P(eq)} to win), but if you bet, only hands better than yours would call.`,`Pasar para mantener el bote pequeño: probablemente vas por delante (${P(eq)} de opciones), pero si apuestas, solo pagarían manos mejores que la tuya.`):`Main trop faible pour miser : seuls les adversaires mieux placés paieraient (${P(eq)} de chances).`;
  if(e.k==='bet')return e.eqc>0.5?`Mise de valeur (${Math.round(e.b*100)} % du pot) : contre les mains qui paient, vous gardez ${P(e.eqc)} de chances.`:e.pf>0.4?`Mise de pression (${Math.round(e.b*100)} % du pot) : les adversaires se couchent environ ${P(e.pf)} du temps${d.outs>=8&&st<3?`, et vous avez ${d.outs} outs si l'on paie`:''}.`:d.outs>=4&&st<3?`Semi-bluff : ${d.outs} outs, la mise peut gagner tout de suite ou toucher plus tard.`:`Bluff : la mise fait coucher assez de mains meilleures (${P(e.pf)}) pour être rentable.`;
  if(e.k==='fold')return info.adj&&eq>=(info.need||info.req)?`Pas assez de chances : ${P(eq)} contre ses mains probables. La cote du pot demande ${P(info.need||info.req)}, mais face à une mise ses mains sont souvent plus fortes qu'estimé${v.ip?'':' et, hors de position, on ne profite pas de toutes ses chances'} : il faut en réalité environ ${P(info.adj)}.`:`Pas assez de chances : ${P(eq)} contre ses mains probables, il en faut ${P(info.adj||info.need||info.req)}.`;
  if(e.k==='call'){const th=coachThr(info);const dr=d.outs>=8&&st<3?` (avec un ${drawText(d)})`:'';
   if(Math.round(eq*100)>=Math.round(th*100))return`On paie : ${P(eq)} de chances contre ses mains probables, il en faut environ ${P(th)}${dr}.`;
   if(th-eq<=0.04)return`Décision limite : ${P(eq)} de chances pour environ ${P(th)} requis${dr}. Payer et se coucher se valent presque.`;
   return eq>=info.req?`On paie : ${P(eq)} de chances, et la cote du pot n'en demande que ${P(info.req)}${dr}. Attention, c'est serré : face à une mise, ses mains sont souvent plus fortes qu'estimé (il faudrait plutôt ${P(th)}).`:`On paie pour les gains possibles aux tours suivants${dr} : ${P(eq)} de chances maintenant, la cote du pot en demande ${P(info.req)}.`;}
  return e.eqc>0.5?`Relance de valeur : même contre les mains qui continuent, vous gardez ${P(e.eqc)} de chances.`:`Relance de pression : l'adversaire devrait se coucher environ ${P(e.pf)} du temps.`;};
 const gap=second?(best.ev-second.ev)/Math.max(1,T):1;let pb=gap>0.12?0.97:gap>0.05?0.8:0.62;if(P)pb=gap>0.12?1:gap>0.04?0.97:0.65;
 best.o.p=pb;best.o.why=why(best);const opts=[best.o];if(second){second.o.p=1-pb;second.o.why=why(second);opts.push(second.o);}
 info.evs=evs.map(e=>({k:e.k,ev:Math.round(e.ev),b:e.b}));
 if(window.__dbg&&v.seat!==0)window.__dbg.push({st,eq:+eq.toFixed(2),n,tc:toCall>0,k:best.k,b:best.b,eqc:best.eqc&&+best.eqc.toFixed(2),pf:best.pf&&+best.pf.toFixed(2),evs:evs.map(e=>e.k+(e.b||'')+':'+Math.round(e.ev/Math.max(1,T)*100)).join(' '),T,ip:v.ip});
 return fin(opts,info);}
// texte de la sur-relance de valeur : « premium » seulement pour le haut du classement (≈ QQ+, AK)
function tbWhy(p,rp){return p<=2.6?L3(`Main premium contre une ouverture à ${f1(rp)} % : sur-relance (3-bet) pour la valeur.`,`Premium hand against a ${f1(rp)}% open: 3-bet for value.`,`Mano premium contra una apertura del ${f1(rp)} %: resubida (3-bet) por valor.`):rp<22?L3(`Main forte, même contre une ouverture serrée (${f1(rp)} % des mains) : sur-relance (3-bet) pour la valeur.`,`Strong hand, even against a tight open (${f1(rp)}% of hands): 3-bet for value.`,`Mano fuerte, incluso contra una apertura cerrada (${f1(rp)} % de las manos): resubida (3-bet) por valor.`):L3(`Main assez forte face à une ouverture large (${f1(rp)} % des mains) : sur-relance (3-bet) pour la valeur.`,`Strong enough hand against a wide open (${f1(rp)}% of hands): 3-bet for value.`,`Mano bastante fuerte contra una apertura amplia (${f1(rp)} % de las manos): resubida (3-bet) por valor.`);}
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
 if(v.st===0){const cls=clsOf(v.hole),pre=(P&&P.pre)||v.coach,p=pre?rankM()[cls]:RANKPCT[cls],pE=RANKPCT[cls];// pE : classement par équité, le bon pour les décisions de tapis// le coach suit le classement du Champion (jouabilité, pas seulement l'équité brute)info.p=p;
  const lvl=v.lvl,raiser=v.raiser,facingAllin=toCall>0&&(toCall>=v.stack||v.opps.some(o=>o.allin&&o.bet>=v.cur));
  if(facingAllin||lvl>=3){const inn=v.opps.filter(o=>o.bet>=v.cur||o.allin),behind=v.opps.length-inn.length;const eq=inn.length?eqMulti(v.hole,v.board,inn.map(o=>o.w),1200):eqOf(1200);info.eq=eq;if(behind)info.n=inn.length+1;const need=(facingAllin?needOf(shover()):info.req)+0.025*behind;if(behind&&info.need!=null)info.need=need;const icmT=info.need!=null?` (ICM : ${pc(info.req)} en jetons, mais perdre coûte plus cher que gagner ne rapporte)`:'';
   if(lvl>=3&&p<=2&&canR&&!facingAllin)return fin([R(maxTo,1,'Main monstre : tapis.')],info);
   return fin(eq>need?[C(1,`Équité ${pc(eq)} contre les mains probables, il en faut ${pc(need)}${icmT} pour payer.`)]:[F(1,`Équité ${pc(eq)} : insuffisant, il faut ${pc(need)}${icmT}.`)],info);}
  if(lvl===0&&v.limpers===0){// personne n'a relancé ni suivi : on ouvre ou on se couche
   if(v.isBB&&toCall===0)return fin(p<=15&&canR?[R(3*v.bb,1,'Tout le monde a complété : on relance avec une bonne main.')]:[C(1,'On regarde le flop gratuitement.')],info);
   if(!canR&&toCall>0){const eq=eqOf(800);info.eq=eq;return fin(eq>(info.req||0)?[C(1,`Il reste seulement ${f1(toCall/v.bb)} BB à payer : avec ${pc(eq)} de chances pour ${pc(info.req)} nécessaires, on paie.`)]:[F(1,`Même pour ${f1(toCall/v.bb)} BB, ${pc(eq)} de chances ne suffit pas (il faut ${pc(info.req)}).`)],info);}
   if(v.k===0&&toCall>0){const eq=eqOf(800);info.eq=eq;return fin(eq>(info.req||0)?[C(1,`Personne derrière, il ne reste que ${f1(toCall/v.bb)} BB à payer : avec ${pc(eq)} de chances pour ${pc(info.req)} nécessaires, on paie.`)]:[F(1,`${pc(eq)} de chances, il en faut ${pc(info.req)} : on se couche.`)],info);}
   if(eff<=15){let pp=pushPct(eff,v.k);if(v.icm){const big=v.opps.slice().sort((a,b)=>(b.stack+b.bet)-(a.stack+a.bet))[0];const n=icmNeed(v,big);if(n!=null){const cn=Math.min(v.stack+v.bet,big.stack+big.bet)/(2*Math.min(v.stack+v.bet,big.stack+big.bet)+v.pot-v.bet-big.bet);const rp=Math.max(0,n-cn);if(rp>0.01){pp*=Math.max(0.45,1-2.2*rp);info.icmRP=rp;}}}info.push=pp;return fin(pE<=pp&&canR?[R(maxTo,1,`À ${f1(eff)} BB avec ${v.k} joueur${v.k>1?'s':''} derrière, on fait tapis avec le top ${f1(pp)} % : celle-ci en fait partie.`)]:[F(1,L3(`On se couche : à ${f1(eff)} BB avec ${v.k} joueur${v.k>1?'s':''} derrière, cette main n'est pas assez forte pour faire tapis (il faut être dans les ${f1(pp)} % meilleures mains).`,`Fold: at ${f1(eff)} BB with ${v.k} player${v.k>1?'s':''} behind, this hand is not strong enough to go all-in (it must be in the best ${f1(pp)}% of hands).`,`Retirarse: con ${f1(eff)} BB y ${v.k} jugador${v.k>1?'es':''} detrás, esta mano no es lo bastante fuerte para ir all-in (debe estar entre el ${f1(pp)} % de mejores manos).`))],info);}
   const op=openPct(v.k,v.hu)*(P&&v.k<=3?P.op:1);info.open=op;const size=(eff<=25?2.1:v.k<=2?2.3:2.5)*v.bb;
   if(p<=op){out.push(R(size,1,`Ouverture : ${v.pos?'en '+(MPOS_FR[v.pos]||v.pos)+', ':''}on relance le top ${f1(op)} % des mains.`));if(p<=3&&v.k>3)out.push(C(0.08,'Piège rare.'));}
   else out.push(F(1,`Trop faible pour ouvrir ${v.pos?'en '+(MPOS_FR[v.pos]||v.pos):''} : on n'ouvre que le top ${f1(op)} %.`));
   return fin(out,info);}
  if(lvl===0){// des joueurs ont complété (limp)
   const op=openPct(v.k+v.limpers);
   if(eff<=15&&pE<=pushPct(eff,v.k+v.limpers)*0.8&&canR)return fin([R(maxTo,1,'Tapis par-dessus les joueurs qui ont complété.')],info);
   if(p<=op*0.55&&canR)out.push(R((3+v.limpers)*v.bb,1,`Relance d'isolement : ${v.limpers>1?v.limpers+' joueurs ont':'un joueur a'} seulement complété, on punit avec une bonne main.`));
   else if(p<=op*1.2&&toCall<=v.bb&&!(toCall&&v.sbAmt>0&&!v.isBB&&Math.floor(cls/13)>cls%13&&p>op*0.8)){out.push(C(1,toCall?'On complète derrière : main jouable à plusieurs.':'On regarde le flop gratuitement.'));}
   else if(toCall&&v.sbAmt>0&&!v.isBB&&p<=op*1.2)out.push(F(1,L3('Petite blinde, à plusieurs et hors de position : une main dépareillée comme celle-ci gagne rarement. On se couche (ou on relance pour isoler avec une meilleure main).','Small blind, multiway and out of position: an offsuit hand like this rarely wins. Fold (or raise to isolate with a better hand).','Ciega pequeña, varios jugadores y sin posición: una mano no suited como esta rara vez gana. Retírate (o sube para aislar con una mano mejor).')));
   else out.push(F(1,'Main trop faible, même pour compléter.'));return fin(out,info);}
  const rp=raiser?Math.max(4,raiser.pc):20,r=v.cur/v.bb,callers=v.callers;
  if(lvl===1){
   if(eff<=25){const sh=Math.max(4,rp*0.4)/(1+0.3*callers);info.push=sh;if(pE<=sh&&canR)return fin([R(maxTo,1,`Resteal : à ${f1(eff)} BB, on fait tapis par-dessus la relance avec le top ${f1(sh)} %.`)],info);
    const eq=eqOf(700);info.eq=eq;return fin(eq>info.req+0.06+pad&&toCall<0.3*v.stack?[C(1,`Bonne cote : ${pc(eq)} d'équité pour ${pc(info.req)} requis.`)]:[F(1,'Trop faible pour payer ou faire tapis à ce tapis.')],info);}
   const tb=Math.max(2.5,rp*0.16)*(P?P.tb:1);let callP=Math.min(v.isBB?65:45,rp*(v.isBB?1.3:0.6))*(callers?(v.isBB?Math.min(1.35,1+0.15*callers):0.7):1)*Math.max(0.5,Math.min(1.2,3/r))*(P?P.cp:1);
   if(pre){const sb=v.sbAmt>0&&!v.isBB;let tb2=Math.max(2.5,rp*(sb?0.22:0.17)),cp2=v.isBB?Math.min(65,rp*(rp<=20?2:1.3)):Math.min(45,rp*0.6);if(sb)cp2*=0.25;cp2*=(callers?(v.isBB?Math.min(1.35,1+0.15*callers):0.7):1)*Math.max(0.5,Math.min(1.2,3/r));if(v.isBB&&callers)cp2=Math.min(75,cp2);let pD=p,pW=p;
    {const hr=v.hole.map(c=>c>>2).sort((a,b)=>b-a),pr=hr[0]===hr[1],su=(v.hole[0]&3)===(v.hole[1]&3);const prem=(pr&&hr[0]>=10)||(hr[0]===12&&hr[1]===11),strong=(pr&&hr[0]>=9)||(hr[0]===12&&hr[1]>=10);if((prem||(strong&&rp>=25))&&canR)tb2=Math.max(tb2,p);if(prem)pW=Math.min(p,2);/* AK, QQ+ toujours en 3-bet de valeur ; JJ, AQ contre une ouverture large */
     if(v.isBB&&callers&&p>tb2){if(su&&!pr&&hr[0]-hr[1]<=3&&hr[1]>=3)pD=Math.min(p,cp2*0.95);else if(!su&&!pr&&hr[1]<=4&&hr[0]<12)pD=Math.max(p,cp2*1.05);}/* à plusieurs : les assorties connectées se jouent bien, les grosses cartes dépareillées dominées mal */}
    if(p<=tb2&&canR){const sz=v.cur*(v.inPos?3:3.8)+callers*v.cur;if(eff<=40&&sz>0.24*(v.stack+v.bet))out.push(R(maxTo,1,L3(`Tapis direct : à ${f1(eff)} BB, une sur-relance engagerait déjà un quart ou plus de votre tapis, et vous ne pourriez plus vraiment vous coucher. On fait tapis tout de suite.`,`Shove: at ${f1(eff)} BB, a 3-bet would already commit a quarter or more of your stack and you could no longer really fold. Go all-in now.`,`All-in directo: con ${f1(eff)} BB, una resubida ya comprometería un cuarto o más de tu stack y ya no podrías retirarte. All-in ya.`)));else out.push(R(sz,1,tbWhy(pW,rp)));}
    else if(canR&&!callers&&(isAxs(cls)||isSC(cls))&&p>tb2&&p<=Math.max(45,cp2*1.3)&&(v.late||sb||v.isBB)){out.push(R(v.cur*(v.inPos?3:3.8),0.5,'3-bet bluff avec une main qui a du potentiel (as assorti ou connecteurs).'));out.push((pD<=cp2?C:F)(0.5,pD<=cp2?'On paie avec une main jouable.':'Sinon on se couche.'));}
    else if(pD<=cp2)out.push(C(1,`On paie : main dans le top ${f1(cp2)} % qu'on défend${v.isBB?' de la grosse blinde':''} face à une relance à ${f1(r)} BB.`));
    else out.push(F(1,`Hors du top ${f1(cp2)} % qu'on peut défendre face à cette relance.`));return fin(out,info);}
   if(p<=tb&&canR)out.push(R(v.cur*(v.inPos?3:3.6)+callers*v.cur,1,tbWhy(p,rp)));
   else if(p<=callP){if(p>tb&&p<=tb*2.2&&canR&&!callers&&v.late){out.push(R(v.cur*3,P?P.b3:0.2,'3-bet bluff occasionnel en fin de parole.'));out.push(C(P?1-P.b3:0.8,`On paie : main dans le top ${f1(callP)} % qu'on défend face à cette relance.`));}
    else out.push(C(1,`On paie : main dans le top ${f1(callP)} % qu'on défend${v.isBB?' de la grosse blinde':''} face à une relance à ${f1(r)} BB.`));}
   else out.push(F(1,`Hors du top ${f1(callP)} % qu'on peut défendre face à cette relance${callers?' (déjà payée par '+callers+' joueur(s))':''}.`));
   return fin(out,info);}
  // lvl 2 : face à une sur-relance
  if(pre&&lvl===2){const cont=Math.max(9,0.45*openPct(v.k+1,v.hu));
   if(p<=2.3&&canR)out.push(R(eff<45?maxTo:v.cur*2.3,1,'Contre une 3-bet, on relance (4-bet) avec les meilleures mains.'));
   else if(isAxs(cls)&&canR&&eff>=45){out.push(R(v.cur*2.3,0.35,'4-bet bluff avec un as assorti : il bloque les meilleures mains adverses.'));out.push(F(0.65,'Sinon on se couche.'));}
   else if(p<=cont&&toCall<0.3*v.stack&&(v.ip||p<=cont*0.6))out.push(C(1,'On paie la 3-bet avec une main jouable.'));
   else out.push(F(1,'Main pas assez forte contre une sur-relance.'));return fin(out,info);}
  if(p<=3.5&&canR)out.push(R(eff<45?maxTo:v.cur*2.3,1,'Contre une 3-bet, on relance avec les meilleures mains.'));
  else if(p<=9&&toCall<0.25*v.stack)out.push(C(1,'On paie la 3-bet avec une bonne main.'));
  else out.push(F(1,'Main pas assez forte contre une sur-relance.'));
  return fin(out,info);}
 // ---- après le flop ----
 if(!v.simple)return postV2(v,{R,F,C,info,T,toCall,canR,maxTo,needOf,shover,out});
 const eq=eqOf(n>3?450:650);info.eq=eq;const d=draws(v.hole,v.board);info.dr=d;const rel=eq*n;
 const fr=v.stats?v.stats.foldRate:0.45,boost=n===2?Math.max(-0.12,Math.min(0.2,(fr-0.45)*0.7)):0;
 const bet=(f,p,why)=>R(v.cur+f*(T+toCall),p,why);
 if(toCall===0){
  if(eq>0.8||rel>=1.8){out.push(bet(v.st===3?0.85:0.7,0.8,`Main très forte (${pc(eq)} à ${n} joueurs) : on mise gros pour la valeur.`));out.push(C(0.2,'Piège : on laisse miser.'));}
  else if(rel>=1.35){out.push(bet(0.55,0.8,`Main forte (${pc(eq)}, la part équitable est ${pc(1/n)}) : mise de valeur.`));out.push(C(0.2,'Contrôle du pot.'));}
  else if(rel>=1.08&&n===2){out.push(bet(0.4,0.5,'Petite mise de protection.'));out.push(C(0.5,'Main moyenne : on contrôle le pot.'));}
  else if(d.outs>=8&&v.st<3&&n<=3){out.push(bet(0.6,0.55+boost/2,`Semi-bluff : ${drawText(d)} (${d.outs} outs).`));out.push(C(0.45-boost/2,'On prend la carte gratuite.'));}
  else if(v.pfAggr&&v.st===1&&v.firstBet&&n<=3){const p0=n===2?Math.max(0.25,Math.min(0.8,0.55+boost)):0.3;out.push(bet(0.33,p0,`Continuation bet : on a relancé avant le flop${n>2?', mais à '+n+' joueurs on mise moins souvent':''}.`));out.push(C(1-p0,'Pas de continuation sur ce tableau.'));}
  else if(n===2){const p0=Math.max(0.05,Math.min(0.4,(v.st===3?0.2:0.14)+boost));out.push(bet(0.66,p0,'Bluff occasionnel en tête-à-tête.'));out.push(C(1-p0,'Main faible : on parle.'));}
  else out.push(C(1,`Main faible à ${n} joueurs : on parle.`));
  return fin(out,info);}
 const need=v.opps.some(o=>o.allin)||toCall>=v.stack?needOf(shover()):info.req,implied=d.outs>=8&&v.st<3&&!v.opps.every(o=>o.allin)?0.05:0;
 if((eq>0.78||rel>=1.9)&&canR){out.push(R(v.cur*2.8+T*0.3,0.65,`Main très forte (${pc(eq)}) : on relance pour la valeur.`));out.push(C(0.35,'On paie pour garder les bluffs.'));}
 else if(eq+implied>need){out.push(C(1,`On paie : ${pc(eq)} d'équité${implied?' (+ tirage)':''} pour ${pc(need)} requis.`));}
 else out.push(F(1,`Pas assez d'équité : ${pc(eq)} pour ${pc(need)} requis.`));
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
 Object.assign(sess,{dec:0,good:0,nok:0,nmid:0,hands:0,list:[]});const f=MF[fk],N=f.n,cash=me.mode==='c'&&fk!=='x3';
 const bl=cash?me.bl:MLV[0],st=cash?bl[1]*100:(fk==='x3'?500:me.stack);
 const gid=Date.now().toString(36);if(cash&&!bkSit(gid,bl))return;const buyin=!cash&&BK_BUYS.includes(me.buyin)?me.buyin:0;if(buyin&&!bkBuyIn(gid,buyin))return;
 const ids=FACES.ids.filter(x=>x!==me.av);for(let i=ids.length-1;i>0;i--){const j=rint(i+1);[ids[i],ids[j]]=[ids[j],ids[i]];}
 const sks=mSkills(N-1);
 const seats=[{name:me.nick||'Joueur',av:me.av,bot:false,stack:st,buy:1,out:false}];for(let i=1;i<N;i++)seats.push({name:FACES.name(ids[i-1]),av:ids[i-1],bot:true,sk:sks[i-1],stack:st,buy:1,out:false});
 MT={gid,sk:me.skill||'exp',bank:cash,eur:cash,buyin,fk,f,N,cash,speed:fk==='x3'?6:(cash?undefined:(+me.speed||10)),seats,btn:rint(N),h:0,start:st,bl,hist:[],over:null,s:null};mResKey='';
 $('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=false;$('o-voxl').hidden=false;$('chat').hidden=true;$('emos').hidden=true;syncOpts();applyLook();mNewHand();}
// niveaux des robots : un seul niveau, ou un mélange (au moins un de chaque à partir de 3 robots)
function mSkills(k){const m=me.skill||'exp';if(m!=='mix')return Array(k).fill(m);
 const base=['deb','reg','exp'],a=[];for(let i=0;i<k;i++)a.push(i<3&&k>=3?base[i]:base[rint(3)]);for(let i=a.length-1;i>0;i--){const j=rint(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function mNovCtx(v){return{hole:v.hole,board:v.board,st:v.st,toCall:v.toCall,T:v.pot,stack:v.stack,maxTo:v.bet+v.stack,minTo:v.minTo,canR:v.stack>v.toCall&&v.opps.some(o=>!o.allin),bb:v.bb,cur:v.cur,n:v.n,
 eqR:it=>eqMulti(v.hole,v.board,v.opps.map(()=>UNIW),it)};}
// ---- sauvegarde de la partie (reprise après un rechargement de la page) ----
let mSaveT=null;
function mSave(){if(!MT||MT.club)return;clearTimeout(mSaveT);mSaveT=setTimeout(()=>{if(!MT)return;try{
 localStorage.setItem('hu-mt',JSON.stringify({at:Date.now(),T:MT,sess:{dec:sess.dec,good:sess.good,nok:sess.nok||0,nmid:sess.nmid||0,hands:sess.hands,list:sess.list}},(k,v)=>v instanceof Set?{__set:[...v]}:k==='f'&&v&&v.paid?undefined:v));}catch(e){}},150);}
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
 el.hidden=false;el.innerHTML=`📐 ${L3('Cote du pot','Pot odds','Cuota del bote')} <b>${(Math.round(r*10)/10).toLocaleString(typeof APP_LANG!=='undefined'&&APP_LANG==='en'?'en-GB':'fr-FR')} ${L3('contre','to','a')} 1</b> · ${L3('payer','call','pagar')} ${mAmt(c,s.bb)} ${L3('pour gagner','to win','para ganar')} ${mAmt(P,s.bb)} · ${L3('il vous faut','you need','necesitas')} <b>${need} %</b> ${L3('de chances','equity','de probabilidad')}`;}
const mAmt=(v,bb)=>me.inBB&&bb?(Math.round(v/bb*10)/10).toLocaleString('fr-FR')+' BB':fmt(v);
function mStop(){{const rb=$('rbuy');if(rb)rb.hidden=true;}if(MT&&MT.bank)try{bkLeave(MT);}catch(e){}mForget();clearTimeout(mBotT);clearTimeout(mNextT);MT=null;$('game').classList.remove('multi','elim');$('emos').hidden=false;$('mseats').innerHTML='';}
function mNewHand(){if(!MT||MT.over||MT.view)return;const T=MT;if(T.s&&T.s.phase==='bet')return;clearTimeout(mNextT);if(T.club&&T.club.host&&typeof clOffline==='function'&&clOffline()){mNextT=setTimeout(()=>{if(MT===T)mNewHand();},1500);return;}
 if(T.club&&T.club.host){if(T.mtt){if(!mtHand(T)){mRender();return;}}else{clKickApply(T);if(T.over){mRender();return;}clSeatNew(T);}}
 if(T.club&&T.club.host&&clPrep(T)){T.wantNext=true;mRender();return;}T.wantNext=false;
 if(T.bank&&!T.club){const x0=T.seats[0];if(!x0.out&&x0.stack<T.bl[1]){mRender();bkRbShow(T);return;}}if(T.bank&&!T.club&&!bkHand(T)){setTimeout(()=>{alert(L3('Votre bankroll ne suffit plus pour vous recaver à cette table. Vous quittez la table : choisissez une table moins chère, ou revenez récupérer vos euros gratuits du jour.','Your bankroll is no longer enough to rebuy at this table. You leave the table: pick a cheaper table, or come back for your free daily money.','Tu bankroll ya no alcanza para recomprar en esta mesa. Dejas la mesa: elige una mesa más barata, o vuelve a recoger tu dinero gratis del día.'));const q=$('quit');q.dataset.ok='1';q.click();delete q.dataset.ok;},400);return;}
 if(T.cash)for(const x of T.seats){const full=T.bl[1]*(T.cave||100);if(!x.out&&x.stack<T.bl[1]){if(T.club&&T.pre&&!x.bot){if(x.rbReq){x.stack=full;x.buy++;delete x.rbReq;delete x.sit0;(T.hist=T.hist||[]).unshift(`${x.name} se recave.`);}else x.sit0=true;}else{x.stack=full;x.buy++;}}else if(x.top&&!x.out&&x.stack<full){const add=full-x.stack;x.stack=full;x.buy=Math.round((x.buy+add/full)*1000)/1000;(T.hist=T.hist||[]).unshift(`${x.name} recharge son tapis à ${T.cave||100} BB (+${fmt(add)}).`);}delete x.top;}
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
 const live=live0.filter(j=>s.hole[j]);if(!live.length){clVoidHand(T,"Main annulée : aucun joueur n'a dévoilé ses cartes. Les mises sont rendues.");return;}const sc={};for(const j of live0)sc[j]=s.hole[j]?evalHand(s.hole[j].concat(s.board)):-1;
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
 // observations par siège (après le flop) : le Champion s'en sert pour exploiter les adversaires
 try{for(const e of s.log){if(!(e.st>0)||!T.seats[e.p])continue;const q=T.seats[e.p].ps||(T.seats[e.p].ps={f:0,ff:0,a:0,ag:0});if(e.lvl>0){q.f++;if(e.a==='f')q.ff++;}q.a++;if(e.a==='r')q.ag++;}}catch(e){}
 if(!T.seats[0].bot&&(solo||T.club)){try{const r=recHand(T,s,sess.list);if(r)s.rid=r.id;}catch(e){}}
 try{funStats(T,s);}catch(e){}
 const r=s.res,main=r.pots.filter(p=>!p.solo)[0]||r.pots[0],nm=j=>j===0&&!T.club?'Vous':T.seats[j].name;
 s.elim=[];if(!T.cash){const busted=s.dealt.filter(j=>T.seats[j].stack===0).sort((a,b)=>s.startStack[b]-s.startStack[a]);const before=mAlive().length;
  const bz=busted.filter(j=>!clRbOffer(T,j,s.lv));
  bz.forEach((j,k)=>{T.seats[j].out=true;T.seats[j].place=before-bz.length+1+k;s.elim.push(j);});
  const al=mAlive();if(T.mtt){}else if(T.club){if(al.length===1&&!T.seats.some(x=>x.offer))T.over={place:T.seats[0].place||1,win:!T.seats[0].out,lost:!!T.seats[0].out};}else if(T.seats[0].out)T.over={place:T.seats[0].place,lost:true};else if(al.length===1)T.over={place:1,win:true};if(T.over&&T.buyin)bkPrize(T);}
 const desc=r.sd?main.win.map(j=>describe(r.sc[j],best5(s.hole[j].concat(s.board)).five)).join(' / '):'';
 T.hist.unshift(`Main ${s.h} — ${main.win.map(nm).join(' et ')} ${main.win.length>1?'partagent':main.win[0]===0&&nm(0)==='Vous'?'gagnez':'gagne'} ${fmt(r.T)}${r.sd?' avec '+desc:' (tout le monde se couche)'}${s.elim.length?' · éliminé(s) : '+s.elim.map(j=>T.seats[j].name+' ('+T.seats[j].place+'e)').join(', '):''}`);
 if(T.mtt&&T.club&&T.club.host)mtReport();
 if(!T.club&&T.over&&!T.recCtx){const pl=T.over.place||1,ctx={fmt:T.fk,gid:T.gid,mode:'t',skill:T.sk||me.skill||'exp',place:pl,N:T.N,win:!!T.over.win,itm:pl<=T.f.paid.length,hands:s.h};try{ctx._R=progRecord(ctx,sess.list);repsSave(ctx,ctx._R);}catch(e){}T.recCtx=ctx;try{mSave();}catch(e){}}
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
function mStep(){mRender();const T=MT,s=T&&T.s;if(!s||s.phase!=='bet'||s.toAct<0)return;if(T.club&&T.club.host&&typeof clOffline==='function'&&clOffline()){clearTimeout(mBotT);mBotT=setTimeout(()=>{if(MT===T)mStep();},1500);return;}/* hôte coupé du réseau : la partie attend, elle ne continue pas en solo */clearTimeout(mBotT);/* ne pas annuler le déroulé d'un tapis */const i=s.toAct;
 if(i===0&&!T.seats[0].bot&&!window.__mfast){const k=T.gid+'-'+s.h+'-'+s.street;if(mStep.tk!==k){mStep.tk=k;if(window.scrollY>60)try{window.scrollTo({top:0,behavior:'smooth'});}catch(e){}}}/* à votre tour : on remonte pour voir les adversaires et leurs mises */if(!T.seats[i].bot){if(T.club&&(T.seats[i].rem||(i===0&&T.club.host))){const x=T.seats[i];if(x.tb==null)x.tb=MTB;mBotT=setTimeout(()=>{if(MT===T&&T.s===s&&s.toAct===i&&s.phase==='bet'){const L=mLegalFor(i);mAct(i,L.toCall?'f':'k');}},x.away?(Date.now()-(x.awSince||(x.awSince=Date.now()))<20000?12000:800):(delete x.awSince,(((T.rules&&T.rules.tm)||60)+x.tb)*1000+1500));}return;}
 const fast=s.folded[0]||T.seats[0].out;mBotT=setTimeout(()=>{if(MT!==T||T.s!==s||s.toAct!==i||s.phase!=='bet')return;
  let o;try{const v=mView(i);v.simple=T.seats[i].sk==='reg'||T.seats[i].sk==='old';v.pro=T.seats[i].sk==='pro';o=skillPick(T.seats[i].sk||'exp',()=>policyM(v),()=>novicePol(mNovCtx(v)));}catch(e){window.__merr=(window.__merr||0)+1;window.__merrMsg=e.message+' '+(e.stack||'').split('\n')[1];o={a:'k'};}mAct(i,o.a,o.to);},window.__mfast?1:fast?260+Math.random()*200:650+Math.random()*750);}
// ---------- côté joueur ----------
const mMyTurn=()=>!!MT&&MT.s&&MT.s.phase==='bet'&&MT.s.toAct===0;
let mCoachPol=null;
function mHuman(a,to){if(!mMyTurn())return;const s=MT.s,Lh=mLegalFor(0);
 if((me.coach||MT.club)&&mCoachPol&&mCoachKey===s.h+'-'+s.n){const vd=verdict(mCoachPol,a,to);vd.st=s.street;coachVd=vd;sess.dec++;if(vd.lvl==='ok'){sess.good++;sess.nok=(sess.nok||0)+1;}else if(vd.lvl==='mid'){sess.good+=0.5;sess.nmid=(sess.nmid||0)+1;}sess.list.push({gid:MT.gid,h:s.h,st:s.street,a,x:to,vd,help:!!hintOn,hole:s.hole[0].slice(),board:s.board.slice(),ai:a==='c'&&(Lh.toCall>=MT.seats[0].stack||s.dealt.some(j=>j&&s.allin[j]&&!s.folded[j])),w:decW(a,to,Lh.toCall,MT.seats[0].stack)});}
 if(MT.view){clubSendAct(a,to);MT.s.toAct=-2;mRender();return;}mAct(0,a,to);}
function mCoachCompute(){if(!(me.coach||(MT&&MT.club))||!mMyTurn())return;const s=MT.s,key=s.h+'-'+s.n;if(key===mCoachKey)return;mCoachKey=key;mCoachPol=null;hintOn=false;
 setTimeout(()=>{if(mCoachKey!==key||!mMyTurn())return;try{mCoachPol=policyM(Object.assign(mView(0),{coach:true}));}catch(e){mCoachPol=null;}mRenderCoach();},20);}
const MANG=N=>{const g=Math.max(360/N,50),sp=N>2?(360-2*g)/(N-2):0;return[...Array(N)].map((_,j)=>(j===0?90:90+g+(j-1)*sp)*Math.PI/180);};
function mSeatXY(j,N,f){const a=MANG(N)[j],port=matchMedia('(orientation:portrait) and (max-width:760px)').matches,tiny=matchMedia('(orientation:landscape) and (max-height:380px)').matches;const rx=(port?41:tiny?39:45)*f,ry=(port?44:tiny?40:42)*f;const y=50+ry*Math.sin(a);return[50+rx*Math.cos(a),port&&f===1?Math.max(y,13):y];}
function mRender(){const T=MT;if(!T||!$('game').classList.contains('on'))return;if(T.pre)try{bkClubTick(T);}catch(e){}try{bkRbCheck(T);}catch(e){}{const mm=$('memos');if(mm&&mm.hidden){mm.hidden=false;memoInit();}}const s=T.s;if(!s)return;mSave();applyLook();const N=T.N,nm=j=>T.seats[j].name;if(T.club&&T.club.host)clubPush();
 const al=mAlive().length;
 const lv=T.cash?`<span>Blindes <b>${T.eur?eurBl([s.sb,s.bb]):s.sb+'/'+s.bb}</b></span><span>Main <b>${s.h}</b> · cash</span><span>Résultat <b>${(()=>{const d=T.seats[0].stack+(s.phase==='done'?0:s.contrib[0])-T.seats[0].buy*T.bl[1]*(T.cave||100);return(d>=0?'+':'')+fmt(d)+' ('+(d>=0?'+':'')+f1(d/T.bl[1])+' BB)';})()}</b></span>`
  :`<span>${L3('Blindes','Blinds','Ciegas')} <b>${fmt(s.sb)}/${fmt(s.bb)}</b>${s.ante?' · ante '+fmt(s.ante)+(s.bbA?' (BB)':''):''}</span><span>${L3('Main','Hand','Mano')} <b>${s.h}</b>${T.club?'':' · '+T.f.name}</span>${T.mtt||T.cash?'':`<span>${(()=>{const L=T.lvs||MLV;if(mLvN(T,s.h-1)>=L.length-1)return L3('Dernier niveau','Last level','Último nivel');if(T.lvM>0&&T.t0){const r=Math.max(0,T.lvM*60000-((Date.now()-T.t0)%(T.lvM*60000))),m=Math.ceil(r/60000);return L3('Hausse dans ','Blinds up in ','Suben en ')+m+' min';}const n=(T.speed||me.speed)-((s.h-1)%(T.speed||me.speed));return L3('Hausse dans ','Blinds up in ','Suben en ')+n+' '+(n>1?L3('mains','hands','manos'):L3('main','hand','mano'));})()}</span>`}<span class="lx">${L3('Joueurs','Players','Jugadores')} <b>${al}/${N}</b></span><span class="lx">${L3('Payés','Paid','Pagados')}${L3(' : ',': ',': ')}${T.f.paid.map((p,k)=>mtOrd(k+1)+' '+p+L3(' %','%',' %')).join(', ')}</span>`;
 $('info').innerHTML=lv+(sess.dec&&!T.club?`<span class="lx">Coach : <b>${Math.round(sess.good/sess.dec*100)} %</b> de bonnes décisions</span>`:'')+(T.mtt?`<span class="lbs"><button type="button" class="chip lgb" id="lgm">🏆 ${L3('Tournoi','Tournament','Torneo')}</button><button type="button" class="chip lgb" id="lgtv">📺 Télé</button></span>`:'')+(T.club&&!T.mtt?`<span class="lbs"><button type="button" class="chip lgb" id="lgb">💰 Les comptes</button><button type="button" class="chip lgb" id="lgtv">📺 Télé</button>${T.club.host&&!T.over?' <button type="button" class="chip lgb" id="lgp">👥 Joueurs</button>':''}${T.club.host&&!T.over?' <button type="button" class="chip lgb" id="lge">Terminer la partie</button>':''}</span>`:'');
 if(T.mtt){$('lgm').onclick=()=>mtUI(true);$('lgtv').onclick=tvHelp;clOfferUI();mtChip();}else if(T.club){$('lgb').onclick=clLedgerOpen;$('lgtv').onclick=tvHelp;if($('lge'))$('lge').onclick=clubEnd;if($('lgp'))$('lgp').onclick=clPlayersOpen;const lg=$('ledger');if(lg&&lg.classList.contains('on'))clLedgerOpen();clOfferUI();}
 {const won=s.phase==='done'&&s.res.pots.some(p=>p.win.includes(0));sndTrack({h:'m'+s.h,log:s.log,nlog:s.log.length,nb:s.board.length,hole:!!s.hole[0]&&!T.seats[0].out,done:s.phase==='done',win:won,inHand:!!s.hole[0]&&!s.folded[0],turn:mMyTurn(),cat:s.hole[0]&&s.board.length>=3&&!s.folded[0]?best5(s.hole[0].concat(s.board)).v>>20:null});}
 const sd=s.res&&s.res.sd;let hl=null;if(sd){const mp=s.res.pots[0];const w=mp.win[0];hl=new Set(best5(s.hole[w].concat(s.board)).five);}
 const cls=x=>hl?(hl.has(x)?'hl':'dim'):'';
 // animations : une clé par événement ; tant qu'elle est récente, on garde l'animation (retard négatif si l'écran est redessiné)
 const msW=$('mseats').clientWidth||600,msH=$('mseats').clientHeight||400,AN=mRender.an||(mRender.an=new Map());if(AN.size>300)AN.clear();
 const an=(key,delay=0,dur=650)=>{const now=performance.now();let t=AN.get(key);if(t==null){t=now;AN.set(key,t);}const el=now-t;return el>delay+dur?null:Math.round(delay-el);};
 const off=(ax,ay,bx,by)=>`--dx:${Math.round((ax-bx)/100*msW)}px;--dy:${Math.round((ay-by)/100*msH)}px`;
 const mRk=(!T.cash&&T.s)?(()=>{const A=T.seats.map((x,j)=>[j,x]).filter(([j,x])=>!x.out).sort((a,b)=>(b[1].stack+(T.s.contrib&&T.s.contrib[b[0]]||0))-(a[1].stack+(T.s.contrib&&T.s.contrib[a[0]]||0)));const v0=A.length?A[0][1].stack+(T.s.contrib&&T.s.contrib[A[0][0]]||0):0;return A.length>2&&A.some(([j,x])=>x.stack+(T.s.contrib&&T.s.contrib[j]||0)!==v0)?new Map(A.map(([j],k)=>[j,k+1])):null;})():null;
 let html='';for(let j=0;j<N;j++){const x=T.seats[j],[px,py]=mSeatXY(j,N,1),dealt=s.dealt.includes(j),fold=s.folded[j]&&dealt;
  const showC=j===0?s.hole[0]:(sd&&s.res.shown.includes(j))||(s.vsh&&s.vsh.includes(j))||(s.runout&&!s.folded[j])?s.hole[j]:null;
  const cards=x.out?'':j===0&&s.hole[0]?s.hole[0].map(c=>cardEl(c,cls(c))).join(''):showC?showC.map(c=>cardEl(c,cls(c))).join(''):dealt&&!s.folded[j]?cardEl(null)+cardEl(null):'';
  const last=s.phase!=='done'&&!s.runout?s.log.filter(e=>e.p===j&&e.st===s.street).slice(-1)[0]:null,tag=last?tagOf(last,s.bb):'';
  const win=s.phase==='done'&&s.res.pots.some(p=>p.win.includes(j)&&!p.solo||(!s.res.sd&&p.win.includes(j)));
  const turn=s.phase==='bet'&&s.toAct===j;
  const pill=j===0&&s.hole[0]&&!s.folded[0]&&!x.out&&me.showHand!==false?handPill(s.hole[0],s.board,s.h):'';
  const dd=dealt&&cards&&!x.out?an('d'+s.h+'-'+j,((j-s.btn-1+2*N)%N)*70,450):null;
  html+=`<div class="ms${j===0?' me':''}${py<14?' tp':''}${fold?' fold':''}${x.out?' out':''}" data-j="${j}" style="left:${px}%;top:${py}%"><div class="mc${dd!=null?' dl':''}${showC&&j!==0?' up':''}" style="${dd!=null?off(50,48,px,py)+';animation-delay:'+dd+'ms':''}">${cards}${pill}</div><div class="pod${turn?' turn':''}${win?' win':''}"><div class="ava">${turn&&T.club&&!x.bot&&s.turnAt?`<i class="tmr" data-t="${s.turnAt}" data-l="${(T.rules&&T.rules.tm)||60}" data-b="${x.tb==null?MTB:x.tb}"></i>`:''}${T.cash&&T.club&&x.away&&x.rem&&!x.out?'<i class="sitout">absent</i>':''}${T.club&&!x.bot&&j!==0&&!x.out?`<i class="con ${x.away?'off':'ok'}" title="${x.away?L3('Connexion perdue','Connection lost','Conexión perdida'):L3('Connecté','Connected','Conectado')}"></i>`:''}${FACES.svg(x.av)}${x.sk?`<b class="lvb lv-${x.sk}" title="${SKN[x.sk]}">${SKS[x.sk]}</b>`:''}${(()=>{const v=j===0&&!T.club?myLvl():+x.lv||0;return v>0&&!x.bot?`<b class="plv" title="${L3('Niveau','Level','Nivel')} ${v}">⭐${v}</b>`:'';})()}</div><div class="plate">${!T.cash&&!x.out&&mRk&&mRk.get(j)?`<b class="rk${mRk.get(j)===1?' r1':''}" title="${L3('Classement','Ranking','Clasificación')}">${mRk.get(j)}${L3(mRk.get(j)===1?'er':'e','','º')}</b>`:''}<span class="nk"></span><span class="st">${x.out?(T.mtt?(()=>{const g=typeof MTC==='object'&&MTC&&MTC.S&&x.mc&&MTC.S.P[x.mc];return g&&g.o?mtOrd(g.o):'—';})():x.place?x.place+'e':'—'):s.allin[j]&&s.phase!=='done'?'TAPIS':mAmt(x.stack,s.bb)}</span></div>${tag?`<div class="tag">${tag}</div>`:''}${s.btn===j?'<div class="dealer" title="Bouton">D</div>':''}</div></div>`;
  if(j===0&&s.phase==='done'&&!T.cash&&s.elim&&s.elim.length){const left=T.seats.filter(y=>!y.out).length,esc=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');html+=`<div class="melim">${s.elim.map(e=>{const pl=T.seats[e].place,o=pl+L3(pl===1?'re':'e',pl%10===2&&pl!==12?'nd':pl%10===3&&pl!==13?'rd':'th','º'),you=e===0&&!T.club;return`💥 ${you?L3(`Vous sortez à la <b>${o} place</b>`,`You finish <b>${o}</b>`,`Terminas en <b>${o} lugar</b>`):L3(`<b>${esc(T.seats[e].name)}</b> sort à la <b>${o} place</b>`,`<b>${esc(T.seats[e].name)}</b> finishes <b>${o}</b>`,`<b>${esc(T.seats[e].name)}</b> termina en <b>${o} lugar</b>`)}`;}).join('<br>')}${left>1?`<small>${L3(`Il reste ${left} joueurs`,`${left} players left`,`Quedan ${left} jugadores`)}</small>`:''}</div>`;}
  if(turn&&T.club&&!x.bot&&j!==0&&!x.out){const nm=String(x.name||'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');html+=`<div class="mwait${x.away?' off':''}">${x.away?'📶 '+L3(`${nm} a perdu la connexion : on l'attend quelques secondes…`,`${nm} lost connection: waiting a few seconds…`,`${nm} perdió la conexión: lo esperamos unos segundos…`):'⏳ '+L3(`En attente de ${nm}…`,`Waiting for ${nm}…`,`Esperando a ${nm}…`)}</div>`;}
  if(s.bet[j]>0&&s.phase!=='done'){const[bx,by]=mSeatXY(j,N,0.6),ba=an('c'+s.h+'-'+s.street+'-'+j+'-'+s.bet[j],0,380);html+=`<div class="bet mbet${ba!=null?' cin':''}" style="left:${bx}%;top:${by}%;${ba!=null?off(px,py,bx,by)+';animation-delay:'+ba+'ms':''}"><span class="stackc"><i></i><i></i><i></i></span>${mAmt(s.bet[j],s.bb)}</div>`;}}
 if(s.phase==='done'){const ws=[...new Set(s.res.pots.flatMap(p=>p.win))];for(const w of ws){const[wx,wy]=mSeatXY(w,N,1),pa=an('w'+s.h+'-'+w,350,750);if(pa!=null)html+=`<div class="potfly" style="left:${wx}%;top:${wy}%;${off(50,36,wx,wy)};animation-delay:${pa}ms"><span class="stackc"><i></i><i></i><i></i></span></div>`;}}
 $('game').classList.toggle('elim',!!(T.seats[0].out&&!T.over));const ms=$('mseats');ms.innerHTML=html;if(T.club&&typeof clTick==='function')clTick();[...ms.querySelectorAll('.ms .nk')].forEach((el,j)=>el.textContent=T.seats[j].name);
 $('board').innerHTML=[0,1,2,3,4].map(k=>{if(s.board[k]===undefined)return'<div class="cd slot"></div>';const fa=an('b'+s.h+'-'+k,k<3?k*110:0,420);const h=cardEl(s.board[k],cls(s.board[k])+(fa!=null?' flp':''));return fa!=null?h.replace('<div ','<div style="animation-delay:'+fa+'ms" '):h;}).join('');
 const P=mPot(s),inPot=P-s.bet.reduce((a,b)=>a+b,0);$('pot').innerHTML=`<span class="stackc"><i></i><i></i><i></i></span>Pot ${mAmt(s.phase==='done'?s.res.T:P,s.bb)}`;
 let msg='';if(s.phase==='done'){const p0=s.res.pots[0];msg=p0.win.length>1?'Pot partagé':(p0.win[0]===0?'Vous gagnez ':nm(p0.win[0])+' gagne ')+fmt(s.res.T);}
 else if(s.runout)msg='Tapis et suivi : on retourne les cartes…';else if(s.toAct===0)msg=STN[s.street]+' · à vous de jouer'+(s.pos[0]?' · '+(MPOS_FR[s.pos[0]]||s.pos[0]):'');
 else if(s.toAct<0)msg=s.toAct===-2?'Coup envoyé…':'';else if(T.seats[0].out||!s.dealt.includes(0))msg=(T.seats[0].out?'Vous êtes éliminé · ':'Vous regardez · ')+nm(s.toAct)+' réfléchit…';else if(s.folded[0])msg='Vous êtes couché · '+nm(s.toAct)+' réfléchit…';else msg=nm(s.toAct)+' réfléchit…';
 if(T.club&&T.seats.some(x=>x.offer))msg=T.seats[0].offer?'À vous de choisir…':'En attente des recaves / add-on…';else if(s.phase==='ended')msg='Partie terminée';
 if(s.mpw&&s.phase==='bet')msg=s.mpw==='deal'?'🔒 Distribution sécurisée des cartes…':s.mpw==='sd'?'🔒 Abattage : les joueurs dévoilent leurs cartes…':'🔒 On retourne les cartes…';
 $('msg').textContent=msg;
 const ov=$('over');if(T.club&&T.over&&!T.mtt){ov.classList.add('on');const w=T.over.win;ov.innerHTML=`<div class="ovl"><h2>${T.over.ended?'Fin de la partie':w?'Victoire ! 🏆':'Partie terminée'}</h2><p class="note"></p>${clLedgerHTML(T)}${funAwardsHTML(T)}<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:10px"><button class="big b-gold" id="m-rep" style="max-width:240px">📋 Mon bilan</button>${T.club.host?`<button class="big b-gold" id="m-again" style="max-width:240px">🔁 ${L3('Revanche','Rematch','Revancha')}</button>`:`<button class="big b-gold" id="m-rv" style="max-width:240px">🔁 ${L3('Je veux une revanche','I want a rematch','Quiero la revancha')}</button>`}<button class="big b-dark" id="m-menu" style="max-width:200px">Menu</button></div></div>`;ov.querySelectorAll('.rv[data-rid]').forEach(b=>b.onclick=()=>showReplay(handById(b.dataset.rid)));
  const win=T.seats.find(x=>!x.out&&!T.over.ended);ov.querySelector('p').textContent=fixPl(T.over.ended?`Partie arrêtée après ${s.h} mains.`:`${win?win.name+' remporte le tournoi':'Tournoi terminé'} en ${s.h} mains.`);
  if($('m-again'))if($('m-again'))$('m-again').onclick=()=>clubNewGame();if(typeof frRvBind==='function')frRvBind(T);$('m-rep').onclick=()=>clubReport(T,true);$('m-menu').onclick=()=>$('quit').click();if(!CLREP_CTX.has(T.gid)||!CLREP_CTX.get(T.gid)._R)clubRecord(T);if(T.club.host&&typeof cbResult==='function')try{cbResult(T);}catch(e){}if(!CLREP.has(T.gid))setTimeout(()=>{if(MT&&MT.gid===T.gid&&!CLREP.has(T.gid))clubReport(MT);},1200);}
 else if(T.club&&!T.mtt&&T.seats[0].out&&!CLREP.has(T.gid)&&s.phase==='done'){setTimeout(()=>{if(MT&&MT.gid===T.gid&&!CLREP.has(T.gid))clubReport(MT);},1500);}
 else if(T.over&&T.showOver){ov.classList.add('on');const pl=T.over.place,paid=pl<=T.f.paid.length;
  ov.innerHTML=`<h2>${T.over.win?'Victoire ! 🏆':paid?'Dans l\'argent !':'Éliminé'}</h2><p></p><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button class="big b-gold" id="m-again" style="max-width:240px">Rejouer</button><button class="big b-dark" id="m-menu" style="max-width:200px">Menu</button></div>`;
  ov.querySelector('p').textContent=fixPl(T.over.win?`Vous remportez la partie (${T.f.name}) en ${s.h} mains, avec ${T.f.paid[0]} % des gains.`:`Vous terminez ${pl}e sur ${N}${paid?' : '+T.f.paid[pl-1]+' % des gains':''}, après ${s.h} mains.`);
  if(T.club&&!T.club.host)$('m-again').hidden=true;else if(T.club)$('m-again').textContent='Nouvelle partie';$('m-again').onclick=()=>T.club?clubNewGame():mStart(T.fk);$('m-menu').onclick=()=>$('quit').click();
  if(!T.reported&&!T.club){T.reported=true;mSave();const ctx=T.recCtx||{fmt:T.fk,gid:T.gid,mode:'t',skill:T.sk||me.skill||'exp',place:pl,N,win:!!T.over.win,itm:paid,hands:s.h};setTimeout(()=>{if(MT===T)showReport(ctx,sess.list,()=>mStart(T.fk),()=>$('quit').click());},700);}}else ov.classList.remove('on');
 const my=mMyTurn(),done=s.phase==='done';$('acts').hidden=done;for(const id of['a-f','a-c','a-r'])$(id).disabled=!my;$('rz').style.visibility=my?'visible':'hidden';
 if(my){const L=mLegalFor(0);$('a-c').textContent=L.canCheck?'Parole':'Suivre '+mAmt(L.toCall,s.bb)+(L.toCall>=T.seats[0].stack?' (tapis)':'');$('a-r').disabled=!L.canRaise;$('rz').style.visibility=L.canRaise?'visible':'hidden';
  mOdds(L,s);const sl=$('slider'),key='m'+s.h+'-'+s.n;if(key!==mLastKey){mLastKey=key;sl.min=L.min;sl.max=L.max;sl.step=1;sl.value=L.min;}$('slider').oninput();}
 else{$('a-c').textContent='Parole';$('a-r').textContent='Relancer';mOdds(null);}renderPre(my);
 $('hist').innerHTML='';for(const h of T.hist.slice(0,40)){const li=document.createElement('li');li.textContent=h;$('hist').appendChild(li);}
 mRenderResult();mCoachCompute();mRenderCoach();}
function mRenderResult(){const T=MT,s=T.s,el=$('result');if(s.phase!=='done'||(T.club&&T.over&&!T.mtt)||(T.over&&T.showOver&&!T.mtt)){el.hidden=true;mResKey='';clearInterval(mNextT);return;}
 const key='m'+s.h+'-'+(s.vsh||[]).length;if(mResKey===key&&!el.hidden)return;mResKey=key;el.hidden=false;const sd2=$('side2');if(sd2&&sd2.scrollHeight>sd2.clientHeight)sd2.scrollTop=0;
 const r=s.res,esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),nm=j=>j===0?'Vous':esc(T.seats[j].name),box=[];
 const p0=r.pots[0],cv=x=>x.map(c=>cardEl(c)).join(''),meW=r.pots.some(p=>p.win.includes(0));
 box.push(`<div class="rs-head"><span class="rs-t">${meW&&p0.win.length===1?'🏆 Vous gagnez':p0.win.length>1?'🤝 Pot partagé':nm(p0.win[0])+' gagne'}</span><span class="rs-amt${meW?' up':''}">${meW&&p0.win.length===1?'+':''}${fmt(r.T)}</span></div>`);
 try{box.push(funNote(T,s));funBig(T,s);memoAfterHand(T,s);const mw=(r.pots.filter(p=>!p.solo)[0]||p0).win;if(T.over&&T.over.win&&!T.cash&&!T.over.ended)setTimeout(()=>funRain(1),300);else if(mw.length===1&&mw[0]===0&&r.T>=40*s.bb)setTimeout(()=>funRain(0),200);}catch(e){}
 const more=[];
 if(r.sd){const b={};for(const j of r.shown){b[j]=best5(s.hole[j].concat(s.board));}
  const contested=r.pots.filter(p=>!p.solo);const mp=contested[0]||p0,w=mp.win[0],losers=mp.el.filter(j=>!mp.win.includes(j)).sort((a,c)=>r.sc[c]-r.sc[a]);
  const why=mp.win.length>1?'Même main de 5 cartes : le pot est partagé.':losers.length?whyWins(r.sc[w],r.sc[losers[0]],b[w].five,b[losers[0]].five):'';
  const order=r.shown.slice().sort((a,c)=>r.sc[c]-r.sc[a]);
  box.push('<div class="rs-ps">'+order.map(j=>{const win=r.pots.some(p=>p.win.includes(j)&&!p.solo);return `<div class="rs-p${win?' w':''}${j===0?' me':''}"><span class="rs-n">${nm(j)}</span><span class="rs-c">${cv(s.hole[j])}</span><span class="rs-h">${describe(r.sc[j],b[j].five)}</span>${win?'<span class="rs-b">GAGNE</span>':''}</div>`;}).join('')+'</div>');
  if(why)box.push(`<p class="rs-why">${why}</p>`);
  if(contested.length>1)box.push(`<p class="rs-why sm">${contested.map((p,k)=>`${k?'Pot secondaire '+k:'Pot principal'} : ${fmt(p.amt)} → ${p.win.map(nm).join(' et ')}`).join(' · ')}</p>`);
  for(const j of order){const cat=r.sc[j]>>20;more.push(`<div class="hand${r.pots.some(p=>p.win.includes(j)&&!p.solo)?' w':''}"><div class="mini">${sortFive(b[j].five).map(x=>cardEl(x)).join('')}</div><div><div class="who">${nm(j)} : ses 5 meilleures cartes</div><div class="ex">${CATN[cat]} = ${CATX[cat]}</div></div></div>`);}
  const cats=new Set(order.map(j=>r.sc[j]>>20));more.push(`<p class="note">On garde toujours la meilleure combinaison de 5 cartes parmi ses 2 cartes et les 5 du tableau. Ordre des mains, de la plus faible à la plus forte :</p><div class="ladder">${CATN.map((n2,i)=>`<span class="${cats.has(i)?'on':''}">${n2}</span>`).join('')}</div>`);}
 else{const w=r.w;box.push(`<p class="rs-why">${w===0?'Tout le monde s\'est couché : le pot est pour vous.':nm(w)+' remporte le pot : '+(s.folded[0]?'vous vous êtes couché.':'tout le monde s\'est couché.')}</p>`);
  if(w!==0&&!T.club&&s.hole[w]){const bd=s.board,b5=bd.length>=3?best5(s.hole[w].concat(bd)):null;box.push(`<div class="rs-ps"><div class="rs-p"><span class="rs-n">${nm(w)} avait</span><span class="rs-c">${cv(s.hole[w])}</span><span class="rs-h">${b5?describe(b5.v,b5.five):'Main de départ'}</span><span class="rs-b ghost">révélé</span></div></div>`);}}
 if(T.club&&s.vsh){const V=s.vsh.filter(j=>j!==0&&s.hole[j]);if(V.length)box.push('<div class="rs-ps">'+V.map(j=>`<div class="rs-p vsh"><span class="rs-n">${nm(j)}</span><span class="rs-c">${cv(s.hole[j])}</span><span class="rs-h">montre ses cartes 👀</span></div>`).join('')+'</div>');}
 if(T.club&&!T.over&&s.dealt.includes(0)&&s.hole[0]&&!(r.sd&&r.shown.includes(0)))box.push((s.vsh||[]).includes(0)?'<p class="note vshok">✓ Vos cartes sont montrées à la table.</p>':`<button type="button" class="chip vshb" id="m-show">👁 Montrer mes cartes</button>`);
 if(s.elim.length)box.push(`<p class="rs-why sm">Éliminé(s) : ${s.elim.map(j=>nm(j)+' ('+T.seats[j].place+'e)').join(', ')}</p>`);
 if(me.coach&&!T.club){const L=sess.list.filter(x=>x.h===s.h&&x.gid===T.gid);if(L.length){const wi=Math.max(0,L.findIndex(x=>x.vd.lvl==='bad')>=0?L.findIndex(x=>x.vd.lvl==='bad'):L.findIndex(x=>x.vd.lvl!=='ok'));const op=L.some(x=>x.vd.lvl!=='ok')?wi:-1;box.push(`<div class="rs-co vxh"><span class="rs-cl">Coach</span>${L.map((x,k)=>`<button type="button" class="rs-k ${x.vd.lvl}${k===op?' on':''}" data-k="${k}">${x.vd.lvl==='ok'?'✓':x.vd.lvl==='mid'?'≈':'✗'} ${STN[x.st]}</button>`).join('')}${voxHandBtn(L)}</div><div class="rs-expw">${op>=0?vdExpHTML(L[op]):'<p class="rs-tip">Touchez une pastille pour voir l\'explication du coach.</p>'}</div>`);el._L=L;setTimeout(()=>voxHand('m'+T.gid+'-'+s.h,L),350);}}
 if(more.length)box.push(`<details class="rs-more"><summary>Comprendre la main</summary>${more.join('')}</details>`);
 {const x0=T.seats[0],full=T.cash?T.bl[1]*(T.cave||100):0;if(T.cash&&!x0.out&&!T.over&&x0.stack<full&&x0.stack>=T.bl[1])box.push(`<p class="note tup">${x0.top?'✓ Votre tapis sera rechargé à 100 BB à la prochaine main.':`Votre tapis est à ${f1(x0.stack/T.bl[1])} BB. <button class="chip" data-top="1">Recharger à 100 BB (+${fmt(full-x0.stack)} jetons)</button>`}</p>`);}
 const end=!!T.over,live=!!T.club&&!end,lp=live?(r.sd?6:4):me.pause;const auto=live||(me.pause>0&&!end&&!T.view);box.push(`<div class="next">${live?`<p class="note nxt" style="flex:1;margin:auto 0">Main suivante dans <b id="cd">${lp}</b> s…</p>`:''}${s.rid?`<button class="big b-dark rv" data-rid="${s.rid}" aria-label="Revoir la main" title="Revoir la main">↺ Revoir</button>`:''}<button class="big b-gold nxb" data-next="1"${live||(T.view&&!end)?' hidden':''}>${end?'Voir le classement':'Main suivante'}${auto&&!live?` <span id="cd">(${me.pause})</span><i class="cdbar" id="cdbar"></i>`:''}</button></div>`);
 el.innerHTML=box.join('');rsFit(el);el.querySelectorAll('.rs-k[data-k]').forEach(b=>b.onclick=()=>{const L=el._L;if(!L)return;el.querySelectorAll('.rs-k').forEach(o=>o.classList.toggle('on',o===b));const w=el.querySelector('.rs-expw');if(w)w.innerHTML=vdExpHTML(L[+b.dataset.k]);});if(live&&(!mNxAt||mNxAt.k!==T.gid+'-'+s.h))mNxAt={k:T.gid+'-'+s.h,at:Date.now()+lp*1000};let left=live?Math.max(0,Math.ceil((mNxAt.at-Date.now())/1000)):lp;{const c0=$('cd');if(live&&c0)c0.textContent=left;}const go=()=>{clearInterval(mNextT);if(end){T.showOver=true;if(T.view&&CL){CL.showOver=true;if(MT)MT.showOver=true;}mRender();return;}mContinue();};
 el.querySelector('[data-next]').onclick=go;{const sb=el.querySelector('#m-show');if(sb)sb.onclick=()=>{sb.disabled=true;sb.textContent='Envoi…';if(typeof clShowMine==='function')clShowMine();};}{const tb=el.querySelector('[data-top]');if(tb)tb.onclick=()=>{if(T.view&&typeof clSendA==='function'){clSendA({t:'tu',h:s.h});}else{T.seats[0].top=true;if(T.club&&T.club.host)clubPush();}tb.parentNode.textContent='✓ Votre tapis sera rechargé à 100 BB à la prochaine main.';};}clearInterval(mNextT);const rv=el.querySelector('.rv');if(rv)rv.onclick=()=>{if(!live){clearInterval(mNextT);const cd=$('cd');if(cd)cd.remove();const cb=$('cdbar');if(cb)cb.remove();}showReplay(handById(rv.dataset.rid));};if(auto)mNextT=setInterval(()=>{if(!live&&voxBusy())return;left=Math.max(0,left-1);const cd=$('cd');if(cd)cd.textContent=live?left:'('+left+')';{const cb=$('cdbar');if(cb)cb.style.transform='scaleX('+(lp?left/lp:0)+')';}if(left<=0){if(live&&T.view){clearInterval(mNextT);return;}go();}},1000);}
// téléphone : le panneau de résultat s'arrête sous le tableau, pour que les cartes restent lisibles
function rsFit(el){el.style.maxHeight='';if(getComputedStyle(el).position!=='fixed')return;const bd=$('board');if(!bd)return;const r=bd.getBoundingClientRect();if(r.bottom>0)el.style.maxHeight=Math.max(230,Math.round(innerHeight-r.bottom-8))+'px';}
addEventListener('resize',()=>{const el=$('result');if(el&&!el.hidden)rsFit(el);});
function mRenderCoach(){const el=$('coach'),cl=$('cline');const T=MT;if(!me.coach||!T||!T.s||T.club){el.hidden=true;cl.hidden=true;return;}el.hidden=false;const s=T.s,h=s.hole[0];
 const parts=[`<h3>Coach <button type="button" class="goldb" data-gold="1">📌 Règles d'or</button><small>${sess.dec?L3(`${sess.nok||0} bonne${(sess.nok||0)>1?'s':''}${sess.nmid?` · ${sess.nmid} défendable${sess.nmid>1?'s':''}`:''} sur ${sess.dec} décision${sess.dec>1?'s':''}`,`${sess.nok||0} good${sess.nmid?` · ${sess.nmid} OK`:''} out of ${sess.dec} decision${sess.dec>1?'s':''}`,`${sess.nok||0} buena${(sess.nok||0)>1?'s':''}${sess.nmid?` · ${sess.nmid} defendible${sess.nmid>1?'s':''}`:''} de ${sess.dec} decisi${sess.dec>1?'ones':'ón'}`):'Il analyse chacune de vos décisions'}</small></h3>`];
 if(h&&!T.seats[0].out){const b5=best5(h.concat(s.board)),d=draws(h,s.board);
  parts.push(`<dl class="kv"><dt>Votre main</dt><dd>${s.board.length?describe(b5.v,b5.five):'Main de départ : top '+f1(RANKPCT[clsOf(h)])+' %'}</dd>${s.pos[0]?`<dt>Position</dt><dd>${MPOS_FR[s.pos[0]]||s.pos[0]}</dd>`:''}${d.outs&&s.board.length&&s.board.length<5?`<dt>Tirage</dt><dd>${drawText(d)} : ${d.outs} outs ≈ ${Math.min(99,d.outs*(s.board.length===3&&!(mCoachPol&&mCoachPol.info.toCall>0)?4:2))} %${s.board.length===3?(mCoachPol&&mCoachPol.info.toCall>0?' pour la prochaine carte (on paie une carte à la fois : ×2)':' en allant jusqu\'à la river (×4)'):''}</dd>`:''}</dl>`);}
 const key=s.h+'-'+s.n;let line=null;
 if(mMyTurn()&&mCoachPol&&mCoachKey===key){const i=mCoachPol.info;
  if(i.toCall>0)parts.push(`<dl class="kv" style="margin-top:6px"><dt>Cote du pot</dt><dd>payer ${fmt(i.toCall)} pour un pot de ${fmt(i.T+i.toCall)} → il faut <span style="white-space:nowrap">${pc(i.req)}</span></dd>${i.adj!=null&&i.adj>(i.need||i.req)+0.02?`<dt>Face à une mise</dt><dd>il faut plutôt <b>${pc(i.adj)}</b> : ses mises sont souvent plus fortes que la moyenne${(i.T&&0)||''}</dd>`:''}${i.need!=null?`<dt>Avec l'ICM</dt><dd>il faut <b>${pc(i.need)}</b> : en tournoi, perdre son tapis coûte plus cher que doubler ne rapporte</dd>`:''}</dl>`);
  if(i.eq!=null)parts.push(`<div class="note" style="margin-top:8px">Vos chances contre les mains probables ${i.n>2?'des '+(i.n-1)+' adversaires':'de l\'adversaire'} : <b style="color:var(--ink)">${pc(i.eq)}</b>${i.n>2?` <span class="note">(part équitable à ${i.n} : ${pc(1/i.n)})</span>`:''}</div><div class="meter"><i style="width:${Math.round(i.eq*100)}%"></i>${i.toCall>0?`<u style="left:${Math.round((i.need!=null?i.need:i.req)*100)}%" title="Seuil pour payer"></u>`:''}</div>`);
  if(i.push!=null)parts.push(`<div class="note">Tapis court : avec ${f1(i.eff)} BB, on fait tapis avec environ le top ${f1(i.push)} % des mains (approximation de Nash${i.icmRP?', resserrée par l\'ICM':''}).</div>`);
  else if(i.open!=null)parts.push(`<div class="note">Ouverture conseillée à cette position : top ${f1(i.open)} % des mains.</div>`);
  if(hintOn){const b=mCoachPol.opts[0];parts.push(`<div class="vd ok" data-vox>${voxBtn()}<b>Un expert jouerait : ${label(b)}</b>${b.why}${(()=>{const o=mCoachPol.opts.slice(1).find(x=>label(x)!==label(b));return o?` <span class="note">(parfois : ${label(o)})</span>`:'';})()}</div>`);}
  else parts.push(`<button class="hint" id="hint">Que ferait un expert ?</button>`);
  const main=h?(s.board.length?describe(best5(h.concat(s.board)).v,best5(h.concat(s.board)).five):(q=>q<=8?L3('Main très forte','Very strong hand','Mano muy fuerte'):q<=22?L3('Bonne main','Good hand','Buena mano'):q<=50?L3('Main moyenne','Average hand','Mano media'):L3('Main faible','Weak hand','Mano débil'))(RANKPCT[clsOf(h)])):'';
  line=[lexify(`<b>${main}</b>`)];if(i.eq!=null)line.push(`<button type="button" class="lxw lxn" data-lx="Équité / chances">${L3('chances','odds','probabilidad')} <b>${pc(i.eq)}</b></button>`);if(i.toCall>0)line.push(`<button type="button" class="lxw lxn" data-lx="Il faut X %">${L3('il faut','needed','necesitas')} <b>${pc(coachThr(i))}</b></button>`);}
 if(coachVd){const v=coachVd;parts.push(`<div class="vd ${v.lvl}" data-vox>${voxBtn()}<b>${v.lvl==='ok'?'✓ Bonne décision':v.lvl==='mid'?'≈ Défendable':'✗ À améliorer'}${v.st!=null?' <small style="opacity:.7;font-weight:400">(votre dernière décision, '+(STN[v.st]||'').toLowerCase()+')</small>':''}</b>${v.why}</div>`);}
 el.innerHTML=lexify(parts.join(''));const hb=$('hint');if(hb)hb.onclick=()=>{hintOn=true;mRenderCoach();};
 if(line){cl.hidden=false;cl.innerHTML=`<span>${line.join(' · ')}</span><button type="button" id="clbtn">${hintOn?'Expert : '+label(mCoachPol.opts[0]):'Conseil'}</button>`;$('clbtn').onclick=()=>{const o=mCoachPol&&mCoachPol.opts[0],sl=$('slider');if(o&&o.a==='r'&&sl&&o.to){sl.value=o.to;if(sl.oninput)sl.oninput();}if(!hintOn){hintOn=true;mRenderCoach();}else $('coach').scrollIntoView({behavior:'smooth',block:'start'});};}else cl.hidden=true;}
const CLREP=new Set(),CLREP_CTX=new Map();
// qui étaient les adversaires : humains, robots (et leur niveau)
function vsOf(L){const b=L.filter(x=>x&&x.bot),h=L.filter(x=>x&&!x.bot).length,sk=[...new Set(b.map(x=>x.sk||'exp'))];return{hum:h,bots:b.length,bsk:b.length?(sk.length===1?sk[0]:'mix'):undefined};}
function clubCtx(T){T.repCtx=CLREP_CTX.get(T.gid)||null;const s=T.s,x0=T.seats[0],cash=!!T.cash;
 if(!T.repCtx)T.repCtx={fmt:T.fk,gid:T.gid,club:true,sale:T.pre?(T.pre.cash?'c':'s'):undefined,mode:cash?'c':'t',skill:'exp',N:T.N||T.seats.length,place:x0.place||(T.over&&T.over.win?1:0),win:!!(T.over&&T.over.win),out:!!x0.out,itm:false,hands:s?s.h:0,gid:T.gid,abandon:!cash&&!T.over&&!x0.out,...vsOf(T.seats.slice(1)),cashBB:cash?(x0.stack+(s&&s.phase!=='done'?s.contrib[0]:0)-(x0.buy||0)*T.bl[1]*(T.cave||100))/T.bl[1]:0};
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
const eurF=n=>{const v=Math.round(n)/100,s=v.toLocaleString(L3('fr-FR','en-US','es-ES'),{minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:2});return L3(s+' €','€'+s,s+' €');};
const eurBl=bl=>{const f=v=>(v/100).toLocaleString(L3('fr-FR','en-US','es-ES'),{minimumFractionDigits:2,maximumFractionDigits:2});return L3(`${f(bl[0])}/${f(bl[1])} €`,`€${f(bl[0])}/${f(bl[1])}`,`${f(bl[0])}/${f(bl[1])} €`);};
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
 if(!r.gid){b.bal+=r.amt;bkLog(b,'unreg',0);b.reg=null;bkSave(b);const a=r.amt;setTimeout(()=>{try{bkToast(L3(`ℹ️ Votre inscription au Sit & Go a été annulée parce que l'appli a été fermée ou rechargée avant le départ.${a?` ${eurF(a)} vous ont été rendus.`:''}`,`ℹ️ Your Sit & Go registration was cancelled because the app was closed or reloaded before the start.${a?` ${eurF(a)} refunded.`:''}`,`ℹ️ Tu inscripción al Sit & Go se canceló porque la app se cerró o recargó antes de empezar.${a?` Se te devolvieron ${eurF(a)}.`:''}`));}catch(e){}},900);return;}// pas encore lancé : remboursé (et on prévient)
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
 el.hidden=false;const cash=me.mode==='c'&&(me.fmt||'hu')!=='x3',head=`<div class="bk-h">💰 ${L3('Votre bankroll','Your bankroll','Tu bankroll')}${L3(' :',':',':')} <b>${eurF(b.bal)}</b> ${L3('fictifs','(play money)','ficticios')}</div>`;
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
