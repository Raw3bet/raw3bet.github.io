const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
for(const [u,loc] of [['http://localhost:8766/','fr-FR'],['http://localhost:8771/b_en/sa/','en'],['http://localhost:8771/b_es/sa/','es']]){
const p=await b.newPage({viewport:{width:390,height:844},locale:loc});const errs=[];p.on('pageerror',e=>errs.push(e.message));
p.on('dialog',d=>d.accept('Testeur'));
await p.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu_prog_test','1')});
await p.goto(u);await p.waitForTimeout(1500);
await p.evaluate(()=>{const g=document.getElementById('gold');if(g)g.remove();});
await p.click('#hub-rules');await p.waitForTimeout(400);
const r=await p.$$eval('#ch-rules .rlc',L=>L.map(e=>Math.round(e.getBoundingClientRect().height)));
const tie=await p.$eval('#ch-rules',e=>[...e.querySelectorAll('p.note')].map(x=>x.textContent.slice(0,40)).join(' | '));
console.log(loc,'card heights',r.join(','),'\n ',tie);
await p.locator('#ch-rules .rk').screenshot({path:'t7/rules_'+loc+'.png'});
console.log(' errs',errs);await p.close();}
await b.close();})();
