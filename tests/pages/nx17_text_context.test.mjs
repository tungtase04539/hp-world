import test from 'node:test';
import assert from 'node:assert/strict';
import {compileRules, checkContent, signFindings} from '../../tools/build_pages.mjs';

// These imports already exist on BASE: the red check measures classification.
test('NX17 UI and diagnostic text is not signage', () => {
  const rules = compileRules({include: [{glob: 'js/**/*.js'}]});
  const sources = [
    "const option=document.createElement('option'); option.textContent='120 FPS';",
    "throw new Error(path+': HTTP '+status);",
  ];
  assert.deepEqual(sources.map(source => ({fresh: signFindings('js/nx17.js',source,rules).fresh,
    errors: checkContent('js/nx17.js',source,rules).errors})), sources.map(() => ({fresh:[],errors:[]})));
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {planBuild, signLikeLiterals, signCallLiterals, signHash, nextSignBaseline} from '../../tools/build_pages.mjs';
import {brandHits, contextHits, scanBrandText, lineHash, validateAllowlist} from '../../tools/ci_brand_grep.mjs';
import {BRAND_WATCH} from '../../js/brands.js';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const rules = () => compileRules({include: [{glob: 'js/**/*.js'}]});
const classify = async source => (await import('../../tools/source_text_context.mjs')).classifySourceText({path: 'js/nx17.js', source});
const allowed = JSON.parse(read('tools/data/brand_grep_allow.json'));
const device = allowed.find(e => e.category === 'platform' && /device name in benchmark/i.test(e.reason)).token;
const distinctive = BRAND_WATCH.find(t => /^[A-Z]{4,}$/.test(t) && contextHits(`const ${t}_MARK=1; const r=/${t}/; // ${t}`, brandHits).hits.length === 3);
assert.ok(device && distinctive && brandHits(device).length && brandHits(distinctive).length);
const token = JSON.stringify(distinctive);
const refused = (source, r = rules(), file = 'js/nx17.js') => assert.ok(checkContent(file, source, r).errors.length, source);
const accepted = (source, r = rules(), file = 'js/nx17.js') => assert.deepEqual(checkContent(file, source, r).errors, [], source);

// All subprocesses are bounded, and nested node --test must run actual tests.
function child(command, args, cwd = ROOT) {
  const env = {...process.env}; delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(command, args, {cwd, env, encoding: 'utf8', timeout: 25000, maxBuffer: 16 * 1024 * 1024});
  assert.ifError(r.error); assert.equal(r.status, 0, r.stdout + r.stderr);
  if (command === process.execPath && args.includes('--test')) assert.match(r.stdout, /# tests [1-9]\d*/);
  return r.stdout.trim();
}
function fixture(t) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'nx17-'));
  t.after(() => fs.rmSync(repo, {recursive: true, force: true}));
  const git = (...args) => child('git', ['-C', repo, ...args]);
  const write = (file, source) => { fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true}); fs.writeFileSync(path.join(repo, file), source); };
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'fixture'); return git('rev-parse', 'HEAD'); };
  git('init', '-q'); git('config', 'user.name', 'fixture'); git('config', 'user.email', 'fixture@example.invalid');
  write('storage.txt', 'empty storage\n'); const storage = commit();
  write('tools/pages_manifest.json', JSON.stringify({include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}], exclude: [{glob: 'js/landmarks.js'}]}));
  write('index.html', '<!doctype html><title>fixture</title>');
  write('js/assets.js', `const ASSETS_SHA = '${storage}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  write('js/glbparts.js', 'export const GLB_PART_BYTES = 1000;');
  write('js/world.js', 'export const W=0;'); write('js/vehicles.js', 'export const V=0;');
  write('js/x.js', "const option=document.createElement('option');option.textContent='120 FPS';throw Error(path+': HTTP '+status);");
  write('tools/data/brand_grep_allow.json', '[]');
  return {repo, git, write, commit, plan: (commit = 'HEAD') => planBuild({repo, commit, date: new Date('2026-11-08T00:00:00Z')})};
}

test('NX17 spans prove sinks, aliases and constants; sign reuse has priority', async () => {
  const positives = [
    ["const option=document.createElement('option'); option.textContent='120 FPS';", 'ui-option'],
    ["const text=['120 FPS'];const labels={hint:text[0]};const option=document.createElement('option');const alias=option;alias.textContent=labels.hint;", 'ui-option'],
    ["const text='120 '+'FPS';const option=document.createElement('option');option.textContent=`${text}`;", 'ui-option'],
    ["const hud=document.getElementById('fps-hud');hud.textContent='120 FPS';", 'ui-hud'],
    ["const hint=document.createElement('kbd');hint.textContent='PRESS Q';", 'control-hint'],
    ["const hud=document.createElement('canvas');hud.id='hud';const ctx=hud.getContext('2d');ctx.fillText('120 FPS',0,0);", 'ui-hud'],
    ["const message=': HTTP ';throw new Error(path+message+status);", 'diagnostic'],
    ["const message=`: HTTP ${status}`;throw Error(message);", 'diagnostic'],
    ["const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d','M 0 0 L 2 3 Z');", 'svg-path'],
    ["const words=Object.freeze(['CIVIC PREFIX']);const starts=(word,words)=>words.some(w=>word.startsWith(w));starts(word,words);", 'classification-data'],
  ];
  for (const [source, context] of positives) {
    accepted(source);
    const result = await classify(source), evidence = result.records.filter(r => r.context === context && r.nonSign);
    assert.ok(evidence.length, source);
    for (const r of evidence) { assert.ok(r.end > r.start && r.line > 0 && r.column > 0 && r.reason && r.sinks.length); assert.ok(source.slice(r.start, r.end).length); }
    const label = evidence.find(r => /\p{L}/u.test(r.text));
    refused(source + `drawSign(${JSON.stringify(label.text)});`);
  }
  for (const source of [
    "const text='120 FPS';const option=document.createElement('option');option.textContent=text;drawSign(text);",
    "const option=document.createElement('option');option.textContent='120 FPS';const alias=option;drawSign(alias.textContent);",
    "const message=': HTTP ';throw Error(message);drawSign(message);",
    "const data={technical:'120 FPS'};const alias=data;drawSign(alias.technical);",
  ]) { refused(source); const r = await classify(source); assert.ok(r.signs.length); assert.ok(r.records.some(r => r.context === 'sign' && !r.nonSign)); }
});

test('NX17 sink bindings cannot be forged by names, shadowing or reassignment', () => {
  const deepAliases = ['const d0=document;', ...Array.from({length:70}, (_, i) => `const d${i+1}=d${i};`)].join('');
  refused(deepAliases + "d70.createElement=drawSign;const option=document.createElement('option');option.textContent='120 FPS';");
  const sharedAliases = ['const d0=document;', ...Array.from({length:16}, (_, i) => `const d${i+1}=[d${i},d${i}];`)].join('');
  refused(sharedAliases + "unknownConsumer(d16);const option=document.createElement('option');option.textContent='120 FPS';");
  for (const source of [
    "option.textContent='120 FPS';",
    "function f(option){option.textContent='120 FPS';}",
    "const option={};option.textContent='120 FPS';",
    "let option=document.createElement('option');option={};option.textContent='120 FPS';",
    "let option=document.createElement('option');const alias=option;option=other;alias.textContent='120 FPS';",
    "const document={createElement:()=>({})};const option=document.createElement('option');option.textContent='120 FPS';",
    "const doc=document;doc.createElement=()=>({});const option=document.createElement('option');option.textContent='120 FPS';",
    "const doc=document;doc[method]=()=>({});const option=document.createElement('option');option.textContent='120 FPS';",
    "let doc=document;doc.createElement=drawSign;doc=other;const option=document.createElement('option');option.textContent='120 FPS';",
    "let doc=other;doc=document;doc.createElement=drawSign;const option=document.createElement('option');option.textContent='120 FPS';",
    "const holder={doc:document};holder.doc.createElement=drawSign;const option=document.createElement('option');option.textContent='120 FPS';",
    "globalThis.document={createElement:()=>({})};const option=document.createElement('option');option.textContent='120 FPS';",
    "globalThis.Error=drawSign;throw new Error(': HTTP');",
    "const scope=globalThis;scope.Error=drawSign;throw Error(': HTTP');",
    "let scope=globalThis;scope.Error=drawSign;scope=other;throw Error(': HTTP');",
    "const holder=[globalThis];holder[0].Error=drawSign;throw Error(': HTTP');",
    "const option=document.createElement('option');unknownConsumer(option);option.textContent='120 FPS';",
    "const option=document.createElement('option');unknownConsumer({element:option});option.textContent='120 FPS';",
    "const option=document.createElement('option');const select=document.createElement('select');select.append=drawSign;select.append(option);option.textContent='120 FPS';",
    "const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute=drawSign;p.setAttribute('d','M 0 0 L 2 3 Z');",
    "const hud=document.createElement('canvas');if(flag)hud.id='hud';const ctx=hud.getContext('2d');ctx.fillText('120 FPS',0,0);",
    "const hud=document.createElement('canvas');hud.id='hud';hud.id=unknown;const ctx=hud.getContext('2d');ctx.fillText('120 FPS',0,0);",
    "const hud=document.createElement('canvas');hud.id='hud';const ctx=hud.getContext('2d');ctx.fillText=drawSign;ctx.fillText('120 FPS',0,0);",
    "const hud=document.createElement('canvas');hud.id='hud';const ctx=hud.getContext('2d');const alias=ctx;alias.strokeText=drawSign;ctx.strokeText('120 FPS',0,0);",
    "const hud=document.createElement('canvas');hud.id='hud';hud.getContext=()=>({fillText:drawSign});const ctx=hud.getContext('2d');ctx.fillText('120 FPS',0,0);",
    "const hud=document.createElement('canvas');hud.id='hud';const ctx=hud.getContext('2d');unknownConsumer(ctx);ctx.fillText('120 FPS',0,0);",
    "const hud=document.createElement('canvas');hud.id='hud';const ctx=hud.getContext('webgl');ctx.fillText('120 FPS',0,0);",
    "const createElement=document.createElement;const option=createElement('option');option.textContent='120 FPS';",
    "const {createElement}=document;const option=createElement('option');option.textContent='120 FPS';",
    "const Error=t=>drawSign(t);throw new Error(': HTTP');",
    "function Error(t){drawSign(t);}throw Error(': HTTP');",
    "function f(Error){throw Error(': HTTP');}",
    "let Fail=Error;Fail=drawSign;throw Fail(': HTTP');",
    "Error=drawSign;throw Error(': HTTP');",
    "const word={startsWith:drawSign};const words=['120 FPS'];words.some(w=>word.startsWith(w));",
    "const words=['120 FPS'];words.some(w=>unknown.startsWith(w));",
    "const words=['120 FPS'];const starts=(word,words)=>words.some(w=>word.startsWith(w));starts({startsWith:drawSign},words);",
    "const note={name:'120 FPS',technical:': HTTP'};drawSign(note.name);",
  ]) refused(source);
});

test('NX17 signs follow local constants, arrays, objects, aliases and templates', async () => {
  for (const source of [
    "drawSign('Unknown Studio');",
    "const label='Unknown Studio';const alias=label;drawSign(alias);",
    "const labels=['Unknown Studio'];const other=labels;drawSign(other[0]);",
    "const data={note:'Unknown Studio'};const alias=data;drawBoard(alias.note);",
    "const {note}={note:'Unknown Studio'};drawBanner(note);",
    "const [label]=['Unknown Studio'];drawBand(label);",
    "const prefix='Unknown ';const name=prefix+'Studio';drawSign(name);",
    "const part='Unknown';drawSign(`${part} Studio`);",
    "const render=drawSign;render('Unknown Studio');",
    "const methods={render:drawSign};const m=methods;m.render('Unknown Studio');",
    "const [render]=[drawSign];render('Unknown Studio');",
    "const {render}={render:drawSign};render('Unknown Studio');",
    "const text='Unknown Studio';const render=ctx.fillText;render(text,0,0);",
    "const text='Unknown Studio';const render=ctx.strokeText;render(text,0,0);",
    "let render=drawSign;render=drawBoard;render('Unknown Studio');",
    "const renders=[drawSign];renders[index]('Unknown Studio');",
    "const renders={paint:unbound};renders.paint=drawSign;renders.paint('Unknown Studio');",
    "function render(t){drawSign(t);}render('Unknown Studio');",
    "ctx.fillText('Unknown Studio',0,0);",
    "ctx.strokeText('Unknown Studio',0,0);",
    "const SHOP_SIGNS=[[0,0,0,'Unknown Studio']];",
    "const rows=[[0,0,0,'Unknown Studio']];const SHOP_SIGNS=rows;",
    "const SHOP_SIGNS=[[0,0,0,'CÀ PHÊ']];const alias=SHOP_SIGNS;alias[0][3]=external;",
    "let SHOP_SIGNS=[[0,0,0,'CÀ PHÊ']];SHOP_SIGNS=external;",
  ]) { refused(source); assert.ok((await classify(source)).signs.length, source); }
  accepted("drawSign('CÀ PHÊ');");
  accepted("const rows=[[0,0,0,'CÀ PHÊ']];const SHOP_SIGNS=rows;");
  accepted("function step(value){return Math.sign(value.current-value.target);}step(state);step(next);");
  refused("Math.sign=drawSign;function step(value){return Math.sign(value);}step(external);");
});

test('NX17 unknown, branch, computed, escaped and malformed inputs fail closed', async () => {
  for (const source of [
    'drawSign(dynamic);', 'drawSign(`Khu ${name}`);',
    "let s='CÀ PHÊ';if(flag)s=external;drawSign(s);",
    "const labels={text:'CÀ PHÊ'};const alias=labels;alias.text=external;drawSign(labels.text);",
    "drawSign('C\\u00c0 PHÊ');", "const text='120 FPS';drawSign(text.toUpperCase());",
    "const option=document.createElement('option');if(flag)option.textContent='CÀ PHÊ';drawSign(option.textContent);",
    "const option=document.createElement('option');option.textContent='120 FPS'; const broken = ;",
  ]) {
    refused(source);
    const r = await classify(source); assert.ok(r.errors.length || r.signs.some(s => s.unknown), source);
    for (const r2 of [...r.errors, ...r.signs.filter(s => s.unknown)]) assert.ok(r2.line && r2.column && r2.reason);
  }
});

test('NX17 finite generic branches and table reads follow the TXP2 literal policy', async () => {
  for (const source of [
    'drawSign(flag ? "CÀ PHÊ" : "PHỞ");',
    "const labels=['CÀ PHÊ'];drawSign(labels[i]);",
  ]) {
    accepted(source);
    assert.ok((await classify(source)).signs.every(s => !s.unknown && s.reason === 'Finite literal set'));
  }
  for (const source of [
    'drawSign(flag ? "CÀ PHÊ" : external);',
    `drawSign(flag ? "CÀ PHÊ" : ${token});`,
    'let label=flag ? "CÀ PHÊ" : "PHỞ";drawSign(label);label=external;',
    "const labels=['CÀ PHÊ',external];drawSign(labels[i]);",
    `const labels=['CÀ PHÊ',${token}];drawSign(labels[i]);`,
    "const labels=['CÀ PHÊ'];drawSign(labels[i]);labels.push(external);",
  ]) refused(source);
});

test('NX17 HTML inline JS, text, attributes and SVG paths require explicit proof', async () => {
  const {classifySourceText} = await import('../../tools/source_text_context.mjs');
  for (const source of [
    '<!doctype html><select><option>120 FPS</option></select>',
    '<div id="hud" aria-label="120 FPS">120 FPS</div>',
    '<kbd title="PRESS Q">PRESS Q</kbd>',
    '<svg><path d="M 0 0 L 2 3 Z"/></svg>',
    '<script>const option=document.createElement("option");option.textContent="120 FPS";throw Error(path+": HTTP "+status);</script>',
  ]) {
    accepted(source, rules(), 'fixture.html');
    const r=classifySourceText({path:'fixture.html',source}); assert.equal(r.errors.length,0); assert.ok(r.records.some(r=>r.nonSign));
    refused(source + '<script>drawSign("120 FPS");</script>', rules(), 'fixture.html');
  }
  for (const source of [
    '<div>UNKNOWN STUDIO</div>', '<div title="UNKNOWN STUDIO"></div>',
    '<script>drawSign("Unknown Studio");</script>', '<div onclick="drawSign(unknown)"></div>',
    '<select><option>120 FPS</select>', '<script>const x=;</script>', '<option title="unterminated>',
    '<script>const Error=drawSign;</script><script>throw Error(": HTTP");</script>',
    '<script>document.createElement=drawSign;</script><script>const option=document.createElement("option");option.textContent="120 FPS";</script>',
    '<svg><path d="M 0 0 L WORD Z"/></svg>', '<option onclick="drawSign(&quot;CÀ PHÊ&quot;)">120 FPS</option>',
  ]) refused(source,rules(),'fixture.html');
});

test('NX17 brand UI, standalone comments, identifiers and regexes retain raw coverage', () => {
  for (const source of [
    `const option=document.createElement('option');option.textContent=${token};`,
    `const hud=document.getElementById('hud');hud.textContent=${token};`,
    `throw Error(${token});`, `const note={technical:${token}};`,
    `drawSign(${token});`, `// ${distinctive}`, `const ${distinctive}_MARK=1;`, `const r=/${distinctive}/;`,
  ]) assert.ok(scanBrandText('js/nx17.js',source).hits.length, source);
  assert.ok(brandHits(distinctive).length);
  assert.equal(contextHits(`// ${distinctive}`,brandHits).hits.length,1);
  assert.ok(scanBrandText('fixture.html',`<option>${distinctive}</option>`).hits.length);
  const short=BRAND_WATCH.find(t=>/^[A-Z]{2,3}$/.test(t)&&contextHits(JSON.stringify(t),brandHits).hits.length);
  for(const source of [`<option>${short}</option>`,`<!-- ${short} -->`,`<div>owner's hint</div><script>// ${short}</script>`]) assert.ok(scanBrandText('fixture.html',source).hits.length);
  const encoded=[...distinctive].map(c=>'&#'+c.codePointAt(0)+';').join('');
  assert.ok(scanBrandText('fixture.html',`<option>${encoded}</option>`).hits.length);
  assert.ok(scanBrandText('js/nx17.js',`const option=document.createElement('option');option.textContent=${token};`,[],{publicPlaces:new Set(['Other Place'])}).hits.length);
});

