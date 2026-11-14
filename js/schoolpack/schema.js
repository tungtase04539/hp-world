// Data contract only. This module has no runtime consumers or external state.
export const SCHEMA = 'schoolpack/1';
export const LEVEL_SPAN = Object.freeze({ THPT: 3, THCS: 4, TH: 5 });
export const LOGO_PLACEMENTS = Object.freeze([
  'shirt_sleeve_right', 'jacket_sleeve_right', 'shirt_chest_left', 'cap_front',
]);
export const ARCHETYPES = Object.freeze(['hanh_lang', 'lop_hoc', 'truyen_thong', 'hoi_truong']);

const ID = /^[a-z0-9_]{3,40}$/;
const SHORT = /^[a-z]{2,6}$/;
const HEX = /^#[0-9a-f]{6}$/i;
const ROLES = ['student', 'alumni', 'guest'];
const TABLES = ['board', 'flowers', 'visit', 'role', 'wall', 'roletasks', 'sync', 'uniform'];
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = v => typeof v === 'string' && !!v.trim();
const pointer = k => String(k).replaceAll('~', '~0').replaceAll('/', '~1');
const clone = v => Array.isArray(v) ? v.map(clone)
  : record(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v;

// Return a fresh effective namespace. Legacy values remain explicit and intact.
export function defaultsFor(pack) {
  const id = pack?.id, short = pack?.short;
  const storagePrefix = 'hp3d.sp.' + id;
  const defaults = {
    storagePrefix,
    storageKeys: Object.fromEntries(TABLES.map(k => [k, storagePrefix + '.' + k + '.v1'])),
    event: 'hp3d:sp', school: id,
    flag: { param: 'school', value: id, syncParam: 'schoolsync', default: false, syncDefault: false },
    cellPrefix: short + '_', teacherPrefix: short + '_t', qaApiKey: id,
    cellIds: Object.fromEntries(ARCHETYPES.map(k => [k.toUpperCase(), short + '_' + k])),
    teacherIds: [1, 2, 3, 4].map(n => short + '_t0' + n),
    server: { board: '/v1/sp/' + id + '/board', table: 'sp_board_entries' },
    assets: Object.fromEntries((Array.isArray(pack?.uniforms) ? pack.uniforms.filter(record) : []).map(u => [u.key,
      Object.fromEntries(['male', 'female'].map(sex => [sex, 'assets/n2/' + short + '_' + u.key + '_' + sex + '.glb'])),
    ])),
  };
  if (!record(pack?.legacy)) return defaults;
  return { ...defaults, ...clone(pack.legacy), school: pack.legacy.school ?? null };
}

export function validatePack(pack, { registered = false } = {}) {
  const errors = [];
  const fail = (path, code) => errors.push({ path, code });
  const obj = (v, at) => {
    if (!record(v)) { fail(at, v === undefined ? 'required' : 'type'); return false; }
    return true;
  };
  const str = (v, at) => { if (!text(v)) fail(at, 'string'); };
  const arr = (v, at, nonempty = false) => {
    if (!Array.isArray(v)) { fail(at, 'array'); return false; }
    if (nonempty && !v.length) fail(at, 'required');
    return true;
  };
  const strings = (v, at, nonempty = false) => {
    if (arr(v, at, nonempty)) v.forEach((x, i) => str(x, at + '/' + i));
  };
  const label = (v, at) => {
    if (obj(v, at)) for (const lang of ['vi', 'en']) str(v[lang], at + '/' + lang);
  };
  const point = (v, at) => {
    if (obj(v, at)) for (const k of ['x', 'z']) if (!Number.isFinite(v[k])) fail(at + '/' + k, 'number');
  };
  const ref = (v, at) => {
    if (!text(v) || v.startsWith('/') || /^[a-z]:/i.test(v) || /[\\\0\r\n]/.test(v)
        || v.split('/').some(k => !k || k === '.' || k === '..')) fail(at, 'path');
  };
  const exact = (v, wanted, at, code = 'value') => {
    if (JSON.stringify(v) !== JSON.stringify(wanted)) fail(at, code);
  };
  if (!obj(pack, '')) return errors;
  exact(pack.schema, SCHEMA, '/schema', 'schema');
  if (typeof pack.id !== 'string' || !ID.test(pack.id) || pack.id.startsWith('_')) fail('/id', 'id');
  if (typeof pack.short !== 'string' || !SHORT.test(pack.short)) fail('/short', 'short');
  if (!Object.hasOwn(LEVEL_SPAN, pack.level ?? '')) fail('/level', 'level');
  else {
    if (pack.level === 'TH') fail('/level', 'level_reserved');
    if (pack.gradeSpan !== LEVEL_SPAN[pack.level]) fail('/gradeSpan', 'grade_span');
  }
  if (!Number.isInteger(pack.founded) || pack.founded < 1) fail('/founded', 'year');
  if (obj(pack.names, '/names')) {
    for (const k of ['full', 'short', 'tag']) label(pack.names[k], '/names/' + k);
    strings(pack.names.schoolNames, '/names/schoolNames', true);
  }
  if (obj(pack.map, '/map')) {
    for (const k of ['lmKey', 'schoolsLayerKey']) if (pack.map[k] !== null) str(pack.map[k], '/map/' + k);
    point(pack.map.center, '/map/center');
    if (!Number.isFinite(pack.map.activeRadius) || pack.map.activeRadius <= 0) fail('/map/activeRadius', 'number');
    if (obj(pack.map.site, '/map/site')) {
      const keys = ['module', 'json'].filter(k => Object.hasOwn(pack.map.site, k));
      if (keys.length !== 1) fail('/map/site', 'site_reference');
      for (const k of keys) ref(pack.map.site[k], '/map/site/' + k);
    }
    if (pack.map.landmark !== null && obj(pack.map.landmark, '/map/landmark')) str(pack.map.landmark.flagClothMesh, '/map/landmark/flagClothMesh');
  }
  if (obj(pack.colors, '/colors')) {
    for (const k of ['shirt', 'lower', 'accent', 'ink']) if (!Object.hasOwn(pack.colors, k)) fail('/colors/' + k, 'required');
    for (const [k, v] of Object.entries(pack.colors)) if (typeof v !== 'string' || !HEX.test(v)) fail('/colors/' + pointer(k), 'colour');
  }

  let scopes = [];
  if (pack.logo !== null && obj(pack.logo, '/logo')) {
    ref(pack.logo.file, '/logo/file');
    if (!/^[a-f0-9]{64}$/.test(pack.logo.sha256 ?? '')) fail('/logo/sha256', 'sha256');
    if (obj(pack.logo.built, '/logo/built')) {
      if (pack.logo.built.albedo512 !== null) ref(pack.logo.built.albedo512, '/logo/built/albedo512');
      if (pack.logo.built.planned !== undefined) ref(pack.logo.built.planned, '/logo/built/planned');
    }
    str(pack.logo.provenance, '/logo/provenance');
    const permission = pack.logo.permission;
    if (permission !== null && obj(permission, '/logo/permission')) {
      for (const k of ['grantedBy', 'via', 'at', 'quote']) str(permission[k], '/logo/permission/' + k);
      exact(permission.elsewhere, 'ask_owner', '/logo/permission/elsewhere', 'logo_elsewhere');
      const scope = (values, at) => {
        if (arr(values, at, true)) values.forEach((s, i) => {
          if (!LOGO_PLACEMENTS.includes(s)) fail(at + '/' + i, 'logo_scope');
          else scopes.push(s);
        });
      };
      scope(permission.scope, '/logo/permission/scope');
      if (permission.extensions !== undefined && arr(permission.extensions, '/logo/permission/extensions')) {
        permission.extensions.forEach((e, i) => {
          const at = '/logo/permission/extensions/' + i;
          if (obj(e, at)) {
            str(e.at, at + '/at'); str(e.quote, at + '/quote'); scope(e.scope, at + '/scope');
          }
        });
      }
    }
  }

  if (arr(pack.uniforms, '/uniforms', true)) {
    const seen = new Set();
    pack.uniforms.forEach((u, i) => {
      const at = '/uniforms/' + i;
      if (!obj(u, at)) return;
      if (!/^[a-z][a-z0-9_]*$/.test(u.key ?? '')) fail(at + '/key', 'uniform_key');
      if (seen.has(u.key)) fail(at + '/key', 'dup_uniform');
      seen.add(u.key);
      label(u.label, at + '/label');
      if (!['summer', 'winter', 'ceremony'].includes(u.season)) fail(at + '/season', 'season');
      if (arr(u.roles, at + '/roles', true)) u.roles.forEach((r, j) => {
        if (!Array.isArray(pack.identity?.roles) || !pack.identity.roles.includes(r)) fail(at + '/roles/' + j, 'uniform_role');
      });
      if (obj(u.assets, at + '/assets')) for (const sex of ['male', 'female']) {
        if (u.assets[sex] !== pack.short + '_' + u.key + '_' + sex) fail(at + '/assets/' + sex, 'uniform_asset');
      }
      if (u.logo !== undefined && u.logo !== null) {
        if (!record(pack.logo?.permission)) fail(at + '/logo', 'logo_no_permission');
        else if (!scopes.includes(u.logo)) fail(at + '/logo', 'logo_scope');
      }
      for (const k of ['extras', 'routeM']) if (u[k] !== undefined) strings(u[k], at + '/' + k);
    });
  }

  if (obj(pack.identity, '/identity')) {
    const id = pack.identity;
    exact(id.roles, ROLES, '/identity/roles', 'identity_roles');
    if (obj(id.require, '/identity/require')) for (const r of ROLES) {
      exact(id.require[r], r === 'guest' ? [] : ['name', 'khoa'], '/identity/require/' + r, 'identity_require');
    }
    if (obj(id.name, '/identity/name')) for (const [k, v] of Object.entries({ min: 2, max: 50, minWords: 2, chars: 'vi_letters_space_hyphen' })) {
      exact(id.name[k], v, '/identity/name/' + k, 'identity_name');
    }
    if (obj(id.khoa, '/identity/khoa')) for (const [k, v] of Object.entries({ span: 'gradeSpan', minStart: 'founded', studentEnd: '>=schoolYearEnd', alumniEnd: '<=calendarYear' })) {
      exact(id.khoa[k], v, '/identity/khoa/' + k, 'identity_khoa');
    }
    for (const k of ['student', 'under18Account', 'alumniOptOut']) {
      if (!['given', 'none'].includes(id.display?.[k])) fail('/identity/display/' + k, 'privacy_' + k);
    }
    for (const k of ['self', 'alumni']) if (id.display?.[k] !== 'full') fail('/identity/display/' + k, 'privacy_' + k);
    if (typeof id.privacy?.alumniShareDefault !== 'boolean') fail('/identity/privacy/alumniShareDefault', 'privacy_alumniShareDefault');
    for (const [k, v] of Object.entries({ alumniOptOutToggle: true, storage: 'local', serverDefault: false, logs: false, analytics: false })) {
      if (id.privacy?.[k] !== v) fail('/identity/privacy/' + k, 'privacy_' + k);
    }
    label(id.selfDeclaredLabel, '/identity/selfDeclaredLabel');
    if (Array.isArray(id.roles) && Array.isArray(pack.uniforms)) for (const r of id.roles) {
      if (r !== 'guest' && !pack.uniforms.some(u => Array.isArray(u?.roles) && u.roles.includes(r))) fail('/uniforms', 'uniform_missing_role');
    }
  }
  if (arr(pack.rooms, '/rooms')) {
    const seen = new Set();
    pack.rooms.forEach((r, i) => {
      const at = '/rooms/' + i;
      if (!obj(r, at)) return;
      str(r.id, at + '/id');
      if (seen.has(r.id)) fail(at + '/id', 'dup_room');
      seen.add(r.id);
      if (!ARCHETYPES.includes(r.archetype)) fail(at + '/archetype', 'archetype');
      ref(r.json, at + '/json');
    });
  }
  if (obj(pack.teachers, '/teachers')) {
    ref(pack.teachers.json, '/teachers/json'); str(pack.teachers.gatePost, '/teachers/gatePost');
    if (pack.teachers.fictional !== true) fail('/teachers/fictional', 'teacher_not_fictional');
  }
  strings(pack.activities, '/activities');
  if (obj(pack.content, '/content')) {
    if (!Object.hasOwn(pack.content, 'history')) fail('/content/history', 'required');
    for (const [k, v] of Object.entries(pack.content)) ref(v, '/content/' + pointer(k));
  }
  if (obj(pack.sources, '/sources')) {
    if (arr(pack.sources.photos, '/sources/photos')) pack.sources.photos.forEach((p, i) => {
      const at = '/sources/photos/' + i;
      if (obj(p, at)) { str(p.by, at + '/by'); str(p.licence, at + '/licence'); }
    });
    strings(pack.sources.texts, '/sources/texts');
    if (pack.sources.logoPermission !== null) ref(pack.sources.logoPermission, '/sources/logoPermission');
  }
  if (!['L1', 'L2', 'L3'].includes(pack.tierLevel)) fail('/tierLevel', 'tier_level');
  if (pack.legacy !== undefined && obj(pack.legacy, '/legacy')) {
    const l = pack.legacy;
    for (const k of ['storagePrefix', 'event', 'cellPrefix', 'teacherPrefix', 'qaApiKey']) str(l[k], '/legacy/' + k);
    if (obj(l.storageKeys, '/legacy/storageKeys')) for (const k of TABLES) str(l.storageKeys[k], '/legacy/storageKeys/' + k);
    if (obj(l.flag, '/legacy/flag')) {
      for (const k of ['param', 'syncParam', 'qaDate', 'qaCeremony']) str(l.flag[k], '/legacy/flag/' + k);
      for (const k of ['default', 'syncDefault']) if (typeof l.flag[k] !== 'boolean') fail('/legacy/flag/' + k, 'boolean');
    }
    if (obj(l.cellIds, '/legacy/cellIds')) for (const k of ARCHETYPES) str(l.cellIds[k.toUpperCase()], '/legacy/cellIds/' + k.toUpperCase());
    strings(l.teacherIds, '/legacy/teacherIds', true);
    if (obj(l.server, '/legacy/server')) for (const k of ['board', 'table']) str(l.server[k], '/legacy/server/' + k);
    if (obj(l.serverPlanned, '/legacy/serverPlanned')) for (const k of ['look', 'id']) str(l.serverPlanned[k], '/legacy/serverPlanned/' + k);
    if (obj(l.visit, '/legacy/visit')) for (const k of ['titleId', 'badgeId']) str(l.visit[k], '/legacy/visit/' + k);
    if (obj(l.site, '/legacy/site')) {
      ref(l.site.module, '/legacy/site/module');
      if (arr(l.site.poly, '/legacy/site/poly', true)) l.site.poly.forEach((p, i) => {
        if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) fail('/legacy/site/poly/' + i, 'point');
      });
      for (const k of ['gate', 'flagpole', 'centre']) point(l.site[k], '/legacy/site/' + k);
    }
  }
  const seen = new WeakSet();
  function walk(v, at) {
    if (typeof v === 'string') {
      if (v !== v.normalize('NFC')) fail(at, 'not_nfc');
      if (registered && v.includes('TODO')) fail(at, 'todo_left');
    } else if (v && typeof v === 'object' && !seen.has(v)) {
      seen.add(v);
      for (const [k, x] of Object.entries(v)) {
        const path = at + '/' + pointer(k);
        if (k !== k.normalize('NFC')) fail(path, 'not_nfc');
        if (registered && k.includes('TODO')) fail(path, 'todo_left');
        walk(x, path);
      }
    }
  }
  walk(pack, '');
  return errors;
}

