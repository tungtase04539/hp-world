import { createTestDocument } from '../../../../tools/qa/i1d_test_support.mjs';

// CPU-only DOM/input ports. Canvas creation is observed without opening WebGL.
export function fishingDOM() {
  const doc = createTestDocument(), created = [], calls = [], clean = [];
  const create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = create(tag), set = node.setAttribute.bind(node);
    node.setAttribute = (key, value) => {
      set(key, value);
      if (key.startsWith('data-')) node.dataset[key.slice(5).replace(/-([a-z])/g, (_m, c) => c.toUpperCase())] = String(value);
    };
    if (tag === 'canvas') node.getContext = undefined;
    const captured = new Set();
    node.setPointerCapture = id => captured.add(id);
    node.releasePointerCapture = id => captured.delete(id);
    node.hasPointerCapture = id => captured.has(id);
    created.push(node);
    return node;
  };
  const root = doc.createElement('main'), input = doc.createElement('aside');
  doc.body.append(root, input);
  const kit = {
    ensureCss() {}, glyph: () => doc.createElement('span'),
    render: Object.fromEntries(['MiniGameFrame', 'QualityMeter', 'ShiftTimer'].map(kind => [kind, props => {
      calls.push({ kind, props });
      return doc.createElement('section');
    }])),
    update(element, props) { calls.push({ kind: 'update', element, props }); },
  };
  const scene = {
    mount: () => ({ update() {}, dispose: () => clean.push('scene') }),
    set(model) { calls.push({ kind: 'scene.set', model }); },
  };
  const camera = { enter: () => ({ update() {}, dispose: () => clean.push('camera') }) };
  return { doc, root, input, kit, scene, camera, created, calls, clean };
}

export function emit(target, type, fields = {}) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, fields);
  target.dispatchEvent(event);
  return event;
}
