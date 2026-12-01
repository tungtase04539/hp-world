// NK1a: deterministic validation. Importing this module performs no IO or tool launch.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { inflateSync, crc32 } from 'node:zlib';

const SHA = /^[a-f0-9]{64}$/;
const HEX = /^#[a-f0-9]{6}$/i;
const KINDS = { body: 'bodyHead', face: 'bodyHead', garment: 'garment', classB: 'classB', hair: 'hair', overlay: 'overlays', footwear: 'garment', headwear: 'headwearFace', faceAccessory: 'headwearFace', prop: 'props' };
const TABLES = { face: 'faces', garment: 'garments', hair: 'hair', overlay: 'overlays', footwear: 'foot', headwear: 'head', faceAccessory: 'faceAcc', prop: 'props' };
const COUNTS = { faces: 32, hair: 26, garments: 19, overlays: 26, foot: 9, head: 16, faceAcc: 5, props: 69 };
const CAPS = { l0: { bodyHead: 2000, garment: 3000, classB: 600, hair: 1200, overlays: 1000, headwearFace: 300, props: 400 }, l1: { bodyHead: 500, garment: 800, classB: null, hair: 200, overlays: 250, headwearFace: 150, props: 100 } };
const TOTALS = { l0: 8000, l1: 2000 };
const TEXTURE_CAPS = [16, 32, 64, 96].map(n => n * 1048576);
const HERO_CAPS = [0, 1, 2, 4], LRU_CAPS = [0, 4, 8, 24].map(n => n * 1048576);
const FACE_MORPHS = 'jawW faceL cheek noseW noseB browR eyeH eyeS lipF chin sag'.split(' ');
const BUILD_MORPHS = ['build_slim', 'build_heavy', 'build_athletic'];
const SCULPT_MM = { jawW: 8, faceL: 6, cheek: 5, noseW: 4, noseB: 3, browR: 3, eyeH: 2.5, eyeS: 1.5, lipF: 2, chin: 4, sag: 5 };
const HERO_TEXTURES = { garmentMask: 1024, garmentLuma: 1024, face: 512, hair: 512, overlay: 512, prop: 256, liteMax: 512 };
const TINT_FORMATS = { GarmentTint: { mask: 'RGBA top/bottom/trim/foot, skin=max(0,1-sum)', luma: 'R8; 0.5=token' },
  PartTint: { mask: 'RGB weights; A luma; remainder=aSlot.w', slots: { face: [10, 4, 11, 3], overlay: [5, 6, 2, 5], headwear: [7, 2, 7, 7], prop: [13, 14, 15, 9] } } };
const SOCKETS = [
  ['S_HEAD_TOP', 'Head', [0, .115, .005]], ['S_FACE', 'headfront', [0, .035, .010]],
  ['S_NECK', 'neck', [0, .040, .060]], ['S_CHEST', 'Spine02', [0, .060, .140]],
  ['S_BACK', 'Spine02', [0, .050, -.150]], ['S_SH_R', 'RightShoulder', [.060, .050, 0]],
  ['S_SH_L', 'LeftShoulder', [-.060, .050, 0]], ['S_RH', 'RightHand', null],
  ['S_LH', 'LeftHand', null], ['S_HIP_L', 'Hips', [-.180, 0, .020]],
  ['S_HIP_R', 'Hips', [.180, 0, .020]], ['S_FOREARM_L', 'LeftForeArm', [0, .120, .040]],
];
const SLOTS = ['top', 'bottom', 'trim', 'skin', 'hair', 'overlayA', 'overlayB', 'headwear', 'footwear', 'prop', 'lip', 'iris', 'patternInk', 'propMain', 'propDark', 'propLight'];
const TEXTURE_TABLES = [
  { name: 'A', widthByTier: [null, null, 2048, 2048], tilePx: 256, parts: ['garment', 'classB', 'overlay'] },
  { name: 'B', widthByTier: [null, null, 2048, 2048], tilePx: 128, parts: ['face', 'hair', 'headwear', 'footwear', 'prop'] },
  { name: 'C', widthByTier: [1024, 2048, 1024, 2048], tilePx: { garment: 128, overlay: 128, other: 64 } },
  { name: 'impostor', widthByTier: [512, 1024, 1024, 1024] },
];
const PROP_SOCKETS = {
  RH: ['S_RH'], LH: ['S_LH'], BH: ['S_RH', 'S_LH'],
  'S_CHEST strap / RH': ['S_CHEST', 'S_RH'], 'S_CHEST strap / BH': ['S_CHEST', 'S_RH', 'S_LH'],
  'RH (folded tripod on shoulder)': ['S_RH', 'S_SH_L'], 'S_FACE R eye': ['S_FACE'],
  'LH (under arm)': ['S_LH'], 'LH hook (strap)': ['S_FOREARM_L'], 'O17 variant': ['S_CHEST'],
  'Hips L': ['S_HIP_L'], 'RH, rests on S_SH_R': ['S_RH', 'S_SH_R'],
  'S_SH_L (folded) / BH': ['S_SH_L', 'S_RH', 'S_LH'], 'LH jar / RH brush': ['S_LH', 'S_RH'],
  'BH, rests on S_SH_R': ['S_RH', 'S_LH', 'S_SH_R'], 'S_SH_L': ['S_SH_L'], 'S_NECK': ['S_NECK'],
  'RH (handle)': ['S_RH'], 'RH / Hips R clip': ['S_RH', 'S_HIP_R'], 'RH (night only)': ['S_RH'],
  'S_CHEST strap': ['S_CHEST'], 'Hips L (on hip, arm round)': ['S_HIP_L'], 'S_SH_R': ['S_SH_R'],
};
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const list = x => Array.isArray(x) ? x : [];
const integer = x => Number.isSafeInteger(x) && x >= 0;
const positive = x => integer(x) && x > 0;
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hash = b => createHash('sha256').update(b).digest('hex');
const finish = (errors, metrics = {}, attestation = null) => ({ ok: errors.length === 0, errors, metrics, attestation: errors.length ? null : attestation });
const issue = (errors, code, path, detail) => errors.push({ code, path, ...(detail === undefined ? {} : { detail }) });
const bytesOf = x => x instanceof Uint8Array ? x : typeof x === 'string' ? Buffer.from(x) : null;
const fileOf = (files, path) => files instanceof Map ? files.get(path) : files?.[path];
const lin = n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
const rgb = h => [1, 3, 5].map(i => Number.parseInt(h.slice(i, i + 2), 16));
const hexOf = channels => '#' + channels.map(n => Math.round(n).toString(16).padStart(2, '0')).join('').toUpperCase();
const luminance = h => HEX.test(h ?? '') ? rgb(h).map(n => lin(n / 255)).reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0) : NaN;

export function safePath(path) {
  return typeof path === 'string' && /^[A-Za-z0-9_./-]+$/.test(path) && !path.startsWith('/') &&
    path.split('/').every(p => p && p !== '.' && p !== '..' && !p.endsWith('.') &&
      !/^(?:node_modules|\.git.*|\.claude|\.codex|\.vscode|\.idea|\.devcontainer|\.npmrc|\.yarnrc.*|\.env.*|\.mcp\.json|\.githooks|\.husky|hooks|CLAUDE\.md|AGENTS(?:\.override)?\.md|con|aux|nul|prn|com[1-9]|lpt[1-9])$/i.test(p));
}

function unique(rows, key, errors, path) {
  const seen = new Set();
  for (const row of list(rows)) {
    const id = row?.[key];
    if (typeof id !== 'string' || !id || seen.has(id)) issue(errors, 'DUPLICATE_OR_INVALID_ID', path, id);
    seen.add(id);
  }
  return seen;
}

function verifyFile(entry, files, errors, path) {
  if (!safePath(entry?.path)) { issue(errors, 'UNSAFE_PATH', path, entry?.path); return null; }
  if (!SHA.test(entry.sha256 ?? '') || !integer(entry.bytes)) { issue(errors, 'HASH_METADATA', path); return null; }
  const bytes = bytesOf(fileOf(files, entry.path));
  if (!bytes) { issue(errors, 'MISSING_FILE', path, entry.path); return null; }
  if (bytes.length !== entry.bytes || hash(bytes) !== entry.sha256) issue(errors, 'HASH_MISMATCH', path, entry.path);
  return bytes;
}

export function expandPalette(look, kit, propId = look.prop) {
  const cloth = token => kit.cloth[token]?.[0] ?? '#EDE7DA';
  const top = cloth(look.palette.top), channels = rgb(top);
  const ink = hexOf(channels.map(n => luminance(top) > .25 ? n * .65 : n + (255 - n) * .35));
  const fixed = kit.props.find(p => p.id === propId)?.slots13to15 ?? ['#EDE7DA', '#EDE7DA', '#EDE7DA'];
  const bag = look.overlays.find(p => ['O17', 'O18', 'O19', 'O21', 'O24', 'O26'].includes(p.id));
  return [top, cloth(look.palette.bottom), cloth(look.palette.trim), kit.skin[look.skin]?.[0], kit.hairColour[look.hairColour]?.[0],
    cloth(look.overlays[0]?.colour), cloth(look.overlays[1]?.colour), cloth(look.head?.colour), cloth(look.foot.colour),
    cloth(bag?.colour), Object.values(kit.lip)[look.n % 3], Object.values(kit.iris)[look.n % 2], ink, ...fixed];
}

