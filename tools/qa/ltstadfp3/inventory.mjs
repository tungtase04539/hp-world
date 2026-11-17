// Read-only QA identities. Keep duplicate rows; child insertion order and UUIDs
// are not resource identities. Material slots and geometry attributes still are.
export function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
}
export const inventoryKey = value => JSON.stringify(canonical(value));
export const sortedInventory = rows => rows.map(canonical).sort((a, b) => {
  const x = JSON.stringify(a), y = JSON.stringify(b); return x < y ? -1 : x > y ? 1 : 0;
});

export function inventoryRows(root) {
  const rows = [];
  function visit(object, parent) {
    const path = parent + '/' + object.type + ':' + (object.name || '');
    if (object.geometry) {
      const geometry = object.geometry;
      rows.push({ path, vertices: geometry.attributes.position?.count, index: geometry.index?.count,
        attributes: Object.fromEntries(Object.entries(geometry.attributes).map(([name, a]) =>
          [name, { count: a.count, itemSize: a.itemSize, normalized: a.normalized, type: a.array?.constructor.name }])),
        materials: (Array.isArray(object.material) ? object.material : [object.material]).map(material => ({
          type: material?.type, name: material?.name,
          textures: sortedInventory(Object.entries(material || {}).filter(([, value]) => value?.isTexture).map(([slot, texture]) => {
            const image = texture.image, source = image?.currentSrc || image?.src;
            const url = source && new URL(source, 'http://qa.invalid/');
            return { slot, name: texture.name, width: image?.width, height: image?.height,
              source: url ? url.pathname + url.search : null };
          }))
        })) });
    }
    for (const child of object.children || []) visit(child, path);
  }
  visit(root, ''); return sortedInventory(rows);
}

export async function waitForInventory({ sample, advance, busy, now, timeoutMs = 60000, quietMs = 2000,
  requiredSamples = 2, minIntervalMs = 0, onSample = () => {} }) {
  if (![sample, advance, busy, now, onSample].every(fn => typeof fn === 'function') ||
      !Number.isInteger(requiredSamples) || requiredSamples < 2 ||
      ![timeoutMs, quietMs, minIntervalMs].every(Number.isFinite) || timeoutMs <= 0 || quietMs < 0 || minIntervalMs < 0)
    throw Error('invalid inventory observer/options');
  const started = now();
  if (!Number.isFinite(started)) throw Error('invalid inventory monotonic clock');
  let previous, stableSince = started, lastAt = started, consecutive = 0, samples = 0, resets = 0;
  const timeout = () => Error('template/resident inventory stability timeout');
  const check = () => {
    const at = now();
    if (!Number.isFinite(at) || at < lastAt) throw Error('invalid inventory monotonic clock');
    if (at - started >= timeoutMs) throw timeout();
    return at;
  };
  // A real timer also bounds an observer/advance promise which never resolves.
  // The supplied monotonic clock controls admission, including deadline ties.
  const bounded = async fn => {
    const remaining = timeoutMs - (check() - started); let timer;
    try { return await Promise.race([Promise.resolve().then(fn), new Promise((_, reject) => {
      timer = setTimeout(() => reject(timeout()), remaining);
    })]); } finally { clearTimeout(timer); }
  };
  for (;;) {
    await bounded(advance); check();
    const value = await bounded(sample), at = check();
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('missing/invalid required inventory observer');
    const inventory = canonical(value), key = inventoryKey(inventory), isBusy = busy(inventory);
    if (typeof isBusy !== 'boolean') throw Error('invalid inventory busy observer');
    samples++;
    const intervalMs = at - lastAt, changed = key !== previous;
    if (isBusy) { if (consecutive) resets++; previous = undefined; consecutive = 0; stableSince = at; }
    else if (changed || intervalMs < minIntervalMs) {
      if (consecutive) resets++;
      previous = key; consecutive = 1; stableSince = at;
    } else consecutive++;
    lastAt = at;
    await bounded(() => onSample({ at, intervalMs, samples, consecutive, resets, elapsedMs: at - started,
      stableMs: at - stableSince, busy: isBusy, changed, key, inventory }));
    check();
    if (consecutive >= requiredSamples && at - stableSince >= quietMs)
      return { ms: now() - started, samples, consecutive, resets, stableMs: at - stableSince, inventory };
  }
}

export function inventoryDiff(before, after) {
  const left = new Map(), right = new Map();
  for (const row of before || []) { const key = inventoryKey(row); left.set(key, (left.get(key) || 0) + 1); }
  for (const row of after || []) { const key = inventoryKey(row); right.set(key, (right.get(key) || 0) + 1); }
  const removed = [], added = [];
  for (const key of new Set([...left.keys(), ...right.keys()])) {
    const delta = (right.get(key) || 0) - (left.get(key) || 0);
    if (delta) (delta > 0 ? added : removed).push({ count: Math.abs(delta), row: JSON.parse(key) });
  }
  return { removed: sortedInventory(removed), added: sortedInventory(added) };
}
