const M=require('./mq.js');
(async()=>{const L=await require('./lib.js')();
const h=await L.mk('H','<img src=x onerror=alert(1)>');
// espion : un seul abonnement '+' voit toutes les tables actives
const codes=new Set();const a=M('ws://localhost:8883',(t)=>{const m=t.match(/v1\/c-(\d+)$/);if(m)codes.add(m[1]);});await a.ready;a.sub('pokerclubfr7/v1/+');
await h.evaluate(()=>showView('ch-amis'));await h.waitForTimeout(400);await h.click('#ccreate');await h.waitForTimeout(3000);
const code=await h.evaluate(()=>__m.CL.code);console.log('code privé de l\'hôte',code,'| tables vues par l\'espion:',[...codes].join(','));
const x=await L.mk('X','Intrus');await x.evaluate(()=>showView('ch-amis'));await x.waitForTimeout(300);await x.fill('#joincode',code);await x.click('#join');await x.waitForTimeout(6000);
console.log('intrus CL',await x.evaluate(()=>__m.CL&&[__m.CL.code,__m.CL.host]),'vue',await x.evaluate(()=>[...document.querySelectorAll('.view.on,.vsel,#ctab.on,#cwait:not([hidden])')].map(e=>e.id).join(',')));await h.waitForTimeout(3000);
console.log('Hôte voit :',await h.evaluate(()=>document.querySelector('#ctab')?.innerText.replace(/\s+/g,' ').slice(0,300)));
console.log('Intrus voit :',await x.evaluate(()=>(document.querySelector('#ctab.on')||document.querySelector('#cwait'))?.innerText.replace(/\s+/g,' ').slice(0,300)));
console.log('img injectées chez intrus:',await x.evaluate(()=>document.querySelectorAll('#ctab img,#mytbl img,#cwait img').length),'dialog',x.lastDialog);
await h.screenshot({path:'shots/intrus_table_privee.png'});
console.log(L.errs.slice(0,5));a.close();await L.b.close();process.exit(0);})();
