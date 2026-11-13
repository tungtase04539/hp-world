// Browser-side audit, called by shots.mjs on the actual world scene.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export function auditScene(context=null){
  const hp=context||window.__hp,T=hp.THREE,meshRows=[],findings=[],exclusions=[];
  const junctions=hp.world.roadNet.junctions.filter(j=>j.signal),scene=hp.scene;
  const palettes=[0xd8342b,0xe6b422,0x33a852].map(c=>new T.Color(c));
  const isSignal=c=>c&&palettes.some(p=>Math.max(Math.abs(c.r-p.r),Math.abs(c.g-p.g),Math.abs(c.b-p.b))<.035);
  const v=new T.Vector3(),m=new T.Matrix4(),world=new T.Matrix4(),scale=new T.Vector3();
  const vehicle=/^traffic_(?!signal_)/;
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
    if(!o.isMesh||!o.geometry)return;
    if(o.name.startsWith('traffic_signal_')){
      const count=o.isInstancedMesh?o.instanceMatrix.count:1,visibleCount=o.isInstancedMesh?o.count:1,triangles=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      meshRows.push({name:o.name,count,visibleCount,triangles,submittedTriangles:count*triangles,drawCalls:count?1:0,castShadow:o.castShadow,material:o.material.type});return;
    }
    const materials=Array.isArray(o.material)?o.material:[o.material];
    if(!materials.some(mat=>isSignal(mat.color)||isSignal(mat.emissive)))return;
    if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
    const sphere=o.geometry.boundingSphere;
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
      world.copy(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(i,m);world.multiply(m);}
      world.decompose(v,new T.Quaternion(),scale);
      const radius=sphere.radius*Math.max(Math.abs(scale.x),Math.abs(scale.y),Math.abs(scale.z));
      if(radius>=.4)continue;
      const point=sphere.center.clone().applyMatrix4(world),near=junctions.find(j=>Math.hypot(j.x-point.x,j.z-point.z)<60);
      if(!near)continue;
      const row={name:o.name||'(unnamed)',instance:o.isInstancedMesh?i:null,radius,position:point.toArray(),junction:[near.x,near.z],colors:materials.map(mat=>mat.color?.getHexString())};
      if(vehicle.test(o.name))exclusions.push(row);else findings.push(row);
    }
  });
  return {tier:hp.tier,gpu:hp.gpu,signalJunctions:junctions.length,poles:hp.world.roadNet.signals.length,meshRows,findings,
    vehicleExclusionRule:vehicle.source,vehicleExclusions:exclusions,
    poleDrawCalls:meshRows.filter(r=>r.name!=='traffic_signal_lamps').reduce((n,r)=>n+r.drawCalls,0),
    totalDrawCalls:meshRows.reduce((n,r)=>n+r.drawCalls,0),
    poleTriangles:meshRows.filter(r=>r.name!=='traffic_signal_lamps').reduce((n,r)=>n+r.submittedTriangles,0)};
}

export function compareSceneAudits(base,final){
  if(!base.length||!final.length)throw Error('base and final native captures are required');
  const baseline={calls:Math.max(...base.map(r=>r.totalDrawCalls)),triangles:Math.max(...base.map(r=>r.poleTriangles)),findings:base.reduce((n,r)=>n+r.findings.length,0)};
  const rows=final.map(r=>({tier:r.tier,gpu:r.gpu,time:r.time,findings:r.findings.length,calls:r.totalDrawCalls,triangles:r.poleTriangles,
    triangleRatio:r.poleTriangles/baseline.triangles,callPass:r.totalDrawCalls<=baseline.calls+1,trianglePass:r.poleTriangles<=1.6*baseline.triangles,
    native:/Apple/.test(r.gpu)&&/Metal/.test(r.gpu)&&!/SwiftShader|D3D11|llvmpipe|software/i.test(r.gpu),vehicleExclusions:r.vehicleExclusions}));
  return {observation:'original scene meshes before freezeStatic; matched palette and radius <0.4m within 60m of a signal junction',baseline,rows,
    pass:rows.every(r=>!r.findings&&r.callPass&&r.trianglePass&&r.native)};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const out=path.resolve(process.argv[2]||process.env.OUT||'jobs-out/TRSIG');
  const report=compareSceneAudits(JSON.parse(fs.readFileSync(path.join(out,'base-scene_audit.json'))),JSON.parse(fs.readFileSync(path.join(out,'final-scene_audit.json'))));
  fs.writeFileSync(path.join(out,'scene_audit.json'),JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(path.join(out,'draw_calls.json'),JSON.stringify({baseline:report.baseline,final:report.rows},null,2)+'\n');
  console.log(`TRSIG_SCENE ${report.pass?'PASS':'FAIL'} baseFindings=${report.baseline.findings} finalFindings=${report.rows.reduce((n,r)=>n+r.findings,0)}`);
  if(!report.pass)process.exitCode=1;
}
