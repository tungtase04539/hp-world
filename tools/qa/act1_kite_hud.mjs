import assert from 'node:assert/strict';
import path from 'node:path';
import {OUT,game,frames,shot,save,health} from './act1_common.mjs';
const rows=[];let g;
try{
  g=await game('portrait',10);
  await g.pg.evaluate(async()=>{const {KITE_SPOTS}=await import('/js/shared/kite_spots.js'),spot=KITE_SPOTS.find(s=>s.id==='square');__hp.teleport(spot.x+1,spot.z+1,.6,.22,6);if(!__hp.kite){const {createKiteWorld}=await import('/js/hobby/kite_world.js');await createKiteWorld(__act1Game,{linked:true});}__hp.kite.setWind(5);await __hp.kite.start(spot,'life2_kite_phuong');});
  await g.pg.waitForTimeout(8000);
  for(const hour of [10,21]){
    await g.pg.evaluate(hour=>__hp.setTime(hour/24),hour);await frames(g.pg,20);
    const data=await g.pg.evaluate(()=>{
      const strip=document.querySelector('.kite-strip'),style=getComputedStyle(strip),opacity=Number(style.opacity);
      const parse=s=>s.match(/[\d.]+/g).slice(0,3).map(Number),blend=(a,b,o)=>a.map((v,i)=>v*o+b[i]*(1-o));
      const linear=v=>v/255<=.04045?v/255/12.92:((v/255+.055)/1.055)**2.4,lum=c=>.2126*linear(c[0])+.7152*linear(c[1])+.0722*linear(c[2]);
      const samples=[[255,255,255],[0,0,0],[255,246,230],[14,27,42]].map(scene=>{const background=blend(parse(style.backgroundColor),scene,opacity);return {scene,texts:[...strip.querySelectorAll('.kite-stat-label,.kite-stat-value,.kite-wind-arrow')].map(e=>{const a=lum(blend(parse(getComputedStyle(e).color),scene,opacity)),b=lum(background);return {text:e.textContent,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};})};});
      return {idle:strip.classList.contains('kite-idle'),opacity,samples};
    });
    rows.push({hour,...data,file:await shot(g,'final-kite-idle-'+hour)});
    assert.ok(data.idle);assert.ok(data.samples.every(s=>s.texts.every(t=>t.ratio>=4.5)));
  }
  save(path.join(OUT,'evidence/kite-hud.json'),{...health(g),rows});
}finally{if(g)await g.close();}
