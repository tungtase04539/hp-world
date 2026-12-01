await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {runInNewContext} = await import('node:vm');
const {compileRules, selectFiles, parseSignBaseline, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {createSourceModules, publicPlacesFromSources, classifySourceText} = await import('../../tools/source_text_context.mjs');
const {contentTable, contentText, uiSlice, uiPlain, drawUiText} = await import('../../js/shared/ui_text.js');
const {scanBrandText, scanContentJson} = await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs} = await import('../../tools/check_i18n_content.mjs');
const {recording} = await import('./fixtures/rg4e/oplog.mjs');
const THREE = await import('three');
const root = new URL('../../', import.meta.url);
const file = 'js/lm/buudien.js', tablePath = 'content/v2/ui/post_office_labels.json';
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
// Frozen from the dispatch source, before editing. Preserve raw spans and duplicates.
const DISPATCH_ERRORS = [
  "js/cellsink.js:163:128: source-context: Unresolved signage callee binding",
  "js/cellsink.js:163:134: source-context: Unresolved signage callee binding",
  "js/cellsink.js:163:137: source-context: Unresolved signage callee binding",
  "js/cellsink.js:164:57: source-context: Unresolved signage callee binding",
  "js/cellsink.js:164:63: source-context: Unresolved signage callee binding",
  "js/cellsink.js:164:85: source-context: Unresolved signage callee binding",
  "js/facade_atlas.js:417:16: source-context: Unresolved member t",
  "js/facade_atlas.js:417:64: source-context: Unresolved member t",
  "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
  "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
  "js/interior/special/chosat.js:118:151: source-context: Non-string sign input",
  "js/interior/special/kit.js:80:42: source-context: Unresolved binding line",
  "js/interior/special/nhahat.js:45:88: source-context: Non-string sign input",
  "js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text",
  "js/interior/special/nhahat.js:84:72: source-context: Non-string sign input",
  "js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text",
  "js/interior/special/nhahat.js:84:102: source-context: Non-string sign input",
  "js/jobs4/port/pilot.js:215:82: source-context: Unresolved scalar conversion",
  "js/jobs4/port/pilot.js:289:84: source-context: Unresolved scalar conversion",
  "js/jobs4/port/pilot_props.js:223:163: source-context: Branch-dependent sign text",
  "js/jobs4/port/pilot_props.js:223:244: source-context: Branch-dependent sign text",
  "js/jobs4/transport/route_sheet.js:42:247: source-context: Unresolved scalar conversion",
  "js/life2.js:52:295: source-context: Unresolved scalar conversion",
  "js/lm/buudien.js:93:52: source-context: Unresolved binding ch",
  "js/lm/buudien.js:94:41: source-context: Unresolved binding ch",
  "js/lm/bvviettiep.js:118:309: source-context: Unsupported call in text flow",
  "js/lm/general_compound.js:158:69: source-context: Unresolved member text",
  "js/lm/rap78.js:74:34: source-context: Non-string sign input",
  "js/lm/rap78.js:76:40: source-context: Computed/spread/method object flow",
  "js/lm/rap78.js:89:46: source-context: Non-string sign input",
  "js/lm/school_kit.js:175:23: source-context: Unresolved member title",
  "js/lm/school_kit.js:175:38: source-context: Non-string sign input",
  "js/lm/ubnd.js:204:37: source-context: Non-string sign input",
  "js/ui/tour-postcard.js:71:164: source-context: Unresolved scalar conversion",
  "js/ui/tour-postcard.js:83:13: source-context: Unresolved scalar conversion",
  "js/v2/street_events.js:119:60: source-context: Unresolved scalar conversion",
  "js/v2/street_events.js:190:29: source-context: Unresolved scalar conversion"
];
const DISPATCH_ROWS = [
  {
    "file": "js/cellsink.js",
    "start": 9696,
    "end": 9700,
    "expression": "this",
    "reason": "Unresolved signage callee binding",
    "occurrence": 1
  },
  {
    "file": "js/cellsink.js",
    "start": 9702,
    "end": 9703,
    "expression": "s",
    "reason": "Unresolved signage callee binding",
    "occurrence": 1
  },
  {
    "file": "js/cellsink.js",
    "start": 9705,
    "end": 9709,
    "expression": "...a",
    "reason": "Unresolved signage callee binding",
    "occurrence": 1
  },
  {
    "file": "js/cellsink.js",
    "start": 9771,
    "end": 9775,
    "expression": "this",
    "reason": "Unresolved signage callee binding",
    "occurrence": 2
  },
  {
    "file": "js/cellsink.js",
    "start": 9777,
    "end": 9797,
    "expression": "guardText(s0, stats)",
    "reason": "Unresolved signage callee binding",
    "occurrence": 1
  },
  {
    "file": "js/cellsink.js",
    "start": 9799,
    "end": 9803,
    "expression": "...a",
    "reason": "Unresolved signage callee binding",
    "occurrence": 2
  },
  {
    "file": "js/facade_atlas.js",
    "start": 26316,
    "end": 26319,
    "expression": "L.t",
    "reason": "Unresolved member t",
    "occurrence": 1
  },
  {
    "file": "js/facade_atlas.js",
    "start": 26364,
    "end": 26367,
    "expression": "L.t",
    "reason": "Unresolved member t",
    "occurrence": 2
  },
  {
    "file": "js/facade_atlas.js",
    "start": 86767,
    "end": 86847,
    "expression": "L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length }))",
    "reason": "Unresolved member t",
    "occurrence": 1
  },
  {
    "file": "js/facade_atlas.js",
    "start": 86767,
    "end": 86847,
    "expression": "L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length }))",
    "reason": "Unresolved member t",
    "occurrence": 2
  },
  {
    "file": "js/interior/special/chosat.js",
    "start": 6795,
    "end": 6808,
    "expression": "[p.x,1.5,p.z]",
    "reason": "Non-string sign input",
    "occurrence": 1
  },
  {
    "file": "js/interior/special/kit.js",
    "start": 6804,
    "end": 6808,
    "expression": "line",
    "reason": "Unresolved binding line",
    "occurrence": 1
  },
  {
    "file": "js/interior/special/nhahat.js",
    "start": 3175,
    "end": 3233,
    "expression": "[x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch]",
    "reason": "Non-string sign input",
    "occurrence": 1
  },
  {
    "file": "js/interior/special/nhahat.js",
    "start": 7978,
    "end": 8012,
    "expression": "left?[.24,p[1],mid]:[mid,p[1],.24]",
    "reason": "Branch-dependent sign text",
    "occurrence": 1
  },
  {
    "file": "js/interior/special/nhahat.js",
    "start": 8013,
    "end": 8026,
    "expression": "[u1-u0,y1-y0]",
    "reason": "Non-string sign input",
    "occurrence": 1
  },
  {
    "file": "js/interior/special/nhahat.js",
    "start": 8027,
    "end": 8042,
    "expression": "left?{ry:90}:{}",
    "reason": "Branch-dependent sign text",
    "occurrence": 1
  },
  {
    "file": "js/interior/special/nhahat.js",
    "start": 8043,
    "end": 8098,
    "expression": "{bg:id.endsWith('2')?'fb.teal':'fb.velvet',ink:'paper'}",
    "reason": "Non-string sign input",
    "occurrence": 1
  },
  {
    "file": "js/jobs4/port/pilot.js",
    "start": 15299,
    "end": 15315,
    "expression": "String(b.number)",
    "reason": "Unresolved scalar conversion",
    "occurrence": 1
  },
  {
    "file": "js/jobs4/port/pilot.js",
    "start": 22303,
    "end": 22304,
    "expression": "s",
    "reason": "Unresolved scalar conversion",
    "occurrence": 1
  },
  {
    "file": "js/jobs4/port/pilot_props.js",
    "start": 16930,
    "end": 16966,
    "expression": "p.number===null?'N':String(p.number)",
    "reason": "Branch-dependent sign text",
    "occurrence": 1
  },
  {
    "file": "js/jobs4/port/pilot_props.js",
    "start": 17011,
    "end": 17047,
    "expression": "p.number===null?'N':String(p.number)",
    "reason": "Branch-dependent sign text",
    "occurrence": 2
  },
  {
    "file": "js/jobs4/transport/route_sheet.js",
    "start": 4600,
    "end": 4613,
    "expression": "String(i + 1)",
    "reason": "Unresolved scalar conversion",
    "occurrence": 1
  },
  {
    "file": "js/life2.js",
    "start": 4913,
    "end": 4931,
    "expression": "String(spot.count)",
    "reason": "Unresolved scalar conversion",
    "occurrence": 1
  },
  {
    "file": "js/lm/buudien.js",
    "start": 6485,
    "end": 6487,
    "expression": "ch",
    "reason": "Unresolved binding ch",
    "occurrence": 1
  },
  {
    "file": "js/lm/buudien.js",
    "start": 6536,
    "end": 6538,
    "expression": "ch",
    "reason": "Unresolved binding ch",
    "occurrence": 2
  },
  {
    "file": "js/lm/bvviettiep.js",
    "start": 10066,
    "end": 10070,
    "expression": "text",
    "reason": "Unsupported call in text flow",
    "occurrence": 1
  },
  {
    "file": "js/lm/general_compound.js",
    "start": 9033,
    "end": 9039,
    "expression": "p.text",
    "reason": "Unresolved member text",
    "occurrence": 1
  },
  {
    "file": "js/lm/rap78.js",
    "start": 4348,
    "end": 4355,
    "expression": "options",
    "reason": "Non-string sign input",
    "occurrence": 1
  },
  {
    "file": "js/lm/rap78.js",
    "start": 4436,
    "end": 4477,
    "expression": "{ ...options, bg: '#000000', border: '' }",
    "reason": "Computed/spread/method object flow",
    "occurrence": 1
  },
  {
    "file": "js/lm/rap78.js",
    "start": 5074,
    "end": 5075,
    "expression": "k",
    "reason": "Non-string sign input",
    "occurrence": 1
  },
  {
    "file": "js/lm/school_kit.js",
    "start": 9429,
    "end": 9442,
    "expression": "options.title",
    "reason": "Unresolved member title",
    "occurrence": 1
  },
  {
    "file": "js/lm/school_kit.js",
    "start": 9444,
    "end": 9549,
    "expression": "{ sub: options.subtitle, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' }",
    "reason": "Non-string sign input",
    "occurrence": 1
  },
  {
    "file": "js/lm/ubnd.js",
    "start": 12524,
    "end": 12617,
    "expression": "{ sub: signName.en, w: 2048, h: 128, bg: '#e6cd7e', fg: '#584e38', border: '', serif: false }",
    "reason": "Non-string sign input",
    "occurrence": 1
  },
  {
    "file": "js/ui/tour-postcard.js",
    "start": 6886,
    "end": 6899,
    "expression": "String(total)",
    "reason": "Unresolved scalar conversion",
    "occurrence": 1
  },
  {
    "file": "js/ui/tour-postcard.js",
    "start": 8032,
    "end": 8038,
    "expression": "draw()",
    "reason": "Unresolved scalar conversion",
    "occurrence": 1
  },
  {
    "file": "js/v2/street_events.js",
    "start": 8097,
    "end": 8112,
    "expression": "String(p.count)",
    "reason": "Unresolved scalar conversion",
    "occurrence": 1
  },
  {
    "file": "js/v2/street_events.js",
    "start": 13286,
    "end": 13446,
    "expression": "active.filter(e => e.position).map(e => ({ x:e.position.x, z:e.position.z, kind:e.position.kind, id:e.id, icon:e.icon, labelRef:eventLabelRef(ctx.tables, e) }))",
    "reason": "Unresolved scalar conversion",
    "occurrence": 1
  }
];
const BASE_ARC = "const R_IN = 2.35, R_RED = 3.36, R_OUT = Y.archR;\nlet _arcMat = null;\nfunction arcSignMat() {\n  if (_arcMat) return _arcMat;\n  const S = 1024, q = LITE ? 0.5 : 1, cv = document.createElement('canvas');\n  cv.width = cv.height = S * q;\n  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);\n  const c = S / 2, px = c / R_OUT;\n  const ring = (r0, r1, fill) => { g.beginPath(); g.arc(c, c, r1 * px, 0, Math.PI * 2); g.arc(c, c, r0 * px, 0, Math.PI * 2, true); g.fillStyle = fill; g.fill(); };\n  g.clearRect(0, 0, S, S);\n  // viền khảm xanh: nền xanh lam + 3 hàng viên khảm sáng/tối so le\n  ring(R_RED, R_OUT, '#34467c');\n  for (let row = 0; row < 3; row++) {\n    const r = (R_RED + 0.05 + (row + 0.5) * (R_OUT - R_RED - 0.1) / 3) * px, n = Math.round(2 * Math.PI * r / 11);\n    for (let i = 0; i < n; i++) {\n      const t = (i + (row & 1) * 0.5) / n * Math.PI * 2;\n      g.fillStyle = (i + row) % 3 === 0 ? '#c9b45a' : (i + row) % 3 === 1 ? '#5a6fae' : '#22305c';\n      g.fillRect(c + r * Math.cos(t) - 3.5, c - r * Math.sin(t) - 3.5, 7, 7);\n    }\n  }\n  ring(R_IN, R_RED, '#b3302a');                          // băng đỏ\n  ring(R_RED - 0.035, R_RED, '#e9c15a'); ring(R_IN, R_IN + 0.035, '#e9c15a');   // chỉ vàng 2 mép\n  // chữ dọc cung: tâm chữ trên bán kính giữa băng, chân chữ hướng tâm\n  const text = 'BƯU ĐIỆN TRUNG TÂM', rm = (R_IN + R_RED) / 2 * px;\n  let fs = 92; g.font = `bold ${fs}px \"Times New Roman\", Georgia, serif`;\n  const gap = 6, wOf = () => [...text].map((ch) => g.measureText(ch).width + gap);\n  let ws = wOf(), span = ws.reduce((s, w) => s + w, 0) / rm;\n  while (span > Math.PI * 0.86 && fs > 20) { fs -= 2; g.font = `bold ${fs}px \"Times New Roman\", Georgia, serif`; ws = wOf(); span = ws.reduce((s, w) => s + w, 0) / rm; }\n  g.textAlign = 'center'; g.textBaseline = 'middle';\n  let th = Math.PI / 2 + span / 2;\n  [...text].forEach((ch, i) => {\n    const t = th - ws[i] / 2 / rm; th -= ws[i] / rm;\n    if (ch === ' ') return;\n    g.save(); g.translate(c + rm * Math.cos(t), c - rm * Math.sin(t)); g.rotate(Math.PI / 2 - t);\n    g.fillStyle = 'rgba(60,10,6,0.55)'; g.fillText(ch, 2, 4);\n    g.fillStyle = '#f3cb5e'; g.fillText(ch, 0, 2);\n    g.restore();\n  });\n  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8;\n  _arcMat = new THREE.MeshLambertMaterial({ map: t }); _arcMat.name = 'lm_sign';\n  return _arcMat;\n}\n\n";
const OWN_ERRORS = [
  'js/lm/buudien.js:93:52: source-context: Unresolved binding ch',
  'js/lm/buudien.js:94:41: source-context: Unresolved binding ch',
];
const ownRow = r => r.file === file && r.expression === 'ch' && r.reason === 'Unresolved binding ch' && [1, 2].includes(r.occurrence);
const expectedErrors = DISPATCH_ERRORS.filter(e => !OWN_ERRORS.includes(e) && !e.startsWith('js/facade_atlas.js:')).sort();
const expectedRows = DISPATCH_ROWS.filter(r => !ownRow(r) && r.file !== 'js/facade_atlas.js');
const sorted = rows => rows.map(r => JSON.stringify(r)).sort();
// noibo moves on (other jobs clear rows elsewhere): rows may only disappear, never appear.
const extraOf = (actual, frozen) => { const left = frozen.slice(), extra = []; for (const a of actual) { const at = left.indexOf(a); if (at < 0) extra.push(a); else left.splice(at, 1); } return extra; };
const allPaths = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {cwd: root, encoding: 'utf8', timeout: 20000}).split('\0').filter(Boolean);
const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
rules.signBaseline = parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
rules.publicPlaces = publicPlacesFromSources({landmarkSigns: read('tools/pano_loop/sign_generic.mjs'), landmarks: read('js/landmarks.js'), soIndex: read('content/v2/so_index.json')});
const selected = selectFiles([...new Set(allPaths)], rules).files;
const paths = new Set(selected.filter(p => /\.(?:m?js|html)$/.test(p)));
rules.sourceModules = createSourceModules({list: () => paths, read: p => paths.has(p) ? read(p) : null});
const gate = source => checkContent(file, releaseText(file, source).check, rules, source).errors;
const rowsFor = (path, source) => {
  const context = classifySourceText({path, source, publicPlaces: rules.publicPlaces, modules: rules.sourceModules}), seen = new Map();
  return context.signs.filter(s => s.unknown).map(s => {
    const expression = source.slice(s.start, s.end), key = JSON.stringify([expression, s.reason]), occurrence = (seen.get(key) || 0) + 1;
    seen.set(key, occurrence);
    return {file: path, start: s.start, end: s.end, expression, reason: s.reason, occurrence};
  });
};

