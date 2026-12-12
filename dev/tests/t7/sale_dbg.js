const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu-me',JSON.stringify({nick:'X',av:'a2'}));});const p=await c.newPage();p.on('pageerror',e=>console.log('PE',e.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
await p.click('#hub-bank');await p.waitForTimeout(800);
const el=await p.$('[data-sf="t"][data-sv="c"]');console.log('chip',!!el,el&&await el.isVisible());
await p.evaluate(()=>{document.querySelector('[data-sf="t"][data-sv="c"]').click()});await p.waitForTimeout(300);
console.log(await p.$$eval('.sal-r',r=>r.map(x=>x.innerText.replace(/\s+/g,' ')).join('\n')));
await p.screenshot({path:'t7/sale5.png',fullPage:false});await b.close();})();
