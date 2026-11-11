// Synchronous, recoverable replacement of one Pages tree and its separate receipt.
// This is a process-crash protocol; it does not claim zero-gap serving or fsync durability.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash, randomUUID} from 'node:crypto';

export const PAGES_PUBLISH_VERSION = 'pages-publish/1';
const phases = ['prepared', 'old-moved', 'new-installed', 'receipt-installed', 'committed', 'cleaned'];
const sessions = new WeakSet();
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const digest = /^[a-f0-9]{64}$/;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const fail = message => { throw new Error(`Pages publication: ${message}`); };
const stat = file => { try { return fs.lstatSync(file); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
const sameNode = (a, b) => a && b && a.dev === b.dev && a.ino === b.ino;
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
function regular(file) {
  const s = stat(file);
  if (!s || !s.isFile() || s.isSymbolicLink() || s.nlink !== 1) fail(`unsafe file ${file}`);
  return s;
}
function directory(file) {
  const s = stat(file);
  if (!s || !s.isDirectory() || s.isSymbolicLink()) fail(`unsafe directory ${file}`);
  if (fs.realpathSync(file) !== file) fail(`escaped directory ${file}`);
  return s;
}
function json(file) {
  regular(file);
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { fail(`malformed JSON ${file}`); }
}
function safeAncestors(file) {
  const parts = [];
  for (let p = file;; p = path.dirname(p)) { parts.push(p); if (path.dirname(p) === p) break; }
  for (const p of parts.reverse()) {
    const s = stat(p);
    if (s && (!s.isDirectory() || s.isSymbolicLink() || fs.realpathSync(p) !== p)) fail(`escaped parent ${p}`);
  }
}
function publicationParent(base) {
  // A backup has a valid legacy receipt too. A second sibling lock inside
  // that backup must never confer permission to replace the outer old pair.
  for (let p = base; path.dirname(p) !== p; p = path.dirname(p)) {
    const name = path.basename(p).toLowerCase();
    if (name.endsWith('.hpwpub') || name.endsWith('.tmp') || stat(path.join(p, '.hpw_pages_tmp')) ||
        stat(p + '.build.json') || stat(p + '.hpwpub.lock')) fail('nested publication target/namespace');
  }
}
function context({out, parent = null, protectPaths = []} = {}) {
  if (typeof out !== 'string' || !out || out.includes('\0') || out.split(/[\\/]/).includes('..')) fail('invalid out path');
  const resolved = path.resolve(out), base = path.dirname(resolved);
  if (resolved === path.parse(resolved).root || resolved === base || /^\.+$/.test(path.basename(resolved))) fail('root/ancestor out');
  if (parent !== null && (typeof parent !== 'string' || path.resolve(parent) !== base)) fail('out must be a direct child of its owned parent');
  for (const p of [process.cwd(), ...protectPaths].map(p => path.resolve(p))) {
    if (p === resolved || p.startsWith(resolved + path.sep)) fail('root/ancestor out');
  }
  safeAncestors(base); publicationParent(base);
  for (const p of [resolved, resolved + '.tmp', resolved + '.hpwpub']) {
    const s = stat(p);
    if (s && (!s.isDirectory() || s.isSymbolicLink() || fs.realpathSync(p) !== p)) fail(`unsafe target ${p}`);
  }
  if (stat(resolved + '.build.json')) regular(resolved + '.build.json');
  return {out: resolved, parent: base, tmp: resolved + '.tmp', marker: resolved + '.build.json',
    pub: resolved + '.hpwpub', lock: resolved + '.hpwpub.lock', opId: randomUUID(), hashBuffer: Buffer.allocUnsafe(64 * 1024)};
}
function rename(from, to) {
  safeAncestors(path.dirname(from)); safeAncestors(path.dirname(to));
  const source = stat(from), destination = stat(to);
  if ((source && source.isSymbolicLink()) || (destination && destination.isSymbolicLink())) fail('escaped rename target');
  // Keep the default fs import and call shape: fixture preloads own fault injection.
  for (let attempt = 0;; attempt++) {
    try { fs.renameSync(from, to); return; }
    catch (error) {
      if (process.platform !== 'win32' || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code) || attempt >= 5) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * 2 ** attempt);
    }
  }
}
function owner(file) {
  const node = regular(file), bytes = fs.readFileSync(file), value = json(file);
  if (!plain(value) || Object.keys(value).sort().join() !== 'hostname,opId,pid' ||
      !Number.isSafeInteger(value.pid) || value.pid <= 0 || typeof value.hostname !== 'string' || !value.hostname || !uuid.test(value.opId)) fail('uncertain lock owner');
  return {node, bytes, value};
}
function deadLocal(value) {
  if (value.hostname !== os.hostname()) fail('foreign-host lock owner');
  try { process.kill(value.pid, 0); }
  catch (error) { if (error.code === 'ESRCH') return; fail('uncertain lock owner'); }
  fail('live lock owner');
}
function acquire(c) {
  publicationParent(c.parent);
  fs.mkdirSync(c.parent, {recursive: true}); directory(c.parent);
  try {
    try { c.fd = fs.openSync(c.lock, 'wx', 0o600); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const observed = owner(c.lock); deadLocal(observed.value);
      const stale = c.lock + '.stale.' + c.opId;
      if (stat(stale)) fail('stale-lock destination exists');
      rename(c.lock, stale);
      try {
        const moved = owner(stale);
        if (!sameNode(observed.node, moved.node) || !observed.bytes.equals(moved.bytes)) fail('lock ownership changed during takeover');
        deadLocal(moved.value);
      } catch (error) {
        // Restore exclusively; never overwrite a replacement owner. If another
        // contender already owns the pathname, retain the displaced lock.
        try { fs.linkSync(stale, c.lock); fs.unlinkSync(stale); } catch {}
        throw error;
      }
      fs.unlinkSync(stale);
      c.fd = fs.openSync(c.lock, 'wx', 0o600);
    }
    fs.writeFileSync(c.fd, JSON.stringify({pid: process.pid, hostname: os.hostname(), opId: c.opId}));
    c.lockNode = fs.fstatSync(c.fd);
    assertLease(c);
  } catch (error) {
    if (c.fd !== undefined) {
      const ownNode = fs.fstatSync(c.fd);
      if (sameNode(stat(c.lock), ownNode)) fs.unlinkSync(c.lock);
      fs.closeSync(c.fd); delete c.fd;
    }
    throw error;
  }
}
function assertLease(c) {
  if (!sessions.has(c) && c.fd === undefined) fail('no publication lease');
  const current = owner(c.lock);
  if (!sameNode(current.node, c.lockNode) || current.value.pid !== process.pid || current.value.hostname !== os.hostname() || current.value.opId !== c.opId) fail('publication lease lost');
  directory(c.parent);
}
function release(c) {
  try { assertLease(c); fs.unlinkSync(c.lock); }
  finally { fs.closeSync(c.fd); sessions.delete(c); }
}
function atomic(c, file, bytes, opId = c.opId) {
  assertLease(c);
  const temp = file + '.' + opId + '.tmp';
  if (stat(temp)) regular(temp);
  fs.writeFileSync(temp, bytes, {flag: 'w', mode: 0o600});
  assertLease(c); rename(temp, file);
}
function marker(c, root, expected = null) {
  const file = path.join(root, '.hpw_pages_tmp');
  if (!stat(file)) fail(`${root} đã có nhưng không do build_pages tạo (hoặc là tmp rỗng của bản build cũ bị ngắt) — không xoá; nếu chắc là rác của bản cũ, xoá tay một lần.`);
  let m;
  try { m = json(file); } catch { fail(`${root} không do build_pages tạo (malformed candidate marker)`); }
  if (!plain(m) || Object.keys(m).sort().join() !== 'opId,out,version' || m.version !== PAGES_PUBLISH_VERSION || m.out !== c.out || !uuid.test(m.opId) || (expected && expected !== m.opId)) fail(`${root} không do build_pages tạo (invalid candidate marker)`);
  return m;
}
function fileHash(c, file, expected) {
  // Candidate and recovery verification must not retain another payload-sized
  // set of backing buffers alongside planBuild's committed catalog bytes.
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
  try {
    const node = fs.fstatSync(fd);
    if (!sameNode(node, expected) || !node.isFile() || node.nlink !== 1 || node.size !== expected.size || fs.realpathSync(file) !== file) fail('tree file changed before hashing');
    const h = createHash('sha256');
    let offset = 0;
    while (offset < node.size) {
      const n = fs.readSync(fd, c.hashBuffer, 0, Math.min(c.hashBuffer.length, node.size - offset), offset);
      if (!n) fail('tree file shortened while hashing');
      h.update(c.hashBuffer.subarray(0, n)); offset += n;
    }
    const after = fs.fstatSync(fd);
    if (!sameNode(node, after) || after.size !== node.size || after.mtimeMs !== node.mtimeMs) fail('tree file changed while hashing');
    return h.digest('hex');
  } finally { fs.closeSync(fd); }
}
function tree(c, root, expectedMarker = null) {
  const node = directory(root), entries = [], files = [];
  function walk(dir, prefix) {
    for (const name of fs.readdirSync(dir).sort()) {
      const file = path.join(dir, name), rel = prefix + name, s = stat(file);
      if (prefix === '' && name === '.hpw_pages_tmp') { marker(c, root, expectedMarker); continue; }
      if (!s || s.isSymbolicLink()) fail(`escaped tree ${file}`);
      if (s.isDirectory()) { directory(file); entries.push([rel + '/', null]); walk(file, rel + '/'); }
      else {
        const node = regular(file);
        entries.push([rel, fileHash(c, file, node)]); files.push([rel, node.size]);
      }
    }
  }
  walk(root, '');
  return {treeSha256: hash(JSON.stringify(entries)), treeDev: String(node.dev), treeIno: String(node.ino), files};
}
function receipt(bytes, files = null) {
  let r;
  try { r = JSON.parse(bytes.toString('utf8')); } catch { fail('malformed build receipt'); }
  if (!plain(r) || typeof r.sha !== 'string' || !/^[a-f0-9]{7,64}$/i.test(r.sha) ||
      typeof r.builtAt !== 'string' || !Number.isFinite(Date.parse(r.builtAt)) || !plain(r.summary)) fail('invalid build receipt ownership');
  for (const k of ['files', 'totalBytes', 'totalMB']) {
    if (r.summary[k] !== undefined && (typeof r.summary[k] !== 'number' || !Number.isFinite(r.summary[k]) || r.summary[k] < 0)) fail('invalid receipt summary');
  }
  if (r.summary.files !== undefined && !Number.isInteger(r.summary.files)) fail('invalid receipt file count');
  if (r.files !== undefined) {
    if (!Array.isArray(r.files)) fail('invalid receipt files');
    const seen = new Set();
    for (const row of r.files) {
      if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' || !row[0] || row[0].includes('\\') || path.posix.isAbsolute(row[0]) || row[0].split('/').some(p => !p || p === '..' || p === '.') || seen.has(row[0]) || !Number.isSafeInteger(row[1]) || row[1] < 0) fail('escaped/invalid receipt path');
      seen.add(row[0]);
    }
    if (files && JSON.stringify([...r.files].sort()) !== JSON.stringify([...files].sort())) fail('mismatched receipt/tree');
  }
  if (files && ((r.summary.files !== undefined && r.summary.files !== files.length) ||
      (r.summary.totalBytes !== undefined && r.summary.totalBytes !== files.reduce((sum, row) => sum + row[1], 0)))) fail('mismatched receipt summary/tree');
  return r;
}
function pair(c) {
  const haveTree = !!stat(c.out), haveReceipt = !!stat(c.marker);
  if (!haveTree && !haveReceipt) return null;
  if (!haveTree || !haveReceipt) fail(`${c.out} đã có nhưng không do build_pages tạo (incomplete pair)`);
  if (stat(path.join(c.out, '.hpw_pages_tmp'))) fail('published output has an unjournaled candidate marker');
  const t = tree(c, c.out); regular(c.marker);
  const bytes = fs.readFileSync(c.marker); receipt(bytes, t.files);
  return identity(t, hash(bytes));
}
function identity(t, receiptSha256) {
  return {treeSha256: t.treeSha256, treeDev: t.treeDev, treeIno: t.treeIno, receiptSha256};
}
function matches(t, id) {
  return t && id && t.treeSha256 === id.treeSha256 && t.treeDev === id.treeDev && t.treeIno === id.treeIno;
}
function validIdentity(id) {
  return plain(id) && Object.keys(id).sort().join() === 'receiptSha256,treeDev,treeIno,treeSha256' &&
    digest.test(id.treeSha256) && digest.test(id.receiptSha256) && /^\d+$/.test(id.treeDev) && /^\d+$/.test(id.treeIno);
}
function readJournal(c) {
  if (!stat(c.pub)) return null;
  directory(c.pub);
  const file = path.join(c.pub, 'journal.json');
  if (!stat(file)) fail('unowned publication backup (no journal)');
  const j = json(file);
  if (!plain(j) || Object.keys(j).some(k => !['version', 'opId', 'out', 'phase', 'old', 'new', 'rolledBack', 'rollbackStarted', 'cleanupStarted'].includes(k)) ||
      j.version !== PAGES_PUBLISH_VERSION || !uuid.test(j.opId) || j.out !== c.out || !phases.includes(j.phase) ||
      !(j.old === null || validIdentity(j.old)) || !validIdentity(j.new) ||
      (j.rolledBack !== undefined && j.rolledBack !== true) || (j.rollbackStarted !== undefined && j.rollbackStarted !== true) || (j.cleanupStarted !== undefined && j.cleanupStarted !== true) ||
      (j.rolledBack && !j.rollbackStarted) || (j.rollbackStarted && phases.indexOf(j.phase) >= 4) || (j.cleanupStarted && phases.indexOf(j.phase) < 4)) fail('unknown/malformed/contradictory publication journal');
  return j;
}
function persist(c, j, phase = j.phase) {
  j = {...j, phase}; atomic(c, path.join(c.pub, 'journal.json'), JSON.stringify(j, null, 1), j.opId); return j;
}
function pubEntries(c, j) {
  const candidate = stat(c.tmp) ? (stat(path.join(c.tmp, '.hpw_pages_tmp')) ? marker(c, c.tmp) : {opId: j.opId}) : null;
  const allowed = new Set(['journal.json', 'old', 'old.build.json', 'new.build.json']);
  for (const name of fs.readdirSync(c.pub)) {
    const temp = /^(journal\.json|new\.build\.json)\.([a-f0-9-]+)\.tmp$/.exec(name);
    if (!allowed.has(name) && (!temp || !uuid.test(temp[2]) || ![j.opId, candidate?.opId].includes(temp[2]))) fail('unowned publication entry ' + name);
    const f = path.join(c.pub, name);
    if (name === 'old') directory(f); else regular(f);
  }
}
function readReceipt(file, expected) {
  if (!stat(file)) return null;
  regular(file); const bytes = fs.readFileSync(file); receipt(bytes);
  if (hash(bytes) !== expected) fail('contradictory receipt identity ' + file);
  return bytes;
}
function inspect(c, j) {
  pubEntries(c, j);
  const receiptTemp = c.marker + '.' + j.opId + '.tmp';
  if (stat(receiptTemp)) regular(receiptTemp);
  const terminal = j.rolledBack || j.phase === 'cleaned';
  const out = stat(c.out) ? tree(c, c.out, j.opId) : null;
  let tmp = null;
  if (stat(c.tmp)) {
    const m = stat(path.join(c.tmp, '.hpw_pages_tmp')) ? marker(c, c.tmp) : {opId: j.opId};
    if (terminal && !stat(path.join(c.tmp, '.hpw_pages_tmp'))) fail('missing terminal candidate marker');
    if (!terminal && m.opId !== j.opId) fail('conflicting candidate operation');
    tmp = tree(c, c.tmp, m.opId);
    if ((!terminal || m.opId === j.opId) && !matches(tmp, j.new)) fail('contradictory candidate tree');
  }
  const backup = path.join(c.pub, 'old'), oldReceipt = path.join(c.pub, 'old.build.json');
  let old = stat(backup) ? tree(c, backup) : null;
  if (old && (!j.old || (!matches(old, j.old) && !(j.cleanupStarted && old.treeDev === j.old.treeDev && old.treeIno === j.old.treeIno)))) fail('contradictory old tree');
  if (out && !matches(out, j.old) && !matches(out, j.new)) fail('contradictory published tree');
  if ((old && stat(path.join(backup, '.hpw_pages_tmp'))) || (matches(out, j.old) && stat(path.join(c.out, '.hpw_pages_tmp')))) fail('old tree has a candidate marker');
  const backupReceipt = readReceipt(oldReceipt, j.old?.receiptSha256);
  let publishedReceipt = null;
  if (stat(c.marker)) {
    regular(c.marker); publishedReceipt = fs.readFileSync(c.marker); receipt(publishedReceipt);
    const h = hash(publishedReceipt);
    if (![j.old?.receiptSha256, j.new.receiptSha256].includes(h)) fail('contradictory published receipt');
  }
  if (!j.rollbackStarted) {
    const oldOut = matches(out, j.old), newOut = matches(out, j.new), oldBackup = matches(old, j.old);
    const receiptHash = publishedReceipt && hash(publishedReceipt);
    if (j.phase === 'prepared' && (newOut || (publishedReceipt && receiptHash !== j.old?.receiptSha256) || (oldOut && backupReceipt))) fail('contradictory prepared phase');
    if (j.phase === 'old-moved' && ((j.old && (!oldBackup || !backupReceipt)) || publishedReceipt || oldOut)) fail('contradictory old-moved phase');
    if (['new-installed', 'receipt-installed', 'committed', 'cleaned'].includes(j.phase) && !newOut) fail('contradictory installed phase');
    if (['new-installed', 'receipt-installed', 'committed'].includes(j.phase) && !j.cleanupStarted && j.old && (!oldBackup || !backupReceipt)) fail('missing pre-cleanup old pair');
    if (j.phase === 'new-installed' && publishedReceipt && receiptHash !== j.new.receiptSha256) fail('contradictory new-installed receipt');
    if (j.phase === 'receipt-installed' && (!publishedReceipt || receiptHash !== j.new.receiptSha256)) fail('contradictory receipt-installed phase');
    if (j.phase === 'cleaned' && (!j.cleanupStarted || old || backupReceipt)) fail('contradictory cleaned phase');
  }
  const snapshot = path.join(c.pub, 'new.build.json'), staged = snapshot + '.' + j.opId + '.tmp';
  const newReceipt = readReceipt(snapshot, j.new.receiptSha256) || readReceipt(staged, j.new.receiptSha256);
  if (!terminal && !newReceipt) fail('missing complete new receipt');
  if (j.phase === 'committed' || j.phase === 'cleaned') {
    if (!matches(out, j.new) || !publishedReceipt || hash(publishedReceipt) !== j.new.receiptSha256) fail('incomplete committed pair');
    receipt(publishedReceipt, out.files);
    if (stat(path.join(c.out, '.hpw_pages_tmp'))) fail('committed output still has candidate marker');
  } else if (j.old) {
    if (Number(matches(out, j.old)) + Number(matches(old, j.old)) !== 1 ||
        ![publishedReceipt && hash(publishedReceipt), backupReceipt && hash(backupReceipt)].includes(j.old.receiptSha256)) fail('missing complete old recovery pair');
    const oldTree = matches(out, j.old) ? out : old;
    receipt(backupReceipt || publishedReceipt, oldTree.files);
  } else if (old || backupReceipt || (out && !matches(out, j.new))) fail('unexpected first-publication backup');
  if (!terminal && Number(matches(out, j.new)) + Number(matches(tmp, j.new)) !== 1) fail('missing/duplicate new recovery tree');
  if (newReceipt && (!terminal || matches(tmp, j.new))) receipt(newReceipt, (matches(out, j.new) ? out : tmp).files);
  return {out, tmp, old, publishedReceipt, backupReceipt, newReceipt};
}
function removeFile(c, file) { assertLease(c); safeAncestors(path.dirname(file)); regular(file); fs.unlinkSync(file); }
function discardReceiptTemp(c, j) {
  const file = c.marker + '.' + j.opId + '.tmp';
  if (stat(file)) removeFile(c, file);
}
function rollback(c, j) {
  const s = inspect(c, j);
  if (j.rolledBack) {
    if (j.old ? !matches(s.out, j.old) || !s.publishedReceipt || hash(s.publishedReceipt) !== j.old.receiptSha256 : s.out || s.publishedReceipt) fail('incomplete rolled-back pair');
    return {out: c.out, recovered: false, phase: j.phase};
  }
  if (!j.rollbackStarted) j = persist(c, {...j, rollbackStarted: true});
  if (matches(s.out, j.new)) {
    if (stat(c.tmp)) fail('candidate destination occupied during rollback');
    assertLease(c); rename(c.out, c.tmp);
    if (!stat(path.join(c.tmp, '.hpw_pages_tmp'))) fs.writeFileSync(path.join(c.tmp, '.hpw_pages_tmp'), JSON.stringify({version: PAGES_PUBLISH_VERSION, out: c.out, opId: j.opId}));
  }
  if (j.old && !stat(c.out)) { assertLease(c); rename(path.join(c.pub, 'old'), c.out); }
  if (stat(path.join(c.pub, 'old.build.json'))) {
    if (stat(c.marker)) removeFile(c, c.marker);
    assertLease(c); rename(path.join(c.pub, 'old.build.json'), c.marker);
  } else if (!j.old && stat(c.marker)) removeFile(c, c.marker);
  if (stat(c.tmp) && !stat(path.join(c.tmp, '.hpw_pages_tmp'))) {
    if (!matches(tree(c, c.tmp), j.new)) fail('rollback candidate changed');
    assertLease(c); fs.writeFileSync(path.join(c.tmp, '.hpw_pages_tmp'), JSON.stringify({version: PAGES_PUBLISH_VERSION, out: c.out, opId: j.opId}));
  }
  const restored = pair(c);
  if (j.old ? JSON.stringify(restored) !== JSON.stringify(j.old) : restored !== null) fail('rollback pair verification failed');
  const staged = path.join(c.pub, 'new.build.json.' + j.opId + '.tmp');
  if (!stat(path.join(c.pub, 'new.build.json')) && stat(staged)) {
    readReceipt(staged, j.new.receiptSha256); assertLease(c); rename(staged, path.join(c.pub, 'new.build.json'));
  }
  discardReceiptTemp(c, j);
  persist(c, {...j, rolledBack: true});
  return {out: c.out, recovered: true, phase: j.phase};
}
function forward(c, j) {
  inspect(c, j);
  if (j.phase === 'cleaned') return {out: c.out, recovered: false, phase: 'cleaned'};
  if (!j.cleanupStarted) j = persist(c, {...j, cleanupStarted: true});
  const old = path.join(c.pub, 'old');
  if (stat(old)) {
    // A crash inside recursive cleanup can leave a partial backup. Its root
    // inode and the persisted cleanup decision still identify the owned target.
    const t = tree(c, old);
    if (!j.old || t.treeDev !== j.old.treeDev || t.treeIno !== j.old.treeIno) fail('cleanup target changed');
    assertLease(c); fs.rmSync(old, {recursive: true});
  }
  const oldReceipt = path.join(c.pub, 'old.build.json');
  if (stat(oldReceipt)) { readReceipt(oldReceipt, j.old?.receiptSha256); removeFile(c, oldReceipt); }
  discardReceiptTemp(c, j);
  persist(c, j, 'cleaned');
  return {out: c.out, recovered: true, phase: 'cleaned'};
}
function recover(c) {
  const j = readJournal(c);
  if (!j) { pair(c); if (stat(c.tmp)) { marker(c, c.tmp); tree(c, c.tmp); } return {out: c.out, recovered: false, phase: null}; }
  return phases.indexOf(j.phase) >= 4 ? forward(c, j) : rollback(c, j);
}

