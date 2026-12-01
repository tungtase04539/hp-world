import {NQ_LOOKS, nqCostumeKey, nqLookExtras} from '../../shared/nq_looks.js';

export {NQ_LOOKS as NQ_NET_LOOKS, nqCostumeKey as costumeKey, nqLookExtras};
export const NQ_WEAR_LOOKS = Object.freeze(NQ_LOOKS.filter(look => look !== 'none'));
const student = Object.freeze(['hs', 'hsw', 'cn']);
const alumni = Object.freeze([...student, 'le']);
const empty = Object.freeze([]);

export function lookOptions(role) {
  return role === 'student' ? student : role === 'alumni' ? alumni : empty;
}

export function defaultLook(role, gender) {
  return role === 'student' ? (gender === 'female' ? 'hs_bow' : 'hs') : role === 'alumni' ? 'le' : null;
}

export function effectiveLook(saved, role, gender) {
  const base = saved === 'hs_bow' ? 'hs' : saved;
  if (!lookOptions(role).includes(base)) return defaultLook(role, gender);
  return base === 'hs' ? (gender === 'female' && saved === 'hs_bow' ? 'hs_bow' : 'hs') : base;
}

// Registration is owner-scoped: disposing an older controller cannot hide a newer one.
const controls = [];
export function registerOutfitControl(ctrl) {
  const entry = {ctrl};
  controls.push(entry);
  return () => {
    const index = controls.indexOf(entry);
    if (index >= 0) controls.splice(index, 1);
  };
}
export function outfitControl() { return controls.length ? controls[controls.length - 1].ctrl : null; }
