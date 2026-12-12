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
const FUN_ST=['avant le flop','au flop','au tournant'];
const fpick=a=>a[Math.random()*a.length|0];
const fpct=x=>Math.round(x*100)+' %';
const FUN_BB=[
 p=>`💔 <b>Bad beat !</b> Vous aviez <b>${p}</b> de chances de gagner. Vous avez fait le bon choix : sur le long terme, ce coup-là, vous le gagnez presque à chaque fois.`,
 p=>`💔 <b>Pas de chance…</b> Avec <b>${p}</b> de chances, vous étiez largement devant. Au poker, on ne juge pas une décision sur un seul coup : celle-ci était la bonne.`,
 p=>`💔 <b>Bad beat.</b> Même les meilleurs joueurs du monde perdent avec la meilleure main. Vous aviez <b>${p}</b> : rejouez ce coup 100 fois et vous gagnez largement.`,
 p=>`💔 <b>Aïe !</b> <b>${p}</b> de chances et la carte qu'il ne fallait pas. Respirez : mettre ses jetons avec la meilleure main, c'est exactement ce qui fait gagner à long terme.`];
const FUN_AA=['Perdre avec une paire d\'As, ça arrive à tout le monde : elle gagne environ 8 fois sur 10 contre une autre main, donc… perd 2 fois sur 10.','Les As restent la meilleure main de départ. Ce soir ils ont perdu, demain ils paieront.'];
const FUN_FLIP=[p=>`🪙 <b>Pile ou face perdu.</b> Vous aviez <b>${p}</b> : c'était presque 50/50, personne n'était vraiment favori.`,p=>`🪙 <b>Coup serré.</b> Avec <b>${p}</b>, le résultat dépendait surtout du tableau. Pas de regret à avoir.`];
const FUN_LUCK=[p=>`🍀 <b>Merci le tableau !</b> Vous n'aviez que <b>${p}</b> de chances. Ça passe cette fois… ne comptez pas trop dessus 😉`,p=>`🍀 <b>Coup de chance !</b> Seulement <b>${p}</b> au départ. Profitez, mais à long terme ce genre de coup coûte des jetons.`,p=>`🍀 <b>La chance du débutant ?</b> <b>${p}</b> de chances et pourtant… Votre adversaire, lui, a bien joué.`];
const FUN_HOLD=[p=>`💪 <b>La meilleure main a tenu.</b> Vous aviez <b>${p}</b> : voilà pourquoi on mise avec les bonnes mains.`,p=>`✅ <b>Bien joué.</b> Favori à <b>${p}</b>, vous encaissez : c'est comme ça qu'on gagne sur la durée.`];
const FUN_CHEER={fold:['🧘 Se coucher est souvent le meilleur coup du poker : les bons joueurs jettent la plupart de leurs mains.','🧘 La patience paie : attendre une bonne main, c\'est déjà bien jouer.','🧘 Bien couché vaut mieux que mal payé.'],
 streak:['🌧️ Une série de mains perdues ? Ça arrive à tout le monde. Gardez votre jeu, la chance tourne.','🌧️ Les séries noires font partie du poker. Ce qui compte : prendre de bonnes décisions, le reste suit.','☕ Petite série difficile : respirez, ne cherchez pas à vous refaire sur la prochaine main.'],
 coach:['🎯 Sans faute pour le coach sur cette main, bravo !','🎯 Toutes vos décisions de cette main sont validées par le coach. Continuez comme ça !'],
 steal:['😎 Belle mise : tout le monde s\'est couché. Au poker, on gagne aussi sans montrer ses cartes.','😎 Pot ramassé sans abattage : c\'est votre mise qui a fait le travail.'],
 win:['🎉 Joli pot !','🎉 Et un pot de plus pour vous !','🎉 Bien joué !']};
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
 const tally=luck&&(L.bb||L.so)?`<div class="lucky">Chance de la partie : ${L.bb?`💔 ${L.bb} bad beat${L.bb>1?'s':''}`:''}${L.bb&&L.so?' · ':''}${L.so?`🍀 ${L.so} coup${L.so>1?'s':''} de chance`:''}</div>`:'';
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
 if(shark)rows.push(`<div class="awr"><span class="awi">🦈</span><span><b>Le Grand Gagnant</b> · ${esc(shark.name)}<small>le plus gros gain de la soirée</small></span></div>`);
 add('💰','Le plus gros pot',best(x=>x.st.big,1),v=>`un pot de ${fmt(v)} jetons`);
 add('🍀','Le Chanceux',best(x=>x.st.so,1),v=>`${v} coup${v>1?'s':''} gagné${v>1?'s':''} en partant derrière`);
 add('💔','Roi du bad beat',best(x=>x.st.bb,1),v=>`${v} main${v>1?'s':''} perdue${v>1?'s':''} en étant favori`);
 add('🎭','Le Bluffeur',best(x=>x.st.bl,1),v=>`${v} pot${v>1?'s':''} raflé${v>1?'s':''} sans rien en main`);
 add('🧱','Le Mur',best(x=>x.st.h>=8?x.st.vp/x.st.h:null,0.45),v=>`joue ${Math.round(v*100)} % des mains, ne se couche jamais`);
 add('🧘','Le Roc',best(x=>x.st.h>=8?x.st.vp/x.st.h:null,0.2,true),v=>`ne joue que ${Math.round(v*100)} % des mains : la patience incarnée`);
 const big=sess.big&&sess.bigG===T.gid?sess.big:null;
 return(rows.length?`<div class="aw"><h3>🏆 Les trophées de la soirée${T.over?'':' <small>(provisoires)</small>'}</h3>${rows.join('')}</div>`:'')+
  (big?`<div class="aw"><h3>🎬 Le coup de la soirée</h3><p class="note">Main ${big.h} · pot de ${fmt(big.pot)} jetons · ${esc(big.who)}</p><button class="big b-dark rv" data-rid="${big.rid}">Revoir ce coup</button></div>`:'');}
