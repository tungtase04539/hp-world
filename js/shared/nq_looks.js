// Shared by the client and server; look tokens also encode the optional bow.
export const NQ_LOOKS = Object.freeze(['none', 'hs', 'hs_bow', 'hsw', 'cn', 'le']);
export const NQ_COSTUME_KEYS = Object.freeze(['nq_hs', 'nq_hsw', 'nq_cn', 'nq_le']);
export const NQ_LOOK_STORAGE = 'hp3d.nq.uniform.v1';

export function nqCostumeKey(look, gender) {
  switch (look) {
    case 'hs': case 'hs_bow': return 'nq_hs';
    case 'hsw': return 'nq_hsw';
    case 'cn': return 'nq_cn';
    case 'le': return 'nq_le';
    default: return null;
  }
}

export function readSavedNqLook(storage) {
  try {
    // Access the default inside the guard: some browsers throw at the getter.
    if (storage === undefined) storage = globalThis.localStorage;
    const saved = JSON.parse(storage.getItem(NQ_LOOK_STORAGE));
    return { on: typeof saved?.on === 'boolean' ? saved.on : true,
      look: NQ_LOOKS.includes(saved?.look) ? saved.look : 'none' };
  } catch { return { on: true, look: 'none' }; }
}

const empty = Object.freeze([]), cap = Object.freeze(['cap']), bow = Object.freeze(['bow']);
export function nqLookExtras(look, gender) {
  return look === 'cn' ? cap : look === 'hs_bow' && gender === 'female' ? bow : empty;
}

let extrasFactory = null;
export function setNqExtrasFactory(fn) { extrasFactory = typeof fn === 'function' ? fn : null; }
export function getNqExtrasFactory() { return extrasFactory; }
