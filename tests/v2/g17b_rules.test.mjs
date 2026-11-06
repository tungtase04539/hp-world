import test from 'node:test';
import assert from 'node:assert/strict';
import * as cups from '../../js/shared/v2/cups/rules.js';
import {WEEKLY_CUPS, BOARDS, cupForDay, weekKey} from '../../js/shared/v2/rep.js';
import {vnWeekday} from '../../js/shared/v2/clock.js';
import {CLUB_EPOCH, WEEK, weekAt} from '../../js/shared/club.js';

const monday = Date.parse('2026-11-01T17:00:00Z');
const options = {fromMs: monday, toMs: monday + WEEK, sinceMs: monday};
const shift = (id, offset, extra = {}) => ({id, accountId:'a', jobId:'giao_hang', status:'done', valid:true, flags:[], quality:1,
  acceptedAtMs:monday + offset, finishedAtMs:monday + offset + 1000, ...extra});
const safeKeys = o => { if (o && typeof o === 'object') for (const [k,v] of Object.entries(o)) { assert.doesNotMatch(k,/money|wallet|price|balance|vnd/i); safeKeys(v); } };

test('VN Monday windows use G0 day selection on all seven days and at each boundary', () => {
  for (let day = 0; day < 7; day++) {
    const at = monday + day * WEEK / 7, w = cups.cupWeek(WEEKLY_CUPS, at);
    assert.equal(w.weekKey, weekKey(at)); assert.equal(w.weekStartMs,monday);
    assert.deepEqual(w.days.map(d => d.vnWeekday),[1,2,3,4,5,6,0]);
    assert.equal(w.current.kind,cupForDay(WEEKLY_CUPS,vnWeekday(at)).kind);
    assert.equal(w.current.kind,cupForDay(WEEKLY_CUPS,vnWeekday(at + WEEK/7 - 1)).kind);
    assert.equal(w.windows[w.current.kind].startMs,w.current.windowStartMs);
    assert.equal(w.windows[w.current.kind].endMs,w.current.windowEndMs);
    assert.ok(Object.isFrozen(w.days[0]));
  }
  assert.equal(cups.cupWeek(WEEKLY_CUPS,monday + WEEK-1).current.kind,'delivery_relay');
  assert.equal(cups.cupWeek(WEEKLY_CUPS,monday + WEEK).current.kind,'job');
  assert.equal(cups.cupWeek(WEEKLY_CUPS,Date.parse('2026-11-08T16:59:59.999Z')).weekKey,'2026-11-02');
  assert.equal(cups.cupWeek(WEEKLY_CUPS,Date.parse('2026-11-08T17:00:00Z')).weekKey,'2026-11-09');
});

test('rotation is deterministic, follows existing weekAt and cycles configured members', () => {
  const rotation = WEEKLY_CUPS.rows.find(r=>r.kind==='job').rotation;
  for (let i = -2; i < 12; i++) {
    const at = CLUB_EPOCH + i * WEEK, expected = rotation[(weekAt(at)%rotation.length + rotation.length)%rotation.length];
    assert.equal(cups.jobRotation(WEEKLY_CUPS,at),expected);
    assert.equal(cups.jobRotation(WEEKLY_CUPS,at + rotation.length*WEEK),expected);
    assert.equal(cups.cupWeek(WEEKLY_CUPS,at).current.jobId,expected);
  }
});

test('job uses only authoritative finished, valid, unflagged and registered shifts; tie earliest finish', () => {
  const shifts = [shift('low',0,{quality:.9}),shift('best-late',5000,{quality:1.2}),shift('best-first',2000,{quality:1.2}),
    shift('flag',0,{quality:1.25,flags:['fast']}),shift('invalid',0,{quality:1.25,valid:false}),shift('early',-2000,{quality:1.25}),
    shift('wrong',0,{quality:1.25,jobId:'banh_da_cua'}),shift('accepted',0,{status:'accepted',quality:1.25}),shift('end',WEEK-1000,{quality:1.25})];
  assert.deepEqual(cups.jobScore(shifts,{...options,jobId:'giao_hang'}),{score:1.2,atMs:monday+3000,shiftId:'best-first'});
  assert.equal(cups.jobScore([], {...options,jobId:'giao_hang'}),null);
});

