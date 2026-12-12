const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();
p.on('pageerror',x=>console.log('ERR',x.message));p.on('requestfailed',r=>console.log('FAIL',r.url()));p.on('response',r=>{if(r.status()>=400)console.log('404',r.url());});
await p.goto(process.argv[2]);await p.waitForTimeout(2500);console.log(await p.evaluate(()=>[typeof showView,typeof L3,document.title,document.scripts.length]));await b.close();})();
