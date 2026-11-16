// One-time pinned-base self-checks. Permanent tests never depend on Git history.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {decodeLanduse,stadiumPass,encodeLanduse} from '../../landuse_stadium.mjs';
import {inStadiumSite,sdTrack,toField,FIELD} from '../../../js/shared/lachtray_track.js';
import {LU,LU_VETO,LU_WALL,WALL,WallSet,makeEvidence} from '../../parcels_ev.mjs';
import {ROADS_DT} from '../../../js/mapdata.js';
import {PANO_CAM} from '../../../js/panoclear.js';
import {PANO_SIDES} from '../../../js/panosides.js';
import {facadeLine} from '../../../js/xsection.js';
import {Grid,segDist,hash32,polyEdgeDist} from '../../bgeom.mjs';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url)),E=process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/LTOVAL1',BASE='ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b';
const sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const baseSource=execFileSync('git',['show',BASE+':js/landuse_data.js'],{cwd:ROOT,encoding:'utf8',timeout:60000,maxBuffer:2<<20});
const current=fs.readFileSync(path.join(ROOT,'js/landuse_data.js'),'utf8'),before=decodeLanduse(baseSource),after=decodeLanduse(current),m=after.meta;
let changed=0,outsideChanged=0,trackBefore=0,trackAfter=0,site=0,otherChanged=0;
for(let j=0;j<m.n;j++)for(let i=0;i<m.n;i++){
 const k=j*m.n+i,x=m.x0+(i+.5)*m.res,z=m.z0+(j+.5)*m.res,a=before.cls[k],b=after.cls[k];
 if(a===b)continue;changed++;if(!inStadiumSite(x,z))outsideChanged++;if(![10,12].includes(a))otherChanged++;
}
for(let j=1280;j<1400;j++)for(let i=1300;i<1450;i++){const k=j*m.n+i,x=m.x0+(i+.5)*m.res,z=m.z0+(j+.5)*m.res;if(!inStadiumSite(x,z))continue;site++;trackBefore+=before.cls[k]===12;trackAfter+=after.cls[k]===12;}
assert.equal(outsideChanged,0);assert.equal(otherChanged,0);assert.equal(trackBefore,820);assert.equal(trackAfter,0);
const pass1=stadiumPass(after.cls,m),source1=encodeLanduse(pass1.cls,{...m,stats:{...m.stats,stadiumPass:pass1.stats}},current),pass2=stadiumPass(pass1.cls,m),source2=encodeLanduse(pass2.cls,{...m,stats:{...m.stats,stadiumPass:pass2.stats}},source1);assert.equal(source1,current);assert.equal(source2,current);
const raster={changed,outsideChanged,otherChanged,site,trackBefore,trackAfter,idempotentSha256:sha(current),pass:outsideChanged===0&&otherChanged===0};
// Execute the unmodified production parcelVeto function, without running the
// generator or writing building data. Replay committed pano evidence directly
// from Git, then cover every relevant evidence outcome at the same boundary.
// Equality across both runs proves the frontage cannot gain/lose walls.
const source=fs.readFileSync(path.join(ROOT,'tools/process_buildings.mjs'),'utf8'),a=source.indexOf('function parcelVeto('),b=source.indexOf('\n}\n',a)+2,body=source.slice(a,b);
const camGrid=new Grid(8);PANO_CAM.forEach(([x,z],i)=>camGrid.insert(i,[x,z,x,z]));
const {STADIUM_SITE}=await import('../../../js/shared/lachtray_track.js');
const frames=[];
for(const [ri,road]of ROADS_DT.entries())for(let j=0;j+1<road.pts.length;j++){
 const a=road.pts[j],b=road.pts[j+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(segDist(FIELD.x,FIELD.z,...a,...b)>200)continue;
 const ux=dx/L,uz=dz/L;
 for(const side of [-1,1])for(let u=0;u+4<=L;u+=4){const F={world:(v,d)=>[a[0]+ux*v-uz*side*(facadeLine(road)+d),a[1]+uz*v+ux*side*(facadeLine(road)+d)]},p=F.world(u+2,6);
  if(polyEdgeDist(STADIUM_SITE,...p)>35&&!inStadiumSite(...p))continue;
  frames.push({ri,sg:side,ux,uz,u,F});
 }
}
const cases=[{kind:''},{kind:'shop'},{kind:'home'},{kind:'market'},{kind:'vacant',wall:2,col:8},{kind:'compound',walled:true,wall:1,col:0},{kind:'compound',walled:false,wall:-1,col:0}];
const audit=JSON.parse(execFileSync('git',['show',BASE+':audit/audit_enriched.json'],{cwd:ROOT,timeout:60000,maxBuffer:4<<20,encoding:'utf8'})),actualEvidence=makeEvidence(audit,PANO_SIDES);
function dry(cls,actual=false){const PWALLS=new WallSet(),stats={},decisions=[],at=(x,z)=>{const i=Math.floor((x-m.x0)/m.res),j=Math.floor((z-m.z0)/m.res);return cls[j*m.n+i]||0;};
 for(let n=0;n<(actual?1:cases.length);n++)for(const seenOpen of actual?[false]:[false,true])for(const hasEv of actual?[true]:[false,true])for(const villa of actual?[false]:[false,true]){
  const PEV=actual?actualEvidence:{kindAt:()=>({...cases[n]}),seenOpenFront:()=>seenOpen,vacantWallNear:()=>[2,8]};
  const fn=vm.runInNewContext('('+body+')',{LU,LU_VETO,LU_WALL,WALL,luAt:at,PEV,PWALLS,camGrid,PANO_CAM,segDist,hash32,Math,DBGPV:null,
   stat:k=>{stats[k]=(stats[k]||0)+1;},zoneAt:()=>villa?'villa':null,nameAt:()=>null,civicFront:()=>false,
   frameRect:(F,a,b,c,d)=>[F.world(a,c),F.world(b,c),F.world(b,d),F.world(a,d)]});
  for(const f of frames)decisions.push(fn({...f,ri:String(f.ri)+'|'+n+'|'+seenOpen+'|'+hasEv+'|'+villa},f.sg,0,4,f.F,f.u,()=>hasEv));
 }
 const built=PWALLS.build();return {decisions,segments:PWALLS.segs,yards:PWALLS.yards,...built,stats};
}
const pb=dry(before.cls),pa=dry(after.cls);assert.deepEqual(pa,pb);
const actualBefore=dry(before.cls,true),actualAfter=dry(after.cls,true);assert.deepEqual(actualBefore,actualAfter);
const parcel={method:'unmodified process_buildings parcelVeto + real WallSet.build; actual street frames/cameras and committed pano evidence via Git; supplement with exhaustive evidence boundary outcomes; no regeneration',frontageSegments:frames.length,evidenceCases:cases.length*8,decisions:pa.decisions.length,before:{segments:pb.segments.length,runs:pb.runs.length,gates:pb.gates.length,sha256:sha(pb)},after:{segments:pa.segments.length,runs:pa.runs.length,gates:pa.gates.length,sha256:sha(pa)},actualPanoEvidence:{auditRows:audit.length,before:{segments:actualBefore.segments.length,runs:actualBefore.runs.length,gates:actualBefore.gates.length,sha256:sha(actualBefore)},after:{segments:actualAfter.segments.length,runs:actualAfter.runs.length,gates:actualAfter.gates.length,sha256:sha(actualAfter)},evidenceBoundary:"hasEv=true, zoneAt=null and civicFront=false; exhaustive matrix covers alternative landuse-dependent outcomes"},wallDelta:0,gateDelta:0,pass:true};
const protectedFiles=['js/lm/registry.js','js/shared/stand_zones.js','js/lm/svd_lachtray.js','js/lm/lachtray_materials.js','js/assets.js'];
const protectedHashes={};for(const f of protectedFiles){const old=execFileSync('git',['show',BASE+':'+f],{cwd:ROOT,timeout:60000,maxBuffer:4<<20}),now=fs.readFileSync(path.join(ROOT,f));assert.ok(old.equals(now),f);protectedHashes[f]=createHash('sha256').update(now).digest('hex');}
const result={base:BASE,raster,parcelVeto:parcel,protectedHashes};fs.writeFileSync(path.join(E,'job-self-checks.json'),JSON.stringify(result,null,2)+'\n');console.log('LTOVAL1_JOB_CHECKS '+JSON.stringify(result));
