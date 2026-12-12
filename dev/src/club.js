// ================= tables entre amis (2 à 10 joueurs) =================
// Le créateur de la table fait tourner la partie (il distribue) ; chaque joueur reçoit ses cartes
// chiffrées avec une clé que lui seul partage avec le créateur (ECDH P-256 + AES-GCM).
let CL=null;
const clRand=()=>{const a=new Uint8Array(12);crypto.getRandomValues(a);return [...a].map(x=>x.toString(16).padStart(2,'0')).join('');};
// retour d'un joueur sous un nouvel identifiant (appli fermée de force) : il prouve son identité avec le jeton secret
// que l'hôte lui a remis chiffré ; ce jeton n'est jamais diffusé en clair
async function clRejoin(){const C=CL;if(!C||!C.r)return;
 if(!C.host){if(!C.rj||C.rc||C.rcBusy)return;let st=null;try{st=JSON.parse(localStorage.getItem('hu-sec-'+C.code)||'null');}catch(e){}
  if(!st||Date.now()-st.t>12*3600e3){C.rj=false;clubPres();return;}
  if(!C.hostPk)return;C.rcBusy=true;try{C.rc=await clEnc(C.hostPk,{sec:st.sec});C.rcK=C.hostPk.x;}catch(e){}C.rcBusy=false;if(CL===C)clubPres();return;}
 const T=MT;if(!T||!T.club)return;
 for(const p of C.peers){const pr=p.presence;if(!pr.rc||!pr.cid||!pr.pk||C.ban.has(pr.cid))continue;const key=pr.cid+':'+(pr.rc.ct||'').slice(0,16);if(C.rcSeen.has(key))continue;C.rcSeen.add(key);
  let d=null;try{d=pr.rc&&pr.rc.plain?null:await clDec(pr.pk,pr.rc);}catch(e){d=null;}if(CL!==C||MT!==T)return;
  const hs=d&&d.sec?await clSha(d.sec):null;if(CL!==C||MT!==T)return;
  const x=hs&&T.seats.find(q=>!q.kick&&q.rem!==null&&(q.sec===d.sec||q.sh===hs));/* jamais le siège de l'hôte lui-même */if(!x){C.rcFail.add(pr.cid);continue;}if(!x.sec)x.sec=d.sec;
  if(x.rem!==pr.cid||!clPkEq(x.pk,pr.pk)){if(x.rem&&x.rem!==pr.cid)C.retired.add(x.rem);x.rem=pr.cid;x.pk=pr.pk;x.spk=pr.spk;x.away=false;T.hist.unshift(`${x.name} revient à sa place.`);mStep();clubPush();}}}
// un siège appartient à la clé publique de son joueur : l'identifiant de connexion seul ne suffit jamais
async function clSha(t){try{const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(t)));return[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');}catch(e){return'p:'+t;}}
const clPkEq=(a,b)=>!!(a&&b&&a.x===b.x&&a.y===b.y);
// identifiant du joueur : gardé après un rechargement ou une réouverture de l'appli (pour retrouver son siège),
// mais différent pour deux onglets ouverts en même temps
const clCid=(()=>{try{let c=sessionStorage.getItem('hu-cid');if(!c){let o=null;try{o=JSON.parse(localStorage.getItem('hu-cid3')||'null');}catch(e){}
  c=o&&o.c&&Date.now()-o.t>6000?o.c:Math.random().toString(36).slice(2,12);sessionStorage.setItem('hu-cid',c);}
 const beat=()=>{try{let o=null;try{o=JSON.parse(localStorage.getItem('hu-cid3')||'null');}catch(e){}if(!o||o.c===c||Date.now()-o.t>6000)localStorage.setItem('hu-cid3',JSON.stringify({c,t:Date.now()}));}catch(e){}};
 beat();setInterval(beat,2000);addEventListener('pagehide',()=>{try{const o=JSON.parse(localStorage.getItem('hu-cid3')||'null');if(o&&o.c===c)localStorage.setItem('hu-cid3',JSON.stringify({c,t:0}));}catch(e){}});return c;}catch(e){return Math.random().toString(36).slice(2,12);}})();
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function clIdb(val){return new Promise(res=>{try{const r=indexedDB.open('raw3bet',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>res(null);
 r.onsuccess=()=>{try{const tx=r.result.transaction('k',val?'readwrite':'readonly'),st=tx.objectStore('k'),q=val?st.put(val,'sig'):st.get('sig');q.onsuccess=()=>res(val?true:q.result||null);q.onerror=()=>res(null);}catch(e){res(null);}};}catch(e){res(null);}setTimeout(()=>res(null),1500);});}
async function clKeys(){if(!(window.crypto&&crypto.subtle))return null;try{const kp=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);const j=await crypto.subtle.exportKey('jwk',kp.publicKey);
 // clé de signature : chaque message du poker mental est signé par son auteur
 // elle est gardée dans l'appareil (IndexedDB) : après un rechargement, les autres reconnaissent toujours la même signature
 let sk=null,spk=null;const sv=await clIdb();if(sv&&sv.sk&&sv.spk&&sv.spk.x){sk=sv.sk;spk=sv.spk;}
 else try{const sp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);const js=await crypto.subtle.exportKey('jwk',sp.publicKey);sk=sp.privateKey;spk={x:js.x,y:js.y};await clIdb({sk,spk});}catch(e){}
 return{kp,pk:{x:j.x,y:j.y},sk,spk};}catch(e){return null;}}
async function clShared(pk){if(!CL.keys||!pk)return null;const k=pk.x+pk.y;if(CL.aes.has(k))return CL.aes.get(k);
 const p=(async()=>{const pub=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:pk.x,y:pk.y,ext:true},{name:'ECDH',namedCurve:'P-256'},false,[]);
  return crypto.subtle.deriveKey({name:'ECDH',public:pub},CL.keys.kp.privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);})();CL.aes.set(k,p);return p;}
// jamais de cartes en clair : sans clé partagée, l'envoi est refusé (seules les actions, sans secret, peuvent passer en clair)
async function clEnc(pk,obj,okPlain){const key=await clShared(pk);if(!key){if(okPlain)return{plain:obj};throw new Error('no-key');}const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(obj)));return{iv:b64(iv),ct:b64(ct)};}
async function clDec(pk,e){if(!e)return null;if(e.plain)return e.plain;const key=await clShared(pk);if(!key)return null;const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:ub64(e.iv)},key,ub64(e.ct));return JSON.parse(new TextDecoder().decode(pt));}
// ---- entrée dans une salle ----
async function clubEnter(code,isHost,pre){if(link){link.close();link=null;}if(MT)mStop();if(CL)clubLeave(true);mForget();solo=false;G=null;bot=null;
 CL={code,host:isHost,pre:pre||null,trust:(()=>{try{return JSON.parse(sessionStorage.getItem('hu-trust-'+code)||'null');}catch(e){return null;}})(),ep:0,peers:[],aes:new Map(),keys:await clKeys(),snapV:0,last:null,pend:null,ban:new Set(),rcSeen:new Set(),rcFail:new Set(),retired:new Set(),rj:!isHost&&(()=>{try{const st=JSON.parse(localStorage.getItem('hu-sec-'+code)||'null');return!!(st&&Date.now()-st.t<12*3600e3);}catch(e){return false;}})(),rc:null,open:pre?true:!!me.clubOpen,bots:pre?0:CL&&CL.bots!=null?CL.bots:0,started:false,showOver:false};
 const room=await getRoom();if(!room){const w=$('netwarn');w.hidden=false;w.textContent="Les tables entre amis fonctionnent sur claude.ai, en étant connecté.";CL=null;return;}
 const C=CL;C.t0=Date.now();C.tabOn=true;try{C.r=await room.join('c-'+code);}catch(e){C.err=(e&&e.code)||'x';CL=C;clubWaitUI();return;}
 C.r.on('s',m=>{if(!m.sameTab&&!C.host&&CL===C)clubSnap(m.data,m.peer);});
 C.r.on('a',m=>{if(!m.sameTab&&C.host&&CL===C)clubAct(m.data);});
 C.r.on('mp',m=>{if(!m.sameTab&&CL===C)clMpIn(m.data);});
 C.r.on('c',m=>{if(!m.sameTab&&CL===C&&m.data)clubChatIn(m.data);});
 C.r.on('v',m=>{if(!m.sameTab&&CL===C&&m.data)pttIn(m.data);});
 C.r.on('vt',m=>{if(!m.sameTab&&CL===C&&m.data)pttTx(m.data);});
 C.r.on('qp',m=>{if(!m.sameTab&&CL===C&&m.data)qpIn(m.data);});
 C.r.onPeers(c=>{if(CL!==C)return;C.peers=c.peers.filter(p=>!p.sameTab&&p.presence&&p.presence.app==='club1');clubPeers();try{if(C.host&&!MT&&C.bots){const SN=ctSeatsN(),hh=clHuman().length;if(hh+C.bots>SN){C.bots=Math.max(0,SN-hh);clubPres();try{clubWaitUI();}catch(e){}}}}catch(e){}try{const ct=$('ctab');if(ct&&ct.classList.contains('on'))ctabUI();}catch(e){}});
 C.pic=picShare(C.r);clubPres();C.iv=setInterval(()=>{if(CL!==C)return;if(C.host&&C.last)C.r.emit('s',C.last).catch(()=>{});if(C.pend)clubSendPend();if(C.pendOf)clubSendPendOf();if(C.host){clOfferTick();clWatch();clHostNote();}else{clHostNote();clFailover();}clTick();if(C.pre&&!C.started&&!MT){if(C.host)salAuto();try{salTab();}catch(e){}}clWake(!!(MT&&MT.club&&!MT.over));if(!C.host&&C.rj&&!C.rc)clRejoin();if(MT&&MT.club&&MT.seats[0].offer)clOfferUI();pttUI();{const ct=$('ctab');if(ct&&ct.classList.contains('on')&&ctStarted())ctabUI();}},1000);
 clubWaitUI();if(!isHost)setTimeout(()=>{if(CL===C&&!MT)clubWaitUI();},9000);}
function clOffline(){const C=CL;return!!(C&&(navigator.onLine===false||!(C.r&&C.r.connected&&C.r.connected())));}
function clHostNote(){const C=CL;let n=$('cnote');const off=!!(C&&C.host&&MT&&MT.club&&!MT.over&&clOffline());const show=off||!!(C&&!C.host&&MT&&MT.club&&!MT.over&&!C.hostHere);if(!n){if(!show)return;n=document.createElement('div');n.id='cnote';n.className='cnote';n.setAttribute('role','status');document.body.appendChild(n);}if(show)n.textContent=off?L3("📵 Vous êtes hors ligne : la partie est en pause pour tout le monde. Elle reprend dès que vous êtes reconnecté. Si vous ne revenez pas, un autre joueur reprend la table.","📵 You are offline: the game is paused for everyone. It resumes as soon as you reconnect. If you do not come back, another player takes over the table.","📵 Estás sin conexión: la partida está en pausa para todos. Se reanuda en cuanto te reconectes. Si no vuelves, otro jugador retoma la mesa."):navigator.onLine===false?"📵 Vous êtes hors ligne. Vérifiez votre connexion (wifi ou données mobiles) : la partie reprend dès que vous êtes reconnecté. Vos jetons sont conservés.":"⚠️ L'hôte de la table est déconnecté. Si l'hôte ne revient pas d'ici une vingtaine de secondes, un autre joueur reprend la table automatiquement. Vos jetons sont conservés.";n.hidden=!show;}
// sauvegarde de la partie chez l'hôte : s'il recharge la page ou rouvre l'appli, la partie reprend
function clSave(){const C=CL,T=MT;if(!C||!C.host||!T||!T.club)return;try{if(T.over){localStorage.removeItem('hu-club-'+C.code);return;}
 localStorage.setItem('hu-club-'+C.code,JSON.stringify({at:Date.now(),v:C.snapV,open:C.open,bots:C.bots,ban:[...C.ban],T,sess:{dec:sess.dec,good:sess.good,hands:sess.hands}},(k,v)=>v instanceof Set?{__set:[...v]}:v));
 localStorage.setItem('hu-clast',JSON.stringify({code:C.code,t:Date.now(),host:1}));}catch(e){}}
function clSaved(code){try{const o=JSON.parse(localStorage.getItem('hu-club-'+code)||'null',(k,v)=>v&&v.__set?new Set(v.__set):v);if(!o||!o.T||o.T.over||Date.now()-o.at>12*3600e3)return null;return o;}catch(e){return null;}}
function clForget(code){try{localStorage.removeItem('hu-club-'+code);localStorage.removeItem('hu-clast');}catch(e){}}
async function clResume(code){const o=clSaved(code);await clubEnter(code,true);const C=CL;if(!o||!C||!C.host)return false;
 // la partie a-t-elle continué sans nous (hôte de secours) ? Alors notre sauvegarde est périmée : on revient comme joueur
 await new Promise(r=>setTimeout(r,2500));if(CL!==C)return false;const ep0=o.T.ep||0;
 if(C.peers.some(p=>{const q=p.presence;return q.cid!==clCid&&((q.host&&q.started&&(q.ep||0)>ep0)||(!q.host&&(q.sep||0)>ep0));})){C.stepping=true;clStepDown(o.T);return false;}
 C.ep=ep0;C.resumeT=Date.now();C.started=true;C.open=!!o.open;C.bots=o.bots||0;o.ban.forEach(x=>C.ban.add(x));C.snapV=(o.v||0)+50;clubPres();
 MT=o.T;MT.club={host:true};Object.assign(sess,{list:[]},o.sess||{});mResKey='';mCoachKey='';mLastKey='';const T=MT,s=T.s;
 for(const x of T.seats)if(x.rem)x.away=true;// ils redeviennent présents dès que leur appli se manifeste
 $('cwait').hidden=true;$('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=true;$('o-voxl').hidden=true;$('chat').hidden=false;$('emos').hidden=true;syncOpts();applyLook();
 clubPeers();if(s&&s.mp&&s.phase==='bet'){clVoidHand(T,"Main annulée : l'hôte a rechargé la page pendant une distribution sécurisée. Les mises sont rendues.");}else if(!s||s.phase!=='bet')mNewHand();else{s.turnAt=Date.now();if(s.runout||s.toAct<0){mRender();mBotT=setTimeout(()=>{if(MT===T)mEndStreet();},900);}else mStep();}clubPush();return true;}
// ---- hôte de secours : si le créateur disparaît, le premier joueur présent (ordre des sièges) reprend la table ----
// Il ne connaît pas les cartes cachées de la main en cours : cette main est annulée et chacun récupère ses mises.
function clFailover(){const C=CL,d=C&&C.lastD;if(!C||C.host||!d||!MT||!MT.club||MT.over||C.hostHere||!C.keys||(C.mtt&&MTC&&MTC.S&&(MTC.S.ph!=='run'||!MTC.S.TB[C.mtt.k]||MTC.S.TB[C.mtt.k].brk||!MTC.S.TB[C.mtt.k].on))){if(C)C.goneAt=0;return;}
 // un téléphone coupé du réseau ne voit plus personne : il ne doit pas se croire seul et prendre la table
 if(navigator.onLine===false||!(C.r&&C.r.connected&&C.r.connected())||!C.peers.some(p=>p.presence&&p.presence.cid!==clCid&&!p.presence.host)&&d.T.seats.filter(x=>!x.bot&&!x.kick&&x.rem!==null).length>1){C.goneAt=0;return;}
 if(!C.goneAt){C.goneAt=Date.now();return;}
 const here=(x,c)=>c===clCid?clPkEq(x.pk,C.keys.pk):C.peers.some(p=>p.presence.cid===c&&clPkEq(p.presence.pk,x.pk));
 const cand=d.T.seats.map((x,j)=>!x.bot&&!x.kick&&d.cids[j]&&x.rem!==null&&here(x,d.cids[j])?[d.cids[j],x.out?1:0]:null).filter(Boolean).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);// un joueur encore en jeu reprend en priorité
 const k=cand.indexOf(clCid);if(k>=0&&Date.now()-C.goneAt>=20000+15000*k)clTakeOver(d);}// si le premier ne répond pas (téléphone en veille), le suivant prend le relais
function clTakeOver(d){const C=CL;if(!C||C.host)return;if(!d.T.seats.some(x=>x&&x.rem===clCid&&clPkEq(x.pk,C.keys.pk)))return;C.host=true;C.goneAt=0;
 const T=JSON.parse(JSON.stringify(d.T),(k,v)=>v&&v.__set?new Set(v.__set):v);let st=null;try{st=JSON.parse(localStorage.getItem('hu-sec-'+C.code)||'null');}catch(e){}
 if(st&&st.cid!==clCid)st=null;
 T.seats.forEach((x,j)=>{if(x.bot)return;if(x.rem===clCid&&clPkEq(x.pk,C.keys.pk)){x.rem=null;x.pk=C.keys.pk;x.spk=C.keys.spk;x.away=false;if(st&&st.sec)x.sec=st.sec;}else if(x.rem===null){x.rem=d.cids[j]||null;x.away=true;if(!x.rem)x.kick=true;}else if(!x.kick)x.away=!C.peers.some(p=>p.presence.cid===x.rem&&clPkEq(p.presence.pk,x.pk));});
 const s=T.s;let voided=false;if(s&&s.phase!=='done'){T.seats.forEach((x,j)=>{x.stack+=(s.contrib&&s.contrib[j])||0;});voided=true;}
 if(s&&s.phase!=='done')T.s=null;{const k=T.seats.findIndex(x=>x.rem===null&&!x.bot&&!x.kick&&clPkEq(x.pk,C.keys.pk));if(k>0){const ov=T.over;clRot(T,k);T.over=ov;}}// le nouvel hôte s'installe au siège du bas
 T.ep=(T.ep||0)+1;C.ep=T.ep;T.club={host:true};delete T.view;delete T.showOver;
 const me0=T.seats.find(x=>x.rem===null&&!x.bot);T.hist=T.hist||[];T.hist.unshift(`L'hôte a quitté la table : ${me0?me0.name:'un joueur'} la reprend.${voided?' La main en cours est annulée et les mises sont rendues.':''}`);
 if(Array.isArray(T.ban))T.ban.forEach(c=>C.ban.add(c));C.started=true;C.snapV=(d.v||0)+100;C.g=d.g;C.pend=null;C.pendOf=null;
 try{sessionStorage.setItem('hu-chost-'+C.code,'1');localStorage.setItem('hu-chost-'+C.code,'1');}catch(e){}
 mStop();MT=T;mResKey='';mCoachKey='';mLastKey='';$('game').classList.add('on','multi');const n=$('cnote');if(n)n.hidden=true;const o=$('offer');if(o)o.hidden=true;
 clubPres();clubPeers();if(!T.s||T.s.phase!=='bet')mNewHand();else mStep();clubPush();if(typeof toast==='function')toast('Vous reprenez la table : l\'hôte est parti.');}
// un autre hôte (plus récent) tient déjà la table : on redevient simple joueur, avec son jeton secret pour garder sa place
function clStepDown(T){const C=CL;if(!C)return;const code=C.code;try{if(T&&T.seats){const me0=T.seats.find(x=>x.rem===null&&!x.bot);sessionStorage.setItem('hu-trust-'+code,JSON.stringify({h:me0&&me0.spk?me0.spk.x:'',ep:T.ep||0,s:T.seats.filter(x=>!x.bot&&!x.kick&&x.spk).map(x=>x.spk.x)}));}const hs=localStorage.getItem('hu-hsec-'+code);if(hs)localStorage.setItem('hu-sec-'+code,hs);localStorage.removeItem('hu-hsec-'+code);localStorage.removeItem('hu-club-'+code);sessionStorage.removeItem('hu-chost-'+code);localStorage.removeItem('hu-chost-'+code);localStorage.setItem('hu-clast',JSON.stringify({code,t:Date.now()}));}catch(e){}
 try{C.r.leave();}catch(e){}setTimeout(()=>location.reload(),300);}
// chien de garde de l'hôte : une main ne doit jamais rester figée
function clWatch(){const C=CL,T=MT;if(!C||!C.host||!T||!T.club||T.over)return;if(clOffline()){C.wdT=Date.now();return;}const s=T.s;if(!s||s.phase!=='bet'||s.mpw){C.wdK=null;return;}
 const k=[s.h,s.n,s.street,s.board.length,s.toAct].join(':');if(k!==C.wdK){C.wdK=k;C.wdT=Date.now();return;}
 const x=s.toAct>=0?T.seats[s.toAct]:null,lim=!x?5000:x.bot?8000:x.away&&T.mtt?10000:(((T.rules&&T.rules.tm)||60)+(x.tb==null?MTB:x.tb))*1000+6000;
 if(Date.now()-C.wdT<lim)return;C.wdT=Date.now();if(!x)mEndStreet();else if(x.bot)mStep();else{const L=mLegalFor(s.toAct);mAct(s.toAct,L.toCall?'f':'k');}}
function clTick(){for(const e of document.querySelectorAll('#mseats .tmr')){const el=(Date.now()-+e.dataset.t)/1000,L=+e.dataset.l,B=+(e.dataset.b||0);let r=Math.ceil(L-el),bank=false;if(r<=0&&B>0){r=Math.ceil(L+B-el);bank=true;}r=Math.max(0,r);
 e.textContent=bank?'⏳'+r:r;e.title=bank?'Réserve de temps':'Temps pour jouer';e.classList.toggle('low',!bank&&r<=10||bank&&r<=10);e.classList.toggle('bank',bank);}}
function clubPres(){if(!CL||!CL.r)return;CL.r.presence({app:'club1',host:CL.host,cid:clCid,uid:typeof frUid==='function'?frUid():undefined,cb:CL.clubId||undefined,nick:me.nick||'Joueur',av:me.av,lv:myLvl()||undefined,pk:CL.keys?CL.keys.pk:null,spk:CL.keys?CL.keys.spk:null,mp:CL.keys&&CL.keys.sk&&window.BigInt?1:undefined,rj:CL.rj?1:undefined,rc:CL.rc||undefined,started:CL.started,ep:CL.host?CL.ep||0:0,sep:CL.host?undefined:CL.sep||0,ban:CL.host?[...CL.ban]:undefined,sit:CL.host?undefined:1,sw:CL.host&&CL.pre?CL.t0:undefined,bk:CL.host&&!CL.pre&&me.clubBank&&clRules().price>0?clRules().price:undefined,seat:Number.isInteger(CL.seatW)?CL.seatW:undefined,smax:CL.host?clStr().seats:undefined,bots:CL.host?CL.bots||0:undefined,smode:CL.host?clStr().seatMode:undefined}).catch(e=>{if(e&&e.code==='not_permitted'){CL.err='not_permitted';netProblem();if(!CL.host)clubWaitUI();}});}
function clubLeave(silent){const C=CL;if(!C)return;if(C.pre||(bkLoad().reg||{}).club)try{bkUnreg();setTimeout(()=>{try{saleUI();bkUI();}catch(e){}},50);}catch(e){}clWake(false);try{pttStop(true);PTT.q=[];if(PTT.au)PTT.au.pause();const w=$('pttw');if(w)w.hidden=true;const f=$('pttfeed');if(f)f.hidden=true;}catch(e){}setTimeout(()=>{try{ctabUI();}catch(e){}},0);clearInterval(C.iv);C.pic&&C.pic.stop();setTimeout(lobbySoon,0);try{C.r&&C.r.leave&&C.r.leave();}catch(e){}CL=null;clHostNote();if(!silent)$('cwait').hidden=true;}
const clHuman=()=>{const C=CL,list=[{cid:clCid,nick:me.nick||'Joueur',av:me.av,pk:C.keys?C.keys.pk:null,spk:C.keys?C.keys.spk:null,me:1}];const seen=new Set([clCid]);
 for(const p of C.peers){const pr=p.presence;if(pr.host||!pr.cid||seen.has(pr.cid)||(C.ban&&C.ban.has(pr.cid)))continue;seen.add(pr.cid);let nk=String(pr.nick||'Joueur').slice(0,16);for(let q=2;list.some(o=>o.nick===nk);q++)nk=String(pr.nick||'Joueur').slice(0,13)+' '+q;list.push({cid:pr.cid,nick:nk,av:avOk(pr.av)?pr.av:'a0',pk:pr.pk,spk:pr.spk,peer:p.peer,seat:Number.isInteger(pr.seat)?pr.seat:undefined});}list[0].seat=Number.isInteger(C.seatW)?C.seatW:undefined;return list;};
