const fs=require('fs');const U=JSON.parse(fs.readFileSync('units.json'));
const un=(u,t)=>u.k==='s'&&u.q==="'"?t.replace(/\\'/g,"'"):u.k==='s'&&u.q==='"'?t.replace(/\\"/g,'"'):t;
const items=U.map(u=>{const o={id:u.id,file:u.f,segs:u.segs.map(x=>un(u,x.t))};if(u.exprs&&u.exprs.length)o.between=u.exprs;return o;});
const N=4,sz=Math.ceil(items.length/N);for(let i=0;i<N;i++)fs.writeFileSync(`todo_${i+1}.json`,JSON.stringify(items.slice(i*sz,(i+1)*sz),null,0).replace(/\},\{"id"/g,'},\n{"id"'));
console.log(items.length,sz);
