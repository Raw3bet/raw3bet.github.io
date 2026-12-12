const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
const c=await b.newContext({...devices['Galaxy S9+'],deviceScaleFactor:1,locale:'fr-FR'});
await c.addInitScript(()=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Nico',nickSet:1,av:'a2',pause:0,skill:'deb'}));});
const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
for(const fk of ['hu','m6']){
await p.evaluate(fk=>{const {mStart,me}=window.__m;window.__mfast=1;me.mode='t';me.pause=0;mStart(fk);window.__ap=setInterval(()=>{try{const f=__mt().f;if(f.mMyTurn()){const L=f.mLegalFor(0);const r=Math.random();f.mHuman(r<0.3&&L.canRaise?'r':r<0.75?'c':'f',L.canRaise?Math.min(L.max,L.min||L.max):0);}else if(__m.MT.s.phase==='done'&&!__m.MT.over)__m.mContinue();}catch(e){}},30);},fk);
for(let i=0;i<120;i++){await p.waitForTimeout(1000);if(await p.evaluate(()=>!!(__m.MT&&__m.MT.over)))break;}
await p.evaluate(()=>clearInterval(window.__ap));await p.waitForTimeout(1500);console.log('dbg',await p.evaluate(()=>JSON.stringify({h:handsLoad().length,gids:[...new Set(handsLoad().map(r=>r.gid))].slice(-3),over:Object.keys(__m.MT.over||{}),reps:repsLoad().length,ctx:repsLoad()[0]&&repsLoad()[0].ctx.gid,secs:[...document.querySelectorAll('.rp-sec h3')].map(x=>x.innerText).slice(0,9)})));await p.evaluate(()=>{try{const L=repsLoad();repsOpen(0);}catch(e){console.log('E',e.message)}});await p.waitForTimeout(1000);
const t=await p.evaluate(()=>{const s=[...document.querySelectorAll('.rp-sec')].find(x=>/style de jeu/i.test(x.innerText));return s?s.innerText.slice(0,260):'NONE';});console.log(fk,'over',await p.evaluate(()=>JSON.stringify(__m.MT.over&&{w:__m.MT.over.win})),'\n',t);
const sec=await p.$('.rp-sec .sty');if(sec){await sec.scrollIntoViewIfNeeded();await sec.screenshot({path:'t7/styrep_'+fk+'.png'});}
await p.evaluate(()=>{try{showView(null);}catch(e){}});}
console.log('errs',errs);await b.close();})();
