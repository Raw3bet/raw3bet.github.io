// ================= progression sur tous vos appareils + classement du club =================
const CLD={db:null,id:null,dirty:false,busy:false,t:null,board:[],unsub:null,lastBoard:''};
async function cloudInit(){if(window.SA){saCloudInit();return;}if(!(window.claude&&claude.use)||(/[?&]local/.test(location.search)&&!/[?&]cloud/.test(location.search)))return;
 let db=null,user=null;try{[db,user]=await Promise.all([claude.use('db'),claude.use('user')]);}catch(e){}
 if(!db||!user)return;let id=null;try{id=await user.id();}catch(e){}if(!id)return;CLD.db=db;CLD.id=id;
 // 1) récupérer la progression enregistrée ailleurs et fusionner
 try{const[a,b]=await Promise.all([db.doc('data/users/'+id+'/prog').get(),db.doc('data/users/'+id+'/hands').get()]);
  let changed=false;
  if(a.exists){const r=a.data().p;const l=progLoad();if(r&&typeof r.xp==='number'){const m=progMerge(l,r);if(JSON.stringify(m)!==JSON.stringify(l)){try{localStorage.setItem(PROG_KEY,JSON.stringify(m));}catch(e){}changed=true;}if(JSON.stringify(m)!==JSON.stringify(r))CLD.dirty=true;}}
  else CLD.dirty=progLoad().xp>0;
  if(b.exists){const r=b.data().a;if(Array.isArray(r)){const l=handsLoad(),seen=new Set(l.map(x=>x.id));const all=l.concat(r.filter(x=>x&&x.id&&!seen.has(x.id))).sort((x,y)=>x.t-y.t).slice(-HANDS_MAX);if(all.length!==l.length){try{localStorage.setItem(HANDS_KEY,JSON.stringify(all));}catch(e){}changed=true;}}}
  if(changed)progUI();if(CLD.dirty)cloudSoon();}catch(e){}
 // 2) classement
 boardSub();}
// garder le meilleur des deux : plus d'XP, écussons et notes réunis
function progMerge(l,r){const base=(r.xp||0)>(l.xp||0)?r:l,o=JSON.parse(JSON.stringify(base));o.badges=Object.assign({},r.badges||{},l.badges||{});
 const gs=[...(l.grades||[]),...(r.grades||[])],seen=new Set();o.grades=gs.filter(g=>{const k=g.t+'|'+g.g;if(seen.has(k))return false;seen.add(k);return true;}).sort((a,b)=>(a.t||0)-(b.t||0)).slice(-60);
 o.exo=Object.assign({},r.exo||{},l.exo||{});for(const k in r.exo||{})if(l.exo&&l.exo[k])o.exo[k]=(r.exo[k].runs||0)>(l.exo[k].runs||0)?r.exo[k]:l.exo[k];
 // compteurs : on garde toujours la plus grande valeur des deux côtés (aucune partie perdue)
 const mx=(a,b)=>{if(typeof a==='number'&&typeof b==='number')return Math.max(a,b);if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){const z=Object.assign({},b,a);for(const k in b)if(k in a)z[k]=mx(a[k],b[k]);return z;}return a!==undefined?a:b;};
 for(const k of new Set(Object.keys(l).concat(Object.keys(r))))if(!['grades','exo','badges','lastGame'].includes(k))o[k]=mx(o[k],(base===l?r:l)[k]);
 return Object.assign(progEmpty(),o);}
function cloudDirty(){if(CLD.sa){clearTimeout(SAC.pingT);SAC.pingT=setTimeout(()=>{saPing();CLD.lastBoard='';boardWrite(progLoad()).catch(()=>{});},3000);bkSoon();return;}if(!CLD.db)return;CLD.dirty=true;cloudSoon();}
function cloudSoon(){clearTimeout(CLD.t);CLD.t=setTimeout(cloudPush,3000);}
async function cloudPush(){if(!CLD.db||!CLD.dirty)return;if(CLD.busy){cloudSoon();return;}CLD.busy=true;CLD.dirty=false;const db=CLD.db,id=CLD.id;
 try{const p=progLoad(),jp=JSON.stringify(p);if(jp!==CLD.lp){await db.doc('data/users/'+id+'/prog').set({p,at:Date.now()});CLD.lp=jp;}
  const h=handsLoad().slice(-HANDS_MAX),jh=JSON.stringify(h);if(jh!==CLD.lh){await db.doc('data/users/'+id+'/hands').set({a:h});CLD.lh=jh;}
  await boardWrite(p);}catch(e){if(e&&e.code==='unavailable')CLD.dirty=true;}finally{CLD.busy=false;}}
