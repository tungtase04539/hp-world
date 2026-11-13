import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseAssetsSha, parseGlbPartBytes } from '../../tools/asset_urls.mjs';

const pin = '0123456789abcdef0123456789abcdef01234567';
const decoy = 'abcdef0123456789abcdef0123456789abcdef01';
const assets = `export const ASSETS_SHA = '${pin}';`;
const parts = 'export const GLB_PART_BYTES = 2 * 3 * 4;';

test('NX300: a comment pin cannot shadow the live ASSETS_SHA declaration', () => {
  assert.equal(parseAssetsSha(`// ASSETS_SHA = '${decoy}';\n${assets}`), pin);
});

test('NX300: comment-only GLB_PART_BYTES is absent metadata', () => {
  assert.equal(parseGlbPartBytes('/* export const GLB_PART_BYTES = 2 * 3 * 4; */'), null);
});

for (const [name, wrap] of [
  ['line comment', source => `// ${source}\r\n`],
  ['block comment', source => `/* ${source} */`],
  ['double-quoted string', source => `const example = "${source}";`],
  ['single-quoted string', source => `const example = '${source.replaceAll("'", "\\'")}';`],
  ['template', source => 'const example = `' + source + '`;'],
  ['nested template', source => 'const example = `outer ${`inner ' + source + '`}`;'],
  ['template expression string', source => 'const example = `outer ${"' + source + '"}`;'],
  ['regex', source => `const example = /${source}/;`],
  ['regex class', source => `const example = /[${source}]/;`],
  ['regex after control condition', source => `if (ready) /${source}/.test(text);`],
  ['regex after block', source => `if (ready) {} /${source}/.test(text);`],
  ['regex after return', source => `function example() { return /${source}/; }`],
  ['regex after label block', source => `label: {} /${source}/.test(text);`],
  ['regex after break', source => `while (ready) break\r\n/${source}/.test(text);`],
  ['regex after continue label', source => `label: while (ready) continue label\r\n/${source}/.test(text);`],
  ['regex after for-await', source => `for await (const item of items) /${source}/.test(text);`],
  ['regex after arrow', source => `const example = () => /${source}/;`],
  ['regex after function declaration', source => `function example() {} /${source}/.test(text);`],
  ['regex after class declaration', source => `class Example {} /${source}/.test(text);`],
]) {
  test(`NX300: ${name} declarations are opaque and cannot hide later metadata`, () => {
    const shaSource = wrap(`export const ASSETS_SHA = '${decoy}';`);
    const partSource = wrap('export const GLB_PART_BYTES = 1000;');
    assert.equal(parseAssetsSha(shaSource), null);
    assert.equal(parseGlbPartBytes(partSource), null);
    assert.equal(parseAssetsSha(`${shaSource}\r\n${assets}`), pin);
    assert.equal(parseGlbPartBytes(`${partSource}\r\n${parts}`), 24);
    assert.equal(parseAssetsSha(`${assets}\r\n${shaSource}`), pin);
    assert.equal(parseGlbPartBytes(`${parts}\r\n${partSource}`), 24);
  });
}

test('NX300: escaped delimiters, comment markers and regex slashes stay inside literals', () => {
  const examples = [
    String.raw`const text = "escaped \" quote; ASSETS_SHA = '${decoy}'; // /*";`,
    String.raw`const text = 'escaped \' quote; export const GLB_PART_BYTES = 1000;';`,
    'const text = `escaped \\` quote; ' + assets + '`;',
    String.raw`const pattern = /a\/[x/]*export const GLB_PART_BYTES = 1000;/g;`,
    'const text = `outer ${ { value: `inner ${"}"}` }.value } tail`;',
  ];
  for (const example of examples) {
    assert.equal(parseAssetsSha(`${example}\n${assets}`), pin, example);
    assert.equal(parseGlbPartBytes(`${example}\n${parts}`), 24, example);
  }
});

test('NX300: ASSETS_SHA preserves unambiguous historical lowercase pins and optional export', () => {
  for (let length = 7; length <= 40; length++) {
    const value = 'a0123456789abcdef'.repeat(3).slice(0, length);
    for (const prefix of ['const', 'export const']) {
      assert.equal(parseAssetsSha(`${prefix} ASSETS_SHA = '${value}';`), value);
    }
  }
  assert.equal(parseAssetsSha(`/* heading */\r\nconst /* note */ ASSETS_SHA = '${pin}';\r\n`), pin);
  assert.equal(parseAssetsSha(`const ASSETS_SHA = '${pin}'`), pin);
  assert.equal(parseAssetsSha(`const ASSETS_SHA = '${pin}'\r\nconst next = 1;`), pin);
  assert.equal(parseAssetsSha(`const ASSETS_SHA = '${pin}'\r\nconsume();`), pin);
  assert.equal(parseAssetsSha(`consume()\r\nconst ASSETS_SHA = '${pin}';`), pin);
});

