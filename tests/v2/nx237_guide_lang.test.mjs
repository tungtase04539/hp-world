import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mountGuide, mount } from '../../js/jobs4/service/guide.js';
import { mountServiceJob, serviceMiniGames } from '../../js/jobs4/service/index.js';
import { guidePlugin } from '../../js/shared/v2/jobs/service/guide.js';
import { TOUR_ENTRIES } from '../../js/shared/v2/jobs/service/design.js';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { loadTables } from './harness.mjs';
import { environment } from './fixtures/nx237/dom.mjs';

const rows = JSON.parse(fs.readFileSync(new URL('./fixtures/g6c_prose.json', import.meta.url), 'utf8')).rows;
const prose = { get: id => structuredClone(rows[id] ?? null) };
const context = (extra = {}) => ({ gameHour: 12, soUnlocked: [...TOUR_ENTRIES.map(row => row.id), 'so.am_thuc.mon01'], prose, ...extra });
const makeTask = (seed = 'nx237:guide', rank = 'hoc_viec', extra = {}) => {
  const task = guidePlugin.makeTask(seed, rank, context(extra));
  assert.equal(task.kind, 'service_task'); return task;
};
const envFor = (task, lang = 'en', text = prose) => environment(task, { lang, prose: text });
const leaf = (env, cls) => env.root.querySelector(`.g6-guide-${cls}`);
function arrive(env, controller, stop) {
  env.at(stop.walk.startAtMs); controller.update(); env.key('keydown', 'KeyW');
  env.at(stop.walk.endAtMs); controller.update(); env.key('keyup', 'KeyW');
}
function play(env, controller, plan, mode, observe = () => {}) {
  for (const action of plan) {
    env.at(action.atMs); controller.update(); observe(action, 'before');
    if (mode === 'keyboard') {
      env.key(action.type === 'keyUp' ? 'keyup' : 'keydown', action.code);
      if (action.type === 'key') env.key('keyup', action.code);
    } else if (action.type === 'tap') env.click(action.selector.match(/="([^"]+)"/)[1]);
    else env.action('walk').dispatchEvent({ type: action.type === 'pointerDown' ? 'pointerdown' : 'pointerup', pointerId: 1 });
    observe(action, 'after');
    assert.equal(env.log.length, action.waitForLogCount);
  }
}

test('NX237 English gather and next-stop controls on a real guidePlugin task', () => {
  const env = envFor(makeTask()), controller = mountGuide(env.options);
  try {
    assert.deepEqual({ gather: env.action('gather').textContent, next: env.action('next').textContent },
      { gather: 'Gather group · Space', next: 'Finish stop · Enter' });
  } finally { controller.dispose(); }
});

test('NX237 only exact en selects English; all other and missing languages retain Vietnamese', () => {
  for (const lang of [undefined, null, 'vi', 'en-US', 'EN', 'fr', '']) {
    const env = environment(makeTask(), { lang, prose }), controller = mountGuide(env.options);
    try {
      assert.deepEqual(['walk', 'gather', 'pace', 'tell', 'next'].map(key => env.action(key).textContent),
        ['Giữ để đi · WASD', 'Gom đoàn · Space', 'Nhịp vừa · C', 'Kể · E', 'Xong điểm · Enter']);
      env.click('pace'); assert.equal(env.action('pace').textContent, 'Nhịp chậm · C');
    } finally { controller.dispose(); }
  }
});

