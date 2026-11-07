import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {PROFILES,budgetFor} from '../js/gfx/budget.js';
import {KIT_RENDER} from '../js/gfx/kits/render_consts.js';
import {KIT_HYSTERESIS} from '../tools/gfx/material_budget.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const json=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
function sourceFiles(dir){
 return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry=>{
  const file=dir+'/'+entry.name;
  return entry.isDirectory()?sourceFiles(file):entry.isFile()&&/\.m?js$/i.test(entry.name)?[file]:[];
 }).sort();
}
const gfxFiles=sourceFiles('js/gfx');
// Read declarations without importing browser controllers or evaluating source.
// An unfamiliar expression fails the live guard instead of silently using .08.
const liveHysteresis=gfxFiles.flatMap(file=>[...fs.readFileSync(path.join(root,file),'utf8')
 .matchAll(/\b([\w$]*hysteresis[\w$]*)\s*[:=]\s*([^,;\n}]+)/gi)]
 .map(match=>({file,name:match[1],expression:match[2].split('//')[0].trim()})));
function assertHalfCell(h){
 assert.ok(Number.isFinite(h)&&h>=0&&h<1,'finite fractional hysteresis');
 assert.ok(Number.isFinite(KIT_RENDER.cellM)&&KIT_RENDER.cellM>0,'positive runtime cellM');
 for(const profile of PROFILES){
  const R0=budgetFor(profile).kitLodRadiusM[0];
  if(R0===null){assert.equal(profile,'T0','only T0 has no LOD0 disc');continue;}
  assert.ok(Number.isFinite(R0)&&R0>0,profile+' has a real LOD0 radius');
  assert.ok(R0*(1+h)<KIT_RENDER.cellM/2,profile+': R0*(1+h) must be below cellM/2');
 }
}

test('XB3RFU tool radius/hysteresis assumptions satisfy the 4x4 proof',()=>{
 if(!liveHysteresis.length){
  assert.equal(KIT_HYSTERESIS,.08,'documented XB2c provisional h');
  assert.deepEqual(Object.fromEntries(PROFILES.map(p=>[p,budgetFor(p).kitLodRadiusM[0]])),
   {T3:90,T2:70,T2M:40,T1:25,T0:null},'documented R0 values used by material_budget');
 }
 assertHalfCell(KIT_HYSTERESIS);
});

test('XB3RFU real runtime hysteresis agrees with the residency proof',t=>{
 if(!liveHysteresis.length){
  t.skip('No hysteresis declaration in js/gfx; tool h=0.08 and real budget R0 are checked separately.');
  return;
 }
 for(const {file,name,expression}of liveHysteresis){
  assert.match(expression,/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i,
   file+': read the real '+name+' expression before accepting the 4x4 proof');
  const h=Number(expression);
  assertHalfCell(h);
  assert.equal(KIT_HYSTERESIS,h,file+': tool must use the runtime hysteresis');
 }
});

const cityxFiles=gfxFiles.filter(file=>file.startsWith('js/gfx/kits/')&&/cityx/i.test(file));
test('XB3RFU CITYX LOD1 roof uids are a subset of each profile far set',{
 skip:cityxFiles.length?false:'No cityx path under js/gfx/kits; XB8b2 roof capacity is outside --check.'
},()=>{
 // XB8b2 has no adapter API yet. Require a source-bound, complete builder
 // inventory when it arrives, rather than guessing exports or sampling roofs.
 const proofFile='tests/fixtures/gfx_xb3rfu_cityx_roofs.json';
 assert.ok(fs.existsSync(path.join(root,proofFile)),
  'CITYX added: capture complete CITYX LOD1 roof and core kitUseIndex far inventories in '+proofFile);
 const proof=json(proofFile),residency=json('content/gfx/material_residency.json');
 assert.equal(proof.schema,'hp.gfx.cityx-roof-proof/1');
 assert.equal(proof.complete,true,'inventory must cover all CITYX buildings and profiles');
 const sources=new Map(proof.sources.map(s=>[s.file,s.sha256]));
 for(const file of new Set([...cityxFiles,...residency.sources.map(s=>s.file).filter(f=>f!=='XB1/types_core.json.gz')])){
  assert.equal(sources.get(file),createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),
   'roof proof missing or stale source: '+file);
 }
 for(const [file,sha]of sources){
  assert.ok(!path.isAbsolute(file)&&!file.split(/[\\/]/).includes('..'),'repo-relative proof source');
  assert.equal(sha,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),file);
 }
 assert.deepEqual(Object.keys(proof.profiles).sort(),[...PROFILES].sort());
 const catalog=json('content/gfx/materials.json'),known=new Set([...catalog.materials,...catalog.decals].map(row=>row.uid));
 for(const profile of PROFILES){
  const {cityxLod1RoofUids,far}=proof.profiles[profile];
  assert.ok(Array.isArray(cityxLod1RoofUids)&&cityxLod1RoofUids.length>0,profile+': complete nonempty roof inventory');
  assert.ok(Array.isArray(far)&&far.length>0,profile+': actual core profile far set');
  const reserved=new Set(far);
  for(const uid of far)assert.ok(known.has(uid),profile+': unknown core far uid '+uid);
  for(const uid of cityxLod1RoofUids)assert.ok(reserved.has(uid),profile+': CITYX roof outside core far set: '+uid);
 }
});