function funBig(T,s){if(!s.rid||!s.res)return;const r=s.res;if(sess.bigG!==T.gid){sess.bigG=T.gid;sess.big=null;}if(!sess.big||r.T>sess.big.pot){const w=(r.pots.filter(p=>!p.solo)[0]||r.pots[0]).win;sess.big={rid:s.rid,h:s.h,pot:r.T,who:w.map(j=>j===0?(T.club?T.seats[0].name:'Vous'):T.seats[j].name).join(' et ')};}}
// --- célébration ---
function funRain(big){if(document.querySelector('.rain'))return;const d=document.createElement('div');d.className='rain'+(big?' big':'');d.setAttribute('aria-hidden','true');
 const ic=big?['🏆','🪙','🎉','💰','🪙','✨']:['🪙','🪙','💰','✨'];let h='';for(let i=0;i<(big?40:22);i++)h+=`<i style="left:${Math.random()*100}%;animation-delay:${(Math.random()*0.9).toFixed(2)}s;animation-duration:${(1.6+Math.random()*1.2).toFixed(2)}s;font-size:${18+Math.random()*16|0}px">${fpick(ic)}</i>`;
 d.innerHTML=h+(big?'<b>VICTOIRE !</b>':'');document.body.appendChild(d);try{SND.play('win');}catch(e){}setTimeout(()=>d.remove(),big?3600:2800);}
