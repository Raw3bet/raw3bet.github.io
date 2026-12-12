// client MQTT 3.1.1 minimal sur WebSocket (Node 22)
module.exports=function(url='ws://localhost:8883',onMsg=()=>{}){
 const enc=new TextEncoder(),dec=new TextDecoder();let buf=new Uint8Array(0),pid=1;
 const vlen=n=>{const o=[];do{let b=n%128;n=Math.floor(n/128);if(n>0)b|=128;o.push(b);}while(n>0);return o;};
 const str=s=>{const b=typeof s==='string'?enc.encode(s):s;return[b.length>>8,b.length&255,...b];};
 const pkt=(h,body)=>{const L=vlen(body.length),a=new Uint8Array(1+L.length+body.length);a[0]=h;a.set(L,1);a.set(body,1+L.length);return a;};
 const ws=new WebSocket(url,'mqtt');ws.binaryType='arraybuffer';
 const ready=new Promise(r=>{ws.onopen=()=>ws.send(pkt(0x10,new Uint8Array([...str('MQTT'),4,2,0,60,...str('atk'+Math.random().toString(36).slice(2,8))])));ws.onmessage=e=>{const d=new Uint8Array(e.data);const n=new Uint8Array(buf.length+d.length);n.set(buf);n.set(d,buf.length);buf=n;
  for(;;){if(buf.length<2)return;let m=1,v=0,i=1,b;do{if(i>=buf.length)return;b=buf[i++];v+=(b&127)*m;m*=128;}while(b&128);if(buf.length<i+v)return;const h=buf[0],body=buf.subarray(i,i+v);buf=buf.slice(i+v);const ty=h>>4;
   if(ty===2)r();else if(ty===3){const tl=(body[0]<<8)|body[1],t=dec.decode(body.subarray(2,2+tl));let p=2+tl;if((h>>1)&3)p+=2;onMsg(t,dec.decode(body.subarray(p)),!!(h&1));}}};});
 setInterval(()=>{try{ws.send(new Uint8Array([0xC0,0]));}catch(e){}},20000).unref();
 return{ready,sub:t=>ws.send(pkt(0x82,new Uint8Array([0,pid++&255||1,...str(t),0]))),
  pub:(t,s,ret)=>ws.send(pkt(ret?0x31:0x30,new Uint8Array([...str(t),...(typeof s==='string'?enc.encode(s):s)]))),close:()=>ws.close()};};
