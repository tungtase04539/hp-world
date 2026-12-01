// Keep this edge tiny: neither the city stage nor JSON is fetched before proof.
import { lt4v4Enabled } from './flag.js';
import { on } from '../gamehooks.js';
const clients = new WeakMap();
export function early(ctx) {
  if (ctx?.net && lt4v4Enabled(globalThis.location?.search)) ctx.net.match?.enable();
}
export function init(ctx) {
  if (!ctx?.net?.match || !lt4v4Enabled(globalThis.location?.search) || clients.has(ctx)) return;
  early(ctx);
  let live = null, pending = false, ended = false;
  function check() {
    if (ended) return;
    if (!ctx.net.match.supported()) { live?.dispose(); live = null; return; }
    if (pending || live) return;
    pending = true;
    import('./client.js').then(async ({ createClient }) => {
      if (!ended && ctx.net.match.supported()) live = await createClient(ctx);
      if (ended || !ctx.net.match.supported()) { live?.dispose(); live = null; }
    }).catch(error => console.warn('[match4v4]', error)).finally(() => { pending = false; });
  }
  const off = on('frame', check);
  const dispose = () => { ended = true; off(); live?.dispose(); clients.delete(ctx); };
  clients.set(ctx, dispose);
  if (!ctx.net.match.supported()) return dispose;
  check();
  return dispose;
}
