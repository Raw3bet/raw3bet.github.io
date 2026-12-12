// extrait les textes de l'appli (littéraux JS entiers, texte HTML), avec leurs positions exactes
const acorn=require('acorn'),walk=require('acorn-walk'),fs=require('fs');
const SRC=process.env.SRC||'/home/user/headsup/',FILES=['v2.html','brain.js','progress.js','hands.js','exo.js','calc.js','cloud.js','multi.js','club.js','fun.js','faces.js'];
const units=[];let id=0;
const fr=t=>/[A-Za-zÀ-ÿ]{2}/.test(t)&&(/[àâçéèêëîïôûùüœÀÂÇÉÈÊÎÔÛ]/.test(t)||/[A-Za-z]\s+[A-Za-z]/.test(t)||/^[A-ZÉ][a-zé]+[ !.:?…]*$/.test(t.trim()));
const codeish=t=>/^[\w\-.#:\[\]=>()!&|?+*\/,; %$'"]*$/.test(t)&&!/\s[a-zé]{2,}\s/.test(t)&&!/[A-Z][a-z]/.test(t);
function doJS(file,code,off){let ast;try{ast=acorn.parse(code,{ecmaVersion:'latest',sourceType:'script',allowHashBang:true,allowReturnOutsideFunction:true});}catch(e){console.error('PARSE',file,e.message);return;}
 walk.full(ast,n=>{
  if(n.type==='Literal'&&typeof n.value==='string'){const raw=code.slice(n.start+1,n.end-1);if(fr(raw)&&!codeish(raw))units.push({id:id++,f:file,k:'s',q:code[n.start],segs:[{s:off+n.start+1,e:off+n.end-1,t:raw}]});}
  if(n.type==='TemplateLiteral'){const segs=n.quasis.map(q=>({s:off+q.start,e:off+q.end,t:code.slice(q.start,q.end)}));const all=segs.map(x=>x.t).join('${…}');if(fr(all.replace(/<[^>]*>/g,' ')))units.push({id:id++,f:file,k:'t',segs,exprs:n.expressions.map(x=>code.slice(x.start,x.end).slice(0,80))});}
 });}
for(const f of FILES){const s=fs.readFileSync(SRC+f,'utf8');
 if(f.endsWith('.html')){const re=/<script>([\s\S]*?)<\/script>/g;let m;const spans=[];while((m=re.exec(s))){const st=m.index+8;doJS(f,m[1],st);spans.push([m.index,re.lastIndex]);}
  // texte HTML hors <script>/<style>
  const mask=s.split('');for(const[a,b]of spans)for(let i=a;i<b;i++)mask[i]='\0';const st2=/<style[\s\S]*?<\/style>/g;while((m=st2.exec(s)))for(let i=m.index;i<st2.lastIndex;i++)mask[i]='\0';const H=mask.join('');
  const tr=/>([^<>\0]+)</g;while((m=tr.exec(H))){const t=m[1];if(t.trim()&&fr(t)){const a=m.index+1;units.push({id:id++,f,k:'h',segs:[{s:a,e:a+t.length,t}]});}}
  const at=/(placeholder|title|aria-label|content|alt)="([^"\0]+)"/g;while((m=at.exec(H))){const t=m[2];if(fr(t)&&!/^width=/.test(t)){const a=m.index+m[1].length+2;units.push({id:id++,f,k:'a',segs:[{s:a,e:a+t.length,t}]});}}}
 else doJS(f,s.split(/if\(typeof module/)[0],0);}
fs.writeFileSync(process.env.OUT||'units.json',JSON.stringify(units));
console.log('unités',units.length,'segments',units.reduce((a,u)=>a+u.segs.length,0),'caractères',units.reduce((a,u)=>a+u.segs.reduce((b,x)=>b+x.t.length,0),0));
const by={};units.forEach(u=>by[u.f]=(by[u.f]||0)+1);console.log(by);
