// Deterministic, offline, module-local AO. Native Node only; no scene or network.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync,deflateSync} from 'node:zlib';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {buildAOBVH,traceAORay} from '../../js/gfx/kits/ao_bvh.js';
import {canonicalAOModule,canonicalAOJSON,normalizeAOConfig,aoCompare,aoTangentFrame,
 aoFaceChart,aoChartPoint,aoFaceWeights,aoNearestFacePoint,aoFaceTriangles,aoDot,aoSub,aoCross,aoUnit,aoToLocal,
 extractAOModules,validateAOCatalog,sampleAOReceiver,mapAOVertices} from '../../js/gfx/kits/ao_geometry.js';

const root=fileURLToPath(new URL('../../',import.meta.url)),HASH=/^[a-f0-9]{64}$/;
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=p=>fs.readFileSync(path.join(root,p));
const json=p=>JSON.parse(read(p));
export const DEFAULT_AO_CONFIG=Object.freeze(normalizeAOConfig({}));

function hash32(text) {
 let x=2166136261;for(let i=0;i<text.length;i++)x=Math.imul(x^text.charCodeAt(i),16777619)>>>0;
 x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);return (x^(x>>>16))>>>0;
}
function generator(seed) {
 let x=seed||0x9e3779b9;
 return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};
}
/** Independent integer streams per module/receiver/sample. Rejection disk and
 * Malley lift use only arithmetic/sqrt. Never trig, time, worker ID or global RNG.
 */
export function aoSampleHits({moduleKey,receiver,point,sample,config,bvh,trace}) {
 const rng=generator(hash32(moduleKey+'\n'+receiver.id+'\n'+sample+'\n'+config.seed)),{u,v}=aoTangentFrame(receiver.normal),n=receiver.normal;
 let hits=0;
 const origin=point.map((x,i)=>x+n[i]*config.epsilonM);
 for(let ray=0;ray<config.rays;ray++) {
  let x,y,r2;do{x=2*rng()-1;y=2*rng()-1;r2=x*x+y*y;}while(r2>=1||r2===0);
  const z=Math.sqrt(1-r2),direction=n.map((q,i)=>u[i]*x+v[i]*y+q*z);
  const options={origin,direction,maxDistanceM:config.maxDistanceM,epsilonM:config.epsilonM};
  if((trace?trace(options):traceAORay(bvh,options))!==null)hits++;
 }
 return hits;
}
export function aoSampleByte(options) {
 const hits=aoSampleHits(options),N=options.config.rays;
 return Math.floor((255*(N-hits)+Math.floor(N/2))/N);
}

function bakeOne({signature,key,config}) {
 const module=JSON.parse(signature),bvh=buildAOBVH(module.occluderTriangles),receivers=[];
 for(const receiver of module.receiverFaces) {
  if(config.representation==='vertex-u8') {
   const values=receiver.positions.map((point,i)=>aoSampleByte({moduleKey:key,receiver,point,sample:'vertex:'+i,config,bvh}));
   receivers.push({id:receiver.id,values:Buffer.from(values).toString('base64')});
  } else {
   const localUV=aoFaceChart(receiver),s=config.chartSize,pixels=Buffer.alloc(s*s);
   for(let y=0;y<s;y++)for(let x=0;x<s;x++) {
    // Endpoints are receiver boundaries; gutter extends them. Outside a clipped
    // polygon, sample its closest boundary, never another chart or a solid mask.
    const point=aoNearestFacePoint(receiver,aoChartPoint(localUV,x/(s-1),y/(s-1)));
    pixels[y*s+x]=aoSampleByte({moduleKey:key,receiver,point,sample:'texel:'+y+':'+x,config,bvh});
   }
   receivers.push({id:receiver.id,localUV,pixels:pixels.toString('base64')});
  }
 }
 return {key,signature,family:module.family,module:module.module,profile:module.profile,state:module.state,receivers};
}

function packAtlas(modules,config) {
 const s=config.chartSize,tile=s+2,count=1+modules.reduce((n,m)=>n+m.receivers.length,0);
 let columns=1;while(columns*columns<count)columns++;
 const width=Math.max(4,columns*tile),height=Math.max(4,Math.ceil(count/columns)*tile);
 if(width>4096||height>4096)throw Error('AO atlas capacity exceeds 4096');
 const pixels=Buffer.alloc(width*height,255);let index=1;
 for(const module of modules)for(const receiver of module.receivers) {
  const x=(index%columns)*tile+1,y=Math.floor(index/columns)*tile+1,bytes=Buffer.from(receiver.pixels,'base64');index++;
  for(let j=-1;j<=s;j++)for(let i=-1;i<=s;i++)pixels[(y+j)*width+x+i]=bytes[Math.max(0,Math.min(s-1,j))*s+Math.max(0,Math.min(s-1,i))];
  delete receiver.pixels;receiver.rect=[x,y,s,s];
 }
 return {width,height,channels:1,encoding:'base64',data:pixels.toString('base64'),neutralUV:[1.5/width,1.5/height],gutter:1,filter:'linear',mipmaps:false};
}
const seal=data=>JSON.parse(canonicalAOJSON({...data,payloadSha256:sha(canonicalAOJSON(data))}));