test('RGCLEAN3e whole post-office source clears both owned occurrences with real shipped providers', () => {
  assert.deepEqual(gate(read(file)), []);
  assert.deepEqual(rowsFor(file, read(file)), []);
  const context = classifySourceText({path: file, source: read(file), publicPlaces: rules.publicPlaces, modules: rules.sourceModules});
  assert.deepEqual(context.errors, []);
  assert.deepEqual(context.uiText.contentRefs.map(r => r.path), [tablePath]);
  assert.equal(context.uiText.sinks.length, 2);
});

test('RGCLEAN3e entire dispatch multiset clears owned and facade rows while preserving every other frozen occurrence', () => {
  const errors = [], rows = [];
  for (const path of selected.filter(p => /\.(?:m?js|html|json|css)$/.test(p))) {
    const source = read(path);
    errors.push(...checkContent(path, releaseText(path, source).check, rules, source).errors);
    if (paths.has(path)) rows.push(...rowsFor(path, source));
  }
  assert.equal(DISPATCH_ERRORS.filter(e => OWN_ERRORS.includes(e)).length, 2);
  assert.equal(DISPATCH_ROWS.filter(ownRow).length, 2);
  assert.deepEqual(extraOf(errors.sort(), expectedErrors), []);
  assert.deepEqual(extraOf(sorted(rows), sorted(expectedRows)), []);
  assert.ok(errors.filter(e => e.includes('source-context:')).length <= DISPATCH_ERRORS.filter(e => e.includes('source-context:')).length - 2);
  assert.ok(errors.length <= DISPATCH_ERRORS.length - 2);
  assert.deepEqual(errors.filter(e => e.startsWith('js/facade_atlas.js:')), []);
  assert.equal(errors.filter(e => e === 'js/facade_atlas.js:1207:26: source-context: Unresolved member t').length, 0);
});

