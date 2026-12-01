import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { catalog } from '../../js/audio_catalog.js';
import { lexJavaScript } from '../../tools/ci_brand_grep.mjs';

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const fixture = JSON.parse(read('tests/fixtures/nx218/event_coverage.json'));
const excluded = new Set(['audio_catalog.js', 'mapdata.js', 'buildings_real.js', 'herokit_data.js']);

function jsSources(dir = 'js') {
  const result = new Map();
  for (const entry of readdirSync(new URL(dir + '/', root), { withFileTypes: true })) {
    const file = dir + '/' + entry.name;
    if (entry.isDirectory()) for (const row of jsSources(file)) result.set(...row);
    else if (entry.name.endsWith('.js') && !excluded.has(entry.name)) result.set(file, read(file));
  }
  return result;
}

// The shared lexer keeps comments, regexes and interpolated templates out of the
// literal census. Consumer exceptions apply to a matching line in that file.
function literals(source) {
  return lexJavaScript(source).spans.filter(span => span.literal).map(span => ({
    value: source.slice(span.start + 1, span.end - 1),
    line: source.slice(0, span.start).split('\n').length,
  }));
}

function strings(value, result = new Set()) {
  if (typeof value === 'string') result.add(value);
  else if (value && typeof value === 'object') for (const child of Object.values(value)) strings(child, result);
  return result;
}

function census(entries, sources, rules, content = new Set()) {
  const key = row => row.kind === 'sfx' ? row.event : row.id;
  const known = new Set(entries.map(key)), errors = [], stale = [];
  const consumers = [], dynamic = new Map(), allowed = new Map();
  for (const type of ['consumers', 'dynamic', 'allowlist']) {
    if (!Array.isArray(rules[type])) errors.push(`missing ${type} rows`);
    for (const row of rules[type] || []) {
      if (!known.has(row.event)) errors.push(`${type}: unknown event ${row.event}`);
      if (type === 'allowlist') {
        if (!row.reason?.trim() || !['future', 'content'].includes(row.owner)) errors.push(`invalid allowlist: ${row.event}`);
        if (allowed.has(row.event)) errors.push(`duplicate allowlist: ${row.event}`);
        allowed.set(row.event, row);
        continue;
      }
      let regex;
      try { regex = new RegExp(row.regex); } catch { errors.push(`${type}: invalid regex ${row.event}`); continue; }
      const source = sources.get(row.file);
      if (!row.regex || !source?.split('\n').some(line => regex.test(line))) {
        errors.push(`${type}: stale regex ${row.event} ${row.file}`);
        continue;
      }
      if (type === 'consumers') consumers.push({ ...row, regex });
      else dynamic.set(row.event, `${row.file} (dynamic)`);
    }
  }
  const produced = new Map();
  for (const [file, source] of sources) {
    const lines = source.split('\n');
    for (const literal of literals(source)) {
      if (!known.has(literal.value)) continue;
      if (consumers.some(row => row.file === file && row.event === literal.value && row.regex.test(lines[literal.line - 1]))) continue;
      if (!produced.has(literal.value)) produced.set(literal.value, `${file}:${literal.line}`);
    }
  }
  const rows = entries.map(entry => {
    const event = key(entry);
    const via = produced.get(event) || (entry.kind === 'sfx' ? dynamic.get(event) : null)
      || (entry.kind === 'ambience' && content.has(event) ? 'content/audio' : null);
    if (via && allowed.has(event) && !stale.includes(event)) stale.push(event);
    const status = via ? 'PRODUCED' : allowed.has(event) ? 'ALLOWLIST' : 'ORPHAN';
    if (status === 'ORPHAN') errors.push(`unexplained orphan: ${event} (${entry.id})`);
    return { id: entry.id, kind: entry.kind, event, status, via: via || allowed.get(event)?.reason || null };
  });
  return { rows, errors, stale };
}

