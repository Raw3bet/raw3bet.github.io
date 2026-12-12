const fixPl=s=>String(s).replace(/(^|[^\d,])1 mains/g,'$11 main').replace(/(^|[^\d,])1 hands/g,'$11 hand').replace(/(^|[^\d,])1 manos/g,'$11 mano');
// ---- coach vocal : la voix du téléphone lit les conseils (aucune installation, fonctionne hors connexion) ----
const VOX_OK=typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined';let voxCur=null,voxV=null;
function voxVoice(){if(!VOX_OK)return null;if(voxV)return voxV;const L=speechSynthesis.getVoices().filter(v=>/^fr/i.test(v.lang));if(!L.length)return null;
 const sc=v=>(/fr[-_]FR/i.test(v.lang)?4:0)+(/natural|neural|premium|enhanced|google|amélie|audrey|thomas|denise|henri/i.test(v.name)?3:0)+(v.localService?1:0);voxV=L.sort((a,b)=>sc(b)-sc(a))[0];return voxV;}
if(VOX_OK&&speechSynthesis.addEventListener)speechSynthesis.addEventListener('voiceschanged',()=>{voxV=null;});
const VOX_R={A:'As',K:'Roi',Q:'Dame',J:'Valet',T:'10'},VOX_S={'♠':'pique','♥':'cœur','♦':'carreau','♣':'trèfle'};
function voxClean(t){return String(t).replace(/\b(10|[2-9TJQKA])\s?([♠♥♦♣])/g,(m,r,s)=>(VOX_R[r]||r)+' de '+VOX_S[s]).replace(/[♠♥♦♣]/g,m=>' '+VOX_S[m]+' ')
 .replace(/(\d)\s?BB\b/g,'$1 grosses blindes').replace(/\bBB\b/g,'grosse blinde').replace(/(\d),(\d)/g,'$1 virgule $2').replace(/\s?%/g,' pour cent').replace(/≈/g,'environ ').replace(/×/g,' fois ').replace(/÷/g,' divisé par ').replace(/→/g,', ')
 .replace(/\bvs\b/g,'contre').replace(/\b3-bet\b/gi,'3 bet').replace(/\bc-bet\b/gi,'c bet').replace(/\bAKs\b/g,'As Roi assortis').replace(/\bAKo\b/g,'As Roi dépareillés')
 .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}✓✗●○▶]/gu,' ').replace(/\s*\n+\s*/g,'. ').replace(/\s{2,}/g,' ').trim();}
function voxStop(){if(VOX_OK)speechSynthesis.cancel();if(voxCur)voxCur.classList.remove('on');voxCur=null;}
function voxSay(t,btn){if(!VOX_OK||!t)return;voxStop();try{speechSynthesis.resume();}catch(e){}const parts=voxClean(t).match(/[^.!?;:]+[.!?;:]?/g)||[];let k=0;if(btn){btn.classList.add('on');voxCur=btn;}
 const next=()=>{if(k>=parts.length){if(btn&&voxCur===btn)voxStop();return;}const u=new SpeechSynthesisUtterance(parts[k++].trim());u.lang='fr-FR';const v=voxVoice();if(v)u.voice=v;u.rate=me.voxRate||1.03;u.pitch=1;u.onend=next;u.onerror=()=>{if(voxCur===btn)voxStop();};speechSynthesis.speak(u);};next();}
function voxBtn(){return VOX_OK?'<button type="button" class="vox" aria-label="Écouter le coach" title="Écouter">🔊</button>':'';}
function voxText(b){if(b.dataset&&b.dataset.t)return b.dataset.t;const box=b.closest('[data-vox]')||b.parentElement;const c=box.cloneNode(true);c.querySelectorAll('.vox,button,.ex-rule span,.note').forEach(e=>{if(e.matches('.ex-rule span'))e.textContent='À retenir : ';else e.remove();});return c.innerText;}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.vox');if(!b)return;e.preventDefault();e.stopPropagation();if(voxCur===b){voxStop();return;}voxSay(voxText(b),b);},true);
function voxAuto(t){if(me.voxAuto&&VOX_OK)voxSay(t);}
// fin de main : le coach lit ses verdicts sur les décisions de la main
// ---- les 5 règles d'or du débutant (aide-mémoire, montré avant la 1re partie) ----
const GOLD=[['🃏','Jouez peu de mains','Environ 1 main sur 4 : les paires, As avec une grosse carte, deux figures. Regardez le « top x % » au-dessus des boutons : au-delà de 25 %, jetez (au bouton, jusqu\'à 44 % ; en tête-à-tête, jusqu\'à 80 %). Tout est sur la grille des mains, dans les exercices.'],
 ['⬆️','Entrez en relançant','Si votre main est bonne, relancez au lieu de suivre : vous gagnez souvent le pot tout de suite, et sinon vous avez l\'initiative.'],
 ['🎯','Misez quand vous touchez','Paire du haut ou mieux : misez environ ½ à ¾ du pot. Vous n\'avez rien et l\'adversaire mise : couchez-vous sans regret.'],
 ['⚖️','Comparez deux chiffres','Payez seulement si vos « chances » dépassent le « il faut x % » affiché par le coach. C\'est la règle qui fait gagner sur la durée.'],
 ['🌊','Les tirages','Avec 8 outs ou plus (couleur, quinte par les deux bouts), suivre une petite mise est rentable. Comptez : outs × 2 ≈ % pour la carte suivante.']];
function goldShow(first){me.goldSeen=1;try{saveMe();}catch(e){}let d=document.getElementById('gold');if(d)d.remove();d=document.createElement('div');d.id='gold';d.className='lxpop gold';
 d.innerHTML=`<div><b>${first?'Avant de jouer : ':''}les 5 règles d'or</b><ol>${GOLD.map(([i,t,x])=>`<li><span>${i}</span><div><strong>${t}</strong><br>${x}</div></li>`).join('')}</ol><p class="note">Le coach vous corrige à chaque fin de main : touchez ses pastilles ✓ ≈ ✗ pour comprendre. Les mots soulignés en pointillé s'expliquent d'un toucher.</p><button type="button" class="chip">C'est parti</button></div>`;
 d.onclick=ev=>{if(ev.target===d||ev.target.tagName==='BUTTON')d.remove();};document.body.appendChild(d);}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-gold]');if(b){e.preventDefault();goldShow(false);}},true);
