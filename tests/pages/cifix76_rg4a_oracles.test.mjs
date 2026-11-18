await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');
const {checkGround} = await import('../../tools/qa/opsq_ground_check.mjs');
const {checkStripGround}=await import('../../tools/qa/centralstrip/ground_check.mjs');
const {beforeCvhFlagWorld}=await import('../cvhflag1_oracles.mjs');
const {beforeGfxN2World}=await import('../gfxn2_oracles.mjs');
const {classifySourceText, publicPlacesFromSources} = await import('../../tools/source_text_context.mjs');

const {assertStage,stageExpected,stageRules,cleanStageControl}=await import('./rgclean3_shared.mjs');
const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const publicPlaces = publicPlacesFromSources({
  landmarkSigns: read('tools/pano_loop/sign_generic.mjs'),
  landmarks: read('js/landmarks.js'),
  soIndex: read('content/v2/so_index.json'),
});

// Replay the existing assertions verbatim, with isolated inputs. This exercises
// the oracles themselves without editing product files or capture provenance.
function oracle(file, title, globals) {
  const source = read(file);
  const calls = parse(source).body.map(n => n.expression).filter(n =>
    n?.type === 'CallExpression' && n.callee.name === 'test' && n.arguments[0]?.value === title);
  assert.equal(calls.length, 1, 'Find exactly one original test: ' + title);
  const callback = calls[0].arguments[1];
  return Function(...Object.keys(globals), '"use strict"; return (' + source.slice(callback.start, callback.end) + ')();')(...Object.values(globals));
}

const captureNames = ['base_t3', 'after_t3', 'after_t1', 'centralstripf_t3', 'centralstripf_t1'];
const captures = () => Object.fromEntries(captureNames.map(name =>
  [name, JSON.parse(read(`tests/fixtures/opsq/${name}.json`))]));
const sourceFiles = ['js/world.js', 'js/foot_surface.js', 'js/lm/quanhoa.js'];
const groundTitle = 'OPSQ actual T3/T1 captures pass C1–C8 and preserve the same open paving tops';
function groundOracle(fixtures = captures(), sources = {}) {
  return oracle('tests/opsq_square_ground.test.mjs', groundTitle, {
    assert, createHash, checkGround, checkStripGround, beforeCvhFlagWorld, beforeGfxN2World,
    fs: {readFileSync: file => Buffer.from(sources[file] ?? read(file))},
    fixture: name => fixtures[name],
  });
}

test('CIFIX76 OPSQ accepts the original captures after the proven RG4a text rewrite', () => {
  groundOracle();
});

test('CIFIX76 OPSQ still rejects a change to each complete source input', () => {
  for (const file of sourceFiles) {
    assert.throws(() => groundOracle(captures(), {[file]: read(file) + '\n// changed source\n'}),
      {code: 'ERR_ASSERTION'}, file);
  }
});

test('CIFIX76 OPSQ rejects relabelled capture provenance and damaged captures', () => {
  const fixtures = captures();
  const currentHash = createHash('sha256').update(sourceFiles.map(read).join('\n')).digest('hex');
  for (const name of ['after_t3', 'after_t1']) fixtures[name].sourceHash = currentHash;
  assert.throws(() => groundOracle(fixtures), {code: 'ERR_ASSERTION'}, 'A source rewrite is not a new capture');
  const shadow = captures();
  shadow.after_t3.paving[0].castShadow = true;
  assert.throws(() => groundOracle(shadow), /C6/, 'C1–C8 checks still run after provenance');
  const missing = captures();
  missing.after_t1.scan.missing.push('missing_surface');
  assert.throws(() => groundOracle(missing), {code: 'ERR_ASSERTION'});
});

const marketTitle = 'RG4d market sign text is proven; every residual belongs to a numeric/object argument';
const theatreTitle = 'RG4d theatre text arguments clear; numeric/object diagnostics retain their meaning';
function interiorOracle(title, sources = {}, changeContext = context => context) {
  const source = file => sources[file] ?? read(file);
  return oracle('tests/pages/rg4d_ui_text.test.mjs', title, {
    assert, read: source, assertStage, stageExpected, rules:stageRules(source,root),
    fixture: file => JSON.parse(read('tests/pages/fixtures/rg4d/' + file)),
    classify: file => changeContext(classifySourceText({path: file, source: source(file), publicPlaces,modules:stageRules(source,root).sourceModules})),
  });
}
const dropUnknown = context => ({...context, signs: context.signs.some(s=>s.unknown)
  ? context.signs.filter(s=>!s.unknown)
  : [...context.signs,{unknown:true,start:0,end:1,reason:'additional refusal'}]});

test('CIFIX76 market oracle accepts R1s and catches missing or additional refusals', () => {
  interiorOracle(marketTitle);
  assert.throws(() => interiorOracle(marketTitle, {}, dropUnknown), {code: 'ERR_ASSERTION'});
  const file = 'js/interior/special/chosat.js', source = read(file);
  assert.ok(source.includes('[1.5,.35]'));
  assert.throws(() => interiorOracle(marketTitle, {[file]: source.replace('[1.5,.35]', '[external,.35]')}),
    {code: 'ERR_ASSERTION'});
});

test('CIFIX76 theatre oracle accepts R1s and catches missing or additional refusals', () => {
  interiorOracle(theatreTitle);
  assert.throws(() => interiorOracle(theatreTitle, {}, dropUnknown), {code: 'ERR_ASSERTION'});
  const file = 'js/interior/special/nhahat.js', source = read(file);
  assert.ok(source.includes('[.22,.22]'));
  assert.throws(() => interiorOracle(theatreTitle, {[file]: source.replace('[.22,.22]', '[external,.22]')}),
    {code: 'ERR_ASSERTION'});
});

test('CIFIX76 the SAME interior callbacks admit clean content and refuse text, brand and geometry mutations',()=>{
  for(const [file,title]of [['js/interior/special/chosat.js',marketTitle],['js/interior/special/nhahat.js',theatreTitle]]){
    const clean=cleanStageControl(file);
    interiorOracle(title,{[file]:clean});
    for(const mutation of [
      "\nctx.fillText(externalText,0,0);",
      "\nctx.fillText('NQSCHOOL',0,0);",
      "\nkit.sign(externalText,[external,1.5,0],[1.5,.35]);",
    ])assert.throws(()=>interiorOracle(title,{[file]:clean+mutation}),{code:'ERR_ASSERTION'},file+mutation);
  }
});
