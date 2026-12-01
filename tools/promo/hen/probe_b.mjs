import fs from 'node:fs';
import path from 'node:path';
import {openCity,destination} from './session_b.mjs';
const dir=path.join(destination,'probe');
fs.mkdirSync(dir,{recursive:true});
await openCity(540,960,new Set(),async(page,gpu,errors)=>{
  const sites=await page.evaluate(async()=>{
    const {sites}=await import('/__hen/film_sites.mjs');
    window.filmLights=await import('/__hen/film_lights.mjs');
    filmLights.install();__promoClock.engage(30);__hp.traffic.setEnabled(false);return sites();
  });
  const {home,worker:a,next:b,deep}=sites,measurements={};
  async function camera(eye,look,hour=21,fov=55){
    await page.evaluate(({eye,look,hour,fov})=>{
      henStage.activate(eye,look,hour,fov);__hp.teleport(eye[0],eye[2]);__hp.traffic.setWalkDensity(0);
    },{eye,look,hour,fov});
    for(let i=0;i<28;i++)await page.evaluate(()=>henStage.step());
    await page.evaluate(()=>{henStage.hideLabels();filmLights.refreshMaterials();});
  }
  async function still(name,state,targets){
    const {png,reading}=await page.evaluate(({state,targets})=>{
      filmLights.power(state);
      const png=henStage.still();
      return {png,reading:filmLights.measure(targets)};
    },{state,targets});
    fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(png,'base64'));
    measurements[name]=reading;
  }
  await camera([a.x-12,5.4,a.z+2.4],[a.x+7,6.3,a.z+.3],21,62);
  const lights=(k)=>[{...a,k},{...b,k:1}];
  await still('01-hai-cot-sang',{lamps:lights(1)},[a,b]);
  await still('02-mot-cot-tat',{lamps:lights(0)},[a,b]);
  await still('03-cua-so-sang',{L:0,W:1},[a,b]);
  await still('04-mat-dien',{L:0,W:0},[a,b]);
  await camera([home.x+4.95,5.9,home.z+4.95],[home.x,home.y-.3,home.z],22,40);
  await still('05-den-me-nguoc',{lamps:[{...home,k:1}]},[home]);
  await camera([a.x+7,7,a.z],[a.x,10.2,a.z],21,43);
  await still('07-dau-den-sang',{lamps:lights(1)},[a,b]);
  await still('08-dau-den-tat',{lamps:lights(0)},[a,b]);
  await camera([b.x+7,7,b.z],[b.x,10.2,b.z],21,43);
  await still('09-cot-ke-van-sang',{lamps:lights(0)},[a,b]);
  await camera([deep.x-5,5.6,deep.z-6],[deep.x+2,3.3,deep.z+4],22,53);
  await still('06-trong-ngo',{},[]);
  const extra=await page.evaluate(async()=>{
    const {lane}=await import('/__hen/film_sites.mjs');
    const sections=[12,32,57,80,102].map(d=>({d,p:lane(d,3.25)}));
    const curb=Array.from({length:17},(_,i)=>{const off=2+i*.125;return {off,p:lane(18,off)};});
    return {facades:__hp.world.facadeMats.length,atlas:__hp.world.facadeMats.slice(0,4).map(m=>m.map?.uuid),
      pools:__hp.scene.children.filter(o=>/lamp_pools|parks_wash/.test(o.name)).map(o=>o.name),sections,curb};
  });
  fs.writeFileSync(path.join(dir,'mesures.json'),JSON.stringify({gpu,sites,measurements,...extra,errors},null,2));
  if(errors.length)throw Error(errors.join('\n'));
});