function vdRule(x){const a=x.a,b=x.vd&&x.vd.best?x.vd.best.a:null,k=y=>y==='k'||y==='c'?'c':y,pre=x.st===0;if(!b||x.vd.lvl==='ok')return'';
 if(pre){if(k(a)==='c'&&b==='r')return'Avec une bonne main avant le flop, relancez au lieu de suivre : vous prenez l\'initiative et gagnez souvent le pot tout de suite.';
  if(a!=='f'&&b==='f')return'Avant le flop, jetez les mains faibles : jouer moins de mains, mais les jouer fort, c\'est le secret n°1. Regardez le « top x % » au-dessus des boutons.';
  if(a==='f'&&b!=='f')return'Cette main était assez forte pour jouer ici. Plus vous êtes proche du bouton (et moins il reste de joueurs derrière), plus vous pouvez jouer de mains.';
  if(a==='r'&&k(b)==='c')return'Relancer ici n\'apporte rien : suivre garde les mains plus faibles dans le coup.';}
 if(k(a)==='c'&&b==='f')return'Ne payez que si vos chances dépassent le « il faut x % » affiché par le coach.';
 if(a==='f'&&k(b)==='c')return'Vos chances dépassaient le « il faut x % » : payer était rentable à long terme.';
 if(a==='f'&&b==='r')return'Main trop forte pour abandonner : avec une grosse main ou un gros tirage, on relance.';
 if(k(a)==='c'&&b==='r')return'Avec une main forte, misez ou relancez pour la valeur : les adversaires paient avec moins bien. Suivre ou checker laisse filer des jetons.';
 if(a==='r'&&k(b)==='c')return'Miser ici fait fuir les mains plus faibles et ne garde que les meilleures : checkez ou suivez.';
 if(a==='r'&&b==='f')return'Ce bluff coûte trop cher : bluffez plutôt avec un tirage (semi-bluff), qui peut encore gagner s\'il est payé.';
 return'';}
function vdExpHTML(x){const v=x.vd,lv=v.lvl==='ok'?'✓ Bonne décision':v.lvl==='mid'?'≈ Défendable':'✗ À améliorer',r=vdRule(x);const t=typeof lexify==='function'?lexify:(s=>s);
 return`<div class="rs-exp ${v.lvl}"><b>${lv} · ${STN[x.st]}</b> ${t(String(v.why))}${r?`<div class="rs-rule">📌 <b>À retenir :</b> ${t(r)}</div>`:''}</div>`;}
function voxHandTxt(L){return L.map(x=>{const r=vdRule(x);return STN[x.st]+' : '+(x.vd.lvl==='ok'?'bonne décision':x.vd.lvl==='mid'?'décision défendable':'à améliorer')+'. '+String(x.vd.why).replace(/<[^>]+>/g,' ')+(r?' À retenir : '+r:'');}).join(' ');}
let voxHK='';function voxHand(k,L){if(!L.length||voxHK===k)return;voxHK=k;voxAuto(voxHandTxt(L));}
function voxHandBtn(L){return VOX_OK&&L.length?`<button type="button" class="vox" aria-label="Écouter le coach" title="Écouter" data-t="${voxHandTxt(L).replace(/"/g,'&quot;')}">🔊</button>`:'';}
const voxBusy=()=>VOX_OK&&(speechSynthesis.speaking||speechSynthesis.pending);
// téléphones (iPhone surtout) : la voix doit être « débloquée » par un premier toucher de l'écran
let voxUnl=false;document.addEventListener('pointerdown',()=>{if(voxUnl||!VOX_OK||!me.voxAuto)return;voxUnl=true;try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;u.lang='fr-FR';speechSynthesis.speak(u);}catch(e){}},true);
// ================= progression : bilan de partie, expérience, écussons =================
const PROG_KEY='hu-prog';
function progLoad(){try{const p=JSON.parse(localStorage.getItem(PROG_KEY));if(p&&typeof p.xp==='number')return Object.assign(progEmpty(),p);}catch(e){}return progEmpty();}
function progEmpty(){return{xp:0,games:0,wins:0,itm:0,fmt:{},grades:[],tot:{dec:0,ok:0,mid:0,bad:0,folds:0,aiCalls:0},badges:{},streak:0};}
function progStore(p){try{localStorage.setItem(PROG_KEY,JSON.stringify(p));}catch(e){}cloudDirty();}
// niveaux : il faut 120, puis 120+60, puis 120+120… points d'expérience
const lvlNeed=n=>120+60*(n-1);
let myLvC={t:0,v:0};function myLvl(){if(me.showLv===false)return 0;const n=Date.now();if(n-myLvC.t>4000){myLvC={t:n,v:lvlOf(progLoad().xp||0).n};}return myLvC.v;}
function lvlOf(xp){let n=1,left=xp;while(left>=lvlNeed(n)){left-=lvlNeed(n);n++;}return{n,cur:left,need:lvlNeed(n)};}
const LVT=[[1,'Débutant'],[4,'Amateur'],[8,'Régulier'],[13,'Grinder'],[19,'Requin'],[26,'Pro'],[35,'Légende']];
const lvlTitle=n=>LVT.filter(x=>n>=x[0]).slice(-1)[0][1];
// écussons
const BADGES=[
 {id:'first',t:'Premier pas',d:'Terminer une première partie.',k:'b',g:'♣'},
 {id:'games10',t:'Habitué du club',d:'Jouer 10 parties d\'entraînement.',k:'b',g:'10'},
 {id:'win1',t:'Première victoire',d:'Gagner un tournoi contre les robots.',k:'s',g:'★'},
 {id:'hero',t:'Bon call',d:'Payer un tapis adverse à raison (le coach valide).',k:'s',g:'✓'},
 {id:'disc',t:'Discipline',d:'Réussir 50 bonnes décisions de se coucher.',k:'s',g:'50'},
 {id:'itm10',t:'Dans l\'argent',d:'Finir dans les places payées d\'une table de 10.',k:'s',g:'$'},
 {id:'streak3',t:'Série solide',d:'Obtenir 14/20 ou plus trois parties de suite.',k:'s',g:'×3'},
 {id:'lvl10',t:'Niveau 10',d:'Atteindre le niveau 10.',k:'s',g:'X'},
 {id:'expresso5',t:'Roi de l\'Expresso',d:'Gagner 5 Expresso.',k:'g',g:'♛'},
 {id:'shark',t:'Chasseur de requins',d:'Gagner un tournoi contre des robots experts.',k:'g',g:'♠'},
 {id:'grade16',t:'Mention très bien',d:'Obtenir 16/20 ou plus sur une partie (10 décisions minimum).',k:'g',g:'16'},
 {id:'perfect',t:'Sans faute',d:'Aucune erreur sur une partie d\'au moins 10 décisions.',k:'g',g:'✦'},
 {id:'prog',t:'En progrès',d:'Moyenne de vos 5 dernières notes supérieure de 2 points à celle de vos 5 premières.',k:'g',g:'↗'},
 {id:'exo1',t:'Studieux',d:'Terminer une série d\'exercices.',k:'b',g:'✎'},
 {id:'exo10',t:'Copie parfaite',d:'Faire 10/10 à une série d\'exercices.',k:'s',g:'10'},
 {id:'exoall',t:'Tour complet',d:'Obtenir au moins 8/10 dans chacun des thèmes d\'exercices.',k:'g',g:'8'},
 {id:'games50',t:'Pilier du club',d:'Jouer 50 parties d\'entraînement.',k:'g',g:'50'},
];
const BKC={b:['#d79a5d','#8a5228'],s:['#e3e9ef','#8d99a6'],g:['#ffe08a','#c18a12']};
function badgeSvg(b,on){const[c1,c2]=on?BKC[b.k]:['#4a5058','#2b2f34'],id='bg'+b.id+(on?1:0);
 return`<svg viewBox="0 0 48 56" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
 <path d="M24 2 L44 9 V27 C44 41 35 49 24 54 C13 49 4 41 4 27 V9 Z" fill="url(#${id})" stroke="${on?'#fff8':'#ffffff22'}" stroke-width="1.5"/>
 <path d="M24 7 L39 12.5 V27 C39 38 32 44.5 24 48.5 C16 44.5 9 38 9 27 V12.5 Z" fill="none" stroke="${on?'#0004':'#0003'}" stroke-width="1.2"/>
 <text x="24" y="${b.g.length>1?33:35}" text-anchor="middle" font-family="Barlow Condensed,Barlow,sans-serif" font-weight="800" font-size="${b.g.length>2?13:b.g.length>1?15:20}" fill="${on?'#1d1508':'#7d858e'}">${b.g}</text></svg>`;}
