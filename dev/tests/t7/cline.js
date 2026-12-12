const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const e=[];
for(const big of [false,true]){
const c=await b.newContext({viewport:{width:360,height:740},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'fr-FR'});
await c.addInitScript(big=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Sophie',nickSet:1,av:'a2',goldSeen:true,big,skill:'deb',fmt:'m6',mode:'t'}));},big);
const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{showView('ch-solo');});await p.waitForTimeout(300);await p.click('#bot');
for(let i=0;i<40;i++){await p.waitForTimeout(500);const t=await p.evaluate(()=>{const c=document.getElementById('cline');return c&&!c.hidden&&c.innerText.includes('il faut')?c.innerText:'';});if(t){console.log(big?'BIG':'std','|',t.replace(/\s+/g,' '));break;}
 const can=await p.evaluate(()=>{const f=document.querySelector('#acts button, .acts button');return !!f;});
 if(i%6===5)await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/^Suivre|^Parole/.test(x.innerText)&&x.offsetParent);if(b)b.click();});}
const r=await p.evaluate(()=>{const c=document.getElementById('cline');if(!c)return'none';const s=c.querySelector('span');return {cut:s.scrollWidth>s.clientWidth+1,h:Math.round(c.getBoundingClientRect().height)};});console.log(' ',JSON.stringify(r));
await p.screenshot({path:'t7/cline'+big+'.png',clip:{x:0,y:500,width:360,height:240}});await c.close();}
console.log('errs',e);await b.close();})();
