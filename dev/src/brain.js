// ================= cerveau : description des mains, tirages, ranges, robot expert, coach =================
// dépend de : evalHand, init/solve/topRange/pct/RANKPCT (moteur Nash)
const RN=['2','3','4','5','6','7','8','9','10','Valet','Dame','Roi','As'];
const RNP=['2','3','4','5','6','7','8','9','10','Valets','Dames','Rois','As'];
const SUN=['trèfle','carreau','cœur','pique'];
const CATN=['Hauteur','Paire','Double paire','Brelan','Quinte','Couleur','Full','Carré','Quinte flush'];
const CATX=["aucune combinaison : c'est la carte la plus haute qui compte",'deux cartes de même valeur','deux paires différentes','trois cartes de même valeur','cinq cartes qui se suivent','cinq cartes du même symbole','un brelan et une paire','quatre cartes de même valeur','cinq cartes qui se suivent, toutes du même symbole'];
const deDe=r=>(r===12?"d'":'de ')+RNP[r];
function best5(c){if(c.length<=5)return{v:evalHand(c),five:c.slice()};let best=-1,bf=null;const n=c.length;
 const rec=(s,arr)=>{if(arr.length===5){const f=arr.map(i=>c[i]),v=evalHand(f);if(v>best){best=v;bf=f;}return;}for(let i=s;i<n;i++){arr.push(i);rec(i+1,arr);arr.pop();}};rec(0,[]);return{v:best,five:bf};}
function describe(v,five){const cat=v>>20;
 switch(cat){
  case 8:{const h=v&15;return h===12?'Quinte flush royale':'Quinte flush hauteur '+RN[h];}
  case 7:return 'Carré '+deDe((v>>4)&15);
  case 6:return 'Full aux '+RNP[(v>>4)&15]+' par les '+RNP[v&15];
  case 5:return 'Couleur à '+SUN[five[0]&3]+', hauteur '+RN[(v>>16)&15];
  case 4:return 'Quinte hauteur '+RN[v&15];
  case 3:return 'Brelan '+deDe((v>>8)&15);
  case 2:return 'Double paire '+RNP[(v>>8)&15]+' et '+RNP[(v>>4)&15];
  case 1:return 'Paire '+deDe((v>>12)&15);
  default:return 'Hauteur '+RN[(v>>16)&15];}}
