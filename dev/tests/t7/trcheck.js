const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const e=[];
for(const [u,loc] of [['http://localhost:8771/b_en/sa/index.html','en-US'],['http://localhost:8771/b_es/sa/index.html','es-ES'],['http://localhost:8766/index.html','fr-FR']]){
const c=await b.newContext({...devices['Galaxy S9+'],locale:loc});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Emma',nickSet:1,av:'a2',goldSeen:true}));});
const p=await c.newPage();p.on('pageerror',x=>e.push(loc+': '+x.message));await p.goto(u);await p.waitForTimeout(1500);
await p.evaluate(()=>{showView('ch-exo');try{exoMenu();}catch(e){}});await p.waitForTimeout(400);
const q=await p.evaluate(()=>['Entraînement ciblé','Targeted training','Entrenamiento específico'].filter(s=>document.body.innerText.includes(s)).join(','));
await p.evaluate(()=>{showView('ch-amis');});await p.waitForTimeout(400);await p.evaluate(()=>{const b=document.getElementById('ccreate');if(b)b.click();});await p.waitForTimeout(1500);
const t=await p.evaluate(()=>document.body.innerText);
const has=s=>t.includes(s);
console.log(loc,'| quiz:',q,'| create:',['Qui peut venir','Type de partie','Prix d\'entrée','Autre montant','Vous distribuez','gardez cette page'].filter(has).join(',')||'aucun FR',
 '|',['Who can join?','Game type','Buy-in per player','¿Quién puede venir?','Tipo de partida','Entrada por jugador'].filter(has).join(','));
console.log('  close:',await p.$eval('#gearx',x=>x.innerText).catch(()=>'?'));
await c.close();}
console.log('errs',e);await b.close();})();