// --- réactions rapides (tables à plusieurs) ---
const MEMO=['😂','👏','😱','🔥','🤡','😎','🍀','💔','🙏','GG'];
function memoInit(){const el=$('memos');if(!el||el.childElementCount)return;el.innerHTML=MEMO.map((e,i)=>`<button type="button" data-m="${i}" aria-label="Réaction ${e}">${e}</button>`).join('');
 el.onclick=e=>{const b=e.target.closest('button');if(!b||!MT)return;const i=+b.dataset.m;if(b.dataset.cool)return;b.dataset.cool=1;setTimeout(()=>delete b.dataset.cool,1200);memoShow(0,i);
  if(CL&&MT.club)CL.r.emit('c',{cid:clCid,nick:me.nick||'Joueur',e:i}).catch(()=>{});else if(solo)memoBot(i);};}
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
const TIPS=['Jouez moins de mains, mais jouez-les fort : c\'est le secret n°1 des gagnants.','Plus vous êtes près du bouton (dernier à parler), plus vous pouvez jouer de mains.','Une paire d\'As gagne environ 85 % du temps contre une main au hasard… et perd quand même parfois. C\'est normal.','La cote du pot : si vous payez 10 pour gagner 30, il vous faut au moins 25 % de chances de gagner.','Compter ses outs : avec un tirage couleur au flop, vous touchez environ 1 fois sur 3 d\'ici la rivière.','La règle du 4 et du 2 : au flop, outs × 4 = vos chances en % ; au tournant, outs × 2.','Un bon bluff raconte une histoire crédible : misez comme si vous aviez vraiment la main.','Ne bluffez pas un joueur qui paie tout : contre lui, misez vos bonnes mains, gros.','Se coucher n\'est pas perdre : c\'est économiser des jetons pour un meilleur moment.','En tournoi, quand il vous reste moins de 10 grosses blindes, c\'est tapis ou couché.','Le tilt (jouer énervé) coûte plus cher que n\'importe quel bad beat. Faites une pause !','Les cartes assorties (même couleur) ne valent qu\'environ 2 à 3 % de plus que les autres.','Petite paire en main ? Elle devient un brelan au flop environ 1 fois sur 8.','Observez vos adversaires : celui qui mise toujours gros bluffe souvent.','Au poker, on juge une décision sur la durée, jamais sur un seul coup.','Miser pour la valeur : quand vous avez la meilleure main, faites payer les mains moins fortes.','AK, c\'est une très bonne main… qui n\'a encore rien touché tant que le flop n\'est pas tombé.','Le bouton « D » tourne à chaque main : la position change, votre stratégie aussi.','Une relance avant le flop montre de la force : sans bonne main, mieux vaut souvent se coucher.','Doyle Brunson a gagné deux fois le championnat du monde avec 10-2… mais ne le faites pas à la maison 😉','Le mot « flop » vient du bruit des trois cartes posées ensemble sur le tapis.','Tableau avec trois cartes de la même couleur : méfiez-vous des couleurs adverses.','Un brelan avec une paire en main (set) est bien plus caché qu\'un brelan avec une paire au tableau.','Quand vous hésitez entre payer et relancer… la relance met plus de pression.','En cash game, recavez-vous quand vous voulez : il n\'y a pas de honte à remettre des jetons.','Les meilleurs joueurs perdent aussi des sessions entières. Ce qui compte, c\'est la tendance sur des mois.','Faites les quiz « Cote du pot » et « Outs » : 10 minutes par jour suffisent pour progresser vite.','Le « check-raise » : on laisse l\'adversaire miser, puis on relance. Une arme puissante avec une grosse main.','Main gagnante = la meilleure combinaison de 5 cartes parmi vos 2 cartes et les 5 du tableau.','Quinte : As-2-3-4-5 compte, mais Q-K-A-2-3 ne compte pas (pas de tour du coin).'];
function funTip(k){const el=$('tip');if(!el)return;const d=new Date(),i=k!=null?k:(d.getFullYear()*372+d.getMonth()*31+d.getDate())%TIPS.length;el.dataset.i=i;
 el.innerHTML=`<span class="tpi">💡</span><span class="tpx"><b>Le conseil du jour</b><span></span></span><button type="button" class="tpn" aria-label="Un autre conseil">›</button>`;el.querySelector('.tpx span').textContent=TIPS[i];
 el.querySelector('.tpn').onclick=()=>funTip((+el.dataset.i+1)%TIPS.length);}
