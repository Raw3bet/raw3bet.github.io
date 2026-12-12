// 7-card evaluator: cards 0..51, rank = c>>2 (0=2 .. 12=A), suit = c&3
function evalHand(cs){ // cs array of 7
  const rc=new Array(13).fill(0), sc=[0,0,0,0], sm=[0,0,0,0]; let rm=0;
  for(const c of cs){const r=c>>2,s=c&3;rc[r]++;sc[s]++;sm[s]|=1<<r;rm|=1<<r;}
  const straight=m=>{ if((m&0x100F)===0x100F) {/*wheel candidate*/} for(let h=12;h>=4;h--){const mk=0x1F<<(h-4);if((m&mk)===mk)return h;} if((m&0x100F)===0x100F)return 3; return -1;};
  for(let s=0;s<4;s++) if(sc[s]>=5){const st=straight(sm[s]); if(st>=0) return 8<<20|st; let k=0,v=0;for(let r=12;r>=0&&k<5;r--) if(sm[s]>>r&1){v=v<<4|r;k++;} return 5<<20|v;}
  let quad=-1,trips=[],pairs=[],singles=[];
  for(let r=12;r>=0;r--){const n=rc[r]; if(n===4)quad=r; else if(n===3)trips.push(r); else if(n===2)pairs.push(r); else if(n===1)singles.push(r);}
  if(quad>=0){let k=-1;for(let r=12;r>=0;r--) if(r!==quad&&rc[r]){k=r;break;} return 7<<20|quad<<4|k;}
  if(trips.length&&(trips.length>1||pairs.length)){const t=trips[0];const p=trips.length>1?Math.max(trips[1],pairs[0]??-1):pairs[0];return 6<<20|t<<4|p;}
  const st=straight(rm); if(st>=0) return 4<<20|st;
  if(trips.length){const k=[...pairs,...singles].sort((a,b)=>b-a);return 3<<20|trips[0]<<8|k[0]<<4|k[1];}
  if(pairs.length>=2){const k=[...pairs.slice(2),...singles].sort((a,b)=>b-a);return 2<<20|pairs[0]<<8|pairs[1]<<4|k[0];}
  if(pairs.length){return 1<<20|pairs[0]<<12|singles[0]<<8|singles[1]<<4|singles[2];}
  return singles[0]<<16|singles[1]<<12|singles[2]<<8|singles[3]<<4|singles[4];
}
module.exports={evalHand};
