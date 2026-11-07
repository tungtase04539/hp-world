import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {serviceMiniGames,mountServiceJob} from '../../js/jobs4/service/index.js';
import {createV2Kit} from '../../js/ui/v2kit.js';
import {musicianPlugin} from '../../js/shared/v2/jobs/service/musician.js';
import {loadTables} from './harness.mjs';
import {structuralDoc} from './g6a_client.test.mjs';

test('G6f client dispatcher maps exactly the six service mounts',async()=>{
 const entries=[['nghe_si','musician','mountMusician'],['chup_anh','photo','mountPhoto'],['huong_dan','guide','mountGuide'],['sua_xe','mechanic','mountMechanic'],['ban_hang_cho','market','mountMarket'],['ngu_dan_song','fishing','mountFisher']];
 assert.deepEqual(Object.keys(serviceMiniGames).sort(),entries.map(e=>e[0]).sort());
 for(const [id,file,symbol] of entries)assert.equal(serviceMiniGames[id],(await import(`../../js/jobs4/service/${file}.js`))[symbol]);
 assert.equal(Object.isFrozen(serviceMiniGames),true);
});
test('G6f disabled and hobby-active mounts touch no DOM, camera, kit or listeners',()=>{
 const bad=new Proxy({}, {get(){throw Error('unexpected_port');}});
 assert.deepEqual(mountServiceJob({enabled:false,jobId:'chup_anh',root:bad,openCamera:bad,hobbyActive(){throw Error('hobby_read');}}),{ok:false,code:'disabled'});
 assert.deepEqual(mountServiceJob({enabled:true,jobId:'chup_anh',root:bad,kit:bad,openCamera:bad,hobbyActive:()=>true}),{ok:false,code:'hobby_active'});
 assert.deepEqual(mountServiceJob({enabled:true,jobId:'missing',root:bad}),{ok:false,code:'unknown_job'});
});
test('G6f default composition has no unconditional service import and uses the real G14 kit',()=>{
 for(const file of ['js/main.js','js/v2/registry.js','server/src/main.js','server/src/game/v2/registry.js','server/src/api/jobs4.js']){
  const source=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
  assert.doesNotMatch(source,/from\s*['"][^'"]*(?:jobs\/service|jobs4\/service|solo\/service)/);
 }
 const dispatcher=fs.readFileSync(new URL('../../js/jobs4/service/index.js',import.meta.url),'utf8');
 assert.match(dispatcher,/import\s*\{\s*createV2Kit\s*\}\s*from\s*['"]\.\.\/\.\.\/ui\/v2kit\.js/);
});

test('G6f real G14 updates preserve D5 slots and classes without duplicate frame controls',()=>{
 const doc=structuralDoc();doc.querySelector=s=>doc.head.querySelector(s)??doc.body.querySelector(s);
 const tables=loadTables(),root=doc.createElement('main');doc.body.append(root);let at=0,cancelled=0;
 const kit=createV2Kit({doc,tables,lang:'vi',tier:1});
 const task=musicianPlugin.makeTask('real-kit-slots','hoc_viec');
 const mounted=mountServiceJob({enabled:true,jobId:task.jobId,task,root,tables,kit,clock:{now:()=>at},
  input:{target:doc.body},runner:{record(){},finish(){},cancel(){cancelled++;}}});
 for(const next of [0,1500,task.stimuli[0].targetAtMs]){
  at=next;mounted.update();
  assert.ok(root.querySelector('[data-service-slot="timer"]').className.split(' ').includes('g6-timer'));
  assert.ok(root.querySelector('[data-service-slot="quality"]').className.split(' ').includes('g6-quality'));
 }
 const frame=root.querySelector('.g6-service-frame');
 assert.ok(frame.className.split(' ').includes('v2k-mini-game-frame'));
 assert.equal(frame.querySelectorAll('.v2k-mini-header').length,0);
 assert.equal(frame.querySelectorAll('[data-action="abandon"]').length,0);
 assert.ok(doc.head.querySelector('[data-g6-kit-composition]'));
 root.querySelector('[data-service-action="cancel"]').dispatchEvent({type:'click'});
 assert.equal(cancelled,1);mounted.dispose();assert.equal(root.children.length,0);
 const defaultKitMount=mountServiceJob({enabled:true,jobId:task.jobId,task,root,tables,clock:{now:()=>0},
  input:{target:doc.body},runner:{record(){},finish(){},cancel(){}}});
 defaultKitMount.update();assert.ok(root.querySelector('.g6-timer'));
 defaultKitMount.dispose();assert.equal(root.children.length,0);
});
