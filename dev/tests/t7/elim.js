const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
const c=await b.newContext({...devices['Galaxy S9+'],locale:'fr-FR'});
await c.addInitScript(()=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-tour','1');localStorage.setItem('hu-me',JSON.stringify({nick:'Sophie',nickSet:1,av:'a2',pause:0,skill:'deb',gold:1,goldSeen:1,stack:500,speed:3}));});
const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{__m.mStart('m6');});await p.waitForTimeout(2500);
console.log('ranks',await p.evaluate(()=>[...document.querySelectorAll('.plate .rk')].map(x=>x.textContent).join(',')));
await p.screenshot({path:'t7/rank.png'});console.log(await p.evaluate(()=>[...document.querySelectorAll('button')].filter(x=>x.offsetParent&&!x.disabled).map(x=>x.id+':'+x.textContent.trim().slice(0,18)).join(' | ')));
let shot=false;await p.exposeFunction('hit',s=>{if(!shot){shot=true;console.log('E:',s);p.screenshot({path:'t7/elim.png'}).catch(()=>{});}});await p.evaluate(()=>{new MutationObserver(()=>{const m=document.querySelector('.melim');if(m)hit(m.innerText.replace(/\s+/g,' '));}).observe(document.body,{childList:true,subtree:true});});
for(let i=0;i<600&&!(shot&&global.rs);i++){await p.waitForTimeout(250);
 if(!global.rs){const h=await p.evaluate(()=>__m.MT&&__m.MT.h);if(h>=2&&await p.evaluate(()=>__m.MT.s.phase==='bet')){global.rs=1;console.log('R:',await p.evaluate(()=>[...document.querySelectorAll('.plate .rk')].map(x=>x.textContent+'@'+Math.round(x.getBoundingClientRect().width)).join(',')));await p.screenshot({path:'t7/rank.png'});}}
 const st=await p.evaluate(()=>{const m=document.querySelector('.melim');if(m)return 'E:'+m.innerText.replace(/\s+/g,' ');const T=__m.MT;if(!T)return 'nomt';if(T.s&&T.s.phase==='bet'&&T.s.toAct===0){const L=__m.mLegalFor(0);try{__mt().f.mAct?0:0}catch(e){};return 'turn';}if(T.s&&T.s.phase==='done'&&!window.__ct){window.__ct=1;setTimeout(()=>{window.__ct=0;try{const nb=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&/main suivante|continuer/i.test(x.textContent));if(nb)nb.click();else __m.mContinue();}catch(e){}},2500);}return '';});
 if(st.startsWith('E:')){await p.screenshot({path:'t7/elim.png'});}
 else if(st==='turn'){await p.evaluate(()=>{const r=document.getElementById('a-r'),c=document.getElementById('a-c');const b=(r&&!r.disabled&&r.offsetParent)?r:c;if(b)b.click();});}
 else if(st==='nomt')break;}
console.log('end',await p.evaluate(()=>{const T=__m.MT;return T?{h:T.h,alive:T.seats.filter(x=>!x.out).length,out:T.seats.filter(x=>x.out).map(x=>x.name+':'+x.place),hist:(T.hist||[]).slice(0,3)}:'nomt'}));console.log('found',shot,'errs',errs);await b.close();})();
