const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
for(const big of [0,1]){const c=await b.newContext({...devices['Galaxy S9+'],deviceScaleFactor:2,locale:'fr-FR'});await c.addInitScript(big=>{localStorage.setItem('hu-me',JSON.stringify({nick:'Nico',av:'a2',big}));},big);
const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{const n=document.getElementById('news');if(n)n.remove();document.querySelectorAll('.nw-bg,#nw,.news').forEach(x=>x.remove());});
const r=await p.evaluate(()=>{const m=document.getElementById('miss');return{h:m.offsetHeight,y:m.getBoundingClientRect().top+scrollY,w:m.scrollWidth>m.clientWidth};});console.log('closed',big,JSON.stringify(r));
await p.evaluate(()=>document.getElementById('miss').scrollIntoView());await p.screenshot({path:'t7/missc_'+big+'.png'});
await p.click('.miss-bar');await p.waitForTimeout(300);console.log('open h',await p.evaluate(()=>document.getElementById('miss').offsetHeight));await p.evaluate(()=>document.getElementById('miss').scrollIntoView());await p.screenshot({path:'t7/missc_o'+big+'.png'});
await p.click('.miss-bar');await c.close();}
console.log('errs',errs);await b.close();})();