test('NX300: ASSETS_SHA rejects invalid pins, escaped literals and new legacy spellings', () => {
  for (const value of ['', '123456', 'a'.repeat(41), 'ABCDEF0', '012345g', '１２３４５６７',
    String.raw`\x61bcdef0`, String.raw`abc\u0064ef0`, 'abcdef0\\\n']) {
    assert.equal(parseAssetsSha(`const ASSETS_SHA = '${value}';`), null, value);
  }
  for (const source of [
    `const ASSETS_SHA='${pin}';`,
    `const ASSETS_SHA = "${pin}";`,
    'const ASSETS_SHA = `' + pin + '`;',
    `const ASSETS_SHA /* note */ = '${pin}';`,
    `const ASSETS_SHA = /* note */ '${pin}';`,
    `const ASSETS_SHA =\r\n'${pin}';`,
  ]) assert.equal(parseAssetsSha(source), null, source);
});

test('NX300: assignments, properties and nested declarations are not immutable module metadata', () => {
  for (const [name, literal, parse, declaration] of [
    ['ASSETS_SHA', `'${pin}'`, parseAssetsSha, assets],
    ['GLB_PART_BYTES', '1000', parseGlbPartBytes, parts],
  ]) {
    for (const source of [
      `${name} = ${literal};`, `let ${name} = ${literal};`, `var ${name} = ${literal};`,
      `object.${name} = ${literal};`, `const PREFIX_${name} = ${literal};`,
      `const ${name}_SUFFIX = ${literal};`, `const object = { ${name}: ${literal} };`,
      `const other = 1, ${name} = ${literal};`, `export const other = 1, ${name} = ${literal};`,
      `const object = { ${name} = ${literal} };`,
      `function example() { const ${name} = ${literal}; }`,
      `function example() { ${declaration} }`, `{ ${declaration} }`,
      `for (const ${name} = ${literal};;) {}`, `if (ready) ${declaration}`,
      `example(${declaration})`, `label: ${declaration}`, `export default ${declaration}`,
      `export default\r\n${declaration}`, `const other = {} ${declaration}`,
    ]) assert.equal(parse(source), null, source);
  }
});

test('NX300: multiple live declarations are ambiguous, including invalid alternatives', () => {
  for (const [name, literal, parse, declaration] of [
    ['ASSETS_SHA', `'${pin}'`, parseAssetsSha, assets],
    ['GLB_PART_BYTES', '1000', parseGlbPartBytes, parts],
  ]) {
    for (const extra of [
      declaration, `const ${name} = ${literal};`, `let ${name} = ${literal};`,
      `var ${name} = ${literal};`, `const ${name} = dynamic();`,
      `const ${name} = 0;`, `const other = 1, ${name} = ${literal};`,
      `const { ${name} } = object;`, `const [${name}] = array;`,
      `const { other: ${name} } = object;`, `const { nested: [${name}] } = object;`,
      `const { ...${name} } = object;`, `const [...${name}] = array;`,
      `function ${name}() {}`, `class ${name} {}`,
    ]) {
      assert.equal(parse(`${declaration}\n${extra}`), null, extra);
      assert.equal(parse(`${extra}\n${declaration}`), null, extra);
    }
  }
});

test('NX300: destructuring keys and default references do not add metadata bindings', () => {
  for (const [name, parse, declaration, expected] of [
    ['ASSETS_SHA', parseAssetsSha, assets, pin],
    ['GLB_PART_BYTES', parseGlbPartBytes, parts, 24],
  ]) {
    for (const suffix of [
      `const { ${name}: alias } = object;`, `const { other = ${name} } = object;`,
      `const [other = ${name}] = array;`, `const { [${name}]: alias } = object;`,
    ]) assert.equal(parse(`${declaration}\n${suffix}`), expected, suffix);
  }
});

test('NX300: writes cannot turn a live const pin or part size into ambiguous metadata', () => {
  for (const [name, parse, declaration] of [
    ['ASSETS_SHA', parseAssetsSha, assets], ['GLB_PART_BYTES', parseGlbPartBytes, parts],
  ]) {
    for (const operation of [`${name} = changed`, `${name} += changed`, `${name}++`, `--${name}`]) {
      assert.equal(parse(`${declaration}\n${operation};`), null, operation);
      assert.equal(parse(`${operation};\n${declaration}`), null, operation);
    }
  }
});