function clubPeers(){const C=CL;if(!C)return;clRejoin();
 if(C.host){const now=Date.now(),others=C.peers.filter(p=>p.presence.cid!==clCid);
  if(!others.length){if(!C.aloneSince)C.aloneSince=now;}else{if(C.aloneSince&&now-C.aloneSince>12000)C.wasAway=now;C.aloneSince=0;}
  const away=(C.wasAway&&now-C.wasAway<60000)||(C.resumeT&&now-C.resumeT<30000);
  const seatK=new Set(MT&&MT.club?MT.seats.filter(x=>!x.bot&&!x.kick&&x.rem&&x.spk).map(x=>x.spk.x):[]);
  const other=C.peers.find(p=>{const q=p.presence;return q.host&&q.cid!==clCid&&q.started&&q.spk&&seatK.has(q.spk.x)&&((q.ep||0)>(C.ep||0)||away);});// celui qui était coupé du réseau laisse la main à l'hôte resté en ligne
  if(other&&away&&!C.stepping){C.stepping=true;clStepDown(MT);return;}
  if(MT&&MT.club){for(const x of MT.seats)if(x.rem&&!x.kick){const p=C.peers.find(q=>q.presence.cid===x.rem&&(x.pk?clPkEq(q.presence.pk,x.pk):true));const away=!p;if(away!==!!x.away){x.away=away;if(!away)x.mpFail=0;if(p&&!x.pk&&p.presence.pk)x.pk=p.presence.pk;mStep();}}
   const T=MT;if(!T.over&&(!T.s||T.s.phase!=='bet')&&mAlive().length<2&&clJoinable(T))setTimeout(()=>{if(MT===T&&(!T.s||T.s.phase!=='bet'))mNewHand();},500);lobbySoon();}
  else{clubWaitUI();salAuto();}}
 else{const hp=C.peers.filter(p=>p.presence.host),h=C.trust?hp.find(p=>p.presence.spk&&p.presence.spk.x===C.trust.h):hp.sort((a,b)=>((b.presence.ep||0)-(a.presence.ep||0)))[0];
  if(h&&Array.isArray(h.presence.ban)&&h.presence.ban.includes(clCid)){clubKicked();return;}if(!C.trust)C.hostPk=h?h.presence.pk:null;if(C.rc&&C.hostPk&&C.rcK!==C.hostPk.x){C.rc=null;clRejoin();}C.hostHere=!!h;if(h)C.trustSeen=Date.now();clHostNote();if(!MT)clubWaitUI();else{const n=$('cnote');if(n)n.hidden=C.hostHere;}if(C.pre)salTakeover();}}
// ---- salle d'attente ----
function clubWaitUI(){const C=CL,w=$('cwait');if(!C||!w)return;w.hidden=false;$('wait').hidden=true;if(C.pre){w.innerHTML=`<p class="note">${salName(C.pre)} : ${L3('vous êtes inscrit. Touchez « Voir la table » en bas de l\'écran pour suivre les inscriptions.','you are registered. Tap “View table” at the bottom of the screen to follow registrations.','estás inscrito. Toca «Ver la mesa» abajo para seguir las inscripciones.')}</p>`;try{ctabUI();}catch(e){}return;}
 const url=(BASE.startsWith('http')?BASE:location.href.split('#')[0])+'#c-'+C.code;
 if(C.host){const H=clHuman(),S=clStr(),tot=Math.min(S.seats,H.length+C.bots),R=clRules(),cash=clCashM();
  w.innerHTML=`<div class="linkbox"><input type="text" id="clink" readonly aria-label="Lien d'invitation" value="${url}"><button class="chip" id="ccopy">Copier</button></div>
  <p class="note">Envoyez ce lien à vos amis (jusqu'à ${S.seats-1} invités). Ou donnez-leur simplement le code : <b class="bigcode">${C.code}</b></p>
  <div class="cpl">${H.map(p=>`<div class="cpp"><span class="cav">${FACES.svg(p.av)}</span><b></b>${p.me?'<small>vous</small>':''}</div>`).join('')}${Array(Math.max(0,tot-H.length)).fill('<div class="cpp bot"><span class="cav">🤖</span><b>Robot</b></div>').join('')}</div>
  <div class="f">${L3(`Qui peut venir ?`,`Who can join?`,`¿Quién puede venir?`)}<div class="chips" id="copen"></div><small class="note">${C.open?'🌍 Table ouverte : elle apparaît dans « Tables ouvertes » pour tous les joueurs de l\'appli, qui peuvent s\'asseoir.':'🔒 Table privée : seuls ceux qui ont le lien ou le code peuvent venir.'}</small></div>
  <div class="f">💶 ${L3('Argent fictif','Play money','Dinero ficticio')}<div class="chips" id="cbank"></div><small class="note">${me.clubBank?L3(`Chaque joueur paie l'entrée (et ses recaves) avec sa bankroll, et y reçoit ses gains à la fin : ${clMoney(R.price)} l'entrée.`,`Each player pays the entry (and rebuys) from their bankroll and gets their winnings back into it at the end: ${clMoney(R.price)} per entry.`,`Cada jugador paga la entrada (y sus recompras) con su bankroll y recibe allí sus ganancias al final: ${clMoney(R.price)} la entrada.`):L3('Comptes pour rire : la bankroll de chacun n\'est pas touchée.','Just for fun: nobody\'s bankroll is touched.','Cuentas de broma: no se toca el bankroll de nadie.')}</small></div>
  ${C.open?`<div class="f">🤖 ${L3('Robots','Bots','Bots')}<small class="note">${L3('Table ouverte : uniquement des joueurs humains, pas de robots.','Open table: human players only, no bots.','Mesa abierta: solo jugadores humanos, sin bots.')}</small></div>`:`<div class="f">Robots pour compléter la table<div class="chips" id="cbots"></div></div>`}
  <div class="f">${L3(`Type de partie`,`Game type`,`Tipo de partida`)}<div class="chips" id="cmode"></div></div>
  <div class="f">Temps pour jouer<div class="chips" id="ctm"></div></div>
  <div class="f money"><span>💶 ${L3(`Prix d'entrée par joueur`,`Buy-in per player`,`Entrada por jugador`)}</span><div class="chips" id="cprice"></div><label class="mny">${L3(`Autre montant`,`Other amount`,`Otro importe`)} <input type="text" id="cpricei" inputmode="decimal" placeholder="${L3(`ex. 7,50`,`e.g. 7.50`,`ej. 7,50`)}" value="${[5,10,20,50].includes(R.price)?'':String(R.price).replace('.',',')}"> €</label></div>
  <div class="f">${L3('Places à la table','Seats at the table','Plazas en la mesa')}<div class="chips" id="cseats"></div><small class="note">${L3('La table est dessinée pour ce nombre de places.','The table is drawn for this number of seats.','La mesa se dibuja para este número de plazas.')}</small></div>
  <div class="f">${L3('Choix des places','Seating','Elección de sitio')}<div class="chips" id="cseatm"></div><small class="note">${S.seatMode==='draw'?L3('Les places sont tirées au sort au lancement, comme en tournoi.','Seats are drawn at random at the start, as in tournaments.','Los sitios se sortean al empezar, como en los torneos.'):L3('Sur la table, chacun touche la place libre où il veut s\'asseoir.','On the table, everyone taps the free seat they want.','En la mesa, cada uno toca el sitio libre que quiere.')}</small></div>
  ${cash?`<div class="f">${L3('Blindes','Blinds','Ciegas')}<div class="chips" id="cbl"></div><label class="mny">${L3('Autres','Other','Otras')} <input type="number" id="cbl1" min="1" max="100000" value="${me.bl[0]}" style="width:84px" aria-label="${L3('Petite blinde','Small blind','Ciega pequeña')}"> / <input type="number" id="cbl2" min="2" max="200000" value="${me.bl[1]}" style="width:84px" aria-label="${L3('Grosse blinde','Big blind','Ciega grande')}"></label></div>
  <div class="f">${L3('Cave : tapis de chaque joueur','Buy-in: each player\'s stack','Entrada: stack de cada jugador')}<div class="chips" id="ccave"></div></div>`
  :`<div class="f">${L3('Structure du tournoi','Tournament structure','Estructura del torneo')}<div class="chips" id="cstr"></div><small class="note">${S.pid==='custom'?L3('Votre structure sur mesure.','Your custom structure.','Tu estructura personalizada.'):L3(...CLS[S.pid].d)}</small>
  <div class="clsum"><b>${clStrName(S)}</b> · ${fmt(S.stack)} ${L3('jetons','chips','fichas')} · ${S.lvM>0?S.lvM+' min':S.speed+' '+L3('mains','hands','manos')} ${L3('par niveau','per level','por nivel')} · ${S.anteT==='bb'?L3('ante BB','BB ante','ante BB'):S.anteT==='classic'?L3('antes','antes','antes'):L3('sans ante','no ante','sin ante')} · ${L3('payés','paid','pagados')} ${(p=>p.join(' / ')+' %'+(S.pay&&S.pay!=='auto'&&p.length<+S.pay?L3(` (vous avez choisi ${S.pay} places : il faut au moins ${+S.pay+1} joueurs humains)`,` (you chose ${S.pay} places: needs at least ${+S.pay+1} human players)`,` (elegiste ${S.pay} puestos: hacen falta al menos ${+S.pay+1} jugadores humanos)`):''))(clPaid(S,H.length))}
  <details><summary>${L3('Voir les niveaux','Show levels','Ver los niveles')}</summary><ol class="cllv">${S.lvs.slice(0,14).map(l=>`<li>${clLvTxt(l)}</li>`).join('')}</ol></details></div>
  <div class="f" style="margin-top:8px">${L3('Places payées (entre joueurs humains)','Paid places (among human players)','Puestos pagados (entre jugadores humanos)')}<div class="chips" id="cpay"></div></div>
  <button type="button" class="chip" id="cstre" style="margin-top:8px">✏️ ${L3('Créer ma structure (tout personnaliser)','Create my structure (customize everything)','Crear mi estructura (personalizarlo todo)')}</button></div>`}
  ${!cash&&R.rb!==0?`<div class="f money"><span>🔁 ${L3('Prix d\'une recave','Rebuy price','Precio de la recompra')}${R.ao?L3(' (et de l\'add-on)',' (and add-on)',' (y del add-on)'):''}</span><div class="chips" id="crbp"></div><label class="mny">${L3(`Autre montant`,`Other amount`,`Otro importe`)} <input type="text" id="crbpi" inputmode="decimal" placeholder="${L3(`ex. 5`,`e.g. 5`,`ej. 5`)}" value="${R.rbp!=null&&![R.price,5,10,20].includes(R.rbp)?String(R.rbp).replace('.',','):''}"> €</label></div>`:''}
  <div class="mnysum">${cash?`Une cave = <b>${clMoney(R.price)}</b> = ${fmt(me.bl[1]*(S.cave||100))} jetons. Chaque recave coûte aussi ${clMoney(R.price)}.`:`Entrée <b>${clMoney(R.price)}</b> = ${fmt(S.stack)} jetons${R.rb!==0?` · recave <b>${clMoney(clRbp(R))}</b> = ${fmt(S.stack)} jetons`:''}. À la fin, l'appli calcule exactement qui doit combien à qui.`}</div>
  ${cash?`<p class="note">Cash game : blindes ${me.bl[0]}/${me.bl[1]}, cave de ${fmt(me.bl[1]*(S.cave||100))} jetons. Un joueur à court de jetons se recave automatiquement ; chaque recave est comptée.</p>`:`<div class="f">Recaves (quand on n'a plus de jetons)<div class="chips" id="crb"></div></div>${R.rb!==0?`<div class="f">Recaves possibles pendant<div class="chips" id="crbl"></div></div><div class="f">Add-on à la fin des recaves<div class="chips" id="cao"></div></div>`:''}`}
  <p class="note">${L3(`Vous distribuez les cartes : votre appareil mélange et chiffre les cartes de chaque joueur, eux seuls voient les leurs à l'écran. À la fin, le bilan montre qui est en positif et qui est en négatif.`,`You deal the cards: your device shuffles and encrypts each player's cards, and only they see their own on screen. At the end, the summary shows who is up and who is down.`,`Tú repartes las cartas: tu dispositivo baraja y cifra las cartas de cada jugador, y solo él ve las suyas en pantalla. Al final, el balance muestra quién gana y quién pierde.`)}</p>
  <p class="note">${L3(`<b>Important :</b> gardez cette page ouverte et l'écran allumé. Si vous passez dans une autre appli (pour envoyer le lien), revenez ensuite ici : vos amis ne peuvent entrer que quand vous êtes sur la page.`,`<b>Important:</b> keep this page open and the screen on. If you switch to another app (to send the link), come back here afterwards: your friends can only join while you are on the page.`,`<b>Importante:</b> mantén esta página abierta y la pantalla encendida. Si pasas a otra app (para enviar el enlace), vuelve aquí después: tus amigos solo pueden entrar mientras estés en la página.`)}</p>
  ${H.length<2?`<p class="note">${tot>=2?(C.open?'Vous pouvez lancer tout de suite : les joueurs qui arrivent s\'assoient à la main suivante.':'Lancez dès que vos amis sont là, ou ajoutez des robots pour jouer en attendant.'):'En attente d\'au moins un ami, ou ajoutez un robot.'}</p>`:''}<button class="big b-gold" id="cstart" ${tot>=2?'':'disabled'}>${tot<2?'En attente d\'un 2ᵉ joueur…':'Lancer la partie ('+tot+' joueurs)'}</button>`;
  [...w.querySelectorAll('.cpp b')].forEach((b,k)=>{if(H[k])b.textContent=H[k].nick;});
  [...w.querySelectorAll('.cpp')].forEach((el,k)=>{const h=H[k];if(!h||h.me)return;const x=document.createElement('button');x.type='button';x.className='cpx';x.textContent='×';x.title='Retirer '+h.nick;x.setAttribute('aria-label','Retirer '+h.nick);x.onclick=()=>{if(!confirm('Retirer '+h.nick+' de la table ?'))return;C.ban.add(h.cid);clubPres();clubWaitUI();};el.appendChild(x);});
  {const el=$('copen');for(const[v,l]of[[false,'🔒 Privée'],[true,'🌍 Ouverte']]){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=l;b.setAttribute('aria-pressed',String(C.open===v));b.onclick=()=>{C.open=v;me.clubOpen=v;if(v)C.bots=0;saveMe();clubWaitUI();clubPres();try{ctabUI();}catch(e){}};el.appendChild(b);}}lobbySoon();
  const bc=$('cbots');if(bc)for(let k=0;k<=S.seats-1;k++){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=k;b.setAttribute('aria-pressed',String(C.bots===k));b.disabled=H.length+k>S.seats;b.onclick=()=>{C.bots=k;clubWaitUI();clubPres();};bc.appendChild(b);}
  const ch=(id,items,get,set)=>{const el=$(id);if(!el)return;for(const[v,l]of items){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=l;b.setAttribute('aria-pressed',String(get()===v));b.onclick=()=>{set(v);saveMe();clubWaitUI();clubPres();ctabUI();};el.appendChild(b);}};
  const setR=(k,v)=>{me.clubR=Object.assign(clRules(),{[k]:v});};
  ch('cbank',[[false,L3('Sans bankroll','No bankroll','Sin bankroll')],[true,L3('💶 Avec la bankroll','💶 With the bankroll','💶 Con el bankroll')]],()=>!!me.clubBank,v=>{me.clubBank=v;lobbySoon();});
  ch('cmode',[['t','Tournoi'],['c','Cash game']],()=>me.mode==='c'?'c':'t',v=>me.mode=v);
  ch('ctm',[[15,'15 s'],[30,'30 s'],[60,'60 s']],()=>R.tm||30,v=>setR('tm',v));
  ch('cprice',[[5,'5 €'],[10,'10 €'],[20,'20 €'],[50,'50 €']],()=>R.price,v=>setR('price',v));
  ch('crbp',[[null,'Même prix'],[5,'5 €'],[10,'10 €'],[20,'20 €']],()=>R.rbp==null||R.rbp===R.price?null:R.rbp,v=>setR('rbp',v));
  const setS=(k,v)=>{me.clubS=Object.assign({},CLS0,me.clubS||{},{[k]:v});};
  ch('cseats',[2,3,4,5,6,7,8,9,10].map(n=>[n,n===2?L3('2 (tête-à-tête)','2 (heads-up)','2 (cara a cara)'):String(n)]),()=>S.seats,v=>{setS('seats',v);C.bots=Math.max(0,Math.min(C.bots,v-H.length));});
  ch('cseatm',[['choice',L3('🪑 Au choix','🪑 Free choice','🪑 A elección')],['draw',L3('🎲 Tirage au sort','🎲 Random draw','🎲 Sorteo')]],()=>S.seatMode,v=>setS('seatMode',v));
  ch('cstr',[...Object.keys(CLS).map(k=>[k,L3(...CLS[k].n)]),...(S.pid==='custom'?[['custom','✏️ '+L3('Sur mesure','Custom','Personalizada')]]:[])],()=>S.pid,v=>{setS('pid',v);if(CLS[v]&&CLS[v].rules)me.clubR=Object.assign(clRules(),CLS[v].rules);});
  ch('cbl',[[[1,2],'1 / 2'],[[5,10],'5 / 10'],[[25,50],'25 / 50'],[[50,100],'50 / 100'],[[100,200],'100 / 200']].map(x=>[x[0].join('/'),x[1]]),()=>me.bl.join('/'),v=>{me.bl=v.split('/').map(Number);});
  ch('ccave',[[50,'50 BB'],[100,'100 BB'],[200,'200 BB']].map(x=>[x[0],x[1]+' = '+fmt(me.bl[1]*x[0])]),()=>S.cave||100,v=>setS('cave',v));
  {const b1=$('cbl1'),b2=$('cbl2');if(b1&&b2){const go=()=>{const a=Math.round(+b1.value),b=Math.round(+b2.value);if(a>0&&b>=a&&b<=200000){me.bl=[a,b];saveMe();clubWaitUI();}};b1.onchange=go;b2.onchange=go;}}
  ch('cpay',[['auto',L3('Automatique','Automatic','Automático')],['1',L3('Le gagnant prend tout','Winner takes all','El ganador se lo lleva todo')],['2','65 / 35 %'],['3','50 / 30 / 20 %']],()=>S.pay||'auto',v=>setS('pay',v));
  if($('cstre'))$('cstre').onclick=()=>clStrEdit();
  {const num=(id,k)=>{const i=$(id);if(!i)return;i.onchange=()=>{const v=Math.round(parseFloat(String(i.value).replace(',','.'))*100)/100;if(v>0&&v<100000){setR(k,v);saveMe();clubWaitUI();}};};num('cpricei','price');num('crbpi','rbp');}
  ch('crb',[[0,'Non'],[1,'1'],[2,'2'],[3,'3'],[-1,'Illimitées']],()=>R.rb,v=>setR('rb',v));
  ch('crbl',[[2,'2 niveaux'],[4,'4 niveaux'],[6,'6 niveaux']],()=>R.rbLv,v=>setR('rbLv',v));
  ch('cao',[[true,'Oui'],[false,'Non']],()=>R.ao,v=>setR('ao',v));
  $('ccopy').onclick=()=>{try{navigator.clipboard.writeText(url).then(()=>{$('ccopy').textContent='Copié !';},()=>$('clink').select());}catch(e){$('clink').select();}};
  $('cstart').onclick=()=>clubNewGame();w.insertAdjacentHTML('afterbegin','<button type="button" class="big b-gold" id="cseat" style="margin-bottom:10px">🪑 Voir ma table</button>');$('cseat').onclick=()=>{C.tabOn=true;ctabUI();};ctabUI();}
 else{if(C.watch){clubWatchNote(C.watch);return;}const late=Date.now()-(C.t0||0)>8000;const st=C.err==='not_permitted'?'<b>Accès en lecture seule.</b> Votre compte peut voir cette page mais pas jouer en ligne. Le créateur doit vous inviter par e-mail avec le droit « Éditeur » (menu Partager), puis rouvrez le lien.':C.err?'<b>Impossible de se connecter à la table.</b> Vérifiez que vous êtes connecté à Claude, puis rouvrez le lien.':C.hostHere?'✅ Connecté à la table. En attente du lancement de la partie par son créateur…':late?'<b>Le créateur de la table n\'est pas sur la page.</b> Il doit garder la page du poker ouverte, écran allumé, sur l\'écran « Envoyez le lien à vos amis ». Dès qu\'il revient, vous êtes connecté automatiquement.':'Connexion à la table…';
  C.stTxt=st;setTimeout(ctabUI,0);
  w.innerHTML=`<p class="note">${st}</p><div class="cpl">${clHuman().length?'':''}</div><p class="note">Le créateur de la table distribue les cartes depuis son appareil ; vos cartes vous arrivent chiffrées.</p>`;}}

// ---- la table d'attente : on est assis tout de suite, les amis apparaissent à leur place ----
const ctEsc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function ctUrl(){const C=CL;return(BASE.startsWith('http')?BASE:location.href.split('#')[0])+'#c-'+C.code;}
function ctHostPr(){const C=CL;const hp=C&&C.peers.find(p=>p.presence&&p.presence.host);return hp?hp.presence:null;}
function ctSeatsN(){const C=CL;if(!C)return 6;if(C.host)return clStr().seats;const h=ctHostPr();return h&&+h.smax>=2&&+h.smax<=10?+h.smax:10;}
function ctPlayers(){const C=CL;if(!C)return[];const SN=ctSeatsN(),H=clHuman().map(h=>({nick:h.nick,av:h.av,me:!!h.me,seat:h.seat}));
 if(C.host){for(let k=0;k<C.bots&&H.length<SN;k++)H.push({nick:'Robot',bot:1});return H;}
 const hp=ctHostPr();if(hp){H.splice(0,0,{nick:String(hp.nick||'Hôte').slice(0,16),av:avOk(hp.av)?hp.av:'a0',host:1,seat:Number.isInteger(hp.seat)?hp.seat:undefined});for(let k=0;k<Math.min(9,+hp.bots||0)&&H.length<SN;k++)H.push({nick:'Robot',bot:1});}return H;}
function ctStarted(){return!!(MT&&MT.club)||$('game').classList.contains('on');}
function ctabUI(){const C=CL;let el=$('ctab');const bar=$('mytbl');
 if(!C||ctStarted()||C.watch){if(el)el.classList.remove('on');if(bar)bar.hidden=true;return;}
 // table entre amis avec bankroll : un invité qui ne peut pas payer l'entrée ne s'assoit pas (sinon la cagnotte compterait un argent qui n'existe pas)
 if(!C.host&&!C.pre&&!C.bkNo){const hp=(C.peers||[]).find(p=>p.presence&&p.presence.host),pr=hp?+hp.presence.bk||0:0;let bal=0;try{bal=bkLoad().bal;}catch(e){}
  if(pr>0&&bal<Math.round(pr*100)){C.bkNo=1;setTimeout(()=>{alert(L3(`Cette table se joue avec la bankroll : l'entrée coûte ${eurF(Math.round(pr*100))} et votre bankroll n'a que ${eurF(bal)}. Récupérez vos euros fictifs gratuits du jour ou demandez à l'hôte une table sans bankroll.`,`This table is played with the bankroll: the entry costs ${eurF(Math.round(pr*100))} and your bankroll only has ${eurF(bal)}. Claim your free play money of the day or ask the host for a table without bankroll.`,`Esta mesa se juega con la bankroll: la entrada cuesta ${eurF(Math.round(pr*100))} y tu bankroll solo tiene ${eurF(bal)}. Cobra tus euros ficticios gratis del día o pide al anfitrión una mesa sin bankroll.`));try{clubLeave();}catch(e){}try{showView(null);}catch(e){}},50);return;}}
 const P=ctPlayers(),n=P.length,hum=P.filter(p=>!p.bot).length,hostNm=C.host?'':ctEsc((P.find(p=>p.host)||{}).nick||'');
 const okConn=C.host||P.some(p=>p.host);
 const stat=C.host?(n>=2?`${n} joueurs à la table · prêt à lancer`:'En attente de joueurs…'):(C.err||!okConn?(C.stTxt||'Connexion à la table…'):`En attente que ${hostNm||'le créateur'} lance la partie`);
 // bandeau « Ma table » partout dans l'appli
 if(!bar){const b=document.createElement('div');b.id='mytbl';b.setAttribute('role','status');document.body.appendChild(b);}
 const B=$('mytbl');B.hidden=!!C.tabOn;B.innerHTML=`<span class="mtd ${okConn?'ok':''}"></span><span class="mtx"><b>${C.host?'Votre table':'Table'} ${C.code}</b><small>${stat.replace(/<[^>]+>/g,'')}</small></span><button type="button" class="chip rsm" id="mt-go">Voir la table</button>`;
 $('mt-go').onclick=()=>{C.tabOn=true;ctabUI();};
 if(!C.tabOn){if(el)el.classList.remove('on');return;}
 if(!el){el=document.createElement('div');el.id='ctab';el.setAttribute('role','dialog');el.setAttribute('aria-label','Votre table');document.body.appendChild(el);}
 const S=ctSeatsN(),hpr=C.host?null:ctHostPr(),choose=(C.host?clStr().seatMode:(hpr&&hpr.smode)||'choice')!=='draw',pos=k=>{const a=Math.PI/2+2*Math.PI*k/S;return[50+44*Math.cos(a),50+(S<=3?36:43)*Math.sin(a)];};
 const map=clSeatMap(P,S);const seats=[];for(let k=0;k<S;k++){const p=map[k],[x,y]=pos(k);seats.push(p?`<div class="cts${p.me?' me':''}" style="left:${x}%;top:${y}%"><span class="cav">${p.bot?'🤖':FACES.svg(p.av)}</span><b>${ctEsc(p.nick)}</b>${p.me?'<small>vous</small>':p.host?'<small>hôte</small>':''}</div>`:`<button type="button" class="cts free" data-k="${k}" style="left:${x}%;top:${y}%"><span class="cav">${choose?'🪑':'+'}</span><small>${choose?L3('S\'asseoir ici','Sit here','Sentarse aquí'):'Inviter'}</small></button>`);}
 el.innerHTML=`<div class="ctw"><div class="cth"><div><small>${C.open?'🌍 Table ouverte à tous':'🔒 Table privée'} · code <b>${C.code}</b></small><h2>${C.host?'Votre table':'Table de '+(hostNm||'votre ami')}</h2></div><button class="x" id="ct-x" aria-label="Réduire">✕</button></div>
 <div class="ctf">${seats.join('')}<div class="ctc"><b>${stat}</b><small>${C.host?(n>=2?''+(clCashM()?'Lancez quand vous voulez : ceux qui arrivent après s\'assoient à la main suivante.':'Lancez quand tout le monde est là.')+'':'Invitez vos amis, ou ajoutez un robot pour jouer en attendant.'):'Vos cartes arriveront chiffrées : vous seul les verrez.'}</small></div></div>
 <div class="ctb">${C.host?`<button type="button" class="big b-gold" id="ct-go" ${n>=2?'':'disabled'}>${n>=2?'▶ Lancer la partie ('+n+' joueurs)':'En attente d\'un 2ᵉ joueur…'}</button>
  <div class="ctr"><button type="button" class="chip" id="ct-inv">📤 Inviter</button><button type="button" class="chip" id="ct-bot" ${n>=S?'disabled':''}>🤖 + Robot</button>${C.bots?'<button type="button" class="chip" id="ct-botm">🤖 − Robot</button>':''}<button type="button" class="chip" id="ct-set">⚙ Réglages</button></div>`
  :`<div class="ctr"><button type="button" class="chip" id="ct-inv">📤 Inviter un ami</button></div>`}
  <button type="button" class="linkbtn" id="ct-q">${C.host?'Fermer la table':'Quitter la table'}</button>
  <p class="note ctn">${C.host?'Gardez l\'appli ouverte : c\'est votre téléphone qui distribue les cartes. Vous pouvez aller ailleurs dans l\'appli, le bandeau « Votre table » vous ramène ici.':'Vous pouvez aller ailleurs dans l\'appli : le bandeau en bas vous ramène à la table.'}</p></div>`;
 el.classList.add('on');
 $('ct-x').onclick=()=>{C.tabOn=false;ctabUI();};
 const inv=()=>shareOpen(ctUrl(),`Viens jouer au poker avec moi sur 3Bet-poker 🃏 Ma table t'attend (code ${C.code}) :`);
 $('ct-inv').onclick=inv;el.querySelectorAll('.cts.free').forEach(b=>b.onclick=()=>{if(!choose){inv();return;}C.seatW=+b.dataset.k;clubPres();if(C.host)clubWaitUI();ctabUI();});
 $('ct-q').onclick=()=>{if(!confirm(C.host?'Fermer votre table ? Les joueurs assis seront renvoyés.':'Quitter cette table ?'))return;if(C.host)clForget(C.code);else try{localStorage.removeItem('hu-clast');}catch(e){}clubLeave();try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}const w=$('cwait');if(w)w.hidden=true;ctabUI();if(typeof openUI==='function')openUI();};
 if(C.host){$('ct-go').onclick=()=>{C.tabOn=false;clubNewGame();};$('ct-bot').onclick=()=>{if(clHuman().length+C.bots<clStr().seats){C.bots++;clubWaitUI();clubPres();}};if($('ct-botm'))$('ct-botm').onclick=()=>{C.bots=Math.max(0,C.bots-1);clubWaitUI();clubPres();};
  $('ct-set').onclick=()=>{C.tabOn=false;ctabUI();showView('ch-amis');setTimeout(()=>{const w=$('cwait');if(w)w.scrollIntoView({block:'start',behavior:'smooth'});},200);};}}
