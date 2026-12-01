// Browser/Node shared capture diagnostics. No runtime imports at module load.
// Missing r160 capabilities stay unknown; never invent a height/fog/velocity.
export async function inspectCaptureTree(hp, {
  revision = 'unknown',
  importModule = specifier => import(specifier),
  warn = message => console.warn(message),
} = {}) {
  const missing = [], messages = [];
  const unavailable = (name, cause) => {
    missing.push(name);
    const message = `[x0a r${revision}] ${name} unavailable: ${cause}; capture degraded, excluded from parity`;
    messages.push(message);
    warn(message);
    return null;
  };
  const specs = [
    ['/js/world.js', 'surfaceY'],
    ['/js/terrain.js', 'groundHeightNoDeck'],
    ['/js/horizon.js', 'updateHorizon'],
  ];
  const loaded = await Promise.allSettled(specs.map(([url]) => importModule(url)));
  const functions = {};
  for (let i = 0; i < specs.length; i++) {
    const [url, name] = specs[i], result = loaded[i];
    if (result.status === 'rejected') {
      functions[name] = unavailable(name, `dynamic import ${url} failed (${result.reason?.message || String(result.reason)})`);
    } else if (typeof result.value?.[name] !== 'function') {
      functions[name] = unavailable(name, `dynamic import ${url} has no function export ${name}`);
    } else functions[name] = result.value[name];
  }
  const read = (name, getter) => {
    try {
      const value = getter();
      return Number.isFinite(value) ? value : unavailable(name, 'finite numeric value missing');
    } catch (error) {
      return unavailable(name, `read failed (${error.message || String(error)})`);
    }
  };
  const clearAirFogDensity = read('hp.dayNight.clearAirFogDensity', () => hp?.dayNight?.clearAirFogDensity);
  const vy = read('hp.pState.vy', () => hp?.pState?.vy);
  const pos = hp?.pState?.pos;
  const sample = name => {
    if (!functions[name]) return null;
    return read(name, () => {
      if (![pos?.x, pos?.y, pos?.z].every(Number.isFinite)) return null;
      return name === 'surfaceY' ? functions[name](pos.x, pos.z, pos.y) : functions[name](pos.x, pos.z);
    });
  };
  const surfaceY = sample('surfaceY'), groundHeightNoDeck = sample('groundHeightNoDeck');
  return {
    status: missing.length ? 'degraded' : 'available', revision: String(revision), missing, messages,
    capabilities: Object.fromEntries(specs.map(([, name]) => [name, !!functions[name] && !missing.includes(name)])),
    surfaceY, groundHeightNoDeck, clearAirFogDensity, vy,
    // Inspect availability only; native frame-loop horizon policy still owns updates.
    horizonUpdateInvoked: false,
  };
}

export const MATRIX_EPSILON = 1e-6;

// Return a condition cause rather than letting NaN/undefined pass a tolerance test.
export function matrixMismatch(name, base, other, epsilon = MATRIX_EPSILON) {
  for (const [side, value] of [['base', base], ['other', other]]) {
    if (!Array.isArray(value) || value.length !== 16) return `${name} differs: ${side} matrix missing or not 16 elements`;
    const index = value.findIndex(n => !Number.isFinite(n));
    if (index !== -1) return `${name} differs: ${side} element[${index}] is not finite`;
  }
  for (let i = 0; i < 16; i++) {
    const delta = Math.abs(base[i] - other[i]);
    if (delta > epsilon) {
      return `${name} differs: element[${i}] base=${base[i]} other=${other[i]}, |delta|=${delta} > ${epsilon}`;
    }
  }
  return null;
}
