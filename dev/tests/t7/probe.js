const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const pg=await b.newPage({locale:'fr-FR'});await pg.addInitScript(()=>{localStorage.setItem('hu-me',JSON.stringify({nick:'Nico',av:'a2'}))});
await pg.goto('http://localhost:8765/index.html?local');await pg.waitForTimeout(400);
const r=await pg.evaluate(async()=>{const {mStart,mStep,mContinue,me}=window.__m;window.__mfast=1;me.mode='c';me.bl=[5,10];me.pause=0;me.coach=false;mStart('m6');const T=window.__m.MT;T.seats.forEach(x=>{x.bot=true;x.sk='exp';});mStep();const out=[];let h=0;
for(let k=0;k<200000&&h<300;k++){await new Promise(r=>setTimeout(r,0));const s=window.__m.MT.s;if(s.phase==='done'){h++;if(h%50===0)out.push(h+': bb='+s.bb+' cash='+!!T.cash+' mode='+(T.f&&T.f.mode)+' stacks='+T.seats.map(x=>x.stack).join(',')+' buy='+T.seats.map(x=>x.buy).join(','));mContinue();mStep();}}return out;});
console.log(r.join('\n'));await b.close();})();
