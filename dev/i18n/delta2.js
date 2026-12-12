const fs=require('fs');const LANG='en';
const REF=JSON.parse(fs.readFileSync('units_ref.json'));const tr={};
for(let i=1;i<=4;i++)Object.assign(tr,JSON.parse(fs.readFileSync(`${LANG}_${i}.json`)));
const key=u=>u.f+'\u0001'+u.segs.map(x=>x.t).join('\u0002');const map={};
for(const u of REF){const t=tr[String(u.id)];if(t&&t.length===u.segs.length)map[key(u)]=1;}
for(const b of ['d','e']){if(!fs.existsSync(`todo_${b}.json`))continue;const D=JSON.parse(fs.readFileSync(`${LANG}_${b}.json`)),TD=JSON.parse(fs.readFileSync(`todo_${b}.json`));for(const u of TD)if(D[u.id])map[u.key]=1;}
const CUR=JSON.parse(fs.readFileSync('units_cur.json'));const src={};
const club=fs.readFileSync('/home/user/headsup/club.js','utf8'),cut=club.indexOf('// ================= talkie-walkie');
const un=(u,t)=>u.k==='s'&&u.q==="'"?t.replace(/\\'/g,"'"):u.k==='s'&&u.q==='"'?t.replace(/\\"/g,'"'):t;
const out=[];let n=0;
for(const u of CUR){if(map[key(u)])continue;const s=src[u.f]=src[u.f]||fs.readFileSync('/home/user/headsup/'+u.f,'utf8');
 const st=u.segs[0].s;const before=s.slice(Math.max(0,st-6),st);if(/L3\(\s*['"`]$/.test(before))continue;
 // L3 en/es args: preceded by ', after an L3 first arg — skip if inside L3( ... ) : look back 400 chars for L3( without closing
 const back=s.slice(Math.max(0,st-500),st);const k=back.lastIndexOf('L3(');if(k>=0&&!/\)\s*[;}]/.test(back.slice(k))&&/['"`]\s*,\s*['"`]$/.test(back))continue;
 if(u.f==='club.js'&&st>cut)continue;
 const txt=u.segs.map(x=>x.t).join(' ').replace(/<[^>]*>/g,'');if(!/[a-zA-Zéèàù]{2,}/.test(txt))continue;
 out.push({id:'e'+(n++),file:u.f,key:key(u),segs:u.segs.map(x=>un(u,x.t)),between:u.exprs});}
fs.writeFileSync('todo_e_raw.json',JSON.stringify(out));console.log(out.length);
const by={};for(const u of out)by[u.file]=(by[u.file]||0)+1;console.log(by);
console.log(out.slice(0,40).map(u=>u.id+' '+u.segs.join('⟦⟧').replace(/\n/g,'⏎').slice(0,110)).join('\n'));
