// /opt/box/env-probe.mjs — kiểm Chromium + playwright-core + NODE_PATH chạy được trong hộp hp-box:2, ĐÚNG với môi trường tác tử thấy.
//   node /opt/box/env-probe.mjs --smoke                      # lúc DỰNG ảnh (Dockerfile.2): chạy trực tiếp với ENV của ảnh; trượt ⇒ exit 1 ⇒ build hỏng
//   node /opt/box/env-probe.mjs --config <codex config.toml> # trong lượt (run.sh --dry-chrome): dựng env như Codex 0.162 đưa cho lệnh của tác tử
//        (shell_environment_policy inherit = "core" ⇒ CHỈ HOME LOGNAME PATH SHELL USER USERNAME TMPDIR TEMP TMP, rồi `set = {…}` trong
//        config.toml) và chạy kiểm trong tiến trình con với ĐÚNG env đó (tương đương `env -i`).
// In MỘT dòng JSON: { ok, webgl2, renderer, chromium, pw, esbuild, env: [tên biến] }. Thoát 0 = đạt, 1 = trượt.
import fs from 'fs';
import { spawnSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const A = process.argv.slice(2);
const CORE = ['HOME', 'LOGNAME', 'PATH', 'SHELL', 'USER', 'USERNAME', 'TMPDIR', 'TEMP', 'TMP'];

async function check() {
  const o = { ok: false, env: Object.keys(process.env).sort(), pw: process.env.PW_PATH || null, chrome: process.env.CHROME_PATH || null };
  try {
    if (!o.pw || !o.chrome) throw new Error('thiếu PW_PATH/CHROME_PATH trong env');
    o.esbuild = createRequire(import.meta.url).resolve('esbuild'); // chỉ thấy được qua NODE_PATH
    const { chromium } = await import(o.pw);
    const b = await chromium.launch({ executablePath: o.chrome, headless: true, chromiumSandbox: false, timeout: 120000,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--disable-background-networking'] });
    try {
      o.chromium = b.version();
      const ctx = await b.newContext({ serviceWorkers: 'block' });
      const p = await ctx.newPage();
      Object.assign(o, await p.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return { webgl2: false, renderer: null };
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return { webgl2: true, renderer: String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 160) };
      }));
    } finally { await b.close().catch(() => {}); }
    o.ok = o.webgl2 === true;
  } catch (e) { o.error = String(e && e.message || e).slice(0, 400); }
  return o;
}

if (A.includes('--child') || A.includes('--smoke')) {
  const o = await check();
  console.log(JSON.stringify(o));
  process.exit(o.ok ? 0 : 1);
} else {
  const i = A.indexOf('--config');
  if (i < 0 || !A[i + 1]) { console.error('env-probe: --smoke | --config <config.toml>'); process.exit(2); }
  const toml = fs.readFileSync(A[i + 1], 'utf8');
  // chỉ dòng `set = { K = "v", … }` trong [shell_environment_policy] (run.sh ghi đúng một dòng)
  const sec = toml.split(/^\[/m).find((s) => s.startsWith('shell_environment_policy]')) || '';
  if (!/^inherit = "core"$/m.test(sec)) { console.log(JSON.stringify({ ok: false, error: 'config.toml: shell_environment_policy.inherit không phải "core"' })); process.exit(1); }
  const line = (sec.match(/^set = \{(.*)\}$/m) || [])[1];
  const set = {}; if (line) for (const m of line.matchAll(/([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"([^"\\]*)"/g)) set[m[1]] = m[2];
  const env = {}; for (const k of CORE) if (process.env[k] != null) env[k] = process.env[k];
  Object.assign(env, set);
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child'], { env, encoding: 'utf8', timeout: 300000 });
  let o; try { o = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch { o = { ok: false, error: `con không in JSON (exit ${r.status}): ${(r.stderr || '').slice(-300)}` }; }
  o.set = Object.keys(set).sort();
  console.log(JSON.stringify(o));
  process.exit(o.ok ? 0 : 1);
}
