/** Session demotion only. Frame-cap state is intentionally not part of this machine. */
export const PROFILE_KEY = 'hp3d.gfx.profile.v1';
export function readDemotion(storage, gpu) {
  try { const value = JSON.parse(storage?.getItem(PROFILE_KEY) || 'null'); return value?.demoted === true && value.gpu === gpu ? value : null; } catch { return null; }
}
export function saveDemotion(storage, gpu, at = Date.now()) {
  try { storage?.setItem(PROFILE_KEY, JSON.stringify({ demoted: true, gpu, at })); } catch {}
}
export function createGovernor({ now = () => performance.now() } = {}) {
  let floorSince = null, demoted = false, overBudgetAtFloor = false;
  return {
    get demoted() { return demoted; },
    get overBudgetAtFloor() { return overBudgetAtFloor; },
    push({ profile, scale, floor, overBudget, cpuBound }) {
      let id = typeof profile === 'string' ? profile : profile.id;
      if (demoted && id === 'T2M') id = 'T1';
      const stressed = scale <= floor + 1e-6 && overBudget && !cpuBound;
      overBudgetAtFloor = id === 'T1' && stressed;
      if (id !== 'T2M' || !stressed) { floorSince = null; return id; }
      const at = now();
      if (floorSince === null || at < floorSince) floorSince = at;
      if (at - floorSince >= 10000) { demoted = true; overBudgetAtFloor = true; return 'T1'; }
      return id;
    },
  };
}
