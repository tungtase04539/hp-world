import { createServiceFrame } from './frame.js';
import { guidePlugin } from '../../shared/v2/jobs/service/guide.js';
import { tourSim } from '../../shared/v2/jobs/service/tour_sim.js';

export function mountGuide(options) {
  const { root, task, runner, clock, scene, camera, assets, prose } = options || {};
  if (task?.kind !== 'service_task' || task.jobId !== 'huong_dan' || !Array.isArray(task.stops)) throw new TypeError('invalid_guide_mount');
  const frame = createServiceFrame(options), doc = root.ownerDocument;
  frame.element.className += ' g6-guide-frame';
  if (!doc.head.querySelector('[data-g6-guide-css]')) {
    const link = doc.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('../../../css/v2/service_guide.css', import.meta.url).href; link.setAttribute('data-g6-guide-css', ''); doc.head.append(link);
  }
  const make = (tag, cls, text) => { const e = doc.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (action, cls, text, fn) => { const b = make('button', cls, text); b.type = 'button'; b.setAttribute('data-service-action', action); frame.listen(b, 'click', fn); return b; };
  const overlay = make('div', 'g6-guide-overlay'), itinerary = make('section', 'g6-guide-itinerary'), location = make('strong', ''), status = make('p', 'g6-guide-status'), hint = make('p', 'g6-guide-hint');
  itinerary.append(location, status, hint);
  const ring = make('div', 'g6-guide-ring'), ringWord = make('span', 'g6-guide-ring-word', `Vòng ${task.parameters.ring.radiusM} m`), dots = make('div', 'g6-guide-tourists'); ring.append(ringWord, dots);
  const storyPanel = make('section', 'g6-guide-story-panel'), storyTitle = make('strong', 'g6-guide-story-title'), cards = make('div', 'g6-guide-cards'), reading = make('p', 'g6-guide-reading'); storyPanel.append(storyTitle, cards, reading);
  const controls = make('div', 'g6-guide-controls'), walk = button('walk', 'g6-action g6-guide-walk', 'Giữ để đi · WASD', () => {}), gather = button('gather', 'g6-action g6-guide-gather', 'Gom đoàn · Space', flag), paceButton = button('pace', 'g6-secondary g6-guide-pace', 'Nhịp vừa · C', cyclePace), tell = button('tell', 'g6-secondary g6-guide-tell', 'Kể · E', showStory), next = button('next', 'g6-secondary g6-guide-next', 'Xong điểm · Enter', done);
  controls.append(walk, gather, paceButton, tell, next); overlay.append(itinerary, ring, storyPanel, controls); frame.body.append(overlay);
  const log = [], seen = new Set(), nodes = task.tourists.map(t => { const e = make('span', 'g6-guide-tourist'); e.setAttribute('aria-label', t.id); dots.append(e); return e; });
  for (const id of ['guide_flag', 'hand_megaphone_d4', 'tourist_n1_group', 'stop_marker']) frame.own(assets?.acquire?.(id));
  let index = 0, previous = -1, started = null, arrived = false, completed = false, pace = 'normal', simulation = null, lastSceneBucket = -1, cardsFor = '';
  const current = () => task.stops[index];
  const payload = stimulusId => ({ stop: index, role: task.role, stimulusId });
  function record(kind, data, stimulus) {
    const atMs = Math.round(clock.now());
    if (frame.disposed || completed || !stimulus || !Number.isSafeInteger(atMs) || atMs <= previous || atMs < stimulus.scheduledMs || atMs > task.maxDurationMs || seen.has(`${index}:${kind}`)) return false;
    const event = { atMs, reactionMs: atMs - stimulus.scheduledMs, kind, payload: data };
    if (new TextEncoder().encode(JSON.stringify(event)).length > task.logLimits.eventBytes) return false;
    runner.record(event); log.push(event); previous = atMs; seen.add(`${index}:${kind}`); return true;
  }
  function start() {
    const s = current(); if (!s || started || frame.disposed || completed) return;
    if (record('walk_start', { ...payload(s.walk.id), pace }, s.walk)) { started = log.at(-1); update(); }
  }
  function end() {
    const s = current(); if (!s || !started || arrived || frame.disposed || completed) return;
    if (record('walk_end', payload(s.walk.id), { scheduledMs: started.atMs })) { arrived = true; frame.feedback('step_done', { step: 'đến điểm' }); update(); }
  }
  frame.bindHold(walk, { onPress: start, onRelease: end, keyCodes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], target: options.input?.target || root });
  function flag() {
    const s = current(); if (!s || !arrived || !record('gather', payload(s.gather.id), s.gather)) return;
    frame.feedback('step_done', { step: 'giơ cờ' }); update();
  }
  function cyclePace() { if (frame.disposed || completed || started) return; pace = pace === 'normal' ? 'slow' : 'normal'; paceButton.textContent = pace === 'normal' ? 'Nhịp vừa · C' : 'Nhịp chậm · C'; }
  function showStory() { if (!frame.disposed) { reading.textContent = 'Chọn một thẻ trong Sổ đã mở'; cards.querySelector('button')?.focus?.(); } }
  function choose(i) {
    const s = current(); if (!s || !arrived) return;
    const tasting = s.tasting && clock.now() >= s.tasting.scheduledMs && !seen.has(`${index}:taste`);
    const question = !tasting && s.question && seen.has(`${index}:story`) && clock.now() >= s.question.scheduledMs && !seen.has(`${index}:answer`);
    const row = tasting ? s.tasting.cards[i] : question ? s.question.choices[i] : s.story?.cards[i]; if (!row) return;
    const cue = tasting ? s.tasting : question ? s.question : s.story;
    if (!record(tasting ? 'taste' : question ? 'answer' : 'story', { ...payload(cue.id), id: row.id }, cue)) return;
    const original = prose?.get?.(row.id);
    reading.textContent = tasting ? original?.taste?.vi || row.title.vi : question ? row.fact.vi : original?.body?.vi || original?.guideFact?.vi || original?.title?.vi || 'Chuyện này chưa hiển thị';
    frame.feedback(tasting ? 'perfect' : question ? row.id === s.question.correctId ? 'perfect' : 'miss' : row.taggedStop ? 'perfect' : row.zone === s.zone ? 'good' : 'miss');
    update();
  }
  function done() {
    const s = current(); if (!s || !arrived || clock.now() < s.done.targetAtMs || !record('stop_done', payload(s.done.id), s.done)) return;
    simulation = tourSim(task, log, Math.round(clock.now()));
    index++; started = null; arrived = false; cardsFor = '';
    if (index === task.stops.length) {
      completed = true; frame.feedback('task_done');
      try { runner.finish(); } finally { frame.dispose(); }
    } else { frame.feedback('step_done', { step: 'điểm' }); update(); }
  }
  root.tabIndex = 0;
  frame.listen(options.input?.target || root, 'keydown', e => {
    if (frame.disposed || completed || e.repeat) return;
    if (e.code === 'Escape') { e.preventDefault(); frame.cancel(); }
    else if (e.code === 'Space') { e.preventDefault(); flag(); }
    else if (e.code === 'KeyC') { e.preventDefault(); cyclePace(); }
    else if (e.code === 'KeyE') { e.preventDefault(); showStory(); }
    else if (e.code === 'Enter') { e.preventDefault(); done(); }
    else if (/^Digit[123]$/.test(e.code)) { e.preventDefault(); choose(Number(e.code.slice(-1)) - 1); }
  });
  function renderCards(s, now) {
    const tasting = s?.tasting && now >= s.tasting.scheduledMs && !seen.has(`${index}:taste`);
    const question = !tasting && s?.question && seen.has(`${index}:story`) && now >= s.question.scheduledMs && !seen.has(`${index}:answer`), key = `${index}:${tasting ? 'taste' : question ? 'answer' : 'story'}`;
    if (cardsFor === key) return; cardsFor = key; cards.replaceChildren();
    const rows = tasting ? s.tasting.cards : question ? s.question.choices : s?.story?.cards || [];
    storyTitle.textContent = tasting ? 'Điểm nếm · món trong Sổ đã mở' : question ? `Câu hỏi · ${s.question.title.vi}` : rows.length ? 'Chuyện trong Sổ của bạn' : 'Điểm dừng · ngắm phố cùng đoàn';
    rows.forEach((row, i) => {
      const original = prose?.get?.(row.id), title = tasting ? row.title.vi : question ? row.fact.vi : original?.title?.vi || row.id;
      const b = button(`${tasting ? 'taste' : question ? 'answer' : 'story'}-${i}`, 'g6-secondary g6-guide-card', `${i + 1} · ${title}`, () => choose(i)); b.setAttribute('data-so-id', row.id); cards.append(b);
    });
    if (!rows.length) reading.textContent = 'Chưa có chuyện đã mở cho điểm này';
  }
  function updateScene(now) {
    if (Math.floor(now / task.sim.stepMs) === lastSceneBucket) return;
    lastSceneBucket = Math.floor(now / task.sim.stepMs);
    const actors = simulation.tourists.map(t => ({ id: t.id, kind: 'npc', position: t.position, size: { x: .6, y: 1.7, z: .6 } }));
    actors.push({ id: 'guide', kind: 'player', position: { ...simulation.leader, y: .9 }, size: { x: .6, y: 1.8, z: .6 } }, { id: 'guide-flag', kind: 'prop', position: { x: simulation.leader.x + .4, y: 1.8, z: simulation.leader.z }, size: { x: .3, y: .9, z: .2 } });
    const s = current(); if (s) actors.push({ id: 'stop-marker', kind: 'prop', position: { x: s.x, y: .05, z: s.z }, size: { x: 2, y: .1, z: 2 } });
    scene?.set?.({ origin: task.origin, actors });
    const angle = -Math.atan2(5, 10), p = simulation.leader;
    camera?.setPose?.({ position: { ...p }, camera: { x: p.x, y: 6, z: p.z + 10, qx: Math.sin(angle / 2), qy: 0, qz: 0, qw: Math.cos(angle / 2), fov: 50 } });
  }
  function update() {
    if (frame.disposed) return;
    if (clock.now() > task.maxDurationMs) { frame.dispose(); return; }
    const now = Math.round(clock.now()); frame.update(clock.now());
    simulation = tourSim(task, log, Math.min(task.maxDurationMs, now)); if (simulation?.ok === false) return;
    const s = current(); frame.setStep(`Điểm ${Math.min(index + 1, task.stops.length)}/${task.stops.length}`);
    location.textContent = `${s?.name.vi || 'Kết tour'} · ${task.variant === 'night' ? 'Tour đêm' : task.variant === 'am_thuc' ? 'Tour ẩm thực' : 'Phố cổ'}`;
    const gatherLimitMs = task.tolerances.gather.perfect.predicates.find(p => p.metric === 'gatherMs').value;
    status.textContent = `Đoàn ${simulation.insideCount}/${task.tourists.length} · Vòng ${task.parameters.ring.radiusM} m · Gom ≤${String(gatherLimitMs / 1000).replace('.', ',')} s${simulation.lostIds.length ? ' · Có khách lạc' : ''}`;
    hint.textContent = !started ? 'Giữ để đi theo tuyến tới mốc' : !arrived ? 'Thả khi tới mốc; giơ cờ gom đoàn' : s?.story ? 'Gom đoàn rồi chọn chuyện đã mở' : 'Gom đoàn và cùng ngắm phố';
    ring.setAttribute('data-cohesive', String(simulation.insideCount === task.tourists.length));
    simulation.tourists.forEach((t, i) => { const radius = task.parameters.ring.radiusM; nodes[i].style.left = `${50 + 35 * (t.position.x - simulation.ringCenter.x) / radius}%`; nodes[i].style.top = `${50 + 35 * (t.position.z - simulation.ringCenter.z) / radius}%`; nodes[i].setAttribute('data-lost', String(t.lost)); });
    gather.disabled = !arrived || seen.has(`${index}:gather`); tell.disabled = !arrived || !s?.story; next.disabled = !arrived || !s || now < s.done.targetAtMs;
    next.textContent = index === task.stops.length - 1 ? 'Kết tour · Enter' : 'Xong điểm · Enter';
    renderCards(s, now); updateScene(now);
    const estimate = guidePlugin.score(log, task); if (estimate.valid) frame.setQuality(estimate.quality);
  }
  update(); root.focus?.();
  return Object.freeze({ update, dispose: frame.dispose, setSettings: frame.setSettings,
    inspect: () => ({ disposed: frame.disposed, completed, recorded: log.length, stop: index, simulation }),
    qaPlan({ input: mode = 'keyboard' } = {}) {
      const plan = []; let count = 0;
      const press = (code, action, atMs, cueAtMs) => plan.push({ atMs, cueAtMs, type: mode === 'keyboard' ? 'key' : 'tap', code, selector: `[data-service-action="${action}"]`, waitForLogCount: ++count });
      for (const s of task.stops) {
        plan.push({ cueAtMs: s.walk.scheduledMs, atMs: s.walk.startAtMs, type: mode === 'keyboard' ? 'keyDown' : 'pointerDown', code: 'KeyW', selector: '[data-service-action="walk"]', pointer: mode === 'touch' ? 'touch' : 'mouse', waitForLogCount: ++count });
        plan.push({ atMs: s.walk.endAtMs, type: mode === 'keyboard' ? 'keyUp' : 'pointerUp', code: 'KeyW', pointer: mode === 'touch' ? 'touch' : 'mouse', waitForLogCount: ++count });
        press('Space', 'gather', s.gather.targetAtMs, s.gather.scheduledMs);
        if (s.story) { const n = Math.max(0, s.story.cards.findIndex(c => c.taggedStop)); press(`Digit${n + 1}`, `story-${n}`, s.story.targetAtMs, s.story.scheduledMs); }
        if (s.question) { const n = s.question.choices.findIndex(c => c.id === s.question.correctId); press(`Digit${n + 1}`, `answer-${n}`, s.question.targetAtMs, s.question.scheduledMs); }
        if (s.tasting) press('Digit1', 'taste-0', s.tasting.targetAtMs, s.tasting.scheduledMs);
        press('Enter', 'next', s.done.targetAtMs, s.done.scheduledMs);
      }
      return plan;
    },
  });
}

export { mountGuide as mount };
