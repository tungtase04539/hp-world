import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SPECIAL_IDS,specialPlaces,specialPlaceById,marketHoursState,showStateAt,npcFill,DEFAULT_EVENT_SEED} from '../../js/interior/special/places.js';
import {stallSlots,stallLotMap,stallVisualState,stationPoints,hallSeats,benchSeats,nearestFreeSeat,cellById,walkGrid,reachable,canStep,canWalk} from '../../js/interior/special/layout.js';
import {LM} from '../../js/mapdata.js';
import {LM_POLY,LM_CENTROID} from '../../js/landmark_polys.js';
import {inPlayDisc,landOk} from '../../js/shared/move.js';
import {zoneEventsForDay} from '../../js/shared/v2/events.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
const root=new URL('../../',import.meta.url),load=n=>JSON.parse(fs.readFileSync(new URL(`content/v2/${n}.json`,root)));
const shops=load('shops'),events=load('events'),places=load('places');
const fixture=n=>({lots:Array.from({length:n},(_,i)=>({id:`lot.k3.chosat_${String(i+1).padStart(3,'0')}`,kind:'stall',zone:'cho_sat'})).reverse()});
const stamp=(day,hour)=>Math.round(V2_CLOCK_EPOCH_MS+(day+hour/24)*GAME_DAY_S*1000);
function nearest(poly,x,z){return poly.map((a,i)=>{const b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return {x:a[0]+dx*t,z:a[1]+dz*t};}).sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))[0];}
function inside(poly,x,z){let on=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])on=!on;}return on;}
test('pure imports, frozen D3 data and lightweight place module',async()=>{
  for(const name of ['places','layout','data_chosat','data_nhahat']){
    const source=fs.readFileSync(new URL(`js/interior/special/${name}.js`,root),'utf8');
    // D3 explanatory strings include words such as window; scan executable JS,
    // then separately reject graphics/runtime module imports.
    const code=source.replace(/\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g,'');
    assert.doesNotMatch(code,/\b(?:document|window|fetch)\b|Date\.now|Math\.random/);
    assert.doesNotMatch(source,/(?:from|import\s*\()\s*['"](?:three|node:)/);
    const exports=await import(`../../js/interior/special/${name}.js`);for(const value of Object.values(exports))if(value&&typeof value!=='string')assert.ok(Object.isFrozen(value));
  }
  assert.doesNotMatch(fs.readFileSync(new URL('js/interior/special/places.js',root),'utf8'),/import.*(?:data_|layout|kit)/);
  assert.deepEqual(SPECIAL_IDS,places.special.map(p=>p.id));assert.strictEqual(specialPlaces(),specialPlaces());
  assert.equal(specialPlaceById('no_such_place'),null);assert.equal(specialPlaceById(null),null);
  const {DATA}=await import('../../js/interior/special/data_chosat.js');assert.ok(Object.isFrozen(DATA.market.cells[0].rects[0].o));
});
test('doors recompute from the real polygon edge and opera frame, on land outside both buildings',()=>{
  const [market,lobby,stage]=specialPlaces(),sign={x:LM.market[0]+85,z:LM.market[1]},p=nearest(LM_POLY.market,sign.x,sign.z),d=Math.hypot(sign.x-p.x,sign.z-p.z);
  assert.ok(Math.abs(market.door.x-(p.x+1.5*(sign.x-p.x)/d))<1e-10);assert.ok(Math.abs(market.door.z-(p.z+1.5*(sign.z-p.z)/d))<1e-10);
  const f=9.7+6*.38+2,theta=.0023;
  assert.ok(Math.abs(lobby.door.x-(LM_CENTROID.opera[0]+.1+Math.sin(theta)*f))<1e-10);assert.ok(Math.abs(lobby.door.z-(LM_CENTROID.opera[1]+15.5+Math.cos(theta)*f))<1e-10);
  assert.strictEqual(lobby.door,stage.door);assert.equal(stage.cell,'nhahat_khan_phong');
  for(const [place,key]of [[market,'market'],[lobby,'opera']]){const {x,z}=place.door,q=nearest(LM_POLY[key],x,z),distance=Math.hypot(x-q.x,z-q.z);assert.equal(inside(LM_POLY[key],x,z),false);assert.ok(distance>=1&&distance<=8,`${key}: edge ${distance}`);assert.ok(inPlayDisc(x,z));assert.ok(landOk(x,z),key);}
});
test('150 D3 stalls, service lanes and customer points reachable from every cell entrance',()=>{
  const slots=stallSlots();assert.equal(slots.length,150);assert.equal(new Set(slots.map(s=>s.slotId)).size,150);assert.equal(slots[0].slotId,'cs-1A-01');assert.equal(slots.at(-1).slotId,'cs-2C-25');
  for(const cell of new Set(slots.map(s=>s.cell))){const c=cellById(cell),group=slots.filter(s=>s.cell===cell),entry=c.pointsOut.find(p=>p.act==='leave'||p.id==='toLeft')??{x:.8,z:16.5};assert.equal(group.length,25);assert.equal(walkGrid(cell).step,.25);
    for(const s of group)for(const p of [s.owner,s.customer]){assert.ok(p.x>0&&p.x<c.W&&p.z>0&&p.z<c.D);assert.ok(reachable(cell,entry,p),`${s.slotId} ${JSON.stringify(p)}`);for(const other of group.filter(o=>o!==s)){const r=other.rect;assert.ok(!(p.x>r.x&&p.x<r.x+r.w&&p.z>r.z&&p.z<r.z+r.d));}}
  }
  assert.equal(reachable('nhahat_khan_phong',{x:.8,z:24},{x:11,z:4}),true);
  assert.equal(canWalk('nhahat_khan_phong',5,1.8),false);assert.equal(canWalk('nhahat_khan_phong',16,1.7),false);
  assert.equal(canStep('nhahat_khan_phong',{x:11,z:7.6},{x:11,z:7.4}),false);
  assert.equal(reachable('chosat_1A',{x:-1,z:0},{x:1,z:1}),false);
});
test('G8 lot mapping is bijective, naturally sorted, bounded, and excludes non-market namespaces',()=>{
  for(const n of [150,120,153]){const table=fixture(n);table.lots.push({id:'lot.hq.stall',kind:'stall',zone:'cho_sat'},{id:'lot.ring_a.stall',kind:'stall',zone:'cho_sat'},{id:'lot.k1.other',kind:'stall',zone:'k1'},{id:'lot.k3.front',kind:'front',zone:'cho_sat'},{id:'lot.k3.cart',kind:'cart',zone:'cho_sat'});
    const m=stallLotMap(table);assert.equal(m.byLot.size,Math.min(150,n));assert.equal([...m.bySlot.values()].filter(v=>v===null).length,Math.max(0,150-n));assert.equal(m.unmapped.length,Math.max(0,n-150));assert.equal(m.bySlot.get('cs-1A-01'),'lot.k3.chosat_001');for(const [s,l]of m.bySlot)if(l)assert.equal(m.byLot.get(l),s);assert.throws(()=>m.byLot.set('x','y'),/readonly/);
  }
  const m=stallLotMap(shops),candidates=shops.lots.filter(l=>l.kind==='stall'&&!/^lot\.(hq|ring_[ab])\./.test(l.id)&&l.zone==='cho_sat');assert.equal(m.byLot.size,Math.min(150,candidates.length));assert.equal(m.unmapped.length,Math.max(0,candidates.length-150));assert.equal([...m.bySlot.values()].filter(l=>l===null).length,Math.max(0,150-candidates.length));
  for(const l of candidates)assert.ok(m.byLot.has(l.id)||m.unmapped.includes(l.id));
  assert.throws(()=>stallLotMap({lots:[{kind:'stall',zone:'cho_sat',id:'bad'}]}),/invalid/);
});
test('FNV-1a NPC fill and all held/unheld, hours/open/temp_closed combinations',()=>{
  const ids=stallSlots().slice(0,10).map(s=>s.slotId);assert.deepEqual(ids.map(npcFill),[true,true,true,false,false,true,false,true,false,true]);
  const count=stallSlots().filter(s=>npcFill(s.slotId)).length;assert.equal(count,89);assert.ok(count/150>=.54&&count/150<=.66);
  for(const s of stallSlots().slice(0,10))for(const holder of [null,'me','other'])for(const open of [true,false])for(const tempClosed of [true,false])for(const h of [3,5,8,21,23])for(const enabled of [true,false]){
    const result=stallVisualState({slotId:s.slotId,lot:{holder,open,tempClosed},gameHour:h,npcFill:enabled});
    const expected=holder?tempClosed?'temp_closed':open&&h>=4&&h<22?'open':'closed':enabled&&npcFill(s.slotId)?h>=4&&h<22?'npc':'closed':'vacant';assert.equal(result,expected);if(holder)assert.notEqual(result,'npc');
  }
  assert.deepEqual([3,5,8,21,23].map(h=>marketHoursState(h).state),['closed','early','open','open','closed']);assert.equal(marketHoursState(23).tubeFraction,1/3);assert.throws(()=>marketHoursState(24),/invalid/);
});
test('job stations and 216 seats use D3 points; seating requires an unblocked aisle end',()=>{
  assert.deepEqual(['ban_hang_cho','nghe_si','chup_anh','other'].map(id=>stationPoints(id,{shopsTable:shops}).length),[150,5,1,0]);
  assert.deepEqual(stationPoints('nghe_si').map(s=>s.markId),['mark1','mark2','mark3','mark4','mark5']);assert.ok(stationPoints('nghe_si').every(s=>s.y===1.1));
  const seats=hallSeats();assert.equal(seats.length,216);assert.equal(new Set(seats.map(s=>s.id)).size,216);
  assert.equal(benchSeats('chosat_1C').length,16);assert.equal(benchSeats('nhahat_sanh').length,8);
  assert.equal(nearestFreeSeat(seats,new Set(),4.15,11)?.id,'LA1');assert.equal(nearestFreeSeat(seats,new Set(['LA1']),4.15,11),null);
  assert.equal(nearestFreeSeat(seats.filter(s=>s.blk==='L'),new Set(['LA9']),10.45,11),null);assert.equal(nearestFreeSeat(seats,new Set(),11,9.2),null);
  assert.notEqual(nearestFreeSeat(seats,new Set(['LA5']),4.15,11)?.id,'LA5');
});
test('G0 schedules across 30 days/two seeds: shows, breaks, preshows, touching occurrences and midnight',()=>{
  let shows=0,preshows=0,intervals=0;
  for(const seed of [DEFAULT_EVENT_SEED,'g23-second-seed'])for(let day=0;day<30;day++){
    const occurrences=[day-1,day,day+1].flatMap(d=>zoneEventsForDay(events,'K1',d,seed)).filter(e=>e.type==='dem_nhac');
    for(let minute=0;minute<1440;minute+=5){const h=(minute+.2)/60,absolute=day*24+h,on=occurrences.find(e=>absolute>=e.gameDay*24+e.startHour&&absolute<e.gameDay*24+e.endHour),pre=occurrences.find(e=>absolute>=e.gameDay*24+e.startHour-1/6&&absolute<e.gameDay*24+e.startHour);
      const state=showStateAt(events,stamp(day,h),seed);let expected='idle';if(on){const mid=on.gameDay*24+(on.startHour+on.endHour)/2;expected=on.endHour-on.startHour>=2&&absolute>=mid&&absolute<mid+1/6?'interval':'show';}else if(pre)expected='preshow';
      assert.equal(state.state,expected,`${seed} ${day} ${h}`);assert.equal(state.eventId,on?.id??pre?.id??null);assert.deepEqual(state,showStateAt(events,stamp(day,h),seed));if(expected==='show')shows++;if(expected==='interval')intervals++;if(expected==='preshow')preshows++;
    }
  }
  assert.ok(shows&&intervals&&preshows);const onlyOther={...events,rows:events.rows.filter(e=>e.id!=='dem_nhac')};assert.equal(showStateAt(onlyOther,stamp(1,18),'x').state,'idle');assert.throws(()=>showStateAt(events,stamp(1,18)+.5,'x'),/invalid/);
  // Boundary instants use ceil: the injected clock accepts only integer ms,
  // while an exact game-hour boundary can fall between two real milliseconds.
  const at=(day,hour)=>Math.ceil(V2_CLOCK_EPOCH_MS+(day+hour/24)*GAME_DAY_S*1000);
  const boundaryTable={...events,rows:events.rows.filter(e=>e.id==='dem_nhac')},seed='g23-boundary-6';
  const touching=zoneEventsForDay(boundaryTable,'K1',1,seed);
  assert.deepEqual(touching.map(e=>[e.startHour,e.endHour]),[[10,12],[12,14]]);
  assert.equal(showStateAt(boundaryTable,at(1,12)-1,seed).eventId,touching[0].id);
  assert.equal(showStateAt(boundaryTable,at(1,12)-1,seed).state,'show');
  assert.equal(showStateAt(boundaryTable,at(1,12),seed).eventId,touching[1].id);
  assert.equal(showStateAt(boundaryTable,at(1,12),seed).state,'show');
  assert.equal(showStateAt(boundaryTable,at(1,11),seed).state,'interval');
  assert.equal(showStateAt(boundaryTable,at(1,11+1/6),seed).state,'show');
  const midnight=zoneEventsForDay(events,'K1',23,DEFAULT_EVENT_SEED).find(e=>e.type==='dem_nhac'&&e.startHour===0);
  assert.ok(midnight);assert.equal(showStateAt(events,at(23,-1/6),DEFAULT_EVENT_SEED).state,'preshow');
  assert.equal(showStateAt(events,at(23,0)-1,DEFAULT_EVENT_SEED).eventId,midnight.id);
  assert.equal(showStateAt(events,at(23,0),DEFAULT_EVENT_SEED).state,'show');
  const ending=zoneEventsForDay(events,'K1',43,DEFAULT_EVENT_SEED).find(e=>e.type==='dem_nhac'&&e.endHour===24);
  assert.ok(ending);assert.equal(showStateAt(events,at(44,0)-1,DEFAULT_EVENT_SEED).eventId,ending.id);
  assert.notEqual(showStateAt(events,at(44,0),DEFAULT_EVENT_SEED).eventId,ending.id);
});
test('G23 special rows add only their module, zone and D3 cell, retaining owner and authored metadata',()=>{
  const expected=[['cho_sat_hall','chosat','K3','chosat_1A',{vi:'Chợ Sắt',en:'Chợ Sắt'}],['nha_hat_lobby','nhahat','K1','nhahat_sanh',{vi:'Sảnh Nhà hát',en:'Theatre lobby'}],['nha_hat_stage','nhahat','K1','nhahat_khan_phong',{vi:'Sân khấu Nhà hát',en:'Theatre stage'}]];
  assert.equal(places.special.length,expected.length);
  for(const [id,module,zone,cell,name]of expected){const row=places.special.find(r=>r.id===id);assert.equal(row.module,module);assert.equal(row.zone,zone);assert.equal(row.cell,cell);assert.equal(row.pos,null);assert.equal(row.owner,'G23');assert.deepEqual(row.name,name);}
  assert.equal(places.special[0].stallTarget,150);assert.equal(places.special[0].approximate,true);assert.deepEqual(places.interiors,[]);assert.deepEqual(places.cartHotspots,[]);
});