// cartes d'une combinaison, dans l'ordre de lecture (groupes puis hauteur)
function sortFive(f){const cnt={};for(const c of f)cnt[c>>2]=(cnt[c>>2]||0)+1;return f.slice().sort((a,b)=>(cnt[b>>2]-cnt[a>>2])||((b>>2)-(a>>2)));}
// pourquoi A bat B (scores 7 cartes)
function whyWins(va,vb,fa,fb){const ca=va>>20,cb=vb>>20;
 if(ca!==cb)return `${CATN[ca]==='Full'?'Un full':CATN[ca]==='Carré'?'Un carré':CATN[ca]==='Brelan'?'Un brelan':CATN[ca]==='Quinte'?'Une quinte':CATN[ca]==='Couleur'?'Une couleur':CATN[ca]==='Paire'?'Une paire':CATN[ca]==='Double paire'?'Une double paire':CATN[ca]==='Quinte flush'?'Une quinte flush':'La carte haute'} bat ${({0:'une simple carte haute',1:'une paire',2:'une double paire',3:'un brelan',4:'une quinte',5:'une couleur',6:'un full',7:'un carré'})[cb]}.`;
 const ra=sortFive(fa).map(c=>c>>2),rb=sortFive(fb).map(c=>c>>2);
 for(let i=0;i<5;i++)if(ra[i]!==rb[i]){
  if(ca===1&&i<2||ca===2&&i<4||ca===3&&i<3||ca===6||ca===7&&i<4)return `Même type de combinaison, mais plus forte : ${RN[ra[i]]} contre ${RN[rb[i]]}.`;
  if(ca===4||ca===8)return `Les deux ont une quinte : la plus haute gagne (${RN[ra[0]===12&&ra[1]===3?3:ra[0]]} contre ${RN[rb[0]===12&&rb[1]===3?3:rb[0]]}).`;
  return `Même combinaison : c'est la carte d'accompagnement (le « kicker ») qui départage : ${RN[ra[i]]} contre ${RN[rb[i]]}.`;}
 return 'Exactement la même main : le pot est partagé.';}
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
function drawText(d){const p=[];if(d.fd)p.push('tirage couleur');if(d.sd==='oesd')p.push('tirage quinte par les deux bouts');if(d.sd==='dgut')p.push('double tirage quinte ventral');if(d.sd==='gut')p.push('tirage quinte ventral');return p.join(' + ');}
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
   return fin(eq>info.req?[C(1,`Équité ${pc(eq)} contre ses mains probables, il en faut ${pc(info.req)} pour payer.`)]:[F(1,`Équité ${pc(eq)} : insuffisant, il faut ${pc(info.req)}.`)],info);}
  if(eff<=16){
   if(v.btn&&first){const N=nashHU(eff);info.nash=pct(N.push);return fin(N.push[cls]?[R(maxTo,1,`À ${f1(eff)} BB, la stratégie Nash fait tapis avec ${f1(pct(N.push))} % des mains, dont celle-ci.`)]:[F(1,`À ${f1(eff)} BB, la stratégie Nash ne joue pas cette main (top ${f1(pct(N.push))} % seulement).`)],info);}
   if(!v.btn&&lvl===0){const N=nashHU(eff),lim=pct(N.push)*0.5;return fin(p<=lim&&canR?[R(maxTo,1,`Après un simple « call » du bouton, on fait tapis avec les meilleures mains (top ${f1(lim)} %).`)]:[C(1,'On regarde le flop gratuitement.')],info);}
   if(lvl===1&&toCall>0){const rs=restealHU(eff,v.betO/v.bb);if(rs){info.nash=pct(rs.push);if(rs.push[cls]&&canR)return fin([R(maxTo,1,`Resteal : contre une relance, tapis avec top ${f1(pct(rs.push))} % à ${f1(eff)} BB.`)],info);}
    const eq=eqVsRange(v.hole,[],v.range,900);info.eq=eq;return fin(eq>info.req+0.08?[C(1,`Bonne cote : ${pc(eq)} d'équité pour ${pc(info.req)} requis.`)]:[F(1,'Main trop faible pour payer ou faire tapis.')],info);}
  }
  if(v.btn&&first){if(p<=72)out.push(R(2.5*v.bb,p<=5?0.88:1,`Relance standard : au bouton en tête-à-tête, on ouvre environ 70 % des mains.`));if(p<=5)out.push(C(0.12,'Piège occasionnel.'));
   if(p>72&&p<=88){out.push(C(0.35,'Main marginale : un « limp » de temps en temps.'));out.push(F(0.65,'Main trop faible pour relancer.'));}if(p>88)out.push(F(1,'Main trop faible : on la jette.'));return fin(out,info);}
  if(!v.btn&&lvl===0){if(p<=28&&canR)out.push(R(4*v.bb,1,'Main forte : on relance pour punir le « limp ».'));else if(p>=55&&p<=75&&canR){out.push(R(4*v.bb,0.15,'Relance bluff occasionnelle.'));out.push(C(0.85,'On voit le flop gratuitement.'));}else out.push(C(1,'On voit le flop gratuitement.'));return fin(out,info);}
  const r=v.betO/v.bb;
  if(lvl===1){const callP=Math.max(25,Math.min(82,82-10*(r-2)));
   if(p<=8&&canR)out.push(v.betO*3>=0.35*maxTo?R(maxTo,1,'Main premium : relance à tapis.'):R(v.betO*3,1,'Main premium : sur-relance (3-bet) pour la valeur.'));
   else if(p<=callP){if(p>=30&&p<=45&&canR){out.push(R(v.betO*3,0.2,'3-bet bluff occasionnel.'));out.push(C(0.8,`Défense : on paie avec le top ${f1(callP)} % face à cette taille.`));}else out.push(C(1,`Défense : on paie avec le top ${f1(callP)} % face à une relance à ${f1(r)} BB.`));}
   else out.push(F(1,`Hors du top ${f1(callP)} % qu'on défend face à cette relance.`));return fin(out,info);}
  if(lvl===2){if(eff<40||toCall>=0.35*v.stack){if(p<=4.5&&canR)out.push(R(maxTo,1,'Contre une 3-bet, tapis avec les meilleures mains.'));else if(p<=10&&toCall<0.35*v.stack)out.push(C(1,'On paie pour voir le flop.'));else out.push(F(1,'Main pas assez forte contre une sur-relance.'));}
   else{if(p<=3&&canR)out.push(R(v.betO*2.3,1,'4-bet pour la valeur.'));else if(p<=22){if(p>=12&&p<=20&&canR){out.push(R(v.betO*2.3,0.1,'4-bet bluff rare.'));out.push(C(0.9,'On paie la 3-bet.'));}else out.push(C(1,'On paie la 3-bet.'));}else out.push(F(1,'Main pas assez forte contre une 3-bet.'));}
   return fin(out,info);}
  if(p<=2.5&&canR)out.push(R(maxTo,1,'Main monstre : tapis.'));else{const eq=eqVsRange(v.hole,[],v.range,900);info.eq=eq;out.push(eq>info.req?C(1,'La cote justifie de payer.'):F(1,'Trop cher contre une range si forte.'));}
  return fin(out,info);}
 // ---- après le flop ----
 const eq=eqVsRange(v.hole,v.board,v.range,700);info.eq=eq;const d=draws(v.hole,v.board);info.dr=d;
 const fr=v.stats?v.stats.foldRate:0.45,ag=v.stats?v.stats.aggr:0.35,boost=Math.max(-0.12,Math.min(0.2,(fr-0.45)*0.7));
 const bet=(f,p,why)=>R(v.betO+f*(T+toCall),p,why);
 const pfa=v.log.filter(e=>e.st===0&&e.a==='r').slice(-1)[0];const iAgg=pfa&&pfa.f===v.me;const firstStreetBet=v.log.filter(e=>e.st===v.st&&e.a==='r').length===0;
 if(toCall===0){
  if(eq>0.85){out.push(bet(v.st===3?0.9:0.75,0.8,`Main très forte (${pc(eq)}) : on mise gros pour la valeur.`));out.push(C(0.2,'Piège : on laisse l\'adversaire miser.'));}
  else if(eq>0.67){out.push(bet(0.6,0.85,`Main forte (${pc(eq)}) : mise de valeur, les mains moins bonnes paient.`));out.push(C(0.15,'Contrôle du pot.'));}
  else if(eq>0.52){out.push(bet(0.4,0.5,'Petite mise de protection et de valeur.'));out.push(C(0.5,'Main moyenne : on contrôle la taille du pot.'));}
  else if(d.outs>=8&&v.st<3){out.push(bet(0.6,0.62+boost/2,`Semi-bluff : ${drawText(d)} (${d.outs} outs), on peut gagner tout de suite ou toucher.`));out.push(C(0.38-boost/2,'On prend la carte gratuite.'));}
  else if(iAgg&&v.st===1&&firstStreetBet){const p0=Math.max(0.2,Math.min(0.85,0.55+boost));out.push(bet(0.33,p0,'Continuation bet : on a relancé avant le flop, une petite mise suffit souvent.'));out.push(C(1-p0,'Pas de continuation sur ce tableau.'));}
  else{const p0=Math.max(0.05,Math.min(0.45,(v.st===3?0.22:0.16)+boost));out.push(bet(0.66,p0,`Bluff : l'adversaire se couche souvent (${pc(fr)}).`));out.push(C(1-p0,'Main faible : on parle.'));}
 }else{const req=info.req,impl=v.st<3&&d.outs>=8?0.06:0,adj=(ag-0.35)*0.15;
  if(eq>0.82&&canR){out.push(R(v.betO*3,0.6,`Main très forte (${pc(eq)}) : on sur-relance pour la valeur.`));out.push(C(0.4,'On paie pour piéger.'));}
  else if(eq>0.66&&canR&&v.st<3){out.push(R(v.betO*3,0.25,'Relance de valeur/protection.'));out.push(C(0.75,`Équité ${pc(eq)} > ${pc(req)} requis : on paie.`));}
  else if(eq+impl>req+0.06){if(d.outs>=8&&canR&&v.st<3){out.push(R(v.betO*3,0.15,'Semi-bluff en relance.'));out.push(C(0.85,`On paie : ${drawText(d)}, ${d.outs} outs.`));}else out.push(C(1,`Équité ${pc(eq)} contre ses mains probables, il faut ${pc(req)} : on paie.`));}
  else if(eq+impl>req-0.05-adj){const p0=Math.max(0.2,Math.min(0.8,0.55+adj*3));out.push(C(p0,'Décision serrée : on défend une partie du temps.'));out.push(F(1-p0,`Équité un peu juste (${pc(eq)} pour ${pc(req)} requis).`));}
  else{out.push(F(canR&&v.st<3?0.95:1,`Équité ${pc(eq)}, il faut ${pc(req)} : on se couche.`));if(canR&&v.st<3)out.push(R(v.betO*3,0.05,'Bluff-relance très rare.'));}}
 return fin(out,info);}
