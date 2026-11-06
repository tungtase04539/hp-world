// XB9: deterministic CPU census and material audit. No GPU timings.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
export const sha=text=>createHash('sha256').update(text).digest('hex');
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const edge=(a,i,j,n)=>Array.from({length:n},(_,k)=>a[j*n+k]-a[i*n+k]);
/** Singular values of metres-UV against a triangle's world tangent plane.
 * Both axes are tested: an area-preserving anisotropic stretch still fails. */
export function uvDensity(b,tile){
 let area=0,bad=0,weighted=0,min=Infinity,max=0,degenerate=0;
 for(let k=0;k<b.i.length;k+=3){
  const [a,c,d]=b.i.slice(k,k+3),e=edge(b.p,a,c,3),f=edge(b.p,a,d,3),u=edge(b.u,a,c,2).map(x=>x*tile),v=edge(b.u,a,d,2).map(x=>x*tile);
  const ee=dot(e,e),ef=dot(e,f),ff=dot(f,f),det=ee*ff-ef*ef;
  if(det<=1e-18){degenerate++;continue;}const ar=Math.sqrt(det)/2,uu=dot(u,u),uv=dot(u,v),vv=dot(v,v);
  const tr=(ff*uu+ee*vv-2*ef*uv)/det,prod=Math.max(0,(uu*vv-uv*uv)/det),disc=Math.sqrt(Math.max(0,tr*tr-4*prod));
  const lo=Math.sqrt(Math.max(0,(tr-disc)/2)),hi=Math.sqrt(Math.max(0,(tr+disc)/2));
  area+=ar;weighted+=ar*Math.sqrt(lo*hi);min=Math.min(min,lo);max=Math.max(max,hi);
  if(lo<.75-1e-6||hi>1.25+1e-6)bad+=ar;
 }
 return {area,badArea:bad,badAreaShare:area?bad/area:0,mean:area?weighted/area:0,min:Number.isFinite(min)?min:0,max,degenerate};
}
export async function buildCensus(){
 const {LM_MODULES,TARGETS,makeCtx}=await import('../../../js/lm/index.js');
 const terrain=await import('../../../js/terrain.js');const kit=await import('../../../js/lm/kit.js');
 const result={tier:Number(process.env.HP_TIER||3),modules:{}};
 for(const [name,file] of Object.entries(LM_MODULES).filter(([,f])=>f)){
  const mod=(await import(new URL('../../../js/lm/'+file,import.meta.url))).default;
  const world={lmMasses:[],facadeMats:[],roadNet:null},deps={world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck};
  const {k,pend}=makeCtx(name,TARGETS[mod.target||name],deps,null),original=k.builder;
  k.builder=opt=>{const B=original(opt),col=B._col;B.xb9Paints=new Map();B._col=function(...args){let paints=this.xb9Paints.get(this.mk+'|'+this.bk);if(!paints){paints=new Map();this.xb9Paints.set(this.mk+'|'+this.bk,paints);}const key=this.c.map(x=>x.toPrecision(7)).join(',');const item=paints.get(key)||{linear:[...this.c],verts:0};item.verts++;paints.set(key,item);return col.apply(this,args);};return B;};
  await mod.build(k);const buckets=[],raw=[];
  for(const B of pend.builders)for(const [band,b] of B.bufs){
   if(!b.i.length)continue;const custom=B.custom.get(b.mk),m=custom?custom.m:kit.material(b.mk),key=(custom?name:'kit')+':'+b.mk;
   // Unchanged MATDEF values are exposed by materialTile after the hook commit.
   const tiles={flat:1,stucco:4,stone:2,tileFR:1,tileVN:.9,wood:1.5,louvre:.5,glass:1,cutout:.6,bronze:1,slate:1.2,brick:1.2};
   const tile=custom?custom.tile:(kit.materialTile?.(b.mk)??tiles[b.mk]);const rawUV=custom?custom.raw:['glass','cutout'].includes(b.mk);
   const uv=uvDensity(b,tile);const eligible=m.side===0&&!m.transparent&&!m.alphaTest&&m.vertexColors&&!rawUV&&!b.instances;
   const paints=[...(B.xb9Paints.get(b.mk+'|'+b.bk)?.values()||[])];
   buckets.push({key,band,bk:b.bk,tris:b.i.length/3,verts:b.p.length/3,tile,raw:rawUV,eligible,side:m.side,instanced:!!b.instances,uv,paints});
   raw.push({...b,key,frame:B.f,nearR:B.nearR,tile,paints});
  }
  result.modules[name]={buckets,calls:buckets.length,tris:buckets.reduce((n,b)=>n+b.tris,0),raw,solids:pend.solids,frame:k.F};
 }
 return result;
}
const serializable=census=>({...census,modules:Object.fromEntries(Object.entries(census.modules).map(([name,m])=>[name,{...m,raw:undefined}]))});
async function main(){
 const args=process.argv.slice(2),value=(name,def)=>{const i=args.indexOf('--'+name);return i<0?def:args[i+1];};
 if(!args.includes('--census')&&!args.includes('--tier')){
  const audits=[];for(const tier of [3,1]){
   const run=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--tier',String(tier)],{encoding:'utf8',maxBuffer:32*1024*1024});
   if(run.status!==0)throw Error(run.stderr||run.stdout);audits.push(JSON.parse(run.stdout.split('XB9_JSON ')[1]));
  }
  const audit={schema:'hp.gfx.xb9_audit/1',tiers:audits},out=value('out',null);if(out)writeAudit(out,audit);
  console.log(JSON.stringify({tiers:audits.map(a=>({tier:a.tier,rows:a.results.length,pass:a.pass})),out}));
  if(audits.some(a=>!a.pass))process.exitCode=1;return;
 }
 process.env.HP_TIER=value('tier','3');await import('../../../tests/net/register.mjs');
 const census=await buildCensus();
 if(args.includes('--census')){console.log('XB9_JSON '+JSON.stringify(serializable(census)));return;}
 const audit=await auditCensus(census);const out=value('out',null);if(out)writeAudit(out,audit);console.log('XB9_JSON '+JSON.stringify(audit));
}

