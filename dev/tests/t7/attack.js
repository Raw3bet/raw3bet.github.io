const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];const U='http://localhost:8766/index.html';const R=Math.random().toString(36).slice(2,6);
const mk=async(n,did,fr)=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1,locale:'fr-FR'});await c.addInitScript(([n,did,fr])=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:n,av:'a2'}));if(!localStorage.getItem('hu-did'))localStorage.setItem('hu-did',did);if(fr&&!localStorage.getItem('hu-friends'))localStorage.setItem('hu-friends',JSON.stringify(fr));},[n,did,fr]);const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' '+e.message));await p.goto(U);await p.waitForTimeout(2500);return p;};
const ju='ju'+R+'aa',hu='hu'+R+'bb',ma='ma'+R+'cc';
const J=await mk('Julie',ju+'1234567890ab',[{u:hu,n:'Hugo',av:'a4',st:'ok',t:1}]);const H=await mk('Hugo',hu+'1234567890ab',[{u:ju,n:'Julie',av:'a2',st:'ok',t:1}]);const M=await mk('Mallory',ma+'1234567890ab',[]);
await J.click('.h-friends');await J.waitForTimeout(300);await J.fill('#cb-in','Les jeudis');await J.click('#cb-mk');await J.waitForTimeout(500);await J.click('[data-cbadd]');await H.waitForTimeout(4000);
const cid=await J.evaluate(()=>cbLoad()[0].id);console.log('setup H clubs:',await H.evaluate(()=>cbLoad().map(c=>c.name+':'+c.m.map(x=>x.n).join('+')).join()),'H knows Julie key:',await H.evaluate(j=>!!frGet(j).k,ju));
const NS='pokerclubfr7/v1/f/';
const atk=async(o)=>M.evaluate(async([o,NS])=>{const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);const j=await crypto.subtle.exportKey('jwk',k.publicKey);
 const d=JSON.stringify(o.obj);const s=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k.privateKey,new TextEncoder().encode(d));const msg=o.raw?d:JSON.stringify({d,s:btoa(String.fromCharCode(...new Uint8Array(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),k:{x:j.x,y:j.y}});
 const mq=frMq();await mq.ready();mq.pubR(NS+o.topic,msg);return true;},[o,NS]);
const now=Date.now();
// a) invitation non signée se faisant passer pour Julie
await atk({raw:1,topic:'i/'+hu+'/'+ju,obj:{k:'inv',from:ju,to:hu,n:'Julie',c:'6666',t:now}});await H.waitForTimeout(2500);
console.log('a) unsigned fake invite → banner:',await H.evaluate(()=>{const b=document.getElementById('frinv');return b&&!b.hidden?'SHOWN':'none';}));
// b) invitation signée avec une autre clé, se faisant passer pour Julie
await atk({topic:'i/'+hu+'/'+ju,obj:{k:'inv',from:ju,to:hu,n:'Julie',c:'7777',t:now+1}});await H.waitForTimeout(2500);
console.log('b) forged-key invite → banner:',await H.evaluate(()=>{const b=document.getElementById('frinv');return b&&!b.hidden?'SHOWN':'none';}));
// c) faux message de club : ajouter un intrus et renommer
await atk({topic:'c/'+cid+'/i',obj:{id:cid,by:ma,name:'PIRATÉ',owner:ju,m:[{u:ma,n:'Intrus',av:'a1'}],gone:[hu]}});await H.waitForTimeout(2500);
console.log('c) forged club info → H club:',await H.evaluate(()=>cbLoad().map(c=>c.name+':'+c.m.map(x=>x.n).join('+')).join()));
// d) faux résultat
await atk({topic:'c/'+cid+'/r/fake1',obj:{cb:cid,by:ma,g:'fake1',t:now,h:'X',rows:[{u:ma,n:'Intrus',net:999}]}});await H.waitForTimeout(2500);
console.log('d) forged result → H results:',await H.evaluate(()=>(cbLoad()[0].res||[]).length));
// e) contrôle positif : vraie invitation de Julie
await J.click('.h-friends').catch(()=>{});await J.waitForTimeout(300);await J.evaluate(()=>{const b=document.getElementById('cb-go');if(b)b.click();else{const r=document.querySelector('[data-cb]');r&&r.click();}});await J.waitForTimeout(800);await J.evaluate(()=>{const b=document.getElementById('cb-go');b&&b.click();});await H.waitForTimeout(4000);
console.log('e) real invite → banner:',await H.evaluate(()=>{const b=document.getElementById('frinv');return b&&!b.hidden?b.innerText.replace(/\s+/g,' '):'none';}));
console.log('errs',errs);await b.close();})();
