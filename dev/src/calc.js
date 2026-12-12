// ================= calculateur : chances de gagner, outs, cote du pot, mains à jouer =================
const CK={hero:[null,null],board:[null,null,null,null,null],vil:[null,null],opp:'mid',pot:100,bet:50,tab:'eq',focus:'h0',rank:null,gpos:'CO',mine:false,job:0,res:null};
const COPP={mid:['Joueur moyen',25,'un joueur moyen (25 % des mains)'],loose:['Joueur large',45,'un joueur qui joue beaucoup de mains (45 %)'],rnd:['Main au hasard',100,'une main au hasard (trop optimiste en vraie partie)'],tight:['Joueur prudent',10,'un joueur prudent (10 % des meilleures mains)'],hand:['Ses 2 cartes',0,'sa main exacte']};
const GPOS={UTG:['Début',17,'premier de parole'],MP:['Milieu',21,'milieu de table'],CO:['Cutoff',28,'cutoff (2 places avant le bouton)'],BTN:['Bouton',44,'bouton'],SB:['P. blinde',45,'petite blinde (tout le monde s\'est couché)']};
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
function calcOpen(pre){let el=$('calc');if(!el){el=document.createElement('div');el.id='calc';el.setAttribute('role','dialog');el.setAttribute('aria-label','Calculateur');document.body.appendChild(el);}
 if(pre){Object.assign(CK,{hero:[null,null],board:[null,null,null,null,null],vil:[null,null],opp:'mid',mine:false},pre);}
 if(pre&&!pre.tab)CK.tab='eq';
 if(pre&&pre.focus==='none')CK.focus=null;else if(!pre||!pre.focus){CK.focus=null;calcNextFocus();}
 el.classList.add('on');CK.rank=null;calcDraw();el.scrollTop=0;}
function calcClose(){const el=$('calc');if(el)el.classList.remove('on');CK.job++;}
const cSlot=(id,lab)=>{const c=slotGet(id);return`<button type="button" class="cs${CK.focus===id?' on':''}${c==null?' em':''}" data-s="${id}" aria-label="${lab}${c==null?' : vide':''}">${c==null?'<span>+</span>':cardEl(c)}</button>`;};
function calcDraw(){const el=$('calc');if(!el)return;const T=CK.tab;
 el.innerHTML=`<div class="rp-card ccard"><div class="rpl-h"><div><small>Outil</small><h2>🧮 Calculateur</h2></div><button class="x" id="cc-x" aria-label="Fermer">✕</button></div>
 <div class="ctabs" role="tablist"><button role="tab" data-t="eq" aria-selected="${T==='eq'}">🎯 Mes chances</button><button role="tab" data-t="grid" aria-selected="${T==='grid'}">🃏 Quelles mains jouer ?</button></div>
 <div id="cc-body"></div></div>`;
 $('cc-x').onclick=calcClose;el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{CK.tab=b.dataset.t;calcDraw();});
 if(T==='eq')calcEqUI();else calcGridUI();}
function calcEqUI(){const b=$('cc-body');const nb=CK.board.filter(c=>c!=null).length;
 b.innerHTML=`<div class="crow"><div class="cgrp"><small>Ma main</small><div class="cslots">${cSlot('h0','Ma carte 1')}${cSlot('h1','Ma carte 2')}</div></div>
  <div class="cgrp"><small>Tableau ${nb?'('+['','','','flop','turn','river'][nb]+')':''}</small><div class="cslots bd">${[0,1,2,3,4].map(i=>cSlot('b'+i,'Tableau '+(i+1))).join('')}</div></div></div>
 <div class="cgrp"><small>Contre</small><div class="copp">${Object.entries(COPP).map(([k,v])=>`<button type="button" class="chip${CK.opp===k?' on':''}" data-o="${k}">${v[0]}</button>`).join('')}</div>
  ${CK.opp==='hand'?`<div class="cslots vil">${cSlot('v0','Sa carte 1')}${cSlot('v1','Sa carte 2')}</div>`:''}</div>
 <div id="cc-pick"></div>
 <div class="ctools"><button type="button" class="chip" id="cc-rnd">🎲 Au hasard</button><button type="button" class="chip" id="cc-clr">Effacer</button></div>
 <div id="cc-res"></div>`;
 b.querySelectorAll('[data-s]').forEach(x=>x.onclick=()=>{const id=x.dataset.s;if(CK.focus===id&&slotGet(id)!=null){slotSet(id,null);}CK.focus=id;CK.rank=null;calcEqUI();});
 b.querySelectorAll('[data-o]').forEach(x=>x.onclick=()=>{CK.opp=x.dataset.o;if(CK.opp==='hand'&&CK.vil.some(c=>c==null)&&CK.hero.every(c=>c!=null))CK.focus=CK.vil[0]==null?'v0':'v1';calcEqUI();});
 $('cc-clr').onclick=()=>{CK.hero=[null,null];CK.board=[null,null,null,null,null];CK.vil=[null,null];CK.focus='h0';CK.rank=null;calcEqUI();};
 $('cc-rnd').onclick=()=>{const used=new Set();const pk=()=>{let c;do c=(Math.random()*52)|0;while(used.has(c));used.add(c);return c;};CK.hero=[pk(),pk()];const n=[0,3,3,4][(Math.random()*4)|0];CK.board=[0,1,2,3,4].map(i=>i<n?pk():null);CK.vil=CK.opp==='hand'?[pk(),pk()]:[null,null];CK.focus=null;calcEqUI();};
 calcPicker();calcResult();}
