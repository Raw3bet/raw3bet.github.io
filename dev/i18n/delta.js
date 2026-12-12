const fs=require('fs');const REF=JSON.parse(fs.readFileSync('units_ref.json')),CUR=JSON.parse(fs.readFileSync('units_cur.json'));
const key=u=>u.f+'\u0001'+u.segs.map(x=>x.t).join('\u0002');const have=new Set(REF.map(key));
const club=fs.readFileSync('/home/user/headsup/club.js','utf8'),cut=club.indexOf('// ================= talkie-walkie');
const un=(u,t)=>u.k==='s'&&u.q==="'"?t.replace(/\\'/g,"'"):u.k==='s'&&u.q==='"'?t.replace(/\\"/g,'"'):t;
const out=[];let n=0;for(const u of CUR){if(have.has(key(u)))continue;if(u.f==='club.js'&&u.segs[0].s>cut)continue;const txt=u.segs.map(x=>x.t).join(' ').replace(/<[^>]*>/g,'');if(!/[a-zA-Zéèàù]{2,}/.test(txt))continue;if(/^(Escape|Enter)$/.test(txt.trim()))continue;
 out.push({id:'d'+(n++),file:u.f,key:key(u),segs:u.segs.map(x=>un(u,x.t)),between:u.exprs});}
fs.writeFileSync('todo_d.json',JSON.stringify(out,null,0).replace(/\},\{"id"/g,'},\n{"id"'));fs.writeFileSync('src_d.txt',out.map(u=>u.id+'\t'+u.segs.map(s=>s.replace(/\n/g,'⏎')).join('⟦⟧')).join('\n')+'\n');console.log(out.length,out.reduce((a,u)=>a+u.segs.join('').length,0));
