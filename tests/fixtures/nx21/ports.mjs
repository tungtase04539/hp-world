import assert from 'node:assert/strict';

// A strict G14/host double, following g3a_frame's ABI. Rectangles below model
// the host's available slots; they exercise placement, not browser CSS/raster.
export function hostPorts({ width = 390, height = 844, touch = () => {} } = {}) {
  const counts = { created: 0, listeners: 0, input: 0, camera: 0, releasedInput: 0, releasedCamera: 0, holds: 0, widgets: [] };
  let viewport = { width, height };
  const rect = (left, top, w, h) => ({ left, top, width: w, height: h, right: left + w, bottom: top + h });
  const stageRect = () => rect(12, 70, viewport.width - 24, viewport.height - 280);
  class Target extends EventTarget {
    addEventListener(...args) { touch('listener.add:' + args[0]); counts.listeners++; super.addEventListener(...args); }
    removeEventListener(...args) { counts.listeners--; super.removeEventListener(...args); }
  }
  class Element extends Target {
    constructor(tag, doc) {
      super(); touch('DOM.create:' + tag); counts.created++;
      this.tagName = tag.toUpperCase(); this.ownerDocument = doc; this.children = []; this.dataset = {}; this.attrs = {};
      this.style = { setProperty: (key, value) => { this.style[key] = String(value); } };
      this.className = ''; this.hidden = false; this._text = ''; this.value = '0';
      this.classList = { add: (...names) => { this.className += ' ' + names.join(' '); }, remove() {} };
    }
    append(...nodes) { touch('DOM.append'); for (const node of nodes) { node.remove(); this.children.push(node); node.parentNode = this; } }
    prepend(node) { node.remove(); this.children.unshift(node); node.parentNode = this; }
    remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter(n => n !== this); this.parentNode = null; } }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map(n => n.textContent).join(''); }
    setAttribute(key, value) { this.attrs[key] = String(value); }
    getAttribute(key) { return this.attrs[key]; }
    setPointerCapture() {}
    releasePointerCapture() {}
    focus() {}
    matches(selector) {
      const data = /^\[data-([\w-]+)="([^"]+)"\]$/.exec(selector);
      if (data) return this.dataset[data[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase())] === data[2];
      return selector.startsWith('.') ? this.className.split(/\s+/).includes(selector.slice(1)) : this.tagName.toLowerCase() === selector;
    }
    querySelectorAll(selector) { return this.children.flatMap(node => [...(selector.split(',').some(s => node.matches(s)) ? [node] : []), ...node.querySelectorAll(selector)]); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    closest(selector) { return this.matches(selector) ? this : this.parentNode?.closest(selector); }
    find(predicate) { return predicate(this) ? this : this.children.map(n => n.find(predicate)).find(Boolean); }
    getContext() { return new Proxy({}, { get: (_, key) => key === 'measureText' ? value => ({ width: String(value).length * 7 }) : () => {} }); }
    getBoundingClientRect() {
      const stage = stageRect(), slot = this.dataset.portSlot;
      if (this.hidden) return rect(0, 0, 0, 0);
      if (slot === 'stage') return stage;
      if (slot === 'gauges') return rect(12, stage.bottom + 8, stage.width, 60);
      if (slot === 'controls') return rect(12, stage.bottom + 76, stage.width, 110);
      if (slot === 'hint') return rect(12, stage.bottom + 78, stage.width, 20);
      if (slot === 'feedback') return rect(12, stage.top, 100, 24);
      const id = this.dataset.crane;
      if (['corner', 'offset', 'predictor'].includes(id)) {
        const w = id === 'corner' ? 24 : id === 'offset' ? 180 : 200;
        return rect(stage.left + parseFloat(this.style.left || '0'), stage.top + parseFloat(this.style.top || '0'), w, 24);
      }
      if (id === 'finish') return rect(viewport.width - 90, stage.bottom + 118, 76, 48);
      if (id === 'signal' || id === 'status') return rect(0, 0, 0, 0);
      return rect(0, 0, viewport.width, viewport.height);
    }
  }
  const win = new Target(); win.matchMedia = () => Object.assign(new Target(), { matches: false });
  const doc = Object.assign(new Target(), { defaultView: win, documentElement: { dataset: {} } });
  doc.createElement = tag => new Element(tag, doc);
  doc.head = doc.createElement('head'); doc.body = doc.createElement('body');
  const root = doc.createElement('main');
  const keys = (props, expected, widget) => assert.deepEqual(Object.keys(props).sort(), [...expected].sort(), 'NX21_FRAME_SLOTS: G14 ' + widget);
  function update(node, props) {
    if (node.component === 'frame') { keys(props, ['title'], 'MiniGameFrame.update'); node.titleNode.textContent = props.title; }
    else if (node.component === 'timer') { keys(props, ['remainingS'], 'ShiftTimer.update'); node.textContent = String(props.remainingS); }
    else if (node.component === 'meter') { keys(props, ['quality', 'estimate', 'label'], 'QualityMeter.update'); node.textContent = props.label; }
    else assert.fail('NX21_FRAME_SLOTS: update target must be a G14 widget');
  }
  const kit = {
    ensureCss() { touch('kit.ensureCss'); }, update,
    render: {
      ShiftTimer(props) {
        touch('kit.ShiftTimer'); counts.widgets.push('ShiftTimer'); keys(props, ['remainingS'], 'ShiftTimer');
        const node = doc.createElement('span'); node.component = 'timer'; update(node, props); return node;
      },
      QualityMeter(props) {
        touch('kit.QualityMeter'); counts.widgets.push('QualityMeter'); keys(props, ['quality', 'estimate', 'label'], 'QualityMeter');
        const node = doc.createElement('meter'); node.component = 'meter'; update(node, props); return node;
      },
      MiniGameFrame(props) {
        touch('kit.MiniGameFrame'); counts.widgets.push('MiniGameFrame'); keys(props, ['title', 'header', 'body'], 'MiniGameFrame');
        assert.ok(props.header instanceof Element && props.body instanceof Element, 'NX21_FRAME_SLOTS: actual header/body elements');
        const node = doc.createElement('section'); node.component = 'frame'; node.titleNode = doc.createElement('h2');
        const leave = doc.createElement('button'); leave.dataset.action = 'leave';
        node.append(node.titleNode, props.header, props.body, leave); update(node, { title: props.title }); return node;
      },
    },
  };
  const input = { acquire({ owner, root: frame, onDisconnect }) {
    touch('input.acquire'); assert.equal(owner, 'port'); assert.equal(frame.component, 'frame'); counts.input++; counts.disconnect = onDisconnect;
    return { releaseHolds() { counts.holds++; }, release() { counts.releasedInput++; } };
  } };
  const camera = { isCamera: true, acquire({ owner, root: frame }) {
    touch('camera.acquire'); assert.equal(owner, 'port'); assert.equal(frame.component, 'frame'); counts.camera++;
    return { resize(bounds) { counts.resize = bounds; }, release() { counts.releasedCamera++; } };
  }, setView(pose) { counts.view = pose; touch('camera.setView'); },
  project([x, y, z]) { return { x: .5 + x / 100, y: .5 - (y + z / 2) / 100, visible: true }; } };
  const scene = { isScene: true, children: [], add(node) { touch('scene.add'); this.children.push(node); node.parent = this; }, remove(node) { touch('scene.remove'); this.children = this.children.filter(n => n !== node); node.parent = null; } };
  const renderer = { domElement: doc.createElement('canvas'), render() { touch('renderer.render'); } };
  const clock = { nowMs() { touch('clock.nowMs'); return 200; } };
  return { counts, doc, win, root, kit, input, camera, scene, renderer, clock, host: {},
    viewport(w, h) { viewport = { width: w, height: h }; }, stageRect };
}

export function census(root) {
  let calls = 0, tris = 0, lights = 0;
  root.traverse(node => {
    if (node.isMesh || node.isLine) calls++;
    if (node.isMesh) tris += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3 * (node.isInstancedMesh ? node.count : 1);
    if (node.isLight) lights++;
  });
  return { calls, tris, lights };
}
