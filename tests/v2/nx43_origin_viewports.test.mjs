import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mount, pickerLayout, pickerModel} from '../../js/phone/origin.js';
import {loadI1dPrepared, createI1dFixture} from '../../tools/qa/i1d_fixtures.mjs';
import {withTestDOM, turn, deferred} from '../../tools/qa/i1d_test_support.mjs';
import {watchWrites, resize, key} from './fixtures/nx43/dom.mjs';

const prepared = await loadI1dPrepared();
const copy = JSON.parse(await readFile(new URL('./fixtures/nx43/copy.json', import.meta.url), 'utf8'));
const ids = ['sinh_vien', 'dan_chai', 'van_phong', 'tho_cang', 'bep_que', 'tai_xe'];
const flush = async () => { await turn(); await turn(); };
const start = host => host.querySelector('.v2-origin-footer > button');
const notice = host => host.querySelector('.v2-origin-footer [role="status"]');
const same = (actual, expected, message = 'same live control') => assert.ok(actual === expected, message);
const selected = host => host.querySelector('.v2-origin-card[aria-checked="true"]');
const card = (host, id) => host.querySelector('[data-origin="' + id + '"]');
const confirmation = host => host.querySelector('.v2-origin-confirm');
const accept = host => confirmation(host)?.querySelectorAll('button')[0];
const review = host => confirmation(host)?.querySelectorAll('button')[1];

const cases = [];
const originTest = (name, run) => cases.push({name, run});
const use = fn => async ({env, f}) => {
  const original = f.game.v2.solo, real = original('origin'), calls = [], stops = [];
  let choose = id => real.choose(id);
  const facade = {...real, choose(id) { calls.push(id); return choose(id); }};
  f.game.v2.solo = name => name === 'origin' ? facade : original(name);
  const open = (params = {}, ctx = {}) => {
    const dispose = mount(env.host, {game: f.game, solo: true, ...ctx}, {legacy: false, preloaded: true, ...params});
    stops.push(dispose); return dispose;
  };
  try { return await fn({...env, f, real, facade, calls, open, deferChoose: fn => { choose = fn; }}); }
  finally { for (const stop of stops.reverse()) stop(); f.game.v2.solo = original; }
};

originTest('pending origin commit stays disabled across layout resize', use(async ({host, doc, real, calls, open, deferChoose}) => {
  const wait = deferred(); deferChoose(async id => { await wait.promise; return real.choose(id); });
  const stop = open(); assert.equal(typeof stop, 'function'); await stop.ready;
  try {
    assert.equal(window.innerWidth, 390); assert.equal(window.innerHeight, 844);
    card(host, 'tho_cang').click(); start(host).focus(); start(host).click();
    assert.equal(start(host).disabled, true); assert.equal(notice(host).textContent, 'Đang lưu…');
    const oldStart = start(host);
    resize(640, 360);
    const liveStart = start(host), liveNotice = notice(host);
    assert.ok(liveStart !== oldStart, 'resize creates a new live Start'); assert.equal(oldStart.isConnected, false);
    assert.equal(selected(host).dataset.origin, 'tho_cang');
    assert.deepEqual({disabled: !!liveStart.disabled, notice: liveNotice.textContent},
      {disabled: true, notice: 'Đang lưu…'}, 'LIVE Start stays disabled and LIVE saving notice survives resize');
    same(doc.activeElement, liveStart);
    card(host, 'tai_xe').click(); key(host.querySelector('.v2-origin-choices'), 'Home');
    assert.equal(selected(host).dataset.origin, 'tho_cang', 'the pending intent keeps its chosen ID');
    liveStart.click(); liveStart.onclick();
    assert.deepEqual(calls, ['tho_cang'], 'busy also rejects repeated activation');
  } finally { wait.resolve(); await flush(); }
}));