// ---- analyse des décisions d'une partie ----
const PKIND={tight:'Trop prudent',loose:'Trop large',passive:'Trop passif',aggro:'Agressivité mal placée'};
const PADV={
 tight:"Vous vous couchez dans des situations rentables. Comparez vos chances à la cote du pot : si vos chances dépassent le pourcentage demandé, payer rapporte à long terme.",
 loose:"Vous payez ou relancez trop souvent avec des mains insuffisantes. Avant de payer, vérifiez que vos chances dépassent la cote du pot, et méfiez-vous des tapis : ce sont rarement des bluffs.",
 passive:"Avec vos bonnes mains, misez et relancez pour faire payer les mains plus faibles : se contenter de suivre laisse de la valeur sur la table.",
 aggro:"Vos relances tombent dans des spots où suivre ou parler était meilleur. Gardez vos relances pour les mains fortes et les bons tirages."};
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
const mention=g=>g>=17?'Excellent':g>=15?'Très bien':g>=13?'Bien':g>=11?'Assez bien':g>=9?'Passable':'À travailler';
// ---- XP selon le niveau des robots : plus les robots sont forts, plus la partie rapporte ----
// Les débutants rapportent de moins en moins quand on progresse : il faut monter de niveau pour continuer à gagner des XP.
function xpMult(sk,lv){return sk==='deb'?(lv<=2?1:lv<=3?0.5:lv<=5?0.25:0.1):sk==='reg'?(lv<=10?1:0.5):sk==='exp'?1.5:sk==='pro'?2:(lv<=3?1:0.75);}
function xpMultTxt(sk,lv){const n={deb:L3('Robots débutants','Beginner bots','Bots principiantes'),reg:L3('Robots réguliers','Regular bots','Bots regulares'),exp:L3('Robots experts','Expert bots','Bots expertos'),pro:L3('Robots champions','Champion bots','Bots campeones'),mix:L3('Robots mélangés','Mixed bots','Bots mezclados')}[sk]||'';return n;}
function xpAdvice(sk,lv){const m=xpMult(sk,lv);if(sk==='deb'&&lv>3)return L3('Les robots débutants ne vous rapportent presque plus d\'XP à votre niveau. Passez aux robots réguliers ou experts pour continuer à progresser.','Beginner bots barely give you XP at your level. Move up to regular or expert bots to keep progressing.','Los bots principiantes casi no te dan XP a tu nivel. Pasa a bots regulares o expertos para seguir progresando.');
 if(sk==='reg'&&lv>10)return L3('À votre niveau, les robots réguliers rapportent moitié moins d\'XP. Les experts et les champions rapportent beaucoup plus.','At your level, regular bots give half the XP. Experts and champions give much more.','A tu nivel, los bots regulares dan la mitad de XP. Los expertos y campeones dan mucho más.');
 if(sk==='deb'&&m<1)return L3('Les robots débutants rapportent deux fois moins d\'XP. Passez aux réguliers dès que vous gagnez souvent.','Beginner bots give half the XP. Move up to regulars once you win often.','Los bots principiantes dan la mitad de XP. Sube a regulares cuando ganes a menudo.');return'';}