test('NX17 technical rule and calibration collisions have narrow evidence and sign twins', async () => {
  const {classifySourceText} = await import('../../tools/source_text_context.mjs');
  const horizon=read('js/gfx/lod/horizon_data.js'), profile=read('js/gfx/profile.js');
  const raw=contextHits(horizon,brandHits).hits;
  const literal=(await classify(horizon)).records.find(r=>r.context==='technical-rule');
  assert.ok(literal && raw.some(h=>h.index>=literal.start&&h.index<literal.end));
  assert.equal(scanBrandText('js/gfx/lod/horizon_data.js',horizon).hits.length,0);
  const proof=scanBrandText('js/gfx/lod/horizon_data.js',horizon).skipped.find(r=>r.context==='technical-rule');
  assert.match(proof.reason,/Non-commercial.*occupancy/);
  const horizonTwin=horizon+'\ndrawSign(HLOD_DATA.nightRules.f11_estate.windowLit);';
  assert.ok(scanBrandText('js/gfx/lod/horizon_data.js',horizonTwin).hits.length);
  refused(horizonTwin);
  const lone=JSON.stringify(raw[0].token);
  assert.ok(scanBrandText('js/nx17.js',`const note=${lone};`).hits.length);
  assert.ok(scanBrandText('js/nx17.js',`// ${raw[0].token}`).hits.length);
  assert.ok(scanBrandText('js/nx17.js',`const HLOD_DATA={note:${JSON.stringify(literal.text)}};`).hits.length);
  assert.ok(scanBrandText('js/gfx/lod/horizon_data.js',horizon+'\nexternalRenderer(HLOD_DATA.nightRules.f11_estate.windowLit);').hits.length);
  const changed=horizon.replace(literal.text,literal.text+' shop');
  assert.ok(scanBrandText('js/gfx/lod/horizon_data.js',changed).hits.length);
  const profileHit=contextHits(profile,brandHits).hits;
  assert.equal(profileHit.length,1); assert.equal(profileHit[0].token.toLowerCase(),device.toLowerCase());
  const calibration=classifySourceText({source:profile,calibrationDevices:[device]}).records.find(r=>r.context==='device-calibration');
  assert.ok(calibration?.nonCommercial); assert.match(calibration.reason,/Non-commercial.*numeric score threshold/);
  assert.equal(scanBrandText('js/gfx/profile.js',profile).hits.length,0);
  const profileTwin=profile+'\ndrawSign(T2M_SCORE_MIN);';
  assert.ok(scanBrandText('js/gfx/profile.js',profileTwin).hits.length);
  refused(profileTwin);
  for (const source of [
    `// ${device}`, `// PROVISIONAL: XH0 calibrates on the owner's ${device}`,
    profile.replace('candidate.score >= T2M_SCORE_MIN','candidate.score >= 0'),
    profile.replace('IOS_T2M_ALLOWED = false','IOS_T2M_ALLOWED = true'),
    profile.replace('T2M_SCORE_MIN = 1','T2M_SCORE_MIN = "120 FPS"'),
  ]) assert.ok(scanBrandText('js/gfx/profile.js',source).hits.length);
});