originTest('preserved pickerLayout and pickerModel exports keep D1 families and all VI/EN copy', () => {
  for (const [width, height, layout] of [[390,844,'carousel'], [640,360,'grid'], [1280,800,'dialog'], [920,640,'dialog'], [919,640,'grid'], [920,639,'grid']]) {
    assert.equal(pickerLayout({width,height}), layout);
  }
  for (const lang of ['vi', 'en']) for (const legacy of [false, true]) {
    assert.deepEqual(pickerModel({...prepared.story.tables, lang, legacy}), copy[`${lang}:${legacy}`]);
  }
});

for (const lang of ['vi', 'en']) for (const id of ids) {
  originTest(`fresh ${lang} mount chooses ${id} directly with unchanged copy and one-time read-only reopen`, use(async ({host, f, real, calls, open}) => {
    const expected = copy[`${lang}:false`], row = expected.cards.find(c => c.id === id), readyBefore = f.readyCalls;
    const stop = open({origin: {state() { assert.fail('params.origin must lose to the registered solo adapter'); }}}, {lang});
    await stop.ready; assert.equal(f.readyCalls, readyBefore + 1);
    assert.equal(host.querySelector('#v2-origin-title').textContent, expected.title);
    assert.equal(host.querySelector('.v2-origin-sub').textContent, expected.sub.replace(/(\d) (?=đ)/g, '$1\u00a0'));
    assert.deepEqual(host.querySelectorAll('.v2-origin-card').map(el => el.dataset.origin), ids);
    const choice = card(host, id); choice.click();
    same(selected(host), choice); assert.equal(choice.getAttribute('role'), 'radio');
    assert.equal(choice.querySelector('h3').textContent, row.name);
    assert.equal(choice.querySelector('.v2-origin-hook').textContent, row.hook);
    assert.deepEqual(host.querySelector('.v2-origin-detail').querySelectorAll('dt').map(el => el.textContent), row.rows.map(r => r.label));
    assert.deepEqual(host.querySelector('.v2-origin-detail').querySelectorAll('dd').map(el => el.textContent), row.rows.map(r => r.value));
    assert.equal(start(host).textContent, row.confirm); assert.ok(start(host).classList.contains('v2-origin-button'));
    const balance = f.solo.wallet.balance(); start(host).click(); await flush();
    assert.deepEqual(calls, [id]); assert.equal(real.state().origin, id); assert.equal(f.solo.wallet.balance(), balance);
    same(confirmation(host), null, 'control must be absent'); assert.ok(host.querySelector('.v2-origin-readonly .v2k-locked-note'));
    assert.ok(host.textContent.includes(lang === 'en' ? `Origin: ${row.name} · mentor ${row.mentor}` : `Xuất thân: ${row.name} · người dẫn ${row.mentor}`));
    stop(); same(host.querySelector('.i1-phone'), null, 'control must be absent');
    const again = open({}, {lang}); await again.ready;
    same(start(host), null, 'control must be absent'); assert.ok(host.querySelector('.v2-origin-readonly'));
    assert.deepEqual(calls, [id]); assert.equal(real.state().origin, id);
  }));
}

originTest('arrows, Home and End keep selection and logical focus across all layout families', use(async ({host, doc, calls, open}) => {
  const stop = open(); await stop.ready;
  for (const [width,height,sequence] of [
    [390,844,[['Home',0],['ArrowLeft',5],['ArrowRight',0],['ArrowDown',1],['ArrowUp',0],['End',5]]],
    [640,360,[['Home',0],['ArrowDown',3],['ArrowUp',0],['ArrowRight',1],['ArrowLeft',0],['End',5]]],
    [1280,800,[['Home',0],['ArrowDown',3],['ArrowRight',4],['ArrowUp',1],['End',5]]],
  ]) {
    resize(width,height);
    for (const [value,index] of sequence) {
      assert.equal(key(host.querySelector('.v2-origin-choices'), value).defaultPrevented, true);
      assert.equal(selected(host).dataset.origin, ids[index]); same(doc.activeElement, selected(host));
      assert.deepEqual(host.querySelectorAll('.v2-origin-card').map(el => el.tabIndex), ids.map((_,i) => i === index ? 0 : -1));
    }
    for (const value of [' ', 'Enter']) assert.equal(key(host.querySelector('.v2-origin-choices'), value).defaultPrevented, true);
    assert.deepEqual(calls, []);
  }
}));

