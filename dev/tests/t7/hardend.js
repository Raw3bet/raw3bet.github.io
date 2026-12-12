const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
for(const u of ['http://localhost:8766/index.html','http://localhost:8771/b_en/sa/index.html','http://localhost:8771/b_es/sa/index.html']){
const c=await b.newContext({viewport:{width:360,height:740},locale:u.includes('b_es')?'es-ES':u.includes('b_en')?'en-US':'fr-FR'});const p=await c.newPage();p.on('pageerror',e=>errs.push(u+' '+e.message));
await p.addInitScript(()=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Testeur',nickSet:1}));});
await p.goto(u);await p.waitForTimeout(2500);await p.evaluate(()=>{const P=progLoad();P.exo={gagne:{best:10,runs:1,ok:10,n:10}};progStore(P);});
await p.evaluate(()=>exoOpen());await p.waitForTimeout(300);await p.click('#ex-hard');await p.waitForTimeout(300);
for(let i=0;i<12;i++){await p.evaluate(()=>exoAnswer(1));await p.waitForTimeout(80);const nx=await p.$('#ex-next');if(nx){await nx.click();await p.waitForTimeout(120);}}
console.log(u.slice(-20),'end:',await p.evaluate(()=>document.querySelector('#exo')?.innerText.replace(/\s+/g,' ').slice(0,260)));await c.close();}
console.log('errs',errs);await b.close();})();
