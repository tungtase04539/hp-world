// Transit presentation and receipt bookkeeping. A receipt is never a movement permit.
const fallback = Object.freeze({
  stopCard: {
    wait: ['Chờ xe buýt', 'Wait for the bus'], arrive: ['Xe {route} đã tới', 'Bus {route} is here'],
    board: ['Lên xe · {price} đ', 'Board · {price} đ'], fare: ['{price} đ / lượt', '{price} đ / ride'],
    anyStop: ['Xuống trạm nào cũng được', 'Alight at any stop'],
    insufficient: ['Chưa đủ {price} đ', 'Need {price} đ'],
    insufficientTip: ['Đi bộ hoặc nghỉ ghế đá', 'Walk or rest on a bench'],
    nextBus: ['{minutes} phút thật', '{minutes} min (real)'], seconds: ['{seconds} giây thật', '{seconds} s (real)'],
    gameTime: ['{time} giờ phố', '{time} game time'],
  },
  onboard: {
    nextStop: ['Trạm tiếp: {stop}', 'Next stop: {stop}'],
    requestAlight: ['Xuống trạm tiếp', 'Alight at next stop'],
    queuedAlight: ['Sẽ xuống ở {stop}', 'Alighting at {stop}'], cancelAlight: ['Hủy xuống', 'Cancel alighting'],
    preview: ['Xem trước giao diện · chưa lên xe', 'Interface preview · not riding'],
  },
  ferry: {
    title: ['Đò Bến Bính', 'Bến Bính ferry'], wait: ['Chờ đò', 'Wait for the ferry'],
    arrive: ['Đò đã tới', 'Ferry is here'],
    board: ['Lên đò · {price} đ', 'Board ferry · {price} đ'],
    fare: ['{price} đ / lượt', '{price} đ / ride'],
    closed: ['Đò nghỉ · mở lại 05:00', 'Ferry closed · reopens at 05:00'],
    destination: ['Đi {pier_b}', 'To {pier_b}'],
  },
  errors: {
    unavailable: ['Tạm thời chưa dùng được', 'Temporarily unavailable'],
    pending: ['Đang xác nhận thanh toán', 'Confirming payment'],
    retry: ['Thử lại', 'Try again'], cancel: ['Hủy', 'Cancel'],
    missed: ['Xe đã rời trạm', 'The service has departed'],
  },
  layers: { bus: ['Xe buýt', 'Buses'], ferry: ['Đò', 'Ferries'] },
});

export function transitText(tables, language, group, key, values = {}) {
  const lang = language === 'en' ? 'en' : 'vi';
  const leaf = tables?.world_copy?.ui?.[group]?.[key];
  const text = typeof leaf?.[lang] === 'string' ? leaf[lang] : fallback[group]?.[key]?.[lang === 'en' ? 1 : 0];
  if (typeof text !== 'string') throw new TypeError('Missing transit copy: ' + group + '.' + key);
  return text.replace(/\{([a-z_]+)\}/g, (_, token) => String(values[token] ?? '{' + token + '}'));
}

/** Presentation only: an actionable label must have both permission and an actual boarding action.
 * This does not open the runtime's fixed STOP-riding gate or grant a passenger mode.
 */
export function boardingPrompt({ tables, language = 'vi', card, riding, eligible, onBoard }) {
  if (riding?.ok !== true || eligible !== true || card?.blocked || card?.canBuy !== true ||
      card.closed || typeof onBoard !== 'function') return null;
  return Object.freeze({ text: transitText(tables, language, card.kind === 'ferry' ? 'ferry' : 'stopCard', 'board', {
    price: card.price.toLocaleString(language === 'en' ? 'en-GB' : 'vi-VN'),
  }), key: 'E', use: onBoard });
}

const intentKey = (kind, body) => JSON.stringify([kind, body.objectId, body.routeId ?? null, body.busIndex ?? null, body.pier ?? null]);
const reply = (ok, code, extra = {}) => Object.freeze({ ok, code, allowBoarding: false, ...extra });

/** Reviewable I1 receipt scaffold; startTransit does NOT enable this while the riding gate fails.
 * It acknowledges an immutable occurrence, never grants a pass or calls any pose/mode port.
 */