// The lease includes recovery and candidate preparation, not just final renames.
export function withPagesPublication(options, work) {
  const c = context(options); acquire(c); Object.freeze(c); sessions.add(c);
  try { recover(c); return work(c); } finally { release(c); }
}
export function recoverPagesPublication(options) {
  const c = context(options); acquire(c); Object.freeze(c); sessions.add(c);
  try { return recover(c); } finally { release(c); }
}
function clearTerminalArtifacts(c, j) {
  if (!j) return;
  pubEntries(c, j);
  for (const name of fs.readdirSync(c.pub)) {
    if (name === 'journal.json') continue;
    if (name === 'new.build.json') readReceipt(path.join(c.pub, name), j.new.receiptSha256);
    else if (!/^(journal\.json|new\.build\.json)\.[a-f0-9-]+\.tmp$/.test(name)) fail('unexpected terminal backup entry');
    removeFile(c, path.join(c.pub, name));
  }
}
export function preparePagesCandidate(c) {
  if (!sessions.has(c)) fail('invalid publication session'); assertLease(c);
  const j = readJournal(c);
  if (j && !j.rolledBack && j.phase !== 'cleaned') fail('publication is not recovered');
  clearTerminalArtifacts(c, j);
  if (stat(c.tmp)) {
    marker(c, c.tmp); tree(c, c.tmp);
    assertLease(c); fs.rmSync(c.tmp, {recursive: true});
  }
  assertLease(c); fs.mkdirSync(c.tmp);
  fs.writeFileSync(path.join(c.tmp, '.hpw_pages_tmp'), JSON.stringify({version: PAGES_PUBLISH_VERSION, out: c.out, opId: c.opId}));
  return c.tmp;
}
export function publishPagesCandidate(options) {
  if (!options?.publication) {
    return withPagesPublication(options, publication => {
      marker(publication, publication.tmp); tree(publication, publication.tmp);
      clearTerminalArtifacts(publication, readJournal(publication));
      fs.writeFileSync(path.join(publication.tmp, '.hpw_pages_tmp'), JSON.stringify({version: PAGES_PUBLISH_VERSION, out: publication.out, opId: publication.opId}));
      return publishPagesCandidate({...options, publication});
    });
  }
  const c = options.publication;
  if (!sessions.has(c)) fail('invalid publication session'); assertLease(c);
  if ((options.out !== undefined && (typeof options.out !== 'string' || options.out.split(/[\\/]/).includes('..') || path.resolve(options.out) !== c.out)) ||
      (options.marker !== undefined && options.marker !== c.marker)) fail('cross-target publication session');
  const old = pair(c), m = marker(c, c.tmp, c.opId), t = tree(c, c.tmp, m.opId);
  const bytes = Buffer.isBuffer(options.receipt) ? options.receipt : Buffer.from(typeof options.receipt === 'string' ? options.receipt : JSON.stringify(options.receipt, null, 1));
  receipt(bytes, t.files);
  const previous = readJournal(c);
  if (previous) { inspect(c, previous); if (!previous.rolledBack && previous.phase !== 'cleaned') fail('unfinished publication'); }
  const snapshot = path.join(c.pub, 'new.build.json'), staged = snapshot + '.' + c.opId + '.tmp';
  let j = {version: PAGES_PUBLISH_VERSION, opId: c.opId, out: c.out, phase: 'prepared', old, new: identity(t, hash(bytes))};
  try {
    if (!previous) {
      // Publish the first journal and complete receipt together. Before this
      // directory rename, an interrupted seed is contained in the owned tmp;
      // no shared backup directory or old output has been touched.
      const seed = path.join(c.tmp, '.hpw_pages_publish');
      if (stat(seed) || stat(c.pub)) fail('unowned publication initialization target');
      assertLease(c); fs.mkdirSync(seed);
      atomic(c, path.join(seed, 'new.build.json'), bytes);
      readReceipt(path.join(seed, 'new.build.json'), j.new.receiptSha256);
      atomic(c, path.join(seed, 'journal.json'), JSON.stringify(j, null, 1));
      assertLease(c); rename(seed, c.pub);
    } else {
      if (stat(snapshot)) { readReceipt(snapshot, previous.new.receiptSha256); removeFile(c, snapshot); }
      if (stat(staged)) fail('candidate receipt staging path occupied');
      assertLease(c); fs.writeFileSync(staged, bytes, {flag: 'wx', mode: 0o600});
      readReceipt(staged, j.new.receiptSha256);
      j = persist(c, j); assertLease(c); rename(staged, snapshot);
    }
    inspect(c, j);
    if (old) {
      assertLease(c);
      try { rename(c.out, path.join(c.pub, 'old')); }
      catch (e) { e.message = `Không đưa được bản cũ sang ${c.pub} — tắt http.server đang chạy trong ${c.out} rồi chạy lại (dữ liệu cũ còn nguyên): ${e.message}`; throw e; }
      assertLease(c); rename(c.marker, path.join(c.pub, 'old.build.json'));
    }
    j = persist(c, j, 'old-moved');
    assertLease(c); rename(c.tmp, c.out);
    j = persist(c, j, 'new-installed');
    marker(c, c.out, c.opId); removeFile(c, path.join(c.out, '.hpw_pages_tmp'));
    atomic(c, c.marker, bytes, j.opId);
    j = persist(c, j, 'receipt-installed');
    const installed = tree(c, c.out);
    readReceipt(c.marker, j.new.receiptSha256); receipt(bytes, installed.files);
    if (!matches(installed, j.new)) fail('new tree changed before commit');
    j = persist(c, j, 'committed');
    forward(c, j);
    return {out: c.out};
  } catch (error) {
    // Re-read the persisted decision: a throw after the committed rename must
    // finish forward just like a fresh process after SIGKILL.
    try { recover(c); } catch (rollbackError) { error.recoveryError = rollbackError; error.message += `; recovery retained: ${rollbackError.message}`; }
    throw error;
  }
}
