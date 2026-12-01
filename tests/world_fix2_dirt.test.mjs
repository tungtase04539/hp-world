import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const source = fs.readFileSync(process.env.WORLD_FIX2_SOURCE || new URL('../js/world.js', import.meta.url), 'utf8');
const name = "dirt.name = 'hd_cleared_dirt'";
const anchor = 'dirtTex = makeTex(256, 256,';
assert.equal(source.split(name).length - 1, 1, 'hd_cleared_dirt anchor moved');
assert.equal(source.split(anchor).length - 1, 2, 'expected cleared plot and unrelated pad painters');
const end = source.indexOf(name), start = source.lastIndexOf(anchor, end);
assert.ok(start >= 0 && end - start < 1600, 'cleared-dirt callback anchor moved');
const close = source.indexOf('\n    });', start);
assert.ok(close > start && close < end, 'cleared-dirt callback closing anchor moved');
const body = source.slice(start + anchor.length, close + 6).trim();
assert.match(body, /^\(g, w, h\) => \{/);

test('FIX2 dirt command stream ignores five parent-RNG prefixes', () => {
  const hashes = [0, 1, 31, 4500, 24513].map(prefix => {
    let seed = 314159;
    const math = Object.create(Math);
    math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < prefix; i++) math.random();
    const commands = [], g = { fillRect(...rect) { commands.push([this.fillStyle, ...rect]); } };
    vm.runInNewContext('(' + body + ')', { Math: math })(g, 256, 256);
    assert.equal(commands.length, 901, 'background plus 900 speckles');
    assert.deepEqual(commands[0], ['#96876e', 0, 0, 256, 256]);
    const hash = createHash('sha256').update(JSON.stringify(commands)).digest('hex');
    console.log(JSON.stringify({ prefix, commands: commands.length, sha256: hash }));
    return hash;
  });
  assert.equal(new Set(hashes).size, 1, 'dirt must not depend on unrelated boot RNG draws');
});

test('FIX2 cleared-dirt callback has no shared Math.random and keeps its sampler', () => {
  assert.doesNotMatch(body, /Math\.random/);
  assert.match(source.slice(start, end), /dirtTex\.wrapS = dirtTex\.wrapT = THREE\.RepeatWrapping; dirtTex\.repeat\.set\(22, 9\)/);
  // A second 700-speckle pad painter is deliberately outside Part A.
  assert.match(source.slice(source.indexOf(anchor, end), source.indexOf(anchor, end) + 650), /i < 700/);
});
