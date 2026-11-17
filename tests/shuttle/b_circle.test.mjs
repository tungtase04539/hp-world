await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {createDb}=await import('../../server/src/db/db.js');
const {migrate}=await import('../../server/src/db/migrate.js');
const {createLife}=await import('../../server/src/game/life.js');
test('circle: explicit receiver, receiver unlocks and +120ms arrival retain the online timing window',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);let clock=100000;const ids=[];for(let i=0;i<3;i++)ids.push((await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id);
 const svc=createLife({db,position:()=>({x:-9,z:102,mode:0}),now:()=>clock}),call=(id,action,b={})=>svc.command(id,{action,point:'shuttle-opera',requestId:crypto.randomUUID(),...b});for(const id of ids)await call(id,'join');
 for(const l of [3,5])await db.query('INSERT INTO shuttle_progress(account_id,level,bits) VALUES($1,$2,1)',[ids[2],l]);
 clock+=1720;let r=await call(ids[0],'kick',{to:2});assert.equal(r.flight.to,2);const kinds=new Set([r.flight.kind]);assert.ok(['inside','outside','heel'].includes(r.flight.kind));
 for(let i=0;i<20;i++){await call(ids[1],'poll');clock+=1720;r=await call(ids[r.flight.to],'kick',{to:r.flight.to===2?0:2});if(r.flight.to===0)assert.equal(r.flight.kind,'inside','unlocked kinds belong to the receiver');else kinds.add(r.flight.kind);}
 assert.ok(kinds.has('outside'));assert.ok(kinds.has('heel'));clock+=1600;await assert.rejects(call(ids[r.flight.to],'kick',{to:r.flight.to}),/bad_receiver/);
});
