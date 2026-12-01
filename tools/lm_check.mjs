// A11: audit thật của mọi builder, không GPU/npm. Mặc định kiểm cả TIER 3/1.
// node tools/lm_check.mjs [tên…] [--json report.json] [--root checkout] [--tier 1|3]
// --root cho phép chạy cùng checker trên base; trần luôn từ checker hiện tại.
// NHAKEN2G option A (chủ dự án 14/11 18:55): registry ghim T3 340000 / T1 142000; HVT báo riêng.
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const A = process.argv.slice(2), opt = (k,d) => { const i=A.indexOf('--'+k); return i<0?d:A[i+1]; };
const here=path.dirname(fileURLToPath(import.meta.url)), root=path.resolve(opt('root',path.join(here,'..')));
const tier=opt('tier'), json=opt('json');
if (!tier) {
  const reports=[];let status=0;
  for (const t of [3,1]) {
    const args=A.filter((s,i)=>s!=='--both'&&s!=='--json'&&A[i-1]!=='--json');
    const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),...args,'--tier',String(t),'--machine'],{encoding:'utf8',maxBuffer:16*1024*1024});
    if(r.error) { console.error(r.error.message); status=1; continue; }
    const lines=r.stdout.trim().split('\n');
    for(const line of lines){if(line.startsWith('A11_JSON '))reports.push(JSON.parse(line.slice(9)));else if(line)console.log(line);}
    if(r.stderr)process.stderr.write(r.stderr); if(r.status!==0)status=1;
  }
  if(json)fs.writeFileSync(json,JSON.stringify({root,tiers:reports,ok:status===0},null,2));
  process.exit(status);
}
if (!['0','1','2','3'].includes(tier)) throw new Error('--tier phải là 0..3');
process.env.HP_TIER=tier;
await import(pathToFileURL(path.join(root,'tests/net/register.mjs')));
const {LM_BUDGETS,LM_TOTAL_BUDGETS}=await import('../js/lm/registry.js');
// APPROACH_CENTRALSTRIP authorises this increase once; never accept a higher cap.
if(LM_TOTAL_BUDGETS[3]!==340000||LM_TOTAL_BUDGETS[1]!==142000)throw Error('CENTRALSTRIP total caps must remain T3=340000/T1=142000');
const {LM_MODULES,TARGETS,makeCtx}=await import(pathToFileURL(path.join(root,'js/lm/index.js')));
const terrain=await import(pathToFileURL(path.join(root,'js/terrain.js')));
const THREE=await import(pathToFileURL(path.join(root,'lib/three.module.js')));
const tv=+tier<=1?1:3, maxTotal=LM_TOTAL_BUDGETS[tv];
const options=new Set(['--json','--root','--tier','--margin']);
const names=A.filter((s,i)=>!s.startsWith('--')&&!options.has(A[i-1]));
const list=names.length?names.map(n=>[n,LM_MODULES[n]||n+'.js']):Object.entries(LM_MODULES).filter(([,f])=>f);
// Hai sân/nghi môn có chủ đích ngoài footprint nhà chính từ base, không phải
// hình học lạc chỗ: báo khoảng cách, không miễn bất kỳ trần tam giác/call nào.
const margins={dinhhk:46,svd_lachtray:81};
const distance=(x,z,P)=>{let inside=false,d=Infinity;for(let i=0,j=P.length-1;i<P.length;j=i++){
 const [ax,az]=P[j],[bx,bz]=P[i],dx=bx-ax,dz=bz-az;
 if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
 const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
 d=Math.min(d,Math.hypot(x-ax-t*dx,z-az-t*dz));}return inside?0:d;};
