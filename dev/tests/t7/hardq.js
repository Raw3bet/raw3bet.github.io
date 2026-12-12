const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
for(const u of [process.argv[2]||'http://localhost:8766/index.html','http://localhost:8771/b_en/sa/index.html','http://localhost:8771/b_es/sa/index.html']){
const c=await b.newContext({viewport:{width:360,height:740},locale:u.includes('b_es')?'es-ES':u.includes('b_en')?'en-US':'fr-FR'});const p=await c.newPage();p.on('pageerror',e=>errs.push(u+' '+e.message));
await p.addInitScript(()=>{localStorage.setItem('hu-me',JSON.stringify({name:'Testeur',nick:'Testeur'}));localStorage.setItem('hu-seen-build','x');});
await p.goto(u);await p.waitForTimeout(2500);
await p.evaluate(()=>{const P=progLoad();P.exo={gagne:{best:10,runs:1,ok:10,n:10}};progStore(P);});
const seen={};
for(let run=0;run<4;run++){await p.evaluate(()=>exoOpen());await p.waitForTimeout(300);await p.click('#ex-hard');await p.waitForTimeout(300);
 for(let i=0;i<10;i++){const r=await p.evaluate(()=>({th:document.querySelector('#exo .rpl-h small')?.textContent,q:document.querySelector('#exo .ex-q')?.textContent,o:[...document.querySelectorAll('#exo .ex-o, #exo .ex-opt, #exo [data-k]')].map(e=>e.textContent)}));
  if(!seen[r.th]){seen[r.th]=1;console.log(r.th,'|',(r.q||'').slice(0,110),'|',r.o.join(' / '));}
  await p.evaluate(()=>exoAnswer(0));await p.waitForTimeout(80);const nx=await p.$('#ex-next');if(nx){await nx.click();await p.waitForTimeout(80);}else break;}
 await p.evaluate(()=>exoClose&&exoClose());}
await c.close();}
console.log('errs',errs);await b.close();})();