// ---- partie (côté créateur) ----
function clubNewGame(){const C=CL;if(!C||!C.host)return;setTimeout(()=>{try{ctabUI();}catch(e){}},50);needNick();const H=clHuman(),N=Math.min(clStr().seats,H.length+clBots());if(N<2)return;
 const SC=clStr(),cash=clCashM(),bl=cash?clBl():[SC.lvs[0][0],SC.lvs[0][1]],st=cash?bl[1]*(SC.cave||100):SC.stack;
 const ids=FACES.ids.filter(x=>!H.some(h=>h.av===x));const sks=C.pre&&C.pre.bots?clMixSk(N-H.length,C.pre.lv):mSkills(N-H.length);
 const seats=H.map(h=>({name:h.nick,av:h.av,bot:false,rem:h.me?null:h.cid,pk:h.pk,spk:h.spk,stack:st,buy:1,out:false}));
 for(let i=H.length;i<N;i++){const av=ids[(i-H.length)%ids.length]||'a0';seats.push({name:FACES.name(av)+(i-H.length>=ids.length?' 2':''),av,bot:true,sk:sks[i-H.length],stack:st,buy:1,out:false});}
 let order;if(SC.seatMode==='draw')order=[0].concat(exShuffle(seats.slice(1).map((x,k)=>k+1)));
 else{// chacun à la place choisie ; on garde l'ordre autour de la table, en commençant par l'hôte (siège 0 de son côté)
  const P=seats.map((x,k)=>({k,bot:x.bot,seat:k<H.length?H[k].seat:undefined}));const m=clSeatMap(P,SC.seats).filter(Boolean).map(p=>p.k);const i0=m.indexOf(0);order=m.slice(i0).concat(m.slice(0,i0));}
 const S=order.map(k=>seats[k]);
 C.started=true;clubPres();Object.assign(sess,{dec:0,good:0,hands:0,list:[]});
 const gid0=Date.now().toString(36),R0=clRules();MT={gid:gid0,fk:'club',f:{n:N,name:'Entre amis',paid:cash?[100]:clPaid(SC,N)},N,cash,seats:S,btn:rint(N),h:0,start:st,bl,hist:[],over:null,s:null,club:{host:true},rules:clRules(),speed:SC.speed,lvM:SC.lvM,lvs:SC.lvs,anteT:SC.anteT,t0:Date.now(),cave:SC.cave||100,maxS:SC.seats,pay:SC.pay||'auto',aoDone:false,pre:C.pre?{id:C.pre.id,buy:C.pre.buy||0,n:N,cash:C.pre.cash?1:0,bots:C.pre.bots?1:0,lv:C.pre.lv}:me.clubBank&&R0.price>0?{id:'k'+gid0,club:1,price:R0.price,n:N,cash:cash?1:0}:undefined,eur:!!(C.pre&&C.pre.cash),ban:[...C.ban],gone:[]};
 mResKey='';$('cwait').hidden=true;$('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=true;$('o-voxl').hidden=true;$('chat').hidden=false;$('emos').hidden=true;syncOpts();applyLook();mNewHand();}
// instantané envoyé à tous : sans le paquet, cartes cachées chiffrées pour chaque joueur
let clPushT=null;
function clubPush(){if(clPushT)return;clPushT=setTimeout(async()=>{clPushT=null;const C=CL,T=MT;if(!C||!C.host||!T||!T.club)return;const s=T.s;
 // chaque siège humain a un jeton secret ; seule son empreinte est publique (elle permet à un hôte de secours de vérifier un retour)
 for(const x of T.seats){if(x.bot||x.kick)continue;if(x.rem===null&&C.keys){x.pk=C.keys.pk;x.spk=C.keys.spk;}if(!x.sec&&!x.sh)x.sec=clRand();if(x.sec&&(!x.sh||x.shOf!==x.sec)){x.sh=await clSha(x.sec);x.shOf=x.sec;}
  if(x.rem===null&&x.sec){try{localStorage.setItem('hu-hsec-'+C.code,JSON.stringify({sec:x.sec,cid:clCid,t:Date.now()}));}catch(e){}}}
 if(CL!==C||MT!==T)return;
 for(const x of T.seats){if(!x||x.bot)continue;if(x.rem===null)x.lv=myLvl()||undefined;else{const pp=C.peers.find(q=>q.presence&&q.presence.cid===x.rem);if(pp){const v=+pp.presence.lv;x.lv=v>0&&v<=300?v|0:undefined;}}}
 const shown=s&&s.res&&s.res.sd?new Set(s.res.shown):new Set();if(s&&s.vsh)for(const j of s.vsh)if(s.hole[j])shown.add(j);if(s&&s.runout)s.dealt.forEach(j=>{if(!s.folded[j]&&s.hole[j])shown.add(j);});
 const cp=JSON.parse(JSON.stringify(T,(k,v)=>v instanceof Set?{__set:[...v]}:(k==='deck'||k==='sec'||k==='shOf')?undefined:v));
 const enc={};if(s){cp.s.hole=s.hole.map((h,j)=>h&&shown.has(j)?h:null);
  await Promise.all(T.seats.map(async(x,j)=>{if(x.rem&&x.pk&&!x.kick){try{enc[x.rem]=await clEnc(x.pk,{h:s.hole[j]&&!shown.has(j)?s.hole[j]:null,k:s.h,sec:x.sec||undefined});}catch(e){}}}));}
 C.snapV++;clSave();const body=JSON.stringify({v:C.snapV,g:T.gid,ep:T.ep||0,T:cp,cids:T.seats.map(x=>x.kick?null:x.rem===null&&!x.bot?clCid:x.rem||null)});
 // instantané signé par la clé de l'hôte : personne ne peut se faire passer pour lui
 let sig='';try{sig=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},C.keys.sk,new TextEncoder().encode(body)));}catch(e){}if(CL!==C)return;
 C.last={p:body,s:sig,enc};C.r.emit('s',C.last).catch(e=>{if(e&&e.code==='not_permitted')netProblem();});lobbySoon();},40);}
// chaque action arrive chiffrée avec la clé du joueur : personne ne peut jouer à la place d'un autre
async function clubAct(m){const T=MT;if(!T||!T.club||!m||!m.cid||!m.e)return;const x=T.seats.find(q=>q.rem===m.cid&&!q.kick);if(!x)return;
 let d=null;if(x.pk){if(m.e.plain)return;try{d=await clDec(x.pk,m.e);}catch(e){d=null;}}else d=m.e.plain;if(!d||MT!==T||x.rem!==m.cid)return;d.cid=m.cid;
 if(d.t==='of'){const i=T.seats.indexOf(x);if(i>=0&&x.offer&&d.h===(T.s?T.s.h:0))clOfferAns(i,!!d.yes);return;}if(d.t==='rb'){if(T.cash&&T.pre&&x.sit0){x.rbReq=true;clubPush();if(!T.s||T.s.phase!=='bet')setTimeout(()=>{if(MT===T)mNewHand();},300);}return;}if(d.t==='tu'){if(T.cash&&!x.out&&T.s&&d.h===T.s.h){x.top=true;clubPush();}return;}if(d.t==='sh'){const i=T.seats.indexOf(x);if(i>=0&&T.s&&T.s.h===d.h&&T.s.phase==='done')clShowReq(T,T.s,i);return;}const s=T.s;if(!s||s.phase!=='bet')return;const i=T.seats.indexOf(x);
 if(i<0||s.toAct!==i||s.h!==d.h||s.n!==d.n)return;T.seats[i].away=false;mAct(i,['f','k','c','r'].includes(d.a)?d.a:'k',+d.to||0);}
// écran allumé pendant une partie en ligne : si le téléphone de l'hôte se met en veille, toute la table attend
let clLock=null;async function clWake(on){try{if(on&&!clLock&&navigator.wakeLock&&!document.hidden){clLock=await navigator.wakeLock.request('screen');clLock.addEventListener('release',()=>{clLock=null;});}else if(!on&&clLock){const l=clLock;clLock=null;await l.release();}}catch(e){clLock=null;}}
let clHid=0;document.addEventListener('visibilitychange',()=>{const C=CL;if(document.hidden){clHid=Date.now();return;}if(!C||!C.r)return;
 if(C.host&&MT&&MT.club&&!MT.over&&clHid&&Date.now()-clHid>5000)pttToast(L3('⚠️ Vous hébergez la table : quand vous quittez l\'appli, les autres joueurs attendent. Gardez-la ouverte pendant la partie.','⚠️ You are hosting the table: when you leave the app, the other players have to wait. Keep it open during the game.','⚠️ Eres el anfitrión: cuando sales de la app, los demás jugadores esperan. Mantenla abierta durante la partida.'),6000);
 // retour dans l'appli : on renvoie tout de suite l'état de la table (hôte) ou son action en attente (invité)
 const go=()=>{if(CL!==C)return;if(C.host&&C.last)C.r.emit('s',C.last).catch(()=>{});if(C.pend)clubSendPend();};setTimeout(go,300);setTimeout(go,1500);});
// ---- côté invité : appliquer l'instantané en se plaçant au siège du bas ----
// qui croire comme hôte ? Celui qu'on suit déjà (même clé), ou, s'il a disparu, un joueur assis à la table (clé connue) avec une époque plus récente
function clTrustSave(C){try{sessionStorage.setItem('hu-trust-'+C.code,JSON.stringify(C.trust));}catch(e){}}
async function clubSnap(m,peer){const C=CL;if(!m||typeof m.p!=='string'||typeof m.s!=='string'||m.p.length>900000)return;let d;try{d=JSON.parse(m.p);}catch(e){return;}if(!d||!d.T||!Array.isArray(d.T.seats)||!Array.isArray(d.cids))return;
 const hj=d.T.seats.findIndex(x=>x&&x.rem===null&&!x.bot),hs=hj>=0?d.T.seats[hj].spk:null;if(!hs||!hs.x)return;
 let ok=false;try{ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await clMpVerKey(hs),ub64(m.s),new TextEncoder().encode(m.p));}catch(e){}if(!ok||CL!==C)return;
 const ep=d.ep||0,tr=C.trust;
 const hsh=d.T.seats[hj].sh||'';
 if(tr){if(hs.x===tr.h){if(ep<tr.ep)return;}
  else if(ep===tr.ep&&tr.hsh&&hsh===tr.hsh&&!C.hostHere){/* même hôte revenu avec une nouvelle clé (appareil sans stockage) */}
  else if(ep<=tr.ep||!tr.s.includes(hs.x)||(C.hostHere&&Date.now()-(C.trustSeen||0)<12000))return;}
 if(ep===(C.sep||0)&&d.v<=C.snapV&&d.g===C.g&&tr&&hs.x===tr.h)return;
 if(ep>(C.sep||0))C.snapV=0;C.sep=ep;C.trust={h:hs.x,hsh,ep,s:d.T.seats.filter(x=>x&&!x.bot&&!x.kick&&x.spk).map(x=>x.spk.x)};clTrustSave(C);C.trustSeen=Date.now();
 C.hostPeer=peer;C.hostPk=d.T.seats[hj].pk;C.hostHere=true;d.enc=m.enc||{};
 C.lastD=d;C.goneAt=0;if(MPX)setTimeout(clMpTick,0);if(C.rc&&C.hostPk&&C.rcK!==C.hostPk.x){C.rc=null;clRejoin();}
 const k=d.cids.indexOf(clCid);if(k>=0){try{localStorage.setItem('hu-clast',JSON.stringify({code:C.code,t:Date.now()}));}catch(e){}}if(k<0){C.g=d.g;C.snapV=d.v;if((Array.isArray(d.T.ban)&&d.T.ban.includes(clCid))||(MT&&MT.club&&!MT.club.host)){let o=null;try{o=JSON.parse(localStorage.getItem('hu-sec-'+C.code)||'null');}catch(e){}clubKicked(!(Array.isArray(d.T.ban)&&d.T.ban.includes(clCid)));return;}clubWatchNote(d.T);return;}
 let mine=null;try{const ee=d.enc[clCid];mine=ee&&ee.plain?null:await clDec(C.hostPk,ee);}catch(e){mine=null;}if(mine&&mine.sec){try{localStorage.setItem('hu-sec-'+C.code,JSON.stringify({sec:mine.sec,cid:clCid,t:Date.now()}));}catch(e){}if(C.rj){C.rj=false;C.rc=null;clubPres();}}else if(d.enc[clCid]&&!C.rj){C.rj=true;C.rc=null;clRejoin();}if(CL!==C||(d.v<=C.snapV&&d.g===C.g))return;
 if(d.g!==C.g){C.g=d.g;C.showOver=false;Object.assign(sess,{dec:0,good:0,hands:0,list:[]});}C.snapV=d.v;
 const T=JSON.parse(JSON.stringify(d.T),(kk,v)=>v&&v.__set?new Set(v.__set):v);if(T.s&&mine&&mine.k===T.s.h&&mine.h)T.s.hole[k]=mine.h;
 const R=clRot(T,k);R.view=true;if(R.s&&MPX&&MPX.g===d.g&&MPX.h===R.s.h&&MPX.hole&&!R.s.hole[0])R.s.hole[0]=MPX.hole;clMpCheck(R,d);R.club={host:false};R.showOver=C.showOver;
 if(R.s&&R.s.phase==='done'&&MT&&MT.s&&MT.s.h===R.s.h&&MT.s.phase!=='done'){R.s.rid=null;}
 if(MT&&MT.s&&R.s&&MT.s.h===R.s.h&&MT.s.rid)R.s.rid=MT.s.rid;
 const was=!!MT;MT=R;
 if(R.s&&R.s.phase==='done'&&!R.s.rid&&!R.seats[0].bot){try{const r=recHand(R,R.s,sess.list);if(r)R.s.rid=r.id;}catch(e){}}
 if(C.pend&&(!R.s||R.s.h!==C.pend.h||R.s.n!==C.pend.n))C.pend=null;if(C.pendOf&&!R.seats[0].offer)C.pendOf=null;
 if(!was||!$('game').classList.contains('on')){$('cwait').hidden=true;$('lobby').style.display='none';$('game').classList.add('on','multi');$('o-coachl').hidden=true;$('o-voxl').hidden=true;$('chat').hidden=false;$('emos').hidden=true;syncOpts();applyLook();}
 mRender();}
function clubWatchNote(){const w=$('cwait');if(w&&!MT){w.hidden=false;w.innerHTML='<p class="note">Une partie est déjà en cours à cette table : vous pourrez jouer à la prochaine partie lancée par son créateur.</p>';}}
function clRot(T,k){const N=T.N,m=j=>j==null||j<0?j:(j-k+N)%N,ra=a=>a.map((x,j)=>a[(j+k)%N]);
 T.seats=ra(T.seats);T.btn=m(T.btn);const s=T.s;
 if(s){for(const f of['bet','contrib','folded','allin','hole','startStack'])if(s[f])s[f]=ra(s[f]);
  s.btn=m(s.btn);s.sbS=m(s.sbS);s.bbS=m(s.bbS);s.toAct=m(s.toAct);s.dealt=s.dealt.map(m);s.need=new Set([...(s.need||[])].map(m));
  const pos={};for(const j in s.pos)pos[m(+j)]=s.pos[j];s.pos=pos;s.log=s.log.map(e=>Object.assign({},e,{p:m(e.p)}));if(s.elim)s.elim=s.elim.map(m);if(s.vsh)s.vsh=s.vsh.map(m);
  if(s.res){const r=s.res;r.pots=r.pots.map(p=>Object.assign({},p,{el:p.el.map(m),win:p.win.map(m)}));if(r.sc){const sc={};for(const j in r.sc)sc[m(+j)]=r.sc[j];r.sc=sc;}if(r.shown)r.shown=r.shown.map(m);if(r.w!=null)r.w=m(r.w);}}
 if(T.over)T.over=Object.assign({},T.over,{place:T.over.ended?0:T.seats[0].place||1,win:!T.over.ended&&!T.seats[0].out,lost:!!T.seats[0].out});return T;}
function clubSendAct(a,to){const s=MT.s;if(MPX&&MPX.h===s.h){MPX.acted.add(s.street);const x=MT.seats[0],tc=Math.max(0,s.cur-s.bet[0]);if((a==='c'&&tc>=x.stack)||(a==='r'&&(to||0)>=x.stack+s.bet[0]))MPX.allin=true;}CL.pend={cid:clCid,h:s.h,n:s.n,a,to:to||0};clubSendPend();setTimeout(clubSendPend,450);}
async function clSendA(o){const C=CL;if(!C||!o||!C.hostPk)return;if(o.ek!==C.hostPk.x){const e=await clEnc(C.hostPk,{h:o.h,n:o.n,a:o.a,to:o.to,t:o.t,yes:o.yes},true);if(CL!==C)return;o.e=e;o.ek=C.hostPk.x;}
 C.r.emit('a',{cid:clCid,e:o.e}).catch(e=>{if(e&&e.code==='not_permitted')netProblem();});}
function clubSendPend(){const C=CL;if(C&&C.pend)clSendA(C.pend);}
// ---- discussion ----
function clubChat(text){const C=CL;if(!C)return;const d={cid:clCid,nick:me.nick||'Joueur',x:text};C.r.emit('c',d).catch(()=>{});clubChatIn(d,true);}
function clubChatIn(d,mine){if(d&&d.e!=null){if(!mine)memoIn(d);return;}const x=String(d.x||'').replace(/\s+/g,' ').trim().slice(0,200);if(!x)return;const log=$('chatlog'),el=document.createElement('div');el.className='cm'+(mine?' me':'');const b=document.createElement('b');b.textContent=String(d.nick||'Joueur').slice(0,16)+' : ';el.append(b,document.createTextNode(x));log.append(el);while(log.children.length>80)log.firstChild.remove();log.scrollTop=log.scrollHeight;
 if(!mine&&ttsApi&&$('ttsOn')&&$('ttsOn').checked)ttsApi.speak(String(d.nick||'')+' : '+x).catch(()=>{});}
async function clubHost(){needNick();const code=String(10000+Math.floor(Math.random()*90000));try{sessionStorage.setItem('hu-chost-'+code,'1');localStorage.setItem('hu-chost-'+code,'1');}catch(e){}location.hash='c-'+code;await clubEnter(code,true);}
// ================= recaves, add-on et comptes (argent fictif) =================
const CLR0={price:10,rbp:null,rb:2,rbLv:4,ao:true,tm:30};
const clRbp=R=>R&&R.rbp!=null&&R.rbp>0?R.rbp:(R?R.price:10);
const clRules=()=>Object.assign({},CLR0,CL&&CL.pre?salR(CL.pre):me.clubR||{});
const clBots=()=>CL&&CL.pre&&CL.pre.bots?Math.max(0,CL.pre.n-clHuman().length):CL&&(CL.open||CL.pre)?0:(CL?CL.bots||0:0);
const clCashM=()=>CL&&CL.pre?!!CL.pre.cash:me.mode==='c',clBl=()=>CL&&CL.pre&&CL.pre.cash?CL.pre.bl:me.bl;
// ================= structure de la partie entre amis : prête ou sur mesure =================
// structures conseillées par un joueur de tournoi (niveaux : petite blinde / grosse blinde / ante ; BBA = ante payée par la grosse blinde)
const CLS_L=(s,a)=>s.split(',').map((x,k)=>{const[sb,bb]=x.trim().split('/').map(Number);return[sb,bb,a&&k>=a-1?bb:0];});
const CLS={
 quick:{n:['Rapide (en mains)','Quick (by hands)','Rápida (por manos)'],d:['1 500 jetons, les blindes montent toutes les 10 mains : idéal avec des robots.','1,500 chips, blinds go up every 10 hands: ideal with bots.','1.500 fichas, las ciegas suben cada 10 manos: ideal con bots.'],stack:1500,lvM:0,speed:10,anteT:'classic',lvs:null},
 hyper:{n:['Hyper-turbo','Hyper-turbo','Hiper-turbo'],d:['500 jetons, niveaux de 3 min, sans ante : 15 à 25 minutes.','500 chips, 3-min levels, no ante: 15 to 25 minutes.','500 fichas, niveles de 3 min, sin ante: 15 a 25 minutos.'],stack:500,lvM:3,speed:5,anteT:'none',lvs:CLS_L('10/20,15/30,20/40,30/60,40/80,50/100,75/150,100/200,150/300,200/400,300/600,500/1000')},
 turbo:{n:['Turbo','Turbo','Turbo'],d:['1 500 jetons, niveaux de 6 min, ante BB dès le niveau 5 : environ 1 h.','1,500 chips, 6-min levels, BB ante from level 5: about 1 h.','1.500 fichas, niveles de 6 min, ante BB desde el nivel 5: 1 h aprox.'],stack:1500,lvM:6,speed:8,anteT:'bb',lvs:CLS_L('10/20,15/30,25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,600/1200,800/1600',5)},
 standard:{n:['Standard','Standard','Estándar'],d:['3 000 jetons, niveaux de 12 min, ante BB dès le niveau 5 : 2 h environ.','3,000 chips, 12-min levels, BB ante from level 5: about 2 h.','3.000 fichas, niveles de 12 min, ante BB desde el nivel 5: 2 h aprox.'],stack:3000,lvM:12,speed:12,anteT:'bb',lvs:CLS_L('10/20,15/30,25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,500/1000,700/1400',5)},
 deep:{n:['Deep stack','Deep stack','Deep stack'],d:['10 000 jetons, niveaux de 15 min : beaucoup de jeu, 3 h et plus.','10,000 chips, 15-min levels: lots of play, 3 h or more.','10.000 fichas, niveles de 15 min: mucho juego, 3 h o más.'],stack:10000,lvM:15,speed:15,anteT:'bb',lvs:CLS_L('25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,500/1000,700/1400,1000/2000,1500/3000',4)},
 soiree:{n:['Soirée avec recaves','Party with rebuys','Noche con recompras'],d:['5 000 jetons, niveaux de 15 min, 3 recaves pendant 6 niveaux, puis add-on.','5,000 chips, 15-min levels, 3 rebuys during 6 levels, then add-on.','5.000 fichas, niveles de 15 min, 3 recompras durante 6 niveles y add-on.'],stack:5000,lvM:15,speed:12,anteT:'bb',lvs:CLS_L('25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,600/1200,800/1600,1000/2000,1500/3000',7),rules:{rb:3,rbLv:6,ao:true}}};
