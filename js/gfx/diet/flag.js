// Temporary sub-flag until X0d provides the shared flags module. No import effects.
export function dietOn(search = globalThis.location?.search || '') {
  const value = new URLSearchParams(search).get('gfx2');
  return value === '1' || (value || '').split(',').includes('diet');
}
