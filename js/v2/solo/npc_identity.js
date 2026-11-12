export const SOLO_NPC_IDENTITY_VERSION = 'solo-npc-identity/1';

// Match NPC80's offline identity without touching its backend or storage.
// Invalid identities stay invalid; an observed account/mode loss is terminal.
export function createSoloNpcIdentity(game = {}) {
  if (game?.net?.online) return null;
  let accountId;
  try { accountId = game.net?.hudIdentity?.().playerId ?? 'solo'; } catch {}
  let live = typeof accountId === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(accountId);
  const current = () => {
    if (live) {
      try { live = !game.net?.online && (game.net?.hudIdentity?.().playerId ?? 'solo') === accountId; }
      catch { live = false; }
    }
    return live;
  };
  return Object.freeze({ accountId, current });
}
