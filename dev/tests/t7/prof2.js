const {chromium}=require('playwright');const U=process.argv[2]||'http://localhost:8766/';(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,locale:process.argv[3]||'fr-FR'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('dialog',d=>d.accept('Testeur'));
await p.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('x-seeded')){localStorage.setItem('x-seeded','1');localStorage.setItem('sa-seen','20261201000000');
 localStorage.setItem('hu-me',JSON.stringify({nick:'Nico',av:'a3',goldSeen:true}));
 localStorage.setItem('hu-prog',JSON.stringify({xp:640,games:14,wins:5,itm:7,fmt:{},grades:[{g:12,gs:10.5},{g:14.5,gs:13},{g:9,gs:9},{g:16,gs:15}],tot:{dec:300,ok:190,mid:60,bad:50,folds:80,aiCalls:20},badges:{first:1,win1:2,games10:3,hero:4},streak:0}));}});
await p.goto(U);await p.waitForTimeout(1800);
const nw=await p.$('.sanews');console.log('news', nw?(await nw.innerText()).replace(/\s+/g,' ').slice(0,300):null);
if(nw){await p.screenshot({path:'t7/news_multi.png'});await p.click('.sanews-x');}
console.log('PROG_KEY ok', await p.evaluate(()=>progLoad().games));
await p.click('#hc-me');await p.waitForTimeout(600);
await p.screenshot({path:'t7/prof_top.png'});
await p.evaluate(()=>window.scrollBy(0,800));await p.waitForTimeout(300);await p.screenshot({path:'t7/prof_mid.png'});
await p.click('#pf-edit');await p.waitForTimeout(900);await p.screenshot({path:'t7/prof_edit.png'});
console.log('focus',await p.evaluate(()=>document.activeElement.id));
console.log('errs',errs);await b.close();})();
