import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {offGraph,checkOffIsolation,OFF_GRAPH_ALLOWED_EDITS} from '../../tools/qa/i1_offgraph.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
// File-content anchors from this dispatch. No historical tree or commit identity
// is required. Owners changing an anchor must review its new expected output.
const pins={
  "tools/build_pages.mjs": "751e7cb86bd8f3ff62eb2092956fcb36de8da5399337e18ed8716e82f91f9df2",
  "tools/pages_manifest.json": "09700376e1e5aec451ac2baed511b66977bab83c0d50d4bf2d9531ffe41e7ebf",
  "js/npcs.js": "9cf42d61dca40c3b41b6c1a0b88f5a0ee43c062fd9f89a3124254b2341e1e6f5",
  "js/main.js": "b453aeb09b0550f721e35cd2009a1f207d24d8ce453452d16fdde339c8691a7b",
  "js/v2/world.js": "a5d6868361c897af7e4944666d058a1dd04bfbd8bb56972d1ea2681eea0bb670",
  "js/shared/v2/shop_sim.js": "bd51de9ecf0dda94d1b1ad1ec7f6e919fb3c4d8ff7b012fdfbbab6923ccdbe8d",
  "js/v2/registry.js": "b00678e73fde7cb737525fa40b9ba7447aabfe150782ed55e99d7e1ab6b697be",
  "js/interior/index.js": "72804aebbe54f2a18b8258dc4ddd0f651b8bbfa7a4db4dfb56510af1d985039d",
  "js/interior/shop4.js": "6d64f1bdb3b18e2f44f65b955625baef281a32e0b3fe1e13c5545ee28feff50b",
  "index.html": "bb78bfb89abf40fd7e57ed11d0ad38bedf9aee230f663aec112b4da6c907b599",
  "tools/diag.mjs": "dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674",
  "tools/tour.mjs": "b3e65fd3538f75c84f8c91705b3e82c005e1a664b4c15415a54e3129dfb4a3af",
  "tools/qa/i1_cdp_loader.mjs": "0ea9960f8202d1b46489bd2488896aac606afdaf0c266bf2e24214f897d3397a"
};
const proofPins={
  "graphCount": 578,
  "graphSha256": "f42e3834239d2d625afd6c24ccbd7b1431566d0407143c2b74057c17b8a48886",
  "publicPlanSha256": "bc926e65970214c6915564c086c7cacde3a497671e48c31a9ebfb41dfada7cac",
  "publicRefusalsSha256": "8f834ce30ef725549382dd4e9a4fa67ed90b6481b6e4e5dd2cead024c518f574"
};
const normalized=file=>fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r\n','\n');
const hash=v=>createHash('sha256').update(v).digest('hex');
const evidence=(name,value)=>{if(process.env.I1E_EVIDENCE){fs.mkdirSync(process.env.I1E_EVIDENCE,{recursive:true});fs.writeFileSync(path.join(process.env.I1E_EVIDENCE,name+'.json'),JSON.stringify(value,null,2)+'\n');}};

test('I1e dispatch off graph and producer hooks have no runtime edits in this session',()=>{
  const paths=['js/npcs.js','js/main.js','js/v2/world.js','js/shared/v2/shop_sim.js','js/v2/registry.js','js/interior/index.js',
    'tools/build_pages.mjs','tools/pages_manifest.json','index.html','tools/diag.mjs','tools/tour.mjs'];
  const inventory=paths.map(file=>{
    const sha256=hash(normalized(file));assert.equal(sha256,pins[file],file);return {path:file,sha256};
  });
  assert.deepEqual(OFF_GRAPH_ALLOWED_EDITS,['js/v2/registry.js','js/shared/v2/shop_sim.js']);
  const graph=offGraph(root);assert.deepEqual(graph.unknown,[]);assert.deepEqual(graph.missing,[]);
  assert.deepEqual(graph.gated.filter(row=>!row.ok),[]);
  const graphInventory=graph.files.map(file=>({path:file,sha256:hash(normalized(file))}));
  assert.equal(graphInventory.length,proofPins.graphCount);
  assert.equal(hash(JSON.stringify(graphInventory)),proofPins.graphSha256);
  const changed=Object.keys(pins).filter(file=>hash(normalized(file))!==pins[file]);
  assert.equal(checkOffIsolation(graph,changed).ok,true);
  evidence('dispatch-off-source',{kind:'dispatch-I1e-only; cumulative proof still requires host provenance',files:inventory,changed,graphFiles:graph.files.length,graphInventory});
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

test('I1e public planner output/refusals retain the file-content-pinned dispatch contract',async()=>{
  const {planBuild}=await import('../../tools/build_pages.mjs');
  assert.equal(hash(normalized('tools/build_pages.mjs')),pins['tools/build_pages.mjs']);
  assert.equal(hash(normalized('tools/pages_manifest.json')),pins['tools/pages_manifest.json']);
  const planned=planBuild({repo:root,date:new Date(0)});
  // Generated version embeds the selected source ID; normalize that one field.
  const plan=planned.plan.map(({oid,...entry})=>entry.path==='version.json'
    ?{...entry,content:JSON.stringify({...JSON.parse(entry.content),sha:'<source>'})}:entry);
  assert.equal(hash(JSON.stringify(plan)),proofPins.publicPlanSha256);
  assert.equal(hash(JSON.stringify(planned.errors)),proofPins.publicRefusalsSha256);
  evidence('public-plan-parity',{pass:true,files:plan.length,errorCount:planned.errors.length,
    planSha256:proofPins.publicPlanSha256,refusalsSha256:proofPins.publicRefusalsSha256,
    note:'Dispatch output only; no claim about unavailable pre-I1 producer provenance.'});
});
