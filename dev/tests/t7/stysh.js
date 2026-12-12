const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const c=await b.newContext({...devices['Galaxy S9+'],locale:'fr-FR',deviceScaleFactor:2});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Joueur',nickSet:1,av:'a2',goldSeen:true}));});
const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(process.argv[2]||'http://localhost:8766/index.html');await p.waitForTimeout(2500);
for(const [n,v,a,tr] of [['lag',55,0.8,0],['tag',22,0.75,0],['stat',45,0.2,1]]){
 await p.evaluate(([v,a,tr])=>{const fake={vpip:v,agg:a};document.body.innerHTML='<div id="T" style="padding:12px;max-width:440px"></div>';const z={h:100,vpip:v,pfr:Math.round(v*a*0.8),ca:20,br:Math.round(20*a*3.5)};
  const T=tr?[{v:60,a:0.1},{v:50,a:0.15},{v:45,a:0.2}]:[];document.getElementById('T').innerHTML=styleHTML(z,T,{game:!tr});},[v,a,tr]);
 await p.waitForTimeout(300);await p.screenshot({path:'t7/sty_'+n+'.png',fullPage:true});}
console.log('errs',errs);await b.close();})();