export function createFareIntent({ buy, nowMs, newReqId = () => {
  if (!globalThis.crypto?.randomUUID) throw new Error('secure_request_id_unavailable');
  return 'g15d_' + globalThis.crypto.randomUUID().replaceAll('-', '');
} }) {
  if (typeof buy !== 'function' || typeof nowMs !== 'function' || typeof newReqId !== 'function') {
    throw new TypeError('fare_ports_required');
  }
  let active = null, disposed = false, serial = 0;
  const snapshot = () => active ? Object.freeze({ ...active, body: active.body, promise: undefined }) : null;
  const perform = intent => {
    intent.status = 'pending';
    const generation = ++serial;
    const operation = Promise.resolve().then(() => buy(intent.kind, intent.body)).then(result => {
      if (disposed || active !== intent || generation !== serial || intent.status === 'cancelled') return reply(false, 'stale_response');
      if (!result || typeof result.ok !== 'boolean') throw new Error('invalid_buy_reply');
      if (!result.ok) {
        intent.status = 'refused'; intent.code = result.code || 'refused';
        return reply(false, intent.code);
      }
      intent.status = 'acknowledged';
      intent.replay = result.replay === true;
      intent.code = result.replay ? 'replay_acknowledged' : nowMs() >= intent.departureMs ? 'missed_departure' : 'purchase_acknowledged';
      return reply(true, intent.code, { replay: intent.replay, balance: result.balance });
    }).catch(() => {
      if (disposed || active !== intent || generation !== serial) return reply(false, 'stale_response');
      // An unknown outcome must retain its original key and occurrence; retry is reconciliation only.
      intent.status = 'uncertain'; intent.code = 'connection_lost';
      return reply(false, 'connection_lost');
    });
    intent.promise = operation;
    return operation;
  };
  const begin = (kind, body, occurrence) => {
    if (disposed) return Promise.resolve(reply(false, 'disposed'));
    if (!['bus', 'ferry'].includes(kind) || !body || Object.hasOwn(body, 'reqId') ||
        typeof occurrence?.id !== 'string' || !Number.isFinite(occurrence.departureMs)) {
      return Promise.resolve(reply(false, 'invalid_intent'));
    }
    const key = intentKey(kind, body);
    if (active) {
      if (active.key !== key || active.occurrence !== occurrence.id) return Promise.resolve(reply(false, 'intent_conflict'));
      if (active.status === 'pending') return active.promise;
      if (active.status === 'uncertain') return perform(active);
      return Promise.resolve(reply(active.status === 'acknowledged', active.code || active.status, { replay: active.replay === true }));
    }
    const reqId = newReqId();
    if (typeof reqId !== 'string' || !/^[a-z0-9_-]{8,80}$/.test(reqId)) throw new TypeError('invalid_request_id');
    active = { kind, key, body: Object.freeze({ ...body, reqId }), occurrence: occurrence.id,
      departureMs: occurrence.departureMs, status: 'idle' };
    return perform(active);
  };
  const cancel = () => {
    if (active) { active.status = 'cancelled'; active.code = 'cancelled'; }
    serial++;
  };
  return Object.freeze({ begin, retry: () => active && ['uncertain', 'pending'].includes(active.status)
    ? begin(active.kind, Object.fromEntries(Object.entries(active.body).filter(([k]) => k !== 'reqId')),
      { id: active.occurrence, departureMs: active.departureMs })
    : Promise.resolve(reply(false, 'nothing_to_retry')),
  cancel, disconnect: cancel, snapshot, dispose: () => { if (!disposed) { cancel(); disposed = true; } } });
}

/** Only the request toggle, not an alighting adapter. The blocked runtime never moves a rider. */
export function createAlightRequest() {
  let requested = null;
  return Object.freeze({
    toggle(stopId) {
      if (typeof stopId !== 'string' || !stopId) throw new TypeError('stop_required');
      requested = requested ? null : stopId;
      return requested;
    },
    cancel() { requested = null; },
    atStop(stopId) { return requested !== null && requested === stopId; },
    target: () => requested,
  });
}

const styles = new WeakMap();
const capsuleColour = (routeId, colour) => {
  const token = { '01': 'teal', '02': 'accent', '03': 'green' }[routeId];
  return token ? 'var(--' + token + ',' + (colour || '#1b7a80') + ')' : colour;
};
function acquireStyle(doc) {
  let record = styles.get(doc);
  if (!record) {
    const link = doc.createElement('link');
    link.rel = 'stylesheet'; link.href = new URL('../../css/v2/transit.css', import.meta.url).href;
    doc.head.append(link); record = { link, refs: 0 }; styles.set(doc, record);
  }
  record.refs++;
  return () => { if (--record.refs === 0) { record.link.remove(); styles.delete(doc); } };
}

