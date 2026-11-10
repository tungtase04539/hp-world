import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = new URL('../../../../', import.meta.url);
const base = '3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31';
const files = ['stevedore', 'crane', 'pilot', 'welder', 'truck'].map(n => `js/jobs4/port/${n}_props.js`);
const paths = new Map(files.map(file => [new URL(file, root).href, file]));
export async function load(url, context, next) {
  const result = await next(url, context), file = paths.get(url);
  if (!file) return result;
  const source = execFileSync('git', ['show', `${base}:${file}`], { cwd: fileURLToPath(root), timeout: 10000,
    encoding: 'utf8', maxBuffer: 1 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
  return { ...result, format: 'module', source };
}
