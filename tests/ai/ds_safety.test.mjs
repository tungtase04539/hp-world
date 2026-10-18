// tests/ai/ds_safety.test.mjs — cách ly & lá chắn của công cụ DeepSeek (phản biện 19/10: SAFE-COPY-SECRETS, GUARD-TASK-TEXT,
// ACCEPT-FILE-ISOLATION, DSCC-PRO-STILL-ALLOWED). Offline: ds_cc giả; ds_cc/ds_min thật chỉ chạy tới bước từ chối (trước khi đọc key/gọi mạng).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
import { prepWorkdir, secretPath, runDsCc } from '../../tools/ai/ds_lib.mjs';
import { fanout } from '../../tools/ai/ds_fanout.mjs';
import { bestOf, acceptDeny } from '../../tools/ai/ds_bestof.mjs';
import { chat } from '../../tools/ai/ds_min.mjs';
import { mkTmp, gitRepo, FAKE_DS_CC } from './fixtures/tmp.mjs';

delete process.env.HPW_OWNER_ALLOW_PRO;
const ex = (d, rel) => fs.existsSync(path.join(d, rel));
const SECRET = 'TUNNEL_TOKEN=' + 'A'.repeat(24);   // khớp mẫu "gán bí mật" của guardText

// repo kiểu checkout chính: .env + server/data thật bị gitignore; mẫu .env.example + danh sách lọc đã commit
function mainLike(dir) {
  gitRepo(dir, {
    'a.js': 'export const a = 1;\n', 'server/.env.example': 'ADMIN_TOKEN=\n', 'server/data/filter/allow.txt': 'ok\n',
    '.gitignore': 'server/.env\nserver/data/*\n!server/data/filter/\nnode_modules/\n*.pem\n',
  });
  fs.writeFileSync(path.join(dir, 'server/.env'), 'ADMIN_TOKEN=thật\n');
  fs.mkdirSync(path.join(dir, 'server/data/ma-moi'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'server/data/ma-moi/codes.txt'), 'abc\n');
  fs.writeFileSync(path.join(dir, 'server/data/quicktunnel_hpworld.txt'), 'x\n');
  fs.writeFileSync(path.join(dir, 'tls.pem'), 'k\n');
  fs.mkdirSync(path.join(dir, 'node_modules/pkg/test'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'node_modules/pkg/test/fixture.pem'), 'k\n');
  return dir;
}

test('secretPath: .env*, server/data, khoá → chặn; mẫu, danh sách lọc, node_modules → cho', () => {
  for (const p of ['server/.env', '.env', 'server/.env.local', 'server/data/ma-moi/x.txt', 'server/data/quicktunnel_hpworld.txt',
    'server/data/backups/db.sql', 'a/b.pem', 'x.key', 'c.p12', 'home/id_rsa', 'server\\.env']) assert.ok(secretPath(p), `phải chặn ${p}`);
  for (const p of ['server/.env.example', 'server/data/filter/allow.txt', 'node_modules/x/test/a.pem', 'server/node_modules/k.key',
    'js/env.js', 'docs/.envrc.md', 'server/src/data.js', 'keyboard.js']) assert.equal(secretPath(p), null, `không chặn ${p}`);
});

test('prepWorkdir mặc định (worktree) và copy: KHÔNG chép .env / server/data thật / *.pem bị gitignore', (t) => {
  const d = mkTmp(t);
  const src = mainLike(path.join(d, 'src'));
  for (const [mode, dest] of [[undefined, 'w'], ['copy', 'c']]) {
    const out = prepWorkdir({ src, dest: path.join(d, dest), ...(mode ? { mode } : {}) });
    assert.ok(ex(out, 'a.js') && ex(out, 'server/.env.example') && ex(out, 'server/data/filter/allow.txt'), `${dest}: tệp đã commit`);
    for (const rel of ['server/.env', 'server/data/ma-moi', 'server/data/quicktunnel_hpworld.txt', 'tls.pem', 'node_modules']) assert.ok(!ex(out, rel), `${dest}: không có ${rel}`);
    assert.ok(ex(out, '.git'), `${dest}: có .git (diff được)`);
  }
  assert.ok(fs.statSync(path.join(d, 'w', '.git')).isFile(), 'mặc định là git worktree');
  assert.ok(fs.statSync(path.join(d, 'c', '.git')).isDirectory(), 'copy chép thư mục .git');
});

