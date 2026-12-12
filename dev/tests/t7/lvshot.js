const {chromium}=require('playwright');const U=process.argv[2]||'http://localhost:8766/';(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:360,height:900},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:process.argv[3]||'fr-FR'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept('T'));
await p.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Nico',av:'a3',goldSeen:true}));});
await p.goto(U);await p.waitForTimeout(1500);await p.evaluate(()=>{document.querySelectorAll('.saupd,.saupb').forEach(x=>x.remove());showView('ch-open');saleUI();});await p.waitForTimeout(300);
await p.click('.sal-seg [data-sv="b"]');await p.waitForTimeout(300);await p.evaluate(()=>document.querySelector('.sal-seg').scrollIntoView());await p.evaluate(()=>scrollBy(0,-70));await p.screenshot({path:'t7/lv1.png'});
await p.click('.sal-lvc[data-sv="exp"]');await p.waitForTimeout(300);console.log('exp rows',await p.$$eval('.sal-r',a=>a.map(x=>x.querySelector('.sal-lv b').textContent).join('|')));
await p.click('.sal-seg [data-sv="all"]');await p.waitForTimeout(300);console.log('all rows',await p.$$eval('.sal-r',a=>a.length));
console.log('errs',errs);await b.close();})();
