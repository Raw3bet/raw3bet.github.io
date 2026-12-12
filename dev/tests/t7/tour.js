const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const U=process.argv[2]||'http://localhost:8766/index.html',L=U.includes('b_es')?'es-ES':U.includes('b_en')?'en-US':'fr-FR';
const c=await b.newContext({...devices['Galaxy S9+'],locale:L});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:'Sophie',nickSet:1,goldSeen:1}));localStorage.setItem('hu-seen-build','99999999999999');});
await p.goto(U);await p.waitForTimeout(1500);await p.evaluate(()=>document.querySelectorAll('.sanews').forEach(x=>x.remove()));await p.waitForTimeout(3500);
for(let i=0;i<5;i++){const on=await p.evaluate(()=>{const t=document.getElementById('tour');return t?t.querySelector('h3').textContent+' | '+t.querySelector('.tour-n').textContent:null;});console.log('step',i,on);if(!on)break;
 await p.screenshot({path:`t7/tour_${L.slice(0,2)}_${i}.png`});await p.click('.tour-x');await p.waitForTimeout(500);}
console.log('saved',await p.evaluate(()=>localStorage.getItem('hu-tour')));await p.reload();await p.waitForTimeout(5000);console.log('after reload tour?',await p.evaluate(()=>!!document.getElementById('tour')));
console.log('errs',errs);await b.close();})();
