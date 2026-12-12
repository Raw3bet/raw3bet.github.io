(async()=>{const L=await require('./lib.js')();const p=await L.mk('A','Alice');
console.log(await p.evaluate(()=>({frWrap:typeof frWrap,frMq:typeof frMq,frSend:typeof frSend,frUid:typeof frUid==='function'?frUid():null,clEnc:typeof clEnc,cbLoad:typeof cbLoad,csp:document.querySelector('meta[http-equiv]')?.outerHTML||'none',sw:'serviceWorker' in navigator})));
console.log(L.errs);await L.b.close();})();
