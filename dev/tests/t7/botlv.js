const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 13']});await c.addInitScript(()=>{window.SA_BROKERS=['ws://localhost:8883'];localStorage.setItem('hu-me',JSON.stringify({nick:'Julie',av:'a2',goldSeen:true,saleF:{t:'b'}}));});const p=await c.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);await p.evaluate(()=>document.querySelectorAll('.sanews').forEach(x=>x.remove()));
await p.evaluate(()=>document.getElementById('tb-bkb').click());await p.waitForTimeout(600);console.log('all bot rows',await p.evaluate(()=>document.querySelectorAll('.sal-r').length));
await p.click('.sal-lvc[data-sv="pro"]');await p.waitForTimeout(300);
console.log(await p.evaluate(()=>[...document.querySelectorAll('.sal-r')].map(r=>r.innerText.replace(/\s+/g,' ')).join('\n')));await p.screenshot({path:'t7/botlv.png'});
await p.evaluate(()=>document.querySelector('.sal-r [data-sj^="b"]').click());await p.waitForTimeout(5000);
console.log(await p.evaluate(()=>__m.MT.seats.map(x=>x.bot?x.sk:'me').join(',')),e);await b.close();})();
