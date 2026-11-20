await import('../net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';

const THREE = await import('three');
const {installNq} = await import('../../js/nq/index.js');
const {createBoardStore} = await import('../../js/nq/board/store.js');
const {SITE} = await import('../../js/nq/site.js');
const {board_templates: templates} = await import('../../js/nq/glue/content.js');
const makeCanvas = document.createElement.bind(document);
const at = Date.parse('2026-11-20T08:00:00+07:00');

function host(storage, request) {
  const previous = {window: globalThis.window, document: globalThis.document};
  class Element extends EventTarget {
    children = [];
    style = {};
    dataset = {};
    append(...nodes) { for (const node of nodes) { node.parentNode = this; this.children.push(node); } }
    appendChild(node) { this.append(node); return node; } // SPAWN1: first arrival now mounts the real role picker.
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(node => node !== this); }
    attributes = {};
    setAttribute(key,value) { this.attributes[key] = String(value); }
    getAttribute(key) { return this.attributes[key] ?? null; }
    focus() { doc.activeElement = this; }
    querySelector() { return null; }
  }
  const win = new EventTarget(), doc = new EventTarget(), hooks = new Set();
  Object.assign(win, {CustomEvent, location: {hostname: 'example.org', search: '?nq2011=1&nq2011sync=1'}});
  Object.assign(doc, {head: new Element(), body: new Element(), documentElement: {lang: 'vi'}, defaultView: win,
    createElement: tag => tag === 'canvas' ? makeCanvas(tag) : new Element(), querySelector: () => null});
  Object.assign(globalThis, {window: win, document: doc});
  const hook = fn => { hooks.add(fn); return () => hooks.delete(fn); };
  const game = {tier: 1, scene: new THREE.Scene(), world: {colliders: []},
    pState: {pos: {...SITE.yard.centre, y: 2}, yaw: 0},
    hooks: {on: (_type, fn) => hook(fn), addInteraction: hook},
    interior: {active: false, adopt() {}, transition: async fn => fn()},
    net: {online: true, nqBoardApi: request, social: {trust: () => ({caps: {freeSay: false, readFree: false}})}}};
  return {game, win, doc, hooks, restore: () => Object.assign(globalThis, previous)};
}

test('CIFIX68 default sync starts inside the school and keeps post acknowledgements across installations', {timeout: 10000}, async () => {
  const values = new Map(), calls = [];
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  const store = createBoardStore({storage, now: () => at});
  assert.equal(store.post({id: 'cifix68-board', kind: 'tpl', sig: 'student', tpl: {
    o: templates.openers[0].id, t: templates.targets[0].id, w: templates.wishes[0].id,
  }}).ok, true);
  const saved = store.list();
  const request = async (method, body, query) => {
    calls.push({method, body, query});
    return {ok: true, data: method === 'GET' ? {enabled: true, entries: []} : {enabled: true, entry: {
      id: '1', surface: body.surface, kind: body.kind, tpl: body.tpl, text: null,
      sig: body.sig, khoa: null, day: saved[0].day, at,
    }}};
  };
  const flush = () => new Promise(resolve => setImmediate(resolve));
  for (let round = 0; round < 2; round++) {
    const h = host(storage, request);
    let api;
    try {
      api = await installNq(h.game, {win: h.win, doc: h.doc, storage, now: () => at, AudioContext: null});
      await api.ready;
      await flush();
      assert.deepEqual(calls.filter(call => call.method === 'GET').map(call => call.query).sort(),
        Array.from({length: round + 1}, () => ['?surface=board', '?surface=wall']).flat().sort(),
        'the default loader must create sync and pull both surfaces without an entry event');
      h.win.dispatchEvent(new CustomEvent('hp3d:nq', {detail: {type: 'board_post'}}));
      h.win.dispatchEvent(new CustomEvent('hp3d:nq', {detail: {type: 'board_post'}}));
      await flush();
      assert.deepEqual(calls.filter(call => call.method === 'POST').map(call => call.body.clientId), ['cifix68-board']);
      assert.deepEqual(JSON.parse(values.get('hp3d.nq.board.v1')).entries, saved);
      assert.equal(JSON.parse(values.get('hp3d.nq.sync.v1')).pushed.board['cifix68-board'], 'remote-board-1');
    } finally {
      await api?.dispose();
      h.restore();
      assert.equal(h.hooks.size, 0);
      assert.equal(h.game.scene.children.length, 0);
    }
  }
});
