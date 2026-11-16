import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parse, walk } from '../tools/gfx/patch_audit.mjs';

const paths = ['css/ui3/entry_v2.css', 'js/brand.js', 'js/entry.js', 'js/entry_v2.js', 'js/entry_v2_machine.js'];
for (const file of paths) {
  const base = execFileSync('git', ['show', 'bd85b535998e413a082c9355950ed7ecb3432d6c:' + file], { encoding: 'utf8', timeout: 30000 });
  if (fs.readFileSync(file, 'utf8') !== base) throw new Error('Historical first stage requires untouched dispatch bytes: ' + file);
}
const neutral = s => s.replace(/google/g, 'idp').replace(/Google/g, 'Idp');
const counts = {};
for (const file of paths) {
  const source = fs.readFileSync(file, 'utf8');
  const edits = new Map();
  if (file.endsWith('.js')) {
    walk(parse(source), (node, parent) => {
      if (node.type === 'Identifier' && /google/i.test(node.name)) {
        // Keep the existing external module's export at the import boundary.
        if (file === 'js/entry.js' && parent?.type === 'MemberExpression' && parent.property === node && node.name === 'googleLink') return;
        edits.set(node.start, [node.end, neutral(node.name)]);
      }
      if (node.type === 'Literal' && typeof node.value === 'string' && /google/i.test(node.value)) {
        if (parent?.type === 'Property' && parent.key?.name === 'provider') return;
        if (/^(?:google(?:-redirect|-callback)?|brandGoogle(?:Label)?|entry-google|#brandPlay,#brandGoogle,\[data-enter\])$/.test(node.value)) {
          edits.set(node.start, [node.end, neutral(source.slice(node.start, node.end))]);
        }
      }
    });
  }
  let result = source;
  for (const [start, [end, replacement]] of [...edits].sort((a, b) => b[0] - a[0])) result = result.slice(0, start) + replacement + result.slice(end);
  if (file.endsWith('.css')) result = neutral(result);
  fs.writeFileSync(file, result);
  counts[file] = { beforeSource: (source.match(/google/gi) || []).length, afterRenameSource: (result.match(/google/gi) || []).length };
}
fs.writeFileSync('E/occurrences-before.json', JSON.stringify(counts, null, 2) + '\n');