async function boardWrite(p){if(!CLD.db&&!CLD.sa)return;const ref=CLD.db?CLD.db.doc('board/'+CLD.id):null;
 if(me.board===false){if(CLD.lastBoard!=='off'){CLD.lastBoard='off';if(ref)await ref.delete();else saBoardWrite(null);}return;}
 const gs=(p.grades||[]).slice(-5),L=lvlOf(p.xp);const ex=p.exo||{};
 const row={nick:String(me.nick||'Joueur').slice(0,16),av:me.av,lvl:L.n,xp:p.xp,games:p.games||0,wins:p.wins||0,avg:gs.length?Math.round(gs.reduce((a,b)=>a+b.g,0)/gs.length*2)/2:null,exo:EXO_THEMES.reduce((a,t)=>a+((ex[t.id]&&ex[t.id].best)||0),0),badges:Object.keys(p.badges||{}).length};
 const key=JSON.stringify(row);if(key===CLD.lastBoard)return;if(ref)await ref.set(Object.assign({at:Date.now()},row));else saBoardWrite(row);CLD.lastBoard=key;}
function boardSub(){if(CLD.sa){if(!CLD.unsub){CLD.unsub=1;saBoardSub();}return;}if(!CLD.db||CLD.unsub)return;const el=$('board-l');if(el)el.innerHTML='<p class="note">Chargement du classement…</p>';
 const tm=setTimeout(()=>{const e=$('board-l');if(e&&!CLD.board.length)e.innerHTML='<p class="note">Le classement n\'est pas joignable pour le moment.</p>';},10000);
 try{CLD.unsub=CLD.db.collection('board').orderBy('xp','desc').limit(100).onSnapshot(s=>{if(!s.metadata.fromCache)clearTimeout(tm);CLD.board=s.docs.map(d=>Object.assign({id:d.id},d.data()));boardUI();},()=>{clearTimeout(tm);boardUI(true);});}catch(e){clearTimeout(tm);}}