/** Explicit immutable metre geometry in, canonical inert data out. No filesystem
 * reads or source imports on the call path. CLI supplies the measured source pin.
 */
export async function bakeKitAO({modules,kitGeometry,config,workers=1,taskOrder='forward'}) {
 if(!HASH.test(kitGeometry)||!Array.isArray(modules)||modules.length<1||modules.length>4096)throw Error('Invalid AO sources/modules');
 if(![1,2,4].includes(workers))throw Error('AO workers must be 1, 2 or 4');
 if(!['forward','reverse'].includes(taskOrder))throw Error('Invalid AO task order');
 config=normalizeAOConfig(config);
 const unique=new Map();
 for(const module of modules){const signature=canonicalAOModule(module),key=sha(signature);unique.set(key,{signature,key,config});}
 const tasks=[...unique.values()].sort((a,b)=>aoCompare(a.key,b.key));
 if(taskOrder==='reverse')tasks.reverse();
 const receiverCount=tasks.reduce((n,t)=>n+JSON.parse(t.signature).receiverFaces.length,0);
 if(receiverCount>8192||receiverCount*(config.chartSize+2)*(config.chartSize+2)>4096*4096)throw Error('AO chart capacity');
 let baked;
 if(workers===1) baked=tasks.map(bakeOne);
 else {
  // At most `workers` workers, one disjoint sorted shard each. Results return to
  // the original slot. Timings and worker count cannot enter serialization.
  const handles=[];
  try {
   const pending=Array.from({length:workers},(_,i)=>{
    const shard=tasks.filter((_,j)=>j%workers===i),worker=new Worker(new URL(import.meta.url),{
     workerData:{aoBake:true,tasks:shard},resourceLimits:{maxOldGenerationSizeMb:1024},
     // This worker has no custom loader requirements. Do not forward the test
     // runner's internal V8/process flags (some are invalid for Worker).
     execArgv:[],
    });handles.push(worker);
    return new Promise((resolve,reject)=>{let done=false;worker.once('message',value=>{done=true;resolve(value);});worker.once('error',reject);worker.once('exit',code=>{if(!done)reject(Error('AO worker exited '+code));});});
   });
   baked=(await Promise.all(pending)).flat().sort((a,b)=>aoCompare(a.key,b.key));
  }finally{await Promise.all(handles.map(w=>w.terminate()));}
 }
 baked.sort((a,b)=>aoCompare(a.key,b.key));
 const atlas=config.representation==='atlas-r8'?packAtlas(baked,config):null;
 for(const m of baked)m.lookupKey=sha(canonicalAOJSON({schema:'hp.kit-ao/1',kitGeometry,geometry:m.key,config}));
 return seal({schema:'hp.kit-ao/1',kitGeometry,sources:{kind:'explicit-canonical',kitGeometry},config,representation:config.representation,modules:baked,...(atlas?{atlas}:{})});
}

/** Static module closure including literal dynamic imports, re-exports and JSON
 * imports. Arbitrary runtime imports are not silently resolved to a manual list.
 */
