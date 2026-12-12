const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];for(const [u,loc,big] of [['http://localhost:8766/index.html','fr-FR',0],['http://localhost:8766/index.html','fr-FR',1],['http://localhost:8771/b_es/sa/index.html','es-ES',0]]){const c=await b.newContext({...devices['Galaxy S9+'],locale:loc,deviceScaleFactor:2,viewport:{width:360,height:740}});await c.addInitScript(big=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Joueur',nickSet:1,av:'a2',goldSeen:true,big:!!big}));},big);
const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(u);await p.waitForTimeout(2500);await p.click('.h-friends');await p.waitForTimeout(600);
await p.click('#fr-cp').catch(e=>errs.push('cp '+e.message));await p.waitForTimeout(300);
console.log(loc,big,'msg:',await p.evaluate(()=>document.getElementById('fr-msg')?.textContent),'overflow:',await p.evaluate(()=>[...document.querySelectorAll('#exo *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1;}).map(e=>e.className||e.tagName).slice(0,5)));
await p.screenshot({path:`t7/fr_card_${loc}_${big}.png`});await c.close();}
console.log('errs',errs);await b.close();})();
