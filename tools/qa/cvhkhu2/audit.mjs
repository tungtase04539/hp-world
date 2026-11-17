// Independent installed-scene ledger. BASE is an exported checkout; neither
// legacy removal nor retained vegetation is credited to the module triangle cap.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const args=process.argv.slice(2),opt=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const out=path.resolve(opt('out','budgets.json')),E=path.dirname(out),baseSHA=opt('base');
const digest=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');

async function probe(){
 const {fullWorld,ROOT:chosen,production}=await import('./fixture.mjs');
 const {T,scene,world}=await fullWorld();scene.updateMatrixWorld(true);
 const registry=await production('js/lm/registry.js'),site=fs.existsSync(path.join(chosen,'js/lm/cvhkhu.js'))?(await production('js/lm/cvhkhu.js')).CVHKHU_SITE:null;
 const {LM_POLY}=await production('js/landmark_polys.js');
 // The identical final parcel is supplied to BASE as data, never final code.
 const parcels=JSON.parse(process.env.CVHKHU2_PARCELS||JSON.stringify([site,LM_POLY.viettiep].filter(Boolean)));
 const inside=(x,z,P)=>{let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
 const owned=(x,z)=>parcels.some(P=>inside(x,z,P));
 const moduleCounts={},textures=new Set(),textureRows=[],neighbours=[],roads=[],shelters=[];
 let allTris=0,allCalls=0,vegetationTris=0,vegetationCalls=0;
 const box=new T.Box3();
 const geoHash=g=>{const h=createHash('sha256');for(const [key,a]of Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b)))h.update(key).update(new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength));if(g.index)h.update(new Uint8Array(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength));return h.digest('hex');};
 scene.traverse(m=>{
  if(!m.isMesh||!m.geometry?.attributes.position)return;
  const g=m.geometry,n=(g.index?.count??g.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);allTris+=n;allCalls++;
  if(/^trees_/.test(m.name)){vegetationTris+=n;vegetationCalls++;}
  const hit=/^lmp_(viettiep|cvhkhu)_/.exec(m.name);
  if(hit){const row=moduleCounts[hit[1]]||(moduleCounts[hit[1]]={tris:0,calls:0,instances:0,meshes:[]});row.tris+=n;row.calls++;row.instances+=m.isInstancedMesh?m.count:0;row.meshes.push({name:m.name,tris:n,castShadow:m.castShadow,bands:m.userData.farHide||null});}
  for(const mat of Array.isArray(m.material)?m.material:[m.material])if(mat)for(const key of ['map','emissiveMap','normalMap','roughnessMap','alphaMap','aoMap']){
   const tex=mat[key],im=tex?.image;if(tex&&!textures.has(tex)&&im?.width&&im?.height){textures.add(tex);textureRows.push({name:tex.name||mat.name||m.name,kind:key,w:im.width,h:im.height,mips:tex.generateMipmaps,bytes:Math.ceil(im.width*im.height*4*(tex.generateMipmaps?4/3:1)),own:!!hit});}
  }
  if(/^(?:roads|sidewalk)/.test(m.name))roads.push({name:m.name,hash:geoHash(g),matrix:m.matrixWorld.elements});
  // Complete meshes wholly outside the public parcels, within the precinct's
  // surrounding streets. Mixed/global batches are separately disclosed.
  if(!m.isInstancedMesh){g.computeBoundingBox();box.copy(g.boundingBox).applyMatrix4(m.matrixWorld);
   const region=box.max.x>=840&&box.min.x<=1140&&box.max.z>=700&&box.min.z<=1150;
   const points=[[box.min.x,box.min.z],[box.max.x,box.min.z],[box.max.x,box.max.z],[box.min.x,box.max.z],[(box.min.x+box.max.x)/2,(box.min.z+box.max.z)/2]];
   if(region&&!hit&&!points.some(([x,z])=>owned(x,z)))neighbours.push({name:m.name,hash:geoHash(g),matrix:m.matrixWorld.elements});
   if(region&&(/shelter|busstop|nhacho/i.test(m.name)||box.min.x>945&&box.max.x<969&&box.min.z>1044&&box.max.z<1072))shelters.push({name:m.name,min:box.min.toArray(),max:box.max.toArray(),tris:n});
  }
 });
 const recs=world.trees?.recs||[],trees=recs.map(r=>({x:r.x,z:r.z,sp:r.sp,kit:r.kit,sx:r.sxz,sy:r.sy,wash:r.wash,pit:r.pit}));
 // A Node world has not run the existing tree LOD updater: its live instance
 // counts can be zero. Charge every retained tree once at its near-kit bound,
 // and independently charge module-queued trees omitted by lm_check.
 const kits=world.trees?.kits||[],treeStats=world.trees?.stats?.();
 const installedTreeTris=recs.reduce((n,r)=>n+(kits[r.kit]?.tris||0),0);
 const queuedTrees=Object.entries(world.lmProc?.planned||{}).flatMap(([module,p])=>(p.plants||[]).map(([kind,x,z])=>{
  const matches=recs.filter(r=>Math.hypot(r.x-x,r.z-z)<1e-5),tris=matches.length===1?kits[matches[0].kit]?.tris:null;
  return {module,kind,x,z,matches:matches.length,tris};
 }));
 const queuedTreeTris=queuedTrees.reduce((n,r)=>n+(r.tris||0),0);
 const outsideTrees=trees.filter(r=>!owned(r.x,r.z));
 const paths=[];
 for(const [name,lines]of [['viettiep',[[[9,14],[9,1.4]]]],['cvhkhu',[[[-25,38],[-25,26]],[[5,38],[5,26]],[[0,12],[0,-1],{ox:962,oz:773,th:Math.atan2(20,21)}],[[0,36],[0,23.2],{ox:947,oz:803,th:Math.atan2(20,21)}],[[0,18],[0,.25],{ox:893,oz:1059,th:Math.atan2(.925,-.38)}]]]]){
  const plan=world.lmProc?.planned?.[name];if(!plan)continue;
  const frame=name==='cvhkhu'?plan.info.towerFrame:plan.frame;
  for(const [start,end,override]of lines){const f=override||frame,count=Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1])/.25),blocked=[];
   for(let i=0;i<=count;i++)for(const offset of [-.75,0,.75]){const x=start[0]+(end[0]-start[0])*i/count+offset,z=start[1]+(end[1]-start[1])*i/count;
    const wx=f.ox+x*Math.cos(f.th)+z*Math.sin(f.th),wz=f.oz-x*Math.sin(f.th)+z*Math.cos(f.th),p={x:wx,z:wz};world.resolveCollisions(p,.35);
    if(Math.hypot(p.x-wx,p.z-wz)>.02)blocked.push({x:wx,z:wz,push:Math.hypot(p.x-wx,p.z-wz)});
   }paths.push({name,start,end,samples:(count+1)*3,blocked});
  }
 }
 const exclusions=Object.fromEntries(['viettiep','cvhkhu'].map(n=>[n,world.lmProc?.planned?.[n]?.info?.plantExclusions||[]]));
 const ledger={root:chosen,tier:+process.env.HP_TIER,caps:registry.LM_TOTAL_BUDGETS,modules:moduleCounts,
  wholeScene:{tris:allTris,calls:allCalls,phase:'before runtime LOD; native route measurements include active instances'},
  vegetation:{trees:trees.length,tris:installedTreeTris,calls:vegetationCalls,accounting:'one near-kit bound per installed tree; no duplicate far charge',visibleAtBuildTris:vegetationTris,pits:treeStats?.pits},
  queuedModulePlants:{rows:queuedTrees,tris:queuedTreeTris,ok:queuedTrees.every(r=>r.matches===1&&Number.isFinite(r.tris)&&r.tris>0)},trees,outsideTrees,paths,exclusions,
  updaters:world.updaters.length,roads:roads.sort((a,b)=>a.name.localeCompare(b.name)),neighbours:neighbours.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),shelters,
  textures:{bytes:textureRows.reduce((n,t)=>n+t.bytes,0),count:textureRows.length,rows:textureRows},
  square:world.lmProc?.built?.cvhkhu?.square,legacyRadius30:world.colliders.filter(c=>c.r===30&&Math.abs(c.x-947)<.1&&Math.abs(c.z-803)<.1)};
 console.log('CVHKHU2_INSTALLED '+JSON.stringify(ledger));
}

