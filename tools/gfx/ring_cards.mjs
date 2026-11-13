// RS5 offline analysis. Importing this module performs no I/O and changes no runtime table.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync, gunzipSync} from 'node:zlib';
import {KIT_RENDER} from '../../js/gfx/kits/render_consts.js';

export const NEAREST_WEIGHTS = Object.freeze({wall:8,bayKind:4,window:4,storey:2,closure:2,style:2,age:1});
const KEY_FIELDS = ['family','style','wall','window','bayKind','storey','closure','age'];
const FIELDS = [...KEY_FIELDS,'wallClass','deltaE','windowRects','tint','wet','rough','insetScaleM','aspect'];
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const stable=v=>JSON.stringify(v);
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort(cmp).map(k=>[k,canonical(v[k])])):v;
const equal=(a,b)=>stable(canonical(a))===stable(canonical(b));
const rounded=n=>Math.round(n*1000)/1000;
export const fallbackGroup = m => stable([m.wallClass,m.albedo,m.windowRects,m.tint]);
const aspect=m=>(m.dimensions?.maxW??m.bayWidthM??m.widthM??1)/(m.dimensions?.maxH??m.storeyHeightM??m.heightM??1);
function metaOf(m){
  if(!m.key)return {...m,key:stable(KEY_FIELDS.map(f=>m[f]))};
  const values=JSON.parse(m.key);return {...Object.fromEntries(KEY_FIELDS.map((f,i)=>[f,values[i]])),...m};
}
function lab(rgb=[0,0,0]){
  const [r,g,b]=rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const f=t=>t>216/24389?Math.cbrt(t):t*841/108+4/29;
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
}
const delta=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function shopWindow(value){try{const v=typeof value==='string'?JSON.parse(value):value;return Array.isArray(v)&&v.length===7?v:null;}catch{return null;}}
function windowCost(a,b){
  if(a.window===b.window)return 0;
  if(a.bayKind==='shop'&&b.bayKind==='shop'){
    const x=shopWindow(a.window),y=shopWindow(b.window);
    if(x&&y)return Math.min(4,x.reduce((n,v,i)=>n+(equal(v,y[i])?0:i===0?2:1),0));
  }
  return 4;
}
function differences(a,b){
  const fields={};for(const f of FIELDS){
    const from=f==='deltaE'?0:f==='aspect'?aspect(a):a[f]??null;
    const to=!b?null:f==='deltaE'?delta(lab(a.albedo),lab(b.albedo)):f==='aspect'?b.coreAspect??aspect(b):b[f]??null;
    fields[f]={from,to,same:!!b&&(f==='deltaE'?to<1e-9:f==='aspect'?Math.abs(Math.log(from/to))<1e-9:equal(from,to))};
  }return fields;
}
export function coreIndex(catalog){
  const byKey=new Map(),byFamily=new Map(),addresses=new Map(),groups=new Map();
  // fallbackPixels visits catalogue order. Keep its address namespace, but rank keys independently.
  for(const set of catalog.sets||[])for(const layer of set.layers||[]){
    const m=metaOf(layer),group=fallbackGroup(m);if(!groups.has(group))groups.set(group,'fallback'+groups.size);
    const item={...m,set:set.id,coreAspect:set.widthM/set.heightM,group,lab:lab(m.albedo)};
    if(byKey.has(m.key))throw Error('duplicate core key '+m.key);
    byKey.set(m.key,item);addresses.set(m.key,{set:groups.get(group),layer:0,meta:m});
    if(!byFamily.has(m.family))byFamily.set(m.family,[]);byFamily.get(m.family).push(item);
  }
  for(const list of byFamily.values())list.sort((a,b)=>cmp(a.key,b.key));
  return {byKey,byFamily,addresses,groups};
}
export function nearestCoreKey(meta,index){
  const source=metaOf(meta),exact=index.byKey.get(source.key);
  if(exact)return {to:exact.key,exact:true,cost:[0,0,0,0,exact.key],fields:differences(source,exact)};
  const family=index.byFamily.get(source.family);if(!family?.length)return {to:null,reason:'no-family'};
  const group=fallbackGroup(source),ratio=aspect(source),colour=lab(source.albedo);let best=null,bestCost=null;
  for(const candidate of family){
    let semantic=0;for(const [f,w]of Object.entries(NEAREST_WEIGHTS))semantic+=f==='window'?windowCost(source,candidate):equal(source[f],candidate[f])?0:w;
    if(bestCost&&semantic>bestCost[0])continue;
    const cost=[semantic,group===candidate.group?0:1,rounded(Math.abs(Math.log(ratio/candidate.coreAspect))),rounded(delta(colour,candidate.lab)),candidate.key];
    if(!bestCost||cost.some((v,i)=>cmp(v,bestCost[i])<0&&cost.slice(0,i).every((x,j)=>x===bestCost[j]))){best=candidate;bestCost=cost;}
  }
  return {to:best.key,exact:false,cost:bestCost,fields:differences(source,best)};
}
export function mapRingCards({layers,index}){
  const unique=new Map();
  for(const raw of [...layers].sort((a,b)=>cmp(a.key??'',b.key??'')||cmp(stable(canonical(a)),stable(canonical(b))))){
    const m=metaOf(raw),old=unique.get(m.key);
    if(old){old.areaM2+=(m.areaM2??0);old.buildings=[...new Set([...old.buildings,...(m.buildings||[])])].sort(cmp);}
    else unique.set(m.key,{...m,areaM2:m.areaM2??0,buildings:[...new Set(m.buildings||[])].sort(cmp)});
  }
  return [...unique.values()].map(source=>{
    const r=nearestCoreKey(source,index),target=r.to?index.byKey.get(r.to):null;
    return {key:source.key,...r,fields:r.fields??differences(source,null),areaM2:source.areaM2,buildings:source.buildings,fromGroup:fallbackGroup(source),toGroup:target?.group??null,groupChanged:!!target&&fallbackGroup(source)!==target.group};
  });
}
export function fieldHistogram(rows,{buildings=[]}={}){
  const result={},allBuildings=new Set([...buildings,...rows.flatMap(r=>r.buildings||[])]);
  for(const field of FIELDS){
    const same={keys:0,wallM2:0,buildings:0},different={keys:0,wallM2:0,buildings:0},changed=new Set(),pairs=new Map();
    const buckets=field==='deltaE'?[[0,1],[1,3],[3,6],[6,12],[12,null]].map(([lo,hi])=>({lo,hi,keys:0,wallM2:0,buildings:0,_ids:new Set()})):null;
    for(const row of rows){const d=row.fields[field],s=d.same?same:different;s.keys++;s.wallM2+=row.areaM2;
      if(!d.same)for(const id of row.buildings||[])changed.add(id);
      if(!d.same){const signature=stable([d.from,d.to]),p=pairs.get(signature)??{from:d.from,to:d.to,keys:0,wallM2:0,_ids:new Set()};p.keys++;p.wallM2+=row.areaM2;for(const id of row.buildings||[])p._ids.add(id);pairs.set(signature,p);}
      if(buckets&&d.to!==null){const b=buckets.find(b=>b.hi===null||d.to<b.hi);b.keys++;b.wallM2+=row.areaM2;for(const id of row.buildings||[])b._ids.add(id);}
    }
    different.buildings=changed.size;same.buildings=allBuildings.size-changed.size;
    const finish=p=>{const {_ids,...v}=p;return {...v,buildings:_ids.size};};
    result[field]={same,different,pairs:[...pairs.values()].sort((a,b)=>b.keys-a.keys||b.wallM2-a.wallM2||cmp(stable([a.from,a.to]),stable([b.from,b.to]))).slice(0,10).map(finish),...(buckets?{buckets:buckets.map(finish),unmappedKeys:rows.filter(r=>!r.to).length}:{})};
  }return result;
}
export function remapChunk(chunk,mapping,coreAddr){
  if(Array.isArray(mapping))mapping=new Map(mapping.map(row=>[row.key,row]));
  if(Array.isArray(coreAddr))coreAddr=new Map(coreAddr.map(row=>[row.key,row]));
  const get=(table,key)=>table instanceof Map?table.get(key):table[key];
  const patches=(chunk.cardFaces||[]).map(face=>(face.patches||[]).map(p=>{const to=get(mapping,p.key)?.to??(typeof get(mapping,p.key)==='string'?get(mapping,p.key):null),address=get(coreAddr,to??p.key);return {patch:p,set:address?.set??chunk.cardSets[p.bank],layer:address?.layer??p.layer,resolved:!!address};}));
  const sets=[...new Set(patches.flat().map(p=>p.set))].sort(cmp);
  // Chunks without key annotations retain their original array binding order.
  if(!patches.flat().some(p=>p.resolved))return {chunk:{...chunk,cardSets:[...(chunk.cardSets||[])],cardFaces:(chunk.cardFaces||[]).map(f=>({...f,patches:(f.patches||[]).map(p=>({...p}))}))},banks:chunk.cardSets?.length??0,overflow:(chunk.cardSets?.length??0)>4};
  const output={...chunk,cardSets:sets,cardFaces:(chunk.cardFaces||[]).map((f,i)=>({...f,patches:patches[i].map(({patch,set,layer})=>({...patch,bank:sets.indexOf(set),layer}))}))};
  return {chunk:output,banks:sets.length,overflow:sets.length>4};
}

