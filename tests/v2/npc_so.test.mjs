import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fromInterimNpc,validateNpc,npcId,scheduleBlockAt,REL_LEVELS,relLevel,relGain,relUnlocks,INTERIM_JOB_IDS} from '../../js/shared/v2/npc.js';
import {SO_PAGES,FOOD_STAMPS,validateSoEntry,fromInterimSo,importSeen,confirmEntry,soProgress} from '../../js/shared/v2/so.js';
import {LEGACY_MAPS,validId} from '../../js/shared/v2/ids.js';
import {serializeNpcIndex,generateNpcIndex} from '../../tools/v2/gen_npc_index.mjs';
import {loadTables} from './harness.mjs';
const root=new URL('../../',import.meta.url),tables=loadTables(root,['npc_index','so_index','jobs']);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
test('80 interim NPCs convert losslessly, legacy references exist, schedules cover all game hours',()=>{
 const files=fs.readdirSync(new URL('content/v2/npc/',root)).filter(f=>/^n\d{2}_/.test(f));assert.equal(files.length,80);
 const ids=new Set();let kept=0;
 for(const file of files){
  const p=read('content/v2/npc/'+file),n=fromInterimNpc(p);assert.equal(validateNpc(n),true,file);ids.add(n.id);
  assert.equal(n.id,npcId(p.id));assert.equal(n.row,p.row);assert.equal(n.zone,p.zone);assert.equal(n.kept,p.kept);assert.deepEqual(n.lines,p.lines);assert.deepEqual(n.relLines,p.relLines);assert.deepEqual(n.likes,p.likes);assert.equal(n.lookKitId,null);
  if(p.jobLink){assert.equal(n.jobLink,INTERIM_JOB_IDS[p.jobLink]);assert.ok(tables.jobs.rows.some(j=>j.id===n.jobLink));}else assert.equal(n.jobLink,null);
  if(n.kept){kept++;assert.ok(n.legacyIds.length);for(const r of n.legacyRefs)assert.ok(fs.readFileSync(new URL(r.file,root),'utf8').includes(r.id),`${file}: ${r.file} -> ${r.id}`);}
  for(let h=0;h<24;h+=.25){const b=scheduleBlockAt(n,h);assert.ok(b.activity,`${file}:${h}`);assert.deepEqual(scheduleBlockAt(n,h+24),b);assert.deepEqual(scheduleBlockAt(n,h-24),b);}
 }
 assert.equal(ids.size,80);assert.equal(kept,23);assert.equal(serializeNpcIndex(),fs.readFileSync(new URL('content/v2/npc_index.json',root),'utf8'));assert.deepEqual(generateNpcIndex(),tables.npc_index);
 const bad=structuredClone(tables.npc_index.rows[0]);bad.schedule[0].to=7;assert.equal(validateNpc(bad).code,'schedule_coverage');
 const invalidAnchor=structuredClone(tables.npc_index.rows[0]);invalidAnchor.homeAnchor=1;assert.equal(validateNpc(invalidAnchor).code,'invalid_npc_anchors');
 assert.equal(fromInterimNpc({format:'unknown'}).ok,false);assert.equal(npcId('bad').ok,false);
});
test('relationship thresholds, day caps, no absence decay, gift replay and unlocks',()=>{
 assert.deepEqual(REL_LEVELS.map(r=>r.min),[0,20,60,140,260]);
 for(let i=0;i<REL_LEVELS.length;i++){assert.equal(relLevel(REL_LEVELS[i].min),REL_LEVELS[i].id);if(i)assert.equal(relLevel(REL_LEVELS[i].min-1),REL_LEVELS[i-1].id);}
 const id='npc.n01_linh',base={kind:'talk',npcId:id,gameDay:0,vnDay:'2026-11-05'};let state={};
 const gain=(kind,extra={})=>{const r=relGain(state,{...base,kind,...extra});assert.notEqual(r.ok,false,JSON.stringify(r));state=r.state;return r.gained;};
 assert.equal(gain('talk'),2);const once=structuredClone(state);assert.equal(gain('talk'),0);assert.deepEqual(state,once);
 assert.deepEqual(Array.from({length:5},()=>gain('purchase')),[1,1,1,0,0]);assert.equal(gain('purchase',{gameDay:1}),1);assert.equal(gain('purchase'),0);
 assert.equal(gain('gift',{liked:true}),6);assert.equal(gain('gift',{liked:true}),0);assert.equal(gain('gift',{liked:false,vnDay:'2026-11-06'}),0);assert.equal(gain('gift',{liked:true,vnDay:'2026-11-06'}),0);
 assert.equal(gain('favour'),10);assert.equal(gain('help'),8);const before=state.npcs[id].points;assert.equal(gain('talk',{gameDay:100000}),2);assert.equal(state.npcs[id].points,before+2);
 assert.equal(gain('talk'),0);assert.equal(relUnlocks('quen').discount,.05);assert.equal(relUnlocks('quen').personalStory,false);assert.ok(relUnlocks('than').phoneMessages);assert.ok(relUnlocks('tri_ky').shopHelper);assert.equal(relLevel(-1).ok,false);
 assert.equal(relGain({},null).ok,false);assert.equal(relGain({}, {...base,gameDay:NaN}).ok,false);
  assert.equal(relGain({}, {...base,gameDay:-1}).gained,2);
  assert.equal(relGain({}, {...base,kind:'gift',liked:true,vnDay:'2026-02-31'}).ok,false);
  for(const field of ['talkDays','purchaseDays','giftDays']){const bad=structuredClone(state);bad.npcs[id][field]=[];assert.equal(relGain(bad,base).ok,false);}
});
test('Sổ fixed counts, every legacy target and every authored index entry survive conversion',()=>{
 assert.deepEqual(SO_PAGES.map(p=>p.total),[27,40,60,30,16,18,30,60]);assert.equal(SO_PAGES.reduce((s,p)=>s+p.total,0),281);
 const ids=new Set(tables.so_index.rows.map(r=>r.id));assert.equal(ids.size,tables.so_index.rows.length);
 for(const [kind,map]of Object.entries(LEGACY_MAPS))if(kind!=='jobs')for(const id of Object.values(map))assert.ok(ids.has(id),id);
 let count=0;for(const p of SO_PAGES){const file=new URL(`content/v2/so/${p.interimPage}.json`,root);if(!fs.existsSync(file))continue;const interim=JSON.parse(fs.readFileSync(file,'utf8')),rows=fromInterimSo(interim);assert.equal(rows.length,interim.entries.length);for(const r of rows){assert.ok(validId('so',r.id));assert.ok(ids.has(r.id));assert.deepEqual(r.body,interim.entries.find(e=>e.id===r.interimId).body);}count+=rows.length;}
 assert.equal(count,194);assert.equal(tables.so_index.rows.filter(r=>r.interimId).length,count);
});
test('Sổ import is marks only, preserves confirmation and requires all three food stamps',()=>{
 const id='so.am_thuc.mon01',old=LEGACY_MAPS.passport.opera,at=100;
 let state=importSeen({entries:{},money:1234,items:['gift']},[id,old],at);assert.deepEqual(Object.keys(state),['entries']);assert.equal(state.entries[old].state,'seen_unconfirmed');assert.equal(soProgress(state,tables.so_index).overall.confirmed,0);
 assert.equal(importSeen(state,[{id:old,money:1}],at).ok,false);assert.equal(confirmEntry(state,old,{kind:'proximity',atMs:101}).ok,false);
 state=confirmEntry(state,old,{serverConfirmed:true,kind:'proximity',atMs:101});assert.equal(validateSoEntry(state.entries[old]),true);assert.equal(soProgress(state,tables.so_index).pages.landmarks.confirmed,1);
 assert.deepEqual(importSeen(state,[old],200),state);assert.deepEqual(confirmEntry(state,old,{serverConfirmed:true,kind:'proximity',atMs:201}),state);
 for(const [i,stamp]of FOOD_STAMPS.entries()){
  state=confirmEntry(state,id,{serverConfirmed:true,kind:['proximity','taste','cook'][i],stamp,atMs:110+i});
  assert.equal(soProgress(state,tables.so_index).pages.am_thuc.confirmed,i===2?1:0);
 }
 const a=LEGACY_MAPS.checkins.opera,b=LEGACY_MAPS.photoSpots.opera;for(const x of[a,b])state=confirmEntry(state,x,{serverConfirmed:true,kind:'photo',atMs:200});
 assert.equal(soProgress(state,tables.so_index).pages.photos.confirmed,1);
 assert.equal(confirmEntry(state,id,{serverConfirmed:true,kind:'proximity',stamp:'hoc',atMs:300}).ok,false);
 assert.equal(soProgress({entries:{}},tables.so_index).overall.total,281);
});
