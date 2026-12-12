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
const STAT_REF={vpip:[20,30,'Mains jouées volontairement (VPIP)','Part des mains où vous mettez de l\'argent avant le flop sans y être obligé. Trop haut : vous jouez trop de mains faibles ; trop bas : trop prudent.'],
 pfr:[15,24,'Relance avant le flop (PFR)','Part des mains où vous relancez avant le flop. Proche du VPIP = jeu agressif, ce qui est bon : on entre dans un pot en relançant, rarement en suivant.'],
 tb:[6,11,'Sur-relance (3-bet)','Quand quelqu\'un a relancé avant vous, part des fois où vous sur-relancez.'],
 cb:[50,72,'Mise de continuation (c-bet)','Après avoir relancé avant le flop, part des flops où vous misez quand on vous laisse parler.'],
 af:[1.8,3.5,'Facteur d\'agression (AF)','Après le flop : (mises + relances) ÷ appels. Sous 1,5 : trop passif ; les bons joueurs misent plus qu\'ils ne suivent.'],
 wtsd:[24,33,'Va à l\'abattage (WTSD)','Parmi les mains où vous voyez le flop, part de celles que vous jouez jusqu\'à l\'abattage. Trop haut : vous payez trop souvent jusqu\'au bout.'],
 wsd:[48,58,'Gagne à l\'abattage (W$SD)','Part des abattages que vous gagnez. Bas avec un WTSD haut = vous payez trop de mains perdantes.']};
function statEmpty(){return{h:0,vpip:0,pfr:0,tbo:0,tb:0,cbo:0,cb:0,br:0,ca:0,sf:0,sd:0,wsd:0};}
function statOf(rec,z){const L=rec.log.filter(e=>e.p===0),pre=L.filter(e=>e.st===0);z.h++;
 if(pre.some(e=>e.a==='c'||e.a==='r'))z.vpip++;if(pre.some(e=>e.a==='r'))z.pfr++;
 const fi=rec.log.findIndex(e=>e.p===0&&e.st===0);if(fi>=0&&rec.log.slice(0,fi).filter(e=>e.a==='r').length===1){z.tbo++;if(rec.log[fi].a==='r')z.tb++;}
 const fp=pre.some(e=>e.a==='f');const sawF=!fp&&rec.board.length>=3&&rec.log.some(e=>e.st>=1);
 if(sawF){z.sf++;const lastR=rec.log.filter(e=>e.st===0&&e.a==='r').pop();if(lastR&&lastR.p===0){const fl=rec.log.filter(e=>e.st===1),i0=fl.findIndex(e=>e.p===0);if(i0>=0&&!fl.slice(0,i0).some(e=>e.a==='r')){z.cbo++;if(fl[i0].a==='r')z.cb++;}}
  const folded=L.some(e=>e.a==='f');if(rec.sd&&!folded){z.sd++;if(rec.win.includes(0))z.wsd++;}}
 for(const e of L)if(e.st>0){if(e.a==='r')z.br++;else if(e.a==='c')z.ca++;}return z;}
function statAdd(rec){const p=progLoad();if(rec.N<=2){p.stHU=(p.stHU||0)+1;const zh=Object.assign(statEmpty(),p.sth||{});if(zh.h>=120)for(const k in zh)zh[k]*=0.5;p.sth=statOf(rec,zh);try{styTrack(p);}catch(e){}progStore(p);return;}const z0=Object.assign(statEmpty(),p.st||{});if(z0.h>=120)for(const k in z0)z0[k]*=0.5;p.st=statOf(rec,z0);try{pfAdd(rec,p);}catch(e){}try{styTrack(p);}catch(e){}progStore(p);}
function styTrack(p){const Q=profSrc(p),S=styleOf(Q.z,Q.hu);if(!S)return;const H=p.styH||(p.styH=[]),l=H[H.length-1];if(l&&Math.abs(l.v-S.vpip)+100*Math.abs(l.a-S.agg)<2)return;H.push({v:S.vpip,a:+S.agg.toFixed(3),t:Date.now()});if(H.length>60)H.splice(1,1);}
function statVals(z){const P=(a,b)=>b>=3?Math.round(100*a/b):null;return{vpip:P(z.vpip,z.h),pfr:P(z.pfr,z.h),tb:P(z.tb,z.tbo),cb:P(z.cb,z.cbo),af:z.ca+z.br>=5?Math.round(10*z.br/Math.max(1,z.ca))/10:null,wtsd:P(z.sd,z.sf),wsd:P(z.wsd,z.sd)};}
const STAT_MAX={vpip:60,pfr:50,tb:25,cb:100,af:5,wtsd:60,wsd:100};
const STAT_DO={vpip:['Vous pouvez jouer un peu plus de mains, surtout au bouton et au cutoff.','Jouez moins de mains : couchez les mains faibles avant le flop, surtout en début de parole.'],
 pfr:['Quand vous entrez dans un pot, faites-le plutôt en relançant qu\'en suivant.','Vous relancez trop de mains : gardez vos relances pour les mains du haut de votre sélection.'],
 tb:['Avec vos très bonnes mains, sur-relancez au lieu de simplement suivre.','Vous sur-relancez trop souvent : réservez-le aux grosses mains et à quelques bluffs bien choisis.'],
 cb:['Après avoir relancé avant le flop, misez plus souvent au flop : l\'adversaire rate souvent.','Vous misez presque toujours au flop : sur les tableaux dangereux, parlez plus souvent.'],
 af:['Après le flop, misez et relancez plus, suivez moins.','Vous misez énormément : ralentissez avec les mains moyennes.'],
 wtsd:['Vous abandonnez souvent avant l\'abattage : payez un peu plus avec vos mains correctes.','Vous allez trop souvent jusqu\'au bout : couchez-vous plus avec les mains moyennes face aux grosses mises.'],
 wsd:['Vous perdez beaucoup d\'abattages : payez moins souvent jusqu\'au bout avec des mains moyennes.','Excellent : vous gagnez la plupart de vos abattages (vous pouvez sans doute payer un peu plus).']};