test('NX237 local route enums, stop names, ring and quantities use the selected locale', () => {
  for (const [rank, gameHour, suffix] of [['hoc_viec', 12, 'Old quarter'], ['tho_ca', 12, 'Food tour'], ['tho_ca', 23, 'Night tour']]) {
    const task = makeTask('nx237:routes', rank, { gameHour });
    for (const lang of ['vi', 'en']) {
      const env = envFor(task, lang), controller = mountGuide(env.options);
      try {
        const route = lang === 'en' ? suffix : task.variant === 'night' ? 'Tour đêm' : task.variant === 'am_thuc' ? 'Tour ẩm thực' : 'Phố cổ';
        assert.equal(leaf(env, 'itinerary').querySelector('strong').textContent, `${task.stops[0].name[lang]} · ${route}`);
        assert.equal(env.root.querySelector('[data-service-slot="step"]').textContent, `${lang === 'en' ? 'Stop' : 'Điểm'} 1/${task.stops.length}`);
        assert.equal(leaf(env, 'ring-word').textContent, `${lang === 'en' ? 'Ring' : 'Vòng'} 6 m`);
        assert.equal(leaf(env, 'tourist').getAttribute('aria-label'), lang === 'en' ? 'Tourist 1' : 'Khách 1');
      } finally { controller.dispose(); }
    }
  }
  for (const lang of ['vi', 'en']) {
    const task = structuredClone(makeTask()); task.parameters.ring.radiusM = 6.25;
    task.tolerances.gather.perfect.predicates.find(row => row.metric === 'gatherMs').value = 1250;
    const env = envFor(task, lang), controller = mountGuide(env.options);
    try {
      const [radius, delay] = lang === 'en' ? ['6.25', '1.25'] : ['6,25', '1,25'];
      assert.equal(leaf(env, 'ring-word').textContent, `${lang === 'en' ? 'Ring' : 'Vòng'} ${radius} m`);
      assert.equal(leaf(env, 'status').textContent, `${lang === 'en' ? 'Group' : 'Đoàn'} ${task.tourists.length}/${task.tourists.length} · ${lang === 'en' ? 'Ring' : 'Vòng'} ${radius} m · ${lang === 'en' ? 'Gather' : 'Gom'} ≤${delay} s`);
    } finally { controller.dispose(); }
  }
});

test('NX237 normal/slow pace labels change without translating serialized pace enums', () => {
  for (const lang of ['vi', 'en']) {
    const task = makeTask(), env = envFor(task, lang), controller = mountGuide(env.options);
    try {
      const normal = lang === 'en' ? 'Normal pace · C' : 'Nhịp vừa · C', slow = lang === 'en' ? 'Slow pace · C' : 'Nhịp chậm · C';
      assert.equal(env.action('pace').textContent, normal);
      env.click('pace'); assert.equal(env.action('pace').textContent, slow);
      env.key('keydown', 'KeyC'); assert.equal(env.action('pace').textContent, normal);
      env.key('keydown', 'KeyC'); assert.equal(env.action('pace').textContent, slow);
      const stop = task.stops[0]; env.at(stop.walk.startAtMs); controller.update(); env.key('keydown', 'KeyW');
      assert.equal(env.log[0].payload.pace, 'slow'); env.click('pace'); assert.equal(env.action('pace').textContent, slow);
      env.at(stop.walk.endAtMs); controller.update(); env.key('keyup', 'KeyW');
      env.click('pace'); assert.equal(env.action('pace').textContent, slow);
      env.at(stop.done.targetAtMs); controller.update(); env.key('keydown', 'Enter');
      env.click('pace'); assert.equal(env.action('pace').textContent, normal);
    } finally { controller.dispose(); }
  }
});