// ---- enregistrement d'une partie terminée ----
// ctx : {fmt, mode:'t'|'c', skill, place, N, win, itm, abandon, hands, cashBB}
function progRecord(ctx,list){const p=progLoad(),A=analyse(list),lv0=lvlOf(p.xp).n,had=new Set(Object.keys(p.badges));
 let xp=0;const det=[];const add=(v,t)=>{if(v>0){xp+=v;det.push([t,v]);}};
 const short=!ctx.win&&!ctx.itm&&!(ctx.mode==='c'&&ctx.cashBB>0)&&(ctx.hands||0)<8;// partie perdue très vite : pas d'XP de partie (empêche de « farmer » en perdant exprès)
 if(short&&!ctx.abandon){add(3,L3('Partie très courte','Very short game','Partida muy corta'));}
 else if(A.n>=3||ctx.win||ctx.itm){add(ctx.abandon?8:20,ctx.abandon?'Partie interrompue':'Partie terminée');add(A.ok*3+A.mid,'Bonnes décisions');
  if(ctx.win)add(ctx.N>=6?80:50,'Victoire');else if(ctx.itm)add(30,'Places payées');
  if(A.grade!=null&&A.n>=6&&A.grade>10)add(Math.round((A.grade-10)*4*(1-0.6*(A.nh||0)/A.n)),'Note '+fmt20(A.grade)+(A.nh?' (avec Conseil '+A.nh+'/'+A.n+')':''));
  if(!ctx.club){if(ctx.skill==='pro'&&!ctx.abandon)add(15,'Robots champions');else if(ctx.skill==='exp'&&!ctx.abandon)add(10,'Robots experts');}
  if(ctx.club&&ctx.hum>0&&!ctx.abandon)add(Math.min(40,10*ctx.hum),L3(`Contre de vrais joueurs (${ctx.hum})`,`Against real players (${ctx.hum})`,`Contra jugadores reales (${ctx.hum})`));
  const bOnly=ctx.club&&ctx.bots>0&&!ctx.hum;// table avec seulement des robots : mêmes règles d'XP que l'entraînement
  if(!ctx.club||bOnly){const sk1=ctx.club?ctx.bsk:ctx.skill;const m=xpMult(sk1,lv0);if(m!==1){const x2=Math.round(xp*m);det.push([xpMultTxt(sk1,lv0),'×'+String(m).replace('.',L3(',','.',','))]);if(m<1)det.push([L3('XP retirés','XP removed','XP retirados'),String(x2-xp)]);else det.push([L3('Bonus de niveau','Level bonus','Bonus de nivel'),'+'+(x2-xp)]);xp=x2;}}}
 else if(!ctx.abandon)add(5,'Partie terminée');
 p.xp+=xp;{const ck=ctx.club?(ctx.mtt?'mtt':ctx.sale?'open':'amis'):'train',vs=!ctx.club?'ia':ctx.hum>0?(ctx.bots>0?'mix':'hum'):(ctx.bots>0?'ia':'hum'),cnt=!ctx.abandon||ctx.hands>=10;p.vs=p.vs||{};p.md=p.md||{};
  for(const o of [p.vs[vs]||(p.vs[vs]={g:0,w:0,itm:0,xp:0}),p.md[ck]||(p.md[ck]={g:0,w:0,itm:0,xp:0})]){if(cnt)o.g++;if(ctx.win||(ctx.mode==='c'&&ctx.cashBB>0))o.w++;if(ctx.itm||ctx.win||(ctx.mode==='c'&&ctx.cashBB>0))o.itm++;o.xp+=xp;}}
 if(!ctx.club&&!ctx.abandon&&((ctx.hands||0)>=5||ctx.win))p.gfull=(p.gfull||0)+1;// partie vraiment jouée (missions)
 if(A.n>=3)p.lastGame=Date.now();if(!ctx.abandon||ctx.hands>=10)p.games++;if(ctx.win)p.wins++;if(ctx.itm)p.itm++;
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
 return{A,xp,det,lv0,lv1:lvlOf(p.xp).n,p,nb,adv:ctx.club?(ctx.bots>0&&!ctx.hum&&ctx.bsk?xpAdvice(ctx.bsk,lv0):''):xpAdvice(ctx.skill,lv0)};}
