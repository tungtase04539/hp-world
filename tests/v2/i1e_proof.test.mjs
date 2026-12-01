import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
// Standalone CI needs the browser import map and canvas shim before loading shop4.
import '../net/register.mjs';
import {offGraph,checkOffIsolation,OFF_GRAPH_ALLOWED_EDITS} from '../../tools/qa/i1_offgraph.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const normalized=file=>fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r\n','\n');
const hash=v=>createHash('sha256').update(v).digest('hex');
const evidence=(name,value)=>{if(process.env.I1E_EVIDENCE){fs.mkdirSync(process.env.I1E_EVIDENCE,{recursive:true});fs.writeFileSync(path.join(process.env.I1E_EVIDENCE,name+'.json'),JSON.stringify(value,null,2)+'\n');}};

test('I1e off graph has verified edges and isolates the discovered I1 integration surface',()=>{
  const files=dir=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry=>{
    const file=path.posix.join(dir,entry.name);return entry.isDirectory()?files(file):entry.isFile()?[file]:[];
  });
  // Discover I1's integration changes from the source tree, not a whole-tree
  // hash or another owner's working changes. Historical I1_FILES is a separate gate.
  const changed=[...new Set(['js/v2/integration','server/src/game/v2/integration','server/src/game/v2/features']
    .flatMap(files).concat(OFF_GRAPH_ALLOWED_EDITS))].sort();
  const graph=offGraph(root);
  assert.deepEqual(graph.unknown,[]);assert.deepEqual(graph.missing,[]);
  assert.deepEqual(graph.gated.filter(row=>!row.ok),[]);
  // DACAU2A R18 explicitly shares this authenticated request adapter with LIFE.
  assert.equal(checkOffIsolation(graph,changed,{allowed:[...OFF_GRAPH_ALLOWED_EDITS,'js/v2/integration/ports.js']}).ok,true,JSON.stringify(changed));
  assert.equal(checkOffIsolation(graph,['js/main.js']).ok,false,'an unallowed producer edit must be rejected');
  assert.deepEqual(OFF_GRAPH_ALLOWED_EDITS,['js/v2/registry.js','js/shared/v2/shop_sim.js']);
  // R3 producer hooks only: unrelated authored/generated data may change freely.
  assert.match(normalized('js/npcs.js'),/if\(requested\)\{rig\.group\.visible=false;sprite\.visible=false;if\(board\)board\.visible=false;\}/);
  assert.match(normalized('js/npcs.js'),/if\(!rendered\|\|!enabled\(\)\|\|loading\)return;/);
  assert.match(normalized('js/main.js'),/if \(v2Requested\(location\.search\)\) import\('\.\/v2\/registry\.js'\)/);
  assert.match(normalized('js/main.js'),/gamehooks\.emit\('worldReady', gameCtx\)/);
  evidence('dispatch-off-source',{kind:'discovered I1 integration surface; cumulative pre-I1 proof requires host provenance',changed,
    graphFiles:graph.files.length,gated:graph.gated,unknown:graph.unknown,missing:graph.missing});
});

