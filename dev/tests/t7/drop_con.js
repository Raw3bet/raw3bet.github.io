const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const ctx={};
const mk=async(n,h)=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});ctx[n]=c;await c.addInitScript(([n])=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:n,av:'a2',mode:'c'}));},[n]);const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' '+e.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:8766/index.html'+(h||''));await p.waitForTimeout(1500);return p;};
const J=await mk('Julie');await J.click('[data-go="ch-amis"]');await J.click('#ccreate');await J.waitForTimeout(1500);
const code=await J.evaluate(()=>__m.CL.code);const G={};for(const n of ['Hugo','Nadia','Paul']){const p=await mk(n,'#c-'+code);await p.evaluate(()=>{const b=document.querySelector('#invite button');b&&b.click();});await p.waitForTimeout(2500);G[n]=p;}
await J.evaluate(()=>{const b=document.getElementById('ct-go')||document.getElementById('cstart');b&&b.click();});await J.waitForTimeout(2000);
const auto=()=>setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);f.mHuman(L.toCall?'c':'k');}}catch(e){}},600);
for(const p of [J,...Object.values(G)])await p.evaluate(auto);
const st=()=>J.evaluate(()=>{const T=__m.MT;if(!T||!T.s)return '-';const s=T.s;return 'main '+s.h+' st '+s.street+' toAct '+s.toAct+' '+(T.seats[s.toAct]||{}).name+' away '+T.seats.map(x=>x.away?1:0).join('')+' mp '+T.seats.map(x=>x.mpFail||0).join('')+' | '+(T.hist||[])[0];});
const t0=Date.now();const log=async m=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',m,await st());
for(let i=0;i<4;i++){await J.waitForTimeout(5000);await log('normal');}
await ctx.Paul.setOffline(true);await log('PAUL OFFLINE');
for(let i=0;i<10;i++){await J.waitForTimeout(5000);await log('paul off');const v=await J.evaluate(()=>({con:[...document.querySelectorAll('.ava .con')].map(x=>x.className.replace('con ','')).join(','),w:(document.querySelector('.mwait')||{}).innerText||''}));console.log('   VIEW',JSON.stringify(v));if(v.w&&!global.sh){global.sh=1;await J.screenshot({path:'t7/con.png'});}}
await ctx.Paul.setOffline(false);await log('PAUL BACK');
for(let i=0;i<6;i++){await J.waitForTimeout(4000);await log('back');console.log('   PAUL:',await G.Paul.evaluate(()=>{const C=__m.CL;let X=null;try{X=typeof MPX!=='undefined'?MPX:null;}catch(e){}return JSON.stringify({host:C&&C.host,hostHere:C&&C.hostHere,rj:C&&C.rj,rc:C&&C.rc,sep:C&&C.sep,keys:!!(C&&C.keys&&C.keys.sk),mt:!!__m.MT,h:__m.MT&&__m.MT.s&&__m.MT.s.h,mpx:X?{g:X.g,h:X.h,err:X.err}:null});}));}
console.log('errs',errs.slice(0,5));await b.close();})();
