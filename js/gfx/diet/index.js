import { qaAllowed } from '../../qagate.js';
import { TIER } from '../../device.js';
import { mergeClassA } from './merge.js';
import { selectedClasses, roadMaterialAllowlist } from './classes.js';
import { smallCasterRule } from './shadow.js';
export { dietOn } from './flag.js';
let current = Object.freeze({ on: false, classes: {}, buildMs: 0, extraGeoBytes: 0, excluded: {} });
let lastTick = -Infinity;
let qaTiming=false;
const tickSamples=[];
const applied = new WeakSet();
function geometryBytes(scene) {
  const seen=new Set();let n=0;
  scene.traverse(o=>{if(o.geometry)for(const a of [...Object.values(o.geometry.attributes),o.geometry.index].filter(Boolean)){
    const buffer=(a.array||a.data?.array)?.buffer;if(buffer&&!seen.has(buffer)){seen.add(buffer);n+=buffer.byteLength;}
  }});return n;
}
export function dietStats() {
  const samples=[...tickSamples].sort((a,b)=>a-b);
  return structuredClone({...current,tick:{n:samples.length,p95:samples[Math.min(samples.length-1,Math.floor(samples.length*.95))]||0,max:samples.at(-1)||0}});
}
function expose() {
  if (!qaAllowed() || !globalThis.window) return;
  const attach = () => {
    if (!window.__hp || Object.hasOwn(window.__hp, 'diet')) return;
    Object.defineProperty(window.__hp, 'diet', { enumerable: true, get: dietStats });
  };
  if (window.__hp) attach();
  else window.addEventListener?.('hp3d:world-started', attach, { once: true });
}
export function applyDiet(ctx) {
  if (applied.has(ctx.scene)) return dietStats();
  const begin = performance.now(), original = Math.random;
  let seed = 0x58423133;
  Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  try {
    current = { on: true, classes: {}, buildMs: 0, extraGeoBytes: 0, excluded: {} };
    const search = globalThis.location?.search || '', qa = qaAllowed();
    const use = selectedClasses(search, qa);
    qaTiming=qa;tickSamples.length=0;
    ctx = { ...ctx, TIER: ctx.TIER ?? TIER, qaProfile: ctx.qaProfile ?? new URLSearchParams(search).get('qaProfile') };
    const runA=use('A'),runShadow=qa && ctx.shadowOn && ctx.qaProfile==='T2M';
    let bytesBefore=0;
    if(runA || runShadow) ctx.scene.updateMatrixWorld(true);
    if(runA){
      ctx.farSet=new Set((ctx.farHideList || []).map(e=>e[0]));
      ctx.materialAllowlist=roadMaterialAllowlist(ctx.scene,ctx.THREE);
      bytesBefore=geometryBytes(ctx.scene);
    }
    current.shadow=smallCasterRule(ctx);
    if (runA) {
      current.classes.A = mergeClassA(ctx, current);
      current.extraGeoBytes=geometryBytes(ctx.scene)-bytesBefore;
    }
    applied.add(ctx.scene);
  } finally {
    Math.random = original;
    current.buildMs = performance.now() - begin;
  }
  expose();
  console.log('[gfx/diet]', JSON.stringify(current));
  return dietStats();
}
export function dietTick(_px, _pz, now = performance.now()) {
  if (now - lastTick < 250) return;
  const start=qaTiming?performance.now():0;
  lastTick = now;
  // B has no safe production owners in this base; no scene traversal here.
  if(qaTiming&&tickSamples.length<4096)tickSamples.push(performance.now()-start);
}
