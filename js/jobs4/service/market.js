import { createServiceFrame } from './frame.js';
import { marketPlugin, marketProgress, marketCue } from '../../shared/v2/jobs/service/market.js';

// Leaf-owned view copy only. Task IDs, simulator labels and wire values stay intact.
const COPY = {
  vi: {
    jobTitle: 'Bán hàng chợ', title: '{name} · {rank}',
    ranks: { hoc_viec: 'Học việc', tho: 'Thợ', tho_ca: 'Thợ cả', chu: 'Chủ' },
    goods: { rau: 'Rau', cu: 'Củ', qua: 'Quả', kho: 'Hàng khô', ca: 'Cá', tom: 'Tôm' },
    moods: { vui: 'Vui', thich: 'Thích', phan_van: 'Phân vân', ngai: 'Ngại', bo_di: 'Bỏ đi' },
    unknownGood: 'Hàng · {label}', unknownMood: 'Tâm trạng: chưa có dữ liệu',
    tolerances: 'Cân: chuẩn ±{perfect}% · khá ±{good}%', stall: 'Sạp thép xanh 2,4 × 2,4 m',
    goodsLabel: 'Hàng', chooseGoods: 'Chọn hàng để bày', slot: 'Ô {number}',
    placedGood: 'Ô {number} · {label}{mark}', displayNote: 'Chọn hàng, chạm ô · phím 1–6 · thẻ kéo được',
    offerBand: 'Đề nghị trong dải', normalizedPrice: 'Giá chuẩn hóa', offer: 'Đề nghị · O',
    scaleCue: '±{cue} g · vạch nền', portion: '{grams} g', weigh: 'Đọc cân · W', wrap: 'Gói · B',
    priceNote: 'Giá hiển thị không chuyển tiền', deal: 'Chốt', greet: 'Chào', complete: 'Đóng sạp · C',
    stages: 'Công đoạn', displayTab: 'Bày', sellTab: 'Bán', weighTab: 'Cân',
    wrapStep: 'gói', displayStep: 'bày', sellStep: 'bán',
    priceBand: '{percent}% dải · {price}', amount: '{amount} đ (chỉ hiển thị)',
    missingPrice: 'giá đ: chưa có dữ liệu', invalidPrice: 'Giá không hợp lệ',
    appeal: 'Quầy: hút khách {value}/{total} {bar}', customerStep: 'Khách {number}/{total}',
    doneHint: 'Xong ca · chờ kết quả', displayHint: 'Bày đủ sáu ô · đúng loại hút khách hơn',
    preparingHint: 'Chuẩn bị đóng sạp', completeHint: 'Đóng sạp để kết ca',
    customerHint: 'Khách {number} · {state}', arriving: 'sắp tới',
    greetCue: 'Chào khách', offerCue: 'Đề nghị', dealCue: 'Chốt giá', weighCue: 'Đọc cân', wrapCue: 'Gói hàng',
    wait: '{action} sau {seconds} s', empty: 'ô trống', fresh: 'Tươi |', fading: 'Héo dần /',
    customer: 'Khách {number} · cần {grams} g', noCustomers: 'Hết lượt khách', waiting: 'Chờ khách',
    moodAria: '{mood} · {segments}/{total}', scale: '{grams} / {target} g · chuẩn ±{perfect}%',
    scaleAria: '{weight} · vùng nền ±{cue} g',
  },
  en: {
    jobTitle: 'Market selling', title: '{name} · {rank}',
    ranks: { hoc_viec: 'Apprentice', tho: 'Worker', tho_ca: 'Senior worker', chu: 'Owner' },
    goods: { rau: 'Vegetables', cu: 'Roots', qua: 'Fruit', kho: 'Dry goods', ca: 'Fish', tom: 'Shrimp' },
    moods: { vui: 'Happy', thich: 'Interested', phan_van: 'Unsure', ngai: 'Hesitant', bo_di: 'Leaving' },
    unknownGood: 'Goods · {label}', unknownMood: 'Mood: no data',
    tolerances: 'Scale: exact ±{perfect}% · good ±{good}%', stall: 'Green steel stall 2.4 × 2.4 m',
    goodsLabel: 'Goods', chooseGoods: 'Choose goods to display', slot: 'Slot {number}',
    placedGood: 'Slot {number} · {label}{mark}', displayNote: 'Choose goods, tap a slot · keys 1–6 · drag cards',
    offerBand: 'Offer within band', normalizedPrice: 'Normalized price', offer: 'Offer · O',
    scaleCue: '±{cue} g · guide marks', portion: '{grams} g', weigh: 'Read scale · W', wrap: 'Wrap · B',
    priceNote: 'Displayed prices do not transfer money', deal: 'Agree', greet: 'Greet', complete: 'Close stall · C',
    stages: 'Stages', displayTab: 'Display', sellTab: 'Sell', weighTab: 'Weigh',
    wrapStep: 'wrapping', displayStep: 'display', sellStep: 'selling',
    priceBand: '{percent}% of band · {price}', amount: '{amount} đ (display only)',
    missingPrice: 'price in đ: no data', invalidPrice: 'Invalid price',
    appeal: 'Stall: appeal {value}/{total} {bar}', customerStep: 'Customer {number}/{total}',
    doneHint: 'Shift done · awaiting result', displayHint: 'Fill all six slots · matching goods attract more customers',
    preparingHint: 'Preparing to close the stall', completeHint: 'Close the stall to end your shift',
    customerHint: 'Customer {number} · {state}', arriving: 'arriving soon',
    greetCue: 'Greet customer', offerCue: 'Offer', dealCue: 'Agree price', weighCue: 'Read scale', wrapCue: 'Wrap goods',
    wait: '{action} in {seconds} s', empty: 'Empty slot', fresh: 'Fresh |', fading: 'Fading /',
    customer: 'Customer {number} · needs {grams} g', noCustomers: 'No more customers', waiting: 'Waiting for customer',
    moodAria: '{mood} · {segments}/{total}', scale: '{grams} / {target} g · exact ±{perfect}%',
    scaleAria: '{weight} · guide zone ±{cue} g',
  },
};