function boardUI(err){const box=$('cboard');if(!box)return;const on=!!(CLD.db||CLD.sa);box.hidden=!on;{const hb=$('hub-board');if(hb)hb.hidden=!on;}if(!on)return;const el=$('board-l'),myId=CLD.sa?SAC.did:CLD.id;
 if(CLD.sa&&!box.dataset.sa){box.dataset.sa=1;box.querySelector('h2').textContent=L3('🏆 Classement des joueurs','🏆 Player rankings','🏆 Clasificación de jugadores');box.querySelector('p.note').textContent=L3('Les 100 meilleurs joueurs de 3Bet-poker, classés par expérience (XP). On gagne de l\'XP en jouant et en progressant avec le coach.','The top 100 3Bet-poker players, ranked by experience (XP). You earn XP by playing and improving with the coach.','Los 100 mejores jugadores de 3Bet-poker, por experiencia (XP). Ganas XP jugando y progresando con el coach.');const lb=box.querySelector('.bdopt');if(lb&&lb.lastChild)lb.lastChild.textContent=' '+L3('Apparaître dans le classement (pseudo, personnage, niveau et expérience visibles par tous)','Appear in the rankings (nickname, character, level and experience visible to everyone)','Aparecer en la clasificación (apodo, personaje, nivel y experiencia visibles para todos)');}
 $('board-me').checked=me.board!==false;
 if(err&&!CLD.board.length){el.innerHTML='<p class="note">Le classement n\'est pas disponible.</p>';return;}
 if(!CLD.board.length){el.innerHTML='<p class="note">Personne au classement pour l\'instant : terminez une partie ou une série d\'exercices pour y apparaître.</p>';return;}
 el.innerHTML='';const all=CLD.board.filter(r=>(+r.xp||0)>0||r.id===myId),mk=all.findIndex(r=>r.id===myId);if(CLD.sa){const h=document.createElement('p');h.className='note bdme';h.textContent=mk>=0?L3(`Votre place : ${mk+1}e sur ${all.length} joueurs`,`Your rank: #${mk+1} of ${all.length} players`,`Tu puesto: ${mk+1}.º de ${all.length} jugadores`)+((+(all[mk]||{}).xp||0)>0?'':L3(' — les autres joueurs vous verront dès votre première partie terminée.',' — other players will see you after your first finished game.',' — los demás te verán en cuanto termines tu primera partida.')):me.board===false?L3('Vous n\'apparaissez pas dans le classement.','You are hidden from the rankings.','No apareces en la clasificación.'):L3('Terminez une partie pour entrer au classement.','Finish a game to enter the rankings.','Termina una partida para entrar en la clasificación.');el.appendChild(h);}
 all.slice(0,100).forEach((r,k)=>{const d=document.createElement('div');d.className='bdr'+(r.id===myId?' me':'');
  d.innerHTML=`<span class="bdk">${k<3?['🥇','🥈','🥉'][k]:k+1}</span><span class="cav">${FACES.svg(AVS.includes(r.av)?r.av:'a0')}</span><span class="bdn"><b></b><small></small></span><span class="bdx"><b></b><small>XP</small></span>`;
  const n=+r.lvl||1;d.querySelector('.bdn b').textContent=String(r.nick||'Joueur').slice(0,16)+(r.id===myId?' (vous)':'');
  d.querySelector('.bdn small').textContent=`Niv. ${n} · ${lvlTitle(n)} · ${+r.games||0} partie(s)${r.avg!=null?' · moy. '+String(r.avg).replace('.',',')+'/20':''}${r.exo?' · exercices '+(+r.exo)+'/80':''}`;
  d.querySelector('.bdx b').textContent=fmt(+r.xp||0);el.appendChild(d);});}
// ================= version installée (GitHub) : classement, statistiques anonymes, sauvegarde =================
// pas de serveur : on publie des messages « retenus » sur les relais publics ; chaque appareil republie les siens à chaque ouverture
const SAC={did:null,rows:new Map(),st:new Map(),bk:null,bkT:null,pingT:null,crSub:false};
function saDid(){let d=null;try{d=localStorage.getItem('hu-did');}catch(e){}if(!d||!/^[a-z0-9]{12,32}$/.test(d)){const a=new Uint8Array(10);crypto.getRandomValues(a);d=[...a].map(x=>x.toString(36).padStart(2,'0')).join('').slice(0,20);try{localStorage.setItem('hu-did',d);}catch(e){}}return d;}
const saT=k=>(typeof SA_NS==='string'?SA_NS:'pokerclubfr7/v1/')+k;
const saBuild=()=>{const m=document.querySelector('meta[name=build]');return m?m.content:'';};
async function saCloudInit(){if(!window.SA||typeof saMqtt!=='function')return;if(!SA_MQ)SA_MQ=saMqtt();CLD.sa=true;SAC.did=saDid();
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}
 try{const o=+(localStorage.getItem('hu-opens')||0)+1;localStorage.setItem('hu-opens',String(o));if(!localStorage.getItem('hu-first'))localStorage.setItem('hu-first',String(Date.now()));}catch(e){}
 try{SAC.cr=await crOk(localStorage.getItem('hu-cr'));}catch(e){}boardUI();bkUI();if(!await SA_MQ.ready())return;saPing();boardSub();CLD.lastBoard='';boardWrite(progLoad()).catch(()=>{});bkSoon(4000);}
