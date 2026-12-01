// Kiểm bằng ảnh Map2. Chạy qua gpulock.mjs run -- node tools/qa/map2_check.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';

const out='C:/Users/Admin/hp-world-work/map2/qa';fs.mkdirSync(out,{recursive:true});
const report=[];
for(const q of [{ quality:'full', viewport:{width:1280,height:720} },{quality:'lite',viewport:{width:390,height:844},mobile:true}]){
  const g=await openGame({port:9700,...q});
  try{
    const pg=g.pg;
    pg.on('dialog',(d)=>d.accept('Điểm hẹn'));
    if(q.mobile)await pg.locator('#rotateDismiss').click();
    await pg.locator('#dialogue').evaluate((el)=>el.classList.add('hidden'));
    const info={ quality:q.quality, gpu:g.gpu, tier:g.tier, hpReadyMs:g.hpReadyMs, errors:g.errors };
    await pg.evaluate(async()=>{const m=await import('/js/map2/index.js');m.setDestination({x:-220,z:-350,label:'Đến phố'});});
    await pg.waitForTimeout(1000);
    await pg.locator('#minimap').screenshot({path:path.join(out,`${q.quality}_minimap.png`)});
    await pg.evaluate(async()=>{const hp=window.__hp,{map2State}=await import('/js/map2/index.js');const p=hp.pState.pos, q=map2State.route.points.find(([x,z])=>Math.hypot(x-p.x,z-p.z)>30)||map2State.route.points.at(-1);const yaw=Math.atan2(p.x-q[0],p.z-q[1]);hp.teleport(p.x,p.z,yaw,.12,12);hp.pState.yaw=yaw+Math.PI;});
    await pg.waitForTimeout(300);
    await pg.screenshot({path:path.join(out,`${q.quality}_guidance.png`)});
    info.guidance=await pg.evaluate(()=>{const c=document.getElementById('map2Guidance'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let pixels=0;for(let i=3;i<d.length;i+=64)if(d[i])pixels++;return {pixels,turn:document.getElementById('map2Turn').textContent,hidden:document.getElementById('map2Turn').hidden};});
    const arrows=await pg.evaluate(()=>document.getElementById('map2Guidance').toDataURL('image/png').split(',')[1]);fs.writeFileSync(path.join(out,`${q.quality}_arrows.png`),Buffer.from(arrows,'base64'));
    await pg.locator('#minimap').screenshot({path:path.join(out,`${q.quality}_minimap_rotated.png`)});
    await pg.evaluate(async()=>{const {openMap}=await import('/js/map2/index.js');openMap();});
    for(const [style,night] of [['clean',false],['clean',true],['paper',false],['paper',true]]){
      await pg.evaluate(async({style,night})=>{const {map2State,drawMinimap,openMap}=await import('/js/map2/index.js');openMap();map2State.style=style;map2State.night=night;map2State.metres=650;map2State.center={x:-100,z:-200};const p=map2State.provider();drawMinimap(p.x,p.z,p.yaw);}, {style,night});
      await pg.screenshot({path:path.join(out,`${q.quality}_${style}_${night?'night':'day'}.png`)});
    }
    if(q.mobile){
      await pg.locator('#map2Canvas').tap({position:{x:180,y:240}});
      info.pinCount=await pg.evaluate(async()=>{const {map2State}=await import('/js/map2/index.js');return map2State.pins.length;});
      await pg.screenshot({path:path.join(out,'mobile_tap.png')});
    }
    info.route=await pg.evaluate(async()=>{const {map2State}=await import('/js/map2/index.js');return {metres:map2State.route?.metres,steps:map2State.route?.steps.length};});
    report.push(info);
  }finally{await g.close();}
}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
if(report.some(r=>r.errors.length||!r.route.metres)||!report[0].guidance.pixels)process.exitCode=1;