const CLS0={pid:'quick',seats:6,seatMode:'choice',cave:100,pay:'auto'};
// au-delà du dernier niveau, les blindes continuent de monter (environ ×1,5)
const clNice=v=>{const p=Math.pow(10,Math.floor(Math.log10(v))),m=v/p;return Math.round((m<1.25?1:m<1.75?1.5:m<2.25?2:m<2.75?2.5:m<3.5?3:m<4.5?4:m<5.5?5:m<7?6:8)*p);};
function clLvExt(L,anteT){const o=L.slice();while(o.length<24){const l=o[o.length-1],bb=clNice(l[1]*1.5),sb=bb/2;o.push([sb,bb,anteT==='bb'?bb:anteT==='classic'?Math.max(1,Math.round(bb/8)):0]);}return o;}
function clStr(){const c=Object.assign({},CLS0,CL&&CL.pre?salS(CL.pre):me.clubS||{}),p=CLS[c.pid];
 if(p&&c.pid!=='custom')Object.assign(c,{stack:p.stack,lvM:p.lvM,speed:p.speed,anteT:p.anteT,lvs:p.lvs});
 if(!c.lvs||!c.lvs.length)c.lvs=MLV.map((b,k)=>[b[0],b[1],c.anteT==='none'?0:k>=3?Math.max(1,Math.round(b[1]/10)):0]);
 c.stack=Math.max(100,+c.stack||1500);c.seats=Math.max(2,Math.min(10,+c.seats||6));c.lvs=clLvExt(c.lvs,c.anteT);return c;}
const clStrName=c=>c.pid==='custom'?L3('Sur mesure','Custom','Personalizada'):(p=>p?L3(...p.n):'')(CLS[c.pid]);
const clPaid=(c,N)=>{const auto=N>=7?[50,30,20]:N>=4?[65,35]:[100],a={'1':[100],'2':[65,35],'3':[50,30,20]}[c.pay]||auto;return a.length<=Math.max(1,N-1)?a:auto;};
const clLvTxt=l=>`${fmt(l[0])} / ${fmt(l[1])}${l[2]?' · ante '+fmt(l[2]):''}`;
// éditeur de structure (feuille à part : elle n'est pas redessinée quand un joueur arrive)
function clStrEdit(){let el=$('clsed');if(!el){el=document.createElement('div');el.id='clsed';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
 el.setAttribute('aria-label',L3('Structure sur mesure','Custom structure','Estructura personalizada'));
 const c=clStr(),lv=c.lvs.slice(0,Math.max(12,(me.clubS&&me.clubS.pid==='custom'&&me.clubS.lvs?me.clubS.lvs.length:12)));
 el.innerHTML=`<div class="pts"><div class="pth"><b>✏️ ${L3('Structure sur mesure','Custom structure','Estructura personalizada')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div>
 <p class="note">${L3('Partez de la structure choisie et changez ce que vous voulez.','Start from the chosen structure and change anything you like.','Parte de la estructura elegida y cambia lo que quieras.')}</p>
 <div class="clsf"><label>${L3('Jetons de départ','Starting chips','Fichas iniciales')}<input type="number" id="cse-st" min="100" max="1000000" step="100" value="${c.stack}"></label>
 <label>${L3('Les blindes montent toutes les','Blinds go up every','Las ciegas suben cada')}<span class="clsr"><input type="number" id="cse-n" min="1" max="120" value="${c.lvM>0?c.lvM:c.speed}"><select id="cse-u"><option value="m"${c.lvM>0?' selected':''}>${L3('minutes','minutes','minutos')}</option><option value="h"${c.lvM>0?'':' selected'}>${L3('mains','hands','manos')}</option></select></span></label>
 <label>${L3('Antes','Antes','Antes')}<select id="cse-a"><option value="none"${c.anteT==='none'?' selected':''}>${L3('Aucune','None','Ninguna')}</option><option value="classic"${c.anteT==='classic'?' selected':''}>${L3('Classique (chaque joueur)','Classic (every player)','Clásica (cada jugador)')}</option><option value="bb"${c.anteT==='bb'?' selected':''}>${L3('Ante BB (payée par la grosse blinde)','BB ante (paid by the big blind)','Ante BB (la paga la ciega grande)')}</option></select></label>
 <label>${L3('Places payées','Paid places','Puestos pagados')}<select id="cse-p"><option value="auto">${L3('Automatique (selon le nombre de joueurs)','Automatic (by number of players)','Automático (según los jugadores)')}</option><option value="1"${c.pay==='1'?' selected':''}>${L3('Le gagnant prend tout','Winner takes all','El ganador se lo lleva todo')}</option><option value="2"${c.pay==='2'?' selected':''}>2 : 65 / 35 %</option><option value="3"${c.pay==='3'?' selected':''}>3 : 50 / 30 / 20 %</option></select></label></div>
 <h4>${L3('Niveaux (petite blinde / grosse blinde / ante)','Levels (small blind / big blind / ante)','Niveles (ciega pequeña / ciega grande / ante)')}</h4>
 <textarea id="cse-lv" rows="9" spellcheck="false">${lv.map(l=>l.join(' / ')).join('\n')}</textarea>
 <div class="ctr"><button type="button" class="chip" id="cse-gen">🪄 ${L3('Niveaux classiques pour ce tapis','Standard levels for this stack','Niveles clásicos para este stack')}</button></div>
 <p class="note">${L3('Une ligne par niveau, par exemple « 50 / 100 / 0 ». Après le dernier niveau, les blindes continuent de monter.','One line per level, e.g. “50 / 100 / 0”. After the last level, blinds keep going up.','Una línea por nivel, p. ej. «50 / 100 / 0». Tras el último nivel, las ciegas siguen subiendo.')}</p>
 <button type="button" class="big b-gold" id="cse-ok">✓ ${L3('Utiliser cette structure','Use this structure','Usar esta estructura')}</button></div>`;
 el.classList.add('on');el.querySelector('[data-x]').onclick=()=>el.classList.remove('on');
 $('cse-gen').onclick=()=>{const S0=Math.max(100,+$('cse-st').value||1500),a=$('cse-a').value,LAD=[2,4,6,10,20,30,40,50,60,80,100,150,200,300,400,500,600,800,1000,1200,1500,2000,2500,3000,4000,5000,6000,8000,10000,12000,15000,20000,25000,30000,40000,50000];let i0=LAD.findIndex(v=>v>=S0/75);if(i0<0)i0=0;
  $('cse-lv').value=LAD.slice(i0,i0+14).map((b,k)=>[b/2,b,a==='none'||k<4?0:a==='bb'?b:Math.max(1,Math.round(b/8))].join(' / ')).join('\n');};
 $('cse-ok').onclick=()=>{const lines=$('cse-lv').value.split('\n').filter(l=>l.trim());const lvs=[];for(const l of lines){const n=l.replace(/\s/g,'').split(/[\/;,]/).map(Number);if(n.length>=2&&n[0]>0&&n[1]>=n[0]&&n.every(Number.isFinite))lvs.push([Math.round(n[0]),Math.round(n[1]),Math.max(0,Math.round(n[2]||0))]);}
  if(!lvs.length){alert(L3('Écrivez au moins un niveau, par exemple « 50 / 100 / 0 ».','Write at least one level, e.g. “50 / 100 / 0”.','Escribe al menos un nivel, p. ej. «50 / 100 / 0».'));return;}
  if(lvs.length<lines.length&&!confirm(L3(`${lines.length-lvs.length} ligne(s) ignorée(s) (format : petite blinde / grosse blinde / ante). Continuer ?`,`${lines.length-lvs.length} line(s) ignored (format: small blind / big blind / ante). Continue?`,`${lines.length-lvs.length} línea(s) ignorada(s) (formato: ciega pequeña / ciega grande / ante). ¿Continuar?`)))return;
  const n=Math.max(1,Math.min(120,Math.round(+$('cse-n').value)||10)),u=$('cse-u').value;
  me.clubS=Object.assign({},me.clubS||{},{pid:'custom',stack:Math.max(100,Math.round(+$('cse-st').value)||1500),lvM:u==='m'?n:0,speed:u==='h'?n:10,anteT:$('cse-a').value,pay:$('cse-p').value,lvs});saveMe();el.classList.remove('on');if(typeof clubWaitUI==='function')clubWaitUI();};}
// la table : qui est assis où (chacun choisit sa place, ou tirage au sort au lancement)
function clSeatMap(P,S){const out=Array(S).fill(null),rest=[];for(const p of P){const k=p.seat;if(!p.bot&&Number.isInteger(k)&&k>=0&&k<S&&!out[k])out[k]=p;else rest.push(p);}rest.sort((a,b)=>(a.bot?1:0)-(b.bot?1:0));for(const p of rest){const k=out.indexOf(null);if(k>=0)out[k]=p;}return out;}

const clRbOpen=(T,lv)=>!!(T.club&&!T.cash&&T.rules&&T.rules.rb!==0&&lv<T.rules.rbLv);
// un joueur sans jetons pendant la période de recave : le robot se recave, le joueur choisit
function clRbOffer(T,j,lv){const x=T.seats[j];if(!clRbOpen(T,lv)||(T.rules.rb>0&&(x.rb||0)>=T.rules.rb))return false;
 if(x.bot){x.rb=(x.rb||0)+1;x.stack=T.start;return true;}x.offer={k:'rb',until:Date.now()+60000};return true;}
// avant de distribuer : add-on à la fin de la période de recave ; on attend les réponses
function clPrep(T){if(!T.cash&&T.rules&&T.rules.rb!==0&&T.rules.ao&&!T.aoDone){const nlv=T.mtt?mtClock(T.mtt,Date.now()).lv:mLvN(T,T.h);
  if(nlv>=T.rules.rbLv){T.aoDone=true;for(const x of T.seats){if(x.out||x.stack<=0)continue;if(x.bot){if(x.stack<2*T.start){x.ao=1;x.stack+=T.mtt&&T.mtt.st.rebuy&&T.mtt.st.rebuy.addonStack||T.start;}}else x.offer={k:'ao',until:Date.now()+30000};}}}
 return T.seats.some(x=>x.offer);}
function clOfferAns(j,yes){const T=MT;if(!T||!T.club||!T.club.host)return;const x=T.seats[j];if(!x||!x.offer)return;const k=x.offer.k;delete x.offer;
 if(k==='rb'){if(yes){x.rb=(x.rb||0)+1;x.stack=T.start;T.hist.unshift(`${x.name} se recave (+${fmt(T.start)}).`);}else{x.place=mAlive().length;x.out=true;T.hist.unshift(`${x.name} ne se recave pas : éliminé (${x.place}e).`);}}
 else if(k==='ao'&&yes){x.ao=1;x.stack+=T.start;T.hist.unshift(`${x.name} prend l'add-on (+${fmt(T.start)}).`);}
 if(!T.seats.some(y=>y.offer)){const al=mAlive();if(al.length===1){al.forEach(i=>T.seats[i].place=1);T.over={place:T.seats[0].place||1,win:!T.seats[0].out,lost:!!T.seats[0].out};}
  if(T.wantNext&&!T.over){mRender();setTimeout(()=>{if(MT===T&&T.wantNext)mNewHand();},400);return;}}
 mRender();}
function clOfferTick(){const T=MT;if(!T||!T.club||!T.club.host)return;const now=Date.now();T.seats.forEach((x,j)=>{if(x.offer&&now>x.offer.until)clOfferAns(j,false);});}
// la fenêtre de choix pour le joueur de cet écran
function clOfferUI(){const T=MT;let el=$('offer');const x=T&&T.club?T.seats[0]:null,o=x&&x.offer;
 if(!o||(T.view&&CL&&CL.pendOf)){if(el)el.hidden=true;return;}
 if(!el){el=document.createElement('div');el.id='offer';el.setAttribute('role','dialog');document.body.appendChild(el);}el.hidden=false;
 const pr=T.rules?T.rules.price:10,left=Math.max(0,Math.round((o.until-Date.now())/1000));
 el.innerHTML=`<div class="of-card"><h3>${o.k==='rb'?'Plus de jetons !':'Add-on'}</h3><p>${o.k==='rb'?`Voulez-vous vous recaver ? Vous repartez avec <b>${fmt(T.start)}</b> jetons pour une cave de <b>${clMoney(pr)}</b> (argent fictif).${T.rules.rb>0?` Recaves utilisées : ${x.rb||0}/${T.rules.rb}.`:''}`:`Fin de la période de recave. Ajoutez <b>${fmt(T.start)}</b> jetons à votre tapis pour <b>${clMoney(pr)}</b> (argent fictif) ?`}</p><div class="of-b"><button class="big b-gold" id="of-y">${o.k==='rb'?'Me recaver':'Prendre l\'add-on'}</button><button class="big b-dark" id="of-n">${o.k==='rb'?'Non, je sors':'Non merci'}</button></div><small>Réponse automatique « non » dans ${left} s</small></div>`;
 const ans=yes=>{if(T.view){CL.pendOf={cid:clCid,t:'of',yes,h:MT&&MT.s?MT.s.h:0};clubSendPendOf();el.hidden=true;}else clOfferAns(0,yes);};
 $('of-y').onclick=()=>ans(true);$('of-n').onclick=()=>ans(false);}
function clubSendPendOf(){const C=CL;if(C&&C.pendOf)clSendA(C.pendOf);}
// ---- les comptes ----
const clMoney=v=>(v<0?'-':'')+(Math.round(Math.abs(v)*100)/100).toLocaleString('fr-FR',{minimumFractionDigits:Math.round(Math.abs(v)*100)%100?2:0,maximumFractionDigits:2})+' €';
function clLedger(T){const pr=T.rules?T.rules.price:10,s=T.s,rows=[];
 if(T.cash){const cave=T.bl[1]*(T.cave||100);T.seats.concat(T.gone||[]).forEach((x,j)=>{const chips=x.stack+(s&&s.phase!=='done'&&j<T.N&&s.contrib[j]?s.contrib[j]:0);const spent=x.buy*pr,val=chips/cave*pr;rows.push({j,name:x.name,bot:x.bot,caves:x.buy,spent,won:val,net:val-spent,info:fmt(chips)+' jetons'});});}
 else{// les robots jouent gratuitement : la cagnotte et les places payées ne concernent que les joueurs humains
  let pool=0;const rp=clRbp(T.rules);const AL=T.seats.concat(T.gone||[]),HU=AL.filter(x=>!x.bot);HU.forEach(x=>pool+=pr+((x.rb||0)+(x.ao||0))*rp);
  const paidH=clPaid({pay:T.pay||'auto'},HU.length);
  const alive=HU.filter(x=>!x.out).sort((a,b)=>b.stack-a.stack),outs=HU.filter(x=>x.out).sort((a,b)=>(a.place||99)-(b.place||99));const hr=new Map();alive.forEach((x,i)=>hr.set(x,i+1));outs.forEach((x,i)=>hr.set(x,alive.length+i+1));
  AL.forEach((x,j)=>{const pl=x.out?x.place:T.over?(T.over.ended?null:1):null;
   if(x.bot){rows.push({j,name:x.name,bot:true,caves:0,rb:0,ao:0,spent:0,won:null,net:null,place:pl,info:x.out?pl+'e':T.over&&!T.over.ended?'1er':fmt(x.stack)+' jetons'});return;}
   const caves=1+(x.rb||0)+(x.ao||0),spent=pr+((x.rb||0)+(x.ao||0))*rp,r=hr.get(x),known=!!(T.over||x.out),won=known&&r<=paidH.length?pool*paidH[r-1]/100:0;
   rows.push({j,name:x.name,bot:false,caves,rb:x.rb||0,ao:x.ao||0,spent,won:known?won:null,net:known?won-spent:null,place:pl,info:x.out?pl+'e':T.over?(T.over.ended?fmt(x.stack)+' jetons':'1er'):fmt(x.stack)+' jetons'});});
  rows.pool=pool;rows.paidH=paidH;}
 rows.sort((a,b)=>(b.net??-1e9)-(a.net??-1e9)||(a.place||99)-(b.place||99));return rows;}
function clSettle(rows){const cr=rows.filter(r=>r.net>0.004).map(r=>({n:r.name,v:r.net})),db=rows.filter(r=>r.net<-0.004).map(r=>({n:r.name,v:-r.net})),out=[];
 cr.sort((a,b)=>b.v-a.v);db.sort((a,b)=>b.v-a.v);let i=0,k=0;while(i<db.length&&k<cr.length){const v=Math.min(db[i].v,cr[k].v);out.push([db[i].n,cr[k].n,v]);db[i].v-=v;cr[k].v-=v;if(db[i].v<0.005)i++;if(cr[k].v<0.005)k++;}return out;}
function clLedgerHTML(T){const caves2=r=>(r.rb||0)+(r.ao||0),rows=clLedger(T),esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),pr=T.rules?T.rules.price:10,fin=!!T.over;
 const sg=v=>v==null?'—':`<b class="${v>0.004?'p':v<-0.004?'m':''}">${v>0.004?'+':''}${clMoney(v)}</b>`;
 const totIn=rows.reduce((s,r)=>s+(r.bot&&!T.cash?0:r.spent||0),0),nCav=rows.reduce((s,r)=>s+(T.cash||!r.bot?r.caves||0:0),0);
 let h=`<div class="lg"><p class="note">Argent fictif · entrée ${clMoney(pr)}${T.cash?` = ${fmt(T.bl[1]*(T.cave||100))} jetons`:` = ${fmt(T.start)} jetons${clRbp(T.rules)!==pr?` · recave ${clMoney(clRbp(T.rules))}`:''}`}${rows.pool!=null?` · cagnotte ${clMoney(rows.pool)} (${(rows.paidH||T.f.paid).map((p,k)=>(k+1)+(k?'e':'er')+' '+p+' %').join(', ')}${T.seats.some(x=>x.bot)?' — entre joueurs humains : les robots jouent gratuitement':''})`:''}</p>
 <table><thead><tr><th>Joueur</th><th>${T.cash?'Caves':'Caves'}</th><th>Payé</th><th>${T.cash?'Jetons':'Place / gain'}</th><th>Résultat</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.j===0?'me':''}"><td>${esc(r.name)}${r.bot?' <small>robot</small>':''}${r.j===0?' <small>(vous)</small>':''}</td><td>${r.caves}${!T.cash&&(r.rb||r.ao)?`<small> (${r.rb?r.rb+' recave'+(r.rb>1?'s':''):''}${r.rb&&r.ao?', ':''}${r.ao?'add-on':''})</small>`:''}</td><td>${clMoney(r.spent)}${!T.cash&&caves2(r)?`<small> (${clMoney(pr)} + ${caves2(r)} × ${clMoney(clRbp(T.rules))})</small>`:T.cash&&r.caves>1?`<small> (${r.caves} × ${clMoney(pr)})</small>`:''}</td><td>${T.cash?esc(r.info)+'<small> = '+clMoney(r.won)+'</small>':r.won==null?esc(r.info):esc(r.info)+(r.won?' · '+clMoney(r.won):'')}</td><td>${sg(r.net)}</td></tr>`).join('')}</tbody></table>`;
 if(T.cash)h=h.replace('<div class="lg">','<div class="lg">'+`<div class="lg-tot"><span>${L3('Total mis sur la table','Total put on the table','Total puesto en la mesa')}</span><b>${clMoney(totIn)}</b><small>${nCav} ${nCav>1?L3('caves','buy-ins','entradas'):L3('cave','buy-in','entrada')} × ${clMoney(pr)}</small></div>`);
 if(fin||T.cash){const st=clSettle(rows.filter(r=>r.net!=null));if(st.length)h+=`<h4>${fin?'Qui doit combien à qui':'Si on s\'arrêtait maintenant'}</h4><ul class="lg-st">${(()=>{const g=new Map();st.forEach(([a,b,v])=>{if(!g.has(a))g.set(a,[]);g.get(a).push([b,v]);});return[...g].map(([a,L])=>{const tot=L.reduce((s,x)=>s+x[1],0);return`<li><b>${esc(a)}</b> ${L3('paie','pays','paga')} <b class="m">${clMoney(tot)}</b> ${L.length>1?L3('au total','in total','en total'):''}${L.length>1?`${L3(' :',':',':')}<span class="lg-sub">${L.map(([b,v])=>`${clMoney(v)} ${L3('à','to','a')} <b>${esc(b)}</b>`).join(' · ')}</span>`:` ${L3('à','to','a')} <b>${esc(L[0][0])}</b>`}</li>`;}).join('')+(()=>{const cr=rows.filter(r=>r.net>0.004);return cr.length?`<li class="lg-rcv">${cr.map(r=>`<b>${esc(r.name)}</b> ${L3('reçoit','receives','recibe')} <b class="p">${clMoney(r.net)}</b>`).join(' · ')}</li>`:''})();})()}</ul><p class="note">Pour rire : c'est de l'argent fictif.</p>`;}
 else h+='<p class="note">Les gains seront connus à la fin du tournoi.</p>';
 return (h+'</div>').replace(/(\d) €/g,'$1\u00a0€').replace(/ × /g,'\u00a0×\u00a0').replace(/(€) \+ /g,'$1\u00a0+ ');}
function clLedgerOpen(){let el=$('ledger');if(!el){el=document.createElement('div');el.id='ledger';el.setAttribute('role','dialog');el.setAttribute('aria-label','Les comptes');document.body.appendChild(el);}
 const draw=()=>{if(!MT||!MT.club){el.classList.remove('on');return;}el.innerHTML=`<div class="rp-card"><div class="rpl-h"><div><small>Partie entre amis</small><h2>Les comptes</h2></div><button class="x" id="lg-x" aria-label="Fermer">✕</button></div>${clLedgerHTML(MT)}${funAwardsHTML(MT)}</div>`;$('lg-x').onclick=()=>el.classList.remove('on');el.querySelectorAll('.rv[data-rid]').forEach(b=>b.onclick=()=>showReplay(handById(b.dataset.rid)));};
 draw();el.classList.add('on');}
function clubEnd(){const T=MT;if(!T||!T.club||!T.club.host||T.over)return;const solo=T.pre&&T.pre.bots&&!T.seats.some((x,j)=>j>0&&!x.bot&&!x.out&&!x.kick);if(!confirm(solo?L3('Quitter la table ?'+(T.cash?' Vos jetons reviennent sur votre bankroll.':''),'Leave the table?'+(T.cash?' Your chips go back to your bankroll.':''),'¿Dejar la mesa?'+(T.cash?' Tus fichas vuelven a tu bankroll.':'')):L3('Terminer la partie pour tout le monde et afficher les comptes ?','End the game for everyone and show the results?','¿Terminar la partida para todos y mostrar las cuentas?')))return;clubEndNow();}
function clubEndNow(){const T=MT;if(!T||!T.club||!T.club.host||T.over)return;T.over={ended:true,place:0};T.showOver=true;if(T.s&&T.s.phase==='bet'){/* main en cours : on rend les jetons engagés */for(let j=0;j<T.N;j++){T.seats[j].stack+=T.s.contrib[j];T.s.contrib[j]=0;T.s.bet[j]=0;}T.s.phase='ended';T.s.toAct=-1;}clearTimeout(mBotT);mRender();}
// ================= tables ouvertes, arrivées en cours de partie, joueurs exclus =================
// peut-on encore s'asseoir ? cash game : toujours (place libre ou robot à remplacer) ; tournoi : pendant les recaves
function clJoinable(T){if(!T||T.over)return false;const room=T.seats.length<(T.maxS||10)||T.seats.some(x=>x.bot&&(x.out||T.cash));if(!room)return false;
 return T.cash||!!(T.rules&&T.rules.rb!==0&&mLvN(T,T.h)<T.rules.rbLv);}
// avant chaque main (créateur) : retirer les exclus, installer les nouveaux arrivants
function clMixSk(k,lv){return Array.from({length:k},()=>lv&&lv!=='mix'?lv:['deb','reg','reg','exp','exp','pro'][rint(6)]);}
const SAL_LV={deb:()=>[L3('🟢 Débutant','🟢 Beginner','🟢 Novato'),1],reg:()=>[L3('🔵 Régulier','🔵 Regular','🔵 Regular'),2],exp:()=>[L3('🟠 Expert','🟠 Expert','🟠 Experto'),3],pro:()=>[L3('👑 Champion','👑 Champion','👑 Campeón'),4],mix:()=>[L3('🎲 Mélange','🎲 Mixed','🎲 Mezcla'),0]};
function salLvB(lv){lv=lv||'mix';const[n,s]=SAL_LV[lv]();const lab={mix:L3('ROBOTS DE TOUS NIVEAUX','BOTS OF ALL LEVELS','BOTS DE TODO NIVEL'),deb:L3('ROBOTS DÉBUTANTS','BEGINNER BOTS','BOTS PRINCIPIANTES'),reg:L3('ROBOTS RÉGULIERS','REGULAR BOTS','BOTS REGULARES'),exp:L3('ROBOTS EXPERTS','EXPERT BOTS','BOTS EXPERTOS'),pro:L3('ROBOTS CHAMPIONS','CHAMPION BOTS','BOTS CAMPEONES')}[lv];return`<div class="sal-lv"><span class="sal-lvi">${n.split(' ')[0]}</span><b>${lab}</b><span class="sal-lvd" aria-hidden="true">${lv==='mix'?'<i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i>':[1,2,3,4].map(k=>`<i${k<=s?' class="on"':''}></i>`).join('')}</span></div>`;}
const SAL_LVN=lv=>({mix:L3('IA tous niveaux','AI of all levels','IA de todo nivel'),deb:L3('IA débutantes','Beginner AI','IA principiantes'),reg:L3('IA régulières','Regular AI','IA regulares'),exp:L3('IA expertes','Expert AI','IA expertas'),pro:L3('IA champions 👑','Champion AI 👑','IA campeonas 👑')})[lv||'mix'];
function clKickApply(T){if(T.cash&&T.pre&&T.pre.bots){const now=Date.now();for(const x of T.seats){if(x.bot||x.out)continue;if(x.away){if(!x.awayT)x.awayT=now;else if(now-x.awayT>12000&&x.rem)x.kick=true;}else delete x.awayT;}}// table avec robots : un joueur parti depuis 12 s laisse sa place à un robot
 for(const x of T.seats)if(x.kick&&!x.out){delete x.offer;if(!T.cash)x.place=mAlive().length;x.out=true;T.hist.unshift(`${x.name} a quitté la table.`);}
 if(T.cash&&T.pre&&T.pre.bots)T.seats.forEach((x,j)=>{if(x.out&&!x.bot&&x.kick){const used=new Set(T.seats.map(y=>y.av)),av=FACES.ids.find(a=>!used.has(a))||'a0';(T.gone=T.gone||[]).push(x);T.seats[j]={name:FACES.name(av),av,bot:true,sk:clMixSk(1,T.pre.lv)[0],stack:T.bl[1]*(T.cave||100),buy:1,out:false};T.hist.unshift(`${FACES.name(av)} (robot) s'assoit.`);}});
 if(!T.cash){const al=mAlive();if(al.length===1&&!T.seats.some(y=>y.offer)){T.seats[al[0]].place=1;T.over={place:T.seats[0].place||1,win:!T.seats[0].out,lost:!!T.seats[0].out};}}}
