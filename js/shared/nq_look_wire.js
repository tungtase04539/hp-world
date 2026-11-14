// Look codes are independent of the eight appearance bytes and roleplay outfits.
import {NQ_LOOKS, nqCostumeKey, nqLookExtras, readSavedNqLook} from './nq_looks.js';
export {nqCostumeKey, nqLookExtras, readSavedNqLook};

export function nqLookOk(value) { return NQ_LOOKS.includes(value); }

export function nqLookFar(look, gender) {
  switch (look) {
    case 'hs': case 'hs_bow': case 'hsw': return 0xf4f5f2;
    case 'cn': return 0x1f2a55;
    case 'le': return gender === 'female' ? 0xf5f3ee : 0x1e2a3e;
    default: return null;
  }
}

export function nqWireLook({costume, gender, saved} = {}) {
  if (!costume || !NQ_LOOKS.some(look => nqCostumeKey(look, gender) === costume)) return 'none';
  let look = nqLookOk(saved?.look) && nqCostumeKey(saved.look, gender) === costume
    ? saved.look : NQ_LOOKS.find(token => nqCostumeKey(token, gender) === costume);
  if (look === 'hs_bow' && gender !== 'female') look = 'hs';
  return look ?? 'none';
}
