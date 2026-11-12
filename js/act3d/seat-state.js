// Session lifetime is independent of LIFE1 membership. end() never sends a command.
export const END_REASONS = Object.freeze(['leave','mount','relocate','photo','interior','other-activity','destroy']);
// A result sheet can appear before its effect ends. Drain the adapter's promise
// chain after stopping that effect, so an immediate "again" reaches a free adapter.
export async function startAfterEffects(game,fx,alive=()=>true) {
  fx.stop();
  await new Promise(resolve=>setTimeout(resolve,0));
  if(alive())await game.start();
}
const EDGES = {
  idle: ['seating'], seating: ['loading'], loading: ['choosing'], choosing: ['playing','loading'],
  playing: ['animating','result','choosing'], animating: ['playing','result'], result: ['choosing','loading'],
};
export function createSeatState(cleanup = () => {}) {
  let phase = 'idle', underlying = 'idle', phone = false, overlay = false, ended = false, leaving = null;
  const current = () => ended || phase === 'idle' ? phase : overlay ? 'paused' : phone ? 'hidden' : phase;
  const api = {
    apiVersion: 1, get state() { return current(); }, get phase() { return phase; }, get reason() { return leaving; },
    transition(next) {
      if (ended || !(EDGES[phase] || []).includes(next)) return false;
      phase = next; underlying = next; return true;
    },
    phone(open) { phone = !!open; return current(); }, overlay(open) { overlay = !!open; return current(); },
    end(reason) {
      if (ended || phase === 'idle') return false;
      if (!END_REASONS.includes(reason)) throw new Error('unknown_end_reason');
      ended = true; leaving = reason; phase = 'leaving';
      try { cleanup(reason); } finally { phase = underlying = 'idle'; phone = overlay = false; }
      return true;
    },
  };
  return api;
}
export function endReason({ mounted, distance = 0, photo, interior, otherActivity, destroyed }) {
  return destroyed ? 'destroy' : mounted ? 'mount' : distance > 1.5 ? 'relocate' : photo ? 'photo' : interior ? 'interior' : otherActivity ? 'other-activity' : null;
}
export function createLeaveFlow({ liveXiangqi, confirm, leave, end }) {
  let pending = null, sent = false;
  return function requestLeave() {
    if (pending) return pending;
    pending = (async () => {
      if (liveXiangqi()) {
        if (!await confirm()) return false;
        if (!sent) { sent = true; const receipt = await leave(); if (receipt?.ok === false || receipt == null) { sent = false; return false; } }
      }
      end('leave'); return true;
    })().finally(() => { pending = null; });
    return pending;
  };
}