function clSeatNew(T){const C=CL;if(!C||!C.host)return;const have=new Set(T.seats.map(x=>x.rem).filter(Boolean));
 for(const p of C.peers){const pr=p.presence;if(pr.host||!pr.cid||!pr.sit||have.has(pr.cid)||C.ban.has(pr.cid))continue;if(!clJoinable(T))break;
  const nk0=String(pr.nick||'Joueur').slice(0,16);if((pr.rj&&!C.rcFail.has(pr.cid))||C.retired.has(pr.cid))continue;// il revient : on attend la preuve (jeton secret) pour lui rendre son siège
  let nk=nk0;for(let q=2;T.seats.concat(T.gone||[]).some(x=>x.name===nk);q++)nk=nk0.slice(0,13)+' '+q;
  const seat={name:nk,av:avOk(pr.av)?pr.av:'a0',bot:false,rem:pr.cid,pk:pr.pk,spk:pr.spk,stack:T.cash?T.bl[1]*(T.cave||100):T.start,buy:1,out:false};
  if(!T.cash)for(const x of T.seats.concat(T.gone||[]))if(x.out&&x.place)x.place++;// un inscrit de plus : les places des éliminés reculent d'un rang
  if(T.seats.length<(T.maxS||10))T.seats.push(seat);else{const b=T.seats.findIndex(x=>x.bot&&(x.out||T.cash));if(b<0)break;(T.gone=T.gone||[]).push(T.seats[b]);T.hist.unshift(`${T.seats[b].name} (robot) laisse sa place.`);T.seats[b]=seat;}
  have.add(pr.cid);T.N=T.seats.length;T.f.n=T.N;// les places payées restent celles annoncées au départ
  T.hist.unshift(`${seat.name} s'assoit à la table.`);}}
function clKick(j){const T=MT,C=CL;if(!T||!C||!C.host)return;const x=T.seats[j];if(!x||!x.rem||x.kick)return;
 if(!confirm(`Retirer ${x.name} de la table ?`+(T.cash?' Ses jetons sont comptés dans le bilan.':'')))return;
 x.kick=true;x.away=true;C.ban.add(x.rem);T.ban=[...C.ban];clubPres();
 if(T.s&&T.s.phase==='bet'&&T.s.toAct===j)mStep();else mRender();clPlayersOpen();}
function clPlayersOpen(){const T=MT;if(!T||!T.club||!T.club.host)return;let el=$('plist');if(!el){el=document.createElement('div');el.id='plist';el.setAttribute('role','dialog');el.setAttribute('aria-label','Joueurs de la table');document.body.appendChild(el);}
 const lvN=T.mtt?mtClock(T.mtt,Date.now()).lv:mLvN(T,T.h),canRb=x=>!T.cash&&!T.mtt&&!T.over&&x.out&&!x.bot&&clRbOpen(T,lvN)&&!(T.rules.rb>0&&(x.rb||0)>=T.rules.rb);
 const L=T.seats.map((x,j)=>[x,j]).filter(([x])=>(x.rem||canRb(x))&&!x.kick&&(!x.out||T.cash||canRb(x)));
 el.innerHTML=`<div class="rp-card"><div class="rpl-h"><div><small>Partie entre amis</small><h2>Joueurs de la table</h2></div><button class="x" id="plx" aria-label="Fermer">✕</button></div>${L.length?'':'<p class="note">Aucun invité à la table pour le moment.</p>'}<div class="pll"></div>
 <p class="note">${clJoinable(T)?(CL.open?'Table ouverte : elle est visible dans « Tables ouvertes ». ':'')+'Les nouveaux arrivants (lien ou code) reçoivent leurs cartes à la main suivante.':'Cette partie n\'accepte plus de nouveaux joueurs.'}</p>
 </div>`;el.classList.add('on');
 const box=el.querySelector('.pll');for(const[x,j]of L){const r=document.createElement('div');r.className='plr';r.innerHTML=`<span class="cav">${FACES.svg(x.av)}</span><b></b><small>${x.away?'absent':x.out?'éliminé':fmt(x.stack)+' jetons'}</small>${canRb(x)?'<button class="chip plrb">Recaver</button>':''}${x.rem?'<button class="chip plk">Exclure</button>':''}`;r.querySelector('b').textContent=x.name;if(r.querySelector('.plk'))r.querySelector('.plk').onclick=()=>clKick(j);if(r.querySelector('.plrb'))r.querySelector('.plrb').onclick=()=>{if(!confirm(x.name+' se recave et revient à la table ?'))return;x.out=false;delete x.place;x.rb=(x.rb||0)+1;x.stack=T.start;T.hist.unshift(`${x.name} se recave (+${fmt(T.start)}).`);mRender();clPlayersOpen();};box.appendChild(r);}
 $('plx').onclick=()=>el.classList.remove('on');}
function clubKicked(moved){const w=$('cwait');clubLeave(true);if(MT){mStop();}$('game').classList.remove('on','multi');$('lobby').style.display='';try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
 showView('ch-amis');if(w){w.hidden=false;w.innerHTML=moved?'<p class="note"><b>Votre place a été reprise depuis un autre onglet ou un autre appareil.</b> Pour jouer ici, fermez l\'autre fenêtre puis rouvrez cette table avec son code.</p>':'<p class="note"><b>Le créateur de la table vous a retiré de la partie.</b></p>';setTimeout(()=>w.scrollIntoView({block:'center'}),50);}}
function clubWatchNote(T){if(CL)CL.watch=T;const w=$('cwait');if(!w||MT)return;w.hidden=false;
 w.innerHTML=`<p class="note">${clJoinable(T)?'✅ <b>Vous êtes à la table.</b> Le créateur vous installe dès la prochaine main : vos cartes arrivent dans quelques secondes.':'Une partie est en cours à cette table et elle n\'accepte plus de nouveaux joueurs (tournoi lancé). Vous pourrez jouer à la prochaine partie.'}</p>`;}
// ---- liste publique des tables ouvertes (salle « lobby ») ----
const LOB={r:null,p:null,tables:[],sent:''};
const lobOk=t=>t&&/^\d{4}$/.test(String(t.code))&&String(t.code)[0]>='5';
function lobbyJoin(){if(LOB.p)return LOB.p;LOB.p=(async()=>{const room=await getRoom();if(!room)return null;try{LOB.r=await room.join('lobby-v1');}catch(e){return null;}
 LOB.r.onPeers(c=>{LOB.tables=c.peers.filter(p=>!p.isMe&&!p.sameTab&&p.presence&&p.presence.app==='lob1'&&lobOk(p.presence)).map(p=>p.presence);openUI();});lobbySync();openUI();return LOB.r;})();return LOB.p;}
function lobbyInfo(){const C=CL;if(!C||!C.host||!C.open)return null;const T=MT&&MT.club&&MT.club.host?MT:null,base={app:'lob1',cat:C.pre?C.pre.id:undefined,bk:!C.pre&&me.clubBank?clRules().price:undefined,code:C.code,name:String(me.nick||'Joueur').slice(0,16),av:me.av};
 if(T){if(T.over)return null;const lv=mLvN(T,T.h);return Object.assign(base,{cash:T.cash?1:0,bl:T.cash?T.bl:(b=>[b.sb,b.bb])(mLvB(T,lv)),n:T.seats.filter(x=>!x.out&&!x.kick).length,hm:T.seats.filter(x=>!x.bot&&!x.out&&!x.kick).length,started:1,joinable:clJoinable(T)?1:0});}
 const S=clStr(),n=Math.min(S.seats,clHuman().length+C.bots);return Object.assign(base,{cash:clCashM()?1:0,bl:clCashM()?clBl():[S.lvs[0][0],S.lvs[0][1]],n,max:S.seats,started:0,joinable:clHuman().length<S.seats?1:0});}
let lobT=null;function lobbySoon(){clearTimeout(lobT);lobT=setTimeout(lobbySync,400);}
function lobbySync(){if(!LOB.r)return;const i=lobbyInfo(),k=JSON.stringify(i||{});if(k===LOB.sent)return;LOB.sent=k;LOB.r.presence(i||{app:''}).catch(()=>{});}
function openUI(){try{saleUI();}catch(e){}const n=$('open-n'),el=$('open-l');const L=LOB.tables.filter(t=>t.joinable&&!t.cat);if(n){n.textContent=L.length?String(L.length):'';n.hidden=!L.length;}if(!el)return;
 const mine=CL?`<div class="opr mine"><span class="cav">${FACES.svg(avOk(me.av)?me.av:'a0')}</span><span class="opx"><b>${CL.host?'Votre table':'Votre place'} · code ${CL.code}</b><small>${ctStarted()?'Partie en cours':CL.host?(CL.open?'🌍 Ouverte : visible par tous les joueurs':'🔒 Privée : visible seulement par vous'):'En attente du lancement'}</small></span><button class="chip rsm" id="op-mine">Voir</button></div>`:'';
 setTimeout(()=>{const b=$('op-mine');if(b)b.onclick=()=>{if(ctStarted()){$('lobby').style.display='none';$('game').classList.add('on');}else{CL.tabOn=true;ctabUI();}};},0);
 if(!LOB.r){el.innerHTML=mine+'<p class="note">Connexion à la liste des tables…</p>';return;}
 if(!L.length){el.innerHTML=mine+'<p class="note">'+(mine?'Aucune autre table ouverte pour le moment.':'Aucune table ouverte pour le moment.')+'</p>'+(mine?'':'<p class="note" hidden>');if(mine)return;el.innerHTML='<p class="note">Aucune table ouverte pour le moment. Créez la vôtre dans « Créer une partie » en choisissant <b>Ouverte</b> : tous les joueurs de l\'appli pourront s\'y asseoir.</p>';return;}
 el.innerHTML=mine;for(const t of L.sort((a,b)=>(b.n||0)-(a.n||0))){const d=document.createElement('div');d.className='opr';const bl=Array.isArray(t.bl)?t.bl.map(v=>fmt(+v||0)).join('/'):'';
  d.innerHTML=`<span class="cav">${FACES.svg(avOk(t.av)?t.av:'a0')}</span><span class="opx"><b></b><small></small></span><button class="chip rsm"></button>`;
  d.querySelector('b').textContent='Table de '+String(t.name||'Joueur').slice(0,16);
  d.querySelector('small').textContent=`${t.bk?`💶 ${L3('Bankroll','Bankroll','Bankroll')} ${clMoney(+t.bk)} · `:''}${t.cash?'Cash game':L3('Tournoi','Tournament','Torneo')}${bl?' · '+L3('blindes','blinds','ciegas')+' '+bl:''} · ${Math.min(10,+t.n||0)}/10 ${L3('joueurs','players','jugadores')} · ${t.started?L3('en cours','in progress','en curso'):L3('en attente','waiting','en espera')}`;
  const b=d.querySelector('button');b.textContent=t.started?"S'asseoir":'Rejoindre';b.onclick=()=>{needNick();showView('ch-amis');const c=String(t.code);location.hash='c-'+c;clubEnter(c,false);setTimeout(()=>{const w=$('cwait');if(w)w.scrollIntoView({block:'center'});},300);};el.appendChild(d);}}
// ================= poker mental à plusieurs : personne, pas même l'hôte, ne voit les cartes des autres =================
// 1) chaque joueur chiffre le paquet avec sa clé puis le mélange ; 2) chaque joueur remplace sa clé par une clé différente
// pour chaque carte ; 3) pour ouvrir une carte il faut la clé de chaque joueur : on donne les clés des cartes des autres,
// jamais celles de ses propres cartes (sauf à l'abattage). Chaque message est signé (ECDSA) et vérifié par tous.
let MPX=null;const MPT=15000,mpHex=x=>x.toString(16),clMpVK=new Map();
async function clMpVerKey(k){const id=k.x+k.y;if(!clMpVK.has(id))clMpVK.set(id,crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:k.x,y:k.y,ext:true},{name:'ECDSA',namedCurve:'P-256'},false,['verify']));return clMpVK.get(id);}
async function clMpSend(o){const C=CL;if(!C||!C.keys||!C.keys.sk)return;const p=JSON.stringify(o);let sig;try{sig=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},C.keys.sk,new TextEncoder().encode(p)));}catch(e){return;}
 const m={c:clCid,p,s:sig};if(MPX&&o.g===MPX.g&&o.h===MPX.h)MPX.mine.set(o.k+(o.i!=null?o.i:'')+(o.st||''),m);if(CL===C)C.r.emit('mp',m).catch(()=>{});clMpHandle(o,clCid);}
function clMpSpk(cid){const C=CL;if(!C)return null;if(cid===clCid)return C.keys&&C.keys.spk;
 if(C.host&&MT&&MT.club){const x=MT.seats.find(q=>q.rem===cid&&!q.kick);return x?x.spk:null;}
 const d=C.lastD;if(!d)return null;const j=d.cids.indexOf(cid);return j>=0&&d.T.seats[j]?d.T.seats[j].spk:null;}
function clMpHostCid(){const C=CL;if(!C)return null;if(C.host)return clCid;const d=C.lastD;if(!d)return null;const j=d.T.seats.findIndex(x=>x&&x.rem===null&&!x.bot);return j>=0?d.cids[j]:null;}
async function clMpIn(m){if(!m||typeof m.p!=='string'||typeof m.c!=='string'||typeof m.s!=='string'||m.p.length>60000)return;const spk=clMpSpk(m.c);if(!spk)return;
 let ok=false;try{ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await clMpVerKey(spk),ub64(m.s),new TextEncoder().encode(m.p));}catch(e){}if(!ok)return;
 let o;try{o=JSON.parse(m.p);}catch(e){return;}clMpHandle(o,m.c);}
function clMpPlanOk(o){try{if(!Array.isArray(o.pl)||o.pl.length<2||new Set(o.pl).size!==o.pl.length||!Array.isArray(o.items)||!Array.isArray(o.bd)||o.bd.length!==5)return false;
 const all=o.bd.slice();for(const it of o.items){if(!it||!Array.isArray(it.p)||it.p.length!==2||typeof it.rc!=='string'||!o.pl.includes(it.rc))return false;all.push(...it.p);}
 if(all.some(n=>!Number.isInteger(n)||n<0||n>51)||new Set(all).size!==all.length)return false;
 if(o.pl.includes(clCid)&&!CL.host&&o.items.filter(it=>it.rc===clCid).length!==1)return false;return true;}catch(e){return false;}}
function clMpNew(o){const ck=[];for(let k=0;k<52;k++)ck.push(keygen());
 MPX={g:o.g,h:o.h,pl:o.pl,host:o.pl[0],items:o.items,bd:o.bd,me:o.pl.indexOf(clCid),key:keygen(),ck,sh:[],rk:[],hk:{},bk:{},sk:{},ok:new Map(),go:new Set(),mine:new Map(),pub:new Set(),hole:null,holes:null,err:null,acted:new Set(),allin:false,log:[]};}
function clMpHandle(o,from){if(!o||typeof o!=='object')return;
 if(o.k==='plan'){if(CL.host||from!==clMpHostCid()||!Number.isInteger(o.h))return;if(MPX&&MPX.g===o.g&&MPX.h>=o.h)return;if(!clMpPlanOk(o))return;clMpNew(o);clMpTick();return;}
 const X=MPX;if(!X||o.g!==X.g||o.h!==X.h)return;const pi=X.pl.indexOf(from);
 if(o.k==='nd'){if(pi>=0&&from!==clCid)for(const m of X.mine.values())CL.r.emit('mp',m).catch(()=>{});return;}
 if(o.k==='go'){if(from!==X.host||!['b1','b2','b3','sd'].includes(o.st))return;X.go.add(o.st);clMpTick();return;}
 if(pi<0)return;
 try{if(o.k==='sh'||o.k==='rk'){const i=o.i;if(!Number.isInteger(i)||i<0||i>3||!Array.isArray(o.v)||o.v.length!==13)return;o.v.forEach(big);(X[o.k][pi]=X[o.k][pi]||[])[i]=o.v;}
  else if(o.k==='hk'||o.k==='bk'||o.k==='sk'){if(!o.v||typeof o.v!=='object')return;const t=X[o.k][from]=X[o.k][from]||{};for(const p in o.v){const n=+p;if(Number.isInteger(n)&&n>=0&&n<52){big(o.v[p]);t[n]=o.v[p];}}}
  else if(o.k==='ok')X.ok.set(from,o.v===1?1:-1);else return;}catch(e){return;}
 clMpTick();}
const clMpDeck=parts=>{if(!parts)return null;for(let i=0;i<4;i++)if(!parts[i])return null;return[].concat(...parts);};
function clMpTick(){const X=MPX;if(!X)return;if(X.busy){X.dirty=true;return;}X.busy=true;try{let g=0;do{X.dirty=false;clMpStep(X);}while(X.dirty&&g++<20);}catch(e){X.err=e.message||'erreur';if(!CL.host&&!X.pub.has('ok')){X.pub.add('ok');clMpSend({g:X.g,h:X.h,k:'ok',v:0});}}X.busy=false;}
// ouvrir la carte p : appliquer les clés des autres (et la sienne)
function clMpOpen(X,D2,p,keys){let x=big(D2[p]);for(const k of keys)x=mp(x,k);return dec(x);}
// ce que le dernier instantané autorise (un hôte ne peut pas obtenir une clé avant le moment prévu)
function clMpSnapS(X){const d=CL.lastD;if(!d||d.g!==X.g||!d.T.s||d.T.s.h!==X.h)return null;return{s:d.T.s,j:d.cids.indexOf(clCid)};}
// règles du joueur : il ne donne la clé d'une carte du tableau qu'une fois sa décision de la rue précédente prise,
// et ne dévoile ses cartes qu'après sa dernière décision, sur un tableau de 5 cartes qu'il a lui-même vérifié
function clMpAllowed(X,tag){if(CL.host)return true;const q=clMpSnapS(X);if(!q||q.s.mpw!==tag||q.j<0)return false;const s=q.s,j=q.j;
 const forced=X.allin||(s.startStack&&s.startStack[j]<=s.bb)||(s.allin&&s.allin[j]&&X.acted.size>0);
 if(tag==='sd'&&s.runout&&s.phase==='bet'){const live=s.dealt.filter(k=>!s.folded[k]),can=live.filter(k=>!s.allin[k]);if(live.length<2||can.length>1||s.folded[j])return false;const nb=s.board.length;for(const st of[1,2,3]){if((st===1?3:st+2)>nb)break;const b=clMpBoardOf(X,st);if(!b)return false;const sh=st===1?s.board.slice(0,3):[s.board[st+1]];if(sh.join()!==b.join())return false;}return true;}
 if(tag==='sd'){for(const st of[1,2,3]){const b=clMpBoardOf(X,st);if(!b)return false;const sh=st===1?s.board.slice(0,3):[s.board[st+1]];if(sh.join()!==b.join())return false;}return X.acted.has(3)||forced||(Array.isArray(s.log)&&s.log.some(e=>e.p===j&&e.st===3));}
 const st=+tag.slice(1);return X.acted.has(st-1)||forced||!!s.runout;}
function clMpReleased(X){if(CL.host)return false;const q=clMpSnapS(X);return!!(q&&q.j>=0&&q.s.folded&&q.s.folded[q.j]&&q.s.dealt&&q.s.dealt.includes(q.j));}
function clMpStep(X){const n=X.pl.length,me=X.me,G={g:X.g,h:X.h};if(me<0)return;
 const chunks=(k,a)=>{for(let i=0;i<4;i++)clMpSend(Object.assign({k,i,v:a.slice(i*13,i*13+13)},G));};
 if(!X.pub.has('sh')){const inp=me===0?MSG.map(mpHex):clMpDeck(X.sh[me-1]);if(inp){if(new Set(inp).size!==52)throw new Error('paquet invalide');X.pub.add('sh');chunks('sh',shuffle(inp.map(x=>mpHex(mp(big(x),X.key.e)))));}}
 const D=clMpDeck(X.sh[n-1]);
 if(D&&!X.pub.has('rk')){const inp=me===0?D:clMpDeck(X.rk[me-1]);if(inp){if(new Set(inp).size!==52)throw new Error('paquet invalide');X.pub.add('rk');chunks('rk',inp.map((x,k)=>mpHex(mp(mp(big(x),X.key.d),X.ck[k].e))));}}
 const D2=clMpDeck(X.rk[n-1]);if(!D2)return;
 if(!X.pub.has('hk')){X.pub.add('hk');const v={};for(const it of X.items)if(it.rc!==clCid)for(const p of it.p)v[p]=mpHex(X.ck[p].d);clMpSend(Object.assign({k:'hk',v},G));}
 if(!X.holes){const others=X.pl.filter(c=>c!==clCid),mine=X.items.map((it,ix)=>[it,ix]).filter(([it])=>it.rc===clCid);
  if(others.every(c=>X.hk[c]&&mine.every(([it])=>it.p.every(p=>X.hk[c][p]!=null)))){const holes={};
   for(const[it,ix]of mine)holes[ix]=it.p.map(p=>clMpOpen(X,D2,p,others.map(c=>big(X.hk[c][p])).concat([X.ck[p].d])));
   const all=Object.values(holes).flat();if(new Set(all).size!==all.length)throw new Error('cartes en double');X.holes=holes;
   if(!CL.host){X.hole=Object.values(holes)[0]||null;clMpShowHole(X);if(!X.pub.has('ok')){X.pub.add('ok');clMpSend(Object.assign({k:'ok',v:1},G));}}}}
 const rel=clMpReleased(X);
 for(const st of[1,2,3]){const tag='b'+st;if(X.pub.has(tag)||!(rel||(X.go.has(tag)&&clMpAllowed(X,tag))))continue;X.pub.add(tag);const v={};for(const p of clMpBd(X,st))v[p]=mpHex(X.ck[p].d);clMpSend(Object.assign({k:'bk',st:tag,v},G));}
 if(!CL.host&&!X.pub.has('sd')&&X.go.has('sd')&&clMpAllowed(X,'sd')&&!rel){const it=X.items.find(it=>it.rc===clCid);if(it){X.pub.add('sd');const v={};for(const p of it.p)v[p]=mpHex(X.ck[p].d);clMpSend(Object.assign({k:'sk',v},G));}}}