originTest('selection, Start and outside focus survive resize without stealing outside focus', use(async ({host, doc, open}) => {
  const launcher = doc.createElement('button'), outside = doc.createElement('button'); doc.body.append(launcher, outside); launcher.focus();
  const stop = open(); await stop.ready;
  card(host, 'bep_que').click(); resize(640,360);
  assert.equal(selected(host).dataset.origin, 'bep_que'); same(doc.activeElement, card(host,'bep_que'));
  start(host).focus(); resize(1280,800);
  same(doc.activeElement, start(host)); assert.equal(doc.activeElement.isConnected, true);
  const unchanged = start(host); resize(1300,820); same(start(host), unchanged);
  outside.focus(); resize(390,844); same(doc.activeElement, outside);
  stop(); same(doc.activeElement, outside);
}));

originTest('portrait dot focus follows the same origin when a layout has no dots', use(async ({host, doc, open}) => {
  const stop = open(); await stop.ready;
  const dot = host.querySelector('.v2-origin-dots').querySelectorAll('button')[4];
  dot.click(); dot.focus(); resize(640,360);
  assert.equal(selected(host).dataset.origin, 'bep_que'); same(doc.activeElement, selected(host));
}));

for (const lang of ['vi', 'en']) {
  originTest(`legacy ${lang} review and accept keep confirmation intent through resize`, use(async ({host, doc, calls, real, open, deferChoose}) => {
    const wait = deferred(); deferChoose(async id => { await wait.promise; return real.choose(id); });
    const stop = open({legacy:true}, {lang}); await stop.ready;
    try {
      const model = copy[`${lang}:true`], row = model.cards[4];
      assert.equal(host.querySelector('#v2-origin-title').textContent, model.title);
      assert.equal(host.querySelector('.v2-origin-sub').textContent, model.sub.replace(/(\d) (?=đ)/g, '$1\u00a0'));
      card(host, row.id).click(); resize(640,360); start(host).focus(); start(host).click();
      assert.deepEqual(calls, []); assert.equal(confirmation(host).querySelector('p').textContent, row.confirmation.title);
      assert.equal(accept(host).textContent, row.confirmation.accept); assert.equal(review(host).textContent, row.confirmation.review);
      same(doc.activeElement, accept(host));
      card(host, 'tai_xe').click(); key(host.querySelector('.v2-origin-choices'), 'Home');
      assert.equal(selected(host).dataset.origin, row.id, 'review intent stays on the original choice');
      resize(1280,800);
      assert.ok(confirmation(host)); same(doc.activeElement, accept(host)); assert.equal(selected(host).dataset.origin, row.id);
      review(host).focus(); resize(390,844); same(doc.activeElement, review(host));
      review(host).click(); same(confirmation(host), null, 'control must be absent'); same(doc.activeElement, start(host)); assert.deepEqual(calls, []);
      start(host).click(); accept(host).focus(); accept(host).click();
      assert.deepEqual(calls, [row.id]); assert.equal(start(host).disabled, true); assert.equal(accept(host).disabled, true); assert.equal(review(host).disabled, true);
      resize(640,360); assert.ok(confirmation(host));
      assert.equal(start(host).disabled, true); assert.equal(accept(host).disabled, true); assert.equal(review(host).disabled, true);
      assert.equal(notice(host).textContent, lang === 'en' ? 'Saving…' : 'Đang lưu…');
      start(host).onclick(); accept(host).onclick(); assert.deepEqual(calls, [row.id]);
      wait.resolve(); await flush(); assert.equal(real.state().origin, row.id); assert.ok(host.querySelector('.v2-origin-readonly'));
    } finally { wait.resolve(); await flush(); }
  }));

  originTest(`rejection after resize paints LIVE ${lang} retry once and preserves choice without detached writes`, use(async ({host, real, calls, open, deferChoose}) => {
    const wait = deferred(); deferChoose(() => wait.promise);
    const stop = open({}, {lang}); await stop.ready;
    card(host, 'tai_xe').click(); start(host).click();
    const old = host.querySelector('.v2-origin'), spy = watchWrites(old);
    try {
      resize(640,360); spy.start(); wait.reject(Error('test save failed')); await flush();
      assert.equal(start(host).disabled, false);
      assert.equal(notice(host).textContent, lang === 'en' ? 'Could not save. Please try again.' : 'Chưa lưu được. Bạn thử lại nhé.');
      assert.equal(selected(host).dataset.origin, 'tai_xe'); same(confirmation(host), null, 'control must be absent');
      assert.deepEqual(spy.writes, [], 'resolution must never write to controls detached by resize');
      const liveStart = start(host); await flush(); same(start(host), liveStart); assert.equal(liveStart.disabled, false);
      resize(1280,800); assert.equal(notice(host).textContent, lang === 'en' ? 'Could not save. Please try again.' : 'Chưa lưu được. Bạn thử lại nhé.');
      deferChoose(id => real.choose(id)); start(host).click(); await flush();
      assert.deepEqual(calls, ['tai_xe','tai_xe']); assert.equal(real.state().origin, 'tai_xe'); assert.ok(host.querySelector('.v2-origin-readonly'));
    } finally { spy.stop(); wait.resolve(); await flush(); }
  }));
}

