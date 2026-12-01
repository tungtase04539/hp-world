/** The look flag is public. Only diagnostic overrides require QA permission. */
export const GFX2_NAMES = Object.freeze(['core','grade','kits','materials','light','sky','weather','street','veg','water','surfaces','actors','lod','diet']);
const known = new Set(GFX2_NAMES);
export function parseGfx2(search = '', { qa = false, warn = message => console.warn(message) } = {}) {
  const params = search instanceof URLSearchParams ? search : new URLSearchParams(search);
  const raw = params.get('gfx2'), all = raw === '1', set = new Set();
  if (all) for (const name of GFX2_NAMES) set.add(name);
  else if (raw !== null && raw !== '0') {
    const unknown = [];
    for (const name of raw.split(',')) {
      if (known.has(name)) set.add(name);
      else if (name && !unknown.includes(name)) unknown.push(name);
    }
    if (unknown.length) warn(`[gfx2] Unknown names: ${unknown.join(', ')}`);
    if (set.size) set.add('core');
  }
  const overrides = {};
  if (qa) {
    if (['T3','T2','T2M','T1','T0'].includes(params.get('qaProfile'))) overrides.profile = params.get('qaProfile');
    const dynres = params.get('dynres');
    if (dynres === 'off' || dynres === 'auto') overrides.dynres = dynres;
    else if (dynres !== null && dynres !== '' && Number.isFinite(+dynres) && +dynres >= .5 && +dynres <= 1) overrides.dynres = +dynres;
    if (params.get('lut') === 'identity') overrides.lutIdentity = true;
    if (params.get('fxaa') === '0' || params.get('fxaa') === '1') overrides.fxaa = params.get('fxaa') === '1';
  }
  return { on: set.size > 0, all, set, source: raw === null ? 'default' : 'url', qa: overrides, has: name => set.has(name) };
}
