const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const e=[];
const URL=process.argv[2]||'http://localhost:8766/index.html';
const run=async(label,seed,shot)=>{const c=await b.newContext({...devices['Galaxy S9+'],locale:process.env.LOC||'fr-FR'});
 await c.addInitScript(s=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Léa',nickSet:1,av:'a2',goldSeen:true}));for(const k in s)localStorage.setItem(k,s[k]);},seed);
 const p=await c.newPage();p.on('pageerror',x=>e.push(label+': '+x.message));p.on('dialog',d=>d.accept());await p.goto(URL);await p.waitForTimeout(2500);
 console.log(label,'|',await p.$eval('#hc-res',x=>x.innerText.replace(/\s+/g,' ')).catch(()=>'none'));
 if(shot)await p.screenshot({path:'t7/quick.png',clip:{x:0,y:0,width:412,height:520}});
 await p.click('#hc-res .hq-go');await p.waitForTimeout(5000);
 console.log('  ->',await p.evaluate(()=>[...document.querySelectorAll('#lobby .vsel')].map(x=>x.id).join(',')),'game',await p.evaluate(()=>document.getElementById('game').classList.contains('on')),
  'seats',await p.evaluate(()=>{try{return __m.MT?__m.MT.seats.map(x=>x.bot?x.sk:'H').join(','):'-';}catch(err){return '-';}}),'bank',await p.evaluate(()=>bkLoad().bal));
 await c.close();};
await run('nouveau',{},true);
await run('riche niv.9',{'hu-bank':JSON.stringify({bal:30000,n:3,best:30000,log:[]}),'hu-prog':JSON.stringify({xp:4000})});
await run('ruiné',{'hu-bank':JSON.stringify({bal:50,n:3,best:20000,log:[]})});
console.log('errs',e);await b.close();})();