function saRegion(){const tz=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){return'';}})();
 const TZ={'Europe/Paris':'FR','Europe/Brussels':'BE','Europe/Zurich':'CH','Europe/Luxembourg':'LU','Europe/Monaco':'MC','America/Montreal':'CA','America/Toronto':'CA','America/Vancouver':'CA','Europe/Madrid':'ES','Atlantic/Canary':'ES','Europe/London':'GB','Europe/Dublin':'IE','Europe/Berlin':'DE','Europe/Rome':'IT','Europe/Lisbon':'PT','Europe/Amsterdam':'NL','America/New_York':'US','America/Chicago':'US','America/Denver':'US','America/Los_Angeles':'US','America/Phoenix':'US','America/Mexico_City':'MX','America/Bogota':'CO','America/Argentina/Buenos_Aires':'AR','America/Santiago':'CL','America/Lima':'PE','America/Caracas':'VE','Africa/Casablanca':'MA','Africa/Algiers':'DZ','Africa/Tunis':'TN','Africa/Dakar':'SN','Africa/Abidjan':'CI','Indian/Reunion':'RE','America/Martinique':'MQ','America/Guadeloupe':'GP','Pacific/Tahiti':'PF','Pacific/Noumea':'NC','America/Cayenne':'GF','Australia/Sydney':'AU','Asia/Tokyo':'JP'};
 if(TZ[tz])return TZ[tz];try{const r=new Intl.Locale(navigator.language||'fr').maximize().region;if(r)return r;}catch(e){}return'';}
function saPlat(){const u=navigator.userAgent||'';return/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1)?'ios':/Android/.test(u)?'android':'pc';}
// statistiques anonymes (aucun pseudo) pour l'espace créateur
function saPing(){if(!CLD.sa||!SA_MQ)return;const p=progLoad();let first=0,opens=0;try{first=+localStorage.getItem('hu-first')||Date.now();opens=+localStorage.getItem('hu-opens')||1;}catch(e){}
 const inst=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone?1:0;
 const row={v:1,at:Date.now(),first,opens,games:p.games||0,wins:p.wins||0,xp:p.xp||0,hands:(()=>{try{return handsLoad().length;}catch(e){return 0;}})(),lang:typeof APP_LANG==='string'?APP_LANG:'fr',reg:saRegion(),plat:saPlat(),inst,ver:saBuild()};
 SA_MQ.pubR(saT('st/'+SAC.did),JSON.stringify(row));}
function saBoardWrite(row){if(!SA_MQ)return;const t=saT('lb/'+SAC.did);if(!row){SA_MQ.pubR(t,'');return;}if(/^\s*raw\s*3\s*bet\s*$/i.test(row.nick||'')&&!SAC.cr){row=Object.assign({},row,{nick:'Joueur '+SAC.did.slice(0,4)});}SA_MQ.pubR(t,JSON.stringify(Object.assign({at:Date.now()},row)));}
function saRowOk(r){return r&&typeof r==='object'&&typeof r.nick==='string'&&Number.isFinite(+r.xp)&&+r.xp>=0&&+r.xp<5e6&&+r.lvl>=1&&+r.lvl<=300&&Date.now()-(+r.at||0)<240*864e5;}
function saBoardSub(){SA_MQ.sub(saT('lb/+'),(s,t)=>{const id=String(t||'').split('/').pop();if(!id)return;if(!s){SAC.rows.delete(id);}else{let r=null;try{r=JSON.parse(s);}catch(e){}if(!saRowOk(r))return;const o=SAC.rows.get(id);if(o&&(o.at||0)>(r.at||0))return;SAC.rows.set(id,r);}
  clearTimeout(SAC.bt);SAC.bt=setTimeout(()=>{{const seen=new Set();CLD.board=[...SAC.rows.entries()].map(([id,r])=>Object.assign({id},r)).sort((a,b)=>(+b.xp||0)-(+a.xp||0)||(a.id===SAC.did?-1:1)).filter(r=>{const k=String(r.nick).trim().toLowerCase();if(seen.has(k))return false;seen.add(k);return true;});}boardUI();},250);});}
// ---- sauvegarde de la progression (chiffrée, retrouvable avec un code) ----
const BKA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function bkCode(){let c=null;try{c=localStorage.getItem('hu-bk');}catch(e){}if(!c||!/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c)){const a=new Uint8Array(12);crypto.getRandomValues(a);const s=[...a].map(x=>BKA[x%BKA.length]).join('');c=s.slice(0,4)+'-'+s.slice(4,8)+'-'+s.slice(8,12);try{localStorage.setItem('hu-bk',c);}catch(e){}}return c;}
async function bkKeys(code){const c=String(code).toUpperCase().replace(/[^A-Z2-9]/g,'');const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('raw3bet-bk1:'+c)));
 const topic=[...h.slice(0,12)].map(x=>x.toString(16).padStart(2,'0')).join('');const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode('raw3bet-key1:'+c)),'AES-GCM',false,['encrypt','decrypt']);return{topic:saT('bk/'+topic),key};}
