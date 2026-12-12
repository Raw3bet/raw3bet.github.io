const M=require('./mq.js');const NS='pokerclubfr7/v1/';
const lat=async p=>{const t=Date.now();const r=await Promise.race([p.evaluate(()=>1),new Promise(r=>setTimeout(()=>r('TIMEOUT'),20000))]);return r==='TIMEOUT'?'>20000':Date.now()-t;};
(async()=>{const N=+process.argv[2];const L=await require('./lib.js')();const v=await L.mk('V','Victime');
await v.evaluate(()=>showView('ch-amis'));await v.waitForTimeout(300);await v.click('#ccreate');await v.waitForTimeout(3000);const code=await v.evaluate(()=>__m.CL.code);
const a=M();await a.ready;const T=NS+'c-'+code;
for(let i=0;i<N;i++)a.pub(T,JSON.stringify({from:'f'+i,k:'p',p:{app:'club1',uid:('u'+i).padEnd(8,'x').slice(0,8),nick:'Spam'+i,av:'a1',cid:'c'+i}}));
for(const s of [2,6,15,30]){await new Promise(r=>setTimeout(r,s*1000-(s>2?0:0)));console.log(N,'faux joueurs, t+',s,'s latence',await lat(v));}
a.close();await L.b.close().catch(()=>{});process.exit(0);})();
