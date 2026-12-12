const s=crypto.subtle;const b64=u=>Buffer.from(new Uint8Array(u)).toString('base64');
module.exports=async()=>{const kp=await s.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);const j=await s.exportKey('jwk',kp.publicKey);const spk={kty:'EC',crv:'P-256',x:j.x,y:j.y,ext:true};
 return{spk,ks:j.x+'.'+j.y,wrap:async o=>{const d=JSON.stringify(o);const sg=await s.sign({name:'ECDSA',hash:'SHA-256'},kp.privateKey,new TextEncoder().encode(d));return JSON.stringify({d,s:b64(sg),k:spk});}};};
