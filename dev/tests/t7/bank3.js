const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:'Testeur',av:'a2',mode:'t',fmt:'hu'}));});const p=await c.newPage();const errs=[],dl=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{dl.push(d.message().slice(0,80));d.accept();});
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
const bal=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('hu-bank')||'{}').bal);
await p.click('[data-go="ch-solo"]');await p.waitForTimeout(400);
console.log('box:',await p.$eval('#bankbox',e=>e.innerText.replace(/\s+/g,' ')));
await p.click('[data-buy="500"]');await p.waitForTimeout(300);console.log('box5:',await p.$eval('#bankbox',e=>e.innerText.replace(/\s+/g,' ').slice(0,200)));
await p.screenshot({path:'/tmp/claude-0/s/645033915674/scratchpad/t7/bank3a.png'});
await p.click('#bot');await p.waitForTimeout(1500);console.log('after start',await bal(),'buyin',await p.evaluate(()=>__m.MT&&__m.MT.buyin));
await p.evaluate(()=>{__m.MT.seats[1].stack=30;});await p.evaluate(()=>setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);f.mHuman(L.canRaise?'r':'c',L.max);}}catch(e){}},300));
for(let i=0;i<60;i++){await p.waitForTimeout(2000);if(await p.evaluate(()=>__m.MT&&__m.MT.over))break;}
await p.waitForTimeout(1500);console.log('over',await p.evaluate(()=>JSON.stringify(__m.MT&&__m.MT.over)),'bal',await bal(),'hist',await p.evaluate(()=>__m.MT&&__m.MT.hist[0]));
await p.evaluate(()=>{const q=document.getElementById('quit');q.dataset.ok='1';q.click();delete q.dataset.ok;});await p.waitForTimeout(1500);
await p.evaluate(()=>{const o=document.getElementById('over');if(o)o.classList.remove('on');showView('ch-solo');});await p.evaluate(()=>[...document.querySelectorAll('#modes button')].find(x=>/Cash/.test(x.textContent)).click());await p.waitForTimeout(400);
console.log('cash box:',await p.$eval('#bankbox',e=>e.innerText.replace(/\s+/g,' ').slice(0,260)));
await p.evaluate(()=>document.getElementById('bot').click());await p.waitForTimeout(2500);console.log('cash bal',await bal());
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/C.est parti/.test(x.textContent));b&&b.click();});await p.waitForTimeout(800);await p.screenshot({path:'/tmp/claude-0/s/645033915674/scratchpad/t7/bank3b.png'});
console.log('dialogs',dl,'errs',errs);await b.close();})();
