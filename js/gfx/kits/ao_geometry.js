// Inert, worker-safe AO geometry/ownership. Uses the kit interpreter and its cleanup.
import {normalizeKit,expandModule} from './dialects.js';
import {assembleBuilding,primitiveFaces,triangulate} from './assemble.js';
import {disjointFaces} from './lod0.js';
import {assemble as assembleShop,slotFamily} from './shopfront.js';

export const aoCompare=(a,b)=>a<b?-1:a>b?1:0;
export const aoSub=(a,b)=>a.map((x,i)=>x-b[i]);
export const aoDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const aoCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function aoUnit(a) { const l=Math.sqrt(aoDot(a,a)); if(!(l>0)||!Number.isFinite(l)) throw Error('Invalid AO normal'); return a.map(x=>x/l); }
const finiteVector=p=>Array.isArray(p)&&p.length===3&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e7);
export function canonicalAOJSON(value) {
 function stable(v) {
  if(v===null||typeof v==='string'||typeof v==='boolean') return v;
  if(typeof v==='number'&&Number.isFinite(v)) return v===0?0:v;
  if(Array.isArray(v)) return v.map(stable);
  if(v&&Object.getPrototypeOf(v)===Object.prototype) return Object.fromEntries(Object.keys(v).sort(aoCompare).map(k=>[k,stable(v[k])]));
  throw Error('Non-canonical AO value');
 }
 return JSON.stringify(stable(value));
}
export async function aoSHA256(text) {
 const bytes=typeof text==='string'?new TextEncoder().encode(text):text;
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
export function aoFaceTriangles(face) {
 const axis=face.normal.map(Math.abs).indexOf(Math.max(...face.normal.map(Math.abs))),axes=[0,1,2].filter(i=>i!==axis);
 return triangulate(face.positions.map(p=>axes.map(i=>p[i]))).filter(t=>{
  const [a,b,c]=t.map(i=>face.positions[i]),n=aoCross(aoSub(b,a),aoSub(c,a));return aoDot(n,n)>1e-16;
 });
}

/** Only a rigid LOCAL metre descriptor is canonical. World frames, paint,
 * addresses and hours are deliberately not descriptor fields. No rounding.
 */
export function canonicalAOModule(module) {
 for(const k of ['family','module','profile','state']) if(typeof module?.[k]!=='string'||!module[k]||module[k].length>256) throw Error('Invalid AO '+k);
 if(!['T3','T2','T2M','T1','T0'].includes(module.profile)) throw Error('Invalid AO profile');
 if(!Array.isArray(module.receiverFaces)||module.receiverFaces.length>4096||
  !Array.isArray(module.occluderTriangles)||module.occluderTriangles.length>65536) throw Error('AO geometry capacity');
 const ids=new Set(),receiverFaces=module.receiverFaces.map(f=>{
  if(typeof f.id!=='string'||!f.id||f.id.length>512||ids.has(f.id)) throw Error('Invalid/duplicate AO receiver');ids.add(f.id);
  if(!Array.isArray(f.positions)||f.positions.length<3||f.positions.length>256||!f.positions.every(finiteVector)||!finiteVector(f.normal)) throw Error('Invalid AO face');
  if(Math.abs(aoDot(f.normal,f.normal)-1)>1e-6) throw Error('AO normal must be unit length');
  if(f.positions.some(p=>Math.abs(aoDot(aoSub(p,f.positions[0]),f.normal))>1e-7)) throw Error('AO face must be planar');
  const face={id:f.id,positions:f.positions.map(p=>[...p]),normal:[...f.normal]};
  if(!aoFaceTriangles(face).length) throw Error('Degenerate AO receiver');return face;
 }).sort((a,b)=>aoCompare(a.id,b.id));
 const occluderTriangles=module.occluderTriangles.map(t=>{
  if(!Array.isArray(t)||t.length!==3||!t.every(finiteVector)) throw Error('Invalid AO occluder');
  // Rays are two-sided; sorting the three vertices removes winding/start ties.
  return t.map(p=>[...p]).sort((a,b)=>aoCompare(canonicalAOJSON(a),canonicalAOJSON(b)));
 }).sort((a,b)=>aoCompare(canonicalAOJSON(a),canonicalAOJSON(b)));
 return canonicalAOJSON({family:module.family,module:module.module,profile:module.profile,state:module.state,receiverFaces,occluderTriangles});
}

export function normalizeAOConfig(config) {
 const defaults={rays:256,maxDistanceM:1,epsilonM:1e-5,seed:17,chartSize:32,representation:'atlas-r8'};
 const settings={...defaults,...config};
 for(const k of Object.keys(settings)) if(!(k in defaults)) throw Error('Unknown AO setting '+k);
 if(!Number.isSafeInteger(settings.rays)||settings.rays<1||settings.rays>16384||
  !Number.isSafeInteger(settings.seed)||settings.seed<0||settings.seed>4294967295||
  !Number.isInteger(settings.chartSize)||settings.chartSize<2||settings.chartSize>128||
  !Number.isFinite(settings.epsilonM)||settings.epsilonM<=0||
  !Number.isFinite(settings.maxDistanceM)||settings.maxDistanceM<=settings.epsilonM||settings.maxDistanceM>100||
  !['atlas-r8','vertex-u8'].includes(settings.representation)) throw Error('Invalid AO config');
 return JSON.parse(canonicalAOJSON(settings));
}

/** Smallest |normal| reference axis (X,Y,Z ties), then cross(ref,n).
 * Used for BOTH charts and the cosine hemisphere. No trig or exponentiation.
 */
export function aoTangentFrame(normal) {
 let axis=0;for(let i=1;i<3;i++) if(Math.abs(normal[i])<Math.abs(normal[axis])) axis=i;
 const ref=[0,0,0];ref[axis]=1;const u=aoUnit(aoCross(ref,normal)),v=aoUnit(aoCross(normal,u));return {u,v};
}
export function aoFaceChart(face) {
 const {u,v}=aoTangentFrame(face.normal),origin=face.positions[0],points=face.positions.map(p=>[aoDot(aoSub(p,origin),u),aoDot(aoSub(p,origin),v)]);
 const min=[0,1].map(i=>Math.min(...points.map(p=>p[i]))),max=[0,1].map(i=>Math.max(...points.map(p=>p[i]))),span=max.map((x,i)=>x-min[i]);
 if(span.some(x=>!(x>0))) throw Error('Invalid AO chart extent');
 return {origin:[...origin],u,v,min,span};
}
export function aoChartPoint(chart,u,v) {
 const x=chart.min[0]+u*chart.span[0],y=chart.min[1]+v*chart.span[1];
 return chart.origin.map((p,i)=>p+chart.u[i]*x+chart.v[i]*y);
}
export function aoBarycentric(point,a,b,c,tolerance=1e-7) {
 const u=aoSub(b,a),v=aoSub(c,a),p=aoSub(point,a),uu=aoDot(u,u),uv=aoDot(u,v),vv=aoDot(v,v),pu=aoDot(p,u),pv=aoDot(p,v),den=uu*vv-uv*uv;
 if(!(den>0)) return null;
 const y=(vv*pu-uv*pv)/den,z=(uu*pv-uv*pu)/den,x=1-y-z;
 return x>=-tolerance&&y>=-tolerance&&z>=-tolerance?[x,y,z]:null;
}
export function aoFaceWeights(face,point,tolerance=1e-7) {
 if(Math.abs(aoDot(aoSub(point,face.positions[0]),face.normal))>tolerance) return null;
 for(const indices of aoFaceTriangles(face)) { const weights=aoBarycentric(point,...indices.map(i=>face.positions[i]),tolerance);if(weights)return {indices,weights}; }
 return null;
}
export function aoNearestFacePoint(face,point) {
 if(aoFaceWeights(face,point,1e-10)) return point;
 let best=Infinity,result=null;
 for(let i=0;i<face.positions.length;i++) {
  const a=face.positions[i],b=face.positions[(i+1)%face.positions.length],d=aoSub(b,a),l=aoDot(d,d);
  const t=l?Math.max(0,Math.min(1,aoDot(aoSub(point,a),d)/l)):0,q=a.map((x,j)=>x+d[j]*t),delta=aoSub(q,point),distance=aoDot(delta,delta);
  if(distance<best){best=distance;result=q;}
 }
 return result;
}
export function aoBytes(text) {
 if(typeof text!=='string'||text.length>24*1024*1024||text.length%4||/[^A-Za-z0-9+/=]/.test(text)||text.slice(0,-2).includes('=')) throw Error('Invalid AO base64');
 let raw;try{raw=atob(text);}catch{throw Error('Invalid AO base64');}
 if(btoa(raw)!==text)throw Error('Non-canonical AO base64');return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
const deepFreeze=o=>{if(o&&typeof o==='object'){for(const v of Object.values(o))deepFreeze(v);Object.freeze(o);}return o;};
const validated=new WeakMap();
const HASH=/^[a-f0-9]{64}$/;
/** Validate a detached copy, bind current sources/config/shape expectations, then
 * freeze it. The mapper accepts ONLY this copy. No mutation can bypass the digest.
 */
export async function validateAOCatalog(data,{kitGeometry,config,sources,modules}={}) {
 if(data?.schema!=='hp.kit-ao/1'||!HASH.test(data.kitGeometry)||!HASH.test(data.payloadSha256)) throw Error('Invalid AO catalogue/source digest');
 const text=canonicalAOJSON(data),copy=JSON.parse(text),payload={...copy};delete payload.payloadSha256;
 if(await aoSHA256(canonicalAOJSON(payload))!==copy.payloadSha256) throw Error('AO payload digest mismatch');
 const settings=normalizeAOConfig(copy.config);
 if(canonicalAOJSON(settings)!==canonicalAOJSON(copy.config)||copy.representation!==settings.representation) throw Error('Invalid AO config/representation');
 if(kitGeometry!==undefined&&kitGeometry!==copy.kitGeometry) throw Error('Stale AO kitGeometry');
 if(config!==undefined&&canonicalAOJSON(normalizeAOConfig(config))!==canonicalAOJSON(settings)) throw Error('Stale AO config');
 if(sources!==undefined&&canonicalAOJSON(sources)!==canonicalAOJSON(copy.sources)) throw Error('Stale AO sources');
 if(!copy.sources||!Array.isArray(copy.modules)||!copy.modules.length||copy.modules.length>4096) throw Error('Invalid AO catalogue capacity');
 const receiverCount=copy.modules.reduce((n,m)=>n+(Array.isArray(m.receivers)?m.receivers.length:8193),0),tile=settings.chartSize+2;
 if(receiverCount>8192)throw Error('AO receiver capacity');
 let columns=1;while(columns*columns<receiverCount+1)columns++;
 let pixels=null;
 if(copy.representation==='atlas-r8') {
  const a=copy.atlas;
  if(!a||!Number.isInteger(a.width)||!Number.isInteger(a.height)||a.width<4||a.height<4||a.width>4096||a.height>4096||
   a.channels!==1||a.encoding!=='base64'||a.filter!=='linear'||a.mipmaps!==false||a.gutter!==1) throw Error('Invalid AO atlas');
  pixels=aoBytes(a.data);if(pixels.length!==a.width*a.height||canonicalAOJSON(a.neutralUV)!==canonicalAOJSON([1.5/a.width,1.5/a.height])) throw Error('Invalid AO atlas/neutral');
  if(a.width!==Math.max(4,columns*tile)||a.height!==Math.max(4,Math.ceil((receiverCount+1)/columns)*tile))throw Error('AO atlas packing capacity');
  for(let y=0;y<tile;y++)for(let x=0;x<tile;x++)if(pixels[y*a.width+x]!==255)throw Error('AO neutral texel must be 255');
 } else if(copy.atlas!==undefined) throw Error('Vertex AO must not allocate an atlas');
 const signatures=new Map(),keys=new Set();let previousKey='',chartIndex=1;
 for(const entry of copy.modules) {
  if(!HASH.test(entry.key)||keys.has(entry.key)||typeof entry.signature!=='string') throw Error('Invalid AO module key');keys.add(entry.key);
  if(aoCompare(previousKey,entry.key)>=0)throw Error('Non-canonical AO module order');previousKey=entry.key;
  const module=JSON.parse(entry.signature),signature=canonicalAOModule(module);
  if(signature!==entry.signature||await aoSHA256(signature)!==entry.key) throw Error('Stale AO geometry');
  const lookupKey=await aoSHA256(canonicalAOJSON({schema:copy.schema,kitGeometry:copy.kitGeometry,geometry:entry.key,config:settings}));
  if(entry.lookupKey!==lookupKey)throw Error('Stale AO lookup identity');
  for(const k of ['family','module','profile','state']) if(module[k]!==entry[k])throw Error('AO metadata mismatch');
  if(!Array.isArray(entry.receivers)||entry.receivers.length!==module.receiverFaces.length)throw Error('AO receiver mismatch');
  for(let i=0;i<entry.receivers.length;i++) {
   const receiver=entry.receivers[i],face=module.receiverFaces[i];if(receiver.id!==face.id)throw Error('AO receiver ownership mismatch');
   if(copy.representation==='vertex-u8') { if(aoBytes(receiver.values).length!==face.positions.length)throw Error('AO vertex length'); }
   else {
    const rect=receiver.rect;if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isInteger))throw Error('Invalid AO rect');
    const [x,y,w,h]=rect,a=copy.atlas;if(x<1||y<1||w!==settings.chartSize||h!==settings.chartSize||x+w>=a.width||y+h>=a.height)throw Error('AO atlas capacity/rect');
    if(x!==(chartIndex%columns)*tile+1||y!==Math.floor(chartIndex/columns)*tile+1)throw Error('AO rect overlap/packing order');chartIndex++;
    for(let j=-1;j<=h;j++)for(let i=-1;i<=w;i++)if(i===-1||i===w||j===-1||j===h) {
     const actual=pixels[(y+j)*a.width+x+i],edge=pixels[(y+Math.max(0,Math.min(h-1,j)))*a.width+x+Math.max(0,Math.min(w-1,i))];
     if(actual!==edge)throw Error('Invalid AO gutter');
    }
    if(canonicalAOJSON(receiver.localUV)!==canonicalAOJSON(aoFaceChart(face)))throw Error('Stale AO chart');
   }
  }
  signatures.set(signature,{entry,module});
 }
 if(modules)for(const module of modules)if(!signatures.has(canonicalAOModule(module)))throw Error('Stale AO geometry expectation');
 deepFreeze(copy);validated.set(copy,{pixels,signatures});return copy;
}

