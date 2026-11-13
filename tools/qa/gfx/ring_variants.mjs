// RS1 evidence harness only. Nothing in the runtime imports this module.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {decodeCityxDocument} from '../../gfx/cityx_schema.mjs';

const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const INPUT_SHA='a68590c62f155776afbe6b84c62df0d72e717fc6a4d57511c4008d3d39b5fe0e';
const hash=v=>createHash('sha256').update(v).digest('hex');
const sort=(a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en');
const unique=values=>[...new Map(values.map(v=>[JSON.stringify(v),v])).values()].sort(sort);
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const write=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');};
const NAMES={positions:'position',normals:'normal',uvs:'uv',colors:'color'};
const SOURCES={card:'js/gfx/kits/runtime.js:309',lod2:'js/gfx/kits/runtime.js:309',
 'library.opaque':'js/gfx/materials/library.js:199','library.cut':'js/gfx/materials/library.js:199',
 'library.decal':'js/gfx/materials/library.js:199',emit:'js/gfx/kits/runtime.js:602',
 legacy:'js/cityx.js:48',depth:'js/gfx/materials/facade_card.js:431',ground:'phaseD/jobs/XB8b2.md:item 4 (contract; absent on base)'};
const FAMILIES=['card','lod2','library.opaque','library.cut','library.decal','emit',
 'legacy.buildings','legacy.mall','legacy.ground','legacy.roads','legacy.roadsBand','legacy.sidewalk',
 'legacy.sidewalkBand','legacy.props','legacy.leaves','legacy.lamps','legacy.signs','legacy.pools','cityx-ground-gfx2'];
const AXES={profiles:['T2','T3'],objects:['Mesh','BatchedMesh','InstancedMesh'],layouts:['current packed','RS3 pack'],
 shadows:['cast+receive','receive'],environments:['day-clear','day-rain','night-clear','night-rain'],fades:['settled','mid'],
 lods:['LITE.lod1','FULL.lod1','LITE.lod2'],families:[...FAMILIES,...FAMILIES.map(f=>'depth.'+f)]};

function attributes(chunk,kind=chunk.kind,layout='current packed'){
 const attrs=new Map();
 for(const [name,b]of Object.entries(chunk))if(b?.type&&Number.isInteger(b.size)&&name!=='gfxMat'){
  const key=NAMES[name]??name;
  attrs.set(key,{name:key,itemSize:b.size,type:b.type,normalized:name==='colors'||name==='normals'&&b.type==='Int8Array'});
 }
 if(['emit','card','lod2'].includes(kind)){
  attrs.set('kitIdentity',{name:'kitIdentity',itemSize:4,type:'Float32Array',normalized:false});
  for(const key of ['kitBld','kitWin','kitWinFB','gfxLayer','gfxAux'])attrs.delete(key);
  if(kind==='card'){
   attrs.set('kitCard',{name:'kitCard',itemSize:4,type:'Float32Array',normalized:false});
   for(const key of ['cardLayer','cardUV','cardRect','kitFX'])attrs.delete(key);
  }else{for(const key of ['cardLayer','cardUV','cardRect',kind==='emit'?'cardMetric':'kitFX'])attrs.delete(key);}
 }else{
  // LOD1 roofs use chunkGeometry + library.prepare directly (runtime:309).
  // The core warm box drops dead attributes, while real chunks retain them.
  for(const [name,itemSize]of [['gfxLayer',1],['gfxTint',3],['gfxAux',4]])if(!attrs.has(name))attrs.set(name,{name,itemSize,type:'Float32Array',normalized:false});
 }
 if(layout==='RS3 pack')for(const [name,itemSize,type,normalized]of [['position',3,'Int16Array',true],['normal',4,'Int8Array',true],['color',4,'Uint8Array',true],['index',1,'Uint16Array',false]])attrs.set(name,{name,itemSize,type,normalized});
 return [...attrs.values()].sort((a,b)=>a.name.localeCompare(b.name,'en'));
}
function rawAttributes(chunk){return Object.entries(chunk).filter(([,b])=>b?.type&&b.size).map(([name,b])=>({name:NAMES[name]??name,itemSize:b.size,type:b.type,normalized:name==='colors'||name==='normals'&&b.type==='Int8Array'})).sort((a,b)=>a.name.localeCompare(b.name,'en'));}
function chunksOf(cell){
 return [['LITE.lod1',cell.lite?.kit?.lod1],['FULL.lod1',cell.full?.lod1],['LITE.lod2',cell.lite?.kit?.lod2]]
  .flatMap(([lod,data])=>(data?.entries??[]).flatMap(e=>(e.chunks??[]).map((chunk,index)=>({lod,entry:e.id,index,chunk}))));
}
function customKey(family,profile,keys){
 if(keys?.[profile]?.[family])return keys[profile][family];
 const base=family.replace(/^depth\./,'');
 if(family.startsWith('depth.'))return base.startsWith('legacy.')?'cityx-depth:'+base.slice(7):base==='cityx-ground-gfx2'?'pending:cityx-ground-gfx2:depth':`gfx2:xb2:depth:v2:${profile}${['card','lod2','emit'].includes(base)?':xb2cff:packed:'+base:''}`;
 if(base==='card'||base==='lod2')return `gfx2:xb2:${base}:v1:${profile}:741638a5:xb2cff:packed:${base}`;
 if(base==='emit')return `gfx2:xb2:emit:v2:${profile}:xb2cff:packed:emit`;
 if(base.startsWith('library.'))return `gfx2:xb3:v1:${base.slice(8)}:${profile}:<live-library-chunkhash>`;
 if(base==='cityx-ground-gfx2')return 'cityx-ground-gfx2';
 return 'CITYX:'+base.slice(7)+':<factory-key>';
}
function signature(key,p){return key+'|'+JSON.stringify(p);}

/** Pure census and Cartesian enumeration. Uniform axes remain explicit until live proof. */
export function enumerate({cells=[],profiles=['T3','T2'],keys={},lightCounts={}}={}){
 const census=[],samples=new Map(),legacy=new Set();
 for(const cell of [...cells].sort((a,b)=>String(a.key).localeCompare(String(b.key),'en'))){
  for(const {lod,chunk}of chunksOf(cell)){
   const kind=chunk.kind??'opaque',family=['card','lod2','emit'].includes(kind)?kind:'library.'+kind;
   const attrs=rawAttributes(chunk),key=JSON.stringify([cell.key,lod,kind,attrs]);
   let row=census.find(c=>c.identity===key);if(!row){row={identity:key,cell:cell.key,lod,kind,libraryKind:['opaque','cut','decal'].includes(kind)?kind:null,chunks:0,attributes:attrs};census.push(row);}row.chunks++;
   const layouts=samples.get(family)??new Map();layouts.set(JSON.stringify(attributes(chunk)),chunk);samples.set(family,layouts);
  }
  for(const kind of Object.keys(cell.lite?.meshes??{}))legacy.add('legacy.'+kind);
  if(cell.lite?.props?.length)for(const kind of ['props','leaves','lamps','pools','signs'])legacy.add('legacy.'+kind);
 }
 const rows=[];
 for(const profile of [...new Set(profiles)].sort())for(const family of AXES.families){
  const depth=family.startsWith('depth.'),base=family.replace(/^depth\./,''),kind=base.replace(/^library\./,'');
  const known=samples.get(base),sample=[...(known?.values()??[])][0]??{kind,positions:{type:'Float32Array',size:3},normals:{type:'Float32Array',size:3},colors:{type:'Uint8Array',size:3},index:{type:'Uint16Array',size:1}};
  for(const object of AXES.objects)for(const layout of AXES.layouts)for(const shadow of AXES.shadows)for(const env of AXES.environments)for(const fade of AXES.fades){
   const native=base==='emit'?object==='BatchedMesh':base==='library.decal'?object==='InstancedMesh':base.startsWith('legacy.')&&/props|leaves|lamps|pools|signs/.test(base)?object==='InstancedMesh':object==='Mesh';
   const present=!!known||legacy.has(base),pending=!depth&&(base==='cityx-ground-gfx2'||base==='lod2'&&object==='InstancedMesh');
   const reachable=pending?'pending-XB8b2':layout==='RS3 pack'||!native?'RS-conditional':'yes';
   const attrs=attributes(sample,kind,layout),vertexColors=!depth&&base!=='emit'&&base!=='library.decal';
   const parameters={vertexAlphas:vertexColors&&attrs.some(a=>a.name==='color'&&a.itemSize===4),batching:object==='BatchedMesh',instancing:object==='InstancedMesh',
    shadows:{enabled:!depth,cast:shadow==='cast+receive',receive:true},lightCounts:depth?{}:lightCounts[profile]?.[env]??{source:'world lights; resolved by live probe'}};
   const cacheKey=customKey(family,profile,keys),key=signature(cacheKey,parameters);
   const lods=[...new Set(census.filter(c=>(['card','lod2','emit'].includes(c.kind)?c.kind:'library.'+c.kind)===base).map(c=>c.lod))].sort();
   const defines=depth?{}:base==='card'?{CARD_NORMAL_MAP:1,CARD_PARALLAX:1,CARD_INTERIOR:1}:base==='lod2'?{CARD_LOD2:1}:base==='library.cut'?{GFX_CUT:1}:base==='library.decal'?{GFX_DECAL:1}:{};
   rows.push({key,customProgramCacheKey:cacheKey,family,profile,object,layout,shadow,env,fade,lods,defines,parameters,attributes:attrs,reachable,
    baseReachable:present&&native&&layout==='current packed'&&!pending&&!(base==='lod2'&&shadow==='cast+receive')&&!(depth&&(base==='lod2'||base==='library.decal'||base==='legacy.pools')),
    source:depth?SOURCES.depth:SOURCES[base]??(pending?SOURCES.ground:SOURCES.legacy),
    evidence:pending?'XB8b2 item 4: borrowed LOD2 InstancedMesh / ground factory contract absent; rerun after merge':!present?'No such chunks in the ten SHA-checked ring cells':layout==='RS3 pack'?'RS3 contract only; XB3 prepare currently rejects RGBA colour':!native?'RS10/instancing conditional; not runtime.js:309 layout':'Available factory contract; ring remains O0'});
  }
 }
 return {schema:'hp.gfx.ring-enumeration/1',axes:AXES,census:census.map(({identity,...c})=>c).sort(sort),rows:rows.sort(sort)};
}

/** Never infer warmth from a similar registry id; require an observed program key. */
export function classify(row,{warmKeys=[],probedKeys=[],uniformProofs=[],harnessFaithful=true}={}){
 if(row.reachable==='pending-XB8b2')return 'pending-XB8b2';
 if(row.reachable==='unreachable'||row.baseReachable===false)return 'unreachable';
 if(!harnessFaithful)return 'harness-unfaithful';
 if(row.uniformProof&&uniformProofs.includes(row.uniformProof))return 'uniform-only';
 if(warmKeys.includes(row.key))return 'warmed';
 if(probedKeys.includes(row.key))return 'missing';
 return 'harness-unfaithful';
}

/** Entries are descriptors; only --replay registers them in its disposable page. */
export function proposeEntries(rows=[]){
 const entries=new Map();
 for(const row of [...rows].sort(sort)){
  if(row.status!=='missing'||row.warmable===false)continue;
  const variant=hash(row.key).slice(0,16),id=`ring.rwarm.${row.family}.${row.profile}.${variant}`;
  if(entries.has(id))continue;
  const depth=row.family.startsWith('depth.');
  entries.set(id,{id,key:row.key,family:row.family,variant,materialSource:depth?SOURCES.depth:row.source??SOURCES[row.family]??SOURCES.depth,
   object:{attributes:row.attributes??[],type:row.object,castShadow:row.shadow==='cast+receive',receiveShadow:true,
    customDepthMaterial:depth?row.customProgramCacheKey:row.depthKey??'same family createKitLodDepthMaterial, packed exactly as runtime'},
   targets:['scene'],profiles:[row.profile],tags:depth?['needs-shadow-render']:[],probe:row.probe??null});
 }
 return [...entries.values()].sort((a,b)=>a.id.localeCompare(b.id,'en'));
}

function loadInputs(rb1){
 const candidates=[path.join(rb1,'run/stream/stream-inputs.json'),path.join(rb1,'stream/stream-inputs.json')],file=candidates.find(f=>fs.existsSync(f));
 if(!file)throw Error('A0 missing RB1 stream-inputs.json');
 const bytes=fs.readFileSync(file);if(hash(bytes)!==INPUT_SHA)throw Error('A0 RB1 stream-inputs SHA mismatch');
 const manifest=JSON.parse(bytes),rows=manifest.rows.filter(r=>r.kind==='ring');
 if(rows.length!==10||rows.find(r=>r.id==='ring_9')?.key!=='14,-15')throw Error('A0 ring identities mismatch');
 const cells=rows.map(row=>{
  const docs={};for(const [key,shaKey]of [['file','sha256'],['fullFile','fullSha256']]){
   if(!row[key]||hash(fs.readFileSync(row[key]))!==row[shaKey])throw Error('A0 payload SHA mismatch: '+row.id+'/'+key);
   docs[key]=JSON.parse(gunzipSync(fs.readFileSync(row[key])));
  }
  return {id:row.id,key:row.key,lite:decodeCityxDocument(docs.file),full:decodeCityxDocument(docs.fullFile,docs.file)};
 });
 return {manifest,rows,cells,sha256:hash(bytes)};
}
function sourceFingerprints(){return Object.fromEntries(['tools/qa/gfx/ring_variants.mjs','js/gfx/warmup.js','js/gfx/kits/runtime.js','js/gfx/materials/facade_card.js','js/gfx/materials/library.js','js/gfx/materials/kit_emit.js','js/gfx/kits/render_consts.js','js/cityx.js','js/cityx_handoff.js','lib/three.module.js'].map(file=>[file,hash(fs.readFileSync(path.join(ROOT,file)))]));}
function staticRun(options){
 const inputs=loadInputs(options.rb1),value=enumerate({cells:inputs.cells});
 value.inputSha256=inputs.sha256;value.sources=sourceFingerprints();value.cells=inputs.rows.map(({id,key,records,sha256,fullSha256})=>({id,key,records,sha256,fullSha256}));
 write(path.join(options.out,'static.json'),value);console.log(JSON.stringify({stage:'static',rows:value.rows.length,census:value.census.length,cells:value.cells.length,inputSha256:inputs.sha256}));
}

// Serialized into the owned game page. These two packing helpers intentionally
// mirror runtime.js:225-264; the C0 control detects drift before any ring claim.
async function browserProbe({profile,env,cells,replayEntries}){
 const h=window.__hp,T=h.THREE,r=h.renderer;
 const [{kitsLibrary,kitsState},facade,{createKitEmitMaterial},batch,warm,{KIT_RENDER},cardAPI,cardData,weather,handoffAPI]=await Promise.all([
  import('/js/gfx/kits/runtime.js'),import('/js/gfx/materials/facade_card.js'),import('/js/gfx/materials/kit_emit.js'),
  import('/js/gfx/kits/batch.js'),import('/js/gfx/warmup.js'),import('/js/gfx/kits/render_consts.js'),
  import('/js/gfx/kits/cards.js'),import('/js/gfx/kits/cards_data.js'),import('/js/weather.js'),import('/js/cityx_handoff.js')]);
 const library=await kitsLibrary();if(!library)throw Error('kitsLibrary unavailable');
 const originalRender=r.render,sceneRT=h.post?.scenePass?.sceneRT??null;
 const journal=h.gfx.warmup.journal;
 const W={snapshot:h.gfx.warmup.snapshot(),list:h.gfx.warmup.list().map(({material,...e})=>({...e,materialName:material?.name,customProgramCacheKey:material?.customProgramCacheKey?.()}))};
 r.render=function(){}; // Same pause seam as rb1_gpu splitProfile; only this renderer.
 const fade=new T.DataTexture(new Uint8Array(4096).fill(85),4096,1,T.RedFormat,T.UnsignedByteType);fade.minFilter=fade.magFilter=T.NearestFilter;fade.needsUpdate=true;
 const hour={value:env==='day'?15:22},wet={value:env==='day'?0:1};
 const owned=[],objects=[],removers=[],leases=[];
 const own=m=>(owned.push(m),m);
 function packGeometry(g,kind){
  if(g.userData.kitLayout===kind||g.hasAttribute('kitIdentity'))return g;
  const n=g.getAttribute('position').count,get=(name,i,j=0)=>g.getAttribute(name)?.getComponent(i,j)??0;
  const pack=(name,fields)=>{const data=new Float32Array(n*4);for(let i=0;i<n;i++)fields.forEach(([key,j=0],k)=>data[i*4+k]=get(key,i,j));g.setAttribute(name,new T.BufferAttribute(data,4));};
  if(kind==='emit'||kind==='card'||kind==='lod2'){
   pack('kitIdentity',[['kitBld'],['kitWin'],['kitWinFB',0],['kitWinFB',1]]);
   for(const name of ['kitBld','kitWin','kitWinFB','gfxLayer','gfxAux'])g.deleteAttribute(name);
   if(kind==='card'){pack('kitCard',[['cardLayer'],['cardUV',0],['cardUV',1]]);for(const name of ['cardLayer','cardUV','cardRect','kitFX'])g.deleteAttribute(name);}
   else{for(const name of ['cardLayer','cardUV','cardRect'])g.deleteAttribute(name);if(kind==='emit')g.deleteAttribute('cardMetric');else g.deleteAttribute('kitFX');}
  }else for(const name of ['kitWin','kitWinFB','kitNight','kitGlow','kitFX','cardLayer','cardUV','cardRect','cardMetric'])g.deleteAttribute(name);
  g.userData.kitLayout=kind;return g;
 }
 function packedMaterial(material,kind){
  if(material.userData.kitPacked===kind)return material;
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey=()=>key()+':xb2cff:packed:'+kind;material.userData.kitPacked=kind;
  material.onBeforeCompile=function(shader,...args){
   compile.call(this,shader,...args);let source=shader.vertexShader;
   const aliases={kitBld:'kitIdentity.x',kitWin:'kitIdentity.y',kitWinFB:'kitIdentity.zw'};
   if(kind==='card')Object.assign(aliases,{cardLayer:'kitCard.x',cardUV:'kitCard.yz',cardRect:'vec4(0.0)'});
   if(kind==='lod2')Object.assign(aliases,{cardLayer:'0.0',cardUV:'uv',cardRect:'vec4('+KIT_RENDER.cardWindowRect.join(',')+')'});
   for(const [name,value]of Object.entries(aliases)){source=source.replace(new RegExp('attribute\\s+(?:float|vec[234])\\s+'+name+'\\s*;','g'),'');source=source.replace(new RegExp('\\b'+name+'\\b','g'),'('+value+')');}
   shader.vertexShader='attribute vec4 kitIdentity;\n'+(kind==='card'?'attribute vec4 kitCard;\n':'')+source;
  };return material;
 }
 const newCard=options=>own(packedMaterial(facade.createFacadeCardMaterial({profile,hourUniform:hour,wetUniform:wet,fadeTexture:fade,...options}),'card'));
 const lod2=own(packedMaterial(facade.createLod2Material({profile,hourUniform:hour,wetUniform:wet,fadeTexture:fade}),'lod2'));
 const emit=own(packedMaterial(createKitEmitMaterial({profile,hourUniform:hour,fadeTexture:fade}),'emit'));
 const depth={};for(const kind of ['opaque','cut','decal','card','lod2','emit'])depth[kind]=own(['card','lod2','emit'].includes(kind)?packedMaterial(facade.createKitLodDepthMaterial({profile,fadeTexture:fade}),kind):facade.createKitLodDepthMaterial({profile,fadeTexture:fade}));
 const albedo=library.info().pools.find(p=>p.allocated&&/^(albedo|albedoA):/.test(p.key));if(!albedo)throw Error('No live XB3 albedo pool');
 const scene=new T.Scene();scene.fog=h.scene.fog;scene.environment=h.scene.environment;scene.environmentIntensity=h.scene.environmentIntensity;
 const lightPairs=[];
 h.scene.traverse(o=>{if(o.isLight){const light=o.clone();light.position.copy(o.getWorldPosition(new T.Vector3()));scene.add(light);lightPairs.push({source:o,light});}});
 const lights=scene.children.filter(o=>o.isLight),lightCounts={};
 for(const light of lights){lightCounts[light.type]=(lightCounts[light.type]??0)+1;if(light.castShadow)lightCounts[light.type+'.shadow']=(lightCounts[light.type+'.shadow']??0)+1;}
 const camera=(h._aerialCam??h.camera).clone();camera.updateMatrixWorld(true);
 let shadowOn=r.shadowMap.enabled&&lights.some(l=>l.castShadow);
 function syncEnvironment(worldEnv){
  const [time,sky]=worldEnv.split('-');h.setTime((time==='day'?15:22)/24);if(!h.weather.force(sky,true))throw Error('QA weather hook unavailable');
  h.weather.update();h.dayNight.update(0,h.pState.pos,h.camera);hour.value=time==='day'?15:22;wet.value=sky==='rain'?1:0;weather.WEATHER_WET_U.value=wet.value;
  if(Math.abs(h.dayNight.hours-hour.value)>.01||h.weather.current?.state!==(sky==='rain'?'showers':'clear'))throw Error('QA environment hook did not establish '+worldEnv);
  scene.fog=h.scene.fog;scene.environment=h.scene.environment;scene.environmentIntensity=h.scene.environmentIntensity;
  for(const key of Object.keys(lightCounts))delete lightCounts[key];
  for(const {source,light}of lightPairs){
   let visible=source.layers.test(camera.layers);for(let parent=source;parent;parent=parent.parent)visible=visible&&parent.visible;
   light.visible=visible;light.castShadow=source.castShadow;light.intensity=source.intensity;light.color?.copy(source.color);
   if(light.groundColor&&source.groundColor)light.groundColor.copy(source.groundColor);
   if(light.visible){lightCounts[light.type]=(lightCounts[light.type]??0)+1;if(light.castShadow)lightCounts[light.type+'.shadow']=(lightCounts[light.type+'.shadow']??0)+1;}
  }
  shadowOn=r.shadowMap.enabled&&lights.some(l=>l.visible&&l.castShadow);
 }
 function geometryAttrs(g){return [...Object.entries(g.attributes).map(([name,a])=>({name,itemSize:a.itemSize,type:a.array.constructor.name,normalized:a.normalized})),...(g.index?[{name:'index',itemSize:g.index.itemSize,type:g.index.array.constructor.name,normalized:g.index.normalized}]:[])].sort((a,b)=>a.name.localeCompare(b.name));}
 function makeObject(g,material,variant,kind,{cast=shadowOn&&kind!=='lod2',prepared=false}={}){
  let o;
  if(!prepared)packGeometry(g,kind);
  if(!['emit','card','lod2'].includes(kind)&&!prepared)library.prepare(g);
  if(variant==='BatchedMesh'){o=new T.BatchedMesh(1,g.attributes.position.count,g.index.count,material);o.addInstance(o.addGeometry(g));o.perObjectFrustumCulled=false;if(material.userData.gfx)library.batchParams(o);}
  else if(variant==='InstancedMesh'){o=new T.InstancedMesh(g,material,1);o.setMatrixAt(0,new T.Matrix4());}
  else o=new T.Mesh(g,material);
  o.frustumCulled=false;o.castShadow=cast;o.receiveShadow=true;o.customDepthMaterial=depth[kind]??depth.opaque;
  o.name='rwarm_'+kind+'_'+variant;objects.push({o,g});return o;
 }
 function box(kind){const g=new T.BoxGeometry(.1,.1,.1),n=g.attributes.position.count;
  for(const [name,size]of Object.entries({color:3,gfxTint:3,gfxAux:4,kitBld:1,kitWin:1,kitWinFB:2,kitNight:4,kitGlow:4,kitFX:4,cardLayer:1,cardUV:2,cardRect:4,cardMetric:4}))g.setAttribute(name,new T.Float32BufferAttribute(new Float32Array(n*size),size));return g;}
 function draw(object){scene.add(object);scene.updateMatrixWorld(true);r.setRenderTarget(sceneRT);r.shadowMap.needsUpdate=true;
  const t=performance.now();originalRender.call(r,scene,camera);const ms=performance.now()-t;scene.remove(object);return ms;}
 function keySet(){return new Set(r.info.programs.map(p=>p.cacheKey));}
 function created(mark){return journal.events(mark).filter(e=>e.phase==='create');}
 const C0=[];
 try{
  const controls=[['opaque',library.material(albedo.key,'opaque'),'Mesh'],['emit',emit,'BatchedMesh'],['card',newCard({}),'Mesh'],['lod2',lod2,'Mesh']];
  if(kitsState().multiDraw)controls.push(['opaque',library.material(albedo.key,'opaque'),'BatchedMesh']);
  for(const variant of kitsState().multiDraw?['Mesh','BatchedMesh']:['Mesh'])controls.push(['cut',library.material(albedo.key,'cut'),variant]);
  for(const [kind,material,variant]of controls){const object=makeObject(box(kind),material,variant,kind),mark='C0.'+kind+'.'+variant;journal.mark(mark);draw(object);draw(object);C0.push({profile,tier:h.tier,gpu:h.gpu,env,__hp:{tier:h.tier,gpu:h.gpu},family:kind,object:variant,newPrograms:created(mark),attributes:geometryAttrs(object.geometry),customProgramCacheKey:material.customProgramCacheKey()});}
  // library.warm also covers all seven generic XB3 layouts, independently of
  // kit roofs. Rebuild those exact per-vertex/per-instance parameter feeds.
  const decalPool=library.info().pools.find(p=>p.allocated&&p.key.startsWith('decal:'));
  for(const key of library.programKeys()){
   const parts=key.split(':'),kind=parts[3],variant=parts.at(-1),pool=kind==='decal'?decalPool:albedo;
   if(!pool)throw Error('Missing library C0 pool '+kind);
   const material=library.material(pool.key,kind),g=new T.BoxGeometry(.1,.1,.1);let object;
   if(variant==='Mesh'){object=new T.Mesh(g,material);library.prepare(g);}
   else if(variant==='InstancedMesh'){object=new T.InstancedMesh(g,material,1);object.setMatrixAt(0,new T.Matrix4());library.prepare(object);}
   else{library.prepare(g);object=new T.BatchedMesh(1,g.attributes.position.count,g.index.count,material);object.addInstance(object.addGeometry(g));library.batchParams(object);}
   if(kind==='decal')g.setAttribute('gfxDecal',new T.InstancedBufferAttribute(new Float32Array([.5,1,0,0]),4));
   object.frustumCulled=false;object.castShadow=kind!=='decal'&&variant==='Mesh';object.receiveShadow=true;objects.push({o:object,g});
   const mark='C0.library.'+kind+'.'+variant;journal.mark(mark);draw(object);draw(object);
   C0.push({profile,tier:h.tier,gpu:h.gpu,env,__hp:{tier:h.tier,gpu:h.gpu},family:'library.'+kind,object:variant,newPrograms:created(mark),attributes:geometryAttrs(g),customProgramCacheKey:material.customProgramCacheKey()});
  }
  const faithful=C0.every(c=>c.newPrograms.length===0);
  const catalog=cardData.default,cardRuntime=cardAPI.loadCardCatalog({catalog,profile,textures:{createDataArrayTexture:(d,w,hh,l)=>new T.DataArrayTexture(d,w,hh,l)}}),arrays=await cardRuntime.arrays;
  // Prepare every real chunk before the probe marker; preparation never draws.
  const probes=[];
  const decode=b=>{const data=Uint8Array.from(atob(b.data),c=>c.charCodeAt(0));return new window[b.type](data.buffer);};
  const names={positions:['position',3],normals:['normal',3],uvs:['uv',2],colors:['color',3],gfxTint:['gfxTint',3],gfxAux:['gfxAux',4],kitBld:['kitBld',1],cardLayer:['cardLayer',1],cardUV:['cardUV',2],cardRect:['cardRect',4],cardMetric:['cardMetric',4],kitWin:['kitWin',1],kitWinFB:['kitWinFB',2],kitNight:['kitNight',4],kitGlow:['kitGlow',4],kitFX:['kitFX',4]};
  // RB1's decoder selects FULL.lod1 for T3 and T2. LITE.lod1 is a T1 pool
  // layout, censused statically but not a valid T3/T2 live material grouping.
  for(const cell of cells)for(const [lod,data]of [['FULL.lod1',cell.full.lod1],['LITE.lod2',cell.lite.kit.lod2]])for(const entry of data.entries)for(let index=0;index<entry.chunks.length;index++){
   const raw=entry.chunks[index],kind=raw.kind,chunk={...raw};for(const [key,value]of Object.entries(raw))if(value?.type)chunk[key]=decode(value);
   let g,material;
   if(['card','lod2','emit'].includes(kind)){
    g=new T.BufferGeometry();for(const [key,[name,size]]of Object.entries(names))if(chunk[key])g.setAttribute(name,new T.BufferAttribute(chunk[key],size,key==='colors'||key==='normals'&&chunk[key] instanceof Int8Array));g.setIndex(new T.BufferAttribute(chunk.index,1));
    material=kind==='card'?newCard({cards:{banks:chunk.cardSets.map(id=>{if(!arrays[id])throw Error('Missing core card bank '+id);return arrays[id];})},faces:chunk.cardFaces}):kind==='lod2'?lod2:emit;
   }else{
    const lease=await library.acquire(chunk.uids);leases.push(lease);while(library.tick(1)){}
    // Rebind the offline pool identity to the actual shared library, using UID
    // slots exactly as chunkGeometry's production lease contract requires.
    const pools=[...new Set(lease.slots.map(s=>s.poolKey))];if(pools.length!==1)throw Error('Real ring chunk spans live pools');chunk.poolKey=pools[0];
    g=batch.chunkGeometry(T,chunk,lease);library.prepare(g);material=library.material(chunk.poolKey,kind);
   }
   const variant=kind==='emit'?'BatchedMesh':'Mesh',object=makeObject(g,material,variant,kind,{prepared:!['card','lod2','emit'].includes(kind)});
   // Keep the real geometry and attributes. Moving the camera, rather than
   // replacing the chunk with a triangle, ensures both draws use real buffers.
   const box3=new T.Box3().setFromBufferAttribute(g.attributes.position),center=box3.getCenter(new T.Vector3()),radius=box3.getSize(new T.Vector3()).length();
   const pose={center:center.toArray(),radius};
   probes.push({id:cell.id+'/'+lod+'/'+entry.id+'/'+index,cell:cell.key,lod,index,entry:entry.id,kind,family:['card','lod2','emit'].includes(kind)?kind:'library.'+kind,object,material,pose,attributes:geometryAttrs(g)});
  }
  // The library's other families have no chunks in these inputs. Probe their
  // real core layout as a separate control; they cannot stand in for ring data.
  const proofs=[],results=[];
  function place(p){const center=new T.Vector3(...p.pose.center),d=Math.max(10,p.pose.radius);camera.position.copy(center).add(new T.Vector3(d*.4,d*.8,d));camera.lookAt(center);camera.updateMatrixWorld(true);
   for(const light of lights)if(light.castShadow&&light.shadow?.camera){light.position.copy(center).add(new T.Vector3(100,200,100));if(light.target){light.target.position.copy(center);light.target.updateMatrixWorld(true);}const c=light.shadow.camera;if(c.isOrthographicCamera){c.left=c.bottom=-Math.max(10,d);c.right=c.top=Math.max(10,d);c.far=Math.max(1000,d*5);c.updateProjectionMatrix();}light.shadow.needsUpdate=true;}}
  if(replayEntries){
   // Reconstruct descriptors from the same real source chunks on a fresh boot.
   // Register once per id, retain owners, then explicitly exercise shadow maps.
   for(const entry of replayEntries.filter(e=>e.profiles.includes(profile))){
    const p=probes.find(p=>p.id===entry.probe?.id);if(!p)throw Error('Replay source probe unavailable: '+entry.id);
    const object=p.object.clone(false);object.geometry=p.object.geometry;object.material=entry.family.startsWith('depth.')?p.object.customDepthMaterial:p.material;
    removers.push(warm.registerWarm({id:entry.id,object,material:object.material,targets:entry.targets,profiles:entry.profiles}));
   }
   const environments=[...new Set([env==='day'?'day-clear':'night-rain',...replayEntries.filter(e=>e.profiles.includes(profile)).map(e=>e.probe?.env).filter(Boolean)])];
   for(const environment of environments){syncEnvironment(environment);await warm.warmAll(r,camera,{sceneRT,postRT:h.post?.composer?.writeBuffer??null,profile,lightingScene:scene});}
   // warmAll has no shadow pass. Retain each real customDepthMaterial and draw
   // once with shadowMap.needsUpdate, as warmKitVariants does.
   for(const entry of replayEntries.filter(e=>e.profiles.includes(profile)&&e.tags.includes('needs-shadow-render'))){
    const p=probes.find(p=>p.id===entry.probe.id);syncEnvironment(entry.probe.env??(env==='day'?'day-clear':'night-rain'));
    place(p);const mark='replay-shadow.'+p.id;journal.mark(mark);draw(p.object);
    // This explicit render may create depth programs, but must never conceal
    // a failed scene registration by pre-drawing a missing surface program.
    for(const event of created(mark)){
     const program=r.info.programs.find(x=>x.id===event.id);
     if(!program?.cacheKey.includes(p.object.customDepthMaterial.customProgramCacheKey()))throw Error('Replay shadow render created an unwarmed scene program: '+p.id);
    }
   }
  }
  syncEnvironment(env==='day'?'day-clear':'night-rain');
  journal.mark('probe');
  function capture(p,environment,state='settled',phase='chunk'){
   place(p);const mark='probe.'+p.id+'.'+environment+'.'+state;journal.mark(mark);const before=keySet(),firstMs=draw(p.object),secondMs=draw(p.object),events=created(mark);
   const parameters={vertexAlphas:p.material.vertexColors===true&&p.object.geometry.attributes.color?.itemSize===4,batching:!!p.object.isBatchedMesh,instancing:!!p.object.isInstancedMesh,
    shadows:{enabled:shadowOn,cast:p.object.castShadow,receive:p.object.receiveShadow},lightCounts:{...lightCounts}};
   const key=p.material.customProgramCacheKey()+'|'+JSON.stringify(parameters);
   const newPrograms=events.map(event=>{
    const program=r.info.programs.find(x=>x.id===event.id),isSurface=program?.cacheKey.includes(p.material.customProgramCacheKey()),isDepth=program?.cacheKey.includes(p.object.customDepthMaterial.customProgramCacheKey())&&!isSurface;
    const material=isDepth?p.object.customDepthMaterial:isSurface?p.material:null;
    return {...event,profile,tier:h.tier,gpu:h.gpu,__hp:{tier:h.tier,gpu:h.gpu},env:environment,family:isDepth?'depth.'+p.family:isSurface?p.family:'three.internal',materialName:material?.name||material?.type||program?.name,customProgramCacheKey:material?.customProgramCacheKey()??null,defines:material?.defines??{},object:p.object.type,target:isDepth?'shadow':isSurface?'scene':'three-internal',warmable:!!material,
    firstMinusSecondRenderMs:Math.max(0,firstMs-secondMs),timingGroup:profile+'/'+env+'/'+p.id+'/'+environment+'/'+state,cacheKey:program?.cacheKey??null,wasWarm:W.snapshot.cacheKeys.includes(program?.cacheKey)};
   });
   const current=r.properties.get(p.material).currentProgram;
   const programKeys=current?[current.cacheKey]:[];
   const result={id:p.id,cell:p.cell,lod:p.lod,family:p.family,profile,tier:h.tier,gpu:h.gpu,__hp:{tier:h.tier,gpu:h.gpu},env:environment,phase,
    object:p.object.type,layout:'current packed',shadow:p.object.castShadow?'cast+receive':'receive',fade:state,key,customProgramCacheKey:p.material.customProgramCacheKey(),depthKey:p.object.customDepthMaterial.customProgramCacheKey(),parameters,
    attributes:p.attributes,source:'js/gfx/kits/runtime.js:309',reachable:'yes',firstMs,secondMs,firstMinusSecondRenderMs:Math.max(0,firstMs-secondMs),newPrograms,programKeys,
    warmed:programKeys.length>0&&programKeys.every(k=>W.snapshot.cacheKeys.includes(k)),probe:{id:p.id,env:environment,fade:state},beforePrograms:before.size,afterPrograms:r.info.programs.length};
   results.push(result);return result;
  }
  for(const p of probes)capture(p,env==='day'?'day-clear':'night-rain');
  // Uniform-only pruning is earned with actual draws and exact cache-key sets
  // for the same material/layout. QA hooks cover all four world environments.
  const representative=probes.filter((p,i,a)=>a.findIndex(q=>q.family===p.family)===i),shadowProofs=[];
  const baselineKeys=new Map(representative.map(p=>[p.family,r.properties.get(p.material).currentProgram?.cacheKey]));
  for(const p of representative){
   const cast=p.object.castShadow;p.object.castShadow=false;
   try{const result=capture(p,env==='day'?'day-clear':'night-rain','settled','shadow');shadowProofs.push({family:p.family,profile,tier:h.tier,gpu:h.gpu,env,castShadow:false,receiveShadow:true,
    activeKey:r.properties.get(p.material).currentProgram?.cacheKey,baselineKey:baselineKeys.get(p.family),newPrograms:result.newPrograms,
    proven:result.newPrograms.length===0&&r.properties.get(p.material).currentProgram?.cacheKey===baselineKeys.get(p.family)});}
   finally{p.object.castShadow=cast;}
  }
  for(const worldEnv of ['day-clear','day-rain','night-clear','night-rain']){
   syncEnvironment(worldEnv);
   for(const p of representative)for(const state of ['settled','mid']){
    const uniforms=r.properties.get(p.material).uniforms,actualFade=uniforms?.kitFade?.value??fade;
    const value=state==='mid'?128:p.kind==='lod2'?170:p.kind==='card'?85:0;
    actualFade.image.data.fill(value);actualFade.needsUpdate=true;fade.image.data.fill(value);fade.needsUpdate=true;
    place(p);const before=keySet(),mark='uniform.'+worldEnv+'.'+state+'.'+p.family;journal.mark(mark);capture(p,worldEnv,state,'environment');
    const after=keySet(),newKeys=[...after].filter(k=>!before.has(k)),activeKey=r.properties.get(p.material).currentProgram?.cacheKey;
    proofs.push({family:p.family,profile,tier:h.tier,gpu:h.gpu,env:worldEnv,fade:state,newKeys,newPrograms:created(mark),activeKey,baselineKey:baselineKeys.get(p.family),
     customProgramCacheKey:p.material.customProgramCacheKey(),worldHour:h.dayNight.hours,worldWeather:h.weather.current?.state,wet:wet.value,lightCounts:{...lightCounts},actualFadeValue:value,
     proof:newKeys.length===0&&!!activeKey&&activeKey===baselineKeys.get(p.family)?'equal-program-cache-keys':'program-delta'});
   }
  }
  const programDiagnostics=r.info.programs.map(program=>{program.getAttributes();const gl=r.getContext();return {id:program.id,name:program.name,linked:gl.getProgramParameter(program.program,gl.LINK_STATUS)===true,runnable:program.diagnostics?.runnable!==false,log:gl.getProgramInfoLog(program.program)||''};});
  const legacyTileKeys=[];
  // Tile coordinates are uniforms, not key fragments. Exercise the real patch
  // with the current road/facade sources; no fake ring materials are installed.
  const handoff=handoffAPI.createCityxHandoff();
  try{for(const [family,source]of [['roads',h.world.roadNet?.material],['buildings',h.world.fabric?.material]])if(source){
   const materials=[];
   try{for(const key of ['0,0',...cells.map(c=>c.key)]){const [x,z]=key.split(',').map(Number),material=handoffAPI.cloneCityxMaterial(source);materials.push(material);handoffAPI.patchCityxDetail(material,handoff,{key,x,z});legacyTileKeys.push({family,tile:key,customProgramCacheKey:material.customProgramCacheKey(),profile,tier:h.tier,gpu:h.gpu,env});}}
   finally{for(const material of materials)material.dispose();}
  }}finally{handoff.dispose();}
  const controlPrograms=C0.reduce((n,c)=>n+c.newPrograms.length,0),newCount=results.reduce((n,p)=>n+p.newPrograms.length,0);
  return {schema:'hp.gfx.ring-live/1',profile,tier:h.tier,gpu:h.gpu,env,identity:{__hp:{tier:h.tier,gpu:h.gpu},profile,env},W,C0,faithful,controlPrograms,probes:results,uniformProofs:proofs,shadowProofs,
   replay:!!replayEntries,replayNewPrograms:replayEntries?newCount:null,legacyTileKeys,programDiagnostics,probeEvents:journal.events('probe'),libraryProgramKeys:library.programKeys(),lightCounts,kits:kitsState(),cardCatalog:{fallback:cardRuntime.fallback,stats:cardRuntime.stats()},
   gaps:['XB8b2 ground factory and ring integration absent on pinned base','RS3 RGBA layout rejected by current XB3 prepare; future contract only','RS10 BatchedMesh ring layout conditional','D3D11 untested','60 s drive deferred until after V0a']};
 }finally{
  for(const remove of removers.reverse())remove();
  for(const {o,g}of objects){o.dispose?.();g.dispose();}for(const material of owned)material.dispose();for(const lease of leases)library.release(lease);
  for(const light of lights){light.shadow?.map?.dispose();light.shadow?.mapPass?.dispose();}fade.dispose();r.render=originalRender;r.setRenderTarget(null);
 }
}

async function liveRun(options){
 // No Chrome may be started outside the caller's gpulock lease. acquireGpu's
 // inherited-owner path serializes this child within that same Apple GPU lease.
 if(!process.env.HPWORLD_GPU_LOCK&&!process.env.HPWORLD_GPU_LOCK_DGPU)throw Error('--live requires caller gpulock lease');
 const inputs=loadInputs(options.rb1),out=path.resolve(options.out),sources=sourceFingerprints();fs.mkdirSync(out,{recursive:true});
 const replayDocument=options.replay?read(options.replay):null;
 if(replayDocument&&(replayDocument.schema!=='hp.gfx.ring-warm/1'||replayDocument.inputSha256!==inputs.sha256||JSON.stringify(replayDocument.sources)!==JSON.stringify(sources)))throw Error('Replay input/source fingerprint mismatch');
 const [{acquireGpu,gpuChromeArgs},{PW_URL},{markSplitNavigation}]=await Promise.all([import('../gpulock.mjs'),import('../pw.mjs'),import('../mac/rb1_gpu.mjs')]);
 const {chromium}=await import(PW_URL),args=[...gpuChromeArgs(),'--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--no-first-run','--mute-audio'];
 if(args.some(a=>/swiftshader|d3d11/i.test(a)))throw Error('Metal-only Chrome arguments required');
 const diagnostics={pageErrors:[],consoleErrors:[],httpErrors:[],requestFailures:[]};let browser,context,server,release,value;
 const priorTemp=process.env.TMPDIR,temp=path.join(out,'browser-temp');fs.mkdirSync(temp,{recursive:true});process.env.TMPDIR=temp;
 const onSignal=()=>{void browser?.close().catch(()=>{});};process.once('SIGTERM',onSignal);process.once('SIGINT',onSignal);
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
 try{
  release=await acquireGpu('RWARM '+options.tier+' '+options.env,180000);
  if(!/(?:^|[\\/])child$/.test(release.lockDir??''))throw Error('Caller GPU lease was not inherited');
  server=http.createServer((req,res)=>{
   let rel;try{rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{res.writeHead(400).end();return;}
   if(rel.includes('\\')||rel.includes('\0')||rel.split('/').some(part=>part.startsWith('.'))){res.writeHead(403).end();return;}
   const file=path.resolve(ROOT,rel==='/'?'index.html':rel.slice(1));
   if(!file.startsWith(ROOT)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args,timeout:120000});
  context=await browser.newContext({serviceWorkers:'block',viewport:{width:512,height:384},deviceScaleFactor:1});
  await context.addInitScript(()=>{let state=314159;Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};});
  await context.route('**/*',route=>route.request().url().startsWith(origin)||/^(data|blob):/.test(route.request().url())?route.fallback():route.abort());
  const page=await context.newPage();page.on('pageerror',e=>diagnostics.pageErrors.push(e.stack||String(e)));
  page.on('console',m=>{if(m.type()==='error')diagnostics.consoleErrors.push({text:m.text(),location:m.location()});});
  page.on('response',response=>{if(response.status()>=400)diagnostics.httpErrors.push({path:new URL(response.url()).pathname,status:response.status()});});
  page.on('requestfailed',request=>diagnostics.requestFailures.push({path:new URL(request.url()).pathname,error:request.failure()?.errorText}));
  const golden=read(path.join(ROOT,'tools/qa/gfx/golden_scenes.json')),profile='T'+options.tier;
  const params=new URLSearchParams({...golden.boot.params,seed:String(golden.boot.seed),quality:'lite',qaTier:options.tier,qaProfile:profile,gfx2:'1',cityx:'1',dynres:'off',time:options.env==='day'?'15:00':'22:00',weather:options.env==='day'?'clear':'rain'});
  await markSplitNavigation(page,origin);await page.goto(origin+'/index.html?'+params,{waitUntil:'domcontentloaded',timeout:300000});
  console.log(JSON.stringify({stage:'boot',profile,env:options.env}));
  await page.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading')||document.getElementById('bootLoopDialog')?.isConnected,null,{timeout:600000});
  const failure=await page.evaluate(()=>document.getElementById('bootLoopDialog')?.isConnected?document.getElementById('bootLoopDialog').innerText:null);if(failure)throw Error('Boot failed: '+failure);
  await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled)solo.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});
  await page.waitForFunction(()=>window.__hp?.gfx?.kits?.on&&__hp.gfx.kits.warmStep==='done'&&!__hp.gfx.kits.error,null,{timeout:600000});
  await page.evaluate(async()=>{await __hp.world.lmProc.done;__hp.pinQuality?.(true);for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);});
  const identity=await page.evaluate(()=>({profile:__hp.gfx.profile.id,tier:__hp.tier,gpu:__hp.gpu}));
  if(identity.profile!==profile||identity.tier!==Number(options.tier)||!/Apple/i.test(identity.gpu)||!/ANGLE.*Metal/i.test(identity.gpu)||/SwiftShader|D3D11|software|llvmpipe/i.test(identity.gpu))throw Error('Native Metal identity mismatch: '+JSON.stringify(identity));
  const replayEntries=replayDocument?.proposedEntries??null;
  if(options.replay&&!Array.isArray(replayEntries))throw Error('Replay JSON lacks proposedEntries');
  value=await page.evaluate(browserProbe,{profile,env:options.env,cells:[inputs.cells[0],inputs.cells.find(c=>c.key==='14,-15')],replayEntries});
  value.sources=sources;value.inputSha256=inputs.sha256;value.launch={args,headless:true,browserSessions:1,origin};
  value.baselineProgramFailures=value.programDiagnostics.filter(p=>(!p.linked||!p.runnable)&&value.W.snapshot.programs.some(w=>w.id===p.id));
  if(value.baselineProgramFailures.length)value.gaps.push('Pre-existing warm snapshot contains non-runnable programs used by probes; enumeration retained, acceptance blocked: '+value.baselineProgramFailures.map(p=>p.name+': '+p.log.trim()).join('; '));
  value.diagnostics=diagnostics;write(path.join(out,'live.json'),value);
  if(!value.faithful)throw Error('C0 harness-unfaithful: '+value.controlPrograms+' new programs');
  if(value.programDiagnostics.some(p=>(!p.linked||!p.runnable)&&!value.baselineProgramFailures.some(b=>b.id===p.id)))throw Error('New unlinked/non-runnable shader program');
  if(options.replay&&value.replayNewPrograms)throw Error('Replay created '+value.replayNewPrograms+' programs');
  if(diagnostics.pageErrors.length||diagnostics.httpErrors.some(e=>!/^\/assets(?:_lite)?\//.test(e.path)))throw Error('Non-asset page/HTTP errors');
  console.log(JSON.stringify({stage:options.replay?'replay':'live',profile,env:options.env,gpu:identity.gpu,C0:value.controlPrograms,probes:value.probes.length,newPrograms:value.probes.reduce((n,p)=>n+p.newPrograms.length,0),baselineProgramFailures:value.baselineProgramFailures.length}));
 }catch(error){write(path.join(out,'failure.json'),{error:error.stack??String(error),diagnostics,sources});throw error;}
 finally{
  await context?.close().catch(()=>{});await browser?.close().catch(()=>{});
  if(server)await new Promise(resolve=>server.close(resolve));release?.();
  if(priorTemp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=priorTemp;
  process.removeListener('SIGTERM',onSignal);process.removeListener('SIGINT',onSignal);
  write(path.join(out,'closed.json'),{browserClosed:true,serverClosed:true,childLeaseReleased:true});
 }
}

function mergeRun(options){
 const inputs=[];
 for(const dir of [...options.merge].sort())for(const name of ['static.json','live.json']){
  const file=path.join(dir,name);if(fs.existsSync(file))inputs.push({file,value:read(file)});
 }
 const statics=inputs.filter(x=>x.value.schema==='hp.gfx.ring-enumeration/1'),live=inputs.filter(x=>x.value.schema==='hp.gfx.ring-live/1'&&!x.value.replay),replays=inputs.filter(x=>x.value.replay);
 if(statics.length!==1)throw Error('Merge requires exactly one static.json');
 const stat=statics[0].value;
 for(const input of inputs)if(input.value.inputSha256!==stat.inputSha256||JSON.stringify(input.value.sources)!==JSON.stringify(stat.sources))throw Error('Merge input/source fingerprint mismatch: '+input.file);
 const ready=v=>v.faithful&&v.tier===Number(v.profile.slice(1))&&/Apple/i.test(v.gpu)&&/ANGLE.*Metal/i.test(v.gpu)&&!/SwiftShader|D3D11|software|llvmpipe/i.test(v.gpu)
  &&v.diagnostics.pageErrors.length===0&&!v.diagnostics.httpErrors.some(e=>!/^\/assets(?:_lite)?\//.test(e.path))
  &&v.programDiagnostics?.length>0&&v.programDiagnostics.every(p=>p.linked&&p.runnable)
  &&['card','lod2','library.opaque','library.cut','library.decal'].every(f=>v.C0.some(c=>c.family===f))
  &&v.probes.filter(p=>p.phase==='chunk').length>=9&&v.probes.every(p=>p.tier===v.tier&&p.gpu===v.gpu&&p.profile===v.profile);
 const matrixComplete=lanes=>['T3/day','T3/night','T2/day','T2/night'].every(id=>lanes.filter(x=>x.value.profile+'/'+x.value.env===id).length===1);
 const statuses=['warmed','missing','uniform-only','unreachable','pending-XB8b2','harness-unfaithful'];
 const rows=[],missing=[],gpuRows=[],uniformProofs=[],counts={},measurements={},assetFailures=[];
 for(const profile of ['T3','T2']){
  const lanes=live.filter(x=>x.value.profile===profile),probes=lanes.flatMap(x=>x.value.probes),faithful=lanes.length===2&&lanes.every(x=>x.value.faithful);
  const invalidKeys=new Set(lanes.flatMap(({value:v})=>v.programDiagnostics.filter(p=>!p.linked||!p.runnable).map(p=>v.W.snapshot.programs.find(w=>w.id===p.id)?.cacheKey??v.probes.flatMap(p=>p.newPrograms).find(n=>n.id===p.id)?.cacheKey)));
  const measured=new Map();
  for(const {file,value}of lanes){
   gpuRows.push({profile,tier:value.tier,gpu:value.gpu,env:value.env,C0:value.controlPrograms,probes:value.probes.length,
    newPrograms:value.probes.reduce((n,p)=>n+p.newPrograms.length,0),pageErrors:value.diagnostics.pageErrors.length,
    assetFailures:value.diagnostics.httpErrors.filter(e=>/^\/assets(?:_lite)?\//.test(e.path)).length,evidence:file});
   assetFailures.push(...value.diagnostics.httpErrors.filter(e=>/^\/assets(?:_lite)?\//.test(e.path)));
   for(const p of value.probes){
    for(const program of p.newPrograms){
     const previous=measured.get(program.cacheKeySha256),ms=program.firstMinusSecondRenderMs;
     const row={...p,family:program.family,key:program.cacheKeySha256,customProgramCacheKey:program.customProgramCacheKey,
      status:faithful?'missing':'harness-unfaithful',evidence:file+'#'+p.id,compileMsMetal:ms,target:program.target,
      probe:p.probe,defines:program.defines,warmable:program.warmable,timingGroup:program.timingGroup};
     if(!previous||ms>previous.compileMsMetal)measured.set(program.cacheKeySha256,row);
    }
   }
   for(const family of unique(value.uniformProofs.map(p=>p.family))){
    const proofs=value.uniformProofs.filter(p=>p.family===family),ok=proofs.length===8&&proofs.every(p=>p.proof==='equal-program-cache-keys');
    uniformProofs.push({profile,bootEnv:value.env,family,states:proofs.length,proven:ok,evidence:file+'#uniformProofs'});
   }
  }
  for(const p of measured.values()){missing.push(p);rows.push({profile,family:p.family,key:p.key,status:p.status,evidence:p.evidence,customProgramCacheKey:p.customProgramCacheKey,compileMsMetal:p.compileMsMetal});}
  // Compress the explicit static Cartesian product by family/ABI. The lossless
  // matrix remains in static.json; each compact row states exactly its scope.
  for(const family of AXES.families){
   const variants=stat.rows.filter(r=>r.profile===profile&&r.family===family),native=variants.filter(r=>r.baseReachable),familyProbes=probes.filter(p=>p.family===family);
   const pending=family==='cityx-ground-gfx2';
   const measuredFamily=[...measured.values()].filter(r=>r.family===family);
   const invalidFamily=familyProbes.some(p=>p.programKeys.some(k=>invalidKeys.has(k)));
   let status=pending?'pending-XB8b2':!native.length?'unreachable':!faithful||invalidFamily?'harness-unfaithful':measuredFamily.length?'missing':familyProbes.length&&familyProbes.every(p=>p.warmed)?'warmed':'harness-unfaithful';
   // Depth warmth is proven by the actual shadow render/journal, with its
   // unchanged C0. It cannot be established by the scene registry's id list.
   if(family.startsWith('depth.')&&native.length&&faithful&&!measuredFamily.length&&probes.some(p=>p.family===family.slice(6)&&p.shadow==='cast+receive'))status='warmed';
   const sample=native[0]??variants[0],libraryKey=family.startsWith('library.')?lanes[0]?.value.libraryProgramKeys.find(k=>k.split(':')[3]===family.slice(8))?.split(':').slice(0,-1).join(':'):null;
   const actualKey=familyProbes[0]?.customProgramCacheKey??libraryKey??sample.customProgramCacheKey;
   if(!measuredFamily.length)rows.push({profile,family,key:actualKey,status,evidence:pending?'XB':status==='unreachable'?'S0':status==='warmed'?'L0':'G0'});
   rows.push({profile,family,key:actualKey+'|RS3/RS10/instancing',status:pending?'pending-XB8b2':'unreachable',evidence:'RS'});
   if(family==='lod2')rows.push({profile,family,key:actualKey+'|InstancedMesh',status:'pending-XB8b2',evidence:'XB8b2 item 4 borrows LOD2 instances beyond kitLodRadiusM[1]; base runtime:309 and C0 use Mesh; rerun on actual integration'});
   const proofRows=uniformProofs.filter(p=>p.profile===profile&&p.family===family);
   if(proofRows.length===2&&proofRows.every(p=>p.proven)&&faithful&&!invalidFamily)rows.push({profile,family,key:actualKey+'|hour/wet/fade',status:'uniform-only',evidence:'Both fresh boot environments: QA hooks, 8 draws each, same active material cache key; live.json#uniformProofs'});
  }
  counts[profile]=Object.fromEntries(statuses.map(s=>[s,rows.filter(r=>r.profile===profile&&r.status===s).length]));
  const costs=[...measured.values()],charges=[...new Map(costs.map(row=>[row.timingGroup,row])).values()],byCell={};for(const row of charges)byCell[row.cell]=(byCell[row.cell]??0)+row.compileMsMetal;
  const worst=Object.entries(byCell).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
  measurements[profile]={missing:costs.length,max:costs.length?Math.max(...costs.map(p=>p.compileMsMetal)):0,sum:charges.reduce((n,p)=>n+p.compileMsMetal,0),worstCell:worst?.[0]??null,worstCellSum:worst?.[1]??0,timingGroups:charges.length};
 }
 const proposedEntries=proposeEntries(missing),pending=rows.filter(r=>r.status==='pending-XB8b2').length;
 const complete=live.length===4&&matrixComplete(live)&&live.every(x=>ready(x.value)),replayComplete=replays.length===4&&matrixComplete(replays)&&replays.every(x=>ready(x.value)&&x.value.replayNewPrograms===0);
 const notWarmable=missing.filter(p=>!proposedEntries.some(e=>e.key===p.key)).map(p=>p.key),warmable=complete&&replayComplete&&notWarmable.length===0;
 const threshold=Math.max(...Object.values(measurements).flatMap(m=>[m.max,m.worstCellSum]));
 const blockedCells={};for(const p of new Map(missing.filter(p=>notWarmable.includes(p.key)).map(p=>[p.timingGroup,p])).values())blockedCells[p.profile+'/'+p.cell]=(blockedCells[p.profile+'/'+p.cell]??0)+p.compileMsMetal;
 const blockedCost=Math.max(0,...Object.values(blockedCells));
 const branch=notWarmable.length?(blockedCost>50?'a':blockedCost>10?'b-blocked':'none'):complete&&threshold>10?'warm':'none';
 const value={schema:'hp.gfx.ring-warm/1',inputSha256:stat.inputSha256,sources:stat.sources,axes:AXES,
  evidenceIndex:{S0:'static/static.json: absent source chunk/object/depth on base',L0:'live-*/live.json: C0=0 and real chunk scene/shadow render',XB:'XB8b2 item 4 contract absent; rerun actual integration',G0:'Unprobed family: no warmth inferred',RS:'static/static.json: RS3/RS10/instancing conditional ABI; rerun after merge'},
  matrix:{rows:stat.rows.length,census:stat.census.length,cells:stat.cells,externalEvidence:'static/static.json; explicit rows are not pruned by unproven uniform assumptions'},
  counts,rows:rows.sort(sort),missing:missing.map(p=>({profile:p.profile,family:p.family,key:p.key,cell:p.cell,compileMsMetal:p.compileMsMetal,timingGroup:p.timingGroup,customProgramCacheKey:p.customProgramCacheKey,evidence:p.evidence})).sort(sort),
  proposedEntries,uniformProofs,gpuRows:gpuRows.sort(sort),assetFailures:unique(assetFailures),baselineProgramFailures:live.map(({file,value:v})=>({profile:v.profile,env:v.env,programs:v.baselineProgramFailures??[],evidence:file})).filter(r=>r.programs.length),measurements,complete,replayComplete,
  replay:replays.map(({file,value:v})=>({profile:v.profile,env:v.env,tier:v.tier,gpu:v.gpu,C0:v.controlPrograms,newPrograms:v.replayNewPrograms,evidence:file})).sort(sort),
  K1_RWARM:{t3Missing:measurements.T3.missing,t2Missing:measurements.T2.missing,t3CompileMsMetal:{max:measurements.T3.max,sum:measurements.T3.sum,worstCell:measurements.T3.worstCell},t2CompileMsMetal:{max:measurements.T2.max,sum:measurements.T2.sum,worstCell:measurements.T2.worstCell},warmable,notWarmable,pendingXB8b2:pending,branch},
  gaps:['XB8b2 ground factory/integration pending; ring OFF (O0)','RS3/RS10 future ABI needs rerun','D3D11 untested; Metal render deltas only','60 s drive after V0a; no K1 c/d or decode/upload verdict']};
 const body=JSON.stringify(value)+'\n';if(Buffer.byteLength(body)>65536)throw Error('ring_warm.json exceeds 64 KiB: '+Buffer.byteLength(body));
 fs.mkdirSync(path.dirname(options.json),{recursive:true});fs.writeFileSync(options.json,body);
 fs.mkdirSync(path.dirname(options.md),{recursive:true});fs.writeFileSync(options.md,markdown(value,stat));
 console.log(JSON.stringify({stage:'merge',bytes:Buffer.byteLength(body),complete,replayComplete,counts,K1_RWARM:value.K1_RWARM}));return value;
}

function markdown(value,stat){
 const lines=['# RS1 ring shader enumeration','',
  'Ring remains OFF (O0). This import-safe tool has no runtime importer. Pinned base: `194f5a7b33163f27693f21fbf68795b3a9a66194`.',
  '',`Input SHA-256: \`${value.inputSha256}\`. Ten cells decode LITE + FULL; ${stat.census.length} census rows and ${stat.rows.length} explicit Cartesian rows are retained in external \`static/static.json\`. Committed JSON compresses rows by factory/ABI, without dropping unresolved axes.`,
  '', '## Axes and pruning proofs','',
  ...Object.entries(value.axes).map(([key,values])=>`- ${key}: ${values.join(', ')}.`),
  '', 'A predicted key is customProgramCacheKey plus Three parameter deltas: vertexAlphas, batching, instancing, shadow state and light counts. Actual GPU rows retain full cache-key SHA-256. T3/T2 use FULL.lod1 plus LITE.lod2, matching rb1_gpu createRb1Server; LITE.lod1 is also censused but its T1 pool grouping is not a T3/T2 probe. Position/normal storage types alone do not enter WebGLPrograms keys; colour itemSize=4 sets vertexAlphas when vertexColors=true (lib/three.module.js:7612). Current XB3 prepare rejects RGBA; RS3 is conditional, with no warmth claim.',
  '', 'The static matrix keeps day/night × clear/rain × settled/mid explicit. The live harness uses __hp.setTime and weather.force, draws every state, and records exact before/after program keys. Only successful equal-key proofs below justify uniform-only pruning. Card faces/catalogue bank selection are real source inputs; per-chunk card materials retain the same factory key. No profile/define/object-layout equivalence is assumed.',
  '', '| Profile | Boot | Family | States | Equal-key proof |','|---|---|---|---:|---|',
  ...value.uniformProofs.map(p=>`| ${p.profile} | ${p.bootEnv} | ${p.family} | ${p.states} | ${p.proven?'PASS':'GAP'} |`),
  '', '## Status counts','', '| Profile | warmed | missing | uniform-only | unreachable | pending-XB8b2 | harness-unfaithful |','|---|---:|---:|---:|---:|---:|---:|',
  ...['T3','T2'].map(p=>`| ${p} | ${Object.values(value.counts[p]).join(' | ')} |`),
  '', 'Unreachable rows identify absent chunk kinds, LOD2/decal non-casters and unsupported current object/ABI combinations. RS-conditional rows remain documented for RS3/RS10. Pending-XB8b2 rows model the absent ground key cityx-ground-gfx2 and require a rerun; factory probes do not certify future ring integration.',
  '', '## MISSING','',
  ...(value.missing.length?value.missing.map(p=>`- ${p.profile} ${p.family}: \`${p.key}\`, \`${p.customProgramCacheKey}\`, cell ${p.cell}, first-minus-second Metal render ${p.compileMsMetal.toFixed(3)} ms (${p.evidence}).`):[value.complete?'No additional program was observed in the faithful real-chunk probes.':'Live evidence incomplete: missing-program count is unmeasured; zero observed events is not a warmth proof.']),
  '', 'Timing is the nonnegative first-minus-second synchronous render duration for a draw that created a program; retain it as a Metal compile lower-bound proxy, with raw first/second durations in live evidence. It is not a D3D11 result or a decode/upload measurement. Programs created by one draw share a timingGroup; the sum charges that draw once. Per-cell attribution uses the probe cell, and worstCell is the cell with maximum summed missing-program deltas.',
  '', '## Proposed registerWarm entries','',
  ...(value.proposedEntries.length?value.proposedEntries.map(e=>'```json\n'+JSON.stringify(e,null,2)+'\n```'):[value.complete?'No live-probeable missing entries. Keep the rerun commands for pending contracts.':'No entries can be certified before a faithful live census; keep the rerun commands.']),
  '', '### RS6b fix shape (described; not applied)','',
  'Use scene-target object entries with the exact geometry attributes and object type, profile and cast/receive flags. Retain customDepthMaterial owners. warmAll only calls compileAsync; after it, render one shadow update on the scene target exactly as kit warm layouts do. Mark depth descriptors needs-shadow-render. Do not pass targets:["shadow"]: core registerWarm throws Unknown warm target, including when facade factories invoke it internally. Do not pass core registerWarm into a per-cell card factory. Register once per profile/family/ABI/variant with stable unique ring.rwarm ids; share the material/owner and unregister once at teardown. A future shadow target API would also need an actual shadow pass; accepting a string alone cannot warm depth.',
  '', '## Legacy CITYX tile-key result','',
  'Legacy warmup uses one tile {key:"0,0",x:0,z:0} (js/cityx.js:64). patchCityxDetail (js/cityx_handoff.js) places tile coordinates in uCityxCell, and its key encodes ground/minRadius/maxRadius/anchorCell rather than tile.key. Ring roads/props/signs/mall/lamps keep their legacy materials by the XB8b2 item 4 contract. The ten ring inputs have no such meshes/props where the census says absent; their status is unreachable for these inputs. No tile-specific compile is inferred. Ground cityx-ground-gfx2 remains pending-XB8b2.',
  '', '## GPU / tier evidence','', '| Profile | Env | __hp.tier | __hp.gpu | C0 new | Probes | New |','|---|---|---:|---|---:|---:|---:|',
  ...value.gpuRows.map(p=>`| ${p.profile} | ${p.env} | ${p.tier} | ${p.gpu} | ${p.C0} | ${p.probes} | ${p.newPrograms} |`),
  '', `Live complete: ${value.complete}; four fresh-boot replay proof: ${value.replayComplete}. All asset failures, page errors, original snapshots, registry entries and per-program attribution are retained in live.json. Every browser uses the caller GPU lease, Metal, port 0 and closes its own resources.`,
  '', '## Rerun commands','',
  'Use RB1E=/Users/macstudio/hp-world-work/jobs-out/RB1 and OUT=/Users/macstudio/hp-world-work/jobs-out/RWARM (substitute a new owned evidence directory for future contracts). Run inside one gpulock lease; wrap each command with the job deadline helper.',
  '', '```sh',
  'node tools/qa/gfx/ring_variants.mjs --static --rb1 "$RB1E" --out "$OUT/static"',
  'node tools/qa/gpulock.mjs run -- bash "$OUT/a3.sh"',
  'node tools/qa/gfx/ring_variants.mjs --live --tier 3 --env day --rb1 "$RB1E" --out "$OUT/live-T3-day"',
  'node tools/qa/gfx/ring_variants.mjs --live --tier 3 --env day --rb1 "$RB1E" --out "$OUT/replay-T3-day" --replay docs/gfx/ring_warm.json',
  'node tools/qa/gfx/ring_variants.mjs --merge "$OUT/static" "$OUT/live-T3-day" "$OUT/live-T3-night" "$OUT/live-T2-day" "$OUT/live-T2-night" --json docs/gfx/ring_warm.json --md docs/gfx/RING_WARM.md',
  '```','',
  'Repeat --live for T3/T2 × day/night, merge, then replay the same four fresh boots. After XB8b2 merges, rerun static and the four live/replay lanes with its real ground/material factories. After RS3 merges, rerun with its packed decoder and layouts (vertexAlphas=true); after RS10 merges, rerun real BatchedMesh chunks and batching parameter feeds. Until those implementations exist these rows are conditional/pending, not proofs.',
  '', '## Limits','', ...value.gaps.map(s=>'- '+s+'.'),'',
  'K1_RWARM '+JSON.stringify(value.K1_RWARM),
  'K1 branch evidence: compile component only; a/b-blocked require unwarmable Three internals, warm requires all observed missing programs replayable and >10 ms max or per-cell sum, otherwise none. No K1 c/d or V0a decode/upload verdict.',''];
 return lines.join('\n');
}

function parse(args){
 const o={};for(let i=0;i<args.length;i++){
  const a=args[i];if(['--static','--live'].includes(a))o[a.slice(2)]=true;
  else if(a==='--merge'){o.merge=[];while(args[i+1]&&!args[i+1].startsWith('--'))o.merge.push(args[++i]);}
  else if(['--rb1','--out','--tier','--env','--replay','--json','--md'].includes(a)){if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing value '+a);o[a.slice(2)]=args[++i];}
  else throw Error('Unknown option '+a);
 }
 if(Number(!!o.static)+Number(!!o.live)+Number(!!o.merge)!==1)throw Error('Choose --static, --live or --merge');
 if((o.static||o.live)&&(!o.rb1||!o.out))throw Error('--rb1 and --out required');
 if(o.live&&(!['3','2'].includes(o.tier)||!['day','night'].includes(o.env)))throw Error('--tier 3|2 --env day|night required');
 if(o.merge&&(!o.merge.length||!o.json||!o.md))throw Error('--merge <dirs...> --json <file> --md <file> required');
 return o;
}

export async function main(args=process.argv.slice(2)){
 const o=parse(args);if(o.static)return staticRun(o);if(o.live)return liveRun(o);return mergeRun(o);
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main().catch(error=>{console.error(error.stack??error);process.exitCode=1;});