function calcPicker(){const p=$('cc-pick');if(!CK.focus){p.innerHTML='';return;}const used=new Set(calcKnown());const cur=slotGet(CK.focus);if(cur!=null)used.delete(cur);
 const lab={h0:'votre 1re carte',h1:'votre 2e carte',v0:'sa 1re carte',v1:'sa 2e carte'}[CK.focus]||['la 1re carte du flop','la 2e carte du flop','la 3e carte du flop','le turn','la river'][+CK.focus[1]];
 if(CK.rank==null){p.innerHTML=`<div class="cpick"><small>Choisissez ${lab} : la hauteur</small><div class="cranks">${[...RNK].map((r,i)=>{const rr=12-i,free=[0,1,2,3].some(s=>!used.has(rr*4+s));return`<button type="button" data-r="${rr}"${free?'':' disabled'}>${r==='T'?'10':me.frc?({J:'V',Q:'D',K:'R'}[r]||r):r}</button>`;}).join('')}</div></div>`;
  p.querySelectorAll('[data-r]').forEach(x=>x.onclick=()=>{CK.rank=+x.dataset.r;calcPicker();});}
 else{const r=CK.rank;p.innerHTML=`<div class="cpick"><small>Puis la couleur</small><div class="csuits">${[3,2,1,0].map(s=>{const c=r*4+s;return`<button type="button" class="${SU[s]}" data-c="${c}"${used.has(c)?' disabled':''} aria-label="${SUN[s]}">${SYM[SU[s]]}</button>`;}).join('')}<button type="button" class="cback" id="cc-bk">↩</button></div></div>`;
  p.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>{slotSet(CK.focus,+x.dataset.c);CK.rank=null;calcNextFocus();
   const nb=CK.board.filter(c=>c!=null).length;if(CK.focus&&CK.focus[0]==='b'&&CK.hero.every(c=>c!=null)&&(nb===3||nb===4)&&CK.board.slice(0,nb).every(c=>c!=null))CK.focus=null;calcEqUI();});
  $('cc-bk').onclick=()=>{CK.rank=null;calcPicker();};}}