export function sampleAOReceiver(catalog,entry,receiver,point,tolerance=1e-7) {
 const state=validated.get(catalog);if(!state)throw Error('AO catalogue must be validated');
 const module=state.signatures.get(entry.signature)?.module,face=module?.receiverFaces.find(f=>f.id===receiver.id);if(!face)return 1;
 if(catalog.representation==='vertex-u8') {
  const bary=aoFaceWeights(face,point,tolerance),bytes=aoBytes(receiver.values);return bary?Math.max(0,Math.min(1,bary.indices.reduce((v,i,j)=>v+bytes[i]*bary.weights[j],0)/255)):1;
 }
 const a=catalog.atlas,bary=aoFaceWeights(face,point);if(!bary)return 1;
 // Quantize actual source-vertex attributes BEFORE interpolation, as a GPU
 // varying would. Quantizing the validation point itself would hide this cost.
 const coordinates=bary.indices.map(i=>aoReceiverUV(catalog,receiver,face.positions[i]).map(v=>v/65535));
 const uv=[0,1].map(k=>coordinates.reduce((sum,p,i)=>sum+p[k]*bary.weights[i],0));
 const px=uv[0]*a.width-.5,py=uv[1]*a.height-.5,ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy;
 const at=(u,v)=>state.pixels[Math.max(0,Math.min(a.height-1,v))*a.width+Math.max(0,Math.min(a.width-1,u))];
 return ((at(ix,iy)*(1-fx)+at(ix+1,iy)*fx)*(1-fy)+(at(ix,iy+1)*(1-fx)+at(ix+1,iy+1)*fx)*fy)/255;
}
export function aoReceiverUV(catalog,receiver,point) {
 const a=catalog.atlas,c=receiver.localUV,d=aoSub(point,c.origin),[x,y,w,h]=receiver.rect;
 return [(x+.5+Math.max(0,Math.min(1,(aoDot(d,c.u)-c.min[0])/c.span[0]))*(w-1))/a.width,
  (y+.5+Math.max(0,Math.min(1,(aoDot(d,c.v)-c.min[1])/c.span[1]))*(h-1))/a.height].map(v=>Math.floor(v*65535+.5));
}

