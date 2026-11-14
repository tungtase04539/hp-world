import {nqLookOk, nqWireLook, readSavedNqLook} from '../../shared/nq_look_wire.js';
import {outfitControl} from '../role/outfit.js';

// One installation owns one poller. HTTP capability discovery stays separate
// from board sync and from the player's current school/interior location.
export function createNqLookSync({game, installation, storage, now = Date.now,
  setTimer = setTimeout, clearTimer = clearTimeout} = {}) {
  let dead = false, busy = false, timer = null, wasOnline = false;
  let mode = 'probe', wanted = 'none', changedAt = -Infinity, needPost = false;
  let nextGet = -Infinity, lastGet = -Infinity, lastPost = -Infinity, blockedUntil = 0, failures = 0;
  let epoch = 0;

  function localLook() {
    try {
      if (typeof game.nqLookSource === 'function') {
        const value = game.nqLookSource();
        if (nqLookOk(value)) return value;
      }
      // D2 knows the worn token even on shader fallback or before a saved pick.
      const value = outfitControl()?.state?.()?.netLook;
      if (nqLookOk(value)) return value;
      return nqWireLook({costume:game.player?.costumeOverride?.(), gender:game.player?.gender,
        saved:readSavedNqLook(storage)});
    } catch { return 'none'; }
  }
  function dispose() {
    dead = true;
    if (timer !== null) { clearTimer(timer); timer = null; }
  }
  function stopped() {
    if (dead) return true;
    if (installation?.state?.()?.disposed) { dispose(); return true; }
    return false;
  }
  function resetEpoch(at) {
    mode = 'probe'; nextGet = at; lastGet = -Infinity; blockedUntil = 0; failures = 0;
    needPost = wanted !== 'none';
  }
  function online() {
    return typeof game.net?.nqLook === 'function' && game.net.online !== false &&
      (game.net.conn === undefined || game.net.conn === 'live');
  }
  function response(result, at) {
    if (result?.status === 503 || result?.data?.enabled === false) {
      mode = 'disabled'; blockedUntil = at + 600000; needPost = false;
      game.net.ra?.()?.nqLooks?.([]); return false;
    }
    if (result?.status === 404 || result?.error === 'non_json' || (result?.ok && (!result.data || typeof result.data.enabled !== 'boolean'))) {
      mode = 'old'; needPost = false; game.net.ra?.()?.nqLooks?.([]); return false;
    }
    if (!result?.ok) {
      if (result?.status === 429) blockedUntil = at + 30000;
      else { blockedUntil = at + Math.min(300000,15000 * 2 ** Math.min(failures++,5)); }
      return false;
    }
    mode = 'enabled'; failures = 0; blockedUntil = 0; return true;
  }
  async function request(method, body) {
    try { return await game.net.nqLook(method, body); }
    catch { return {ok:false,error:'network'}; }
  }
  function validRows(rows) {
    if (!Array.isArray(rows)) return [];
    const result = [], seen = new Set();
    for (const row of rows) {
      if (!Number.isInteger(row?.netId) || row.netId <= 0 || !nqLookOk(row.look) || seen.has(row.netId)) continue;
      result.push({netId:row.netId,look:row.look}); seen.add(row.netId);
      if (result.length === 128) break;
    }
    return result;
  }
  async function tick() {
    if (dead) return;
    let ownsRequest = false;
    try {
      if (stopped()) return;
      const at = now(), value = localLook();
      if (value !== wanted) { wanted = value; changedAt = at; needPost = true; }
      if (!online()) {
        if (wasOnline) { epoch++; game.net.ra?.()?.nqLooks?.([]); }
        wasOnline = false; return;
      }
      if (!wasOnline) { wasOnline = true; epoch++; resetEpoch(at); }
      if (busy) return;
      busy = true; ownsRequest = true;
      const requestEpoch = epoch;
      if (mode === 'old' || at < blockedUntil) return;
      const ra = game.net.ra?.();
      const unknown = (ra?.nqUnknown?.() ?? 0) > 0;
      if (mode !== 'enabled' || at >= nextGet || (unknown && at-lastGet >= 3000)) {
        lastGet = at;
        const result = await request('GET');
        if (stopped() || !online() || requestEpoch !== epoch || !response(result,now())) return;
        ra?.nqLooks?.(validRows(result.data.looks));
        if (nqLookOk(result.data.self) && result.data.self !== wanted) needPost = true;
        // Jitter avoids a shared twelve-second polling edge.
        nextGet = at + 10000 + Math.random() * 4000;
      }
      const stamp = now();
      if (mode === 'enabled' && needPost && stamp-changedAt >= 1000 && stamp-lastPost >= 2100) {
        const look = wanted;
        lastPost = stamp;
        const result = await request('POST',{look});
        if (stopped() || !online() || requestEpoch !== epoch || !response(result,now())) return;
        needPost = wanted !== look;
      }
    } catch { /* Cosmetic sync must never interrupt installation or rendering. */ }
    finally { if (ownsRequest) busy = false; }
  }
  function schedule() {
    if (dead) return;
    timer = setTimer(() => {
      timer = null;
      void tick();
      schedule();
    },1000);
    timer?.unref?.();
  }
  schedule();
  void tick();
  return Object.freeze({tick,dispose,state:() => ({disposed:dead,mode,wanted})});
}
