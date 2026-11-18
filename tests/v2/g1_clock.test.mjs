import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
if (globalThis.location) globalThis.location.search = '?v2=0';
else globalThis.location = { search: '?v2=0' };
const { PHO_MODE, gameClockRequested, loadGameClock, loadedGameClock, phoClockCopy, vnHour, loadTimeMode } = await import('../../js/game_time.js');
import * as m from '../../js/shared/v2/clock.js';
import { isV2Enabled } from '../../js/v2/registry.js';
const { createWeatherSchedule, weatherScheduleOptions, HOLDS, seasonAt } = await import('../../js/weather.js');
import { createSoloLife } from '../../js/life_solo.js';
import { LIFE_POINTS, DRINKS, LAP_POINTS, morning } from '../../js/shared/life.js';
import { CHECKINS } from '../../js/shared/life2.js';
import { BENCHES } from '../../js/shared/benches.js';
import { sunDirection } from '../../js/skymodel.js';
const { register: registerWorldClock } = await import('../../server/src/game/worldclock.js');
import { signLikeLiterals, signCallLiterals } from '../../tools/build_pages.mjs';

const read = file => fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const at = (h, minute = 0) => m.V2_CLOCK_EPOCH_MS + (h + minute / 60) / 24 * m.GAME_DAY_S * 1000;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
// The production controller runs against Three's CPU scene graph, without a renderer or workers.
const { MeshoptDecoder } = await import('../../lib/jsm/libs/meshopt_decoder.module.js');
MeshoptDecoder.useWorkers = undefined;
const { createDayNight } = await import('../../js/daynight.js');
const THREE = await import('../../lib/three.module.js');
function controller() {
  const scene = new THREE.Scene(), d = createDayNight(scene, {});
  return { d, tick: dt => d.update(dt, new THREE.Vector3(), new THREE.PerspectiveCamera()),
    dispose() { scene.traverse(o => { o.geometry?.dispose(); for (const mat of [o.material].flat()) mat?.dispose(); }); } };
}

test('G1 flag matches the G0b boot query and imports only when requested', async () => {
  for (const s of ['', '?v2=1', 'v2=1', '?v2=0', '?v2=true', '?a=1&v2=1', '?v2=1&v2=0', '?V2=1']) {
    assert.equal(gameClockRequested(s), isV2Enabled({ search: s }), s);
  }
  assert.equal(PHO_MODE, 'pho');
  assert.equal(loadedGameClock(), null);
  const a = loadGameClock('?v2=0'), b = loadGameClock('?v2=0');
  assert.notEqual(a, b, 'disabled calls do not memoise a promise');
  assert.equal(await a, null); assert.equal(loadedGameClock(), null);
  const f = controller();
  try {
    assert.equal(f.d.mode, 'vietnam'); assert.equal(f.d.gameClock, null);
    for (const clock of [null, {}, { ...m, GAME_DAY_S: NaN }, { ...m, GAME_DAY_S: 0 }, { ...m, gameTime: 1 }]) assert.equal(f.d.useGameClock(clock), false);
    const initial = f.d.hours;
    f.d.setWallClock(() => NaN); f.d.syncTo(.5);
    assert.equal(f.d.useGameClock(m), true);
    assert.equal(f.d.mode, 'pho'); assert.equal(f.d.synced, false);
    assert.equal(f.d.hours, initial, 'invalid first server sample must not flash midnight');
    f.tick(1); assert.equal(f.d.hours, initial, 'invalid frame sample must be skipped');
    assert.ok(Math.abs(f.d.clockNow() - Date.now()) < 50);
    f.d.setWallClock(() => at(14)); f.tick(0); close(f.d.hours, m.gameHourFloat(at(14)));
    assert.equal(f.d.useGameClock({ ...m }), true); assert.equal(f.d.gameClock, m, 'second call is inert');
    f.d.setMode('fast'); f.d.setMode('vietnam'); assert.equal(f.d.mode, 'pho');
    close(f.d.activityHour(at(5, 30)), m.gameHourFloat(at(5, 30)));
    const requested = loadGameClock('?v2=1');
    assert.equal(requested, loadGameClock('v2=1'));
    const loaded = await requested;
    assert.equal(loaded, m); assert.equal(loadedGameClock(), loaded); assert.equal(loaded.GAME_DAY_S, m.GAME_DAY_S);
    assert.equal(await loadGameClock('?v2=0'), null); assert.equal(loadedGameClock(), m);
  } finally { f.dispose(); }
  const output = execFileSync(process.execPath, ['--input-type=module', '-e',
    "globalThis.location={search:'?v2=0'};const m=await import('./js/game_time.js'); console.log(m.gameClockRequested(),await m.loadGameClock('?v2=0'),m.loadedGameClock());"],
    { cwd: new URL('../../', import.meta.url), encoding: 'utf8' });
  assert.equal(output.trim(), 'false null null', 'plain Node needs no DOM or location');
});

