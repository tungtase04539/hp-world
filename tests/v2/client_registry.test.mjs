import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {isV2Enabled,createV2Registry} from '../../js/v2/registry.js';
import {V2_APPS} from '../../js/phone/v2_apps.js';
import {PHONE_APPS,PHONE_REDIRECTS} from '../../js/phone/routes.js';
import {createMemorySoloStore} from './harness.mjs';
test('nine phone contracts use existing icons, exact owners and paths without live collisions',()=>{
 const expected=[['jobs4','jobs4','G2'],['shop4','shop4','G8'],['fleet','fleet','G9'],['house','house','G7'],['so','so','G16'],['album','album','G16'],['rep','rep','G17'],['origin','origin','G18'],['npc-contacts','npc_contacts','G12']];
 assert.equal(V2_APPS.length,9);assert.equal(new Set(V2_APPS.map(r=>r.id)).size,9);
 for(const [i,row]of V2_APPS.entries()){
  assert.match(row.id,/^[a-z][a-z0-9-]*$/);assert.equal(PHONE_APPS.some(r=>r.id===row.id),false);assert.equal(Object.hasOwn(PHONE_REDIRECTS,row.id),false);assert.ok(row.title.vi.trim());assert.ok(row.title.en.trim());assert.ok(PHONE_APPS.some(r=>r.icon===row.icon));assert.deepEqual([row.id,row.module,row.owner],[expected[i][0],`js/phone/${expected[i][1]}.js`,expected[i][2]]);assert.ok(Object.isFrozen(row));assert.ok(Object.isFrozen(row.title));assert.equal(typeof row.soloOk,'boolean');
 }
});
test('client opt-in is pure and defaults false; registry enforces SoloStore and isolates instances',()=>{
 assert.equal(isV2Enabled({search:'?v2=0'}),false);assert.equal(isV2Enabled({search:'?v2=1'}),true);assert.equal(isV2Enabled({search:'?x=2&v2=1&y=3'}),true);assert.equal(isV2Enabled({search:'?v2=0&v2=true'}),false);assert.equal(isV2Enabled({search:'?v2=0',buildFlag:true}),true);assert.equal(isV2Enabled({search:'?v2=0',buildFlag:'true'}),false);
 assert.equal(isV2Enabled(null),false);assert.equal(isV2Enabled({search:null}),false);
 const a=createV2Registry(),b=createV2Registry(),store=createMemorySoloStore();assert.equal(a.solo('jobs'),null);assert.equal(a.registerSolo('jobs',{store:{}}).code,'invalid_solo_store');assert.equal(a.registerSolo('jobs',{store}),true);assert.equal(a.registerSolo('jobs',{store}).code,'solo_feature_registered');assert.deepEqual(a.features(),['jobs']);assert.deepEqual(b.features(),[]);
 a.solo('jobs').store.tx(s=>s.set('receipt',{value:1}));assert.deepEqual(store.get('receipt'),{value:1});assert.equal(a.registerSolo('bad feature',{}).ok,false);assert.ok(Object.isFrozen(a.features()));
});
test('client imports need no host globals, timers or eager feature imports',()=>{
 const registry=new URL('../../js/v2/registry.js',import.meta.url).href,apps=new URL('../../js/phone/v2_apps.js',import.meta.url).href;
 const script=`for(const k of ['window','document','location','localStorage','fetch','setTimeout','setInterval'])Object.defineProperty(globalThis,k,{get(){throw Error('import touched '+k)},configurable:true});await import(${JSON.stringify(registry)});await import(${JSON.stringify(apps)});`;
 assert.doesNotThrow(()=>execFileSync(process.execPath,['--input-type=module','-e',script],{stdio:'pipe'}));
 const source=fs.readFileSync(new URL('../../js/phone/v2_apps.js',import.meta.url),'utf8');assert.doesNotMatch(source,/import\s*\(/);
});
