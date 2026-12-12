const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Galaxy S9+']});
await c.addInitScript(()=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Léa',nickSet:1,av:'a2',goldSeen:true,skill:'deb'}));localStorage.setItem('hu-prog',JSON.stringify({xp:1500}));});
const p=await c.newPage();await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.evaluate(()=>showView('ch-solo'));await p.waitForTimeout(300);
await p.$eval('#skxp',x=>x.scrollIntoView({block:'center'}));await p.waitForTimeout(200);const r=await p.$eval('#skxp',x=>{const b=x.getBoundingClientRect();return [b.top,b.bottom];});
await p.screenshot({path:'t7/xpshot.png',clip:{x:0,y:Math.max(0,r[0]-200),width:412,height:r[1]-r[0]+260}});await b.close();})();
