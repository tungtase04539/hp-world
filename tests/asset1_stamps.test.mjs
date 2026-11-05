import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeDocument, makeStorage} from './net/dom_stub.mjs';
await import('./net/register.mjs');
const {installTourStamps} = await import('../js/tour/stamps.js');
const {visiblePhoneApps} = await import('../js/phone/registry.js');
const {SOLO_KEY} = await import('../js/tour/progress.js');
const art = {'stamp.opera':'opera', 'stamp.quanhoa':'quanhoa', 'stamp.lechan':'lechan', 'stamp.tambac':'lake', 'stamp.chosat':'market', 'stamp.port':'port'};
const ids = ['stamp.opera', 'stamp.breakfast', 'stamp.quanhoa', 'stamp.lechan', 'stamp.tambac', 'stamp.chosat', 'stamp.port'];

for (const count of [0, 3, 7]) test(`album with ${count} collected stamps uses CDE art in tiles and selected details`, async () => {
  const prior = {document, window, fetch: globalThis.fetch, localStorage: globalThis.localStorage};
  globalThis.document = makeDocument(); document.documentElement.lang = 'vi';
  const create = document.createElement; document.createElement = tag => {const e = create(tag); e.prepend = child => e.insertBefore(child, e.firstChild); return e;};
  globalThis.window = new EventTarget(); globalThis.localStorage = makeStorage();
  localStorage.setItem(SOLO_KEY, JSON.stringify(ids.slice(0, count)));
  globalThis.fetch = async url => ({ok: true, json: async () => JSON.parse(fs.readFileSync(new URL('../' + url, import.meta.url), 'utf8'))});
  const host = document.createElement('main'), dispose = installTourStamps({});
  const app = visiblePhoneApps(true).find(a => a.id === 'tour-stamps');
  const settle = async () => {for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve));};
  try {
    app.mount(host); await settle();
    for (const id of ids) {
      const card = host.descendants().find(e => e.dataset.stamp === id), owned = ids.slice(0, count).includes(id);
      assert.equal(card.classList.contains('collected'), owned);
      const button = card.children.find(e => e.tagName === 'BUTTON');
      const img = button.children.find(e => e.tagName === 'IMG');
      if (art[id]) {
        assert.ok(img, id + ': approved engraved image'); assert.equal(img.src, `assets/art/cde/C_stamp_${art[id]}.webp`);
        assert.equal(img.classList.contains('is-collected'), owned); assert.equal(img.classList.contains('is-uncollected'), !owned);
        assert.equal(img.classList.contains('cde-art'), false, 'album art cannot inherit the quest book float');
      } else {assert.equal(img, undefined); assert.ok(button.children.some(e => e.tagName === 'SVG'));}
      button.onclick(); await settle();
      const detail = host.descendants().find(e => e.classList.contains('tour-selected-title'));
      if (art[id]) {
        const selected = detail.children.find(e => e.tagName === 'IMG'); assert.equal(selected?.src, img.src);
        assert.equal(selected.classList.contains('is-collected'), owned);
      } else assert.equal(detail.children[0].tagName, 'SVG', 'breakfast at the opera keeps its bowl icon');
    }
    assert.deepEqual(JSON.parse(localStorage.getItem(SOLO_KEY)), ids.slice(0, count), 'selection does not collect a stamp');
  } finally {app.unmount(); dispose(); Object.assign(globalThis, prior);}
});
