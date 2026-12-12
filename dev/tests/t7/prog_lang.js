const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();for(const l of ['en','es']){const c=await b.newContext({viewport:{width:360,height:780},locale:l});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{try{localStorage.setItem('hu-me',JSON.stringify({name:'Test',goldSeen:1}));localStorage.setItem('hu-seen-build','9');}catch(e){}});
await p.goto(`http://localhost:8771/b_${l}/sa/`);await p.waitForTimeout(1500);
await p.evaluate(()=>{document.querySelectorAll('.lxpop,#news,#nick').forEach(x=>x.remove());progUI();});await p.waitForTimeout(1200);
const txt=await p.evaluate(()=>{const e=document.getElementById('prog');return e?e.textContent:'NOPROG'});const fr=['XP au total','Écussons','Vos statistiques de jeu','Touchez un écusson','note moyenne','bonnes décisions','Vos dernières mains'].filter(w=>txt.includes(w));
console.log(l,txt.slice(0,160),'FR restant:',fr,'errs',errs);await p.screenshot({path:`t7/prog_${l}.png`});await c.close();}await b.close();})();
