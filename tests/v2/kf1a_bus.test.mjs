import test from 'node:test';
import assert from 'node:assert/strict';
import {BUS_EVENTS,validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {toV2Push,V2_PUSH_CODES} from '../../js/shared/v2/push_wire.js';
import {PUSH_KINDS} from '../../server/src/game/v2/push.js';

// Literal dispatch rows; do not derive compatibility expectations from candidate data.
const BASE_ROWS={
  "v2.legacy.life.drink":{"fields":{"accountId":"account","pointId":"id","itemId":"id","amount":"amount","requestId":"id"},"sample":{"accountId":"account-a","pointId":"receipt-1","itemId":"receipt-1","amount":1000,"requestId":"receipt-1"},"push":null,"source":"server/src/game/life.js: command drink"},
  "v2.legacy.life2.checkin":{"fields":{"accountId":"account","pointId":"id","requestId":"id"},"sample":{"accountId":"account-a","pointId":"receipt-1","requestId":"receipt-1"},"push":null,"source":"server/src/game/life2.js: command stamp"},
  "v2.legacy.quan.sale":{"fields":{"accountId":"account","buyerId":"account","dishId":"id","quantity":"integer","amount":"amount","requestId":"id"},"sample":{"accountId":"account-a","buyerId":"account-a","dishId":"receipt-1","quantity":1,"amount":1000,"requestId":"receipt-1"},"push":null,"source":"server/src/game/quan.js: command buy"},
  "v2.legacy.interiors.enter":{"fields":{"accountId":"account","locationId":"id"},"sample":{"accountId":"account-a","locationId":"receipt-1"},"push":null,"source":"server/src/game/interiors.js: join"},
  "v2.legacy.jobs3.shift_paid":{"fields":{"accountId":"account","offerId":"id","jobId":"id","amount":"amount","xp":"integer"},"sample":{"accountId":"account-a","offerId":"receipt-1","jobId":"receipt-1","amount":1000,"xp":1},"push":null,"source":"server/src/game/jobs3.js: finish"},
  "v2.legacy.economy.purchase":{"fields":{"accountId":"account","itemId":"id","amount":"amount","requestId":"id"},"sample":{"accountId":"account-a","itemId":"receipt-1","amount":1000,"requestId":"receipt-1"},"push":null,"source":"server/src/game/economy.js: transact buy"},
  "v2.shift.done":{"fields":{"accountId":"account","shiftId":"id","jobId":"job","quality":"quality","valid":"boolean","amount":"amount"},"sample":{"accountId":"account-a","shiftId":"receipt-1","jobId":"giao_hang","quality":1,"valid":true,"amount":1000},"push":"account","source":null},
  "v2.shop.sale":{"fields":{"accountId":"account","shopId":"id","receiptId":"id","quality":"quality","amount":"amount"},"sample":{"accountId":"account-a","shopId":"receipt-1","receiptId":"receipt-1","quality":1,"amount":1000},"push":"account","source":null},
  "v2.till.filled":{"fields":{"accountId":"account","shopId":"id","amount":"amount"},"sample":{"accountId":"account-a","shopId":"receipt-1","amount":1000},"push":"account","source":null},
  "v2.lot.changed":{"fields":{"area":"zone","lotId":"lot","occupied":"boolean"},"sample":{"area":"K1","lotId":"lot.k1.a","occupied":true},"push":"area","source":null},
  "v2.queue.offer":{"fields":{"accountId":"account","lotId":"lot","expiresAt":"integer"},"sample":{"accountId":"account-a","lotId":"lot.k1.a","expiresAt":1},"push":"account","source":null},
  "v2.so.seen":{"fields":{"accountId":"account","entryId":"so"},"sample":{"accountId":"account-a","entryId":"so.landmarks.passport_opera"},"push":"account","source":null},
  "v2.so.confirmed":{"fields":{"accountId":"account","entryId":"so"},"sample":{"accountId":"account-a","entryId":"so.landmarks.passport_opera"},"push":"account","source":null},
  "v2.relationship.gain":{"fields":{"accountId":"account","npcId":"npc","gained":"integer","points":"integer","level":"level"},"sample":{"accountId":"account-a","npcId":"npc.n01_linh","gained":1,"points":1,"level":"quen"},"push":"account","source":null},
  "v2.street.start":{"fields":{"area":"zone","eventId":"id","typeId":"id","gameDay":"game_day","startHour":"integer","endHour":"integer"},"sample":{"area":"K1","eventId":"receipt-1","typeId":"receipt-1","gameDay":0,"startHour":1,"endHour":2},"push":"area","source":null},
  "v2.street.end":{"fields":{"area":"zone","eventId":"id"},"sample":{"area":"K1","eventId":"receipt-1"},"push":"area","source":null},
  "v2.rep.updated":{"fields":{"accountId":"account","board":"board","revision":"integer"},"sample":{"accountId":"account-a","board":"job_skill","revision":1},"push":"account","source":null},
  "v2.cup.updated":{"fields":{"accountId":"account","kind":"cup","weekKey":"day","revision":"integer"},"sample":{"accountId":"account-a","kind":"job","weekKey":"2026-11-05","revision":1},"push":"account","source":null},
  "v2.needs.buff":{"fields":{"accountId":"account","buff":"buff","expiresAt":"integer"},"sample":{"accountId":"account-a","buff":"sang_khoai","expiresAt":1},"push":"account","source":null},
  "v2.service.done":{"fields":{"accountId":"account","receiptId":"id","counted":"boolean"},"sample":{"accountId":"account-a","receiptId":"receipt-1","counted":true},"push":"account","source":null},
  "v2.fleet.changed":{"fields":{"accountId":"account","vehicleId":"id","revision":"integer"},"sample":{"accountId":"account-a","vehicleId":"receipt-1","revision":1},"push":"account","source":null},
  "v2.home.changed":{"fields":{"accountId":"account","homeId":"id","revision":"integer"},"sample":{"accountId":"account-a","homeId":"receipt-1","revision":1},"push":"account","source":null},
  "v2.story.progress":{"fields":{"accountId":"account","chapterId":"id","stepId":"id"},"sample":{"accountId":"account-a","chapterId":"receipt-1","stepId":"receipt-1"},"push":"account","source":null},
};
const OLD_KINDS=["v2.legacy.life.drink","v2.legacy.life2.checkin","v2.legacy.quan.sale","v2.legacy.interiors.enter","v2.legacy.jobs3.shift_paid","v2.legacy.economy.purchase","v2.shift.done","v2.shop.sale","v2.till.filled","v2.lot.changed","v2.queue.offer","v2.so.seen","v2.so.confirmed","v2.relationship.gain","v2.street.start","v2.street.end","v2.rep.updated","v2.cup.updated","v2.needs.buff","v2.service.done","v2.fleet.changed","v2.home.changed","v2.story.progress"];
const OLD_PUSH=["v2.shift.done","v2.shop.sale","v2.till.filled","v2.lot.changed","v2.queue.offer","v2.so.seen","v2.so.confirmed","v2.relationship.gain","v2.street.start","v2.street.end","v2.rep.updated","v2.cup.updated","v2.needs.buff","v2.service.done","v2.fleet.changed","v2.home.changed","v2.story.progress"];
const OLD_CODES={"v2.shift.done":64,"v2.shop.sale":65,"v2.till.filled":66,"v2.lot.changed":67,"v2.queue.offer":68,"v2.so.seen":69,"v2.so.confirmed":70,"v2.relationship.gain":71,"v2.street.start":72,"v2.street.end":73,"v2.rep.updated":74,"v2.cup.updated":75,"v2.needs.buff":76,"v2.service.done":77,"v2.fleet.changed":78,"v2.home.changed":79,"v2.story.progress":80};

const kinds=['v2.kite.feat','v2.rare.found'];
const invalid={ok:false,code:'invalid_bus_payload'};
function rejects(kind,payload){
  let verdict;assert.doesNotThrow(()=>{verdict=validateBusEvent(kind,payload);});
  assert.deepEqual(verdict,invalid,kind+' '+String(payload));
}

test('KF1a preserves the literal 23-row prefix, fields, samples, push codes and push kind order',()=>{
  assert.deepEqual(Object.keys(BUS_EVENTS),[...OLD_KINDS,...kinds,'v2.rep.changed']);
  for(const kind of OLD_KINDS){
    assert.deepEqual(BUS_EVENTS[kind],BASE_ROWS[kind],kind);
    assert.deepEqual(Object.keys(BUS_EVENTS[kind]),Object.keys(BASE_ROWS[kind]),kind);
    assert.deepEqual(Object.keys(BUS_EVENTS[kind].fields),Object.keys(BASE_ROWS[kind].fields),kind);
    assert.deepEqual(Object.keys(BUS_EVENTS[kind].sample),Object.keys(BASE_ROWS[kind].sample),kind);
  }
  assert.deepEqual(PUSH_KINDS,[...OLD_PUSH,'v2.rep.changed']);
  assert.deepEqual(V2_PUSH_CODES,{...OLD_CODES,'v2.rep.changed':81});
});

test('KF1a real bus samples pass and the two informational schemas never produce wire pushes',async()=>{
  for(const [kind,row] of Object.entries(BUS_EVENTS))assert.equal(validateBusEvent(kind,row.sample),true,kind);
  assert.deepEqual(BUS_EVENTS[kinds[0]],{
    fields:{accountId:'account',entryId:'so',flightId:'id'},
    sample:{accountId:'account-a',entryId:'so.dieu.dt01',flightId:'receipt-1'},
    push:null,source:'KF1b: server/src/game/kite_feats.js after commit',
  });
  assert.deepEqual(BUS_EVENTS[kinds[1]],{
    fields:{accountId:'account',entryId:'so',sourceId:'id',receiptId:'id'},
    sample:{accountId:'account-a',entryId:'so.rare.r01_thu_cu_that_lac',sourceId:'receipt-1',receiptId:'receipt-1'},
    push:null,source:'KF1c: server/src/game/rare_items.js after commit',
  });
  const {KITE_FEAT_IDS,RARE_ITEM_IDS}=await import('../../js/shared/v2/collectibles/ids.js');
  for(const [i,ids] of [KITE_FEAT_IDS,RARE_ITEM_IDS].entries())for(const entryId of ids){
    const payload={...BUS_EVENTS[kinds[i]].sample,entryId};
    assert.equal(validateBusEvent(kinds[i],payload),true,entryId);
    assert.equal(toV2Push(kinds[i],payload),null,entryId);
  }
});

test('KF1a facts reject missing or extra fields, text, floats and malformed payloads without throwing',()=>{
  for(const kind of kinds){
    const sample=BUS_EVENTS[kind]?.sample;assert.ok(sample,kind);
    for(const key of Object.keys(sample)){
      const missing={...sample};delete missing[key];rejects(kind,missing);
      rejects(kind,{...sample,[key]:1.25});
      rejects(kind,{...sample,[key]:null});
      rejects(kind,{...sample,[key]:'readable client text'});
    }
    for(const key of ['extra','name','displayName','chat','content','serverConfirmed','atMs'])rejects(kind,{...sample,[key]:'untrusted'});
    for(const payload of [null,undefined,[],[sample],42,'text',new Date(),Object.create(sample),Object.assign(Object.create({extra:true}),sample)])rejects(kind,payload);
    const inherited=Object.create({accountId:sample.accountId});
    for(const [key,value] of Object.entries(sample))if(key!=='accountId')inherited[key]=value;
    rejects(kind,inherited);
    const symbol={...sample,[Symbol('extra')]:true};rejects(kind,symbol);
    rejects(kind,Object.defineProperty({...sample},'extra',{value:true}));
    rejects(kind,Object.defineProperty({...sample},'entryId',{get(){throw Error('malformed getter');}}));
    const revoked=Proxy.revocable({},{});revoked.revoke();
    // Avoid coercing the revoked proxy in assertion labels.
    assert.deepEqual(validateBusEvent(kind,revoked.proxy),invalid);
  }
});

test('KF1a membership rejects models, flowers, missions, aliases and wrong-page or truncated IDs',async()=>{
  const {KITE_MODEL_IDS}=await import('../../js/shared/v2/collectibles/ids.js');
  const invalidIds=[...KITE_MODEL_IDS,'dt1','r18','so.dieu.dt1','so.rare.r18','so.rare.flower_0','so.photos.m_opera','so.landmarks.passport_opera','so.am_thuc.mon01','so.ca.ca01','so.stories.cc01'];
  for(const kind of kinds){
    const sample=BUS_EVENTS[kind].sample;
    for(const entryId of invalidIds)rejects(kind,{...sample,entryId});
  }
  rejects(kinds[0],{...BUS_EVENTS[kinds[0]].sample,entryId:'so.rare.r18_khung_dieu_tre'});
  rejects(kinds[1],{...BUS_EVENTS[kinds[1]].sample,entryId:'so.dieu.dt01'});
  assert.equal(validateBusEvent('v2.so.confirmed',Object.assign(Object.create({extra:true}),BASE_ROWS['v2.so.confirmed'].sample)),true);
});