test('prepWorkdir TỪ CHỐI khi bản sao sẽ chứa bí mật (không tạo dest); exclude gỡ được; copy từ worktree bị từ chối', (t) => {
  const d = mkTmp(t);
  const src = mainLike(path.join(d, 'src'));
  fs.mkdirSync(path.join(src, 'keys')); fs.writeFileSync(path.join(src, 'keys/deploy.key'), 'k\n');   // KHÔNG bị gitignore
  assert.throws(() => prepWorkdir({ src, dest: path.join(d, 'c1'), mode: 'copy' }), /bí mật.*keys\/deploy\.key/);
  assert.ok(!ex(d, 'c1'), 'không tạo gì');
  assert.ok(ex(prepWorkdir({ src, dest: path.join(d, 'c2'), mode: 'copy', exclude: ['keys'] }), 'a.js'));
  // copyPaths cũng bị kiểm (trừ node_modules)
  assert.throws(() => prepWorkdir({ src, dest: path.join(d, 'c3'), copyPaths: ['server/data'] }), /bí mật/);
  assert.ok(!ex(d, 'c3'));
  assert.ok(ex(prepWorkdir({ src, dest: path.join(d, 'c4'), copyPaths: ['node_modules'] }), 'node_modules/pkg/test/fixture.pem'));
  // .env lỡ commit → worktree cũng từ chối
  const bad = gitRepo(path.join(d, 'bad'), { 'server/.env': 'X=1\n', 'a.js': '1\n' });
  assert.throws(() => prepWorkdir({ src: bad, dest: path.join(d, 'b1') }), /bí mật.*server\/\.env/);
  assert.ok(!ex(d, 'b1'));
  // thư mục không phải git: chép cả cây nhưng vẫn kiểm
  const plain = path.join(d, 'plain'); fs.mkdirSync(plain); fs.writeFileSync(path.join(plain, 'a.js'), '1'); fs.writeFileSync(path.join(plain, '.env'), 'x');
  assert.throws(() => prepWorkdir({ src: plain, dest: path.join(d, 'p1'), mode: 'copy' }), /bí mật/);
  assert.ok(ex(prepWorkdir({ src: plain, dest: path.join(d, 'p2'), mode: 'copy', exclude: ['.env'] }), 'a.js'));
  // src là git worktree (.git là TỆP) → copy sẽ trỏ về index của src → từ chối
  assert.throws(() => prepWorkdir({ src: path.join(d, 'c4'), dest: path.join(d, 'c5'), mode: 'copy' }), /worktree/);
});

test('runDsCc: đề chứa bí mật → ném lỗi lá chắn, KHÔNG chạy ds_cc; IP nội bộ được che', async (t) => {
  const d = mkTmp(t);
  const cwd = path.join(d, 'j'); fs.mkdirSync(cwd);
  const out = path.join(d, 'j.ds.json');
  await assert.rejects(runDsCc({ cwd, profile: 'read', task: `finding trích ${SECRET}\nFAKE reply x`, out, dsCc: FAKE_DS_CC }), /lá chắn/);
  assert.ok(!fs.existsSync(out), 'ds_cc không được chạy');
  await assert.rejects(runDsCc({ cwd, profile: 'read', task: 'mở https://abc-def-ghi-jkl.trycloudflare.com', out, dsCc: FAKE_DS_CC }), /tunnel/);
  // taskFile có sẵn cũng bị kiểm
  const tf = path.join(d, 'given.md'); fs.writeFileSync(tf, `x ${SECRET}`);
  await assert.rejects(runDsCc({ cwd, profile: 'read', taskFile: tf, out, dsCc: FAKE_DS_CC }), /lá chắn/);
  const tf2 = path.join(d, 'given2.md'); fs.writeFileSync(tf2, 'máy 192.168.1.23\nFAKE reply {"summary":"ok"}');
  const r = await runDsCc({ cwd, profile: 'read', taskFile: tf2, out, dsCc: FAKE_DS_CC });
  assert.equal(r.ok, true);
  assert.equal(fs.readFileSync(tf2, 'utf8'), 'máy 192.168.1.23\nFAKE reply {"summary":"ok"}', 'tệp của người gọi không bị ghi đè');
  assert.match(fs.readFileSync(r.taskFile, 'utf8'), /192\.168\.x\.x/);
});

test('fanout: một việc có bí mật trong đề → chỉ việc đó hỏng, việc khác vẫn chạy', async (t) => {
  const d = mkTmp(t);
  const r = await fanout([
    { id: 'bad', profile: 'read', cwd: d, task: `x ${SECRET}` },
    { id: 'good', profile: 'read', cwd: d, task: 'FAKE reply {"summary":"ok"}' },
  ], { workRoot: path.join(d, 'w'), dsCc: FAKE_DS_CC, jsonKey: 'summary' });
  assert.equal(r.jobs[0].ok, false); assert.match(r.jobs[0].error, /lá chắn/);
  assert.equal(r.jobs[1].ok, true);
});

