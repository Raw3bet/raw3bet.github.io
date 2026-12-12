const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu-me',JSON.stringify({nick:'X',av:'a2'}));});const p=await c.newPage();await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
await p.click('#hub-bank');await p.waitForTimeout(800);await p.screenshot({path:'t7/sale5.png'});await b.close();})();
