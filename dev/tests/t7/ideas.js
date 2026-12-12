const {chromium}=require('playwright');const U=process.argv[2]||'http://localhost:8766/';(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:360,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:process.argv[3]||'fr-FR'});const p=await c.newPage();const errs=[],dlg=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{dlg.push(d.message());d.accept('X');});
await p.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');});
await p.goto(U);await p.waitForTimeout(2600);
console.log('nick modal',await p.isVisible('#nickm'));await p.screenshot({path:'t7/i_nick.png'});
await p.fill('#nickm-i','L');await p.click('#nickm-ok');console.log('err msg',await p.textContent('#nickm-e'));
await p.fill('#nickm-i','Léa');await p.click('#nickm-ok');await p.waitForTimeout(300);console.log('nick',await p.evaluate(()=>JSON.parse(localStorage.getItem('hu-me')).nick),'modal gone',!(await p.$('#nickm')));
console.log('miss rows',await p.$$eval('.miss-r',a=>a.map(x=>x.innerText.replace(/\s+/g,' ')).join(' | ')));
await p.evaluate(()=>{const P=progLoad();P.games+=2;P.tot.ok+=20;P.exo={gagne:{best:10,runs:1,ok:10,n:10}};P.grades.push({t:Date.now(),g:15,f:'hu',n:12});progStore(P);homeCard();});await p.waitForTimeout(300);
const xp0=await p.evaluate(()=>progLoad().xp);console.log('claimable',(await p.$$('[data-mc]')).length);
for(let k=0;k<4;k++){const x=await p.$('[data-mc]');if(!x)break;await x.click();await p.waitForTimeout(250);}
if(await p.$('#miss-bonus')){await p.click('#miss-bonus');await p.waitForTimeout(200);}
console.log('xp gained',(await p.evaluate(()=>progLoad().xp))-xp0,await p.$$eval('.miss-ok',a=>a.length));
await p.evaluate(()=>document.getElementById('miss').scrollIntoView());await p.screenshot({path:'t7/i_miss.png'});
await p.evaluate(()=>exoOpen());await p.waitForTimeout(300);console.log('hard disabled',await p.$eval('#ex-hard',e=>e.disabled));await p.screenshot({path:'t7/i_exo.png'});
await p.click('#ex-hard');await p.waitForTimeout(400);console.log('timer',await p.isVisible('#ex-tm'));await p.waitForTimeout(2200);console.log('timer w',await p.$eval('#ex-tm',e=>e.style.width));
await p.click('.ex-o');await p.waitForTimeout(300);console.log('fb',(await p.textContent('#ex-fb')).slice(0,40));
await p.click('#ex-x').catch(()=>{});await p.waitForTimeout(300);
await p.click('#ex-grid');await p.waitForTimeout(300);const cnt=async()=>p.$$eval('.hg-c.on',a=>a.length);console.log('BTN on',await cnt());
for(const pos of ['UTG','HU']){await p.click(`[data-hp="${pos}"]`);await p.waitForTimeout(200);console.log(pos,'on',await cnt(),await p.textContent('.hg-sum'));}
await p.click('.hg-c >> nth=14');console.log('info',await p.textContent('#hg-i'));await p.screenshot({path:'t7/i_grid.png'});
await p.click('#hg-x');await p.waitForTimeout(200);await p.evaluate(()=>exoClose());
await p.evaluate(()=>showView('ch-reg'));await p.waitForTimeout(500);console.log('since',await p.textContent('.pf-since'),'| hands',await p.$$eval('.pf-hands .hlr',a=>a.length),(await p.textContent('.pf-hands')).slice(0,60));
await p.evaluate(()=>showView('ch-rules'));await p.waitForTimeout(300);console.log('rules grid btn',await p.isVisible('#rules-grid'));
console.log('dialogs',dlg,'errs',errs);await b.close();})();
