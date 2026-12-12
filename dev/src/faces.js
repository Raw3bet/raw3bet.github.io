/* Portraits SVG de joueurs de poker (style Las Vegas) */
const FACES=(function(){
const SK=['#f1c6a5','#e0a982','#c68863','#9a6440','#6e4429'];
function body(c,extra){return `<path d="M6 66C8 50 20 45 32 45S56 50 58 66Z" fill="${c}"/>${extra||''}`;}
function head(s){return `<rect x="27" y="36" width="10" height="11" rx="3" fill="${s}"/><circle cx="20" cy="31" r="3" fill="${s}"/><circle cx="44" cy="31" r="3" fill="${s}"/><ellipse cx="32" cy="30" rx="12" ry="14" fill="${s}"/>`;}
const eyes=`<circle cx="27" cy="30" r="1.5" fill="#1b1b1b"/><circle cx="37" cy="30" r="1.5" fill="#1b1b1b"/>`;
const brows=c=>`<path d="M24 26.5Q27 25 30 26.5M34 26.5Q37 25 40 26.5" stroke="${c}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
const smirk=`<path d="M28 38Q32 39.5 36.5 37" stroke="#5a2e22" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
const flat=`<path d="M28.5 38.5H35.5" stroke="#5a2e22" stroke-width="1.3" stroke-linecap="round"/>`;
const lips=c=>`<path d="M28 37.5Q32 36 36 37.5Q32 40.5 28 37.5Z" fill="${c}"/>`;
const shades=(c,h)=>`<rect x="21.5" y="26" width="9.5" height="7" rx="2.5" fill="${c}"/><rect x="33" y="26" width="9.5" height="7" rx="2.5" fill="${c}"/><path d="M31 28.5H33M21.5 28L19 27M42.5 28L45 27" stroke="${c}" stroke-width="1.4"/><path d="M23 27.5L26 27.5M34.5 27.5L37.5 27.5" stroke="${h||'#ffffff55'}" stroke-width="1.2" stroke-linecap="round"/>`;
const aviator=(c,f)=>`<path d="M21 27Q26 25 31 27Q31 34 26 34Q21 33 21 27ZM33 27Q38 25 43 27Q43 33 38 34Q33 34 33 27Z" fill="${f}" stroke="${c}" stroke-width="1.1"/><path d="M31 27.5Q32 26.5 33 27.5M21 27L19 26.5M43 27L45 26.5" stroke="${c}" stroke-width="1.1" fill="none"/><path d="M23 28.5L25.5 28" stroke="#ffffff80" stroke-width="1.1" stroke-linecap="round"/>`;
const round=c=>`<circle cx="27" cy="30" r="4.3" fill="#ffffff22" stroke="${c}" stroke-width="1.3"/><circle cx="37" cy="30" r="4.3" fill="#ffffff22" stroke="${c}" stroke-width="1.3"/><path d="M31.3 30H32.7" stroke="${c}" stroke-width="1.3"/>`;
const beard=(c,o)=>`<path d="M20 31Q20.5 46 32 47.5Q43.5 46 44 31Q42 39 37 39.5Q32 38 27 39.5Q22 39 20 31Z" fill="${c}" opacity="${o||1}"/>`;
const mous=c=>`<path d="M27 36.5Q32 34 37 36.5Q32 35.8 27 36.5Z" fill="${c}" stroke="${c}" stroke-width="1.2"/>`;
const hairShort=c=>`<path d="M20 27Q18 13 32 13Q46 13 44 27Q42 19 32 18.5Q22 19 20 27Z" fill="${c}"/>`;
const hairLongBack=c=>`<path d="M16 54Q13 28 20 17Q32 6 44 17Q51 28 48 54Q40 50 44 34L20 34Q24 50 16 54Z" fill="${c}"/>`;
const fringe=c=>`<path d="M20 28Q20 14 32 14Q44 14 44 28Q40 19 31 19.5Q25 21 20 28Z" fill="${c}"/>`;
const sideFringe=c=>`<path d="M20 29Q19 14 33 13.5Q45 14 44 26Q38 17 28 21Q23 23 20 29Z" fill="${c}"/>`;
const curls=c=>{let s='';[[18,22],[22,15],[29,12],[36,12],[43,15],[46,22],[47,30],[17,30],[16,38],[48,38],[18,45],[46,45]].forEach(([x,y])=>s+=`<circle cx="${x}" cy="${y}" r="5.5" fill="${c}"/>`);return s;};
const bun=c=>`<circle cx="32" cy="11" r="5.5" fill="${c}"/>`+hairShort(c);
const earrings=`<circle cx="20" cy="35.5" r="1.6" fill="#f5c84c"/><circle cx="44" cy="35.5" r="1.6" fill="#f5c84c"/>`;
const cowboy=(c,b)=>`<path d="M21 20Q21 7 32 7.5Q43 7 43 20Z" fill="${c}"/><path d="M27 8.5Q32 12 37 8.5" stroke="#00000040" stroke-width="1.5" fill="none"/><rect x="21.3" y="16.5" width="21.4" height="3" fill="${b}"/><path d="M8 19Q14 24 32 22Q50 24 56 19Q52 23.5 32 24.5Q12 23.5 8 19Z" fill="${c}"/><path d="M8 19Q13 18 21 20.5L43 20.5Q51 18 56 19" stroke="${c}" stroke-width="2" fill="none"/>`;
const fedora=(c,b)=>`<path d="M22.5 19L24 9Q32 6 40 9L41.5 19Z" fill="${c}"/><path d="M28 7.6Q32 10 36 7.6" stroke="#00000040" stroke-width="1.4" fill="none"/><rect x="22.6" y="15.5" width="18.8" height="3.2" fill="${b}"/><ellipse cx="32" cy="19.5" rx="17" ry="3" fill="${c}"/>`;
const cap=(c,logo)=>`<path d="M19.5 24Q19 10 32 10Q45 10 44.5 24Z" fill="${c}"/><path d="M19.5 23Q32 20 47 22Q54 23 54 25.5Q44 27 19.5 25Z" fill="${c}" stroke="#0000004d" stroke-width=".8"/>${logo?`<text x="32" y="20" font-size="6" font-weight="800" text-anchor="middle" fill="${logo}" font-family="Arial">♠</text>`:''}`;
const capBack=c=>`<path d="M19.5 24Q19 10 32 10Q45 10 44.5 24Z" fill="${c}"/><path d="M19.5 22Q14 21 10 23Q13 25.5 20 24.5Z" fill="${c}" stroke="#0000004d" stroke-width=".8"/><circle cx="32" cy="10.5" r="1.3" fill="#00000055"/>`;
const visor=c=>`<rect x="19.5" y="18" width="25" height="3.5" rx="1.5" fill="#222"/><path d="M19.5 21.5Q32 19 44.5 21.5L50 26Q32 22.5 14 26Z" fill="${c}" opacity=".85"/>`;
const phones=c=>`<path d="M18 31Q17 9 32 9Q47 9 46 31" stroke="${c}" stroke-width="3" fill="none"/><rect x="14.5" y="26" width="6" height="11" rx="3" fill="${c}"/><rect x="43.5" y="26" width="6" height="11" rx="3" fill="${c}"/>`;
const hood=c=>`<path d="M14 66Q12 40 18 26Q22 12 32 11Q42 12 46 26Q52 40 50 66Z" fill="${c}"/><path d="M19 66Q20 46 22 40Q32 50 42 40Q44 46 45 66" fill="#00000030"/>`;
const suit=(j,s,t)=>body(j,`<path d="M25 45L32 58L39 45Z" fill="${s}"/>${t?`<path d="M30.5 47L33.5 47L34.3 58L32 61L29.7 58Z" fill="${t}"/>`:''}<path d="M25 45L29 64M39 45L35 64" stroke="#00000055" stroke-width="1"/>`);
const scarf=c=>`<path d="M21 43Q32 52 43 43L45 48Q32 56 19 48Z" fill="${c}"/>`;
const bowtie=`<path d="M28 47L32 49L36 47L36 52L32 50L28 52Z" fill="#b8121b"/>`;
const L={
 a0:{n:'Le Cowboy',bg:'#7a4a24',p:s=>body('#2b2b2b',`<path d="M25 45L32 54L39 45Z" fill="#d9d4c8"/>`)+bowtie+head(s)+beard('#5a3a22',.35)+brows('#5a3a22')+aviator('#c89b3c','#2a2a2acc')+mous('#5a3a22')+flat+cowboy('#8a5a2b','#3a2414'),s:2},
 a1:{n:'La Reine',bg:'#6b1f3a',p:s=>hairLongBack('#141014')+body('#141418',`<path d="M24 46Q32 54 40 46" stroke="#e8c15a" stroke-width="1.4" fill="none"/><circle cx="32" cy="53.5" r="1.8" fill="#e8c15a"/>`)+head(s)+sideFringe('#141014')+shades('#0d0d0d')+lips('#b0122a')+earrings,s:0},
 a2:{n:'Le Grinder',bg:'#1f3a5a',p:s=>hood('#3b3f46')+head(s)+hairShort('#2a1d14')+eyes+brows('#2a1d14')+flat+beard('#2a1d14',.25)+cap('#111','#e8c15a')+phones('#16181b'),s:1},
 a3:{n:'La Blonde',bg:'#4a3b6b',p:s=>hairLongBack('#e3c06d')+body('#c8202f')+head(s)+fringe('#e3c06d')+aviator('#d4af37','#5b3a1acc')+lips('#d0344a')+fedora('#f0ead8','#1a1a1a')+earrings,s:0},
 a4:{n:'Le Parrain',bg:'#2d2d2d',p:s=>suit('#1d1d22','#f3f0ea','#5a0f16')+head(s)+beard('#bdbdbd')+eyes+brows('#d8d8d8')+mous('#cfcfcf')+fedora('#2b2b2f','#7a1420'),s:1},
 a5:{n:'La Matheuse',bg:'#1f5a4a',p:s=>curls('#b5461d')+body('#2b4a7a',`<path d="M24 45L32 52L40 45" stroke="#fff" stroke-width="1.5" fill="none"/>`)+head(s)+eyes+brows('#8a3214')+round('#1a1a1a')+smirk,s:0},
 a6:{n:'Le Requin',bg:'#123a4a',p:s=>suit('#22252b','#111','')+head(s)+beard('#151515')+shades('#050505','#6ec6ff66')+mous('#151515')+flat,s:3},
 a7:{n:'La Dealeuse',bg:'#16503a',p:s=>body('#f4f1ea',`<path d="M25 45L32 51L39 45" fill="#1a1a1a"/>`)+bowtie+head(s)+bun('#2a1710')+eyes+brows('#2a1710')+lips('#a8323e')+visor('#1a8a52')+earrings,s:4},
 a8:{n:'Le Jeune Loup',bg:'#5a2a1a',p:s=>hood('#b5452a')+head(s)+hairShort('#d9b25f')+capBack('#151515')+shades('#2a6fd1','#ffffffaa')+smirk,s:0},
 a9:{n:'La Pro',bg:'#3a2a5a',p:s=>body('#111',`<path d="M23 45Q32 52 41 45" stroke="#e8c15a" stroke-width="1.6" fill="none"/>`)+scarf('#6b2fa8')+head(s)+hairShort('#1b1b1b')+`<path d="M20 31Q19 38 21 42L23 31Z" fill="#1b1b1b"/>`+cap('#1b1b1b','#c0c0c0')+aviator('#bbb','#9b6bd6aa')+lips('#8a2f5a'),s:3},
 bot:{n:'Robot expert',bg:'#22313f',p:()=>`<path d="M6 66C8 50 20 45 32 45S56 50 58 66Z" fill="#3a4450"/><rect x="28" y="38" width="8" height="9" fill="#5b6672"/><line x1="32" y1="10" x2="32" y2="15" stroke="#9aa6b2" stroke-width="2"/><circle cx="32" cy="9" r="2.5" fill="#f0c35a"/><rect x="18" y="15" width="28" height="25" rx="8" fill="#9aa6b2"/><rect x="20.5" y="23" width="23" height="8" rx="4" fill="#0b0f14"/><rect x="23" y="25.5" width="7" height="3" rx="1.5" fill="#3fe0ff"/><rect x="34" y="25.5" width="7" height="3" rx="1.5" fill="#3fe0ff"/><path d="M27 35H37" stroke="#4b5560" stroke-width="2" stroke-linecap="round"/><circle cx="16.5" cy="27" r="2.5" fill="#7b8794"/><circle cx="47.5" cy="27" r="2.5" fill="#7b8794"/><text x="32" y="58" font-size="9" text-anchor="middle" fill="#f0c35a" font-family="Arial">♠</text>`}
};
let n=0;
function svg(id){const f=L[id]||L.a0;const k='fc'+(n++);return `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><defs><radialGradient id="${k}" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="${f.bg}"/><stop offset="1" stop-color="#0b0b0c"/></radialGradient><clipPath id="${k}c"><circle cx="32" cy="32" r="32"/></clipPath></defs><g clip-path="url(#${k}c)"><rect width="64" height="64" fill="url(#${k})"/>${f.p(SK[f.s||0])}</g></svg>`;}
return {ids:Object.keys(L).filter(k=>k!=='bot'),all:Object.keys(L),svg,name:id=>(L[id]||L.a0).n};
})();