export function validateIndex(index) {
  const errors = [];
  const fail = (path, code) => errors.push({ path, code });
  if (!record(index)) return [{ path: '', code: 'type' }];
  if (index.schema !== 'schoolpack.index/1') fail('/schema', 'schema');
  if (!Array.isArray(index.packs)) return [...errors, { path: '/packs', code: 'array' }];
  const ids = new Set(), shorts = new Set();
  index.packs.forEach((p, i) => {
    const at = '/packs/' + i;
    if (!record(p)) { fail(at, 'type'); return; }
    if (typeof p.id !== 'string' || !ID.test(p.id) || p.id.startsWith('_')) fail(at + '/id', 'id');
    if (typeof p.short !== 'string' || !SHORT.test(p.short)) fail(at + '/short', 'short');
    if (ids.has(p.id)) fail(at + '/id', 'dup_id');
    if (shorts.has(p.short)) fail(at + '/short', 'dup_short');
    ids.add(p.id); shorts.add(p.short);
    if (p.path !== 'content/schoolpacks/' + p.id + '/pack.json') fail(at + '/path', 'path');
    if (!['THPT', 'THCS'].includes(p.level)) fail(at + '/level', 'level');
    if (!['L1', 'L2', 'L3'].includes(p.tierLevel)) fail(at + '/tierLevel', 'tier_level');
    if (!record(p.flag) || !text(p.flag.param) || !text(p.flag.syncParam)
        || typeof p.flag.default !== 'boolean' || typeof p.flag.syncDefault !== 'boolean') fail(at + '/flag', 'flag');
  });
  return errors;
}