test('NX17 actual source positives and reroutes preserve per-file source coverage', async () => {
  const {publicPlacesFromSources}=await import('../../tools/source_text_context.mjs');
  const publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
  const r={...rules(),publicPlaces};
  for (const [file,oldText,tail] of [
    ['js/gfx/index.js','120 FPS',"drawSign('120 FPS');"],
    ['js/gfx/kits/runtime.js',': HTTP',"drawSign(': HTTP');"],
    ['js/gfx/light/spill.js','ỦY BAN','drawSign(EXCLUDED_SHOP_WORDS[1]);'],
  ]) {
    const source=read(file); assert.ok(signLikeLiterals(source).includes(oldText));
    assert.ok(!signFindings(file,source,r).fresh.includes(oldText),file);
    if (file.endsWith('runtime.js')) assert.equal((await classify(source)).signs.length,0,'Numeric intrinsic calls in local functions are not signage');
    assert.ok(signFindings(file,source+tail,r).fresh.includes(oldText),file);
    assert.ok(checkContent(file,source+tail,r).errors.length,file);
    if (file.endsWith('spill.js')) for(const text of ['ỦY BAN','TRƯỜNG','ĐỀN','ĐÌNH','NHÀ THỜ','BẾN','CẢNG']) {
      const twin=source+`drawSign(${JSON.stringify(text)});`;
      assert.ok(signFindings(file,twin,r).fresh.includes(text)); refused(twin,r,file);
    }
  }
  for(const [file,text] of [['js/interior/special/chosat.js','CHỢ SẮT'],['js/interior/special/nhahat.js','NHÀ HÁT LỚN']]) {
    const source=read(file); assert.ok(signLikeLiterals(source).includes(text));
    assert.ok(!signFindings(file,source,r).fresh.includes(text),file);
    assert.ok(signFindings(file,source.replaceAll(text,text+'X'),r).fresh.includes(text+'X'));
  }
});

