import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createLife2} from '../src/game/life2.js';
import {FISHING_SPOTS,GEAR,biteDelayMs,pickFish} from '../../js/shared/life2.js';
test('nearbyCasts contains only live other casts at nearby spots, capped at 20 without account ids',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const spot=FISHING_SPOTS[0],clock=Date.now(),positions=new Map();const svc=createLife2({db,position:id=>positions.get(id),now:()=>clock});
 const caller=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;positions.set(caller,{...spot,age:0,mode:0});
 for(let i=0;i<25;i++){const id=i===0?caller:(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await db.query('INSERT INTO life2_casts(account_id,spot_id,cast_at,bite_at,expires_at) VALUES($1,$2,$3,$4,$5)',[id,i===1?'lach_tray_ke_1':spot.id,new Date(clock-1000),new Date(clock+3000),new Date(clock+(i===2?-1:6000))]);}
 const rows=(await svc.state(caller)).nearbyCasts;assert.equal(rows.length,20);
 for(const row of rows){assert.deepEqual(Object.keys(row).sort(),['bite_at','expires_at','rod_id','spot_id']);assert.equal(row.spot_id,spot.id);assert.ok(new Date(row.expires_at).getTime()>clock);}
 positions.delete(caller);assert.deepEqual((await svc.state(caller)).nearbyCasts,[]);
});
test('legacy IDs accepted including far; bite >= 3000 ms, original expiry and receipt authority',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;let clock=Date.now(),pos;const svc=createLife2({db,position:()=>pos,now:()=>clock,hour:()=>6});
 for(const item of [GEAR.rod.id,GEAR.bait.id])await db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,20)',[id,item]);
 for(const spot of FISHING_SPOTS.slice(0,6)){
  pos={...spot,age:0,mode:0};const body={action:'cast',item:spot.id,requestId:crypto.randomUUID()};const result=await svc.command(id,body);
  assert.ok(Date.parse(result.biteAt)>=clock+3000);assert.ok(Date.parse(result.biteAt)<=clock+15000);assert.equal(Date.parse(result.expiresAt)-Date.parse(result.biteAt),2800);
  assert.deepEqual(await svc.command(id,body),result);clock=Date.parse(result.expiresAt)+1;
  const miss=await svc.command(id,{action:'reel',item:spot.id,requestId:crypto.randomUUID()});assert.equal(miss.caught,false);
 }
});
test('fish weights by kind and deterministic bite factors match the client contract',()=>{
 const byKind={river:[35,20,15,30],lake:[10,40,35,15],canal:[15,35,20,30]},ids=['fish_ca_doi','fish_ca_ro_phi','fish_ca_chep','fish_ca_bong'];
 for(const [kind,weights] of Object.entries(byKind)){const got=ids.map(id=>Array.from({length:100},(_,n)=>pickFish(()=>n,kind).id).filter(x=>x===id).length);assert.deepEqual(got,weights);}
 assert.equal(biteDelayMs(()=>0,{hour:6,kind:'lake',baitId:GEAR.bait.id}),3000);
 assert.equal(biteDelayMs(()=>6000,{hour:12,kind:'canal',baitId:GEAR.bait.id}),13063);
});