const STAT_HU={vpip:[60,85],pfr:[45,75],tb:[10,22],cb:[55,80],af:[2,4.5],wtsd:[33,45],wsd:[48,58]},STAT_HUMAX={vpip:100,pfr:100,tb:40,cb:100,af:6,wtsd:70,wsd:100};
function statsHTML(z,hu,zh){let HUm=false;if((!z||z.h<10)&&zh&&zh.h>=10){z=zh;HUm=true;}if(!z||z.h<10)return`<p class="note">Vos statistiques apparaîtront après une dizaine de mains jouées contre les robots${z&&z.h?` (${z.h} pour l'instant)`:''}.</p>`+(hu&&!(zh&&zh.h>=10)?`<p class="note">${L3(`Les statistiques du tête-à-tête sont désormais calculées avec leurs propres repères : elles apparaîtront après une dizaine de nouvelles mains à deux.`,`Heads-up stats are now calculated with their own benchmarks: they will appear after about ten new heads-up hands.`,`Las estadísticas del mano a mano ahora se calculan con sus propias referencias: aparecerán tras unas diez manos nuevas entre dos.`)}</p>`:'');
 const v=statVals(z);return`<p class="stleg"><span class="g">● dans la norme</span> <span class="o">● un peu à côté</span> <span class="r">● à corriger</span></p><div class="sts">${Object.keys(STAT_REF).map(k=>{const[lo,hi]=HUm?STAT_HU[k]:STAT_REF[k],[,,t,d]=STAT_REF[k],x=v[k];if(x==null)return'';
  const max=HUm?STAT_HUMAX[k]:STAT_MAX[k],ok=x>=lo&&x<=hi,far=x<lo?x<lo*0.6:x>hi*1.3,cl=ok?'ok':far?'far':'near',nf=y=>k==='af'?String(y).replace('.',','):y+' %',P=y=>Math.max(0,Math.min(100,100*y/max));
  const tag=ok?'✔ Bien':x<lo?(far?'▼ Trop bas':'▼ Un peu bas'):(far?'▲ Trop haut':'▲ Un peu haut'),nm=t.replace(/ \(.*\)/,''),ab=(t.match(/\((.*)\)/)||[])[1]||'';
  return`<details class="st ${cl}"><summary><div class="st1"><span class="stn">${nm}${ab?` <small>${ab}</small>`:''}</span><span class="stp">${tag}</span></div>
  <div class="stg" aria-hidden="true"><i style="left:${P(lo)}%;width:${P(hi)-P(lo)}%"></i><u style="left:${P(x)}%"></u></div>
  <div class="st3"><span>Vous : <b>${nf(x)}</b></span><span>Norme : <b>${nf(lo).replace(' %','')} à ${nf(hi)}</b></span></div></summary>
  <p>${d}</p>${(k==='vpip'||k==='pfr')?'<button type="button" class="rv-btn st-grid">🃏 Voir mes mains sur la grille</button>':''}${ok?'<p class="stdo ok">👍 Vous êtes dans la norme des bons joueurs : continuez ainsi.</p>':`<p class="stdo">👉 ${STAT_DO[k][x<lo?0:1]}</p>`}</details>`;}).join('')}<p class="note">${HUm?L3(`Sur vos ${Math.round(z.h)} dernières mains en tête-à-tête, comparées aux repères du tête-à-tête (à deux, on joue beaucoup plus de mains).`,`Based on your last ${Math.round(z.h)} heads-up hands, compared with heads-up benchmarks (with two players you play far more hands).`,`Sobre tus últimas ${Math.round(z.h)} manos en mano a mano, comparadas con las referencias del mano a mano (entre dos se juegan muchas más manos).`):`Sur vos ${Math.round(z.h)} dernières mains à 3 joueurs ou plus (le tête-à-tête se joue beaucoup plus large et n'est pas compté).`} La bande verte = la norme des bons joueurs, le rond = vous. Touchez une statistique pour l'explication et le conseil.</p></div>`;}
// ---- revoir une main ----
const ACTN={f:'se couche',k:'parle',c:'suit',r:'relance'};
function rpSteps(rec){const N=rec.N,stack=rec.start.slice(),bet=Array(N).fill(0),fold=Array(N).fill(false),steps=[];let pot=0;
 const snap=(txt,extra)=>steps.push(Object.assign({stack:stack.slice(),bet:bet.slice(),fold:fold.slice(),pot:pot+bet.reduce((a,b)=>a+b,0),txt,nb:0},extra));
 const pay=(j,x)=>{x=Math.min(x,stack[j]);stack[j]-=x;bet[j]+=x;};
 if(rec.ante)for(const j of rec.dealt){const x=Math.min(rec.ante,stack[j]);stack[j]-=x;pot+=x;}
 pay(rec.sbS,rec.sb);pay(rec.bbS,rec.bb);snap(`Blindes ${fmtN(rec.sb)}/${fmtN(rec.bb)}${rec.ante?' · ante '+fmtN(rec.ante):''}. Vous êtes ${MPOS_FR[rec.pos[0]]||rec.pos[0]}.`,{st:0});
 let st=0;const nbOf=s=>s===0?0:s+2;const vds=rec.vds.slice();
 for(const e of rec.log){if(e.st!==st){pot+=bet.reduce((a,b)=>a+b,0);bet.fill(0);st=e.st;snap(`${STN[st]} : ${rec.board.slice(0,nbOf(st)).map(cardTxt).join(' ')}`,{st,street:1});}
  if(e.a==='f')fold[e.p]=true;else if(e.a==='c'||e.a==='r')pay(e.p,e.x-bet[e.p]);
  const who=e.p===0?'Vous':rec.names[e.p],verb=e.p===0?{f:'vous couchez',k:'parlez',c:'suivez',r:'relancez'}[e.a]:ACTN[e.a];
  let vd=null;if(e.p===0){const i=vds.findIndex(v=>v.st===e.st);if(i>=0)vd=vds.splice(i,1)[0];}
  snap(`${who} ${e.allin?(e.p===0?'faites tapis':'fait tapis'):verb}${e.a==='r'&&!e.allin?' à '+fmtN(e.x):e.a==='c'?' '+fmtN(bet[e.p]):''}`,{st,act:e.p,vd});}
 const last=Math.max(st,rec.sd?3:st);pot+=bet.reduce((a,b)=>a+b,0);bet.fill(0);
 if(rec.sd&&last>st)for(let k=st+1;k<=3;k++)snap(`${STN[k]} : ${rec.board.slice(0,nbOf(k)).map(cardTxt).join(' ')}`,{st:k,street:1});
 const wn=rec.win.map(j=>j===0?'Vous':rec.names[j]).join(' et ');
 snap(`${rec.sd?'Abattage. ':''}${wn} ${rec.win.length>1?'partagent':rec.win[0]===0?'remportez':'remporte'} ${fmtN(rec.pot)}. ${rec.net>=0?'Gain':'Perte'} pour vous : ${rec.net>=0?'+':''}${fmtN(rec.net)}.`,{st:last,end:1});
 steps.forEach(x=>{x.nb=nbOf(x.st);});return steps;}
function showReplay(rec){if(!rec)return;const S=rpSteps(rec);let k=0;
 let el=$('replay');if(!el){el=document.createElement('div');el.id='replay';el.setAttribute('role','dialog');el.setAttribute('aria-label','Revoir la main');document.body.appendChild(el);}
 const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const draw=()=>{const x=S[k],end=k===S.length-1;
  const rows=rec.dealt.map(j=>{const h=rec.hole[j],show=j===0||(end&&h);return`<div class="rr${x.fold[j]?' fo':''}${x.act===j?' on':''}"><div class="rn">${j===0?'Vous':esc(rec.names[j])} <small>${esc(rec.pos[j]||'')}</small></div><div class="rc">${show&&h?h.map(c=>cardEl(c,'sm')).join(''):'<div class="cd back sm"></div><div class="cd back sm"></div>'}</div><div class="rs">${fmtN(x.stack[j])}${x.bet[j]?`<em>${fmtN(x.bet[j])}</em>`:''}</div></div>`;}).join('');
  const v=x.vd;const lv=v?{ok:['Bonne décision','#5fcf8a'],mid:['Défendable','#f0c45c'],bad:['À améliorer','#e56a5a']}[v.lvl]:null;
  el.innerHTML=`<div class="rp-card rpl"><div class="rpl-h"><div><small>Revoir la main</small><h2>Main ${rec.h} · ${FMTN[rec.fk]||''}</h2></div><button class="x" id="rpl-x" aria-label="Fermer">✕</button></div>
  <div class="rpl-b"><div class="rpl-board">${[0,1,2,3,4].map(i=>i<x.nb?cardEl(rec.board[i]):'<div class="cd ph"></div>').join('')}</div><div class="rpl-pot">Pot ${fmtN(x.pot)}</div></div>
  <div class="rpl-rows">${rows}</div>
  <div class="rpl-txt" aria-live="polite"><b>${esc(x.txt)}</b>${v?`<div class="rpl-vd" style="--c:${lv[1]}"><span>${lv[0]}</span>${v.lvl!=='ok'?` · un expert : <em>${esc(label(v.best))}</em>`:''}<p>${esc(String(v.why||'').replace(/^Un expert jouerait plutôt : [^.]*\. ?/,''))}</p></div>`:''}</div>
  ${x.nb>=0&&rec.hole[0]?`<button type="button" class="rv-btn rpl-calc" id="rpl-c">🧮 Calculer ce moment</button>`:''}<div class="rpl-nav"><button class="big b-dark" id="rpl-0" aria-label="Début">⏮</button><button class="big b-dark" id="rpl-p">◀ Précédent</button><span>${k+1}/${S.length}</span><button class="big b-gold" id="rpl-n">Suivant ▶</button><button class="big b-dark" id="rpl-e" aria-label="Fin">⏭</button></div></div>`;
  $('rpl-x').onclick=()=>el.classList.remove('on');if($('rpl-c'))$('rpl-c').onclick=()=>calcFromReplay(rec,x);$('rpl-0').onclick=()=>{k=0;draw();};$('rpl-e').onclick=()=>{k=S.length-1;draw();};
  $('rpl-p').onclick=()=>{if(k>0){k--;draw();}};$('rpl-n').onclick=()=>{if(k<S.length-1){k++;draw();}};$('rpl-p').disabled=k===0;$('rpl-n').disabled=end;};
 // aller directement à la première décision discutable
 const first=S.findIndex(x=>x.vd&&x.vd.lvl!=='ok');k=first>0?first-1:0;draw();el.classList.add('on');el.scrollTop=0;
 el.onkeydown=e=>{if(e.key==='ArrowRight')$('rpl-n').click();else if(e.key==='ArrowLeft')$('rpl-p').click();else if(e.key==='Escape')el.classList.remove('on');};el.tabIndex=-1;el.focus();}
const handById=id=>handsLoad().find(r=>r.id===id);
function handsListHTML(){const a=handsLoad().slice(-12).reverse();if(!a.length)return'<p class="note">Vos dernières mains contre les robots apparaîtront ici : vous pourrez les revoir coup par coup avec l\'avis du coach.</p>';
 return`<div class="hl">${a.map(r=>{const bad=r.vds.filter(v=>v.lvl==='bad').length;return`<button type="button" class="hlr" data-rid="${r.id}"><span class="hlc">${r.hole[0]?r.hole[0].map(c=>cardEl(c,'sm')).join(''):''}</span><span class="hlt"><b>Main ${r.h}</b> · ${FMTN[r.fk]||''}<small>${r.board.length?r.board.map(cardTxt).join(' '):'Préflop'}</small></span><span class="hln ${r.net>0?'p':r.net<0?'m':''}">${r.net>0?'+':''}${fmtN(r.net)}${bad?`<i title="décisions à revoir">${bad} ⚠</i>`:''}</span></button>`;}).join('')}</div>`;}
function bindHands(root){root.querySelectorAll('[data-rid]').forEach(b=>b.onclick=()=>showReplay(handById(b.dataset.rid)));}
// ---- profil de joueur (style) et mot du coach ----
const STYLES={
 tag:{n:'Serré-agressif',s:'TAG',ic:'🦈',d:"Vous choisissez vos mains et vous les jouez avec autorité. C'est le style des bons joueurs : peu de mains, mais jouées en relançant.",ok:1},
 lag:{n:'Large-agressif',s:'LAG',ic:'🔥',d:"Vous jouez beaucoup de mains et vous mettez la pression. Rentable entre des mains expertes, mais coûteux si vos mains de départ sont trop faibles."},
 mani:{n:'Maniaque',s:'très large et très agressif',ic:'🌪️',d:"Vous relancez presque tout. Les adversaires finiront par vous payer avec de bonnes mains : resserrez vos mains de départ."},
 rock:{n:'Serré-passif',s:'le « roc »',ic:'🪨',d:"Vous jouez peu de mains et vous préférez suivre plutôt que miser. Prudent, mais vous laissez passer des gains : avec vos bonnes mains, misez !"},
 nit:{n:'Ultra-serré',s:'« nit »',ic:'🧊',d:"Vous ne jouez que les très grosses mains. Les adversaires le remarquent et se couchent dès que vous misez : ouvrez un peu plus, surtout au bouton."},
 stat:{n:'Large-passif',s:'« station d\'appel »',ic:'📞',d:"Vous entrez dans beaucoup de pots en suivant et vous payez souvent jusqu'au bout. C'est le profil le plus coûteux : jouez moins de mains, et relancez celles que vous jouez."},
 bal:{n:'Équilibré',s:'en construction',ic:'⚖️',d:"Ni trop large, ni trop serré, ni trop passif : votre jeu est équilibré. Pour devenir serré-agressif, relancez plus souvent les mains que vous décidez de jouer."},
 tim:{n:'Prudent',s:'tendance passive',ic:'🐢',d:"Vous jouez un nombre raisonnable de mains, mais surtout en suivant. Prenez l'initiative : relancer plutôt que suivre fait gagner plus de pots."},
 lpa:{n:'Large',s:'tendance agressive',ic:'🎲',d:"Vous jouez un peu trop de mains, même si vous les jouez avec énergie. Gardez l'agressivité et resserrez vos mains de départ."}};
function styleOf(z,hu){if(!z||z.h<10)return null;const v0=statVals(z);if(v0.vpip==null)return null;const v=hu?Object.assign({},v0,{vpip:Math.round(v0.vpip*0.4),pfr:Math.round((v0.pfr||0)*0.4)}):v0;
 const ratio=v.vpip?Math.min(1,(v.pfr||0)/v.vpip):0,ia=v.af==null?ratio/0.8:0.5*ratio/0.8+0.5*v.af/3.5,agg=Math.max(0,Math.min(1,ia));
 const W=v.vpip<13?'nit':v.vpip<24?'tight':v.vpip<=33?'mid':v.vpip<=46?'loose':'vloose',A=agg>=0.62?'agg':agg<0.4?'pas':'mod';
 let k;if(W==='nit')k=A==='pas'?'nit':(A==='agg'?'tag':'nit');
 else if(W==='tight')k=A==='agg'?'tag':A==='pas'?'rock':'bal';
 else if(W==='mid')k=A==='agg'?'tag':A==='pas'?'tim':'bal';
 else if(W==='loose')k=A==='agg'?'lag':A==='pas'?'stat':'lpa';
 else k=A==='agg'?'mani':A==='pas'?'stat':'lpa';
 if(k==='tag'&&W==='mid'&&v.vpip>33)k='lag';
 return{k,...STYLES[k],vpip:v.vpip,rv:v0.vpip,agg,h:z.h,prov:z.h<30,hu:!!hu};}
// source du profil global : parties à 3 joueurs ou plus, sinon tête-à-tête (seuils adaptés)
function profSrc(p){const a=p.st,b=p.sth;if(a&&a.h>=10&&(!b||a.h>=b.h*0.5))return{z:a,hu:false};if(b&&b.h>=10)return{z:b,hu:true};return{z:a,hu:false};}
function styNote(S,TR,o){const h=Math.round(S.h),tr=TR.length>=2;
 const fr=`Horizontal : nombre de mains jouées (${S.rv} %${S.hu?', en tête-à-tête, où l\'on joue normalement beaucoup plus de mains':''}). Vertical : agressivité (relancer et miser plutôt que suivre). La zone verte, serré-agressif, est la cible des bons joueurs.${tr?' La ligne pointillée montre votre trajet depuis vos débuts : visez la zone verte.':''}${o.game?` Point calculé sur les ${h} mains de cette partie. Votre profil complet, avec tout votre parcours, est dans Ma progression.`:S.prov?` Profil calculé sur ${h} mains : il s'affinera avec les prochaines parties.`:` Calculé sur vos ${h} dernières mains${S.hu?' en tête-à-tête':' à 3 joueurs ou plus'}.`}`;
 const en=`Across: hands played (${S.rv}%${S.hu?', heads-up, where you normally play many more hands':''}). Up: aggression (raising and betting rather than calling). The green zone, tight-aggressive, is where good players aim.${tr?' The dotted line shows your path since you started: aim for the green zone.':''}${o.game?` Dot based on the ${h} hands of this game. Your full profile, with your whole path, is in My progress.`:S.prov?` Profile based on ${h} hands: it will sharpen with your next games.`:` Based on your last ${h} hands${S.hu?' heads-up':' at 3+ player tables'}.`}`;
 const es=`Horizontal: manos jugadas (${S.rv} %${S.hu?', en mano a mano, donde normalmente se juegan muchas más manos':''}). Vertical: agresividad (subir y apostar en lugar de igualar). La zona verde, cerrado-agresivo, es el objetivo de los buenos jugadores.${tr?' La línea de puntos muestra tu recorrido desde el principio: apunta a la zona verde.':''}${o.game?` Punto calculado con las ${h} manos de esta partida. Tu perfil completo, con todo tu recorrido, está en Mi progreso.`:S.prov?` Perfil calculado con ${h} manos: se afinará con las próximas partidas.`:` Calculado con tus ${h} últimas manos${S.hu?' en mano a mano':' en mesas de 3 o más jugadores'}.`}`;
 return L3(fr,en,es);}
function styleHTML(z,trk,o){o=o||{};const S=styleOf(z,o.hu);if(!S)return'';const TR=o.game?[]:(trk||[]).slice(-40);
 const W=300,H=210,L0=34,R0=W-10,T0=26,B0=H-30,x=v=>L0+Math.min(60,Math.max(0,v))/60*(R0-L0),y=a=>B0-Math.max(0.05,Math.min(0.95,a))*(B0-T0),mx=x(26),my=y(0.5);
 const zx0=x(15),zx1=x(30),zy0=y(0.95),zy1=y(0.6),inZ=S.vpip>=15&&S.vpip<=30&&S.agg>=0.6;
 const q=(X,Y,w,h,c)=>`<rect x="${X}" y="${Y}" width="${w}" height="${h}" fill="${c}" fill-opacity=".16"/>`;
 const tx=(t,X,Y,a,c,s,b)=>`<text x="${X}" y="${Y}" text-anchor="${a||'middle'}" fill="${c||'#fff'}" font-size="${s||11}" font-weight="${b||600}" stroke="#101418" stroke-width="3" paint-order="stroke">${t}</text>`;
 const px=x(S.vpip),py=y(S.agg);
 // pas concrets pour rejoindre la zone des gagnants
 const st=[];if(S.vpip>30)st.push(L3('➡️ Jouez <b>moins de mains</b> : couchez les mains faibles avant le flop.','➡️ Play <b>fewer hands</b>: fold weak hands before the flop.','➡️ Juega <b>menos manos</b>: tira las manos débiles antes del flop.'));if(S.vpip<15)st.push(L3('➡️ Jouez <b>un peu plus de mains</b>, surtout au bouton.','➡️ Play <b>a few more hands</b>, especially on the button.','➡️ Juega <b>algunas manos más</b>, sobre todo en el botón.'));if(S.agg<0.6)st.push(L3('⬆️ <b>Relancez</b> plus souvent au lieu de seulement suivre.','⬆️ <b>Raise</b> more often instead of just calling.','⬆️ <b>Sube</b> más a menudo en lugar de solo igualar.'));
 const goal=inZ?`<div class="sty-goal ok"><span>🎉 ${L3('Bravo, vous êtes dans la <b>zone des gagnants</b> ! C\'est là que jouent les bons joueurs : restez-y.','Well done, you are in the <b>winners\' zone</b>! That\'s where good players play: stay there.','¡Bravo, estás en la <b>zona de los ganadores</b>! Ahí juegan los buenos jugadores: quédate.')}</span></div>`
  :`<div class="sty-goal"><b>🎯 ${L3('Objectif : la zone verte des gagnants','Goal: the green winners\' zone','Objetivo: la zona verde de los ganadores')}</b><small>${L3('Les bons joueurs jouent peu de mains, mais ils les jouent en relançant. Pour vous en rapprocher :','Good players play few hands, but they play them by raising. To get closer:','Los buenos jugadores juegan pocas manos, pero las juegan subiendo. Para acercarte:')}</small>${st.map(s=>`<span>${s}</span>`).join('')}</div>`;
 return`<div class="sty"><div class="sty-h"><span class="sty-ic" aria-hidden="true">${S.ic}</span><div><small>${o.game?L3('Votre style sur cette partie','Your style in this game','Tu estilo en esta partida'):L3('Votre profil de joueur','Your player profile','Tu perfil de jugador')+(S.prov?L3(' (provisoire)',' (provisional)',' (provisional)'):'')}</small><b>${S.n}</b> <em>${S.s}</em>${inZ?`<span class="sty-win">🏆 ${L3('Zone des gagnants','Winners\' zone','Zona ganadora')}</span>`:''}</div></div>
 <p>${S.d}</p>
 <svg class="sty-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L3('Carte des styles : vous êtes ','Style map: you are ','Mapa de estilos: eres ')}${S.n}">
 <rect x="${L0}" y="${T0}" width="${R0-L0}" height="${B0-T0}" rx="10" fill="#0c1014"/>
 ${q(L0,T0,mx-L0,my-T0,'#2fbf71')}${q(mx,T0,R0-mx,my-T0,'#f08a3c')}${q(L0,my,mx-L0,B0-my,'#6b8fb8')}${q(mx,my,R0-mx,B0-my,'#e0524f')}
 <line x1="${mx}" x2="${mx}" y1="${T0}" y2="${B0}" stroke="#ffffff30"/><line x1="${L0}" x2="${R0}" y1="${my}" y2="${my}" stroke="#ffffff30"/>
 <rect class="sty-zone" x="${zx0}" y="${zy0}" width="${zx1-zx0}" height="${zy1-zy0}" rx="8" fill="#2fbf71" fill-opacity=".35" stroke="#7dffb0" stroke-width="2" stroke-dasharray="5 3"/>
 ${tx('🎯 '+L3('GAGNANTS','WINNERS','GANADORES'),(zx0+zx1)/2,zy0-5,'middle','#7dffb0',10,800)}
 ${tx('🦈 '+L3('Requin','Shark','Tiburón'),L0+6,my-6,'start','#9ff0c2',10.5)}${tx('🔥 '+L3('Agressif','Aggressive','Agresivo'),R0-6,my-6,'end','#ffc08a',10.5)}
 ${tx('🪨 '+L3('Roc','Rock','Roca'),L0+6,B0-7,'start','#bcd2ee',10.5)}${tx('📞 '+L3('Suiveur','Caller','Igualador'),R0-6,B0-7,'end','#ffaaa8',10.5)}
 ${tx(L3('Peu de mains','Few hands','Pocas manos'),L0,H-12,'start','#ffffff99',10,500)}${tx(L3('Beaucoup de mains →','Many hands →','Muchas manos →'),R0,H-12,'end','#ffffff99',10,500)}
 <text x="12" y="${(T0+B0)/2}" transform="rotate(-90 12 ${(T0+B0)/2})" text-anchor="middle" fill="#ffffff99" font-size="10">${L3('Suit ← → Relance','Calls ← → Raises','Iguala ← → Sube')}</text>
 ${TR.length>=2?(()=>{const P=TR.map(q=>[x(q.v),y(q.a)]).concat([[px,py]]);return`<polyline points="${P.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')}" fill="none" stroke="#f0c45c" stroke-opacity=".6" stroke-width="2" stroke-linejoin="round" stroke-dasharray="4 3"/><circle cx="${P[0][0]}" cy="${P[0][1]}" r="4" fill="#1d1508" stroke="#f0c45c" stroke-width="1.5"/>${tx(L3('départ','start','inicio'),P[0][0]>R0-30?P[0][0]+4:P[0][0]<L0+30?P[0][0]-4:P[0][0],P[0][1]>B0-20?P[0][1]-9:P[0][1]+15,P[0][0]>R0-30?'end':P[0][0]<L0+30?'start':'middle','#f0c45c',9.5,600)}`;})():''}
 ${inZ?'':`<line x1="${px}" y1="${py}" x2="${Math.max(zx0,Math.min(zx1,px))}" y2="${Math.max(zy0,Math.min(zy1,py))}" stroke="#7dffb0" stroke-width="1.5" stroke-dasharray="2 3" marker-end="url(#sty-ar)"/><defs><marker id="sty-ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#7dffb0"/></marker></defs>`}
 <circle class="sty-me" cx="${px}" cy="${py}" r="9" fill="#f3d27a" stroke="#1d1508" stroke-width="2.5"/>
 ${tx(L3('VOUS','YOU','TÚ'),Math.max(L0+14,Math.min(R0-14,px)),py>T0+22?py-14:py+24,'middle','#f3d27a',10.5,800)}
 </svg>
 ${goal}
 <details class="sty-more"><summary>${L3('Comment lire cette carte ?','How to read this map?','¿Cómo leer este mapa?')}</summary><p class="note">${styNote(S,TR,o)}</p></details></div>`;}
// conseils du coach : jamais décourageant, toujours une piste concrète
function coachAdvice(p){const z=p.st,ex=p.exo||{},S=styleOf(z),v=z&&z.h>=10?statVals(z):null,kd=p.kd||{},gaps=[],good=[];
 const T=id=>EXO_THEMES.find(t=>t.id===id);const add=(th,w,why)=>{if(!T(th))return;const g=gaps.find(x=>x.th===th);if(g){g.w+=w;if(!g.whys.includes(why))g.whys.push(why);}else gaps.push({th,w,whys:[why]});};
 if(v){const R=STAT_REF,ok=[];for(const k of Object.keys(R)){const x=v[k];if(x!=null&&x>=R[k][0]&&x<=R[k][1])ok.push('« '+R[k][2].replace(/ \(.*\)/,'').toLowerCase()+' »');}if(ok.length)good.push(ok.length>1?`vos statistiques ${ok.slice(0,3).join(', ')} sont dans la cible`:`votre statistique ${ok[0]} est dans la cible`);
  if(v.vpip>33)add('ouv',1+(v.vpip-33)/8,`vous jouez beaucoup de mains (${v.vpip} %)`);
  if(v.vpip<17)add('ouv',1+(17-v.vpip)/6,`vous jouez peu de mains (${v.vpip} %), même aux bonnes positions`);
  if(S&&S.agg<0.42)add('val',1.4,'vous suivez souvent là où miser rapporterait plus');
  if(v.af!=null&&v.af<1.4)add('flop',1,'après le flop, vous suivez plus que vous ne misez');
  if(v.wtsd!=null&&v.wtsd>36)add('call',1+(v.wtsd-36)/8,'vous allez souvent jusqu\'à l\'abattage');
  if(v.wsd!=null&&v.wsd<45&&z.sd>=6)add('cote',1,'vous perdez une bonne partie de vos abattages');
  if(v.cb!=null&&v.cb<45)add('flop',0.8,'vous misez rarement au flop après avoir relancé');}
 const KT={loose:['call','vous payez des mises avec des mains trop faibles'],tight:['cote','vous vous couchez dans des situations rentables'],passive:['val','avec vos bonnes mains, vous suivez au lieu de miser'],aggro:['flop','vos relances tombent parfois au mauvais moment']};
 const kd2=Object.assign({},kd);if(kd2.loose&&kd2.tight){if(kd2.loose>=kd2.tight)delete kd2.tight;else delete kd2.loose;}
 for(const[k,w]of Object.entries(kd2))if(KT[k]&&w>=1)add(KT[k][0],Math.min(2.5,w/2),KT[k][1]);
 for(const t of EXO_THEMES){const e=ex[t.id];if(e&&e.n>=10){const r=e.ok/e.n;if(r<0.6)add(t.id,1+(0.6-r)*4,`au quiz « ${t.t} », vous êtes à ${Math.round(r*100)} % de bonnes réponses`);else if(e.best>=8)good.push(`vous avez fait ${e.best}/10 au quiz « ${t.t} »`);}}
 const tried=EXO_THEMES.filter(t=>ex[t.id]).length;
 if(tried<2){add('gagne',0.9,'c\'est la base pour lire chaque coup');add('outs',0.8,'savoir compter ses chances change tout au flop');}
 else{const next=EXO_THEMES.find(t=>!ex[t.id]);if(next)add(next.id,0.5,'vous n\'avez pas encore essayé ce thème');}
 const gs=p.grades||[];if(gs.length>=4){const m=L=>L.reduce((a,b)=>a+b.g,0)/L.length,a=m(gs.slice(-3)),b=m(gs.slice(0,Math.min(3,gs.length-3)));if(a>=b+1)good.push(`vos notes progressent (de ${fmt20(b)} à ${fmt20(a)} en moyenne)`);}
 const fresh=[];for(const g of gaps){const e=ex[g.th];if(e&&e.last>=9&&e.at&&(!p.lastGame||e.at>p.lastGame)){g.w*=0.15;fresh.push(g.th);}else if(e&&e.last>=9)g.w*=0.35;}
 gaps.sort((a,b)=>b.w-a.w);const lg=gs.length?gs[gs.length-1]:null;if(lg&&lg.g>=14)good.unshift(L3('votre dernière partie notée a eu ','your last rated game got ','tu última partida con nota tuvo ')+fmt20(lg.g));
 return{S,good:[...new Set(good)].slice(0,3),gaps:gaps.filter(g=>g.w>=0.3).slice(0,2),played:z?z.h:0,fresh};}
function coachHTML(p,short){const A=coachAdvice(p),T=id=>EXO_THEMES.find(t=>t.id===id);
 const open=A.played<10&&!(p.games>0)&&!Object.keys(p.exo||{}).length?"Bienvenue ! Commencez par un quiz, puis une partie contre les robots débutants : je vous dirai ensuite où concentrer vos efforts.":
  A.good.length?`Bravo : ${A.good.length>1?A.good.slice(0,-1).join(', ')+' et '+A.good.slice(-1):A.good[0]}.`:A.played>=10?"Vous avez déjà joué "+A.played+" mains : chaque partie vous fait progresser.":"Bon début !";
 const fr=A.fresh.length?`<p>👏 Bravo pour votre réussite au quiz « ${T(A.fresh[0]).t} » ! Maintenant, mettez-le en pratique : jouez une partie contre les robots, je vous dirai si c'est acquis.</p>`:'';
 const tips=A.gaps.map(g=>`<li><b>${T(g.th).ic} ${T(g.th).t}</b> <span>Pourquoi : ${g.whys.slice(0,2).join(' ; ')}.</span><button type="button" class="chip cch-go" data-th="${g.th}">Faire ce quiz</button>${g.th==='ouv'?'<button type="button" class="chip cch-grid">🃏 Voir ma grille</button>':''}</li>`).join('');
 const solo=A.played<30?`<p class="note">${A.played<10?'Jouez aussi une partie contre les robots (coach activé)':'Encore quelques parties contre les robots'} : votre profil de joueur et mes conseils deviendront plus précis.</p>`:'';
 return`<div class="cch" data-vox><div class="cch-h"><span aria-hidden="true">🧑‍🏫</span><b>Le mot du coach</b>${voxBtn()}</div><p>${open}</p>${fr}${tips?`<p>${A.good.length?'Pour passer un cap, je vous conseille :':'Pour progresser vite, je vous conseille :'}</p><ol>${tips}</ol>`:'<p>Rien à signaler : continuez comme ça, et testez-vous contre des robots plus forts !</p>'}${short?'':solo}<p class="cch-enc">${['Chaque erreur repérée est un progrès : courage !','Les meilleurs joueurs sont passés par là. Vous êtes sur la bonne voie.','Un thème à la fois : la régularité fait la différence.'][Math.floor(Date.now()/864e5)%3]}</p></div>`;}
function coachBind(el){el.querySelectorAll('.cch-go').forEach(b=>b.onclick=()=>{exoOpen();exoStart(b.dataset.th);});el.querySelectorAll('.cch-grid,.st-grid').forEach(b=>b.onclick=e=>{e.preventDefault();calcGrid(null,true);});}