export function validateUniqueness(packs) {
  if (!Array.isArray(packs)) return [{ path: '', code: 'array' }];
  const errors = [], fields = new Map(), flagClaims = new Map();
  function add(field, value, path) {
    if (value === undefined || value === null) return;
    if (!fields.has(field)) fields.set(field, new Set());
    const set = fields.get(field), key = JSON.stringify(value);
    if (set.has(key)) errors.push({ path, code: 'dup_' + field });
    set.add(key);
  }
  packs.forEach((p, i) => {
    if (!record(p)) { errors.push({ path: '/' + i, code: 'type' }); return; }
    const d = defaultsFor(p), base = '/' + i;
    for (const field of ['id', 'short']) add(field, p[field], base + '/' + field);
    for (const field of ['storagePrefix', 'cellPrefix', 'teacherPrefix']) add(field, d[field], base + (p.legacy ? '/legacy/' : '/') + field);
    add('event', [d.event, d.school], base + '/legacy/event');
    // Generic selection parameters are multiplexed by school id. Legacy ones
    // claim the whole parameter, including collisions with other flag kinds.
    const f = d.flag ?? {};
    for (const k of ['param', 'syncParam', 'qaDate', 'qaCeremony']) if (f[k]) {
      const shared = !p.legacy && ['param', 'syncParam'].includes(k);
      const previous = flagClaims.get(f[k]) ?? [];
      if (previous.some(c => !(shared && c.shared && c.kind === k && c.school !== p.id))) {
        errors.push({ path: base + '/legacy/flag/' + k, code: 'dup_flagParam' });
      }
      previous.push({ shared, kind: k, school: p.id }); flagClaims.set(f[k], previous);
    }
    for (const [k, v] of Object.entries(d.server ?? {})) if (k !== 'table') add('serverPath', v, base + '/legacy/server/' + k);
    for (const [k, v] of Object.entries(d.serverPlanned ?? {})) add('serverPath', v, base + '/legacy/serverPlanned/' + k);
  });
  return errors;
}
