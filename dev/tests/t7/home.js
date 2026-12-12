const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7']});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu-me',JSON.stringify({nick:'Julie',av:'a2'}));});const p=await c.newPage();await p.goto(process.argv[2]||'http://localhost:8766/index.html');await p.waitForTimeout(2500);
await p.evaluate(()=>{const u=document.getElementById('updbar')||document.querySelector('.upd');});
await p.screenshot({path:'/tmp/claude-0/s/645033915674/scratchpad/t7/home_'+(process.argv[3]||'a')+'.png',fullPage:true});await b.close();})();
