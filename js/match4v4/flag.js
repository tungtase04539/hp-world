// Client furniture and content are opt-in, independently of server capability.
export const LT4V4_DEFAULT = false;
export const LT4V4_PENALTY_DEFAULT = false;
export function lt4v4Enabled(search = '') {
  try { const v = new URLSearchParams(search).get('lt4v4'); if (v === '1') return true; if (v === '0') return false; } catch {}
  return LT4V4_DEFAULT;
}
export function lt4v4PenaltyEnabled(search = '') {
  if (!lt4v4Enabled(search)) return false;
  try { const v = new URLSearchParams(search).get('lt4v4pk'); if (v === '1') return true; if (v === '0') return false; } catch {}
  return LT4V4_PENALTY_DEFAULT;
}
