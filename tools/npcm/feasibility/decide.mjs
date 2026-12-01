import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { writeJson, readGlb, readAccessor, JOINTS } from './glb.mjs';

const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
export function decide({rest,clips,geometry,renders,inputs}) {
  if(clips.pairs.length!==48||renders.crossplay.length!==24)throw Error('incomplete cross-play evidence');
  const remesh={};
  for(const subject of ['npcM','npcF']){
    const g=geometry.remesh[subject],r=renders.remesh[subject];if(!g||!r)throw Error('missing remesh '+subject);
    remesh[subject]={...g,local:{...g.local,views:r.local},meshy:{...g.meshy,views:r.meshy},cameras:r.cameras};
    remesh[subject].gates={p99:g.local.hausdorff.p99Mm<=5,
      topology:g.local.nonManifoldFaces<=g.raw.nonManifoldFaces&&g.local.nonManifoldEdges<=g.raw.nonManifoldEdges&&g.local.degenerateFaces<=g.raw.degenerateFaces,
      seams:['front','quarter','back','face'].every(v=>r.local[v].seamPct<=r.meshy[v].seamPct+.5)};
  }
  remesh.local=Object.values(remesh.npcF.gates).every(Boolean)?'ok':'no';
  const skinnedDecimate={};
  for(const [level,threshold]of [['12000',.97],['6000',.95],['1500',.90]]) {
    const bodies={};
    for(const subject of ['npcM','npcF']) {
      const g=geometry.skinnedDecimate[level]?.bodies[subject],silhouetteIoU=renders.skinnedDecimate[level]?.[subject];
      if(!g||!silhouetteIoU)throw Error('missing LOD evidence '+subject+' '+level);
      const minIoU=Math.min(...Object.values(silhouetteIoU).flatMap(v=>Object.values(v)));
      bodies[subject]={...g,silhouetteIoU,minIoU,ok:g.tris<=Number(level)&&g.joints===24&&g.maxWeightSumError<=1e-3&&g.maxInfluences<=4&&minIoU>=threshold};
    }
    skinnedDecimate[level]={ok:Object.values(bodies).every(b=>b.ok),threshold,bodies};
  }
  return {schema:'npcm0-decision/1',snapshot:'c1d08989dc68556188ede56d7ba1d6ac28c4b01b',inputs,rest,clipShare:clips,remesh,skinnedDecimate,
    recommend:{remeshCredits:remesh.local==='ok'?0:5,clipBankCredits:clips.ok?100:148,perBody:remesh.local==='ok'?40:45}};
}
export function verifySkinFixture(glb) {
  const g=glb.json;let tris=0,maxWeightSumError=0,maxInfluences=0;
  for(const n of JOINTS)if(g.nodes.filter(v=>v.name===n).length!==1)throw Error('fixture joint '+n);
  if(!g.skins?.length)throw Error('fixture has no skin');
  for(const s of g.skins)if(s.joints.length!==24||[...s.joints.map(i=>g.nodes[i].name)].sort().join('|')!==[...JOINTS].sort().join('|'))throw Error('fixture palette');
  for(const m of g.meshes)for(const p of m.primitives){tris+=(p.indices===undefined?g.accessors[p.attributes.POSITION].count:g.accessors[p.indices].count)/3;
    const w=readAccessor(glb,p.attributes.WEIGHTS_0);if(p.attributes.WEIGHTS_1!==undefined)throw Error('extra influence set');
    for(let i=0;i<w.length;i+=4){maxWeightSumError=Math.max(maxWeightSumError,Math.abs(w.slice(i,i+4).reduce((a,b)=>a+b,0)-1));maxInfluences=Math.max(maxInfluences,w.slice(i,i+4).filter(x=>x>0).length);}}
  if(tris>1500||maxWeightSumError>1e-3||maxInfluences>4)throw Error('fixture skin cap');
  return {tris,joints:24,maxWeightSumError,maxInfluences};
}
export function run({feas,decision,fixtures}) {
  if(!feas||!decision||!fixtures)throw Error('--feas --decision --fixtures required');
  const result=decide({rest:read(path.join(feas,'rest.json')),clips:read(path.join(feas,'clips.json')),
    geometry:read(path.join(feas,'decimation.json')),renders:read(path.join(feas,'rendering.json')),inputs:read(path.join(feas,'inputs.json'))});
  const provenance=read(path.join(feas,'provenance-rest-clips.json'));
  Object.assign(provenance.fixtures,read(path.join(feas,'provenance-skin.json')));
  for(const [name,p]of Object.entries(provenance.fixtures)){
    const file=path.join(fixtures,name),bytes=fs.readFileSync(file);p.fixtureSha256=createHash('sha256').update(bytes).digest('hex');p.bytes=bytes.length;
    if(bytes.length>262144)throw Error('fixture file too large '+name);
    if(name.startsWith('trial_'))p.validation=verifySkinFixture(readGlb(bytes));
  }
  const total=Object.values(provenance.fixtures).reduce((n,p)=>n+p.bytes,0)+Buffer.byteLength(JSON.stringify(provenance));
  if(total>1048576)throw Error('fixture total too large');
  fs.mkdirSync(path.dirname(decision),{recursive:true});writeJson(decision,result);writeJson(path.join(fixtures,'PROVENANCE.json'),provenance);
  console.log(JSON.stringify({clipShare:result.clipShare.ok,remesh:result.remesh.local,skinnedDecimate:Object.fromEntries(Object.entries(result.skinnedDecimate).map(([k,v])=>[k,v.ok])),recommend:result.recommend,fixtureBytes:total}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args={};for(let i=2;i<process.argv.length;i+=2)args[process.argv[i].replace(/^--/,'')]=process.argv[i+1];run(args);
}
