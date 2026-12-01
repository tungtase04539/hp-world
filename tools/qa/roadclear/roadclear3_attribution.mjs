// Enrich the production collision trace with actual published mesh witnesses.
// Deliberately retain unresolved owners: no nearby object is called an exact
// match, and an unmatched collider is never silently labelled invisible.
await import('../../../tests/net/register.mjs');
if(process.env.ROADCLEAR3_BASE==='1')await import('./roadclear3_base_register.mjs');
const fs=await import('node:fs'),{gunzipSync,gzipSync}=await import('node:zlib');
const {fullWorld}=await import('../centralstrip/world_fixture.mjs');
const arg=(k,d)=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:d;
const input=arg('--input'),out=arg('--out');
const data=JSON.parse(gunzipSync(fs.readFileSync(input))),log=console.log;
console.log=console.warn=console.info=()=>{};
// Observe exact index spans while the unchanged fabric producer appends each
// building. Never infer a building's visible owner from a nearby facade.
const {registerHooks}=await import('node:module'),{fileURLToPath}=await import('node:url');
const fabricRanges=new Map(),fabricGeometry=new WeakMap();
globalThis.__roadclear3Fabric={finish(b,ranges){fabricRanges.set(b,ranges.map(r=>({...r,to:r.buffer.ni})));},geometry(buffer,g){fabricGeometry.set(buffer,g);}};
registerHooks({load(url,context,next){
 const result=next(url,context);if(!url.startsWith('file:')||!fileURLToPath(new URL(url)).endsWith('/js/citygen.js'))return result;
 let source=typeof result.source==='string'?result.source:new TextDecoder().decode(result.source);
 const changes=[
  ['    const NT = DT ? nearOf(CX[b], CZ[b]) : null;   // W5-B','    const NT = DT ? nearOf(CX[b], CZ[b]) : null;   // W5-B\n    const _rc3Ranges=[M,DT,NT].filter(Boolean).map(buffer=>({buffer,from:buffer.ni}));'],
  ['    M.skip = false; if (DT) DT.skip = false; if (NT) NT.skip = false;','    globalThis.__roadclear3Fabric.finish(b,_rc3Ranges);\n    M.skip = false; if (DT) DT.skip = false; if (NT) NT.skip = false;'],
  ['    if (_KITS) _kitRuntime.kitsLegacyGeometry?.(this, g);','    if (_KITS) _kitRuntime.kitsLegacyGeometry?.(this, g);\n    globalThis.__roadclear3Fabric.geometry(this,g);'],
 ];
 for(const [before,after]of changes){if(source.split(before).length!==2)throw Error('ambiguous fabric observation');source=source.replace(before,after);}return {...result,source};
}});
const {T,scene,world}=await fullWorld();scene.updateMatrixWorld(true);
const used=new Set(data.blocked.filter(s=>s.mode!=='walk').flatMap(s=>s.hits.map(h=>h.id)));
const cells=new Map(),key=(x,z)=>Math.floor(x*10)+','+Math.floor(z*10),all=[];
const matrix=new T.Matrix4(),v=new T.Vector3();
const add=r=>{all.push(r);const k=key(r.x,r.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(r);};
const names=[],geometryNames=new Map();
scene.traverse(m=>{
 if(!m.isMesh)return;names.push(m.name);geometryNames.set(m.geometry,m.name);
 if(!m.isInstancedMesh||!/^props_/.test(m.name)||/far|mid|glow|pool|people|flags|produce|banners/.test(m.name))return;
 for(let i=0;i<m.count;i++){
  m.getMatrixAt(i,matrix);matrix.premultiply(m.matrixWorld);v.set(0,0,0).applyMatrix4(matrix);
  add({mesh:m.name,instance:i,variant:Math.round(m.geometry.attributes.iVar?.getX(i)||0),x:v.x,z:v.z});
 }
});
const at=(x,z)=>{
 const found=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const r of cells.get(key(x+i*.1,z+j*.1))||[])
  if(Math.hypot(r.x-x,r.z-z)<.003)found.push(r);
 return [...new Set(found)];
};
const circles=new Map(data.objects.filter(r=>r.type==='circle').map(r=>[+r.id.slice(7),r]));
const byProducer={},unresolved=[],rows=[];
for(const r of data.objects){
 if(!used.has(r.id))continue;
 const source=r.source?.split('\n')[1]?.trim()||r.type,previous=r.visible;
 if(previous?.kind==='tree'){
  const record=world.trees.recs[previous.record];
  if(record&&Math.hypot(record.x-r.x,record.z-r.z)<.03){
   r.visible={status:'exact-tree-record',record:previous.record,kit:record.kit,meshes:names.filter(n=>/^trees_/.test(n)&&+(n.match(/\d+$/)?.[0])===record.kit)};
  }
 }else if(r.type==='circle'){
  r.visible={status:'unresolved',previous}; // Axis proximity from the first pass is not an exact owner.
  const own=at(r.x,r.z);
  if(own.length)r.visible={status:'exact-instance-origin',meshes:own};
  else if(/props\.js/.test(source)&&Math.abs(r.r-.85)<1e-6){
   // Parked cars emit a symmetric pair. Their exact midpoint identifies the
   // published vehicle even though heading jitter makes nearest-axis tests ambiguous.
   const id=+r.id.slice(7),matches=[];
   for(const partner of [circles.get(id-1),circles.get(id+1)]){
    if(!partner||partner.r!==r.r||partner.source!==r.source)continue;
    const centre=[(r.x+partner.x)/2,(r.z+partner.z)/2],distance=Math.hypot(partner.x-r.x,partner.z-r.z);
    if(distance<1.7||distance>4.2)continue;
    for(const mesh of at(...centre).filter(m=>/^props_car|^props_cars_covered/.test(m.mesh)))matches.push({...mesh,partner:partner.id});
   }
   if(matches.length)r.visible={status:'exact-symmetric-collider-pair',meshes:matches};
  }
 }else if(r.type==='building-footprint'){
  const D=world.rbData,b=r.building,start=D?.vStart?.[b],count=D?.vStart?.[b+1]-start;
  const spans=(fabricRanges.get(b)||[]).filter(s=>s.to>s.from&&geometryNames.has(fabricGeometry.get(s.buffer))).map(s=>({mesh:geometryNames.get(fabricGeometry.get(s.buffer)),indexFrom:s.from,indexTo:s.to}));
  r.visible={status:spans.length?'exact-building-index-spans':'unresolved-building-primitive',building:b,spans,...(start!==undefined&&count>0?{ring:Array.from({length:count},(_,i)=>[D.x[start+i],D.z[start+i]])}:{})};
 }
 const resolved=['exact-tree-record','exact-instance-origin','exact-symmetric-collider-pair','exact-building-index-spans'].includes(r.visible?.status)&&r.visible.meshes?.length!==0;
 const stat=byProducer[source]||={objects:0,resolved:0,unresolved:0};stat.objects++;stat[resolved?'resolved':'unresolved']++;
 if(!resolved)unresolved.push({id:r.id,type:r.type,source,previous:r.visible});
 rows.push({id:r.id,source,visible:r.visible});
}
const report={tier:data.tier,vehicleObjects:used.size,unresolved:unresolved.length,byProducer,scope:data.scope,
 limitations:['Unresolved supports/building edges still need exact primitive ownership; not proof of invisibility.','No collider or runtime placement is changed by this tool.']};
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/attributed.json.gz',gzipSync(JSON.stringify(data)));
fs.writeFileSync(out+'/summary.json',JSON.stringify(report,null,2));fs.writeFileSync(out+'/unresolved.json',JSON.stringify(unresolved,null,2));
fs.writeFileSync(out+'/mesh-owners.json',JSON.stringify(rows));
fs.writeFileSync(out+'/all-colliders.json.gz',gzipSync(JSON.stringify(world.colliders)));
const csv=v=>'"'+String(v??'').replaceAll('"','""')+'"',owners=new Map(rows.map(r=>[r.id,r]));
const lines=['tier,mode,road,edge,direction,legalDirection,laneOffset,x,z,drift,colliderId,producer,visibleOwner'];
for(const step of data.blocked.filter(s=>s.mode!=='walk')){for(const hit of step.hits){const owner=owners.get(hit.id);lines.push([data.tier,step.mode,step.ri,step.edge,step.direction,step.legalDirection,step.offset,step.x,step.z,step.drift,hit.id,owner?.source,JSON.stringify(owner?.visible)].map(csv).join(','));}if(step.guard)lines.push([data.tier,step.mode,step.ri,step.edge,step.direction,step.legalDirection,step.offset,step.x,step.z,step.drift,'guard:'+step.guard.type,'production movement guard',JSON.stringify(step.guard)].map(csv).join(','));}
fs.writeFileSync(out+'/vehicle-hits.csv',lines.join('\n')+'\n');log(JSON.stringify(report));process.exit(0);