const worldToLocal=(p,frame)=>{const d=aoSub(p,frame.origin);return [aoDot(d,frame.u),d[1],aoDot(d,frame.out)];};
export const aoToLocal=worldToLocal;
/** Place an authoritative local extraction AFTER canonicalization. Reusing its
 * exact descriptor avoids trying to undo floating-point world transforms by
 * rounding coordinates. Kit assembly frames are horizontal (world Y is up).
 */
export function placeAOAssembly(prepared,frame) {
 if(!finiteVector(frame?.origin)||!finiteVector(frame.u)||!finiteVector(frame.out)||
  Math.abs(aoDot(frame.u,frame.u)-1)>1e-12||Math.abs(aoDot(frame.out,frame.out)-1)>1e-12||
  Math.abs(aoDot(frame.u,frame.out))>1e-12||frame.u[1]!==0||frame.out[1]!==0)throw Error('AO placement must be rigid');
 const vector=p=>[frame.u[0]*p[0]+frame.out[0]*p[2],p[1],frame.u[2]*p[0]+frame.out[2]*p[2]],point=p=>vector(p).map((x,i)=>x+frame.origin[i]);
 return {...prepared,occurrences:prepared.occurrences.map(o=>({...o,frame:{origin:point(o.frame.origin),u:vector(o.frame.u),out:vector(o.frame.out)}})),
  cleanWorld:prepared.cleanWorld.map(f=>({...f,vertices:f.vertices.map(point),normal:vector(f.normal)}))};
}
function faceArea(f) {
 const n=f.normal,axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),axes=[0,1,2].filter(i=>i!==axis),o=f.vertices[0];
 return Math.abs(f.vertices.reduce((s,a,i)=>{const b=f.vertices[(i+1)%f.vertices.length];return s+(a[axes[0]]-o[axes[0]])*(b[axes[1]]-o[axes[1]])-(b[axes[0]]-o[axes[0]])*(a[axes[1]]-o[axes[1]]);},0)/2);
}
const sortOwnership=faces=>faces.sort((a,b)=>Number(b.part?.matRef==='sign')-Number(a.part?.matRef==='sign')||Number(!!b.part)-Number(!!a.part)||(a.part&&b.part?faceArea(b)-faceArea(a):0));
function policies(part,family,openingKeys) {
 const row=part.material?.row||{},ref=String(part.matRef||''),opacity=part.opacity??part.source?.opacity??1;
 const preview=part.shape==='plane'&&(/balcony|balconette|loggia/.test(part.module||'')&&['cut','glass'].includes(row.renderClass)||
  family==='port_warehouse'&&ref==='$cladMat'&&row.renderClass==='roof'||ref==='f6.trim.doors');
 const emit=part.night||part.material?.emit||row.renderClass==='emit'||preview||
  part.plugin&&(part.emitNight==='backlit'||part.emitNight==='$bladeLit'&&part.shopBladeLit||part.mod==='sign_band'&&part.shape==='plane'&&part.shopFloods);
 const excluded=openingKeys.has(part.key)&&part.shape==='plane';
 const glass=row.renderClass==='glass'||/glass/.test(ref),cut=row.renderClass==='cut'||ref==='cut'||part.source?.alphaTest>0||row.alphaMeaning==='coverage';
 const opaque=!excluded&&opacity>=1&&!glass&&!cut&&row.renderClass!=='decal'&&(!emit||part.shape==='box');
 return {emit:!!emit,excluded,opaque,diagnostic:excluded?'opening-token-neutral'+(cut?';cutout-excluded-no-exact-opacity':glass?';transparent-glass-excluded':''):glass?'transparent-glass-excluded':cut?'cutout-excluded-no-exact-opacity':opacity<1?'transparent-opacity-excluded':emit?'emissive-receiver-neutral':null};
}