const pc=x=>Math.round(x*100)+' %',f1=x=>(Math.round(x*10)/10).toLocaleString('fr-FR');
function fin(o,info){if(info&&info.toCall===0)for(const x of o)if(x.a==='f'){x.a='k';x.why='Rien à payer : on parle (check), sans jamais se coucher gratuitement.';}const t=o.reduce((a,b)=>a+b.p,0)||1;o.forEach(x=>x.p/=t);o.sort((a,b)=>b.p-a.p);return{opts:o,info};}
function pick(pol){let r=Math.random();for(const o of pol.opts){r-=o.p;if(r<=0)return o;}return pol.opts[0];}
// verdict du coach sur l'action du joueur
function verdict(pol,a,to){const kind=x=>x==='k'||x==='c'?'c':x;const same=pol.opts.filter(o=>kind(o.a)===kind(a)&&(a!=='r'||Math.abs(Math.log((to||1)/(o.to||1)))<0.8||o.allin&&to>=o.to));
 const best=pol.opts[0],p=same.reduce((s,o)=>s+o.p,0),i=pol.info;let lvl=p>=0.25?'ok':p>0?'mid':'bad';let why='';
 if(i.evs&&i.evs.length&&i.T>0){// après le flop : on juge l'écart d'espérance avec la meilleure option
  const kk=a==='f'?'fold':a==='k'?'check':a==='c'?'call':i.toCall>0?'raise':'bet';let c=i.evs.filter(e=>e.k===kk);
  if(kk==='bet'&&c.length>1&&to){const b=to/i.T;c=[c.slice().sort((x,y)=>Math.abs(x.b-b)-Math.abs(y.b-b))[0]];}
  if(c.length){const top=Math.max(...i.evs.map(e=>e.ev)),mine=Math.max(...c.map(e=>e.ev)),loss=(top-mine)/i.T;
   lvl=loss<0.03?'ok':loss<0.1?'mid':'bad';if(lvl==='bad'&&p>0)lvl='mid';
   const fe=i.evs.filter(e=>e.k==='fold').map(e=>e.ev),ev0=fe.length?Math.max(...fe):0;if(a==='c'&&mine>ev0+0.01*i.T&&lvl!=='ok'){why=`Payer est rentable, mais ${best.a==='r'?(best.allin?L3('faire tapis','going all-in','ir all-in'):'relancer'):'une autre option'} rapporte environ ${Math.round(loss*100)} % du pot de plus : avec ${i.eq!=null?pc(i.eq)+' de chances, ':'une main aussi forte, '}faites grossir le pot.`;if(lvl==='bad')lvl='mid';}
   if(lvl==='bad'&&a==='f')why=`Se coucher coûte ici environ ${Math.round(loss*100)} % du pot en moyenne : ${i.eq!=null?pc(i.eq)+' de chances contre ses mains probables, ':''}c'est suffisant pour continuer.`;
   if(lvl==='bad'&&a==='c'&&i.eq!=null&&!why){const nd=Math.max(i.need!=null?i.need:i.req,i.adj||0);why=i.eq<nd?`Il fallait environ ${pc(nd)} de chances pour payer, vous n'aviez que ${pc(i.eq)} : à long terme, ce call perd environ ${Math.round(loss*100)} % du pot.`:`Payer ici perd environ ${Math.round(loss*100)} % du pot en moyenne : face à cette mise, ses mains sont plus fortes que la moyenne, donc vos ${pc(i.eq)} de chances sont trop optimistes.`;}}}
 else if(i.eq!=null&&i.toCall>0){const nd=Math.max(i.need!=null?i.need:i.req,i.adj||0),icm=i.need!=null&&i.need>i.req+0.005;if(a==='f'&&i.eq>nd+0.05&&best.a!=='f'&&best.a!=='k'){lvl='bad';why=`Vous aviez ${pc(i.eq)} de chances contre ses mains probables, il en fallait ${pc(nd)}${icm?' (avec l\'ICM)':''} pour payer : se coucher est trop prudent.`;}
  if(a==='c'&&i.eq<nd-0.06&&lvl!=='ok'){lvl='bad';why=`Il fallait ${pc(nd)} d'équité pour payer${icm?' (avec l\'ICM : '+pc(i.req)+' en jetons seulement)':''}, vous n'aviez que ${pc(i.eq)} : à long terme, ce call ${icm?'perd de l\'argent':'perd des jetons'}.`;}}
 if(a==='c'&&i.eq!=null&&i.toCall>0){const nd=Math.max(i.need!=null?i.need:i.req,i.adj||0);if(i.eq<0.6*nd&&nd-i.eq>0.08&&best.a!=='c'){lvl='bad';if(!why)why=`Il fallait environ ${pc(nd)} de chances pour payer, vous n'en aviez que ${pc(i.eq)} : ce call perd des jetons à long terme.`;}}
 if(lvl==='bad'&&!i.evs&&a!=='f'&&best.a!=='f'&&kind(best.a)!==kind(a)&&!(a==='c'&&i.eq!=null&&i.eq<0.6*Math.max(i.req||0,i.need||0,i.adj||0)))lvl='mid';
 if(!why&&lvl!=='ok')why='Un expert jouerait plutôt : '+label(best)+'. '+best.why;
 if(!why)why=same[0]?same[0].why:best.why;
 return{lvl,why,best};}
