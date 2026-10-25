// CPU-only HPDT v1 audit. Does not import a DOM, browser, renderer or GPU API.
import fs from 'node:fs';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { planTileLife,createTileLife } from '../js/exp_life.js';

export function checkLife(root) {
  const index=JSON.parse(fs.readFileSync(path.join(root,'tiles/index.json')));
  const candidates=[];
  const catalog=JSON.parse(fs.readFileSync(new URL('../content/npc4/expand.json',import.meta.url)));
  const roles=new Set(catalog.roles.map(r=>r.id));
  const totals={tiles:0,npcs:0,trees:0,props:0,vehicles:0,controlledApproaches:0};
  // This checks the DATA lamp's declared .15 m support. The render consumer must
  // replace it with propFootprint(realKitGeometry), including low beams/variants.
  const lamp=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8)*.15,Math.sin(i*Math.PI/8)*.15]);
  for(const [id,meta] of Object.entries(index)) {
    const data=fs.readFileSync(path.join(root,'assets_tiles',`${id}.bin`));
    assert.equal(data.length,meta.bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'),meta.sha256);
    assert.equal(data.subarray(0,4).toString(),'HPDT');assert.equal(data.readUInt16LE(4),1);
    const raw=brotliDecompressSync(data.subarray(12));assert.equal(raw.length,data.readUInt32LE(8));
    const tile=JSON.parse(raw);
    // Tile JSON is the layer container, not {layers:{...}}.
    const t={id,layers:tile.layers||tile};
    const plan=planTileLife([t],{tier:1,footprints:{lamp}});
    for(const n of plan.npc)assert.ok(roles.has(n.roleId));
    for(const lane of plan.lanes)assert.ok(!plan.graph.edges[lane.edge].oneway ||
      plan.graph.edges[lane.edge].oneway===(lane.dir?2:1));
    for(const k of ['tiles','npcs','trees','props','vehicles'])totals[k]+=plan.counts[k];
    totals.controlledApproaches+=plan.control.controls.size;
    if(plan.npc.length||plan.trees.length||plan.props.length)candidates.push(t);
  }
  const traversals=[];
  for(let tier=0;tier<4;tier++) {
    let allocations=0,releases=0,peak=0;
    const life=createTileLife({tier,footprints:{lamp},consumer:{prepare(){allocations++;peak=Math.max(peak,allocations-releases);
      return {commit(){},dispose(){releases++;}};}}});
    for(const t of candidates.slice(0,20)) {const release=life.register(t.id,t);release();}
    life.dispose();assert.equal(allocations,releases);
    traversals.push({tier,steps:Math.min(20,candidates.length),allocations,releases,peakSnapshots:peak,remaining:allocations-releases});
  }
  return {totals,traversals,limitations:['Counts sum independent per-tile plans, not simultaneous city populations.',
    'Declared lamp support only; no rendered kit/VRAM claim.', 'No inferred signals, park landuse or height survey.']};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if(!process.argv[2])throw Error('Usage: node tools/exp_life_check.mjs EXTERNAL_HPDT_DIR [EXTERNAL_REPORT.json]');
  const result=checkLife(process.argv[2]),text=JSON.stringify(result,null,2)+'\n';
  if(process.argv[3])fs.writeFileSync(process.argv[3],text);
  console.log(text);
}
