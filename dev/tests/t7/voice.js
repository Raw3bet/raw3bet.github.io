const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=user-gesture-required']});const errs=[];
const mk=async(n,h,lg)=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1,locale:lg||'fr-FR',permissions:['microphone']});await c.addInitScript(([n])=>{window.SA_BROKERS=['ws://localhost:8883'];window.PLAYED=[];window.SPOKEN=[];const op=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){const s=String(this.src||'');if(!s.startsWith('data:audio/wav'))PLAYED.push(s.slice(0,30)+' len'+s.length);return op.call(this);};
 if(window.speechSynthesis){const sp=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{if(u.text.trim())SPOKEN.push(u.lang+' '+u.text);};}
 if(!localStorage.getItem('hu-me'))localStorage.setItem('hu-me',JSON.stringify({nick:n,av:'a3'}));},[n]);const p=await c.newPage();p.on('pageerror',e=>errs.push(n+' PE '+e.message));p.on('dialog',d=>d.accept());await p.goto((lg==='en'?'http://localhost:8771/b_en/sa/index.html':'http://localhost:8766/index.html')+(h||''));await p.waitForTimeout(1200);return p;};
const J=await mk('Julie');await J.click('[data-go="ch-amis"]');await J.click('#ccreate');await J.waitForTimeout(1500);
const code=await J.evaluate(()=>__m.CL.code);
const H=await mk('Hugo','#c-'+code);await H.evaluate(()=>{const b=document.querySelector('#invite button');b&&b.click();});await H.waitForTimeout(3000);
await J.evaluate(()=>{const b=document.getElementById('ct-bot');b&&b.click();});await J.waitForTimeout(400);
await J.evaluate(()=>{const b=document.getElementById('ct-go')||document.getElementById('cstart');b&&b.click();});await J.waitForTimeout(4000);
// Hugo touches the screen once (as a real player does when acting)
await H.mouse.click(200,300);await H.waitForTimeout(300);
console.log('ptt visible J',await J.isVisible('#ptt'));
const box=await J.$eval('#ptt',e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};});
await J.mouse.move(box.x,box.y);await J.mouse.down();await J.waitForTimeout(2500);await J.mouse.up();await J.waitForTimeout(2500);
console.log('H played',await H.evaluate(()=>PLAYED));
// translation mode message (text + read aloud)
await J.evaluate(()=>__m.CL.r.emit('vt',{id:'x1',nick:'Julie',lg:'fr',tx:'Je relance, tu suis ?',say:1}));await H.waitForTimeout(1500);
console.log('H spoken',await H.evaluate(()=>SPOKEN),'feed',await H.evaluate(()=>{const f=document.getElementById('pttfeed');return f&&f.innerText}));
await H.click('#pttm');await H.waitForTimeout(300);await H.screenshot({path:'vset.png'});
console.log(errs);await b.close();})();
