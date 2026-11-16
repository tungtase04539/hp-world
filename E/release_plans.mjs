import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { planBuild } from '../tools/build_pages.mjs';
const out = process.env.ENTRY1OR_OUT || '/Users/macstudio/hp-world-work/jobs-out/ENTRY1OR';
const commit = process.env.ENTRY1OR_PLAN_COMMIT || 'HEAD';
const sha = execFileSync('git', ['rev-parse', commit], { encoding: 'utf8', timeout: 30000 }).trim();
const results = [];
for (const [name, options] of [['default', {}], ['phocang', { targetProject: 'phocang' }], ['phocang-entryV2', { targetProject: 'phocang', entryV2: true }]]) {
  const begin = Date.now();
  const result = planBuild({ commit, ...options });
  const flag = result.plan.find(p => p.path === 'js/entry_flag.js')?.content;
  const row = { name, sha, errors: result.errors, files: result.plan.length, flag, ms: Date.now() - begin };
  results.push(row);
  fs.writeFileSync(out + '/release-plans.json', JSON.stringify(results, null, 2) + '\n');
  console.log(JSON.stringify(row));
  if (result.errors.length) process.exitCode = 1;
}
