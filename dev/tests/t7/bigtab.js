const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
const c=await b.newContext({...devices['iPhone 13'],locale:'fr-FR'});
await c.addInitScript(()=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Jeanne',nickSet:1,av:'a2',big:1,pause:0,skill:'deb',gold:1}));});
const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{__m.mStart('m6');});
for(let i=0;i<40;i++){await p.waitForTimeout(500);if(await p.evaluate(()=>__mt().f.mMyTurn()))break;}
await p.waitForTimeout(600);
console.log(await p.evaluate(()=>({sy:scrollY,pb:document.getElementById('game').style.paddingBottom,acts:document.querySelector('.acts').offsetHeight})));
await p.screenshot({path:'t7/bigtab1.png'});await p.evaluate(()=>scrollTo(0,99999));await p.waitForTimeout(300);await p.screenshot({path:'t7/bigtab2.png'});
await p.evaluate(()=>{__m.mStop&&__m.mStop();showView('ch-rules');});await p.waitForTimeout(500);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/grille/i.test(x.textContent));b&&b.click();});await p.waitForTimeout(600);
const g=await p.$('.hg-gw');if(g){await g.scrollIntoViewIfNeeded();await p.screenshot({path:'t7/bigtab3.png'});console.log('cell',await p.evaluate(()=>document.querySelector('.hg-c').getBoundingClientRect().width));}
console.log('errs',errs);await b.close();})();
