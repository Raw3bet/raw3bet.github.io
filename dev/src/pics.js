// ================= photos de profil : chaque joueur peut jouer avec son image =================
const PICS=new Map();// id -> image (data URL)
const PIC_RE=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const isPicId=a=>typeof a==='string'&&/^p:[a-z0-9]{4,16}$/.test(a);
const avOk=a=>AVS.includes(a)||isPicId(a);
function picHash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return 'p:'+h.toString(36)+s.length.toString(36);}
(function(){const o=FACES.svg,on=FACES.name;FACES.svg=id=>{if(isPicId(id)){const d=PICS.get(id);return d?`<img class="avpic" src="${d}" alt="">`:o('a0');}return o(id);};FACES.name=id=>isPicId(id)?'Ma photo':on(id);})();
function picBoot(){if(me.pic&&PIC_RE.test(me.pic)&&me.pic.length<30000)PICS.set(picHash(me.pic),me.pic);else delete me.pic;}
let picT=null;
function picDirty(){clearTimeout(picT);picT=setTimeout(()=>{try{if(typeof MT!=='undefined'&&MT)mRender();else if(G&&link)render();if(typeof CL!=='undefined'&&CL&&!(typeof MT!=='undefined'&&MT))clubWaitUI();}catch(e){}},150);}
// échange des photos entre joueurs d'une même table
function picShare(r){if(!r||!r.on)return null;
 r.on('pic',m=>{const d=m.data;if(m.sameTab||!d||!isPicId(d.id)||typeof d.d!=='string'||d.d.length>30000||!PIC_RE.test(d.d)||picHash(d.d)!==d.id)return;if(!PICS.has(d.id)){PICS.set(d.id,d.d);picDirty();}});
 let n=0;const send=()=>{if(isPicId(me.av)&&PICS.has(me.av))r.emit('pic',{id:me.av,d:PICS.get(me.av)}).catch(()=>{});};
 setTimeout(send,300);const iv=setInterval(()=>{n++;if(n<6||n%4===0)send();},3000);return{stop:()=>clearInterval(iv),send};}
// choisir une image sur le téléphone : recadrée en carré, réduite et compressée
function picPick(){let inp=document.getElementById('picin');if(!inp){inp=document.createElement('input');inp.id='picin';inp.type='file';inp.accept='image/*';inp.hidden=true;document.body.appendChild(inp);}inp.value='';
 inp.onchange=()=>{const f=inp.files&&inp.files[0];if(!f)return;const url=URL.createObjectURL(f),img=new Image();
  img.onload=()=>{const S=Math.min(img.naturalWidth,img.naturalHeight),N=128,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');
   x.fillStyle='#111';x.fillRect(0,0,N,N);x.imageSmoothingQuality='high';x.drawImage(img,(img.naturalWidth-S)/2,(img.naturalHeight-S)/2,S,S,0,0,N,N);URL.revokeObjectURL(url);
   let d='';for(const q of[0.82,0.7,0.55,0.4]){d=c.toDataURL('image/jpeg',q);if(d.length<24000)break;}
   if(!PIC_RE.test(d)){alert("Cette image n'a pas pu être utilisée.");return;}
   me.pic=d;const id=picHash(d);PICS.set(id,d);me.av=id;saveMe();lobbyUI();picSendNow();};
  img.onerror=()=>{URL.revokeObjectURL(url);alert("Cette image n'a pas pu être ouverte. Essayez une photo JPEG ou PNG.");};img.src=url;};
 inp.click();}
function picSendNow(){try{if(link&&link.pic)link.pic.send();if(typeof CL!=='undefined'&&CL&&CL.pic)CL.pic.send();}catch(e){}}
function picChips(){const avs=$('avs');if(!avs)return;
 if(me.pic&&PIC_RE.test(me.pic)){const id=picHash(me.pic);const b=document.createElement('button');b.type='button';b.className='chip av';b.innerHTML=FACES.svg(id);b.title='Ma photo';b.setAttribute('aria-label','Ma photo');b.setAttribute('aria-pressed',String(me.av===id));b.onclick=()=>{me.av=id;saveMe();lobbyUI();};avs.prepend(b);}
 const lg=(document.documentElement.lang||'fr').slice(0,2),T=(f,e,s)=>lg==='en'?e:lg==='es'?s:f,has=!!(me.pic&&PIC_RE.test(me.pic));
 const old=document.getElementById('pf-up');if(old)old.remove();
 const up=document.createElement('button');up.type='button';up.id='pf-up';up.className='pf-up';
 up.innerHTML=`<span class="pu-i" aria-hidden="true">${has?FACES.svg(picHash(me.pic)):'📷'}</span><span class="pu-t"><b>${has?T('Votre photo de profil','Your profile photo','Tu foto de perfil'):T('Mettez votre photo !','Add your photo!','¡Pon tu foto!')}</b><small>${T('Utilisez votre photo ou votre logo comme avatar : les autres joueurs la verront à table.','Use your photo or logo as your avatar: other players will see it at the table.','Usa tu foto o tu logo como avatar: los demás jugadores la verán en la mesa.')}</small><span class="pu-a">${has?T('Changer','Change','Cambiar'):T('📷 Choisir une photo','📷 Choose a photo','📷 Elegir una foto')}</span></span>`;
 up.setAttribute('aria-label',has?T('Changer ma photo','Change my photo','Cambiar mi foto'):T('Utiliser ma photo ou mon logo','Use my photo or logo','Usar mi foto o mi logo'));up.onclick=picPick;const fw=avs.parentElement;fw.parentElement.insertBefore(up,fw);}
