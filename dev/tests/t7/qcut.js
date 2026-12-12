const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
for(const [u,loc] of [['http://localhost:8766/index.html','fr-FR'],['http://localhost:8771/b_en/sa/index.html','en-US'],['http://localhost:8771/b_es/sa/index.html','es-ES']]){
const c=await b.newContext({viewport:{width:360,height:740},locale:loc});await c.addInitScript(()=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Léa',nickSet:1,av:'a2',goldSeen:true,big:true}));});
const p=await c.newPage();await p.goto(u);await p.waitForTimeout(2500);
console.log(loc,await p.evaluate(()=>[...document.querySelectorAll('.hq-l span')].map(s=>s.innerText+(s.scrollWidth>s.clientWidth+1?'(COUPÉ)':'')).join(' | ')));
await p.screenshot({path:'t7/qcut_'+loc+'.png',clip:{x:0,y:270,width:360,height:110}});await c.close();}
await b.close();})();
