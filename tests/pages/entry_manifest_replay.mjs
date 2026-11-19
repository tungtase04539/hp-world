import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {parse, walk} from '../../tools/gfx/patch_audit.mjs';
import {releaseText} from '../../tools/build_pages.mjs';
import {dispatchRead} from '../fixtures/entry1or/dispatch_input.mjs';

const manifestFile = 'tools/pages_manifest.json';
// Approved sibling rows, in insertion order. Keep the exact reason and anchor;
// ENTRYFIX1 owns authentication, while this release seam also checks packaging.
const additions = [
  // LMSIGN1 Part C: ship only the reader table; preserve the complete manifest oracle.
  ['content/places/info.json', 'LMSIGN1: original bilingual landmark reader; research sources stay off the client', 'assets/npcm/portraits/guide_128.webp'],
  ['content/traffic/hvt_turnaround.json', 'HVT1: original bilingual construction boundary and return sign', 'content/places/info.json'],
  ['content/shuttle/copy.json', 'DACAU2A: bilingual ladder, HUD and result copy registered by shuttle-ladder.', 'content/nq/**/*.json'],
  ['content/shuttle/copy_c.json', 'DACAU2C: bilingual cosmetic bag and market suggestion copy registered by shuttle-bag.', 'content/shuttle/copy.json'],
  ['content/shuttle/copy_b.json', 'DACAU2B: bilingual net, daily and duo copy registered by shuttle-modes.', 'content/shuttle/copy_c.json'],
  ['content/match4v4/*.json', 'LT4V4 shared fixed team phrases and praise; original bilingual content.', 'content/dot3q/*.json'],
];

export function createEntryManifestReplay(source, {readFile = fs.readFileSync} = {}) {
  const ast = parse(source), callbacks = [];
  walk(ast, node => {
    if (node.type === 'CallExpression' && node.callee.name === 'test'
      && node.arguments[1]?.id?.name === 'entryAuthenticationPolicy') {
      callbacks.push(source.slice(node.arguments[1].start, node.arguments[1].end));
    }
  });
  assert.equal(callbacks.length, 1, 'replay the actual named ENTRY1OR authentication oracle');
  const names = new Set(['paths', 'read', 'manifest', 'phrases']);
  const setup = ast.body.filter(node => node.type === 'VariableDeclaration'
    && node.declarations.some(declaration => names.has(declaration.id.name)))
    .map(node => source.slice(node.start, node.end)).join('\n');
  const run = Function('assert', 'fs', 'baseRead', 'parse', 'walk', 'releaseText',
    setup + '\nreturn (' + callbacks[0] + ')();');
  const cache = new Map();
  const baseRead = file => {
    if (!cache.has(file)) cache.set(file, dispatchRead(file));
    return cache.get(file);
  };
  const expected = JSON.parse(baseRead(manifestFile));
  for (const [glob, why, anchor] of additions) {
    assert.equal(expected.include.filter(row => row.glob === anchor).length, 1, anchor);
    const index = expected.include.findIndex(row => row.glob === anchor);
    expected.include.splice(index, 0, {glob, why});
  }
  return candidate => {
    for (const key of new Set([...Object.keys(expected), ...Object.keys(candidate)])) {
      if (key === 'authenticationAllowed' || key === '_authenticationAllowedDoc') continue;
      assert.deepEqual(candidate[key], expected[key], key);
    }
    return run(assert, {
      ...fs,
      readFileSync(file, ...args) {
        return file === manifestFile ? JSON.stringify(candidate) : readFile(file, ...args);
      },
    }, baseRead, parse, walk, releaseText);
  };
}
