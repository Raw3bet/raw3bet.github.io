const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
const c=await b.newContext({...devices['Galaxy S9+'],locale:'fr-FR'});
await c.addInitScript(()=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-tour','1');localStorage.setItem('hu-me',JSON.stringify({nick:'Sophie',nickSet:1,av:'a2',pause:0,skill:'deb',gold:1,goldSeen:1,stack:500,speed:3}));});
const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{__m.mStart('m6');});await p.waitForTimeout(2500);
console.log('ranks',await p.evaluate(()=>[...document.querySelectorAll('.ava .rk')].map(x=>x.textContent).join(',')));
await p.screenshot({path:'t7/rank.png'});console.log(await p.evaluate(()=>[...document.querySelectorAll('button')].filter(x=>x.offsetParent&&!x.disabled).map(x=>x.id+':'+x.textContent.trim().slice(0,18)).join(' | ')));
await b.close();return;let shot=false;for(let i=0;i<600&&!shot;i++){await p.waitForTimeout(250);
 const st=await p.evaluate(()=>{const m=document.querySelector('.melim');if(m)return 'E:'+m.innerText.replace(/\s+/g,' ');const T=__m.MT;if(!T)return 'nomt';if(T.s&&T.s.phase==='bet'&&T.s.toAct===0){const L=__m.mLegalFor(0);try{__mt().f.mAct?0:0}catch(e){};return 'turn';}return '';});
 if(st.startsWith('E:')){console.log(st);await p.screenshot({path:'t7/elim.png'});shot=true;}
 else if(st==='turn'){await p.evaluate(()=>{const b=document.querySelector('#acts [data-a="c"],.acts button[data-a="c"],.acts .call');const all=[...document.querySelectorAll('.acts button')].filter(x=>!x.disabled&&x.offsetParent);const t=all.find(x=>/tapis|all/i.test(x.textContent))||all.find(x=>/suivre|parler|check/i.test(x.textContent));if(t)t.click();});}
 else if(st==='nomt')break;}
console.log('found',shot,'errs',errs);await b.close();})();
