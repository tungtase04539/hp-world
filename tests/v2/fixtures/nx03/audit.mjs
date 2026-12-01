import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { scanBrandText } from '../../../../tools/ci_brand_grep.mjs';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const base = git('rev-list', '--max-parents=0', 'HEAD');
const tracked = git('diff', '--name-only', base).split('\n').filter(Boolean);
const untracked = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean);
const paths = [...new Set([...tracked, ...untracked])].sort();
const permitted = p => p === 'js/jobs4/port/props.js' || ['js/jobs4/port/material_port.js', 'tests/v2/nx03_port_material.test.mjs', 'docs/v2/NX03_PORT_MATERIAL.md', 'docs/NX03_REPORT.md'].includes(p) || p.startsWith('tests/v2/fixtures/nx03/');
const outside = paths.filter(p => !permitted(p)); assert.deepEqual(outside, []);
const allowlist = JSON.parse(fs.readFileSync('tools/data/brand_grep_allow.json', 'utf8'));
const brands = paths.filter(p => p.startsWith('js/') && p.endsWith('.js')).map(file => ({ file, ...scanBrandText(file, fs.readFileSync(file, 'utf8'), allowlist.entries ?? allowlist) }));
assert.ok(brands.every(scan => scan.hits.length === 0));
for (const file of paths) assert.ok(fs.lstatSync(file).isFile(), 'regular file: ' + file);
const checks = [
 ['js/jobs4/port/props.js', 'export\\s+const\\s+createPortProps\\b'],
 ['js/shared/v2/jobs/port/design.js', 'export[^\\n]*\\bPORT_DESIGN\\b'],
 ['js/gfx/materials/library.js', 'export\\s+function\\s+createMaterialLibrary\\b'],
 ...['function\\s+prepare\\(target\\)', 'function\\s+setInstance\\(target,index,id,', 'async\\s+function\\s+acquire\\(ids\\)', 'function\\s+release\\(lease\\)'].map(regex => ['js/gfx/materials/library.js', regex]),
 ['content/gfx/materials.json', '"materials"\\s*:'], ['tools/ci_brand_grep.mjs', 'export\\s+function\\s+scanBrandText\\b'],
 ['js/jobs4/port/material_port.js', 'export\\s+const\\s+PORT_MATERIAL_PORT_VERSION\\s*=\\s*1\\b'],
 ['js/jobs4/port/material_port.js', 'export\\s+async\\s+function\\s+createPortMaterialPort\\b'],
 ['js/jobs4/port/props.js', 'createPortProps\\s*=\\s*Object\\.freeze\\(\\(\\{[^}]*\\bmaterialPort\\b'],
 ['docs/v2/NX03_PORT_MATERIAL.md', 'NX03_PORT_MATERIAL_V1'],
].map(([file, regex]) => { const pass = new RegExp(regex, 'm').test(fs.readFileSync(file, 'utf8')); assert.ok(pass, file + ' :: ' + regex); return { file, regex, pass }; });
const result = { base, paths, outside, brands, checks, stat: git('diff', '--stat', base), untracked };
fs.mkdirSync('/work/evidence/nx03', { recursive: true });
fs.writeFileSync('/work/evidence/nx03/scope-brand-symbols.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify({ paths: paths.length, outside, brandHits: brands.flatMap(b => b.hits), checks: checks.length, stat: result.stat }));