if(args.includes('--probe'))await probe();
else{
 fs.mkdirSync(E,{recursive:true});
 const baseRoot=path.join(E,'base');if(!fs.existsSync(path.join(baseRoot,'js/world.js')))throw Error('export pinned BASE to '+baseRoot+' first');
 const report={base:baseSHA,finalRoot:ROOT,tiers:[],limitations:['Neighbour hash compares wholly external meshes; mixed global batches require visual review.','Installed scene totals include vegetation and repeated geometry; they do not change LM caps.']};
 const siteSource=fs.readFileSync(path.join(ROOT,'js/lm/cvhkhu_site.js'),'utf8'),polySource=fs.readFileSync(path.join(ROOT,'js/landmark_polys.js'),'utf8');
 const site=Function('return '+siteSource.match(/CVHKHU_SITE = Object.freeze\((\[[\s\S]*?\])\);/)[1])();
 const palace=JSON.parse(polySource.match(/"viettiep":(\[\[[\s\S]*?\]\])/)[1]);
 let ok=true;
 for(const tier of [1,3]){
  const row={tier};
  for(const [label,root]of [['BASE',baseRoot],['final',ROOT]]){
   const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs',fileURLToPath(import.meta.url),'--probe'],{cwd:ROOT,env:{...process.env,HP_TIER:String(tier),CVHKHU2_ROOT:root,CVHKHU2_PARCELS:JSON.stringify([site,palace])},encoding:'utf8',timeout:85000,maxBuffer:64<<20});
   fs.writeFileSync(path.join(E,`installed-${label}-T${tier}.log`),r.stdout+'\n'+r.stderr);
   if(r.status!==0)throw Error(`${label} T${tier} installed probe exit=${r.status}: ${r.stderr.slice(-1500)}`);
   const line=r.stdout.split('\n').find(x=>x.startsWith('CVHKHU2_INSTALLED '));if(!line)throw Error('missing installed marker');
   row[label]=JSON.parse(line.slice(18));fs.writeFileSync(path.join(E,`installed-${label}-T${tier}.json`),JSON.stringify(row[label],null,2)+'\n');
  }
  const b=row.BASE,f=row.final,own=Object.values(f.modules).reduce((a,m)=>({tris:a.tris+m.tris,calls:a.calls+m.calls}),{tris:0,calls:0});
  const baseOwn=Object.values(b.modules).reduce((n,m)=>n+m.tris,0);
  const baseAudit=JSON.parse(fs.readFileSync(path.join(E,'base-lm-all.json'))),finalAudit=JSON.parse(fs.readFileSync(path.join(E,'lm-all.json')));
  const baseModule=baseAudit.tiers.find(t=>t.tier===tier).total,finalModule=finalAudit.tiers.find(t=>t.tier===tier).total,cap=tier===1?142000:340000;
  const removedTrees=b.trees.filter(a=>!f.trees.some(q=>Math.abs(q.x-a.x)<1e-6&&Math.abs(q.z-a.z)<1e-6));
  const addedTrees=f.trees.filter(a=>!b.trees.some(q=>Math.abs(q.x-a.x)<1e-6&&Math.abs(q.z-a.z)<1e-6));
  const baseCharged=baseModule+b.queuedModulePlants.tris,finalCharged=finalModule+f.queuedModulePlants.tris;
  row.ledger={BASE:baseModule,final:finalModule,BASEWithQueuedPlants:baseCharged,finalWithQueuedPlants:finalCharged,
   queuedPlantsBASE:b.queuedModulePlants.tris,queuedPlantsFinal:f.queuedModulePlants.tris,remainingWithQueuedPlants:cap-finalCharged,
   removedLegacyCredit:0,baseOwn,added:own.tris-baseOwn,ownTris:own.tris,ownCalls:own.calls,remaining:cap-finalModule,cap,packageCap:tier===1?10000:27000,
   removedTrees,addedTrees,treeDelta:f.vegetation.trees-b.vegetation.trees,cityTrisDelta:f.wholeScene.tris-b.wholeScene.tris,cityCallsDelta:f.wholeScene.calls-b.wholeScene.calls,
   textureMipBytesDelta:f.textures.bytes-b.textures.bytes};
  const externalFinal=new Set(f.neighbours.map(digest));
  row.ledger.externalMeshesAdded=f.neighbours.filter(q=>!b.neighbours.some(p=>digest(p)===digest(q)));
  row.gates={caps:finalModule===baseModule+own.tris-baseOwn&&finalModule<=cap&&own.tris<=Math.min(tier===1?10000:27000,cap-baseModule+baseOwn),
   installedVegetation:b.vegetation.tris>0&&f.vegetation.tris>0&&b.queuedModulePlants.tris===f.queuedModulePlants.tris,
   calls:own.calls<=12,squareOneDraw:f.square?.draws===1,noOldRadius30:f.legacyRadius30.length===0,
   roadsAndSidewalks:digest(b.roads)===digest(f.roads),outsideTrees:digest(b.outsideTrees)===digest(f.outsideTrees),externalMeshes:b.neighbours.every(q=>externalFinal.has(digest(q))),
   actualPaths:f.paths.every(p=>p.blocked.length===0),zeroNewUpdaters:f.updaters===b.updaters,textureDelta:f.textures.bytes-b.textures.bytes<=(tier===1?8:32)*1048576};
  row.informational={vegetationInclusiveAudit:{BASE:baseCharged,final:finalCharged,cap,over:Math.max(0,finalCharged-cap),unmatched:b.queuedModulePlants.rows.filter(r=>!r.tris).length},policy:'CVHKHU2F finding 9: RAW checker/A11/NX142 binding; vegetation audit informational'};
  row.ok=Object.values(row.gates).every(Boolean);ok&&=row.ok;report.tiers.push(row);console.log('CVHKHU2_AUDIT T'+tier+' '+JSON.stringify({ledger:row.ledger,gates:row.gates}));
 }
 report.ok=ok;fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 const parityFile=opt('worker','native-worker-final-gpu.json'),parityPath=path.join(E,parityFile);
 const workerCacheFallback={evidence:parityFile,tiers:[],status:'NOT RUN'};
 if(fs.existsSync(parityPath)){
  const worker=JSON.parse(fs.readFileSync(parityPath));
  for(const tier of worker.runs){const baseline=tier.runs[0];
   const metadata=x=>Object.fromEntries(['built','solids','colliders','plants','terraces'].map(k=>[k,x[k]]));
   const geometry=x=>x.meshes.map(({maps,...rest})=>rest),textures=x=>x.meshes.map(({name,maps})=>({name,maps}));
   const fallback=tier.runs.find(x=>x.mode==='fallback');
   const textureDrift=baseline.meshes.flatMap((mesh,i)=>Object.entries(mesh.maps).flatMap(([key,map])=>{
    const other=fallback?.meshes[i]?.maps[key];return digest(map)===digest(other)?[]:[{mesh:mesh.name,key,cold:map.gpuRowsHash,fallback:other?.gpuRowsHash}];
   }));
   workerCacheFallback.tiers.push({root:tier.root,tier:tier.tier,textureDrift,modes:tier.runs.map(x=>({mode:x.mode,geometry:digest(geometry(x))===digest(geometry(baseline)),metadata:digest(metadata(x))===digest(metadata(baseline)),textureExact:digest(textures(x))===digest(textures(baseline))}))});
  }
  workerCacheFallback.status=worker.closed&&worker.errors.length===0&&workerCacheFallback.tiers.every(t=>t.modes.every(m=>m.geometry&&m.metadata&&m.textureExact))?'PASS':'FAIL';
  workerCacheFallback.geometryMetadataPass=worker.closed&&worker.errors.length===0&&workerCacheFallback.tiers.every(t=>t.modes.every(m=>m.geometry&&m.metadata));
  workerCacheFallback.coldCacheTexturePass=workerCacheFallback.tiers.every(t=>t.modes.filter(m=>m.mode!=='fallback').every(m=>m.textureExact));
  workerCacheFallback.baseDrift=workerCacheFallback.tiers.filter(t=>t.root==='BASE').map(t=>({tier:t.tier,textureDrift:t.textureDrift}));
  workerCacheFallback.identicalSharedTextureDrift=workerCacheFallback.tiers.filter(t=>t.root==='final').map(t=>({tier:t.tier,matches:t.textureDrift.filter(d=>workerCacheFallback.baseDrift.find(b=>b.tier===t.tier)?.textureDrift.some(b=>digest(b.cold)===digest(d.cold)&&digest(b.fallback)===digest(d.fallback)))}));
  workerCacheFallback.note='Exact fallback texture parity remains FAIL. Finding 11 permits the demonstrated BASE drift: the shared stucco cold/fallback hash pair is identical on BASE and final at each tier. Custom sign textures also drift; no claim of byte parity or a repaired shared codec is made.';
 }
 fs.writeFileSync(path.join(E,'dedup.json'),JSON.stringify({base:baseSHA,tiers:report.tiers.map(r=>({tier:r.tier,gates:r.gates,removedTrees:r.ledger.removedTrees,addedTrees:r.ledger.addedTrees,shelters:r.final.shelters,oldRadius30:r.final.legacyRadius30})),workerCacheFallback,mixedBatchLimitation:report.limitations[0]},null,2)+'\n');
 process.exitCode=ok?0:1;
}