function bkData(){const M={};for(const k of ['nick','av','decor','cstyle','deck','frc','hide','coach','skill','speed','board','showLv'])if(me[k]!==undefined)M[k]=me[k];return{v:1,at:Date.now(),prog:progLoad(),hands:(()=>{try{return handsLoad();}catch(e){return[];}})(),me:M,reps:(()=>{try{return JSON.parse(localStorage.getItem('hu-reps')||'[]');}catch(e){return[];}})(),bank:(()=>{try{const b=bkLoad();return{bal:b.bal,peak:b.peak,n:b.n,last:b.last,streak:b.streak,hist:(b.hist||[]).slice(0,30),inPlay:!!(b.seat||b.reg)};}catch(e){return null;}})()};}
function bkSoon(ms){if(!CLD.sa)return;clearTimeout(SAC.bkT);SAC.bkT=setTimeout(bkPush,ms||8000);}
async function bkPush(){if(!CLD.sa||!SA_MQ||!SA_MQ.ok)return;try{const d=bkData();if(!d.prog||(!d.prog.xp&&!(d.hands||[]).length))return;const js=JSON.stringify(d);if(js.length>180000)d.hands=d.hands.slice(-20);
 const{topic,key}=await bkKeys(bkCode());const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(d))));
 const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(s);};SA_MQ.pubR(topic,JSON.stringify({iv:b64(iv),c:b64(ct)}));try{localStorage.setItem('hu-bkat',String(Date.now()));}catch(e){}}catch(e){}}
function bkMerge(d){if(!d||!d.prog)return false;const l=progLoad(),m=progMerge(l,d.prog);try{localStorage.setItem(PROG_KEY,JSON.stringify(m));}catch(e){}
 try{const lh=handsLoad(),seen=new Set(lh.map(x=>x.id));const all=lh.concat((d.hands||[]).filter(x=>x&&x.id&&!seen.has(x.id))).sort((x,y)=>x.t-y.t).slice(-HANDS_MAX);localStorage.setItem(HANDS_KEY,JSON.stringify(all));}catch(e){}
 try{const lr=JSON.parse(localStorage.getItem('hu-reps')||'[]'),k=new Set(lr.map(x=>x.at));const all=lr.concat((d.reps||[]).filter(x=>x&&!k.has(x.at))).sort((a,b)=>b.at-a.at).slice(0,15);localStorage.setItem('hu-reps',JSON.stringify(all));}catch(e){}
 // bankroll : on garde la plus récente (jamais d'addition, pour qu'on ne puisse pas la doubler) ; la recharge gratuite reste bloquée si elle a été prise sur l'un des deux
 try{const c=d.bank;if(c&&typeof c.bal==='number'&&isFinite(c.bal)&&c.bal>=0&&c.bal<1e9){const b=bkLoad(),at=x=>(x.hist&&x.hist[0]&&+x.hist[0].t)||0;b.last=Math.max(+b.last||0,+c.last||0);
  const fresh=(b.hist||[]).length<=1&&b.bal===BK_START&&!(b.n>0);if(!b.seat&&!b.reg&&!c.inPlay&&(fresh||at(c)>at(b))){b.bal=Math.round(c.bal);b.peak=Math.max(+c.peak||0,b.bal);b.n=+c.n||0;b.streak=+c.streak||0;b.hist=Array.isArray(c.hist)?c.hist.slice(0,60):[];}bkSave(b);}}catch(e){}
 if(d.me){for(const k in d.me)if(me[k]===undefined||k==='nick'&&!me.nick||k==='av')me[k]=d.me[k];saveMe();}
 return true;}
