const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const e=[];
const URL=process.argv[2]||'http://localhost:8766/index.html';
const c=await b.newContext({...devices['Galaxy S9+'],locale:process.env.LOC||'fr-FR'});await c.addInitScript(()=>{localStorage.setItem('sa-seen','29990101000000');if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:'Léa',nickSet:1,av:'a2',goldSeen:true}));});
const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));p.on('dialog',d=>d.accept());await p.goto(URL);await p.waitForTimeout(1500);
console.log('before',await p.$$eval('#hc-res',a=>a.length));
// lance une partie contre l'IA (6 joueurs)
await p.evaluate(()=>showView('ch-solo'));await p.waitForTimeout(300);
await p.evaluate(()=>{const b=document.querySelector('#ch-solo .big.b-gold, #ch-solo button.big');b.click();});await p.waitForTimeout(6000);
console.log('game on',await p.evaluate(()=>document.getElementById('game').classList.contains('on')),'saved',await p.evaluate(()=>!!localStorage.getItem('hu-mt')));
// l'appli est fermée puis rouverte
await p.reload();await p.waitForTimeout(2000);
const t=await p.$eval('#hc-res',x=>x.innerText.replace(/\s+/g,' ')).catch(()=>'none');console.log('resume bar:',t,'| old banner hidden',await p.evaluate(()=>{const i=document.getElementById('invite');return !i||i.hidden;}));
await p.screenshot({path:'t7/resume.png',clip:{x:0,y:0,width:412,height:560}});
await p.click('#hc-res .hc-rgo');await p.waitForTimeout(2500);
console.log('resumed game on',await p.evaluate(()=>document.getElementById('game').classList.contains('on')));
// abandon
await p.reload();await p.waitForTimeout(2000);await p.click('#hc-res .hc-rno');await p.waitForTimeout(500);
console.log('after discard bar',await p.$$eval('#hc-res',a=>a.length),'saved',await p.evaluate(()=>!!localStorage.getItem('hu-mt')&&!!mSaved()));
// table entre amis
await p.evaluate(()=>{localStorage.setItem('hu-clast',JSON.stringify({code:'4821',t:Date.now()}));homeCard();});await p.waitForTimeout(300);
console.log('club bar:',await p.$eval('#hc-res',x=>x.innerText.replace(/\s+/g,' ')).catch(()=>'none'));
console.log('errs',e);await b.close();})();