const pc0=x=>Math.round(x*100)+' %';
function calcResult(){const R=$('cc-res');if(!R)return;const H=CK.hero,nb=CK.board.filter(c=>c!=null).length,bOk=CK.board.slice(0,nb).every(c=>c!=null);
 if(H.some(c=>c==null)){R.innerHTML='<p class="note cmsg">Touchez les cases pour choisir vos 2 cartes, puis le tableau si vous voulez (flop, turn, river).</p>';return;}
 if(!bOk||nb===1||nb===2){R.innerHTML='<p class="note cmsg">Posez au moins 3 cartes au tableau (le flop), dans l\'ordre.</p>';return;}
 if(CK.opp==='hand'&&CK.vil.some(c=>c==null)){R.innerHTML='<p class="note cmsg">Choisissez les 2 cartes de l\'adversaire.</p>';return;}
 R.innerHTML='<div class="cbig"><div class="cwait">Calcul…</div></div>';
 calcEquity().then(e=>{if(!$('cc-res'))return;CK.res=e;const W=Math.round(e.w*100),T=Math.round(e.t*100),L=Math.max(0,100-W-T),eq=e.w+e.t/2;
  const mine=best5(H.concat(CK.board.filter(c=>c!=null)));const now=nb?describe(mine.v,mine.five):null;
  const verdict=eq>=0.65?['Vous êtes largement devant','#5fcf8a']:eq>=0.5?['Vous êtes légèrement devant','#9fe0b6']:eq>=0.35?['Vous êtes un peu derrière','#f0c45c']:['Vous êtes nettement derrière','#ff7a6a'];
  let vtxt='';if(CK.opp==='hand'){const vb=best5(CK.vil.concat(CK.board.filter(c=>c!=null)));vtxt=nb?` · lui : ${describe(vb.v,vb.five)}`:'';}
  const O=calcOuts();
  let outs='';if(O){const u=O.unseen,grp=Object.entries(O.groups);
   if(O.mode==='vs'&&O.ahead){outs=`<div class="csec"><h3>Cartes dangereuses <small>${O.bad.length} carte${O.bad.length>1?'s':''}</small></h3>${O.bad.length?`<div class="couts">${O.bad.map(c=>cardEl(c,'sm')).join('')}</div><p class="note">Vous êtes devant. Ces cartes le feraient passer devant${O.street===3?' au turn':''} : ${pc0(O.bad.length/u)} de risque à la prochaine carte.</p>`:'<p class="note">Aucune carte ne le fait passer devant à la prochaine carte.</p>'}</div>`;}
   else{outs=`<div class="csec"><h3>Cartes qui vous aident <small>vos « outs » : ${O.n}</small></h3>${O.n?grp.map(([k,cs])=>`<div class="cog"><b>${k}</b> <small>${cs.length} carte${cs.length>1?'s':''}</small><div class="couts">${cs.map(c=>cardEl(c,'sm')).join('')}</div></div>`).join('')+`<div class="cpills"><span>Au ${O.street===3?'turn':'river'} : <b>${pc0(pTurn(O.n,u))}</b></span>${O.street===3?`<span>Turn ou river : <b>${pc0(pBoth(O.n,u))}</b></span>`:''}</div><details class="crule"><summary>Règle rapide de calcul de tête</summary><p>${O.n} outs × ${O.street===3?'4':'2'} ≈ <b>${O.n*(O.street===3?4:2)} %</b>${O.street===3?' pour toucher au turn ou à la river (×2 pour une seule carte)':' pour toucher à la river'}. Le calcul exact donne ${pc0(O.street===3?pBoth(O.n,u):pTurn(O.n,u))}.</p></details>`:`<p class="note">${O.mode==='vs'?'Aucune carte ne vous fait passer devant à la prochaine carte.':'Aucune carte n\'améliore vraiment votre main.'}</p>`}${O.mode==='self'?'<p class="note">Seules les cartes qui améliorent <b>votre</b> main comptent (pas celles qui aident tout le monde).</p>':''}</div>`;}}
  const need=CK.bet/(CK.pot+2*CK.bet),ok=eq>need;
  R.innerHTML=`<div class="cbig"><div class="cpct" style="color:${verdict[1]}">${e.approx&&nb<5?'≈ ':''}${Math.round(eq*100)} %</div><div class="cvd"><b>${verdict[0]}</b><small>Vos chances de gagner contre ${COPP[CK.opp][2]}${nb<5?', si on va jusqu\'à la river':''}.</small>${now?`<small>Vous avez : <b>${now}</b>${vtxt}</small>`:''}</div></div>
  <div class="cbar" aria-hidden="true"><i class="w" style="width:${W}%"></i><i class="t" style="width:${T}%"></i><i class="l" style="width:${L}%"></i></div><div class="cbl"><span class="w">Gagne ${W} %</span>${T?`<span class="t">Égalité ${T} %</span>`:''}<span class="l">Perd ${L} %</span></div>
  ${outs}
  <div class="csec"><h3>Payer ou se coucher ?</h3><div class="cpo"><label>Pot <span class="cstep"><button type="button" data-k="pot" data-d="-10">−</button><b>${CK.pot}</b><button type="button" data-k="pot" data-d="10">+</button></span></label><label>Mise à payer <span class="cstep"><button type="button" data-k="bet" data-d="-5">−</button><b>${CK.bet}</b><button type="button" data-k="bet" data-d="5">+</button></span></label></div>
   <div class="cquick">${[['½ pot',0.5],['⅔ pot',2/3],['Pot',1]].map(([t,f])=>`<button type="button" class="chip" data-f="${f}">${t}</button>`).join('')}</div>
   <div class="cscale"><div><small>Il vous faut</small><b>${pc0(need)}</b></div><div class="${ok?'ok':'ko'}">${ok?'✔ PAYER':'✘ SE COUCHER'}</div><div><small>Vous avez</small><b>${pc0(eq)}</b></div></div>
   <p class="note">Vous payez ${CK.bet} pour un pot final de ${CK.pot+2*CK.bet} : il faut gagner au moins ${pc0(need)} du temps pour que payer rapporte. ${nb&&nb<5?'Attention : s\'il reste une carte et qu\'il remise, ce calcul ne suffit plus.':''}</p></div>`;
  R.querySelectorAll('[data-k]').forEach(x=>x.onclick=()=>{const k=x.dataset.k;CK[k]=Math.max(k==='pot'?10:5,CK[k]+(+x.dataset.d));calcResult();});
  R.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>{CK.bet=Math.max(5,Math.round(CK.pot*(+x.dataset.f)));calcResult();});});}
