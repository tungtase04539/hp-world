await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const { execFileSync } = await import('node:child_process');
const { pathToFileURL } = await import('node:url');
const { parse, walk } = await import('../tools/gfx/patch_audit.mjs');
const { birthYearBand } = await import('../js/shared/age_rule.js');
const { entryName } = await import('../js/shared/entry-name.js');
const { entryError } = await import('../js/ui3/outgame.js');
const { El, makeStorage } = await import('./net/dom_stub.mjs');

// Optional, bounded source control: run these same assertions against the dispatch commit.
const read = file => process.env.YEAR1_SOURCE_REF
  ? execFileSync('git', ['show', process.env.YEAR1_SOURCE_REF + ':' + file], { encoding: 'utf8', timeout: 10000 })
  : fs.readFileSync(file, 'utf8');
async function sourceModule(file) {
  const url = pathToFileURL(process.cwd() + '/' + file);
  const source = read(file).replace(/from '(\.[^']+)'/g, (_, rel) => `from '${new URL(rel, url).href}'`);
  return import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
}
const { COPY } = await sourceModule('js/demo_content_online.js');
const { createEntryMachine, birthYearInputError } = await sourceModule('js/entry_v2_machine.js');
const legacy = read('js/entry.js'), card = read('js/entry_v2.js');
function expression(source, object, property) {
  const found = [];
  walk(parse(source), node => {
    if (node.type === 'AssignmentExpression' && node.left.object?.name === object && node.left.property?.name === property) found.push(node.right);
  });
  assert.equal(found.length, 1, object + '.' + property);
  return source.slice(found[0].start, found[0].end);
}
const expected = {
  vi: { label: 'Năm sinh', example: 'Ví dụ: 2005', aria: 'Năm sinh, bốn chữ số', hint: 'Bạn hãy nhập NĂM SINH (ví dụ 2005), không phải tuổi.' },
  en: { label: 'Birth year', example: 'e.g. 2005', aria: 'Birth year, four digits', hint: 'Please enter the YEAR you were born (e.g. 2005), not your age.' },
};
function yearMessage(s, lang) {
  return Function('s', 'say', 'yearCopy', 'return ' + expression(card, 'yearError', 'textContent'))(
    s, (vi, en) => lang === 'en' ? en : vi, COPY[lang]);
}
function node(tag, cls, text) { const n = new El(tag); n.className = cls || ''; if (text != null) n.textContent = text; return n; }
for (const lang of ['vi', 'en']) {
  test(`YEAR1 ${lang}: both fields have an explicit example, four-digit attributes and accessible name`, () => {
    const say = (vi, en) => lang === 'en' ? en : vi, copy = COPY[lang], want = expected[lang];
    const start = legacy.indexOf('d.innerHTML = `', legacy.indexOf('export async function enterIdentity'));
    const end = legacy.indexOf('`;', start);
    const html = Function('say', 'both', 'lang', 'yearCopy', 'entryPortrait', 'return ' + legacy.slice(start + 14, end + 1))(say, say, lang, copy, () => '');
    const input = html.match(/<input[^>]*name="year"[^>]*>/)?.[0];
    assert.ok(input);
    for (const attr of ['type="text"', 'inputmode="numeric"', 'maxlength="4"', 'autocomplete="bday-year"', 'placeholder="2005"', 'pattern="[0-9]{4}"', `aria-label="${want.aria}"`]) assert.ok(input.includes(attr), attr);
    assert.ok(html.includes(`>${want.label}<input`));
    assert.ok(html.includes(`>${want.example}</p>`));
    const group = html.slice(html.lastIndexOf('<div class="out-field-group">', html.indexOf(input)), html.indexOf('</div><label class="pc-switch">'));
    assert.doesNotMatch(group, /16 tuổi|ages 16\+/i);
    assert.ok(html.indexOf('out-year-consent') > html.indexOf('out-entry-actions'));
    assert.ok(html.includes(copy.entryAgeConsent));
    assert.ok(html.includes(say('Chỉ dùng để kiểm tra tuổi, không hiện cho người chơi khác.', 'Used only to check eligibility, never shown to other players.')));

    const yearBlock = card.slice(card.indexOf("  const yearGroup ="), card.indexOf('  // The visible captcha'));
    const fields = Function('el', 'copy', 'yearCopy', 'minBirthYear', 'maxBirthYear', yearBlock + ';return {year,yearLabel,yearGroup,yearError};')(
      node, { yearLabel: want.label, yearHint: '' }, copy, () => 1915, () => 2009);
    assert.equal(fields.year.name, 'year'); assert.equal(fields.year.id, 'entryV2Year');
    assert.equal(fields.year.type, 'text'); assert.equal(fields.year.inputMode, 'numeric'); assert.equal(fields.year.maxLength, 4);
    assert.equal(fields.year.autocomplete, 'bday-year'); assert.equal(fields.year.placeholder, '2005');
    assert.equal(fields.year.getAttribute('aria-label'), want.aria);
    assert.equal(fields.yearLabel.textContent, want.label); assert.ok(fields.yearGroup.textContent.includes(want.example));
    assert.equal(fields.yearError.getAttribute('aria-live'), 'polite');
    assert.match(fields.year.getAttribute('aria-describedby'), /entryV2YearExample/);
    assert.equal(copy.yearInvalid, want.hint);
    if (lang === 'vi') for (const key of ['year', 'yearExample', 'yearAria', 'yearInvalid', 'entryAge', 'entryAgeConsent']) assert.doesNotMatch(copy[key], /game/iu);
  });

  test(`YEAR1 ${lang}: real legacy submit blocks ages, focuses the field and retains the form`, async () => {
    const values = { nickname: 'Minh Cảng', year: '', gender: '1', terms: 'on' }, sent = [];
    const yearInput = node('input'), nameInput = node('input'), yearError = node('p'), alert = node('p'), submit = node('button');
    let focused = 0, sdkCalls = 0, finished = 0;
    yearInput.focus = () => focused++; submit.querySelector = () => node('span'); submit.removeAttribute = key => { delete submit[key]; };
    const ctx = { options: { policyVersion: 'year1-fixture-policy' }, client: { auth: { getSession: async () => { sdkCalls++; return { data: { session: { access_token: 'year1-fixture-only' } } }; } } },
      session: { exchangeIdentity: async (_, body) => { sent.push(body); return { ok: true, account: { id: 'year1-fixture', gender: 1 } }; } } };
    const deps = { FormData: class { get(key) { return values[key]; } }, form: { elements: { terms: node('input') } },
      validateName: () => entryName(values.nickname).ok, ageBandFromYear: birthYearBand, birthYearInputError, yearCopy: COPY[lang],
      yearInput, nameInput, yearError, alert, submit, showError: (n, message) => { n.textContent = message; }, entryError, lang,
      focusText: n => n.focus?.(), ctx, callback: {}, markNewPlayData() {}, navigator: {}, rememberEntry() {},
      resolve: () => finished++, d: { close() {} }, say: (vi, en) => lang === 'en' ? en : vi };
    const handler = Function(...Object.keys(deps), 'let submitting=false,captchaBox=null;return ' + expression(legacy, 'form', 'onsubmit'))(...Object.values(deps));
    for (const value of ['5', '16', '17', '25', '99', '999', '1899', '0017', '2e03', '']) {
      values.year = value;
      await handler({ preventDefault() {} });
      assert.equal(yearError.textContent, expected[lang].hint, value);
      assert.equal(yearInput.getAttribute('aria-invalid'), 'true');
      assert.equal(sent.length, 0); assert.equal(sdkCalls, 0); assert.equal(finished, 0);
      assert.equal(values.nickname, 'Minh Cảng'); assert.equal(values.gender, '1'); assert.equal(values.terms, 'on');
    }
    assert.equal(focused, 10);
    values.year = '2015'; await handler({ preventDefault() {} });
    assert.equal(yearError.textContent, entryError('age_blocked', lang)); assert.equal(sent.length, 0);
    values.year = '2005'; await handler({ preventDefault() {} });
    assert.equal(yearError.textContent, ''); assert.equal(finished, 1);
    assert.deepEqual(sent, [{ nickname: 'Minh Cảng', birthYear: 2005, gender: 1, acceptTerms: true, policyVersion: 'year1-fixture-policy' }]);
  });

  for (const kind of ['online', 'solo', 'legacy', 'down']) test(`YEAR1 ${lang}/${kind}: real V2 machine rejects ages before identity or progression`, async () => {
    const sent = [], storage = makeStorage(); let sdkCalls = 0, entered = 0;
    const ctx = { options: { policyVersion: 'year1-fixture-policy' }, session: { exchangeIdentity: async (_, body) => { sent.push(body); return { ok: true, account: { id: 'year1-fixture' } }; } },
      client: { auth: { getSession: async () => { sdkCalls++; return { data: { session: { access_token: 'year1-fixture-only' } } }; } } } };
    const machine = createEntryMachine({ lang, storage, now: () => new Date('2026-11-20T00:00:00Z'), loadContext: async () => ({ kind, ctx }),
      dispatchEntered: () => entered++, timers: { setTimeout: () => 1, clearTimeout() {} } });
    await machine.open(); machine.setGender('female'); machine.setName('Minh Cảng');
    try {
      for (const value of ['5', '16', '17', '25', '99', '999', '1899', '0017', '2e03', '']) {
        await machine.submit({ nickname: 'Minh Cảng', birthYear: value, trusted: true });
        assert.equal(machine.snapshot.error, 'birth_year_required', value); assert.equal(machine.snapshot.field, 'year');
        assert.equal(yearMessage(machine.snapshot, lang), expected[lang].hint);
        assert.equal(sent.length, 0); assert.equal(sdkCalls, 0); assert.equal(entered, 0);
        assert.equal(machine.snapshot.name, 'Minh Cảng'); assert.equal(machine.snapshot.gender, 'female');
        machine.clearYearError(); assert.equal(machine.snapshot.error, '');
      }
      await machine.submit({ nickname: 'Minh Cảng', birthYear: '2015', trusted: true });
      assert.equal(machine.snapshot.error, 'age_blocked'); assert.notEqual(yearMessage(machine.snapshot, lang), expected[lang].hint);
      assert.equal(sent.length, 0); assert.equal(entered, 0);
      await machine.submit({ nickname: 'Minh Cảng', birthYear: '2005', trusted: true });
      assert.equal(machine.snapshot.error, ''); assert.equal(entered, 1);
      if (kind === 'online') assert.deepEqual(sent, [{ nickname: 'Minh Cảng', birthYear: 2005, gender: 1, acceptTerms: true, policyVersion: 'year1-fixture-policy' }]);
      else assert.equal(sent.length, 0);
      assert.equal('birthYear' in machine.snapshot, false);
      assert.doesNotMatch(storage.getItem('hp3d.entryDraft.v1'), /2005|2015|birthYear|"year"/);
    } finally { machine.dispose(); }
  });
}

