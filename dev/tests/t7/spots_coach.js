const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:412,height:846},deviceScaleFactor:1,locale:'fr-FR'});
await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('sa-seen','29990101000000');localStorage.setItem('hu-me',JSON.stringify({nick:'Marc',nickSet:1,av:'a2',goldSeen:true}));});
const p=await c.newPage();p.on('pageerror',x=>console.log('ERR',x.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(2500);
const r=await p.evaluate(()=>{
 const R='23456789TJQKA',S='shdc';const cd=t=>R.indexOf(t[0])*4+S.indexOf(t[1]);const cards=s=>s?s.match(/../g).map(cd):[];
 const uni=()=>new Float64Array(1326).fill(1);
 // o: hole, board, pos, bb=2, stackBB, toCallBB, potBB, curBB, betBB, lvl, raiserPc, callers, limpers, k, n, isBB, sb
 const mk=o=>{const bb=2,st=o.board?(o.board.length/2===3?1:o.board.length/2===4?2:3):0;const nOpp=(o.n||2)-1;
  const opps=[];for(let i=0;i<nOpp;i++)opps.push({seat:i+1,hm:false,fr:null,agr:null,w:o.w||uni(),pc:o.raiserPc||100,allin:!!o.oppAllin,bet:(i===0?(o.curBB||0):(o.callerBet!=null?o.callerBet:(o.curBB||0)))*bb,stack:(o.oppStack||100)*bb,con:(o.curBB||0)*bb});
  const raiser=o.lvl>=1?opps[0]:null;
  return{hole:cards(o.hole),board:cards(o.board||''),st,stack:o.stackBB*bb,bet:(o.betBB||0)*bb,cur:(o.curBB||0)*bb,toCall:(o.toCallBB||0)*bb,pot:o.potBB*bb,bb,minTo:Math.max(2*(o.curBB||1)*bb,(o.curBB||0)*bb+bb),lastRaise:bb,log:[],k:o.k||0,lvl:o.lvl||0,limpers:o.limpers||0,raiser,callers:o.callers||0,opps,n:o.n||2,eff:o.eff||o.stackBB,hu:false,isBB:!!o.isBB,sbAmt:o.sb?1:0,pos:o.pos,late:['BTN','CO','HJ'].includes(o.pos),inPos:['BTN','CO','HJ'].includes(o.pos),ip:!!o.ip,simple:false,heroSeat:0,pfAggr:!!o.pfAggr,firstBet:(o.lvl||0)===0,bubble:false,seat:0,con:(o.betBB||0)*bb,icm:o.icm||null,stats:null};};
 const show=(name,o)=>{const P=__m.policyM(Object.assign(mk(o),{coach:true}));return name+' => '+P.opts.map(x=>x.a+(x.a==='r'?(x.allin?'(TAPIS)':'→'+(x.to/2).toFixed(1)+'BB'):'')+' '+Math.round(x.p*100)+'% « '+x.why+' »').join(' || ')+(P.info.eq!=null?' [eq '+P.info.eq.toFixed(2)+' req '+(P.info.req||0).toFixed(2)+(P.info.need?' need '+P.info.need.toFixed(2):'')+']':'');};
 const L=[];
 // BB défense vs ouverture CO 2.5 BB (rp 28), 0/1/2 payeurs
 for(const h of ['Qs5s','Jh7h','Kd6c','Jc4c','Ks3d','T8o'.replace('o','')]){}
 const bbdef=(h,callers)=>show(`BB ${h} vs CO 2.5BB +${callers} payeur(s)`,{hole:h,pos:'BB',isBB:true,stackBB:99,betBB:1,curBB:2.5,toCallBB:1.5,potBB:1.5+2.5*(1+callers),lvl:1,raiserPc:28,callers,n:2+callers,k:0});
 for(const h of ['Qs5s','Jh7h','Kd6c','Jc4c','Ks3d','9h7d','8s5s','Ad4c','Th6d']){for(const cl of [0,1,2])L.push(bbdef(h,cl));}
 // 88 / 99 en SB contre ouverture BTN 2.3 BB à différentes profondeurs
 for(const S of [18,22,25.5,28,32,40,100])L.push(show(`SB 8d8c ${S}BB vs BTN 2.3BB`,{hole:'8d8c',pos:'SB',sb:true,stackBB:S-0.5,eff:S,betBB:0.5,curBB:2.3,toCallBB:1.8,potBB:1.5+2.3,lvl:1,raiserPc:44,k:1,n:2,oppStack:S}));
 for(const S of [25.5,30])L.push(show(`SB 8d8c ${S}BB vs CO 2.5BB`,{hole:'8d8c',pos:'SB',sb:true,stackBB:S-0.5,eff:S,betBB:0.5,curBB:2.5,toCallBB:2,potBB:1.5+2.5,lvl:1,raiserPc:28,k:1,n:2,oppStack:S}));
 L.push(show('BTN 9d9c 100BB vs HJ 2.5BB',{hole:'9d9c',pos:'BTN',stackBB:100,curBB:2.5,toCallBB:2.5,potBB:4,lvl:1,raiserPc:21,k:2,n:2}));
 L.push(show('BTN 8d8c 100BB vs CO 2.5BB',{hole:'8d8c',pos:'BTN',stackBB:100,curBB:2.5,toCallBB:2.5,potBB:4,lvl:1,raiserPc:28,k:2,n:2}));
 L.push(show('BTN AsKd 100BB vs CO 2.5BB',{hole:'AsKd',pos:'BTN',stackBB:100,curBB:2.5,toCallBB:2.5,potBB:4,lvl:1,raiserPc:28,k:2,n:2}));
 L.push(show('BTN QsQd 100BB vs CO 2.5BB',{hole:'QsQd',pos:'BTN',stackBB:100,curBB:2.5,toCallBB:2.5,potBB:4,lvl:1,raiserPc:28,k:2,n:2}));
 // CO 3-bet expert path at 30 BB with JJ
 L.push(show('CO JdJc 30BB vs UTG 2.1BB',{hole:'JdJc',pos:'CO',stackBB:30,eff:30,curBB:2.1,toCallBB:2.1,potBB:3.6,lvl:1,raiserPc:17,k:3,n:2,oppStack:30}));
 L.push(show('BTN AdQc 30BB vs CO 2.1BB',{hole:'AdQc',pos:'BTN',stackBB:30,eff:30,curBB:2.1,toCallBB:2.1,potBB:3.6,lvl:1,raiserPc:28,k:2,n:2,oppStack:30}));
 // SB limp derrière limpers
 for(const h of ['QdTc','Ad3c','Kd5c','Qs7s','Jh8h'])L.push(show(`SB ${h} derrière 2 limpers`,{hole:h,pos:'SB',sb:true,stackBB:99.5,betBB:0.5,curBB:1,toCallBB:0.5,potBB:3.5,lvl:0,limpers:2,k:1,n:4}));
 // Opens
 for(const [pos,k] of [['UTG',5],['HJ',4],['CO',3],['BTN',2],['SB',1]])for(const h of ['As9c','Kh9h','Td9d','5c5d','Kd8c','Qc7c','Jd8c','8h6h'])L.push(show(`Open ${pos} ${h}`,{hole:h,pos,stackBB:100,curBB:1,toCallBB:pos==='SB'?0.5:1,betBB:pos==='SB'?0.5:0,sb:pos==='SB',potBB:1.5,lvl:0,k,n:2}));
 // 10 BB push
 for(const [pos,k] of [['CO',3],['BTN',2],['SB',1]])for(const h of ['Kd7c','Qs9s','As2d','6c6d','Jd9c','K4s'.replace('4s','h4h')])L.push(show(`Push ${pos} 10BB ${h}`,{hole:h,pos,stackBB:10,eff:10,curBB:1,toCallBB:pos==='SB'?0.5:1,betBB:pos==='SB'?0.5:0,sb:pos==='SB',potBB:1.5,lvl:0,k,n:2,oppStack:30}));
 // postflop : tirage couleur flop, mise 1/2 pot
 L.push(show('Flop AhKh vs 9h5h2c mise 1/2 pot (tête-à-tête)',{hole:'AhKh',board:'9h5h2c',pos:'BB',stackBB:90,curBB:3,toCallBB:3,potBB:9,lvl:1,n:2}));
 L.push(show('Flop 7h6h vs 9h5c2h? -> 8h7h board 9c6h2h mise pot',{hole:'8h7h',board:'9c6h2h',pos:'BB',stackBB:90,curBB:6,toCallBB:6,potBB:12,lvl:1,n:2}));
 L.push(show('Turn tirage couleur seule 5h4h board Kh9h2c7d mise 3/4',{hole:'5h4h',board:'Kh9h2c7d',pos:'BB',stackBB:80,curBB:9,toCallBB:9,potBB:21,lvl:1,n:2}));
 return L;});
console.log(r.join('\n'));await b.close();})();