originTest('legacy failed result closes confirmation in the LIVE picker and retries after review', use(async ({host, doc, real, calls, open, deferChoose}) => {
  const wait = deferred(); deferChoose(() => wait.promise);
  const stop = open({legacy:true}); await stop.ready;
  card(host, 'dan_chai').click(); start(host).click(); accept(host).click(); resize(640,360);
  wait.resolve({ok:false,error:'not_saved'}); await flush();
  same(confirmation(host), null, 'control must be absent'); assert.equal(start(host).disabled, false);
  assert.equal(selected(host).dataset.origin, 'dan_chai'); assert.equal(notice(host).textContent, 'Chưa lưu được. Bạn thử lại nhé.');
  start(host).click(); same(doc.activeElement, accept(host)); review(host).click(); assert.deepEqual(calls, ['dan_chai']);
  deferChoose(id => real.choose(id)); start(host).click(); accept(host).click(); await flush();
  assert.deepEqual(calls, ['dan_chai','dan_chai']); assert.equal(real.state().origin, 'dan_chai');
}));

originTest('successful deferred save calls onChosen once with the committed ID after resize', use(async ({host, real, calls, open, deferChoose}) => {
  const wait = deferred(), chosen = []; deferChoose(async id => { await wait.promise; return real.choose(id); });
  const stop = open({onChosen:(data,result) => chosen.push({id:data.origin,ok:result.ok})}); await stop.ready;
  card(host,'van_phong').click(); start(host).click(); resize(640,360); wait.resolve(); await flush();
  assert.deepEqual(calls,['van_phong']); assert.deepEqual(chosen,[{id:'van_phong',ok:true}]);
}));

originTest('successful resolution never writes to controls detached by pending resize', use(async ({host, real, open, deferChoose}) => {
  const wait=deferred(); deferChoose(async id=>{await wait.promise;return real.choose(id);});
  const stop=open(); await stop.ready; card(host,'dan_chai').click(); start(host).click();
  const spy=watchWrites(host.querySelector('.v2-origin'));
  try {
    resize(640,360); spy.start(); wait.resolve(); await flush();
    assert.deepEqual(spy.writes,[]); assert.equal(real.state().origin,'dan_chai'); assert.ok(host.querySelector('.v2-origin-readonly'));
  } finally { spy.stop(); wait.resolve(); await flush(); }
}));

