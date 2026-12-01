import {register} from 'node:module';
import assert from 'node:assert/strict';
register('./off_loader.mjs',import.meta.url);
const {createV2Registry}=await import('../../../../js/v2/registry.js');
const {createI1Solo}=await import('../../../../js/v2/integration/solo.js');
const {prepareShop4}=await import('../../../../js/phone/shop4.js');
const registry=createV2Registry(),game={v2:registry},raw='{"v":1,"data":{"kept":42}}';let reads=0,writes=0;
const storage={getItem(){reads++;return raw;},setItem(){writes++;throw Error('off_write');}};
for(const key of ['shop4Geometry','world'])Object.defineProperty(game,key,{get(){throw Error('off_'+key);}});
globalThis.localStorage=storage;globalThis.fetch=()=>{throw Error('off_fetch');};
const solo=await createI1Solo({registry,game,storage});assert.equal(solo.enabled,false);solo.dispose();
await assert.rejects(prepareShop4({game}),/shop4_adapter_unavailable/);
// An explicit registry decision also overrides the page's opt-in query.
const search=globalThis.location.search;globalThis.location.search='?v2=1';
try{
 await assert.rejects(prepareShop4({game}),/shop4_adapter_unavailable/);
 await assert.rejects(prepareShop4({game:{v2:{getV2Enabled:()=>false}}}),/shop4_adapter_unavailable/);
}finally{globalThis.location.search=search;}
assert.equal(reads,0);assert.equal(writes,0);assert.equal(raw,'{"v":1,"data":{"kept":42}}');assert.deepEqual(registry.features(),[]);
console.log('NX27_OFF unchanged saved bytes; zero fetch, geometry imports, hooks, store and wallet');
