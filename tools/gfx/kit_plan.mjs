// --core writes the inert runtime plan; no game module consumes it until XB2c.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {loadCore,loadKits,prepare} from './xb1_lib/data.mjs';
import {assign} from '../../js/gfx/kits/signature.js';
import {variantOf} from '../../js/gfx/kits/variant.js';
import {layout} from '../../js/gfx/kits/grammar.js';
import {RB_B64} from '../../js/buildings_real.js';
import {roadHW,sidewalkW} from '../../js/xsection.js';
import {loadPlanTable,recordFromPlan} from '../../js/gfx/kits/plan.js';
import {KIT_RENDER} from '../../js/gfx/kits/render_consts.js';
const root=new URL('../../',import.meta.url),sha=x=>createHash('sha256').update(x).digest('hex'),file=p=>fs.readFileSync(new URL(p,root));
// Shared with the existing XB1 digest. Geometry follows imports rather than a module hand list.
const XB1_PATHS=['js/gfx/kits/types.js','js/gfx/kits/grammar.js','js/gfx/kits/variant.js',
 'js/gfx/kits/signature.js','tools/gfx/xb1_lib/data.mjs','tools/gfx/xb1_lib/geometry.mjs',
 'tools/gfx/xb1_lib/colour.mjs'];
/** Hash the static LOD0/card import closure plus all authored kit/shopfront inputs.
 * Literal dynamic imports at the material-owner boundary are deliberately not static edges.
 * rootPath is injectable for temporary-copy regression tests and offline evidence.
 */
