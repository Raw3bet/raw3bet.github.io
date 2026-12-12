const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();
for(const [u,loc] of [['http://localhost:8766/','fr-FR'],['http://localhost:8771/b_en/sa/','en']]){
const p=await b.newPage({viewport:{width:390,height:844},locale:loc});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept('T'));
await p.addInitScript(()=>{localStorage.setItem('hu-prog',JSON.stringify({xp:100,games:2,wins:0,itm:0,fmt:{},grades:[],tot:{dec:0,ok:0,mid:0,bad:0,folds:0,aiCalls:0},badges:{},streak:0,stHU:52,sth:{h:40,vpip:30,pfr:22,tbo:10,tb:2,cbo:12,cb:8,sf:15,sd:6,wsd:3,ca:10,br:20}}));});
await p.goto(u);await p.waitForTimeout(1500);await p.evaluate(()=>{const g=document.getElementById('gold');if(g)g.remove();document.querySelector('[data-go="ch-prog"]').click();});await p.waitForTimeout(800);
console.log(loc,await p.evaluate(()=>[...document.querySelectorAll('#prog p.note')].map(x=>x.textContent).filter(t=>/tête-à-tête|heads-up/.test(t)).join(' | ')+' ST='+document.querySelectorAll('#prog .st').length),errs);await p.close();}
await b.close();})();
