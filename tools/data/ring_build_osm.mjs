// Offline entry point. All outputs belong to tools/data/ring, never the game.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { splitPayload } from './ring_lib/payload.mjs';
import { sha256, contentSha, readRing, readJSONFile, writeJSON, writeGz } from './ring_common.mjs';
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const SELF=fileURLToPath(import.meta.url);
const arg=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback;};
function verifyAttach(dir) {
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'MANIFEST.json'))),files=[];
  for(const f of manifest.files){
    const file=path.join(dir,f.path);let item={path:f.path,exists:fs.existsSync(file),ok:false};
    if(item.exists){const bytes=fs.readFileSync(file);item.bytes=bytes.length;item.sha256=sha256(bytes);item.ok=bytes.length===f.bytes&&item.sha256===f.sha256;
      if(f.sha256Raw){const raw=zlib.gunzipSync(bytes);item.bytesRaw=raw.length;item.sha256Raw=sha256(raw);item.ok&&=item.sha256Raw===f.sha256Raw&&(f.bytesRaw===undefined||f.bytesRaw===raw.length);}}
    files.push(item);
  }
  return {ok:files.every(f=>f.ok),files};
}
function inputRecords(attach,check) {
  return check.files.map(f=>{const record={path:f.path,sha256:f.sha256};if(f.sha256Raw)record.sha256Raw=f.sha256Raw;
    const full=path.join(attach,f.path),src=full.endsWith('.json.gz')?full.replace(/\.json\.gz$/,'.source.json'):full+'.source.json';
    if(fs.existsSync(src)){const s=readJSONFile(src);if(s.timestamp_osm_base)record.timestamp_osm_base=s.timestamp_osm_base;}
    return record;
  });
}
async function step(name,attach,out,evidence) {
  const started=performance.now();let result;
  if(name==='sectors'){
    const {writeSectors}=await import('./ring_sectors.mjs');result=writeSectors(path.join(out,'sectors.json'));
  }else if(name==='water'){
    const {buildWater}=await import('./ring_water.mjs');const w=buildWater(attach,out);result={duplicate:w.duplicate,dropped:w.dropped,unclosable:w.unclosable,names:w.names};
  }else if(name==='roads'){
    const {buildRoads}=await import('./ring_roads.mjs'),water=readRing(out,'water'),lines=readRing(out,'waterways').lines;
    const r=buildRoads(attach,out,{sectors:readRing(out,'sectors').sectors,water:{polygons:water.polygons,lines}});
    result={duplicate:r.duplicate,bridgeValues:r.bridgeValues,names:r.names,anchors:r.anchors};
  }else if(name==='features'){
    const {buildFeatures}=await import('./ring_features.mjs'),f=buildFeatures(attach,out);result={duplicate:f.duplicate,diagnostics:f.diagnostics};
  }else if(name==='terrain'){
    const {buildTerrain}=await import('./ring_terrain.mjs');const t=buildTerrain(readRing(out,'sectors').sectors,out);result={stats:t.stats,rawBytes:t.buffer.length};
  }else if(name==='validate'){
    const {sectorStats,validate}=await import('./ring_validate.mjs');
    const sectors=readRing(out,'sectors').sectors,roads=readRing(out,'roads'),graph=readRing(out,'graph'),bridges=readRing(out,'bridges'),water=readRing(out,'water'),features=readRing(out,'features');
    const r=readJSONFile(path.join(evidence,'step_roads.json')),w=readJSONFile(path.join(evidence,'step_water.json')),f=readJSONFile(path.join(evidence,'step_features.json')),t=readJSONFile(path.join(evidence,'step_terrain.json'));
    const terrain={stats:t.stats,buffer:{length:t.rawBytes}},stats=sectorStats(sectors,roads,graph,bridges,water,features,terrain);
    writeJSON(path.join(out,'stats_osm.json'),stats.result);
    result=validate(sectors,{...r,roads,graph,bridges},{...w,result:water,waterways:readRing(out,'waterways')},{...f,result:features},terrain,stats,{hw:r.duplicate,water:w.duplicate,poi:f.duplicate});
    writeJSON(path.join(out,'validation_osm.json'),result);
  }else if(name==='analysis'){
    const {analyze}=await import('./ring_lib/analysis.mjs');result=analyze(out,attach,evidence);
  }else throw Error(`unknown build step ${name}`);
  writeJSON(path.join(evidence,`step_${name}.json`),result);
  const metrics={step:name,seconds:(performance.now()-started)/1000,peakRssKiB:process.resourceUsage().maxRSS};
  writeJSON(path.join(evidence,`metrics_${name}.json`),metrics);
  console.log(JSON.stringify(metrics));
}
function inventory(out,excluded=[]) {
  return fs.readdirSync(out).filter(n=>n!=='MANIFEST.json'&&!excluded.some(e=>e.path===n)&&fs.statSync(path.join(out,n)).isFile()).sort().map(name=>{
    const file=path.join(out,name),binary=/\.bin\.gz$/.test(name),logical=name.replace(/\.bin\.gz$|\.json\.gz$|\.json$/,''),data=binary?null:readJSONFile(file);
    return {path:name,logical,part:null,owner:'R0a',location:'repo',schema:binary?'hp.ring.terrain_i16le/1':data.schema,bytes:fs.statSync(file).size,sha256Raw:contentSha(file),counts:binary?{samples:zlib.gunzipSync(fs.readFileSync(file)).length/2}:Object.fromEntries(Object.entries(data).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length]))};
  });
}
function checkCaps(entries,out,evidence) {
  const max=5*1024*1024,total=14*1024*1024;
  const sectors=readRing(out,'sectors').sectors;
  for(let i=0;i<entries.length;i++){const e=entries[i];if(e.bytes<=max)continue;if(['terrain_15m','waterways'].includes(e.logical))continue;const parts=splitPayload(out,e,sectors,max);entries.splice(i,1,...parts);i+=parts.length-1;}
  let used=entries.reduce((n,e)=>n+e.bytes,0);
  for(const logical of ['terrain_15m','waterways'])if(used>total||entries.some(e=>e.logical===logical&&e.bytes>max)){const e=entries.find(e=>e.logical===logical);if(!e)continue;const dest=path.join(evidence,'bundle');fs.mkdirSync(dest,{recursive:true});fs.renameSync(path.join(out,e.path),path.join(dest,e.path));e.location='bundle';used-=e.bytes;}
  if(used>total)throw Error(`mandatory repository payload exceeds 14 MiB: ${used}`);
  return {repoBytes:used,perFileLimit:max,totalLimit:total};
}
async function build() {
  const attach=path.resolve(arg('--attach','/work/attach/R0-osm')),out=path.resolve(arg('--out',path.join(ROOT,'tools/data/ring'))),evidence=path.resolve(arg('--evidence','/work/evidence/r0'));
  fs.mkdirSync(out,{recursive:true});fs.mkdirSync(evidence,{recursive:true});
  const selected=arg('--step',null);
  if(selected){await step(selected,attach,out,evidence);return;}
  const check=verifyAttach(attach);writeJSON(path.join(evidence,'attach_check.json'),check);
  if(!check.ok)throw Error('STATUS: NO-GO: thiếu/sai đầu vào R0-osm');
  // Only delete outputs listed as ours; another owner's records and files persist.
  const oldManifest=fs.existsSync(path.join(out,'MANIFEST.json'))?readJSONFile(path.join(out,'MANIFEST.json')):null;
  const others=(oldManifest?.files||[]).filter(f=>f.owner!=='R0a');
  if(oldManifest){for(const e of oldManifest.files.filter(e=>e.owner==='R0a'&&e.location==='repo')){const p=path.join(out,e.path);if(fs.existsSync(p))fs.unlinkSync(p);}fs.unlinkSync(path.join(out,'MANIFEST.json'));}
  const steps=['sectors','water','roads','features','terrain','validate',...(process.argv.includes('--tier2')?['analysis']:[])],metrics=[];
  for(const name of steps){const child=spawnSync(process.execPath,['--max-old-space-size=2560',SELF,'--step',name,'--attach',attach,'--out',out,'--evidence',evidence],{cwd:ROOT,encoding:'utf8',maxBuffer:1024*1024});if(child.stdout)process.stdout.write(child.stdout);if(child.status!==0)throw Error(`step ${name} failed: ${child.stderr}`);metrics.push(readJSONFile(path.join(evidence,`metrics_${name}.json`)));}
  const inputs=inputRecords(attach,check),source=[];
  for(const f of inputs){
    if(f.path.endsWith('.source.json'))continue;
    const full=path.join(attach,f.path),src=full.endsWith('.json.gz')?full.replace(/\.json\.gz$/,'.source.json'):full+'.source.json';
    const s=fs.existsSync(src)?readJSONFile(src):{};
    source.push({path:f.path,endpoint:s.endpoint||null,query:s.query||null,at:s.at||null,timestamp_osm_base:s.timestamp_osm_base||null,sha256:f.sha256,...(f.sha256Raw?{sha256Raw:f.sha256Raw}:{})});
  }
  writeJSON(path.join(out,'SOURCE.json'),{schema:'hp.ring.source/1',copyright:'Copyright OpenStreetMap contributors.',license:'This derived geographic database is made available under ODbL 1.0.',attribution:'https://www.openstreetmap.org/copyright',licenseUrl:'https://opendatacommons.org/licenses/odbl/1-0/',inputs:source});
  const {CITYX_BOUNDS}=await import('../../js/cityx_policy.js'),{WORLD}=await import('../../js/mapdata.js');
  const basePaths=['js/mapdata.js','js/terrain.js','js/cityx_policy.js','tools/data/cityx_osm.mjs','content/cityx/manifest.json','tools/process_osm.mjs','tools/gen_cityx.mjs'];
  const base=Object.fromEntries(basePaths.map(p=>[p,contentSha(path.join(ROOT,p))]));
  base.rootCommit=execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
  const tools={};for(const file of fs.readdirSync(path.join(ROOT,'tools/data')).filter(n=>/^ring_.*\.mjs$/.test(n)).sort())tools['tools/data/'+file]=contentSha(path.join(ROOT,'tools/data',file));for(const file of fs.readdirSync(path.join(ROOT,'tools/data/ring_lib')).filter(n=>n.endsWith('.mjs')).sort())tools['tools/data/ring_lib/'+file]=contentSha(path.join(ROOT,'tools/data/ring_lib',file));
  const pins={cityxBounds:CITYX_BOUNDS,cityxManifestSha256:base['content/cityx/manifest.json'],world:WORLD,mapdataSha256:base['js/mapdata.js'],terrainSha256:base['js/terrain.js'],cityxPolicySha256:base['js/cityx_policy.js']};
  const files=inventory(out,others);const caps=checkCaps(files,out,evidence);
  const runs={...oldManifest?.runs,R0a:{date:source.map(s=>s.at||s.timestamp_osm_base||'').sort().at(-1).slice(0,10),base,inputs,tools,pins,runtime:{node:process.version,platform:process.platform,arch:process.arch,heapLimitMiB:2560,steps,metrics:'run_metrics.json in build evidence; one isolated process per step'}}};
  writeJSON(path.join(out,'MANIFEST.json'),{schema:'hp.ring.manifest/1',runs,files:[...files,...others]});
  writeJSON(path.join(evidence,'run_metrics.json'),{steps:metrics,totalSeconds:metrics.reduce((n,m)=>n+m.seconds,0),peakRssKiB:Math.max(...metrics.map(m=>m.peakRssKiB)),caps});
  if(fs.statSync(path.join(out,'MANIFEST.json')).size+caps.repoBytes>14*1024*1024)throw Error('manifest pushes size over cap');
  console.log(JSON.stringify({files:files.length,repoBytes:caps.repoBytes,sectors:readRing(out,'sectors').sectors.length}));
}
if(import.meta.url===`file://${process.argv[1]}`)build().catch(e=>{console.error(e.message);process.exitCode=1;});
