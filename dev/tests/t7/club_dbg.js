const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
const mk=async(n,h)=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});await c.addInitScript(([n])=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:n,av:n==='Julie'?'a2':'a4'}));},[n]);const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' PE '+e.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:8766/index.html'+(h||''));await p.waitForTimeout(1200);return p;};
const J=await mk('Julie');await J.click('[data-go="ch-amis"]');await J.click('#ccreate');await J.waitForTimeout(1500);
const code=await J.evaluate(()=>__m.CL.code);console.log('code',code);
const H=await mk('Hugo','#c-'+code);await H.evaluate(()=>{const b=document.querySelector('#invite button');b&&b.click();});await H.waitForTimeout(3000);console.log('H in',await H.evaluate(()=>!!__m.CL));
// 2 bots via the visible button if any
for(let i=0;i<2;i++){const ok=await J.evaluate(()=>{const b=document.getElementById('ct-bot')||document.getElementById('cbots');if(b&&b.offsetParent){b.click();return b.id;}return null;});console.log('bot',ok);await J.waitForTimeout(400);}
await J.evaluate(()=>{const b=document.getElementById('ct-go')||document.getElementById('cstart');b&&b.click();});await J.waitForTimeout(3000);
const auto=()=>setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);f.mHuman(L.toCall?'c':'k');}}catch(e){}},800);
await J.evaluate(auto);await H.evaluate(auto);
await J.waitForTimeout(30000);
console.log('hands',await J.evaluate(()=>__m.MT&&__m.MT.h));
await J.click('#quit');await J.waitForTimeout(3000);
await H.waitForTimeout(2000);await H.screenshot({path:'H_end.png'});await J.screenshot({path:'J_end.png'});
console.log('states',await J.evaluate(()=>JSON.stringify(__m.MT&&__m.MT.over)),await H.evaluate(()=>JSON.stringify(__m.MT&&__m.MT.over)+' '+(__m.MT&&__m.MT.s&&__m.MT.s.phase)));console.log('H over:',await H.evaluate(()=>{const o=document.getElementById('over');return o&&o.classList.contains('on')?o.innerText.slice(0,600):'no overlay';}));
console.log('J reps',await J.evaluate(()=>JSON.parse(localStorage.getItem('hu-reps')||'[]').length),'H reps',await H.evaluate(()=>JSON.parse(localStorage.getItem('hu-reps')||'[]').length));
console.log("Hdbg",await H.evaluate(()=>{const T=__m.MT;let e=null;try{const c={fmt:T.fk,club:true,mode:"t",hands:T.s.h,gid:T.gid};progRecord(c,[]);}catch(x){e=x.message}return JSON.stringify({gid:T.gid,over:!!T.over,mtt:!!T.mtt,rep:T.reported,e,ctx:!!T.repCtx})}));
console.log('J prog',await J.evaluate(()=>localStorage.getItem('hu-prog')).then(s=>s&&s.slice(0,60)));
console.log(errs.slice(0,10));await b.close();})();