const fmt20=g=>(Math.round(g*2)/2).toLocaleString('fr-FR')+'/20';
const FMTN={club:'Entre amis',hu:'Tête-à-tête',x3:'Expresso',m6:'6 max',m10:'Table de 10'};
// ---- écran de bilan ----
const REPS_KEY='hu-reps';function repsLoad(){try{const r=JSON.parse(localStorage.getItem(REPS_KEY)||'[]');return Array.isArray(r)?r:[];}catch(e){return[];}}
function repsSave(ctx,R){try{const c={};for(const k in ctx)if(k[0]!=='_')c[k]=ctx[k];const L=repsLoad();L.unshift({at:Date.now(),ctx:c,R:{A:R.A,xp:R.xp,det:R.det,lv0:R.lv0,lv1:R.lv1,nb:R.nb}});localStorage.setItem(REPS_KEY,JSON.stringify(L.slice(0,15)));}catch(e){}}
function repsOpen(i){const e=repsLoad()[i];if(!e)return;showReport(Object.assign({},e.ctx,{_view:1,_R:Object.assign({},e.R,{p:progLoad()})}),[],null,null);}
function showReport(ctx,list,onAgain,onMenu){if(!ctx._R&&!ctx._view){const l0=repsLoad()[0];if(l0&&Date.now()-l0.at<120000&&l0.ctx.fmt===ctx.fmt&&l0.ctx.hands===ctx.hands&&!!l0.ctx.club===!!ctx.club&&(l0.ctx.gid||0)===(ctx.gid||0)){ctx=Object.assign({},l0.ctx,ctx,{_R:Object.assign({},l0.R,{p:progLoad()})});}}
 const fresh=!ctx._R,R=ctx._R||(ctx._R=progRecord(ctx,list));if(fresh)repsSave(ctx,R);const A=R.A,p=R.p,L=lvlOf(p.xp),esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const head=ctx.club?(ctx.win?'Victoire ! 🏆':ctx.out?'Vous êtes éliminé':'Votre bilan'):ctx.abandon?'Partie interrompue':ctx.mode==='c'?'Fin de session':ctx.win?'Victoire !':ctx.itm?'Dans l\'argent !':'Partie terminée';
 const sub=ctx.club?`${ctx.sale?(ctx.sale==='c'?'Cash game en ligne':'Sit & Go en ligne'):'Partie entre amis'} · ${ctx.mode==='c'?`${ctx.hands} mains · ${ctx.cashBB>=0?'+':''}${f1(ctx.cashBB||0)} BB`:`${ctx.place?ctx.place+(ctx.place===1?'er':'e')+' sur '+ctx.N+' · ':''}${ctx.hands} mains`}`:ctx.abandon?`${FMTN[ctx.fmt]||''} · ${ctx.hands||0} mains jouées`:ctx.mode==='c'?`${FMTN[ctx.fmt]} · cash game · ${ctx.hands} mains · ${ctx.cashBB>=0?'+':''}${f1(ctx.cashBB||0)} BB`:`${FMTN[ctx.fmt]} · ${ctx.win?'1er':ctx.place+'e'} sur ${ctx.N} · ${ctx.hands} mains`;
 const g=A.n>=6?A.grade:null,ring=g==null?0:g/20,col=g==null?'#6b737c':g>=15?'#5fcf8a':g>=11?'#f0c45c':'#e56a5a';
 const H=[];
 H.push(`<div class="rp-top"><div class="rp-grade" style="--p:${ring};--gc:${col}"><div>${g==null?'—':`<b>${(Math.round(g*2)/2).toLocaleString('fr-FR')}</b><small>/20</small>`}</div></div>
  <div class="rp-h"><small>Bilan du coach</small><h2>${head}</h2><p>${esc(fixPl(sub))}</p>${g!=null?`<div class="rp-men" style="color:${col}">${mention(g)}</div>${A.n<6?'<div class="note">Partie trop courte pour compter dans votre moyenne (6 décisions minimum).</div>':''}${A.n>=6?`<div class="rp-help">${A.nh?L3(`💡 ${A.nh>=A.n?`Conseil utilisé à <b>chaque décision</b> (${A.n}).`:`Vous avez demandé le Conseil pour <b>${A.nh}</b> de vos ${A.n} décisions.`} ${A.ns>=6?`<b>Sans aide : ${fmt20(A.gs)}</b> (sur vos ${A.ns} décisions prises seul).`:'Pas assez de décisions prises seul pour une note sans aide (6 minimum).'}`,`💡 ${A.nh>=A.n?`Hint used on <b>every decision</b> (${A.n}).`:`Hint used on <b>${A.nh}</b> decision${A.nh>1?'s':''} out of ${A.n}.`} ${A.ns>=6?`<b>Without help: ${fmt20(A.gs)}</b> (on your ${A.ns} decisions made alone).`:'Not enough decisions made alone for a no-help grade (6 minimum).'}`,`💡 ${A.nh>=A.n?`Consejo usado en <b>cada decisión</b> (${A.n}).`:`Consejo usado en <b>${A.nh}</b> ${A.nh>1?'decisiones':'decisión'} de ${A.n}.`} ${A.ns>=6?`<b>Sin ayuda: ${fmt20(A.gs)}</b> (sobre tus ${A.ns} decisiones tomadas solo).`:'No hay suficientes decisiones tomadas solo para una nota sin ayuda (mínimo 6).'}`):L3('✓ Partie jouée sans le Conseil : cette note est 100 % la vôtre.','✓ Played without hints: this grade is 100% yours.','✓ Partida jugada sin Consejo: esta nota es 100 % tuya.')}</div>`:''}${!ctx.win&&!ctx.itm&&ctx.mode!=='c'&&!ctx.abandon&&(!ctx.club||ctx.out)&&g>=14&&!A.bigBad?'<div class="note">Perdu, mais bien joué : à court terme, la chance décide souvent. Continuez comme ça, ça paiera.</div>':''}${A.bigBad?`<div class="note">⚠️ ${A.bigBad>1?L3(A.bigBad+' grosses erreurs',A.bigBad+' big mistakes',A.bigBad+' errores graves'):L3('1 grosse erreur','1 big mistake','1 error grave')} ${L3('(tapis ou gros paiement mal joué) : elles comptent beaucoup plus dans la note, et chacune retire 1 point.','(all-in or big call misplayed): they weigh much more in the grade, and each one costs 1 point.','(all-in o pago grande mal jugado): pesan mucho más en la nota y cada uno resta 1 punto.')}</div>`:''}`:`<div class="rp-men">Trop peu de décisions pour une note${me.coach||ctx.club?'':' (coach désactivé)'}</div>`}</div></div>`);
 if(A.n){H.push(`<div class="rp-stats"><div><b>${A.n}</b><span>décisions</span></div><div><b class="ok">${A.ok}</b><span>bonnes</span></div><div><b class="mid">${A.mid}</b><span>défendables</span></div><div><b class="bad">${A.bad}</b><span>à améliorer</span></div></div>`);
  const bar=(t,v,n)=>v==null?'':`<div class="rp-bar"><span>${t} <small>(${n})</small></span><i><u style="width:${v}%;background:${v>=75?'#5fcf8a':v>=55?'#f0c45c':'#e56a5a'}"></u></i><b>${v} %</b></div>`;
  H.push(`<div class="rp-sec"><h3>Précision</h3>${bar('Avant le flop',A.pre,A.npre)}${bar('Après le flop',A.post,A.npost)}</div>`);
  const strong=[];if(A.pre!=null&&A.pre>=80&&A.npre>=4)strong.push('Bon choix de mains de départ');if(A.post!=null&&A.post>=80&&A.npost>=3)strong.push('Bonne lecture après le flop');if(A.folds>=3)strong.push(`${A.folds} bons abandons : vous savez lâcher une main`);if(A.aiCalls&&!A.bigBad)strong.push('Un tapis payé à raison');if(!A.top.length&&A.n>=4)strong.push('Aucun défaut récurrent');
  if(strong.length)H.push(`<div class="rp-sec"><h3>Vos points forts</h3><ul class="rp-ul ok">${strong.map(x=>`<li>${x}</li>`).join('')}</ul></div>`);
  if(A.top.length){const[k]=A.top[0];H.push(`<div class="rp-sec"><h3>À travailler : ${PKIND[k].toLowerCase()}</h3><p class="rp-adv">${PADV[k]}</p>${(()=>{const OPP={tight:'loose',loose:'tight',passive:'aggro',aggro:'passive'},m=A.top[0],o=A.top.slice(1).filter(x=>x[0]!==OPP[m[0]]&&x[1]>=Math.max(2,m[1]*0.4));return o.length?`<p class="note">Aussi : ${o.map(x=>PKIND[x[0]].toLowerCase()).join(', ')}.</p>`:'';})()}${A.pre!=null&&A.post!=null&&A.npre>=4&&A.pre+15<A.post?'<p class="note">Vos décisions avant le flop sont votre point faible : suivez le pourcentage de mains à jouer que le coach affiche selon votre position.</p>':''}</div>`);}
  if(A.worst.length)H.push(`<div class="rp-sec"><h3>Vos erreurs les plus coûteuses</h3>${A.worst.map(x=>`<div class="rp-err"><div class="rp-cards">${x.hole?x.hole.map(c=>cardEl(c)).join(''):''}</div><div><b>Main ${x.h} · ${STN[x.st]}${x.board&&x.board.length?' <span class="note">('+x.board.map(cardTxt).join(' ')+')</span>':''}</b><p>Vous avez choisi : <em>${label({a:x.a,to:x.x,allin:false,bet:false})}</em> · un expert : <em>${label(x.vd.best)}</em></p><p class="note">${esc(String(x.vd.why).replace(/^Un expert jouerait plutôt : [^.]*\. ?/,''))}</p>${x.gid&&handById(x.gid+'-'+x.h)?`<button type="button" class="rv-btn" data-rid="${x.gid}-${x.h}">▶ Revoir la main</button>`:''}</div></div>`).join('')}</div>`);}
 // style, statistiques de la partie et conseils
 {if(ctx.gid!=null){const zg=statEmpty();let hu=0,nn=0;for(const r of handsLoad())if(r.gid===ctx.gid){statOf(r,zg);nn++;if(r.N<=2)hu++;}const sg=styleHTML(zg,null,{game:1,hu:hu>nn/2});H.push(`<div class="rp-sec"><h3>${L3('Votre style de jeu','Your playing style','Tu estilo de juego')}</h3>${sg||`<p class="note">${L3('Partie trop courte pour situer votre style (10 mains minimum).','Game too short to place your style (10 hands minimum).','Partida demasiado corta para situar tu estilo (10 manos mínimo).')}</p>`}</div>`);}
  if(ctx.gid!=null){const z=statEmpty();for(const r of handsLoad())if(r.gid===ctx.gid&&r.N>2)statOf(r,z);if(z.h>=10)H.push(`<div class="rp-sec"><h3>Vos statistiques sur cette partie <small class="note">(${z.h} mains)</small></h3>${statsHTML(z)}</div>`);}
  H.push(`<div class="rp-sec"><h3>Pour progresser</h3>${coachHTML(p)}${typeof lexHTML==='function'?lexHTML():''}</div>`);}
 // expérience
 const pct=Math.round(100*L.cur/L.need);
 H.push(`<div class="rp-sec rp-xp"><h3>${L3(`Expérience`,`Experience`,`Experiencia`)} <span class="rp-gain">+${R.xp} XP</span></h3><div class="rp-lv"><b>${L3('Niveau','Level','Nivel')} ${L.n}</b> · ${lvlTitle(L.n)}${R.lv1>R.lv0?` <span class="rp-up">${L3('Niveau supérieur !','Level up!','¡Subes de nivel!')}</span>`:''}</div><div class="xpbar"><i style="width:${pct}%"></i></div><small class="note">${L.cur} / ${L.need} XP ${L3("avant le niveau","to level","para el nivel")} ${L.n+1}</small>${R.det.length?`<ul class="rp-det">${R.det.map(d=>`<li><span>${d[0]}</span><b>${typeof d[1]==='string'?d[1]:'+'+d[1]}</b></li>`).join('')}</ul>`:''}${R.adv?`<p class="rp-xpadv">⬆️ ${R.adv}</p>`:''}</div>`);
 if(R.nb.length)H.push(`<div class="rp-sec"><h3>${R.nb.length>1?'Nouveaux écussons':'Nouvel écusson'} !</h3><div class="rp-badges">${R.nb.map(id=>{const b=BADGES.find(x=>x.id===id);return`<div class="bdg on new">${badgeSvg(b,1)}<b>${b.t}</b><small>${b.d}</small></div>`;}).join('')}</div></div>`);
 H.push(`<div class="rp-btns">${onAgain?'<button class="big b-gold" id="rp-again">Rejouer</button>':''}<button class="big b-dark" id="rp-menu">${onAgain?'Menu':'Continuer'}</button></div>`);
 let el=$('report');if(!el){el=document.createElement('div');el.id='report';el.setAttribute('role','dialog');el.setAttribute('aria-label','Bilan de la partie');document.body.appendChild(el);}
 el.innerHTML=`<div class="rp-card">${H.join('')}</div>`;el.classList.add('on');el.scrollTop=0;
 if(!ctx._view&&(R.lv1>R.lv0||R.nb.length))SND.play('win',300);
 const close=()=>{el.classList.remove('on');};
 bindHands(el);try{coachBind(el);}catch(e){}if(onAgain)$('rp-again').onclick=()=>{close();onAgain();};$('rp-menu').onclick=()=>{close();onMenu&&onMenu();};
 return R;}
