import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const THREE = await import('three');
const { leafLightGLSL } = await import('../js/gfx/veg/leaf_light.js');
const { streetMaterials } = await import('../js/gfx/street/materials.js');

// Split only at the call's outer depth: nested constructors, arrays and multiline
// arguments must not change the arity. Also used on all vendored overloads.
function argumentsOf(source, pattern = /\bgetShadow\s*\(/g) {
  source = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const lists = [];
  for (const match of source.matchAll(pattern)) {
    let start = match.index + match[0].length, depth = 1, args = [];
    for (let i = start; i < source.length; i++) {
      if (source[i] === '(') depth++;
      if (source[i] === ')') depth--;
      if (!depth || (source[i] === ',' && depth === 1)) {
        args.push(source.slice(start, i).trim()); start = i + 1;
      }
      if (!depth) { lists.push(args.filter(Boolean)); break; }
      assert.ok(i < source.length - 1, 'unterminated getShadow');
    }
  }
  return lists;
}

// three.module.js embeds the GLSL as escaped string literals.
const vendor = fs.readFileSync(new URL('lib/three.module.js', root), 'utf8')
  .replaceAll('\\n', '\n').replaceAll('\\t', '\t');
const declarations = argumentsOf(vendor, /\bfloat\s+getShadow\s*\(/g);
const arity = declarations[0]?.length;
test('vendored getShadow overloads retain six parameters and shadowIntensity third', () => {
  assert.equal(THREE.REVISION, '186');
  assert.ok(declarations.length > 0, 'no vendored declaration found');
  for (const params of declarations) {
    assert.equal(params.length, 6);
    assert.equal(params[2].split(/\s+/).at(-1), 'shadowIntensity');
  }
});

for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) {
  test(`leafLightGLSL ${profile}: every getShadow call matches the vendor`, () => {
    const calls = argumentsOf(leafLightGLSL(profile));
    assert.equal(calls.length, ['T3', 'T2'].includes(profile) ? 1 : 0);
    for (const args of calls) {
      assert.equal(args.length, arity, `${profile}: ${args.join(', ')}`);
      assert.equal(args[2], 'directionalLightShadows[0].shadowIntensity');
    }
  });
}

test('all js getShadow emitters are covered, including nested argument expressions', () => {
  assert.deepEqual(argumentsOf('getShadow(a, vec2(b, c), d, e, f,\n vec4(g, h, i, j))')[0],
    ['a', 'vec2(b, c)', 'd', 'e', 'f', 'vec4(g, h, i, j)']);
  // Walk js/ directly: no Git directory needed (detached worktrees, containers).
  const files = [];
  const walk = dir => {
    for (const e of fs.readdirSync(new URL(dir, root), { withFileTypes: true })) {
      const rel = dir + e.name;
      if (e.isDirectory()) walk(rel + '/');
      else if (fs.readFileSync(new URL(rel, root), 'utf8').includes('getShadow(')) files.push(rel);
    }
  };
  walk('js/');
  assert.ok(files.includes('js/gfx/veg/leaf_light.js'));
  for (const file of files) {
    const source = fs.readFileSync(new URL(file, root), 'utf8');
    for (const args of argumentsOf(source)) assert.equal(args.length, arity, file);
  }
});

for (const name of ['opaque', 'emit']) {
  test(`street ${name}: compiled emissive chunk uses the RGB of r186 vColor`, () => {
    const standard = THREE.ShaderLib.standard;
    const shader = { vertexShader: standard.vertexShader, fragmentShader: standard.fragmentShader,
      uniforms: THREE.UniformsUtils.clone(standard.uniforms) };
    streetMaterials()[name].onBeforeCompile(shader);
    assert.match(shader.vertexShader, /abs\(aVar-aVariant\)>0\.5/);
    assert.match(shader.fragmentShader, /totalEmissiveRadiance \*= vColor\.rgb;/);
    assert.doesNotMatch(shader.fragmentShader, /\*=\s*vColor\s*;/);
  });
}