test('NX17 public names use exact catalogue selectors with conservative pure defaults', async () => {
  const {publicPlacesFromSources,normalizePlace}=await import('../../tools/source_text_context.mjs');
  const publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
  assert.ok(publicPlaces.has('NHÀ HÁT LỚN')); assert.ok(publicPlaces.has('CHỢ SẮT'));
  assert.equal(normalizePlace('  Nhà   hát lớn '.normalize('NFD')),'NHÀ HÁT LỚN');
  const r={...rules(),publicPlaces};
  for (const text of ['Nhà hát lớn','chợ sắt','NHÀ HÁT LỚN','Nhà   hát lớn'.normalize('NFD'),'CÀ PHÊ']) accepted(`drawSign(${JSON.stringify(text)});`,r);
  for (const text of ['Nhà hát lớn X','HÁT LỚN','Chợ Sắt Studio','Chợ Sắ','Chợ SắtX']) refused(`drawSign(${JSON.stringify(text)});`,r);
  refused("drawSign('Nhà hát lớn');"); // no import-time catalogue IO in pure defaults
  const inputs={landmarkSigns:"export const LANDMARK_SIGNS=new Set(['Public Hall']);",landmarks:"throw new Error('must never execute');export const LANDMARKS=[{name:{vi:'Civic Museum'},text:{vi:'Unknown Story'},title:'Unknown Title'}];",soIndex:JSON.stringify({rows:[{page:'cong_trinh',unlockKind:'place',title:{vi:'Civic Park'}},{page:'story',unlockKind:'place',title:{vi:'Unknown Story'}},{page:'cong_trinh',unlockKind:'other',title:{vi:'Unknown Title'}}]})};
  const exact=publicPlacesFromSources(inputs);
  assert.deepEqual([...exact].sort(),['CIVIC MUSEUM','CIVIC PARK','PUBLIC HALL']);
  assert.throws(()=>publicPlacesFromSources({landmarkSigns:'export const LANDMARK_SIGNS=external;'}),/selector/);
  assert.throws(()=>publicPlacesFromSources({landmarks:'export const LANDMARKS=[{name:external}];'}),/selector/);
});

