import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {compileRules,selectFiles,checkRefs} from '../tools/build_pages.mjs';
import {cityxEnabled} from '../js/cityx_policy.js';
const root=path.resolve(new URL('../',import.meta.url).pathname),base=process.env.E5_BASE||'/work/e5-base';
const hook="    if (cityx?.stats) { const result=await (await import('./cityx_traffic.js')).installCityxTraffic({scene,world,traffic,cityx,tier:TIER}); world.cityxTraffic=result; console.info('[cityx traffic]',result.enabled?'enabled':'disabled',result.reason); }\n";
function selected(dir){const rules=compileRules(JSON.parse(fs.readFileSync(path.join(dir,'tools/pages_manifest.json'))));const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:dir,encoding:'utf8'}).trim().split('\n');return selectFiles(files,rules);}
test('E5b flagoff preserves exact negative flags and confines the sole entry to the guarded hook',()=>{
 for(const q of ['', '?cityx','?cityx=','?cityx=0','?cityx=true'])assert.equal(cityxEnabled(q),false,q);
 assert.equal(cityxEnabled('?cityx=1'),true);
 const before=fs.readFileSync(path.join(base,'js/main.js'),'utf8'),after=fs.readFileSync(path.join(root,'js/main.js'),'utf8');
 assert.ok(after.includes(hook),'missing feature: guarded installCityxTraffic entry');assert.equal(after.replace(hook,''),before);
 assert.equal(after.split("import('./cityx_traffic.js')").length-1,1);
});
test('E5b release selector and unchanged reference checker permit inert code but exclude all CITYX payloads',()=>{
 for(const p of ['tools/build_pages.mjs','tools/pages_manifest.json'])assert.deepEqual(fs.readFileSync(path.join(root,p)),fs.readFileSync(path.join(base,p)));
 const reference=selected(base),candidate=selected(root);
 const set=v=>new Set(v.included||v.selected||v.files||v);
 const a=set(reference),b=set(candidate);assert.ok(b.has('js/cityx_traffic.js'),'missing inert runtime');
 assert.deepEqual([...b].filter(p=>p.startsWith('content/cityx/')),[]);assert.ok(!b.has('content/cityx/traffic.json.gz'));
 assert.deepEqual([...b].filter(p=>!a.has(p)),['js/cityx_traffic.js']);assert.deepEqual([...a].filter(p=>!b.has(p)),[]);
 const sources=(dir,extra)=>new Map(['index.html','js/main.js',...extra].map(p=>[p,fs.readFileSync(path.join(dir,p),'utf8')]));
 const old=checkRefs(sources(base,[]),a),now=checkRefs(sources(root,['js/cityx_traffic.js']),b);
 assert.deepEqual(now.missing,old.missing,'new unresolved imports or worker/asset references');
});

test('E5b full-state encoder detects logical, pose, route, reservation and ordering mutations',async()=>{
 const {canonical,sha}=await import('../tools/qa/cityx_traffic/canonical.mjs');
 const {stateDigest}=await import('../tools/qa/cityx_traffic/state_digest.mjs');
 const a={audioId:1,x:2,renderPose:{x:2,z:3,ref:4,s:5},next:{e:9,dir:1},retire:{anchor:{x:2,z:3}},deadline:500},b={audioId:2,x:7};
 const state={agents:[a,b],seed:123,logicMs:1000,control:{pending:new Map([[a,{expires:50}]]),owner:a},ms:9};state.self=state;
 const hash=()=>[sha(canonical(state,{agents:state.agents,cost:true})),stateDigest(state,{agents:state.agents,cost:true})],initial=hash();
 const changed=label=>{const current=hash();for(let i=0;i<current.length;i++)assert.notEqual(current[i],initial[i],label+' encoder '+i);};
 for(const [object,key,value]of [[state,'seed',124],[state,'logicMs',1001],[a,'deadline',501],[a.renderPose,'z',4],[a.next,'dir',0],[a.retire.anchor,'x',3],[state.control.pending.get(a),'expires',51],[state.control,'owner',b]]){
  const old=object[key];object[key]=value;changed(key);object[key]=old;assert.deepEqual(hash(),initial,key+' restored');
 }
 state.agents.reverse();changed('agent ordering');state.agents.reverse();
 state.ms=100;assert.deepEqual(hash(),initial,'measured wall cost only');
 assert.notEqual(canonical({v:undefined}),canonical({v:['undefined']}),'encoding remains typed');
 assert.notEqual(stateDigest({v:undefined}),stateDigest({v:['undefined']}),'binary encoding remains typed');
});