const clMpBd=(X,st)=>st===1?X.bd.slice(0,3):[X.bd[st+1]];
function clMpBoardOf(X,st){const D2=clMpDeck(X.rk[X.pl.length-1]);if(!D2)return null;const ps=clMpBd(X,st);if(!X.pl.every(c=>X.bk[c]&&ps.every(p=>X.bk[c][p]!=null)))return null;
 return ps.map(p=>clMpOpen(X,D2,p,X.pl.map(c=>big(X.bk[c][p]))));}
function clMpShowHole(X){const T=MT;if(!T||!T.club||T.club.host||!T.s||T.s.h!==X.h||!X.hole)return;if(!T.s.hole[0]){T.s.hole[0]=X.hole;mRender();}}
// contrôle côté joueur : le tableau affiché doit être celui que les clés ouvrent
function clMpCheck(R,d){const X=MPX;if(!X||!R.s||R.s.h!==X.h||!R.s.mp)return;try{
 // l'historique des actions d'une main ne peut que s'allonger : sinon l'hôte a réécrit la main
 if(d&&d.T.s&&Array.isArray(d.T.s.log)){const L=d.T.s.log.map(e=>[e.p,e.st,e.a,e.x||0].join(':'));if(X.log.some((k,i)=>L[i]!==k))clMpAlert();else X.log=L;}for(const st of[1,2,3]){const b=clMpBoardOf(X,st);if(!b)continue;const sh=st===1?R.s.board.slice(0,3):[R.s.board[st+1]];if(sh.length&&sh[0]!==undefined&&sh.join()!==b.join())clMpAlert();}}catch(e){}}
function clMpAlert(){if(!CL||CL.mpAlerted)return;CL.mpAlerted=true;let n=$('mpwarn');if(!n){n=document.createElement('div');n.id='mpwarn';n.className='cnote';n.setAttribute('role','alert');document.body.appendChild(n);}
 n.hidden=false;n.textContent="⚠️ Attention : le tableau affiché par le créateur de la table ne correspond pas aux clés de chiffrement des joueurs. La distribution semble truquée.";}
// ---- côté hôte : le moteur attend le protocole ----
function clMpPlan(T,s,al){const C=CL;if(!C||!C.host||!T.club||!C.keys||!C.keys.sk||!window.BigInt)return null;const pres=new Map(C.peers.map(p=>[p.presence.cid,p.presence]));
 const parts=al.filter(i=>{const x=T.seats[i];if(x.bot||!x.rem||x.away||x.kick||!x.spk||(x.mpFail||0)>=2)return false;const q=pres.get(x.rem);return!!(q&&q.mp&&clPkEq(q.pk,x.pk)&&q.spk&&q.spk.x===x.spk.x);});
 return parts.length?parts:null;}
function clMpWait(T,s,cond,ok,tag,onTimeout){const t0=Date.now();let nd=t0;const iv=setInterval(()=>{if(MT!==T||T.s!==s){clearInterval(iv);return;}const X=MPX;
 let r=false;try{r=!X.err&&cond();}catch(e){r=false;}if(r){clearInterval(iv);ok();return;}
 const bad=X&&(X.err||[...X.ok.values()].includes(-1));if(bad||Date.now()-t0>MPT){clearInterval(iv);if(onTimeout&&!bad)onTimeout();else clMpAbort(T,s,tag);return;}
 if(X&&CL&&Date.now()-t0>2500){const now=Date.now(),live=(CL.r&&CL.r.peers?CL.r.peers():CL.peers),gone=X.pl.slice(1).filter(c=>c!==clCid&&!live.some(p=>p.presence&&p.presence.cid===c&&(!p.t||now-p.t<4500)));if(gone.length){clearInterval(iv);for(const x of T.seats)if(x.rem&&gone.includes(x.rem))x.mpFail=2;if(onTimeout)onTimeout();else clMpAbort(T,s,tag);return;}}
 if(Date.now()-nd>3000){nd=Date.now();clMpSend({g:X.g,h:X.h,k:'nd'});for(const m of X.mine.values())CL.r.emit('mp',m).catch(()=>{});}},150);}
function clMpDeal(T,s,parts,done){const pl=[clCid,...parts.map(i=>T.seats[i].rem)];
 const items=s.dealt.map((i,k)=>({p:[2*k,2*k+1],rc:parts.includes(i)?T.seats[i].rem:clCid})),bd=[0,1,2,3,4].map(q=>2*s.dealt.length+q);
 const o={g:T.gid,h:s.h,k:'plan',pl,items,bd};clMpNew(o);clMpSend(o);clMpTick();
 clMpWait(T,s,()=>MPX.holes&&MPX.pl.slice(1).every(c=>MPX.ok.get(c)===1),()=>{const X=MPX;s.dealt.forEach((i,k)=>{if(X.holes[k])s.hole[i]=X.holes[k];});for(const i of parts)T.seats[i].mpFail=0;done();},'deal');}
function clMpBoard(T,s,st,cb){const X=MPX;clMpSend({g:X.g,h:X.h,k:'go',st:'b'+st});
 clMpWait(T,s,()=>!!clMpBoardOf(X,st),()=>{let c=null;try{c=clMpBoardOf(X,st);}catch(e){}if(!c){clMpAbort(T,s,'b'+st);return;}cb(c);},'b'+st);}
function clMpShow(T,s,need,cb){const X=MPX,D2=clMpDeck(X.rk[X.pl.length-1]);clMpSend({g:X.g,h:X.h,k:'go',st:'sd'});
 const it=j=>X.items[s.dealt.indexOf(j)],has=j=>{const q=it(j);return!!(X.sk[q.rc]&&q.p.every(p=>X.sk[q.rc][p]!=null));};
 const open=()=>{for(const j of need){if(!has(j))continue;const q=it(j);try{s.hole[j]=q.p.map(p=>clMpOpen(X,D2,p,X.pl.filter(c=>c!==q.rc).map(c=>big(X.hk[c][p])).concat([big(X.sk[q.rc][p])])));}catch(e){s.hole[j]=null;}}cb();};
 clMpWait(T,s,()=>need.every(has),open,'sd',open);}// qui ne montre pas ses cartes à temps perd le pot
function clMpAbort(T,s,tag){if(MT!==T||T.s!==s)return;const X=MPX;const late=new Set();
 if(X)for(const c of X.pl.slice(1)){const miss=tag==='deal'?X.ok.get(c)!==1:tag==='sd'?false:!(X.bk[c]&&clMpBd(X,+tag.slice(1)).every(p=>X.bk[c][p]!=null));if(miss)late.add(c);}
 const names=[];for(const x of T.seats)if(x.rem&&late.has(x.rem)){x.mpFail=(x.mpFail||0)+1;names.push(x.name);}
 clVoidHand(T,`Main annulée${names.length?' : '+names.join(', ')+' ne répond'+(names.length>1?'ent':'')+' pas':''} (distribution sécurisée). Les mises sont rendues.`);}
// montrer ses cartes après la main (bluff…) : la clé secrète du joueur permet à tous de vérifier les cartes
function clShowReq(T,s,i,tries){if(MT!==T||T.s!==s||!s.dealt.includes(i))return;s.vsh=s.vsh||[];if(s.vsh.includes(i))return;
 if(!s.hole[i]&&s.mp){const X=MPX;if(X&&X.g===T.gid&&X.h===s.h){const q=X.items[s.dealt.indexOf(i)],D2=clMpDeck(X.rk[X.pl.length-1]);if(q&&D2&&X.sk[q.rc]&&q.p.every(p=>X.sk[q.rc][p]!=null)){try{s.hole[i]=q.p.map(p=>clMpOpen(X,D2,p,X.pl.filter(c=>c!==q.rc).map(c=>big(X.hk[c][p])).concat([big(X.sk[q.rc][p])])));}catch(e){s.hole[i]=null;}}}}
 if(!s.hole[i]){if((tries||0)<12)setTimeout(()=>clShowReq(T,s,i,(tries||0)+1),300);return;}
 s.vsh.push(i);mResKey='';mRender();clubPush();}
function clShowMine(){const T=MT;if(!T||!T.club||!T.s||T.s.phase!=='done')return;const s=T.s;
 if(T.club.host){clShowReq(T,s,0);return;}
 const X=MPX;if(X&&X.h===s.h&&!X.pub.has('sd')){const it=X.items.find(it=>it.rc===clCid);if(it){X.pub.add('sd');const v={};for(const p of it.p)v[p]=mpHex(X.ck[p].d);clMpSend({g:X.g,h:X.h,k:'sk',v});}}
 clSendA({t:'sh',h:s.h});}
function clVoidHand(T,msg){const s=T.s;if(s&&s.phase!=='done')T.seats.forEach((x,j)=>{x.stack+=(s.contrib&&s.contrib[j])||0;});T.s=null;(T.hist=T.hist||[]).unshift(msg);clearTimeout(mBotT);clubPush();
 setTimeout(()=>{if(MT===T&&!T.s)mNewHand();if(MT===T&&!T.s)clubPush();},1500);}
// ================= talkie-walkie : maintenir 🎙 pour parler, les autres entendent =================
// message vocal court (15 s max), lecture automatique, son coupé joueur par joueur,
// sous-titres traduits dans la langue de chacun, phrases rapides, voix traduite (option)
const APP_LANG=(document.documentElement.lang||'fr').slice(0,2).toLowerCase();
const LOC={fr:'fr-FR',en:'en-US',es:'es-ES'},FLAG={fr:'🇫🇷',en:'🇬🇧',es:'🇪🇸'};
const L3=(fr,en,es)=>(APP_LANG==='en'?en:APP_LANG==='es'?es:fr);
const QP=[['gg','Bien joué !','Well played!','¡Bien jugado!'],['nh','Belle main !','Nice hand!','¡Buena mano!'],['ty','Merci !','Thanks!','¡Gracias!'],['gl','Bonne chance !','Good luck!','¡Buena suerte!'],['go','Allez, on accélère !','Come on, speed up!','¡Vamos, más rápido!'],['bl','Joli bluff !','Nice bluff!','¡Buen farol!'],['lk','Quelle chance…','So lucky…','Qué suerte…'],['br','Je reviens dans 1 minute','Back in 1 minute','Vuelvo en 1 minuto'],['lol','😂 Mdr','😂 LOL','😂 Jajaja'],['ok','D\'accord 👍','OK 👍','Vale 👍'],['hi','Salut tout le monde ! 👋','Hi everyone! 👋','¡Hola a todos! 👋'],['by','Merci pour la partie, à la prochaine !','Thanks for the game, see you next time!','¡Gracias por la partida, hasta la próxima!']];
const qpTxt=(k,lg)=>{const q=QP.find(x=>x[0]===k);if(!q)return null;return q[lg==='en'?2:lg==='es'?3:1];};
const PTT={rec:null,st:null,chunks:[],t0:0,to:null,want:false,q:[],au:null,blocked:null,stt:null,qpAt:0,feed:[],mute:new Set((()=>{try{return JSON.parse(localStorage.getItem('hu-vmute')||'[]');}catch(e){return[];}})())};
const pttKey=n=>String(n||'').trim().toLowerCase();
const pttOK=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
const pttEsc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function pttOn(){return!!(CL&&MT&&MT.club&&$('game')&&$('game').classList.contains('on'));}
function pttToast(msg,ms){let t=$('ptttoast');if(!t){t=document.createElement('div');t.id='ptttoast';t.setAttribute('role','status');document.body.appendChild(t);}t.textContent=msg;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),ms||2600);}
function pttUI(){let w=$('pttw');const on=pttOn();if(!on){if(w)w.hidden=true;const f=$('pttfeed');if(f)f.hidden=true;if(PTT.rec)pttStop(true);return;}
 if(!w){w=document.createElement('div');w.id='pttw';w.innerHTML=`<button type="button" id="ptt" aria-label="${L3('Maintenir pour parler','Hold to talk','Mantén pulsado para hablar')}"><span class="pi">🎙</span><span class="pl"></span></button><div class="ptt2"><button type="button" id="pttq" aria-label="${L3('Phrases rapides','Quick messages','Frases rápidas')}">💬</button><button type="button" id="pttm" aria-label="${L3('Réglages du vocal','Voice settings','Ajustes de voz')}">🔊</button></div>`;document.body.appendChild(w);
  const b=$('ptt');const dn=e=>{e.preventDefault();if(me.micOff){pttSet();return;}pttStart();},up=e=>{e.preventDefault();pttStop();};
  b.addEventListener('pointerdown',dn);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('pointerleave',e=>{if(PTT.rec||PTT.want)up(e);});b.addEventListener('contextmenu',e=>e.preventDefault());
  b.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){dn(e);}});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')up(e);});
  $('pttm').onclick=()=>pttSet();$('pttq').onclick=()=>qpOpen();}
 w.hidden=false;const b=$('ptt');b.classList.toggle('off',!!me.micOff);b.querySelector('.pl').textContent=PTT.rec?L3('Je parle…','Talking…','Hablando…'):me.micOff?L3('Micro coupé','Mic off','Micro apagado'):(L3('Parler','Talk','Hablar')+(trMode()?' 🌍':''));$('pttm').textContent=me.vOff?'🔇':'🔊';
 const f=$('pttfeed');if(f)f.hidden=false;}
// ---- reconnaissance de la parole (sous-titres), sur le téléphone de celui qui parle ----
const SRC=window.SpeechRecognition||window.webkitSpeechRecognition;
function sttStart(){if(!SRC||me.sttOff)return null;try{const r=new SRC();r.lang=LOC[APP_LANG]||'fr-FR';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;const o={r,fin:'',tmp:'',done:false,cb:null};
 r.onresult=e=>{let f='',t='';for(let i=0;i<e.results.length;i++){if(e.results[i].isFinal)f+=e.results[i][0].transcript+' ';else t+=e.results[i][0].transcript+' ';}o.fin=f.trim();o.tmp=t.trim();};
 const end=()=>{o.done=true;if(o.cb){const cb=o.cb;o.cb=null;cb((o.fin+' '+o.tmp).trim());}};r.onend=end;r.onerror=end;r.start();return o;}catch(e){return null;}}
function sttStop(o,cb){if(!o){cb('');return;}if(o.done){cb((o.fin+' '+o.tmp).trim());return;}o.cb=cb;try{o.r.stop();}catch(e){}setTimeout(()=>{if(o.cb){const c=o.cb;o.cb=null;c((o.fin+' '+o.tmp).trim());}},2500);}
// ---- traduction : moteur du navigateur s'il existe, sinon service public gratuit ----
const TRC=new Map();
async function trText(t,from,to){if(!t||from===to)return t;const k=from+'>'+to+':'+t;if(TRC.has(k))return TRC.get(k);let r=null;const sig=()=>(window.AbortSignal&&AbortSignal.timeout)?AbortSignal.timeout(6000):undefined;
 const lim=(p,ms)=>Promise.race([p,new Promise(res=>setTimeout(()=>res(null),ms))]);
 try{if(window.Translator&&Translator.create&&Translator.availability){const av=await lim(Translator.availability({sourceLanguage:from,targetLanguage:to}),1200);if(av==='available'){const tr=await lim(Translator.create({sourceLanguage:from,targetLanguage:to}),2000);if(tr)r=await lim(tr.translate(t),3000);}}}catch(e){r=null;}
 if(!r)try{const j=await(await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl='+from+'&tl='+to+'&q='+encodeURIComponent(t),{signal:sig()})).json();r=(j&&j[0]||[]).map(x=>x[0]).join('')||null;}catch(e){r=null;}
 if(!r)try{const j=await(await fetch('https://api.mymemory.translated.net/get?langpair='+from+'|'+to+'&q='+encodeURIComponent(t),{signal:sig()})).json();if(j&&+j.responseStatus===200&&j.responseData)r=j.responseData.translatedText||null;}catch(e){r=null;}
 if(r){TRC.set(k,r);if(TRC.size>200)TRC.delete(TRC.keys().next().value);}return r;}
// ---- fil des sous-titres ----
function feedAdd(o){let f=$('pttfeed');if(!f){f=document.createElement('div');f.id='pttfeed';f.setAttribute('aria-live','polite');document.body.appendChild(f);}
 o.at=Date.now();o.el=document.createElement('div');o.el.className='fm'+(o.mine?' me':'');f.appendChild(o.el);PTT.feed.push(o);while(f.children.length>3)f.firstChild.remove();if(PTT.feed.length>40)PTT.feed.shift();feedDraw(o);
 const el=o.el;setTimeout(()=>{el.classList.add('old');},14000);setTimeout(()=>{el.remove();},15000);}
function feedDraw(o){if(!o.el)return;const fl=FLAG[o.lg]||'';const shown=o.tr||o.tx;const tr=o.tr&&o.tr!==o.tx;
 o.el.innerHTML=`<b>${fl} ${pttEsc(o.nick)}</b> ${o.qp?'💬 ':o.mine?'🎙 ':''}<span class="ft">${pttEsc(shown)}</span>${o.wait?` <small class="fw">${L3('traduction…','translating…','traduciendo…')}</small>`:''}${tr?` <small class="fo" title="${pttEsc(o.tx)}">${L3('traduit','translated','traducido')}</small>`:''}`;
 if(tr){o.el.onclick=()=>{o.el.classList.toggle('orig');const s=o.el.querySelector('.ft');s.textContent=o.el.classList.contains('orig')?o.tx:o.tr;};}}
// ---- voix traduite (lecture de la traduction par la voix du téléphone) ----
function ttsSay(t){if(!t||me.vOff||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;const go=()=>{if(PTT.au||PTT.q.length){setTimeout(go,300);return;}try{const u=new SpeechSynthesisUtterance(t);u.lang=LOC[APP_LANG]||'fr-FR';const v=speechSynthesis.getVoices().filter(x=>x.lang&&x.lang.toLowerCase().startsWith(APP_LANG));if(v.length)u.voice=v.find(x=>/google|natural|premium|enhanced/i.test(x.name))||v[0];u.rate=1.05;speechSynthesis.speak(u);}catch(e){}};go();}
// mode « traduction » : seule la reconnaissance vocale écoute (pas d'enregistrement en même temps : sur Android,
// les deux se disputent le micro et l'un des deux reste muet). Le texte part, chacun le lit et l'entend traduit.
function trMode(){return me.vmode==='tr'&&!!SRC;}
function trStart(){if(PTT.rec||PTT.want)return;PTT.want=true;PTT.cancel=false;const o=sttStart();if(!o){PTT.want=false;pttToast(L3('La reconnaissance vocale ne marche pas sur ce navigateur : utilisez Chrome (Android) ou Safari (iPhone).','Speech recognition does not work in this browser: use Chrome (Android) or Safari (iPhone).','El reconocimiento de voz no funciona en este navegador: usa Chrome (Android) o Safari (iPhone).'),4500);return;}
 PTT.rec={state:'recording',tr:1,stop(){this.state='inactive';const d=(Date.now()-PTT.t0)/1000;PTT.rec=null;PTT.stt=null;pttBtn(false);
  sttStop(o,tx=>{tx=String(tx||'').replace(/\s+/g,' ').trim().slice(0,300);if(PTT.cancel)return;if(!tx){pttToast(d<0.8?L3('Maintenez le bouton 🎙 enfoncé pendant que vous parlez.','Keep holding 🎙 while you talk.','Mantén pulsado 🎙 mientras hablas.'):L3('Je n\'ai rien compris : parlez plus près du téléphone et réessayez.','I didn\'t catch that: speak closer to the phone and try again.','No he entendido nada: habla más cerca del teléfono y vuelve a intentarlo.'),3500);return;}
   const C=CL;if(!C||!C.r)return;const id=Math.random().toString(36).slice(2,10);C.r.emit('vt',{id,nick:(me.nick||'Joueur').slice(0,16),lg:APP_LANG,tx,say:1}).then(()=>pttToast(L3('✓ Envoyé : chacun l\'entend dans sa langue','✓ Sent: everyone hears it in their language','✓ Enviado: cada uno lo oye en su idioma'),1600)).catch(()=>pttToast(L3('Envoi impossible : vérifiez votre connexion.','Could not send: check your connection.','No se pudo enviar: revisa tu conexión.')));feedAdd({nick:me.nick||L3('Moi','Me','Yo'),lg:APP_LANG,tx,mine:true});});}};
 PTT.stt=o;PTT.t0=Date.now();pttBtn(true);PTT.to=setTimeout(()=>{pttStop();},15000);}
async function pttStart(){if(trMode()){trStart();return;}if(PTT.rec||PTT.want)return;if(!pttOK()){pttToast(L3('Le micro n\'est pas disponible sur ce navigateur.','The microphone is not available in this browser.','El micrófono no está disponible en este navegador.'));return;}
 PTT.want=true;PTT.cancel=false;let st;$('ptt').classList.add('arm');
 try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});}catch(err){PTT.want=false;$('ptt').classList.remove('arm');pttToast(L3('Micro refusé : autorisez le micro pour 3Bet-poker dans les réglages du téléphone.','Microphone blocked: allow the microphone for 3Bet-poker in your phone settings.','Micrófono bloqueado: permite el micrófono para 3Bet-poker en los ajustes del teléfono.'),4200);return;}
 $('ptt').classList.remove('arm');if(!PTT.want||!pttOn()){st.getTracks().forEach(t=>t.stop());PTT.want=false;return;}
 const mt=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(m=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(m))||'';
 let r;try{r=new MediaRecorder(st,Object.assign({audioBitsPerSecond:24000},mt?{mimeType:mt}:{}));}catch(e){try{r=new MediaRecorder(st);}catch(e2){st.getTracks().forEach(t=>t.stop());PTT.want=false;pttToast(L3('Enregistrement impossible sur ce navigateur.','Recording is not possible in this browser.','No se puede grabar en este navegador.'));return;}}
 PTT.rec=r;PTT.st=st;PTT.chunks=[];PTT.t0=Date.now();if(PTT.au)PTT.au.volume=0.25;const stt=PTT.stt=null;
 r.ondataavailable=ev=>{if(ev.data&&ev.data.size)PTT.chunks.push(ev.data);};
 r.onstop=()=>{st.getTracks().forEach(t=>t.stop());const d=(Date.now()-PTT.t0)/1000,bl=new Blob(PTT.chunks,{type:r.mimeType||mt||'audio/webm'});PTT.rec=null;PTT.st=null;PTT.stt=null;pttBtn(false);if(PTT.au)PTT.au.volume=1;
  if(PTT.cancel||!bl.size){sttStop(stt,()=>{});return;}if(d<0.6){sttStop(stt,()=>{});pttToast(L3('Maintenez le bouton 🎙 enfoncé pendant que vous parlez.','Keep holding 🎙 while you talk.','Mantén pulsado 🎙 mientras hablas.'));return;}
  const id=Math.random().toString(36).slice(2,10);pttSend(bl,d,id);
};
 r.start(250);pttBtn(true);PTT.to=setTimeout(()=>{pttStop();pttToast(L3('15 secondes maximum par message.','15 seconds max per message.','15 segundos como máximo por mensaje.'));},15000);}