async function bkRestore(code){if(!CLD.sa||!SA_MQ)return{err:'off'};if(!await SA_MQ.ready())return{err:'net'};const{topic,key}=await bkKeys(code);
 return await new Promise(res=>{let done=false;const fin=v=>{if(done)return;done=true;try{SA_MQ.unsub(topic);}catch(e){}res(v);};
  SA_MQ.sub(topic,async s=>{if(!s)return;try{const o=JSON.parse(s);const ub=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:ub(o.iv)},key,ub(o.c));const d=JSON.parse(new TextDecoder().decode(pt));
   if(bkMerge(d)){try{localStorage.setItem('hu-bk',String(code).toUpperCase().replace(/[^A-Z2-9]/g,'').replace(/^(.{4})(.{4})(.{4})$/,'$1-$2-$3'));}catch(e){}fin({ok:1,d});}else fin({err:'bad'});}catch(e){fin({err:'bad'});}});
  setTimeout(()=>fin({err:'none'}),6000);});}
// copie de secours dans un fichier
function bkFile(){const d=bkData(),b=new Blob([JSON.stringify(d)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='3bet-poker-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}
function bkFileLoad(f,cb){const r=new FileReader();r.onload=()=>{let ok=false;try{ok=bkMerge(JSON.parse(String(r.result)));}catch(e){}cb(ok);};r.readAsText(f);}
// ---- bloc « Ma progression est sauvegardée » dans le profil (version installée) ----
function bkUI(){if(!CLD.sa)return;const host=$('ch-reg');if(!host)return;let el=$('bkbox');if(!el){el=document.createElement('div');el.id='bkbox';el.className='bkbox';host.appendChild(el);}
 const code=bkCode(),at=+(localStorage.getItem('hu-bkat')||0),p=progLoad();const ni=$('nick');if(ni&&!ni._bk){ni._bk=1;ni.addEventListener('input',()=>{clearTimeout(SAC.nt);SAC.nt=setTimeout(bkUI,400);});}const creator=pttKey(ni&&ni.value||me.nick)==='raw3bet';
 el.innerHTML=`<h3>💾 ${L3('Ma progression','My progress','Mi progreso')}</h3>
 <p class="note">${L3('Vos parties, votre niveau, vos bilans et vos statistiques restent sur ce téléphone, même après les mises à jour. Une copie chiffrée est aussi gardée en ligne : avec votre code, vous la retrouvez sur un autre téléphone ou après avoir effacé l\'appli.','Your games, level, reports and stats stay on this phone, even after updates. An encrypted copy is also kept online: with your code, you can get it back on another phone or after deleting the app.','Tus partidas, nivel, resúmenes y estadísticas se quedan en este teléfono, incluso tras las actualizaciones. También se guarda una copia cifrada en línea: con tu código la recuperas en otro teléfono o tras borrar la app.')}</p>
 <div class="bkrow"><span>${L3('Votre code de sauvegarde','Your backup code','Tu código de copia')}</span><b class="bkc">${code}</b><button type="button" class="chip" id="bkcopy">${L3('Copier','Copy','Copiar')}</button></div>
 <p class="note">${p.games||0} ${(p.games||0)>1?L3('parties','games','partidas'):L3('partie','game','partida')} · ${L3('niveau','level','nivel')} ${lvlOf(p.xp||0).n} · ${at?L3('dernière sauvegarde : ','last backup: ','última copia: ')+new Date(at).toLocaleString(LOC[APP_LANG]||'fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):L3('sauvegarde après votre première partie','backed up after your first game','copia tras tu primera partida')}</p>
 <details class="bkmore"><summary>${L3('Récupérer une progression','Restore progress','Recuperar un progreso')}</summary>
  <form id="bkf" class="bkf"><input id="bki" autocomplete="off" placeholder="XXXX-XXXX-XXXX" maxlength="14" aria-label="${L3('Code de sauvegarde','Backup code','Código de copia')}"><button class="chip" type="submit">${L3('Récupérer','Restore','Recuperar')}</button></form><p class="note" id="bkmsg" aria-live="polite">${SAC.msg||''}</p>
  <div class="bkrow"><button type="button" class="chip" id="bkdl">⬇ ${L3('Télécharger une copie (fichier)','Download a copy (file)','Descargar una copia (archivo)')}</button><label class="chip bkup">⬆ ${L3('Charger un fichier','Load a file','Cargar un archivo')}<input type="file" id="bkfile" accept="application/json,.json" hidden></label></div></details>
 ${creator?`<button type="button" class="big b-dark" id="crbtn" style="margin-top:12px">📊 ${L3('Espace créateur','Creator area','Espacio del creador')}</button>`:''}`;
 $('bkcopy').onclick=async e=>{try{await navigator.clipboard.writeText(code);e.target.textContent='✓';}catch(_){}};
 $('bkf').onsubmit=async e=>{e.preventDefault();const c=$('bki').value.trim();const m=$('bkmsg');if(c.replace(/[^A-Za-z0-9]/g,'').length<12){m.textContent=L3('Le code a 12 caractères.','The code has 12 characters.','El código tiene 12 caracteres.');return;}m.textContent=L3('Recherche…','Searching…','Buscando…');
  const r=await bkRestore(c);m.textContent=r.ok?L3('✓ Progression récupérée !','✓ Progress restored!','✓ ¡Progreso recuperado!'):r.err==='none'?L3('Aucune sauvegarde trouvée pour ce code.','No backup found for this code.','No se encontró ninguna copia con este código.'):r.err==='net'?L3('Pas de connexion internet.','No internet connection.','Sin conexión a internet.'):L3('Code incorrect.','Wrong code.','Código incorrecto.');if(r.ok){try{progUI();}catch(_){}SAC.msg=$('bkmsg').textContent;setTimeout(()=>{bkUI();const d=document.querySelector('#bkbox .bkmore');if(d)d.open=true;},1500);}};
 $('bkdl').onclick=bkFile;$('bkfile').onchange=e=>{const f=e.target.files[0];if(f)bkFileLoad(f,ok=>{$('bkmsg').textContent=ok?L3('✓ Progression récupérée !','✓ Progress restored!','✓ ¡Progreso recuperado!'):L3('Fichier non reconnu.','File not recognized.','Archivo no reconocido.');if(ok){try{progUI();}catch(_){}SAC.msg=$('bkmsg').textContent;setTimeout(()=>{bkUI();const d=document.querySelector('#bkbox .bkmore');if(d)d.open=true;},1500);}});};
 if($('crbtn'))$('crbtn').onclick=crOpen;}
// ================= espace créateur : statistiques de l'appli =================
const CR_H='7e03661d4fc0fed756a06b6b152afa38b2f71cd9a806e30cf80014422b274ac7';const crH=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function crTok(code){return crH('raw3bet-creator:'+String(code).toUpperCase().replace(/[^A-Z0-9]/g,''));}
async function crOk(tok){return!!tok&&await crH(tok)===CR_H;}
async function crCheck(code){const t=await crTok(code);return await crOk(t)?t:null;}
async function crOpen(){let ok=false;try{ok=await crOk(localStorage.getItem('hu-cr'));}catch(e){}
 if(!ok){const c=prompt('Code créateur :');if(!c)return;const t=await crCheck(c);if(!t){alert('Code incorrect.');return;}try{localStorage.setItem('hu-cr',t);}catch(e){}}
 let el=$('crpage');if(!el){el=document.createElement('div');el.id='crpage';el.setAttribute('role','dialog');el.setAttribute('aria-label','Espace créateur');document.body.appendChild(el);}
 el.classList.add('on');el.innerHTML='<div class="crw"><div class="crh"><h2>📊 Espace créateur</h2><button type="button" class="x" id="crx" aria-label="Fermer">✕</button></div><p class="note">Connexion aux relais…</p></div>';$('crx').onclick=()=>el.classList.remove('on');
 if(!SAC.crSub&&SA_MQ){SAC.crSub=true;SA_MQ.sub(saT('st/+'),(s,t)=>{const id=String(t||'').split('/').pop();if(!s||!id)return;let r=null;try{r=JSON.parse(s);}catch(e){return;}if(!r||!r.at||!r.first)return;SAC.st.set(id,r);clearTimeout(SAC.crt);SAC.crt=setTimeout(crDraw,300);});}
 setTimeout(crDraw,2500);}
function crDraw(){const el=$('crpage');if(!el||!el.classList.contains('on'))return;const R=[...SAC.st.values()].filter(r=>r.at>Date.now()-400*864e5),N=R.length,now=Date.now(),D=864e5;
 const cnt=f=>R.filter(f).length,sum=k=>R.reduce((a,r)=>a+(+r[k]||0),0);
 const by=k=>{const m={};for(const r of R){const v=r[k]||'?';m[v]=(m[v]||0)+1;}return Object.entries(m).sort((a,b)=>b[1]-a[1]);};
 const flag=c=>/^[A-Z]{2}$/.test(c)?String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0))):'🌐';let dn=null;try{dn=new Intl.DisplayNames(['fr'],{type:'region'});}catch(e){}
 const days=30,bins=Array(days).fill(0),act=Array(days).fill(0);for(const r of R){const a=Math.floor((now-r.first)/D);if(a>=0&&a<days)bins[days-1-a]++;const b=Math.floor((now-r.at)/D);if(b>=0&&b<days)act[days-1-b]++;}
 const mx=Math.max(1,...bins),W=600,H=110,bw=W/days;
 const chart=`<svg viewBox="0 0 ${W} ${H+18}" class="crch" aria-label="Nouveaux appareils par jour">${bins.map((v,i)=>`<rect x="${i*bw+2}" y="${H-v/mx*H}" width="${bw-4}" height="${v/mx*H}" rx="2" fill="#e8c15a"><title>${v}</title></rect>`).join('')}<text x="0" y="${H+15}" fill="#9aa4ad" font-size="11">il y a 30 jours</text><text x="${W}" y="${H+15}" fill="#9aa4ad" font-size="11" text-anchor="end">aujourd'hui</text></svg>`;
 const card=(v,t)=>`<div class="crc"><b>${v}</b><span>${t}</span></div>`;const pc=v=>N?Math.round(v/N*100)+' %':'—';
 const LG={fr:'🇫🇷 Français',en:'🇬🇧 English',es:'🇪🇸 Español'},PL={android:'🤖 Android',ios:'🍏 iPhone / iPad',pc:'💻 Ordinateur'};
 const list=(rows,lab)=>rows.slice(0,12).map(([k,v])=>`<div class="crl"><span>${lab(k)}</span><i style="width:${Math.max(4,v/N*100)}%"></i><b>${v}</b></div>`).join('');
 el.innerHTML=`<div class="crw"><div class="crh"><h2>📊 Espace créateur</h2><button type="button" class="x" id="crx" aria-label="Fermer">✕</button></div>
 <div class="crg">${card(N,'appareils au total')}${card(cnt(r=>r.inst),'appli installée')}${card(cnt(r=>now-r.at<D),'actifs aujourd\'hui')}${card(cnt(r=>now-r.at<7*D),'actifs sur 7 jours')}${card(cnt(r=>now-r.at<30*D),'actifs sur 30 jours')}${card(cnt(r=>now-r.first<7*D),'nouveaux sur 7 jours')}${card(cnt(r=>(+r.games||0)>0),'ont fini une partie')}${card(sum('games'),'parties terminées')}${card(sum('opens'),'ouvertures de l\'appli')}</div>
 <h3>Nouveaux appareils par jour</h3>${chart}
 <div class="cr2"><div><h3>Pays</h3>${list(by('reg'),k=>flag(k)+' '+(dn&&/^[A-Z]{2}$/.test(k)?dn.of(k):'Inconnu'))}</div><div><h3>Langue de l'appli</h3>${list(by('lang'),k=>LG[k]||k)}<h3>Appareils</h3>${list(by('plat'),k=>PL[k]||k)}</div></div>
 <p class="note">Chaque appareil (téléphone, tablette, ordinateur) qui ouvre l'appli envoie de façon anonyme : sa langue, son pays (déduit du fuseau horaire), son type, s'il a installé l'appli, et son nombre de parties. Aucun pseudo ni aucune adresse. Les « téléchargements » ne se comptent pas directement : « appli installée » = ajoutée à l'écran d'accueil. Les relais publics peuvent perdre des données ; chaque appareil renvoie les siennes à chaque ouverture.</p>
 <button type="button" class="chip" id="crout">Se déconnecter de l'espace créateur</button></div>`;
 $('crx').onclick=()=>el.classList.remove('on');$('crout').onclick=()=>{try{localStorage.removeItem('hu-cr');}catch(e){}el.classList.remove('on');};}
