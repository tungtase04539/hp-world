import fs from 'node:fs/promises';
import path from 'node:path';
import {readGlb} from '../../lib/glb_io.mjs';
import {bodyData,freezeWinterEdges,measureFrozenWinter} from '../nqocq3/geometry.mjs';
import {faceWitness,protectedSurfaceWitness} from '../nqocq2/build.mjs';
import {jsonBytes,sha256,save,need} from './common.mjs';

export async function freezeGeometry(out,inputs){
  const winter=[],donors=[];
  for(const row of inputs.files.filter(r=>/^P[78]$/.test(r.id))){
    const glb=readGlb(await fs.readFile(path.join(out,'preimages',row.path))),frozen=freezeWinterEdges(glb,{assetSha256:row.sha256});
    const file='winter-identities/'+row.id+'_'+row.tier+'.json';await save(path.join(out,file),frozen);
    const repeats=[];for(let i=0;i<3;i++)repeats.push(await measureFrozenWinter(glb,frozen));
    need(repeats.every(r=>jsonBytes(r).equals(jsonBytes(repeats[0]))),'geometry BASE repeat noise');
    winter.push({path:row.path,id:row.id,tier:row.tier,file,identitiesSha256:frozen.identitiesSha256,edges:frozen.edges.length,repeats,repeatNoise:0});
    console.log('NQOCQ4_BASE_EDGE '+row.id+' '+row.tier+' p99='+repeats[0].p99+' maximum='+repeats[0].maximum+' coverage='+repeats[0].coverage);
  }
  for(const row of inputs.files.filter(r=>r.tier==='full')){
    const full=readGlb(await fs.readFile(path.join(out,'preimages',row.path))),liteRow=inputs.files.find(r=>r.id===row.id&&r.tier==='lite'),lite=readGlb(await fs.readFile(path.join(out,'preimages',liteRow.path)));
    const data=bodyData(full),file='donors/'+row.id+'_full.json';await save(path.join(out,file),data);
    donors.push({id:row.id,sourcePath:row.path,sourceSha256:row.sha256,litePath:liteRow.path,liteSha256:liteRow.sha256,file,sha256:sha256(jsonBytes(data)),midface:await faceWitness(full,lite),fingerNeck:protectedSurfaceWitness(full,lite)});
  }
  const result={schema:'hp.nqocq4-base-geometry/1',winter,donors,candidateCreated:false,exhaustiveClothIdentityFreeze:false,selection:'R1 legacy winter identities frozen before repair; diagnostic anchors only, not an exhaustive cloth census; donors are paired verified full preimages'};
  await save(path.join(out,'baseline_geometry.json'),result);return result;
}
