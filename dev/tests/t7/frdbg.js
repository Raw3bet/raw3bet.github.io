const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1,locale:'fr-FR'});const p=await c.newPage();
p.on('console',m=>console.log('C:',m.text().slice(0,200)));p.on('pageerror',e=>console.log('E:',e.message));
await c.addInitScript(()=>{localStorage.setItem('hu-me',JSON.stringify({nick:'Zed'}));});
await p.goto('http://localhost:8766/');await p.waitForTimeout(2500);
console.log(await p.evaluate(async()=>{try{if(typeof frRender!=="function")return "nofrRender "+typeof frUid+" "+typeof clKeys;const k=await frKeys();const w=await frWrap({a:1});const v=await frVerify(w);return JSON.stringify({k:!!k,FRKS:typeof FRKS,w:(w||'').slice(0,80),v});}catch(e){return 'ERR '+e.message+e.stack}}));
await b.close();})();
