/** Look opt-in, independent of host. Only diagnostic overrides require QA permission. */
export const GFX2_NAMES = Object.freeze(['core', 'grade', 'kits', 'materials', 'light', 'sky', 'weather', 'street', 'veg', 'water', 'surfaces', 'actors', 'lod', 'diet']);
const known = new Set(GFX2_NAMES);
const paramsOf = search => search instanceof URLSearchParams ? search : new URLSearchParams(search || '');
export function parseGfx2(search, { warn = message => console.warn(message) } = {}) {
  const value = paramsOf(search).get('gfx2'), all = value === '1', set = new Set();
  if (all) for (const name of GFX2_NAMES) set.add(name);
  else if (value !== null && value !== '0' && value !== '') {
    const unknown = new Set();
    for (const name of value.split(',')) { if (known.has(name)) set.add(name); else unknown.add(name); }
    if (unknown.size) warn(`[gfx2] Unknown names ignored: ${[...unknown].join(', ')}`);
  }
  if (set.size) set.add('core');
  return { on: set.size > 0, all, set, source: value === null ? 'absent' : 'url', has: name => set.has(name) };
}
export function parseGfxQA(search, { qa = false } = {}) {
  if (!qa) return {};
  const params = paramsOf(search), out = {}, profile = params.get('qaProfile'), dynres = params.get('dynres');
  if (['T3', 'T2', 'T2M', 'T1', 'T0'].includes(profile)) out.profile = profile;
  if (dynres === 'off' || dynres === 'auto') out.dynres = dynres;
  else if (dynres !== null && dynres.trim() && Number.isFinite(+dynres) && +dynres >= .5 && +dynres <= 1) out.dynres = +dynres;
  if (params.get('lut') === 'identity') out.lut = 'identity';
  if (params.get('fxaa') === '0' || params.get('fxaa') === '1') out.fxaa = params.get('fxaa') === '1';
  return out;
}
