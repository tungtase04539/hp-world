await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { birthYearBand, minBirthYear, maxBirthYear } = await import('../js/shared/age_rule.js');
const { ageFromYear } = await import('../server/src/api/operations.js');
const { ageBandFromYear } = await import('../js/demo.js');
test('R16 UTC age matches the real server for 1880–2035 across VN and UTC New Year', () => {
  for (const instant of ['2026-12-31T16:59:59Z','2026-12-31T17:00:00Z','2027-01-01T06:59:59Z','2027-01-01T07:00:00Z']) {
    const now = new Date(instant);
    assert.equal(minBirthYear(now), now.getUTCFullYear()-111); assert.equal(maxBirthYear(now), now.getUTCFullYear()-17);
    for (let year=1880;year<=2035;year++) {
      let expected; try { expected=ageFromYear(year,now); } catch { expected=null; }
      assert.equal(birthYearBand(year,now),expected,`${instant}: ${year}`);
      assert.equal(ageBandFromYear(year,now),expected);
    }
  }
  for (const value of ['', '2000.1', null, undefined, '0000']) assert.equal(birthYearBand(value),null);
});