function pttStop(cancel){PTT.want=false;clearTimeout(PTT.to);if(cancel)PTT.cancel=true;if(PTT.rec&&PTT.rec.state!=='inactive')try{PTT.rec.stop();}catch(e){}}
function pttBtn(on){const b=$('ptt');if(!b)return;b.classList.toggle('rec',on);b.querySelector('.pl').textContent=on?L3('Je parle…','Talking…','Hablando…'):me.micOff?L3('Micro coupé','Mic off','Micro apagado'):(L3('Parler','Talk','Hablar')+(trMode()?' 🌍':''));if(on&&navigator.vibrate)try{navigator.vibrate(20);}catch(e){}}
function pttSend(bl,d,id){if(bl.size>100000){pttToast(L3('Message trop long, faites plus court.','Message too long, keep it shorter.','Mensaje demasiado largo, hazlo más corto.'));return;}const C=CL;if(!C||!C.r)return;const fr=new FileReader();
 fr.onload=()=>{if(CL!==C)return;C.r.emit('v',{cid:clCid,id,lg:APP_LANG,nick:(me.nick||'Joueur').slice(0,16),a:String(fr.result),d:Math.round(d*10)/10}).then(()=>pttToast(L3('✓ Message vocal envoyé à la table','✓ Voice message sent to the table','✓ Mensaje de voz enviado a la mesa'),1400)).catch(()=>pttToast(L3('Envoi impossible : vérifiez votre connexion.','Could not send: check your connection.','No se pudo enviar: revisa tu conexión.')));};fr.readAsDataURL(bl);}
const pttNick=d=>String(d&&d.nick||'Joueur').replace(/\s+/g,' ').trim().slice(0,16)||'Joueur';
const pttLg=d=>(['fr','en','es'].includes(d&&d.lg)?d.lg:'fr');
function pttIn(d){if(!d||typeof d.a!=='string'||d.a.length>140000||!/^data:audio\/[a-z0-9.+-]+[;,]/i.test(d.a)||!/;base64,/.test(d.a.slice(0,80)))return;
 const nick=pttNick(d);if(me.vOff||PTT.mute.has(pttKey(nick))||!pttOn())return;
 PTT.q.push({nick,a:d.a});if(PTT.q.length>4)PTT.q.shift();pttPlay();}
// sous-titre d'un message vocal reçu
function pttTx(d){if(!d||typeof d.tx!=='string'||!pttOn())return;const nick=pttNick(d),lg=pttLg(d),tx=d.tx.replace(/\s+/g,' ').trim().slice(0,300);if(!tx||me.vOff||PTT.mute.has(pttKey(nick)))return;
 const o={nick,lg,tx,wait:lg!==APP_LANG};feedAdd(o);if(lg===APP_LANG){if(d.say&&me.vtts!==false)ttsSay(nick+' : '+tx);return;}
 trText(tx,lg,APP_LANG).then(t=>{o.wait=false;if(t)o.tr=t;feedDraw(o);if(t&&(d.say?me.vtts!==false:me.vtts))ttsSay(nick+' : '+t);});}
// phrases rapides : chacun les lit dans sa langue, traduction parfaite
function qpIn(d){if(!d||!pttOn())return;const nick=pttNick(d),t=qpTxt(String(d.k||''),APP_LANG);if(!t||PTT.mute.has(pttKey(nick)))return;feedAdd({nick,lg:pttLg(d),tx:t,qp:1});if(window.SND)try{SND.play('chip',0);}catch(e){}
 if(MT&&MT.seats)MT.seats.forEach((x,j)=>{if(x&&pttKey(x.name)===pttKey(nick)){const e=document.querySelector(`#mseats .ms[data-j="${j}"]`);if(e){e.classList.add('spk');setTimeout(()=>e.classList.remove('spk'),1800);}}});}
function qpOpen(){let el=$('qpset');if(!el){el=document.createElement('div');el.id='qpset';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
 el.setAttribute('aria-label',L3('Phrases rapides','Quick messages','Frases rápidas'));
 el.innerHTML=`<div class="pts"><div class="pth"><b>💬 ${L3('Phrases rapides','Quick messages','Frases rápidas')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div><p class="note">${L3('Chaque joueur la lit dans sa langue.','Each player reads it in their own language.','Cada jugador la lee en su idioma.')}</p><div class="qpg">${QP.map(q=>`<button type="button" class="qpb" data-k="${q[0]}">${pttEsc(qpTxt(q[0],APP_LANG))}</button>`).join('')}</div></div>`;
 el.classList.add('on');el.querySelector('[data-x]').onclick=()=>el.classList.remove('on');
 el.querySelectorAll('.qpb').forEach(b=>b.onclick=()=>{const now=Date.now();if(now-PTT.qpAt<1500)return;PTT.qpAt=now;const C=CL;if(!C||!C.r)return;const k=b.dataset.k;C.r.emit('qp',{k,nick:(me.nick||'Joueur').slice(0,16),lg:APP_LANG}).catch(()=>{});feedAdd({nick:me.nick||L3('Moi','Me','Yo'),lg:APP_LANG,tx:qpTxt(k,APP_LANG),qp:1,mine:true});el.classList.remove('on');});}
const SILENT='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
function pttEl(){if(!PTT.el){try{PTT.el=new Audio();PTT.el.preload='auto';PTT.el.setAttribute('playsinline','');}catch(e){PTT.el=null;}}return PTT.el;}
document.addEventListener('pointerdown',()=>{if(PTT.unl||!CL)return;PTT.unl=1;const a=pttEl();if(a&&!PTT.au){try{a.src=SILENT;a.play().catch(()=>{PTT.unl=0;});}catch(e){PTT.unl=0;}}
 try{if(window.speechSynthesis&&window.SpeechSynthesisUtterance){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u);}}catch(e){}},true);
function pttPlay(){if(PTT.au||!PTT.q.length)return;const x=PTT.q.shift();let au=pttEl();try{if(!au)au=new Audio();au.onended=au.onerror=null;au.src=x.a;au.volume=1;}catch(e){return;}PTT.au=au;const tok=PTT.tok=(PTT.tok||0)+1;if(PTT.rec)au.volume=0.25;
 let done=false;const end=()=>{if(done||PTT.tok!==tok)return;done=true;if(PTT.au===au)PTT.au=null;pttSpk(x.nick,false);pttPlay();};au.onended=end;au.onerror=end;setTimeout(end,17000);
 pttSpk(x.nick,true);au.play().catch(()=>{done=true;PTT.au=null;pttSpk(x.nick,false);PTT.blocked=x;pttToast(L3(`🔊 ${x.nick} a parlé : touchez l'écran pour l'écouter`,`🔊 ${x.nick} sent a voice message: tap the screen to listen`,`🔊 ${x.nick} ha hablado: toca la pantalla para escucharlo`),5000);});}
document.addEventListener('pointerdown',e=>{if(!PTT.blocked||(e.target&&e.target.closest&&e.target.closest('#pttw')))return;const x=PTT.blocked;PTT.blocked=null;PTT.q.unshift(x);pttPlay();},true);
function pttSpk(nick,on){let s=$('pttsp');if(!s){s=document.createElement('div');s.id='pttsp';s.setAttribute('aria-live','polite');document.body.appendChild(s);}
 document.querySelectorAll('#mseats .ms.spk').forEach(e=>e.classList.remove('spk'));document.querySelectorAll('#tv .tvs').forEach(e=>e.classList.toggle('spk',!!on&&pttKey(e.dataset.n)===pttKey(nick)));
 if(!on){s.classList.remove('on');return;}const T=MT;if(T&&T.seats)T.seats.forEach((x,j)=>{if(x&&pttKey(x.name)===pttKey(nick)){const e=document.querySelector(`#mseats .ms[data-j="${j}"]`);if(e)e.classList.add('spk');}});
 s.innerHTML='';const i=document.createElement('span');i.className='wv';i.innerHTML='<i></i><i></i><i></i><i></i>';const n=document.createElement('b');n.textContent=nick;const m=document.createElement('button');m.type='button';m.textContent=L3('🔇 Couper','🔇 Mute','🔇 Silenciar');m.setAttribute('aria-label',L3('Couper le son de ','Mute ','Silenciar a ')+nick);
 m.onclick=()=>{pttMute(nick,true);if(PTT.au){PTT.au.pause();PTT.au.onended&&PTT.au.onended();}PTT.q=PTT.q.filter(y=>pttKey(y.nick)!==pttKey(nick));pttToast(L3(`🔇 Vous n'entendez plus ${nick}. Réglages : bouton 🔊`,`🔇 ${nick} is muted. Settings: 🔊 button`,`🔇 ${nick} silenciado. Ajustes: botón 🔊`),3000);};
 s.append(i,n,document.createTextNode(L3(' parle',' is talking',' está hablando')),m);s.classList.add('on');}
function pttMute(nick,on){const k=pttKey(nick);if(on)PTT.mute.add(k);else PTT.mute.delete(k);try{localStorage.setItem('hu-vmute',JSON.stringify([...PTT.mute].slice(-60)));}catch(e){}}
function pttSet(){let el=$('pttset');if(!el){el=document.createElement('div');el.id='pttset';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
 el.setAttribute('aria-label',L3('Vocal','Voice','Voz'));
 const T=MT;const P=T&&T.seats?T.seats.filter((x,j)=>j>0&&x&&!x.bot&&x.name).map(x=>x.name):[];
 const row=(id,on,t,s)=>`<label class="ptr"><span><b>${t}</b><small>${s}</small></span><input type="checkbox" id="${id}"${on?' checked':''}></label>`;
 el.innerHTML=`<div class="pts"><div class="pth"><b>🎙 ${L3('Vocal de la table','Table voice chat','Voz de la mesa')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div>
 <p class="note">${L3('Maintenez le bouton <b>🎙 Parler</b> pendant que vous parlez, relâchez pour envoyer : tous les joueurs de la table vous entendent.','Hold <b>🎙 Talk</b> while you speak and release to send: every player at the table hears you.','Mantén pulsado <b>🎙 Hablar</b> mientras hablas y suelta para enviar: todos los jugadores de la mesa te oyen.')}</p>
 ${row('pt-mic',!me.micOff,L3('Mon micro','My microphone','Mi micrófono'),me.micOff?L3('Coupé : personne ne vous entend','Off: nobody can hear you','Apagado: nadie te oye'):L3('Actif quand vous maintenez 🎙','On while you hold 🎙','Activo mientras mantienes 🎙'))}
 ${row('pt-all',!me.vOff,L3('Entendre les autres','Hear other players','Oír a los demás'),me.vOff?L3('Tous les joueurs sont coupés','All players are muted','Todos los jugadores silenciados'):L3('Les messages se lisent tout seuls','Messages play automatically','Los mensajes se reproducen solos'))}
 <h4>${L3('Quand j\'appuie sur 🎙','When I hold 🎙','Cuando mantengo 🎙')}</h4>
 <label class="ptr"><span><b>🗣 ${L3('Ma voix','My voice','Mi voz')}</b><small>${L3('Les autres entendent votre vraie voix. Idéal entre amis qui parlent la même langue.','Others hear your real voice. Best with friends who speak the same language.','Los demás oyen tu voz real. Ideal entre amigos que hablan el mismo idioma.')}</small></span><input type="radio" name="ptmode" value="voice"${me.vmode!=='tr'?' checked':''}></label>
 <label class="ptr"><span><b>🌍 ${L3('Traduction','Translation','Traducción')}</b><small>${SRC?L3('Le téléphone écrit ce que vous dites. Chaque joueur le lit et l\'entend dans sa langue, avec la voix du téléphone.','Your phone writes down what you say. Each player reads and hears it in their own language, with the phone\'s voice.','El teléfono escribe lo que dices. Cada jugador lo lee y lo oye en su idioma, con la voz del teléfono.'):L3('Pas disponible sur ce navigateur : utilisez Chrome (Android) ou Safari (iPhone).','Not available in this browser: use Chrome (Android) or Safari (iPhone).','No disponible en este navegador: usa Chrome (Android) o Safari (iPhone).')}</small></span><input type="radio" name="ptmode" value="tr"${me.vmode==='tr'?' checked':''}${SRC?'':' disabled'}></label>
 ${row('pt-tts',me.vtts!==false,L3('Lire les messages traduits à voix haute','Read translated messages aloud','Leer en voz alta los mensajes traducidos'),L3('Quand un joueur utilise « Traduction », votre téléphone lit son message dans votre langue','When a player uses “Translation”, your phone reads their message in your language','Cuando un jugador usa «Traducción», tu teléfono lee su mensaje en tu idioma'))}
 <h4>${L3('Couper un joueur','Mute a player','Silenciar a un jugador')}</h4>${P.length?P.map((n,i)=>{const m=PTT.mute.has(pttKey(n));return`<div class="ptp${m?' m':''}"><span>${m?'🔇':'🔊'} ${pttEsc(n)}</span><button type="button" class="chip" data-i="${i}">${m?L3('Réactiver','Unmute','Reactivar'):L3('Couper le son','Mute','Silenciar')}</button></div>`;}).join(''):`<p class="note">${L3('Aucun autre joueur à la table pour l\'instant.','No other players at the table yet.','Todavía no hay otros jugadores en la mesa.')}</p>`}
 <p class="note pts-n">${L3('Les sous-titres utilisent la reconnaissance vocale du téléphone (Google ou Apple) et un service de traduction en ligne.','Subtitles use your phone\'s speech recognition (Google or Apple) and an online translation service.','Los subtítulos usan el reconocimiento de voz del teléfono (Google o Apple) y un servicio de traducción en línea.')}</p></div>`;
 el.classList.add('on');el.querySelector('[data-x]').onclick=()=>el.classList.remove('on');
 $('pt-mic').onchange=e=>{me.micOff=!e.target.checked;saveMe();pttUI();pttSet();};$('pt-all').onchange=e=>{me.vOff=!e.target.checked;saveMe();if(me.vOff){PTT.q=[];if(PTT.au){PTT.au.pause();PTT.au.onended&&PTT.au.onended();}}pttUI();pttSet();};
 el.querySelectorAll('input[name=ptmode]').forEach(x=>x.onchange=()=>{me.vmode=x.value;saveMe();pttToast(x.value==='tr'?L3('🌍 Traduction : maintenez 🎙, parlez, relâchez.','🌍 Translation: hold 🎙, speak, release.','🌍 Traducción: mantén 🎙, habla, suelta.'):L3('🗣 Ma voix : maintenez 🎙, parlez, relâchez.','🗣 My voice: hold 🎙, speak, release.','🗣 Mi voz: mantén 🎙, habla, suelta.'),2600);pttUI();});$('pt-tts').onchange=e=>{me.vtts=e.target.checked;saveMe();if(me.vtts)ttsSay(L3('Voix traduite activée','Translated voice on','Voz traducida activada'));};
 el.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const n=P[+b.dataset.i];pttMute(n,!PTT.mute.has(pttKey(n)));pttSet();});}
// ================= Mode Télé : la télé affiche la table, chaque téléphone garde ses cartes =================
// la télé rejoint la salle comme simple spectateur : elle ne reçoit que l'état public de la table (cartes cachées chiffrées)
const TV={r:null,code:null,d:null,v:-1,ep:-1,at:0,iv:null,lock:null,last:''};
function tvOpen(code){let el=$('tv');if(!el){el=document.createElement('div');el.id='tv';el.setAttribute('role','dialog');el.setAttribute('aria-label',L3('Mode Télé','TV mode','Modo TV'));document.body.appendChild(el);}
 el.classList.add('on');document.body.classList.add('tvon');if(code)tvJoin(String(code));else tvAsk();}
function tvAsk(msg){const el=$('tv');el.innerHTML=`<div class="tvask"><div class="tvlogo">RAW<span>3</span>BET <small>📺 ${L3('Mode Télé','TV mode','Modo TV')}</small></div>
 <p>${L3('La télé affiche la table pour tout le monde. Chaque joueur garde ses cartes et ses boutons sur son téléphone.','The TV shows the table to everyone. Each player keeps their cards and buttons on their phone.','La tele muestra la mesa a todos. Cada jugador tiene sus cartas y botones en su teléfono.')}</p>
 <ol><li>${L3('Sur un téléphone, créez une partie entre amis.','On a phone, create a game with friends.','En un teléfono, crea una partida entre amigos.')}</li><li>${L3('Tapez ici le code de la table (4 chiffres).','Type the table code here (4 digits).','Escribe aquí el código de la mesa (4 cifras).')}</li><li>${L3('Branchez cet écran sur la télé (câble HDMI, Chromecast, AirPlay) ou ouvrez cette page directement sur le navigateur de la télé.','Connect this screen to the TV (HDMI cable, Chromecast, AirPlay) or open this page in the TV\'s own browser.','Conecta esta pantalla a la tele (cable HDMI, Chromecast, AirPlay) o abre esta página en el navegador de la tele.')}</li></ol>
 <form id="tvf" class="tvf"><input id="tvc" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="1234" aria-label="${L3('Code de la table','Table code','Código de la mesa')}"><button class="big b-gold" type="submit">${L3('Afficher la table','Show the table','Mostrar la mesa')}</button></form>
 ${msg?`<p class="tverr">${msg}</p>`:''}<button type="button" class="tvx" id="tvx">✕ ${L3('Quitter le mode Télé','Exit TV mode','Salir del modo TV')}</button></div>`;
 $('tvf').onsubmit=e=>{e.preventDefault();const c=$('tvc').value.replace(/\D/g,'');if(c.length<3){$('tvc').focus();return;}tvJoin(c);};$('tvx').onclick=tvClose;setTimeout(()=>{const i=$('tvc');if(i)i.focus();},50);}
async function tvJoin(code){const el=$('tv');TV.code=code;TV.d=null;TV.v=-1;TV.ep=-1;el.innerHTML=`<div class="tvask"><div class="tvlogo">RAW<span>3</span>BET <small>📺</small></div><p>${L3('Connexion à la table','Connecting to table','Conectando con la mesa')} <b>${pttEsc(code)}</b>…</p></div>`;
 try{history.replaceState(null,'','#tv-'+code);}catch(e){}
 if(TV.r){try{TV.r.leave();}catch(e){}TV.r=null;}
 const room=await getRoom();if(!room){tvAsk(L3('Pas de connexion au serveur de jeu.','Can\'t reach the game server.','No hay conexión con el servidor de juego.'));return;}
 let r;try{r=await room.join('c-'+code);}catch(e){tvAsk(L3('Pas de connexion au serveur de jeu. Vérifiez internet.','Can\'t reach the game server. Check your internet connection.','No hay conexión con el servidor de juego. Revisa internet.'));return;}
 if(TV.code!==code){try{r.leave();}catch(e){}return;}TV.r=r;
 r.on('s',m=>{if(TV.r===r)tvSnap(m.data);});
 r.on('v',m=>{if(TV.r!==r||!m.data||me.vOff)return;const d=m.data;if(typeof d.a!=='string'||d.a.length>140000||!/^data:audio\/[a-z0-9.+-]+[;,]/i.test(d.a))return;const nick=pttNick(d);if(PTT.mute.has(pttKey(nick)))return;PTT.q.push({nick,a:d.a});if(PTT.q.length>4)PTT.q.shift();pttPlay();});
 r.on('vt',m=>{if(TV.r!==r||!m.data)return;const d=m.data;if(typeof d.tx!=='string')return;const nick=pttNick(d),lg=pttLg(d),tx=d.tx.replace(/\s+/g,' ').trim().slice(0,300);if(!tx)return;const o={nick,lg,tx,wait:lg!==APP_LANG};feedAdd(o);if(lg!==APP_LANG)trText(tx,lg,APP_LANG).then(t=>{o.wait=false;if(t)o.tr=t;feedDraw(o);});});
 r.on('qp',m=>{if(TV.r!==r||!m.data)return;const d=m.data,t=qpTxt(String(d.k||''),APP_LANG);if(t)feedAdd({nick:pttNick(d),lg:pttLg(d),tx:t,qp:1});});
 r.onPeers(c=>{if(TV.r!==r)return;TV.peers=c.peers.filter(p=>!p.sameTab&&p.presence&&p.presence.app==='club1').map(p=>String(p.presence.nick||'').slice(0,16));if(!TV.d)tvDraw();});
 try{r.presence({app:'tv1'});}catch(e){}
 clearInterval(TV.iv);TV.iv=setInterval(()=>{if(TV.r!==r)return;tvTick();},500);
 try{if(navigator.wakeLock&&!TV.lock)TV.lock=await navigator.wakeLock.request('screen');}catch(e){}
 tvDraw();}
async function tvSnap(m){if(!m||typeof m.p!=='string'||typeof m.s!=='string'||m.p.length>900000)return;let d;try{d=JSON.parse(m.p);}catch(e){return;}if(!d||!d.T||!Array.isArray(d.T.seats))return;
 const ep=d.ep||0;if(ep<TV.ep||(ep===TV.ep&&d.v<=TV.v&&d.g===(TV.d&&TV.d.g)))return;
 const hj=d.T.seats.findIndex(x=>x&&x.rem===null&&!x.bot),hs=hj>=0?d.T.seats[hj].spk:null;if(!hs||!hs.x)return;
 if(TV.hk&&TV.hk!==hs.x&&ep<=TV.ep)return;
 let ok=false;try{ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await clMpVerKey(hs),ub64(m.s),new TextEncoder().encode(m.p));}catch(e){}if(!ok)return;
 TV.hk=hs.x;TV.ep=ep;TV.v=d.v;TV.at=Date.now();TV.d=d;TV.T=JSON.parse(JSON.stringify(d.T),(k,v)=>v&&v.__set?new Set(v.__set):v);tvDraw();}
function tvClose(){const el=$('tv');if(el){el.classList.remove('on');el.innerHTML='';}document.body.classList.remove('tvon');clearInterval(TV.iv);if(TV.r){try{TV.r.leave();}catch(e){}}TV.r=null;TV.code=null;TV.d=null;PTT.q=[];if(PTT.au)PTT.au.pause();
 try{if(TV.lock){TV.lock.release();TV.lock=null;}}catch(e){}try{if(document.fullscreenElement)document.exitFullscreen();}catch(e){}try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}const f=$('pttfeed');if(f)f.hidden=true;}
