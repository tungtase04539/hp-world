// Presentation preferences only. Touch never selects a graphics tier.
export const LEAN_KEY = 'hp3d.hud.lean.v1';
export const IDLE_MS = 4000;

export function leanPreferences(value) {
  const v = value && typeof value === 'object' ? value : {};
  return { noFade: v.noFade === true, mapCollapsed: v.mapCollapsed === true,
    statusCollapsed: v.statusCollapsed === true, guidanceCollapsed: v.guidanceCollapsed === true,
    layouts: Object.fromEntries(['phone','tablet','pc'].filter(k=>v.layouts?.[k]&&typeof v.layouts[k]==='object').map(k=>[k,Object.fromEntries(['mapCollapsed','statusCollapsed','guidanceCollapsed'].map(field=>[field,v.layouts[k][field]===true]))])),
    seen: Array.isArray(v.seen) ? v.seen.filter(k => typeof k === 'string').slice(0, 24) : [] };
}
export function leanLayoutPreferences(prefs,layout){return {...prefs,...(layout==='phone'?{}:{mapCollapsed:false,statusCollapsed:false,guidanceCollapsed:false}),...prefs.layouts?.[layout]};}
export function readLeanPreferences(storage) {
  try { return leanPreferences(JSON.parse((storage || globalThis.localStorage).getItem(LEAN_KEY))); }
  catch { return leanPreferences(); }
}
export function saveLeanPreferences(value, storage) {
  try { (storage || globalThis.localStorage).setItem(LEAN_KEY, JSON.stringify(leanPreferences(value))); } catch {}
}
export function vehicleSlot(mounted, action) {
  return mounted ? 'leave' : action?.kind === 'mount' ? 'enter' : 'call';
}
export function leanState(prefs, { idle = false, nearTurn = false, guidance = false, mounted = false, action = null, layout = 'touch' } = {}) {
  const permanent = layout === 'pc' ? (mounted ? 5 : 4) : (mounted ? 6 : 7);
  return { iconOpacity: idle && !prefs.noFade ? .4 : 1,
    mapOpacity: idle && !prefs.noFade && !nearTurn ? .6 : 1,
    heroOpacity: idle && !prefs.noFade ? .6 : 1,
    statusCollapsed: idle || prefs.statusCollapsed,
    guidanceCollapsed: !nearTurn && (idle || prefs.guidanceCollapsed),
    vehicle: vehicleSlot(mounted, action),
    hero: mounted ? 'horn' : action && !['mount', 'dismount'].includes(action.kind) ? 'interact' : null,
    // PC keeps phone/status, one guidance line, map and chat while walking;
    // driving adds the persistent speed dial. Touch keeps its phone/tablet
    // vehicle and contextual slots. The stick is transient on both.
    permanentCount: permanent };
}
