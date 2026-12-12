const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();for(const big of[0,1]){const c=await b.newContext({...devices['iPhone 13'],locale:process.argv[4]||'fr-FR'});await c.addInitScript(big=>{localStorage.setItem('hu-me',JSON.stringify({nick:'Julie',av:'a2',big:!!big}));localStorage.setItem('hu-seen-ver','x');localStorage.setItem('hu-prog',JSON.stringify({xp:430,games:3}));},big);const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(process.argv[2]||'http://localhost:8766/index.html');await p.waitForTimeout(2500);
await p.evaluate(()=>{document.querySelectorAll('.wn-ov,#wnew,.upd-ov').forEach(x=>x.remove())});
await p.screenshot({path:'t7/h2_'+(process.argv[3]||'')+big+'.png',fullPage:true});
if(!big){await p.click('#tb-lg');await p.waitForTimeout(200);await p.screenshot({path:'t7/h2_lang.png'});}
console.log(big,'errs',errs, await p.evaluate(()=>document.body.scrollHeight));await c.close();}await b.close();})();
