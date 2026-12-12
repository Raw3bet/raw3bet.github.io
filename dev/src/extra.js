// ================= idées des testeurs et des audits : pseudo, grille des mains, défi expert, missions, membre depuis =================
// ---- pseudo demandé dans l'appli (plus de fenêtre du navigateur) ----
function nickAsk(opt){opt=opt||{};if($('nickm'))return;const d=document.createElement('div');d.id='nickm';d.className='nickm';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
 d.innerHTML=`<div><span class="nk-ic" aria-hidden="true">👋</span><h3>${L3('Choisissez votre pseudo','Choose your nickname','Elige tu apodo')}</h3><p>${L3('C\'est le nom que les autres joueurs verront à table. Vous pourrez le changer dans Mon profil.','This is the name other players will see at the table. You can change it in My profile.','Es el nombre que verán los demás jugadores en la mesa. Podrás cambiarlo en Mi perfil.')}</p>
 <input id="nickm-i" maxlength="16" autocomplete="nickname" aria-label="${L3('Pseudo','Nickname','Apodo')}" placeholder="${L3('Ex. Nico','e.g. Nico','Ej. Nico')}"><small id="nickm-e" aria-live="polite"></small>
 <button type="button" class="big b-gold" id="nickm-ok">✓ ${L3('C\'est parti !','Let\'s go!','¡Vamos!')}</button>${opt.skip?`<button type="button" class="nickm-s" id="nickm-s">${L3('Plus tard','Later','Más tarde')}</button>`:''}</div>`;
 document.body.appendChild(d);const i=$('nickm-i');i.value=opt.cur||'';setTimeout(()=>{try{i.focus();}catch(e){}},60);
 const ok=()=>{const n=i.value.replace(/\s+/g,' ').trim().slice(0,16);if(n.length<2){$('nickm-e').textContent=L3('Au moins 2 caractères.','At least 2 characters.','Al menos 2 caracteres.');i.focus();return;}
  me.nick=n;me.nickSet=1;try{$('nick').value=n;}catch(e){}saveMe();d.remove();setTimeout(tourMaybe,600);try{homeCard();}catch(e){}try{if($('prof-head'))profHead();}catch(e){}};
 $('nickm-ok').onclick=ok;i.onkeydown=e=>{if(e.key==='Enter')ok();};if($('nickm-s'))$('nickm-s').onclick=()=>{me.nickSkip=Date.now();saveMe();d.remove();setTimeout(tourMaybe,600);};}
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
 <div class="hg-gw" data-sw="${L3('↔ Faites glisser la grille de côté pour voir toutes les mains','↔ Swipe the grid sideways to see every hand','↔ Desliza la cuadrícula de lado para ver todas las manos')}"><div class="hg-g" role="grid">${cells}</div></div>
 <div class="hg-leg"><span><i class="pr"></i>${L3('Paires','Pairs','Parejas')}</span><span><i class="su"></i>${L3('Assorties (s)','Suited (s)','Del mismo palo (s)')}</span><span><i class="of"></i>${L3('Dépareillées (o)','Offsuit (o)','De distinto palo (o)')}</span><span>T = 10</span></div>
 <p class="hg-info" id="hg-i" aria-live="polite">${L3('Touchez une case pour voir sa force.','Tap a cell to see its strength.','Toca una casilla para ver su fuerza.')}</p>
 <p class="note">${L3('Ce sont les chiffres du coach, pour une table de 6. À 10 joueurs, soyez encore plus sélectif aux premières places. Plus vous êtes près du bouton, plus vous pouvez jouer de mains : moins de joueurs parlent après vous.','These are the coach\'s numbers, for a 6-player table. With 10 players, be even tighter in early seats. The closer you are to the button, the more hands you can play: fewer players act after you.','Son las cifras del coach, para una mesa de 6. Con 10 jugadores, sé aún más selectivo en las primeras posiciones. Cuanto más cerca del botón, más manos puedes jugar: hablan menos jugadores después de ti.')}</p></div>`;
 $('hg-x').onclick=()=>{if(fromMenu)exoMenu();else el.classList.remove('on');};
 el.querySelectorAll('[data-hp]').forEach(b=>b.onclick=()=>gridOpen(b.dataset.hp,fromMenu));
 el.querySelectorAll('.hg-c').forEach(b=>b.onclick=()=>{const p=+b.dataset.p,on=b.classList.contains('on');$('hg-i').innerHTML=`<b>${b.dataset.l}</b> : ${L3(`classée ${f1(p)} %`,`ranked ${f1(p)}%`,`clasificada ${f1(p)} %`)} <small>(${L3('0 % = la meilleure main, 100 % = la pire','0% = best hand, 100% = worst','0 % = la mejor mano, 100 % = la peor')})</small> → ${on?`<span class="ok">${L3('à relancer','raise','subir')}</span>`:`<span class="ko">${L3('à jeter','fold','tirar')}</span>`} ${L3('depuis cette place','from this seat','desde esta posición')}`;});el.scrollTop=0;}
// lien depuis la page des règles
setTimeout(()=>{try{const r=$('ch-rules');if(r&&!$('rules-grid')){const b=document.createElement('button');b.type='button';b.id='rules-grid';b.className='big b-dark hg-open';b.innerHTML=`🗺️ ${L3('Voir la grille des mains à jouer selon la position','See the grid of hands to play by position','Ver la tabla de manos para jugar según la posición')}`;b.onclick=()=>gridOpen('BTN');const go=$('rules-go');if(go&&go.parentElement)go.parentElement.insertBefore(b,go);else r.appendChild(b);}}catch(e){}},400);

// ---- missions du jour ----
const MISS_POOL=[
 {id:'g1',ic:'🎮',xp:30,t:()=>L3('Jouer une partie d\'entraînement','Play a training game','Juega una partida de entrenamiento'),n:1,v:(b,c)=>c.gfull-(b.gfull||0)},
 {id:'g2',ic:'🎮',xp:50,t:()=>L3('Jouer 2 parties d\'entraînement','Play 2 training games','Juega 2 partidas de entrenamiento'),n:2,v:(b,c)=>c.gfull-(b.gfull||0)},
 {id:'q1',ic:'🧠',xp:30,t:()=>L3('Terminer une série de quiz','Finish a quiz series','Termina una serie de quiz'),n:1,v:(b,c)=>c.exo-b.exo},
 {id:'h20',ic:'🃏',xp:40,t:()=>L3('Jouer 20 mains contre l\'IA','Play 20 hands vs the AI','Juega 20 manos contra la IA'),n:20,v:(b,c)=>c.hands},
 {id:'d15',ic:'✅',xp:40,t:()=>L3('Prendre 15 bonnes décisions','Make 15 good decisions','Toma 15 buenas decisiones'),n:15,v:(b,c)=>c.ok-b.ok},
 {id:'n14',ic:'📝',xp:50,t:()=>L3('Obtenir 14/20 ou plus sur une partie, sans trop utiliser le Conseil','Score 14/20 or more in a game, without relying on the Hint','Saca 14/20 o más en una partida, sin abusar del Consejo'),n:1,v:(b,c)=>c.g14-(b.g14||0)},
 {id:'b1',ic:'💰',xp:40,t:()=>L3('Jouer une session avec votre bankroll','Play a session with your bankroll','Juega una sesión con tu bankroll'),n:1,v:(b,c)=>c.bank-b.bank}];
const MISS_BONUS=50;
const dayKey=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
function missNow(){const p=progLoad(),d0=new Date();d0.setHours(0,0,0,0);const t0=d0.getTime();let hands=0,bank=0;
 try{hands=handsLoad().filter(h=>h.t>=t0).length;}catch(e){}try{bank=bkLoad().n||0;}catch(e){}
 return{games:p.games||0,gfull:p.gfull||0,exo:Object.values(p.exo||{}).reduce((a,e)=>a+(e.runs||0),0),ok:(p.tot&&p.tot.ok)||0,hands,bank,g14:(p.grades||[]).filter(g=>g.t>=t0&&g.n>=6&&(g.gs!=null?g.gs:g.g)>=14&&(g.nh||0)<=g.n/2).length};}
function missLoad(){let m=null;try{m=JSON.parse(localStorage.getItem('hu-miss'));}catch(e){}const k=dayKey();
 if(!m||m.day!==k){let h=0;for(const ch of k)h=(h*31+ch.charCodeAt(0))>>>0;const pool=MISS_POOL.slice(),ids=[];while(ids.length<3){const i=h%pool.length;ids.push(pool.splice(i,1)[0].id);h=Math.floor(h/7)+13;}
  m={day:k,ids,base:missNow(),got:[],bonus:0};missSave(m);}return m;}
function missSave(m){try{localStorage.setItem('hu-miss',JSON.stringify(m));}catch(e){}}
function missUI(){const home=$('home');if(!home)return;let el=$('miss');if(!el){el=document.createElement('section');el.id='miss';el.className='miss';home.parentElement.insertBefore(el,home);}
 const m=missLoad(),c=missNow(),L=m.ids.map(id=>{const M=MISS_POOL.find(x=>x.id===id);const v=Math.max(0,Math.min(M.n,M.v(m.base,c)));return{M,v,done:v>=M.n,got:m.got.includes(id)};});
 const all=L.every(x=>x.got);
 const open=localStorage.getItem('hu-missopen')==='1',nDone=L.filter(x=>x.done).length,claim=L.filter(x=>x.done&&!x.got).length+(all&&!m.bonus?1:0),xpLeft=L.filter(x=>!x.got).reduce((s,x)=>s+x.M.xp,0);
 el.classList.toggle('open',open);el.classList.toggle('claim',claim>0);
 el.innerHTML=`<button type="button" class="miss-bar" aria-expanded="${open}"><span class="miss-ic">🎯</span><span class="miss-bt"><b>${L3('Missions du jour','Daily missions','Misiones del día')}</b><small>${nDone}/3 · ${claim?`🎁 ${L3('XP à récupérer','XP to claim','XP por cobrar')}`:all?L3('Tout est fait, à demain !','All done, see you tomorrow!','¡Todo hecho, hasta mañana!'):`+${xpLeft} XP`}</small></span><span class="miss-dots">${L.map(x=>`<span class="miss-dot${x.got||x.done?' ok':''}" style="--p:${Math.round(100*x.v/x.M.n)}%">${x.got||x.done?'✓':x.M.ic}</span>`).join('')}</span><span class="miss-chev">▾</span></button>
 <div class="miss-l">${L.map(x=>`<div class="miss-r${x.got?' got':x.done?' done':' todo'}" data-mr="${x.got||x.done?'':x.M.id}"><span class="miss-i">${x.got?'✅':x.M.ic}</span><span class="miss-t"><b>${x.M.t()}</b><span class="miss-b"><i style="width:${Math.round(100*x.v/x.M.n)}%"></i></span><small>${x.got?L3('Mission réussie, XP récupérés','Mission complete, XP claimed','Misión cumplida, XP cobrados'):x.done?L3('✔ Mission réussie ! Touchez le bouton pour récupérer vos XP','✔ Mission complete! Tap the button to claim your XP','✔ ¡Misión cumplida! Toca el botón para cobrar tus XP'):x.v+'/'+x.M.n}</small></span>${x.got?`<span class="miss-x">+${x.M.xp} XP</span>`:x.done?`<button type="button" class="miss-c" data-mc="${x.M.id}">🎁 ${L3('Récupérer','Claim','Cobrar')} +${x.M.xp} XP</button>`:`<button type="button" class="miss-go" data-mg="${x.M.id}"><b>▶ +${x.M.xp} XP</b></button>`}</div>`).join('')}
 ${all&&!m.bonus?`<button type="button" class="big b-gold miss-bonus" id="miss-bonus">🏆 ${L3('Bonus des 3 missions','3-mission bonus','Bonus de las 3 misiones')} : +${MISS_BONUS} XP</button>`:m.bonus?`<p class="miss-ok">🏆 ${L3('Toutes les missions sont terminées. Revenez demain !','All missions done. Come back tomorrow!','Todas las misiones hechas. ¡Vuelve mañana!')}</p>`:''}<small class="miss-foot">${L3('Nouvelles missions demain','New missions tomorrow','Nuevas misiones mañana')}</small></div>`;
 el.querySelector('.miss-bar').onclick=()=>{try{localStorage.setItem('hu-missopen',open?'0':'1');}catch(e){}missUI();};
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

// ===== « Partie rapide » : une touche pour s'asseoir à une table avec robots adaptée à son niveau et à sa bankroll =====
function quickPick(){let bal=0,n=1;try{bal=bkLoad().bal;}catch(e){}try{n=lvlOf(progLoad().xp||0).n;}catch(e){}
 const lv=['deb','reg','exp','pro','mix'].includes(me.qlv)?me.qlv:n<=3?'deb':'mix';
 let t=null;for(const T of BK_TIERS.slice(0,3)){const cave=T[2]*100;if(bal>=cave*(t?50:1))t=T;}
 if(!t)return{solo:1,lv};
 const P=SALE.find(q=>q.id===(lv==='mix'?`b6${t[0]}`:`b6${t[0]}${lv}`));return P?{P,lv}:{solo:1,lv};}
function quickUI(){const card=$('hcard');if(!card)return;let el=$('hc-res');
 if(!el){el=document.createElement('div');el.id='hc-res';card.after(el);}el.className='hc-res hq';
 const Q=quickPick(),LC={deb:'#4fd18b',reg:'#5aa8ff',exp:'#ff9f43',pro:'#c58cff',mix:'#e8c15a'};
 const meta=Q.P?`${bkTn(Q.P.tier)} · ${eurF(Q.P.buy)}<span class="hq-ln"> · ${SAL_LV[Q.lv]()[0].split(' ').slice(1).join(' ')}</span>`:'';
 const lvs=Q.solo?`<small class="hq-solo">${L3('Entraînement gratuit avec le coach','Free training with the coach','Entrenamiento gratis con el coach')}</small>`:
  `<div class="hq-lv" role="radiogroup" aria-label="${L3('Niveau des robots','Bot level','Nivel de los bots')}">${['deb','reg','exp','pro','mix'].map(l=>{const s=SAL_LV[l]()[0],k=s.indexOf(' ');return`<button type="button" role="radio" class="hq-l${Q.lv===l?' on':''}" style="--lc:${LC[l]}" data-ql="${l}" aria-checked="${Q.lv===l}" aria-label="${s.slice(k+1)}" title="${s.slice(k+1)}"><i>${s.slice(0,k)}</i>${Q.lv===l?`<span>${s.slice(k+1)}</span>`:''}</button>`;}).join('')}</div>`;
 el.innerHTML=`<div class="hq-tx"><button type="button" class="hq-t" data-qgo="1"><b>⚡ ${L3('Partie rapide','Quick game','Partida rápida')}</b>${meta?`<small>${meta}</small>`:''}</button>${lvs}</div><button type="button" class="hq-go" data-qgo="1" aria-label="${L3('Jouer','Play','Jugar')}"><span>▶</span></button>`;
 el.querySelectorAll('[data-ql]').forEach(b=>b.onclick=()=>{me.qlv=b.dataset.ql;try{saveMe();}catch(e){}quickUI();});
 el.querySelectorAll('[data-qgo]').forEach(g=>g.onclick=()=>{const Q=quickPick();if(Q.P){showView('ch-open');try{saleUI();}catch(e){}try{salJoin(Q.P);}catch(e){console.error(e);}}else{showView('ch-solo');}});}

// ===== Écran Entraînement : XP rapportés selon le niveau des robots =====
function skXpUI(){const h=$('skh');if(!h)return;let el=$('skxp');if(!el){el=document.createElement('p');el.id='skxp';el.className='sk-xp';h.after(el);}
 let lv=1;try{lv=lvlOf(progLoad().xp||0).n;}catch(e){}const sk=me.skill||'exp',m=xpMult(sk,lv),a=xpAdvice(sk,lv);
 const all=['deb','reg','exp','pro'].map(k=>`${({deb:'🟢',reg:'🔵',exp:'🟠',pro:'👑'})[k]} ×${String(xpMult(k,lv)).replace('.',L3(',','.',','))}`).join(' · ');
 el.innerHTML=`⭐ ${L3('XP de la partie','Game XP','XP de la partida')}${L3(' :',':',':')} <b>×${String(m).replace('.',L3(',','.',','))}</b><small>${all}</small>${a&&m<1?`<br>⬆️ ${a}`:''}`;}

// textes statiques à traduire à l'exécution : data-l3="fr|en|es"
try{document.querySelectorAll('[data-l3]').forEach(e=>{const t=e.dataset.l3.split('|');e.textContent=L3(t[0],t[1],t[2]);});}catch(e){}

// ===== la barre d'actions fixe ne cache jamais le bas de la table ni le texte du coach =====
(function(){try{const fit=()=>{document.querySelectorAll('.acts').forEach(a=>{const g=a.closest('#game')||document.getElementById('game');if(!g)return;const cs=getComputedStyle(a),h=cs.position==='fixed'&&cs.display!=='none'&&a.getClientRects().length?a.offsetHeight:0;g.style.paddingBottom=h?(h+10)+'px':'';if(h)document.documentElement.style.setProperty('--actsH',h+'px');});};
 const ro=new ResizeObserver(fit);const watch=()=>document.querySelectorAll('.acts').forEach(a=>{if(!a.__ro){a.__ro=1;ro.observe(a);}});watch();let pend=0;const sched=()=>{if(pend)return;pend=1;requestAnimationFrame(()=>{pend=0;watch();fit();});};new MutationObserver(sched).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});window.addEventListener('resize',fit);
 document.documentElement.style.overflowAnchor='none';}catch(e){}})();
// Échap ferme la fenêtre ouverte (quiz, amis, bilan, revue de main, invitation…)
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented)return;const sel=['#frinv:not([hidden])','#replay.on','#report.on','#exo.on'];
 for(const q of sel){const o=document.querySelector(q);if(!o)continue;const b=[...o.querySelectorAll('button')].find(x=>/(^|-)x$/.test(x.id)||/(^|\s)[a-z]+-x(\s|$)/.test(x.className)||/^(Fermer|Close|Cerrar)/i.test(x.getAttribute('aria-label')||''));
  if(b){b.click();}else if(q==='#exo.on'){o.classList.remove('on');delete o.dataset.fr;}else if(q.startsWith('#frinv'))o.hidden=true;else continue;e.preventDefault();return;}});

// ---- guide de découverte (première visite) ----
function tourMaybe(){try{if(localStorage.getItem('hu-tour'))return;}catch(e){return;}
 if(!(me.nickSet||me.nickSkip))return;
 if(document.querySelector('.sanews,#nickm,#frsaf')||location.hash.length>2||(typeof MT!=='undefined'&&MT)){setTimeout(tourMaybe,2000);return;}
 const hub=document.querySelector('.h-solo');if(!hub||!hub.offsetParent){setTimeout(tourMaybe,2000);return;}
 tourRun();}
function tourRun(){const steps=[
 ['#hcard','👋 '+L3('Bienvenue !','Welcome!','¡Bienvenido!'),L3('Voici votre carte joueur : votre bankroll en euros fictifs et vos points d\'expérience (XP). Plus vous jouez et progressez, plus votre niveau monte.','This is your player card: your play-money bankroll and your experience points (XP). The more you play and improve, the higher your level.','Esta es tu tarjeta de jugador: tu bankroll en euros ficticios y tus puntos de experiencia (XP). Cuanto más juegas y progresas, más sube tu nivel.')],
 ['.h-solo','🎓 '+L3('Commencez ici','Start here','Empieza aquí'),L3('L\'entraînement contre l\'IA : jouez tranquillement contre des robots, avec un coach qui vous conseille pendant la partie et vous note à la fin. Idéal pour apprendre.','Practice against the AI: play at your own pace against bots, with a coach who advises you during the game and grades you at the end. Perfect to learn.','Entrenamiento contra la IA: juega tranquilo contra bots, con un coach que te aconseja durante la partida y te pone nota al final. Ideal para aprender.')],
 ['.h-open','🌍 '+L3('Jouer en ligne','Play online','Jugar en línea'),L3('Quand vous êtes prêt, les tables ouvertes vous font affronter de vrais joueurs. Pour jouer avec vos amis, utilisez « Créer une partie ».','When you are ready, open tables let you face real players. To play with your friends, use “Create a game”.','Cuando estés listo, las mesas abiertas te enfrentan a jugadores reales. Para jugar con tus amigos, usa «Crear una partida».')],
 ['.h-prog','📈 '+L3('Vos progrès','Your progress','Tu progreso'),L3('Retrouvez ici vos notes, votre style de jeu, vos écussons et vos statistiques. Bonne partie !','Find your grades, playing style, badges and stats here. Enjoy the game!','Aquí encontrarás tus notas, tu estilo de juego, tus insignias y tus estadísticas. ¡Buena partida!')]
 ].filter(s=>{const e=document.querySelector(s[0]);return e&&e.offsetParent;});
 if(!steps.length)return;let i=0;const ov=document.createElement('div');ov.id='tour';ov.className='tour';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
 ov.innerHTML='<div class="tour-hole"></div><div class="tour-b"><h3></h3><p></p><div class="tour-f"><span class="tour-n"></span><button type="button" class="tour-s">'+L3('Passer','Skip','Saltar')+'</button><button type="button" class="goldb tour-x"></button></div></div>';
 document.body.appendChild(ov);const hole=ov.querySelector('.tour-hole'),bx=ov.querySelector('.tour-b');
 const end=()=>{try{localStorage.setItem('hu-tour','1');}catch(e){}ov.remove();window.removeEventListener('resize',place);window.scrollTo({top:0,behavior:'smooth'});};
 function place(){const e=document.querySelector(steps[i][0]);if(!e)return;const r=e.getBoundingClientRect(),p=8;
  Object.assign(hole.style,{left:(r.left-p)+'px',top:(r.top-p)+'px',width:(r.width+2*p)+'px',height:(r.height+2*p)+'px'});
  const vh=innerHeight,bh=bx.offsetHeight;let top=r.bottom+16;if(top+bh>vh-10)top=Math.max(10,r.top-bh-16);bx.style.top=top+'px';}
 function show(){const e=document.querySelector(steps[i][0]);e.scrollIntoView({block:'center'});
  bx.querySelector('h3').textContent=steps[i][1];bx.querySelector('p').textContent=steps[i][2];bx.querySelector('.tour-n').textContent=(i+1)+' / '+steps.length;
  bx.querySelector('.tour-x').textContent=i<steps.length-1?L3('Suivant ›','Next ›','Siguiente ›'):L3('C\'est parti !','Let\'s go!','¡Vamos!');
  requestAnimationFrame(()=>requestAnimationFrame(place));}
 bx.querySelector('.tour-x').onclick=()=>{if(++i>=steps.length)end();else show();};bx.querySelector('.tour-s').onclick=end;
 window.addEventListener('resize',place);document.addEventListener('keydown',function k(ev){if(ev.key==='Escape'&&document.getElementById('tour')){end();document.removeEventListener('keydown',k);}});show();}
setTimeout(tourMaybe,2500);
