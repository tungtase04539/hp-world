// Compare real Git snapshots, never a reconstructed/projection baseline.
// node server/scripts/filter_verdict_diff.mjs --base 3df64070 --out /path/to/diff.json [--extra-lines /path/to/lines.json]
// Uses current corpus + every static safety_filter literal, with each side's own
// moderation lists. Each filter and its JS dependencies load in a
// separate Node process; no checkout, worktree, dependency install or DB required.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const arg = name => process.argv[process.argv.indexOf(name) + 1];
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const sha256 = source => createHash('sha256').update(source).digest('hex');

if (process.argv.includes('--snapshot')) {
  const ref = arg('--snapshot');
  const { lines, lists } = JSON.parse(fs.readFileSync(0, 'utf8'));
  const hook = ref === 'WORKTREE' ? null : registerHooks({ load(url, context, next) {
    if (!url.startsWith('file:')) return next(url, context);
    const rel = path.relative(root, fileURLToPath(url)).replaceAll(path.sep, '/');
    if (!rel.startsWith('js/') || !rel.endsWith('.js')) return next(url, context);
    return { format: 'module', shortCircuit: true, source: git(['show', `${ref}:${rel}`]) };
  } });
  try {
    const filter = await import('../../js/shared/textfilter.js');
    filter.setLists(lists);
    const verdicts = lines.map(text => {
      const r = filter.analyzeChat(text);
      return { text, ok: r.ok, action: r.action, reasons: r.reasons, flag: r.flag, support: r.support };
    });
    process.stdout.write(JSON.stringify(verdicts));
  } finally { hook?.deregister(); }
} else {
  if (!process.argv.includes('--base') || !process.argv.includes('--out')) {
    throw new Error('Usage: node server/scripts/filter_verdict_diff.mjs --base <git-ref> --out <json-path>');
  }
  const requestedBase = arg('--base'), output = path.resolve(arg('--out'));
  let extraLines = [], extraSource = null;
  if (process.argv.includes('--extra-lines')) {
    const file = path.resolve(arg('--extra-lines')), source = fs.readFileSync(file, 'utf8');
    extraLines = JSON.parse(source);
    if (!Array.isArray(extraLines) || extraLines.some(line => typeof line !== 'string')) {
      throw new Error('--extra-lines must contain a JSON array of strings');
    }
    extraSource = { file, sha256: sha256(source), lines: extraLines.length };
  }
  const report = { requestedBase, baseAvailable: false, base: null,
    head: git(['rev-parse', 'HEAD']).trim(), node: process.version,
    extraSource,
    comparison: 'current corpus, safety_filter literals and explicit extra lines; actual Git filter/dependencies/lists versus working tree' };
  try { report.base = git(['rev-parse', '--verify', '--end-of-options', `${requestedBase}^{commit}`]).trim(); }
  catch { report.error = 'Requested Git commit is absent. No projected or substitute baseline was used.'; }
  if (report.base) {
    report.baseAvailable = true;
    const { readCorpus, readSafetyFilterStrings } = await import('../test/helpers/corpus.mjs');
    const { readFilterDir } = await import('../src/chat/lists.js');
    const { ok, bad } = readCorpus();
    const lines = [...new Set([...ok, ...bad.map(x => x.text), ...readSafetyFilterStrings(), ...extraLines])].sort();
    const { lists, missing } = readFilterDir();
    if (missing.length) throw new Error('Missing moderation lists: ' + missing.join(', '));
    const baseLists = Object.fromEntries(Object.keys(lists).map(key => [key,
      git(['show', `${report.base}:server/data/filter/${key}.txt`]).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')]));
    const input = JSON.stringify({ lines, baseLists, lists });
    const snapshot = ref => {
      const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--snapshot', ref],
        { cwd: root, encoding: 'utf8', input: JSON.stringify({ lines, lists: ref === 'WORKTREE' ? lists : baseLists }),
          maxBuffer: 32 * 1024 * 1024 });
      if (child.status !== 0) throw new Error(`Snapshot ${ref} failed: ${child.stderr || child.error}`);
      return JSON.parse(child.stdout);
    };
    const before = snapshot(report.base), after = snapshot('WORKTREE');
    const changes = [];
    for (let i = 0; i < lines.length; i++) if (JSON.stringify(before[i]) !== JSON.stringify(after[i])) {
      const { text, ...oldVerdict } = before[i], { text: _, ...newVerdict } = after[i];
      changes.push({ text, before: oldVerdict, after: newVerdict });
    }
    Object.assign(report, {
      inputSha256: sha256(input), filterBaseSha256: sha256(git(['show', `${report.base}:js/shared/textfilter.js`])),
      filterAfterSha256: sha256(fs.readFileSync(new URL('../../js/shared/textfilter.js', import.meta.url))),
      listsBaseSha256: sha256(JSON.stringify(baseLists)), listsAfterSha256: sha256(JSON.stringify(lists)),
      listsChanged: Object.keys(lists).filter(key => lists[key] !== baseLists[key]),
      corpus: { ok: ok.length, bad: bad.length }, lines: lines.length,
      changes, supportChanges: changes.filter(c => c.before.support !== c.after.support),
      // Full verdicts retain evidence for unchanged lines as well as differences.
      before, after,
    });
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ output, baseAvailable: report.baseAvailable, lines: report.lines,
    changes: report.changes?.length, supportChanges: report.supportChanges?.length }));
  if (!report.baseAvailable) process.exitCode = 2;
}
