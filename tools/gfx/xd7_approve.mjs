import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {canonical, hash} from './xd7_lib/common.mjs';
import {stamp, checkApproval} from './xd7_lib/approval.mjs';

export function approve({approval: file, dir, check = false}) {
  if (!file || !dir) throw Error('Usage: xd7_approve.mjs --approval F --dir D [--check]');
  const approval = JSON.parse(fs.readFileSync(file, 'utf8'));
  const names = ['district_mix', 'placement'];
  // Prepare and verify both before any write, including on a second-payload failure.
  const rows = names.map(name => {
    const target = path.join(dir, name + '.json');
    const before = fs.readFileSync(target, 'utf8');
    const payload = stamp(JSON.parse(before), approval, name);
    return {target, before, payload, after: canonical(payload)};
  });
  checkApproval(...rows.map(row => row.payload));
  if (hash(fs.readFileSync(approval.map.path)) !== approval.map.sha256) throw Error('XD7 approved map sha256 mismatch');
  if (check) {
    const changed = rows.filter(row => row.before !== row.after);
    if (changed.length) throw Error('XD7 approval differs: ' + changed.map(row => row.target).join(', '));
  } else {
    for (const row of rows) fs.writeFileSync(row.target, row.after);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const options = {};
    const args = process.argv.slice(2);
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--check') options.check = true;
      else if ((args[i] === '--approval' || args[i] === '--dir') && args[i + 1] && !args[i + 1].startsWith('--')) options[args[i].slice(2)] = args[++i];
      else throw Error('Unknown or incomplete option: ' + args[i]);
    }
    approve(options);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
