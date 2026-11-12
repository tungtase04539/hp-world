import { createServiceFrame } from './frame.js';
import { gradeTap } from '../../shared/v2/jobs/service/rhythm.js';
import { musicianPlugin } from '../../shared/v2/jobs/service/musician.js';

// Leaf-owned display copy only. Task IDs, input envelopes and frame feedback
// stay on their existing contracts; the shared frame selects its own copy.
const COPY = Object.freeze({
  stage: { vi: 'Sân nhạc đường phố', en: 'Street music stage' },
  instruction: { vi: 'Gõ khi dấu nhịp chạm vạch giữa', en: 'Tap when the beat marker reaches the center line' },
  tolerances: { vi: 'Chuẩn ±{perfect} ms · Khá ±{good} ms', en: 'Perfect ±{perfect} ms · Good ±{good} ms' },
  laneLeft: { vi: 'Trái · F', en: 'Left · F' },
  laneRight: { vi: 'Phải · J', en: 'Right · J' },
  laneOther: { vi: 'Làn {n}', en: 'Lane {n}' },
  tapLeft: { vi: 'Gõ trái · F', en: 'Tap left · F' },
  tapRight: { vi: 'Gõ phải · J', en: 'Tap right · J' },
  tapOther: { vi: 'Gõ làn {n}', en: 'Tap lane {n}' },
  prepareLeft: { vi: 'Chuẩn bị trái · F · gõ ở vạch giữa', en: 'Prepare left · F · tap at the center line' },
  prepareRight: { vi: 'Chuẩn bị phải · J · gõ ở vạch giữa', en: 'Prepare right · J · tap at the center line' },
  prepareOther: { vi: 'Chuẩn bị làn {n} · gõ ở vạch giữa', en: 'Prepare lane {n} · tap at the center line' },
  step: { vi: 'Nhịp {done}/{total}', en: 'Beat {done}/{total}' },
  done: { vi: 'Xong ca · chờ kết quả', en: 'Shift complete · waiting for results' },
  next: { vi: 'Nhịp kế sau {seconds} s', en: 'Next beat in {seconds} s' },
  ready: { vi: 'Cất đàn để kết thúc ca', en: 'Put away your instrument to finish the shift' },
  finishing: { vi: 'Chuẩn bị cất đàn', en: 'Prepare to put away your instrument' },
  complete: { vi: 'Cất đàn · Enter', en: 'Put away instrument · Enter' },
  cuedComplete: { vi: 'Sắp cất đàn · Enter', en: 'Almost time to finish · Enter' },
});

// Original vector art: a street performer with a wooden six-string instrument.
// No external image, font, asset request or private animation clock is needed.
function createPerformer(doc) {
  const svg = (tag, attrs, ...children) => {
    const node = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children); return node;
  };
  const path = (d, className, attrs = {}) => svg('path', { d, class: className, ...attrs });
  const neck = svg('g', { transform: 'rotate(-28 147 124)' },
    svg('rect', { x: 159, y: 115, width: 67, height: 13, rx: 3, class: 'g6-art-neck' }),
    path('M222 114 L241 111 Q246 121 242 132 L222 129 Z', 'g6-art-wood'),
    path('M227 111 V108 M236 110 V107 M229 131 V135 M238 132 V136', 'g6-art-detail'),
    path('M190 116 V127 M199 116 V127 M208 116 V127 M217 116 V127', 'g6-art-fret'));
  const instrument = svg('g', { class: 'g6-musician-instrument' }, neck,
    path('M125 101 C140 89 156 96 158 107 C158 115 174 117 173 134 C172 155 148 169 126 158 C111 151 109 136 114 125 C119 117 114 109 125 101 Z', 'g6-art-wood'),
    path('M123 108 C128 102 136 102 140 104 M124 149 Q145 160 162 141', 'g6-art-wood-grain'),
    svg('circle', { cx: 144, cy: 124, r: 10, class: 'g6-art-sound-rim' }),
    svg('circle', { cx: 144, cy: 124, r: 6, class: 'g6-art-sound-hole' }),
    path('M126 140 L222 75 M128 143 L224 78 M130 146 L226 81', 'g6-art-strings'),
    path('M124 137 L131 150', 'g6-art-bridge'));
  return svg('svg', { viewBox: '0 0 300 216', focusable: 'false', 'aria-hidden': 'true' },
    svg('ellipse', { cx: 146, cy: 204, rx: 69, ry: 5, class: 'g6-art-ground' }),
    svg('g', { class: 'g6-musician-body' },
      path('M123 136 L143 139 L137 169 L125 197 L110 194 L118 166 Z', 'g6-art-trousers'),
      path('M142 138 L160 136 L163 166 L178 194 L164 201 L147 172 Z', 'g6-art-trousers'),
      path('M110 191 L125 195 L124 204 L99 204 Q98 198 110 191 Z', 'g6-art-shoes'),
      path('M163 195 L177 190 L189 199 Q193 204 185 205 L166 205 Z', 'g6-art-shoes'),
      path('M123 67 Q143 59 160 72 L169 114 L157 144 Q141 151 119 139 L114 95 Z', 'g6-art-shirt'),
      path('M131 59 L147 60 L148 76 Q138 83 129 72 Z', 'g6-art-skin'),
      svg('g', { class: 'g6-musician-head' },
        path('M120 32 Q124 16 142 18 Q159 20 160 38 L155 58 Q148 71 135 65 L123 54 Z', 'g6-art-skin'),
        path('M120 43 Q110 28 122 17 Q138 4 157 17 Q167 24 160 38 L151 30 L142 32 L134 26 L127 34 L127 45 Z', 'g6-art-hair'),
        path('M124 43 Q116 38 117 47 Q118 53 125 52', 'g6-art-skin'),
        path('M140 42 L142 42 M153 42 L155 42 M147 43 L146 50 L150 50 M140 56 Q146 60 152 55', 'g6-art-detail')),
      path('M128 70 L139 78 L149 70 L155 80 L141 88 L124 79 Z', 'g6-art-scarf'),
      path('M140 84 L149 84 L156 105 L146 100 Z', 'g6-art-scarf'),
      path('M151 78 L166 115 L158 138', 'g6-art-strap'),
      svg('g', { class: 'g6-musician-arm-left' },
        path('M156 77 Q173 78 178 94 L191 102 L185 113 L166 103 L155 94', 'g6-art-shirt'),
        path('M185 103 L204 92 Q209 85 213 88 L212 94 Q220 93 220 98 Q215 104 205 106 L190 114 Z', 'g6-art-skin')),
      instrument,
      svg('g', { class: 'g6-musician-arm-right' },
        path('M122 76 Q108 75 104 90 L100 108 L112 116 L126 95', 'g6-art-shirt'),
        path('M101 106 Q97 119 108 127 L134 138 Q145 142 148 136 Q148 131 137 128 L116 115 L115 110 Z', 'g6-art-skin'),
        path('M137 131 L141 136 M132 133 L136 139', 'g6-art-detail'))));
}