const TVACT={f:()=>L3('Couché','Fold','Se retira'),k:()=>L3('Parole','Check','Pasa'),c:()=>L3('Suit','Call','Iguala'),r:()=>L3('Relance','Raise','Sube')};
function tvDraw(){const el=$('tv');if(!el||!el.classList.contains('on')||!TV.code)return;const T=TV.T,esc=pttEsc,url=(location.origin+location.pathname).replace(/index\.html$/,'').replace(/^https?:\/\//,'');
 const head=`<div class="tvh"><div class="tvlogo sm">RAW<span>3</span>BET</div><div class="tvi" id="tvi"></div><div class="tvj">${L3('Rejoindre','Join','Unirse')} : <b>${esc(url)}</b> · ${L3('code','code','código')} <b class="tvcode">${esc(TV.code)}</b></div><div class="tvbtn"><button type="button" id="tvfs" title="${L3('Plein écran','Full screen','Pantalla completa')}">⛶</button><button type="button" id="tvsnd" title="${L3('Son','Sound','Sonido')}">${me.vOff?'🔇':'🔊'}</button><button type="button" id="tvq" title="${L3('Quitter','Exit','Salir')}">✕</button></div></div>`;
 let body='';
 if(!T||!T.s){const P=TV.peers||[];body=`<div class="tvwait"><h2>${L3('En attente du lancement de la partie','Waiting for the game to start','Esperando a que empiece la partida')}</h2><p>${L3('Les joueurs rejoignent la table avec le code','Players join the table with code','Los jugadores se unen a la mesa con el código')} <b class="tvcode">${esc(TV.code)}</b></p><div class="tvpl">${P.length?P.map(n=>`<span>${esc(n||'?')}</span>`).join(''):`<span class="note">${L3('Aucun joueur détecté pour l\'instant','No players detected yet','Aún no se detectan jugadores')}</span>`}</div></div>`;}
 else body=tvTable(T);
 el.innerHTML=head+body;
 $('tvq').onclick=tvClose;$('tvsnd').onclick=()=>{me.vOff=!me.vOff;saveMe();if(me.vOff){PTT.q=[];if(PTT.au)PTT.au.pause();}tvDraw();};
 $('tvfs').onclick=()=>{try{if(document.fullscreenElement)document.exitFullscreen();else el.requestFullscreen({navigationUI:'hide'}).catch(()=>{});}catch(e){}};tvTick();tvFit();}
function tvPot(s){return(s.contrib||[]).reduce((a,b)=>a+(b||0),0);}
function tvTable(T){const s=T.s,N=T.seats.length,esc=pttEsc,done=s.phase==='done'&&s.res;const r=done?s.res:null;
 const winners=new Set();if(r)for(const p of r.pots)for(const w of p.win)winners.add(w);
 // les sièges autour d'une ellipse, le créateur en bas
 const seats=T.seats.map((x,j)=>{if(!x)return'';const a=Math.PI/2+2*Math.PI*j/N,px=50+44*Math.cos(a),py=47+40*Math.sin(a);
  const fold=s.folded&&s.folded[j],dealt=s.dealt&&s.dealt.includes(j),turn=s.phase==='bet'&&s.toAct===j&&!x.out,win=winners.has(j);
  let last=null;if(s.log)for(let k=s.log.length-1;k>=0;k--){const e=s.log[k];if(e.p===j&&e.st===s.street){last=e;break;}}
  const tag=x.out?'':fold?TVACT.f():s.allin&&s.allin[j]?L3('Tapis','All-in','All-in'):last&&TVACT[last.a]?(last.a==='r'&&last.lvl===0&&!s.street?L3('Mise','Bet','Apuesta'):TVACT[last.a]()):'';
  const hole=s.hole&&s.hole[j];const cards=x.out||!dealt?'':hole?hole.map(c=>cardEl(c)).join(''):fold?'':cardEl(null)+cardEl(null);
  const hn=hole&&s.board&&s.board.length>=3&&!fold?(()=>{try{const b=best5(hole.concat(s.board));return describe(b.v,b.five);}catch(e){return'';}})():'';
  const bet=s.bet&&s.bet[j]&&s.phase==='bet'?`<div class="tvbet" style="left:${50+30*Math.cos(a)}%;top:${50+25*Math.sin(a)}%">${fmt(s.bet[j])}</div>`:'';
  return `${bet}<div class="tvs${fold?' fold':''}${x.out?' out':''}${turn?' turn':''}${win?' win':''}" data-n="${esc(x.name)}" style="left:${px}%;top:${py}%">
   <div class="tvcards${hole?' up':''}">${cards}</div>
   <div class="tvp">${+x.lv>0&&!x.bot?`<b class="tvlv">⭐${+x.lv}</b>`:''}<div class="tvav">${turn&&s.turnAt?`<i class="tvtm" data-t="${s.turnAt}" data-l="${(T.rules&&T.rules.tm)||60}"></i>`:''}${FACES.svg(x.av)}</div><div class="tvpl2"><b>${esc(x.name)}</b><span>${x.out?(x.place?L3(x.place+'e',x.place===1?'1st':x.place===2?'2nd':x.place===3?'3rd':x.place+'th',x.place+'º'):'—'):fmt(x.stack)}</span></div>${s.btn===j?'<i class="tvd">D</i>':''}</div>
   ${tag?`<div class="tvtag${win?' w':''}">${win?L3('Gagne','Wins','Gana'):tag}</div>`:win?`<div class="tvtag w">${L3('Gagne','Wins','Gana')}</div>`:''}${hn?`<div class="tvhn">${esc(hn)}</div>`:''}</div>`;}).join('');
 const board=[0,1,2,3,4].map(k=>s.board&&s.board[k]!=null?cardEl(s.board[k]):'<div class="cd slot"></div>').join('');
 let res='';if(r){try{const p0=r.pots[0],w=p0.win,nm=j=>esc(T.seats[j].name);const ww=w.map(nm).join(' & ');
  let hn='';if(r.sd&&r.sc&&w.length){const b=best5(s.hole[w[0]].concat(s.board));hn=describe(r.sc[w[0]],b.five);}
  res=`<div class="tvres"><b>🏆 ${ww}</b> ${w.length>1?L3('se partagent','split','se reparten'):L3('remporte','wins','gana')} <b>${fmt(r.T)}</b>${hn?` · ${esc(hn)}`:''}</div>`;}catch(e){res='';}}
 let over='';if(T.over){const win=T.seats.find(x=>x&&!x.out&&!T.over.ended);over=`<div class="tvover"><h2>${T.over.ended?L3('Fin de la partie','Game over','Fin de la partida'):`🏆 ${esc(win?win.name:'')}`}</h2><p>${T.over.ended?'':L3('remporte le tournoi','wins the tournament','gana el torneo')}</p></div>`;}
 return `<div class="tvt"><div class="tvfelt"><div class="tvmid"><div class="tvpot">${L3('Pot','Pot','Bote')} <b>${fmt(done?r.T||tvPot(s):tvPot(s))}</b></div><div class="tvboard">${board}</div>${res}</div></div>${seats}</div>${over}`;}
function tvTick(){const T=TV.T,i=$('tvi');if(i&&T&&T.s){const s=T.s;i.innerHTML=`${L3('Blindes','Blinds','Ciegas')} <b>${fmt(s.sb)}/${fmt(s.bb)}</b> · ${L3('Main','Hand','Mano')} <b>${s.h}</b>${Date.now()-TV.at>20000?` · <span class="tvlost">${L3('en attente de l\'hôte…','waiting for the host…','esperando al anfitrión…')}</span>`:''}`;}
 for(const e of document.querySelectorAll('#tv .tvtm')){const left=Math.max(0,+e.dataset.l-(Date.now()-+e.dataset.t)/1000);e.style.setProperty('--p',Math.min(1,left/+e.dataset.l));}}
function tvFit(){const el=$('tv');if(!el)return;const t=el.querySelector('.tvt');if(!t)return;const k=Math.min(innerWidth/1280,innerHeight/720);el.style.setProperty('--k',k);}
addEventListener('resize',()=>{if(TV.code)tvFit();});
// le bouton « Télé » pour les joueurs : explique comment afficher la table
function tvHelp(){const C=CL;if(!C)return;let el=$('tvhelp');if(!el){el=document.createElement('div');el.id='tvhelp';el.className='pttsheet';el.setAttribute('role','dialog');document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.classList.remove('on');};}
 const url=(location.origin+location.pathname).replace(/index\.html$/,''),direct=url+'#tv-'+C.code;
 el.innerHTML=`<div class="pts"><div class="pth"><b>📺 ${L3('Afficher la table sur la télé','Show the table on the TV','Mostrar la mesa en la tele')}</b><button type="button" class="x" data-x="1" aria-label="${L3('Fermer','Close','Cerrar')}">✕</button></div>
 <p>${L3('Sur la télé, ou un ordinateur branché à la télé, ouvrez :','On the TV, or a computer connected to the TV, open:','En la tele, o un ordenador conectado a la tele, abre:')}</p><p class="tvurl"><b>${pttEsc(direct.replace(/^https?:\/\//,''))}</b></p>
 <p>${L3('ou ouvrez l\'appli, touchez <b>📺 Mode Télé</b> et tapez le code','or open the app, tap <b>📺 TV mode</b> and type the code','o abre la app, toca <b>📺 Modo TV</b> y escribe el código')} <b class="tvcode">${pttEsc(C.code)}</b>.</p>
 <p class="note">${L3('La télé montre la table, le tableau et les gains à tout le monde. Vos cartes restent sur votre téléphone : la télé ne les voit jamais, sauf si vous les montrez. Les messages vocaux sortent aussi sur la télé.','The TV shows the table, the board and the winnings to everyone. Your cards stay on your phone: the TV never sees them unless you show them. Voice messages also play on the TV.','La tele muestra la mesa, las cartas comunitarias y las ganancias a todos. Tus cartas se quedan en tu teléfono: la tele nunca las ve, salvo si las enseñas. Los mensajes de voz también suenan en la tele.')}</p>
 <button type="button" class="big b-gold" id="tvcopy">${L3('Copier le lien','Copy link','Copiar enlace')}</button></div>`;
 el.classList.add('on');el.querySelector('[data-x]').onclick=()=>el.classList.remove('on');
 $('tvcopy').onclick=async e=>{try{await navigator.clipboard.writeText(direct);e.target.textContent='✓';}catch(_){}};}
// ouverture directe par le lien …/#tv-1234
function tvBoot(){const m=/^#tv-(\d{3,6})$/.exec(location.hash||'');if(m)setTimeout(()=>tvOpen(m[1]),300);}
if(document.readyState==='complete')tvBoot();else addEventListener('load',tvBoot);

{const b=$('hub-tv');if(b)b.onclick=()=>tvOpen();}
// ================= salle : tables permanentes en ligne (Sit & Go et cash game), payées en euros fictifs =================
const SALE_SP=[['st',3,'Super turbo','Super turbo','Súper turbo'],['tu',5,'Turbo','Turbo','Turbo'],['re',10,'Régulier','Regular','Normal']];
const SALE_LV=CLS_L('10/20,15/30,25/50,50/100,75/150,100/200,150/300,200/400,300/600,400/800,600/1200,800/1600',5);
const SALE=(()=>{const L=[];for(const n of[2,6,10])for(const sp of SALE_SP)for(const buy of[0,100,200,500,1000])L.push({id:`s${n}${sp[0]}${buy}`,cash:0,n,sp,lvM:sp[1],buy});
 for(const n of[2,6])for(const t of BK_TIERS.slice(0,4))L.push({id:`c${n}${t[0]}`,cash:1,n,bl:[t[1],t[2]],tier:t,buy:t[2]*100});
 // tables avec robots : la partie démarre tout de suite, un joueur qui arrive prend la place d'un robot
 for(const n of[6,10])for(const t of BK_TIERS.slice(0,3))L.push({id:`b${n}${t[0]}`,cash:1,bots:1,lv:'mix',n,bl:[t[1],t[2]],tier:t,buy:t[2]*100});
 for(const lv of['deb','reg','exp','pro'])for(const t of BK_TIERS.slice(0,3))L.push({id:`b6${t[0]}${lv}`,cash:1,bots:1,lv,n:6,bl:[t[1],t[2]],tier:t,buy:t[2]*100});
 // Sit & Go avec robots : tête-à-tête, Expresso (3 joueurs), 6 max et 10, pour chaque niveau d'IA
 for(const n of[2,3,6,10])for(const lv of['mix','deb','reg','exp','pro']){const sp=n===3?SALE_SP[0]:SALE_SP[1];L.push({id:`r${n}${lv}`,cash:0,bots:1,lv,n,sp,lvM:sp[1],buy:100,stack:n===3?500:1500});}return L;})();
const salS=P=>({pid:'custom',seats:P.n,seatMode:'draw',cave:100,pay:'auto',stack:P.stack||1500,lvM:P.cash?0:P.lvM,speed:8,anteT:'bb',lvs:SALE_LV});
const salR=P=>({price:0,rbp:0,rb:0,rbLv:0,ao:false,tm:P.cash?25:P.lvM<=3?15:20});
const salFmt=n=>n===2?L3('Tête-à-tête','Heads-up','Cara a cara'):n===3?'Expresso':n+' max';
const salName=P=>P.cash?`Cash game ${salFmt(P.n)} · ${bkTn(P.tier)}`:`Sit & Go ${salFmt(P.n)} · ${L3(P.sp[2],P.sp[3],P.sp[4])}`;
const salPaid=P=>clPaid({pay:'auto'},P.n);
function salInfo(P){const L=(LOB.tables||[]).filter(t=>t.cat===P.id),wait=L.filter(t=>!t.started&&t.joinable).sort((a,b)=>(b.n||0)-(a.n||0))[0]||null,run=L.filter(t=>t.started);
 const sit=P.cash?run.filter(t=>t.joinable).sort((a,b)=>(b.n||0)-(a.n||0))[0]||null:null;
 return{wait,run,sit,reg:wait?Math.min(P.n,+wait.n||0):0,seated:run.reduce((a,t)=>a+(+t.n||0),0),hum:run.reduce((a,t)=>a+(t.hm!=null?+t.hm:+t.n||0),0)};}
const SAL_WAIT=120000,SAL_BOTW=20000;
function salAuto(){const C=CL;if(!C||!C.pre||!C.host||C.started||MT||C.autoT)return;const H=clHuman().length,need=C.pre.bots?1:C.pre.cash?2:C.pre.n;const dl=C.pre.bots&&!C.pre.cash&&H<C.pre.n?SAL_BOTW:1500;
 const go=fill=>{C.autoAt=Date.now()+dl;C.autoT=setTimeout(()=>{C.autoT=null;if(CL!==C||C.started||MT)return;const h=clHuman().length;if(!fill&&h<need)return;C.bots=fill?Math.max(0,need-h):0;C.tabOn=false;clubNewGame();},dl);};
 if(H>=need)go(false);}
async function salJoin(P){needNick();if(CL&&CL.pre&&CL.pre.id===P.id){CL.tabOn=true;ctabUI();return;}
 if(CL&&!confirm(L3('Quitter votre table actuelle pour celle-ci ?','Leave your current table for this one?','¿Dejar tu mesa actual por esta?')))return;if(CL)clubLeave(true);
 if(!bkReg(P)){saleUI();return;}
 const I=salInfo(P),w=P.cash?(I.sit||I.wait):I.wait;await lobbyJoin();
 if(w)await clubEnter(String(w.code),false,P);
 else{const code=String(10000+Math.floor(Math.random()*90000));try{sessionStorage.setItem('hu-chost-'+code,'1');localStorage.setItem('hu-chost-'+code,'1');}catch(e){}await clubEnter(code,true,P);}
 if(!CL){bkUnreg();saleUI();return;}CL.tabOn=true;try{lobbySoon();ctabUI();}catch(e){}saleUI();try{bkUI();}catch(e){}}
function saleUI(){const el=$('sale-l');if(!el)return;const F=Object.assign({t:'all',n:0,sp:'all',p:-1,sort:'reg'},me.saleF||{}),b=bkLoad();if(F.t==='c'||F.t==='b'){F.sp='all';F.p=-1;}
 const sel=(k,o)=>`<label class="sal-sl${F[k]!=null&&String(F[k])!==String(o[0][0])?' on':''}"><select data-sfs="${k}" aria-label="${String(o[0][1]).replace(/^\S+ /,'')}">${o.map(x=>`<option value="${x[0]}"${String(F[k])===String(x[0])?' selected':''}>${x[1]}</option>`).join('')}</select></label>`;const chip=(k,v,l)=>`<button type="button" class="chip" data-sf="${k}" data-sv="${v}" aria-pressed="${String(F[k])===String(v)}">${l}</button>`;
 let L=SALE.filter(P=>(!P.bots||!F.lv||F.lv==='all'||F.t!=='b'||P.lv===F.lv)&&(F.t==='all'||(F.t==='b'?!!P.bots:F.t==='c'?(!!P.cash&&!P.bots):(!P.cash&&!P.bots)))&&(!+F.n||P.n===+F.n)&&(F.sp==='all'||(!P.cash&&P.sp[0]===F.sp))&&(+F.p<0||(P.cash?false:P.buy===+F.p)));
 if(F.sp!=='all'||+F.p>=0)L=L.filter(P=>!P.cash);
 const I=new Map(L.map(P=>[P.id,salInfo(P)]));
 const key={reg:P=>-(I.get(P.id).reg*10+I.get(P.id).seated)*1e6+P.buy,pu:P=>P.buy,pd:P=>-P.buy,n:P=>P.n*1e6+P.buy}[F.sort]||(P=>P.buy);L.sort((a,c)=>key(a)-key(c));
 const mine=CL&&CL.pre?CL.pre.id:(b.reg&&b.reg.cat);
 el.innerHTML=`<div class="sal-bk">💰 ${L3('Votre bankroll','Your bankroll','Tu bankroll')}${L3(' :',':',':')} <b>${eurF(b.bal)}</b> ${L3('fictifs','(play money)','ficticios')} ${bkRefHTML(b)}</div>
 <div class="sal-f"><div class="sal-seg">${chip('t','all',L3('Tout','All','Todo'))}${chip('t','s','Sit & Go')}${chip('t','c','Cash')}${chip('t','b',L3('🤖 Robots','🤖 Bots','🤖 Bots'))}</div>
 ${F.t==='b'?`<div class="sal-lvp"><small>${L3('Choisissez le niveau des robots :','Choose the bots\' level:','Elige el nivel de los bots:')}</small><div>${['all','deb','reg','exp','pro','mix'].map(l=>`<button type="button" class="sal-lvc lv-${l}" data-sf="lv" data-sv="${l}" aria-pressed="${(F.lv||'all')===l}">${l==='all'?L3('Tous','All','Todos'):SAL_LV[l]()[0]}</button>`).join('')}</div></div>`:''}<div class="sal-sel">
 ${sel('n',[[0,L3('👥 Taille','👥 Size','👥 Tamaño')],[2,L3('Tête-à-tête','Heads-up','Cara a cara')],[6,'6 max'],[10,L3('Table de 10','10 players','Mesa de 10')],...(F.t==='b'?[[3,'Expresso']]:[])])}
 ${F.t==='c'||F.t==='b'?'':sel('sp',[['all',L3('⏱ Vitesse','⏱ Speed','⏱ Velocidad')],...SALE_SP.map(s=>[s[0],`${L3(s[2],s[3],s[4])} · ${s[1]} min`])])+sel('p',[[-1,L3('💶 Prix','💶 Price','💶 Precio')],...[0,100,200,500,1000].map(a=>[a,eurBuy(a)])])}
 ${sel('sort',[['reg',L3('↕ Plus remplies','↕ Fullest','↕ Más llenas')],['pu',L3('↕ Prix ↑','↕ Price ↑','↕ Precio ↑')],['pd',L3('↕ Prix ↓','↕ Price ↓','↕ Precio ↓')],['n',L3('↕ Joueurs','↕ Players','↕ Jugadores')]])}</div></div>
 <div class="sal-l">${L.map(P=>{const i=I.get(P.id),me1=mine===P.id,pool=P.buy*P.n;
  const fm=P.n===2?L3('Tête-à-tête','Heads-up','Cara a cara'):P.n===3?'Expresso':P.n+' max',ttl=P.cash?`${fm} · ${bkTn(P.tier)}`:`${fm} · ${L3(P.sp[2],P.sp[3],P.sp[4])}`;
  const sub=P.cash?`${L3('cave','buy-in','entrada')} ${eurF(P.bl[1]*100)}`:`⏱ ${L3('blindes','blinds','ciegas')} ${P.lvM} min${P.buy?` · 🏆 ${L3('à gagner','to win','a ganar')} ${eurF(pool)}`:''}${i.run.length?` · ${i.run.length} ${L3('en cours','running','en curso')}`:''}`;
  const cnt=P.bots&&!P.cash?(i.wait?`${i.reg}/${P.n}`:''):P.bots?(i.run.length?`${i.hum} · 🤖 ${Math.max(0,i.seated-i.hum)}`:''):P.cash?(i.seated?String(i.seated):''):`${i.reg}/${P.n}`;
  return`<div class="sal-r${me1?' mine':''}${i.reg||i.seated?' live':''}${P.bots?' bot lv-'+(P.lv||'mix'):''}">${P.bots?salLvB(P.lv):''}<div class="sal-t"><span class="sal-tag ${P.cash?'c':'s'}">${P.cash?'CASH':'SNG'}</span>${P.bots?'<span class="sal-tag b">🤖</span>':''} ${ttl}</div><span class="sal-n">${cnt?'👤 '+cnt:''}</span><div class="sal-d"><span class="sal-p">${P.cash?eurBl(P.bl):(P.buy?L3('Entrée ','Entry ','Entrada '):'')+eurBuy(P.buy)}</span> · ${sub}</div><button type="button" class="sal-btn" data-sj="${P.id}">${me1?L3('Ma table','My table','Mi mesa'):P.cash?L3('S\'asseoir','Sit','Sentarse'):L3('S\'inscrire','Register','Inscribirse')}</button></div>`;}).join('')||`<p class="note">${L3('Aucune table pour ces filtres.','No table for these filters.','Ninguna mesa con estos filtros.')}</p>`}</div>
 <p class="note">🤖 ${L3('Tables « avec robots » (sans coach). En cash game, la partie démarre tout de suite : chaque joueur qui arrive prend la place d\'un robot, et un robot se rassoit quand un joueur part. En Sit & Go (tête-à-tête, Expresso, 6 max, 10), la partie démarre 20 secondes après votre inscription : d\'autres joueurs peuvent vous rejoindre, et des robots prennent les places libres.','“With bots” tables (no coach). In cash games, the game starts right away: each player who arrives takes a bot\'s seat, and a bot sits back down when a player leaves. In Sit & Go (heads-up, Expresso, 6-max, 10), the game starts 20 seconds after you register: other players can join you, and bots take the empty seats.','Mesas «con bots» (sin coach). En cash game, la partida empieza enseguida: cada jugador que llega ocupa el asiento de un bot, y un bot vuelve a sentarse cuando un jugador se va. En Sit & Go (cara a cara, Expresso, 6 max, 10), la partida empieza 20 segundos después de tu inscripción: otros jugadores pueden unirse y los bots ocupan los asientos libres.')}</p><p class="note">${L3('Un Sit & Go démarre dès que la table est complète. Le prix d\'entrée est pris sur votre bankroll ; vous pouvez vous désinscrire tant que la partie n\'a pas commencé.','A Sit & Go starts as soon as the table is full. The buy-in comes out of your bankroll; you can unregister until the game starts.','Un Sit & Go empieza en cuanto la mesa está completa. La entrada sale de tu bankroll; puedes darte de baja hasta que empiece la partida.')}</p>`;
 el.querySelectorAll('[data-sfs]').forEach(x=>x.onchange=()=>{me.saleF=Object.assign({},F,{[x.dataset.sfs]:x.value});saveMe();saleUI();});el.querySelectorAll('[data-sf]').forEach(x=>x.onclick=()=>{me.saleF=Object.assign({},F,{[x.dataset.sf]:x.dataset.sv});saveMe();saleUI();});
 el.querySelectorAll('[data-sj]').forEach(x=>x.onclick=()=>{const P=SALE.find(q=>q.id===x.dataset.sj);if(P)salJoin(P);});
 const r=$('bkref');if(r&&el.contains(r))r.onclick=()=>{bkRefill();saleUI();try{bkUI();}catch(e){}};}
// salle d'attente d'une table de la salle : pas de réglages, départ automatique
function salTab(){const C=CL,el=$('ctab');if(!C||!C.pre||!el||!el.classList.contains('on')||ctStarted())return;const P=C.pre,n=ctPlayers().length;
 const h=el.querySelector('.cth h2');if(h)h.textContent=salName(P);const sm=el.querySelector('.cth small');if(sm)sm.innerHTML=`🌍 ${L3('Salle','Lobby','Sala')} · ${P.cash?eurBl(P.bl):eurBuy(P.buy)}`;
 for(const id of['ct-go','ct-bot','ct-botm','ct-set']){const b=$(id);if(b)b.style.display='none';}
 const c=el.querySelector('.ctc');if(c)c.innerHTML=P.cash?`<b>${n>=2?L3('La partie commence…','Starting…','Empieza…'):L3('En attente d\'un 2ᵉ joueur','Waiting for a 2nd player','Esperando a un 2.º jugador')}</b><small>${L3('Votre cave','Your buy-in','Tu entrada')} : ${eurF(P.bl[1]*100)}. ${L3('La partie démarre dès qu\'un autre joueur s\'assoit.','The game starts as soon as another player sits down.','La partida empieza en cuanto otro jugador se sienta.')}</small>`
  :P.bots?(()=>{const s=C.autoAt?Math.max(0,Math.ceil((C.autoAt-Date.now())/1000)):0;if(C.salTm)clearTimeout(C.salTm);C.salTm=setTimeout(()=>{try{salTab();}catch(e){}},1000);return`<b>${Math.min(n,P.n)} ${L3('joueur(s) inscrit(s)','player(s) registered','jugador(es) inscrito(s)')} · ${SAL_LVN(P.lv)}</b><small>${s?L3(`Départ dans ${s} s : des robots prennent les places libres.`,`Starts in ${s}s: bots take the empty seats.`,`Empieza en ${s} s: los bots ocupan los asientos libres.`):L3('Départ imminent avec des robots aux places libres.','Starting soon with bots in the empty seats.','Empieza enseguida con bots en los asientos libres.')}${P.buy?' 🏆 '+eurF(P.buy*P.n):''}</small>`;})()
  :`<b>${Math.min(n,P.n)}/${P.n} ${L3('inscrits','registered','inscritos')}</b><small>${L3('La partie démarre automatiquement dès que la table est complète.','The game starts automatically as soon as the table is full.','La partida empieza automáticamente en cuanto la mesa está completa.')}${P.buy?' 🏆 '+eurF(P.buy*P.n):''}</small>`;
 const q=$('ct-q');if(q)q.textContent=P.cash?L3('Quitter la table (cave remboursée)','Leave the table (buy-in refunded)','Dejar la mesa (entrada devuelta)'):L3('Se désinscrire (remboursé)','Unregister (refunded)','Darse de baja (reembolsado)');}
{const _ct=ctabUI;ctabUI=function(){_ct();try{if(CL&&(CL.open||CL.pre))for(const id of['ct-bot','ct-botm']){const b=$(id);if(b)b.style.display='none';}salTab();}catch(e){}};}
// le créateur d'une table de la salle est parti avant le départ : le premier inscrit restant reprend la table
function salTakeover(){const C=CL;if(!C||!C.pre||C.host||MT||C.started)return;if(C.peers.some(p=>p.presence.host)){C.noHost=0;return;}
 if(!C.noHost)C.noHost=Date.now();if(Date.now()-C.noHost<4000){clearTimeout(C.toT);C.toT=setTimeout(()=>{if(CL===C)salTakeover();},4200);return;}
 const ids=[clCid,...C.peers.map(p=>p.presence.cid).filter(Boolean)].sort();if(ids[0]!==clCid)return;
 C.host=true;try{sessionStorage.setItem('hu-chost-'+C.code,'1');}catch(e){}clubPres();lobbyJoin().then(()=>lobbySoon());clubWaitUI();ctabUI();salAuto();}