const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI;
export function lab(linear){
 const [r,g,b]=linear,xyz=[(r*.4124564+g*.3575761+b*.1804375)/.95047,r*.2126729+g*.7151522+b*.072175,(r*.0193339+g*.119192+b*.9503041)/1.08883];
 const f=xyz.map(x=>x>216/24389?Math.cbrt(x):x*(24389/27)/116+16/116);
 return [116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])];
}
// CIEDE2000, D65 Lab, kL=kC=kH=1. Kept local to this QA tool.
export function deltaE2000([L1,a1,b1],[L2,a2,b2]){
 const C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),C=(C1+C2)/2,G=.5*(1-Math.sqrt(C**7/(C**7+25**7)));
 const ap1=(1+G)*a1,ap2=(1+G)*a2,cp1=Math.hypot(ap1,b1),cp2=Math.hypot(ap2,b2),cp=(cp1+cp2)/2;
 const hue=(a,b)=>(deg(Math.atan2(b,a))+360)%360,h1=hue(ap1,b1),h2=hue(ap2,b2);
 const dL=L2-L1,dC=cp2-cp1;let dh=h2-h1;
 if(cp1*cp2===0)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;
 const dH=2*Math.sqrt(cp1*cp2)*Math.sin(rad(dh/2)),lm=(L1+L2)/2;
 let hm=h1+h2;if(cp1*cp2!==0)hm=Math.abs(h1-h2)<=180?hm/2:(hm+(hm<360?360:-360))/2;
 const T=1-.17*Math.cos(rad(hm-30))+.24*Math.cos(rad(2*hm))+.32*Math.cos(rad(3*hm+6))-.20*Math.cos(rad(4*hm-63));
 const sl=1+.015*(lm-50)**2/Math.sqrt(20+(lm-50)**2),sc=1+.045*cp,sh=1+.015*cp*T;
 const rt=-2*Math.sqrt(cp**7/(cp**7+25**7))*Math.sin(rad(60*Math.exp(-(((hm-275)/25)**2))));
 return Math.sqrt((dL/sl)**2+(dC/sc)**2+(dH/sh)**2+rt*(dC/sc)*(dH/sh));
}
export function triangleMultisetHash(buffers){
 const triangles=[];
 for(const b of buffers)for(let t=0;t<b.i.length;t+=3){
  const coords=[];for(let v=0;v<3;v++)for(let axis=0;axis<3;axis++)coords.push(Math.fround(b.p[b.i[t+v]*3+axis]));
  triangles.push(coords.join(','));
 }
 return sha(triangles.sort().join('\n'));
}
const lum=a=>a[0]*.2126+a[1]*.7152+a[2]*.0722;
function writeAudit(out,data){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});const json=JSON.stringify(data);fs.writeFileSync(out,out.endsWith('.gz')?gzipSync(json):json+'\n');}
function candidateRows(key,tokens,catalog,candidates,age){
 const families={stucco:['wall_plaster_white'],stone:['wall_granite_cladding','wall_washedstone_grey'],brick:['wall_brick_french_old','wall_brick_red'],tileFR:['roof_clay_interlock'],tileVN:['roof_clay_flat','roof_glazed_green','roof_glazed_yellow'],wood:['wall_wood_planks','door_wood_panel'],louvre:['door_louvre_green','door_louvre_blue','door_louvre_brown'],zinc:['roof_tole_galv'],nn_ashlar:['wall_granite_cladding','wall_washedstone_grey']};
 const result=[];for(const family of families[key.split(':')[1]]??[]){
  const rows=catalog.materials.filter(r=>r.family===family&&candidates.rows[r.id]);
  if(rows.some(r=>r.variant))result.push(tokens.variantForAge(family,age));else result.push(...rows);
 }
 return result;
}
export async function auditCensus(census){
 const [{createMaterialLibrary},{landmarkRows,landmarkCapacities},tokenAPI,{convertLandmarkBuffers},THREE,{budgetFor},formats]=await Promise.all([
  import('../../../js/gfx/materials/library.js'),import('../../../js/gfx/materials/shared.js'),import('../../../js/gfx/materials/tokens.js'),
  import('../../../js/gfx/lm/convert.js'),import('../../../lib/three.module.js'),import('../../../js/gfx/budget.js'),import('../../../js/gfx/tex_formats.js')]);
 const catalog=read('content/gfx/materials.json'),residency=read('content/gfx/material_residency.json'),mapping=read('content/gfx/lm_materials.json'),candidates=read('tests/fixtures/gfx_xb9/candidates.json');
 const selected=landmarkRows(mapping,catalog),tokens=tokenAPI.createTokens(catalog),catalogSha=sha(JSON.stringify(catalog));
 const baseHashes=Object.fromEntries(Object.entries(census.modules).map(([name,m])=>[name,triangleMultisetHash(m.raw)]));
 const colors=[],uv=[],results=[],allocations=[];
 for(const [name,m] of Object.entries(census.modules)){
  const keys=[...new Set(m.raw.map(b=>b.key))];for(const key of keys){
   const buckets=m.raw.filter(b=>b.key===key),meta=m.buckets.filter(b=>b.key===key),paintMap=new Map();
   for(const b of buckets)for(const paint of b.paints){const k=paint.linear.join(',');const item=paintMap.get(k)||{linear:paint.linear,verts:0};item.verts+=paint.verts;paintMap.set(k,item);}
   if(!paintMap.size)for(const b of buckets)for(let i=0;i<b.c.length;i+=3){const linear=b.c.slice(i,i+3),k=linear.join(',');const item=paintMap.get(k)||{linear,verts:0};item.verts++;paintMap.set(k,item);}
   const paints=[...paintMap.values()];const options=candidateRows(key,tokens,catalog,candidates,mapping.modules[name].age.value);
   const weightedDE=row=>{const typ=lab(tokenAPI.paintLinear(tokens.token(row.tok).albedo_srgb.typ));return paints.reduce((n,p)=>n+deltaE2000(lab(p.linear),typ)*p.verts,0)/Math.max(1,paints.reduce((n,p)=>n+p.verts,0));};
   options.sort((a,b)=>weightedDE(a)-weightedDE(b));const row=selected.modules[name]?.[key]??options[0],tok=row?tokens.token(row.tok):null;
   let shifted=0,vertices=0;
   for(const b of buckets)for(let i=0;i<b.c.length;i+=3){vertices++;if(tok){const source=b.c.slice(i,i+3),l=lum(source),clamped=lum(tokenAPI.clampLum(source,tok));if(Math.abs(clamped-l)/Math.max(l,1e-10)>.05)shifted++;}}
   colors.push({module:name,key,converted:!!selected.modules[name]?.[key],row:row?.uid??null,distinctPaints:paints.length,
    paints:paints.map(p=>({...p,srgb:p.linear.map(tokenAPI.linearToSrgb),deltaE2000:tok?deltaE2000(lab(p.linear),lab(tokenAPI.paintLinear(tok.albedo_srgb.typ))):null})),
    weightedDeltaE:tok?weightedDE(row):null,vertices,clampShiftOver5:tok?shifted/vertices:null,provisionalAge:mapping.modules[name].age});
   const area=meta.reduce((n,b)=>n+b.uv.area,0),badArea=meta.reduce((n,b)=>n+b.uv.badArea,0);
   uv.push({module:name,key,area,badArea,badAreaShare:area?badArea/area:0,excluded:mapping.excluded[key]??null,converted:!!selected.modules[name]?.[key]});
  }
 }
 const rows=[...catalog.materials,...catalog.decals];
 const manifestRows=rows.map(r=>({...r,maps:Object.fromEntries([r.kind==='mask'?'mask':'albedo',...(r.kind==='card'||r.renderClass==='decal'||r.kind==='mask'?[]:['nrao'])].map(map=>[map,{full:r.uid+'.'+map+'.full',lite:r.uid+'.'+map+'.lite'}]))}));
 const manifest={rows:manifestRows,files:manifestRows.flatMap(r=>Object.values(r.maps).flatMap(m=>Object.values(m).map(path=>({path}))))};
 for(const profile of ['T3','T2','T2M','T1','T0'])for(const state of ['token','published']){
  const caps=residency.profiles[profile].desktop.caps,capacityPlan=landmarkCapacities({profile,catalog,residency,rows:selected.ids,caps});
  const renderer={initTexture(){},copyTextureToTexture(){}},textures={ready:Promise.resolve(),info:()=>({caps}),async load(row,map){
   const variant=tokenAPI.rowVariant(row,profile,catalog),target=formats.predictFormat(map==='albedo'?(row.alphaMeaning==='none'?'albedo':'albedoA'):map,caps);
   const mips=Array.from({length:variant.levels},(_,i)=>{const width=Math.max(1,variant.w>>i),height=Math.max(1,variant.h>>i);return {width,height,data:new Uint8Array(formats.levelBytes(width,height,target))};});
   return new THREE.CompressedTexture(mips,variant.w,variant.h,target.format);
  }};
  const lib=createMaterialLibrary({renderer,profile,catalog,residency,capacities:capacityPlan.capacities,texManifest:state==='token'?null:manifest,textures});
  await lib.ready;const lease=await lib.acquire(selected.ids);while(lib.tick());const stats=lib.stats();
  const reservedMasks=residency.profiles[profile].desktop.pools.filter(p=>p.key.startsWith('mask:')).reduce((n,p)=>n+p.textureBytes+p.tableBytes,0);
  allocations.push({profile,state,allocated:stats.allocated,limit:budgetFor(profile).gfx2TexMiB*1048576,fits:stats.fits,reservedMaskBytes:reservedMasks,withLazyMasks:state==='published'?stats.allocated+reservedMasks:null,additions:capacityPlan.additions,rowIdentities:capacityPlan.rowIdentities,pools:stats.pools,programs:lib.programKeys()});
  for(const [name,m] of Object.entries(census.modules)){
   const descriptor={v:1,profile,catalogSha,rows:{}};
   for(const [key,row] of Object.entries(selected.modules[name])){
    const p=lib.place(row.uid),source=m.raw.find(b=>b.key===key);if(!source)continue;
    descriptor.rows[key]={row:row.uid,pool:p.poolKey,kind:p.kind,layer:p.layer,typLin:tokenAPI.paintLinear(tokens.token(row.tok).albedo_srgb.typ),tile:source.tile};
   }
   const converted=convertLandmarkBuffers(m.raw,descriptor),tris=converted.buffers.concat(converted.gfx).reduce((n,b)=>n+b.i.length/3,0),hash=triangleMultisetHash([...converted.buffers,...converted.gfx]);
   results.push({module:name,tier:census.tier,profile,state,baseMeshes:m.calls,meshes:converted.buffers.length+converted.gfx.length,groups:converted.gfx.length,baseTris:m.tris,tris,
    converted:converted.converted,convertedShare:m.tris?converted.converted.tris/m.tris:0,addedVertexBytes:converted.addedBytes,baseHash:baseHashes[name],convertedHash:hash,
    allocatedTextureBytes:stats.allocated,budgetTextureBytes:stats.limit,pass:tris===m.tris&&hash===baseHashes[name]&&converted.buffers.length+converted.gfx.length<=m.calls&&stats.fits});
  }
  lib.release(lease);lib.dispose();
 }
 return {schema:'hp.gfx.xb9_audit/1',tier:census.tier,catalogSha,mappingSha:sha(JSON.stringify(mapping)),colors,uv,allocations,results,pass:results.every(r=>r.pass)};
}
export function designTable(audit){
 const lines=['| Module | Key | Row (converted / candidate) | Paints | Weighted ΔE2000 | Clamp >5% vertices |','| --- | --- | --- | ---: | ---: | ---: |'];
 for(const c of audit.colors)lines.push(`| ${c.module} | ${c.key} | ${c.row??'—'} (${c.converted?'converted':'candidate only'}) | ${c.distinctPaints} | ${c.weightedDeltaE?.toFixed(3)??'—'} | ${c.clampShiftOver5===null?'—':(c.clampShiftOver5*100).toFixed(3)+'%'} |`);
 return lines.join('\n');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
