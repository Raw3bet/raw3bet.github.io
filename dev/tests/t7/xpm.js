const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const e=[];
const URL=process.argv[2]||'http://localhost:8766/index.html';
for(const [xp,lab] of [[0,'niveau 1'],[1500,'niveau 5+'],[20000,'niveau 12+']]){
const c=await b.newContext({...devices['Galaxy S9+'],locale:process.env.LOC||'fr-FR'});
await c.addInitScript(x=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Léa',nickSet:1,av:'a2',goldSeen:true,skill:'deb'}));localStorage.setItem('hu-prog',JSON.stringify({xp:x}));},xp);
const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto(URL);await p.waitForTimeout(1500);
const lv=await p.evaluate(()=>lvlOf(progLoad().xp).n);
const out={};
for(const sk of ['deb','reg','exp','pro','mix']){out[sk]=await p.evaluate(sk=>{const p0=progLoad().xp;const R=progRecord({fmt:'m6',mode:'t',skill:sk,place:1,N:6,win:true,itm:true,hands:30},[]);const g=R.xp;const p1=progLoad();p1.xp=p0;progStore(p1);return g+(R.adv?' (conseil)':'');},sk);}
console.log(lab,'(lvl '+lv+')',JSON.stringify(out));
const fr=await p.evaluate(()=>{const R=progRecord({fmt:'m6',mode:'t',skill:'deb',place:1,N:6,win:true,itm:true,hands:30},[]);return R.det.map(d=>d[0]+' '+d[1]).join(' | ')+' || '+R.adv;});console.log('  det:',fr);
const club=await p.evaluate(()=>{const R=progRecord({fmt:'m6',club:true,mode:'t',skill:'exp',place:1,N:6,win:true,itm:true,hands:30},[]);return R.xp;});console.log('  club',club);
await p.evaluate(()=>showView('ch-solo'));await p.waitForTimeout(300);
console.log('  écran:',await p.$eval('#skxp',x=>x.innerText).catch(()=>'none'));
if(xp===1500)await p.screenshot({path:'t7/xpm.png',fullPage:false});
console.log('  quick gone',await p.evaluate(()=>{showView(null);return !document.querySelector('.hq');}));
await c.close();}
console.log('errs',e);await b.close();})();