test('NX218: every enabled SFX and ambience entry has a producer or an owned explanation', t => {
  const enabled = catalog.enabledKinds || catalog.approvedKinds;
  const entries = catalog.entries.filter(row => catalog.production === true
    && ['sfx', 'ambience'].includes(row.kind) && catalog.approvedKinds.includes(row.kind) && enabled.includes(row.kind));
  assert.ok(entries.length > 0);
  const content = strings(JSON.parse(read('content/audio/ambience_layers.json')));
  strings(JSON.parse(read('content/audio/street_calls.json')), content);
  const result = census(entries, jsSources(), fixture, content);
  for (const event of result.stale) t.diagnostic(`NX218_STALE ${event}`);
  t.diagnostic('NX218_CENSUS ' + JSON.stringify(result.rows));
  assert.deepEqual(result.errors, []);
  assert.equal(result.rows.length, entries.length);
  for (const event of ['weather.gust', 'weather.lightning']) {
    assert.ok(!fixture.allowlist.some(row => row.event === event), `${event} requires a real producer`);
    assert.equal(result.rows.find(row => row.event === event)?.status, 'PRODUCED');
  }
});

const sfx = event => ({ id: event, event, kind: 'sfx' });
const rules = extra => ({ consumers: [], dynamic: [], allowlist: [], ...extra });
test('NX218: census excludes consumer-only literals, comments, regexes and partial literals', () => {
  const sources = new Map([['js/example.js', [
    "// 'weather.lightning'",
    "const expression = /'weather.lightning'/;",
    "const partial = 'prefix:weather.lightning';",
    "const thunder = event === 'weather.lightning';",
  ].join('\n')]]);
  const consumerRules = rules({ consumers: [
    { event: 'weather.lightning', file: 'js/example.js', regex: '^const thunder = event ===' },
  ] });
  const result = census([sfx('weather.lightning')], sources, consumerRules);
  assert.equal(result.rows[0].status, 'ORPHAN');
  assert.match(result.errors.join('\n'), /unexplained orphan/);
  sources.set('js/producer.js', "audio.event('weather.lightning');");
  assert.deepEqual(census([sfx('weather.lightning')], sources, consumerRules).errors, []);
});

test('NX218: fixture regex drift and unknown allowlist events fail, produced allowlist rows only diagnose', () => {
  const entries = [sfx('vehicle.cyclo:moving')];
  const sources = new Map([['js/example.js', "wanted.add('sfx-cyclo');"]]);
  const dynamic = [{ event: entries[0].event, file: 'js/example.js', regex: "wanted\\.add\\('sfx-cyclo'\\)" }];
  assert.deepEqual(census(entries, sources, rules({ dynamic })).errors, []);
  for (const type of ['dynamic', 'consumers']) {
    const result = census(entries, sources, rules({ [type]: [{ ...dynamic[0], regex: 'removedPath' }] }));
    assert.ok(result.errors.some(error => error.startsWith(`${type}: stale regex`)));
  }
  const allowlist = [{ event: entries[0].event, reason: 'Pending source', owner: 'future' }];
  assert.deepEqual(census(entries, new Map(), rules({ allowlist })).errors, []);
  const stale = census(entries, sources, rules({ dynamic, allowlist }));
  assert.deepEqual(stale.errors, []);
  assert.deepEqual(stale.stale, [entries[0].event]);
  assert.ok(census(entries, sources, rules({ allowlist: [{ ...allowlist[0], event: 'unknown.event' }] })).errors
    .some(error => error.includes('unknown event')));
  assert.ok(census(entries, sources, rules({ allowlist: [{ ...allowlist[0], owner: 'unknown' }] })).errors
    .some(error => error.includes('invalid allowlist')));
});

test('NX218: ambience content IDs cover enabled entries without inventing SFX producers', () => {
  const entries = [{ id: 'ambience-test', kind: 'ambience' }, sfx('sfx.test')];
  const result = census(entries, new Map(), rules(), new Set(['ambience-test', 'sfx.test']));
  assert.equal(result.rows[0].status, 'PRODUCED');
  assert.equal(result.rows[1].status, 'ORPHAN');
  const dynamicOnly = census(entries, new Map([['js/example.js', 'selectAmbience();']]), rules({
    dynamic: [{ event: 'ambience-test', file: 'js/example.js', regex: 'selectAmbience' }],
  }));
  assert.equal(dynamicOnly.rows[0].status, 'ORPHAN', 'ambience requires a literal ID in content or code');
});
