import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SO_PAGES,soProgress,confirmEntry,importSeen} from '../../js/shared/v2/so.js';
import {LANDMARKS} from '../../js/landmarks.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));
export async function load(){
 const {buildSoCatalog}=await import('../../js/shared/v2/so16/catalog.js');
 const f=read('tests/v2/fixtures/g16a_content.json');
 const files=Object.fromEntries(['rows','overlay','art','frames','layout','rewards','places'].map(k=>[k,read(`content/v2/so16/${k}.json`)]));
 const args={index:read('content/v2/so_index.json'),rows16:files.rows,overlay:files.overlay,missions:f.missions,kites:f.kites,art:{...files.art,layout:files.layout,frames:files.frames,rewards:files.rewards}};
 return {catalog:buildSoCatalog(args),args,files,buildSoCatalog};
}
test('G16a catalog: revision 3 composition, 362 unique rows and authored sources',async()=>{
 const {catalog:c,files,buildSoCatalog,args}=await load();assert.equal(c.rows.length,362);assert.equal(Object.keys(c.byId).length,362);
 assert.deepEqual(Object.keys(c).sort(),['byId','pages','places','rows']);assert.ok(Object.isFrozen(c)&&Object.isFrozen(buildSoCatalog));
 for(const k of ['rows','places','overlay','art','frames','layout','rewards'])assert.equal(files[k].format,`so16.${k}/1`);
 assert.deepEqual(files.rows.places,files.places.places);assert.deepEqual(c.pages.definitions,SO_PAGES);assert.deepEqual(c.pages.layout,files.layout);assert.deepEqual(c.pages.frames,files.frames);assert.deepEqual(c.pages.rewards,files.rewards);
 assert.deepEqual(c.byId['so.cong_trinh.ct01'].contentRef,{file:'content/v2/so/cong_trinh.json',entryId:'ct01'});assert.ok(read(c.byId['so.cong_trinh.ct01'].contentRef.file).entries.find(e=>e.id==='ct01').body.vi);
 for(const patch of Object.values(files.overlay.patches))assert.ok(Object.keys(patch).every(k=>['progressKey','countsTowardProgress'].includes(k)));
 const bad=structuredClone(args);bad.overlay.patches['so.landmarks.tour_opera'].title='bad';assert.equal(buildSoCatalog(bad).ok,false);
});
test('G16a catalog: exact 27 venues, 24 active and three waiting, 60 photo keys, 14 models',async()=>{
 const {catalog:c}=await load();const rows=c.rows.filter(r=>r.page==='landmarks'&&r.countsTowardProgress!==false);assert.equal(new Set(rows.map(r=>r.progressKey||r.id)).size,27);
 const places=Object.values(c.places).filter(p=>p.kind==='landmark');assert.deepEqual([...new Set(places.map(p=>p.ref))].sort(),LANDMARKS.map(p=>p.id).sort());
 const venues=new Map(places.map(p=>[p.ref,p]));assert.equal([...venues.values()].filter(p=>!p.waiting).length,24);assert.deepEqual([...venues.values()].filter(p=>p.waiting).map(p=>p.ref).sort(),['catba','doson','hondau']);
 for(const p of venues.values()) {assert.equal(p.visitRadiusM,18);if(p.waiting)assert.equal(p.zone,null);assert.ok(p.src.center&&p.src.y&&p.src.subjectRadiusM&&p.src.visitRadiusM);}
 assert.equal(new Set(c.rows.filter(r=>r.page==='photos').map(r=>r.progressKey||r.id)).size,60);
 const models=c.rows.filter(r=>r.page==='dieu'&&r.kind==='model');assert.equal(models.length,14);assert.equal(models.filter(r=>r.countsTowardProgress===false).length,6);for(const r of models)assert.equal(confirmEntry({entries:{}},r.id,{serverConfirmed:true,atMs:1,kind:'model'}).entries[r.id].state,'confirmed');assert.equal(c.rows.filter(r=>r.page==='dieu'&&r.kind==='flight_feat').length,10);
});
test('G16a progress: aliases, seen, titles, rare flower cap and three food stamps',async()=>{
 const {catalog:c}=await load();let s={entries:{}};
 s=importSeen(s,c.rows.map(r=>r.id),1);assert.equal(soProgress(s,c).overall.confirmed,0);
 for(const id of ['so.landmarks.passport_opera','so.landmarks.tour_opera','so.photos.checkin_opera','so.photos.spot_opera','so.photos.m_opera'])s=confirmEntry(s,id,{serverConfirmed:true,atMs:2,kind:'legacy'});
 assert.equal(soProgress(s,c).pages.landmarks.confirmed,1);assert.equal(soProgress(s,c).pages.photos.confirmed,1);
 for(const r of c.rows.filter(r=>r.page==='rare'||r.id.startsWith('so.stories.title_')))s=confirmEntry(s,r.id,{serverConfirmed:true,atMs:3,kind:'legacy'});
 assert.equal(soProgress(s,c).pages.rare.confirmed,30);assert.equal(soProgress(s,c).pages.stories.confirmed,0);
 const food=c.rows.find(r=>r.page==='am_thuc').id;for(const [i,kind] of ['find','taste','cook'].entries()){s=confirmEntry(s,food,{serverConfirmed:true,atMs:4+i,kind});assert.equal(soProgress(s,c).pages.am_thuc.confirmed,i===2?1:0);}
 assert.equal(soProgress(s,c).overall.total,281);
});
test('G16a places: measured flower injection before catalog, absence and waiting closed',async()=>{
 const {resolveSoPlace}=await import('../../js/shared/v2/so16/places.js');const {catalog:c,args,buildSoCatalog}=await load();assert.equal(resolveSoPlace(c,'so.rare.flower_0'),null);
 const a=structuredClone(args);a.rows16.places['so.rare.flower_0']={id:'so.rare.flower_0',kind:'flower',ref:'0',x:2,y:3,z:4,subjectRadiusM:1,visitRadiusM:6,zone:'K1',waiting:false,src:{center:'measured:world.flowerPickups[0]',y:'measured',subjectRadiusM:'estimated',visitRadiusM:'APPROACH §5.5'}};
 const cc=buildSoCatalog(a);assert.equal(resolveSoPlace(cc,'so.rare.flower_0').x,2);a.rows16.places['so.rare.flower_0'].src.center='unmeasured';assert.equal(resolveSoPlace(buildSoCatalog(a),'so.rare.flower_0'),null);
 assert.equal(resolveSoPlace(c,'so.landmarks.lm_doson').waiting,true);assert.equal(resolveSoPlace(c,'unknown'),null);assert.ok(Object.isFrozen(resolveSoPlace));const waiting=structuredClone(args);waiting.missions.missions[10].subject={kind:'landmark',ref:'doson'};waiting.missions.missions[10].zone=null;assert.equal(buildSoCatalog(waiting).code,'invalid_so_mission_target');
});
test('G16a content: fixture missions plus optional merged b validation',async t=>{
 const {args,buildSoCatalog,catalog}=await load();assert.equal(catalog.rows.filter(r=>r.kind==='mission').length,60);
 if(fs.existsSync(new URL('../../content/v2/so16/missions_src.json',import.meta.url))){args.missions=read('content/v2/so16/missions_src.json');args.kites=read('content/v2/so16/kites_extra.json');assert.equal(buildSoCatalog(args).rows.length,362);}
 else t.diagnostic('G16b pending; 60 committed fixture missions and six kites validated');
});
test('G16a progress: all eight quotas saturate281 while supplemental rows remain visible',async()=>{
 const {catalog:c}=await load();let s={entries:{}};for(const r of c.rows){if(r.page==='am_thuc'){for(const kind of ['find','taste','cook'])s=confirmEntry(s,r.id,{serverConfirmed:true,atMs:1,kind});}else s=confirmEntry(s,r.id,{serverConfirmed:true,atMs:1,kind:'legacy'});}
 const p=soProgress(s,c);assert.equal(Object.keys(s.entries).length,362);assert.deepEqual(Object.values(p.pages).map(x=>x.confirmed),[27,40,60,30,16,18,30,60]);assert.deepEqual(p.overall,{confirmed:281,total:281,pct:100});
 for(const m of ['canh_cop','buom','ca_chep','sao','con_cua','hai_au'])assert.equal(s.entries['so.dieu.dkx_'+m].state,'confirmed');
});
