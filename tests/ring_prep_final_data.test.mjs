import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {Worker} from 'node:worker_threads';
import {readRing,contentSha,contentBytes,sha256} from '../tools/data/ring_common.mjs';
import {brandHits} from '../tools/ci_brand_grep.mjs';
import {candidateId} from '../tools/data/ring_poi.mjs';
import {streamBundle} from '../tools/data/ring_lib/b_io.mjs';
import {verifyAttachments,crossCheckCSV} from '../tools/data/ring_buildings.mjs';
const DIR='tools/data/ring',manifest=()=>JSON.parse(fs.readFileSync(DIR+'/MANIFEST.json'));
function brandScanner(){
 const workers=Array.from({length:3},()=>new Worker(new URL('./fixtures/ring_prep/b_brand_worker.mjs',import.meta.url),{resourceLimits:{maxOldGenerationSizeMb:128,maxYoungGenerationSizeMb:32}})),busy=workers.map(()=>Promise.resolve()),errors=[];let next=0;
 return {async check(text){const i=next++%workers.length;await busy[i];busy[i]=new Promise(resolve=>{const done=error=>{workers[i].off('error',failed);if(error)errors.push(String(error));resolve();},failed=error=>{workers[i].off('message',done);errors.push(String(error));resolve();};workers[i].once('message',done);workers[i].once('error',failed);workers[i].postMessage(text);});},async finish(){await Promise.all(busy);assert.deepEqual(errors,[]);},async close(){await Promise.all(workers.map(w=>w.terminate()));}};
}
test('R0b manifest and all R0a checksums; bundle checks are opt-in',async t=>{
 const scanner=process.env.R0B_BUNDLE?brandScanner():null;if(scanner)t.after(()=>scanner.close());
 const m=manifest();assert.ok(m.runs.R0b);assert.ok(m.files.some(e=>e.owner==='R0b'));for(const [file,hash]of Object.entries(m.runs.R0b.tools))assert.equal(contentSha(file),hash,file);const ids=new Set(),summary=readRing(DIR,'buildings_summary');
 const noNames=o=>{if(o&&typeof o==='object'){assert.ok(!Object.hasOwn(o,'name'));for(const v of Object.values(o))if(v&&typeof v==='object')noNames(v);}};
 for(const e of m.files){if(e.location==='bundle'&&!process.env.R0B_BUNDLE)continue;
  const file=e.location==='bundle'?path.join(process.env.R0B_BUNDLE,path.basename(e.path)):path.join(DIR,e.path);let raw=contentBytes(file);assert.equal(sha256(raw),e.sha256Raw,e.path);
  if(e.owner==='R0b'&&e.location==='repo')assert.equal(JSON.parse(raw).schema,e.schema);
  if(e.owner==='R0b'&&e.location==='bundle'){const header=JSON.parse(raw.subarray(0,200).toString().split('\n')[0]+']}');assert.equal(header.schema,e.schema);assert.equal(header.ring,e.part);noNames(header);await scanner.check(JSON.stringify(header));raw=null;let count=0,last='',text=[];for await(const b of streamBundle(file)){count++;noNames(b);assert.ok(b.family);assert.ok(b.id>last);last=b.id;assert.ok(!ids.has(b.id));ids.add(b.id);assert.equal(b.zone,e.part==='A'?'ring_a':'ring_b');text.push(JSON.stringify(b));if(text.length===10000){await scanner.check(text.join('\n'));text=[];}}await scanner.check(text.join('\n'));await scanner.finish();assert.equal(count,e.counts.buildings);assert.equal(count,summary.ownership[e.part]);}
 }
});
test('all sectors are merged; every candidate belongs to its sector and ring zone',()=>{
 const s=readRing(DIR,'sectors').sectors,stats=readRing(DIR,'sector_stats');assert.equal(stats.schema,'hp.ring.sector_stats/1');assert.deepEqual(stats.stats.map(r=>r.key),s.map(r=>r.key));
 const osm=readRing(DIR,'stats_osm').stats;for(let i=0;i<osm.length;i++)assert.deepEqual(Object.fromEntries(Object.keys(osm[i]).map(k=>[k,stats.stats[i][k]])),osm[i]);
 const by=new Map(s.map(r=>[r.key,r])),p=readRing(DIR,'poi_candidates');assert.equal(p.schema,'hp.ring.poi/1');
 for(const r of p.markets)assert.equal(r.id,candidateId('market',[...r.src.osm,...r.src.buildings]));
 for(const r of p.fronts)assert.equal(r.id,candidateId('front',[r.buildingId]));
 for(const r of p.destinations)assert.equal(r.id,candidateId('destination_'+r.kind,r.sourceIds));
 for(const r of p.busStops)assert.equal(r.id,r.src==='osm'?candidateId('bus_stop',r.sourceIds):candidateId('bus_gap',[r.sourceEdge.wayId+':'+r.sourceEdge.section+':'+r.sourceEdge.along]));
 const candidateIds=new Set(),sources=readRing(DIR,'features'),publicNames=new Set(sources.poi.filter(q=>q.name).map(q=>q.name)),placeNames=new Set(sources.places.filter(q=>q.name).map(q=>q.name));
 for(const kind of ['markets','fronts','busStops','destinations'])for(const r of p[kind]){assert.ok(!candidateIds.has(r.id));candidateIds.add(r.id);if(r.name)assert.ok(publicNames.has(r.name));if(r.near)assert.ok(placeNames.has(r.near));if(['industrial','port','works','harbour','pier'].includes(r.kind))assert.equal(r.name,null);const key=`${Math.floor(r.x/450)},${Math.floor(r.z/450)}`;assert.equal(r.sector,key);assert.equal(r.ring,by.get(key).ring);assert.equal(r.zone,r.ring==='A'?'ring_a':'ring_b');}
 const frontGroups=new Map();for(const r of p.fronts){const group=frontGroups.get(r.sector)||[];for(const q of group)assert.ok(Math.hypot(r.x-q.x,r.z-q.z)>=60);group.push(r);assert.ok(group.length<=8);frontGroups.set(r.sector,group);}
 assert.equal(readRing(DIR,'buildings_summary').schema,'hp.ring.buildings_summary/1');assert.equal(readRing(DIR,'budget_estimate').schema,'hp.ring.budget/1');
});
test('every new R0b text is name-safe and committed additions fit 4 MiB',()=>{
 const m=manifest(),paths=new Set(m.files.filter(e=>e.owner==='R0b'&&e.location==='repo').map(e=>DIR+'/'+e.path));
 for(const f of execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{encoding:'utf8'}).trim().split('\n'))if(/^tools\/data\/ring_(buildings|poi|budget|build_final)\.mjs$|^tools\/data\/ring_lib\/b_|^tests\/ring_prep_(buildings|poi|budget|final_data)\.test\.mjs$|^tests\/fixtures\/ring_prep\/b_|^docs\/R0b_REPORT\.md$/.test(f))paths.add(f);
 let total=0;for(const f of paths){total+=fs.statSync(f).size;assert.deepEqual(brandHits(contentBytes(f).toString('utf8')),[],f);}assert.ok(total<=4*1048576,`bytes ${total}`);
});
test('attached inputs and recorded CSV hash, when explicitly enabled',async t=>{
 if(!process.env.R0_OV)return t.skip('R0_OV not set');const a=await verifyAttachments(process.env.R0_OV,process.env.R0_J9F);assert.equal(a.csvSha,manifest().runs.R0b.csvSha);
 if(!process.env.R0_J9F)return;const c=await crossCheckCSV(path.join(process.env.R0_OV,'overture/ov_ring.csv'),path.join(process.env.R0_J9F,'ov_cityx.csv'),a.release);if(c.required){assert.equal(c.missing.length,0);assert.equal(c.different.length,0);}
});
