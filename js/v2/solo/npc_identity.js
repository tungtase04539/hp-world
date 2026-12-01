import {v2Online,v2NpcAccount} from '../net_binding.js';
export const SOLO_NPC_IDENTITY_VERSION = 'solo-npc-identity/1';

// Older standalone adapters used the device's original "solo" namespace.
export function soloNpcProfile(adapter) {
  if (!adapter || adapter.current?.() === false) return null;
  const id = Object.hasOwn(adapter, 'accountId') ? adapter.accountId : 'solo';
  return typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(id) ? id : null;
}

// Match NPC80's offline identity without touching its backend or storage.
// Invalid identities stay invalid; an observed account/mode loss is terminal.
export function createSoloNpcIdentity(game = {}) {
  if (v2Online(game)) return null;
  let accountId;
  const identity=()=>v2NpcAccount(game);
  try { accountId = identity(); } catch {}
  let live = typeof accountId === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(accountId);
  const current = () => {
    if (live) {
      try { live = !v2Online(game) && identity() === accountId; }
      catch { live = false; }
    }
    return live;
  };
  return Object.freeze({ accountId, current });
}