test('NX237 walking, arrival, gather, tell, minimum reading and stop delay cues update in both languages', () => {
  for (const lang of ['vi', 'en']) {
    const task = makeTask(), stop = task.stops[0], env = envFor(task, lang), controller = mountGuide(env.options);
    try {
      const en = lang === 'en';
      assert.equal(leaf(env, 'hint').textContent, en ? 'Hold to follow the route to the marker' : 'Giữ để đi theo tuyến tới mốc');
      assert.equal(env.action('gather').disabled, true); assert.equal(env.action('tell').disabled, true);
      env.at(stop.walk.startAtMs); controller.update(); env.key('keydown', 'KeyW');
      assert.equal(leaf(env, 'hint').textContent, en ? 'Release at the marker; raise the flag to gather the group' : 'Thả khi tới mốc; giơ cờ gom đoàn');
      env.key('keydown', 'Space'); assert.equal(env.log.length, 1);
      env.at(stop.walk.endAtMs); controller.update(); env.key('keyup', 'KeyW');
      assert.ok(env.root.querySelector('.g6-feedback-word').textContent.includes(en ? 'arrival' : 'đến điểm'));
      assert.equal(leaf(env, 'hint').textContent, en ? 'Gather the group, then choose an unlocked story' : 'Gom đoàn rồi chọn chuyện đã mở');
      assert.equal(env.action('gather').disabled, false); assert.equal(env.action('tell').disabled, false);
      env.at(stop.gather.targetAtMs); controller.update(); env.click('gather');
      assert.ok(env.root.querySelector('.g6-feedback-word').textContent.includes(en ? 'raise flag' : 'giơ cờ'));
      assert.equal(env.action('gather').disabled, true);
      env.click('tell'); assert.equal(leaf(env, 'reading').textContent, en ? 'Choose an unlocked card from your Notebook' : 'Chọn một thẻ trong Sổ đã mở');
      assert.equal(env.doc.activeElement, env.action('story-0'));
      env.at(stop.story.scheduledMs - 1); controller.update(); env.key('keydown', 'Digit1');
      assert.equal(env.log.length, 3); assert.equal(leaf(env, 'reading').textContent, en ? 'Choose an unlocked card from your Notebook' : 'Chọn một thẻ trong Sổ đã mở');
      env.at(stop.story.targetAtMs); controller.update(); env.key('keydown', 'Digit1');
      assert.equal(env.log.at(-1).kind, 'story'); assert.equal(leaf(env, 'reading').textContent, rows[stop.story.cards[0].id].body[lang]);
      env.at(stop.done.targetAtMs - 1); controller.update(); env.key('keydown', 'Enter');
      assert.equal(env.action('next').disabled, true); assert.equal(controller.inspect().stop, 0);
      env.at(stop.done.targetAtMs); controller.update(); assert.equal(env.action('next').disabled, false); env.click('next');
      assert.equal(controller.inspect().stop, 1);
      assert.ok(env.root.querySelector('.g6-feedback-word').textContent.includes(en ? 'stop' : 'điểm'));
      assert.equal(env.root.querySelector('[data-service-slot="step"]').textContent, `${en ? 'Stop' : 'Điểm'} 2/${task.stops.length}`);
    } finally { controller.dispose(); }
  }
});

test('NX237 late tourist status and owned ARIA follow the same deterministic simulation', () => {
  const task = structuredClone(makeTask());
  task.tourists.forEach((tourist, index) => { tourist.position = { ...task.origin, x: task.origin.x + (index === 0 ? 100 : 0), y: 1 }; tourist.offset = { x: 0, z: 0 }; });
  task.sim.cues = task.tourists.map(tourist => ({ id: `hold:${tourist.id}`, touristId: tourist.id, scheduledMs: 0, pauseMs: 100000 }));
  for (const lang of ['vi', 'en']) {
    const env = envFor(task, lang), controller = mountGuide(env.options);
    try {
      env.at(19999); controller.update(); assert.deepEqual(controller.inspect().simulation.lostIds, []);
      env.at(20000); controller.update(); assert.deepEqual(controller.inspect().simulation.lostIds, [task.tourists[0].id]);
      assert.equal(leaf(env, 'status').textContent, lang === 'en' ? `Group 0/${task.tourists.length} · Ring 6 m · Gather ≤8 s · A tourist is lost` : `Đoàn 0/${task.tourists.length} · Vòng 6 m · Gom ≤8 s · Có khách lạc`);
      assert.equal(leaf(env, 'tourist').getAttribute('aria-label'), lang === 'en' ? 'Tourist 1 · Lost' : 'Khách 1 · Lạc đoàn');
      assert.equal(leaf(env, 'ring').getAttribute('data-cohesive'), 'false');
      assert.equal(leaf(env, 'tourist').getAttribute('data-lost'), 'true'); assert.deepEqual(env.log, []);
    } finally { controller.dispose(); }
  }
});

