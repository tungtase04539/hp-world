// NQCOLLIDE4: certify the merged camera/sign/ceremony seams as well as collision.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {MERGE_RUNTIME_FILES} from './collision_manifest.mjs';
export {MERGE_RUNTIME_FILES};

const sha=x=>createHash('sha256').update(x).digest('hex');
const pos=p=>({x:p.x,y:p.y,z:p.z});
export const mergeHashes=root=>Object.fromEntries(MERGE_RUNTIME_FILES.map(f=>[f,sha(fs.readFileSync(path.join(root,f)))]));

export function verandaSamples(p) {
  const rows=[];
  for(const block of ['D7','D8'])for(const floor of [0,1]){
    const q=p.ctx.E[block],f=p.ctx.b.info.campus.features.find(f=>f.id===block+'_arcade');
    const [a,b]=f.face,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),u=[dx/L,dz/L],n=[-u[1],u[0]],candidates=[];
    for(let t=.8;t<L-.8;t+=.2){
      const start={x:a[0]+u[0]*t-n[0]*(q.verandaDepth-.5),z:a[1]+u[1]*t-n[1]*(q.verandaDepth-.5),y:2+(floor?q.upperFloor:0)+.08};
      if(p.volume.hits(start,.45).length||Math.abs(p.ctx.surfaceY(start.x,start.z,start.y)-start.y)>1e-7)continue;
      const check={...start};p.host.resolveAll(check,.45);
      if(Math.hypot(check.x-start.x,check.z-start.z)>1e-7)continue;
      candidates.push(start);
    }
    if(candidates.length<20)throw Error(`insufficient legal ${block} floor ${floor+1} wall samples: ${candidates.length}`);
    for(let i=0;i<20;i++)rows.push({id:`${block}_floor${floor+1}_${i}`,block,floor:floor+1,wallDistance:.5,start:candidates[Math.floor(i*(candidates.length-1)/19)]});
  }
  return rows;
}

export async function yardWallSample(p) {
  const {inYard}=await import(pathToFileURL(path.join(p.ctx.root,'js/nq/site.js')));
  for(const t of p.ctx.world.decks.terraces)for(const v of t.playerSolids??[]){
    if(v.id!=='wall'||v.y0>2.08||v.y1<=2.08)continue;
    for(let i=0;i<v.ring.length;i++){
      const a=v.ring[i],b=v.ring[(i+1)%v.ring.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
      for(let u=.2;u<L-.2;u+=.2)for(const side of [-1,1]){
        const start={x:a[0]+dx*u/L-dz/L*.5*side,z:a[1]+dz*u/L+dx/L*.5*side,y:2.08};
        if(!inYard(start.x,start.z)||Math.hypot(start.x-p.ctx.SITE.yard.centre.x,start.z-p.ctx.SITE.yard.centre.z)>35||p.volume.hits(start,.45).length)continue;
        const check={...start};p.host.resolveAll(check,.45);
        if(Math.hypot(check.x-start.x,check.z-start.z)>1e-7||Math.abs(p.ctx.surfaceY(start.x,start.z,start.y)-start.y)>1e-7)continue;
        return {start,wallDistance:.5,cameraYaw:Math.atan2(-dz/L*side,dx/L*side),wall:v};
      }
    }
  }
  throw Error('no legal yard act point 0.5 m from a player wall');
}

function idleProof(p,samples) {
  const collision=p.ctx.world.landmarkCollision,original=collision.rescue,rows=[];
  let rescues=0;collision.rescue=(...args)=>{const yes=original(...args);if(yes)rescues++;return yes;};
  try{for(const q of samples){
    p.host.place(q.start);p.host.input.forward=p.host.input.right=0;const before=rescues,trace=[];
    for(let i=0;i<200;i++){p.host.update(1/60,i/60);trace.push(pos(p.host.pState.pos));}
    const end=pos(p.host.pState.pos),drift=Math.max(...trace.map(v=>Math.hypot(v.x-q.start.x,v.y-q.start.y,v.z-q.start.z)));
    rows.push({...q,frames:200,rescues:rescues-before,drift,end,traceSha:sha(JSON.stringify(trace)),pass:rescues===before&&drift<1e-7});
  }}finally{collision.rescue=original;}
  return {rows,frames:rows.length*200,rescues,pass:rows.length===80&&rows.every(r=>r.pass)};
}

export async function nodeMergeChecks(root) {
  const {prepare,movementHost}=await import('./collision_audit.mjs');
  const p=await prepare(root),samples=verandaSamples(p),idle=idleProof(p,samples);
  const {playerVolumeIndex}=await import(pathToFileURL(path.join(root,'js/footprints.js')));
  const {makeDeckIndex}=await import(pathToFileURL(path.join(root,'js/bridges.js')));
  const cameraRows=p.ctx.world.decks.terraces.flatMap(t=>[...(t.walls??[]),...(t.roofs??[])]);
  const stripped=p.ctx.world.decks.terraces.map(({walls,roofs,ceiling,...t})=>t);
  const make=terraces=>{
    const decks=makeDeckIndex([]);for(const t of terraces)decks.addTerrace(t);
    const world={...p.ctx.world,decks};
    world.landmarkCollision=playerVolumeIndex(world);
    const ctx={...p.ctx,world,surfaceY:(x,z,ref)=>Math.max(2,decks.yAt(x,z,ref))};return {ctx,host:movementHost(ctx),volume:world.landmarkCollision};
  };
  const absent=idleProof(make(stripped),samples);
  // A camera-only canopy deliberately covers every sampled foot. If a future
  // merge aliases roofs/walls into playerSolids, this positive control fails.
  const injected=stripped.map(t=>({...t}));
  injected[0]={...injected[0],walls:samples.map(q=>({id:'NQCOLLIDE4_camera_only',ring:[[q.start.x-1,q.start.z-1],[q.start.x+1,q.start.z-1],[q.start.x+1,q.start.z+1],[q.start.x-1,q.start.z+1]],y0:0,y1:20})),roofs:cameraRows};
  const added=idleProof(make(injected),samples);
  const same=r=>r.rows.every((q,i)=>q.traceSha===idle.rows[i].traceSha);
  const camera={volumes:cameraRows.length,plants:p.ctx.b.pend.plants.length,withoutCameraIdentical:same(absent),injectedCameraIdentical:same(added),pass:cameraRows.length>0&&same(absent)&&same(added)};
  const source=fs.readFileSync(path.join(root,'js/nq/interior/controller.js'),'utf8');
  const a=source.indexOf('  const teleportOut = s => {'),b=source.indexOf('  // Another modal dialog',a);
  const hook=/finally \{ (game\.releaseKeys\?\.\(\); teleportOut\(s\);[^\n]*?) \}/.exec(source)?.[1];
  if(a<0||b<a||!hook)throw Error('controller exit seam changed');
  const game={pState:p.host.pState,world:p.ctx.world,surfaceY:p.ctx.surfaceY,cam:{},releaseKeys(){},place(x,z){Object.assign(this.pState.pos,{x,z,y:2});}};
  const leave=new Function('game','exitTo','DEG',source.slice(a,b)+'\nreturn s=>{'+hook+';};')(game,p.ctx.SITE.d1,Math.PI/180);
  const exits=[];
  for(const id of ['L1','L2']){
    const anchor=p.ctx.SITE.doors[id],yaw=anchor.yaw*Math.PI/180,start={x:anchor.x+Math.sin(yaw)*.7,z:anchor.z+Math.cos(yaw)*.7,y:id==='L2'?6.13:2.08};
    let rescues=0;const original=p.ctx.world.landmarkCollision.rescue;
    p.ctx.world.landmarkCollision.rescue=(...args)=>{const yes=original(...args);if(yes)rescues++;return yes;};
    try{leave({exit:{...start,yaw:anchor.yaw}});p.host.walk(0,0,200/60);
      const end=pos(p.host.pState.pos);exits.push({id,start,end,frames:200,rescues,pass:rescues===0&&!p.volume.hits(end,.45).length&&Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z)<1e-7});
    }finally{p.ctx.world.landmarkCollision.rescue=original;}
  }
  return {idle,camera,exits,pass:idle.pass&&camera.pass&&exits.every(q=>q.pass)};
}

