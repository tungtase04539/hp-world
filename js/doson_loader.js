// Pure, opt-in corridor policy. Packed download bytes are never resident cost.
import {cityxBudget} from './cityx_policy.js';
import {CITYX_IO, cityxRetryDelay} from './cityx_loader.js';

export const DOSON_FLAG = 'doson';
const METRICS = ['triangles', 'calls', 'bytes'];
function profile(tier) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw new TypeError('DOSON tier must be an integer 0..3');
  return `T${tier}`;
}
function field(object, path, type, file) {
  const value = path.split('.').reduce((o, key) => o?.[key], object);
  const valid = type === 'array' ? Array.isArray(value) : type === 'number'
    ? Number.isFinite(value) && value >= 0 : type === 'object'
      ? value !== null && typeof value === 'object' && !Array.isArray(value) : typeof value === type;
  if (!valid) throw Error(`${file}: ${path} must be ${type}`);
  return value;
}
export function dosonEnabled(search = '') {
  return new URLSearchParams(search).get(DOSON_FLAG) === '1';
}
export function dosonBudget(tier, manifest, budget) {
  const name = profile(tier), city = cityxBudget(tier);
  if (manifest?.schema !== 'hp.doson/1') throw Error('manifest.json: schema must be hp.doson/1');
  if (budget?.schema !== 'hp.doson.budget/1') throw Error('budget.json: schema must be hp.doson.budget/1');
  field(manifest, 'tile', 'number', 'manifest.json');
  const cells = field(manifest, 'cells', 'array', 'manifest.json');
  const seen = new Set();
  cells.forEach((tile, i) => {
    const path = `cells.${i}`;
    for (const key of ['key', 'file', 'sha256']) field(manifest, `${path}.${key}`, 'string', 'manifest.json');
    // Coordinates may be negative; bounds are world metres, not grid indices.
    for (const key of ['x', 'z']) if (!Number.isFinite(tile[key])) throw Error(`manifest.json: ${path}.${key} must be finite`);
    for (const key of ['size', 'bytes']) field(manifest, `${path}.${key}`, 'number', 'manifest.json');
    if (tile.size <= 0 || seen.has(tile.key)) throw Error(`manifest.json: ${path} invalid bounds or duplicate key`);
    seen.add(tile.key);
    for (const metric of METRICS) {
      field(manifest, `${path}.cost.${metric}`, 'number', 'manifest.json');
      field(manifest, `${path}.tier.${name}.${metric}`, 'number', 'manifest.json');
    }
  });
  const prefix = `profiles.${name}`, result = {};
  for (const [key, source] of Object.entries({cells: 'residentCells', triangles: 'triangles', calls: 'calls', bytes: 'bytes', radius: 'radiusM'})) {
    const value = field(budget, `${prefix}.${source}`, 'number', 'budget.json');
    if (key === 'cells' && !Number.isSafeInteger(value)) throw Error(`budget.json: ${prefix}.${source} must be an integer`);
    result[key] = Math.min(value, city[key]);
  }
  field(budget, `${prefix}.perCell`, 'object', 'budget.json');
  result.perCell = Object.freeze(Object.fromEntries(METRICS.map(key => [key, field(budget, `${prefix}.perCell.${key}`, 'number', 'budget.json')])));
  return Object.freeze({...result, sliceMs: city.sliceMs});
}
const contains = (tile, x, z) => x >= tile.x && x < tile.x + tile.size && z >= tile.z && z < tile.z + tile.size;
export function dosonContains(manifest, x, z) {
  return manifest.cells.some(tile => contains(tile, x, z));
}
const distance = (tile, p) => Math.hypot(Math.max(tile.x - p.x, 0, p.x - tile.x - tile.size), Math.max(tile.z - p.z, 0, p.z - tile.z - tile.size));
export function dosonSelect(tiles, player, camera, tier, resident = new Set(), priorityKey, limits) {
  const name = profile(tier);
  if (!limits?.perCell) throw Error(`budget.json: profiles.${name}.perCell limits required`);
  if (camera.y > 1000) return [];
  priorityKey ??= tiles.find(tile => contains(tile, player.x, player.z))?.key;
  const used = {cells: 0, triangles: 0, calls: 0, bytes: 0};
  return tiles.map(tile => {
    const pd = distance(tile, player), cd = distance(tile, camera), base = Math.min(pd, cd + tile.size * .75);
    const bonus = resident.has(tile.key) ? tile.size * .1 : 0;
    return {...tile, d: Math.min(pd, cd), priority: tile.key === priorityKey ? -1e9 : pd < 60 ? pd - 1e6 : base - bonus};
  // Keep CITYX's ranking hysteresis within the corridor's hard radius cap.
  }).filter(tile => tile.d <= limits.radius)
    .sort((a, b) => a.priority - b.priority || a.x - b.x || a.z - b.z || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .filter(tile => {
      const cost = tile.tier?.[name];
      for (const metric of METRICS) if (!Number.isFinite(cost?.[metric]) || cost[metric] < 0) throw Error(`manifest.json: cells.${tile.key}.tier.${name}.${metric}`);
      if (used.cells >= limits.cells || METRICS.some(key => cost[key] > limits.perCell[key] || used[key] + cost[key] > limits[key])) return false;
      used.cells++; for (const key of METRICS) used[key] += cost[key]; return true;
    });
}

// One request/build at a time. A tile is resident only after actual-cost
// admission and successful publication; iterator.return releases staging.
export function createDosonLoader({tier, manifest, budget: sidecar, load, build, publish, remove, now = () => performance.now(), setTimer = setTimeout, clearTimer = clearTimeout, onFatal = () => {}}) {
  const budget = dosonBudget(tier, manifest, sidecar), resident = new Map(), failures = new Map();
  const state = {loaded: 0, unloaded: 0, cancelled: 0, timeouts: 0, errors: [], buildMaxMs: 0, fatal: null};
  let pending = null, building = null, epoch = 0, disposed = false, disabled = false, ownKey = null;
  const totals = () => {
    const used = {triangles: 0, calls: 0, bytes: 0};
    for (const record of resident.values()) for (const key of METRICS) used[key] += record.cost[key];
    return used;
  };
  const errorLog = (error, key) => { if (state.errors.length < 20) state.errors.push(`${key}: ${error.message || error}`); };
  function failed(key, kind) {
    const attempts = (failures.get(key)?.attempts || 0) + 1;
    failures.set(key, {attempts, kind, retryAt: now() + cityxRetryDelay(attempts, key === ownKey)});
  }
  function closeBuild() {
    const task = building; building = null;
    try { task?.iterator.return?.(); } catch (error) { errorLog(error, task.tile.key); }
  }
  function cancel() {
    epoch++;
    if (pending) {
      const task = pending; pending = null; task.finish(); task.controller.abort(); state.cancelled++;
    }
    if (building) {closeBuild(); state.cancelled++;}
  }
  function fatal(error, tile) {
    if (disabled || disposed) return;
    disabled = true; state.fatal = error.message || String(error); errorLog(error, tile?.key || 'DOSON'); cancel();
    try {onFatal(error, tile);} catch { /* The owner callback cannot retain IO. */ }
  }
  const isFatal = error => error.code === 'NO_DECOMPRESSION_STREAM' || error.code === 'DOSON_WORKER_FATAL' || /DecompressionStream/i.test(error.message || '');
  function update(player, camera = player) {
    if (disposed || disabled) return;
    const nextOwn = manifest.cells.find(tile => contains(tile, player.x, player.z))?.key;
    if (nextOwn !== ownKey) {
      ownKey = nextOwn;
      const f = failures.get(ownKey);
      if (f) f.retryAt = Math.min(f.retryAt, now() + cityxRetryDelay(f.attempts, true));
    }
    const hysteresis = new Set(resident.keys());
    if (pending) hysteresis.add(pending.tile.key); if (building) hysteresis.add(building.tile.key);
    const desired = dosonSelect(manifest.cells, player, camera, tier, hysteresis, ownKey, budget), wanted = new Set(desired.map(tile => tile.key));
    if ((pending && !wanted.has(pending.tile.key)) || (building && !wanted.has(building.tile.key))) cancel();
    for (const [key, record] of resident) if (!wanted.has(key)) {
      resident.delete(key); remove(key, record.value); state.unloaded++;
    }
    if (pending || building) return;
    const tile = desired.find(t => !resident.has(t.key) && (failures.get(t.key)?.retryAt || 0) <= now());
    if (!tile) return;
    const generation = ++epoch, controller = new AbortController();
    let settled = false, received = -1, downloaded = false;
    const task = {tile, controller, timer: null, progressTimer: null, finish() {
      for (const key of ['timer', 'progressTimer']) if (task[key] !== null) {clearTimer(task[key]); task[key] = null;}
    }};
    pending = task;
    const timedOut = message => {
      if (settled || disposed || generation !== epoch) return;
      settled = true; pending = null; task.finish(); controller.abort(); state.timeouts++;
      errorLog(Error(message), tile.key); failed(tile.key, 'io');
    };
    task.timer = setTimer(() => timedOut(`timeout after ${CITYX_IO.totalCapMs} ms`), CITYX_IO.totalCapMs);
    const onProgress = bytes => {
      if (settled || disposed || generation !== epoch || downloaded || !Number.isFinite(bytes) || bytes < 0 || bytes <= received) return;
      received = bytes;
      if (task.progressTimer !== null) {clearTimer(task.progressTimer); task.progressTimer = null;}
      if (tile.bytes > 0 && bytes >= tile.bytes) {downloaded = true; return;}
      task.progressTimer = setTimer(() => timedOut(`no progress after ${CITYX_IO.noProgressMs} ms`), CITYX_IO.noProgressMs);
    };
    Promise.resolve().then(() => {
      if (!disposed && generation === epoch && !settled) return load(tile, controller.signal, onProgress);
    }).then(data => {
      if (settled || disposed || generation !== epoch) return;
      settled = true; task.finish(); pending = null;
      try {
        const iterator = build(tile, data);
        if (typeof iterator?.next !== 'function') throw Error('DOSON build must return an iterator');
        building = {tile, iterator, waiting: false};
      } catch (error) {errorLog(error, tile.key); failed(tile.key, 'build');}
    }).catch(error => {
      if (settled || disposed || generation !== epoch) return;
      settled = true; task.finish(); pending = null;
      if (error.name === 'AbortError') return;
      if (isFatal(error)) {fatal(error, tile); return;}
      errorLog(error, tile.key); failed(tile.key, 'io');
    });
  }
  function pump() {
    if (!building || building.waiting || disposed || disabled) return;
    const task = building, begin = now();
    try {
      do {
        const result = task.iterator.next();
        if (!result.done && result.value?.then) {
          task.waiting = true;
          Promise.resolve(result.value).then(() => {if (building === task) task.waiting = false;}, error => {
            if (building !== task) return;
            closeBuild(); errorLog(error, task.tile.key); failed(task.tile.key, 'build');
          });
          break;
        }
        if (result.done) {
          building = null;
          const {value, cost} = result.value, used = totals();
          if (resident.size >= budget.cells || METRICS.some(key => !Number.isFinite(cost?.[key]) || cost[key] < 0 || cost[key] > budget.perCell[key] || used[key] + cost[key] > budget[key])) {
            try {value.dispose();} finally {failed(task.tile.key, 'budget');}
            break;
          }
          try {publish(task.tile.key, value);} catch (error) {remove(task.tile.key, value); throw error;}
          resident.set(task.tile.key, {value, cost: Object.fromEntries(METRICS.map(key => [key, cost[key]]))});
          failures.delete(task.tile.key); state.loaded++; break;
        }
      } while (now() - begin < budget.sliceMs);
    } catch (error) {
      if (building === task) closeBuild();
      errorLog(error, task.tile.key); failed(task.tile.key, 'build');
    }
    state.buildMaxMs = Math.max(state.buildMaxMs, now() - begin);
  }
  function dispose() {
    if (disposed) return;
    disposed = true; cancel();
    for (const [key, record] of resident) remove(key, record.value);
    resident.clear(); failures.clear();
  }
  return {update, pump, dispose, stats: () => ({...state, errors: [...state.errors], disabled, resident: resident.size, keys: [...resident.keys()], pending: pending?.tile.key || building?.tile.key || null,
    failures: Object.fromEntries([...failures].map(([key, f]) => [key, {...f}])), ...totals(), budget})};
}