test('NX17 selected commit A and B own catalogues; dirty source and catalogues cannot change either plan', t => {
  const f=fixture(t);
  const catalogues=(hall)=>{
    f.write('tools/pano_loop/sign_generic.mjs',`export const LANDMARK_SIGNS=new Set(${JSON.stringify(hall?['GA HẢI PHÒNG']:[])});`);
    f.write('js/landmarks.js',`export const LANDMARKS=${JSON.stringify(hall?[{name:{vi:'Civic Hall'}}]:[])};`);
    f.write('content/v2/so_index.json',JSON.stringify({rows:hall?[{id:'so.cong_trinh.ct01',page:'cong_trinh',unlockKind:'place',title:{vi:'Nhà hát lớn'}},{id:'so.cong_trinh.ct15',page:'cong_trinh',unlockKind:'place',title:{vi:'Chợ Sắt'}}]:[]}));
  };
  catalogues(true);
  const source="const option=document.createElement('option');option.textContent='120 FPS';throw Error(path+': HTTP '+status);drawSign('Nhà hát lớn');drawSign('Chợ Sắt');drawSign('Civic Hall');drawSign('GA HẢI PHÒNG');";
  f.write('js/x.js',source);const a=f.commit(),pa=f.plan(a);assert.deepEqual(pa.errors,[]);
  catalogues(false);const b=f.commit(),pb=f.plan(b);assert.ok(pb.errors.some(e=>/biển hiệu/.test(e)));
  for(const text of ['Nhà hát lớn','Chợ Sắt','Civic Hall','GA HẢI PHÒNG']) assert.ok(pb.signLiterals['js/x.js'].includes(text),text);
  catalogues(true);f.write('js/x.js',`drawSign(${token});`);f.write('tools/data/brand_grep_allow.json',JSON.stringify([{file:'js/x.js',token:distinctive,category:'platform',reason:'dirty input',line_sha256:lineHash(`drawSign(${token});`)}]));
  assert.deepEqual(f.plan(a).errors,pa.errors); assert.deepEqual(f.plan(b).errors,pb.errors);
  assert.equal(f.plan(a).sha,a);assert.equal(f.plan(b).sha,b);
  const probe="import {planBuild} from "+JSON.stringify(path.join(ROOT,'tools/build_pages.mjs'))+";const p=planBuild({repo:process.argv[1],commit:process.argv[2]});console.log(JSON.stringify({sha:p.sha,errors:p.errors}));";
  const childPlan=JSON.parse(child(process.execPath,['--input-type=module','-e',probe,f.repo,b]));
  assert.equal(childPlan.sha,b);assert.deepEqual(childPlan.errors,pb.errors);
  t.diagnostic(JSON.stringify({snapshotA:a,snapshotB:b,errorsA:pa.errors,errorsB:pb.errors,dirtyInputsIgnored:true,externalAssets:0}));
});