test('RGCLEAN3e frozen multiset rejects every added, removed, changed and duplicated row', () => {
  const accept = rows => assert.deepEqual(extraOf(sorted(rows), sorted(expectedRows)), []);
  accept(expectedRows);
  for (let i = 0; i < expectedRows.length; i++) {
    const remove = expectedRows.slice(); remove.splice(i, 1);
    const changed = expectedRows.slice(); changed[i] = {...changed[i], reason: 'changed diagnostic'};
    assert.doesNotThrow(() => accept(remove));
    for (const bad of [changed, [...expectedRows, expectedRows[i]]]) assert.throws(() => accept(bad), {code: 'ERR_ASSERTION'});
  }
  assert.throws(() => accept([...expectedRows, {file, start: 0, end: 1, expression: 'x', reason: 'new diagnostic', occurrence: 1}]), {code: 'ERR_ASSERTION'});
});

test('RGCLEAN3e restoring EACH shadow/gold raw expression fails the unchanged whole-source gate', () => {
  const source = read(file);
  for (const [from, to] of [
    ['drawUiText(g, glyph, 2, 4)', 'g.fillText(ch, 2, 4)'],
    ['drawUiText(g, glyph, 0, 2)', 'g.fillText(ch, 0, 2)'],
  ]) {
    assert.ok(source.includes(from), from);
    const bad = source.replace(from, to);
    assert.notDeepEqual(gate(bad), [], to);
    assert.equal(rowsFor(file, bad).filter(r => r.expression === 'ch').length, 1, to);
  }
});

