// Nightly suite: không phụ thuộc npm. Cùng bộ đọc TAP trong hộp và trên laptop.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const rank = { skip: 0, ok: 1, 'not ok': 2 };
export function countsOf(tests) {
  const values = Object.values(tests);
  return { pass: values.filter((v) => v === 'ok').length, fail: values.filter((v) => v === 'not ok').length,
    skip: values.filter((v) => v === 'skip').length, total: values.length };
}

// Node TAP lồng nhau: chỉ đếm lá, giữ lỗi của cha nếu các con đều đạt (vd lỗi teardown).
// Tên trùng trong cùng scope giữ trạng thái xấu nhất; không để lần đạt sau che lỗi trước.
export function parseTap(text) {
  const tests = Object.create(null), stack = [];
  let yaml = false, version = false, plan = null, roots = 0, bailed = false, broken = false;
  const put = (name, status) => { if (!Object.hasOwn(tests, name) || rank[status] > rank[tests[name]]) tests[name] = status; };
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*---\s*$/.test(line)) { yaml = true; continue; }
    if (yaml) { if (/^\s*\.\.\.\s*$/.test(line)) yaml = false; continue; }
    if (/^TAP version 13\s*$/.test(line)) { version = true; continue; }
    if (/^\s*Bail out!/i.test(line)) { bailed = true; continue; }
    const p = line.match(/^( *)1\.\.(\d+)(?:\s+#.*)?\s*$/);
    if (p) {
      const parent = stack.findLast((s) => s.indent < p[1].length);
      if (p[1].length === 0) { if (plan !== null) broken = true; plan = +p[2]; }
      else if (parent) { if (parent.plan !== null) broken = true; parent.plan = +p[2]; }
      else broken = true;
      continue;
    }
    const sub = line.match(/^( *)# Subtest: (.*)$/);
    if (sub) {
      const indent = sub[1].length;
      // Một subtest chưa có kết quả bị thay bằng subtest khác là TAP bị cắt.
      while (stack.length && stack.at(-1).indent >= indent) { stack.pop(); broken = true; }
      if (stack.length) stack.at(-1).children++;
      stack.push({ indent, name: sub[2], children: 0, results: 0, plan: null, failed: false });
      continue;
    }
    const result = line.match(/^( *)(not ok|ok)\s+(?:\d+(?:\s+-)?\s+)?(.*)$/);
    if (!result) continue;
    const indent = result[1].length;
    while (stack.length && stack.at(-1).indent > indent) { stack.pop(); broken = true; }
    const ctx = stack.at(-1)?.indent === indent ? stack.pop() : null;
    if (ctx && (ctx.children || ctx.results || ctx.plan !== null) && (ctx.plan === null || ctx.plan !== ctx.results)) broken = true;
    if (indent > 0 && !stack.length) broken = true;
    const directive = result[3].match(/\s+#\s+(SKIP|TODO)\b/i);
    const name = result[3].replace(/\s+#\s+(?:SKIP|TODO)\b.*$/i, '');
    // TODO thất bại cũng là lỗi cần nhìn thấy; SKIP là trạng thái riêng.
    const status = directive?.[1].toUpperCase() === 'SKIP' ? 'skip' : result[2];
    const fullName = [...stack.map((s) => s.name), ctx?.name ?? name].join(' > ');
    if (!(ctx?.children || ctx?.results) || (status === 'not ok' && !ctx.failed)) put(fullName, status);
    if (status === 'not ok') for (const parent of stack) parent.failed = true;
    if (stack.length) stack.at(-1).results++;
    if (indent === 0) roots++;
  }
  return { tests, counts: countsOf(tests), complete: version && plan !== null && plan === roots && !stack.length && !broken && !yaml && !bailed, bailed };
}

export function groupSummary(tap, exit) {
  const parsed = parseTap(tap);
  const issues = [];
  if (!parsed.complete) issues.push('TAP thiếu kết thúc hoặc bị ngắt');
  if (!parsed.counts.total) issues.push('Không có test');
  if (exit !== 0 && !parsed.counts.fail) issues.push(`Runner thoát ${exit}`);
  if (issues.length) parsed.tests['[runner]'] = 'not ok';
  return { ...parsed, counts: countsOf(parsed.tests), exit, issues, complete: parsed.complete && parsed.counts.total > 0 && exit === 0 };
}

export function suiteFiles(root, group) {
  const dirs = group === 'client' ? ['tests', 'tests/v2'] : group === 'server' ? ['test'] : null;
  if (!dirs) throw new Error(`Nhóm suite lạ: ${group}`);
  const suffix = group === 'client' ? '.test.mjs' : '.test.js';
  // Thiếu thư mục là lỗi hạ tầng, không im lặng bỏ cả v2/server.
  return dirs.flatMap((dir) => {
    const files = fs.readdirSync(path.join(root, dir), { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.') && e.name.endsWith(suffix)).map((e) => `${dir}/${e.name}`).sort();
    if (!files.length) throw new Error(`${dir}: không có tệp test`);
    return files;
  });
}

// Một runner/file là cần thiết: Node 24 --test-timeout không chặn top-level timer/import treo.
// timeout GNU giết cả nhóm tiến trình, bao gồm worker do node --test tạo ra.
export async function runGroup({ root, group, output, fileBudgetSec = 120, timeoutCommand = 'timeout', spawnImpl = spawn }) {
  const files = suiteFiles(root, group);
  if (!files.length) throw new Error(`${group}: không có tệp test`);
  const fd = fs.openSync(output, 'w');
  const write = (s) => fs.writeSync(fd, s);
  let current, aborted = false;
  // Khi helper được gọi từ node:test (unit/CI), biến nội bộ này khiến Node con bỏ qua --test.
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  const abort = () => { aborted = true; current?.kill('SIGTERM'); };
  process.on('SIGTERM', abort);
  try {
    write('TAP version 13\n');
    for (const [index, file] of files.entries()) {
      if (aborted) break;
      write(`# Subtest: ${file}\n`);
      const nodeArgs = [...(group === 'client' ? ['--import', './tests/net/register.mjs'] : []),
        '--test', '--test-concurrency=1', '--test-reporter=tap', file];
      const code = await new Promise((resolve, reject) => {
        let failed, expired = false;
        const child = current = spawnImpl(timeoutCommand, ['-k', '30', String(fileBudgetSec), process.execPath, ...nodeArgs],
          { cwd: root, env, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
        const killGroup = () => {
          // timeout có thể thoát khi Node cha chết, để worker giữ pipe sống sau lưng.
          // Nhóm riêng cho mỗi file: dọn đúng nhóm đó, không chạm file sau/timeout của cả suite.
          if (process.platform !== 'win32' && child.pid) {
            try { process.kill(-child.pid, 'SIGKILL'); } catch (err) { if (err.code !== 'ESRCH') failed ||= err; }
          }
        };
        const timer = setTimeout(() => {
          expired = true; killGroup(); child.kill('SIGKILL');
          child.stdout.destroy(); child.stderr.destroy();
        }, (fileBudgetSec + 31) * 1000);
        const lines = createInterface({ input: child.stdout });
        lines.on('line', (line) => { if (!/^TAP version 13\s*$/.test(line)) write(`    ${line}\n`); });
        const errors = createInterface({ input: child.stderr });
        errors.on('line', (line) => write(`    # stderr: ${line}\n`));
        child.on('exit', killGroup);
        child.on('error', (err) => { failed = err; });
        child.on('close', (exit, signal) => {
          clearTimeout(timer); current = null;
          failed ? reject(failed) : resolve(expired ? 124 : exit ?? (signal ? 137 : 1));
        });
      });
      // Lỗi/timeout cấp file là test riêng, ngay cả khi test trong file đã kịp báo đạt.
      write(`${code === 0 ? 'ok' : 'not ok'} ${index + 1} - ${file}\n`);
      write(`  ---\n  exit: ${code}\n  ...\n`);
    }
    if (!aborted) write(`1..${files.length}\n`);
    return aborted ? 124 : 0; // assertion trượt được biểu diễn trong TAP, vẫn chạy hết các tệp
  } finally { process.removeListener('SIGTERM', abort); fs.closeSync(fd); }
}

async function main() {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === 'run') {
    const [group, output] = args;
    process.exitCode = await runGroup({ root: process.cwd(), group, output });
  } else if (mode === 'summarize') {
    const [dir, clientExit, serverExit] = args;
    const read = (group, exit) => groupSummary(fs.readFileSync(path.join(dir, `${group}.tap`), 'utf8'), Number(exit));
    const summary = { version: 1, client: read('client', clientExit), server: read('server', serverExit) };
    fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
    for (const group of ['client', 'server']) {
      const s = summary[group];
      console.log(`dry-suite ${group} exit ${s.exit} pass ${s.counts.pass} total ${s.counts.total} fail ${s.counts.fail} skip ${s.counts.skip} complete ${s.complete}`);
    }
    process.exitCode = ['client', 'server'].every((g) => summary[g].complete && summary[g].exit === 0 && summary[g].counts.fail === 0) ? 0 : 1;
  } else throw new Error('suite.mjs run <client|server> <tap> | summarize <dir> <clientExit> <serverExit>');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((err) => { console.error(err.message); process.exitCode = 2; });
