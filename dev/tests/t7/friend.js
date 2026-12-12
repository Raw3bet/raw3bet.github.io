const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const dlg=[];
const mk=async(n,h)=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});await c.addInitScript(([n,m])=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:n,av:n==='Julie'?'a2':'a4',mode:m,clubR:{price:10,rb:0}}));},[n,process.env.MODE||'t']);const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' PE '+e.message));p.on('dialog',d=>{dlg.push(n+': '+d.message().slice(0,90));d.accept();});await p.goto('http://localhost:8766/index.html'+(h||''));await p.waitForTimeout(1500);return p;};
const bal=p=>p.evaluate(()=>{const b=JSON.parse(localStorage.getItem('hu-bank')||'null');return b?b.bal+' reg='+JSON.stringify(b.reg&&{paid:b.reg.paid,amt:b.reg.amt}):'none';});
const J=await mk('Julie');await J.click('[data-go="ch-amis"]');await J.click('#ccreate');await J.waitForTimeout(1500);
await J.evaluate(()=>{[...document.querySelectorAll('#cbank button')].find(x=>/Avec/.test(x.textContent)).click();});await J.waitForTimeout(300);
console.log('note:',await J.evaluate(()=>document.getElementById('cbank').parentNode.innerText.replace(/\s+/g,' ')));
const code=await J.evaluate(()=>__m.CL.code);const H=await mk('Hugo','#c-'+code);await H.evaluate(()=>{const b=document.querySelector('#invite button');b&&b.click();});await H.waitForTimeout(3000);
await J.evaluate(()=>{const b=document.getElementById('ct-go')||document.getElementById('cstart');b&&b.click();});await J.waitForTimeout(3000);
console.log('pre',await J.evaluate(()=>JSON.stringify(__m.MT&&__m.MT.pre)),'J',await bal(J),'H',await bal(H));
const MODE=process.env.MODE||'t';
if(MODE==='t'){const auto=()=>setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);f.mHuman(L.canRaise?'r':'c',L.max);}}catch(e){}},500);await J.evaluate(auto);await H.evaluate(auto);
 for(let i=0;i<40;i++){await J.waitForTimeout(3000);if(await J.evaluate(()=>__m.MT&&__m.MT.over))break;}await J.waitForTimeout(5000);
 console.log('over',await J.evaluate(()=>JSON.stringify(__m.MT.over)),'J',await bal(J),'H',await bal(H));}
else{ // cash : Hugo fait tapis, Julie suit
 await H.evaluate(()=>setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);f.mHuman(L.canRaise?'r':'c',L.max);}}catch(e){}},500));
 await J.evaluate(()=>setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);f.mHuman(L.toCall?'c':'k');}}catch(e){}},500));
 let who=null;for(let i=0;i<30;i++){await J.waitForTimeout(2000);for(const [n,p] of [['J',J],['H',H]]){if(await p.evaluate(()=>{const e=document.getElementById('rbuy');return !!(e&&!e.hidden);})){who=[n,p];break;}}if(who)break;}
 console.log('rebuy shown for',who&&who[0],'J',await bal(J),'H',await bal(H));
 if(who){await who[1].screenshot({path:'/tmp/claude-0/s/645033915674/scratchpad/t7/rbuy.png'});console.log(await who[1].$eval('#rbuy',e=>e.innerText.replace(/\s+/g,' ')));await who[1].click('#rb-go');await who[1].waitForTimeout(9000);
  console.log('after rebuy stacks',await J.evaluate(()=>__m.MT.seats.map(x=>x.name+':'+x.stack+' buy'+x.buy+(x.sit0?' sit0':'')).join(' ')),'J',await bal(J),'H',await bal(H));
  await H.evaluate(()=>{const q=document.getElementById('quit');q.click();});await H.waitForTimeout(3000);console.log('H after leave',await bal(H));}}
console.log('dialogs',dlg);console.log('errs',errs.slice(0,8));await b.close();})();
