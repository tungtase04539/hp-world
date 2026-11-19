// LEGAL1: renders one legal page with a tiny DOM stand-in and prints the resulting nodes as JSON.
// Usage: node legal1_render.mjs <terms|privacy|download> <vi|en> [online]. Run as a child process: site mode is fixed at import.
const [kind, language, server] = process.argv.slice(2);
const store = new Map();
globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); } };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.location = { search: `?lang=${language}${server ? '&server=wss://play.example.test' : ''}`, hostname: 'example.test', href: 'https://example.test/' + kind + '.html' };
function node(tag, text = '') {
  const n = { tag, children: [], lang: '', className: '', dataset: {}, listeners: {}, textContent: text,
    append(...c) { for (const x of c) { if (x.parent) x.parent.children.splice(x.parent.children.indexOf(x), 1); x.parent = n; n.children.push(x); } },
    replaceChildren() { for (const x of n.children) x.parent = null; n.children = []; },
    addEventListener(t, f) { n.listeners[t] = f; }, setAttribute(k, v) { n[k] = v; },
    cloneNode() { const c = node(tag, n.textContent); c.lang = n.lang; c.children = n.children.map(x => x.cloneNode()); return c; },
    querySelector(sel) { return n.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) { const out = []; const walk = x => { for (const c of x.children) { if (c.tag === sel) out.push(c); walk(c); } }; walk(n); return out; } };
  return n;
}
const main = node('main');
for (const l of ['vi', 'en']) { const d = node('details'); d.lang = l; d.append(node('summary', 'retention-' + l)); main.append(d); }
globalThis.document = { title: '', documentElement: { lang: 'vi', dataset: {} }, body: node('body'), createElement: tag => node(tag), createTextNode: text => node('#text', text),
  querySelector: sel => sel === 'main' ? main : null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {} };
const { renderDemoPage } = await import(new URL('../../js/demo.js', import.meta.url).href);
renderDemoPage(kind);
const flat = n => [{ tag: n.tag, text: n.textContent, lang: n.lang, className: n.className, href: n.href }, ...n.children.flatMap(flat)];
console.log(JSON.stringify({ title: document.title, nodes: main.children.flatMap(flat) }));
