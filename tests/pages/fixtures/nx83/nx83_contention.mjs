import fs from 'node:fs';
import {tiny} from './nx83_text_fixture.mjs';
import {planBuild} from '../../../../tools/build_pages.mjs';

const f = tiny();
try {
  const p = planBuild({repo: f.repo});
  if (p.errors.length) throw new Error(p.errors.join('\n'));
  fs.writeFileSync(process.argv[2] + '.writing', JSON.stringify({pid: process.pid, root: f.root, repo: f.repo, sha: p.sha, entries: p.plan.length}));
  fs.renameSync(process.argv[2] + '.writing', process.argv[2]);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { clearInterval(poll); reject(new Error('NX83 contention barrier deadline')); }, 900_000);
    const poll = setInterval(() => {
      if (fs.existsSync(process.argv[3])) { clearTimeout(timer); clearInterval(poll); resolve(); }
    }, 10);
  });
} finally { f.cleanup(); }