const sha=b=>createHash('sha256').update(b).digest('hex');
const readGz=f=>JSON.parse(gunzipSync(fs.readFileSync(f)));
const writeJson=(f,j)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(j,null,2)+'\n');};
export function decodeAttribute(attribute){
  if(ArrayBuffer.isView(attribute))return attribute;
  const b=Buffer.from(attribute.data,'base64'),copy=Uint8Array.from(b);return new globalThis[attribute.type](copy.buffer);
}
let dependencies;
export async function analysisModules(){
  return dependencies??=Promise.all([import('../../js/gfx/kits/cards_data.js'),import('../../js/gfx/kits/cards.js'),import('./cityx_schema.mjs'),import('./rb1_lib.mjs'),import('./xb1_lib/data.mjs'),import('../../js/gfx/kits/variant.js'),import('../../js/gfx/kits/grammar.js'),import('../../js/gfx/kits/assemble.js'),import('../../content/gfx/materials.json',{with:{type:'json'}})]).then(([core,cards,schema,rb1,data,variant,grammar,assemble,materials])=>({catalog:core.default,...cards,...schema,...rb1,kits:data.loadKits(),loadCore:data.loadCore,...variant,...grammar,edgeFrames:assemble.edgeFrames,materials:materials.default}));
}
export function payloadCell(row,decode){
  const doc=readGz(row.file),cell=decode(doc);if(row.fullFile)cell.kit={...cell.kit,lod1:decode(readGz(row.fullFile),doc).lod1};return cell;
}
function reproduceSurfaces(plan,cell,mods){
  const original=cell.buildings[plan.buildingIndex][0],clean=[];
  for(const p of original)if(!clean.length||p[0]!==clean.at(-1)[0]||p[1]!==clean.at(-1)[1])clean.push(p);
  if(clean.length>2&&equal(clean[0],clean.at(-1)))clean.pop();
  const fp=clean.length>=3?clean:original,frontPoint=original[plan.frontEdge??0],frontEdge=Math.max(0,fp.findIndex(p=>equal(p,frontPoint)));
  let source={};
  if(plan.src==='band'){
    mods.coreRecords??=new Map(mods.loadCore().records.map(r=>[r.id,r]));
    source=mods.coreRecords.get(plan.id);if(!source)throw Error('band record missing '+plan.id);
  }
  const rec={...source,...plan,index:plan.fadeIndex-1,footprint:fp,src:plan.src,frontEdge,groundHeight:0,edgeRoles:fp.map(p=>source.edgeRoles?.[original.indexOf(p)]??(original.indexOf(p)===(plan.frontEdge??0)?'front':'side'))};
  const kitRaw=mods.kits.raw[plan.kit],params=mods.variantOf(mods.kits.variants[plan.kit],plan.variant.seed,plan.variant.k,plan.variant.ctx),lay=mods.layout(rec,kitRaw,params);
  if(Number.isFinite(rec.height)&&rec.height>0&&Math.abs(lay.eave-rec.height)>1e-6){const floors=Math.max(1,rec.floors|0),ground=Math.min(4.2,Math.max(3.6,lay.storeys.ground)),upper=floors>1?Math.max(.2,(rec.height-ground)/(floors-1)):rec.height;lay.storeys={...lay.storeys,ground,upper:Array.from({length:Math.max(0,floors-1)},()=>upper)};lay.eave=rec.height;}
  return {rec,lay,surfaces:mods.cardSurfaces({rec,kitRaw,params,lay},{catalog:mods.materials}),frames:mods.edgeFrames(rec,lay)};
}
// Payload compaction deliberately strips patch.key and per-record cardKeys. Recover from
// pinned variant seed/context + collision footprint, then verify every group and rectangle.
export function annotatePayload(cell,cat,mods){
  const fb=mods.fallbackPixels(cat),plans=new Map(),allKeys=new Set();
  for(const p of cell.kit.plan){const rebuilt=reproduceSurfaces(p,cell,mods);plans.set(p.fadeIndex,{...rebuilt,plan:p});for(const s of rebuilt.surfaces)allKeys.add(s.key);}
  const chunks=cell.kit.lod1.entries.flatMap(e=>e.chunks),annotations=[],buildings=new Map();let patches=0;
  const groundByFade=new Map();
  for(const c of chunks)if(c.kind==='card'){
    const pos=decodeAttribute(c.positions),ids=decodeAttribute(c.kitBld);
    for(let v=0;v<ids.length;v++){const id=Math.floor(ids[v]/4);groundByFade.set(id,Math.min(groundByFade.get(id)??Infinity,pos[v*3+1]));}
  }
  for(const [id,ground]of groundByFade){const b=plans.get(id);if(b){b.rec.groundHeight=ground;for(const frame of b.frames)frame.origin[1]=ground;}}
  for(const chunk of chunks){
    if(chunk.kind!=='card'){annotations.push(null);continue;}
    const pos=decodeAttribute(chunk.positions),normals=decodeAttribute(chunk.normals),metrics=decodeAttribute(chunk.cardMetric),ids=decodeAttribute(chunk.kitBld),faces=new Map();
    for(let v=0;v<ids.length;v++){const face=Math.round(-metrics[v*4]-1);if(face<0)continue;let a=faces.get(face);if(!a){a={vertices:[],normal:Array.from(normals.slice(v*3,v*3+3)),fadeIndex:Math.floor(ids[v]/4)};faces.set(face,a);}a.vertices.push(Array.from(pos.slice(v*3,v*3+3)));}
    const keys=[];
    for(const [fi,face]of chunk.cardFaces.entries()){
      const geometry=faces.get(fi),building=plans.get(geometry?.fadeIndex);if(!building)throw Error('missing patch building '+cell.key+'/'+fi);
      const {rec,frames,surfaces,plan}=building;
      const ranked=frames.map(frame=>({frame,alignment:frame.out.reduce((n,x,i)=>n+x*geometry.normal[i],0),distance:Math.abs(frame.out.reduce((n,x,i)=>n+x*(geometry.vertices[0][i]-frame.origin[i]),0)-(face.depth??0))})).filter(r=>r.alignment>0).sort((a,b)=>b.alignment-a.alignment||a.distance-b.distance||a.frame.edge-b.frame.edge);
      const candidates=[];
      for(const {frame,alignment}of ranked){const xs=geometry.vertices.map(v=>(v[0]-frame.origin[0])*frame.u[0]+(v[2]-frame.origin[2])*frame.u[2]),ys=geometry.vertices.map(v=>v[1]-frame.origin[1]),x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0;
        if(Math.abs(w-face.metric[0])>.002||Math.abs(h-face.metric[1])>.002)continue;
        for(const s of surfaces.filter(s=>s.edge===frame.edge)){const x=Math.max(s.x0,x0),y=Math.max(s.y0,y0),right=Math.min(s.x1,x0+w),top=Math.min(s.y1,y0+h);if(right<=x+1e-6||top<=y+1e-6)continue;candidates.push({s,rect:[(x-x0)/w,(y-y0)/h,(right-x)/w,(top-y)/h],alignment,plane:ranked.find(r=>r.frame===frame).distance});}
      }
      const faceKeys=[];
      for(const patch of face.patches){const set=chunk.cardSets[patch.bank],matches=candidates.filter(c=>fb.addresses.get(c.s.key)?.set===set).map(c=>({...c,error:Math.max(...c.rect.map((v,i)=>Math.abs(v-patch.rect[i])))})).filter(c=>c.error<=.006).sort((a,b)=>Math.abs(a.alignment-b.alignment)>1e-6?b.alignment-a.alignment:a.plane-b.plane||a.error-b.error||cmp(a.s.key,b.s.key));
        const match=matches[0];if(!match||match.error>.006)throw Error('patch key reconstruction mismatch '+cell.key+'/'+plan.id+'/'+fi+' '+stable({patch,best:match?.error,sets:chunk.cardSets,metric:face.metric,geometry,ground:rec.groundHeight,ranked,range:surfaces.slice(0,2),candidates:candidates.slice(0,8)}));
        patch.key=match.s.key;faceKeys.push(match.s.key);patches++;
        let b=buildings.get(plan.id);if(!b){b={id:plan.id,fadeIndex:plan.fadeIndex,keys:new Set(),areaByKey:new Map(),changedAreaM2:0,front:frames.find(f=>f.edge===rec.frontEdge),frontLength:building.lay.edges.find(e=>e.edge===rec.frontEdge)?.length,groundY:rec.groundHeight,cx:rec.cx,cz:rec.cz,eave:plan.eave};buildings.set(plan.id,b);}
        b.keys.add(match.s.key);b.areaByKey.set(match.s.key,(b.areaByKey.get(match.s.key)??0)+patch.rect[2]*patch.rect[3]*face.metric[0]*face.metric[1]);
      }keys.push(faceKeys);
    }annotations.push(keys);
  }
  for(const {plan,rec,frames,lay}of plans.values())if(plan.retainedLod===1&&!buildings.has(plan.id)){
    buildings.set(plan.id,{id:plan.id,fadeIndex:plan.fadeIndex,keys:new Set(),areaByKey:new Map(),changedAreaM2:0,front:frames.find(f=>f.edge===rec.frontEdge),frontLength:lay.edges.find(e=>e.edge===rec.frontEdge)?.length,groundY:rec.groundHeight,cx:rec.cx,cz:rec.cz,eave:plan.eave});
  }
  return {chunks,annotations,buildings,allKeys:[...allKeys].sort(cmp),patches};
}
function quantiles(values){const a=[...values].sort((a,b)=>a-b),at=p=>a.length?a[Math.max(0,Math.ceil(p*a.length)-1)]:0;return {p50:at(.5),p95:at(.95),max:at(1)};}
function maxWindows(cells,patterns){
  const byKey=new Map(cells.map(c=>[c.key,c])),xs=cells.map(c=>+c.key.split(',')[0]),zs=cells.map(c=>+c.key.split(',')[1]),seen=new Set(),best={calls:null,tris:null,geometryBytes:null,borrowedBytes:null};
  for(let x=Math.min(...xs)-2;x<=Math.max(...xs)+2;x++)for(let z=Math.min(...zs)-2;z<=Math.max(...zs)+2;z++)for(const p of patterns){
    const keys=p.offsets.map(([dx,dz])=>`${x+dx},${z+dz}`).filter(k=>byKey.has(k)).sort(cmp),signature=keys.join(';');if(!keys.length||seen.has(signature))continue;seen.add(signature);
    const rows=keys.map(k=>byKey.get(k)),groups=new Set(rows.flatMap(c=>c.extraGroups)),w={keys,cells:keys.length,cameraXZ:[x*450+p.phase[0],z*450+p.phase[1]],calls:rows.reduce((n,c)=>n+c.cost.calls,0),tris:rows.reduce((n,c)=>n+c.cost.triangles,0),geometryBytes:rows.reduce((n,c)=>n+c.cost.geometryBytes+c.cost.faceBytes,0),borrowedBytes:groups.size*64*64*4*2};
    for(const metric of Object.keys(best))if(!best[metric]||w[metric]>best[metric][metric]||w[metric]===best[metric][metric]&&cmp(signature,best[metric].keys.join(';'))<0)best[metric]=w;
  }return {patterns:patterns.length,distinctWindows:seen.size,...best};
}
function selectPairs(cells){
  const visible=cells.filter(c=>c.visibleChangedAreaM2>0).sort((a,b)=>b.visibleChangedAreaM2-a.visibleChangedAreaM2||cmp(a.key,b.key)),chosen=[];
  const choose=(rows,reason)=>{const c=rows.find(c=>!chosen.some(p=>p.key===c.key));if(c)chosen.push({key:c.key,reason});};
  for(let i=0;i<3;i++)choose(visible,'largest-visible-changed-area-'+(i+1));
  const asc=[...visible].reverse(),median=Math.floor((asc.length-1)/2);choose([...asc.slice(median),...asc.slice(0,median)],'median-nonzero-visible-area');choose(asc,'lowest-nonzero-visible-area');
  choose([...cells].sort((a,b)=>b.lod1Buildings-a.lod1Buildings||b.visibleChangedAreaM2-a.visibleChangedAreaM2||cmp(a.key,b.key)),'most-lod1-buildings');
  if(chosen.length!==6)throw Error('fewer than six distinct pair cells');return chosen;
}
function markdown(summary,faceCaps=[]){
  const s=summary,h=s.histogram,rows=Object.entries(h).map(([f,v])=>`| ${f} | ${v.different.keys} | ${v.different.wallM2.toFixed(3)} | ${v.different.buildings} |`).join('\n');
  const capText=faceCaps.length?`The pinned FULL payloads also exceed the current material factory's face-table limits: ${faceCaps.map(v=>v.cell+' chunk '+v.chunk+' face '+v.face+' ('+v.materials+' material rectangles)').join('; ')}. Material limit = ${KIT_RENDER.cardFaceMaxMaterials}. The prescribed pair for 5,-4 cannot render unchanged. The capture tool marks this pair failed, preserves the source, captures other valid pairs, and exits nonzero; a red cross in the contact sheet marks an unrenderable pair. Six native pairs remain required for GO. RS6 must split or regenerate the oversized faces under its own authorized scope.`:'All measured card faces fit the current material factory limits.';
  return `# RS5 — borrow the core card catalogue\n\nProposal: **no ring card bake**, no ring card residency. Resolve ring keys through a deterministic {key,to} table into the existing core catalogue. Ring remains OFF (O0); the owner reviews six T3 pairs and the later r315 FPS test decides wave 2 versus 3. This report makes no owner approval or K1 decision.\n\n## Method\n\nAll ${s.cells} A+B checkpoints and ${s.ringA.cells} owned ring-A payload cells are measured. Exact keys win; otherwise require the same family. Rank lexicographically by semantic cost, fallback-group mismatch, |ln(source aspect / core set aspect)| rounded to 0.001, sRGB D65 DeltaE76 rounded to 0.001, then key string. Source aspect uses checkpoint dimensions.maxW/maxH (then bayWidthM/storeyHeightM); payload-only keys use the first catalogue metadata in fixed nw/ne/sw/se and sorted-cell order. Target uses catalogue set widthM/heightM. Frozen weights: wall 8; bayKind 4; window 4; storey 2; closure 2; style 2; age 1. Shop window is parsed as [plugin,closure,awning,sign,card,crop,flip]: plugin mismatch 2, each other mismatch 1, capped at 4. No-family keys retain their source fallback group.\n\nCore: ${s.core.sets} sets, ${s.core.layers} keys, ${s.core.groups} fallback groups, published=${s.core.published}. Compare groups by JSON([wallClass,albedo,windowRects,tint]); fallbackN IDs are local namespaces. Two RGBA maps at 64² cost 32768 B/group.\n\nPayloads remove per-record cardKeys and patch.key during compactPlan/compactFaces. Reconstruct with pinned variant seed/context, collision footprint, grammar.layout, cityx heightsFor and cardSurfaces; match every patch rectangle and original fallback group against FULL T3 geometry. ${s.ringA.patches} patches verified. Never infer semantic identity from fallbackN alone.\n\nHistogram key counts cover the union of A+B checkpoint keys and payload-only ring-A keys; wall m² sum checkpoint surfaces (payload-only keys carry zero checkpoint area). Building counts include retained LOD1 buildings with no card patches as unaffected and use actual ring-A LOD1 patch keys: a building is different if any of its keys differs in that field; same is the complement, so building counts reconcile. Unmapped keys count as different and are reported separately from the DeltaE buckets. Fields are compared before rounding; aspect may differ for an exact key because its core set dimensions differ. DeltaE buckets are [0,1), [1,3), [3,6), [6,12), [12,infinity). Top ten changed value pairs per field are in ring_cards.json (building counts in pairs may overlap).\n\n## Deviations\n\nMapped keys: exact ${s.mapping.exact}, nearest ${s.mapping.nearest}, no-family ${s.mapping.noFamily}; visible fallback-group changes ${s.mapping.groupChanged}.\n\n| Field | Different keys | Different wall m² | Affected ring-A LOD1 buildings |\n|---|---:|---:|---:|\n${rows}\n\n## Per-cell impact\n\nRing-A LOD1 buildings ${s.ringA.lod1Buildings}; with a non-exact key ${s.ringA.nonExactBuildings}; with a fallback-group change visible today ${s.ringA.visibleChangedBuildings}. Affected non-exact buildings/cell p50/p95/max = ${stable(s.ringA.nonExactPerCell)}; visible group-changed buildings/cell = ${stable(s.ringA.visiblePerCell)}. The plan's “~4” estimate is compared to these actual retained LOD1 counts, not all checkpoint buildings. Overflow chunks ${s.ringA.overflowChunks}; payload/checkpoint key mismatch cells ${s.ringA.keyMismatchCells}; reconstruction union mismatch cells ${s.ringA.reconstructionMismatchCells}. Per-cell area shares and mismatch key lists are in ring_cards_full.json.gz.\n\n## Memory versus RB1\n\nCore groups are already resident. Extra borrowing = unique fallback groups needed by no-family keys and absent from core × 32768 B; not compressed file bytes. Whole extra ${s.memory.borrowedMiBWhole.toFixed(6)} MiB; worst ring-A r315 window ${s.memory.borrowedMiBT3r315.toFixed(6)} MiB.\n\n| Profile | RB1 whole cards MiB | RB1 selected-window maximum MiB (current radius) | Borrowed extra whole MiB |\n|---|---:|---:|---:|\n${Object.entries(s.memory.rb1).map(([p,r])=>`| ${p} | ${r.wholeMiB.toFixed(6)} | ${r.windowMaxMiB.toFixed(6)} | ${s.memory.borrowedMiBWhole.toFixed(6)} |`).join('\n')}\n\nRB1 T3 r315 selected-window maximum ${s.memory.rb1CardsMiBT3WindowMax.toFixed(6)} MiB; T3 whole ${s.memory.rb1.T3.wholeMiB.toFixed(6)} MiB. RB1 window values cover its selected geometry/building maxima, not all possible card unions.\n\n## K1(c) offline estimate\n\nEnumerate windowPatterns(315) over ring-A owned keys, including translated masks outside the owned region. Sum manifest.profileCosts.T3 calls/tris and geometryBytes + faceBytes (both are reported separately in full evidence). Maxima are independent; geometry-worst window: ${stable(s.r315Window)}. Tris maximum ${s.windows.tris.tris}, calls maximum ${s.windows.calls.calls}. Borrowed-card maximum ${s.memory.borrowedMiBT3r315.toFixed(6)} MiB. These are offline incremental ring estimates; V0b supersedes them. K1(a)/(b)/(d) require V0a/V0b and are n/a here.\n\n## Six T3 pairs\n\nGenerated by ring_cards_shot.mjs; before = payload fallback, after = core fallback with remapChunk. Same geometry/camera, all-visible LOD1 fade, hour 15, wet 0, 1280×720 DPR 1, 45 m from the most-changed retained building's front, eye 1.7 m, pitch 8°, FOV 60. Include ring-A cells intersecting the camera's 315 m disc; non-card chunks grey. Overflow chunks use BEFORE in both and are flagged. Baked appearance is not shown: core is unpublished.\n\n| Pair | Cell | Selection |\n|---|---|---|\n${s.pairs.map((p,i)=>`| ${i+1} | ${p.key} | ${p.reason} |`).join('\n')}\n\nMeasured pixel/renderer results and GPU string are recorded in RCARD_REPORT.md and external shots/shots.json; pairs.png is external only. The owner decides visual acceptability from these six pairs.\n\n## RS6a/b handoff\n\n${capText}\n\nApply {key,to} before the fallback path's exact-only layerOf; catalog.coverage.nearest alone does not reach fallbackPixels.addresses. Compact payloads strip semantic keys: RS6a must retain/transfer patch keys or resolve addresses before stripping, rather than guess from local group IDs. Remap chunk.cardSets and every patch bank/layer together; at >4 destination banks split at face/bay boundaries or keep BEFORE, never silently sample bank 4. No-family keys reuse an identical core fallback group when one exists; otherwise they require globally shared, explicitly namespaced residual groups (extra bytes counted here). The measured five residual groups mean literal zero ring-derived fallback residency is not supported; the proposal removes the ring bake and per-cell card catalogue residency. RS6b should borrow the already loaded core arrays, not load ring fallback arrays for every cell. This job changes no runtime, payload, flag, residency policy or budget.\n\n## Inputs and reproducibility\n\n${Object.entries(s.inputs).filter(([,v])=>typeof v==='string').map(([k,v])=>`- ${k}: ${v}`).join('\n')}\n\nSector manifests and every used payload are byte/SHA checked. Summary schema hp.gfx.ring-cards/1; full mapping gzip is deterministic, with no clock/path in the compact result. Ring B is checkpoint-level only. No ring bake or baked-look approval is claimed.\n`;
}
export async function runAnalysis({scale,ringA,out,json,md}){
  const mods=await analysisModules(),catalog=mods.catalog,index=coreIndex(catalog),planFile=path.join(scale,'card-plan.json.gz'),planBytes=fs.readFileSync(planFile),whole=readGz(planFile),extremaFile=path.join(scale,'key-extrema.json.gz'),extrema=new Map(readGz(extremaFile).map(m=>[m.key,m]));
  const expected='c06b998fcc0d09d6c1f47643dc38d7edecf1f61badd4e4df51f5c57ce49ada32';if(sha(planBytes)!==expected&&sha(gunzipSync(planBytes))!==expected)throw Error('Whole card plan SHA mismatch');
  const checkpoints=fs.readdirSync(path.join(scale,'checkpoints')).filter(f=>f.endsWith('.json.gz')).sort(cmp),layers=new Map(),checkpointCells=[],checkpointHashes=[];
  for(const filename of checkpoints){const b=fs.readFileSync(path.join(scale,'checkpoints',filename)),cell=JSON.parse(gunzipSync(b));checkpointHashes.push([filename,sha(b)]);checkpointCells.push({key:cell.key,keys:cell.layers.map(l=>l.key).sort(cmp),wallM2:cell.layers.reduce((n,l)=>n+l.areaM2,0),layers:cell.layers.map(l=>[l.key,l.areaM2])});for(const layer of cell.layers){const old=layers.get(layer.key);if(old)old.areaM2+=layer.areaM2;else layers.set(layer.key,{...layer,areaM2:layer.areaM2,buildings:[]});}}
  if(checkpointCells.length!==1632)throw Error('expected 1632 checkpoints');
  for(const [key,l]of layers)l.dimensions=extrema.get(key)?.dimensions??l.dimensions;
  const mapped=mapRingCards({layers:[...layers.values()],index}),mapping=new Map(mapped.map(r=>[r.key,r])),byCheckpoint=new Map(checkpointCells.map(c=>[c.key,c]));
  const coreAddr=new Map([...index.addresses].map(([key,a])=>[key,{...a,set:'core:'+a.set}])),coreGroups=new Set(index.groups.keys()),cells=[],sectors=[],used=[],extraGroups=new Set(),faceCaps=[];
  const registerResidual=r=>{if(!r.to)coreAddr.set(r.key,{set:coreGroups.has(r.fromGroup)?'core:'+index.groups.get(r.fromGroup):'residual:'+sha(r.fromGroup),layer:0});};
  for(const r of mapped)registerResidual(r);
  const pairsInput=Object.fromEntries(ringA.split(',').map(s=>{const i=s.indexOf('=');if(i<1)throw Error('ring-a expects q=dir');return [s.slice(0,i),path.resolve(s.slice(i+1))];}));
  for(const q of ['nw','ne','sw','se']){
    const sectorFile=fileURLToPath(new URL('../../content/cityx/ring_a/'+q+'/sector.json',import.meta.url)),buf=fs.readFileSync(sectorFile),sector=JSON.parse(buf),dir=pairsInput[q];if(!dir)throw Error('missing ring-a quadrant '+q);sectors.push({quadrant:q,sha256Raw:sha(buf),cells:sector.ownedKeys.length});
    for(const key of [...sector.ownedKeys].sort(cmp)){
      const inventory=sector.cells[key].files,files=new Map();
      for(const f of inventory){const candidates=[path.join(dir,f.path),path.join(dir,'cells',key,f.path)],file=candidates.find(f=>fs.existsSync(f));if(!file)throw Error('missing '+q+'/'+key+'/'+f.path);const b=fs.readFileSync(file);if(b.length!==f.bytes||sha(b)!==f.sha256Raw)throw Error('inventory mismatch '+file);files.set(path.basename(f.path),file);used.push([q,key,f.path,f.bytes,f.sha256Raw]);}
      const manifestFile=files.get('manifest.json'),manifest=JSON.parse(fs.readFileSync(manifestFile)),tile=manifest.tiles.find(t=>t.key===key);if(!tile)throw Error('missing tile '+key);
      const file=files.get(path.basename(tile.file)),fullFile=tile.fullFile?files.get(path.basename(tile.fullFile)):null,catFile=files.get('cards.json.gz'),cat=readGz(catFile),row={key,quadrant:q,file,fullFile,catFile,manifestFile},cell=payloadCell(row,mods.decodeCityxDocument);
      const recovered=annotatePayload(cell,cat,mods),sourceKeys=cell.kit.cardKeys,cp=byCheckpoint.get(key);if(!cp)throw Error('payload has no checkpoint '+key);
      const cpSet=new Set(cp.keys),payloadSet=new Set(sourceKeys),payloadOnly=sourceKeys.filter(k=>!cpSet.has(k)),checkpointOnly=cp.keys.filter(k=>!payloadSet.has(k)),reconstructedSet=new Set(recovered.allKeys),reconstructionOnly=recovered.allKeys.filter(k=>!payloadSet.has(k)),missingReconstruction=sourceKeys.filter(k=>!reconstructedSet.has(k));
      // Mapping metadata belongs to checkpoint union. Payload-only keys still receive a truthful mapping.
      for(const l of cat.sets.flatMap(s=>s.layers))if(payloadSet.has(l.key)&&!mapping.has(l.key)){const r=mapRingCards({layers:[{...l,areaM2:0,buildings:[]}],index})[0];mapping.set(l.key,r);mapped.push(r);registerResidual(r);}
      const beforeSets=mods.fallbackPixels(cat).sets,cellExtra=new Set();for(const k of sourceKeys){const r=mapping.get(k);if(!r?.to&&!coreGroups.has(r.fromGroup)){cellExtra.add(r.fromGroup);extraGroups.add(r.fromGroup);}}
      let overflowChunks=0,cardChunks=0;for(const [ci,c]of recovered.chunks.entries())if(c.kind==='card'){cardChunks++;const namespaced={...c,cardSets:c.cardSets.map(id=>'ring:'+key+':'+id)};if(remapChunk(namespaced,mapping,coreAddr).overflow)overflowChunks++;
        for(const [fi,f]of c.cardFaces.entries()){const count={windows:f.cells?.length??0,patches:f.patches?.length??0,materials:f.materials?.length??0,displays:f.displays?.length??0};if(count.windows>KIT_RENDER.cardFaceMaxWindows||count.patches>KIT_RENDER.cardFaceMaxPatches||count.materials>KIT_RENDER.cardFaceMaxMaterials||count.displays>KIT_RENDER.cardFaceMaxWindows)faceCaps.push({cell:key,chunk:ci,face:fi,...count});}
      }
      const buildings=[];let visibleChangedAreaM2=0;
      for(const b of recovered.buildings.values()){
        const keys=[...b.keys].sort(cmp),nonExact=keys.some(k=>!mapping.get(k).exact),visible=keys.some(k=>mapping.get(k).groupChanged),changedAreaM2=[...b.areaByKey].reduce((n,[k,a])=>n+(mapping.get(k).groupChanged?a:0),0);visibleChangedAreaM2+=changedAreaM2;
        for(const k of keys)mapping.get(k).buildings.push(b.id);
        buildings.push({id:b.id,keys,nonExact,visible,changedAreaM2,cx:b.cx,cz:b.cz,eave:b.eave,front:b.front,frontLength:b.frontLength,groundY:b.groundY});
      }
      const visibleBuildings=buildings.filter(b=>b.visible).sort((a,b)=>b.changedAreaM2-a.changedAreaM2||cmp(a.id,b.id)),focus=visibleBuildings[0]??buildings.sort((a,b)=>cmp(a.id,b.id))[0];
      cells.push({...row,cost:tile.profileCosts.T3,lod1Buildings:buildings.length,nonExactBuildings:buildings.filter(b=>b.nonExact).length,visibleChangedBuildings:visibleBuildings.length,visibleChangedAreaM2,overflowChunks,cardChunks,payloadOnly,checkpointOnly,reconstructionOnly,missingReconstruction,extraGroups:[...cellExtra].sort(cmp),patchKeys:recovered.annotations,patches:recovered.patches,focus,buildings,beforeCardBytes:Object.keys(beforeSets).length*32768});
      if(cells.length%50===0)console.log('RCARD cells '+cells.length+'/584');
    }
  }
  for(const r of mapped)r.buildings=[...new Set(r.buildings)].sort(cmp);mapped.sort((a,b)=>cmp(a.key,b.key));
  for(const r of mapped)if(!r.to&&!coreGroups.has(r.fromGroup))extraGroups.add(r.fromGroup);
  for(const c of checkpointCells){const area={exact:0,nearest:0,noFamily:0,groupChanged:0};for(const [key,a]of c.layers){const r=mapping.get(key);area[r.exact?'exact':r.to?'nearest':'noFamily']+=a;if(r.groupChanged)area.groupChanged+=a;}c.areaM2=area;c.areaShares=Object.fromEntries(Object.entries(area).map(([k,v])=>[k,c.wallM2?v/c.wallM2:0]));delete c.layers;}
  const windows=maxWindows(cells,mods.windowPatterns(315)),rb1Report=fs.readFileSync(new URL('../../docs/RB1a_REPORT.md',import.meta.url),'utf8'),rb1={};
  for(const p of Object.keys(whole.profiles)){const matches=[...rb1Report.matchAll(new RegExp('^\\| '+p+' \\| (\\d+) \\| \\d+ \\| ([0-9.]+) \\| ([0-9.]+) \\|','gm'))];if(!matches.length)throw Error('missing RB1 profile '+p);const last=matches.at(-1);rb1[p]={radiusM:+last[1],wholeMiB:+last[2],windowMaxMiB:+last[3]};}
  const r315=rb1Report.match(/^\| T3 \| 315 \| \d+ \| ([0-9.]+) \| ([0-9.]+) \|/m);if(!r315)throw Error('missing RB1 r315');
  const summary={schema:'hp.gfx.ring-cards/1',inputs:{cardPlanSha256Raw:sha(planBytes),cardPlanSha256Gunzipped:sha(gunzipSync(planBytes)),cardPlanPinMatches:sha(planBytes)===expected?'raw':'gunzipped',keyExtremaSha256Raw:sha(fs.readFileSync(extremaFile)),checkpointsSha256:sha(stable(checkpointHashes)),payloadInventorySha256:sha(stable(used)),coreCatalogSourceSha256:sha(fs.readFileSync(new URL('../../js/gfx/kits/cards_data.js',import.meta.url))),rb1ReportSha256:sha(rb1Report),sectors},cells:checkpointCells.length,core:{sets:catalog.sets.length,layers:index.byKey.size,groups:index.groups.size,published:catalog.published},mapping:{keys:mapped.length,exact:mapped.filter(r=>r.exact).length,nearest:mapped.filter(r=>r.to&&!r.exact).length,noFamily:mapped.filter(r=>!r.to).length,groupChanged:mapped.filter(r=>r.groupChanged).length},histogram:fieldHistogram(mapped,{buildings:cells.flatMap(c=>c.buildings.map(b=>b.id))}),ringA:{cells:cells.length,lod1Buildings:cells.reduce((n,c)=>n+c.lod1Buildings,0),nonExactBuildings:cells.reduce((n,c)=>n+c.nonExactBuildings,0),visibleChangedBuildings:cells.reduce((n,c)=>n+c.visibleChangedBuildings,0),nonExactPerCell:quantiles(cells.map(c=>c.nonExactBuildings)),visiblePerCell:quantiles(cells.map(c=>c.visibleChangedBuildings)),overflowChunks:cells.reduce((n,c)=>n+c.overflowChunks,0),cardChunks:cells.reduce((n,c)=>n+c.cardChunks,0),patches:cells.reduce((n,c)=>n+c.patches,0),keyMismatchCells:cells.filter(c=>c.payloadOnly.length||c.checkpointOnly.length).length,reconstructionMismatchCells:cells.filter(c=>c.reconstructionOnly.length||c.missingReconstruction.length).length},memory:{borrowedGroupsWhole:extraGroups.size,borrowedMiBWhole:extraGroups.size*32768/1048576,borrowedMiBT3r315:windows.borrowedBytes.borrowedBytes/1048576,rb1CardsMiBT3WindowMax:+r315[2],rb1},windows,r315Window:{...windows.geometryBytes,geometryMiB:windows.geometryBytes.geometryBytes/1048576},pairs:selectPairs(cells)};
  const checkpointKeys=new Set(checkpointCells.flatMap(c=>c.keys)),payloadKeys=new Set(cells.flatMap(c=>[...byCheckpoint.get(c.key).keys.filter(k=>!c.checkpointOnly.includes(k)),...c.payloadOnly]));
  const population=keys=>{const rows=mapped.filter(r=>keys.has(r.key));return {keys:rows.length,exact:rows.filter(r=>r.exact).length,nearest:rows.filter(r=>r.to&&!r.exact).length,noFamily:rows.filter(r=>!r.to).length,groupChanged:rows.filter(r=>r.groupChanged).length};};
  summary.mapping.checkpoints=population(checkpointKeys);summary.mapping.payloads=population(payloadKeys);summary.mapping.payloadOnlyKeys=[...payloadKeys].filter(k=>!checkpointKeys.has(k)).length;
  const full={schema:'hp.gfx.ring-cards-full/1',summary,weights:NEAREST_WEIGHTS,mapping:mapped,cells:checkpointCells,ringA:cells,coreAddresses:[...coreAddr].map(([key,a])=>({key,set:a.set,layer:a.layer})),inputs:{scale,ringA:pairsInput,used,checkpointHashes}};
  fs.mkdirSync(out,{recursive:true});const fullBytes=gzipSync(stable(full),{level:9});fs.writeFileSync(path.join(out,'ring_cards_full.json.gz'),fullBytes);summary.fullSha256Raw=sha(fullBytes);
  const compact=JSON.stringify(summary,null,2)+'\n';if(Buffer.byteLength(compact)>65536)throw Error('compact JSON exceeds 64 KiB: '+Buffer.byteLength(compact));
  fs.mkdirSync(path.dirname(json),{recursive:true});fs.writeFileSync(json,compact);fs.mkdirSync(path.dirname(md),{recursive:true});fs.writeFileSync(md,markdown(summary,faceCaps));writeJson(path.join(out,'summary.json'),summary);writeJson(path.join(out,'face_caps.json'),{limits:{materials:KIT_RENDER.cardFaceMaxMaterials,windows:KIT_RENDER.cardFaceMaxWindows,patches:KIT_RENDER.cardFaceMaxPatches},faces:faceCaps});
  console.log(JSON.stringify({cells:summary.cells,ringA:summary.ringA,mapping:summary.mapping,memory:summary.memory,jsonBytes:Buffer.byteLength(compact),fullSha256Raw:summary.fullSha256Raw}));return summary;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const args={};for(let i=2;i<process.argv.length;i+=2)args[process.argv[i].replace(/^--/,'')]=process.argv[i+1];
  if(!['scale','ring-a','out','json','md'].every(k=>args[k])){console.error('usage: ring_cards.mjs --scale S --ring-a q=dir,... --out dir --json file --md file');process.exitCode=1;}
  else await runAnalysis({scale:args.scale,ringA:args['ring-a'],out:args.out,json:args.json,md:args.md}).catch(e=>{console.error(e.stack);process.exitCode=1;});
}
