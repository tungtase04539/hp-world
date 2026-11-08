import assert from 'node:assert/strict';
import {
  setInterval as allocateInterval, clearInterval as releaseInterval,
  setTimeout as delay, clearTimeout as cancelDelay,
} from 'node:timers';

const globalNames = ['document', 'window', 'localStorage', 'sessionStorage', 'setInterval', 'clearInterval', 'CustomEvent'];
let previous;
const pause = ms => new Promise(resolve => delay(resolve, ms));

export async function runScenario(t, controller, handler, body) {
  // A failed cleanup must not silently hand outstanding work to the next case.
  if (previous) assert.deepEqual(previous.counts(), previous.empty, 'previous scenario did not quiesce');
  const saved = new Map(globalNames.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const intervals = new Map(), listeners = new Map(), views = new Set(), entrances = new Set();
  const hooks = new Set(), interactions = new Set(), deferreds = new Set(), work = new Set(), requests = new Set();
  const toasts = [], actions = [], wire = [], operationErrors = [], errors = [];
  let account = 'a', api, lastRequest, phase = 'scenario', allocated = 0, cleared = 0, disposed = 0;
  const counts = () => ({intervals: intervals.size, listeners: [...listeners.values()].reduce((n, set) => n + set.size, 0),
    views: views.size, entrances: entrances.size, hooks: hooks.size, interactions: interactions.size,
    deferreds: deferreds.size, work: work.size, requests: requests.size});
  const empty = Object.fromEntries(Object.keys(counts()).map(key => [key, 0]));
  previous = {counts, empty};
  const context = () => ({scenario: t.name, phase, pendingActions: [...work].map(item => item.label),
    pendingRequests: [...requests], lastRequest, deferreds: [...deferreds].map(item => item.label), toasts: [...toasts]});
  const diagnostic = (label, extra = {}) => t.diagnostic(`NX06 ${label} ${JSON.stringify({...context(), ...extra})}`);
  const check = fn => { try { fn(); } catch (error) { errors.push(error); } };
  async function bounded(promise, label) {
    let timer;
    try {
      return await Promise.race([promise, new Promise((_, reject) => {
        timer = delay(() => reject(Error(`${label} deadline 1500ms: ${JSON.stringify(context())}`)), 1500);
      })]);
    } finally { cancelDelay(timer); }
  }
  function track(label, fn) {
    const entry = {label};
    work.add(entry);
    const promise = Promise.resolve().then(fn);
    // Observe every started action, even if an earlier assertion fails before its await.
    // Rejections are retained and fail teardown; they are never treated as success.
    entry.settled = promise.then(
      value => { work.delete(entry); return value; },
      error => { work.delete(entry); operationErrors.push(error); },
    );
    return promise;
  }
  async function drain() {
    while (work.size) await bounded(Promise.all([...work].map(item => item.settled)), 'teardown drain');
  }
  function resource(set) {
    const item = {update() {}, dispose() { if (set.delete(item)) disposed++; }};
    set.add(item);
    return item;
  }
  const node = () => ({style: {}, classList: {add() {}, remove() {}, toggle() {}}, append() {}, remove() {},
    replaceChildren() {}, setAttribute() {}, addEventListener() {}});
  const window = {
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) { listeners.get(type)?.delete(listener); },
    dispatchEvent(event) { for (const listener of [...(listeners.get(event.type) || [])]) listener(event); },
  };
  const storage = {getItem: () => null, setItem() {}, removeItem() {}};
  const globals = {
    document: {createElement: node, head: node(), body: node(), documentElement: {lang: 'en'},
      getElementById: () => null, dispatchEvent() {}},
    window, localStorage: storage, sessionStorage: storage,
    CustomEvent: class { constructor(type, options = {}) { this.type = type; this.detail = options.detail; } },
    setInterval(fn, ms, ...args) {
      // Real, referenced handles make a missed release prevent natural child exit.
      // Poll callbacks are invoked explicitly for deterministic network ordering.
      const id = allocateInterval(() => {}, ms);
      intervals.set(id, () => fn(...args));
      allocated++;
      return id;
    },
    clearInterval(id) {
      if (intervals.delete(id)) { releaseInterval(id); cleared++; }
    },
  };
  const s = {actions, wire, toasts, pause, account: id => { account = id; },
    run: track, wait: (promise, label = 'scenario action') => bounded(promise, label),
    defer(label, fallback) {
      let resolvePromise;
      const item = {label, fallback, promise: new Promise(resolve => { resolvePromise = resolve; }),
        resolve(value) { if (deferreds.delete(item)) resolvePromise(value); }};
      deferreds.add(item);
      return item;
    },
    tick() {
      assert.equal(intervals.size, 1, 'poll requires exactly one live owned interval');
      return track('poll', [...intervals.values()][0]);
    },
    expectedToasts: [],
  };
  const game = {pState: {pos: {x: 0, z: 0}}, tier: 0, releaseKeys() {}, ui: {closeDialogue() {},
    toast(message) {
      const record = {...context(), toasts: undefined, message};
      toasts.push(record);
      t.diagnostic(`NX06 toast ${JSON.stringify(record)}`);
    }}, net: {online: true, economyAccountId: () => account,
    async interior(path, request, expectedAccount) {
      const entry = {id: wire.length + 1, action: request.action, path, expectedAccount, ...request};
      actions.push(request.action); wire.push(entry); requests.add(entry); lastRequest = entry;
      try { return await handler(request); } finally { requests.delete(entry); }
    }}};
  try {
    assert.equal(controller.harness.current, null);
    controller.harness.current = {
      createRoomScene: () => resource(views),
      createEntrances: () => ({...resource(entrances), places: []}),
      on: (_type, fn) => { hooks.add(fn); }, addInteraction: fn => { interactions.add(fn); },
    };
    for (const [name, value] of Object.entries(globals)) {
      Object.defineProperty(globalThis, name, {value, writable: true, configurable: true,
        enumerable: saved.get(name)?.enumerable ?? true});
    }
    api = s.api = controller.initInteriors(game);
    await body(s);
  } catch (error) {
    errors.push(error);
    // Capture the failed action and any toasts BEFORE releasing test-owned responses.
    diagnostic('failure-before-release', {error: error.message});
  } finally {
    phase = 'teardown';
    try {
      if (deferreds.size && !errors.length) {
        errors.push(Error('scenario left an unresolved owned response'));
        diagnostic('failure-before-release');
      }
      for (const item of [...deferreds]) item.resolve(item.fallback);
      await drain();
      const beforePagehide = counts();
      check(() => assert.equal(listeners.get('pagehide')?.size, 1));
      check(() => assert.equal(listeners.get('keydown')?.size, 1));
      window.dispatchEvent(new globals.CustomEvent('pagehide'));
      check(() => assert.equal(intervals.size, 0, 'pagehide must clear polling'));
      check(() => assert.equal(views.size + entrances.size, 0, 'pagehide must dispose all scenes'));
      // pagehide owns resource cleanup; lifetime window listeners need explicit detachment.
      check(() => assert.equal(counts().listeners, beforePagehide.listeners));
      if (api) await bounded(track('teardown leave', () => api.leave()), 'teardown leave');
      await drain();
      check(() => assert.equal(api?.active, false, 'teardown leaves the room'));
      check(() => assert.throws(() => s.tick(), /live owned interval/));
    } catch (error) {
      errors.push(error);
      diagnostic('teardown-failure', {error: error.message});
    } finally {
      // Emergency cleanup still reports the leak; it cannot turn a failed assertion green.
      check(() => assert.equal(intervals.size, 0, 'owned interval leaked'));
      for (const id of [...intervals.keys()]) globals.clearInterval(id);
      for (const [type, set] of listeners) for (const listener of [...set]) window.removeEventListener(type, listener);
      hooks.clear(); interactions.clear();
      check(() => assert.deepEqual(counts(), empty, 'all owned work and resources must quiesce'));
      check(() => assert.equal(allocated, cleared, 'every allocated interval must be cleared'));
      check(() => assert.deepEqual(toasts.map(item => item.message), s.expectedToasts, 'unexpected controller toast'));
      errors.push(...operationErrors);
      t.diagnostic(`NX06 teardown ${JSON.stringify({scenario: t.name, ...counts(), allocated, cleared, disposed})}`);
      controller.harness.current = null;
      for (const [name, descriptor] of saved) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else delete globalThis[name];
      }
      for (const [name, descriptor] of saved) {
        check(() => assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, name), descriptor, `${name} descriptor restored`));
      }
    }
  }
  if (errors.length) throw new AggregateError(errors, `NX06 ${t.name}: ${errors.map(error => error.message).join('\n')}`);
}
