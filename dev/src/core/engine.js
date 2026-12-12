// ---- ENGINE (shared with page) ----
const R='AKQJT98765432';
function name(k){const i=Math.floor(k/13),j=k%13;return i===j?R[i]+R[i]:i<j?R[i]+R[j]+'s':R[j]+R[i]+'o';}
function combos(k){const i=Math.floor(k/13),j=k%13,ri=12-i,rj=12-j,out=[];
 if(i===j){for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)out.push([ri*4+a,ri*4+b]);}
 else if(i<j){for(let s=0;s<4;s++)out.push([ri*4+s,rj*4+s]);}
 else{for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(a!==b)out.push([rj*4+a,ri*4+b]);}
 return out;}
let EQ,W,CMB,ORDER,RANKPCT;
function init(b64){
  const bin=typeof atob!=='undefined'?Uint8Array.from(atob(b64),c=>c.charCodeAt(0)):new Uint8Array(Buffer.from(b64,'base64'));
  const u=new Uint16Array(bin.buffer,bin.byteOffset,169*169);EQ=new Float64Array(169*169);for(let i=0;i<u.length;i++)EQ[i]=u[i]/10000;
  CMB=[];for(let k=0;k<169;k++)CMB.push(combos(k));
  W=new Float64Array(169*169);
  for(let a=0;a<169;a++){const x=CMB[a][0];for(let b=0;b<169;b++){let n=0;for(const y of CMB[b])if(y[0]!==x[0]&&y[0]!==x[1]&&y[1]!==x[0]&&y[1]!==x[1])n++;W[a*169+b]=n;}}
  // order by equity vs random
  const ev=[];for(let a=0;a<169;a++){let s=0,t=0;for(let b=0;b<169;b++){s+=W[a*169+b]*EQ[a*169+b];t+=W[a*169+b];}ev.push(s/t);}
  ORDER=[...Array(169).keys()].sort((a,b)=>ev[b]-ev[a]);
  RANKPCT=new Float64Array(169);let c=0;for(const k of ORDER){c+=CMB[k].length;RANKPCT[k]=c/1326*100;}
}
function topRange(pct){const r=new Float64Array(169);for(const k of ORDER)if(RANKPCT[k]-CMB[k].length/1326*100<pct-1e-9)r[k]=1;return r;}
function pct(r){let c=0;for(let k=0;k<169;k++)c+=r[k]*CMB[k].length;return c/1326*100;}
// eq of hand a vs range r (with removal); returns [eq, weight]
function eqVs(a,r){let s=0,t=0;const o=a*169;for(let b=0;b<169;b++){if(!r[b])continue;const w=r[b]*W[o+b];s+=w*EQ[o+b];t+=w;}return [t?s/t:0.5,t];}
// game: S stack, c[] investments per seat, hero seat, callers ordered seats, restrict{seat:range}, bf
function solve(g,iters=80){
  const {S,c,hero,callers,restrict={},bf=1}=g;const tot=c.reduce((a,b)=>a+b,0);
  const H=new Float64Array(169).fill(1);const C=callers.map(j=>{const r=topRange(20);if(restrict[j])for(let k=0;k<169;k++)r[k]=Math.min(r[k],restrict[j][k]);return r;});
  let res;
  const brHero=()=>{const ev=new Float64Array(169);
    for(let h=0;h<169;h++){let pf=1,e=0;
      callers.forEach((j,ix)=>{const [q,t]=eqVs(h,C[ix]);const all=restrict[j]?eqVs(h,restrict[j])[1]:1326-(CMB[h].length?0:0);const tw=restrict[j]?all:sumW(h);
        const pc=tw?t/tw:0;const pot=2*S+tot-c[hero]-c[j];const win=pot-(S-c[hero]),lose=-(S-c[hero]);
        e+=pf*pc*(q*win+(1-q)*lose*bf);pf*=(1-pc);});
      e+=pf*tot;ev[h]=e;}
    return ev;};
  const brCall=(ix)=>{const j=callers[ix];const ev=new Float64Array(169);
    for(let b=0;b<169;b++){const [q]=eqVs(b,H);const pot=2*S+tot-c[hero]-c[j];ev[b]=q*(pot-(S-c[j]))+(1-q)*(-(S-c[j]))*bf;if(restrict[j]&&!restrict[j][b])ev[b]=-1e9;}
    return ev;};
  for(let t=1;t<=iters;t++){const a=1/(t+1);
    const eh=brHero();for(let k=0;k<169;k++)H[k]+=((eh[k]>0?1:0)-H[k])*a;
    callers.forEach((j,ix)=>{const ec=brCall(ix);for(let k=0;k<169;k++)C[ix][k]+=((ec[k]>0?1:0)-C[ix][k])*a;});
  }
  const eh=brHero();const hero01=new Float64Array(169);for(let k=0;k<169;k++)hero01[k]=eh[k]>0?1:0;
  const Hs=H.slice();H.set(hero01);
  const callR=callers.map((j,ix)=>{const ec=brCall(ix);const r=new Float64Array(169);for(let k=0;k<169;k++)r[k]=ec[k]>0?1:0;return {seat:j,range:r,ev:ec};});
  return {push:hero01,pushEV:eh,calls:callR};
}
const SW=new Float64Array(169);function sumW(h){if(!SW[h]){let t=0;for(let b=0;b<169;b++)t+=W[h*169+b];SW[h]=t;}return SW[h];}
if(typeof module!=='undefined')module.exports={init,solve,topRange,pct,name,eqVs,get ORDER(){return ORDER}};
