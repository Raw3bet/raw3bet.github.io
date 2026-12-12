const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1,locale:'fr-FR'});const p=await c.newPage();
p.on('pageerror',e=>console.log('E:',e.message));
await p.goto('http://localhost:8766/');await p.waitForTimeout(2500);
console.log(await p.evaluate(()=>['frRender','frKeys','frWrap','frVerify','frSend','frUid','cbMerge','cbSigner','clKeys'].map(n=>n+':'+typeof window[n]).join(' ')));
console.log(await p.evaluate(()=>[...document.scripts].map(s=>s.src||('inline '+s.text.length+(s.text.includes('frWrap')?' HAS':''))).join(' | ')));
await b.close();})();
