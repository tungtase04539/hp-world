export const ENTRY_V2_DEFAULT = false;
export const ENTRY_V2_KEY = 'hp3d.entry2';

function explicit(search) {
  const values = new URLSearchParams(search).getAll('entry2');
  return values.length === 1 && ['0', '1'].includes(values[0]) ? values[0] : null;
}
export function entryV2Enabled(search = '', fallback = ENTRY_V2_DEFAULT) {
  const value = explicit(search);
  return value === null ? fallback : value === '1';
}
export function readEntryV2({ search = '', storage } = {}) {
  const value = explicit(search);
  try {
    if (value !== null) storage?.setItem(ENTRY_V2_KEY, value);
    const saved = value ?? storage?.getItem(ENTRY_V2_KEY);
    if (saved === '0' || saved === '1') return saved === '1';
  } catch { if (value !== null) return value === '1'; }
  return ENTRY_V2_DEFAULT;
}
