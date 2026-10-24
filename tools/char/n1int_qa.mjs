// Actual city scene, mixed-sex N1 crowds, interleaved legacy/N1 A/B in one session.
// Run only through n1int_qa.sh / gpulock. No network service or production flag.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openGame, args } from '../qa/launch.mjs';
const A = args(), quality = A.get('quality', 'full'), slot = process.env.HPW_GPU || 'dgpu';
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = 'C:/Users/Admin/hp-world-work/char/n1int_shots';
fs.mkdirSync(out, { recursive: true });
const mime = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.glb':'model/gltf-binary', '.png':'image/png', '.woff2':'font/woff2' };
const server = http.createServer((req,res) => {
  const rel = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if (rel === '/js/net/remote_avatars_before.js') {
    res.writeHead(200, {'Content-Type':'text/javascript'});
    res.end(execFileSync('git',['show','8a772a0479345bbdc25a7a4a048709ddd6bfbf43:js/net/remote_avatars.js'],{cwd:root})); return;
  }
  const p = path.resolve(root,'.'+rel);
  if (!p.startsWith(root) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, {'Content-Type':mime[path.extname(p)] || 'application/octet-stream', 'Cache-Control':'no-store'});
  fs.createReadStream(p).pipe(res);
});
let g;
const followup=A.has('followup');
const remoteOnly=A.has('remote-only');
const result = { quality, slot, followup, samples:[], shots:[], errors:[] };
try {
  await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
  const port = server.address().port;
  if (port===9100 || port===9101) throw new Error('Reserved port selected');
  result.port = port;
  g = await openGame({port,quality});
  if (!g.hpReadyMs) throw new Error('Game did not initialize');
  await g.pg.evaluate(() => {
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
    document.getElementById('startBtn')?.click();
  });
  result.tier=g.tier; result.gpu=g.gpu;
  if (!(slot==='dgpu' ? /NVIDIA/i : /Radeon|AMD/i).test(g.gpu)) throw new Error(`Unexpected adapter ${g.gpu}`);
  // The guide opens after start; hiding its DOM does not close its blocking gameplay state.
  await g.pg.waitForTimeout(1000);
  await g.pg.keyboard.press('Escape');await g.pg.keyboard.press('Escape');
  await g.cleanUI();
  await g.pg.evaluate(async () => {
    const [{makeN1Player},{makeHumanoid}] = await Promise.all([import('/js/n1_character.js'),import('/js/character.js')]);
    const hp=window.__hp;
    hp.camOcclusion(false); hp.teleport(0,60,0,0.12,12);
    const rigs=[];
    window.__n1qa={rigs,makeN1Player,makeHumanoid,stop:false,state:'Idle',cpu:[],last:performance.now()};
    const tick=()=>{
      const q=window.__n1qa;if(q.stop)return;
      const n=performance.now(),dt=Math.min(.1,(n-q.last)/1000);q.last=n;const t=performance.now();
      const speed=q.state==='Run'?5.8:q.state==='Walk'?1.5:0;
      for(const r of q.rigs){r.animate(dt,speed/11,n/1000,speed);r.tickN1?.(dt,r.group.position.distanceTo(hp.camera.position));}
      if(q.remote)q.remote.frame(dt,n,hp.camera.position);
      q.cpu.push(performance.now()-t);if(q.cpu.length>400)q.cpu.shift();requestAnimationFrame(tick);
    }; requestAnimationFrame(tick);
  });
  const setup = async (count,legacy,state='Walk') => {
    await g.pg.evaluate(async ({count,legacy,state})=>{
      const hp=window.__hp,q=window.__n1qa;q.state=state;
      for(const r of q.rigs){hp.scene.remove(r.group);r.disposeN1?.();}q.rigs.length=0;
      for(let i=0;i<count;i++){
        const r=legacy?q.makeHumanoid():q.makeN1Player({gender:i%2?'female':'male'});
        const x=hp.pState.pos.x+((i%10)-(Math.min(count,10)-1)/2)*1.4,z=hp.pState.pos.z-Math.floor(i/10)*2;
        r.group.position.set(x,hp.gh(x,z),z);hp.scene.add(r.group);q.rigs.push(r);
      }
      await Promise.all(q.rigs.map(r=>r.ready));
      if(state==='Wave')for(const r of q.rigs)r.playEmote?.(1);
      if(state==='Phone')for(const r of q.rigs)r.setPhone?.(true);
      if(state==='Sit')for(const r of q.rigs)r.sit(true);
      q.cpu=[];
    },{count,legacy,state});
    await g.pg.waitForTimeout(state==='Wave'?600:2200);
    if(state==='Sit')await g.pg.waitForFunction(()=>window.__n1qa.rigs.every(r=>r.n1Status().clip==='Sit'),null,{timeout:12000});
  };
  if(!followup&&!remoteOnly)for(const count of [20,50])for(const legacy of [true,false,true,false]){
    await setup(count,legacy);
    const sample=await g.pg.evaluate(async()=>{
      const hp=window.__hp,frames=[];let last=performance.now();
      for(let i=0;i<90;i++){await new Promise(requestAnimationFrame);let n=performance.now();frames.push(n-last);last=n;}
      frames.sort((a,b)=>a-b);const cpu=[...window.__n1qa.cpu].sort((a,b)=>a-b);
      const geometries=new Set(),skinGeometries=new Set(),textures=new Set(),statuses=[];
      for(const r of window.__n1qa.rigs){if(r.n1Status)statuses.push(r.n1Status());r.group.traverse(o=>{if(o.geometry)geometries.add(o.geometry.uuid);if(o.isSkinnedMesh&&o.visible)skinGeometries.add(o.geometry.uuid);for(const m of [].concat(o.material||[]))if(m.map)textures.add(m.map.uuid);});}
      const info=hp.renderer.info,was=info.autoReset;info.autoReset=false;info.reset();await new Promise(requestAnimationFrame);
      const calls=info.render.calls,triangles=info.render.triangles;info.autoReset=was;
      return {tier:hp.tier,gpu:hp.gpu,p50:frames[45],p95:frames[85],fps:1000/(frames.reduce((a,b)=>a+b)/90),animationCpuP50:cpu[Math.floor(cpu.length/2)],animationCpuMean:cpu.reduce((a,b)=>a+b,0)/cpu.length,animationCpuP95:cpu[Math.floor(cpu.length*.95)],animationCpuScope:'animate + tickN1 (mixer); skeleton matrices/render upload excluded',calls,triangles,geometryCount:geometries.size,activeSkinnedGeometryCount:skinGeometries.size,textureCount:textures.size,statuses};
    });
    result.samples.push({count,legacy,...sample});
    if(!legacy && sample.statuses.some(s=>!s.loaded || s.error))throw new Error('N1 crowd load failed: '+JSON.stringify(sample.statuses));
    if(!legacy){const name=`${slot}_${quality}_crowd${count}_${result.samples.length}.png`;await g.pg.screenshot({path:path.join(out,name)});result.shots.push(name);}
  }
  if(!remoteOnly)for(const state of ['Idle','Walk','Run','Wave','Phone','Sit']){
    await g.pg.evaluate(()=>window.__hp.teleport(0,60,0,.12,4));
    await setup(2,false,state);
    const name=`${slot}_${quality}_${state}.png`;await g.pg.screenshot({path:path.join(out,name)});result.shots.push(name);
    result[state]=await g.pg.evaluate(()=>window.__n1qa.rigs.map(r=>r.n1Status()));
    if(result[state].some(s=>!s.loaded || s.error || s.clip!==state))throw new Error(`Wrong ${state} state: ${JSON.stringify(result[state])}`);
  }
  if(!remoteOnly)for(const gender of ['male','female']){
    await setup(0,false);
    await g.pg.evaluate(async gender=>{
      const ui=await import('/js/ui.js'); while(ui.closeTopModal()) {}
      const hp=window.__hp;hp.teleport(0,60,0,.12,4);hp.player.group.position.copy(hp.pState.pos);hp.player.setGender(gender);await hp.player.ready;
    },gender);
    await g.pg.waitForTimeout(1000);
    const name=`${slot}_${quality}_local_${gender}.png`;await g.pg.screenshot({path:path.join(out,name)});result.shots.push(name);
    result[`local_${gender}`]=await g.pg.evaluate(()=>window.__hp.player.n1Status());
  }
  for(const count of [20,50])for(const legacy of (remoteOnly?[true,false,true,false]:[false])){
    await setup(0,false);
    await g.pg.evaluate(async ({count,legacy})=>{
      const hp=window.__hp,q=window.__n1qa;
      q.remote?.dispose();
      const {createRemoteAvatars}=await import(legacy?'/js/net/remote_avatars_before.js':'/js/net/remote_avatars.js');
      const {withN1Gender}=await import('/js/shared/n1.js');
      const {MODE}=await import('/js/shared/constants.js');
      hp.teleport(0,60,0,.2,12);
      q.remote=createRemoteAvatars({scene:hp.scene,world:hp.world,camera:hp.camera,tier:hp.tier,declutter:false,surfaceY:(x,z)=>hp.gh(x,z)});
      for(let i=0;i<count;i++){
        const x=(i%10-4.5)*1.4,z=60-Math.floor(i/10)*2,at={x,z,y:hp.gh(x,z),yaw:0,spd:1.5,state:MODE.WALK};
        q.remote.enter(1000+i,at,withN1Gender(new Uint8Array(8),i%2?'female':'male'),performance.now());
      }
    },{count,legacy});
    await g.pg.waitForTimeout(3500);
    const sample=await g.pg.evaluate(async()=>{
      const q=window.__n1qa,frames=[];let last=performance.now();
      for(let i=0;i<90;i++){await new Promise(requestAnimationFrame);let n=performance.now();frames.push(n-last);last=n;}
      frames.sort((a,b)=>a-b);
      return {tier:window.__hp.tier,gpu:window.__hp.gpu,p50:frames[45],p95:frames[85],stats:q.remote.stats(),positions:q.remote.positions()};
    });
    result.samples.push({remote:true,count,legacy,...sample});
    if(sample.stats.count!==count || (!legacy&&(!sample.positions.some(p=>p.gender==='female') || !sample.positions.some(p=>p.n1))))throw new Error('Remote avatar route failed');
    const name=`${slot}_${quality}_remote${count}.png`;await g.pg.screenshot({path:path.join(out,name)});result.shots.push(name);
  }
  await g.pg.evaluate(()=>{window.__n1qa.stop=true;window.__n1qa.remote?.dispose();for(const r of window.__n1qa.rigs){window.__hp.scene.remove(r.group);r.disposeN1?.();}});
  result.errors=[...g.errors];
  if(result.errors.length)throw new Error(result.errors.join('\n'));
  await g.close();
  result.diag = await new Promise((resolve,reject)=>{
    const fd=fs.openSync(path.join(out,`${slot}_${quality}_diag.txt`),'w');
    const child=spawn(process.execPath,['tools/diag.mjs','--port',String(port),'--quality',quality],{cwd:root,windowsHide:true,stdio:['ignore',fd,fd]});
    child.once('error',e=>{fs.closeSync(fd);reject(e);});
    child.once('exit',code=>{fs.closeSync(fd);resolve({code});});
  });
  if(result.diag && result.diag.code!==0)throw new Error(`diag failed: ${result.diag.code}`);
} catch(e) { result.failure=e.stack;process.exitCode=1; }
finally {
  await g?.close();
  await new Promise(resolve=>server.close(resolve));
  result.teardown={browserClosed:!g?.br.isConnected(),serverStopped:!server.listening};
    fs.writeFileSync(path.join(out,`${slot}_${quality}_n1int${remoteOnly?'_remote_ab':followup?'_followup':''}.json`),JSON.stringify(result,null,2));
  console.log(JSON.stringify({quality,slot,tier:result.tier,gpu:result.gpu,samples:result.samples.length,errors:result.errors,failure:result.failure,teardown:result.teardown}));
}
