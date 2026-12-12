const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
for(const big of [false,true]){const c=await b.newContext({viewport:{width:360,height:740},locale:'fr-FR'});
await c.addInitScript(big=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Jeanne',nickSet:1,av:'a2',goldSeen:true,big}));if(big)document.documentElement.classList.add('bigtxt');},big);
const p=await c.newPage();p.on('pageerror',x=>errs.push(x.message+' @ '+(x.stack||'').split('\n').slice(1,3).join(' | ')));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
const tag=big?'big':'n';
await p.evaluate(()=>showView('ch-solo'));await p.waitForTimeout(500);console.log(tag,'fmth:',await p.evaluate(()=>document.getElementById('fmth')?.textContent));await p.screenshot({path:`t7/beg_solo_${tag}.png`});
await p.evaluate(()=>showView('ch-rules'));await p.waitForTimeout(400);console.log(tag,'rules pos:',await p.evaluate(()=>[...document.querySelectorAll('h3')].some(h=>/bouton et votre position/.test(h.textContent))));
await p.evaluate(()=>{const h=[...document.querySelectorAll('h3')].find(h=>/bouton et votre position/.test(h.textContent));h&&h.scrollIntoView();});await p.screenshot({path:`t7/beg_rules_${tag}.png`});
const g=await p.$('[data-grid],#rg-grid,.rg-btn');
await p.evaluate(()=>showView('ch-solo'));await p.evaluate(()=>{__m.me.fmt='hu';__m.me.skill='deb';});await p.click('#bot');
for(let k=0;k<60;k++){await p.waitForTimeout(300);const t=await p.evaluate(()=>{const M=__m.MT;return M&&M.s&&M.s.phase==='bet'&&M.s.toAct===0;});if(t)break;}
await p.evaluate(()=>window.scrollTo(0,600));await p.waitForTimeout(200);
// force a new street turn detection: wait next turn
await p.click('#a-c').catch(()=>{});
for(let k=0;k<60;k++){await p.waitForTimeout(300);const t=await p.evaluate(()=>{const M=__m.MT;return M&&M.s&&M.s.phase==='bet'&&M.s.toAct===0;});if(t)break;}
await p.waitForTimeout(900);console.log(tag,'scrollY at turn:',await p.evaluate(()=>scrollY),'hint:',await p.evaluate(()=>document.querySelector('#cline,.cline')?.innerText.replace(/\s+/g,' ')));
await p.screenshot({path:`t7/beg_table_${tag}.png`});await c.close();}
console.log('errs',errs);await b.close();})();
