const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'es'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{localStorage.setItem('hu-me',JSON.stringify({nick:'Moi',name:'Moi',goldSeen:1}));});
await p.goto('http://localhost:8771/b_es/sa/');await p.waitForTimeout(1500);
for(const kind of ['cash','tournoi']){
 await p.evaluate(kind=>{document.querySelectorAll('.lxpop,#news,#nick,#ledger').forEach(x=>x.remove());
  let T;
  if(kind==='cash'){const S=(name,buy,stack)=>({name,buy,stack});
   T={cash:true,bl:[1,2],cave:100,rules:{price:10},N:5,s:{phase:'done'},over:{},seats:[S('Moi',1,598),S('Julie',1,512),S('Nadia',1,410),S('Hugo',3,80),S('Paul',2,0)],gone:[]};}
  else{const S=(name,o)=>Object.assign({name,stack:0},o);
   T={cash:false,rules:{price:10,pay:'auto'},start:1500,f:{paid:[65,35]},N:6,s:{phase:'done'},over:{},seats:[S('Moi',{out:true,place:2,rb:1}),S('Julie',{stack:9000}),S('Hugo',{out:true,place:3,rb:2,ao:1}),S('Nadia',{out:true,place:4}),S('Paul',{out:true,place:5,rb:1}),S('Karim',{out:true,place:6})],gone:[]};}
  const el=document.createElement('div');el.id='ledger';el.className='on';el.innerHTML=`<div class="rp-card"><div class="rpl-h"><div><small>Partie entre amis</small><h2>Les comptes</h2></div><button class="x">✕</button></div>${__m.clLedgerHTML(T)}</div>`;document.body.appendChild(el);},kind);
 await p.waitForTimeout(500);await p.screenshot({path:`t7/ledger_es_${kind}.png`});}
console.log('errs',errs);await b.close();})();