test('NX237 authored story/question/tasting copy and identical keyboard/touch logs replay in VI and EN', () => {
  const tables = loadTables();
  for (const [rank, gameHour] of [['hoc_viec', 12], ['tho_ca', 12], ['tho_ca', 23]]) {
    const task = makeTask('nx237:replay', rank, { gameHour }), before = JSON.stringify(task), runs = [];
    for (const lang of ['vi', 'en']) for (const mode of ['keyboard', 'touch']) {
      const env = envFor(task, lang), controller = mountGuide(env.options), plan = controller.qaPlan({ input: mode });
      try {
        assert.equal(Object.isFrozen(controller), true);
        assert.deepEqual(Object.keys(controller).sort(), ['dispose', 'inspect', 'qaPlan', 'setSettings', 'update']);
        assert.deepEqual(Object.keys(controller.inspect()).sort(), ['completed', 'disposed', 'recorded', 'simulation', 'stop']);
        assert.equal(Array.isArray(plan), true);
        assert.deepEqual(plan.map(action => action.waitForLogCount), Array.from({ length: plan.length }, (_, index) => index + 1));
        play(env, controller, plan, mode, (action, phase) => {
          const index = phase === 'before' ? controller.inspect().stop : env.log.at(-1)?.payload.stop, stop = task.stops[index];
          if (phase === 'before' && stop && action.code === 'Enter') assert.equal(env.action('next').textContent,
            lang === 'en' ? index === task.stops.length - 1 ? 'End tour · Enter' : 'Finish stop · Enter' : index === task.stops.length - 1 ? 'Kết tour · Enter' : 'Xong điểm · Enter');
          if (!/^Digit/.test(action.code)) return;
          const event = phase === 'after' ? env.log.at(-1) : null;
          const tasting = action.selector.includes('taste-'), question = action.selector.includes('answer-');
          const offered = tasting ? stop.tasting.cards : question ? stop.question.choices : stop.story.cards;
          if (phase === 'before') {
            assert.equal(leaf(env, 'story-title').textContent, tasting ? lang === 'en' ? 'Tasting stop · unlocked Notebook dishes' : 'Điểm nếm · món trong Sổ đã mở' : question ? `${lang === 'en' ? 'Question' : 'Câu hỏi'} · ${stop.question.title[lang]}` : lang === 'en' ? 'Stories in your Notebook' : 'Chuyện trong Sổ của bạn');
            const cards = leaf(env, 'cards').querySelectorAll('button');
            assert.deepEqual(cards.map(card => card.getAttribute('data-so-id')), offered.map(row => row.id));
            assert.deepEqual(cards.map(card => card.textContent), offered.map((row, i) => `${i + 1} · ${tasting ? row.title[lang] : question ? row.fact[lang] : rows[row.id].title[lang]}`));
          } else {
            const row = offered.find(row => row.id === event.payload.id);
            assert.equal(leaf(env, 'reading').textContent, tasting ? rows[row.id].taste[lang] : question ? row.fact[lang] : rows[row.id].body[lang]);
          }
        });
        assert.equal(env.finished, 1); assert.equal(controller.inspect().completed, true); assert.equal(controller.inspect().disposed, true);
        assert.equal(env.root.children.length, 0);
        const score = scoreLog(tables.jobs, guidePlugin, env.log, task); assert.equal(score.valid, true, JSON.stringify(score)); assert.equal(score.quality, 1.25);
        for (const event of env.log) assert.ok(Buffer.byteLength(JSON.stringify(event)) <= task.logLimits.eventBytes);
        runs.push({ log: JSON.stringify(env.log), score });
        assert.deepEqual(env.clean.sort(), ['camera', 'guide_flag', 'hand_megaphone_d4', 'scene', 'sfx', 'stop_marker', 'tourist_n1_group'].sort());
      } finally { controller.dispose(); }
    }
    for (const run of runs) assert.deepEqual(run, runs[0]);
    assert.equal(JSON.stringify(task), before);
  }
});

test('NX237 unavailable or missing language counterparts stay labelled and never expose encoded card IDs', () => {
  const task = makeTask(), stop = task.stops[0];
  for (const text of [undefined, { get: () => null }, { get: id => ({ ...prose.get(id), title: { vi: 'Tên chuyện thử' }, body: { vi: 'Nội dung thử.' } }) }]) {
    const env = environment(task, { lang: 'en', prose: text }), controller = mountGuide(env.options);
    try {
      assert.equal(env.action('story-0').textContent, '1 · Story unavailable');
      assert.equal(leaf(env, 'cards').textContent.includes('so.'), false);
      arrive(env, controller, stop); env.at(stop.story.targetAtMs); controller.update(); env.click('story-0');
      assert.equal(leaf(env, 'reading').textContent, 'Story unavailable');
      assert.equal(env.log.at(-1).payload.id, stop.story.cards[0].id);
    } finally { controller.dispose(); }
  }
  const env = envFor(task, 'vi', { get: () => ({ title: { vi: 'Tên chuyện thử' }, body: { vi: 'Nội dung thử.' } }) }), controller = mountGuide(env.options);
  try {
    assert.equal(env.action('story-0').textContent, '1 · Tên chuyện thử');
    arrive(env, controller, stop); env.at(stop.story.targetAtMs); controller.update(); env.click('story-0'); assert.equal(leaf(env, 'reading').textContent, 'Nội dung thử.');
  } finally { controller.dispose(); }
  const fallbackTask = makeTask('nx237:fallbacks', 'hoc_viec', { soUnlocked: ['so.stories.cc01'] }), fallbackStop = fallbackTask.stops[0];
  for (const field of ['guideFact', 'title']) for (const lang of ['vi', 'en']) {
    const value = rows['so.stories.cc01'][field];
    const env = envFor(fallbackTask, lang, { get: () => ({ [field]: value }) }), controller = mountGuide(env.options);
    try {
      arrive(env, controller, fallbackStop); env.at(fallbackStop.story.targetAtMs); controller.update(); env.click('story-0');
      assert.equal(leaf(env, 'reading').textContent, value[lang]);
    } finally { controller.dispose(); }
  }
});

