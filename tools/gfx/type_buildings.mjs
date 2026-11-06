// Offline evidence runner. Never imports the game renderer or modifies generated data.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {loadCore,loadCityx,loadKits,prepare,LM} from './xb1_lib/data.mjs';
import {assign,gate,compareId} from '../../js/gfx/kits/signature.js';
import {assignSharded} from './xb1_lib/assignment.mjs';
import {variantOf} from '../../js/gfx/kits/variant.js';
import {layout} from '../../js/gfx/kits/grammar.js';
import {cellMix,strictAudit} from './xb1_lib/cellmix.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const bump=(o,k)=>o[k]=(o[k]||0)+1;
const districtCache=new Map();
function district(r){if(r.ring==='cityx')return 'CITYX';const x=Math.floor(r.cx/500),z=Math.floor(r.cz/500),cell=x+','+z;if(districtCache.has(cell))return districtCache.get(cell);const cx=(x+.5)*500,cz=(z+.5)*500;const name=Object.entries(LM).sort((a,b)=>Math.hypot(a[1][0]-cx,a[1][1]-cz)-Math.hypot(b[1][0]-cx,b[1][1]-cz)||compareId(a[0],b[0]))[0][0];const key=`${x},${z}:${name}`;districtCache.set(cell,key);return key;}
export async function run({core=true,csv=null,out='/work/evidence/xb1',threads=1,bench=false}={}){
 fs.mkdirSync(out,{recursive:true});const policy=JSON.parse(fs.readFileSync(new URL('../../content/gfx/cell_mix.json',import.meta.url))),kits=loadKits(),loaded=loadCore(),sets={};if(core)sets.core={records:loaded.records};if(csv)sets.cityx=loadCityx(csv,loaded);
 const report={schema:'hp.gfx.xb1report/1',input:{coreBuildings:loaded.D.nB,fingerprints:loaded.D.fp.n,kitSha:Object.fromEntries(kits.index.kits.map(k=>[k.family,k.sha256])),csv:csv?{sha256:sha(fs.readFileSync(csv))}:null},threads,sets:{},hashes:{},bench:{}};
 for(const [name,data]of Object.entries(sets)){
  const start=performance.now(),buildings=prepare(data.records,kits),classifyEnd=performance.now(),assigned=threads>1?await assignSharded(buildings,kits.variants,threads):assign(buildings,kits.variants),assignEnd=performance.now();
  const grammar={buildings:0,baySumErrors:0,heightPinViolations:0,bayRangeErrors:0,partyBayErrors:0,shortEdges:[],shopSlots:0,shopSlotErrors:0},hist={overall:{},ring:{},district:{}},rules={},tags={},before={cityxCode:{},rsName:{}},after={cityxCode:{},rsName:{}},coverage={unmapped:0,civicMisses:0,religiousMisses:0,marketMisses:0,untaggedVillaColonial:0,cellOver85:[],cellCounts:{}},rows=[];
  for(let i=0;i<buildings.length;i++){
   const b=buildings[i],t=b.type,a=assigned[i];rows.push({id:b.id,family:a.family,kit:a.kit,rule:t.rule,sig:a.sig,k:a.k,forced:a.forced});bump(hist.overall,t.family);bump(hist.ring[b.ring]||(hist.ring[b.ring]={}),t.family);const dist=district(b);bump(hist.district[dist]||(hist.district[dist]={}),t.family);bump(rules,t.rule);
   coverage.unmapped+=+(!t.family||!t.rule);if(!b.lm&&b.rb?.styleName==='CIVIC'&&t.family!=='civic')coverage.civicMisses++;
   if(name==='cityx'){
    bump(before.cityxCode,b.before?.cityxCode??b.oldCode);bump(before.rsName,b.before?.rsName||b.rb?.styleName||'TUBE');bump(after.cityxCode,t.legacy.cityxCode);bump(after.rsName,t.legacy.rsName);
    if(b.src!=='band'){
     const key=(b.tags?.class||'(empty)')+'/'+(b.tags?.subtype||'(empty)');bump(tags[key]||(tags[key]={}),t.rule);
     if(!b.lm&&b.tags?.subtype==='religious'&&t.family!=='temple')coverage.religiousMisses++;
     if(!b.lm&&(/^(marketplace|market)$/.test(b.tags?.class||'')||/^Chợ /iu.test((b.tags?.name||'').normalize('NFC')))&&t.family!=='market')coverage.marketMisses++;
     if(!b.tags?.class&&!b.tags?.subtype&&['VILLA','COL'].includes(t.legacy.rsName))coverage.untaggedVillaColonial++;
    }
    for(const cell of b.cells||[]){const h=coverage.cellCounts[cell]||(coverage.cellCounts[cell]={});bump(h,t.family);}
   }
   if(!t.kitted)continue;const p=variantOf(kits.variants[a.kit],b.variantSeed,a.k,b.ctx),l=layout(b,kits.raw[a.kit],p);grammar.buildings++;
   if(b.rb&&Math.abs(l.eave-(3.9+Math.max(0,b.floors-1)*3.3))>.25)grammar.heightPinViolations++;
   for(const e of l.edges){if(e.role==='party'){grammar.partyBayErrors+=+(e.bays.length>0);continue;}if(Math.abs(e.bays.reduce((s,v)=>s+v.w,0)-e.length)>.01)grammar.baySumErrors++;for(const bay of e.bays){if(bay.kind==='filler_short')grammar.shortEdges.push({id:b.id,edge:e.edge,length:e.length,min:l.bayRange[0],kit:a.kit});else if(!bay.kind.startsWith('filler')&&(bay.w<l.bayRange[0]-.000001||bay.w>l.bayRange[1]+.000001))grammar.bayRangeErrors++;}}
   if(l.shopfront){grammar.shopSlots++;if(l.shopfront.height<3.6||l.shopfront.height>4.2||l.shopfront.bays.some(b=>b.w<3||b.w>6))grammar.shopSlotErrors++;}
  }
  const layoutEnd=performance.now();let mix;
  if(name==='cityx'){
   const cells=cellMix(buildings,policy),waived=cells.filter(c=>c.waived),notWaived=cells.filter(c=>c.overCap&&!c.waived),keys=new Set(waived.map(c=>c.cell));
   coverage.cellOver85=notWaived.map(c=>({cell:c.cell,family:c.top.family,count:c.top.count,total:c.n,share:c.top.share}));
   const scope=new Set(buildings.flatMap((b,i)=>(b.cells||[]).some(cell=>keys.has(cell))?[i]:[])),audit=strictAudit(buildings,assigned,kits.variants,scope);
   coverage.waivedNeighbour=audit.G1+audit.G2+audit.W1+audit.W2SS;
   mix={policy,cells,waived,notWaived,audit};
  }
  const repetition=gate(buildings,assigned,kits.variants),shortCount=grammar.shortEdges.length;fs.writeFileSync(path.join(out,`short_edges_${name}.json.gz`),gzipSync(JSON.stringify(grammar.shortEdges)));delete grammar.shortEdges;grammar.shortEdgeCount=shortCount;
  rows.sort((a,b)=>compareId(a.id,b.id));const bytes=Buffer.from(JSON.stringify(rows)+'\n');fs.writeFileSync(path.join(out,`types_${name}.json.gz`),gzipSync(bytes));report.hashes[name]={sha256:sha(bytes),bytes:bytes.length};
  const ms=layoutEnd-start;
  if(bench&&threads===1){
   const t0=performance.now(),prepared=prepare(data.records,kits),t1=performance.now(),sampled=assign(prepared,kits.variants),t2=performance.now();let layouts=0;
   for(let i=0;i<prepared.length;i++){const b=prepared[i],a=sampled[i];if(!b.type.kitted)continue;layout(b,kits.raw[a.kit],variantOf(kits.variants[a.kit],b.variantSeed,a.k,b.ctx));layouts++;}
   const t3=performance.now(),elapsed=t3-t0;report.bench[name]={mode:'single thread, classify+assign+layout only; excludes I/O/histogram/gate',buildings:prepared.length,layouts,classifyMs:t1-t0,assignMs:t2-t1,layoutMs:t3-t2,totalMs:elapsed,buildingsPerSecond:prepared.length*1000/elapsed,ring1700000Seconds:1700000*elapsed/prepared.length/1000};
  }
  report.sets[name]={buildings:buildings.length,histogram:hist,ruleHits:rules,tagRules:tags,legacy:{before,after},coverage,grammar,gate:repetition,throughput:{classifyMs:classifyEnd-start,assignMs:assignEnd-classifyEnd,layoutMs:layoutEnd-assignEnd,totalMs:ms,buildingsPerSecond:buildings.length*1000/ms,ring1700000Seconds:1700000*ms/buildings.length/1000},...(data.join?{join:data.join,csvTagCounts:data.csvTagCounts,csvRows:data.csvRows,sourceCoverage:data.sourceCoverage,cells:data.cells}:{})};
  if(mix)report.sets[name].cellMix=mix;
  console.log(JSON.stringify({set:name,buildings:buildings.length,G1:repetition.G1,G2:repetition.G2,coverage:{...coverage,cellCounts:undefined,cellOver85:coverage.cellOver85.length},grammar,hash:report.hashes[name],throughput:report.sets[name].throughput,join:data.join}));
 }
 const hard=[];for(const [name,r]of Object.entries(report.sets)){if(r.gate.G1||r.gate.G2)hard.push(name+':repetition');for(const [k,v]of Object.entries(r.coverage))if(k!=='cellCounts'&&(Array.isArray(v)?v.length:v))hard.push(name+':'+k);for(const k of ['baySumErrors','heightPinViolations','bayRangeErrors','partyBayErrors','shopSlotErrors'])if(r.grammar[k])hard.push(name+':'+k);if(r.join&&r.join.rate<.99)hard.push(name+':join');}
 for(const [name,data]of Object.entries(sets))if(data.sourceCoverage)for(const kind of ['religious','market'])if(data.sourceCoverage[kind].misses)hard.push(name+':source_'+kind);
 report.hardFailures=hard;report.ok=!hard.length;fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const a=process.argv.slice(2),value=(flag,fallback)=>a.includes(flag)?a[a.indexOf(flag)+1]:fallback;const report=await run({core:a.includes('--core'),csv:value('--cityx',null),out:value('--out','/work/evidence/xb1'),threads:+value('--threads',1),bench:a.includes('--bench')});process.exitCode=report.ok?0:1;}