export function aoSourceIdentity() {
 const planFile='js/gfx/kits/plan_core_data.js',planText=read(planFile).toString();
 const match=/export default\s+([\s\S]*);\s*$/.exec(planText);if(!match)throw Error('Unsupported generated plan serialization');
 const plan=JSON.parse(match[1]),excluded=new Set(Object.keys(plan.sources.xb1Files||{}));
 const files=new Map(),visited=new Set(),pending=['js/gfx/kits/lod0.js','js/gfx/kits/cards.js'];
 while(pending.length) {
  const file=pending.pop();if(visited.has(file))continue;visited.add(file);
  const bytes=read(file);if(!excluded.has(file))files.set(file,sha(bytes));
  if(/\.m?js$/.test(file))for(const m of bytes.toString().matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.[^'"\n]+)['"]/g)) {
   const dep=path.posix.normalize(path.posix.join(path.posix.dirname(file),m[1]));
   if(dep.startsWith('../'))throw Error('AO source escaped repo');pending.push(dep);
  }
 }
 function tree(dir) { for(const entry of fs.readdirSync(path.join(root,dir),{withFileTypes:true}).sort((a,b)=>aoCompare(a.name,b.name))) {
  const file=dir+'/'+entry.name;if(entry.isDirectory())tree(file);else if(entry.isFile())files.set(file,sha(read(file)));else throw Error('Non-regular kit source');
 }}
 tree('content/gfx/kits');
 for(const name of fs.readdirSync(path.join(root,'content/gfx/shopfront')).filter(n=>n.endsWith('.json')).sort(aoCompare))files.set('content/gfx/shopfront/'+name,sha(read('content/gfx/shopfront/'+name)));
 const kitGeometryFiles=Object.fromEntries([...files].sort(([a],[b])=>aoCompare(a,b))),kitGeometry=sha(Object.entries(kitGeometryFiles).map(([p,h])=>p+':'+h).join('\n'));
 if(plan.sources.kitGeometry!==undefined&&plan.sources.kitGeometry!==kitGeometry)throw Error('Stale upstream kitGeometry');
 if(plan.sources.kitGeometry!==undefined) {
  const cardsText=read('js/gfx/kits/cards_data.js').toString(),cardsMatch=/export default\s+([\s\S]*);\s*$/.exec(cardsText);
  if(!cardsMatch||canonicalAOJSON(JSON.parse(cardsMatch[1]).sources?.kitFiles)!==canonicalAOJSON(plan.sources))throw Error('Stale upstream cards/plan source chain');
 }
 const consumed={...kitGeometryFiles,...Object.fromEntries([...excluded].map(file=>[file,sha(read(file))]))};
 if(plan.sources.kitGeometry!==undefined)consumed['js/gfx/kits/cards_data.js']=sha(read('js/gfx/kits/cards_data.js'));
 for(const file of ['tools/gfx/bake_kit_ao.mjs','js/gfx/kits/ao_bvh.js','js/gfx/kits/ao_geometry.js','content/gfx/materials.json',planFile])consumed[file]=sha(read(file));
 for(const file of ['js/gfx/kits/worker.js','js/gfx/kits/runtime.js','js/gfx/flags.js','js/gfx/kits/batch.js','js/gfx/kits/ao_bvh.js','js/gfx/kits/ao_geometry.js'])if(file in kitGeometryFiles)throw Error('Unexpected AO/runtime dependency in outgoing kitGeometry closure: '+file);
 return {kitGeometry,kitGeometryMode:plan.sources.kitGeometry?'verified-upstream':'pre-upstream-static-closure',kitGeometryFiles,consumed,planSources:plan.sources,planSha256:sha(read(planFile))};
}

export const SAMPLE_INPUT=Object.freeze({id:'ao1-measure',W:4,H:3.1,bayWidth:4,frontage:4,bayL:6,eave:7,plinth:.6,L:6,E:7,pl:.6,floors:2,tier:3});
/** Exactly three authored modules. Two are currently unreachable by the facade
 * selector; an explicit normalized-module route feeds the REAL assembler. This
 * fixture route is metadata, not an upstream/content/runtime modification.
 */
export function sampleThreeModules({profiles=['T3'],state='closed'}={}) {
 const catalog=json('content/gfx/materials.json'),modules=[],prepared=[],inputs=[];
 for(const profile of profiles)for(const [family,module,route]of [
  ['tube_old','loggia','door_upper'],['fr_villa','arch_window','arch_window'],['port_warehouse','DOCK','DOOR_BAY'],
 ]) {
  const kitRaw=json('content/gfx/kits/'+family+'.json');
  const rec={id:SAMPLE_INPUT.id,index:0,fadeIndex:1,footprint:[[0,0],[4,0],[4,6],[0,6]],edgeRoles:['front','party','party','party'],frontEdge:0,frontage:4,floors:2,groundHeight:0,streetWidth:10};
  const params={...SAMPLE_INPUT,bayW:4,wallThickness:.2,upperLayout:['loggia'],balcony:'none',subtype:'metal_shed',parapet:'none',quoins:false};
  const lay={edges:rec.footprint.map((_,i)=>({edge:i,length:i%2?6:4,role:i?'party':'front',bays:i?[]:[{w:4,kind:family==='port_warehouse'?'door':'window'}]})),storeys:{ground:3.1,upper:[3.9],parapet:0},eave:7,roof:{form:'flat'},shopfront:null};
  // Normalize through the public interpreter. The raw kit and source cap survive.
  const {modules:rawModules,...rest}=kitRaw;
  const routed=route===module?kitRaw:{...rest,modules:{...rawModules,[route]:rawModules[module]}};
  // Only the normalized route is changed; the source raw (materials/caps) stays original.
  const input={rec,kitRaw,params,lay,profile,state,catalog};
  // extractAOModules normalizes when kitNorm is absent. The routed normalizer is
  // imported from the existing module, never copied or interpreted here.
  const norm=normalizeSample(routed);input.kitNorm=norm;
  const result=extractAOModules(input,{moduleAliases:{[route]:module},onlyModules:[module]});
  const occurrence=result.occurrences.find(o=>o.parts[0].floor===1)||result.occurrences[0];
  if(!occurrence&&profile!=='T0')throw Error('Missing real AO sample '+family+'/'+module);
  if(occurrence){modules.push(occurrence.module);prepared.push({family,module,profile,result,occurrence,input});}
  inputs.push({family,module,profile,state,input:SAMPLE_INPUT,rec,params,lay,route:{selector:route,authored:module},occurrence:occurrence?.id??null,parts:occurrence?.parts.length??0,cap:result.assembly.cap,dropped:result.assembly.dropped,diagnostics:result.diagnostics});
 }
 return {modules,prepared,inputs};
}
// Static, public kit normalizer, kept visible to source/import audits.
import {normalizeKit as normalizeSample} from '../../js/gfx/kits/dialects.js';

export function aoModuleText(data) { return '// GENERATED by tools/gfx/bake_kit_ao.mjs; inert numeric AO, do not hand-edit.\nexport default '+canonicalAOJSON(data)+';\n'; }

async function cli(args) {
 const allowed=new Set(['--sample-three','--workers','--out','--compare','--check','--representation']);
 for(let i=0;i<args.length;i++){if(!allowed.has(args[i]))throw Error('Unknown AO argument '+args[i]);if(['--workers','--out','--compare','--representation'].includes(args[i]))i++;}
 const get=(flag,fallback)=>args.includes(flag)?args[args.indexOf(flag)+1]:fallback;
 if(!args.includes('--sample-three')||!get('--out'))throw Error('Use --sample-three --workers <1|2|4> --out <file.js|file.json> [--compare dir] [--check]');
 const decision=[...read('docs/gfx/AO1_ABI.md').toString().matchAll(/^AO_REPRESENTATION:\s*(atlas-r8|vertex-u8)[ \t]*\r?$/gm)];
 if(decision.length!==1)throw Error('Record one measured AO_REPRESENTATION decision first');
 const representation=get('--representation',decision[0][1]);if(representation!==decision[0][1]&&!args.includes('--compare'))throw Error('AO output does not match recorded representation');
 const config=normalizeAOConfig({representation}),workers=Number(get('--workers',1)),source=aoSourceIdentity(),samples=sampleThreeModules();
 const started=performance.now();
 let data=await bakeKitAO({modules:samples.modules,kitGeometry:source.kitGeometry,config,workers});
 delete data.payloadSha256;data.sources=source;data.sampleInputs=samples.inputs;data=seal(data);
 const out=path.resolve(get('--out'));if(!/\.(?:js|json)$/.test(out))throw Error('AO output must be .js or .json');
 if(args.includes('--check')&&args.includes('--compare'))throw Error('--check cannot write comparison evidence');
 const text=out.endsWith('.js')?aoModuleText(data):canonicalAOJSON(data)+'\n';
 if(args.includes('--check')) {if(!fs.existsSync(out)||fs.readFileSync(out,'utf8')!==text)throw Error('AO output is stale');}
 else {fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,text);}
 console.log(canonicalAOJSON({kind:args.includes('--check')?'check':'bake',out,modules:data.modules.length,representation,bytes:Buffer.byteLength(text),payloadSha256:data.payloadSha256,elapsedMs:performance.now()-started,maxRSSKiB:process.resourceUsage().maxRSS,workers}));
 if(args.includes('--compare')) {
  await compareRepresentations({samples,kitGeometry:source.kitGeometry,workers,out:path.resolve(get('--compare'))});
 }
}

