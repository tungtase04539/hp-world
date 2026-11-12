import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAssetsSha } from '../../tools/asset_urls.mjs';

const pin = '0123456789abcdef'.repeat(4);
const legacyPin = 'abcdef0123456789abcdef0123456789abcdef01';
const declaration = `export const ASSETS_SHA = '${pin}';`;

test('CIFIX59: static SHA-256 Git pins retain all 64 hex characters', () => {
  for (const source of [
    declaration,
    `const ASSETS_SHA = '${pin}';`,
    `/* heading */\r\n${declaration}\r\n`,
    `export const ASSETS_SHA = '${pin}'`,
    `export const ASSETS_SHA = '${pin}'\r\nconst next = 1;`,
  ]) assert.equal(parseAssetsSha(source), pin, source);
});

test('CIFIX59: SHA-256 pins keep NX300 literal and comment opacity', () => {
  for (const wrap of [
    source => `// ${source}\r\n`,
    source => `/* ${source} */`,
    source => `const example = "${source}";`,
    source => 'const example = `' + source + '`;',
    source => `const example = /${source}/;`,
  ]) {
    const example = wrap(declaration);
    const legacyDeclaration = `export const ASSETS_SHA = '${legacyPin}';`;
    assert.equal(parseAssetsSha(example), null, example);
    assert.equal(parseAssetsSha(`${example}\r\n${legacyDeclaration}`), legacyPin, example);
    assert.equal(parseAssetsSha(`${wrap(legacyDeclaration)}\r\n${declaration}`), pin, example);
    assert.equal(parseAssetsSha(`${declaration}\r\n${example}`), pin, example);
  }
});

test('CIFIX59: accepting SHA-256 does not accept other overlong or malformed pins', () => {
  for (let length = 41; length < 64; length++) {
    const value = pin.slice(0, length);
    assert.equal(parseAssetsSha(`export const ASSETS_SHA = '${value}';`), null, value);
  }
  for (const value of [pin + '0', pin.toUpperCase(), pin.slice(0, -1) + 'g',
    String.raw`\x30` + pin.slice(1), String.raw`\u0030` + pin.slice(1)]) {
    assert.equal(parseAssetsSha(`export const ASSETS_SHA = '${value}';`), null, value);
  }
});

test('CIFIX59: SHA-256 metadata still requires one live static const declaration', () => {
  for (const source of [
    `ASSETS_SHA = '${pin}';`,
    `let ASSETS_SHA = '${pin}';`,
    `const ASSETS_SHA='${pin}';`,
    `const ASSETS_SHA = "${pin}";`,
    `function example() { const ASSETS_SHA = '${pin}'; }`,
    `export const ASSETS_SHA = '${pin}' + suffix;`,
    `export const ASSETS_SHA = '${pin}'.slice(0);`,
    `${declaration}\n${declaration}`,
    `${declaration}\nconst ASSETS_SHA = '${legacyPin}';`,
    `${declaration}\nconst ASSETS_SHA = dynamic();`,
    `${declaration}\nASSETS_SHA = changed;`,
  ]) assert.equal(parseAssetsSha(source), null, source);
});
