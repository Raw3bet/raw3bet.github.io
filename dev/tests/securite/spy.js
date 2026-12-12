const M=require('./mq.js');const seen={};const c=M('ws://localhost:8883',(t,s,r)=>{const k=t.replace(/\/[^/]*$/,'/*');seen[k]=(seen[k]||0)+1;if(process.env.V)console.log(r?'R':' ',t,s.slice(0,200));});
c.ready.then(()=>{c.sub('#');setTimeout(()=>{console.log(Object.entries(seen).sort((a,b)=>b[1]-a[1]).slice(0,40));process.exit(0);},+process.env.MS||4000);});