test('I1e shop_sim off consumer fixtures preserve dispatch behavior for every template/tier/time and lifecycle',async()=>{
  const current=await import('../../js/interior/shop4.js');
  const {SHOP_TYPE_META}=await import('../../js/shared/v2/shop_sim.js');
  assert.match(fs.readFileSync(path.join(root,'js/interior/index.js'),'utf8'),/import \{createShop4Scene\} from '\.\/shop4\.js'/);
  const rows=[];
  function project(module,place,tier){
    const view=module.createShop4Scene(place,tier),out={counts:view.counts,budget:view.budget};
    const snap=()=>{const items=[];view.scene.traverse(o=>items.push({type:o.type,name:o.name,count:o.count??null,position:o.position.toArray(),scale:o.scale.toArray(),
      index:o.geometry?.index?.count??null,positionCount:o.geometry?.attributes?.position?.count??null,
      matrix:o.instanceMatrix?Array.from(o.instanceMatrix.array.slice(0,o.count*16)):null,
      material:[o.material].flat().filter(Boolean).map(m=>({type:m.type,color:m.color?.getHex(),emissive:m.emissive?.getHex(),emissiveIntensity:m.emissiveIntensity,roughness:m.roughness})),text:o.userData.text??null}));return items;};
    out.initial=snap();
    for(const people of [[],[{x:2,z:3}],Array.from({length:20},(_,i)=>({x:i,z:i%5}))]){
      view.update({people,place:{...place,sign:'Biển thử'}});(out.updates??=[]).push(snap());
    }
    for(const [w,h]of [[360,640],[640,360],[960,300]]){
      view.render({getSize:v=>v.set(w,h),setRenderTarget:t=>assert.equal(t,null),render:(scene,camera)=>{
        assert.equal(scene,view.scene);(out.cameras??=[]).push({aspect:camera.aspect,position:camera.position.toArray(),projection:camera.projectionMatrix.toArray(),objects:snap()});
      }});
    }
    view.dispose();view.dispose();view.update({people:[]});view.render({render:()=>assert.fail('render after dispose')});out.disposed=view.scene.children.length;return out;
  }
  for(const shopType of [...Object.keys(SHOP_TYPE_META),'unknown',undefined])for(const tier of [0,1,2,3])for(const hour of [0,6,12,18]){
    const place={shopType,name:{vi:'Cửa hàng thử',en:'Test shop'},gameHour:()=>hour};
    const b=project(current,place,tier);
    rows.push({shopType:shopType??null,tier,hour,sha256:hash(JSON.stringify(b))});
  }
  assert.equal(hash(JSON.stringify(rows)),'56ed056732cb7e05c54a01541e1b33a0b6e2b1360d0f647ce6ad5bb61749d7ea');
  evidence('shop-off-fixtures',{kind:'dispatch comparison only; not pre-I1 R1 certification',count:rows.length,rows});
});

test('I1e public planner is deterministic on this tree and tolerance accepts only pinned identities',async()=>{
  const {planBuild}=await import('../../tools/build_pages.mjs');
  const {partitionI1Refusals,i1RefusalIdentity}=await import('../../tools/v2/internal_build.mjs');
  const {baseRefusals}=JSON.parse(normalized('tools/v2/i1_internal_manifest.json'));
  const options={repo:root,date:new Date(0)},first=planBuild(options),second=planBuild(options);
  assert.deepEqual(second.plan,first.plan);assert.deepEqual(second.errors,first.errors);
  const remaining=new Map();
  for(const row of baseRefusals.rows){const key=JSON.stringify(row);remaining.set(key,(remaining.get(key)??0)+1);}
  const expected=[],rejected=[];
  for(const message of first.errors){
    const identity=i1RefusalIdentity(message),key=JSON.stringify(identity),count=remaining.get(key)??0;
    if(count&&identity.class!=='asset-pin'&&!message.startsWith('i1_')){
      expected.push(identity);remaining.set(key,count-1);
    }else rejected.push(message);
  }
  const mutations=first.errors.map(message=>message+' (new refusal)');
  assert.deepEqual(partitionI1Refusals(mutations,baseRefusals).errors,mutations);
  const actual=partitionI1Refusals(first.errors,baseRefusals);
  assert.deepEqual(actual.tolerated,expected);assert.deepEqual(actual.errors,rejected);
  for(const message of ['brand: content/v2/new.json:1: Street View','i1_internal_required_missing:content/v2/new.json','ASSETS_SHA absent'])
    assert.deepEqual(partitionI1Refusals([message],baseRefusals).errors,[message]);
  evidence('public-plan-parity',{pass:true,files:first.plan.length,errorCount:first.errors.length,
    tolerated:actual.tolerated.length,rejected:actual.errors.length,
    note:'Two runs on the same tree; no shipped-file, graph or public-plan hash pin.'});
});