test('fish integer grams, time reached, duplicate catches, half-open window and top count', () => {
  const catches = [{id:'a',massG:400,atMs:monday+1000},{id:'b',massG:900,atMs:monday+2000},{id:'c',massG:700,atMs:monday+3000},
    {id:'d',massG:300,atMs:monday+4000},{id:'b',massG:900,atMs:monday+2000},{massG:10000,atMs:monday+WEEK},
    {massG:999.5,atMs:monday+10},{massG:10000,atMs:monday-1},{massG:10000,atMs:monday+10,flags:['bad']}];
  assert.deepEqual(cups.fishScore(catches,{...options,count:3}),{score:2000,atMs:monday+3000});
  assert.deepEqual(cups.fishScore(catches,{...options,count:2}),{score:1600,atMs:monday+3000});
  assert.equal(cups.fishScore([], {...options,count:3}),null);
});

test('relay requires ordered hand-over and all legs; invalid legs consume real clock time', () => {
  const shifts = [shift('a1',0),shift('overlap',500,{accountId:'b'}),shift('invalid',1000,{accountId:'b',valid:false}),
    shift('flagged',2000,{accountId:'b',flags:['abnormal']}),shift('b1',3000,{accountId:'b'}),shift('a2',4000),shift('b2',5000,{accountId:'b',quality:1.2})];
  const result = cups.relayChain(shifts,{...options,members:['a','b'],legs:4});
  assert.equal(result.complete,true);assert.equal(result.totalS,6);assert.equal(result.meanQuality,1.05);assert.equal(result.score,6/1.05);
  assert.equal(cups.relayChain(shifts.slice(0,-1),{...options,members:['a','b'],legs:4}).score,null);
  assert.equal(cups.relayChain([shift('a',0),shift('b',500,{accountId:'b'})],{...options,members:['a','b'],legs:2}).complete,false);
  assert.equal(cups.relayChain(shifts,{...options,members:['a','b'],legs:3}).totalS,5);
});

test('knockout rounds won include byes, dense tied places and unfinished matches', () => {
  const ms = [{a:'a',b:null,winner:'a',state:'bye'},{a:'b',b:'c',winner:'b',state:'completed'},
    {a:'d',b:'e',winner:'d',state:'completed'},{a:'f',b:'g',winner:'f',state:'completed'},
    {a:'a',b:'b',winner:'a',state:'completed'},{a:'d',b:'f',winner:'d',state:'completed'},
    {a:'a',b:'d',winner:null,state:'scheduled'}];
  assert.deepEqual(cups.knockoutPlaces(ms).filter(e=>e.place===1).map(e=>e.id),['a','d']);
  ms.at(-1).winner='a';ms.at(-1).state='completed';
  const places = cups.knockoutPlaces(ms);
  assert.equal(places.find(e=>e.id==='a').place,1);assert.equal(places.find(e=>e.id==='d').place,2);
  assert.deepEqual(places.filter(e=>e.place===3).map(e=>e.id),['b','f']);
});

test('individual standings freeze divisions; only chess shares places; club value is best entrant', () => {
  const es = [{id:'b',accountId:'b',clubId:'c1',division:'rookie',score:1.2,atMs:monday+1},
    {id:'a',accountId:'a',clubId:'c2',division:'rookie',score:1.2,atMs:monday+1},
    {id:'c',accountId:'c',clubId:'c1',division:'expert',score:1.25,atMs:monday+2}];
  assert.equal(cups.standings(es,'job').find(e=>e.id==='a').place,1);
  assert.equal(cups.standings(es,'job').find(e=>e.id==='b').place,2);
  assert.equal(cups.standings(es,'chess').find(e=>e.id==='b').place,1);
  assert.deepEqual(cups.clubStanding(es,'job'),[{clubId:'c1',rank:1,value:1.25},{clubId:'c2',rank:2,value:1.2}]);
  assert.equal(cups.clubStanding(es,'delivery_relay')[0].value,1.2);
});