// ---- « Mon parcours » dans le menu ----
// ---- contre qui vous gagnez : robots / humains, et par mode de jeu ----
function vsHTML(p){const V=p.vs||{},M=p.md||{},z={g:0,w:0,itm:0,xp:0},ia=V.ia||z,hu={g:(V.hum||z).g+(V.mix||z).g,w:(V.hum||z).w+(V.mix||z).w,itm:(V.hum||z).itm+(V.mix||z).itm,xp:(V.hum||z).xp+(V.mix||z).xp};
 if(!ia.g&&!hu.g)return`<div class="pg-bh"><small>${L3('Contre qui vous gagnez','Who you beat','Contra quién ganas')}</small></div><p class="note">${L3('Jouez contre l\'IA et contre de vrais joueurs : vos résultats contre chacun s\'afficheront ici.','Play against the AI and real players: your results against each will show here.','Juega contra la IA y contra jugadores reales: tus resultados contra cada uno aparecerán aquí.')}</p>`;
 const pc=o=>o.g?Math.round(100*o.w/o.g):null,tile=(ic,t,o,cls)=>`<div class="vs-t ${cls}"><div class="vs-h">${ic} ${t}</div><b>${pc(o)==null?'—':pc(o)+' %'}</b><small>${L3('de victoires','win rate','de victorias')}</small><div class="vs-n"><span>${o.g} ${L3('parties','games','partidas')}</span><span>🏆 ${o.w}</span><span>⭐ ${fmtN(o.xp)} XP</span></div></div>`;
 const a=pc(ia),h=pc(hu);let v='';
 if(ia.g>=3&&hu.g>=3){v=a>h+10?L3(`🤖 Vous gagnez nettement plus contre les robots (${a} %) que contre les humains (${h} %). Les vrais joueurs vous posent plus de problèmes : jouez plus de parties en ligne pour vous y habituer.`,`🤖 You win much more against bots (${a}%) than against humans (${h}%). Real players are harder for you: play more online games to get used to them.`,`🤖 Ganas mucho más contra los bots (${a} %) que contra humanos (${h} %). Los jugadores reales te cuestan más: juega más partidas en línea para acostumbrarte.`)
  :h>a+10?L3(`👥 Vous êtes plus fort contre les humains (${h} %) que contre les robots (${a} %). Montez d'un niveau de robots pour vous entraîner encore plus dur.`,`👥 You do better against humans (${h}%) than against bots (${a}%). Move up a bot level for tougher training.`,`👥 Te va mejor contra humanos (${h} %) que contra bots (${a} %). Sube un nivel de bots para entrenar más duro.`)
  :L3(`⚖️ Résultats équilibrés : ${a} % contre les robots, ${h} % contre les humains.`,`⚖️ Balanced results: ${a}% against bots, ${h}% against humans.`,`⚖️ Resultados equilibrados: ${a} % contra bots, ${h} % contra humanos.`);}
 else v=!hu.g?L3('👥 Pas encore de partie contre de vrais joueurs : essayez les Tables ouvertes ou invitez vos amis.','👥 No games against real players yet: try the Open tables or invite your friends.','👥 Aún no hay partidas contra jugadores reales: prueba las Mesas abiertas o invita a tus amigos.'):!ia.g?L3('🤖 Pas encore d\'entraînement contre l\'IA : c\'est là que le coach vous fait progresser.','🤖 No AI training yet: that\'s where the coach helps you improve.','🤖 Aún no hay entrenamiento contra la IA: ahí el coach te hace progresar.'):L3('Jouez encore quelques parties pour comparer vos résultats.','Play a few more games to compare your results.','Juega unas partidas más para comparar tus resultados.');
 const MD=[['train','🎓',L3('Entraînement IA','AI training','Entrenamiento IA')],['open','🌐',L3('Tables ouvertes','Open tables','Mesas abiertas')],['amis','👥',L3('Entre amis','With friends','Entre amigos')],['mtt','🏆',L3('Tournois','Tournaments','Torneos')]];
 const rows=MD.map(([k,i,n])=>{const o=M[k]||z;return`<tr><td>${i} ${n}</td><td>${o.g}</td><td>${o.w}</td><td>${o.g?Math.round(100*o.itm/o.g)+' %':'—'}</td><td>${fmtN(o.xp)}</td></tr>`;}).join('');
 return`<div class="pg-bh"><small>${L3('Contre qui vous gagnez','Who you beat','Contra quién ganas')}</small></div><div class="vs-g">${tile('🤖',L3('Contre les robots','Against bots','Contra bots'),ia,'ia')}${tile('👥',L3('Contre des humains','Against humans','Contra humanos'),hu,'hu')}</div><p class="note vs-v">${v}</p>
 <table class="vs-m"><thead><tr><th>${L3('Mode','Mode','Modo')}</th><th>${L3('Parties','Games','Partidas')}</th><th>🏆</th><th>${L3('Payé','ITM','Cobrado')}</th><th>XP</th></tr></thead><tbody>${rows}</tbody></table><p class="note vs-f">${L3('Compté depuis cette mise à jour. « Payé » : places payées ou sessions gagnantes en cash game.','Counted since this update. “ITM”: paid places or winning cash sessions.','Contado desde esta actualización. «Cobrado»: puestos pagados o sesiones ganadoras en cash.')}</p>`;}
