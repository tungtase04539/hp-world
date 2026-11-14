await import('../net/register.mjs');
const {default:test}=await import('node:test');
const assert=await import('node:assert/strict');
const fs=await import('node:fs');
const {offGraph,checkOffIsolation}=await import('../../tools/qa/i1_offgraph.mjs');
const root=new URL('../../',import.meta.url);
const features=['js/v2/integration/boot.js','js/jobs4/food/index.js'];

test('RGCLEAN3aFU: JSON-capable landmark worker preserves finite default reachability',()=>{
  const graph=offGraph();
  assert.deepEqual(graph.unknown,[],'reviewed worker imports must retain their finite targets');
  assert.equal(checkOffIsolation(graph,features).ok,true,'disabled features stay outside the default graph');
  assert.equal(graph.frozen.filter(edge=>edge.file==='js/lm/idle_build.js').length,2);
});

test('RGCLEAN3aFU: unreviewed worker imports still fail closed',()=>{
  const graph=offGraph(undefined,{readFile:file=>fs.readFileSync(new URL(file,root),'utf8')+
    (file==='js/lm/idle_build.js'?'\nimport(globalThis.rgcleanUnreviewedModule);\n':'')});
  assert.ok(graph.unknown.some(edge=>edge.file==='js/lm/idle_build.js'));
  assert.equal(checkOffIsolation(graph,features).ok,false);
});
