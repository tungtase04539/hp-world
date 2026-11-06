import { createServiceFrame } from './frame.js';
import { marketPlugin, marketProgress, marketCue } from '../../shared/v2/jobs/service/market.js';

export function mountMarket(options) {
  const { root, task, runner, clock, input, scene, assets, sfx } = options || {};
  if (task?.kind !== 'service_task' || task.jobId !== 'ban_hang_cho' || marketPlugin.score([], task).flags.includes('invalid_task')) throw new TypeError('invalid_market_task');
  const rankLabel = { hoc_viec: 'Học việc', tho: 'Thợ', tho_ca: 'Thợ cả', chu: 'Chủ' }[task.rank];
  const frame = createServiceFrame({ ...options, title: 'Bán hàng chợ · ' + rankLabel, cameraPreset: task.cameraPreset }), doc = root.ownerDocument, keyboard = input?.target || root;
  const make = (tag, name, text) => { const el = doc.createElement(tag); el.className = name; if (text !== undefined) el.textContent = text; return el; };
  const button = (action, text, parent, primary = true) => { const el = make('button', primary ? 'g6-action' : 'g6-secondary', text); el.type = 'button'; el.setAttribute('data-service-action', action); parent.append(el); return el; };
  if (!doc.head.querySelector('[data-g6-market-css]')) { const link = make('link', ''); link.rel = 'stylesheet'; link.href = new URL('../../../css/v2/service_market.css', import.meta.url).href; link.setAttribute('data-g6-market-css', ''); doc.head.append(link); }
  for (const prop of task.props) frame.own(assets?.acquire?.(prop.id));
  const actor = (id, kind, x, y, z, sx, sy, sz) => ({ id, kind, position: { x, y, z }, size: { x: sx, y: sy, z: sz } });
  scene?.set?.({ origin: { x: 0, y: 0, z: 0 }, actors: [
    actor('seller', 'player', 0, .9, 1.7, .5, 1.8, .4), actor('customer', 'npc', 0, .9, -1.7, .5, 1.8, .4),
    actor('stall_roof_green_steel_placeholder', 'prop', 0, 2.2, 0, task.stall.widthM, .12, task.stall.depthM),
    ...[-1, 1].flatMap(x => [-1, 1].map(z => actor('stall_leg_' + x + '_' + z, 'prop', x * 1.15, 1.1, z * 1.15, .07, 2.2, .07))),
    ...task.props.map((p, i) => actor('prop_' + p.id, 'prop', -1 + (i % 3), .6, -.5 + Math.floor(i / 3), p.id === 'stall_kit_d3' ? 2.4 : p.dims?.dia || p.dims?.[0] || .4, p.dims?.h || .25, p.id === 'stall_kit_d3' ? 1.2 : p.dims?.[1] || .35)),
    ...task.slots.map((s, i) => actor('good_' + s.id, 'prop', -.8 + (i % 3) * .8, .9, -.4 + Math.floor(i / 3) * .8, .35, .25, .35)),
  ] });
  const gauge = make('aside', 'g6-market-gauge'), appeal = make('div', 'g6-market-appeal'), tolerances = make('div', 'g6-market-tolerances');
  const pct = grade => String(Math.round(task.tolerances.weigh[grade].predicates.find(p => p.metric === 'relativeWeightError').value * 100000) / 1000);
  tolerances.textContent = 'Cân: chuẩn ±' + pct('perfect') + '% · khá ±' + pct('good') + '%'; gauge.setAttribute('data-service-slot', 'gaugeSide'); gauge.append(appeal, tolerances); frame.body.append(gauge);
  const hint = make('div', 'g6-market-hint'), work = make('section', 'g6-market-work'); frame.body.append(hint, work);
  hint.setAttribute('role', 'status'); work.setAttribute('aria-label', 'Sạp thép xanh 2,4 × 2,4 m');
  const display = make('div', 'g6-market-display'), pick = make('label', 'g6-market-picker', 'Hàng'), goodSelect = make('select', '');
  goodSelect.setAttribute('data-service-action', 'goods'); goodSelect.setAttribute('aria-label', 'Chọn hàng để bày');
  for (const good of task.goods) { const opt = make('option', '', good.label); opt.value = good.id; goodSelect.append(opt); }
  goodSelect.value = task.goods[0].id; pick.append(goodSelect); display.append(pick);
  const slots = make('div', 'g6-market-slots'), slotNodes = [];
  for (const slot of task.slots) {
    const cell = button('slot-' + slot.id, 'Ô ' + (slot.id + 1), slots), fresh = make('span', 'g6-market-fresh');
    cell.append(fresh); cell.setAttribute('data-slot', String(slot.id)); slotNodes.push({ cell, fresh });
    frame.listen(cell, 'click', () => place(slot.id));
    frame.listen(cell, 'pointerup', () => { if (dragGood) { place(slot.id, dragGood); dragGood = null; } });
  }
  display.append(slots, make('p', 'g6-market-note', 'Chọn hàng, chạm ô · phím 1–6 · thẻ kéo được'));
  const cards = make('div', 'g6-market-cards');
  for (const good of task.goods) {
    const card = make('span', 'g6-market-card', good.label); card.tabIndex = 0; card.setAttribute('data-good', good.id); card.setAttribute('role', 'option');
    frame.listen(card, 'pointerdown', e => { dragGood = good.id; e.preventDefault(); });
    frame.listen(card, 'keydown', e => { if (['Enter', 'Space'].includes(e.code)) { e.preventDefault(); goodSelect.value = good.id; } });
    cards.append(card);
  }
  display.append(cards);
  const sell = make('div', 'g6-market-sell'), customer = make('strong', 'g6-market-customer'), mood = make('div', 'g6-market-mood'), moodWord = make('span', '');
  const moodSegments = Array.from({ length: task.moodSteps }, () => { const span = make('i', 'g6-market-mood-segment'); mood.append(span); return span; }); mood.append(moodWord);
  const price = make('label', 'g6-market-price', 'Đề nghị trong dải'), slider = make('input', 'g6-market-slider'), priceInput = make('input', 'g6-market-price-input'), priceWord = make('output', 'g6-market-price-word');
  slider.type = 'range'; priceInput.type = 'number';
  for (const node of [slider, priceInput]) { node.min = String(task.normalizedBand[0]); node.max = String(task.normalizedBand[1]); node.step = '.01'; node.value = '.85'; node.setAttribute('aria-label', 'Giá chuẩn hóa'); }
  slider.setAttribute('data-service-action', 'offer-slider'); priceInput.setAttribute('data-service-action', 'offer-value');
  price.append(slider, priceInput, priceWord);
  const offer = button('offer', 'Đề nghị · O', sell); sell.append(customer, mood, price);
  const weigh = make('div', 'g6-market-weigh'), scaleWord = make('strong', 'g6-market-scale-word'), dial = make('div', 'g6-market-dial'), dialNeedle = make('i', 'g6-market-dial-needle');
  dial.append(dialNeedle, make('span', '', '±' + task.scaleCueG + ' g · vạch nền')); dial.setAttribute('role', 'img');
  const scaleActions = make('div', 'g6-market-scale-actions');
  const scaleButtons = [];
  for (const portion of task.portions) for (const direction of [1, -1]) {
    const action = 'portion-' + portion.id + (direction > 0 ? '-plus' : '-minus'), node = button(action, (direction > 0 ? '+' : '−') + portion.label, scaleActions);
    frame.listen(node, 'click', () => scale(portion.id, direction)); scaleButtons.push(node);
  }
  const scaleConfirm = button('weigh', 'Đọc cân · W', weigh), wrap = button('wrap', 'Gói · B', weigh);
  weigh.append(scaleWord, dial, scaleActions);
  const note = make('p', 'g6-market-note', 'Bản thử hình khối · giá hiển thị không chuyển tiền');
  work.append(note, display, sell, weigh);
  const auxiliary = make('div', 'g6-market-aux'); frame.body.append(auxiliary);
  const deal = button('deal', 'Chốt', auxiliary), greet = button('greet', 'Chào', auxiliary), complete = button('complete', 'Đóng sạp · C', work);
  const tabs = make('nav', 'g6-market-tabs'); tabs.setAttribute('aria-label', 'Công đoạn'); frame.body.append(tabs);
  const tabNodes = ['Bày', 'Bán', 'Cân'].map((label, i) => { const node = button('tab-' + i, label, tabs, false); frame.listen(node, 'click', () => { selectedTab = i; update(); }); return node; });
  const log = []; let finished = false, selectedTab = null, dragGood = null, lastPhase = null, feedbackAtMs = -Infinity;
  const progress = () => marketProgress(log, task, Math.min(clock.now(), task.maxDurationMs));
  const allowed = kind => task.mode === 'solo' || task.role === (['greet', 'offer', 'deal'].includes(kind) ? 'chao' : 'bay');
  function record(kind, payload) {
    if (frame.disposed || finished || (kind !== 'complete' && !allowed(kind))) return false;
    const before = progress(); if (!before.state) return false;
    const atMs = clock.now(), role = kind === 'complete' ? task.role : ['greet', 'offer', 'deal'].includes(kind) ? 'chao' : 'bay';
    const event = { atMs, reactionMs: 0, kind, payload: { ...payload, role } };
    const cueMs = marketCue(task, event, before.state.previousAtMs); event.reactionMs = atMs - cueMs;
    if (!Number.isFinite(atMs) || atMs <= before.state.previousAtMs || !Number.isFinite(cueMs) || event.reactionMs < task.validation.minReactionMs || atMs > task.maxDurationMs) return false;
    const after = marketProgress([...log, event], task, atMs);
    if (!after.state) { frame.feedback('soft_fail'); return false; }
    runner.record(event); log.push(event); selectedTab = null;
    const beatId = payload.customerId + ':' + (kind === 'weigh' ? 'weigh' : 'deal'), beat = after.beats.find(b => b.id === beatId);
    frame.feedback(['weigh', 'deal'].includes(kind) ? beat?.grade || 'step_done' : 'step_done', { step: kind === 'wrap' ? 'gói' : kind === 'place' ? 'bày' : 'bán' }); frame.setQuality(after.quality);
    feedbackAtMs = atMs;
    if (kind === 'wrap') sfx?.play?.('sfx-bag-rustle', { atMs });
    if (kind === 'scale') sfx?.play?.('sfx-scale-clank', { atMs });
    if (after.valid && after.state.completed) { finished = true; frame.feedback('task_done'); runner.finish(); }
    update(); return true;
  }
  function place(slot, goodId = goodSelect.value) { record('place', { slot, goodId }); }
  const activeCustomer = () => task.customers[progress().state?.current ?? 0];
  function customerAction(kind) { const c = activeCustomer(); if (c) record(kind, { customerId: c.id }); }
  function scale(portionId, direction) { const c = activeCustomer(); if (c) record('scale', { customerId: c.id, portionId, direction }); }
  const offerAction = () => { const c = activeCustomer(); if (c) record('offer', { customerId: c.id, band: Number(priceInput.value) }); };
  frame.listen(greet, 'click', () => customerAction('greet')); frame.listen(deal, 'click', () => customerAction('deal'));
  frame.listen(offer, 'click', offerAction); frame.listen(scaleConfirm, 'click', () => customerAction('weigh')); frame.listen(wrap, 'click', () => customerAction('wrap'));
  frame.listen(complete, 'click', () => record('complete', {}));
  frame.listen(slider, 'input', () => { priceInput.value = slider.value; updatePrice(); });
  frame.listen(priceInput, 'input', () => { slider.value = priceInput.value; updatePrice(); });
  function updatePrice() {
    const band = Number(priceInput.value), normalized = (band - task.normalizedBand[0]) / (task.normalizedBand[1] - task.normalizedBand[0]);
    priceWord.textContent = Number.isFinite(normalized) ? Math.round(normalized * 100) + '% dải · ' + (task.money.available ? Math.round(task.money.band[0] + normalized * (task.money.band[1] - task.money.band[0])).toLocaleString('vi-VN') + ' đ (chỉ hiển thị)' : 'giá đ: chưa có dữ liệu') : 'Giá không hợp lệ';
  }
  const resetDrag = () => { dragGood = null; };
  frame.listen(work, 'pointercancel', resetDrag); frame.listen(keyboard, 'blur', resetDrag);
  if (doc.defaultView && doc.defaultView !== keyboard) frame.listen(doc.defaultView, 'blur', resetDrag);
  if (doc.addEventListener) frame.listen(doc, 'pointerup', e => {
    if (!dragGood) return;
    const cell = doc.elementFromPoint?.(e.clientX, e.clientY)?.closest?.('[data-slot]');
    if (cell && work.contains(cell)) place(Number(cell.getAttribute('data-slot')), dragGood);
    dragGood = null;
  });
  frame.own(resetDrag);
  frame.listen(keyboard, 'keydown', e => {
    if (e.repeat) return;
    if (e.code === 'Escape') { e.preventDefault(); frame.cancel(); return; }
    if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'SELECT') return;
    const digit = /^Digit([1-6])$/.exec(e.code);
    if (digit) { e.preventDefault(); place(Number(digit[1]) - 1); return; }
    const handlers = { Space: () => customerAction('greet'), KeyO: offerAction, Enter: () => customerAction('deal'), KeyW: () => customerAction('weigh'), KeyB: () => customerAction('wrap'), KeyC: () => record('complete', {}), ArrowUp: () => scale('scoop', 1), ArrowDown: () => scale('scoop', -1), KeyA: () => scale('grain', 1), KeyZ: () => scale('grain', -1) };
    if (handlers[e.code]) { e.preventDefault(); handlers[e.code](); }
  });
  // Selecting a native control preserves its native keyboard semantics; the
  // following action keys are received by the task root after that selection.
  frame.listen(goodSelect, 'change', () => root.focus?.());
  function update() {
    if (frame.disposed) return;
    const now = clock.now(); frame.update(now); const detail = progress(); if (!detail.state) return;
    const state = detail.state, c = task.customers[state.current], cs = state.customers[state.current];
    const ready = kind => c && now >= marketCue(task, { kind, payload: { customerId: c.id } }, state.previousAtMs) + task.validation.minReactionMs;
    const phase = state.placed.length < task.slots.length ? 'display' : c ? !cs.greeted || !cs.decided ? 'sell' : 'weigh' : 'complete';
    const automaticTab = phase === 'display' ? 0 : phase === 'sell' ? 1 : 2, tab = selectedTab ?? automaticTab;
    display.hidden = tab !== 0 || phase === 'complete'; sell.hidden = tab !== 1 || !c; weigh.hidden = tab !== 2 || !c;
    for (const [i, node] of tabNodes.entries()) node.setAttribute('aria-pressed', String(i === tab));
    appeal.textContent = 'Quầy: hút khách ' + state.appeal + '/' + task.appealSegments + ' ' + '▰'.repeat(state.appeal) + '▱'.repeat(task.appealSegments - state.appeal);
    frame.setStep('Khách ' + Math.min(state.current + 1, task.customers.length) + '/' + task.customers.length);
    hint.textContent = finished ? 'Xong ca · chờ kết quả' : phase === 'display' ? 'Bày đủ sáu ô · đúng loại hút khách hơn' : phase === 'complete' ? (now < task.durationMs ? 'Chuẩn bị đóng sạp' : 'Đóng sạp để kết ca') : 'Khách ' + (state.current + 1) + ' · ' + (now < c.arrivalMs ? 'sắp tới' : state.mood?.label || 'Chào khách');
    if (c && phase !== 'display') {
      const next = !cs.greeted ? 'greet' : !cs.decided ? (cs.rounds ? 'deal' : 'offer') : cs.weighed ? 'wrap' : 'weigh';
      const waitMs = marketCue(task, { kind: next, payload: { customerId: c.id } }, state.previousAtMs) + task.validation.minReactionMs - now;
      if (waitMs > 0) hint.textContent = ({ greet: 'Chào khách', offer: 'Đề nghị', deal: 'Chốt giá', weigh: 'Đọc cân', wrap: 'Gói hàng' }[next]) + ' sau ' + Math.ceil(waitMs / 1000) + ' s';
    }
    for (const [i, { cell, fresh }] of slotNodes.entries()) {
      const placed = state.placed.find(p => p.slot === i), g = task.goods.find(g => g.id === (placed?.goodId || task.slots[i].goodId));
      cell.textContent = 'Ô ' + (i + 1) + ' · ' + g.label + (placed ? ' ✓' : '');
      cell.append(fresh); fresh.textContent = !placed ? 'ô trống' : !task.seafood || !g.seafood || state.freshness[i].value >= .5 ? 'Tươi |' : 'Héo dần /';
      cell.disabled = Boolean(placed) || !allowed('place') || finished;
      cell.hidden = display.hidden;
    }
    customer.textContent = c ? 'Khách ' + (state.current + 1) + ' · cần ' + c.targetG + ' g' : 'Hết lượt khách';
    const m = state.mood; moodWord.textContent = m?.label || 'Chờ khách';
    for (let i = 0; i < moodSegments.length; i++) moodSegments[i].setAttribute('data-filled', String(i < (m?.segments || 0)));
    mood.setAttribute('aria-label', (m?.label || 'Chờ khách') + ' · ' + (m?.segments || 0) + '/' + task.moodSteps);
    scaleWord.textContent = c ? cs.grams + ' / ' + c.targetG + ' g · chuẩn ±' + pct('perfect') + '%' : '';
    const cueHalfDeg = c ? 90 * task.scaleCueG / c.targetG : 0;
    dial.style.setProperty('--scale-low', String(90 - cueHalfDeg) + 'deg');
    dial.style.setProperty('--scale-high', String(90 + cueHalfDeg) + 'deg');
    dialNeedle.style.transform = 'rotate(' + (c ? (cs.grams / c.targetG - 1) * 90 : 0) + 'deg)';
    dial.setAttribute('aria-label', scaleWord.textContent + ' · vùng nền ±' + task.scaleCueG + ' g');
    greet.disabled = !c || cs.greeted || !ready('greet') || !allowed('greet') || finished;
    deal.disabled = !c || !task.haggle || !cs.rounds || cs.decided || !ready('deal') || !allowed('deal') || finished;
    offer.hidden = !task.haggle || sell.hidden; price.hidden = !task.haggle;
    offer.disabled = !c || !cs.greeted || cs.decided || cs.rounds >= c.maxRounds || !ready('offer') || !allowed('offer') || finished;
    scaleConfirm.hidden = weigh.hidden || !c || cs.weighed; wrap.hidden = weigh.hidden || !c || !cs.weighed;
    scaleConfirm.disabled = !c || !cs.decided || !cs.portions || !ready('weigh') || !allowed('weigh') || finished;
    wrap.disabled = !c || !cs.weighed || !ready('wrap') || !allowed('wrap') || finished;
    for (const b of scaleButtons) { b.disabled = !c || !cs.decided || cs.weighed || !ready('scale') || !allowed('scale') || finished; b.hidden = weigh.hidden; }
    complete.hidden = phase !== 'complete'; complete.disabled = finished || now < task.durationMs;
    if (phase !== lastPhase) { lastPhase = phase; if (phase === 'sell') sfx?.play?.('sfx-market-crowd-loop', { atMs: now }); }
    const feedback = frame.element.querySelector('.g6-feedback'), recent = now - feedbackAtMs <= 2500;
    feedback.hidden = !recent; hint.hidden = recent;
    updatePrice();
  }
  root.tabIndex = 0; update(); root.focus?.();
  return Object.freeze({ update, dispose: frame.dispose, setSettings: frame.setSettings,
    inspect: () => ({ disposed: frame.disposed, completed: finished, recorded: log.length, dragging: dragGood !== null, phase: lastPhase }),
    qaPlan({ input: mode = 'keyboard' } = {}) {
      const plan = []; let count = 0;
      for (const a of task.script.filter(a => task.mode === 'solo' || a.role === task.role)) {
        if (a.kind === 'place' && mode !== 'keyboard' && a.payload.slot === 0) {
          plan.push({ type: 'pointerDown', pointer: 'touch', selector: '[data-good="' + a.payload.goodId + '"]', atMs: a.atMs - 3 });
          plan.push({ type: 'pointerMove', pointer: 'touch', selector: '[data-service-action="slot-0"]', atMs: a.atMs - 2 });
          plan.push({ type: 'pointerUp', pointer: 'touch', selector: '[data-service-action="slot-0"]', cueAtMs: a.atMs - a.reactionMs, atMs: a.atMs, waitForLogCount: ++count });
          continue;
        }
        if (a.kind === 'place') plan.push({ type: 'select', selector: '[data-service-action="goods"]', value: a.payload.goodId, atMs: a.atMs - 1 });
        if (a.kind === 'offer') plan.push({ type: 'input', selector: '[data-service-action="offer-value"]', value: a.payload.band, atMs: a.atMs - 1 });
        const action = a.kind === 'place' ? 'slot-' + a.payload.slot : a.kind === 'scale' ? 'portion-' + a.payload.portionId + (a.payload.direction > 0 ? '-plus' : '-minus') : a.kind;
        const codes = { greet: 'Space', offer: 'KeyO', deal: 'Enter', weigh: 'KeyW', wrap: 'KeyB', complete: 'KeyC' };
        plan.push({ type: mode === 'keyboard' ? 'key' : 'tap', code: a.kind === 'place' ? 'Digit' + (a.payload.slot + 1) : a.kind === 'scale' ? 'ArrowUp' : codes[a.kind], selector: '[data-service-action="' + action + '"]', cueAtMs: a.atMs - a.reactionMs, atMs: a.atMs, waitForLogCount: ++count });
      }
      return plan;
    },
  });
}

export { mountMarket as mount };