// --- grille des mains de départ ---
function pfOppPos(rec){const L=['UTG','UTG+1','UTG+2','MP','LJ','HJ','CO','BTN','SB','BB'],have=new Set(Object.values(rec.pos||{}).filter(Boolean)),ord=L.filter(x=>have.has(x)),me0=rec.pos&&rec.pos[0];if(!me0||me0==='BB'||rec.N<=2)return null;const i=ord.indexOf(me0);return i<0?null:ord.length-1-i;}
function gposOf(k){return k<=1?'SB':k===2?'BTN':k===3?'CO':k===4?'MP':'UTG';}
function calcGridUI(){const b=$('cc-body'),gp=CK.gpos,op=GPOS[gp][1],pf=pfList(),hc=CK.hero.every(c=>c!=null)?clsOf(CK.hero):null;
 const marks={};let nIn=0,nOut=0,nMiss=0;if(CK.mine)for(const x of pf){if(gposOf(x.k)!==gp)continue;const inR=RANKPCT[x.c]<=op,pl=x.a!=='f';if(pl&&inR)nIn++;else if(pl)nOut++;else if(inR)nMiss++;else continue;const m=marks[x.c]=marks[x.c]||{i:0,o:0,m:0};if(pl&&inR)m.i++;else if(pl)m.o++;else m.m++;}
 let cells='';for(let i=0;i<13;i++)for(let j=0;j<13;j++){const k=i*13+j,nm=name(k),on=RANKPCT[k]<=op,m=marks[k];
  cells+=`<button type="button" class="gc${on?' on':''}${i===j?' pr':i<j?' su':''}${hc===k?' me':''}" data-k="${k}">${gName(k)}${m?`<i class="${m.o?'o':m.i?'i':'m'}"></i>`:''}</button>`;}
 b.innerHTML=`<p class="note">Quand personne n'a relancé avant vous, à une table de 6, voici les mains à <b>relancer</b> (en vert) selon votre place. Les autres : on se couche.</p>
 <div class="gpos">${Object.entries(GPOS).map(([k,v])=>`<button type="button" class="chip${gp===k?' on':''}" data-p="${k}">${v[0]}</button>`).join('')}</div>
 <div class="gleg"><span><i class="sw on"></i> à relancer (${Math.round(op)} % des mains)</span><span><i class="sw"></i> se coucher</span></div>
 <div class="grid13">${cells}</div>
 <p class="note">En haut à droite : mains <b>assorties</b> (même couleur, « s »). En bas à gauche : <b>dépareillées</b> (« o »). Diagonale : les paires.</p>
 <label class="gmine"><input type="checkbox" id="cc-mine"${CK.mine?' checked':''}> <span>Afficher <b>mes mains</b> jouées à cette place (parties contre les robots)</span></label>
 ${CK.mine?(pf.length?`<div class="gleg"><span><i class="dot i"></i> jouée, dans la grille : bien (${nIn})</span><span><i class="dot o"></i> jouée hors grille : trop faible (${nOut})</span><span><i class="dot m"></i> couchée alors qu'il fallait relancer (${nMiss})</span></div>${nIn+nOut+nMiss?`<p class="cmine">${nOut>nIn?(nIn+nOut===1?'Attention : la main que vous avez jouée ici était hors de la grille.':`Attention : ${nOut} de vos ${nIn+nOut} mains jouées ici étaient hors de la grille.`)+' Jouer moins de mains vous fera gagner plus.':nMiss>nIn?`Vous êtes très prudent ici : ${nMiss} mains à relancer ont été couchées. Osez !`:`Bien : la plupart de vos mains jouées ici sont dans la grille.`}</p>`:'<p class="note">Pas encore de main jouée à cette place.</p>'}`:'<p class="note">Jouez quelques parties contre les robots : vos mains apparaîtront ici.</p>'):''}
 <div id="cc-gi" class="note" aria-live="polite">Touchez une main pour voir à partir d'où la jouer.</div>`;
 b.querySelectorAll('[data-p]').forEach(x=>x.onclick=()=>{CK.gpos=x.dataset.p;calcGridUI();});
 $('cc-mine').onchange=e=>{CK.mine=e.target.checked;calcGridUI();};
 b.querySelectorAll('.gc').forEach(x=>x.onclick=()=>{const k=+x.dataset.k,p=RANKPCT[k],from=Object.entries(GPOS).find(([,v])=>p<=v[1]);const m=marks[k];
  $('cc-gi').innerHTML=`<b>${gName(k)}</b> fait partie du top ${Math.round(p)} % des mains. ${from?`À relancer à partir de : <b>${from[1][0]}</b> (${from[1][2]}).`:'Trop faible pour relancer en premier : on se couche, quelle que soit la place.'}${m?` Vous l'avez reçue ${m.i+m.o+m.m} fois à cette place.`:''}`;});}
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
