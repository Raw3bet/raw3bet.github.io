const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
await p.goto(process.argv[2]);await p.waitForTimeout(3500);console.log(await p.evaluate(()=>[typeof progLoad,location.href,document.title]));await b.close();})();
