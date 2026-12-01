import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {openGame} from '../qa/launch.mjs';
const root='C:/Users/Admin/hp-world-work/npc4/expand',port=8197,output=root+'/endurance.json';
const log=fs.openSync(root+'/endurance_server.log','a'),server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1'],{windowsHide:true,stdio:['ignore',log,log]});
let g;const out={seed:314159,durationSeconds:600,samples:[],errors:[]};
try{
 await new Promise(r=>setTimeout(r,1200));g=await openGame({port,quality:'auto',extra:'&npc4=1&quest3=1&timefreeze=1',seed:314159,chromeArgs:['--js-flags=--expose-gc']});out.tier=g.tier;out.gpu=g.gpu;
 if(!g.hpReadyMs)throw Error('Endurance boot failed');
 const started=Date.now();
 for(let i=0;i<30;i++){
  const anchor=['station','market','lake'][i%3];
  await g.pg.evaluate(anchor=>{const hp=window.__hp;hp.setTime(10/24);const a=hp.npc4.actors.find(a=>a.anchorId===anchor&&!a.namedRef&&a.role.schedule.some(([s,e])=>10>=s&&10<e));if(!a)throw Error('Missing anchor '+anchor);hp.camOcclusion(false);hp.teleport(a.x,a.z,0,.1,10);},anchor);
  await g.pg.waitForTimeout(20000);
  const row=await g.pg.evaluate(()=>{window.gc?.();const hp=window.__hp;return {heap:performance.memory?.usedJSHeapSize,renderer:hp.renderer.info.memory,npc:hp.npc4.check()};});row.anchor=anchor;row.elapsedMs=Date.now()-started;out.samples.push(row);fs.writeFileSync(output,JSON.stringify(out,null,2));
  if(row.npc.invalid.length||row.npc.overCap||row.npc.residentTextureBytes>row.npc.residentTextureLimit)throw Error('NPC invariant failed');
  if(i%3===2)console.log(JSON.stringify({cycle:(i+1)/3,elapsedMs:row.elapsedMs,heap:row.heap,textures:row.renderer.textures,npcTextureBytes:row.npc.residentTextureBytes}));
 }
 out.errors=g.errors;const warm=out.samples.slice(6),first=warm.slice(0,6),last=warm.slice(-6),mean=a=>a.reduce((n,r)=>n+(r.heap??0),0)/a.length;
 out.heapGrowthAfterWarmup=mean(last)-mean(first);out.textureCountRange=[Math.min(...warm.map(r=>r.renderer.textures)),Math.max(...warm.map(r=>r.renderer.textures))];
 out.elapsedMs=Date.now()-started;out.pass=out.errors.length===0&&out.heapGrowthAfterWarmup<32*1024*1024;
 if(!out.pass)process.exitCode=1;
}catch(e){out.errors.push(e.message);out.pass=false;process.exitCode=1;}
finally{if(g)await g.close();server.kill();fs.closeSync(log);fs.writeFileSync(output,JSON.stringify(out,null,2));}
