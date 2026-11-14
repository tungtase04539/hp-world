await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');
const {checkGround} = await import('../../tools/qa/opsq_ground_check.mjs');
const {classifySourceText, publicPlacesFromSources, createSourceModules} = await import('../../tools/source_text_context.mjs');

const {compileRules,checkContent,releaseText,selectFiles,parseSignBaseline}=await import('../../tools/build_pages.mjs');
const {execFileSync}=await import('node:child_process');
const {BRAND_WATCH}=await import('../../js/brands.js');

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

const captureNames = ['base_t3', 'after_t3', 'after_t1'];
const captures = () => Object.fromEntries(captureNames.map(name =>
  [name, JSON.parse(read(`tests/fixtures/opsq/${name}.json`))]));
const sourceFiles = ['js/world.js', 'js/foot_surface.js', 'js/lm/quanhoa.js'];
const groundTitle = 'OPSQ actual T3/T1 captures pass C1–C8 and preserve the same open paving tops';
function groundOracle(fixtures = captures(), sources = {}) {
  return oracle('tests/opsq_square_ground.test.mjs', groundTitle, {
    assert, createHash, checkGround,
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
function interiorOracle(title, sources = {}) {
  const source = file => sources[file] ?? read(file);
  const rules=compileRules(JSON.parse(read('tools/pages_manifest.json')));
  rules.publicPlaces=publicPlaces;
  rules.signBaseline=parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
  const paths=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:30000}).trim().split('\n');
  const modules=new Set(selectFiles([...new Set(paths)],rules).files.filter(p=>/\.(?:m?js|html)$/.test(p)));
  rules.sourceModules=createSourceModules({list:()=>modules,read:p=>modules.has(p)?source(p):null});
  return oracle('tests/pages/rg4d_ui_text.test.mjs', title, {
    assert, read: source,
    errors:file=>checkContent(file,releaseText(file,source(file)).check,rules,source(file)).errors,
    classify: file => classifySourceText({path: file, source: source(file), publicPlaces,modules:rules.sourceModules}),
  });
}

test('CIFIX76 market oracle accepts clean text and rejects unknown text, brands and geometry', () => {
  interiorOracle(marketTitle);
  const file='js/interior/special/chosat.js',source=read(file),token=BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t));
  assert.ok(token);
  for(const bad of ["kit.sign(externalText,[1,2,3],[1.5,.35]);",'kit.sign('+JSON.stringify(token)+',[1,2,3],[1.5,.35]);',"kit.sign('Khu 1A',[external,2,3],[1.5,.35]);"]){
    assert.throws(()=>interiorOracle(marketTitle,{[file]:source+'\n'+bad}),{code:'ERR_ASSERTION'},bad);
  }
});

test('CIFIX76 theatre oracle accepts clean text and rejects unknown text, brands and geometry', () => {
  interiorOracle(theatreTitle);
  const file='js/interior/special/nhahat.js',source=read(file),token=BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t));
  assert.ok(token);
  for(const bad of ["kit.sign(externalText,[1,2,3],[.22,.22]);",'kit.sign('+JSON.stringify(token)+',[1,2,3],[.22,.22]);',"kit.sign('A',[external,2,3],[.22,.22]);"]){
    assert.throws(()=>interiorOracle(theatreTitle,{[file]:source+'\n'+bad}),{code:'ERR_ASSERTION'},bad);
  }
});