test('numbers flow from data: rewards, fishCount, relay legs and formWeeks', () => {
  const table=structuredClone(WEEKLY_CUPS);for(const r of Object.values(table.rewards))r.reputationPoints*=2;
  table.rows.find(r=>r.kind==='fishing').fishCount=2;table.rows.find(r=>r.kind==='delivery_relay').legs=3;
  const placed=[{accountId:'a',clubId:'c',division:'skilled',place:1}];
  assert.equal(cups.awardsFor(table,'job',placed)[0].points,cups.awardsFor(WEEKLY_CUPS,'job',placed)[0].points*2);
  const fish=[1,2,3].map((n)=>({massG:n*100,atMs:monday+n}));
  assert.equal(cups.fishScore(fish,{...options,count:table.rows.find(r=>r.kind==='fishing').fishCount}).score,500);
  const shifts=[shift('1',0),shift('2',1000,{accountId:'b'}),shift('3',2000)];
  assert.equal(cups.relayChain(shifts,{...options,members:['a','b'],legs:table.rows.find(r=>r.kind==='delivery_relay').legs}).complete,true);
  const board=structuredClone(BOARDS.find(b=>b.id==='strongest_club'));
  const before=cups.formStartMs(monday,board.formWeeks);board.formWeeks=2;
  assert.equal(cups.formStartMs(monday,board.formWeeks)-before,2*WEEK);
  safeKeys(cups.awardsFor(table,'job',placed));safeKeys(cups.cupWeek(table,monday));
});

test('malformed numerical/structured input produces typed frozen errors, no NaN, no mutation', () => {
  for (const output of [cups.cupWeek(WEEKLY_CUPS,NaN),cups.jobRotation({},monday),cups.jobScore(null,options),cups.fishScore([],{...options,count:NaN}),
    cups.relayChain([],{...options,members:[],legs:4}),cups.knockoutPlaces(null),cups.standings(null,'job'),cups.awardsFor({},'job',[]),cups.formStartMs(monday,NaN)]) {
    assert.equal(output.ok,false);assert.equal(typeof output.code,'string');assert.ok(Object.isFrozen(output));
  }
  for (const exported of Object.values(cups)) assert.ok(Object.isFrozen(exported));
  const before=JSON.stringify(WEEKLY_CUPS);cups.cupWeek(WEEKLY_CUPS,monday);assert.equal(JSON.stringify(WEEKLY_CUPS),before);
});

test('club flag hook reads the same saved G0b decision for six search strings',async()=>{
  const {readFileSync}=await import('node:fs'),{createV2Registry,isV2Enabled}=await import('../../js/v2/registry.js');
  const source=readFileSync(new URL('../../js/club_app.js',import.meta.url),'utf8');
  const expression=/const cupsEnabled=([^;]+);/.exec(source)?.[1];assert.ok(expression);
  const enabled=Function('ctx','return '+expression);
  for(const search of ['', '?v2=1','?v2=0','?v2=true','?a=1&v2=1','?v2=0&v2=1']){
    const registry=createV2Registry();registry.init({v2:{search}});
    const accessor={getV2Enabled:()=>registry.enabled()};
    assert.equal(enabled({game:{v2:accessor}}),isV2Enabled({search}));
    assert.equal(enabled({v2:accessor}),isV2Enabled({search}));
  }
  const registry=createV2Registry();registry.init({v2:{search:'',buildFlag:true}});
  assert.equal(enabled({game:{v2:{getV2Enabled:()=>registry.enabled()}}}),true);
  assert.equal(enabled({}),false);
});
