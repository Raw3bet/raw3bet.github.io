const M=require('./mq.js');const S=require('./sign.js');const NS='pokerclubfr7/v1/';
const lat=async p=>{const t=Date.now();await p.evaluate(()=>1);return Date.now()-t;};
(async()=>{const L=await require('./lib.js')();const v=await L.mk('V','Victime');const vu=await v.evaluate(()=>frUid());
await v.evaluate(()=>showView('ch-amis'));await v.waitForTimeout(300);await v.click('#ccreate');await v.waitForTimeout(3000);const code=await v.evaluate(()=>__m.CL.code);
const a=M();await a.ready;const T=NS+'c-'+code;
// A) JSON invalide + message énorme (8 Mo) + 20 000 messages sur la table
a.pub(T,'{pas du json');a.pub(T,'['.repeat(100000));
a.pub(T,JSON.stringify({from:'big',k:'e',t:'chat',d:{nick:'X',txt:'A'.repeat(8e6)}}));
const big=JSON.stringify({from:'big2',k:'p',p:{app:'club1',uid:'bigbig01',nick:'B'.repeat(2e6),av:'a1',cid:'c'}});a.pub(T,big);
await v.waitForTimeout(3000);console.log('A) latence après gros messages',await lat(v),'ms ; erreurs',L.errs.length);
let t0=Date.now();for(let i=0;i<20000;i++)a.pub(T,JSON.stringify({from:'f'+(i%3000),k:'p',p:{app:'club1',uid:('u'+i).padEnd(8,'x').slice(0,8),nick:'Spam'+i,av:'a1',cid:'c'+i}}));
console.log('  envoi 20000 en',Date.now()-t0,'ms');await v.waitForTimeout(4000);
console.log('  latence',await lat(v),'ms ; joueurs affichés à la table:',await v.evaluate(()=>document.querySelectorAll('#ctab .cts').length),'; hu-met:',await v.evaluate(()=>JSON.parse(localStorage.getItem('hu-met')||'[]').length));
await v.screenshot({path:'shots/dos_table.png'});
// B) 2000 fausses demandes d'ami signées (identifiants inventés)
const k=await S();t0=Date.now();
for(let i=0;i<2000;i++){const u=('s'+i.toString(36)).padEnd(8,'0');a.pub(NS+'f/i/'+vu+'/'+u,await k.wrap({k:'req',from:u,to:vu,n:'Spam '+i,av:'a1',t:Date.now()}),true);}
console.log('B) 2000 demandes envoyées en',Date.now()-t0,'ms');await v.waitForTimeout(8000);
console.log('  demandes reçues stockées:',await v.evaluate(()=>frLoad().filter(f=>f.st==='in').length),'; taille hu-friends',await v.evaluate(()=>(localStorage.getItem('hu-friends')||'').length),'; latence',await lat(v));
await v.evaluate(()=>frOpen());await v.waitForTimeout(1500);t0=Date.now();await v.evaluate(()=>frRender());console.log('  temps de rendu Mes amis',Date.now()-t0,'ms');
await v.screenshot({path:'shots/dos_amis.png'});
// rechargement : l'appli redémarre-t-elle ?
await v.reload();await v.waitForTimeout(5000);console.log('  après rechargement latence',await lat(v),'badge',await v.evaluate(()=>document.querySelector('.fr-bd')?.textContent));
// nettoyage des messages conservés de B
for(let i=0;i<2000;i++){const u=('s'+i.toString(36)).padEnd(8,'0');a.pub(NS+'f/i/'+vu+'/'+u,'',true);}
console.log('erreurs:',L.errs.slice(0,6));await new Promise(r=>setTimeout(r,1000));a.close();await L.b.close();process.exit(0);})();