// Independent Moller-Trumbore brute-force reference: used ONLY by comparison,
// never by the baker/mapper. Cached triangle edges keep dense reference bounded.
function bruteTracer(triangles) {
 const rows=triangles.map(([a,b,c])=>({a,e:aoSub(b,a),f:aoSub(c,a)}));
 return ({origin:o,direction,maxDistanceM,epsilonM})=>{
  const length=Math.sqrt(aoDot(direction,direction)),d=direction.map(x=>x/length);let nearest=maxDistanceM,hit=-1;
  for(let i=0;i<rows.length;i++) {
   const {a,e,f}=rows[i],px=d[1]*f[2]-d[2]*f[1],py=d[2]*f[0]-d[0]*f[2],pz=d[0]*f[1]-d[1]*f[0],det=e[0]*px+e[1]*py+e[2]*pz;
   if(det===0)continue;
   const tx=o[0]-a[0],ty=o[1]-a[1],tz=o[2]-a[2],u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;
   const qx=ty*e[2]-tz*e[1],qy=tz*e[0]-tx*e[2],qz=tx*e[1]-ty*e[0],v=(d[0]*qx+d[1]*qy+d[2]*qz)/det;if(v<0||u+v>1)continue;
   const distance=(f[0]*qx+f[1]*qy+f[2]*qz)/det;
   if(Number.isFinite(distance)&&distance>=epsilonM&&distance<=nearest){nearest=distance;hit=i;}
  }
  return hit<0?null:{distance:nearest,triangleId:hit};
 };
}
function statistics(values) {
 const sorted=[...values].sort((a,b)=>a-b);
 return {samples:values.length,mae:values.reduce((n,x)=>n+x,0)/(values.length||1),p95:sorted[Math.max(0,Math.ceil(.95*sorted.length)-1)]??0,max:sorted.at(-1)??0};
}
function pointInsideBox(point,part,frame) {
 if(part.shape!=='box'||part.rot.some(x=>x!==0))return false;
 const centre=aoToLocal(part.centre,frame);
 return point.every((p,i)=>Math.abs(p-centre[i])<part.size[i]/2-1e-7);
}
function visibleReceiver(face,point,module,trace,parts,frame) {
 if(parts.some(p=>pointInsideBox(point,p,frame)))return {visible:false,inside:true};
 // Visible means clear line of sight from either of two explicitly fixed
// exterior orthographic viewing directions, in the outward hemisphere.
 const directions=[[.45,.35,1],[-.45,.6,1]];
 const origin=point.map((x,i)=>x+face.normal[i]*1e-5);
 return {inside:false,visible:directions.some(direction=>aoDot(direction,face.normal)>0&&!trace({origin,direction,maxDistanceM:30,epsilonM:1e-5}))};
}
function numericalPNG(width,height,rgb) {
 // Original tiny RGB encoder for evidence only. No dependency/library copying.
 const crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^(c&1?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const chunk=(name,data)=>{const type=Buffer.from(name),head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE(crc(Buffer.concat([type,data])));return Buffer.concat([head,type,data,tail]);};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
 const rows=Buffer.alloc((width*3+1)*height);for(let y=0;y<height;y++)Buffer.from(rgb.subarray(y*width*3,(y+1)*width*3)).copy(rows,y*(width*3+1)+1);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}
function writeCrops({sample,module,values,out}) {
 const valuesByFace=new Map();for(const row of values){let a=valuesByFace.get(row.receiver);if(!a){a=[];valuesByFace.set(row.receiver,a);}a.push(row);}
 // Face-space crops preserve actual metric aspect ratio. All sample points are
 // retained in JSON; green ticks identify exterior-visible points in the plots.
 const charts=module.receiverFaces.map(face=>({face,chart:aoFaceChart(face),values:valuesByFace.get(face.id)||[]}));
 const cells=charts.length,columns=4,cellW=132,cellH=118,width=columns*cellW,height=Math.ceil(cells/columns)*cellH;
 const kinds=['reference','vertex-u8','atlas-r8','atlas-error'];
 for(const kind of kinds) {
  const rgb=new Uint8Array(width*height*3);rgb.fill(28);
  for(let k=0;k<charts.length;k++) {
   const c=charts[k],ox=k%columns*cellW,oy=Math.floor(k/columns)*cellH;
   for(const row of c.values) {
    const d=aoSub(row.point,c.chart.origin),u=(aoDot(d,c.chart.u)-c.chart.min[0])/c.chart.span[0],v=(aoDot(d,c.chart.v)-c.chart.min[1])/c.chart.span[1];
    const x=ox+8+Math.floor(u*(cellW-18)),y=oy+8+Math.floor((1-v)*(cellH-18));
    const value=kind==='reference'?row.reference:kind==='atlas-error'?Math.abs(row['atlas-r8']-row.reference):row[kind];
    const colour=kind==='atlas-error'?[Math.min(255,Math.floor(value*510)),Math.floor(150*(1-value)),0]:[Math.floor(value*255),Math.floor(value*255),Math.floor(value*255)];
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const at=((y+j)*width+x+i)*3;if(x+i>=ox&&x+i<ox+cellW&&y+j>=oy&&y+j<oy+cellH)rgb.set(colour,at);}
    if(row.visible){const at=((y-3)*width+x)*3;rgb.set([0,210,100],at);}
   }
  }
  fs.writeFileSync(path.join(out,sample.family+'-'+sample.module+'-'+kind+'.png'),numericalPNG(width,height,rgb));
 }
 return charts.map((c,i)=>({cell:i,receiver:c.face.id,normal:c.face.normal,metres:c.chart.span,visiblePoints:c.values.filter(r=>r.visible).length}));
}

