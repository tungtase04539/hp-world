import { createServiceFrame } from './frame.js';
import { gradeTap } from '../../shared/v2/jobs/service/rhythm.js';
import { musicianPlugin } from '../../shared/v2/jobs/service/musician.js';

export function mountMusician(options) {
  const { root, task, clock, runner, input } = options || {};
  if (task?.kind !== 'service_task' || task.jobId !== 'nghe_si' || !Array.isArray(task.stimuli)) throw new TypeError('invalid_musician_task');
  const frame = createServiceFrame(options), doc = root.ownerDocument;
  const make = (tag, name, text) => { const el = doc.createElement(tag); el.className = name; if (text !== undefined) el.textContent = text; return el; };
  const stage = make('div', 'g6-musician-stage');
  const provisional = make('p', 'g6-provisional', 'Bản thử · sân nhạc hình khối');
  const figure = make('div', 'g6-musician-figure'); figure.setAttribute('aria-hidden', 'true');
  const instruction = make('p', 'g6-instruction', 'Gõ khi dấu nhịp chạm vạch giữa');
  const toleranceText = make('p', 'g6-tolerances');
  const limit = grade => task.tolerances[grade].predicates.find(p => p.metric === 'timingErrorMs' && p.op === 'abs_lte').value;
  toleranceText.textContent = `Chuẩn ±${limit('perfect')} ms · Khá ±${limit('good')} ms`;
  stage.append(provisional, figure, instruction, toleranceText);
  const lanes = make('div', 'g6-rhythm-lanes'), controls = make('div', 'g6-controls');
  const laneNodes = [], buttons = [], localLog = [], seen = new Set();
  let completed = false, lastInputMs = -1, active = null;
  for (let lane = 0; lane < task.lanes; lane++) {
    const node = make('div', 'g6-rhythm-lane'), label = make('span', 'g6-lane-label', lane ? 'Phải · J' : 'Trái · F'), marker = make('span', 'g6-rhythm-marker');
    node.setAttribute('data-lane', String(lane)); marker.setAttribute('aria-hidden', 'true'); node.append(label, marker); lanes.append(node); laneNodes.push({ node, marker });
    const button = make('button', 'g6-action', lane ? 'Gõ phải · J' : 'Gõ trái · F'); button.type = 'button'; button.setAttribute('data-service-action', `lane-${lane}`); controls.append(button); buttons.push(button);
    frame.listen(button, 'click', () => tap(lane));
  }
  const finish = make('button', 'g6-secondary g6-complete', 'Cất đàn · Enter'); finish.type = 'button'; finish.setAttribute('data-service-action', 'complete');
  frame.listen(finish, 'click', complete); stage.append(lanes, controls, finish); frame.body.append(stage);
  function record(kind, payload, stimulus) {
    const atMs = clock.now();
    if (!Number.isFinite(atMs) || atMs <= lastInputMs || atMs < stimulus.scheduledMs || atMs > task.maxDurationMs) return false;
    const event = { atMs, reactionMs: atMs - stimulus.scheduledMs, kind, payload };
    runner.record(event); localLog.push(event); lastInputMs = atMs;
    return true;
  }
  function tap(lane) {
    if (frame.disposed || completed) return;
    update();
    if (!active) { frame.feedback('miss'); return; }
    const beat = active;
    if (!record('tap', { beatId: beat.id, lane }, beat)) return;
    seen.add(beat.id);
    frame.feedback(lane === beat.lane ? gradeTap(clock.now() - beat.targetAtMs, task.tolerances) : 'miss');
    const scored = musicianPlugin.score(localLog, task); if (Number.isFinite(scored.quality)) frame.setQuality(scored.quality);
    update();
  }
  function complete() {
    if (frame.disposed || completed || clock.now() < task.durationMs) return;
    if (!record('complete', {}, task.completion)) return;
    completed = true; frame.feedback('task_done'); update(); runner.finish();
  }
  const keyboard = input?.target || root;
  root.tabIndex = 0;
  frame.listen(keyboard, 'keydown', e => {
    if (e.repeat) return;
    if (e.code === 'Escape') { e.preventDefault(); frame.cancel(); }
    else if (['KeyF', 'KeyJ', 'Space'].includes(e.code)) { e.preventDefault(); tap(e.code === 'KeyJ' ? 1 : e.code === 'KeyF' ? 0 : active?.lane ?? 0); }
    else if (e.code === 'Enter') { e.preventDefault(); complete(); }
  });
  function update() {
    if (frame.disposed) return;
    const now = clock.now(); frame.update(now);
    active = task.stimuli.find(b => !seen.has(b.id) && now >= b.scheduledMs && now <= b.deadlineMs) || null;
    const next = task.stimuli.find(b => !seen.has(b.id) && b.targetAtMs >= now);
    frame.setStep(`Nhịp ${seen.size}/${task.stimuli.length}`);
    instruction.textContent = completed ? 'Xong ca · chờ kết quả' : active ? `Chuẩn bị ${active.lane ? 'phải · J' : 'trái · F'} · gõ ở vạch giữa` : next ? `Nhịp kế sau ${Math.ceil((next.targetAtMs - now) / 1000)} s` : now >= task.durationMs ? 'Cất đàn để kết thúc ca' : 'Chuẩn bị cất đàn';
    for (const [lane, { node, marker }] of laneNodes.entries()) {
      const isActive = active?.lane === lane;
      node.setAttribute('data-active', String(isActive)); marker.hidden = !isActive;
      if (isActive) marker.style.left = `${Math.max(0, Math.min(100, 50 * (now - active.scheduledMs) / (active.targetAtMs - active.scheduledMs)))}%`;
      buttons[lane].disabled = completed;
    }
    finish.setAttribute('data-cued', String(now >= task.completion.scheduledMs));
    finish.textContent = !completed && now >= task.completion.scheduledMs && now < task.durationMs ? 'Sắp cất đàn · Enter' : 'Cất đàn · Enter';
    finish.disabled = completed || now < task.durationMs;
  }
  update(); root.focus?.();
  return Object.freeze({ update, dispose: frame.dispose, setSettings: frame.setSettings,
    inspect: () => ({ disposed: frame.disposed, completed, recorded: localLog.length, activeBeatId: active?.id || null }),
    // QA plan describes UI actions only. The driver must advance the injected
    // clock, show each cue, then use real keyboard/touch dispatch in the browser.
    qaPlan({ input: mode = 'keyboard' } = {}) {
      return [...task.stimuli.map((b, i) => ({ cueAtMs: b.scheduledMs, atMs: b.targetAtMs, type: mode === 'keyboard' ? 'key' : 'tap', code: b.lane ? 'KeyJ' : 'KeyF', selector: `[data-service-action="lane-${b.lane}"]`, waitForLogCount: i + 1 })),
        { cueAtMs: task.completion.scheduledMs, atMs: task.completion.targetAtMs, type: mode === 'keyboard' ? 'key' : 'tap', code: 'Enter', selector: '[data-service-action="complete"]', waitForLogCount: task.stimuli.length + 1 }];
    },
  });
}

export { mountMusician as mount };