const instants = [m.V2_CLOCK_EPOCH_MS - 1, m.V2_CLOCK_EPOCH_MS, at(12), ...[6, 18, 22].flatMap(h => [-1, 0, 1].map(delta => at(h) + delta))];
test('G1 client, weather and server agree at twelve injected instants, including boundaries and before epoch', () => {
  assert.equal(instants.length, 12);
  const f = controller(), clock = { dayEpoch: 123, dayLength: 1440 };
  const wx = createWeatherSchedule(weatherScheduleOptions(true, 'pho', clock, m));
  const services = new Map(), app = { config: clock, nowMs: () => at(12), provide: (k,v) => services.set(k,v), has: k => services.has(k), get: k => services.get(k) };
  registerWorldClock(app);
  const wc = app.get('worldclock');
  assert.equal(wc.phoActive(), false); close(wc.activityHour(at(12)), vnHour(at(12)));
  app.provide('v2bus', {}); assert.equal(wc.phoActive(), true);
  try {
    assert.equal(f.d.gameClock, m, 'already loaded clock is installed synchronously');
    for (const ms of instants) {
      f.d.setWallClock(() => ms); f.tick(0);
      close(f.d.hours, m.gameHourFloat(ms)); close(f.d.activityHour(ms), m.gameHourFloat(ms));
      close(f.d.clockNow(), ms); close(wx.hourAt(ms), m.gameHourFloat(ms));
      close(wc.gameHour(ms), m.gameHourFloat(ms)); close(wc.activityHour(ms), m.gameHourFloat(ms));
    }
    f.d.t = 20 / 24; close(f.d.hours, 20); f.tick(10);
    close(f.d.hours, 20 + 10 / m.GAME_DAY_S * 24);
    f.d.frozen = true; const hour = f.d.hours; f.tick(5); close(f.d.hours, hour);
    close(wc.gameHour(), m.gameHourFloat(app.nowMs())); close(wc.activityHour(), wc.gameHour());
    services.delete('v2bus'); assert.equal(wc.phoActive(), false); close(wc.activityHour(), vnHour(app.nowMs()));
  } finally { f.dispose(); }
});

test('G1 explicit URL time advances at the contract rate and timefreeze holds it', () => {
  const saved = globalThis.location.search;
  try {
    for (const frozen of [false, true]) {
      globalThis.location.search = '?v2=1&time=20:30' + (frozen ? '&timefreeze=1' : '');
      const f = controller();
      try {
        assert.equal(f.d.mode, 'pho'); close(f.d.hours, 20.5); assert.ok(f.d.night > .5);
        f.tick(5); close(f.d.hours, 20.5 + (frozen ? 0 : 5 / m.GAME_DAY_S * 24));
      } finally { f.dispose(); }
    }
  } finally { globalThis.location.search = saved; }
});

