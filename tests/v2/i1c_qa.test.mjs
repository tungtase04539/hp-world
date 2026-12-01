import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {offGraph,checkOffIsolation,moduleEdges,V2_GATED_EDGES,verifyGatedEdges} from '../../tools/qa/i1_offgraph.mjs';
import {openGame,args,defaultOut} from '../../tools/qa/i1_cdp_loader.mjs';
import {compareI1Off,corroborateI1Gates,compareI1ProjectionNoise} from '../../tools/qa/i1_offparity.mjs';

test('I1c measured BASE spread cannot excuse a deterministic or excessive candidate delta',()=>{
  const a={raf:2,scene:10,programs:99},b={raf:3,scene:12,programs:99};
  assert.equal(compareI1ProjectionNoise(a,b,{raf:3,scene:11,programs:99}).ok,true);
  assert.equal(compareI1ProjectionNoise(a,b,{raf:4,scene:11,programs:99}).ok,false);
  assert.equal(compareI1ProjectionNoise(a,b,{raf:3,scene:11,programs:100}).ok,false);
});

test('I1c actual off graph proves helper/IIFE guards and all four pinned computed closures',()=>{
  const graph=offGraph();
  assert.deepEqual(graph.gated.filter(row=>!row.ok),[]);
  assert.deepEqual(graph.unknown,[]);assert.deepEqual(graph.missing,[]);
  assert.equal(graph.frozen.length,4);
  assert.equal(graph.has('js/v2/integration/boot.js'),false);
  assert.equal(graph.has('js/v2/solo/fleet.js'),false);
  assert.equal(graph.has('js/v2/registry.js'),true);
  assert.equal(graph.has('js/shared/v2/shop_sim.js'),true);
  assert.ok(corroborateI1Gates(['/js/v2/registry.js']).every(row=>row.ok));
  assert.equal(corroborateI1Gates(['/js/v2/registry.js','/js/phone/fleet.js']).every(row=>row.ok),false);
});
test('I1c proof rejects an escaped helper, a deferred IIFE, a removed guard and changed computed source',()=>{
  const root=new URL('../../',import.meta.url),read=file=>fs.readFileSync(new URL(file,root),'utf8');
  for(const [file,change] of [
    ['js/home.js',s=>s.replace('async function clientV2(){','game.escape=clientV2; async function clientV2(){')],
    ['js/dot3q.js',s=>s.replace('return v2Loading ??= (async () => {','return v2Loading ??= deferred(async () => {').replace('})().catch(error => { v2Loading','}).catch(error => { v2Loading')],
    ['js/dot3q.js',s=>s.replace('if (!v2Enabled) return null;','if (destroyed) return null;')],
  ]){
    const proof=verifyGatedEdges(undefined,{readFile:p=>p===file?change(read(p)):read(p)});
    assert.ok(proof.some(row=>row.file===file&&!row.ok),file);
  }
  const changed=offGraph(undefined,{readFile:file=>read(file)+(file==='js/phone/v2_apps.js'?'\n// new catalog\n':'')});
  assert.ok(changed.unknown.some(row=>row.file==='js/phone/apps.js'));
  assert.equal(changed.has('js/v2/integration/boot.js'),true);
});

test('I1c isolation follows eager imports and fails closed for computed imports',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'i1c-graph-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'js/v2/integration'),{recursive:true});
  fs.writeFileSync(path.join(root,'index.html'),'<script type="module" src="./js/main.js"></script>');
  fs.writeFileSync(path.join(root,'js/main.js'),'export const off = true;');
  fs.writeFileSync(path.join(root,'js/v2/integration/boot.js'),'export const boot = true;');
  const changed=['js/v2/integration/boot.js'];
  assert.equal(checkOffIsolation(offGraph(root),changed).ok,true);
  fs.writeFileSync(path.join(root,'js/main.js'),"import './v2/integration/boot.js';");
  assert.deepEqual(checkOffIsolation(offGraph(root),changed).offending,changed);
  fs.writeFileSync(path.join(root,'js/main.js'),"const name = location.hash; import(new URL(name, import.meta.url));");
  const graph=offGraph(root);assert.equal(graph.unknown.length,1);assert.equal(checkOffIsolation(graph,changed).ok,false);
  assert.deepEqual(moduleEdges('// import(\'fake\')\nexport {x} from "./real.js"; import(`./literal.js`);').map(e=>e.specifier),['./real.js','./literal.js']);
  assert.ok(Object.isFrozen(V2_GATED_EDGES));assert.ok(V2_GATED_EDGES.every(Object.isFrozen));
});

test('I1c CDP adapter retains launcher arguments and releases only its own hooks',async()=>{
  assert.equal(args(['--port','10']).get('port','9'),'10');assert.equal(args([]).has('foo'),false);
  assert.equal(defaultOut('tour').endsWith(path.join('hp-qa','tour')),true);
  let closed=0,connected=0;const events=new Map();
  const screenshot=async()=>Buffer.from('png');
  const page={url:()=> 'http://127.0.0.1:8177/index.html?quality=lite&v2=0',context:()=>({close(){closed++;}}),
    on:(e,f)=>events.set(e,f),off:e=>events.delete(e),setViewportSize:async()=>{},waitForFunction:async()=>{},
    evaluate:async()=>({tier:1,gpu:'CPU'}),screenshot};
  const browser={contexts:()=>[{pages:()=>[page]}],close(){closed++;}};
  const chromium={connectOverCDP:async()=>{connected++;return browser;}};
  const game=await openGame({quality:'lite',start:false},{endpoint:'http://qa',chromium});
  assert.equal(game.pg,page);assert.equal(connected,1);await game.close();await game.close();
  assert.equal(closed,0);assert.equal(events.size,0);
  await assert.rejects(openGame({},{}),/endpoint_required/);
});

test('I1c off comparison permits only registry bytes and never normalizes heap or gameplay differences',()=>{
  const sample={network:{fetched:['/js/v2/registry.js'],responses:{'/js/v2/registry.js':{sha256:'a'}},requests:[],frames:[]},
    snapshot:{projection:{render:{calls:10,triangles:20}},heap:{usedSize:10}}};
  const candidate=structuredClone(sample);candidate.network.responses['/js/v2/registry.js'].sha256='b';candidate.snapshot.heap.usedSize=99;
  assert.equal(compareI1Off(sample,candidate).ok,true);
  candidate.snapshot.projection.render.calls++;assert.equal(compareI1Off(sample,candidate).ok,false);
  assert.deepEqual(compareI1Off(sample,candidate).normalized,[]);
});
