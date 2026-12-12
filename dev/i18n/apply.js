// applique une langue : ré-extrait les textes du code actuel, retrouve leur traduction par le texte d'origine, écrit les fichiers traduits
const fs=require('fs'),cp=require('child_process');const [,,LANG,DEST]=process.argv;
const REF=JSON.parse(fs.readFileSync(__dirname+'/units_ref.json'));const tr={};
for(let i=1;i<=4;i++){const f=`${__dirname}/${LANG}_${i}.json`;if(fs.existsSync(f))Object.assign(tr,JSON.parse(fs.readFileSync(f)));}
const key=u=>u.f+'\u0001'+u.segs.map(x=>x.t).join('\u0002');const map={};for(const u of REF){const t=tr[String(u.id)];if(t&&Array.isArray(t)&&t.length===u.segs.length)map[key(u)]=t;}
for(const B of ['d','e']){const fd=`${__dirname}/${LANG}_${B}.json`;if(fs.existsSync(fd)){const D=JSON.parse(fs.readFileSync(fd)),TD=JSON.parse(fs.readFileSync(__dirname+'/todo_'+B+'.json'));for(const u of TD){const t=D[u.id];if(t&&Array.isArray(t))map[u.key]=t;}}}
cp.execSync(`SRC=/home/user/headsup/ OUT=${__dirname}/units_cur.json node ${__dirname}/extract.js`,{stdio:'ignore'});
const CUR=JSON.parse(fs.readFileSync(__dirname+'/units_cur.json'));
const qe=(t,q)=>{let o='';for(let i=0;i<t.length;i++){const c=t[i];if(c==='\\'){o+=c+(t[i+1]||'');i++;continue;}if(c===q)o+='\\'+c;else if(c==='\n')o+='\\n';else o+=c;}return o;};
const esc=(u,t)=>{if(u.k==='s')return qe(t,u.q);
 if(u.k==='t')return qe(t,'`').replace(/\$\{/g,'\\${');if(u.k==='a')return t.replace(/"/g,'&quot;');return t;};
// les segments 's' ont été donnés aux traducteurs sans échappement : on ré-échappe ; les 't' et 'h' sont du texte source brut
const files={};let hit=0,miss=0;const missL=[];
for(const u of CUR){const t=map[key(u)];if(!t){miss++;missL.push(u.segs.map(x=>x.t).join('…').slice(0,90));continue;}hit++;(files[u.f]=files[u.f]||[]).push(...u.segs.map((x,k)=>({s:x.s,e:x.e,t:u.k==='h'?t[k]:esc(u,t[k])})));}
for(const f of Object.keys(files)){let s=fs.readFileSync('/home/user/headsup/'+f,'utf8');const R=files[f].sort((a,b)=>b.s-a.s);for(const r of R)s=s.slice(0,r.s)+r.t+s.slice(r.e);fs.writeFileSync(DEST+'/'+f,s);}
fs.writeFileSync(`${__dirname}/miss_${LANG}.txt`,missL.join('\n'));console.log(LANG,'traduits',hit,'non traduits',miss);
