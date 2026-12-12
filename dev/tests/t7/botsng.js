const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const e=[];
const mk=async(nick,av)=>{const c=await b.newContext({...devices['Galaxy S9+']});await c.addInitScript(([n,a])=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');if(!sessionStorage.getItem('x')){sessionStorage.setItem('x',1);localStorage.setItem('hu-me',JSON.stringify({nick:n,av:a,goldSeen:true,saleF:{t:'b'}}));}},[nick,av]);const p=await c.newPage();p.on('pageerror',x=>e.push(nick+': '+x.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.evaluate(()=>{showView('ch-open');saleUI();});await p.waitForTimeout(500);return p;};
const J=await mk('Julie','a2');
console.log('bot rows',await J.$$eval('.sal-r',a=>a.length));
await J.selectOption('select[data-sfs="n"]','3');await J.waitForTimeout(300);
console.log(await J.$$eval('.sal-r',a=>a.map(r=>r.innerText.replace(/\s+/g,' ')).join('\n')));await J.screenshot({path:'t7/botsng_list.png'});
// Julie s'inscrit à un 6 max Expert ; Hugo la rejoint pendant le compte à rebours
await J.selectOption('select[data-sfs="n"]','6');await J.click('.sal-lvc[data-sv="exp"]');await J.waitForTimeout(300);
const bal0=await J.evaluate(()=>bkLoad().bal);
await J.click('.sal-r [data-sj^="r6"]');await J.waitForTimeout(3000);
console.log('wait text',(await J.evaluate(()=>{const c=document.querySelector('#ctab .ctc');return c?c.innerText.replace(/\s+/g,' '):'none';})));
await J.screenshot({path:'t7/botsng_wait.png'});
const H=await mk('Hugo','a5');await H.waitForTimeout(3000);await H.selectOption('select[data-sfs="n"]','6');await H.click('.sal-lvc[data-sv="exp"]');await H.waitForTimeout(500);
console.log('Hugo sees',await H.$eval('.sal-r[class*="lv-exp"]',r=>r.innerText.replace(/\s+/g,' ')));
await H.click('.sal-r [data-sj="r6exp"]');await H.waitForTimeout(22000);
const st=async p=>p.evaluate(()=>{try{return __m.MT?__m.MT.seats.map(x=>x.bot?x.sk:'H:'+x.name).join(','):'noMT';}catch(err){return 'err '+err.message;}});
console.log('Julie seats',await st(J));console.log('Hugo seats',await st(H));
console.log('bal',bal0,'->',await J.evaluate(()=>bkLoad().bal),'stack',await J.evaluate(()=>__m.MT&&__m.MT.seats[0].stack));
// Expresso tête-à-tête seule
const K=await mk('Karim','a7');await K.selectOption('select[data-sfs="n"]','3');await K.click('.sal-lvc[data-sv="deb"]');await K.waitForTimeout(300);await K.click('.sal-r [data-sj="r3deb"]');await K.waitForTimeout(23000);
console.log('Karim expresso',await st(K),'stack',await K.evaluate(()=>__m.MT&&__m.MT.seats.map(s=>s.stack).join('/')),'speed',await K.evaluate(()=>__m.MT&&(__m.MT.lvM||__m.MT.speed)));
console.log('errs',e);await b.close();})();