const report={tier:+tier,modules:{},total:0,limit:maxTotal,problems:[]};
for(const [name,file] of list){
 const r={tier:+tier,file,tris:0,geometryTris:0,calls:0,byMat:{},problems:[]};
 try{
  const mod=(await import(pathToFileURL(path.join(root,'js/lm',file)))).default;
  const world={lmMasses:[],facadeMats:[],roadNet:null},deps={world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck};
  const {k,pend}=makeCtx(name,(mod.target&&typeof mod.target==='object'?mod.target:TARGETS[mod.target||name]),deps,null), start=performance.now();
  await mod.build(k);r.buildMs=+(performance.now()-start).toFixed(2);
  let vertices=0,badNormals=0,nan=0,far=0,maxDistance=0;const materialBands=new Set();
  const margin=+opt('margin',margins[name]??15);
  for(const B of pend.builders)for(const [key,b] of B.bufs){
   if(!b.i.length)continue;r.calls++;materialBands.add(key);const n=b.i.length/3;r.tris+=n;r.byMat[key]=(r.byMat[key]||0)+n;
   if(name!=='nhahat'||b.mk!=='nh_banners')r.geometryTris+=n;
   for(const a of [b.p,b.n,b.c,b.u])for(const v of a)if(!Number.isFinite(v))nan++;
   for(let i=0;i<b.n.length;i+=3)if(Math.abs(Math.hypot(b.n[i],b.n[i+1],b.n[i+2])-1)>.02)badNormals++;
   for(let i=0;i<b.p.length;i+=3){vertices++;if(k.poly){const d=distance(b.p[i],b.p[i+2],k.poly);maxDistance=Math.max(maxDistance,d);if(d>margin)far++;}}
   for(const i of b.i)if(!Number.isInteger(i)||i<0||i>=b.p.length/3)r.problems.push('index ngoài buffer');
  }
  const budget=LM_BUDGETS[name]||mod.budget||{1:20000,3:60000,calls:7};
  Object.assign(r,{limit:budget[tv],callLimit:budget.calls,mergedCalls:materialBands.size,vertices,nan,badNormals,farVerts:far,maxFootprintDistance:k.poly?+maxDistance.toFixed(2):null,margin,solids:pend.solids.length});
  if(r.geometryTris>r.limit)r.problems.push(`tam giác ${r.geometryTris} > ${r.limit}`);
  if(r.calls>r.callLimit)r.problems.push(`calls ${r.calls} > ${r.callLimit}`);
  if(nan)r.problems.push(`${nan} NaN/Infinity`);if(badNormals>vertices*.001)r.problems.push(`${badNormals} pháp tuyến hỏng`);
  if(far>vertices*.02)r.problems.push(`${far} đỉnh ngoài footprint + ${margin} m`);
  if(!pend.solids.length)r.problems.push('thiếu va chạm');
 }catch(e){r.problems.push(e.stack||String(e));}
 r.ok=!r.problems.length;report.modules[name]=r;report.total+=r.tris;
 if(!r.ok)report.problems.push(name+': '+r.problems.join('; '));
 console.log(`[lm_check] TIER ${tier} ${name}: ${r.ok?'OK':'FAIL'} triangles=${r.tris} budgetGeometry=${r.geometryTris}/${r.limit} calls=${r.calls}/${r.callLimit}${r.problems.length?' — '+r.problems.join('; '):''}`);
}
if(!names.length&&report.total>maxTotal)report.problems.push(`TOTAL ${report.total} > ${maxTotal}`);
try{
 const bridges=await import(pathToFileURL(path.join(root,'js/bridges.js')));
 const {BRIDGE_WAYS}=await import(pathToFileURL(path.join(root,'js/mapdata.js')));
 const deps={ways:BRIDGE_WAYS,groundHeightNoDeck:terrain.groundHeightNoDeck};
 if(bridges.countHvtTriangles)report.hvt=bridges.countHvtTriangles(deps);
 else {const scene=new THREE.Scene();bridges.buildBridges(scene,{...deps,ways:BRIDGE_WAYS.filter(w=>w.kind==='span'||w.kind==='ramp')});let tris=0,calls=0;scene.traverse(o=>{if(o.geometry){calls++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});report.hvt={tris,calls,countedInLandmarks:false};}
 console.log(`[lm_check] HVT reference: ${report.hvt.tris} triangles, ${report.hvt.calls} calls (ngoài tổng LM)`);
}catch(e){report.problems.push('HVT: '+e.message);}
report.ok=!report.problems.length;
console.log(`[lm_check] TIER ${tier} TOTAL ${report.total}/${maxTotal} — ${report.ok?'PASS':'FAIL'}`);
if(json)fs.writeFileSync(json,JSON.stringify(report,null,2));
if(A.includes('--machine'))console.log('A11_JSON '+JSON.stringify(report));
process.exitCode=report.ok?0:1;
