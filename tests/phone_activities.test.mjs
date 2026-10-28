import test from 'node:test';
import assert from 'node:assert/strict';
import { registerActivityApp } from '../js/phone/activities.js';
import { visiblePhoneApps } from '../js/phone/registry.js';

test('one Activities launcher routes world interactions and cleans up both activity families', () => {
  const original = globalThis.document;
  const element = () => ({ children: [], dataset: {}, attributes: {}, setAttribute(k,v) { this.attributes[k]=v; }, append(...items) { this.children.push(...items); }, replaceChildren() { this.children = []; } });
  globalThis.document = { createElement: element, querySelector:()=>null, head:element() };
  const calls = [];
  try {
    for (const id of ['thu-vui', 'activities']) registerActivityApp({
      id, mount(host, ctx, params) { calls.push(['mount', id, params?.point, ctx.lang]); },
      unmount() { calls.push(['unmount', id]); },
    });
    const apps = visiblePhoneApps(true);
    assert.equal(apps.filter(app => app.id === 'activities').length, 1);
    assert.equal(apps.some(app => app.id === 'thu-vui'), false);
    const app = apps.find(app => app.id === 'activities'), host = element();
    app.mount(host, { lang: 'en' }, { activity: 'thu-vui' });
    const nav=()=>host.children[0].children[0];
    assert.equal(nav().children[0].textContent, 'Street life');
    assert.equal(nav().children[1].dataset.coach, 'activity.thu-vui');
    assert.equal(nav().children[0].dataset.coach, 'activity.activities');
    assert.equal(nav().children[1].attributes['aria-selected'], 'true');
    assert.equal(nav().children[0].tabIndex, -1);
    app.onParams({ activity: 'activities', point: 'chess-opera' });
    nav().children[1].onclick();
    app.unmount();
    assert.deepEqual(calls, [
      ['mount', 'thu-vui', undefined, 'en'], ['unmount', 'thu-vui'],
      ['mount', 'activities', 'chess-opera', 'en'], ['unmount', 'activities'],
      ['mount', 'thu-vui', undefined, 'en'], ['unmount', 'thu-vui'],
    ]);
  } finally { globalThis.document = original; }
});
