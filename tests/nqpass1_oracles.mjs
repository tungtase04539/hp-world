// NQPASS1 exact-hunk undo oracle (orchestrator 20/11): the owner-passage commit 6ac70edbb added two
// pure-insertion blocks to js/lm/thptnq_campus.js. Other jobs' provenance tests compose this to recover
// their own reviewed source. Each block must be present exactly once; nothing else is touched.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const COMMIT = '6ac70edbb169f4c33ce49065f764d4b5b57be96a';
let cached = null;
function blocks() {
  if (cached) return cached;
  const diff = execFileSync('git', ['diff', '-U0', COMMIT + '^', COMMIT, '--', 'js/lm/thptnq_campus.js'], { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
  const out = []; let cur = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('@@')) { if (cur) out.push(cur); cur = []; continue; }
    if (cur && line.startsWith('+') && !line.startsWith('+++')) cur.push(line.slice(1));
    if (cur && line.startsWith('-') && !line.startsWith('---')) throw new Error('NQPASS1 oracle expects insertions only');
  }
  if (cur && cur.length) out.push(cur);
  return (cached = out.map(lines => lines.join('\n') + '\n'));
}
export function beforeNQPASS1(source, file) {
  if (file !== 'js/lm/thptnq_campus.js') return source;
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  let s = source;
  for (const block of blocks()) {
    const b = eol === '\n' ? block : block.replace(/\n/g, '\r\n');
    const first = s.indexOf(b);
    if (first < 0 || s.indexOf(b, first + 1) >= 0) throw new Error('NQPASS1 block must appear exactly once');
    s = s.slice(0, first) + s.slice(first + b.length);
  }
  return s;
}