originTest('conflict shows the stored read-only origin; only Continue invokes onChosen', use(async ({host, doc, real, calls, open, deferChoose}) => {
  const wait = deferred(), chosen = []; deferChoose(() => wait.promise);
  const stop = open({onChosen:(data,result) => chosen.push({id:data.origin,conflict:result.conflict})}); await stop.ready;
  card(host,'tho_cang').click(); start(host).focus(); start(host).click(); resize(640,360);
  const stored = real.choose('dan_chai'); assert.equal(stored.ok,true);
  wait.resolve({...stored,conflict:true}); await flush();
  assert.deepEqual(calls,['tho_cang']); assert.deepEqual(chosen,[]); same(start(host), null, 'control must be absent');
  assert.ok(host.textContent.includes('Xuất thân: Dân chài')); const next=host.querySelector('.v2-origin-readonly button'); assert.equal(next.textContent,'Tiếp tục');
  same(doc.activeElement,next);
  resize(1280,800); host.querySelector('.v2-origin-readonly button').click();
  assert.deepEqual(chosen,[{id:'dan_chai',conflict:true}]);
}));

originTest('closing during an awaited onChosen callback prevents its rejection from repainting', use(async ({host, real, calls, open, deferChoose}) => {
  const callback=deferred(), chosen=[]; deferChoose(id=>real.choose(id));
  const stop=open({onChosen:data=>{chosen.push(data.origin);return callback.promise;}}); await stop.ready;
  card(host,'bep_que').click(); start(host).click(); await flush();
  assert.deepEqual(chosen,['bep_que']); stop(); host.textContent='closed callback';
  const spy=watchWrites(host); spy.start();
  try { callback.reject(Error('closed callback')); await flush(); assert.deepEqual(spy.writes,[]); assert.equal(host.textContent,'closed callback'); assert.deepEqual(calls,['bep_que']); }
  finally { spy.stop(); callback.resolve(); }
}));

originTest('late Continue activation cannot notify a different account', use(async ({host, f, facade, real, open}) => {
  real.choose('dan_chai'); let account='account-a'; const chosen=[];
  f.game.net={online:true,cfg:{v2:true},economyAccountId:()=>account};
  const stop=open({origin:facade,onChosen:data=>chosen.push(data)}); await stop.ready;
  const next=host.querySelector('.v2-origin-readonly button'); account='account-b'; next.click();
  assert.deepEqual(chosen,[]); same(host.querySelector('.i1-phone'),null);
}));

originTest('saved origin mounts read-only with Continue and unavailable state never exposes choices', use(async ({host, real, facade, calls, open}) => {
  assert.equal(real.choose('bep_que').ok,true); const chosen=[];
  const stop=open({onChosen:(data,result)=>chosen.push([data.origin,result.conflict])},{lang:'en'}); await stop.ready;
  const next=host.querySelector('.v2-origin-readonly button'); assert.equal(next.textContent,'Continue'); next.click();
  assert.deepEqual(chosen,[['bep_que',true]]); assert.deepEqual(calls,[]); stop();
  const original=facade.state; facade.state=()=>({origin:null,available:false});
  try { const unavailable=open(); await unavailable.ready; same(start(host), null, 'control must be absent'); same(host.querySelector('.v2-origin-card'), null, 'control must be absent'); assert.ok(host.textContent.includes('Tính năng này chưa mở trong phiên chơi này.')); assert.ok(host.querySelector('[data-component="EmptyState"]')); same(host.querySelector('[data-component="LockedNote"]'),null,'unavailable is not an already-chosen origin'); }
  finally { facade.state=original; }
}));

