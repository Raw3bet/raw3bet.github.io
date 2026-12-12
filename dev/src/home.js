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
 {const x=q('.h-solo');if(x){const b=x.querySelector('b'),sm=x.querySelector('small');if(b)b.textContent=L3('Entraînement contre l\'IA','Training vs AI','Entrenamiento contra la IA');if(sm){sm.textContent=L3('Jouez et progressez : un coach vous conseille, puis note chaque décision.','Play and improve: a coach advises you, then grades every decision.','Juega y progresa: un coach te aconseja y luego puntúa cada decisión.');}
  const ch=document.createElement('span');ch.className='h-chips';ch.innerHTML=[['🤖',L3('4 niveaux d\'IA','4 AI levels','4 niveles de IA')],['🧑‍🏫',L3('Coach en direct','Live coach','Coach en directo')],['📈',L3('Note /20','Grade /20','Nota /20')],['⭐',L3('Gagnez des XP','Earn XP','Gana XP')]].map(([i,s])=>`<i>${i} ${s}</i>`).join('')+`<em class="hs-cta">🎓 ${L3('S\'entraîner','Train','Entrenar')} ›</em>`;(sm||b).after(ch);}}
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
 sec('hs-club','👥 '+L3('Communauté','Community','Comunidad'),['.h-friends','.h-board','.h-share','.h-tv','.h-inst']);
 const bk=q('.h-bank');if(bk)bk.classList.add('h-old');
 const lk=q('.hubl');if(lk)home.appendChild(lk);
 {const cp=document.createElement('p');cp.className='r3-copy';cp.innerHTML=`© ${Math.max(2026,new Date().getFullYear())} RAW3BET · ${L3('Tous droits réservés','All rights reserved','Todos los derechos reservados')}<br><small>${L3('Jeu gratuit en argent fictif, sans valeur réelle : aucun achat, aucun gain réel.','Free game with play money of no real value: no purchase, no real winnings.','Juego gratuito con dinero ficticio sin valor real: sin compras ni premios reales.')}</small>`;home.appendChild(cp);}
 nav.parentNode.insertBefore(home,nav);nav.classList.add('h-old');homeCard();}