test('NX237 locked Notebook cards stay absent and empty-stop cues retain their language', () => {
  const task = makeTask('nx237:locked', 'hoc_viec', { soUnlocked: [] });
  for (const lang of ['vi', 'en']) {
    const env = envFor(task, lang, { get() { throw Error('locked prose read'); } }), controller = mountGuide(env.options);
    try {
      assert.equal(leaf(env, 'cards').children.length, 0); assert.equal(env.action('tell').disabled, true);
      assert.equal(leaf(env, 'story-title').textContent, lang === 'en' ? 'Stop · enjoy the streets with the group' : 'Điểm dừng · ngắm phố cùng đoàn');
      assert.equal(leaf(env, 'reading').textContent, lang === 'en' ? 'No unlocked stories for this stop yet' : 'Chưa có chuyện đã mở cho điểm này');
      env.key('keydown', 'KeyE');
      assert.equal(leaf(env, 'reading').textContent, lang === 'en' ? 'No unlocked stories for this stop yet' : 'Chưa có chuyện đã mở cho điểm này');
      arrive(env, controller, task.stops[0]);
      assert.equal(leaf(env, 'hint').textContent, lang === 'en' ? 'Gather the group and enjoy the streets together' : 'Gom đoàn và cùng ngắm phố');
      env.at(task.stops[0].walk.endAtMs + 20000); controller.update(); env.key('keydown', 'Digit1'); assert.equal(env.log.length, 2);
    } finally { controller.dispose(); }
  }
});

test('NX237 unknown route/name and missing question/tasting counterparts use safe view fallbacks', () => {
  const task = structuredClone(makeTask('nx237:unknown', 'tho_ca'));
  task.variant = 'future_route'; task.stops[0].name = { vi: 'Tên điểm thử' };
  for (const stop of task.stops) {
    if (stop.question) { delete stop.question.title.en; for (const row of stop.question.choices) delete row.fact.en; }
    if (stop.tasting) for (const row of stop.tasting.cards) delete row.title.en;
  }
  const env = envFor(task, 'en', { get: id => { const row = prose.get(id); if (row?.taste) delete row.taste.en; return row; } }), controller = mountGuide(env.options);
  try {
    assert.equal(leaf(env, 'itinerary').querySelector('strong').textContent, 'Stop name unavailable · Route unavailable');
    let questions = 0, tastings = 0;
    play(env, controller, controller.qaPlan(), 'keyboard', (action, phase) => {
      if (action.selector?.includes('answer-')) {
        if (phase === 'before') {
          assert.equal(leaf(env, 'story-title').textContent, 'Question · Title unavailable');
          assert.equal(env.action('answer-0').textContent, '1 · Fact unavailable'); questions++;
        } else assert.equal(leaf(env, 'reading').textContent, 'Fact unavailable');
      }
      if (action.selector?.includes('taste-')) {
        if (phase === 'before') { assert.equal(env.action('taste-0').textContent, '1 · Dish name unavailable'); tastings++; }
        else assert.equal(leaf(env, 'reading').textContent, 'Tasting notes unavailable');
      }
    });
    assert.ok(questions > 0); assert.ok(tastings > 0);
  } finally { controller.dispose(); }
});

