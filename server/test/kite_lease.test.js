import {test} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';import {migrate} from '../src/db/migrate.js';import {createLife2} from '../src/game/life2.js';
import {KITE_SPOTS} from '../../js/shared/kite_spots.js';
test('real kite spots, legacy aliases, dry nights, wind, 3–60 m and nearby lease visibility',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const a=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,b=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query("INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,'life2_kite_phuong',1)",[a]);
 const s=KITE_SPOTS.find(s=>s.zone==='core'&&!['square','river','lechan'].includes(s.id));
 let pos={x:s.x,z:s.z,age:0,mode:0},sky={state:'clear',wind:0,precipitation:0},hour=21;
 const svc=createLife2({db,position:id=>id===a?pos:{x:s.x+10,z:s.z,age:0,mode:0},weather:()=>sky,hour:()=>hour});
 const cmd=(line=30,item=s.id)=>({action:'kite',item,kiteId:'life2_kite_phuong',line,requestId:randomUUID()});
 await svc.command(a,cmd());assert.equal((await svc.state(b)).nearbyKites[0].kite_id,'life2_kite_phuong');
 for(const line of [3,60]){await svc.command(a,cmd(line));assert.equal(Number((await svc.state(b)).nearbyKites[0].line),line);}
 for(const line of [2.99,60.01,NaN,Infinity])await assert.rejects(svc.command(a,cmd(line)),/bad_line/);
 pos={...pos,x:s.x+s.r+40};await assert.rejects(svc.command(a,cmd()),/kite_field_required/);
 pos={...pos,x:60,z:80};await svc.command(a,cmd(18,'square'));hour=0;await svc.command(a,cmd(18,'square'));
 sky={state:'drizzle',wind:.2,precipitation:.2};await assert.rejects(svc.command(a,cmd(18,'square')),/kite_weather_required/);
 for(const state of ['thunderstorm','showers']){sky={state,wind:1,precipitation:0};await assert.rejects(svc.command(a,cmd(18,'square')),/kite_weather_required/);}
 sky={state:'clear',wind:0,precipitation:0};pos={x:s.x,z:s.z,age:0,mode:0};await svc.command(a,cmd());
 await svc.command(a,{action:'kite_stop',item:'',requestId:randomUUID()});assert.deepEqual((await svc.state(b)).nearbyKites,[]);
});
