const {chromium}=require('playwright');
const rid=()=>[...Array(24)].map(()=>'abcdefghijklmnopqrstuvwxyz0123456789'[Math.random()*36|0]).join('');
module.exports=async function(){const b=await chromium.launch();const errs=[];
 const mk=async(label,nick,extra={},did)=>{const c=await b.newContext({viewport:{width:412,height:860},deviceScaleFactor:1,locale:'fr-FR'});
  await c.addInitScript(([nick,extra,did])=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-did')){localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick,nickSet:1,av:'a2',goldSeen:true}));localStorage.setItem('hu-did',did);for(const k in extra)localStorage.setItem(k,extra[k]);}},[nick,extra,did||rid()]);
  const p=await c.newPage();p.label=label;p.on('pageerror',x=>errs.push(label+': '+x.message));p.on('dialog',d=>{p.lastDialog=d.message();d.accept();});
  p.on('requestfailed',r=>errs.push(label+' reqfail '+r.url()));
  await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(2500);return p;};
 return{b,mk,errs,rid};};
