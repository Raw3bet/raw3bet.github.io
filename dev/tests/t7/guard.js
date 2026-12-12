const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const dlg=[];
const mk=async(n,h,bank)=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});await c.addInitScript(([n,bank])=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:n,av:'a2',mode:'t',clubR:{price:10,rb:0}}));if(bank&&!localStorage.getItem('hu-bank'))localStorage.setItem('hu-bank',JSON.stringify({bal:bank,best:bank,n:0,hist:[]}));},[n,bank]);const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' PE '+e.message));p.on('dialog',d=>{dlg.push(n+': '+d.message().slice(0,120));d.accept();});await p.goto('http://localhost:8766/index.html'+(h||''));await p.waitForTimeout(1500);return p;};
const J=await mk('Julie');await J.click('[data-go="ch-amis"]');await J.click('#ccreate');await J.waitForTimeout(1500);
await J.evaluate(()=>{[...document.querySelectorAll('#cbank button')].find(x=>/Avec/.test(x.textContent)).click();});await J.waitForTimeout(500);
const code=await J.evaluate(()=>__m.CL.code);const H=await mk('Hugo','#c-'+code,300);await H.evaluate(()=>{const b=document.querySelector('#invite button');b&&b.click();});await H.waitForTimeout(4000);
console.log('dlg',dlg);console.log('Hugo in table?',await H.evaluate(()=>!!(__m.CL&&__m.CL.code)), 'bank',await H.evaluate(()=>localStorage.getItem('hu-bank')));
console.log('errs',errs);await b.close();})();
