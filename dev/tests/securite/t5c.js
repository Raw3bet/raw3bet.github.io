const M=require('./mq.js');const S=require('./sign.js');const NS='pokerclubfr7/v1/';
const lat=async p=>{const t=Date.now();const r=await Promise.race([p.evaluate(()=>1),new Promise(r=>setTimeout(()=>r('TIMEOUT'),20000))]);return r==='TIMEOUT'?'>20000':Date.now()-t;};
(async()=>{const L=await require('./lib.js')();const v=await L.mk('V','Victime');const vu=await v.evaluate(()=>frUid());const a=M();await a.ready;const k=await S();const N=1000;
for(let i=0;i<N;i++){const u=('s'+i.toString(36)).padEnd(8,'0');a.pub(NS+'f/i/'+vu+'/'+u,await k.wrap({k:'req',from:u,to:vu,n:'Spam '+i,av:'a1',t:Date.now()}),true);}
await v.waitForTimeout(8000);console.log('latence',await lat(v));
console.log('demandes stockées:',await v.evaluate(()=>frLoad().filter(f=>f.st==='in').length),'taille hu-friends',await v.evaluate(()=>(localStorage.getItem('hu-friends')||'').length),'badge',await v.evaluate(()=>document.querySelector('.fr-bd')?.textContent));
let t0=Date.now();await v.evaluate(()=>frOpen());console.log('ouverture Mes amis',Date.now()-t0,'ms');await v.screenshot({path:'shots/dos_amis.png'});
for(let i=0;i<N;i++){const u=('s'+i.toString(36)).padEnd(8,'0');a.pub(NS+'f/i/'+vu+'/'+u,'',true);}
await new Promise(r=>setTimeout(r,1500));a.close();await L.b.close();process.exit(0);})();