function homeOpen(){const x=document.querySelector('.h-open');if(!x||x.classList.contains('ho'))return;const n=$('open-n');x.classList.add('ho');
 let nt=0;try{nt=SALE.length;}catch(e){}
 x.innerHTML=`<span class="ho-art" aria-hidden="true"><span class="ho-felt"><i class="ho-c c1">A<small>♠</small></i><i class="ho-c c2">K<small>♥</small></i><i class="ho-chip"></i><i class="ho-chip k2"></i></span></span>
 <span class="ho-live"><i></i>${L3('EN LIGNE','ONLINE','EN LÍNEA')}</span>
 <span class="ho-tx"><b>${L3('Tables ouvertes','Open tables','Mesas abiertas')}</b><small>${L3('Affrontez de vrais joueurs, à toute heure','Play against real players, any time','Juega contra jugadores reales, a cualquier hora')}</small></span>
 <span class="ho-tags"><i>⚡ Sit &amp; Go</i><i>💵 Cash game</i><i>🤖 ${L3('Robots','Bots','Bots')}</i>${nt?`<i>🃏 ${nt} ${L3('tables','tables','mesas')}</i>`:''}</span>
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
 ${(()=>{const V=p.vs||{},z={g:0,w:0},ia=V.ia||z,hg=(V.hum||z).g+(V.mix||z).g,hw=(V.hum||z).w+(V.mix||z).w;if(!ia.g&&!hg)return'';const r=(w,g)=>g?Math.round(100*w/g)+' %':'—';return`<button type="button" class="pf-vs" id="pf-vs"><span class="ia">🤖 ${L3('Robots','Bots','Bots')} <b>${r(ia.w,ia.g)}</b><small>${ia.w}/${ia.g}</small></span><span class="hu">👥 ${L3('Humains','Humans','Humanos')} <b>${r(hw,hg)}</b><small>${hw}/${hg}</small></span><i>›</i></button>`;})()}
 <h3 class="pf-sh">💰 ${L3('Bankroll','Bankroll','Bankroll')} <small>${L3('euros fictifs','play-money euros','euros ficticios')}</small></h3>
 <button type="button" class="pf-bk" id="pf-bk"><span><small>${L3('Solde','Balance','Saldo')}</small><b>${eurF(b.bal)}</b></span><span><small>${L3('Record','Peak','Récord')}</small><b>${eurF(Math.max(b.peak||0,b.bal))}</b></span><span><small>${L3('Sessions','Sessions','Sesiones')}</small><b>${fmtN(b.n||0)}</b></span><i>›</i></button>
 <h3 class="pf-sh">🏅 ${L3('Écussons','Badges','Insignias')} <small>${won.length}/${BADGES.length}</small></h3>
 <button type="button" class="pf-bdg" id="pf-bdg">${won.length?won.slice(-6).map(x=>`<span title="${x.t}">${badgeSvg(x,true).split('bg'+x.id+'1').join('pfbg'+x.id)}</span>`).join(''):`<em>${L3('Aucun écusson pour l\'instant : terminez une partie d\'entraînement pour gagner le premier.','No badges yet: finish a training game to earn your first.','Aún no hay insignias: termina una partida de entrenamiento para ganar la primera.')}</em>`}<i>›</i></button>
 ${reps.length?`<h3 class="pf-sh">🕘 ${L3('Dernières parties','Recent games','Últimas partidas')}</h3><div class="pf-reps">${reps.map((e,i)=>{const g=e.R&&e.R.A&&e.R.A.n>=6?e.R.A.grade:null,c=e.ctx||{},col=g==null?'#6b737c':g>=15?'#5fcf8a':g>=11?'#f0c45c':'#e56a5a';const t=c.club?(c.sale?L3('Partie en ligne','Online game','Partida en línea'):L3('Partie entre amis','Game with friends','Partida con amigos')):(FMTN[c.fmt]||L3('Partie','Game','Partida'))+(c.mode==='c'?' · cash':'');return`<button type="button" class="pf-rep" data-rep="${i}"><b style="color:${col}">${g==null?'—':fmt20(g)}</b><span>${t}<small>${new Date(e.at).toLocaleDateString(document.documentElement.lang||'fr',{day:'numeric',month:'short'})} · ${c.hands||0} ${L3('mains','hands','manos')}</small></span><i>›</i></button>`;}).join('')}</div>`:''}
 <h3 class="pf-sh">🃏 ${L3('Historique des mains','Hand history','Historial de manos')} <small>${L3('touchez une main pour la revoir avec le coach','tap a hand to replay it with the coach','toca una mano para repetirla con el coach')}</small></h3><div class="pf-hands">${handsListHTML()}</div>`;
 try{bindHands(h);}catch(e){}
 h.querySelector('.pf-nk').textContent=nick;
 {const v=$('pf-vs');if(v)v.onclick=()=>showView('ch-prog');}$('pf-edit').onclick=()=>{const s=$('pf-s-id');if(s)s.scrollIntoView({behavior:'smooth',block:'start'});setTimeout(()=>{try{$('nick').focus({preventScroll:true});}catch(e){}},400);};
 $('pf-prog').onclick=$('pf-bdg').onclick=()=>showView('ch-prog');
 $('pf-bk').onclick=()=>{showView('ch-open');try{saleUI();}catch(e){}};
 h.querySelectorAll('[data-rep]').forEach(x=>x.onclick=()=>{try{repsOpen(+x.dataset.rep);}catch(e){}});}
function profSections(){const reg=$('ch-reg'),col=reg&&reg.querySelector('.settings>div');if(!col||$('pf-s-id'))return;
 const items=[...col.children];const pick=f=>items.filter(f);
 const id=pick(x=>x.id==='pf-up'||x.querySelector('#nick,#avs,#o-showlv')),look=items.filter(x=>!id.includes(x));
 const mk=(sid,title,list)=>{const s=document.createElement('section');s.className='pf-sec';s.id=sid;s.innerHTML=`<h3 class="pf-sh">${title}</h3>`;list.forEach(x=>s.appendChild(x));col.appendChild(s);};
 mk('pf-s-id','🪪 '+L3('Identité','Identity','Identidad'),id);mk('pf-s-look','🎨 '+L3('Table et cartes','Table and cards','Mesa y cartas'),look);}