test('G1 weather keeps real-minute holds and calendar seasons with identical online/solo/server bands', () => {
  const clock = { dayEpoch: 123, dayLength: 1440 };
  const client = createWeatherSchedule(weatherScheduleOptions(true, 'pho', clock, m));
  const server = createWeatherSchedule({ timeMode: 'pho', gameClock: m });
  const solo = createWeatherSchedule(weatherScheduleOptions(false, 'pho', undefined, m));
  for (let i = 0; i < 20; i++) {
    const ms = m.V2_CLOCK_EPOCH_MS + i * m.GAME_DAY_S * 1000 / 7;
    const w = client.sample(ms);
    assert.deepEqual(w, server.sample(ms)); assert.deepEqual(w, solo.sample(ms));
    assert.equal(w.season, seasonAt(ms));
    for (const e of server.events) {
      const minutes = (e.end - e.start) / 60000, [min, max] = HOLDS[e.i];
      assert.ok(minutes >= min && minutes <= max, `${e.state}: ${minutes}`);
      assert.equal(e.fogNine, e.start + m.realMsUntilGameHour(e.start, 9));
    }
  }
  for (const month of [0, 3, 6, 9]) {
    const ms = Date.UTC(2026, month, 15); assert.equal(server.sample(ms).season, seasonAt(ms));
  }
  assert.deepEqual(weatherScheduleOptions(true, 'fast', clock, m), { dayEpoch: 123, dayLength: 1440, timeMode: 'vietnam' });
  assert.deepEqual(weatherScheduleOptions(false, 'fast', clock, m), { dayEpoch: 123, dayLength: 1440, timeMode: 'fast' });
  assert.deepEqual(weatherScheduleOptions(false, 'vietnam', undefined, m), { timeMode: 'vietnam' });
  for (const gameClock of [undefined, null, {}, { ...m, GAME_DAY_S: -1 }, { ...m, realMsUntilGameHour: null }]) {
    assert.throws(() => createWeatherSchedule({ timeMode: 'pho', gameClock }), { name: 'RangeError', message: 'Invalid weather clock' });
  }
});

const viInfo = '1 ngày ở phố dài khoảng 2 giờ thật: trời sáng 06:00–18:00, trời tối 18:00–06:00, mỗi nửa khoảng 1 giờ thật. Mọi người chơi trực tuyến cùng một giờ phố. Mỗi ngày thật giờ phố lệch dần, nên chơi cùng một giờ vẫn gặp đủ sáng, trưa, tối.';
const enInfo = 'A city day lasts about 2 real hours: light 06:00–18:00, dark 18:00–06:00, about 1 real hour each. Everyone online shares the same city time. It drifts a little every real day, so playing at the same hour still brings morning, noon and night.';
const periods = [[7, 10, 'Buổi sáng', 'Morning'], [12, 0, 'Buổi trưa', 'Midday'], [14, 5, 'Buổi chiều', 'Afternoon'], [19, 30, 'Buổi tối', 'Evening'], [23, 15, 'Ca đêm (+15 % tiền ca)', 'Night shift (+15 % shift pay)']];
test('G1 read-only copy follows D1 in both languages, online and device clock', () => {
  assert.equal(Math.round(JSON.parse(read('content/v2/economy.json')).nightBonus * 100), 15);
  for (const [h, min, vi, en] of periods) for (const lang of ['vi', 'en']) for (const solo of [false, true]) {
    // Integer UTC milliseconds just inside the intended minute avoid epoch-scale rounding below it.
    const ms = Math.ceil(at(h, min)), day = h < 18, n = Math.max(1, Math.ceil(m.realMsUntilGameHour(ms, day ? 18 : 6) / 60000));
    const copy = phoClockCopy(ms, m, { lang, solo });
    assert.ok(Object.isFrozen(copy));
    assert.deepEqual(copy, {
      title: lang === 'en' ? 'City time' : 'Giờ phố', value: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      line2: lang === 'en' ? `${en} · ${day ? 'dark' : 'light'} in ${n} real min${solo ? ' · device clock' : ''}`
        : `${vi} · ${day ? 'trời tối' : 'trời sáng'} sau ${n} phút thật${solo ? ' · theo giờ máy' : ''}`,
      info: lang === 'en' ? enInfo : viInfo,
    });
    for (const text of Object.values(copy)) for (const scan of [signLikeLiterals, signCallLiterals]) assert.deepEqual(scan(JSON.stringify(text)), []);
  }
  for (const [h, expected] of [[6,'Buổi sáng'],[11,'Buổi trưa'],[13,'Buổi chiều'],[18,'Buổi tối'],[22,'Ca đêm'],[0,'Ca đêm']]) assert.ok(phoClockCopy(Math.ceil(at(h)),m).line2.startsWith(expected));
});

