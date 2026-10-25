import fs from 'node:fs';
import path from 'node:path';
import { openGame } from './launch.mjs';

const out = process.env.HPW_NPC4_OUT || 'C:/Users/Admin/hp-world-work/phaseD/npc4prod/review';
const port = Number(process.env.HPW_NPC4_PORT || 10560);
const minutes = Number(process.env.HPW_NPC4_MINUTES || 10);
const tiers = (process.env.HPW_NPC4_TIERS || '1,2,3').split(',').map(Number);
const modes = (process.env.HPW_NPC4_MODES || 'old,new').split(',');
const spots = [['opera',-10.7,75.6,1.82],['tambac',-909.6,339.3,-1.37],['market',-1179.8,150.6,-.81]]
  .filter(([name])=>(process.env.HPW_NPC4_SPOTS??'opera,tambac,market').split(',').includes(name));
fs.mkdirSync(out,{recursive:true});
const results=[];

async function measure(pg, spot, tod) {
  const [name,x,z,yaw]=spot;
  return pg.evaluate(async ({name,x,z,yaw,tod}) => {
    const h=window.__hp, r=h.renderer;
    h.camOcclusion(false); h.weather.force('clear',true); h.setTime(tod==='day'?.55:.9); h.teleport(x,z,yaw,.05,12);
    await new Promise(resolve=>setTimeout(resolve,15000));
    const samples=[]; let last=performance.now();
    for(let i=0;i<300;i++){await new Promise(resolve=>requestAnimationFrame(resolve));const now=performance.now();samples.push(now-last);last=now;}
    const fps=1000/(samples.reduce((sum,value)=>sum+value,0)/samples.length);
    r.info.autoReset=false;r.info.reset();await new Promise(resolve=>requestAnimationFrame(resolve));
    const calls=r.info.render.calls,triangles=r.info.render.triangles;r.info.autoReset=true;
    const textures=new Set();let textureBytes=0;
    h.scene.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])
      for(const v of Object.values(m))if(v?.isTexture&&!textures.has(v)){textures.add(v);const im=v.image;textureBytes+=(im?.width??0)*(im?.height??0)*4*(v.generateMipmaps?4/3:1);}});
    return {spot:name,tod,tier:h.tier,gpu:h.gpu,fps:+fps.toFixed(2),calls,triangles,textureMB:+(textureBytes/1048576).toFixed(1),
      rendererTextures:r.info.memory.textures,heapMB:performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null,
      npc:h.npc4?.stats()??null,traffic:h.traffic.stats()};
  },{name,x,z,yaw,tod});
}

for(const tier of tiers)for(const mode of modes){
  const extra=`&assetsrc=pages&qaTier=${tier}${mode==='old'?'&npc4=0':''}`;
  const g=await openGame({port,quality:'full',extra,chromeArgs:['--disable-frame-rate-limit','--disable-gpu-vsync'],viewport:{width:1280,height:720},seed:26010,captureNetwork:true});
  try{
    if(!g.hpReadyMs)throw new Error(`boot ${tier}/${mode}: ${g.errors.join('; ')}`);
    await g.cleanUI();
    const row={tier,gpu:g.gpu,mode,views:[],heap:[],errors:g.errors,networkFailures:g.networkFailures};
    for(const tod of ['day','night'])for(const spot of spots)row.views.push(await measure(g.pg,spot,tod));
    const memoryStarted=Date.now();
    row.heap.push({minute:0,mb:await g.pg.evaluate(()=>performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null)});
    for(let minute=1;minute<=minutes;minute++){
      const target=memoryStarted+minute*60000;
      await g.pg.waitForTimeout(Math.max(0,target-Date.now()));
      row.heap.push({minute,mb:await g.pg.evaluate(()=>performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null)});
      fs.writeFileSync(path.join(out,'perf_progress.json'),JSON.stringify({tier,mode,minute,minutes,heap:row.heap},null,2));
    }
    results.push(row);
    fs.writeFileSync(path.join(out,'perf.json'),JSON.stringify({minutes,results},null,2));
    console.log(JSON.stringify({tier,gpu:g.gpu,mode,views:row.views.map(v=>({spot:v.spot,tod:v.tod,fps:v.fps,calls:v.calls,triangles:v.triangles,textureMB:v.textureMB,heapMB:v.heapMB,npc:v.npc?.active})),heap:row.heap,errors:g.errors,networkFailures:g.networkFailures}));
    if(g.errors.length)process.exitCode=1;
  } finally {await g.close();}
}
const pairs=[];
for(const tier of tiers){const old=results.find(r=>r.tier===tier&&r.mode==='old'),next=results.find(r=>r.tier===tier&&r.mode==='new');if(!old||!next)continue;
  for(const a of old.views){const b=next.views.find(v=>v.spot===a.spot&&v.tod===a.tod);if(b)pairs.push({tier,spot:a.spot,tod:a.tod,oldFPS:a.fps,newFPS:b.fps,changePct:+((b.fps/a.fps-1)*100).toFixed(1)});}}
fs.writeFileSync(path.join(out,'perf_comparison.json'),JSON.stringify(pairs,null,2));
console.log(JSON.stringify({comparison:pairs}));
