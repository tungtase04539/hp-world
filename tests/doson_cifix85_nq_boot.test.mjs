await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {runInNewContext} = await import('node:vm');
const {readSavedNqLook, nqCostumeKey} = await import('../js/shared/nq_looks.js');
const {nqEnabled} = await import('../js/nq/flag.js');

const guardUrl = new URL('./doson_rg2ffufu_boot.test.mjs', import.meta.url);
const guardSource = readFileSync(guardUrl, 'utf8');
const marker = "test('RG2FFUFU reviewed live world bytes match the boot fixture without a Do Son module edge', () => {";
const start = guardSource.indexOf(marker);
const end = guardSource.indexOf('\n});', start + marker.length);
assert.ok(start >= 0 && end > start, 'the unchanged live boot guard is required');
const guard = new Function('assert', 'readFileSync', 'createHash', 'testUrl',
  guardSource.slice(start + marker.length, end).replaceAll('import.meta.url', 'testUrl'));
const mainUrl = new URL('../js/main.js', import.meta.url);
const pinsUrl = new URL('./fixtures/doson_m1c/live_pins.json', import.meta.url);
const main = readFileSync(mainUrl, 'utf8');
const pins = JSON.parse(readFileSync(pinsUrl, 'utf8'));
const hash = value => createHash('sha256').update(value).digest('hex');

async function reviewedPreload(source, livePins) {
  guard(assert, (url, encoding) => url.href === mainUrl.href ? Buffer.from(source) :
    url.href === pinsUrl.href ? JSON.stringify(livePins) : readFileSync(url, encoding), createHash, guardUrl);
  const begin = source.indexOf('let _preloadWardrobe =');
  const finish = source.indexOf('// ============ Multiplayer', begin);
  assert.ok(begin >= 0 && finish > begin, 'the real boot preload block is required');
  const block = source.slice(begin, finish);
  // Independent expectations from NQOD1 TASK 3: the boot flag and saved on/look
  // select the override; ordinary wardrobe selection remains independent.
  for (const gender of ['male', 'female']) for (const tier of [1, 3]) {
    for (const [search, saved, wardrobe, expected] of [
      ['', {on: true, look: 'hs'}, '{"outfit":7}', null],
      ['?nq2011=0', {on: true, look: 'hsw'}, '{"outfit":7}', null],
      ['?nq2011=1', {on: false, look: 'le'}, '{"outfit":7}', null],
      ['?nq2011=1', {on: true, look: 'none'}, '{"outfit":7}', null],
      ['?nq2011=1', {on: true, look: 'hs'}, '{"outfit":7}', 'nq_hs'],
      ['?nq2011=1', {on: true, look: 'hsw'}, '{"outfit":7}', 'nq_hsw'],
      ['?nq2011=1', {on: true, look: 'cn'}, '{"outfit":7}', 'nq_cn'],
      ['?nq2011=1', {on: true, look: 'le'}, '{', 'nq_le'],
    ]) {
      const calls = [];
      const context = {readSavedNqLook, nqCostumeKey, nqEnabled, appearance: {gender}, TIER: tier,
        location: {search}, localStorage: {getItem: key => key === 'hp3d.rp' ? wardrobe : JSON.stringify(saved)},
        outfitById: id => id === 7 ? {n2: 'cong_so'} : null,
        preloadN1: options => { calls.push(options); return Promise.resolve(true); }};
      assert.equal(await runInNewContext(block + '\n_n1Preload', context), true);
      assert.equal(calls.length, 1, 'one selected preload');
      const call = calls[0];
      assert.equal(call.gender, gender);
      assert.equal(call.lite, tier <= 1);
      assert.equal(call.costume, wardrobe === '{' ? null : 'cong_so');
      assert.equal(call.override, expected, `${gender}/T${tier}/${search}/${saved.on}/${saved.look}`);
    }
  }
}

test('CIFIX85 the real live pin accepts the approved flag-gated NQ boot preload', async () => {
  await reviewedPreload(main, pins);
});

test('CIFIX85 repinning cannot conceal lost NQ preload wiring or a bypassed flag', async () => {
  for (const [before, after] of [
    ['override: _nqOverride', 'override: null'],
    ['nqEnabled(location.search) && s.on', 's.on'],
    ['nqEnabled(location.search) && s.on', 'nqEnabled(location.search)'],
  ]) {
    assert.ok(main.includes(before), 'mutation must target the real preload');
    const changed = main.replace(before, after);
    await assert.rejects(reviewedPreload(changed, {...pins, 'js/main.js': hash(changed)}),
      error => error.code === 'ERR_ASSERTION' && error.operator === 'strictEqual' &&
        /male\/T1\//.test(error.message), before + ' -> ' + after);
  }
});
