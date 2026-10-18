// tmp.mjs — thư mục tạm + repo git nhỏ cho test tests/ai (offline). Mỗi test chỉ xoá đúng thư mục nó TỰ tạo (mkdtemp).
// Gốc tạm: env DS_TEST_TMP, hoặc C:/Users/Admin/hp-world-work/collab/_tmp_tests (máy chủ dự án), hoặc os.tmpdir().
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

export const FAKE_DS_CC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fake_ds_cc.mjs');
const ROOT = process.env.DS_TEST_TMP || (fs.existsSync('C:/Users/Admin/hp-world-work') ? 'C:/Users/Admin/hp-world-work/collab/_tmp_tests' : os.tmpdir());

export function mkTmp(t, prefix = 'dsai-') {
  fs.mkdirSync(ROOT, { recursive: true });
  const d = fs.mkdtempSync(path.join(ROOT, prefix));
  if (t?.after) t.after(() => { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* Windows giữ khoá: bỏ qua */ } });
  return d.replace(/\\/g, '/');
}

// repo git một commit với các tệp {rel: nội dung}
export function gitRepo(dir, files) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [rel, c] of Object.entries(files)) { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); }
  const g = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
  g('init', '-q'); g('config', 'core.autocrlf', 'false'); g('config', 'user.name', 't'); g('config', 'user.email', 't@example.invalid');
  g('add', '-A'); g('commit', '-q', '-m', 'base');
  return dir;
}
