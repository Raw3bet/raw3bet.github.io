const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
const mk=async(n,h)=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1,locale:'fr-FR'});await c.addInitScript(([n])=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:n,av:n==='Julie'?'a2':'a4',mode:'t',gold:1}));},[n]);const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' PE '+e.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:8766/index.html'+(h||''));await p.waitForTimeout(1200);return p;};
const J=await mk('Julie');await J.click('[data-go="ch-amis"]');await J.click('#ccreate');await J.waitForTimeout(1500);
const code=await J.evaluate(()=>__m.CL.code);
const H=await mk('Hugo','#c-'+code);await H.evaluate(()=>{const b=document.querySelector('#invite button');b&&b.click();});await H.waitForTimeout(3000);
// Julie : settings → 4 seats, structure turbo
await J.evaluate(()=>{__m.CL.tabOn=false;});await J.evaluate(()=>{const ct=document.getElementById('ctab');if(ct)ct.classList.remove('on');});
const clickChip=async(p,id,txt)=>p.evaluate(([id,txt])=>{const b=[...document.querySelectorAll('#'+id+' button')].find(x=>x.textContent.trim().startsWith(txt));if(b)b.click();return !!b;},[id,txt]);
console.log('seats4',await clickChip(J,'cseats','4'));await J.waitForTimeout(300);
console.log('turbo',await clickChip(J,'cstr','Turbo'));await J.waitForTimeout(300);
await J.screenshot({path:'str_set.png',fullPage:true});
// Hugo picks seat 2 on his waiting table
await H.waitForTimeout(2000);
const hs=await H.evaluate(()=>{const ct=document.getElementById('ctab');return ct?[...ct.querySelectorAll('.cts')].map(e=>e.className+':'+(e.dataset.k||'')+':'+e.textContent.trim().slice(0,12)).join(' | '):'no ctab';});console.log('H table',hs);
await H.evaluate(()=>{const b=document.querySelector('#ctab .cts.free[data-k="2"]');b&&b.click();});await H.waitForTimeout(2500);
await H.screenshot({path:'str_h.png'});
await J.evaluate(()=>{__m.CL.tabOn=true;});await J.evaluate(()=>{const b=document.getElementById('cseat');b&&b.click();});await J.waitForTimeout(500);
console.log('J table',await J.evaluate(()=>[...document.querySelectorAll('#ctab .cts')].map(e=>(e.dataset.k||'x')+':'+e.textContent.trim().slice(0,10)).join(' | ')));
await J.evaluate(()=>{const b=document.getElementById('ct-bot');b&&b.click();});await J.waitForTimeout(300);
await J.screenshot({path:'str_j.png'});await H.waitForTimeout(2500);console.log('H sees',await H.evaluate(()=>[...document.querySelectorAll('#ctab .cts')].map(e=>(e.dataset.k||'x')+':'+e.textContent.trim().slice(0,10)).join(' | ')));await J.evaluate(()=>{__m.CL.tabOn=false;document.getElementById('ctab').classList.remove('on');const b=[...document.querySelectorAll('#cpay button')].find(x=>/65/.test(x.textContent));b&&b.click();});await J.waitForTimeout(300);console.log('sum',await J.evaluate(()=>document.querySelector('.clsum').innerText.split('\n')[0]));await J.evaluate(()=>{__m.CL.tabOn=true;});
await J.evaluate(()=>{const b=document.getElementById('ct-go');b&&b.click();});await J.waitForTimeout(4000);
console.log('game',await J.evaluate(()=>{const T=__m.MT;return JSON.stringify({N:T.N,seats:T.seats.map(x=>x.name),lvM:T.lvM,start:T.start,anteT:T.anteT,lv0:T.lvs&&T.lvs.slice(0,5),paid:T.f.paid,s:T.s&&[T.s.sb,T.s.bb,T.s.ante]});}));
await J.screenshot({path:'str_game.png'});
console.log(errs);await b.close();})();