function label(o){if(o.a==='r')return o.allin?L3('faire tapis','going all-in','ir all-in'):(o.bet?L3('miser ','bet ','apostar '):L3('relancer à ','raise to ','subir a '))+Math.round(o.to||0).toLocaleString('fr-FR');return{f:L3('se coucher','fold','retirarse'),k:L3('parler (check)','check','pasar (check)'),c:L3('suivre','call','igualar')}[o.a]||'';}


// ---- combinaison en temps réel (affichée sur les cartes du joueur) ----
function handLabel(hole,board){if(!hole||hole.length<2)return null;const r=hole.map(c=>c>>2).sort((a,b)=>b-a),su=(hole[0]&3)===(hole[1]&3);
 if(board.length<3){if(r[0]===r[1])return{t:'Paire '+deDe(r[0]),sub:'servie',cat:1,pre:1};
  return{t:RN[r[0]]+'-'+RN[r[1]],sub:su?'même couleur':(r[0]-r[1]===1?'connectées':''),cat:0,pre:1};}
 const b5=best5(hole.concat(board)),cat=b5.v>>20,f=b5.five;const cnt={};for(const c of f)cnt[c>>2]=(cnt[c>>2]||0)+1;
 const core=[1,2,3,6,7].includes(cat)?f.filter(c=>cnt[c>>2]>=2):cat===0?[]:f;
 const onBoard=core.length>0&&core.every(c=>board.includes(c));
 let sub=onBoard?'sur le tableau':'';
 if(board.length<5){const d=draws(hole,board);if(d.outs&&cat<4){const dt=d.fd?'tirage couleur':d.sd==='oesd'?'tirage quinte':'tirage quinte ventral';sub=sub?sub+' · '+dt:dt;}}
 return{t:describe(b5.v,f),sub,cat,onBoard};}
