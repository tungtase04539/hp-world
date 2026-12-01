import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {LEGACY_MAPS} from '../../js/shared/v2/ids.js';import {confirmEntry,importSeen,soProgress} from '../../js/shared/v2/so.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));
async function load(){const {buildSoCatalog}=await import('../../js/shared/v2/so16/catalog.js');const f=read('tests/v2/fixtures/g16a_content.json');return buildSoCatalog({index:read('content/v2/so_index.json'),rows16:read('content/v2/so16/rows.json'),overlay:read('content/v2/so16/overlay.json'),missions:f.missions,kites:f.kites,art:{...read('content/v2/so16/art.json'),layout:read('content/v2/so16/layout.json'),frames:read('content/v2/so16/frames.json'),rewards:read('content/v2/so16/rewards.json')}});}
test('G16a legacy: every namespace, flowerIdx precedence and old count fallback',async()=>{
 const {localMarksToIds:f}=await import('../../js/shared/v2/so16/legacy.js');const c=await load();assert.ok(Object.isFrozen(f));
 const snap={'hp3d.progress.v1':{discovered:Object.keys(LEGACY_MAPS.passport),flowerIdx:[0,9,0],flowers:8,food:true,titles:Object.keys(LEGACY_MAPS.titles),photoSpots:Object.keys(LEGACY_MAPS.photoSpots)},'hp3d.life2.solo.v1':{stamps:Object.keys(LEGACY_MAPS.checkins),items:{fish_ca_doi:1,fish_ca_chep:0,life2_kite_song:2}},'hp3d.tour.stamps.solo.v1':Object.keys(LEGACY_MAPS.tour)};
 let v=f(snap,c);for(const ns of ['passport','titles','checkins','photoSpots','tour'])for(const id of Object.values(LEGACY_MAPS[ns]))assert.ok(v.ids.includes(id),id);assert.ok(v.ids.includes('so.ca.ca01'));assert.ok(!v.ids.includes('so.ca.ca03'));assert.ok(v.ids.includes('so.dieu.dk01'));
 assert.deepEqual(v.ids.filter(id=>id.startsWith('so.rare.flower_')),['so.rare.flower_0','so.rare.flower_9']);assert.ok(!v.ids.some(id=>id.startsWith('so.am_thuc')));
 for(const [n,want] of [[3,3],[99,10],[-2,0]]){v=f({'hp3d.progress.v1':{flowers:n}},c);assert.equal(v.ids.length,want);}
 v=f({'hp3d.progress.v1':{discovered:['unknown'],flowerIdx:[19]},'hp3d.tour.stamps.solo.v1':['stamp.unknown']},c);assert.equal(v.unmapped.length,3);assert.deepEqual(f({'hp3d.progress.v1':{discovered:['thptnq','bvviettiep']}},c).ids,['so.landmarks.lm_bvviettiep','so.landmarks.lm_thptnq']);
 assert.equal(f({'hp3d.progress.v1':{discovered:Array(401).fill('opera')}},c).ok,false);const all={entries:Object.fromEntries(c.rows.map(r=>[r.id,{id:r.id,page:r.page,state:'seen_unconfirmed',seenAt:1}]))};assert.equal(f({...snap,'hp3d.v2.so.v1':all},c).ids.length,362);
});
test('G16a legacy: existing solo food timestamps and seen state remain caller-owned',async()=>{
 const {localMarksToIds:f}=await import('../../js/shared/v2/so16/legacy.js');const c=await load();const food=c.rows.find(r=>r.page==='am_thuc').id;let s={entries:{}};
 for(const [i,kind]of ['find','taste','cook'].entries())s=confirmEntry(s,food,{serverConfirmed:true,atMs:10+i,kind});s=importSeen(s,['so.landmarks.passport_opera'],20);const snap={'hp3d.v2.so.v1':s},before=structuredClone(snap);const v=f(snap,c);
 assert.ok(v.ids.includes(food));assert.deepEqual(snap,before);assert.deepEqual(snap['hp3d.v2.so.v1'].entries[food].stamps,{tim:10,nem:11,hoc:12});assert.equal(s.entries['so.landmarks.passport_opera'].state,'seen_unconfirmed');
 assert.equal(confirmEntry({entries:{}},food,{serverConfirmed:true,atMs:1,kind:'legacy'}).code,'invalid_food_proof');
});
test('G16a rewards: free frames, first building frame and every individual print',async()=>{
 const {soRewards:r}=await import('../../js/shared/v2/so16/rewards.js');const c=await load();assert.ok(Object.isFrozen(r));let s={entries:{}},evidence={fishMaxG:{},missions:{}};
 const calc=()=>r(soProgress(s,c),{entries:s.entries,evidence},c);assert.deepEqual(calc().frames,['phim','polaroid','vien_kem','vien_trang']);
 s=confirmEntry(s,'so.cong_trinh.ct01',{serverConfirmed:true,atMs:1,kind:'proximity'});assert.ok(calc().frames.includes('tranh_cong_trinh'));assert.equal(calc().prints[0].id,'print.ct01');assert.deepEqual(calc().prints[0],c.pages.rewards.prints[0]);
 for(const row of c.rows.filter(x=>x.page==='cong_trinh'))s=confirmEntry(s,row.id,{serverConfirmed:true,atMs:1,kind:'proximity'});assert.equal(calc().prints.length,40);assert.ok(calc().frames.includes('go_cham'));assert.ok(Object.isFrozen(calc().prints[0]));
});
test('G16a rewards: aliases never fabricate mission/weight evidence, G0 normalization retains separate proof',async()=>{
 const {soRewards:r}=await import('../../js/shared/v2/so16/rewards.js');const c=await load();let s={entries:{}},ev={fishMaxG:{},missions:{}};const calc=()=>r(soProgress(s,c),{entries:s.entries,evidence:ev},c);
 for(const id of ['so.photos.checkin_opera','so.photos.spot_opera','so.ca.ca01'])s=confirmEntry(s,id,{serverConfirmed:true,atMs:2,kind:'legacy',weightG:500});assert.ok(!calc().frames.includes('tem'));assert.ok(!calc().frames.includes('ca_ky_luc'));
 ev.fishMaxG['so.ca.ca01']=500;assert.ok(calc().frames.includes('ca_ky_luc'));const ms=c.rows.filter(x=>x.kind==='mission').slice(0,30);
 for(const [i,m]of ms.entries()){s=confirmEntry(s,m.id,{serverConfirmed:true,atMs:3,kind:'photo'});ev.missions[m.id]={photoId:'00000000-0000-4000-8000-000000000001',confirmedAtMs:3,hour:i<3?21:12,weather:{state:'clear',precipitation:0}};}
 s=importSeen(s,['so.stories.cc01'],4);assert.ok(!Object.hasOwn(s.entries['so.ca.ca01'],'weightG'));assert.ok(calc().frames.includes('tem'));assert.ok(calc().frames.includes('cang_dem'));assert.ok(calc().frames.includes('la_bang'));
 const lone=r(soProgress(s,c),{entries:s.entries,evidence:{fishMaxG:{},missions:{}}},c);assert.ok(!lone.frames.includes('tem')&&!lone.frames.includes('ca_ky_luc'));
});
test('G16a rewards milestones: active distinct venues, old titles and10 flowers',async()=>{
 const {soRewards:r}=await import('../../js/shared/v2/so16/rewards.js');const c=await load();let s={entries:{}};const bundle=()=>({entries:s.entries,evidence:{fishMaxG:{},missions:{}}});const ids=[...new Map(Object.values(c.places).filter(p=>p.kind==='landmark'&&!p.waiting).map(p=>[p.ref,p.id])).values()];
 for(const [i,id]of ids.entries()){s=confirmEntry(s,id,{serverConfirmed:true,atMs:2,kind:'legacy'});const v=r(soProgress(s,c),bundle(),c);assert.equal(v.frames.includes('danh_hieu'),i>=11);for(const n of [8,16,24])assert.equal(v.titles.includes('so_landmarks_'+n),i+1>=n);}
 s=confirmEntry(s,'so.stories.title_hoa_10',{serverConfirmed:true,atMs:3,kind:'legacy'});assert.ok(r(soProgress(s,c),bundle(),c).titles.includes('hoa_10'));assert.ok(!r(soProgress(s,c),bundle(),c).frames.includes('hoa_phuong'));
 for(let i=0;i<10;i++)s=confirmEntry(s,'so.rare.flower_'+i,{serverConfirmed:true,atMs:4,kind:'legacy'});assert.ok(r(soProgress(s,c),bundle(),c).frames.includes('hoa_phuong'));
 const changed=structuredClone(c);changed.pages.rewards.rules.find(x=>x.id==='danh_hieu').threshold=25;assert.equal(r(soProgress(s,c),bundle(),changed).frames.includes('danh_hieu'),false);
});
