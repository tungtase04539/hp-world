import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SCHEMA, LEVEL_SPAN, LOGO_PLACEMENTS, ARCHETYPES, defaultsFor, validatePack, validateIndex, validateUniqueness } from '../../js/schoolpack/schema.js';
import { nqPack, ROOT, readJson } from './helpers.mjs';

test('pure schema has no imports and only ASCII source', () => {
  const bytes = fs.readFileSync(path.join(ROOT, 'js/schoolpack/schema.js'));
  assert.ok([...bytes].every(x => x < 128));
  assert.doesNotMatch(bytes.toString(), /\bimport\s*(?:\(|[{*'"\w])/);
  assert.equal(SCHEMA, 'schoolpack/1');
  assert.deepEqual(LEVEL_SPAN, { THPT: 3, THCS: 4, TH: 5 });
  assert.ok(Object.isFrozen(LEVEL_SPAN) && Object.isFrozen(LOGO_PLACEMENTS) && Object.isFrozen(ARCHETYPES));
});

test('NQ is valid without mutation, including registered mode', () => {
  const p = nqPack(), before = JSON.stringify(p);
  assert.deepEqual(validatePack(p), []);
  assert.deepEqual(validatePack(p, { registered: true }), []);
  assert.equal(JSON.stringify(p), before);
});

const mutations = [
  ['schema', '/schema', p => { p.schema = 'schoolpack/2'; }],
  ['id', '/id', p => { p.id = '../bad'; }],
  ['id', '/id', p => { p.id = '_hidden'; }],
  ['short', '/short', p => { p.short = 'NQ'; }],
  ['level', '/level', p => { p.level = 'college'; }],
  ['level_reserved', '/level', p => { p.level = 'TH'; p.gradeSpan = 5; }],
  ['grade_span', '/gradeSpan', p => { p.gradeSpan = 4; }],
  ['year', '/founded', p => { p.founded = 0; }],
  ['required', '/names', p => { delete p.names; }],
  ['type', '/names', p => { p.names = []; }],
  ['string', '/names/full/en', p => { p.names.full.en = ''; }],
  ['array', '/activities', p => { p.activities = false; }],
  ['number', '/map/center/x', p => { p.map.center.x = Infinity; }],
  ['number', '/map/activeRadius', p => { p.map.activeRadius = 0; }],
  ['path', '/map/site/module', p => { p.map.site.module = '../outside.js'; }],
  ['site_reference', '/map/site', p => { p.map.site.json = 'site.json'; }],
  ['colour', '/colors/shirt', p => { p.colors.shirt = '#fff'; }],
  ['required', '/colors/ink', p => { delete p.colors.ink; }],
  ['sha256', '/logo/sha256', p => { p.logo.sha256 = 'bad'; }],
  ['logo_elsewhere', '/logo/permission/elsewhere', p => { p.logo.permission.elsewhere = 'anywhere'; }],
  ['logo_scope', '/uniforms/1/logo', p => { p.logo.permission.extensions = []; }],
  ['logo_scope', '/logo/permission/scope/0', p => { p.logo.permission.scope = ['gate']; }],
  ['logo_scope', '/uniforms/0/logo', p => { p.uniforms[0].logo = 'cap_front'; }],
  ['logo_no_permission', '/uniforms/0/logo', p => { p.logo.permission = null; }],
  ['logo_no_permission', '/uniforms/1/logo', p => { p.logo = null; }],
  ['uniform_key', '/uniforms/0/key', p => { p.uniforms[0].key = 'bad key'; }],
  ['dup_uniform', '/uniforms/1/key', p => { p.uniforms[1].key = p.uniforms[0].key; }],
  ['season', '/uniforms/0/season', p => { p.uniforms[0].season = 'spring'; }],
  ['uniform_role', '/uniforms/0/roles/0', p => { p.uniforms[0].roles[0] = 'teacher'; }],
  ['uniform_asset', '/uniforms/0/assets/female', p => { p.uniforms[0].assets.female = 'other_hs_female'; }],
  ['uniform_missing_role', '/uniforms', p => { p.uniforms.forEach(u => { u.roles = ['student']; }); }],
  ['identity_roles', '/identity/roles', p => { p.identity.roles = ['student', 'guest']; }],
  ['identity_require', '/identity/require/guest', p => { p.identity.require.guest = ['name']; }],
  ['identity_name', '/identity/name/minWords', p => { p.identity.name.minWords = 1; }],
  ['identity_khoa', '/identity/khoa/span', p => { p.identity.khoa.span = 3; }],
  ['privacy_student', '/identity/display/student', p => { p.identity.display.student = 'full'; }],
  ['privacy_under18Account', '/identity/display/under18Account', p => { p.identity.display.under18Account = 'full'; }],
  ['privacy_alumniOptOut', '/identity/display/alumniOptOut', p => { p.identity.display.alumniOptOut = 'full'; }],
  ['privacy_self', '/identity/display/self', p => { p.identity.display.self = 'none'; }],
  ['privacy_alumni', '/identity/display/alumni', p => { p.identity.display.alumni = 'none'; }],
  ['privacy_alumniShareDefault', '/identity/privacy/alumniShareDefault', p => { p.identity.privacy.alumniShareDefault = 'true'; }],
  ['privacy_alumniOptOutToggle', '/identity/privacy/alumniOptOutToggle', p => { p.identity.privacy.alumniOptOutToggle = false; }],
  ['privacy_storage', '/identity/privacy/storage', p => { p.identity.privacy.storage = 'server'; }],
  ['privacy_serverDefault', '/identity/privacy/serverDefault', p => { p.identity.privacy.serverDefault = true; }],
  ['privacy_logs', '/identity/privacy/logs', p => { p.identity.privacy.logs = true; }],
  ['privacy_analytics', '/identity/privacy/analytics', p => { p.identity.privacy.analytics = true; }],
  ['string', '/identity/selfDeclaredLabel/vi', p => { p.identity.selfDeclaredLabel.vi = ' '; }],
  ['archetype', '/rooms/0/archetype', p => { p.rooms[0].archetype = 'canteen'; }],
  ['dup_room', '/rooms/1/id', p => { p.rooms[1].id = p.rooms[0].id; }],
  ['teacher_not_fictional', '/teachers/fictional', p => { p.teachers.fictional = false; }],
  ['string', '/sources/photos/0/by', p => { p.sources.photos = [{ licence: 'CC0' }]; }],
  ['string', '/sources/photos/0/licence', p => { p.sources.photos = [{ by: 'contributor' }]; }],
  ['tier_level', '/tierLevel', p => { p.tierLevel = 'L4'; }],
  ['boolean', '/legacy/flag/default', p => { p.legacy.flag.default = 'false'; }],
  ['point', '/legacy/site/poly/0', p => { p.legacy.site.poly[0] = [0]; }],
  ['not_nfc', '/names/full/vi', p => { p.names.full.vi = 'Tr' + String.fromCodePoint(0x75, 0x31b, 0x300) + 'ng'; }],
];
for (const [code, at, mutate] of mutations) test(code + ' at ' + at, () => {
  const p = nqPack(); mutate(p);
  assert.ok(validatePack(p).some(e => e.code === code && e.path === at), JSON.stringify(validatePack(p)));
});

test('invalid top level returns a structured error', () => {
  for (const p of [null, [], false, 'pack']) assert.deepEqual(validatePack(p), [{ path: '', code: 'type' }]);
});

test('privacy allows safer remote display and alumni sharing off', () => {
  const p = nqPack();
  p.identity.display.student = p.identity.display.under18Account = 'none';
  p.identity.display.alumniOptOut = 'given'; p.identity.privacy.alumniShareDefault = false;
  assert.deepEqual(validatePack(p), []);
});

test('no logo on plain sleeves needs no permission', () => {
  const p = nqPack(); p.logo = null;
  p.uniforms.forEach(u => { delete u.logo; });
  assert.deepEqual(validatePack(p), []);
});

test('permission extension admits only its stated placements', () => {
  const p = nqPack();
  assert.ok(p.logo.permission.extensions[0].scope.includes('jacket_sleeve_right'));
  p.uniforms[0].logo = 'shirt_chest_left';
  assert.ok(validatePack(p).some(e => e.code === 'logo_scope'));
});

test('registered mode finds TODO in nested values and escaped JSON pointers', () => {
  const p = nqPack(); p.notes = { 'a~/b': 'TODO fill' };
  assert.deepEqual(validatePack(p), []);
  assert.ok(validatePack(p, { registered: true }).some(e => e.code === 'todo_left' && e.path === '/notes/a~0~1b'));
});

test('default namespaces are fresh, distinct and preserve the legacy capture', () => {
  const legacy = nqPack(), d = defaultsFor(legacy);
  assert.equal(d.storagePrefix, 'hp3d.nq'); assert.equal(d.event, 'hp3d:nq'); assert.equal(d.school, null);
  d.site.poly[0][0] = 0; assert.notEqual(legacy.legacy.site.poly[0][0], 0);
  const p = { id: 'thpt_mau', short: 'mu', uniforms: [{ key: 'hs' }] }, a = defaultsFor(p);
  assert.equal(a.storageKeys.role, 'hp3d.sp.thpt_mau.role.v1');
  assert.equal(a.event, 'hp3d:sp'); assert.equal(a.school, 'thpt_mau');
  assert.deepEqual(a.flag, { param: 'school', value: 'thpt_mau', syncParam: 'schoolsync', default: false, syncDefault: false });
  assert.equal(a.cellPrefix, 'mu_'); assert.equal(a.teacherPrefix, 'mu_t');
  assert.equal(a.server.board, '/v1/sp/thpt_mau/board');
  assert.equal(a.assets.hs.female, 'assets/n2/mu_hs_female.glb');
  a.flag.default = true; assert.equal(defaultsFor(p).flag.default, false);
});

test('two generic packs can share multiplexed event and flag parameters', () => {
  assert.deepEqual(validateUniqueness([nqPack(), { id: 'thpt_mau', short: 'mu' }, { id: 'thcs_mau', short: 'ma' }]), []);
});

test('namespace checks tolerate malformed uniforms and catch cross-kind flag collisions', () => {
  assert.deepEqual(validateUniqueness([{ id: 'thpt_mau', short: 'mu', uniforms: [null] }]), []);
  const p = nqPack(); p.legacy.flag.qaDate = 'school';
  assert.ok(validateUniqueness([p, { id: 'thpt_mau', short: 'mu' }]).some(e => e.code === 'dup_flagParam'));
});

for (const field of ['id', 'short', 'storagePrefix', 'event', 'cellPrefix', 'teacherPrefix', 'flagParam', 'serverPath']) test('uniqueness dup_' + field, () => {
  const a = nqPack(), b = nqPack(); b.id = 'thpt_khac'; b.short = 'kh';
  if (field === 'id') b.id = a.id;
  if (field === 'short') b.short = a.short;
  assert.ok(validateUniqueness([a, b]).some(e => e.code === 'dup_' + field));
});

test('index validates entries and rejects hidden registration, drift and duplicates', () => {
  const index = readJson(path.join(ROOT, 'content/schoolpacks/index.json'));
  assert.deepEqual(validateIndex(index), []);
  const duplicated = structuredClone(index); duplicated.packs.push(duplicated.packs[0]);
  assert.ok(validateIndex(duplicated).some(e => e.code === 'dup_id'));
  assert.ok(validateIndex(duplicated).some(e => e.code === 'dup_short'));
  for (const [k, value, code] of [['id', '_template', 'id'], ['short', 'X', 'short'], ['path', 'elsewhere', 'path'], ['level', 'TH', 'level'], ['tierLevel', 'L0', 'tier_level'], ['flag', null, 'flag']]) {
    const p = structuredClone(index); p.packs[0][k] = value;
    assert.ok(validateIndex(p).some(e => e.code === code));
  }
  assert.ok(validateIndex({ schema: 'bad', packs: [] }).some(e => e.code === 'schema'));
  assert.ok(validateIndex({ schema: 'schoolpack.index/1' }).some(e => e.code === 'array'));
  assert.deepEqual(validateIndex(null), [{ path: '', code: 'type' }]);
});