test('G1 unchanged solar model crosses within the agreed loose sunrise/sunset bounds', () => {
  function crossing(lo, hi) {
    const positive = sunDirection(lo)[1] > 0;
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if ((sunDirection(mid)[1] > 0) === positive) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  const sunrise = crossing(0, 12), sunset = crossing(12, 24);
  assert.ok(Math.abs(sunrise - 6) <= .25); assert.ok(Math.abs(sunset - 18) <= .5);
  console.log('G1 sky ' + JSON.stringify({ sunrise, sunset, daylightRealMinutes: (sunset - sunrise) * m.GAME_DAY_S / 24 / 60 }));
});

const provides = [
  ['js/game_time.js', /export const PHO_MODE = 'pho'/],
  ...['gameClockRequested','loadGameClock','loadedGameClock','phoClockCopy'].map(s => ['js/game_time.js', new RegExp('export function ' + s + '\\b')]),
  ['js/daynight.js', /useGameClock\s*\(/], ['js/daynight.js', /clockNow\s*\(/], ['js/daynight.js', /get gameClock\s*\(\)/],
  ['js/weather.js', /timeMode\s*===\s*'pho'/],
  ...['phoActive','gameHour','activityHour'].map(s => ['server/src/game/worldclock.js', new RegExp(s + '\\s*[(:]')]),
];
test('G1 static contracts keep flag-off boot free of new v2 imports and duplicate day lengths', () => {
  for (const file of ['js/game_time.js','js/daynight.js','js/weather.js','js/life.js','js/phone/settings4.js','js/graphics_settings.js']) {
    assert.doesNotMatch(read(file), /^import\s.*?from\s*['"][^'"]*(?:shared\/v2\/|\/v2\/(?!flag\.js))/m, file);
  }
  assert.match(read('js/game_time.js'), /import\('\.\/shared\/v2\/clock\.js'\)/);
  for (const file of ['js/game_time.js','server/src/game/worldclock.js']) assert.doesNotMatch(read(file), /7175|7200|3587\.5|298\.9/, file);
  for (const scan of [signLikeLiterals, signCallLiterals]) assert.deepEqual(scan(read('js/game_time.js')), []);
  for (const [file, pattern] of provides) assert.match(read(file), pattern, file);
});

// Same production-mount fixture pattern as act_style_a, with injected activity time.
const inputSource = read('js/ui3/activity-overlay.js');
const bindActivityInput = new Function(inputSource.slice(inputSource.indexOf('export function bindActivityInput'), inputSource.indexOf('let current=null')).replace('export function', 'function') + ';return bindActivityInput;')();
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.events={};this.className='';this.style={setProperty:(k,v)=>this.style[k]=v};this._text='';this.classList={add:(...names)=>{this.className=[...new Set([...this.className.split(' '),...names])].join(' ');},toggle:(name,on)=>{const has=this.className.split(' ').includes(name);on??=!has;this.className=this.className.split(' ').filter(n=>n!==name).concat(on?[name]:[]).join(' ');}};}
 set textContent(v){this._text=String(v);this.children=[];}
 get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
 append(...items){for(const n of items){if(n.parent)n.parent.children=n.parent.children.filter(child=>child!==n);n.parent=this;this.children.push(n);}}
 prepend(...items){for(const n of items)n.parent=this;this.children.unshift(...items);}
 replaceChildren(...items){this.children=[];this._text='';this.append(...items);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getAttribute(k){return this.attrs[k];}
 addEventListener(k,fn){(this.events[k]||=[]).push(fn);}
 removeEventListener(k,fn){this.events[k]=this.events[k].filter(f=>f!==fn);}
 contains(node){return node===this||this.children.some(n=>n.contains(node));}
 matches(selector){return selector.split(',').some(s=>{s=s.trim();if(s.startsWith('.'))return this.className.split(' ').includes(s.slice(1));const attr=s.match(/^\[data-action="([^"]+)"\]$/);if(attr)return this.dataset.action===attr[1];if(s.startsWith('[contenteditable]'))return this.attrs.contenteditable==='true';if(s==='[role=textbox]')return this.attrs.role==='textbox';return this.tagName===s;});}
 closest(selector){return this.matches(selector)?this:this.parent?.closest(selector)||null;}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 querySelectorAll(selector){return this.children.flatMap(n=>[...(n.matches(selector)?[n]:[]),...n.querySelectorAll(selector)]);}
 focus(){this.doc.activeElement=this;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
 get childElementCount(){return this.children.length;}
}
const source=fs.readFileSync(new URL('../../js/life.js',import.meta.url),'utf8');
const mountSource=source.slice(source.indexOf('  function mount('),source.indexOf('  function buildWorld('));
function lifeFixture(id,{missing=false,online=false,directory=false,dayNight={activityHour:()=>6},lang='vi'}={}){
 let now=100000,renderTimer,cleared=false,closed=0,hasBench=false,chatOpened=false,channel=null;const states=new Map(),calls=[],chessUpdates=[];
 const point=LIFE_POINTS.find(p=>p.id===id),doc={documentElement:{dataset:{}},createElement:tag=>{const e=new Element(tag);e.doc=doc;return e;},createElementNS:(_ns,tag)=>doc.createElement(tag),dispatchEvent(){}};
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 doc.createTextNode=text=>el('span',text);
 const dialog=el('dialog',undefined,'act-overlay'),header=el('header',undefined,'act-header'),shrink=el('button',undefined,'act-shrink'),host=el('div');header.append(shrink);dialog.append(header,host);
 const solo=createSoloLife({storage:{getItem:()=>null,setItem(){}},now:()=>now,hour:()=>6,position:()=>point});
 const command=async(p,action,extra={})=>{calls.push({action,...extra});if(missing)return {ok:true};const r=await solo.command({action,requestId:crypto.randomUUID(),...extra},p);if(r.ok)states.set(p.id,r);return r;};
 const phone={activityOverlay:!directory,lang,close:()=>closed++,openApp(){},overlay:{setTitle(){}}},app={};
 const deps={bindActivityInput,document:doc,el,initialActive:directory?point:null,ctx:{life2:{stamps:[]},pState:{pos:{...point}},dayNight,net:{chat:()=>({channels:()=>hasBench?[{id:'bench'}]:[],setChannel:c=>channel=c,open:()=>chatOpened=true})}},CHECKINS,LIFE_POINTS,DRINKS,LAP_POINTS,BENCHES,morning,states,command,activityNow:()=>now,online:()=>online,ui3Icon:()=>el('svg'),setDestination(){},seatCafe:async(_n,sit)=>sit(),sitAt:async()=>true,standUp(){},sound(){},errors:{missed:['Hụt rồi','Missed']},awards:{cafe_regular:['Khách quen vỉa hè','Regular']},CustomEvent:class{},matchMedia:()=>({matches:false}),setInterval:fn=>{renderTimer=fn;return 1;},clearInterval:()=>cleared=true,app,mountChess:()=>({update:s=>chessUpdates.push(s),tick(){},destroy(){}})};
 const make=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;let active=initialActive,pending=null,seating=false,options={},rhythmMusic=false,walking=false;${mountSource};return mount;`);
 make(deps)(host,phone,{point:id});
 const flush=async()=>{await new Promise(r=>setImmediate(r));renderTimer();};
 const action=name=>host.querySelector(`[data-action="${name}"]`);
 const press=async name=>{const b=action(name);assert.ok(b,name);b.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});await flush();};
 const space=async(target=shrink,repeat=false)=>{const e={target,key:' ',code:'Space',repeat,preventDefault(){},stopPropagation(){}};for(const fn of dialog.events.keydown||[])fn(e);await flush();};
 return{host,dialog,action,press,flush,space,calls,states,chessUpdates,ctx:deps.ctx,poll:()=>command(point,'poll'),advance:n=>now+=n,setNow:n=>now=n,setBench:v=>hasBench=v,app,get cleared(){return cleared;},get closed(){return closed;},get chat(){return{opened:chatOpened,channel};},el};
}

test('G1 exercise countdown uses real minutes, retains base copy and fits both chip limits', async () => {
  for (const lang of ['vi','en']) {
    let t = Math.ceil(at(5,30));
    const f = lifeFixture('exercise-lake', {lang,dayNight:{mode:'pho',gameClock:m,activityHour:()=>m.gameHourFloat(t)}});
    try {
      f.setNow(t); await f.flush();
      const n = Math.ceil(m.realMsUntilGameHour(t,7)/60000);
      assert.equal(f.host.querySelector('.act-life-chip').textContent, lang==='vi'?`Còn ${n} phút`:`${n} min left`);
      t = Math.ceil(at(9)); f.setNow(t); await f.flush();
      const label = f.host.querySelector('.act-life-chip').textContent;
      assert.equal(label,lang==='vi'?'Tập 05:00–07:00 giờ phố':'05:00–07:00 city time');
      assert.ok([...label].length <= (lang==='vi'?24:30));
    } finally { f.app.unmount(); }
    const base = lifeFixture('exercise-lake',{lang});
    try {
      await base.flush();
      assert.equal(base.host.querySelector('.act-life-chip').textContent,lang==='vi'?'Còn 60 phút':'60 min left');
      base.ctx.dayNight.activityHour=()=>9; await base.flush();
      assert.equal(base.host.querySelector('.act-life-chip').textContent,lang==='vi'?'Tập 05:00–07:00 giờ VN':'05:00–07:00 VN time');
    } finally { base.app.unmount(); }
  }
});

test('G1 graphics picker binds the legacy path and hides only its own label/note in v2', async () => {
  const { mountGraphicsSettings } = await import('../../js/graphics_settings.js');
  const saved = { document: globalThis.document, window: globalThis.window, localStorage: globalThis.localStorage, search: location.search };
  const values = new Map([['hp3d.timeMode.v2','fast']]); // 18/11/2026: saved choice key is v2 (stale v1 'fast' ignored, tests/weather_off.test.mjs)
  try {
    globalThis.localStorage = { getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v) };
    for (const [search,pho,matching] of [['?v2=0',false,true],['?v2=1',true,true],['?v2=1',true,false]]) {
      let controlEvents=0, windowEvents=0;
      const note={hidden:false,matches:s=>matching&&s==='p.pc-muted'},label={hidden:false,nextElementSibling:note};
      const control={value:'',closest:s=>s==='label'?label:null,addEventListener:()=>controlEvents++};
      globalThis.document={getElementById:id=>id==='timeModeSetting'?control:null};
      globalThis.window={addEventListener:()=>windowEvents++}; location.search=search;
      mountGraphicsSettings({querySelectorAll:()=>[]});
      assert.equal(label.hidden,pho);assert.equal(note.hidden,pho&&matching);
      assert.equal(controlEvents,pho?0:1);assert.equal(windowEvents,pho?0:1);
      if(!pho)assert.equal(control.value,'fast');
      assert.equal(values.get('hp3d.timeMode.v2'),'fast','v2 preserves the saved old choice');
    }
  } finally { globalThis.document=saved.document;globalThis.window=saved.window;globalThis.localStorage=saved.localStorage;location.search=saved.search; }
});

test('G1 settings row refreshes once a second, expands info and releases its timer on unmount', async () => {
  const ui = await import('../../js/phone/apps4-ui.js'), { icon } = await import('../../js/ui3/icon.js');
  const savedDocument=globalThis.document,events=new Map(),timers=new Map();
  const doc={documentElement:{dataset:{},style:{setProperty(){}}},querySelector:()=>null,getElementById:()=>null};
  const el=(tag,text)=>{const e=new Element(tag);e.doc=doc;if(text!=null)e.textContent=text;e.classList.remove=(name)=>{e.className=e.className.split(' ').filter(s=>s!==name).join(' ');};return e;};
  Object.assign(doc,{createElement:tag=>el(tag),createElementNS:(_ns,tag)=>el(tag),createTextNode:text=>el('span',text),head:el('head')});
  const deps={...ui,icon,phoClockCopy,document:doc,window:{hp3dTheme:{getMode:()=> 'auto',getTheme:()=> 'day'},addEventListener:(k,v)=>events.set(k,v),removeEventListener:k=>events.delete(k)},localStorage:{getItem:()=>null},audioSettings:()=>null,setDucking(){},loadTimeMode,saveTimeMode(){},experienceOptions:()=>({signs:true,toasts:true}),setExperienceOption(){},setLang(){},readLeanPreferences:()=>({noFade:false}),saveLeanPreferences(){},saveBindings:()=>true,setInterval:(fn,ms)=>{assert.equal(ms,1000);timers.set(1,fn);return 1;},clearInterval:id=>timers.delete(id)};
  const source=read('js/phone/settings4.js').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
  const settings=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;${source};return {mountSettings,unmountSettings};`)(deps);
  const all=root=>[root,...root.children.flatMap(all)];
  let now=Math.ceil(at(14,5));const host=el('main');
  try {
    globalThis.document=doc;
    settings.mountSettings(host,{lang:'vi',solo:true,game:{cam:{},dayNight:{mode:'pho',gameClock:m,clockNow:()=>now}}});
    const row=all(host).find(e=>e.dataset.phoClock!==undefined);
    assert.equal(row,host.children[0].children[0]);assert.equal(row.tagName,'div');
    const value=all(row).find(e=>e.dataset.phoClockValue!==undefined),line=all(row).find(e=>e.dataset.phoClockLine2!==undefined);
    assert.equal(value.textContent,'14:05');assert.equal(line.textContent,phoClockCopy(now,m,{solo:true}).line2);
    assert.match(host.textContent,/Tự động theo giờ phố/);assert.doesNotMatch(host.textContent,/Giờ trong phố|Chế độ giờ/);
    const more=all(row).find(e=>e.tagName==='button'),info=all(row).find(e=>e.id==='settingsPhoClockInfo');
    assert.equal(more.attrs['aria-expanded'],'false');assert.equal(info.hidden,true);
    more.onclick();assert.equal(more.attrs['aria-expanded'],'true');assert.equal(info.hidden,false);assert.equal(info.textContent,viInfo);
    now=Math.ceil(at(19,30));timers.get(1)();assert.equal(value.textContent,'19:30');assert.equal(line.textContent,phoClockCopy(now,m,{solo:true}).line2);
  } finally { settings.unmountSettings();globalThis.document=savedDocument; }
  assert.equal(timers.size,0);assert.equal(events.size,0);
});
