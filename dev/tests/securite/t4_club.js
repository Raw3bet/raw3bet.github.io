const M=require('./mq.js');const S=require('./sign.js');const NS='pokerclubfr7/v1/f/';
(async()=>{const L=await require('./lib.js')();const mal=await S(),out=await S();const malU='mal'+L.rid().slice(0,5);let club=null;
const a=M('ws://localhost:8883',async(t,s)=>{if(!s)return;try{const o=JSON.parse(JSON.parse(s).d);if(o.k==='club'){club=o;}}catch(e){}});await a.ready;a.sub(NS+'i/'+malU+'/+');
const alice=await L.mk('A','Alice');const aliceU=await alice.evaluate(()=>frUid());
a.pub(NS+'i/'+aliceU+'/'+malU,await mal.wrap({k:'req',from:malU,to:aliceU,n:'Malo',av:'a3',t:Date.now()}),true);
a.pub(NS+'p/'+malU,await mal.wrap({u:malU,n:'Malo',av:'a3',t:Date.now()}),true);
await alice.waitForTimeout(2000);await alice.evaluate(()=>frOpen());await alice.waitForTimeout(500);await alice.click('[data-acc]');await alice.waitForTimeout(1500);
await alice.fill('#cb-in','Les jeudis');await alice.click('#cb-mk');await alice.waitForTimeout(1500);await alice.click('[data-cbadd]');await alice.waitForTimeout(2500);
console.log('Malo reçoit le club :',club&&club.id,club&&club.name);
// 1) un NON-membre publie un résultat
a.pub(NS+'c/'+club.id+'/r/fakeout1',await out.wrap({cb:club.id,by:'zzzzzzzz',g:'fakeout1',t:Date.now(),h:'X',cash:true,rows:[{u:'zzzzzzzz',n:'Intrus',net:9999},{u:aliceU,n:'Alice',net:-9999}]}),true);
// 2) le membre Malo publie un faux résultat (aucune partie jouée)
a.pub(NS+'c/'+club.id+'/r/fakemal1',await mal.wrap({cb:club.id,by:malU,g:'fakemal1',t:Date.now(),h:'Alice',cash:true,rows:[{u:malU,n:'Malo',net:5000,pl:1},{u:aliceU,n:'Alice',net:-5000,pl:2}]}),true);
// 3) Malo ajoute un faux membre portant l'identifiant d'un autre joueur, avec SA clé ; et tente de renommer le club
const info={id:club.id,name:'Club de Malo',owner:club.owner,ok:club.ok,m:club.m.concat([{u:'victim01',n:'Victor',av:'a1',k:mal.ks}]),gone:[],by:malU,t:Date.now()};
await new Promise(r=>setTimeout(r,800));a.pub(NS+'c/'+club.id+'/i',await mal.wrap(info),true);
await alice.waitForTimeout(2500);
const c=await alice.evaluate(id=>JSON.stringify(cbLoad().find(x=>x.id===id)),club.id);const C=JSON.parse(c);
console.log('Nom du club chez Alice:',C.name,'| membres:',C.m.map(x=>x.n+'('+x.u+')').join(', '));
console.log('Résultats acceptés:',C.res.map(r=>r.g+':'+r.rows.map(x=>x.n+' '+x.net).join('/')).join(' ; '));
await alice.evaluate(()=>{});await alice.screenshot({path:'shots/club_faux_resultat.png'});
// 4) Malo efface le résultat conservé / message vide
console.log(L.errs.slice(0,5));a.close();await L.b.close();process.exit(0);})();
