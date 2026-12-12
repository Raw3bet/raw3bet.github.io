(function(){const own=(document.documentElement.lang||'fr').slice(0,2),A=['fr','en','es'];
const base=()=>location.pathname.replace(/(en|es)\/(index\.html)?$/,'').replace(/index\.html$/,'');
const go=l=>{const u=base()+(l==='fr'?'':l+'/')+location.search+location.hash;if(u!==location.pathname+location.search+location.hash)location.replace(u);};
let saved=null;try{saved=localStorage.getItem('lang');}catch(e){}
if(saved&&A.includes(saved)&&saved!==own){go(saved);return;}
if(!saved&&own==='fr'){let old=null;try{old=localStorage.getItem('hu-me');}catch(e){}if(old){try{localStorage.setItem('lang','fr');}catch(e){}saved='fr';}}
if(!saved){let nl=(navigator.languages&&navigator.languages[0]||navigator.language||'').slice(0,2).toLowerCase();if(nl&&!A.includes(nl))nl='en';if(A.includes(nl)&&nl!==own){try{localStorage.setItem('lang',nl);}catch(e){}go(nl);return;}}
window.setLang=l=>{try{localStorage.setItem('lang',l);}catch(e){}if(l!==own)go(l);};
document.addEventListener('DOMContentLoaded',()=>{const nav=document.querySelector('nav.hub');if(!nav)return;const d=document.createElement('div');d.className='langp';d.setAttribute('role','group');d.setAttribute('aria-label','Langue · Language · Idioma');
d.innerHTML=[['fr','🇫🇷','Français'],['en','🇬🇧','English'],['es','🇪🇸','Español']].map(x=>'<button type="button" lang="'+x[0]+'" data-l="'+x[0]+'"'+(x[0]===own?' class="on" aria-pressed="true"':' aria-pressed="false"')+'><span>'+x[1]+'</span>'+x[2]+'</button>').join('');
d.onclick=e=>{const b=e.target.closest('[data-l]');if(b)setLang(b.dataset.l);};nav.parentNode.insertBefore(d,nav);});})();