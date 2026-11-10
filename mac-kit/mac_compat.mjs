import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

export const metalSource = source => source.replaceAll('--use-angle=d3d11', '--use-angle=metal');
// Node 24 synchronous hooks also cover the repo's CLI entry point. Nothing in
// the worktree is patched, so these compatibility changes cannot enter commits.
export function installMacHooks() { return registerHooks({
  resolve(specifier, context, next) {
    const result = next(specifier, context);
    if (result.url.endsWith('/tools/qa/gpulock.mjs'))
      return { url: new URL('./mac_gpulock.mjs', import.meta.url).href, shortCircuit: true };
    return result;
  },
  load(url, context, next) {
    if (url.startsWith('file:') && /\/tools\/qa\/[^/]+\.mjs$/.test(url))
      return { format: 'module', source: metalSource(fs.readFileSync(fileURLToPath(url), 'utf8')), shortCircuit: true };
    return next(url, context);
  }
}); }
if (process.platform === 'darwin') installMacHooks();