/** HTML/canvas text only. No DOM or stylesheet is touched until this explicit factory. */
export function createTransitUI({ tables, doc = globalThis.document, language = () => 'vi', onAction = () => {} }) {
  let current = null, stopped = false, root = null, releaseStyle = null, signature = '';
  if (doc?.body?.append && doc?.head?.append) {
    releaseStyle = acquireStyle(doc);
    root = doc.createElement('section'); root.className = 'v2-transit';
    root.setAttribute('aria-label', 'Transit'); doc.body.append(root);
  }
  const el = (tag, className, text) => {
    const node = doc.createElement(tag); node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const displayText = value => value == null ? '' : String(value);
  const projectCapsule = (model, label) => ({
    text: displayText(label),
    style: model.routeId || model.colour ? { backgroundColor: capsuleColour(model.routeId, model.colour) } : null,
  });
  function project(model) {
    if (!model) return null;
    const locale = language();
    const text = (group, key, values) => transitText(tables, locale, group, key, values);
    const money = n => Number(n).toLocaleString(locale === 'en' ? 'en-GB' : 'vi-VN');
    if (model.kind === 'onboard') {
      return { language: locale, onboard: {
        capsule: projectCapsule(model, model.routeId || text('ferry', 'title')),
        nextStop: text('onboard', 'nextStop', { stop: model.nextStopName }),
        waitText: displayText(model.waitText),
        stops: (model.stops || []).map(stop => ({
          title: String(stop.name),
          className: 'v2-transit-dot' + (stop.next ? ' is-next' : '') + (stop.passed ? ' is-passed' : ''),
        })),
        preview: model.preview ? text('onboard', 'preview') : null,
        button: {
          text: model.requested
            ? text('onboard', 'queuedAlight', { stop: model.requestedName || model.nextStopName }) + ' · ' + text('onboard', 'cancelAlight')
            : text('onboard', 'requestAlight'),
          pressed: String(!!model.requested),
        },
      } };
    }
    const group = model.kind === 'ferry' ? 'ferry' : 'stopCard', messages = [];
    if (!model.blocked) {
      messages.push({ className: 'v2-transit-fare', text: text(group, 'fare', { price: money(model.price) }) });
      if (model.kind === 'bus') messages.push({ className: 'v2-transit-fine', text: text('stopCard', 'anyStop') });
    }
    if (model.code === 'insufficient_funds') {
      messages.push({ className: 'v2-transit-error', text: text('stopCard', 'insufficient', { price: money(model.price) }) },
        { className: 'v2-transit-fine', text: text('stopCard', 'insufficientTip') });
    } else if (model.closed || model.blocked) {
      messages.push({ className: 'v2-transit-fine', text: model.closed ? text('ferry', 'closed') : text('errors', 'unavailable') });
    }
    return { language: locale, title: displayText(model.title),
      rows: (model.rows || []).map(row => ({
        capsule: projectCapsule(row, row.routeId || '↔'), name: displayText(row.name),
        waitText: displayText(row.waitText), gameClock: text('stopCard', 'gameTime', { time: row.gameClock }),
      })), messages };
  }
  const capsuleElement = view => {
    const capsule = el('span', 'v2-transit-capsule', view.text);
    if (view.style) capsule.style.backgroundColor = view.style.backgroundColor;
    return capsule;
  };
  function render(model) {
    if (stopped) return;
    current = model;
    if (!root) return;
    const projection = project(model), next = JSON.stringify(projection);
    if (signature === next) return;
    signature = next; root.replaceChildren();
    root.hidden = !projection;
    if (!projection) return;
    if (projection.onboard) {
      const view = projection.onboard;
      const strip = el('div', 'v2-transit-strip');
      strip.append(capsuleElement(view.capsule));
      const body = el('div', 'v2-transit-strip-body');
      body.append(el('strong', '', view.nextStop), el('span', '', view.waitText));
      const dots = el('div', 'v2-transit-stops');
      for (const stop of view.stops) {
        const dot = el('span', stop.className);
        dot.title = stop.title; dots.append(dot);
      }
      body.append(dots); strip.append(body); root.append(strip);
      if (view.preview !== null) root.append(el('p', 'v2-transit-preview', view.preview));
      const button = el('button', 'v2-transit-alight', view.button.text);
      button.type = 'button'; button.setAttribute('aria-pressed', view.button.pressed);
      button.addEventListener('click', () => onAction('alight')); root.append(button);
      return;
    }
    const card = el('div', 'v2-transit-card');
    card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
    card.append(el('strong', 'v2-transit-title', projection.title));
    for (const row of projection.rows) {
      const line = el('div', 'v2-transit-row'), capsule = capsuleElement(row.capsule);
      const name = el('span', 'v2-transit-route', row.name);
      const times = el('span', 'v2-transit-times');
      times.append(el('strong', '', row.waitText), el('small', '', row.gameClock));
      line.append(capsule, name, times); card.append(line);
    }
    for (const message of projection.messages) card.append(el('p', message.className, message.text));
    root.append(card);
  }
  return Object.freeze({ render, model: () => current,
    dispose() { if (stopped) return; stopped = true; current = null; root?.remove(); releaseStyle?.(); },
  });
}