const arcBlock = source => source.slice(source.indexOf('const R_IN ='), source.indexOf('// ---- lấp lỗ cửa'));
const factory = (block, lite, doc, values, register = true) => runInNewContext(block + '\narcSignMat;', {
  THREE, LITE: lite, document: doc, Y: {archR: 3.7},
  POST_OFFICE_LABELS: values && (register ? contentTable(values, tablePath) : values),
  contentText, uiSlice, uiPlain, drawUiText,
}, {timeout: 1000});
function paint(block, lite, values) {
  const r = recording({omitEmpty: false}), make = factory(block, lite, r.doc, values);
  const material = make(), count = r.ops.length;
  assert.strictEqual(make(), material, 'material identity is cached');
  assert.equal(r.ops.length, count, 'cached access does not paint or measure');
  return {ops: r.ops, material, size: [material.map.image.width, material.map.image.height], anisotropy: material.map.anisotropy, colorSpace: material.map.colorSpace};
}
for (const lite of [true, false]) test('RGCLEAN3e VM paints every glyph/space/style/transform and preserves cache at T' + (lite ? 1 : 3), () => {
  const values = JSON.parse(read(tablePath)), base = paint(BASE_ARC, lite), actual = paint(arcBlock(read(file)), lite, values);
  assert.deepEqual(actual.ops, base.ops);
  assert.deepEqual(actual.size, base.size);
  assert.equal(actual.anisotropy, base.anisotropy);
  assert.equal(actual.colorSpace, base.colorSpace);
  const draws = actual.ops.filter(o => o.call === 'fillText'), glyphs = [...values.title.vi].filter(ch => ch !== ' ');
  assert.deepEqual(draws.map(o => o.args[0]), glyphs.flatMap(ch => [ch, ch]));
  assert.ok(actual.ops.some(o => o.call === 'measureText' && o.args[0] === ' '));
  assert.ok(!draws.some(o => o.args[0] === ' '));
  for (let i = 0; i < draws.length; i += 2) {
    assert.deepEqual(draws[i].args.slice(1), [2, 4]);
    assert.equal(draws[i].style.fillStyle, 'rgba(60,10,6,0.55)');
    assert.deepEqual(draws[i + 1].args.slice(1), [0, 2]);
    assert.equal(draws[i + 1].style.fillStyle, '#f3cb5e');
  }
});

