const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const dlg=[];
const mk=async(n)=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});await c.addInitScript(([n])=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:n,av:n==='Julie'?'a2':'a4'}));},[n]);const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' PE '+e.message));p.on('dialog',d=>{dlg.push(n+': '+d.message().slice(0,90));d.accept();});await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);return p;};
const bal=p=>p.evaluate(()=>{const b=JSON.parse(localStorage.getItem('hu-bank')||'null');return b?b.bal+' reg='+JSON.stringify(b.reg):'none';});
const J=await mk('Julie'),H=await mk('Hugo');
for(const p of[J,H]){await p.click('#tb-bkb');await p.waitForTimeout(1500);}
console.log('rows',await J.$$eval('.sal-r',r=>r.length),'|',await J.$eval('#sale-l',e=>e.innerText.replace(/\s+/g,' ').slice(0,300)));
await J.screenshot({path:'/tmp/claude-0/s/645033915674/scratchpad/t7/sale1.png'});
// filtre : tête-à-tête, super turbo, 1 €
await J.selectOption('select[data-sfs="n"]','2');await J.selectOption('select[data-sfs="sp"]','st');await J.waitForTimeout(200);
console.log('filtered',await J.$$eval('.sal-r b',r=>r.map(x=>x.textContent).join(' | ')));
await J.click('[data-sj="s2st100"]');await J.waitForTimeout(3000);
console.log('J host?',await J.evaluate(()=>__m.CL&&__m.CL.host),'J',await bal(J),'ctab:',await J.evaluate(()=>{const e=document.getElementById('ctab');return e&&e.classList.contains('on')?e.innerText.replace(/\s+/g,' ').slice(0,200):'off'}));
await H.waitForTimeout(2500);await H.evaluate(()=>{try{saleUI()}catch(e){}});
console.log('H sees',await H.$eval('[data-sj="s2st100"]',e=>e.closest('.sal-r').innerText.replace(/\s+/g,' ')));
await H.click('[data-sj="s2st100"]');await H.waitForTimeout(6000);
console.log('started J',await J.evaluate(()=>!!(__m.MT&&__m.MT.pre)),'H',await H.evaluate(()=>!!(__m.MT&&__m.MT.pre)),'H',await bal(H));
const auto=()=>setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);f.mHuman(L.canRaise?'r':'c',L.max);}}catch(e){}},500);
await J.evaluate(auto);await H.evaluate(auto);
for(let i=0;i<40;i++){await J.waitForTimeout(3000);const o=await J.evaluate(()=>__m.MT&&__m.MT.over);if(o)break;}
await J.waitForTimeout(4000);
console.log('over',await J.evaluate(()=>JSON.stringify(__m.MT&&__m.MT.over)),await H.evaluate(()=>JSON.stringify(__m.MT&&__m.MT.over)));
console.log('J',await bal(J),'H',await bal(H));
await J.screenshot({path:'/tmp/claude-0/s/645033915674/scratchpad/t7/sale2.png'});
// cash : J s'assoit en NL2 6 max, H arrive
for(const p of[J,H]){await p.evaluate(()=>{const q=document.getElementById('quit');q.dataset.ok='1';q.click();});await p.waitForTimeout(2500);await p.evaluate(()=>{for(const id of['rp-x','rpx']){const x=document.getElementById(id);if(x)x.click();}document.querySelectorAll('.rp .x,#over .x').forEach(x=>x.click());});await p.waitForTimeout(500);console.log('view',await p.evaluate(()=>({game:document.getElementById('game').classList.contains('on'),lobby:document.getElementById('lobby').style.display,over:!!document.querySelector('#over.on')})));await p.evaluate(()=>{document.getElementById('over').classList.remove('on');showView('ch-open');saleUI();});await p.waitForTimeout(800);}
console.log('dbg',await J.evaluate(()=>{const e=document.querySelector('[data-sj="c2nl2"]')||document.querySelector('[data-sf="t"][data-sv="c"]');if(!e)return 'none '+JSON.stringify(JSON.parse(localStorage.getItem('hu-me')).saleF);const r=e.getBoundingClientRect();const top=document.elementFromPoint(r.x+5,r.y+5);return 'rect '+r.y+' top='+(top&&(top.id||top.className))+' CL='+!!__m.CL+' view='+[...document.querySelectorAll('.panel,.choice')].filter(x=>x.offsetParent).map(x=>x.id).join(',');}));await J.evaluate(()=>{const e=document.querySelector('[data-sf="t"][data-sv="c"]');e&&e.click();});await J.waitForTimeout(200);
await J.evaluate(()=>document.querySelector('[data-sj="c2nl2"]').click());await J.waitForTimeout(3000);console.log('J cash',await bal(J));
await H.evaluate(()=>{try{saleUI()}catch(e){}});await H.evaluate(()=>document.querySelector('[data-sj="c2nl2"]').click());await H.waitForTimeout(7000);
console.log('cash started',await J.evaluate(()=>!!(__m.MT&&__m.MT.eur)),await H.evaluate(()=>!!(__m.MT&&__m.MT.eur)));
await H.evaluate(auto);await J.evaluate(()=>setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);f.mHuman(L.toCall?'c':'k');}}catch(e){}},500));
await J.waitForTimeout(15000);await J.screenshot({path:'/tmp/claude-0/s/645033915674/scratchpad/t7/sale3.png'});
console.log('stacks',await J.evaluate(()=>__m.MT.seats.map(x=>x.name+':'+x.stack).join(' ')),'hist',await J.evaluate(()=>__m.MT.hist.slice(0,2).join(' / ')));
await H.evaluate(()=>{const q=document.getElementById('quit');q.click();});await H.waitForTimeout(3000);
console.log('H after leave',await bal(H));
console.log('dialogs',dlg);console.log('errs',errs.slice(0,10));await b.close();})();
