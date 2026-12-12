const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
const c=await b.newContext({...devices['Galaxy S9+'],deviceScaleFactor:2,locale:'fr-FR'});
await c.addInitScript(()=>{if(localStorage.getItem('x'))return;localStorage.setItem('x',1);localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Nico',nickSet:1,av:'a2'}));
 localStorage.setItem('hu-prog',JSON.stringify({xp:900,sth:{h:80,vpip:72,pfr:60,tbo:10,tb:3,cbo:20,cb:12,br:40,ca:14,sf:30,sd:12,wsd:7},styH:[{v:12,a:0.2,t:1},{v:22,a:0.3,t:2},{v:38,a:0.5,t:3},{v:44,a:0.8,t:4},{v:31,a:0.7,t:5},{v:28,a:0.72,t:6}]}));});
const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{showView('ch-prog');});await p.waitForTimeout(800);
const y=await p.evaluate(()=>{const e=document.querySelector('#ch-prog .sty')||document.querySelector('.sty');if(!e)return null;e.scrollIntoView();return e.innerText.slice(0,200);});console.log('prog:',y);
await p.screenshot({path:'t7/sty_prog.png'});
// rapport : partie HU rapide
await p.evaluate(()=>{showView(null);});
const r=await p.evaluate(()=>{const z=statEmpty();Object.assign(z,{h:25,vpip:20,pfr:16,br:8,ca:3});return styleHTML(z,null,{game:1,hu:true});});
await p.setContent('<html><head><link rel=stylesheet href="http://localhost:8766/index.html"></head><body style="background:#111;color:#eee"></body></html>');
console.log('game card len',r.length,/cette partie/.test(r),/polyline/.test(r));
console.log('errs',errs);await b.close();})();