test('RGCLEAN3e code-point offsets preserve accented and astral glyphs including spaces', () => {
  const values = JSON.parse(read(tablePath));
  values.title.vi = 'BƯU 🌟 ĐIỆN TRUNG TÂM';
  const base = BASE_ARC.replace("'BƯU ĐIỆN TRUNG TÂM'", JSON.stringify(values.title.vi));
  for (const lite of [true, false]) {
    const actual = paint(arcBlock(read(file)), lite, values);
    assert.deepEqual(actual.ops, paint(base, lite).ops);
    assert.equal(actual.ops.filter(o => o.call === 'fillText' && o.args[0] === '🌟').length, 2);
  }
});

test('RGCLEAN3e unavailable canvas errors and successful retry/cache behavior match dispatch', () => {
  const values = JSON.parse(read(tablePath));
  for (const lite of [true, false]) for (const mode of ['no-document', 'no-context']) {
    const run = block => {
      const r = recording(), doc = mode === 'no-document' ? undefined : {createElement: () => ({getContext: () => null})};
      const sandbox = {THREE, LITE: lite, Y: {archR: 3.7}, document: doc, POST_OFFICE_LABELS: contentTable(values, tablePath), contentText, uiSlice, uiPlain, drawUiText};
      const make = runInNewContext(block + '\narcSignMat;', sandbox, {timeout: 1000});
      let error;
      try { make(); } catch (e) { error = {name: e.name, message: e.message}; }
      assert.ok(error, mode);
      sandbox.document = r.doc;
      const material = make(), count = r.ops.length;
      assert.strictEqual(make(), material);
      assert.equal(r.ops.length, count);
      return {error, ops: r.ops};
    };
    assert.deepEqual(run(arcBlock(read(file))), run(BASE_ARC));
  }
});