test('bestOf: tự cấm Read tệp chấp nhận + thư mục của nó ở mọi ứng viên; mặc định bản sao là worktree', async (t) => {
  const d = mkTmp(t);
  const src = gitRepo(path.join(d, 'src'), { 'lib.mjs': 'export const x = 1;\n' });
  fs.mkdirSync(path.join(d, 'acc'));
  fs.writeFileSync(path.join(d, 'acc', 'h.test.mjs'), "import test from 'node:test';\ntest('h', () => {});\n");
  const accSrc = path.join(d, 'acc', 'h.test.mjs');
  const rules = acceptDeny([{ src: accSrc }]);
  const abs = path.resolve(accSrc).replace(/\\/g, '/');
  const m = abs.match(/^([A-Za-z]):(\/.*)$/);
  const want = m ? [`Read(//${m[1].toLowerCase()}${m[2]})`, `Read(//${m[1].toUpperCase()}:${m[2]})`] : [`Read(/${abs})`];
  for (const w of want) { assert.ok(rules.includes(w), `thiếu ${w}`); assert.ok(rules.includes(w.replace(/\/h\.test\.mjs\)$/, '/**)')), 'thiếu luật thư mục'); }
  const r = await bestOf({ src, k: 2, task: 'FAKE reply {"summary":"s"}', dsCc: FAKE_DS_CC, workRoot: path.join(d, 'w'), deny: 'Bash(git log:*)',
    accept: ['node --test --test-reporter=tap _acc/h.test.mjs'], acceptFiles: [{ src: accSrc, dest: '_acc/h.test.mjs' }] });
  for (const c of r.candidates) {
    const argv = JSON.parse(fs.readFileSync(path.join(d, 'w', `${c.id}.ds.json`), 'utf8')).argv;
    const deny = argv[argv.indexOf('--deny') + 1].split(';');
    assert.ok(deny.includes('Bash(git log:*)'), 'giữ deny của người gọi');
    for (const w of rules) assert.ok(deny.includes(w), `${c.id} thiếu ${w}`);
    assert.ok(fs.statSync(path.join(c.dir, '.git')).isFile(), `${c.id}: bản sao mặc định là git worktree`);
  }
});

test('ds_cc thật: --model khác flash → thoát lỗi trước khi đọc key; đề có bí mật → thoát lỗi', () => {
  const cli = path.resolve('tools/ai/ds_cc.mjs');
  const env = { ...process.env }; delete env.HPW_OWNER_ALLOW_PRO;
  const r = spawnSync(process.execPath, [cli, '--profile', 'read', '--task', 'x', '--model', 'pro'], { encoding: 'utf8', env, timeout: 20000 });
  assert.equal(r.status, 2); assert.match(r.stderr, /flash/);
  const r2 = spawnSync(process.execPath, [cli, '--profile', 'read', '--task', `x ${SECRET}`], { encoding: 'utf8', env, timeout: 20000 });
  assert.equal(r2.status, 3); assert.match(r2.stderr, /lá chắn/);
});

test('ds_min.chat: mô hình khác deepseek-flash → ném lỗi (không gọi mạng)', async () => {
  await assert.rejects(chat({ model: 'deepseek-v4-pro', messages: [{ role: 'user', content: 'x' }] }), /deepseek-flash/);
});

test('CLI ds_bestof mặc định --mode worktree (không còn copy cả cây)', (t) => {
  const d = mkTmp(t);
  const src = mainLike(path.join(d, 'src'));
  const out = execFileSync(process.execPath, [path.resolve('tools/ai/ds_bestof.mjs'), '--src', src, '--task-file', writeTask(d), '--k', '1', '--work-root', path.join(d, 'w')],
    { encoding: 'utf8', env: { ...process.env, DS_CC_SCRIPT: FAKE_DS_CC } }).trim();
  const j = JSON.parse(out.split('\n').pop());
  const dir = JSON.parse(fs.readFileSync(j.out, 'utf8')).candidates[0].dir;
  assert.ok(fs.statSync(path.join(dir, '.git')).isFile() && !ex(dir, 'server/.env') && !ex(dir, 'server/data/ma-moi'));
});
function writeTask(d) {
  const p = path.join(d, 'task.md');
  fs.writeFileSync(p, 'FAKE write a.js "export const a = 2;\\n"\nFAKE commit sửa\nFAKE reply {"summary":"s"}');
  return p;
}
