const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1,locale:'fr-FR'});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu-me',JSON.stringify({nick:'Julie',av:'a2',mode:'t',gold:1}));});const J=await c.newPage();J.on('pageerror',e=>errs.push(e.message));J.on('dialog',d=>d.accept());
await J.goto('http://localhost:8766/');await J.waitForTimeout(1000);await J.click('[data-go="ch-amis"]');await J.click('#ccreate');await J.waitForTimeout(1500);
await J.evaluate(()=>{const ct=document.getElementById('ctab');if(ct)ct.classList.remove('on');__m.CL.tabOn=false;});
await J.click('#cstre');await J.waitForTimeout(300);await J.screenshot({path:'str_ed.png'});
await J.fill('#cse-st','20000');await J.fill('#cse-n','20');await J.selectOption('#cse-u','h');await J.selectOption('#cse-a','classic');await J.click('#cse-gen');
console.log('gen',(await J.inputValue('#cse-lv')).split('\n').slice(0,6).join(' | '));
await J.selectOption('#cse-p','3');await J.click('#cse-ok');await J.waitForTimeout(400);
console.log('sum',await J.evaluate(()=>document.querySelector('.clsum').innerText.replace(/\n/g,' ').slice(0,200)));
// cash
await J.evaluate(()=>{const b=[...document.querySelectorAll('#cmode button')].find(x=>/Cash/.test(x.textContent));b.click();});await J.waitForTimeout(300);
await J.fill('#cbl1','3');await J.fill('#cbl2','6');await J.press('#cbl2','Tab');await J.waitForTimeout(300);
await J.evaluate(()=>{const b=[...document.querySelectorAll('#ccave button')].find(x=>/200 BB/.test(x.textContent));b.click();});await J.waitForTimeout(300);
console.log('cash',await J.evaluate(()=>document.querySelector('.mnysum').innerText));
await J.evaluate(()=>{const b=[...document.querySelectorAll('#cbots button')].find(x=>x.textContent==='2');b.click();});await J.waitForTimeout(200);
await J.click('#cstart');await J.waitForTimeout(3000);
console.log('game',await J.evaluate(()=>{const T=__m.MT;return JSON.stringify({cash:T.cash,bl:T.bl,cave:T.cave,stacks:T.seats.map(x=>x.stack),N:T.N});}));
console.log(errs);await b.close();})();
