// Adapter chỉ dành cho hồi quy NX88: chuyển đúng đích cũ, chặn mọi đích khác.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncBuiltinESMExports } from 'node:module';
import { createHash } from 'node:crypto';

const original = Object.fromEntries(Object.entries(fs).filter(([, v]) => typeof v === 'function'));
export const raw = Object.freeze(Object.fromEntries(Object.entries(original).map(([k, v]) => [k, v.bind(fs)])));
// Lấy đúng literal mặc định từ nguồn consumer, không nhân bản đường dẫn của máy chủ.
// Chỉ đọc mã; tuyệt đối không mở tệp sổ tay được khai báo trong literal đó.
const declaration = /^export const LOGBOOK = '([^'\\\r\n]+)';$/m.exec(raw.readFileSync(new URL('../../../../tools/ai/logbook.mjs', import.meta.url), 'utf8'));
if (!declaration) throw Error('NX88 cannot identify the known legacy destination without evaluating the CLI');
if (createHash('sha256').update(declaration[1]).digest('hex') !== '805e0b9004674f916fba9cf1476d956645a272b47b5250ce11ccf50fa84ba7dd') throw Error('NX88 legacy default differs from the dispatch contract');
export const LEGACY_DESTINATION = declaration[1];

export function sandbox({ root, file, redirectLegacy = false, inputs = [], modules = [], onRead, onRelease, fault, shortWrite = false }) {
  root = path.resolve(root);
  file = path.resolve(file);
  if (!file.startsWith(root + path.sep)) throw Error('NX88 destination must be inside its owned root');
  const lock = file + '.lock', descriptors = new Map(), locks = new Set(), calls = [], sourceReads = [], denied = [];
  const reads = new Set(inputs.map(p => path.resolve(p)));
  const modulePaths = new Set(modules.map(p => path.resolve(p)));
  const replaced = new Map();
  let injected = false, writes = 0;
  const insideLock = p => p === lock || p.startsWith(lock + path.sep);
  const deny = (method, p) => {
    denied.push({ method, path: String(p) });
    throw Object.assign(Error(`NX88 denied destination in ${method}: ${String(p)}`), { code: 'NX88_DESTINATION_DENIED' });
  };
  const mapPath = (method, value, mutation = false) => {
    if (typeof value === 'number') {
      if (!descriptors.has(value)) return deny(method, value);
      return { value, physical: descriptors.get(value).physical, fd: value };
    }
    const logical = value instanceof URL ? fileURLToPath(value) : Buffer.isBuffer(value) ? value.toString() : value;
    if (typeof logical !== 'string') return deny(method, logical);
    const absolute = path.resolve(logical), legacyPath = path.resolve(LEGACY_DESTINATION);
    const legacy = absolute === legacyPath || absolute === legacyPath + '.lock' || absolute.startsWith(legacyPath + '.lock' + path.sep);
    if (legacy && !redirectLegacy) return deny(method, logical);
    const physical = legacy ? file + absolute.slice(legacyPath.length) : absolute;
    const allowed = physical === file || insideLock(physical) || (!mutation && (physical === root || reads.has(physical) || modulePaths.has(physical)));
    if (!allowed) return deny(method, logical);
    return { value: physical, physical, logical, redirected: legacy };
  };
  const record = (method, mapped, extra = {}) => (modulePaths.has(mapped.physical) ? sourceReads : calls).push({ method, path: mapped.physical, redirected: !!mapped.redirected, ...extra });
  const fail = (method, mapped, stage) => {
    if (!injected && fault?.stage === stage && mapped.physical === file) {
      injected = true;
      throw Object.assign(Error(`NX88 injected ${stage} failure in ${method}`), { code: 'EIO' });
    }
  };
  const replace = (name, fn) => {
    if (typeof fs[name] !== 'function') return;
    replaced.set(name, fs[name]);
    fs[name] = fn;
  };
  const mutations = new Set(['writeFileSync', 'appendFileSync', 'unlinkSync', 'rmSync', 'rmdirSync', 'mkdirSync', 'truncateSync', 'chmodSync', 'chownSync', 'utimesSync']);
  for (const name of ['existsSync', 'readFileSync', 'writeFileSync', 'appendFileSync', 'statSync', 'lstatSync', 'realpathSync', 'accessSync', 'unlinkSync', 'rmSync', 'rmdirSync', 'mkdirSync', 'truncateSync', 'chmodSync', 'chownSync', 'utimesSync', 'readdirSync']) {
    replace(name, (...args) => {
      const mapped = mapPath(name, args[0], mutations.has(name));
      args[0] = mapped.value;
      record(name, mapped);
      if (name === 'readFileSync') fail(name, mapped, 'read');
      if (name === 'writeFileSync' || name === 'appendFileSync') fail(name, mapped, 'write');
      if (['writeFileSync', 'appendFileSync'].includes(name) && fault?.stage === 'partial' && mapped.physical === file && !injected) {
        injected = true;
        const data = Buffer.isBuffer(args[1]) ? args[1] : Buffer.from(String(args[1]));
        const fd = raw.openSync(mapped.value, args[2]?.flag || (name === 'appendFileSync' ? 'a' : 'w'));
        try { raw.writeSync(fd, data, 0, Math.min(7, data.length)); } finally { raw.closeSync(fd); }
        throw Object.assign(Error('NX88 injected error after partial write'), { code: 'EIO' });
      }
      const value = original[name].apply(fs, args);
      if (name === 'readFileSync' && mapped.physical === file) onRead?.({ data: value, locks: [...locks], method: name });
      if (name === 'mkdirSync' && insideLock(mapped.physical)) locks.add(mapped.physical);
      if (['unlinkSync', 'rmSync', 'rmdirSync'].includes(name) && insideLock(mapped.physical)) {
        for (const p of locks) if (p === mapped.physical || p.startsWith(mapped.physical + path.sep)) locks.delete(p);
        if (!locks.size) onRelease?.();
      }
      return value;
    });
  }
  replace('openSync', (p, flags, ...rest) => {
    const writing = typeof flags === 'string' ? /[wa+]/.test(flags) : !!(flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_CREAT | fs.constants.O_TRUNC));
    const mapped = mapPath('openSync', p, writing);
    record('openSync', mapped, { flags });
    const fd = original.openSync.call(fs, mapped.value, flags, ...rest);
    descriptors.set(fd, { physical: mapped.physical, flags });
    if (insideLock(mapped.physical) && writing) locks.add(mapped.physical);
    return fd;
  });
  replace('closeSync', fd => {
    const mapped = mapPath('closeSync', fd);
    record('closeSync', mapped);
    const result = original.closeSync.call(fs, fd);
    descriptors.delete(fd);
    return result;
  });
  for (const name of ['readSync', 'writeSync', 'fstatSync', 'fsyncSync', 'fdatasyncSync', 'ftruncateSync', 'fchmodSync', 'fchownSync', 'futimesSync']) {
    replace(name, (...args) => {
      const mapped = mapPath(name, args[0], name !== 'readSync' && name !== 'fstatSync');
      record(name, mapped);
      if (name === 'readSync') fail(name, mapped, 'read');
      if (name === 'writeSync' && mapped.physical === file) {
        fail(name, mapped, 'write');
        writes++;
        if (fault?.stage === 'partial' && !injected) {
          if (writes > 1) { injected = true; throw Object.assign(Error('NX88 injected error after partial write'), { code: 'EIO' }); }
          if (Buffer.isBuffer(args[1])) { args[2] ??= 0; args[3] = Math.min(args[3] ?? args[1].length - args[2], 7); }
          else args[1] = args[1].slice(0, 7);
        } else if (shortWrite && Buffer.isBuffer(args[1])) { args[2] ??= 0; args[3] = Math.min(args[3] ?? args[1].length - args[2], 17); }
      }
      return original[name].apply(fs, args);
    });
  }
  for (const name of ['renameSync', 'copyFileSync', 'cpSync', 'linkSync', 'symlinkSync']) {
    replace(name, (a, b, ...rest) => {
      const from = mapPath(name, a, true), to = mapPath(name, b, true);
      record(name, from, { to: to.physical });
      return original[name].call(fs, from.value, to.value, ...rest);
    });
  }
  // API đồng bộ: lời gọi bất đồng bộ ngoài hợp đồng cũng bị chặn trước IO.
  for (const name of ['readFile', 'writeFile', 'appendFile', 'open', 'close', 'read', 'write', 'stat', 'lstat', 'unlink', 'rm', 'mkdir', 'rmdir', 'rename', 'copyFile', 'cp', 'truncate', 'createReadStream', 'createWriteStream', 'watch', 'watchFile']) {
    replace(name, (...args) => deny(name, args[0]));
  }
  const promises = new Map();
  for (const [name, fn] of Object.entries(fs.promises)) if (typeof fn === 'function') {
    promises.set(name, fn);
    fs.promises[name] = (...args) => deny(`promises.${name}`, args[0]);
  }
  syncBuiltinESMExports();
  return {
    snapshot: () => ({ root, file, redirectLegacy, calls: [...calls], sourceReads: [...sourceReads], denied: [...denied], openDescriptors: [...descriptors.keys()], locks: [...locks], injected, writes }),
    restore() {
      for (const [name, fn] of replaced) fs[name] = fn;
      for (const [name, fn] of promises) fs.promises[name] = fn;
      syncBuiltinESMExports();
    },
  };
}