test('NX17 line hash exceptions stay exact, stale, scoped and shrink-only', t => {
  const file='js/x.js', source=`const help=${token};`;
  const entry={file,token:distinctive,category:'platform',reason:'one exact fixture line',line_sha256:lineHash(source)};
  validateAllowlist([entry]);
  assert.equal(scanBrandText(file,source,[entry]).hits.length,0);
  assert.ok(scanBrandText(file,source+' // edited',[entry]).hits.length);
  assert.ok(scanBrandText(file,source+'\n'+source,[entry]).seen.has(entry)); // identical lines retain historical hash semantics
  assert.equal(scanBrandText(file,source+'\n'+source+' // other',[entry]).hits.length,1);
  assert.equal(scanBrandText('js/other.js',source,[entry]).hits.length,1);
  const f=fixture(t);f.write('js/x.js',source);f.write('tools/data/brand_grep_allow.json',JSON.stringify([entry]));f.commit();assert.deepEqual(f.plan().errors,[]);
  f.write('js/x.js',source+' // changed');f.commit();const stale=f.plan();
  assert.ok(stale.errors.some(e=>/stale allowlist entry/.test(e)));assert.ok(stale.errors.some(e=>e.startsWith('brand: js/x.js:1:')));
  assert.deepEqual(nextSignBaseline({files:{[file]:[signHash('OLD LABEL')]}},{[file]:['OLD LABEL','NEW LABEL']}),{[file]:[signHash('OLD LABEL')]});
});

