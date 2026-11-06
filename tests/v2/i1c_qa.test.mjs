import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {offGraph,checkOffIsolation,moduleEdges,V2_GATED_EDGES} from '../../tools/qa/i1_offgraph.mjs';
import {openGame,args,defaultOut} from '../../tools/qa/i1_cdp_loader.mjs';
import {compareI1Off} from '../../tools/qa/i1_offparity.mjs';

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
  const page={url:()=> 'http://127.0.0.1:8177/index.html?quality=lite',context:()=>({close(){closed++;}}),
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
