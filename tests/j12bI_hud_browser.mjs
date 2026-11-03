// Computed styles after the real six-second idle trigger and 600 ms CSS fade.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {browserFixture} from './helpers/j12bH_browser.mjs';
const dest=process.env.J12BI_OUT||'/work/evidence/j12bI',label=process.env.J12BI_CSS_BASE?'before':'after';fs.mkdirSync(dest,{recursive:true});
const css=fs.readFileSync(process.env.J12BI_CSS_BASE||'css/ui3/kite-hud.css','utf8');
const f=await browserFixture({width:390,height:540,touch:true}),rows=[];
try{
  await f.page.goto(f.origin+'/j12bh-probe');
  await f.page.addStyleTag({url:f.origin+'/css/ui3/tokens.css'});await f.page.addStyleTag({content:css});
  await f.page.evaluate(async()=>{
    document.documentElement.lang='vi';
    const {createKiteHud}=await import('/js/hobby/kite_hud.js');
    window.probeHud=createKiteHud({vi:'Quảng trường Nhà hát lớn',en:'Opera square'},()=>{},{steer:0,pay:0,reel:0});
    const state={mode:'flying',altitude:12,L:30,W:4,windWarning:false,lowTime:0},wind={ms:4,dx:1,dz:0};
    probeHud.update(state,wind,1/60,1,0);
    window.probeIdle=()=>{for(let i=0;i<61;i++)probeHud.update(state,wind,.1,0,0);};
  });
  await f.page.evaluate(()=>new Promise(requestAnimationFrame));await f.page.evaluate(()=>probeIdle());
  await f.page.waitForTimeout(700);
  for(const theme of ['day','night'])for(const scene of ['#FFFFFF','#000000','#FFF6E6','#0E1B2A']){
    const data=await f.page.evaluate(({theme,scene})=>{
      document.documentElement.dataset.theme=theme;document.body.style.background=scene;
      const strip=document.querySelector('.kite-strip'),style=getComputedStyle(strip),opacity=Number(style.opacity);
      const parse=s=>s.match(/[\d.]+/g).slice(0,3).map(Number),blend=(a,b,o)=>a.map((v,i)=>v*o+b[i]*(1-o));
      const linear=v=>v/255<=.04045?v/255/12.92:((v/255+.055)/1.055)**2.4;
      const lum=c=>.2126*linear(c[0])+.7152*linear(c[1])+.0722*linear(c[2]);
      const sample=parse(getComputedStyle(document.body).backgroundColor),background=blend(parse(style.backgroundColor),sample,opacity);
      const texts=[...strip.querySelectorAll('.kite-stat-label,.kite-stat-value,.kite-wind-arrow')].map(e=>{
        const color=parse(getComputedStyle(e).color),ink=blend(color,sample,opacity),a=lum(ink),b=lum(background);
        return {text:e.textContent,color,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
      });return {theme,scene,opacity,idle:strip.classList.contains('kite-idle'),background,texts};
    },{theme,scene});rows.push(data);
  }
  fs.writeFileSync(dest+'/hud-'+label+'-computed.json',JSON.stringify({rows,errors:f.errors},null,2));
  const minimum=Math.min(...rows.flatMap(r=>r.texts.map(t=>t.ratio)));console.log(JSON.stringify({label,minimum,samples:rows.length,texts:rows.reduce((n,r)=>n+r.texts.length,0)}));
  for(const r of rows){assert.ok(r.idle);assert.ok(r.opacity<1);for(const text of r.texts)assert.ok(text.ratio>=4.5,JSON.stringify({theme:r.theme,scene:r.scene,...text}));}
  assert.equal(f.errors.page.length,0);
}finally{await f.close();}
