// Prototype corrections, kept separate from the live game adapter.
import {icon} from '../../js/ui/port-kit.js';
import {ROADS_DT, WATER} from '../../js/mapdata.js';
const hud=document.getElementById('hud'),portrait=matchMedia('(max-width:600px) and (orientation:portrait)').matches;
const nodes={left:[hud.querySelector('.identity'),hud.querySelector('.quest')],right:[hud.querySelector('.quick')],top:[hud.querySelector('.weather'),document.getElementById('event')],map:[hud.querySelector('.minimap'),hud.querySelector('.heading-label')],bottom:[hud.querySelector('.chat'),hud.querySelector('.social')]};
const glyph={left:'passport',right:'menu',top:'sun',map:'compass',bottom:'chat'},names={left:'Nhân vật / Character',right:'Menu',top:'Thời tiết / Weather',map:'Bản đồ / Map',bottom:'Chat / Mic'};
for(const [i,id] of Object.keys(nodes).entries()) {
 const b=document.createElement('button');b.type='button';b.className='pc-btn icon fold-demo fold-'+id;b.append(icon(glyph[id]));b.title=b.ariaLabel=names[id]+' · F'+(i+1);hud.append(b);
 let collapsed=portrait&&['right','top','bottom'].includes(id);
 const render=()=>{nodes[id].forEach(n=>{n.hidden=collapsed;});b.setAttribute('aria-expanded',String(!collapsed));hud.dataset['fold'+id]=String(collapsed);};
 b.onclick=()=>{collapsed=!collapsed;render();};render();
 document.addEventListener('keydown',e=>{if(e.code==='F'+(i+1)&&!e.target.closest('input,dialog')){e.preventDefault();b.click();}});
}
const mini=hud.querySelector('.minimap'),canvas=document.createElement('canvas');mini.replaceChildren(canvas);canvas.width=canvas.height=160;canvas.style.cssText='width:100%;height:100%';
mini.setAttribute('aria-label','Bản đồ đường phố thật / Actual street map');
const o=canvas.getContext('2d'),scale=.11,plot=(x,z)=>[80+x*scale,80+z*scale];
o.fillStyle='#eee6c9';o.fillRect(0,0,160,160);
for(const w of WATER){o.beginPath();w.pts.forEach(([x,z],i)=>{const p=plot(x,z);i?o.lineTo(...p):o.moveTo(...p);});o.fillStyle='#6bafb2';o.fill();}
for(const r of ROADS_DT){o.beginPath();r.pts.forEach(([x,z],i)=>{const p=plot(x,z);i?o.lineTo(...p):o.moveTo(...p);});o.lineWidth=2;o.strokeStyle='#9a8770';o.stroke();}
o.fillStyle='#b83138';o.beginPath();o.arc(80,80,4,0,Math.PI*2);o.fill();
const quest=hud.querySelector('.quest');quest.tabIndex=0;quest.setAttribute('role','button');quest.onclick=()=>quest.classList.toggle('demo-expanded');
quest.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();quest.click();}};
if(portrait){const save=document.getElementById('save');save.title=save.ariaLabel='Lưu nhân vật · Google';save.querySelector('span').hidden=true;}
setTimeout(()=>{if(portrait)document.getElementById('event').hidden=true;},5000);
