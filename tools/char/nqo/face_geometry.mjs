import { anatomyRegions, accessorData, simplifyVariant, geometryFailures, protectJunctions, rigIdentity } from '../../npc4_lite_geom.mjs';
export async function protectFaceGeometry(full,lite){
  const regions=await anatomyRegions(full),p=full.json.meshes[0].primitives[0],pos=await accessorData(full,p.attributes.POSITION),indices=await accessorData(full,p.indices);
  let minY=Infinity,maxY=-Infinity;
  for(const t of regions.face)for(let k=0;k<3;k++){const y=pos[indices[t*3+k]*3+1];minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  const protect=new Set();
  // Preserve the nose/cheek/jaw charts explicitly. The simplifier locks all
  // remaining UV borders (-slb), retaining source position/UV corner pairs.
  // Keeping the entire 11k-triangle head would exhaust the 14.9k tier budget.
  for(const t of regions.face)for(let k=0;k<3;k++){
    const i=indices[t*3+k],y=pos[i*3+1];
    if(y>minY+.40*(maxY-minY)&&y<minY+.70*(maxY-minY)&&pos[i*3+2]>0){protect.add(t);break;}
  }
  if(!protect.size)throw Error('NQOCFU no source midface UV charts');
  const attempts=[];let lower=.05,upper=.8,ratio=.44;
  for(let attempt=0;attempt<12;attempt++){
    const result=await simplifyVariant(full,lite,{protect,error:.02,ratio,permissive:true}),triangles=result.topology.triangles;
    const failures=geometryFailures(result.fullTopology,{triangles:14500},result.topology,1,1).filter(f=>f!=='triangle budget');
    attempts.push({ratio,triangles,failures});
    if(failures.length){if(!protectJunctions(result,indices,protect))throw Error('NQOCFU face protection creates topology faults '+failures.join(','));continue;}
    if(triangles>14900){upper=ratio;ratio=(lower+upper)/2;continue;}
    if(triangles<12000){lower=ratio;ratio=(lower+upper)/2;continue;}
    await rigIdentity(full,result.output);
    const facts=t=>Object.fromEntries(['triangles','openEdges','nonManifoldEdges','degenerateTriangles'].map(k=>[k,t[k]]));
    return{glb:result.output,report:{method:'source midface triangles retained; all UV borders locked; source position/UV pairs retained',faceTriangles:regions.face.size,protectedMidfaceTriangles:protect.size,totalProtectedTriangles:result.protectedTriangles,sourceFaceHeightBandM:[minY,maxY],midfaceFractions:[.40,.70],garmentError:.02,attempts,triangles,topology:{source:facts(result.fullTopology),output:facts(result.topology)}}};
  }
  throw Error('NQOCFU protected face exceeds strict lite budget '+JSON.stringify(attempts));
}