// ---- niveaux des robots : débutant (joueur loose-passif), régulier (solide, prévisible), expert ----
const SKN={deb:'Débutant',reg:'Régulier',exp:'Expert',pro:'Champion'},SKS={deb:'DÉB',reg:'RÉG',exp:'EXP',pro:'CHAMP'};
const UNIW=new Float64Array(1326).fill(1);
// c : {hole,board,st,toCall,T,stack,maxTo,minTo,canR,bb,cur,n,eqR:fn(it)->équité contre des mains au hasard}
function novicePol(c){const{toCall,T,stack,maxTo,minTo,canR,bb}=c,out=[],info={toCall,T,req:toCall>0?toCall/(T+toCall):0};
 const R=(to,p,why)=>{to=Math.round(to);if(to>=maxTo*0.85)to=maxTo;to=Math.max(minTo,Math.min(maxTo,to));return{a:'r',to,p,why,allin:to>=maxTo,bet:toCall===0};};
 const F=(p,why)=>({a:toCall>0?'f':'k',p,why}),C=(p,why)=>({a:toCall>0?'c':'k',p,why});
 const big=toCall>=0.45*stack;
 if(c.st===0){const p=RANKPCT[clsOf(c.hole)];info.p=p;
  if(p<=4){if(canR){out.push(R(Math.max(3*bb,c.cur*3),0.75,'Grosse main : je relance !'));out.push(C(0.25,'Je paie pour piéger.'));}else out.push(C(1,'Je paie.'));}
  else if(p<=13){if(toCall<=bb&&canR){out.push(R(3*bb,0.4,'Belle main, je relance.'));out.push(C(0.6,'Je suis.'));}else if(!big||p<=8)out.push(C(1,'Je paie, ma main est jolie.'));else out.push(F(1,'Trop cher.'));}
  else if(p<=55){if(toCall<=bb)out.push(C(1,'Je veux voir le flop.'));else if(toCall<=0.12*stack){out.push(C(0.75,'Ça peut toucher…'));out.push(F(0.25,'Bof.'));}else if(big&&p<=20)out.push(C(1,'Allez, je paie !'));else out.push(F(1,'Trop cher pour moi.'));}
  else{if(toCall===0)out.push(C(1,'Je regarde.'));else if(toCall<=bb){out.push(C(0.4,'Pas cher, je complète.'));out.push(F(0.6,'Je passe.'));}else out.push(F(1,'Je jette.'));}
  return fin(out,info);}
 const e=c.eqR(220),rel=e*c.n,d=draws(c.hole,c.board),dr=c.st<3&&d.outs>=4;info.eq=e;
 if(toCall===0){if(rel>1.6&&canR){out.push(R(T*0.55,0.7,'Je mise ma bonne main.'));out.push(C(0.3,'Je tends un piège.'));}
  else if(rel>1.15&&canR){out.push(R(T*0.33,0.35,'Petite mise pour voir.'));out.push(C(0.65,'Je check.'));}
  else{if(canR)out.push(R(T*0.5,0.06,'Petit bluff !'));out.push(C(0.94,'Je check.'));}}
 else{if(rel>1.75&&canR){out.push(R(c.cur*2.5,0.35,'Je relance, je suis devant !'));out.push(C(0.65,'Je paie.'));}
  else if(rel>1||dr){if(big&&rel<1.3){out.push(C(0.4,'Je ne peux pas lâcher ça…'));out.push(F(0.6,'Trop cher.'));}else out.push(C(1,dr?'Je paie pour mon tirage.':'J\'ai quelque chose, je paie.'));}
  else if(rel>0.7&&!big){out.push(C(0.45,'Je veux voir…'));out.push(F(0.55,'Je passe.'));}
  else if(!big&&toCall<=0.35*T){out.push(C(0.12,'Je te crois pas !'));out.push(F(0.88,'Je me couche.'));}
  else out.push(F(1,'Je me couche.'));}
 return fin(out,info);}
// le régulier suit les bons principes mais bluffe peu et ne s'adapte pas
const BLUFFY=/bluff|Bluff|Piège|piège|Resteal|occasionnel|rare|Continuation/;
function regularize(pol){const o=pol.opts.map(x=>Object.assign({},x,{p:x.p*(BLUFFY.test(x.why)?0.3:1)}));return fin(o,pol.info);}
function skillPick(sk,expert,novice){const r=Math.random();
 if(sk==='deb')return pick(r<0.12?expert():novice());
 if(sk==='reg')return pick(r<0.15?novice():regularize(expert()));
 return pick(expert());}
if(typeof module!=='undefined')module.exports={describe,best5,whyWins,draws,drawText,rangeOf,eqVsRange,policy,pick,verdict,label,clsOf,sortFive,nashHU,CATN,CATX};
