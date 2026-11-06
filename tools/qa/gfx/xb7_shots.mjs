import fs from 'node:fs';
import path from 'node:path';
import { main } from './golden.mjs';
import { canvasScreenshot } from './clip.mjs';
export async function afterShots({page,dir}) {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const result=await page.evaluate(()=>({programs:__hp.renderer.info.programs.length,actors:__hp.gfx?.actors??null,light:__hp.gfx?.light??null,state:__hp.golden.state()}));
  result.skinnedMaterials=await page.evaluate(()=>{
    const materials=new Set();__hp.scene.traverse(o=>{if(o.isSkinnedMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);});
    return {total:materials.size,roughnessMaps:[...materials].filter(m=>m.roughnessMap).length,standard:[...materials].filter(m=>m.isMeshStandardMaterial).length,lambert:[...materials].filter(m=>m.isMeshLambertMaterial).length};
  });
  fs.writeFileSync(path.join(dir,'xb7.json'),JSON.stringify(result,null,2));
  result.actorShots=[];
  const activeLook=process.argv.some(x=>x==='gfx2=core'||x==='gfx2=core,actors');
  if(activeLook) for(const [scene,cond] of [['C1','variant'],['C2','main'],['C2','variant'],['C3','variant'],['C5','main'],['C5','variant']]) {
    await page.evaluate(async({scene,cond})=>{__goldenClock.beginShot(90000+Number(scene.slice(1))*10000);__hp.golden.dynamicsVisible(true);await __hp.golden.apply(scene,cond,'walk');}, {scene,cond});
    const settle=await page.evaluate(()=>__hp.golden.settle({minFrames:6}));
    const state=await page.evaluate(()=>{
      const c=__hp._aerialCam||__hp.camera,project=(p)=>{const v=new __hp.THREE.Vector3(p.x,p.y??0,p.z).project(c);return {x:(v.x*.5+.5)*innerWidth,y:(.5-v.y*.5)*innerHeight,z:v.z};};
      return {golden:__hp.golden.state(),actors:(__hp.traffic?.agents||[]).slice(0,500).map((a,i)=>{const p=a.pos||a.position||a;return Number.isFinite(p.x)&&Number.isFinite(p.z)?{index:i,type:a.type,world:{x:p.x,y:p.y,z:p.z},screen:project(p)}:null;}).filter(Boolean)};
    });
    const file='actors_'+scene+'_'+cond+'.png';await canvasScreenshot(page,path.join(dir,file));result.actorShots.push({scene,cond,file,settle,...state});fs.writeFileSync(path.join(dir,'xb7.json'),JSON.stringify(result,null,2));
  }
  const lamp=await page.evaluate(()=>{
    const lists=globalThis.__hpProps?.lists,records=[];
    for(const p of lists?.cobraI||[])records.push({name:'cobraI',x:p.x+(p.rx??Math.cos(p.heading||0))*2.05,z:p.z+(p.rz??-Math.sin(p.heading||0))*2.05,y:(p.y||0)+9.4,footX:p.x,footZ:p.z,source:'QA props original list'});
    for(const p of lists?.ornI||[])records.push({name:'ornI',x:p.x,z:p.z,y:(p.y||0)+4.2,footX:p.x,footZ:p.z,source:'QA props original list'});
    records.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));return records[0]??null;
  });
  result.lamp=lamp;result.closeups=[];
  if(lamp)await page.evaluate(()=>{
    const before=__hp.scene.onBeforeRender;
    __hp.scene.onBeforeRender=function(...args){before.apply(this,args);__hp.player.group.visible=true;};
  });
  if(lamp)for(const [name,hour,weather,wet] of [['noon',12,'clear',0],['night',21,'clear',0],['rain',20.5,'showers',1]]) {
    const state=await page.evaluate(async({lamp,hour,weather,wet})=>{
      __hp.golden.dynamicsVisible(true);__hp.teleport(lamp.x+3,lamp.z,0,.08,3);__hp.setTime(hour/24);__hp.weather.force(weather,true);__hp.golden.wetness(wet);
      __hp.player.group.visible=true;__hp.camOcclusion(false);__hp._aerialCam=null;
      __hp.golden.aim({eye:[lamp.x+3,(__hp.player.group.position.y||0)+1.2,lamp.z+3],target:[lamp.x+3,(__hp.player.group.position.y||0)+.9,lamp.z],fov:45},{absolute:true});__hp.teleport(lamp.x+3,lamp.z,0,.08,3);__hp.player.group.visible=true;
      await __goldenClock.step(1/30);__goldenClock.hold();
      const p=__hp.player.group.position,c=__hp._aerialCam||__hp.camera;
      const rect=(half,lo,hi)=>{const v=[new __hp.THREE.Vector3(p.x-half,p.y+lo,p.z).project(c),new __hp.THREE.Vector3(p.x+half,p.y+hi,p.z).project(c)],x=v.map(a=>(a.x*.5+.5)*innerWidth),y=v.map(a=>(.5-a.y*.5)*innerHeight);return [Math.min(...x),Math.min(...y),Math.abs(x[1]-x[0]),Math.abs(y[1]-y[0])];};
      return {player:p.toArray(),camera:c.position.toArray(),weather:__hp.weather.rendered,roi:rect(.14,.45,1.35),crop:rect(.4,0,1.85),viewport:{width:innerWidth,height:innerHeight}};
    },{lamp,hour,weather,wet});
    await canvasScreenshot(page,path.join(dir,'N1_'+name+'.png'));result.closeups.push({name,...state});
  }
  result.diagnosticErrors=errors;fs.writeFileSync(path.join(dir,'xb7.json'),JSON.stringify(result,null,2));
}
main(process.argv.slice(2),{afterShots}).then(code=>{process.exitCode=code;}).catch(e=>{console.error(e.stack);process.exitCode=1;});