export function mountMarket(options) {
  const { root, task, runner, clock, input, scene, assets, sfx, prose } = options || {};
  if (task?.kind !== 'service_task' || task.jobId !== 'ban_hang_cho' || marketPlugin.score([], task).flags.includes('invalid_task')) throw new TypeError('invalid_market_task');
  const lang = options.lang === 'en' ? 'en' : 'vi', locale = lang === 'en' ? 'en-US' : 'vi-VN', words = COPY[lang];
  const copy = (key, values = {}) => words[key].replace(/\{([a-z]+)\}/g, (_match, name) => String(values[name]));
  const text = value => typeof value === 'string' && value.trim() ? value : null;
  const localized = value => text(value?.[lang]);
  const goodLabel = good => {
    const original = prose?.get?.(good.id);
    const known = Object.hasOwn(words.goods, good.id);
    // Only the default generic vocabulary uses enum copy; authored names stay data.
    const suppliedName = [text(good.label) || text(good.label?.vi), text(original?.title?.vi)]
      .find(label => label && (!known || label.normalize('NFC') !== COPY.vi.goods[good.id]));
    return localized(good.label) || localized(original?.title) || (lang === 'vi' && text(good.label)) ||
      (known && !suppliedName ? words.goods[good.id] : copy('unknownGood', { label: suppliedName || good.id }));
  };
  const moodLabel = mood => localized(mood?.label) || (lang === 'vi' && text(mood?.label)) ||
    (Object.hasOwn(words.moods, mood?.id) ? words.moods[mood.id] : copy(mood ? 'unknownMood' : 'waiting'));
  const title = localized(task.title) || localized(prose?.get?.(task.jobId)?.title) || copy('jobTitle');
  const frame = createServiceFrame({ ...options, title: copy('title', { name: title, rank: words.ranks[task.rank] }), cameraPreset: task.cameraPreset }), doc = root.ownerDocument, keyboard = input?.target || root;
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
  tolerances.textContent = copy('tolerances', { perfect: pct('perfect'), good: pct('good') }); gauge.setAttribute('data-service-slot', 'gaugeSide'); gauge.append(appeal, tolerances); frame.body.append(gauge);
  const hint = make('div', 'g6-market-hint'), work = make('section', 'g6-market-work'); frame.body.append(hint, work);
  hint.setAttribute('role', 'status'); work.setAttribute('aria-label', copy('stall'));
  const display = make('div', 'g6-market-display'), pick = make('label', 'g6-market-picker', copy('goodsLabel')), goodSelect = make('select', '');
  goodSelect.setAttribute('data-service-action', 'goods'); goodSelect.setAttribute('aria-label', copy('chooseGoods'));
  for (const good of task.goods) { const opt = make('option', '', goodLabel(good)); opt.value = good.id; goodSelect.append(opt); }
  goodSelect.value = task.goods[0].id; pick.append(goodSelect); display.append(pick);
  const slots = make('div', 'g6-market-slots'), slotNodes = [];
  for (const slot of task.slots) {
    const cell = button('slot-' + slot.id, copy('slot', { number: slot.id + 1 }), slots), fresh = make('span', 'g6-market-fresh');
    cell.append(fresh); cell.setAttribute('data-slot', String(slot.id)); slotNodes.push({ cell, fresh });
    frame.listen(cell, 'click', () => place(slot.id));
    frame.listen(cell, 'pointerup', () => { if (dragGood) { place(slot.id, dragGood); dragGood = null; } });
  }
  display.append(slots, make('p', 'g6-market-note', copy('displayNote')));
  const cards = make('div', 'g6-market-cards');
  for (const good of task.goods) {
    const card = make('span', 'g6-market-card', goodLabel(good)); card.tabIndex = 0; card.setAttribute('data-good', good.id); card.setAttribute('role', 'option');
    frame.listen(card, 'pointerdown', e => { dragGood = good.id; e.preventDefault(); });
    frame.listen(card, 'keydown', e => { if (['Enter', 'Space'].includes(e.code)) { e.preventDefault(); goodSelect.value = good.id; } });
    cards.append(card);
  }
  display.append(cards);
  const sell = make('div', 'g6-market-sell'), customer = make('strong', 'g6-market-customer'), mood = make('div', 'g6-market-mood'), moodWord = make('span', '');
  const moodSegments = Array.from({ length: task.moodSteps }, () => { const span = make('i', 'g6-market-mood-segment'); mood.append(span); return span; }); mood.append(moodWord);
  const price = make('label', 'g6-market-price', copy('offerBand')), slider = make('input', 'g6-market-slider'), priceInput = make('input', 'g6-market-price-input'), priceWord = make('output', 'g6-market-price-word');
  slider.type = 'range'; priceInput.type = 'number';
  for (const node of [slider, priceInput]) { node.min = String(task.normalizedBand[0]); node.max = String(task.normalizedBand[1]); node.step = '.01'; node.value = '.85'; node.setAttribute('aria-label', copy('normalizedPrice')); }
  slider.setAttribute('data-service-action', 'offer-slider'); priceInput.setAttribute('data-service-action', 'offer-value');
  price.append(slider, priceInput, priceWord);
  const offer = button('offer', copy('offer'), sell); sell.append(customer, mood, price);
  const weigh = make('div', 'g6-market-weigh'), scaleWord = make('strong', 'g6-market-scale-word'), dial = make('div', 'g6-market-dial'), dialNeedle = make('i', 'g6-market-dial-needle');
  dial.append(dialNeedle, make('span', '', copy('scaleCue', { cue: task.scaleCueG }))); dial.setAttribute('role', 'img');
  const scaleActions = make('div', 'g6-market-scale-actions');
  const scaleButtons = [];
  for (const portion of task.portions) for (const direction of [1, -1]) {
    const action = 'portion-' + portion.id + (direction > 0 ? '-plus' : '-minus'), label = localized(portion.label) || (lang === 'vi' && text(portion.label)) || copy('portion', { grams: portion.grams }), node = button(action, (direction > 0 ? '+' : '−') + label, scaleActions);
    frame.listen(node, 'click', () => scale(portion.id, direction)); scaleButtons.push(node);
  }
  const scaleConfirm = button('weigh', copy('weigh'), weigh), wrap = button('wrap', copy('wrap'), weigh);
  weigh.append(scaleWord, dial, scaleActions);
  const note = make('p', 'g6-market-note', copy('priceNote'));
  work.append(note, display, sell, weigh);
  const auxiliary = make('div', 'g6-market-aux'); frame.body.append(auxiliary);
  const deal = button('deal', copy('deal'), auxiliary), greet = button('greet', copy('greet'), auxiliary), complete = button('complete', copy('complete'), work);
  const tabs = make('nav', 'g6-market-tabs'); tabs.setAttribute('aria-label', copy('stages')); frame.body.append(tabs);
  const tabNodes = ['displayTab', 'sellTab', 'weighTab'].map((key, i) => { const node = button('tab-' + i, copy(key), tabs, false); frame.listen(node, 'click', () => { selectedTab = i; update(); }); return node; });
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
    frame.feedback(['weigh', 'deal'].includes(kind) ? beat?.grade || 'step_done' : 'step_done', { step: copy(kind === 'wrap' ? 'wrapStep' : kind === 'place' ? 'displayStep' : 'sellStep') }); frame.setQuality(after.quality);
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
    priceWord.textContent = Number.isFinite(normalized) ? copy('priceBand', { percent: Math.round(normalized * 100), price: task.money.available ? copy('amount', { amount: Math.round(task.money.band[0] + normalized * (task.money.band[1] - task.money.band[0])).toLocaleString(locale) }) : copy('missingPrice') }) : copy('invalidPrice');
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
    appeal.textContent = copy('appeal', { value: state.appeal, total: task.appealSegments, bar: '▰'.repeat(state.appeal) + '▱'.repeat(task.appealSegments - state.appeal) });
    frame.setStep(copy('customerStep', { number: Math.min(state.current + 1, task.customers.length), total: task.customers.length }));
    hint.textContent = finished ? copy('doneHint') : phase === 'display' ? copy('displayHint') : phase === 'complete' ? copy(now < task.durationMs ? 'preparingHint' : 'completeHint') : copy('customerHint', { number: state.current + 1, state: now < c.arrivalMs ? copy('arriving') : state.mood ? moodLabel(state.mood) : copy('greetCue') });
    if (c && phase !== 'display') {
      const next = !cs.greeted ? 'greet' : !cs.decided ? (cs.rounds ? 'deal' : 'offer') : cs.weighed ? 'wrap' : 'weigh';
      const waitMs = marketCue(task, { kind: next, payload: { customerId: c.id } }, state.previousAtMs) + task.validation.minReactionMs - now;
      if (waitMs > 0) hint.textContent = copy('wait', { action: copy(next + 'Cue'), seconds: Math.ceil(waitMs / 1000) });
    }
    for (const [i, { cell, fresh }] of slotNodes.entries()) {
      const placed = state.placed.find(p => p.slot === i), g = task.goods.find(g => g.id === (placed?.goodId || task.slots[i].goodId));
      cell.textContent = copy('placedGood', { number: i + 1, label: goodLabel(g), mark: placed ? ' ✓' : '' });
      cell.append(fresh); fresh.textContent = copy(!placed ? 'empty' : !task.seafood || !g.seafood || state.freshness[i].value >= .5 ? 'fresh' : 'fading');
      cell.disabled = Boolean(placed) || !allowed('place') || finished;
      cell.hidden = display.hidden;
    }
    customer.textContent = c ? copy('customer', { number: state.current + 1, grams: c.targetG }) : copy('noCustomers');
    const m = state.mood; moodWord.textContent = moodLabel(m);
    for (let i = 0; i < moodSegments.length; i++) moodSegments[i].setAttribute('data-filled', String(i < (m?.segments || 0)));
    mood.setAttribute('aria-label', copy('moodAria', { mood: moodLabel(m), segments: m?.segments || 0, total: task.moodSteps }));
    scaleWord.textContent = c ? copy('scale', { grams: cs.grams, target: c.targetG, perfect: pct('perfect') }) : '';
    const cueHalfDeg = c ? 90 * task.scaleCueG / c.targetG : 0;
    dial.style.setProperty('--scale-low', String(90 - cueHalfDeg) + 'deg');
    dial.style.setProperty('--scale-high', String(90 + cueHalfDeg) + 'deg');
    dialNeedle.style.transform = 'rotate(' + (c ? (cs.grams / c.targetG - 1) * 90 : 0) + 'deg)';
    dial.setAttribute('aria-label', copy('scaleAria', { weight: scaleWord.textContent, cue: task.scaleCueG }));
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