// A requirement identifies a design, not an output filename. Footwear is a
// separate requirement even when a producer paints it into garment geometry.
const req = (kind, designId) => ({ kind, designId });
function classB(garment, sex, variant) {
  if (garment === 'G14' && sex !== 'F') return [];
  if (['G13', 'G14', 'G15', 'G19'].includes(garment)) return [req('classB', garment)];
  return garment === 'G09' && variant === 'tied' ? [req('classB', 'G09_tied')] : [];
}

export function authoredStates(look, kit) {
  const result = [];
  for (const activity of ['WORK', 'COMMUTE', 'OFF_SHIFT'])
    for (const cold of look.cold ? [false, true] : [false])
      for (const rain of /^[UP]:/.test(look.rain) ? [false, true] : [false])
        for (const riding of [false, true])
          for (const ceremony of look.extra?.ceremony ? [false, true] : [false])
            for (const night of look.extra?.nightProp ? [false, true] : [false]) {
              const c = ceremony ? look.extra.ceremony : null, garment = c?.garment ?? look.garment;
              const head = c?.head?.[0] ?? look.head?.id;
              let overlays = look.overlays.filter(o => activity === 'WORK' || !kit.overlays.find(p => p.id === o.id)?.work ||
                activity === 'COMMUTE' && look.zone === 'K6' && o.id === 'O04').map(o => o.id);
              if (cold) overlays.push(look.cold.id);
              if (rain && look.rain.startsWith('P:')) overlays.push('O07');
              let props = activity === 'OFF_SHIFT' ? [] : [night ? look.extra?.nightProp ?? look.prop : look.extra?.dayProp ?? look.prop, look.prop2].filter(Boolean);
              if (rain && !riding && look.rain.startsWith('U:')) props = ['umbrella'];
              let parts = [req('body', `N1_body_${look.sex === 'M' ? 'male' : 'female'}`), req('face', look.face), req('garment', garment),
                ...classB(garment, look.sex, look.variant), req('footwear', look.foot.id),
                ...overlays.filter((id, i, all) => all.indexOf(id) === i).map(id => req('overlay', id)),
                ...props.map(id => req('prop', id))];
              const hair = kit.hair.find(p => p.id === look.hair);
              if (!riding || hair?.helmet !== 'hide') parts.push(req('hair', look.hair));
              if (riding) {
                parts.push(req('headwear', 'helmet'));
                if (head === 'W01') parts.push(req('headwear', 'W01'));
              } else if (head) parts.push(req('headwear', head));
              if (look.faceAcc) parts.push(req('faceAccessory', look.faceAcc.id));
              const key = [activity, cold && 'COLD', rain && 'RAIN', riding && 'RIDING', ceremony && 'CEREMONY', night && 'NIGHT'].filter(Boolean).join('+');
              result.push({ key, parts });
            }
  return result;
}

function recognition(contract, looks, outfits, kit, errors) {
  const groups = new Map(), identities = new Set();
  for (const l of list(looks.npcs)) {
    const p = `looks.${l.n}`, zone = groups.get(l.zone) ?? [new Set(), new Set(), new Set(), new Set()]; groups.set(l.zone, zone);
    for (const [i, value] of [l.face, `${l.hair}/${l.hairColour}`, l.prop, `${l.garment}/${l.palette?.top}`].entries()) {
      if (value == null) continue;
      if (zone[i].has(value)) issue(errors, ['ZONE_FACE', 'ZONE_HAIR_COLOUR', 'ZONE_PROP', 'ZONE_GARMENT_TOP'][i], p, value);
      zone[i].add(value);
    }
    const identity = [l.sex, l.face, l.hair, l.hairColour, l.skin].join('/');
    if (identities.has(identity)) issue(errors, 'GLOBAL_IDENTITY', p, identity); identities.add(identity);
    const r = list(contract.recognition).find(r => r.row === l.n);
    const silhouettes = [req('hair', l.hair), ...list(l.overlays).map(o => req('overlay', o.id)),
      ...(l.head ? [req('headwear', l.head.id)] : []), ...[l.prop, l.prop2].filter(Boolean).map(id => req('prop', id))];
    const colours = [l.palette?.top, l.palette?.bottom, l.palette?.trim, ...list(l.overlays).map(o => o.colour), l.head?.colour];
    if (!l.signature?.trim() || !r || r.authoredSignature !== l.signature || r.distanceM !== 30 || r.phoneWidthPx !== 390 ||
      !silhouettes.some(s => equal(s, r.silhouette)) || !colours.includes(r.colour) || !kit.cloth[r.colour]) issue(errors, 'SIGNATURE', p);
    const light = Math.max(...[l.palette?.top, ...list(l.overlays).map(o => o.colour), l.head?.colour].filter(Boolean).map(t => luminance(kit.cloth[t]?.[0])), .5 * luminance(kit.cloth[l.palette?.trim]?.[0]));
    const cues = list(r?.nightCues);
    const cue = cues.some(c => c.authored === true && (c.type === 'lit' && c.partId === 'flashlight' && [l.prop, l.prop2, l.extra?.nightProp].includes('flashlight') ||
      c.type === 'reflective' && (c.partId === 'O04' && l.overlays.some(o => o.id === 'O04') || ['G07', 'G08'].includes(c.partId) && l.garment === c.partId && l.palette.trim === 'c-hivis-lime')));
    if (!(light >= .08) && !cue) issue(errors, 'NIGHT_LUMINANCE', p, light);
  }
  const forbidden = new Set(['identity', 'identityFromNpc', 'npcId', 'face', 'hair', 'skin', 'hairColour', 'sex']);
  function checkPlayer(value, path) {
    if (Array.isArray(value)) value.forEach((v, i) => checkPlayer(v, `${path}.${i}`));
    else if (plain(value)) for (const [key, v] of Object.entries(value)) {
      if (forbidden.has(key)) issue(errors, 'PLAYER_IDENTITY_COPY', `${path}.${key}`);
      if (key === 'gameplay_modifiers' && (!plain(v) || Object.keys(v).length)) issue(errors, 'COSMETIC_ONLY', `${path}.${key}`);
      checkPlayer(v, `${path}.${key}`);
    }
  }
  checkPlayer(outfits.outfits, 'outfits');
  if (outfits.cosmetic_only !== true || !plain(outfits.gameplay_modifiers) || Object.keys(outfits.gameplay_modifiers).length) issue(errors, 'COSMETIC_ONLY', 'outfits');
}

function partCap(kit, part) {
  const lod = part.lod;
  if (part.kind === 'classB') return ({ G13: { hero: 1600, l0: 600, l1: 150 }, G14: { hero: 1000, l0: 400, l1: 100 },
    G15: { hero: 1200, l0: 450, l1: 100 }, G19: { hero: 1200, l0: 450, l1: 100 }, G09_tied: { hero: 300 } })[part.designId]?.[lod] ?? null;
  const row = list(kit[TABLES[part.kind]]).find(p => p.id === part.designId);
  if (part.kind === 'prop') {
    // Section 8 explicitly drops props smaller than 0.3m at L1. A named
    // external geometry reference (helmet_hand) has no numeric size to infer.
    const dimensions = [...(row?.dims ?? '').matchAll(/\d+(?:\.\d+)?/g)].map(m => +m[0]);
    if (lod === 'l1' && dimensions.length && Math.max(...dimensions) < .3) return 0;
    const numeric = /^(\d+)\/(\d+)$/.exec(row?.tris ?? '');
    return numeric && ['hero', 'l0'].includes(lod) ? +numeric[lod === 'hero' ? 1 : 2] : null;
  }
  return row?.tris?.[lod] ?? null;
}

function validMorph(name, value) {
  return typeof value === 'number' && Number.isFinite(value) &&
    (BUILD_MORPHS.includes(name) ? value >= 0 && value <= .7 : FACE_MORPHS.includes(name) && value >= (['eyeH', 'sag'].includes(name) ? 0 : -.8) && value <= .8);
}

function allowedSexes(kit, kind, id) {
  if (kind === 'body') return id === 'N1_body_male' ? ['M'] : id === 'N1_body_female' ? ['F'] : [];
  if (kind === 'face') return [id[1]];
  if (kind === 'hair') return [kit.hair.find(p => p.id === id)?.sex];
  if (kind === 'garment') return [...(kit.garments.find(p => p.id === id)?.sexes ?? '')];
  if (kind === 'classB') return ['G13', 'G14', 'G15'].includes(id) ? ['F'] : id === 'G19' ? ['M'] : ['M', 'F'];
  return ['M', 'F'];
}