export function mountMusician(options) {
  const { root, task, clock, runner, input } = options || {};
  if (task?.kind !== 'service_task' || task.jobId !== 'nghe_si' || !Array.isArray(task.stimuli)) throw new TypeError('invalid_musician_task');
  const lang = options.lang === 'en' ? 'en' : 'vi';
  const numbers = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 20 });
  const copy = (key, values = {}) => COPY[key][lang].replace(/\{([a-z]+)\}/g, (_match, name) => String(values[name] ?? ''));
  const laneCopy = (lane, left, right, other) => copy(lane === 0 ? left : lane === 1 ? right : other, { n: numbers.format(lane + 1) });
  const frame = createServiceFrame(options), doc = root.ownerDocument;
  const make = (tag, name, text) => { const el = doc.createElement(tag); el.className = name; if (text !== undefined) el.textContent = text; return el; };
  const stage = make('div', 'g6-musician-stage');
  stage.setAttribute('lang', lang);
  const provisional = make('p', 'g6-provisional', copy('stage'));
  const figure = make('div', 'g6-musician-figure'); figure.setAttribute('aria-hidden', 'true');
  figure.append(createPerformer(doc));
  const instruction = make('p', 'g6-instruction', copy('instruction'));
  const toleranceText = make('p', 'g6-tolerances');
  const limit = grade => task.tolerances[grade].predicates.find(p => p.metric === 'timingErrorMs' && p.op === 'abs_lte').value;
  toleranceText.textContent = copy('tolerances', { perfect: numbers.format(limit('perfect')), good: numbers.format(limit('good')) });
  stage.append(provisional, figure, instruction, toleranceText);
  const lanes = make('div', 'g6-rhythm-lanes'), controls = make('div', 'g6-controls');
  const laneNodes = [], buttons = [], localLog = [], seen = new Set();
  let completed = false, lastInputMs = -1, active = null, playedAtMs = -Infinity, playedLane = 0;
  for (let lane = 0; lane < task.lanes; lane++) {
    const node = make('div', 'g6-rhythm-lane'), label = make('span', 'g6-lane-label', laneCopy(lane, 'laneLeft', 'laneRight', 'laneOther')), marker = make('span', 'g6-rhythm-marker');
    node.setAttribute('data-lane', String(lane)); marker.setAttribute('aria-hidden', 'true'); node.append(label, marker); lanes.append(node); laneNodes.push({ node, marker });
    const button = make('button', 'g6-action', laneCopy(lane, 'tapLeft', 'tapRight', 'tapOther')); button.type = 'button'; button.setAttribute('data-service-action', `lane-${lane}`); controls.append(button); buttons.push(button);
    frame.listen(button, 'click', () => tap(lane));
  }
  const finish = make('button', 'g6-secondary g6-complete', copy('complete')); finish.type = 'button'; finish.setAttribute('data-service-action', 'complete');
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
    playedAtMs = lastInputMs; playedLane = lane;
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
    figure.setAttribute('data-pose', !frame.settings.reducedMotion && now - playedAtMs < 320 ? (playedLane ? 'right' : 'left') : 'rest');
    active = task.stimuli.find(b => !seen.has(b.id) && now >= b.scheduledMs && now <= b.deadlineMs) || null;
    const next = task.stimuli.find(b => !seen.has(b.id) && b.targetAtMs >= now);
    frame.setStep(copy('step', { done: numbers.format(seen.size), total: numbers.format(task.stimuli.length) }));
    instruction.textContent = completed ? copy('done') : active ? laneCopy(active.lane, 'prepareLeft', 'prepareRight', 'prepareOther') : next ? copy('next', { seconds: numbers.format(Math.ceil((next.targetAtMs - now) / 1000)) }) : now >= task.durationMs ? copy('ready') : copy('finishing');
    for (const [lane, { node, marker }] of laneNodes.entries()) {
      const isActive = active?.lane === lane;
      node.setAttribute('data-active', String(isActive)); marker.hidden = !isActive;
      if (isActive) marker.style.left = `${Math.max(0, Math.min(100, 50 * (now - active.scheduledMs) / (active.targetAtMs - active.scheduledMs)))}%`;
      buttons[lane].disabled = completed;
    }
    finish.setAttribute('data-cued', String(now >= task.completion.scheduledMs));
    finish.textContent = copy(!completed && now >= task.completion.scheduledMs && now < task.durationMs ? 'cuedComplete' : 'complete');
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