// Original software orthographic surface projection for NUMERICAL evidence.
// It shades only AO, with a depth buffer; there is no renderer/albedo/light model.
function visibleCrops({sample,module,referenceAt,catalogues,entries,out}) {
 const width=96,height=80,kinds=['reference','vertex-u8','atlas-r8','atlas-error'],crops=[];
 for(const [viewIndex,direction]of [[.45,.35,1],[-.45,.6,1]].entries()) {
  const n=aoUnit(direction),u=aoUnit([n[2],0,-n[0]]),v=aoCross(n,u),project=p=>[aoDot(p,u),aoDot(p,v),aoDot(p,n)];
  const P=module.receiverFaces.flatMap(f=>f.positions.map(project)),lo=[0,1].map(k=>Math.min(...P.map(p=>p[k]))),hi=[0,1].map(k=>Math.max(...P.map(p=>p[k])));
  const scale=Math.min((width-8)/(hi[0]-lo[0]),(height-8)/(hi[1]-lo[1])),cx=(lo[0]+hi[0])/2,cy=(lo[1]+hi[1])/2;
  const screen=p=>{const q=project(p);return [(q[0]-cx)*scale+width/2,(cy-q[1])*scale+height/2,q[2]];};
  const pixels=new Array(width*height),depth=new Float64Array(width*height);depth.fill(-Infinity);
  for(const face of module.receiverFaces) {
   if(aoDot(face.normal,n)<=0)continue;
   for(const indices of aoFaceTriangles(face)) {
    const points=indices.map(i=>face.positions[i]),[a,b,c]=points.map(screen),det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(det===0)continue;
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(width-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(height-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
     const wa=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/det,wb=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/det,wc=1-wa-wb;
     if(wa<0||wb<0||wc<0)continue;
     const z=wa*a[2]+wb*b[2]+wc*c[2],at=y*width+x;if(z<=depth[at])continue;
     depth[at]=z;pixels[at]={face,point:[0,1,2].map(k=>wa*points[0][k]+wb*points[1][k]+wc*points[2][k])};
    }
   }
  }
  const rgb=new Uint8Array(width*kinds.length*height*3);rgb.fill(28);const values=[];
  for(let at=0;at<pixels.length;at++) {
   const p=pixels[at];if(!p)continue;
   const row={pixel:at,receiver:p.face.id,point:p.point,reference:referenceAt(p.face,p.point,'crop:'+viewIndex+':'+at)};
   for(const [rep,catalog]of Object.entries(catalogues))row[rep]=sampleAOReceiver(catalog,entries[rep],entries[rep].receivers.find(r=>r.id===p.face.id),p.point);
   values.push(row);
   for(const [panel,kind]of kinds.entries()) {
    const value=kind==='atlas-error'?Math.abs(row['atlas-r8']-row.reference):row[kind],colour=kind==='atlas-error'?[Math.min(255,Math.floor(value*510)),Math.floor(150*(1-value)),0]:[0,0,0].map(()=>Math.floor(value*255));
    rgb.set(colour,(Math.floor(at/width)*width*kinds.length+panel*width+at%width)*3);
   }
  }
  const file=sample.family+'-'+sample.module+'-visible-'+viewIndex+'.png';fs.writeFileSync(path.join(out,file),numericalPNG(width*kinds.length,height,rgb));
  fs.writeFileSync(path.join(out,file.replace('.png','.json.gz')),gzipSync(canonicalAOJSON(values),{level:9}));
  crops.push({file,direction,width,height,panels:kinds,pixels:values.length,errors:Object.fromEntries(['vertex-u8','atlas-r8'].map(rep=>[rep,statistics(values.map(r=>Math.abs(r[rep]-r.reference)))]))});
 }
 return crops;
}

function dockDiscontinuity({module,referenceAt,catalogues,entries,sample,trace}) {
 if(module.module!=='DOCK')return [];
 const face=module.receiverFaces.find(f=>f.id==='DOCK:0:0/face:0/piece:0'),values=[];
 // Platform front intersects the two rubber boxes by .01m. Sample BOTH sides
 // of every exact bumper edge, including a .1mm pair around each boundary.
 const xs=new Set();for(const centre of [-1.5,1.5])for(let i=0;i<=64;i++)xs.add(centre-.3+i*.6/64);
 for(const edge of [-1.625,-1.375,1.375,1.625])for(const delta of [-.001,-.0001,.0001,.001])xs.add(edge+delta);
 for(const x of [...xs].sort((a,b)=>a-b)) {
  const point=[x,.2,1.5],row={receiver:face.id,point,reference:referenceAt(face,point,'discontinuity:'+x),...visibleReceiver(face,point,module,trace,sample.occurrence.parts,sample.occurrence.frame)};
  for(const [rep,catalog]of Object.entries(catalogues))row[rep]=sampleAOReceiver(catalog,entries[rep],entries[rep].receivers.find(r=>r.id===face.id),point);
  values.push(row);
 }
 return values;
}

/** Both packed candidates against 1024-ray brute force at 169 subtexel points
 * per actual cleaned triangle, plus seam probes. All three modules stay present.
 * Bound: grid13, reference1024; no full catalogue, no GPU/timing claim.
 */
export async function compareRepresentations({samples,kitGeometry,workers,out}) {
 fs.mkdirSync(out,{recursive:true});
 const begun=performance.now(),rows=[],catalogues={},rawData={},timings={};
 for(const representation of ['vertex-u8','atlas-r8']) {
  const began=performance.now(),config=normalizeAOConfig({representation});
  const data=await bakeKitAO({modules:samples.modules,kitGeometry,config,workers});
  fs.writeFileSync(path.join(out,representation+'.json'),canonicalAOJSON(data)+'\n');
  timings[representation]={bakeMs:performance.now()-began,maxRSSKiB:process.resourceUsage().maxRSS,bytes:Buffer.byteLength(canonicalAOJSON(data)),gzipBytes:gzipSync(canonicalAOJSON(data),{level:9}).length};
  catalogues[representation]=await validateAOCatalog(data);rawData[representation]=data;
 }
 const {buildBuildingChunks}=await import('../../js/gfx/kits/lod0.js');
 for(const sample of samples.prepared) {
  const started=performance.now(),module=sample.occurrence.module,signature=canonicalAOModule(module),key=sha(signature),trace=bruteTracer(module.occluderTriangles),referenceConfig=normalizeAOConfig({rays:1024}),values=[],seams=[];
  const referenceAt=(receiver,point,id)=>1-aoSampleHits({moduleKey:key,receiver,point,sample:id,config:referenceConfig,trace})/referenceConfig.rays;
  const entries=Object.fromEntries(Object.entries(catalogues).map(([rep,c])=>[rep,c.modules.find(m=>m.signature===signature)]));
  for(const face of module.receiverFaces) {
   const receivers=Object.fromEntries(Object.entries(entries).map(([rep,m])=>[rep,m.receivers.find(r=>r.id===face.id)]));
   let index=0;
   for(const t of aoFaceTriangles(face)) {
    const [a,b,c]=t.map(i=>face.positions[i]);
    for(let j=0;j<13;j++)for(let i=0;i<13;i++) {
     const r=Math.sqrt((i+.371)/13),s=(j+.619)/13,weights=[1-r,r*(1-s),r*s],point=[0,1,2].map(k=>a[k]*weights[0]+b[k]*weights[1]+c[k]*weights[2]);
     const reference=referenceAt(face,point,'reference:'+index++);
     const row={receiver:face.id,point,reference,...visibleReceiver(face,point,module,trace,sample.occurrence.parts,sample.occurrence.frame)};
     for(const [rep,catalog]of Object.entries(catalogues))row[rep]=sampleAOReceiver(catalog,entries[rep],receivers[rep],point);
     values.push(row);
    }
   }
   // Crease/seam values just INSIDE each receiver boundary avoid ambiguous
   // zero-area corner rays while still testing packed filtering/gutter behavior.
   const centre=face.positions[0].map((_,k)=>face.positions.reduce((n,p)=>n+p[k],0)/face.positions.length);
   for(let edge=0;edge<face.positions.length;edge++)for(const fraction of [.125,.375,.625,.875]) {
    const a=face.positions[edge],b=face.positions[(edge+1)%face.positions.length],point=a.map((x,k)=>(x+(b[k]-x)*fraction)*.999+centre[k]*.001);
    const reference=referenceAt(face,point,'seam:'+edge+':'+fraction),row={receiver:face.id,edge,fraction,point,reference,...visibleReceiver(face,point,module,trace,sample.occurrence.parts,sample.occurrence.frame)};
    for(const [rep,catalog]of Object.entries(catalogues))row[rep]=sampleAOReceiver(catalog,entries[rep],receivers[rep],point);seams.push(row);
   }
  }
  const built=buildBuildingChunks({...sample.input,assembly:sample.result.assembly},{profile:sample.profile,catalog:sample.input.catalog,budget:{residency:null,capacities:64}});
  const mapping={};for(const [rep,catalog]of Object.entries(catalogues)) {
   const result=mapAOVertices({assembly:sample.result,chunks:built,catalog,profile:sample.profile});
   mapping[rep]={matched:result.matched,neutral:result.neutral,ambiguous:result.ambiguous,missing:result.missing,attributeBytes:result.chunks.reduce((n,c)=>n+Object.values(c)[0].byteLength,0)};
  }
  const representations={};
  for(const rep of Object.keys(catalogues)) {
   const entry=entries[rep],catalog=catalogues[rep];
   const payload=rep==='vertex-u8'?Buffer.concat(entry.receivers.map(r=>Buffer.from(r.values,'base64'))):Buffer.concat(entry.receivers.map(r=>{
    const [x,y,w,h]=r.rect,bytes=Buffer.from(catalog.atlas.data,'base64'),tile=Buffer.alloc((w+2)*(h+2));for(let j=-1;j<=h;j++)bytes.copy(tile,(j+1)*(w+2),(y+j)*catalog.atlas.width+x-1,(y+j)*catalog.atlas.width+x+w+1);return tile;
   }));
   const scored=values.map(row=>({...row,error:Math.abs(row[rep]-row.reference)})),worst=[...scored].sort((a,b)=>b.error-a.error).slice(0,12);
   representations[rep]={all:statistics(scored.map(r=>r.error)),visible:statistics(scored.filter(r=>r.visible).map(r=>r.error)),hidden:statistics(scored.filter(r=>!r.visible).map(r=>r.error)),inside:statistics(scored.filter(r=>r.inside).map(r=>r.error)),seams:statistics(seams.map(r=>Math.abs(r[rep]-r.reference))),visibleSeams:statistics(seams.filter(r=>r.visible).map(r=>Math.abs(r[rep]-r.reference))),worst,payloadRawBytes:payload.length,payloadGzipBytes:gzipSync(payload,{level:9}).length,entryJSONBytes:Buffer.byteLength(canonicalAOJSON(entry)),entryJSONGzipBytes:gzipSync(canonicalAOJSON(entry),{level:9}).length,...mapping[rep],samplers:rep==='atlas-r8'?1:0};
  }
  const edgeOwners=new Map(),sharedSeams=[];
  for(const face of module.receiverFaces)for(let edge=0;edge<face.positions.length;edge++) {
   const a=face.positions[edge],b=face.positions[(edge+1)%face.positions.length],id=[canonicalAOJSON(a),canonicalAOJSON(b)].sort(aoCompare).join('|');
   if(!edgeOwners.has(id))edgeOwners.set(id,[]);edgeOwners.get(id).push({face,edge});
  }
  for(const [edge,owners]of edgeOwners)if(owners.length===2)for(const fraction of [.125,.375,.625,.875]) {
   const pair=owners.map(o=>{
    // Convert the canonical edge direction to each polygon's direction.
    const forward=aoCompare(canonicalAOJSON(o.face.positions[o.edge]),canonicalAOJSON(o.face.positions[(o.edge+1)%o.face.positions.length]))<0;
    return seams.find(r=>r.receiver===o.face.id&&r.edge===o.edge&&r.fraction===(forward?fraction:1-fraction));
   });
   if(pair.every(Boolean))sharedSeams.push({edge,fraction,receivers:pair.map(r=>r.receiver),visible:pair.every(r=>r.visible),referenceJump:pair[0].reference-pair[1].reference,errors:Object.fromEntries(['vertex-u8','atlas-r8'].map(rep=>[rep,Math.abs((pair[0][rep]-pair[1][rep])-(pair[0].reference-pair[1].reference))]))});
  }
  for(const rep of Object.keys(representations)) {
   representations[rep].sharedSeams=statistics(sharedSeams.map(r=>r.errors[rep]));
   representations[rep].visibleSharedSeams=statistics(sharedSeams.filter(r=>r.visible).map(r=>r.errors[rep]));
  }
  const plots=writeCrops({sample,module,values,out}),visible=visibleCrops({sample,module,referenceAt,catalogues,entries,out}),discontinuity=dockDiscontinuity({module,referenceAt,catalogues,entries,sample,trace});
  const outlier=discontinuity.length?Object.fromEntries(['vertex-u8','atlas-r8'].map(rep=>[rep,{all:statistics(discontinuity.map(r=>Math.abs(r[rep]-r.reference))),inside:statistics(discontinuity.filter(r=>r.inside).map(r=>Math.abs(r[rep]-r.reference))),outside:statistics(discontinuity.filter(r=>!r.inside).map(r=>Math.abs(r[rep]-r.reference))),worst:[...discontinuity].sort((a,b)=>Math.abs(b[rep]-b.reference)-Math.abs(a[rep]-a.reference)).slice(0,4)}])):null;
  const row={family:sample.family,module:sample.module,profile:sample.profile,receivers:module.receiverFaces.length,triangles:module.occluderTriangles.length,emittedVertices:built.chunks.reduce((n,c)=>n+c.positions.length/3,0),referenceRays:1024,referenceGrid:13,representations,plots,visibleCrops:visible,discontinuity:outlier,compareMs:performance.now()-started,maxRSSKiB:process.resourceUsage().maxRSS};
  rows.push(row);
  fs.writeFileSync(path.join(out,sample.family+'-'+sample.module+'-points.json.gz'),gzipSync(canonicalAOJSON({values,seams,sharedSeams,discontinuity}),{level:9}));
  // Checkpoint after EACH module; interrupted comparison keeps measured rows.
  fs.writeFileSync(path.join(out,'comparison.json'),canonicalAOJSON({complete:rows.length===3,reference:{rays:1024,grid:13,pointsPerTriangle:169,quantization:'none',visibleCrop:[96,80],views:2},timings,rows,elapsedMs:performance.now()-begun,maxRSSKiB:process.resourceUsage().maxRSS})+'\n');
  console.log(canonicalAOJSON({kind:'comparison',family:sample.family,module:sample.module,compareMs:row.compareMs,vertex:representations['vertex-u8'].all,atlas:representations['atlas-r8'].all}));
 }
 return {timings,rows};
}

if(!isMainThread&&workerData?.aoBake)parentPort.postMessage(workerData.tasks.map(bakeOne));
else if(isMainThread&&process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)cli(process.argv.slice(2)).catch(error=>{console.error(error.stack);process.exitCode=1;});