/** Capture actual assembled parts (including D3 helper expansion and cap pruning).
 * `moduleAliases` is ONLY an explicit engineering fixture route, recorded by CLI;
 * it never changes source JSON or a runtime selector. Each occurrence owns its
 * rigid frame; parts of other occurrences and the building shell cannot occlude.
 */
export function extractAOModules(input,{moduleAliases={},onlyModules}={}) {
 const {kitRaw,profile='T3',state='closed'}=input,norm=input.kitNorm||normalizeKit(kitRaw);
 const assembly=input.assembly||assembleBuilding({...input,kitNorm:norm}),openingKeys=new Set((assembly.emit||[]).filter(p=>p.openingKey).map(p=>p.openingKey));
 const groups=new Map(),partOwners=new Map(),diagnostics=[];
 for(const part of assembly.parts) {
  const logical=moduleAliases[part.module]||part.module;
  if(onlyModules&&!onlyModules.includes(logical))continue;
  const marker=part.plugin?'shop:'+part.bay:part.module&&part.key.indexOf(':'+part.module+':');
  const occurrence=part.plugin?marker:typeof marker==='number'&&marker>=0?part.key.slice(0,marker)+':'+part.module:null;
  if(!occurrence||!part.frame){diagnostics.push({key:part.key,reason:'unsupported-occurrence-frame'});continue;}
  let group=groups.get(occurrence);
  if(!group){group={id:occurrence,family:part.plugin?'D3-K':kitRaw.family,module:part.plugin?part.plugin:logical,parts:[],frame:{origin:[...part.centre],u:[...part.frame.u],out:[...part.frame.out]},sourceFrame:part.frame};groups.set(occurrence,group);}
  group.parts.push(part);partOwners.set(part.key,group);
 }
 const occurrences=[];
 for(const group of groups.values()) {
  const localFaces=[],sourceFaces=new Map(),expandedParts=new Map(),sourceCentres=new Map(),sourceSizes=new Map();
  if(group.parts[0].plugin) {
   const slot=assembly.slots.find(s=>s.index===group.parts[0].bay||s.plugin===group.parts[0].plugin&&s.pick===group.parts[0].pick)||assembly.slots[group.parts[0].bay];
   if(slot)for(const sourceProfile of [profile,'T1'])for(const p of assembleShop(slot.vars,slot.plugin,{profile:sourceProfile,state,pick:slot.pick,family:slotFamily(kitRaw.family)}).parts) {
    const key='shop:'+group.parts[0].bay+':'+p.key;if(!expandedParts.has(key))expandedParts.set(key,p);
   }
  } else if(norm.modules[group.parts[0].module]) {
   const prefix=group.id+':';for(const p of expandModule(norm,group.parts[0].module,group.parts[0].vars,profile,state))expandedParts.set(prefix+p.key,p);
  }
  for(const part of group.parts) {
   const expanded=expandedParts.get(part.key);
   if(!expanded||!expanded.centre)continue;
   const centre=[...expanded.centre],size=[...expanded.size];
   // Read the POST-assembly shape, using the original public expansion's exact
   // local numbers. These two source-preserving centre changes are explicitly
   // made by assembleBuilding before its rigid world transform.
   if(!part.plugin&&part.shape==='plane'&&expanded.shape==='box'){centre[2]+=(size[2]||0)/2;size.length=2;}
   if(!part.plugin&&profile==='T1'&&part.mode===3&&part.shape==='plane')centre[2]=0;
   // The assembler computes a clipped extent as (offset+right)-(offset+left),
   // even when no source boundary was clipped. Recognize only its floating
   // forward-error envelope and restore the EXACT expanded source number. This
   // is source-labelled arithmetic, not a coordinate rounding/bucketing grid.
   // A different declared size still has a different exact expanded number.
   const bound=32*Number.EPSILON*Math.max(1,...part.centre.map(Math.abs),...size.map(Math.abs));
   if(size.length!==part.size.length||size.some((x,i)=>Math.abs(x-part.size[i])>bound)) {
    // A clipped opening's exact receiver is kept below. Its changed dimensions
    // cannot reuse an unclipped key; never round a world inverse into one.
    diagnostics.push({key:part.key,reason:'clipped-dimension-in-authoritative-assembly-frame'});
    continue;
   }
   sourceCentres.set(part.key,centre);sourceSizes.set(part.key,size);
  }
  const sourceAnchor=sourceCentres.get(group.parts[0].key);
  for(const part of group.parts) {
   const policy=policies(part,kitRaw.family,openingKeys);
   if(policy.diagnostic)diagnostics.push({key:part.key,reason:policy.diagnostic});
   if(policy.excluded)continue;
   const suffix=part.plugin?part.key.slice(('shop:'+part.bay+':').length):part.key.slice(group.id.length+1);
   const sourceID=group.module+':'+suffix.replace(part.module+':','');
   const centre=sourceAnchor&&sourceCentres.has(part.key)?aoSub(sourceCentres.get(part.key),sourceAnchor):worldToLocal(part.centre,group.frame);
   const local={...part,centre,size:sourceSizes.get(part.key)||part.size,frame:undefined};
   primitiveFaces(local).forEach((f,i)=>{
    const source=sourceID+'/face:'+i;sourceFaces.set(part.key+'/'+i,source);
    localFaces.push({...f,aoSource:source,aoPolicy:policy});
   });
  }
  // The shell's explicit reveal polygons belong to the opening that produced
  // them. Match its recorded opening rectangle and module, never a nearby point.
  const revealFaces=[];
  for(const wall of assembly.walls||[])for(const opening of wall.openings||[]) {
   if(opening.module!==group.parts[0].module||wall.edge!==group.sourceFrame.edge)continue;
   const owner=group.parts.find(p=>openingKeys.has(p.key)&&(()=>{
    const c=worldToLocal(p.centre,group.sourceFrame);return Math.abs(c[0]-(opening.x0+opening.x1)/2)<1e-7&&Math.abs(c[1]-(opening.y0+opening.y1)/2)<1e-7;
   })());
   if(!owner)continue;
   for(const [i,f]of assembly.faces.entries()) {
    if(!f.reveal||f.edge!==wall.edge)continue;
    const P=f.vertices.map(p=>worldToLocal(p,group.sourceFrame));
    if(!P.every(p=>p[0]>=opening.x0-1e-7&&p[0]<=opening.x1+1e-7&&p[1]>=opening.y0-1e-7&&p[1]<=opening.y1+1e-7))continue;
    let n=[aoDot(f.normal,group.frame.u),f.normal[1],aoDot(f.normal,group.frame.out)],vertices=f.vertices.map(p=>worldToLocal(p,group.frame));
    const openingCentre=sourceCentres.get(owner.key),openingSize=sourceSizes.get(owner.key);
    if(sourceAnchor&&openingCentre) {
     // The actual reveal vertices have exact source labels: opening left/right,
     // bottom/top, outer/rear. Recover those authored coordinates, rather than
     // rounding inverse world numbers. This also retains clipping dimensions.
     const depth=Math.max(wall.thickness,-openingCentre[2]);
     vertices=P.map(p=>[
      openingCentre[0]+(Math.abs(p[0]-opening.x0)<Math.abs(p[0]-opening.x1)?-openingSize[0]/2:openingSize[0]/2)-sourceAnchor[0],
      openingCentre[1]+(Math.abs(p[1]-opening.y0)<Math.abs(p[1]-opening.y1)?-openingSize[1]/2:openingSize[1]/2)-sourceAnchor[1],
      (Math.abs(p[2])<Math.abs(p[2]+opening.inset)?0:-depth)-sourceAnchor[2],
     ]);
     // Upstream reveal normals are exactly +/-frame.u or +/-UP.
     n=Math.abs(n[0])>Math.abs(n[1])?[n[0]<0?-1:1,0,0]:[0,n[1]<0?-1:1,0];
    }
    const source=group.module+'/reveal:'+revealFaces.length;
    localFaces.push({...f,vertices,normal:n,aoSource:source,aoPolicy:{opaque:true,emit:false}});revealFaces.push({assemblyIndex:i,source});
   }
  }
  const clean=disjointFaces(sortOwnership(localFaces)),counts=new Map(),receiverFaces=[],occluderTriangles=[],cleanSources=[];
  for(const f of clean.faces) {
   const count=counts.get(f.aoSource)||0;counts.set(f.aoSource,count+1);
   const receiver={id:f.aoSource+'/piece:'+count,positions:f.vertices,normal:f.normal};
   if(!f.aoPolicy.emit)receiverFaces.push(receiver);
   if(f.aoPolicy.opaque)for(const t of aoFaceTriangles(receiver))occluderTriangles.push(t.map(i=>receiver.positions[i]));
   cleanSources.push({face:receiver,source:f.aoSource,emit:f.aoPolicy.emit});
  }
  const module={family:group.family,module:group.module,profile,state:group.parts[0].closure?state+':'+group.parts[0].closure:state,receiverFaces,occluderTriangles};
  const signature=canonicalAOModule(module);
  occurrences.push({...group,module:JSON.parse(signature),signature,sourceFaces,cleanSources,revealFaces,removed:clean.removed});
 }
 // Full LOD0 ownership, including shell and other modules, clips receivers only.
 // Its geometry is NEVER added to an occurrence's occluders.
 const main=assembly.faces.map((f,i)=>({...f,shell:true,aoAssemblyIndex:i}));
 for(const part of assembly.parts) {
  const policy=policies(part,kitRaw.family,openingKeys);if(policy.excluded)continue;
  if(policy.emit&&!(/balcony|balconette|loggia/.test(part.module||'')||part.matRef==='f6.trim.doors'||part.matRef==='$cladMat'))continue;
  primitiveFaces(part).forEach((f,i)=>main.push({...f,aoPartKey:part.key,aoPrimitive:i}));
 }
 const cleanWorld=disjointFaces(sortOwnership(main)).faces;
 return {input,assembly,occurrences,cleanWorld,diagnostics,profile,state};
}