/** Pure source validation; files is an injected Map/object of original bytes. */
export function validateKit(contract, inputs = {}) {
  const errors = [];
  try {
    const { kit, looks, outfits, index, files } = inputs;
    if (contract?.schema !== 'npc5-source/1') issue(errors, 'SOURCE_SCHEMA', 'schema');
    if (![kit, looks, outfits, index].every(plain)) return finish([...errors, { code: 'SOURCE_INPUTS', path: 'inputs' }]);
    if (contract.propCount !== 69 || !equal(contract.propIds, kit.props.map(p => p.id))) issue(errors, 'PROP_CATALOGUE', 'propIds');
    if (contract.propBindings?.length !== 69 || new Set(contract.propBindings.map(p => p.id)).size !== 69) issue(errors, 'PROP_SOCKET_BINDINGS', 'propBindings');
    for (const prop of kit.props) {
      const b = contract.propBindings?.find(p => p.id === prop.id);
      if (!b || !equal(b.sockets, PROP_SOCKETS[prop.socket]) || b.sourceSocket !== prop.socket || b.material !== prop.material ||
        !equal(b.slots13to15, prop.slots13to15) || b.dimensions !== prop.dims || b.twoHanded !== /\bBH\b/.test(prop.socket) || b.twoHanded && b.secondGrip !== 'grip_L') issue(errors, 'PROP_SOCKET_BINDINGS', `props.${prop.id}`);
    }
    if (contract.units?.position !== 'm' || contract.units?.height !== 'm' || !equal(contract.units?.axis, { up: '+Y', forward: '+Z' }) || contract.units?.socketOffset !== 'bone-local m at 1.70m male' || looks.heightUnit !== 'm' ||
      contract.units.skinJoints !== 24 || !equal(contract.units.rootHeightScale, { min: .90, max: 1.06 }) || contract.units.gripDiameterM !== .023) issue(errors, 'UNITS', 'units');
    if (!equal(contract.budgets?.categories, CAPS) || !equal(contract.budgets?.assembled, TOTALS) ||
      !equal(contract.textureProfiles?.residentMaxBytes, TEXTURE_CAPS) || !equal(contract.textureProfiles?.heroMax, HERO_CAPS) ||
      !equal(contract.textureProfiles?.heroLruMaxBytes, LRU_CAPS) || !equal(contract.textureProfiles?.payloadMaxBytes, [2097152, 2097152, 4194304, 4194304])) issue(errors, 'DESIGN_BUDGETS', 'budgets');
    if (!equal(contract.textureProfiles?.tables, TEXTURE_TABLES) || !equal(contract.textureProfiles?.hero, HERO_TEXTURES) ||
      !equal(contract.textureProfiles?.formats, TINT_FORMATS) || !equal(contract.textureProfiles?.pattern, { atlasPx: 512, tiles: 6, ids: ['PT0', 'PT1', 'PT2', 'PT3', 'PT4', 'PT5', 'PT6'] })) issue(errors, 'TEXTURE_PROFILE_TABLES', 'textureProfiles.tables');
    if (!equal(contract.palette?.slots, SLOTS.map((name, index) => ({ index, name })))) issue(errors, 'PALETTE_LAYOUT', 'palette.slots');
    if (!equal(contract.sockets, SOCKETS.map(([id, bone, offset]) => ({ id, bone, offset, ...(offset === null ? { grip: 'setHold', diameterM: .023 } : {}) })))) issue(errors, 'SOCKET_CONTRACT', 'sockets');
    unique(contract.sockets, 'id', errors, 'sockets');
    for (const [table, count] of Object.entries(COUNTS)) {
      if (kit[table]?.length !== count) issue(errors, 'CATALOGUE_SIZE', table, count);
      unique(kit[table], 'id', errors, table);
      if (!equal(contract.catalogue?.[table], kit[table].map(p => p.id))) issue(errors, 'CATALOGUE_IDENTITY', `catalogue.${table}`);
    }
    for (const face of kit.faces) for (const [name, value] of Object.entries(face.morphs)) if (!validMorph(name, value) || !FACE_MORPHS.includes(name)) issue(errors, 'MORPH_RANGE', `faces.${face.id}.${name}`);
    if (!equal(contract.morphs?.face, FACE_MORPHS.map(name => ({ name, min: ['eyeH', 'sag'].includes(name) ? 0 : -.8, max: .8 }))) ||
      !equal(contract.morphs?.build, BUILD_MORPHS.map(name => ({ name, min: 0, max: .7 }))) || !equal(contract.morphs?.faceSculptLimitMm, SCULPT_MM)) issue(errors, 'MORPH_CONTRACT', 'morphs');
    for (const build of Object.values(kit.builds)) for (const [name, value] of Object.entries(build.morph)) if (!BUILD_MORPHS.includes(name) || !validMorph(name, value)) issue(errors, 'MORPH_RANGE', 'builds');
    unique(looks.npcs, 'id', errors, 'looks'); unique(index.rows, 'id', errors, 'index');
    if (looks.npcs.length !== 80 || index.rows.length !== 80 || contract.bindings?.length !== 80) issue(errors, 'BINDING_SIZE', 'bindings');
    const seen = new Set();
    for (const l of looks.npcs) {
      const p = `bindings.${l.n}`, row = index.rows.find(r => r.row === l.n), binding = contract.bindings?.find(b => b.row === l.n);
      if (!Number.isInteger(l.n) || l.n < 1 || l.n > 80 || seen.has(l.n)) issue(errors, 'ROW', p); seen.add(l.n);
      if (!row || !binding || row.gender !== l.sex.toLowerCase() || row.zone !== l.zone || !new RegExp(`^npc\\.n${String(l.n).padStart(2, '0')}_[a-z0-9_]+$`).test(row.id) ||
        binding.canonicalId !== row.id || binding.d4Id !== l.id || binding.sex !== l.sex || binding.zone !== l.zone ||
        !equal(binding.legacyIds, row.legacyIds) || !equal(binding.legacyRefs, row.legacyRefs) || !equal(binding.aliases, l.extra?.alias ?? [])) issue(errors, 'ROW_BINDING', p);
      const npcRefs = list(row?.legacyRefs).filter(r => r.kind === 'npc');
      if (npcRefs.some(r => ![l.id, ...list(l.extra?.alias)].includes(r.id)) || list(l.extra?.alias).some(id => !list(row?.legacyIds).includes(id)) ||
        list(row?.legacyIds).some(id => !list(row?.legacyRefs).some(r => r.id === id && ['npc', 'voice_role'].includes(r.kind)))) issue(errors, 'LEGACY_ALIAS', p);
      if (binding && !equal(binding.authoredStates, authoredStates(l, kit).map(s => s.key))) issue(errors, 'AUTHORED_STATES', p);
      const palette = contract.palette?.looks?.find(p => p.row === l.n);
      if (!palette || !equal(palette.hex, expandPalette(l, kit)) || palette.hex.length !== 16 || palette.hex.some(h => !HEX.test(h))) issue(errors, 'PALETTE_VALUES', p);
      if (palette && !equal(palette.propFixed, [l.prop, l.prop2].filter(Boolean).map(id => ({ id, hex: kit.props.find(p => p.id === id)?.slots13to15 })))) issue(errors, 'PROP_PALETTE', p);
      if (!kit.faces.some(p => p.id === l.face && p.id[1] === l.sex && p.band === l.band) || !kit.hair.some(p => p.id === l.hair && p.sex === l.sex) ||
        !kit.garments.some(p => p.id === l.garment && p.sexes.includes(l.sex)) || !kit.skin[l.skin] || !kit.hairColour[l.hairColour]) issue(errors, 'LOOK_PART', p);
      const refs = [...l.overlays.map(o => req('overlay', o.id)), req('footwear', l.foot.id), ...(l.head ? [req('headwear', l.head.id)] : []),
        ...(l.faceAcc ? [req('faceAccessory', l.faceAcc.id)] : []), ...[l.prop, l.prop2, l.extra?.nightProp, l.extra?.dayProp].filter(Boolean).map(id => req('prop', id)), ...(l.cold ? [req('overlay', l.cold.id)] : [])];
      if (refs.some(r => !kit[TABLES[r.kind]].some(p => p.id === r.designId))) issue(errors, 'UNRESOLVED_PART', p);
      if (l.prop && l.prop === l.prop2 || new Set(l.overlays.map(p => p.id)).size !== l.overlays.length) issue(errors, 'DUPLICATE_PART', p);
      for (const t of [l.palette.top, l.palette.bottom, l.palette.trim, l.foot.colour, ...l.overlays.map(o => o.colour), l.head?.colour, l.cold?.colour].filter(Boolean)) if (!kit.cloth[t]) issue(errors, 'COLOUR_TOKEN', p, t);
    }
    for (let z = 1; z <= 8; z++) if (looks.npcs.filter(l => l.zone === `K${z}`).length !== 10) issue(errors, 'ZONE_SIZE', `K${z}`);
    if (new Set(list(contract.recognition).map(r => r.row)).size !== 80 || contract.recognition?.length !== 80 || contract.palette?.looks?.length !== 80) issue(errors, 'DERIVED_ROWS', 'recognition/palette');
    recognition(contract, looks, outfits, kit, errors);
    if (outfits.outfits.length !== 20) issue(errors, 'OUTFIT_SIZE', 'outfits');
    const consumer = contract.consumer?.G2;
    if (consumer?.cosmetic_only !== true || !plain(consumer.gameplay_modifiers) || Object.keys(consumer.gameplay_modifiers).length ||
      !equal(consumer.lookIdRanges, { base: [64, 83], thoCa: [96, 115], status: 'advisory; G0 allocation required' }) ||
      contract.consumer?.G13a?.field !== 'lookKitId' || contract.consumer?.G18?.originCosmetics?.length !== 6) issue(errors, 'CONSUMER_CONTRACT', 'consumer');
    unique(outfits.outfits, 'id', errors, 'outfits');
    for (const p of list(contract.partBudgets)) if (p.cap !== partCap(kit, p) || p.category !== KINDS[p.kind]) issue(errors, 'PART_BUDGET', `partBudgets.${p.kind}.${p.designId}.${p.lod}`);
    const expectedBudgets = budgetRows(kit);
    if (!equal(contract.partBudgets, expectedBudgets)) issue(errors, 'PART_BUDGET_COVERAGE', 'partBudgets');
    if (contract.ingestion?.length !== 23 || contract.ingestion.filter(f => f.path.endsWith('.svg')).length !== 19) issue(errors, 'INGESTION_SIZE', 'ingestion');
    unique(contract.ingestion, 'path', errors, 'ingestion');
    for (const f of list(contract.ingestion)) {
      const b = verifyFile(f, files, errors, `ingestion.${f.path}`);
      const original = contract.sources?.find(s => s.path === f.source);
      if (!original || original.sha256 !== f.sha256 || original.bytes !== f.bytes) issue(errors, 'SOURCE_HASH', f.path);
      if (b && f.path.endsWith('.svg')) validateSvg(b, f.path, errors);
    }
    if (contract.sources?.length !== 27 || contract.generator?.outputs?.length !== 24 || contract.generator?.sources?.length !== 3) issue(errors, 'GENERATOR_IDENTITY', 'generator');
    unique(contract.sources, 'path', errors, 'sources');
    for (const f of list(contract.sources)) if (!safePath(f.path) || !SHA.test(f.sha256 ?? '') || !SHA.test(f.lfSha256 ?? '') || !integer(f.bytes)) issue(errors, 'SOURCE_HASH', 'sources', f.path);
    if (!equal(contract.generator?.sources, contract.sources?.filter(f => f.path.startsWith('D4/src/')).map(f => f.path)) ||
      !equal(contract.generator?.outputs, contract.sources?.filter(f => !f.path.startsWith('D4/src/')).map(f => f.path))) issue(errors, 'GENERATOR_IDENTITY', 'generator');
    const indexPin = contract.references?.find(f => f.path === 'content/v2/npc_index.json');
    if (!indexPin) issue(errors, 'INDEX_PIN', 'references');
    for (const reference of list(contract.references)) verifyFile(reference, files, errors, `references.${reference.path}`);
    for (const [path, value] of [['content/v2/look_kit.json', kit], ['content/v2/npc_looks.json', looks], ['content/v2/player_outfits.json', outfits], ['content/v2/npc_index.json', index]]) {
      const bytes = bytesOf(fileOf(files, path));
      if (!bytes || !equal(JSON.parse(Buffer.from(bytes).toString('utf8')), value)) issue(errors, 'PARSED_SOURCE_MISMATCH', path);
    }
  } catch (error) { issue(errors, 'MALFORMED_SOURCE', 'source', error.message); }
  return finish(errors, { bindings: list(contract?.bindings).length, svgFiles: list(contract?.ingestion).filter(f => f.path.endsWith('.svg')).length }, 'source-ingestion');
}

