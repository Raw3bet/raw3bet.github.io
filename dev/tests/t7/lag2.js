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
await J.evaluate(auto);await H.evaluate(()=>{window.LAT=[];let t0=0,key='';setInterval(()=>{try{const f=__mt().f,M=__m.MT;if(t0&&M.s&&(M.s.h+'.'+M.s.n)!==key){LAT.push(Date.now()-t0);t0=0;}if(!t0&&f.mMyTurn()){const L=f.mLegalFor(0);key=M.s.h+'.'+M.s.n;t0=Date.now();f.mHuman(L.toCall?'c':'k');}}catch(e){}},50);});
for(let k=0;k<4;k++){await J.waitForTimeout(15000);console.log('t',(k+1)*15,'hand',await J.evaluate(()=>__m.MT&&__m.MT.h),'snap',await J.evaluate(()=>__m.CL.last&&__m.CL.last.p.length),'lat',await H.evaluate(()=>LAT.splice(0).join(',')));}
console.log('hands',await J.evaluate(()=>__m.MT&&__m.MT.h));
console.log(errs.slice(0,10));await b.close();})();