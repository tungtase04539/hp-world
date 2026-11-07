import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {offGraph,checkOffIsolation,OFF_GRAPH_ALLOWED_EDITS} from '../../tools/qa/i1_offgraph.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url)),base=process.env.I1E_BASE??'/work/base-I1e';
// These three tests compare against the pre-I1e dispatch tree (box only). In noibo CI no such tree exists and later jobs
// legitimately edit these files, so they are reported as skipped instead of failing on a missing path.
const baseOpts=fs.existsSync(path.join(base,'tools/build_pages.mjs'))?{}:{skip:'I1E_BASE (pre-I1e dispatch tree) not present'};
const hash=v=>createHash('sha256').update(v).digest('hex');
const evidence=(name,value)=>{if(process.env.I1E_EVIDENCE){fs.mkdirSync(process.env.I1E_EVIDENCE,{recursive:true});fs.writeFileSync(path.join(process.env.I1E_EVIDENCE,name+'.json'),JSON.stringify(value,null,2)+'\n');}};

test('I1e dispatch off graph and producer hooks have no runtime edits in this session',baseOpts,()=>{
  const paths=['js/npcs.js','js/main.js','js/v2/world.js','js/shared/v2/shop_sim.js','js/v2/registry.js','js/interior/index.js',
    'tools/build_pages.mjs','tools/pages_manifest.json','index.html','tools/diag.mjs','tools/tour.mjs'];
  const inventory=paths.map(file=>{
    const a=fs.readFileSync(path.join(root,file)),b=fs.readFileSync(path.join(base,file));assert.ok(a.equals(b),file);return {path:file,sha256:hash(a)};
  });
  assert.deepEqual(OFF_GRAPH_ALLOWED_EDITS,['js/v2/registry.js','js/shared/v2/shop_sim.js']);
  const graph=offGraph(root);assert.deepEqual(graph.unknown,[]);assert.deepEqual(graph.missing,[]);
  assert.deepEqual(graph.gated.filter(row=>!row.ok),[]);
  const graphInventory=graph.files.map(file=>{
    const current=fs.readFileSync(path.join(root,file)),prior=fs.readFileSync(path.join(base,file));
    assert.ok(current.equals(prior),'default graph source '+file);return {path:file,sha256:hash(current)};
  });
  const changed=[...new Set((execFileSync('git',['diff','--name-only','--no-renames',execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:root,encoding:'utf8'}).trim()],{cwd:root,encoding:'utf8'})+'\n'+
    execFileSync('git',['ls-files','--others','--exclude-standard'],{cwd:root,encoding:'utf8'})).trim().split('\n').filter(Boolean))].sort();
  assert.equal(checkOffIsolation(graph,changed).ok,true);
  evidence('dispatch-off-source',{kind:'dispatch-I1e-only; cumulative proof still requires host provenance',files:inventory,changed,graphFiles:graph.files.length,graphInventory});
});

test('I1e shop_sim off consumer fixtures preserve dispatch behavior for every template/tier/time and lifecycle',baseOpts,async()=>{
  const current=await import('../../js/interior/shop4.js'),prior=await import(pathToFileURL(path.join(base,'js/interior/shop4.js')));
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
    const a=project(prior,place,tier),b=project(current,place,tier);assert.deepEqual(b,a,`${shopType}/${tier}/${hour}`);
    rows.push({shopType:shopType??null,tier,hour,sha256:hash(JSON.stringify(b))});
  }
  evidence('shop-off-fixtures',{kind:'dispatch comparison only; not pre-I1 R1 certification',count:rows.length,rows});
});

test('I1e public planner output and refusals equal dispatch for identical commit/date',baseOpts,async()=>{
  const current=await import('../../tools/build_pages.mjs'),prior=await import(pathToFileURL(path.join(base,'tools/build_pages.mjs')));
  const commit=execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:root,encoding:'utf8'}).trim(),date=new Date(0);
  const a=prior.planBuild({repo:base,commit,date}),b=current.planBuild({repo:root,commit,date});
  assert.deepEqual(b.plan,a.plan);assert.deepEqual(b.errors,a.errors);
  evidence('public-plan-parity',{commit,date:date.toISOString(),pass:true,files:a.plan.length,errors:a.errors,
    planSha256:hash(JSON.stringify(a.plan)),outputProduced:false,note:'Existing build refusals retained; output cannot be certified until policy/assets gates pass.'});
});