test('NX300: ASSETS_SHA initializer must end after one static literal', () => {
  for (const tail of [' + suffix', ' + ""', ' * 2', ' || fallback', ' ? yes : no',
    '()', '.slice(0)', '[0]', '``', ', other = 1', ' unexpected']) {
    assert.equal(parseAssetsSha(`const ASSETS_SHA = '${pin}'${tail};`), null, tail);
  }
  assert.equal(parseAssetsSha(`const ASSETS_SHA = ('${pin}');`), null);
  assert.equal(parseAssetsSha(`const ASSETS_SHA = '${pin}'\r\n+ suffix;`), null);
  assert.equal(parseAssetsSha(`const ASSETS_SHA = '${pin}'\r\n.trim();`), null);
});

test('NX300: GLB_PART_BYTES accepts positive decimal integer products with token comments', () => {
  for (const [expression, value] of [
    ['1000', 1000], ['2*3*4', 24], ['24 * 1024 * 1024', 25165824],
    ['1', 1], ['9007199254740991', Number.MAX_SAFE_INTEGER],
    ['3 * 3002399751580330', 9007199254740990],
    ['2 /* factor */ *\r\n3 // factor\r\n * 4', 24],
  ]) assert.equal(parseGlbPartBytes(`export const GLB_PART_BYTES = ${expression};`), value, expression);
  assert.equal(parseGlbPartBytes('export /* heading */ const\r\nGLB_PART_BYTES /* size */ = /* value */ 2 * 3 * 4 /* end */ ;'), 24);
  assert.equal(parseGlbPartBytes('const GLB_PART_BYTES = 1000;'), null);
  assert.equal(parseGlbPartBytes('export const GLB_PART_BYTES = 1000'), null);
  assert.equal(parseGlbPartBytes('export const other = 1, GLB_PART_BYTES = 1000;'), null);
});

test('NX300: GLB_PART_BYTES rejects nonstatic, malformed and unsafe numeric expressions', () => {
  for (const expression of [
    '0', '0 * 2', '-1', '+1', '1.5', '1.', '.5', '1e3', '0x1000', '0b10', '0o10',
    '01', '1_000', '1000n', 'NaN', 'Infinity', '9007199254740992',
    '9007199254740991 * 2', '9'.repeat(400), '2 * 0', '2 * -3', '2 * 1.5',
    'X * 2', '1000 + 1', '1000 / 2', '2 ** 3', '(1000)', 'Number(1000)',
    '2 * getSize()', '2 | 4', '2 << 3', '2 && 4', '2, other = 4', '2 3',
    '2 *', '* 2', '2 /* gap */ 3', '2 .toString()', '2; const GLB_PART_BYTES = 3',
  ]) assert.equal(parseGlbPartBytes(`export const GLB_PART_BYTES = ${expression};`), null, expression);
});

test('NX300: unterminated lexical constructs and malformed metadata fail closed', () => {
  for (const prefix of ['/* ', 'const example = "', "const example = '",
    'const example = `', 'const example = /', 'const example = `outer ${`inner ']) {
    assert.equal(parseAssetsSha(prefix + assets), null, prefix);
    assert.equal(parseGlbPartBytes(prefix + parts), null, prefix);
  }
  for (const source of [
    `const ASSETS_SHA = '${pin};`, `const ASSETS_SHA = '${pin}\n';`,
    `const ASSETS_SHA = '${pin}'; /* unfinished`,
  ]) assert.equal(parseAssetsSha(source), null, source);
  assert.equal(parseGlbPartBytes(`${parts} /* unfinished`), null);
});

test('NX300: division and unrelated literals do not conceal real declarations', () => {
  for (const prefix of [
    'const ratio = 12 / 3 / 2;', 'const ratio = ({ value: 12 }).value / 3;',
    'const ratio = function () {} / 3;', 'const ratio = (() => 12)() / 3;',
    'const ratio = async function () {} / 3;', 'const ratio = class {} / 3;',
    'const ratio = class extends Object {} / 3;',
    'const pattern = /[\\/]/g; const ratio = 12 / 3;',
    'function example() { return /x/; }',
  ]) {
    assert.equal(parseAssetsSha(`${prefix}\n${assets}`), pin, prefix);
    assert.equal(parseGlbPartBytes(`${prefix}\n${parts}`), 24, prefix);
  }
});

test('NX300: actual client pin and part size parse without importing client modules', () => {
  const source = readFileSync(new URL('../../js/assets.js', import.meta.url), 'utf8');
  const declared = source.match(/^export const ASSETS_SHA = '([a-f0-9]{40})';$/m)?.[1];
  assert.ok(declared, 'client declares a literal asset pin');
  assert.equal(parseAssetsSha(source), declared);
  assert.equal(parseGlbPartBytes(readFileSync(new URL('../../js/glbparts.js', import.meta.url), 'utf8')),
    24 * 1024 * 1024);
});
