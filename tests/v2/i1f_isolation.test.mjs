import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {offGraph,checkOffIsolation,moduleEdges} from '../../tools/qa/i1_offgraph.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const food=['js/shared/v2/jobs/food/','js/jobs4/food/'];
const allowed=rel=>food.some(p=>rel.startsWith(p))||['server/src/game/jobs4/food.js','js/v2/solo/food.js'].includes(rel)||
  /^(?:js\/v2\/integration\/|server\/src\/game\/v2\/(?:integration|features)\/)/.test(rel);
const walk=dir=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);

// Shared only by the five allowlisted incoming-edge assertions. Parser-based
// graph checks retain purity, schema, asset and behavior checks verbatim.
export function assertI1FoodIsolation(){
  for(const rel of [...walk('js'),...walk('server/src')]){
    if(allowed(rel)||! /\.m?js$/.test(rel))continue;
    const source=fs.readFileSync(path.join(root,rel),'utf8');
    for(const edge of moduleEdges(source))if(edge.specifier){
      const target=path.posix.normalize(path.posix.join(path.posix.dirname(rel),edge.specifier));
      assert.ok(!food.some(prefix=>target.startsWith(prefix)),`${rel} -> ${target}`);
    }
  }
  const negative=offGraph(root,{readFile:rel=>{
    const source=fs.readFileSync(path.join(root,rel),'utf8');
    return rel==='js/main.js'?"import './jobs4/food/index.js';\n"+source:source;
  }});
  assert.ok(negative.edges.some(edge=>edge.file==='js/main.js'&&edge.target==='js/jobs4/food/index.js'&&edge.gated===false));
  assert.equal(checkOffIsolation(negative,['js/jobs4/food/index.js']).ok,false);
  const graph=offGraph(root);assert.equal(graph.unknown.length,0);
  assert.deepEqual(graph.gated.filter(row=>!row.ok),[]);
  assert.deepEqual(graph.files.filter(rel=>food.some(prefix=>rel.startsWith(prefix))),[]);
}

if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
test('I1f two-mode food isolation rejects an eager default-graph import',assertI1FoodIsolation);
test('I1f changed runtime files are absent from the unchanged default load graph',()=>{
  const base=execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const changed=execFileSync('git',['diff','--name-only',base],{cwd:root,encoding:'utf8'}).trim().split('\n');
  const untracked=execFileSync('git',['ls-files','--others','--exclude-standard'],{cwd:root,encoding:'utf8'}).trim().split('\n');
  assert.deepEqual(checkOffIsolation(offGraph(root),[...changed,...untracked].filter(rel=>/^js\/.*\.js$/.test(rel))).offending,[]);
});
test('I1f synthetic eager import is rejected and glue creates one engine without frame callbacks',()=>{
  // A controlled entry also proves rejection is caused by the injected edge,
  // independently of the real BASE's unknown computed edges. The real graph
  // above remains mandatory and is never replaced by this synthetic fixture.
  const read=eager=>rel=>rel==='index.html'?'<script type="module" src="./js/main.js"></script>':
    rel==='js/main.js'&&eager?"import './jobs4/food/index.js';":'';
  const positive=offGraph(root,{readFile:read(false)}),eager=offGraph(root,{readFile:read(true)});
  assert.deepEqual(positive.unknown,[]);assert.deepEqual(eager.unknown,[]);
  assert.equal(checkOffIsolation(positive,['js/jobs4/food/index.js']).ok,true);
  assert.deepEqual(checkOffIsolation(eager,['js/jobs4/food/index.js']).offending,['js/jobs4/food/index.js']);
  const negative=offGraph(root,{readFile:rel=>{
    const source=fs.readFileSync(path.join(root,rel),'utf8');
    return rel==='js/main.js'?"import './jobs4/food/index.js';\n"+source:source;
  }});
  assert.ok(negative.edges.some(edge=>edge.file==='js/main.js'&&edge.target==='js/jobs4/food/index.js'&&edge.gated===false));
  assert.equal(checkOffIsolation(negative,['js/jobs4/food/index.js']).ok,false);
  const source=fs.readFileSync(path.join(root,'js/v2/integration/jobs.js'),'utf8');
  assert.doesNotMatch(source,/\b(?:requestAnimationFrame|setInterval|setTimeout)\s*\(/);
  assert.doesNotMatch(source,/\bcreateSolo(?:PortJobs4|Food|TransportJobs4|ServiceJobs4)\s*\(/);
  assert.equal((source.match(/\bcreateSoloJobs4\(/g)||[]).length,1);
});
}