function progUI(){const el=$('prog');if(!el)return;const p=progLoad(),L=lvlOf(p.xp),pct=Math.round(100*L.cur/L.need);
 const gs=p.grades.slice(-20),avg=gs.length?gs.slice(-5).reduce((a,b)=>a+b.g,0)/Math.min(5,gs.length):null,acc=p.tot.dec?Math.round(100*(p.tot.ok+0.5*p.tot.mid)/p.tot.dec):null;
 let chart='';if(gs.length>=2){const W=300,Hh=70,x=i=>8+i*(W-16)/(gs.length-1),y=g=>Hh-6-(g/20)*(Hh-12);
  chart=`<svg class="pg-chart" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" aria-label="Évolution de vos notes"><line x1="0" x2="${W}" y1="${y(10)}" y2="${y(10)}" stroke="#ffffff22" stroke-dasharray="3 4"/><polyline fill="none" stroke="var(--gold)" stroke-width="2.2" stroke-linejoin="round" points="${gs.map((g,i)=>x(i)+','+y(g.g)).join(' ')}"/>${gs.map((g,i)=>`<circle cx="${x(i)}" cy="${y(g.g)}" r="3" fill="${g.g>=15?'#5fcf8a':g.g>=11?'#f0c45c':'#e56a5a'}"><title>${fmt20(g.g)} · ${FMTN[g.f]||''}</title></circle>`).join('')}</svg>`;}
 const nb=Object.keys(p.badges).length;
 el.innerHTML=`<div class="pg-head"><div class="pg-lvl"><div class="pg-num">${L.n}</div><div><small>${L3('Niveau','Level','Nivel')}</small><b>${lvlTitle(L.n)}</b></div></div><div class="pg-xp"><div class="xpbar"><i style="width:${pct}%"></i></div><small>${L.cur} / ${L.need} XP · ${p.xp} ${L3('XP au total','XP total','XP en total')}</small></div></div>
 <div class="pg-stats"><div><b>${p.games}</b><span>${L3('parties','games','partidas')}</span></div><div><b>${p.wins}</b><span>${L3('victoires','wins','victorias')}</span></div><div><b>${avg==null?'—':(Math.round(avg*2)/2).toLocaleString('fr-FR')}</b><span>${L3('note moyenne (5 dernières)','average grade (last 5)','nota media (últimas 5)')}</span></div><div><b>${acc==null?'—':acc+L3(' %','%',' %')}</b><span>${L3('bonnes décisions','good decisions','buenas decisiones')}</span></div></div>
 ${vsHTML(p)}
 ${(()=>{const S=gs.filter(g=>g.gs!=null).slice(-5);if(!S.length)return'';const m=S.reduce((a,b)=>a+b.gs,0)/S.length,H=gs.slice(-5).filter(g=>g.nh).length;return`<p class="note pg-solo">${L3(`💡 <b>Sans le Conseil : ${fmt20(m)}</b> de moyenne (${S.length} dernière${S.length>1?'s':''} partie${S.length>1?'s':''}). C'est votre vrai niveau : essayez de le faire monter en jouant seul.`,`💡 <b>Without hints: ${fmt20(m)}</b> on average (last ${S.length} game${S.length>1?'s':''}). That's your real level: try to raise it by playing on your own.`,`💡 <b>Sin Consejo: ${fmt20(m)}</b> de media (${S.length} última${S.length>1?'s':''} partida${S.length>1?'s':''}). Es tu nivel real: intenta subirlo jugando solo.`)}</p>`;})()}${typeof bkHTML==='function'?bkHTML():''}<div class="pg-bh"><small>${L3('Votre style de joueur','Your player style','Tu estilo de jugador')}</small></div>${(()=>{const Q=profSrc(p);return styleHTML(Q.z,p.styH,{hu:Q.hu})||`<p class="note">${L3('Votre profil de joueur (serré ou large, agressif ou passif) apparaîtra après une dizaine de mains jouées contre les robots.','Your player profile (tight or loose, aggressive or passive) will appear after about ten hands against the robots.','Tu perfil de jugador (cerrado o abierto, agresivo o pasivo) aparecerá tras una decena de manos contra los robots.')}</p>`;})()}${coachHTML(p)}${chart?`<div class="pg-ch"><small>Vos dernières notes</small>${chart}</div>`:gs.length===1?`<p class="note">Première note : <b>${fmt20(gs[0].g)}</b>. Jouez une autre partie pour voir la courbe de votre progression.</p>`:`<p class="note">Terminez une partie contre les robots (coach activé) pour obtenir votre première note.</p>`}
 ${repsHTML()}
 <div class="pg-bh"><small>${L3('Écussons','Badges','Insignias')} · ${nb}/${BADGES.length}</small></div><div class="pg-badges">${BADGES.map(b=>{const on=!!p.badges[b.id];return`<button type="button" class="bdg${on?' on':''}" data-b="${b.id}" aria-label="${b.t}${on?' (obtenu)':' (à débloquer)'}">${badgeSvg(b,on)}<b>${b.t}</b></button>`;}).join('')}</div><p class="note pg-bd" id="pg-bd" aria-live="polite">${L3('Touchez un écusson pour voir comment l\'obtenir.','Tap a badge to see how to earn it.','Toca una insignia para ver cómo conseguirla.')}</p><div class="pg-bh"><small>${L3('Vos statistiques de jeu','Your game stats','Tus estadísticas de juego')}</small></div>${statsHTML(p.st,p.stHU,p.sth)}${typeof lexHTML==='function'?lexHTML():''}<div class="pg-bh"><small>${L3('Vos dernières mains','Your latest hands','Tus últimas manos')}</small></div>${handsListHTML()}`;bindHands(el);coachBind(el);
 el.querySelectorAll('[data-rep]').forEach(b=>b.onclick=()=>repsOpen(+b.dataset.rep));el.querySelectorAll('.bdg').forEach(b=>b.onclick=()=>{const B=BADGES.find(x=>x.id===b.dataset.b),got=p.badges[B.id];$('pg-bd').innerHTML=`<b>${B.t}</b> : ${B.d}${got?` <span style="color:#5fcf8a">Obtenu le ${new Date(got).toLocaleDateString('fr-FR')}.</span>`:''}`;});}