test('RGCLEAN3e paired complete title is shipped and strict-scanned; forged/unregistered/one-language controls fail', () => {
  const source = read(file), values = JSON.parse(read(tablePath));
  assert.deepEqual(values, {title: {vi: 'BƯU ĐIỆN TRUNG TÂM', en: 'CENTRAL POST OFFICE'}});
  assert.deepEqual(selectFiles([tablePath], rules).files, [tablePath]);
  assert.deepEqual(scanContentPairs(values, {file: tablePath}), []);
  assert.deepEqual(scanContentJson(tablePath, read(tablePath)).hits, []);
  assert.deepEqual(scanBrandText(file, source).hits, []);
  assert.throws(() => contentText(values, 'title', 'vi'), /ui_text_unregistered/);
  assert.ok(scanContentPairs({title: {vi: values.title.vi}}, {file: tablePath}).length);
  assert.ok(scanContentPairs({title: {vi: '{n}', en: '{m}'}}, {file: tablePath}).length);
  assert.notDeepEqual(gate(source.replace('contentTable(POST_OFFICE_DATA,', 'contentTable({title: {vi: raw, en: raw}},')), []);
  const unregistered = factory(arcBlock(source), false, recording().doc, values, false);
  assert.throws(() => unregistered(), /ui_text_unregistered/);
});

test('RGCLEAN3e real imported legacy builder API stays synchronous and has no added exports', async () => {
  const module = await import('../../js/lm/buudien.js');
  assert.deepEqual(Object.keys(module), ['default']);
  assert.deepEqual(Object.keys(module.default), ['build']);
  assert.equal(module.default.build.length, 1);
  assert.equal(module.default.build.constructor.name, 'Function');
});
