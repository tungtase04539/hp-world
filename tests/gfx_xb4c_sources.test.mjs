import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { LAMP_TYPES, collectLamps, createLampIndex, lampActivity, cityActivity, POOL_MESH_NAMES } from '../js/gfx/light/lamps.js';
import { collectShopSpill } from '../js/gfx/light/spill.js';
import { LIGHT_DATA } from '../js/gfx/light/light_data.js';
import { generate } from '../tools/gfx/xb4c_data.mjs';
const input=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb4c/xd6.json',import.meta.url)));
const close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,`${a} versus ${b}`);
const fixture=()=>({cobraI:Array.from({length:1000},(_,i)=>({x:(i%10)*33,z:Math.floor(i/10)*100,y:2,heading:0,rx:0,rz:1,c:'p'})),poleLampI:Array.from({length:600},(_,i)=>({x:i*20,z:-100,y:2,S:{nx:0,nz:-1}})),ornI:[{x:0,z:-200,y:2,heading:0,globes:5}]});

test('XB4c generated module exactly matches fresh generator and XD6 numeric catalogue',()=>{
 assert.equal(fs.readFileSync(new URL('../js/gfx/light/light_data.js',import.meta.url),'utf8'),generate(input));
 assert.equal(Object.keys(LAMP_TYPES).length,15);assert.ok(Object.isFrozen(LIGHT_DATA));
 for(const row of input.lamps.catalogue){const r=LAMP_TYPES[row.id];assert.ok(Object.isFrozen(r));for(const k of ['intensity0','headH','radius','cct','headEmissive'])if(row[k]!=null)assert.equal(r[k],row[k]);assert.deepEqual(r.targetsLinear,row.targetsLinear||{});}
 assert.deepEqual(LIGHT_DATA.ambientAssumed,input.lamps.ambientAssumed);
});
test('XB4c street components, head offsets, deterministic shares and source deduplication',()=>{
 const f=fixture(),list=collectLamps({propsLists:f,weatherHeads:[{x:0,y:11.4,z:2.05},{x:2000,y:4.2,z:0}],nightParks:{posts:[{x:0,y:3.8,z:-300}]},extra:[{id:'mast',type:'L_PORT_MAST',x:0,y:28,z:300}]});
 assert.equal(list.length,1604);assert.deepEqual(list,collectLamps({propsLists:f,weatherHeads:[{x:0,y:11.4,z:2.05},{x:2000,y:4.2,z:0}],nightParks:{posts:[{x:0,y:3.8,z:-300}]},extra:[{id:'mast',type:'L_PORT_MAST',x:0,y:28,z:300}]}));
 const cobra=list.filter(l=>l.source==='cobraI');assert.equal(new Set(cobra.map(l=>l.street)).size,100);
 for(let i=0;i<100;i++)assert.equal(new Set(cobra.slice(i*10,i*10+10).map(l=>l.type)).size,1);
 const hps=cobra.filter(l=>l.type==='L_HPS_COBRA').length/cobra.length;assert.ok(hps>.58&&hps<.82);
 const poles=list.filter(l=>l.source==='poleLampI');const sodium=poles.filter(l=>l.hps).length/poles.length;assert.ok(sodium>.29&&sodium<.41);
 close(cobra[0].x,0);close(cobra[0].z,2.05);close(cobra[0].y,11.4);close(poles[0].z,-98.3);close(poles[0].y,9.9);
 assert.equal(list.filter(l=>l.source==='weatherHeads').length,1);assert.equal(list.find(l=>l.source==='ornI').type,'L_HERITAGE_GLOBE');
 assert.ok(POOL_MESH_NAMES.some(re=>re.test('night_parks_wash_3')));assert.ok(!POOL_MESH_NAMES.some(re=>re.test('lechan_pools')));
 // Unordered positions, heading wrap and a changed road class split components.
 const c=[{x:66,z:0,c:'p',heading:Math.PI-.05},{x:0,z:0,c:'p',heading:-Math.PI+.05},{x:33,z:0,c:'p',heading:Math.PI},{x:99,z:0,c:'s',heading:Math.PI},{x:0,z:100,c:'p',heading:1}];
 const a=collectLamps({propsLists:{cobraI:c}}),b=collectLamps({propsLists:{cobraI:[...c].reverse()}});
 assert.equal(a[0].street,a[1].street);assert.equal(a[1].street,a[2].street);assert.notEqual(a[2].street,a[3].street);
 assert.deepEqual(new Map(a.map(l=>[l.id,l.type])),new Map(b.map(l=>[l.id,l.type])));
});
test('XB4c activity thresholds, real stagger, storm and sodium smoothstep',()=>{
 const led={type:'L_LED_COBRA',seed:1},hps={type:'L_HPS_COBRA',seed:0};
 const act=(lamp,sunEl=-1,realSeconds=1000,rising=false,cloud=0,precipitation=0)=>lampActivity({lamp,sunEl,realSeconds,rising,cloud,precipitation});
 assert.equal(act(led,2).on,false);assert.equal(act(led,1.99,0).on,false);assert.equal(act(led,1.99,91).intensity,1);
 assert.equal(act(led,1.01,1000,true).on,false);assert.equal(act(led,1,1000,true).on,true);
 assert.equal(act(led,9,1000,false,.95,.8).on,true);assert.equal(act({...led,seed:0xffffffff},9,0,false,.95,.8).on,true);assert.equal(act(led,10,1000,false,1,1).on,false);assert.equal(act(led,9,1000,false,.94,1).on,false);
 assert.equal(act(hps,-1,0).intensity,.15);close(act(hps,-1,37.5).intensity,.575);close(act(hps,-1,75).intensity,1);
 assert.deepEqual(act(hps,-1,0).color,input.city.hpsWarmup.colorStart);
 assert.deepEqual(act(hps,-1,75).color,LAMP_TYPES.L_HPS_COBRA.color);
 const pole={type:'L_POLE_ARM',hps:true,seed:0};assert.deepEqual(act(pole,-1,75).color,LAMP_TYPES.L_HPS_COBRA.color);
 for(let seed=0;seed<256;seed++){const lamp={...led,seed};assert.equal(act(lamp,0,90).on,true);}
});
test('XB4c city curves interpolate, wrap midnight and match every XD6 sample',()=>{
 for(const [h,v]of input.city.windowsLit)close(cityActivity(h).windowsLit,v);
 for(const [h,v]of input.city.shopsOpen)close(cityActivity(h).shopsOpen,v);
 close(cityActivity(21.5).shopsOpen,.45);close(cityActivity(-3).shopsOpen,cityActivity(21).shopsOpen);
});
test('XB4c shops merge positions, exclude civic signs, orient boxes and balance types',()=>{
 const signs=Array.from({length:400},(_,i)=>[i*10,0,0,i<100?'CÀ PHÊ':'TẠP HÓA']);
 signs.push([0,0,0,'QUÁN ĂN'],[9000,0,0,'TRƯỜNG HỌC'],[9010,0,0,'BỆNH VIỆN'],[9020,0,0,'CẤM ĐỖ XE']);
 const rows=collectShopSpill({signs,hours:12});assert.equal(rows.length,400);assert.equal(rows.filter(r=>r.type==='S_SHOP_WARM').length,100);assert.equal(rows.filter(r=>r.type==='S_SHOP_TUBE').length,200);assert.equal(rows.filter(r=>r.type==='S_SHOP_LED_NEUTRAL').length,100);
 assert.ok(rows.every(r=>r.depth>=4&&r.depth<=4.5&&r.height>=2.4&&r.height<=2.6));close(rows[0].dirX,0);close(rows[0].dirZ,1);
 assert.ok(collectShopSpill({signs,hours:2}).filter(r=>r.on).length<rows.filter(r=>r.on).length);
});
test('XB4c hash index agrees with brute force and reuses caller output',()=>{
 const list=collectLamps({propsLists:fixture()}),index=createLampIndex(list),out=[];
 for(const [x,z]of [[12,44],[-900,-800],[10000,8000],[25,-100]]){
  assert.equal(index.nearest(x,z,7,out),out);const brute=[...list].sort((a,b)=>(a.x-x)**2+(a.z-z)**2-((b.x-x)**2+(b.z-z)**2)||a.id.localeCompare(b.id)).slice(0,7);assert.deepEqual(out.map(l=>l.id),brute.map(l=>l.id));
  assert.equal(index.within(x,z,49,out),out);assert.deepEqual(new Set(out),new Set(list.filter(l=>Math.hypot(l.x-x,l.z-z)<=49)));
 }
 assert.equal(index.nearest(0,0,0,out).length,0);
});
test('XB4c modules import in a bare node process without DOM',()=>{
 const code=`import {register} from 'node:module';register('./tests/net/loader.mjs',import.meta.url);delete globalThis.window;delete globalThis.document;for(const n of ['light_data','lamps','spill','lightgrid','headlights','index'])await import('./js/gfx/light/'+n+'.js');`;
 const r=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('..',import.meta.url),encoding:'utf8',timeout:15000});assert.equal(r.status,0,r.stderr);
});
test('XB4c caller port masts use XD6 alternate colour share and preserve arm power',()=>{
 const list=collectLamps({extra:Array.from({length:1000},(_,i)=>({id:'mast'+i,type:'L_PORT_MAST',x:i,y:28,z:0}))});const cool=list.filter(l=>l.cool);assert.ok(cool.length>=160&&cool.length<=240);
 for(const l of cool.slice(0,3))assert.deepEqual(lampActivity({sunEl:-10,realSeconds:1000,lamp:l}).color,LAMP_TYPES.L_PORT_MAST.alt.color);
 const warm=list.find(l=>!l.cool);assert.equal(lampActivity({sunEl:-10,realSeconds:0,lamp:{...warm,seed:0}}).intensity,.15);
});
test('XB4c shipped merged shop positions realise XD6 50/25/25 without retyping pure eateries',async()=>{
 const {SHOP_SIGNS}=await import('../js/shopsigns.js'),{WARM_SHOP_WORDS}=await import('../js/gfx/light/spill.js'),rows=collectShopSpill({hours:21}),n=rows.length;
 for(const [type,share]of [['S_SHOP_TUBE',.5],['S_SHOP_LED_NEUTRAL',.25],['S_SHOP_WARM',.25]])assert.ok(Math.abs(rows.filter(r=>r.type===type).length-n*share)<=1);
 for(const r of rows){const words=SHOP_SIGNS.filter(s=>s[0]===r.x&&s[1]===r.z).map(s=>s[3]);if(words.every(w=>WARM_SHOP_WORDS.some(a=>w.startsWith(a))))assert.equal(r.type,'S_SHOP_WARM');}
});