/** Map actual emitted triangles to their CLEANED source owner and barycentrics.
 * assembly is extractAOModules(...) or the original kit builder input. Emits and
 * unknown/ambiguous geometry are neutral. No input arrays are changed; no rays.
 */
export function mapAOVertices({assembly,chunks,catalog,profile}) {
 const validatedState=validated.get(catalog);if(!validatedState)throw Error('AO catalogue must be validated');
 const prepared=assembly.occurrences?assembly:extractAOModules(assembly);
 if(profile!==prepared.profile)throw Error('AO mapping profile mismatch');
 const list=Array.isArray(chunks)?chunks:chunks.chunks,diagnostics={matched:0,neutral:0,ambiguous:0,missing:0},output=[];
 const sourceOwners=new Map(),revealOwners=new Map();
 for(const o of prepared.occurrences) {
  for(const [key,source]of o.sourceFaces)sourceOwners.set(key,{o,source});
  for(const r of o.revealFaces){const old=revealOwners.get(r.assemblyIndex);revealOwners.set(r.assemblyIndex,old?null:{o,source:r.source});}
 }
 const worldFaces=prepared.cleanWorld.map(f=>{
  const owner=f.aoPartKey?sourceOwners.get(f.aoPartKey+'/'+f.aoPrimitive):revealOwners.get(f.aoAssemblyIndex);
  return {f,owner,face:{positions:f.vertices,normal:f.normal}};
 });
 const neutralUV=catalog.atlas?.neutralUV?.map(x=>Math.floor(x*65535+.5));
 for(const chunk of list) {
  const count=chunk.positions.length/3,isAtlas=catalog.representation==='atlas-r8',attribute=isAtlas?new Uint16Array(count*2):new Uint8Array(count);
  if(isAtlas)for(let i=0;i<count;i++)attribute.set(neutralUV,i*2);else attribute.fill(255);
  const owners=Array.from({length:count},()=>new Map()),uncertain=new Uint8Array(count);
  if(profile!=='T0'&&chunk.kind!=='emit')for(let t=0;t<chunk.index.length;t+=3) {
   const indices=Array.from(chunk.index.slice(t,t+3)),P=indices.map(i=>Array.from(chunk.positions.slice(i*3,i*3+3))),normal=aoUnit(Array.from(chunk.normals.slice(indices[0]*3,indices[0]*3+3))),centre=[0,1,2].map(k=>(P[0][k]+P[1][k]+P[2][k])/3);
   // Float32 upload loses world-coordinate bits. This tolerance is derived from
   // that representation, in metres; it never rounds canonical geometry/keys.
   const tolerance=Math.max(2e-5,...P.flat().map(x=>Math.abs(x)/8388608));
   const matches=worldFaces.filter(({face})=>aoDot(face.normal,normal)>1-1e-6&&aoFaceWeights(face,centre,tolerance)&&P.every(p=>aoFaceWeights(face,p,tolerance)));
   if(matches.length!==1||!matches[0].owner){for(const i of indices)uncertain[i]=matches.length>1?2:1;continue;}
   const {o,source}=matches[0].owner,localCentre=worldToLocal(centre,o.frame);
   const receivers=o.cleanSources.filter(r=>r.source===source&&!r.emit&&aoFaceWeights(r.face,localCentre,tolerance));
   if(receivers.length!==1){for(const i of indices)uncertain[i]=receivers.length>1?2:1;continue;}
   const receiver=receivers[0].face,identity=o.signature+'\n'+receiver.id;
   for(const i of indices)owners[i].set(identity,{o,receiver});
  }
  for(let i=0;i<count;i++) {
   if(owners[i].size>1||uncertain[i]===2||uncertain[i]&&owners[i].size){diagnostics.ambiguous++;diagnostics.neutral++;continue;}
   const owner=owners[i].values().next().value;
   if(!owner){diagnostics.neutral++;continue;}
   const found=validatedState.signatures.get(owner.o.signature);
   if(!found){diagnostics.missing++;diagnostics.neutral++;continue;}
   const receiver=found.entry.receivers.find(r=>r.id===owner.receiver.id);
   if(!receiver){diagnostics.missing++;diagnostics.neutral++;continue;}
   const point=worldToLocal(Array.from(chunk.positions.slice(i*3,i*3+3)),owner.o.frame);
   if(isAtlas) attribute.set(aoReceiverUV(catalog,receiver,point),i*2);
   else {
    const world=Array.from(chunk.positions.slice(i*3,i*3+3)),tolerance=Math.max(2e-5,...world.map(x=>Math.abs(x)/8388608));
    attribute[i]=Math.floor(255*sampleAOReceiver(catalog,found.entry,receiver,point,tolerance)+.5);
   }
   diagnostics.matched++;
  }
  output.push(isAtlas?{kitAOUV:attribute}:{kitAO:attribute});
 }
 return {chunks:output,...diagnostics};
}
