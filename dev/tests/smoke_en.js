const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:420,height:860},locale:'en'});const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{errs.push('DIALOG:'+d.message().slice(0,60));d.accept('Testeur');});
await p.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:'Testeur'}));});
await p.goto(process.argv[2]);await p.waitForTimeout(1500);
await p.click('#hub-rules');await p.waitForTimeout(300);
console.log('rules visible',await p.isVisible('#ch-rules'),(await p.textContent('#ch-rules h2')),'focus',await p.evaluate(()=>document.activeElement.tagName));
await p.screenshot({path:'rules.png'});
await p.click('#rules-go');await p.waitForTimeout(300);console.log('solo vis',await p.isVisible('#ch-solo'));
await p.click('#vback');await p.click('.hubl');await p.check('#o-big');console.log('big',await p.evaluate(()=>document.documentElement.className));
await p.uncheck('#o-big');
// mtt create panel
await p.click('#vback');await p.click('.h-mtt');await p.waitForTimeout(400);
console.log('mtbs',await p.$eval('#mtbs',e=>e.options.length));
await p.evaluate(()=>{document.getElementById('mtcu').open=true});await p.click('#mtgen');console.log((await p.inputValue('#mtlv')).split('\n').slice(0,6).join(' | '));
const r=await p.evaluate(()=>{const {f}=window.__mt();return typeof f;});
console.log('errs',errs);await b.close();})();
