// usage: node txt2json.js LANG N  → lit LANG_N.txt, vérifie, écrit LANG_N.json
const fs=require('fs');const [,,L,N]=process.argv;const src={};for(const u of JSON.parse(fs.readFileSync(`${__dirname}/todo_${N}.json`)))src[u.id]=u;
const out={},err=[];const lines=fs.readFileSync(`${__dirname}/${L}_${N}.txt`,'utf8').split('\n').filter(x=>x.trim());
const tags=s=>(s.match(/<\/?[a-z][^>]*>/gi)||[]).map(t=>t.replace(/\s.*$/,'').replace(/>$/,'')).sort().join(',');
const ents=s=>(s.match(/&[#a-z0-9]+;/gi)||[]).sort().join(',');
for(const ln of lines){const i=ln.indexOf('\t');if(i<0){err.push('pas de tabulation : '+ln.slice(0,60));continue;}const id=ln.slice(0,i).trim(),u=src[id];if(!u){err.push('id inconnu '+id);continue;}
 if(ln.slice(i+1).trim()==='='){out[id]=null;continue;}const segs=ln.slice(i+1).split('⟦⟧').map(s=>s.replace(/⏎/g,'\n'));if(segs.length!==u.segs.length){err.push(`${id}: ${segs.length} segments au lieu de ${u.segs.length}`);continue;}
 const a=u.segs.join('⟦⟧'),b=segs.join('⟦⟧');if(tags(a)!==tags(b))err.push(`${id}: balises HTML différentes`);if(ents(a)!==ents(b))err.push(`${id}: entités HTML différentes`);
 out[id]=segs;}
const missing=Object.keys(src).filter(id=>!(id in out));
fs.writeFileSync(`${__dirname}/${L}_${N}.json`,JSON.stringify(out,null,0).replace(/\],"/g,'],\n"'));
console.log(`${L}_${N}: ${Object.keys(out).length}/${Object.keys(src).length} traduits`+(missing.length?`, manquants: ${missing.slice(0,30).join(' ')}${missing.length>30?' …':''}`:'')+(err.length?`\nPROBLÈMES (${err.length}):\n`+err.slice(0,40).join('\n'):'\nAucun problème.'));
