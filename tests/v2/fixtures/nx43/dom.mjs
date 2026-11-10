// Observe writes to existing controls, including those detached by a resize.
// This adds no layout, visibility, selector or Tab-behavior emulation.
export function watchWrites(root) {
  const nodes = [root, ...root.querySelectorAll('*')], writes = [], undo = [];
  let active = false;
  for (const el of nodes) {
    const record = kind => { if (active) writes.push({kind, connected: el.isConnected, tag: el.tagName}); };
    for (const name of ['replaceChildren', 'setAttribute', 'removeAttribute', 'remove', 'focus']) {
      const own = Object.getOwnPropertyDescriptor(el, name), original = el[name];
      el[name] = function (...args) { record(name); return original.apply(this, args); };
      undo.push(() => own ? Object.defineProperty(el, name, own) : delete el[name]);
    }
    for (const name of ['textContent', 'disabled', 'tabIndex']) {
      const own = Object.getOwnPropertyDescriptor(el, name);
      let proto = el, descriptor;
      while (proto && !descriptor) { descriptor = Object.getOwnPropertyDescriptor(proto, name); proto = Object.getPrototypeOf(proto); }
      let value = el[name];
      Object.defineProperty(el, name, {configurable: true, get() { return descriptor?.get ? descriptor.get.call(this) : value; },
        set(next) { record(name); if (descriptor?.set) descriptor.set.call(this, next); else value = next; }});
      undo.push(() => own ? Object.defineProperty(el, name, own) : delete el[name]);
    }
  }
  return {writes, start() { active = true; }, stop() { active = false; for (const fn of undo.reverse()) fn(); }};
}

export function resize(width, height) {
  window.innerWidth = width; window.innerHeight = height;
  window.dispatchEvent(new Event('resize'));
}

export function key(target, value) {
  const event = new Event('keydown', {cancelable: true});
  Object.defineProperty(event, 'key', {value});
  target.dispatchEvent(event);
  return event;
}
