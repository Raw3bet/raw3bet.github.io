const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const e=[];
const URL=process.argv[2]||'http://localhost:8766/index.html';
for(const ids of [['g1','q1','b1'],['h20','d15','n14']]){
const c=await b.newContext({...devices['Galaxy S9+']});await c.addInitScript(i=>{localStorage.setItem('hu-tour','1');localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-missopen','1');localStorage.setItem('hu-me',JSON.stringify({nick:'Léa',nickSet:1,av:'a2',goldSeen:true}));const d=new Date();localStorage.setItem('hu-miss',JSON.stringify({day:d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(),ids:i,base:{games:0,exo:0,ok:0,hands:0,bank:0,g14:0},got:[],bonus:0}));},ids);
const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto(URL);await p.waitForTimeout(1500);
if(ids[0]==='g1')await p.screenshot({path:'t7/missgo.png',clip:{x:0,y:0,width:412,height:700}});
for(const id of ids){await p.evaluate(()=>{showView(null);try{homeCard();}catch(e){}});await p.waitForTimeout(300);
 await p.click(`[data-mr="${id}"] .miss-t`);await p.waitForTimeout(500);
 const v=await p.evaluate(()=>[...document.querySelectorAll('#lobby .vsel')].map(x=>x.id).join(',')+' | '+(location.hash));
 console.log(id,'->',v);}
await c.close();}
console.log('errs',e);await b.close();})();
