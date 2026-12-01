import { mountNeedsHud, needsEffects } from '../../../../js/v2/needs_hud.js';
import { createSoloNeeds } from '../../../../js/v2/solo/needs.js';
import { S2C, STAT } from '../../../../js/shared/protocol.js';

export { mountNeedsHud, needsEffects, S2C, STAT };

// Each rig injects a different, real browser Document into the actual HUD.
export async function createRig(tables) {
  const frame = document.createElement('iframe');
  frame.width = '800'; frame.height = '600';
  const loaded = new Promise((resolve, reject) => {
    frame.onload = resolve; frame.onerror = reject;
  });
  frame.src = new URL('./document.html', import.meta.url).href;
  document.body.appendChild(frame);
  await loaded;
  const doc = frame.contentDocument, win = frame.contentWindow;
  const backing = new Map(), events = [], entries = [];
  const storage = {
    reads: 0, writes: 0,
    getItem(key) { this.reads++; return backing.get(key) ?? null; },
    setItem(key, value) { this.writes++; backing.set(key, value); },
  };
  const onEffects = event => events.push({ type: event.type, detail: event.detail });
  win.addEventListener('hp-v2-needs', onEffects);
  return {
    doc, win, backing, storage, events, entries,
    mount(options = {}) {
      const entry = { off: 0 };
      entry.hud = mountNeedsHud({ tables, enabled: true, document: doc, window: win, storage,
        ...options, subscribeStats(receive) { entry.receive = receive; return () => entry.off++; } });
      entries.push(entry);
      return entry;
    },
    solo() {
      let at = Date.parse('2026-11-12T03:00:00Z'), reads = 0;
      const data = new Map();
      const store = {
        get: key => structuredClone(data.get(key)),
        set: (key, value) => data.set(key, structuredClone(value)),
        tx(fn) { return fn(store); },
      };
      const adapter = createSoloNeeds({ tables, store, now: () => at,
        context: () => ({ online: true, vehicle: 0, speed: 7 }) });
      return { advance(seconds) { at += seconds * 1000; }, get reads() { return reads; },
        state() { reads++; return adapter.state(); } };
    },
    async ready() {
      await Promise.all([...doc.querySelectorAll('link')].map(link => link.sheet ? undefined :
        new Promise((resolve, reject) => { link.onload = resolve; link.onerror = reject; })));
      await new Promise(resolve => win.requestAnimationFrame(resolve));
    },
    dispose() {
      for (const entry of entries.toReversed()) entry.hud.dispose();
      win.removeEventListener('hp-v2-needs', onEffects);
      frame.remove();
    },
  };
}

export function snapshot(hud) {
  const doc = hud.element.ownerDocument;
  const bounds = node => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y, width, height };
  };
  return {
    groups: [...hud.element.querySelectorAll('.v2-need')].map(group => {
      const ring = group.querySelector('[role="progressbar"]');
      const value = group.querySelector('.v2-need-value'), label = group.querySelector('.v2-need-label');
      const svg = group.querySelector('svg');
      const labelText = doc.createRange(); labelText.selectNodeContents(label.firstChild);
      return {
        label: label.textContent, value: value.textContent,
        labelNamespace: label.namespaceURI, valueNamespace: value.namespaceURI,
        ringLabel: ring.getAttribute('aria-label'), now: ring.getAttribute('aria-valuenow'),
        min: ring.getAttribute('aria-valuemin'), max: ring.getAttribute('aria-valuemax'),
        valueText: ring.getAttribute('aria-valuetext'), low: group.dataset.low,
        status: group.querySelector('.v2-need-status').textContent,
        sameDocument: [group, ring, value, label, ...group.querySelectorAll('svg,use')].every(node => node.ownerDocument === doc),
        geometry: { group: bounds(group), ring: bounds(ring), value: bounds(value), label: bounds(labelText), icon: svg && bounds(svg) },
        svg: svg && {
          namespace: svg.namespaceURI, hidden: svg.getAttribute('aria-hidden'), focusable: svg.getAttribute('focusable'),
          viewBox: svg.getAttribute('viewBox'), width: svg.getAttribute('width'), height: svg.getAttribute('height'),
          tabIndex: svg.getAttribute('tabindex'), children: [...svg.children].map(node => node.localName),
          color: doc.defaultView.getComputedStyle(svg).color, groupColor: doc.defaultView.getComputedStyle(group).color,
        },
      };
    }),
    uses: [...hud.element.querySelectorAll('use')].map(use => ({ href: use.getAttribute('href'), namespace: use.namespaceURI })),
    forbidden: hud.element.querySelectorAll('svg text,svg title,svg path,svg image,img').length,
    hidden: hud.element.querySelector('.v2-needs-rings').hidden,
    toggle: { text: hud.element.querySelector('button').textContent, pressed: hud.element.querySelector('button').getAttribute('aria-pressed') },
  };
}
