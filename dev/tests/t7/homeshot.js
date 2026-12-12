const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];for(const [u,loc,big] of [['http://localhost:8766/index.html','fr-FR',0],['http://localhost:8766/index.html','fr-FR',1]]){const c=await b.newContext({...devices['Galaxy S9+'],locale:loc,deviceScaleFactor:1});await c.addInitScript((big)=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu-me',JSON.stringify({nick:'Joueur',big:!!big}));localStorage.setItem('hu-seen-build','x');},big);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(u);await p.waitForTimeout(2500);
await p.evaluate(()=>{document.querySelectorAll('.wn,#whatsnew,.modal').forEach(e=>e.remove());});
await p.screenshot({path:'t7/home_'+big+'.png',fullPage:false});
const r=await p.evaluate(()=>{const o=[];document.querySelectorAll('.h-solo *').forEach(e=>{const R=e.getBoundingClientRect();if(R.width&&R.right>innerWidth+1)o.push(e.className||e.tagName);});return o;});console.log('overflow',r);
await p.click('.h-solo');await p.waitForTimeout(500);console.log('click IA ->',await p.evaluate(()=>[...document.querySelectorAll('.view.on,section.on')].map(e=>e.id).join()||location.hash));await c.close();}
console.log('errs',errs);await b.close();})();
