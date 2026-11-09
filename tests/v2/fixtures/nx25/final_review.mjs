// Mechanical review only; behavioral and browser verdicts stay in self_review.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { scanBrandText } from '../../../../tools/ci_brand_grep.mjs';
import { checkContracts, requires, provides } from './contracts.mjs';

const root = new URL('../../../../', import.meta.url), repo = fs.realpathSync(root);
const evidence = '/work/evidence/nx25';
const git = args => execFileSync('git', args, { cwd: repo, encoding: 'utf8', timeout: 10000 });
const base = git(['rev-list', '--max-parents=0', 'HEAD']).trim();
const files = [...new Set([...git(['diff', '--name-only', base]).split('\n'), ...git(['ls-files', '--others', '--exclude-standard']).split('\n')])].filter(Boolean).sort();
const exact = new Set(['js/input.js', 'js/jobs4/transport/control_port.js', 'js/jobs4/transport/camera_port.js',
  'js/jobs4/transport/vehicle_observation.js', 'tests/v2/nx25_transport_ports.test.mjs', 'docs/NX25_REPORT.md']);
const scope = files.map(file => ({ file, allowed: exact.has(file) || file.startsWith('tests/v2/fixtures/nx25/'),
  regular: fs.lstatSync(path.join(repo, file)).isFile() }));
const brands = files.map(file => ({ file, ...scanBrandText(file, fs.readFileSync(path.join(repo, file), 'utf8')) }));
const contracts = { base, candidate: { requires: checkContracts(root, requires), provides: checkContracts(root, provides) },
  baseRequires: requires.map(([file, regex]) => ({ file, regex: regex.source, pass: regex.test(git(['show', `${base}:${file}`])) })) };
const summary = { base, files: files.length, outsideWriteSet: scope.filter(row => !row.allowed || !row.regular),
  brandHits: brands.flatMap(row => row.hits), baseRequires: contracts.baseRequires.filter(row => row.pass).length,
  candidateRequires: contracts.candidate.requires.filter(row => row.pass).length, provides: contracts.candidate.provides.filter(row => row.pass).length };
fs.mkdirSync(evidence, { recursive: true });
fs.writeFileSync(path.join(evidence, 'changed-file-paths.txt'), files.join('\n') + '\n');
fs.writeFileSync(path.join(evidence, 'changed-file-stat.txt'), git(['diff', '--stat', base]));
fs.writeFileSync(path.join(evidence, 'scope-final.json'), JSON.stringify(scope, null, 2) + '\n');
fs.writeFileSync(path.join(evidence, 'brand-check-final.json'), JSON.stringify(brands, null, 2) + '\n');
fs.writeFileSync(path.join(evidence, 'contracts-final.json'), JSON.stringify(contracts, null, 2) + '\n');
console.log(JSON.stringify(summary));
if (summary.outsideWriteSet.length || summary.brandHits.length || summary.baseRequires !== 13 || summary.candidateRequires !== 13 || summary.provides !== 7) process.exitCode = 1;