test('NX237 proper Hải Phòng and NPC names remain exact in the authored language fields', () => {
  const task = makeTask('nx237:names', 'hoc_viec', { soUnlocked: ['so.stories.cc01'] });
  const env = envFor(task), controller = mountGuide(env.options);
  try {
    arrive(env, controller, task.stops[0]); env.at(task.stops[0].story.targetAtMs); controller.update(); env.click('story-0');
    assert.equal(leaf(env, 'reading').textContent, rows['so.stories.cc01'].body.en);
    for (const name of ['Hải Phòng', 'Lê Chân', 'Đền Nghè']) assert.ok(leaf(env, 'reading').textContent.includes(name));
  } finally { controller.dispose(); }
  // Port-authored labels, including placeholders and units, are opaque display data.
  const names = 'Hải Phòng · Cô Nụ · Bánh đa cua · cá rô · {n} · 2.5 m';
  for (const lang of ['vi', 'en']) {
    const env = envFor(task, lang, { get: () => ({ title: { vi: names, en: names }, body: { vi: names, en: names } }) }), controller = mountGuide(env.options);
    try {
      assert.equal(env.action('story-0').textContent, `1 · ${names}`);
      arrive(env, controller, task.stops[0]); env.at(task.stops[0].story.targetAtMs); controller.update(); env.click('story-0');
      assert.equal(leaf(env, 'reading').textContent, names);
    } finally { controller.dispose(); }
  }
});

test('NX237 disposal, cancellation and expiry remove inputs and release ports exactly once', () => {
  for (const exit of ['dispose', 'cancel', 'expire']) {
    const task = makeTask(), env = envFor(task), controller = mountGuide(env.options), walk = env.action('walk'), card = env.action('story-0');
    env.at(task.stops[0].walk.startAtMs); controller.update(); env.key('keydown', 'KeyW');
    if (exit === 'dispose') controller.dispose();
    if (exit === 'cancel') env.key('keydown', 'Escape');
    if (exit === 'expire') { env.at(task.maxDurationMs + 1); controller.update(); }
    const snapshot = JSON.stringify(env.log); controller.dispose(); controller.dispose(); controller.update();
    env.key('keyup', 'KeyW'); env.key('keydown', 'Space'); env.key('keydown', 'Digit1');
    walk.dispatchEvent({ type: 'pointerdown', pointerId: 1 }); card.dispatchEvent({ type: 'click' });
    assert.equal(JSON.stringify(env.log), snapshot); assert.equal(controller.inspect().disposed, true);
    assert.equal(env.root.children.length, 0); assert.equal(env.cancelled, exit === 'cancel' ? 1 : 0); assert.equal(env.finished, 0);
    assert.equal([...env.root.listeners.values()].reduce((total, listeners) => total + listeners.size, 0), 0);
    assert.deepEqual(env.clean.sort(), ['camera', 'guide_flag', 'hand_megaphone_d4', 'scene', 'sfx', 'stop_marker', 'tourist_n1_group'].sort());
  }
});

test('NX237 unchanged real service caller forwards en, with existing aliases, slots and actions', () => {
  assert.equal(mount, mountGuide); assert.equal(serviceMiniGames.huong_dan, mountGuide);
  const integration = fs.readFileSync(new URL('../../js/v2/integration/jobs.js', import.meta.url), 'utf8');
  assert.match(integration, /lang=doc\?\.documentElement\?\.lang==='en'\?'en':'vi'/);
  assert.match(integration, /const common=\{enabled:true,root,task,kit,tables,lang/);
  assert.match(integration, /mountServiceJob\(\{\.\.\.serviceMount,\.\.\.common/);
  const task = makeTask(), env = envFor(task), controller = mountServiceJob({ ...env.options, enabled: true, jobId: task.jobId });
  try {
    assert.equal(env.action('gather').textContent, 'Gather group · Space'); assert.equal(env.action('next').textContent, 'Finish stop · Enter');
    assert.deepEqual(env.root.querySelectorAll('[data-service-slot]').map(node => node.getAttribute('data-service-slot')).sort(), ['jobChip', 'leave', 'quality', 'step', 'timer']);
    assert.deepEqual(env.root.querySelectorAll('[data-service-action]').map(node => node.getAttribute('data-service-action')).sort(),
      ['cancel', 'left-handed', 'tap-to-hold', 'walk', 'gather', 'pace', 'tell', 'next', ...task.stops[0].story.cards.map((_, index) => `story-${index}`)].sort());
  } finally { controller.dispose(); }
});
