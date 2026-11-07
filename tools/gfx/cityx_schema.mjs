import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import MATERIALS from '../../content/gfx/materials.json' with {type:'json'};
export const CITYX_GFX_SCHEMA='hp.gfx.cityx/1';
export const CITYX_GFX_ERROR_CODES=Object.freeze(['ROOT','SCHEMA','MANIFEST','TILE','FILE','HASH','BYTES','COST','DUPLICATE','MISSING','GZIP','PACKING','CELL','TUPLE','FINITE','BUFFER','INDEX','MATERIAL','CARD','PLAN','FULL','NAME']);
const HASH=/^[0-9a-f]{64}$/;
const TYPES=new Map([['Float32Array',4],['Uint8Array',1],['Uint16Array',2],['Uint32Array',4],['Int8Array',1],['Int16Array',2],['Int32Array',4]]);
const LEGACY_KEYS=['key','x','z','buildings','props','junctions','meshes','fronts','alleys','nav'];
const COMPONENTS={position:3,normal:3,uv:2,color:3,aFac:4,aFp:4,aSurf:4,aZeb:2,positions:3,normals:3,uvs:2,colors:3,gfxMat:1,gfxTint:3,gfxAux:4,kitBld:1,cardLayer:1,cardUV:2,cardRect:4,cardMetric:4,kitWin:1,kitWinFB:2,kitNight:4,kitGlow:4,index:1};
const sha=b=>createHash('sha256').update(b).digest('hex');
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const positive=v=>Number.isFinite(v)&&v>=0;
const tuple=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const fail=(errors,code,where)=>{if(errors.length<300)errors.push(code+': '+where);};
const scan=(v,where,errors)=>{
  if(typeof v==='number'&&!Number.isFinite(v))fail(errors,'FINITE',where);
  if(v&&typeof v==='object')for(const [k,x]of Object.entries(v)){
    if(/^(?:business|operator|brand|company|shopName|businessName|name)$/i.test(k))fail(errors,'NAME',where+'.'+k);
    scan(x,where+'.'+k,errors);
  }
};
export function decodeCityxBuffer(v){
  if(!object(v)||!TYPES.has(v.type)||!Number.isInteger(v.size)||v.size<1||typeof v.data!=='string'||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(v.data))throw Error('malformed typed buffer');
  const b=Buffer.from(v.data,'base64'),width=TYPES.get(v.type);
  if(b.length%width||b.length/width%v.size)throw Error('typed tuple alignment');
  const bytes=Uint8Array.from(b);return new globalThis[v.type](bytes.buffer);
}
function buffer(v,key,where,errors){
  try{const a=decodeCityxBuffer(v);if(COMPONENTS[key]!==undefined&&v.size!==COMPONENTS[key])fail(errors,'TUPLE',where);if(!a.every(Number.isFinite))fail(errors,'FINITE',where);return a;}
  catch(e){fail(errors,'BUFFER',where+' '+e.message);return null;}
}
function mesh(c,where,errors,cards=null){
  if(!object(c)){fail(errors,'CELL',where+' mesh object');return;}
  const arrays={};for(const [k,v]of Object.entries(c))if(k in COMPONENTS)arrays[k]=buffer(v,k,where+'.'+k,errors);
  const p=arrays.positions||arrays.position,I=arrays.index,vertices=p?.length/3;
  if(!p||!I)fail(errors,'BUFFER',where+' positions/index required');
  if(I&&(I.length%3||Array.from(I).some(i=>!Number.isInteger(i)||i<0||i>=vertices)))fail(errors,'INDEX',where);
  for(const [k,a]of Object.entries(arrays))if(a&&k!=='index'&&a.length&&a.length/COMPONENTS[k]!==vertices)fail(errors,'TUPLE',where+'.'+k+' vertex count');
  if(c.tris!==undefined&&c.tris!==I?.length/3)fail(errors,'COST',where+' triangle count');
  const bytes=Object.values(arrays).reduce((n,a)=>n+(a?.byteLength||0),0);
  if(c.bytes!==undefined&&c.bytes!==bytes)fail(errors,'COST',where+' decoded byte count');
  if(c.kind&&c.kind!=='lod2'){
    if(!Array.isArray(c.uids))fail(errors,'MATERIAL',where+' uids');
    else{for(const uid of c.uids)if(typeof uid!=='string'||!uid.startsWith('KITCARD/')&&!['flat:metal','flat:glass'].includes(uid)&&!MATERIALS.materials.some(m=>m.uid===uid))fail(errors,'MATERIAL',where+' '+uid);
      if(arrays.gfxMat?.some(n=>n>=c.uids.length))fail(errors,'MATERIAL',where+' material slot');}
  }
  if(c.kind==='card'){
    if(!Array.isArray(c.cardSets)||c.cardSets.length<1||c.cardSets.length>4||c.cardSets.some(s=>!cards?.sets.has(s)))fail(errors,'CARD',where+' sets');
    if(!Array.isArray(c.cardFaces))fail(errors,'CARD',where+' faces');
    else{
      for(const f of c.cardFaces){if(!object(f)||!Array.isArray(f.metric)||f.metric.length!==4||!Array.isArray(f.cells)||!Array.isArray(f.patches)){fail(errors,'CARD',where+' face shape');continue;}
        for(const p of f.patches){const set=cards?.sets.get(c.cardSets?.[p.bank]);if(!Number.isInteger(p.bank)||!Number.isInteger(p.layer)||!set||p.layer<0||p.layer>=set.layers.length)fail(errors,'CARD',where+' patch address');for(const k of ['rect','wet','surface','lum'])if(!Array.isArray(p[k])||p[k].length!==4)fail(errors,'TUPLE',where+' patch '+k);if(!Array.isArray(p.repeat)||p.repeat.length!==2)fail(errors,'TUPLE',where+' patch repeat');}
        for(const w of [...f.cells,...f.displays||[]])for(const [k,n]of Object.entries({fullRect:4,night:4,glow:4,tint:3,fx:4}))if(!Array.isArray(w[k])||w[k].length!==n)fail(errors,'TUPLE',where+' window '+k);
        for(const m of f.materials||[])for(const [k,n]of Object.entries({fullRect:4,albedo:3,wet:4,surface:4}))if(!Array.isArray(m[k])||m[k].length!==n)fail(errors,'TUPLE',where+' flat material '+k);
      }
      if(arrays.cardMetric)for(let i=0;i<arrays.cardMetric.length;i+=4){const v=arrays.cardMetric[i];if(v<-.5&&(!Number.isInteger(-v-1)||-v-1>=c.cardFaces.length))fail(errors,'CARD',where+' face reference');}
    }
  }
}
function lod(value,profile,where,ids,errors,cards){
  if(!object(value)||value.profile!==profile||!Array.isArray(value.entries)){fail(errors,'FULL',where+' LOD payload');return;}
  for(const e of value.entries){if(!object(e)||typeof e.id!=='string'||!Array.isArray(e.ids)||!e.ids.length||e.ids.some(id=>!ids.has(id))||!Array.isArray(e.chunks)||!e.chunks.length){fail(errors,'PLAN',where+' entry identity');continue;}
    for(const c of e.chunks)mesh(c,where+'.'+e.id,errors,cards);
    if(e.tris!==e.chunks.reduce((n,c)=>n+(c.tris||0),0)||e.bytes!==e.chunks.reduce((n,c)=>n+(c.bytes||0),0))fail(errors,'COST',where+' entry count');
  }
}
export function validateCityxCell(cell,{cards=null,full=null}={}){
  const errors=[];if(!object(cell))return {ok:false,errors:['CELL: object required']};
  for(const k of LEGACY_KEYS)if(!(k in cell))fail(errors,'CELL','missing '+k);
  if(Object.keys(cell).some(k=>!LEGACY_KEYS.includes(k)&&k!=='kit'))fail(errors,'CELL','unknown root key');
  if(!Number.isInteger(cell.x)||!Number.isInteger(cell.z)||cell.key!==`${cell.x},${cell.z}`)fail(errors,'TILE','cell identity');
  for(const k of ['buildings','props','junctions','fronts','alleys','nav'])if(!Array.isArray(cell[k]))fail(errors,'CELL',k+' array');
  for(const b of Array.isArray(cell.buildings)?cell.buildings:[]){if(!Array.isArray(b)||b.length!==6||!Array.isArray(b[0])||b[0].length<3||!b.slice(1).every(Number.isFinite))fail(errors,'TUPLE','building');else for(const p of b[0])if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))fail(errors,'TUPLE','footprint');}
  for(const p of Array.isArray(cell.props)?cell.props:[])if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite))fail(errors,'TUPLE','prop');
  for(const f of Array.isArray(cell.fronts)?cell.fronts:[])if(!Array.isArray(f)||f.length!==5||!f.every(Number.isFinite))fail(errors,'TUPLE','front');
  for(const n of Array.isArray(cell.nav)?cell.nav:[])if(!tuple(n,6))fail(errors,'TUPLE','navigation segment');
  for(const a of Array.isArray(cell.alleys)?cell.alleys:[])if(!object(a)||!tuple(a.a,2)||!tuple(a.b,2)||!Number.isFinite(a.id)||!Number.isInteger(a.kind)||!positive(a.w))fail(errors,'TUPLE','alley segment');
  for(const j of Array.isArray(cell.junctions)?cell.junctions:[]){
    if(!object(j)||!['x','z','h','rad'].every(k=>Number.isFinite(j[k]))||!Array.isArray(j.arms)){fail(errors,'TUPLE','junction');continue;}
    for(const a of j.arms)if(!object(a)||!['dx','dz','ox','oz','setback','trim','hw','sw'].every(k=>Number.isFinite(a[k]))||typeof a.c!=='string')fail(errors,'TUPLE','junction arm');
  }
  if(cell.fronts?.length!==cell.buildings?.length)fail(errors,'TUPLE','front count');
  if(!object(cell.meshes))fail(errors,'CELL','meshes');else for(const [k,v]of Object.entries(cell.meshes))mesh(v,'meshes.'+k,errors);
  const kit=cell.kit;
  if(!object(kit)||!Array.isArray(kit.plan)||!Array.isArray(kit.cardKeys))fail(errors,'PLAN','kit plan/cardKeys');
  else{
    const ids=new Set();for(const r of kit.plan){if(!object(r)||typeof r.id!=='string'||ids.has(r.id)||!Number.isInteger(r.fadeIndex)||r.fadeIndex<1||!Number.isInteger(r.buildingIndex)||!cell.buildings?.[r.buildingIndex]||!Number.isFinite(r.height)||!Number.isInteger(r.floors)||r.floors<1||!HASH.test(r.sourceGeometrySha256||''))fail(errors,'PLAN','record');else ids.add(r.id);}
    if(kit.cardKeys.some(k=>!cards?.keys.has(k)))fail(errors,'CARD','unknown card key');
    lod(kit.lod1,'T1','lod1',ids,errors,cards);lod(kit.lod2,'T1','lod2',ids,errors,cards);
    if(full){lod(full.lod1,'T3','FULL',ids,errors,cards);if(JSON.stringify(full.lod1?.entries)===JSON.stringify(kit.lod1?.entries))fail(errors,'FULL','redundant equal T3/T1 payload');}
  }
  scan(cell,'cell',errors);if(full)scan(full,'FULL',errors);return {ok:!errors.length,errors};
}
export function validateCityxGfx(value,{dir=null,deep=true}={}){
  const errors=[];if(!object(value))return {ok:false,errors:['ROOT: object required'],tiles:0};
  if(value.schema!==CITYX_GFX_SCHEMA)fail(errors,'SCHEMA','expected '+CITYX_GFX_SCHEMA);
  if(!Array.isArray(value.tiles)||!object(value.sources)||!object(value.histograms)||!object(value.e6)||!object(value.region))fail(errors,'MANIFEST','tiles/sources/histograms/e6/region');
  if(!HASH.test(value.sources?.csvSha256||''))fail(errors,'HASH','CSV');
  const load=(file,hash,bytes,where)=>{if(!fs.existsSync(path.join(dir,file))){fail(errors,'MISSING',where);return null;}const b=fs.readFileSync(path.join(dir,file));if(sha(b)!==hash)fail(errors,'HASH',where);if(b.length!==bytes)fail(errors,'BYTES',where);try{return JSON.parse(gunzipSync(b));}catch(e){fail(errors,'GZIP',where+' '+e.message);return null;}};
  let cards=null;
  if(deep&&dir){const meta=value.sharedCards;if(!object(meta)||meta.file!=='cards.json.gz'||!HASH.test(meta.sha256||'')||!Number.isInteger(meta.downloadBytes))fail(errors,'CARD','shared catalogue');else{const raw=load(meta.file,meta.sha256,meta.downloadBytes,'cards');if(raw?.schema!=='hp.gfx.kitcards/1'||!Array.isArray(raw.sets)||raw.sets.some(s=>!object(s)||typeof s.id!=='string'||!Array.isArray(s.layers)||s.layers.some(l=>!object(l)||typeof l.key!=='string')))fail(errors,'CARD','catalogue shape');else{const sets=new Map(raw.sets.map(s=>[s.id,s]));for(const [id,m]of Object.entries(raw.runtime?.sets||{})){const depth=m?.albedoA?.depth;if(!Number.isInteger(depth)||depth<1||depth>65536)fail(errors,'CARD','runtime depth');else sets.set(id,{layers:Array(depth).fill(null)});}cards={sets,keys:new Set(raw.sets.flatMap(s=>s.layers.map(l=>l.key)))};}}}
  if(deep&&dir&&value.sharedCards?.file==='cards.json.gz'&&fs.existsSync(path.join(dir,'cards.json.gz'))){try{const c=JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,'cards.json.gz'))));if(c.runtime){for(const maps of Object.values(c.runtime.sets||{}))for(const im of Object.values(maps)){const a=buffer(im.data,'texture','cards.runtime',errors);if(!Number.isInteger(im.width)||!Number.isInteger(im.height)||!Number.isInteger(im.depth)||im.width<1||im.height<1||im.depth<1||a?.length!==im.width*im.height*im.depth*4)fail(errors,'CARD','runtime texture shape');}for(const [key,set,layer]of c.runtime.addresses||[])if(!cards?.keys.has(key)||!cards.sets.has(set)||!Number.isInteger(layer)||layer<0||layer>=cards.sets.get(set).layers.length)fail(errors,'CARD','runtime address');}}catch(e){fail(errors,'CARD','runtime catalogue '+e.message);}}
  const seen=new Set(),tiles=Array.isArray(value.tiles)?value.tiles:[];
  for(const t of tiles){if(!object(t)){fail(errors,'TILE','object');continue;}
    if(!Number.isInteger(t.x)||!Number.isInteger(t.z)||t.key!==`${t.x},${t.z}`)fail(errors,'TILE',String(t.key));
    const validFile=typeof t.file==='string'&&t.file===`${t.x}_${t.z}.json.gz`;
    if(!validFile)fail(errors,'FILE',String(t.file));
    if(!HASH.test(t.sha256||''))fail(errors,'HASH',String(t.file));if(!Number.isInteger(t.downloadBytes)||t.downloadBytes<0)fail(errors,'BYTES',String(t.file));
    if(!Array.isArray(t.tierCosts)||t.tierCosts.length!==4||!object(t.profileCosts))fail(errors,'COST',String(t.file));
    for(const c of [...(Array.isArray(t.tierCosts)?t.tierCosts:[]),...Object.values(t.profileCosts||{})])if(!object(c)||!['triangles','bytes','calls'].every(k=>positive(c[k])))fail(errors,'COST',String(t.file));
    if(!['T3','T2','T2M','T1','T0'].every(k=>t.profileCosts?.[k]))fail(errors,'COST','profiles');
    if(seen.has(t.file))fail(errors,'DUPLICATE',t.file);seen.add(t.file);
    const fullValid=!t.fullFile||t.fullFile===`${t.x}_${t.z}.full.json.gz`&&HASH.test(t.fullSha256||'')&&Number.isInteger(t.fullBytes)&&t.fullBytes>=0;
    if(!fullValid)fail(errors,'FULL','metadata');
    if(deep&&dir&&validFile&&fullValid){const doc=load(t.file,t.sha256,t.downloadBytes,t.file);if(!doc)continue;let cell,full;try{cell=decodeCityxDocument(doc);}catch(e){fail(errors,'PACKING',t.file+' '+e.message);continue;}
      if(t.fullFile){const fd=load(t.fullFile,t.fullSha256,t.fullBytes,t.fullFile);if(fd)try{full=decodeCityxDocument(fd,doc);}catch(e){fail(errors,'PACKING',t.fullFile+' '+e.message);}}
      errors.push(...validateCityxCell(cell,{cards,full}).errors.map(e=>t.file+' '+e));
    }
  }
  scan(value,'root',errors);return {ok:errors.length===0,errors,tiles:tiles.length};
}
// Lossless wire packing. The public decoder restores the exact typed-buffer
// bytes (including signed zero); a FULL file may reference its LITE dictionary.
export function cityxPacker(){
  const buffers=[],faces=[],entries=[],bufferIds=new Map(),faceIds=new Map(),entryIds=new Map();
  const intern=(value,list,ids)=>{const key=JSON.stringify(value);let i=ids.get(key);if(i===undefined){i=list.length;list.push(value);ids.set(key,i);}return i;};
  const visit=(v,key='')=>{
    if(!v||typeof v!=='object')return v;
    if(v.type&&typeof v.data==='string'&&Number.isInteger(v.size))return {$buffer:intern(v,buffers,bufferIds)};
    if(key==='cardFaces')return {$faces:intern(v,faces,faceIds)};
    if(key==='entries'&&Array.isArray(v))return v.map(e=>({$entry:intern(visit(e),entries,entryIds)}));
    if(Array.isArray(v))return v.map(x=>visit(x));
    return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visit(x,k)]));
  };
  const document=(value,base={buffers:0,faces:0})=>{
    const data=visit(value),bufferRows=buffers.slice(base.buffers).map(v=>{
      const width=TYPES.get(v.type),bytes=Buffer.from(v.data,'base64'),n=bytes.length/width,out=Buffer.alloc(bytes.length);
      for(let k=0;k<width;k++)for(let i=0;i<n;i++)out[k*n+i]=bytes[i*width+k]^(i>=v.size?bytes[(i-v.size)*width+k]:0);
      return {...v,data:out.toString('base64'),codec:'xor-shuffle/1'};
    });
    return {encoding:'hp.gfx.cityx.pack/1',base,data,buffers:bufferRows,faces:faces.slice(base.faces),entries:entries.slice(base.entries||0)};
  };
  return {document,counts:()=>({buffers:buffers.length,faces:faces.length,entries:entries.length})};
}
export function decodeCityxDocument(document,base=null){
  if(document?.encoding!=='hp.gfx.cityx.pack/1')return document;
  const b=base?.encoding==='hp.gfx.cityx.pack/1'?base:null;
  if(!document.base||!Number.isInteger(document.base.buffers)||!Number.isInteger(document.base.faces)||document.base.buffers<0||document.base.faces<0)throw Error('packing: invalid base counts');
  if(document.base.buffers!==(b?.buffers.length||0)||document.base.faces!==(b?.faces.length||0))throw Error('packing: base dictionary mismatch');
  if((document.base.entries||0)!==(b?.entries?.length||0)||!Number.isInteger(document.base.entries||0)||(document.base.entries||0)<0||document.entries!==undefined&&!Array.isArray(document.entries))throw Error('packing: entry dictionary mismatch');
  if(!Array.isArray(document.buffers)||!Array.isArray(document.faces))throw Error('packing: dictionary shape');
  const buffers=[...(b?.buffers||[]),...document.buffers].map(v=>{
    if(!TYPES.has(v?.type)||!Number.isInteger(v.size)||v.size<1||v.codec!=='xor-shuffle/1'||typeof v.data!=='string'||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(v.data))throw Error('packing: malformed buffer');
    const width=TYPES.get(v.type),bytes=Buffer.from(v.data,'base64');if(bytes.length%width)throw Error('packing: byte alignment');
    const n=bytes.length/width,out=Buffer.alloc(bytes.length);
    for(let k=0;k<width;k++)for(let i=0;i<n;i++)out[i*width+k]=bytes[k*n+i]^(i>=v.size?out[(i-v.size)*width+k]:0);
    const {codec,...rest}=v;return {...rest,data:out.toString('base64')};
  }),faces=[...(b?.faces||[]),...document.faces],entries=[...(b?.entries||[]),...(document.entries||[])];
  const active=new Set();
  const visit=v=>{
    if(!v||typeof v!=='object')return v;
    if('$entry' in v){const i=v.$entry;if(Object.keys(v).length!==1||!Number.isInteger(i)||i<0||i>=entries.length||active.has(i))throw Error('packing: invalid $entry reference');active.add(i);const e=visit(entries[i]);active.delete(i);return e;}
    for(const [key,list]of [['$buffer',buffers],['$faces',faces]])if(key in v){if(Object.keys(v).length!==1||!Number.isInteger(v[key])||v[key]<0||v[key]>=list.length)throw Error('packing: invalid '+key+' reference');return list[v[key]];}
    return Array.isArray(v)?v.map(visit):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visit(x)]));
  };return visit(document.data);
}