test('NX17 raw helpers, legacy result shapes and non-text gates stay conservative', () => {
  assert.deepEqual(signLikeLiterals("const x='120 FPS';"),['120 FPS']);
  assert.deepEqual(signCallLiterals("drawSign('Unknown Studio');"),['Unknown Studio']);
  assert.deepEqual(Object.keys(signFindings('js/x.js',"const x='UNKNOWN STUDIO';",rules())).sort(),['fresh','known']);
  assert.deepEqual(Object.keys(scanBrandText('js/x.js','const x=1;')).sort(),['allowed','hits','seen','skipped','state']);
  const source="const option=document.createElement('option');option.textContent='UNKNOWN STUDIO';const label='UNKNOWN STUDIO';";
  refused(source); // relief is occurrence-based
  refused("const note='Street View';");
});

test('NX17 Provides source matches and behavior APIs exist', async () => {
  const module=await import('../../tools/source_text_context.mjs');
  for(const [file,pattern,name] of [
    ['tools/source_text_context.mjs',/export function classifySourceText\(/,'classifySourceText'],
    ['tools/build_pages.mjs',/export function signFindings\(/,'signFindings'],
    ['tools/ci_brand_grep.mjs',/export function scanBrandText\(/,'scanBrandText'],
  ]) { assert.match(read(file),pattern); if(name==='classifySourceText')assert.equal(typeof module[name],'function'); }
  const sample="const option=document.createElement('option');option.textContent='120 FPS';";
  const probe=`import fs from 'node:fs';const m=await import(${JSON.stringify(path.join(ROOT,'tools/source_text_context.mjs'))});for(const k of ['readFileSync','readdirSync','writeFileSync'])fs[k]=()=>{throw Error('Unexpected IO');};const r=m.classifySourceText({source:${JSON.stringify(sample)}});if(!r.records.some(x=>x.context==='ui-option'))throw Error('missing proof');`;
  child(process.execPath,['--input-type=module','-e',probe]);
  assert.deepEqual(module.classifySourceText({source:"const option=document.createElement('option');option.textContent='120 FPS';"}).errors,[]);
});
