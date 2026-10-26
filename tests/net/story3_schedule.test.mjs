import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeDocument } from './dom_stub.mjs';
import { createStoryUI } from '../../js/ui/story3.js';

test('solo opening control follows an NPC closing while its conversation remains open', t => {
  let frameTime=0;
  t.mock.method(performance,'now',()=>frameTime+=300);
  const previousWindow=globalThis.window;
  globalThis.window={dispatchEvent() {}};
  globalThis.location = { hostname: '127.0.0.1', search: '?quest3Staging=1' };
  globalThis.document = makeDocument();
  const create = document.createElement;
  document.createElement = tag => {
    const e = create(tag);
    e.replaceChildren = () => { for (const c of [...e.children]) e.removeChild(c); };
    return e;
  };
  document.createElementNS = (_ns, tag) => document.createElement(tag);
  // SVG kit icons now prepend to action buttons in the real UI.
  const prototype = Object.getPrototypeOf(document.body);
  prototype.prepend = function (el) { this.insertBefore(el, this.firstChild); };
  const q = JSON.parse(fs.readFileSync(new URL('../../content/dot3q/main.json', import.meta.url))).quests[0];
  q.status = 'live';
  q.version = 29; q.giver = {npcId:'man_ga'}; q.steps[0].target = {npcId:'man_ga',radiusM:4};
  delete q.deskFallback; // Exercise scheduled dialogue, independently of D4 written notes.
  const dayNight = { hours: 16.99, t: 16.99 / 24, clockString: '16:59' };
  const ui = createStoryUI({ host: document.body, ctx: { dayNight, pState: { pos: { x: 6, z: 4 } },
    signs: [{ lm: { id: 'station', x: 0, z: 0 } }],
    quest3Content: { npcs: { npcs: [{ id: 'man_ga', landmarkId: 'station', hours: [9, 17] }] } } },
    solo: {}, catalog: () => [q], progress: () => [], receive() {}, refresh() {}, lang: () => 'vi' });
  try {
    ui.show();
    const control = ui.element.children.find(e => e.dataset.storyAction === 'set_time');
    assert.equal(control.hidden, true);
    dayNight.hours = 17; ui.tick();
    assert.equal(control.hidden, false);
    control.onclick({ stopPropagation() {} });
    assert.equal(dayNight.t, 9 / 24);
    dayNight.hours = 9; ui.tick();
    assert.equal(ui.element.children.find(e => e.dataset.storyAction === 'set_time').hidden, true);
  } finally { ui.destroy(); globalThis.window=previousWindow; }
});
