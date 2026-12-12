const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
for(const big of [false,true])for(const [u,loc] of [['http://localhost:8766/index.html','fr-FR'],['http://localhost:8771/b_en/sa/index.html','en-US'],['http://localhost:8771/b_es/sa/index.html','es-ES']])for(const lv of ['deb','pro','mix']){
const c=await b.newContext({viewport:{width:360,height:740},locale:loc});await c.addInitScript(([big,lv])=>{localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Léa',nickSet:1,av:'a2',goldSeen:true,big,qlv:lv}));},[big,lv]);
const p=await c.newPage();await p.goto(u);await p.waitForTimeout(2000);
const r=await p.evaluate(()=>{const row=document.querySelector('.hq-lv'),go=document.querySelector('.hq-go').getBoundingClientRect(),last=row.lastElementChild.getBoundingClientRect(),on=row.querySelector('.on span');return{fits:last.right<=row.getBoundingClientRect().right+0.5&&last.right<go.left,cut:on.offsetParent&&on.scrollWidth>on.clientWidth+1,t:document.querySelector('.hq-t').innerText,h:Math.round(document.querySelector('.hq').getBoundingClientRect().height)};});
console.log(big?'BIG':'std',loc,lv,JSON.stringify(r));
if(lv==='pro'&&loc==='fr-FR')await p.screenshot({path:'t7/qfit'+big+'.png',clip:{x:0,y:250,width:360,height:130}});await c.close();}
await b.close();})();
