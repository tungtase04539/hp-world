import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { El, makeDocument, makeStorage } from './dom_stub.mjs';
import { PASSPORT_IDS } from '../../js/shared/quest3_catalog.js';
import { emit } from '../../js/gamehooks.js';

El.prototype.replaceChildren = function (...children) { this.children = []; this.append(...children); };
globalThis.document = makeDocument();
globalThis.localStorage = makeStorage();
const { init } = await import('../../js/dot3q.js');
const { createTutorialSolo, SOLO_SAVE_KEY } = await import('../../js/quest3_solo_tutorial.js');
const tutorial = JSON.parse(await readFile(new URL('../../content/dot3q/tutorial.json', import.meta.url)));

test('configured server with solo selection keeps local skips and post-graduation passport working', async () => {
  for (const finished of [false, true]) {
    document = makeDocument(); localStorage = makeStorage();
    const saved = createTutorialSolo({ storage: localStorage });
    if (finished) saved.act({ type: 'skipAll' });
    else localStorage.setItem('hp3d.quest3.hints', 'off');
    const landmark = { id: 'opera', x: 10, z: 10, reachable: true };
    const ctx = { net: { online: false, quest3: { enabled() { throw Error('solo must not use network'); } } },
      returning: false, quest3Content: { tutorial }, signs: PASSPORT_IDS.map((id, i) => ({ lm: id === 'opera' ? landmark : { id, x: 100 + i * 10, z: 100, reachable: true } })), questEntries: [],
      pState: { pos: { x: 10, z: 10 } }, world: {}, place() {}, dayNight: { hours: 10 }, ui: { toast() {} } };
    const controller = await init(ctx);
    try {
      controller.start(); emit('frame', .2);
      await new Promise(resolve => setTimeout(resolve, 1100));
      emit('questBoard', landmark);
      const restored = createTutorialSolo({ storage: localStorage });
      assert.deepEqual(restored.state.passport, ['opera']);
      assert.equal(restored.state.onboarding.finished, finished);
      assert.ok(localStorage.getItem(SOLO_SAVE_KEY));
    } finally { controller.destroy(); }
  }
});

test('quest book exposes accept and claim actions with the actual definition', async () => {
  document = makeDocument();
  const { createQuestBook } = await import('../../js/ui/questbook3.js');
  const q = JSON.parse(await readFile(new URL('../../content/dot3q/main.json', import.meta.url))).quests[0];
  q.status = 'live';
  const calls = [];
  const book = createQuestBook({ host: document.body, lang: 'en', onAction: (...args) => calls.push(args) });
  book.render({ catalog: [q], showAll: true });
  book.element.descendants().find(e => e.tagName === 'BUTTON' && e.textContent === 'Accept quest').click();
  assert.equal(calls[0][0], 'start'); assert.equal(calls[0][1].id, q.id);
  book.render({ catalog: [q], progress: [{ questId: q.id, status: 'done' }], showAll: true });
  book.element.descendants().find(e => e.tagName === 'BUTTON' && e.textContent === 'Done').click();
  book.element.descendants().find(e => e.tagName === 'BUTTON' && e.textContent === 'Claim reward').click();
  assert.equal(calls[1][0], 'claim'); assert.equal(calls[1][1].id, q.id);
  book.destroy();
});
