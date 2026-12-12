const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();for(const big of [false,true]){const c=await b.newContext({...devices['Galaxy S9+']});await c.addInitScript(([big])=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu-me',JSON.stringify({nick:'X',av:'a2',bigtxt:big,big:big}));},[big]);const p=await c.newPage();await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
if(big)await p.evaluate(()=>document.documentElement.classList.add('bigtxt'));
await p.click('#hub-bank');await p.waitForTimeout(800);await p.evaluate(()=>document.querySelector('.sal-l').scrollIntoView());await p.waitForTimeout(300);await p.screenshot({path:'t7/sal_'+(big?'big':'n')+'.png'});await c.close();}await b.close();})();