export function mergedProofFailures(proof,hashes) {
  const failures=[];
  const completeIdle=idle=>idle?.pass&&idle.rows?.length===80&&new Set(idle.rows.map(q=>q.id)).size===80&&
    ['D7','D8'].every(block=>[1,2].every(floor=>idle.rows.filter(q=>q.block===block&&q.floor===floor&&q.wallDistance===.5&&q.frames===200&&q.rescues===0&&q.pass).length===20));
  // NQCOLLIDE5: each floor needs its own complete legal-exit observation.
  const completeExits=exits=>exits?.length===2&&['L1','L2'].every(id=>exits.some(q=>q.id===id&&q.frames===200&&q.pass&&q.rescues===0));
  if(!proof?.node?.pass||!completeIdle(proof.node.idle)||!proof.node.camera?.pass||!completeExits(proof.node.exits))failures.push('node merge checks');
  const r=proof?.native;
  if(!r?.complete||r.tier!==1||!Array.isArray(r.pageErrors)||r.pageErrors.length||!Array.isArray(r.httpErrors)||r.httpErrors.length||!/Metal|Apple/.test(r.renderer??'')||/software|SwiftShader|llvmpipe/i.test(r.renderer??''))failures.push('native merge receipt');
  for(const f of MERGE_RUNTIME_FILES)if(!hashes?.[f]||proof?.runtimeSha?.[f]!==hashes[f]||r?.mergeRuntimeSha?.[f]!==hashes[f])failures.push('merge source '+f);
  const m=r?.merge;
  if(!m?.signs?.pass||m.signs.landmark?.id!=='thptnq'||!m.signs.landmark.pass||!m.signs.plaques?.pass||m.signs.safePoints?.count!==597||m.signs.safePoints.failed?.length!==0)failures.push('sign placement/safe points');
  if(!completeIdle(m?.idle))failures.push('native veranda idle');
  if(!m?.acts?.pass||!['flag','show'].every(phase=>m.acts.rows?.some(q=>q.phase===phase&&q.frames===200&&q.rescues===0&&q.pass&&q.ids?.includes(phase==='flag'?-1:3))))failures.push('native yard acts');
  if(!['L1','L2'].every(id=>m?.exits?.some(q=>q.id===id&&q.frames===200&&q.pass&&q.rescues===0)))failures.push('native legal exits');
  return failures;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const arg=(key,fallback)=>{const i=process.argv.indexOf(key);return i<0?fallback:process.argv[i+1];};
  const root=path.resolve(arg('--root',fileURLToPath(new URL('../../../',import.meta.url)))),out=arg('--out'),receipt=arg('--capture');
  if(!out)throw Error('--out required');
  const report={runtimeSha:mergeHashes(root),node:await nodeMergeChecks(root),native:receipt?JSON.parse(fs.readFileSync(receipt,'utf8')):null};
  report.failures=mergedProofFailures(report,mergeHashes(root));report.pass=report.failures.length===0;
  fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
  console.log('NQCOLLIDE4_MERGE '+JSON.stringify({node:report.node.pass,pass:report.pass,failures:report.failures}));
  if(receipt&&!report.pass)process.exitCode=2;
}
