const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13'],deviceScaleFactor:1,locale:'fr-FR'});
await c.addInitScript(()=>{if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:'Nico',av:'a2',goldSeen:1,coach:true}));});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{errs.push('DIALOG '+d.message().slice(0,90));d.accept();});
await p.goto('http://localhost:8766/');await p.waitForTimeout(1200);
await p.evaluate(()=>{const g=document.getElementById('gold');if(g)g.remove();document.querySelector('[data-go="ch-solo"]').click();});await p.waitForTimeout(300);
await p.evaluate(()=>{[...document.querySelectorAll('#modes2 .chip')].find(x=>/Cash/.test(x.textContent)).click();});await p.waitForTimeout(300);
const bank=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('hu-bank')));
console.log('box',await p.evaluate(()=>{const e=document.getElementById('bankbox');return e.hidden+' | '+e.innerText.replace(/\s+/g,' ').slice(0,330)}));
await p.evaluate(()=>document.querySelector('[data-bk="100"]').click());await p.waitForTimeout(200);
console.log('adv argent',await p.evaluate(()=>document.querySelector('.bk-adv').innerText));
await p.screenshot({path:'bank_lobby.png'});
await p.evaluate(()=>document.getElementById('bot').click());await p.waitForTimeout(1500);
let B=await bank();console.log('after sit',B.bal,JSON.stringify(B.seat));
// play ~20 hands: auto call/check, sometimes use hint
await p.evaluate(()=>{let k=0;window.__auto=setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){k++;if(k%3===0){const h=document.getElementById('hint')||document.getElementById('clbtn');if(h)h.click();}const L=f.mLegalFor(0);f.mHuman(L.toCall?'c':'k');}else{const n=document.querySelector('#result [data-next]');if(n&&!document.getElementById('result').hidden)n.click();}}catch(e){}},250);});
await p.waitForTimeout(40000);
const st=await p.evaluate(()=>({h:__m.MT&&__m.MT.h,stack:__m.MT&&__m.MT.seats[0].stack,buy:__m.MT&&__m.MT.seats[0].buy}));B=await bank();console.log('mid',JSON.stringify(st),'bank',B.bal,JSON.stringify(B.seat));
await p.evaluate(()=>clearInterval(window.__auto));
// quit
await p.evaluate(()=>document.getElementById('quit').click());await p.waitForTimeout(1500);
console.log('report help:',await p.evaluate(()=>{const e=document.querySelector('.rp-help');return e?e.innerText:'(none)'}));
await p.evaluate(()=>{const m=document.querySelector('#rp-menu,[data-menu],.rp-menu');if(m)m.click();});await p.waitForTimeout(500);
await p.evaluate(()=>{if(__m.MT)document.getElementById('quit').click();});await p.waitForTimeout(800);
B=await bank();console.log('after leave',B.bal,JSON.stringify(B.seat),'MT?',await p.evaluate(()=>!!__m.MT),'hist',JSON.stringify(B.hist.slice(0,3)));
// orphan + refill
await p.evaluate(()=>{const b=JSON.parse(localStorage.getItem('hu-bank'));b.bal=3000;b.seat={gid:'zzz',amt:1500,inv:2000,bb:20};b.last=0;localStorage.setItem('hu-bank',JSON.stringify(b));});
await p.reload();await p.waitForTimeout(1200);await p.evaluate(()=>{const g=document.getElementById('gold');if(g)g.remove();document.querySelector('[data-go="ch-solo"]').click();});await p.waitForTimeout(300);
B=await bank();console.log('reconciled',B.bal,B.seat,'refill btn',await p.evaluate(()=>!!document.getElementById('bkref')));
await p.evaluate(()=>document.getElementById('bkref').click());await p.waitForTimeout(200);B=await bank();console.log('after refill',B.bal,'btn again',await p.evaluate(()=>!!document.getElementById('bkref')),await p.evaluate(()=>document.querySelector('#bankbox').innerText.match(/Prochains[^\n]*/)?.[0]));
// too poor for Or table
await p.evaluate(()=>{document.querySelector('[data-bk="200"]').click();});await p.waitForTimeout(200);await p.evaluate(()=>document.getElementById('bot').click());await p.waitForTimeout(800);
console.log('poor start MT?',await p.evaluate(()=>!!__m.MT));
// progress page
await p.evaluate(()=>{const b=document.querySelector('[data-go="ch-prog"]');b&&b.click();});await p.waitForTimeout(500);
console.log('prog',await p.evaluate(()=>{const e=document.querySelector('.bk-sum');return e?e.innerText:'none'}),await p.evaluate(()=>{const e=document.querySelector('.pg-solo');return e?e.innerText:'(no solo)'}));
console.log(errs);await b.close();})();