export function budgetRows(kit) {
  const rows = [];
  for (const kind of Object.keys(KINDS)) {
    const ids = kind === 'body' ? ['N1_body_male', 'N1_body_female'] : kind === 'classB' ? ['G13', 'G14', 'G15', 'G19', 'G09_tied'] : kit[TABLES[kind]].map(p => p.id);
    for (const designId of ids) for (const lod of ['hero', 'l0', 'l1']) {
      const p = { kind, designId, lod }; rows.push({ ...p, category: KINDS[kind], cap: partCap(kit, p) });
    }
  }
  // The existing riding helmet has no D4 numeric allowance. It shares headwear.
  for (const lod of ['hero', 'l0', 'l1']) rows.push({ kind: 'headwear', designId: 'helmet', lod, category: 'headwearFace', cap: null });
  return rows;
}

function validateSvg(bytes, path, errors) {
  const xml = Buffer.from(bytes).toString('utf8'), tags = [...xml.matchAll(/<\/?([A-Za-z][\w:-]*)\b/g)].map(m => m[1]);
  const allowed = new Set('svg g defs symbol use path rect circle ellipse line polyline polygon pattern linearGradient radialGradient stop clipPath mask title desc text tspan'.split(' '));
  if (!path.startsWith('assets/v2/D4/') || path.slice('assets/v2/'.length).split('/').length > 3 || bytes.length > 200 * 1024 ||
    tags.some(t => !allowed.has(t)) || /<!DOCTYPE|<!ENTITY|\bon\w+\s*=|(?:href\s*=\s*["'](?!#))|url\(\s*(?!#)/i.test(xml)) issue(errors, 'SVG_IMPORT', path);
  for (const m of xml.matchAll(/<(?:text|tspan)\b[^>]*>([^<]*)/g)) if (/[^\x00-\x7f]/.test(m[1])) issue(errors, 'SVG_TEXT', path);
}

function textureSize(texture) {
  const { width, height, format, layers = 1, faces = 1 } = texture;
  const bpp = { r8: 1, rg8: 2, rgb8: 3, rgba8: 4 }[format];
  const blocks = { bc1: 8, bc3: 16, bc7: 16, etc2rgba: 16 }[format];
  if (![width, height, layers, faces].every(positive) || !bpp && !blocks) throw new Error('TEXTURE_DIMENSIONS_OR_FORMAT');
  const expected = []; let w = width, h = height;
  do { expected.push({ width: w, height: h, bytes: (bpp ? w * h * bpp : Math.ceil(w / 4) * Math.ceil(h / 4) * blocks) * layers * faces });
    if (w === 1 && h === 1) break; w = Math.max(1, Math.floor(w / 2)); h = Math.max(1, Math.floor(h / 2));
  } while (true);
  if (!equal(texture.mips, expected)) throw new Error('MIP_CHAIN');
  const bytes = expected.reduce((n, m) => n + m.bytes, 0);
  if (!integer(bytes)) throw new Error('TEXTURE_SIZE');
  return bytes;
}

/** Exact allocation accounting. Equal content in different allocations counts twice. */
export function residentBytes(textures) {
  if (!Array.isArray(textures)) throw new TypeError('TEXTURES_REQUIRED');
  const seen = new Map(); let bytes = 0;
  for (const t of textures) {
    if (typeof t?.allocationId !== 'string' || !t.allocationId) throw new Error('ALLOCATION_ID');
    const size = textureSize(t), identity = JSON.stringify([t.width, t.height, t.format, t.layers ?? 1, t.faces ?? 1, t.mips, t.contentSha256]);
    if (seen.has(t.allocationId) && seen.get(t.allocationId) !== identity) throw new Error('ALLOCATION_CONFLICT');
    if (!seen.has(t.allocationId)) { bytes += size; seen.set(t.allocationId, identity); }
  }
  if (!integer(bytes)) throw new Error('RESIDENT_SIZE');
  return bytes;
}

const BONE_NAMES = ['Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head', 'head_end', 'headfront', ...['Left', 'Right'].flatMap(s => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'].map(b => s + b))];
const COMPONENTS = { 5120: [1, 'getInt8'], 5121: [1, 'getUint8'], 5122: [2, 'getInt16'], 5123: [2, 'getUint16'], 5125: [4, 'getUint32'], 5126: [4, 'getFloat32'] };
const WIDTHS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function measureGLB(bytes, part, contract, errors, path) {
  try {
    const b = Buffer.from(bytes);
    if (b.length < 28 || b.readUInt32LE(0) !== 0x46546c67 || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length) throw new Error('GLB_HEADER');
    let json, bin;
    for (let at = 12; at < b.length;) {
      const size = b.readUInt32LE(at), type = b.readUInt32LE(at + 4); at += 8;
      if (size % 4 || at + size > b.length) throw new Error('GLB_CHUNK');
      if (type === 0x4e4f534a && !json) json = JSON.parse(b.subarray(at, at + size).toString('utf8').trim());
      else if (type === 0x004e4942 && !bin) bin = b.subarray(at, at + size); else throw new Error('GLB_CHUNK');
      at += size;
    }
    if (!json || !bin || json.buffers?.length !== 1 || json.buffers[0].uri || json.buffers[0].byteLength > bin.length || json.extensionsRequired?.length) throw new Error('GLB_UNSUPPORTED_OR_EXTERNAL');
    if (list(json.images).some(i => i.uri) || list(json.buffers).some(i => i.uri)) throw new Error('GLB_EXTERNAL_URI');
    function accessor(index) {
      const a = json.accessors?.[index], view = json.bufferViews?.[a?.bufferView], component = COMPONENTS[a?.componentType], width = WIDTHS[a?.type];
      if (!a || !view || view.buffer !== 0 || a.sparse || !component || !width || !integer(a.count) || !integer(view.byteOffset ?? 0) || !integer(view.byteLength) || !integer(a.byteOffset ?? 0)) throw new Error('ACCESSOR_LAYOUT');
      const [size, getter] = component, stride = view.byteStride ?? size * width, start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0), end = a.count ? start + (a.count - 1) * stride + size * width : start;
      if (stride < size * width || !integer(stride) || end > bin.length || end > (view.byteOffset ?? 0) + view.byteLength) throw new Error('ACCESSOR_BOUNDS');
      const data = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), values = [];
      for (let i = 0; i < a.count; i++) {
        const row = [];
        for (let j = 0; j < width; j++) {
          let v = data[getter](start + i * stride + j * size, true);
          if (a.normalized && a.componentType !== 5126) v = a.componentType === 5121 ? v / 255 : a.componentType === 5123 ? v / 65535 : a.componentType === 5120 ? Math.max(-1, v / 127) : Math.max(-1, v / 32767);
          if (!Number.isFinite(v)) throw new Error('NONFINITE_ATTRIBUTE'); row.push(v);
        }
        values.push(row);
      }
      return { a, values, bytes: bin.subarray(start, end) };
    }
    const meshNodes = list(json.nodes).filter(n => n.mesh !== undefined);
    if (!meshNodes.length) throw new Error('EMPTY_GEOMETRY');
    let triangles = 0;
    const textureIndices = new Set(), embedded = new Map();
    function visitTextures(value) {
      if (!plain(value)) return;
      for (const [k, v] of Object.entries(value)) {
        if (/Texture$/.test(k) && plain(v) && integer(v.index)) textureIndices.add(v.index);
        else if (plain(v)) visitTextures(v);
      }
    }
    const requireSkin = ['body', 'face', 'garment', 'classB', 'hair', 'overlay'].includes(part.kind);
    for (const node of meshNodes) {
      const mesh = json.meshes?.[node.mesh]; if (!mesh) throw new Error('MESH_REFERENCE');
      let skin;
      if (node.skin !== undefined) {
        skin = json.skins?.[node.skin];
        const names = list(skin?.joints).map(i => json.nodes?.[i]?.name);
        if (names.length !== 24 || new Set(names).size !== 24 || !BONE_NAMES.every(n => names.includes(n))) throw new Error('SKIN_JOINTS');
        const bind = accessor(skin.inverseBindMatrices);
        if (bind.a.type !== 'MAT4' || bind.a.count !== 24 || bind.a.componentType !== 5126 || hash(bind.bytes) !== part.skin?.inverseBindSha256) throw new Error('SKIN_BIND_HASH');
        if (part.skin?.jointNames && !equal(part.skin.jointNames, names)) throw new Error('SKIN_JOINTS');
      } else if (requireSkin) throw new Error('MISSING_SKIN');
      for (const p of list(mesh.primitives)) {
        if ((p.mode ?? 4) !== 4 || p.extensions) throw new Error('PRIMITIVE_LAYOUT');
        const position = accessor(p.attributes?.POSITION); if (position.a.type !== 'VEC3' || position.a.componentType !== 5126) throw new Error('POSITION');
        const index = p.indices === undefined ? null : accessor(p.indices);
        const count = index?.a.count ?? position.a.count;
        if (count % 3 || index && (index.a.type !== 'SCALAR' || ![5121, 5123, 5125].includes(index.a.componentType) || index.values.some(r => r[0] >= position.a.count))) throw new Error('INDICES');
        triangles += count / 3;
        for (const a of Object.values(p.attributes ?? {})) if (accessor(a).a.count !== position.a.count) throw new Error('ATTRIBUTE_COUNT');
        if (skin) {
          const joints = accessor(p.attributes?.JOINTS_0), weights = accessor(p.attributes?.WEIGHTS_0);
          if (joints.a.type !== 'VEC4' || ![5121, 5123].includes(joints.a.componentType) || joints.a.normalized || weights.a.type !== 'VEC4') throw new Error('SKIN_LAYOUT');
          if (!(weights.a.componentType === 5126 && !weights.a.normalized || [5121, 5123].includes(weights.a.componentType) && weights.a.normalized === true)) throw new Error('SKIN_LAYOUT');
          if (joints.values.some(row => row.some(v => !integer(v) || v >= 24)) || weights.values.some(row => row.some(v => v < 0 || v > 1) || Math.abs(row.reduce((a, b) => a + b, 0) - 1) > 1e-4)) throw new Error('SKIN_WEIGHT_SUM');
          if (p.attributes.JOINTS_1 !== undefined || p.attributes.WEIGHTS_1 !== undefined) throw new Error('SKIN_EXTRA_INFLUENCES');
        }
        const names = mesh.extras?.targetNames ?? [], targets = list(p.targets);
        if (names.length !== targets.length || new Set(names).size !== names.length || names.some(n => ![...FACE_MORPHS, ...BUILD_MORPHS].includes(n))) throw new Error('MORPH_NAMES');
        for (const [i, target] of targets.entries()) for (const [semantic, a] of Object.entries(target)) {
          const delta = accessor(a);
          if (!['POSITION', 'NORMAL', 'TANGENT'].includes(semantic) || delta.a.type !== 'VEC3' || delta.a.componentType !== 5126) throw new Error('MORPH_LAYOUT');
          if (delta.a.count !== position.a.count) throw new Error('MORPH_COUNT');
          const limit = contract.morphs.faceSculptLimitMm[names[i]];
          if (semantic === 'POSITION' && limit !== undefined && delta.values.some(v => Math.hypot(...v) > limit / 1000 + 1e-7)) throw new Error('MORPH_SCULPT_LIMIT');
        }
        for (const [i, w] of list(mesh.weights).entries()) if (!validMorph(names[i], w)) throw new Error('MORPH_RANGE');
        for (const [i, w] of list(node.weights).entries()) if (!validMorph(names[i], w)) throw new Error('MORPH_RANGE');
        if (!equal(part.morphNames ?? [], names)) throw new Error('MORPH_DECLARATION');
        if (p.material !== undefined) {
          const material = json.materials?.[p.material]; if (!material) throw new Error('MATERIAL_REFERENCE'); visitTextures(material);
        }
      }
    }
    for (const i of textureIndices) {
      const imageIndex = json.textures?.[i]?.source, img = json.images?.[imageIndex], view = json.bufferViews?.[img?.bufferView];
      if (!img || !view || view.buffer !== 0 || view.byteOffset + view.byteLength > bin.length) throw new Error('IMAGE_REFERENCE');
      embedded.set(imageIndex, hash(bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)));
    }
    const binding = part.kind === 'prop' ? contract.propBindings.find(b => b.id === part.designId) : null;
    if (binding?.twoHanded && !list(json.nodes).some(n => n.name === 'grip_L' && n.mesh === undefined && (n.translation ?? [0, 0, 0]).every(Number.isFinite))) throw new Error('SECOND_GRIP');
    if (triangles !== part.triangles) issue(errors, 'TRIANGLE_MEASUREMENT', path, { measured: triangles, declared: part.triangles });
    return { triangles, embeddedHashes: [...embedded.values()] };
  } catch (error) { issue(errors, error.message, path); return null; }
}

function measureTexture(bytes, texture, errors, path) {
  try {
    const b = Buffer.from(bytes);
    const expectedBytes = textureSize(texture);
    if (texture.encoding === 'raw-mips') {
      if (b.length !== expectedBytes || !['r8', 'rg8', 'rgb8', 'rgba8'].includes(texture.format)) throw new Error('TEXTURE_BYTES');
      return { channels: { r8: 1, rg8: 2, rgb8: 3, rgba8: 4 }[texture.format], pixels: b };
    } else if (texture.encoding === 'png') {
      if (b.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('PNG_HEADER');
      const chunks = []; let ended = false, width, height, channels;
      for (let at = 8; at < b.length;) {
        if (at + 12 > b.length) throw new Error('PNG_CHUNK');
        const n = b.readUInt32BE(at), type = b.toString('ascii', at + 4, at + 8);
        if (at + n + 12 > b.length || crc32(b.subarray(at + 4, at + n + 8)) !== b.readUInt32BE(at + n + 8)) throw new Error('PNG_CRC');
        if (type === 'IHDR') {
          if (at !== 8 || n !== 13) throw new Error('PNG_IHDR');
          width = b.readUInt32BE(at + 8); height = b.readUInt32BE(at + 12);
          channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[b[at + 17]];
          if (b[at + 16] !== 8 || !channels || b[at + 18] || b[at + 19] || b[at + 20]) throw new Error('PNG_FORMAT');
        }
        if (type === 'IDAT') chunks.push(b.subarray(at + 8, at + 8 + n));
        if (type === 'IEND') { ended = at + n + 12 === b.length; break; }
        at += n + 12;
      }
      if (!ended || width !== texture.width || height !== texture.height || texture.format !== ({ 1: 'r8', 2: 'rg8', 3: 'rgb8', 4: 'rgba8' })[channels] || (texture.layers ?? 1) !== 1 || (texture.faces ?? 1) !== 1) throw new Error('PNG_LAYOUT');
      const size = (width * channels + 1) * height;
      const pixels = inflateSync(Buffer.concat(chunks), { maxOutputLength: size + 1 });
      if (pixels.length !== size) throw new Error('PNG_PIXELS');
      for (let y = 0; y < height; y++) if (pixels[y * (width * channels + 1)] > 4) throw new Error('PNG_FILTER');
      if (texture.mipGeneration !== 'complete-gpu-chain') throw new Error('MIP_CHAIN');
      const raw = Buffer.alloc(width * height * channels), stride = width * channels;
      for (let y = 0; y < height; y++) for (let x = 0; x < stride; x++) {
        const filter = pixels[y * (stride + 1)], v = pixels[y * (stride + 1) + x + 1];
        const a = x >= channels ? raw[y * stride + x - channels] : 0, b = y ? raw[(y - 1) * stride + x] : 0, c = y && x >= channels ? raw[(y - 1) * stride + x - channels] : 0;
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        const prediction = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? Math.floor((a + b) / 2) : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        raw[y * stride + x] = (v + prediction) & 255;
      }
      return { channels, pixels: raw };
    } else if (texture.encoding === 'ktx2') {
      if (b.length < 80 || b.subarray(0, 12).toString('hex') !== 'ab4b5458203230bb0d0a1a0a') throw new Error('KTX2_HEADER');
      const vk = b.readUInt32LE(12), width = b.readUInt32LE(20), height = b.readUInt32LE(24), depth = b.readUInt32LE(28), layers = b.readUInt32LE(32) || 1, faces = b.readUInt32LE(36), levels = b.readUInt32LE(40);
      const format = { 9: 'r8', 16: 'rg8', 23: 'rgb8', 37: 'rgba8', 43: 'rgba8', 133: 'bc1', 137: 'bc3', 145: 'bc7', 151: 'etc2rgba' }[vk];
      // Transcoded/supercompressed data needs a decoder adapter; do not infer
      // its GPU allocation from a caller's claimed format or level lengths.
      if (!format || b.readUInt32LE(44) !== 0 || b.readUInt32LE(16) !== 1) throw new Error('KTX2_UNSUPPORTED_ENCODING');
      if (depth > 1 || width !== texture.width || height !== texture.height || layers !== (texture.layers ?? 1) || faces !== (texture.faces ?? 1) || levels !== texture.mips.length || format !== texture.format || b.length < 80 + 24 * levels) throw new Error('KTX2_LAYOUT');
      const regions = [], pixels = [];
      for (let i = 0; i < levels; i++) {
        const offset = Number(b.readBigUInt64LE(80 + i * 24)), length = Number(b.readBigUInt64LE(88 + i * 24)), unpacked = Number(b.readBigUInt64LE(96 + i * 24));
        if (!positive(length) || !integer(offset) || offset < 80 + 24 * levels || offset + length > b.length || regions.some(r => offset < r.end && offset + length > r.start)) throw new Error('KTX2_LEVEL');
        if (length !== texture.mips[i].bytes || unpacked !== length) throw new Error('KTX2_LEVEL_BYTES');
        regions.push({ start: offset, end: offset + length });
        pixels.push(b.subarray(offset, offset + length));
      }
      if (['r8', 'rg8', 'rgb8', 'rgba8'].includes(format)) return { channels: { r8: 1, rg8: 2, rgb8: 3, rgba8: 4 }[format], pixels: Buffer.concat(pixels) };
    } else throw new Error('TEXTURE_ENCODING');
  } catch (error) { issue(errors, error.message, path); }
  return null;
}

function tintWeights(decoded, channels, errors, path) {
  if (!decoded || decoded.channels !== 4) { issue(errors, 'TINT_DECODE_REQUIRED', path); return; }
  for (let at = 0; at < decoded.pixels.length; at += 4) {
    let sum = 0; for (let c = 0; c < channels; c++) sum += decoded.pixels[at + c];
    if (sum > 255) { issue(errors, 'TINT_SKIN_SUM', path, { pixel: at / 4, sum, max: 255 }); return; }
  }
}

function validateAtlas(atlas, textures, errors) {
  const path = `atlases.${atlas?.id}`, texture = textures.find(t => t.id === atlas?.textureId);
  if (!texture || !Array.isArray(atlas.tiles)) { issue(errors, 'ATLAS_TEXTURE', path); return; }
  unique(atlas.tiles, 'id', errors, path);
  if (!integer(atlas.maxMip) || atlas.maxMip >= list(texture.mips).length || texture.samplerMaxLevel !== atlas.maxMip) { issue(errors, 'ATLAS_MIP_CLAMP', path); return; }
  for (const tile of atlas.tiles) if (!Array.isArray(tile.mips) || tile.mips.length !== atlas.maxMip + 1) issue(errors, 'ATLAS_GUTTER_OR_MIP', path);
  for (const [level, mip] of list(texture.mips).slice(0, atlas.maxMip + 1).entries()) {
    const rects = [];
    for (const tile of atlas.tiles) {
      const r = tile.mips?.[level];
      if (!r || ![r.x, r.y, r.width, r.height, r.gutter].every(integer) || r.width < 1 || r.height < 1 || r.gutter < 1) { issue(errors, 'ATLAS_GUTTER_OR_MIP', `${path}.${tile.id}.${level}`); continue; }
      const a = { x: r.x - r.gutter, y: r.y - r.gutter, w: r.width + 2 * r.gutter, h: r.height + 2 * r.gutter };
      if (a.x < 0 || a.y < 0 || a.x + a.w > mip.width || a.y + a.h > mip.height) issue(errors, 'ATLAS_BOUNDS', `${path}.${tile.id}.${level}`);
      if (rects.some(b => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y)) issue(errors, 'ATLAS_OVERLAP', `${path}.${tile.id}.${level}`);
      rects.push(a);
    }
  }
}

/** A measured output manifest. Only mode=bundle can attest full catalogue coverage. */
export function validateBundle(manifest, inputs = {}) {
  const errors = [], metrics = { looks: [], profiles: [] }, mode = inputs.mode ?? 'bundle';
  try {
    const { contract, kit, looks, outfits, index, files } = inputs;
    if (!['family', 'pilot', 'bundle', 'world'].includes(mode) || manifest?.schema !== 'npc5-bundle/1') issue(errors, 'BUNDLE_SCHEMA_OR_MODE', 'schema');
    const source = validateKit(contract, { kit, looks, outfits, index, files });
    errors.push(...source.errors.map(e => ({ ...e, path: `source.${e.path}` })));
    if (!source.ok) return finish(errors, metrics);
    if (manifest.sourceContractSha256 !== hash(Buffer.from(JSON.stringify(contract)))) issue(errors, 'SOURCE_CONTRACT_HASH', 'sourceContractSha256');
    const { parts, textures, atlases, profiles = mode === 'family' ? [] : undefined } = manifest;
    if (![parts, textures, atlases, profiles, manifest.propIds, manifest.looks].every(Array.isArray)) return finish([...errors, { code: 'BUNDLE_ARRAYS', path: 'manifest' }], metrics);
    unique(parts, 'id', errors, 'parts'); unique(textures, 'id', errors, 'textures'); unique(atlases, 'id', errors, 'atlases'); unique(profiles, 'id', errors, 'profiles'); unique(manifest.looks, 'id', errors, 'looks');
    const logicalParts = new Set();
    for (const p of parts) {
      const key = [p.kind, p.designId, p.sex, p.lod, p.variant].join('/');
      if (logicalParts.has(key)) issue(errors, 'DUPLICATE_PART', 'parts', key);
      logicalParts.add(key);
    }
    const propSet = new Set();
    for (const id of manifest.propIds) {
      if (!contract.propIds.includes(id)) issue(errors, 'UNKNOWN_PROP', 'propIds', id);
      if (propSet.has(id)) issue(errors, 'DUPLICATE_PROP', 'propIds', id); propSet.add(id);
    }
    if (mode === 'bundle') for (const id of contract.propIds) if (!propSet.has(id)) issue(errors, 'MISSING_PROP', 'propIds', id);
    const partMap = new Map(parts.map(p => [p.id, p])), textureMap = new Map(textures.map(t => [t.id, t])), bindsBySex = new Map(), decodedTextures = new Map(), checkedMasks = new Set();
    for (const texture of textures) {
      const p = `textures.${texture.id}`;
      if (!['mask', 'luma', 'pattern', 'face', 'hair', 'overlay', 'prop', 'impostor', 'other'].includes(texture.role)) issue(errors, 'TEXTURE_ROLE', p);
      const bytes = verifyFile(texture.file, files, errors, p);
      if (bytes && hash(bytes) !== texture.contentSha256) issue(errors, 'TEXTURE_HASH', p);
      if (bytes) decodedTextures.set(texture.id, measureTexture(bytes, texture, errors, p));
      try { textureSize(texture); } catch (e) { issue(errors, e.message, p); }
    }
    try {
      const declaredTextureBytes = residentBytes(textures);
      if (mode === 'family' && !profiles.length) {
        metrics.declaredTextureBytes = declaredTextureBytes;
        if (declaredTextureBytes > TEXTURE_CAPS[3]) issue(errors, 'RESIDENT_TEXTURE_CAP', 'textures', { actual: declaredTextureBytes, cap: TEXTURE_CAPS[3] });
      }
    } catch (e) { issue(errors, e.message, 'textures'); }
    for (const part of parts) {
      const p = `parts.${part.id}`, table = TABLES[part.kind];
      const known = part.kind === 'body' ? ['N1_body_male', 'N1_body_female'].includes(part.designId) : part.kind === 'classB' ? ['G13', 'G14', 'G15', 'G19', 'G09_tied'].includes(part.designId) : part.kind === 'headwear' && part.designId === 'helmet' || kit[table]?.some(x => x.id === part.designId);
      if (!KINDS[part.kind] || !known || !['hero', 'l0', 'l1'].includes(part.lod) || !['M', 'F', 'MF'].includes(part.sex) || !['full', 'lite'].includes(part.variant)) issue(errors, 'PART_DESIGN', p);
      const sexes = allowedSexes(kit, part.kind, part.designId), skinned = ['body', 'face', 'garment', 'classB', 'hair', 'overlay'].includes(part.kind);
      if (!sexes.includes(part.sex) && !(part.sex === 'MF' && !skinned && sexes.length === 2)) issue(errors, 'PART_SEX', p);
      if (!integer(part.triangles)) issue(errors, 'TRIANGLE_NUMBER', p);
      const cap = partCap(kit, part);
      if (cap !== null && part.triangles > cap) issue(errors, 'PART_TRIANGLE_CAP', p, { cap, actual: part.triangles });
      if (mode === 'bundle' && part.triangles === 0) {
        const carrier = partMap.get(part.integratedInto);
        const integrated = carrier && carrier.triangles > 0 && carrier.sex === part.sex && carrier.lod === part.lod && carrier.variant === part.variant &&
          (part.kind === 'face' && carrier.kind === 'body' || part.kind === 'footwear' && carrier.kind === 'garment');
        const dropped = cap === 0 && part.representation === 'dropped';
        if (!integrated && !dropped) issue(errors, 'PLACEHOLDER_PART', p);
      }
      const categoryCap = CAPS[part.lod]?.[KINDS[part.kind]];
      if (categoryCap != null && part.triangles > categoryCap) issue(errors, 'CATEGORY_TRIANGLE_CAP', p, { category: KINDS[part.kind], actual: part.triangles, cap: categoryCap });
      if (!Array.isArray(part.sockets) || new Set(part.sockets).size !== part.sockets.length || part.sockets.some(id => !contract.sockets.some(s => s.id === id))) issue(errors, 'UNMAPPED_SOCKET', p);
      if (['prop', 'headwear', 'faceAccessory'].includes(part.kind) && !part.sockets?.length) issue(errors, 'MISSING_SOCKET', p);
      if (!Array.isArray(part.textureIds) || new Set(part.textureIds).size !== part.textureIds.length || part.textureIds.some(id => !textureMap.has(id))) issue(errors, 'UNRESOLVED_TEXTURE', p);
      if (!part.textureIds?.some(id => textureMap.get(id)?.role === 'mask') || part.kind === 'garment' && !part.textureIds?.some(id => textureMap.get(id)?.role === 'luma')) issue(errors, 'MISSING_TINT_TEXTURE', p);
      for (const id of list(part.textureIds)) {
        const texture = textureMap.get(id), channels = part.kind === 'garment' ? 4 : 3, key = `${id}/${channels}`;
        if (texture?.role === 'mask' && !checkedMasks.has(key)) { tintWeights(decodedTextures.get(id), channels, errors, p); checkedMasks.add(key); }
        if (part.kind === 'garment' && texture?.role === 'luma' && texture.format !== 'r8') issue(errors, 'GARMENT_LUMA_FORMAT', p);
      }
      if (part.kind === 'prop') {
        const binding = contract.propBindings.find(b => b.id === part.designId);
        if (!binding || part.sockets?.some(s => !binding.sockets.includes(s))) issue(errors, 'PROP_SOCKET', p);
        if (binding?.twoHanded && !['S_RH', 'S_LH'].every(s => part.sockets?.includes(s))) issue(errors, 'MISSING_SOCKET', p);
      }
      const bytes = verifyFile(part.file, files, errors, p);
      if (!part.file?.path?.endsWith('.glb')) issue(errors, 'PART_FILE_FORMAT', p);
      const measured = bytes ? measureGLB(bytes, part, contract, errors, p) : null;
      if (skinned && part.skin) {
        const previous = bindsBySex.get(part.sex), current = [part.skin.inverseBindSha256, part.skin.jointNames];
        if (previous && !equal(previous, current)) issue(errors, 'SKIN_BIND_MISMATCH', p);
        bindsBySex.set(part.sex, current);
      }
      for (const digest of measured?.embeddedHashes ?? []) if (!part.textureIds.some(id => textureMap.get(id)?.contentSha256 === digest)) issue(errors, 'UNDECLARED_TEXTURE', p, digest);
      if (!plain(part.morphs) || Object.entries(part.morphs).some(([n, v]) => !validMorph(n, v))) issue(errors, 'MORPH_RANGE', p);
      const requiredMorphs = part.kind === 'face' ? FACE_MORPHS : ['body', 'garment', 'classB', 'overlay'].includes(part.kind) ? BUILD_MORPHS : [];
      if (requiredMorphs.some(n => !part.morphNames?.includes(n))) issue(errors, 'MISSING_MORPH', p);
      const twin = partMap.get(part.twinId);
      if (!twin || twin.id === part.id || twin.twinId !== part.id || twin.variant === part.variant ||
        ['kind', 'designId', 'lod', 'sex'].some(k => twin[k] !== part[k])) issue(errors, 'MISSING_TWIN', p);
    }
    for (const atlas of atlases) validateAtlas(atlas, textures, errors);
    for (const look of manifest.looks) {
      const sourceLook = looks.npcs.find(l => l.id === look.d4Id), p = `looks.${look.id}`;
      if (!sourceLook || look.id !== contract.bindings.find(b => b.d4Id === look.d4Id)?.canonicalId) { issue(errors, 'LOOK_BINDING', p); continue; }
      const expected = authoredStates(sourceLook, kit);
      if (!Array.isArray(look.states) || look.states.length !== expected.length || new Set(look.states.map(s => s.key)).size !== expected.length || expected.some(e => !look.states.some(s => s.key === e.key))) { issue(errors, 'STATE_COVERAGE', p); continue; }
      for (const state of look.states) for (const variant of ['full', 'lite']) for (const lod of ['l0', 'l1']) {
        const where = `${p}.${state.key}.${variant}.${lod}`, ids = state.parts?.[variant]?.[lod];
        if (!Array.isArray(ids)) { issue(errors, 'STATE_PARTS', where); continue; }
        if (new Set(ids).size !== ids.length) issue(errors, 'DUPLICATE_PART', where);
        const resolved = ids.map(id => partMap.get(id));
        if (resolved.some(p => !p || p.variant !== variant || p.lod !== lod || !p.sex?.includes(sourceLook.sex))) { issue(errors, 'UNRESOLVED_PART', where); continue; }
        const requirements = expected.find(e => e.key === state.key)?.parts ?? [];
        // Each logical part occurs once. A zero-triangle swap is still explicit.
        if (resolved.length !== requirements.length || requirements.some(r => resolved.filter(p => p.kind === r.kind && p.designId === r.designId).length !== 1)) issue(errors, 'STATE_DESIGN_COVERAGE', where);
        for (const part of resolved) if (part.integratedInto && !ids.includes(part.integratedInto)) issue(errors, 'INTEGRATED_CARRIER_MISSING', where, part.id);
        const sums = Object.fromEntries(Object.keys(CAPS.l0).map(k => [k, 0]));
        for (const part of resolved) sums[KINDS[part.kind]] += part.triangles;
        for (const [category, cap] of Object.entries(CAPS[lod])) if (cap !== null && sums[category] > cap) issue(errors, 'CATEGORY_TRIANGLE_CAP', where, { category, actual: sums[category], cap });
        const triangles = Object.values(sums).reduce((n, a) => n + a, 0);
        if (triangles > TOTALS[lod]) issue(errors, 'ASSEMBLED_TRIANGLE_CAP', where, { actual: triangles, cap: TOTALS[lod] });
        metrics.looks.push({ id: look.id, state: state.key, variant, lod, triangles, categories: sums });
      }
    }
    if (mode === 'bundle') {
      if (manifest.looks.length !== 80) issue(errors, 'BUNDLE_LOOK_COVERAGE', 'looks');
      for (const b of contract.bindings) if (!manifest.looks.some(l => l.id === b.canonicalId && l.d4Id === b.d4Id)) issue(errors, 'BUNDLE_LOOK_COVERAGE', 'looks', b.canonicalId);
      for (const [kind, table] of Object.entries(TABLES)) for (const design of kit[table]) for (const variant of ['full', 'lite']) for (const lod of ['hero', 'l0', 'l1']) {
        for (const sex of allowedSexes(kit, kind, design.id)) if (!parts.some(p => p.kind === kind && p.designId === design.id && p.variant === variant && p.lod === lod && p.sex?.includes(sex))) issue(errors, 'BUNDLE_PART_COVERAGE', 'parts', { kind, id: design.id, variant, lod, sex });
      }
      for (const id of ['G13', 'G14', 'G15', 'G19', 'G09_tied']) for (const sex of allowedSexes(kit, 'classB', id)) for (const variant of ['full', 'lite']) for (const lod of ['hero', 'l0', 'l1']) {
        if (!parts.some(p => p.kind === 'classB' && p.designId === id && p.sex === sex && p.variant === variant && p.lod === lod)) issue(errors, 'BUNDLE_PART_COVERAGE', 'parts', { kind: 'classB', id, variant, lod, sex });
      }
      for (const sex of ['M', 'F']) for (const variant of ['full', 'lite']) for (const lod of ['hero', 'l0', 'l1']) {
        if (!parts.some(p => p.kind === 'body' && p.sex === sex && p.variant === variant && p.lod === lod)) issue(errors, 'BUNDLE_BODY_COVERAGE', 'parts', { sex, variant, lod });
      }
      for (let tier = 0; tier < 4; tier++) if (!profiles.some(p => p.tier === tier)) issue(errors, 'PROFILE_COVERAGE', 'profiles', tier);
    }
    for (const id of manifest.propIds) if (!parts.some(p => p.kind === 'prop' && p.designId === id)) issue(errors, 'UNRESOLVED_PROP', 'propIds', id);
    for (const part of parts.filter(p => p.kind === 'prop')) if (!propSet.has(part.designId)) issue(errors, 'UNLISTED_PROP', 'parts', part.designId);
    if (!profiles.length) {
      if (mode === 'family') metrics.profiles = 0;
      else issue(errors, 'PROFILE_COVERAGE', 'profiles');
    }
    for (const profile of profiles) {
      const p = `profiles.${profile.id}`, tier = profile.tier;
      if (!Number.isInteger(tier) || tier < 0 || tier > 3) { issue(errors, 'TIER', p); continue; }
      const ids = [...list(profile.textureIds), ...list(profile.heroTextureIds), ...list(profile.transitionTextureIds)];
      if (!['textureIds', 'heroTextureIds', 'transitionTextureIds', 'partIds', 'payloadFiles'].every(k => Array.isArray(profile[k])) || ids.some(id => !textureMap.has(id))) { issue(errors, 'PROFILE_TEXTURES', p); continue; }
      if (!integer(profile.heroCount) || profile.heroCount > HERO_CAPS[tier]) issue(errors, 'HERO_CAP', p, { cap: HERO_CAPS[tier] });
      if (!Array.isArray(profile.heroInstances) || profile.heroInstances.length !== profile.heroCount) issue(errors, 'HERO_INSTANCE_COUNT', p);
      unique(profile.heroInstances, 'id', errors, `${p}.heroInstances`);
      for (const hero of list(profile.heroInstances)) {
        const look = manifest.looks.find(l => l.id === hero.lookId), sourceLook = looks.npcs.find(l => l.id === look?.d4Id);
        const state = sourceLook && authoredStates(sourceLook, kit).find(s => s.key === hero.stateKey), selected = list(hero.partIds).map(id => partMap.get(id));
        if (!state || !Array.isArray(hero.partIds) || new Set(hero.partIds).size !== hero.partIds.length || selected.length !== state.parts.length ||
          selected.some(p => !p || p.lod !== 'hero' || p.variant !== (tier <= 1 ? 'lite' : 'full') || !p.sex?.includes(sourceLook.sex)) ||
          state.parts.some(r => selected.filter(p => p?.kind === r.kind && p.designId === r.designId).length !== 1)) issue(errors, 'HERO_STATE_PARTS', p);
        for (const part of selected.filter(Boolean)) for (const id of part.textureIds) if (!profile.heroTextureIds.includes(id)) issue(errors, 'UNCOUNTED_HERO_TEXTURE', p, id);
      }
      // A cache reservation is mandatory even in an empty projected scene.
      if (!integer(profile.heroLruReserveBytes) || profile.heroLruReserveBytes < LRU_CAPS[tier]) issue(errors, 'HERO_LRU_RESERVE', p);
      if (profile.heroLruReserveBytes > LRU_CAPS[tier]) issue(errors, 'HERO_LRU_CAP', p);
      const usedParts = profile.partIds.map(id => partMap.get(id));
      if (usedParts.some(p => !p)) issue(errors, 'PROFILE_PARTS', p);
      if (new Set(profile.partIds).size !== profile.partIds.length) issue(errors, 'DUPLICATE_PART', p);
      if (manifest.looks.length) {
        const variant = tier <= 1 ? 'lite' : 'full', lods = tier <= 1 ? ['l1'] : ['l0', 'l1'];
        const expectedParts = [...new Set(manifest.looks.flatMap(l => l.states.flatMap(s => lods.flatMap(lod => s.parts?.[variant]?.[lod] ?? []))))];
        if (expectedParts.some(id => !profile.partIds.includes(id))) issue(errors, 'PROFILE_STATE_COVERAGE', p);
      }
      if (mode === 'bundle') {
        for (const role of ['mask', 'luma', 'pattern', 'impostor']) if (!ids.some(id => textureMap.get(id)?.role === role)) issue(errors, 'PROFILE_TEXTURE_ROLE', p, role);
        for (const table of TEXTURE_TABLES) {
          const width = table.widthByTier[tier]; if (width === null) continue;
          const id = profile.pages?.[table.name], texture = textureMap.get(id);
          if (!texture || texture.width !== width || texture.height !== width || !profile.textureIds.includes(id) ||
            table.name !== 'impostor' && !atlases.some(a => a.textureId === id && a.tiles.length)) issue(errors, 'PROFILE_ATLAS_PAGE', p, table.name);
        }
      }
      const mandatoryTextures = [...new Set(usedParts.flatMap(p => p?.textureIds ?? []))];
      if (mandatoryTextures.some(id => !ids.includes(id))) issue(errors, 'UNCOUNTED_TEXTURE', p);
      let resident = Infinity, hero = Infinity;
      try {
        hero = residentBytes(profile.heroTextureIds.map(id => textureMap.get(id)));
        resident = residentBytes(ids.map(id => textureMap.get(id))) + Math.max(0, profile.heroLruReserveBytes - hero);
      } catch (e) { issue(errors, e.message, p); }
      if (hero > LRU_CAPS[tier]) issue(errors, 'HERO_LRU_CAP', p);
      if (resident > TEXTURE_CAPS[tier]) issue(errors, 'RESIDENT_TEXTURE_CAP', p, { actual: resident, cap: TEXTURE_CAPS[tier] });
      let payload = 0; const payloadSeen = new Set();
      for (const f of profile.payloadFiles) {
        verifyFile(f, files, errors, `${p}.payload`);
        if (payloadSeen.has(f.path)) issue(errors, 'DUPLICATE_PAYLOAD', p, f.path);
        payloadSeen.add(f.path); payload += f.bytes;
      }
      let payloadParts = usedParts.filter(Boolean);
      if (mode === 'bundle') {
        const initial = manifest.looks.find(l => l.id === profile.initialLookId), variant = tier <= 1 ? 'lite' : 'full', lod = tier <= 1 ? 'l1' : 'l0';
        const ids = initial?.states.find(s => s.key === 'WORK')?.parts?.[variant]?.[lod];
        if (!ids) issue(errors, 'INITIAL_LOOK_PAYLOAD', p);
        payloadParts = list(ids).map(id => partMap.get(id)).filter(Boolean);
      }
      for (const part of payloadParts) {
        if (!payloadSeen.has(part.file.path)) issue(errors, 'UNCOUNTED_PAYLOAD', p, part.file.path);
        for (const id of part.textureIds) if (!payloadSeen.has(textureMap.get(id)?.file.path)) issue(errors, 'UNCOUNTED_PAYLOAD', p, id);
      }
      for (const id of profile.textureIds) if (!payloadSeen.has(textureMap.get(id)?.file.path)) issue(errors, 'UNCOUNTED_PAYLOAD', p, id);
      const payloadCap = tier <= 1 ? 2097152 : 4194304;
      if (!integer(payload) || payload > payloadCap) issue(errors, 'PAYLOAD_CAP', p, { actual: payload, cap: payloadCap });
      metrics.profiles.push({ id: profile.id, tier, residentBytes: resident, heroBytes: hero, payloadBytes: payload });
    }
    if (mode === 'pilot' && !equal([...manifest.looks.map(l => l.d4Id)].sort(), ['coba', 'tour_minh', 'dieu_bt', 'captain', 'hue_nhanghi', 'sau_bien3'].sort())) issue(errors, 'PILOT_COVERAGE', 'looks');
    if (mode === 'family' && !parts.length && !textures.length) issue(errors, 'EMPTY_FAMILY', 'parts');
    if (mode === 'world' && !manifest.worldEvidence?.renderer) issue(errors, 'WORLD_EVIDENCE', 'worldEvidence');
  } catch (error) { issue(errors, 'MALFORMED_BUNDLE', 'bundle', error.message); }
  return finish(errors, metrics, mode === 'bundle' ? 'full-bundle' : `${mode}-subset`);
}

async function cli() {
  const fs = await import('node:fs/promises'), path = await import('node:path');
  const args = process.argv.slice(2), options = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!['--mode', '--input', '--out'].includes(args[i]) || !args[i + 1] || options[args[i]]) throw new Error('Usage: --mode source|family|pilot|bundle|world --input <manifest> --out <json>');
    options[args[i]] = args[i + 1];
  }
  if (!options['--mode'] || !options['--input'] || !options['--out']) throw new Error('Missing --mode, --input or --out');
  const root = process.cwd(), readJson = async p => JSON.parse(await fs.readFile(path.resolve(root, p), 'utf8'));
  const manifest = await readJson(options['--input']);
  const contract = options['--mode'] === 'source' ? manifest : await readJson('content/v2/npc5/source_contract.json');
  const files = new Map(), candidates = [...list(contract.ingestion), ...list(contract.references),
    ...list(manifest.parts).map(p => p.file), ...list(manifest.textures).map(t => t.file), ...list(manifest.profiles).flatMap(p => list(p.payloadFiles))].filter(Boolean);
  for (const f of candidates) {
    if (!safePath(f.path)) continue;
    const file = path.join(root, f.path);
    try {
      // Reject links at every component, not only the leaf.
      let current = root;
      for (const component of f.path.split('/')) { current = path.join(current, component); if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('SYMLINK'); }
      files.set(f.path, await fs.readFile(file));
    } catch { /* The pure validator reports missing/unsafe input. */ }
  }
  const input = { contract, kit: await readJson('content/v2/look_kit.json'), looks: await readJson('content/v2/npc_looks.json'),
    outfits: await readJson('content/v2/player_outfits.json'), index: await readJson('content/v2/npc_index.json'), files, mode: options['--mode'] };
  const result = options['--mode'] === 'source' ? validateKit(contract, input) : validateBundle(manifest, input);
  await fs.mkdir(path.dirname(path.resolve(options['--out'])), { recursive: true });
  await fs.writeFile(options['--out'], JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ ok: result.ok, mode: options['--mode'], errors: result.errors.length, attestation: result.attestation }));
  process.exitCode = result.ok ? 0 : 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  cli().catch(async error => {
    const result = finish([{ code: 'CLI_INPUT', path: 'cli', detail: error.message }]);
    const at = process.argv.indexOf('--out');
    if (at >= 0 && process.argv[at + 1]) {
      try { const fs = await import('node:fs/promises'); await fs.writeFile(process.argv[at + 1], JSON.stringify(result, null, 2) + '\n'); } catch { /* stderr still reports the failure. */ }
    }
    console.error(JSON.stringify(result)); process.exitCode = 1;
  });
}
