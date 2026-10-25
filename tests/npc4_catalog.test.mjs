import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {collectGlbUrls} from '../tools/asset_urls.mjs';
const d=JSON.parse(fs.readFileSync('content/npc4/expand.json'));
test('40 role contracts provide four candidates each and stable story bindings',()=>{
 assert.equal(d.qaOnly,false);assert.equal(d.roles.length,40);assert.equal(d.presets.length,160);assert.equal(d.approvedCount,0);
 assert.equal(new Set(d.presets.map(p=>p.id)).size,160);
 for(const r of d.roles){assert.equal(d.presets.filter(p=>p.archetypeId===r.id).length,4);assert.ok(r.anchors.length);assert.ok(r.schedule.length);assert.ok(r.loop);assert.ok(r.dialogue.every(l=>l.vi&&l.en&&/^npc4_role_\d\d_/.test(l.clip)));}
 assert.equal(d.storyRole.loc_ho,'39');assert.equal(d.storyRole.binh_giao,'12');assert.equal(d.roles.find(r=>r.id==='18').featureGate,'QUEST3_DOSON_READY');
});
test('youth presets use adolescent bases; adult occupations never assign them',()=>{
 for(const p of d.presets)if(['P5','P8'].includes(p.base))assert.equal(p.archetypeId,'34');
 assert.deepEqual([...new Set(d.presets.filter(p=>p.archetypeId==='34').map(p=>p.base))].sort(),['P5','P8']);
});
test('shared build inventory includes all eight bases and never absolute source paths',()=>{
 const urls=collectGlbUrls(p=>fs.readFileSync(p,'utf8'));
 for(const a of Object.values(d.assets)){assert.ok(urls.includes(a.full));assert.equal(a.lite,a.full.replace('assets/','assets_lite/'));}
 assert.ok(!JSON.stringify(d).includes('C:/'));
});

test('every occupation provides both male and female base choices without assigning adolescent bodies to adult work',()=>{
 const female=new Set(['P1','P2','P6','P7','P8']);
 for(const r of d.roles){const variants=d.presets.filter(p=>p.archetypeId===r.id);assert.ok(variants.some(p=>female.has(p.base)),r.id+' female');assert.ok(variants.some(p=>!female.has(p.base)),r.id+' male');}
});
