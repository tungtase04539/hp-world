import { qaAllowed } from '../../qagate.js';
export function streetEnabled(search = globalThis.location?.search || '') {
 const value = new URLSearchParams(search).get('gfx2');
 return value === '1' || !!value?.split(',').includes('street');
}
const override = globalThis.window?.__hpGfx2Street;
export const STREET_ON = qaAllowed() && typeof override === 'boolean' ? override : streetEnabled();
export const STREET_WIRES = !(qaAllowed() && new URLSearchParams(globalThis.location?.search || '').get('gfx2street') === 'nowires');
