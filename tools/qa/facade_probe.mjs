// Actual facade load/memory evidence and a night check using the standard GPU lock.
import fs from 'node:fs';
import {openGame,args} from './launch.mjs';
const A=args(), out=A.get('out'), baseline=A.has('baseline');
const g=await openGame({port:A.get('port','9802'),quality:A.get('quality','full'),extra:'&assetsrc=pages'+(baseline?'&facadeImages=off':'')});
try {
 await g.pg.waitForTimeout(12000);await g.cleanUI();
 const result=await g.pg.evaluate(async()=>{
  const m=await import('./js/citygen.js'),atlas=m.fabricAtlasInfo();
  const response=await fetch('./assets/facades/manifest.json',{cache:'no-store'}),raw=await response.arrayBuffer();
  const manifest=JSON.parse(new TextDecoder().decode(raw)),t=manifest.tiers[atlas.size===1024?'lite':'full'];
  const resources=[{file:'manifest.json',bytes:raw.byteLength,status:response.status}];
  for(const f of [t.rgb,t.mask]){const r=await fetch('./assets/facades/'+f,{cache:'no-store'});resources.push({file:f,bytes:(await r.arrayBuffer()).byteLength,status:r.status});}
  const h=window.__hp;h.traffic.setEnabled(false);h.camOcclusion(false);h.teleport(-211.7,114.1,-270*Math.PI/180,.02,.1);h.setTime(.86);h.player.group.visible=false;
  return {atlas,resources,downloadBytes:resources.reduce((s,r)=>s+r.bytes,0),atlasRawBytes:t.width*t.height*4,atlasMipBytes:Math.round(t.width*t.height*4*4/3),memory:h.renderer.info.memory};
 });
 await g.pg.waitForTimeout(3500);await g.pg.screenshot({path:out+'.night.png'});
 Object.assign(result,{tier:g.tier,gpu:g.gpu,errors:g.errors});
 fs.writeFileSync(out+'.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 if((!baseline&&!result.atlas.how.includes(' images'))||g.errors.length||result.resources.some(r=>r.status!==200))process.exitCode=1;
}finally{await g.close();}
