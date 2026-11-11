// Deterministic read-only Git IO for cycle's existing drift/bisect/CIFIX consumers.
const fs = require('node:fs');
const argv = process.argv.slice(2);
let args = argv[0] === '-C' ? argv.slice(2) : argv;
while (args[0] === '-c') args = args.slice(2);
fs.appendFileSync(process.env.NX89_GIT_EVENTS, JSON.stringify(args) + '\n');
const commits = JSON.parse(process.env.NX89_GIT_COMMITS);
if (args[0] === 'rev-list') console.log(commits.join('\n'));
else if (args[0] === 'log' && args.includes('--format=%s')) console.log('merge(NX89S): synthetic assertion regression');
else if (args[0] === 'diff') console.log('synthetic fixture diff');
else if (['cat-file', 'merge-base', 'log'].includes(args[0])) {}
else process.exitCode = 2;