function repsHTML(){const L=repsLoad();if(!L.length)return'';const d=x=>new Date(x).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
 return`<div class="pg-bh"><small>📋 Mes bilans de partie</small></div><div class="pg-reps">${L.map((e,i)=>{const c=e.ctx,g=e.R&&e.R.A&&e.R.A.n>=6?e.R.A.grade:null,col=g==null?'#6b737c':g>=15?'#5fcf8a':g>=11?'#f0c45c':'#e56a5a';
  const t=c.club?(c.sale?(c.sale==='c'?'Cash game en ligne':(c.win?'Sit & Go gagné 🏆':'Sit & Go en ligne')):c.win?'Victoire entre amis 🏆':'Partie entre amis'):(FMTN[c.fmt]||'Partie')+(c.mode==='c'?' · cash':'');const sub=c.mode==='c'?`${c.hands||0} mains · ${(c.cashBB||0)>=0?'+':''}${f1(c.cashBB||0)} BB`:`${c.place?c.place+(c.place===1?'er':'e')+' sur '+c.N+' · ':''}${c.hands||0} mains`;
  return`<button type="button" class="pg-rep" data-rep="${i}"><span class="pg-rg" style="color:${col}">${g==null?'—':fmt20(g)}</span><span class="pg-rt"><b>${t}</b><small>${d(e.at)} · ${fixPl(sub)}</small></span><span class="pg-ra">›</span></button>`;}).join('')}</div>`;}