export function kitGeometry(rootPath=root){
 const base=rootPath instanceof URL?rootPath:pathToFileURL(path.resolve(rootPath)+path.sep);
 const excluded=new Set(XB1_PATHS),visited=new Set(),files=new Set();
 function visit(name){
  if(visited.has(name))return;visited.add(name);
  const url=new URL(name,base),bytes=fs.readFileSync(url);
  if(!excluded.has(name))files.add(name);
  if(!/\.(?:m?js)$/.test(name))return;
  const source=bytes.toString('utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g,
   token=>token.startsWith('//')||token.startsWith('/*')?token.replace(/[^\n]/g,' '):token);
  const imports=[...source.matchAll(/^\s*import\s+(?:[^;]*?\s+from\s*)?['"]([^'"\n]+)['"]/gm),
   ...source.matchAll(/^\s*export\s+(?:\*|\{[^}]*\})\s*(?:as\s+\w+\s+)?from\s*['"]([^'"\n]+)['"]/gm)];
  for(const match of imports){
   if(!match[1].startsWith('.'))continue;
   const relative=path.posix.normalize(path.posix.join(path.posix.dirname(name),match[1]));
   if(relative.startsWith('../'))throw Error('Geometry import outside project: '+relative);
   visit(relative);
  }
 }
 for(const entry of ['js/gfx/kits/lod0.js','js/gfx/kits/cards.js'])visit(entry);
 function authored(dir,jsonOnly=false){
  for(const item of fs.readdirSync(new URL(dir+'/',base),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
   const name=dir+'/'+item.name;if(item.isDirectory())authored(name,jsonOnly);
   else if(item.isFile()&&(!jsonOnly||name.endsWith('.json')))files.add(name);
  }
 }
 authored('content/gfx/kits');authored('content/gfx/shopfront',true);
 const sorted=[...files].filter(p=>!excluded.has(p)).sort();
 return {sha256:sha(sorted.map(p=>p+':'+sha(fs.readFileSync(new URL(p,base)))).join('\n')),files:sorted};
}
function dictionary(){const values=[],map=new Map();return {values,index(x){const s=JSON.stringify(x);if(!map.has(s)){map.set(s,values.length);values.push(x);}return map.get(s);}};}
function neighbours(records,eaves){
 const grid=new Map(),out=new Map(),cell=30,tol=KIT_RENDER.partyTolerance;
 function keys(a,b){const keys=[];for(let x=Math.floor((Math.min(a[0],b[0])-tol)/cell);x<=Math.floor((Math.max(a[0],b[0])+tol)/cell);x++)for(let z=Math.floor((Math.min(a[1],b[1])-tol)/cell);z<=Math.floor((Math.max(a[1],b[1])+tol)/cell);z++)keys.push(x+','+z);return keys;}
 for(const r of records)for(let i=0;i<r.footprint.length;i++){const a=r.footprint[i],b=r.footprint[(i+1)%r.footprint.length],row={building:r.index,a,b};for(const k of keys(a,b)){if(!grid.has(k))grid.set(k,[]);grid.get(k).push(row);}}
 for(const r of records)for(let i=0;i<r.footprint.length;i++)if(r.edgeRoles[i]==='party'){
  const a=r.footprint[i],b=r.footprint[(i+1)%r.footprint.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);let max=0;
  if(L>=1)for(const q of new Set(keys(a,b).flatMap(k=>grid.get(k)||[]))){if(q.building===r.index)continue;const c=q.a,d=q.b;if(Math.abs(dx*(c[1]-a[1])-dz*(c[0]-a[0]))/L>tol||Math.abs(dx*(d[1]-a[1])-dz*(d[0]-a[0]))/L>tol)continue;const u=((c[0]-a[0])*dx+(c[1]-a[1])*dz)/L,w=((d[0]-a[0])*dx+(d[1]-a[1])*dz)/L;if(Math.min(L,Math.max(u,w))-Math.max(0,Math.min(u,w))>=1-1e-8)max=Math.max(max,eaves[q.building]);}
  out.set(r.index+':'+i,max);
 }return out;
}
export function generatePlan({out='js/gfx/kits/plan_core_data.js',verify=true}={}){
 const started=performance.now(),{D,records,roads}=loadCore(),kits=loadKits(),offline=prepare(records,kits),assigned=assign(offline,kits.variants),assignedAt=performance.now(),eaves=offline.map((r,i)=>r.type.kitted?layout(r,kits.raw[assigned[i].kit],variantOf(kits.variants[assigned[i].kit],r.variantSeed,assigned[i].k,r.ctx)).eave:r.height),party=neighbours(offline,eaves);
 const contexts=dictionary(),types=dictionary(),names=[null,...kits.index.kits.map(k=>k.family)],data=Buffer.alloc(D.nB*12),roleBytes=Buffer.alloc(Math.ceil(D.x.length/4)),partyList=[],roadMap=new Map(roads.segments.map(s=>[s.road.id,s.road]));let roadWidths=0,fallbackWidths=0,unmeasuredWidths=0;
 for(let b=0;b<D.nB;b++){
  const r=offline[b],a=assigned[b],o=b*12,road=roadMap.get(r.roadId);data.writeUInt8(r.type.kitted?names.indexOf(a.kit):0,o);data.writeUInt8(r.frontEdge,o+1);data.writeUInt16LE(a.k==='x'?65535:a.k==null?65534:a.k,o+2);data.writeUInt16LE(contexts.index(r.ctx),o+4);data.writeUInt16LE(types.index(r.type),o+6);
  const width=road?(roadWidths++,2*roadHW(road)):Number.isFinite(r.frontDistance)?(fallbackWidths++,2*r.frontDistance):(unmeasuredWidths++,KIT_RENDER.streetWidthFallback),side=road?sidewalkW(road):KIT_RENDER.layoutSidewalkWidth;
  data.writeUInt16LE(Math.min(65535,Math.max(1,Math.round(width*100))),o+8);data.writeUInt16LE(Math.min(65535,Math.max(0,Math.round(side*100))),o+10);
  for(let j=D.vStart[b];j<D.vStart[b+1];j++){roleBytes[j>>2]|=D.edge[j]<<((j&3)*2);if(D.edge[j]===3)partyList.push(party.get(b+':'+(j-D.vStart[b]))||0);}
 }
 const partyBuffer=Buffer.alloc(partyList.length*4);partyList.forEach((v,i)=>partyBuffer.writeFloatLE(v,i*4));
 const xb1Paths=XB1_PATHS;
 const variantFiles=Object.fromEntries(fs.readdirSync(new URL('content/gfx/kits/variant/',root)).filter(p=>p.endsWith('.json')).sort().map(p=>[p,sha(file('content/gfx/kits/variant/'+p))]));
 const sources={rb:sha(RB_B64),kits:sha(file('content/gfx/kits/index.json')),type_rules:sha(file('content/gfx/type_rules.json')),xb1:sha(xb1Paths.map(p=>p+':'+sha(file(p))).join('\n')),xb1Files:Object.fromEntries(xb1Paths.map(p=>[p,sha(file(p))])),xsection:sha(file('js/xsection.js')),variant_tables:sha(JSON.stringify(variantFiles)),variantFiles,kitGeometry:kitGeometry().sha256};
 const module={schema:'hp.gfx.kitplan/1',count:D.nB,vertices:D.x.length,layoutSidewalkWidth:KIT_RENDER.layoutSidewalkWidth,kits:names,sources,contexts:contexts.values,types:types.values,data:data.toString('base64'),roles:roleBytes.toString('base64'),party:partyBuffer.toString('base64')};
 let mismatches=0,checked=0;if(verify){const table=loadPlanTable(module);for(let b=0;b<D.nB;b++){const ref=offline[b],r=recordFromPlan(table,D,b);try{assert.deepEqual(r.ctx,ref.ctx);assert.equal(r.variantSeed,ref.variantSeed);assert.equal(r.k,assigned[b].k);if(ref.type.kitted){const raw=kits.raw[assigned[b].kit],v=kits.variants[assigned[b].kit],p=variantOf(v,r.variantSeed,r.k,r.ctx),pRef=variantOf(v,ref.variantSeed,assigned[b].k,ref.ctx);assert.deepEqual(p,pRef);assert.deepEqual(layout(r,raw,p),layout(ref,raw,pRef));}checked++;}catch(error){mismatches++;if(mismatches<4)console.error(ref.id,error.message);}}}
 if(mismatches)throw Error('Plan parity mismatches: '+mismatches);
 const text='// GENERATED by tools/gfx/kit_plan.mjs from '+JSON.stringify(sources)+' — do not hand-edit\nexport default '+JSON.stringify(module)+';\n';if(Buffer.byteLength(text)>1.5*1024*1024)throw Error('Plan exceeds 1.5 MiB');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,text);
 return {count:D.nB,checked,mismatches,bytes:Buffer.byteLength(text),sha256:sha(text),contexts:contexts.values.length,types:types.values.length,partyEdges:partyList.length,partyTouched:partyList.filter(x=>x>0).length,roadWidths,fallbackWidths,unmeasuredWidths,assignMs:assignedAt-started,totalMs:performance.now()-started,sources};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const args=process.argv.slice(2);if(!args.includes('--core'))throw Error('Use --core [--out module.js]');console.log(JSON.stringify(generatePlan({out:args.includes('--out')?args[args.indexOf('--out')+1]:undefined})));}