test('YEAR1 mobile guidance stays visible and 16+ is below the button block', () => {
  const css = read('css/ui3/entry_v2.css');
  assert.match(css, /\/\* YEAR1 \*\/[^]*\.entry-year-group \.entry-year-example\{display:block\}/);
  assert.match(css, /\/\* YEAR1 \*\/[^]*\.entry-age-prefix\{display:inline\}/);
  assert.match(card, /form\.append\(genders, nameGroup, captchaSlot, controls, consent, soloAge\)/);
  assert.match(card, /soloAge\.hidden = !consent\.hidden/);
  assert.doesNotMatch(card, /yearHint: say\('Từ 16 tuổi/);
  assert.match(card, /s\.error === 'birth_year_required' && lastFocus !== s\.error && !form\.hidden\) year\.focus\(\)/);
  assert.match(card, /birthYear: year\.value/);
});

test('YEAR1 V2 repeated trusted submissions refocus the same year error without stealing focus during progress', () => {
  const begin = card.indexOf("    if (s.error === 'birth_year_required'");
  assert.ok(begin > 0);
  const end = card.indexOf("    if (lastState !== s.state", begin);
  for (const action of ['form', 'solo']) {
    const callback = expression(card, action, action === 'form' ? 'onsubmit' : 'onclick');
    const run = Function('assert', `
      let lastFocus='',playActivation=true,focused='',calls=0;
      const name={value:'Minh Cảng'},year={value:'17',focus(){focused='year';}},alert={},form={hidden:false};
      const focusText=()=>{},primeAudio=()=>{};
      const s={error:'birth_year_required',field:'year'};
      function paint(){${card.slice(begin, end)}}
      const machine={submit(){calls++;paint();},solo(){calls++;paint();}};
      const handler=${callback};
      for(let attempt=0;attempt<2;attempt++){
        focused='play';playActivation=true;handler({isTrusted:true,preventDefault(){}});
        assert.equal(focused,'year');
        focused='name';paint();assert.equal(focused,'name','progress must not steal focus');
      }
      assert.equal(calls,2);
    `);
    run(assert);
  }
});