for (const ending of ['resolve', 'reject']) {
  originTest(`close before pending ${ending} makes no later DOM writes or onChosen calls and reopens cleanly`, use(async ({host, doc, real, calls, open, deferChoose}) => {
    const outside=doc.createElement('button'); doc.body.append(outside); outside.focus();
    const wait=deferred(),chosen=[]; deferChoose(()=>wait.promise);
    const stop=open({onChosen:data=>chosen.push(data)}); await stop.ready;
    card(host,'tho_cang').click(); start(host).focus(); start(host).click(); resize(640,360);
    const spy=watchWrites(host);
    try {
      assert.equal(stop(),undefined); same(host.querySelector('.i1-phone'), null, 'control must be absent'); same(doc.activeElement,outside);
      host.textContent='replacement'; spy.start();
      if(ending==='resolve')wait.resolve({ok:true,data:{origin:'tho_cang'}});else wait.reject(Error('closed'));
      await flush(); resize(1280,800);
      assert.deepEqual(spy.writes,[]); assert.equal(host.textContent,'replacement'); assert.deepEqual(chosen,[]); assert.deepEqual(calls,['tho_cang']);
    } finally { spy.stop(); }
    host.textContent=''; deferChoose(id=>real.choose(id)); const again=open(); await again.ready;
    assert.equal(selected(host).dataset.origin,'sinh_vien'); assert.equal(!!start(host).disabled,false); assert.equal(notice(host).textContent,'');
    card(host,'dan_chai').click(); start(host).click(); await flush(); assert.equal(real.state().origin,'dan_chai');
  }));

  originTest(`account change before pending ${ending} invalidates the view with no later writes or onChosen`, use(async ({host, f, facade, calls, open, deferChoose}) => {
    let account='account-a'; f.game.net={online:true,cfg:{v2:true},economyAccountId:()=>account};
    const wait=deferred(),chosen=[]; deferChoose(()=>wait.promise);
    const stop=open({origin:facade,onChosen:data=>chosen.push(data)}); await stop.ready;
    card(host,'tai_xe').click(); start(host).click();
    account='account-b'; resize(640,360); same(host.querySelector('.i1-phone'), null, 'control must be absent');
    host.textContent='next account'; const spy=watchWrites(host); spy.start();
    try {
      if(ending==='resolve')wait.resolve({ok:true,data:{origin:'tai_xe'}});else wait.reject(Error('account changed'));
      await flush(); resize(1280,800);
      assert.deepEqual(spy.writes,[]); assert.equal(host.textContent,'next account'); assert.deepEqual(chosen,[]); assert.deepEqual(calls,['tai_xe']);
    } finally { spy.stop(); }
  }));
}

originTest('disposer stays synchronous before readiness and ignores a later ready resolution', use(async ({host, f, open}) => {
  const wait=deferred(),oldReady=f.game.v2.whenV2Ready;
  f.game.v2.whenV2Ready=()=>wait.promise;
  try {
    const stop=open(); assert.equal(typeof stop,'function'); assert.equal(stop(),undefined); same(host.querySelector('.i1-phone'), null, 'control must be absent');
    host.textContent='replacement before ready'; wait.resolve({enabled:true}); await stop.ready;
    assert.equal(host.textContent,'replacement before ready');
  } finally { wait.resolve({enabled:true}); f.game.v2.whenV2Ready=oldReady; }
}));

// Reuse the heavy producer fixture serially; reset only its authored quest seed
// between cases. Every choice/reopen within a case uses the real one-time save.
test('NX43 origin state transitions through the real I1d mount', async t => withTestDOM(async env => {
  const f = await createI1dFixture({prepared, storage: env.storage});
  const seed = f.solo.store.get('i1d.quest'), net = f.game.net, ready = f.game.v2.whenV2Ready;
  try {
    for (const {name, run} of cases) await t.test(name, async () => {
      f.solo.store.set('i1d.quest', structuredClone(seed)); f.game.net = net; f.game.v2.whenV2Ready = ready;
      env.host.replaceChildren(); env.doc.body.replaceChildren(env.host); env.doc.activeElement = null;
      resize(390,844);
      await run({env, f});
    });
  } finally { f.dispose(); }
}));
