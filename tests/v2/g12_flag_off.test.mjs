import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {legacyNpcId,REMOVED_NPC80} from '../../js/npc80/legacy.js';
import {records} from './fixtures/g12_content.mjs';
await import('../net/register.mjs');
const final=await import('../../js/npcs.js'),talk=await import('../../js/npc_talk.js');
async function fixture(file){
 const source=fs.readFileSync(new URL('./fixtures/'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const rewritten=source.replace(/from '\.\/([^']+)'/g,(_m,p)=>`from '${new URL('../../js/'+p,import.meta.url).href}'`);
 return import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'));
}
test('G12 immutable BASE flag-off fixtures match old talk exports, NPC_DATA and fixed quest calls',async()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('./fixtures/g12_base_manifest.json',import.meta.url)));
 assert.equal(manifest.base,'9aa5d613fb30ca989436ace0428b9b1885ba419d');
 for(const [file,expected]of Object.entries(manifest.sha256))assert.equal(createHash('sha256').update(fs.readFileSync(new URL('./fixtures/'+file,import.meta.url))).digest('hex'),expected);
 const base=await fixture('g12_base_npcs.txt'),oldTalk=await fixture('g12_base_talk.txt');assert.deepEqual(final.NPC_DATA,base.NPC_DATA);
 for(const name of Object.keys(oldTalk))assert.equal(typeof talk[name],typeof oldTalk[name]);
 for(const h of [0,5,6,7,10,12,18,21,22,23.99])for(const n of [{id:'a',hours:[6,21],afterHours:'board'},{id:'night',hours:[22,6],hourRanges:[[22,6]],requires:'gate'}])for(const features of [{},{gate:true}]){
  assert.deepEqual(final.questNpcSchedule(n,h,features),base.questNpcSchedule(n,h,features));assert.deepEqual(final.questNpcInteraction(n,h,features),base.questNpcInteraction(n,h,features));
  assert.deepEqual(final.questNpcEntries([{...n,landmarkId:'opera',name:{vi:'A',en:'A'}}],{opera:{x:10,z:20}},h,features),base.questNpcEntries([{...n,landmarkId:'opera',name:{vi:'A',en:'A'}}],{opera:{x:10,z:20}},h,features));
 }
 for(const now of [0,Date.UTC(2026,10,6,8)])assert.equal(talk.vietnamPeriod(now),oldTalk.vietnamPeriod(now));
 const a=talk.createTalkSelector({random:()=>.23}),b=oldTalk.createTalkSelector({random:()=>.23});for(let i=0;i<20;i++)assert.deepEqual(a('31','speaker',{now:0}),b('31','speaker',{now:0}));
});
test('G12 legacy entity IDs resolve in-disc, voice references stay separate and real catba places/rewards remain',()=>{
 assert.equal(legacyNpcId('fisherman',records),'npc.n22_chu_loc');assert.equal(legacyNpcId('catba',records),'npc.n59_ong_long');
 for(const id of Object.values(REMOVED_NPC80))assert.ok(records.some(r=>r.id===id));
 assert.equal(legacyNpcId('catba.place',records),null);
 const voice=records.flatMap(r=>r.legacyRefs).find(r=>r.kind==='voice_role');assert.ok(voice);assert.equal(legacyNpcId(voice.id,records),null);
 const lm=fs.readFileSync(new URL('../../js/landmarks.js',import.meta.url),'utf8');assert.match(lm,/id: 'catba'/);
 // Fixed completed-reward/source files are outside G12 ownership; they are never migrated by this map.
 const source=fs.readFileSync(new URL('../../js/npcs.js',import.meta.url),'utf8');assert.match(source,/\['fisherman','catba'\]\.includes/);
});
