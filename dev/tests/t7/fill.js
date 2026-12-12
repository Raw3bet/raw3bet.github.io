const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu-me',JSON.stringify({nick:'Julie',av:'a2'}));});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.click('#hub-bank');await p.waitForTimeout(800);
await p.evaluate(()=>document.querySelector('[data-sj="s6tu100"]').click());await p.waitForTimeout(3000);
console.log('wait:',await p.$eval('#ctab .ctc',e=>e.innerText.replace(/\s+/g,' ')));
await p.screenshot({path:'/tmp/claude-0/s/645033915674/scratchpad/t7/fill1.png'});
await p.evaluate(()=>{__m.CL.t0-=118000;});await p.waitForTimeout(6000);
console.log('started',await p.evaluate(()=>__m.MT&&JSON.stringify({N:__m.MT.N,seats:__m.MT.seats.map(x=>x.name+(x.bot?'🤖':'')),pre:__m.MT.pre})));
console.log('bal',await p.evaluate(()=>{const b=JSON.parse(localStorage.getItem('hu-bank'));return b.bal+' '+JSON.stringify(b.reg)+' hist '+JSON.stringify(b.hist.slice(0,3))}));
// robots cash : faire perdre le tapis et voir le bouton
await p.evaluate(()=>{const q=document.getElementById('quit');q.dataset.ok='1';q.click();});await p.waitForTimeout(1500);
console.log('after quit bal',await p.evaluate(()=>{const b=JSON.parse(localStorage.getItem('hu-bank'));return b.bal+' '+JSON.stringify(b.reg)+' hist '+JSON.stringify(b.hist.slice(0,3))}));
console.log('errs',errs);await b.close();})();
