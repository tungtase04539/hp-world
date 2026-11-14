// tools/ci/test_select.test.mjs — test đơn vị cho bộ chọn test (repo mini tạm, tự dựng trong mỗi test).
// Chạy: node --test tools/ci/test_select.test.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildGraph, selectTests, scanLiterals, stemHits, planRuns, loadSerial, DEFAULT_SERIAL_ONLY } from '../../tools/ci/test_select.mjs';

const CLI = fileURLToPath(new URL('../../tools/ci/test_select.mjs', import.meta.url));
const cleanEnv = () => { const e = { ...process.env }; delete e.NODE_TEST_CONTEXT; for (const k of Object.keys(e)) if (k.startsWith('HPW_')) delete e[k]; e.HPW_TEST_SLOTS = '0'; e.HPW_TEST_CONC = '0'; return e; };
const hasGit = spawnSync('git', ['--version'], { windowsHide: true }).status === 0;
const temps = [];
after(() => { for (const d of temps) fs.rmSync(d, { recursive: true, force: true }); });

function write(root, files) {
  for (const [p, c] of Object.entries(files)) { const a = path.join(root, p); fs.mkdirSync(path.dirname(a), { recursive: true }); fs.writeFileSync(a, c); }
}
function mkRepo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tsel-'));
  temps.push(root);
  write(root, files);
  return root;
}
function git(root, ...a) {
  const r = spawnSync('git', ['-c', 'user.email=t@example.invalid', '-c', 'user.name=t', '-c', 'core.autocrlf=false', ...a], { cwd: root, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}
function gitInit(root) { git(root, 'init', '-q'); git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', 'base'); }
function cli(root, ...a) {
  const r = spawnSync(process.execPath, [CLI, '--no-cache', ...a], { cwd: root, encoding: 'utf8', env: cleanEnv(), windowsHide: true, timeout: 120000 });
  return { status: r.status, out: r.stdout, err: r.stderr, json: () => JSON.parse(r.stdout) };
}
async function sel(root, changed) {
  const g = await buildGraph(root, { cache: false, extra: changed });
  return selectTests(g, changed);
}
const files = (r) => r.selected.map((s) => s.file);
const T = (body = '') => `import test from 'node:test';\n${body}\ntest('ok', () => {});\n`;

// Repo mini dùng chung.
const BASE = {
  'tests/net/register.mjs': '// register giả\n',
  'tests/net/stubs/world.js': 'export const world = 0;\n',
  'js/a.js': "import { b } from './b.js';\nexport const a = () => b() + 1;\n",
  'js/b.js': 'export const b = () => 1;\n',
  'js/c.js': 'export const c = 3;\n',
  'js/d.js': 'export const d = 4;\n',
  'js/dyn/x.js': 'export default 1;\n', 'js/dyn/y.js': 'export default 2;\n',
  'js/world.js': "import './heavy.js';\nexport const world = 1;\n",
  'js/heavy.js': 'export const heavy = 1;\n',
  'js/mid.js': "import { world } from './world.js';\nexport const mid = world;\n",
  'js/loader.js': "export const load = () => fetch('content/y.json');\n",
  'js/big.js': "import './dep.js';\nexport const big = 1;\n",
  'js/dep.js': 'export const dep = 1;\n',
  'js/npc4.js': 'export const npc4 = 1;\n',
  'content/x.json': '{"x":1}\n', 'content/y.json': '{"y":1}\n',
  'content/tour/a.json': '{}\n', 'content/tour/b.json': '{}\n',
  'tests/chain.test.mjs': T("import { a } from '../js/a.js';"),
  'tests/v2/dyn.test.mjs': T("const m = await import('../../js/d.js');\nconst n = 'x';\nawait import(`../../js/dyn/${n}.js`);"),
  'tests/other/url.test.mjs': T("import fs from 'node:fs';\nconst x = JSON.parse(fs.readFileSync(new URL('../../content/x.json', import.meta.url)));"),
  'tests/pages/read.test.mjs': T("import fs from 'node:fs';\nfs.readFileSync('content/x.json');"),
  'tests/v2/loader.test.mjs': T("import { load } from '../../js/loader.js';"),
  'tests/v2/tour.test.mjs': T("import fs from 'node:fs';\nfor (const n of ['a']) fs.readFileSync(new URL(`../../content/tour/${n}.json`, import.meta.url));"),
  'tests/other/join.test.mjs': T("import fs from 'node:fs';\nimport path from 'node:path';\nconst ROOT = process.cwd();\nfs.readFileSync(path.join(ROOT, 'content', 'tour', 'a.json'));"),
  'tests/v2/src_text.test.mjs': T("import fs from 'node:fs';\nconst src = fs.readFileSync(new URL('../../js/big.js', import.meta.url), 'utf8');"),
  'tests/npc4_routes.test.mjs': T(),
  'tests/stub_mid.test.mjs': T("import { mid } from '../js/mid.js';"),
  'tests/v2/mid.test.mjs': T("import { mid } from '../../js/mid.js';"),
  'tests/direct_w.test.mjs': T("import { world } from '../js/world.js';"),
  'tests/v2/comment.test.mjs': T("// import '../../js/c.js';\n/* const z = require('../../js/c.js'); */\nconst re = /'\"\\//g; const re2 = /[/']/;\nconst s = `a ${'b' + `c${1}`} d`;"),
  'tests/v2/gone.test.mjs': T("import '../../js/gone.js';"),
  'server/src/db/migrate.js': "import fs from 'node:fs';\nexport const list = () => fs.readdirSync(new URL('./migrations/', import.meta.url));\n",
  'server/src/db/migrations/001.sql': 'select 1;\n',
  'server/test/srv.test.js': "const test = require('node:test');\nconst m = import('../src/db/migrate.js');\ntest('s', () => {});\n",
  'tools/scan.mjs': "import fs from 'node:fs';\nexport const one = 1;\nexport const scan = () => fs.readdirSync('js/');\n",
  'tests/other/scan_user.test.mjs': T("import { one } from '../../tools/scan.mjs';"),
  'tests/helpers/h.mjs': 'export const h = 1;\n',
  'tests/fixtures/shared_fx.mjs': 'export const fx = 1;\n',
  'js/emb.js': "import { q } from './emb_dep.js';\nexport const x = q;\n",
  'js/emb_dep.js': 'export const q = 1;\n',
  'tests/other/spawn_code.test.mjs': T("import { spawnSync } from 'node:child_process';\nconst code = `const { x } = await import('./js/emb.js');\nconsole.log(x);`;\nspawnSync(process.execPath, ['--input-type=module', '-e', code]);"),
  // test ngoài root/net tự nạp register (dạng g9_tier) hoặc chạy con với --import register (dạng g4b_isolation)
  'tests/v2/tier.test.mjs': T("await import('../net/register.mjs');\nconst { mid } = await import('../../js/mid.js');"),
  'tests/v2/iso.test.mjs': T("import { spawnSync } from 'node:child_process';\nconst script = `await import('./js/mid.js');`;\nspawnSync(process.execPath, ['--import', './tests/net/register.mjs', '--input-type=module', '-e', script]);"),
};
for (let i = 0; i < 3; i++) BASE[`tests/other/h${i}.test.mjs`] = T("import { h } from '../helpers/h.mjs';");
for (let i = 0; i < 41; i++) BASE[`tests/gen/g${i}.test.mjs`] = T("import { fx } from '../fixtures/shared_fx.mjs';");
for (let i = 0; i < 45; i++) BASE[`tests/fill/f${i}.test.mjs`] = T();

test('lexer: bỏ comment, regex có dấu nháy, template lồng', () => {
  const L = scanLiterals("// 'no'\nconst a = 'x'; /* \"no\" */ const r = /'\\//; const t = `p${'q' + `r${1}`}s`; const b = a / 2 / 3; const c = \"y\";");
  const v = L.map((l) => l.v);
  assert.ok(v.includes('x') && v.includes('y') && v.includes('q'));
  assert.ok(!v.includes('no'));
  assert.ok(v.includes('p\0s'));
  assert.ok(v.includes('r\0'));
});

test('chuỗi import tĩnh: đổi js/b.js chọn test qua js/a.js', async () => {
  const root = mkRepo(BASE);
  const r = await sel(root, ['js/b.js']);
  assert.equal(r.full, false);
  const s = r.selected.find((x) => x.file === 'tests/chain.test.mjs');
  assert.ok(s, files(r).join(','));
  assert.match(s.reason, /tests\/chain\.test\.mjs -> js\/a\.js -> js\/b\.js/);
  assert.ok(!files(r).includes('tests/v2/dyn.test.mjs'));
});

test('import động: literal và template `${}` (glob)', async () => {
  const root = mkRepo(BASE);
  assert.ok(files(await sel(root, ['js/d.js'])).includes('tests/v2/dyn.test.mjs'));
  assert.ok(files(await sel(root, ['js/dyn/y.js'])).includes('tests/v2/dyn.test.mjs'));
});

test('new URL(…, import.meta.url) + đọc json; chuỗi tương đối gốc repo; fetch trong module bị import', async () => {
  const root = mkRepo(BASE);
  const x = files(await sel(root, ['content/x.json']));
  assert.ok(x.includes('tests/other/url.test.mjs') && x.includes('tests/pages/read.test.mjs'), x.join(','));
  assert.ok(!x.includes('tests/v2/loader.test.mjs'));
  const y = files(await sel(root, ['content/y.json']));
  assert.deepEqual(y, ['tests/v2/loader.test.mjs']);
});

test('template đọc tệp và path.join nhiều đoạn', async () => {
  const root = mkRepo(BASE);
  const a = files(await sel(root, ['content/tour/a.json']));
  assert.ok(a.includes('tests/v2/tour.test.mjs') && a.includes('tests/other/join.test.mjs'), a.join(','));
  const b = files(await sel(root, ['content/tour/b.json']));
  assert.ok(b.includes('tests/v2/tour.test.mjs') && !b.includes('tests/other/join.test.mjs'), b.join(','));
});

test('đọc nội dung là cạnh dừng: đổi phụ thuộc của tệp bị đọc không chọn', async () => {
  const root = mkRepo(BASE);
  assert.ok(!files(await sel(root, ['js/dep.js'])).includes('tests/v2/src_text.test.mjs'));
  assert.ok(files(await sel(root, ['js/big.js'])).includes('tests/v2/src_text.test.mjs'));
});

test('quy tắc tên: js/npc4.js → tests/*npc4*; biên trái', async () => {
  const root = mkRepo(BASE);
  const r = await sel(root, ['js/npc4.js']);
  assert.deepEqual(files(r), ['tests/npc4_routes.test.mjs']);
  assert.match(r.selected[0].reason, /^name:/);
  assert.equal(stemHits('map', 'tests/minimap_x.test.mjs'), false);
  assert.equal(stemHits('map', 'tests/map2_dom.test.mjs'), true);
  assert.equal(stemHits('npc4', 'tests/e1_npc4b.test.mjs'), true);
});

test('register: world.js → stub ở nhóm root/net, không stub ở nhóm khác; test import trực tiếp vẫn chọn', async () => {
  const root = mkRepo(BASE);
  const h = files(await sel(root, ['js/heavy.js']));
  assert.ok(h.includes('tests/v2/mid.test.mjs'), h.join(','));
  assert.ok(!h.includes('tests/stub_mid.test.mjs'), h.join(','));
  const s = files(await sel(root, ['tests/net/stubs/world.js']));
  assert.ok(s.includes('tests/stub_mid.test.mjs') && !s.includes('tests/v2/mid.test.mjs'), s.join(','));
  const w = files(await sel(root, ['js/world.js']));
  assert.ok(w.includes('tests/direct_w.test.mjs') && w.includes('tests/v2/mid.test.mjs') && !w.includes('tests/stub_mid.test.mjs'), w.join(','));
});

test('register tự nạp ngoài root/net: import(register) và --import register cho tiến trình con → có chế độ R', async () => {
  const root = mkRepo(BASE);
  const s = files(await sel(root, ['tests/net/stubs/world.js']));
  assert.ok(s.includes('tests/v2/tier.test.mjs') && s.includes('tests/v2/iso.test.mjs'), s.join(','));
  assert.ok(!s.includes('tests/v2/mid.test.mjs'), s.join(','));
  const h = files(await sel(root, ['js/heavy.js'])); // chế độ P (import tĩnh/không register) vẫn chọn: dư nhưng an toàn
  assert.ok(h.includes('tests/v2/tier.test.mjs'), h.join(','));
});

test('import trong chú thích không tạo cạnh; tệp bị xoá vẫn kéo test import nó', async () => {
  const root = mkRepo(BASE);
  assert.ok(!files(await sel(root, ['js/c.js'])).includes('tests/v2/comment.test.mjs'));
  assert.ok(files(await sel(root, ['js/gone.js'])).includes('tests/v2/gone.test.mjs'));
});

test('mã nhúng trong chuỗi chạy bằng node -e: import bên trong là cạnh run (lan tiếp)', async () => {
  const root = mkRepo(BASE);
  const r = await sel(root, ['js/emb_dep.js']);
  const s = r.selected.find((x) => x.file === 'tests/other/spawn_code.test.mjs');
  assert.ok(s, files(r).join(','));
  assert.match(s.reason, /spawn_code\.test\.mjs ~> js\/emb\.js -> js\/emb_dep\.js/);
});

test('quét thư mục: migrations/ mới chọn test server; công cụ quét js/ không kéo test chỉ gọi hàm', async () => {
  const root = mkRepo(BASE);
  assert.ok(files(await sel(root, ['server/src/db/migrations/002.sql'])).includes('server/test/srv.test.js'));
  assert.ok(!files(await sel(root, ['js/c.js'])).includes('tests/other/scan_user.test.mjs'));
});

// Repo riêng cho test quét (có test quét cả repo → mọi thay đổi đều chọn nó, nên không trộn vào BASE).
// This ref is emitted as fixture source text, never read from the host repository.
const PINNED_TREE = 'f61725749d67c352b62bc02e674064be9f69eaac';
const SCAN = {
  'js/a.js': 'export const a = 1;\n',
  'js/deep/sub/client.js': 'export const c = 1;\n',
  'css/sub/account.css': 'a{}\n',
  'content/v2/so16/rows.json': '[]\n', 'content/v2/so/cong_trinh.json': '{}\n', 'content/v2/top.json': '{}\n', 'content/v2/other/x.json': '{}\n',
  'docs/n.md': '# n\n',
  // dạng g22_detectors: walk('js') đệ quy, tên trần
  'tests/v2/detectors.test.mjs': T("import fs from 'node:fs';\nimport path from 'node:path';\nconst walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);\nfor(const f of walk('js'))fs.readFileSync(f,'utf8');"),
  // dạng gfx_r186_glsl: new URL(dir, root) + isDirectory, 'js/'
  'tests/glsl.test.mjs': T("import fs from 'node:fs';\nconst root = new URL('../', import.meta.url);\nconst walk = (dir) => { for (const e of fs.readdirSync(new URL(dir, root), { withFileTypes: true })) { if (e.isDirectory()) walk(dir + e.name + '/'); } };\nwalk('js/');"),
  // dạng ui3_fonts: git ls-files '*.css' '*.html'
  'tests/fonts.test.mjs': T("import { execFileSync } from 'node:child_process';\nconst tracked = execFileSync('git', ['ls-files', '*.css', '*.html'], { encoding: 'utf8' });"),
  // dạng e10_hermetic_census: git ls-files -z -- tests
  'tests/census.test.mjs': T("import { execFileSync } from 'node:child_process';\nconst ROOT = process.cwd();\nconst tracked = execFileSync('git', ['ls-files', '-z', '--', 'tests'], { cwd: ROOT, encoding: 'utf8' });"),
  // dạng a14_phone_icons: git ls-files không pathspec → mọi thay đổi
  'tests/icons.test.mjs': T("import { execFileSync } from 'node:child_process';\nconst files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' });"),
  // ls-tree của commit ghim: không phụ thuộc cây hiện tại
  'tests/pinned.test.mjs': T(`import { execFileSync } from 'node:child_process';\nexecFileSync('git', ['ls-tree', '-rl', '${PINNED_TREE}', '--', 'assets/n2']);`),
  // công cụ quét js/: test CHẠY nó được chọn, test chỉ import hàm thì không
  'tools/scan.mjs': "import fs from 'node:fs';\nexport const one = 1;\nexport const scan = () => fs.readdirSync('js/', { recursive: true });\n",
  'tests/other/runs_scan.test.mjs': T("import { spawnSync } from 'node:child_process';\nspawnSync(process.execPath, ['tools/scan.mjs']);"),
  'tests/other/imports_scan.test.mjs': T("import { one } from '../../tools/scan.mjs';"),
  // dạng server/src/game/so.js: read=name=>new URL('../../../content/v2/'+name) + read('so16/rows.json')
  'server/src/game/so.js': "import fs from 'node:fs';\nconst read=name=>JSON.parse(fs.readFileSync(new URL('../../../content/v2/'+name,import.meta.url),'utf8'));\nexport const rows=read('so16/rows.json');\n",
  'server/test/so_v2.test.js': "import { rows } from '../src/game/so.js';\nimport test from 'node:test';\ntest('s', () => {});\n",
  // dạng g16b_content: template `../../content/v2/${name}` + readBase('so/cong_trinh.json')
  'tests/v2/g16b.test.mjs': T("import { readFileSync } from 'node:fs';\nconst readBase = (name) => JSON.parse(readFileSync(new URL(`../../content/v2/${name}`, import.meta.url), 'utf8'));\nreadBase('so/cong_trinh.json');"),
  // template thường (không new URL): readFileSync(`content/v2/${n}`) + 'so16/rows.json'
  'tests/other/tpl.test.mjs': T("import { readFileSync } from 'node:fs';\nconst rd = (n) => readFileSync(`content/v2/${n}`, 'utf8');\nrd('so16/rows.json');"),
  // dạng registry: path.join(app.paths.serverRoot,'src','game','v2','features') + readdir + import(biến)
  'server/src/game/v2/registry.js': "import fs from 'node:fs';\nimport path from 'node:path';\nconst dirOf = (app) => path.join(app.paths.serverRoot,'src','game','v2','features');\nexport async function load(app) { for (const e of fs.readdirSync(dirOf(app), { withFileTypes: true })) if (e.isFile()) await import(path.join(dirOf(app), e.name)); }\n",
  'server/src/game/v2/features/port.js': "import { helper } from '../../port_helper.js';\nexport const register = () => helper;\n",
  'server/src/game/port_helper.js': 'export const helper = 1;\n',
  'server/src/main.js': "import { load } from './game/v2/registry.js';\nexport const boot = load;\n",
  'server/test/homes_v2_http.test.js': "import { boot } from '../src/main.js';\nimport test from 'node:test';\ntest('h', () => {});\n",
  // dạng ops_static: path.join(SERVER, p) với SERVER = server/; Dockerfile, dotfile, đuôi dài
  'server/Dockerfile': 'FROM x\n', 'server/Dockerfile.dockerignore': '*\n', 'server/.env.example': 'A=1\n',
  'server/ops/cloudflared/Dockerfile': 'FROM y\n', 'server/ops/cloudflared/config.yml': 'a: 1\n',
  'server/test/ops_static.test.js': "import fs from 'node:fs';\nimport path from 'node:path';\nimport { fileURLToPath } from 'node:url';\nimport test from 'node:test';\nconst SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');\nconst read = (p) => fs.readFileSync(path.join(SERVER, p), 'utf8');\ntest('o', () => { read('Dockerfile'); read('ops/cloudflared/Dockerfile'); read('Dockerfile.dockerignore'); read('ops/cloudflared/config.yml'); read('.env.example'); });\n",
  // lỗ cuối không có tên literal nào → cả cây content/v2/**
  'tests/other/deep.test.mjs': T("import fs from 'node:fs';\nimport path from 'node:path';\nconst ROOT = process.cwd();\nexport const load = (name) => fs.readFileSync(path.join(ROOT, 'content', 'v2', name));"),
  // không phải đường dẫn: `${proto}//${host}`, './' + x
  'js/cfg.js': "export const url = (p, h) => `${p}//${h}/play`;\nexport const rel = (x) => './' + x;\n",
  'tests/other/cfg.test.mjs': T("import { url } from '../../js/cfg.js';"),
};
for (let i = 0; i < 30; i++) SCAN[`tests/fill/f${i}.test.mjs`] = T();

test('test quét: walk đệ quy (tên trần, new URL), git ls-files pathspec/không pathspec, ls-tree ghim', async () => {
  const root = mkRepo(SCAN);
  const deep = files(await sel(root, ['js/deep/sub/client.js']));
  for (const t of ['tests/v2/detectors.test.mjs', 'tests/glsl.test.mjs', 'tests/icons.test.mjs']) assert.ok(deep.includes(t), t + ' ∉ ' + deep.join(','));
  for (const t of ['tests/fonts.test.mjs', 'tests/census.test.mjs', 'tests/pinned.test.mjs']) assert.ok(!deep.includes(t), t);
  const css = files(await sel(root, ['css/sub/account.css']));
  assert.ok(css.includes('tests/fonts.test.mjs') && !css.includes('tests/v2/detectors.test.mjs'), css.join(','));
  const t = files(await sel(root, ['tests/v2/g16b.test.mjs']));
  assert.ok(t.includes('tests/census.test.mjs'), t.join(','));
  const doc = files(await sel(root, ['docs/n.md']));
  assert.deepEqual(doc, ['tests/icons.test.mjs']);
  const r = await sel(root, ['README.md']); // tệp mới (chưa có trong cây)
  assert.equal(r.selected.find((x) => x.file === 'tests/icons.test.mjs')?.reason, 'dep: tests/icons.test.mjs =>* README.md [register]');
});

test('công cụ quét ngoài test: test chạy nó được chọn, test chỉ import hàm thì không', async () => {
  const root = mkRepo(SCAN);
  const r = await sel(root, ['js/deep/sub/client.js']);
  const s = r.selected.find((x) => x.file === 'tests/other/runs_scan.test.mjs');
  assert.ok(s, files(r).join(','));
  assert.match(s.reason, /runs_scan\.test\.mjs ~> tools\/scan\.mjs =>> js\/deep\/sub\/client\.js/);
  assert.ok(!files(r).includes('tests/other/imports_scan.test.mjs'));
});

test('đường dẫn từ thư mục gốc của tệp, tổ tiên, registry tính năng, Dockerfile/dotfile, lỗ cuối', async () => {
  const root = mkRepo(SCAN);
  const has = async (f, t, yes = true) => { const s = files(await sel(root, [f])); assert.equal(s.includes(t), yes, `${f} → ${t}: ${s.join(',')}`); };
  await has('content/v2/so16/rows.json', 'server/test/so_v2.test.js');
  await has('content/v2/so16/rows.json', 'tests/other/tpl.test.mjs');
  await has('content/v2/so/cong_trinh.json', 'tests/v2/g16b.test.mjs');
  await has('server/src/game/port_helper.js', 'server/test/homes_v2_http.test.js'); // registry ~> features/port.js -> helper
  await has('server/src/game/v2/features/port.js', 'server/test/homes_v2_http.test.js');
  for (const f of ['server/Dockerfile', 'server/Dockerfile.dockerignore', 'server/.env.example', 'server/ops/cloudflared/Dockerfile', 'server/ops/cloudflared/config.yml']) await has(f, 'server/test/ops_static.test.js');
  await has('content/v2/other/x.json', 'tests/other/deep.test.mjs');
  await has('content/v2/other/x.json', 'server/test/so_v2.test.js', false); // so.js có tên literal dưới content/v2 → không khớp cả cây
  await has('js/deep/sub/client.js', 'tests/other/cfg.test.mjs', false); // './'+x, `${p}//${h}` không khớp cả cây
});

test('--run: concurrency như primer, serialOnly mặc định + ci-serial.json trong repo, không đường dẫn cứng', () => {
  const root = mkRepo({ 'tests/net/register.mjs': '', 'ci-serial.json': JSON.stringify({ serialOnly: ['tests/pages/heavy*.test.mjs'], concurrency: { pages: 2, bogus: 3 } }) });
  const tests = ['tests/a.test.mjs', 'tests/j12b_spots.test.mjs', 'tests/v2/b.test.mjs', 'tests/pages/p.test.mjs', 'tests/pages/heavy1.test.mjs', 'tests/talent/t.test.mjs', 'server/test/s.test.js'];
  const s = loadSerial(root);
  assert.equal(s.path, path.join(root, 'ci-serial.json'));
  assert.deepEqual(s.conc, { pages: 2 });
  const plan = (o) => planRuns(root, tests, o).map((r) => [r.group, r.concurrency, r.files.join(',')]);
  assert.deepEqual(plan({ serialRes: s.res, groupConc: s.conc }), [
    ['root+net (register)', 1, 'tests/a.test.mjs'],
    ['root+net (register)', 1, 'tests/j12b_spots.test.mjs'],
    ['v2', 1, 'tests/v2/b.test.mjs'],
    ['pages+wave7+mapdata', 2, 'tests/pages/p.test.mjs'],
    ['pages+wave7+mapdata', 1, 'tests/pages/heavy1.test.mjs'],
    ['other', 0, 'tests/talent/t.test.mjs'],
    ['server', 1, 'test/s.test.js'],
  ]);
  assert.ok(plan({ concurrency: 4 }).every(([g, c, f]) => c === (f === 'tests/j12b_spots.test.mjs' ? 1 : 4)));
  const d = loadSerial(mkRepo({ 'x.txt': '' }));
  assert.equal(d.path, null);
  assert.equal(d.res.length, DEFAULT_SERIAL_ONLY.length);
  assert.ok(!/[A-Za-z]:[\\/]|\/Users\/|\/home\//.test(fs.readFileSync(CLI, 'utf8')), 'không còn đường dẫn tuyệt đối cứng');
});

test('trigger toàn cục: package.json, register.mjs, .nvmrc, helper > 40 test, > 50 % test', async () => {
  const root = mkRepo(BASE);
  for (const f of ['package.json', 'server/package.json', 'server/package-lock.json', 'tests/net/register.mjs', '.nvmrc']) {
    const r = await sel(root, [f]);
    assert.ok(r.full, f);
    assert.equal(r.selected.length, r.total);
  }
  const fx = await sel(root, ['tests/fixtures/shared_fx.mjs']);
  assert.match(String(fx.full), /shared_fx\.mjs được 41 test/);
  const h = await sel(root, ['tests/helpers/h.mjs']);
  assert.equal(h.full, false);
  assert.equal(h.selected.length, 3);
  const many = Object.keys(BASE).filter((p) => /^tests\/(gen|fill)\//.test(p));
  const m = await sel(root, many);
  assert.match(String(m.full), /> 50 %/);
});

test('CLI --json/--list với --files', () => {
  const root = mkRepo(BASE);
  const r = cli(root, '--files', 'js/b.js', '--json');
  assert.equal(r.status, 0, r.err);
  const j = r.json();
  assert.deepEqual(Object.keys(j).slice(0, 4), ['base', 'changed', 'selected', 'full']);
  assert.deepEqual(j.changed, ['js/b.js']);
  assert.equal(j.full, false);
  assert.deepEqual(j.selected.map((s) => s.file), ['tests/chain.test.mjs']);
  const l = cli(root, '--files', 'js/b.js,content/y.json', '--list');
  assert.deepEqual(l.out.trim().split(/\r?\n/), ['tests/chain.test.mjs', 'tests/v2/loader.test.mjs']);
});

test('git: --base gồm tệp chưa track + chưa stage; không base = git status; base lạ → FULL', { skip: !hasGit && 'không có git' }, () => {
  const root = mkRepo(BASE);
  gitInit(root);
  write(root, { 'js/new.js': 'export const n = 1;\n', 'tests/v2/newdep.test.mjs': T("import '../../js/new.js';"), 'js/d.js': 'export const d = 5;\n' });
  const r = cli(root, '--base', 'HEAD', '--json');
  assert.equal(r.status, 0, r.err);
  const j = r.json();
  assert.deepEqual(j.changed, ['js/d.js', 'js/new.js', 'tests/v2/newdep.test.mjs']);
  assert.deepEqual(j.selected.map((s) => s.file), ['tests/v2/dyn.test.mjs', 'tests/v2/newdep.test.mjs']);
  const n = cli(root, '--json').json();
  assert.deepEqual(n.changed, j.changed);
  const bad = cli(root, '--base', 'khong-co-ref', '--json').json();
  assert.match(String(bad.full), /không tìm thấy base/);
});

test('--base-dir: cây base không git (so nội dung, cùng cỡ) và cả hai là git (so blob)', { skip: !hasGit && 'không có git' }, () => {
  const base = mkRepo(BASE);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'tsel-w-'));
  temps.push(work);
  fs.cpSync(base, work, { recursive: true });
  write(work, { 'js/b.js': 'export const b = () => 2;\n' }); // cùng kích thước
  const r = cli(work, '--base-dir', base, '--json').json();
  assert.deepEqual(r.changed, ['js/b.js']);
  assert.deepEqual(r.selected.map((s) => s.file), ['tests/chain.test.mjs']);
  // snapshot 1 commit: work là git (commit riêng), base là git khác; thêm tệp chưa track
  gitInit(base);
  const w2 = fs.mkdtempSync(path.join(os.tmpdir(), 'tsel-w2-'));
  temps.push(w2);
  fs.rmSync(w2, { recursive: true, force: true });
  git(os.tmpdir(), 'clone', '-q', base, w2);
  write(w2, { 'js/b.js': 'export const b = () => 3;\n', 'content/z.json': '{}\n' });
  git(w2, 'add', 'js/b.js'); git(w2, 'commit', '-q', '-m', 'job');
  const r2 = cli(w2, '--base-dir', base, '--json').json();
  assert.deepEqual(r2.changed, ['content/z.json', 'js/b.js']);
  assert.ok(r2.selected.some((s) => s.file === 'tests/chain.test.mjs'));
});

test('--run: nhóm lệnh, serialOnly, mã thoát và dòng tổng kết', () => {
  const root = mkRepo({
    'tests/net/register.mjs': 'globalThis.__reg = 1;\n',
    'tests/ok.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert';\ntest('reg', () => assert.equal(globalThis.__reg, 1));\n",
    'tests/v2/bad.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert';\ntest('v2 có register (08/11)', () => assert.equal(globalThis.__reg, 1));\ntest('hỏng', () => assert.equal(1, 2));\n",
    'server/test/s.test.js': "const test = require('node:test');\ntest('s', () => {});\n",
    'ser.json': JSON.stringify({ serialOnly: ['server/test/*.test.js'] }),
    ...Object.fromEntries([0, 1, 2, 3].map((i) => [`tests/other/f${i}.test.mjs`, T()])), // để 3/7 test < ngưỡng FULL 50 %
  });
  const all = 'tests/ok.test.mjs,tests/v2/bad.test.mjs,server/test/s.test.js';
  const r = cli(root, '--files', all, '--run', '--serial', 'ser.json');
  assert.equal(r.status, 1, r.out + r.err);
  assert.match(r.out, /TEST_SELECT pass=3 fail=1 files=3 ms=\d+/);
  assert.match(r.out, /TEST_SELECT_FAILED tests\/v2\/bad\.test\.mjs/);
  assert.match(r.err, /\[server\] 1 tệp, concurrency=1/);
  assert.match(r.err, /\[root\+net \(register\)\] 1 tệp, concurrency=1/);
  assert.match(r.err, /\[v2\] 1 tệp, concurrency=1/);
  const ok = cli(root, '--files', 'tests/ok.test.mjs,server/test/s.test.js', '--run');
  assert.equal(ok.status, 0, ok.out + ok.err);
  assert.match(ok.out, /TEST_SELECT pass=2 fail=0 files=2 /);
});
