// Immutable BASE substitution only at the production files changed by CVHFLAG1.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
let base;
const root = new URL('../', import.meta.url);
const files = new Set(['js/world.js', 'js/lm/registry.js', 'js/lm/cvhkhu_site.js']);
export function initialize(data) { base = data.base; }
export async function load(url, context, next) {
  if (base && url.startsWith(root.href)) {
    const relative = url.slice(root.href.length).split('?')[0];
    if (files.has(relative)) return { format: 'module', shortCircuit: true,
      source: execFileSync('git', ['show', base + ':' + relative], {
        cwd: fileURLToPath(root), encoding: 'utf8', timeout: 20000, maxBuffer: 8 << 20,
      }) };
  }
  return next(url, context);
}
