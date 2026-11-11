import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

// Self-made text-only data; this fixture cannot stand in for either HEAD case.
export function tiny() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nx83-tiny-'));
  const repo = path.join(root, 'repo'), out = path.join(root, 'release');
  fs.mkdirSync(repo);
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  Object.assign(env, {GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_SYSTEM: os.devNull});
  const git = (...args) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', `core.hooksPath=${os.devNull}`, '-C', repo, ...args],
    {env, encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe']}).trim();
  const write = (file, text) => { const dest = path.join(repo, file); fs.mkdirSync(path.dirname(dest), {recursive: true}); fs.writeFileSync(dest, text); };
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'fixture'); return git('rev-parse', 'HEAD'); };
  try {
    git('init', '-q'); git('config', 'user.name', 'fixture'); git('config', 'user.email', 'fixture@example.invalid');
    write('storage.txt', 'self-made empty storage\n'); const storage = commit();
    write('index.html', '<!doctype html><script type="module" src="js/world.js"></script>');
    write('js/world.js', 'export const value=1;'); write('js/vehicles.js', 'export const value=2;');
    write('js/assets.js', `const ASSETS_SHA = '${storage}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
    write('js/glbparts.js', 'export const GLB_PART_BYTES=1024;');
    write('tools/pages_manifest.json', JSON.stringify({include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}]}));
    commit();
    return {root, repo, out, write, commit, cleanup: () => fs.rmSync(root, {recursive: true, force: true})};
  } catch (error) { fs.rmSync(root, {recursive: true, force: true}); throw error; }
}
