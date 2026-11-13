await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {classifySourceText} = await import('../../tools/source_text_context.mjs');
const {compileRules, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const rules = compileRules({include: [{glob: '**/*'}]});
const file = 'js/nq/txp1_forged.js';
const prefix = "import {contentTable, contentText, drawUiText, userText} from '../shared/ui_text.js';";
const findings = (source, path = file) => checkContent(path, releaseText(path, source).check, rules, source).errors;
const classify = (source, path = file) => classifySourceText({path, source});

test('TXP1 forged content table is refused', () => {
  const source = "import {contentTable, contentText, drawUiText} from '../shared/ui_text.js'; const T = contentTable({t:{vi:X,en:X}}, 'content/nq/visit.json'); export function paint(ctx){drawUiText(ctx, contentText(T,'t','vi'),0,0);}";
  const errors = findings(source);
  assert.ok(errors.some(f => /unproven content table/.test(f)), 'TXP1 forged table accepted: ' + JSON.stringify(errors));
});
test('TXP1 real ui_text module has no source findings', () => {
  const path = 'js/shared/ui_text.js', source = readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  assert.deepEqual(findings(source, path), []);
  assert.deepEqual(classify(source, path).signs.filter(s => s.unknown), []);
});
test('TXP1 source literal cannot enter drawUiText', () => {
  const source = prefix + "drawUiText(ctx,'CÀ PHÊ',0,0);";
  assert.ok(findings(source).some(f => /UI text sink: source text/.test(f)), 'TXP1 literal accepted');
});
test('TXP1 raw userText is refused', () => {
  assert.ok(findings(prefix + 'userText(raw);').some(f => /unmoderated user text/.test(f)), 'TXP1 raw user text accepted');
});

const {default: fs} = await import('node:fs');
const {default: path} = await import('node:path');
const {fileURLToPath} = await import('node:url');
const {spawnSync} = await import('node:child_process');
const brand = await import('../../tools/ci_brand_grep.mjs');
const gate = await import('../../tools/source_text_context.mjs');
const runtime = await import('../../js/shared/ui_text.js');
const {BRAND_WATCH} = await import('../../js/brands.js');
const {sourceInputs, badMints} = await import('./fixtures/txp1/refusals.mjs');
const fixtureDir = new URL('./fixtures/txp1/', import.meta.url);
const root = fileURLToPath(new URL('../../', import.meta.url));
const shared = 'js/shared/ui_text.js';
const realModule = readFileSync(path.join(root, shared), 'utf8');
const apiPrefix = "import V from '../../content/nq/visit.json' with {type:'json'};import {contentTable,loadContentTable,contentText,userText,uiFormat,uiUpper,uiSlice,uiJoin,uiWrap,uiPlain,drawUiText,setUiText} from '../shared/ui_text.js';import {checkBoardText} from '../nq/board/rules.js';import {filterChat} from '../shared/textfilter.js';";
const consumer = 'js/schools/txp1_consumer.js';
function accepted(source, p = consumer) {
  assert.deepEqual(findings(source, p), [], source);
  const c = classify(source, p);
  assert.deepEqual(c.errors, [], source);
  assert.deepEqual(c.signs.filter(s => s.unknown), [], source);
  return c;
}
function rejected(source, reason, p = consumer) {
  const c = classify(source, p);
  assert.deepEqual(c.errors, [], 'No parse-error witness: ' + source);
  const refused = c.signs.filter(s => !reason || s.unknown && s.reason.includes(reason));
  assert.ok(refused.length, source + '\n' + JSON.stringify(c.signs));
  assert.ok(findings(source, p).some(f => !reason || f.includes(reason)), source);
  for (const r of refused) assert.ok(r.line > 0 && r.column > 0 && r.sink.line > 0);
  return c;
}

test('TXP1 NQ09 injected lines retain their computed-member refusal', () => {
  rejected('export function paint(ctx,content){const lines=content.lines;for(let i=0;i<lines.length;i++)ctx.fillText(lines[i],0,0);}', 'Computed member in text flow');
});
test('TXP1 NQ09 API table, wrapping and local label execute the real NFC sink', async () => {
  const p = 'tests/pages/fixtures/txp1/nq09_api.mjs';
  const c = accepted(readFileSync(path.join(root, p), 'utf8'), p);
  assert.equal(c.uiText.contentRefs[0].path, 'content/nq/visit.json');
  const calls = [], ctx = {measureText: t => ({width: [...t].length * 4}), fillText: (...args) => calls.push(args)};
  const {paint} = await import('./fixtures/txp1/nq09_api.mjs');
  paint(ctx);
  const json = JSON.parse(readFileSync(path.join(root, 'content/nq/visit.json'), 'utf8'));
  assert.equal(calls.map(c => c[0]).join(''), json.steps[0].label.vi.normalize('NFC'));
  assert.ok(calls.length > 0);
  for (const [text] of calls) assert.equal(text, text.normalize('NFC'));
});
test('TXP1 NQ19 normalize and forwarder retain unsupported-call refusal', () => {
  rejected("function label(ctx,text){ctx.fillText(String(text).normalize('NFC'),0,0);}export function paint(ctx,text){label(ctx,text);}", 'Unsupported call in text flow');
});
test('TXP1 NQ19 UiText parameter forwarder and uiPlain measurement execute real API', async () => {
  const p = 'tests/pages/fixtures/txp1/nq19_api.mjs';
  accepted(readFileSync(path.join(root, p), 'utf8'), p);
  const {paint} = await import('./fixtures/txp1/nq19_api.mjs');
  const text = runtime.contentText(runtime.contentTable({k:{vi:'A\u0300'}}, 'content/nq/runtime.json'), 'k');
  const drawn = [], measured = [];
  paint({measureText: t => measured.push(t), fillText: t => drawn.push(t)}, text);
  assert.deepEqual(drawn, ['À']); assert.deepEqual(measured, ['À']);
});
for (const [name, expression, before] of sourceInputs) {
  test('TXP1 NX17 ' + name + ' refuses at the UI twin (drawSign accepts finite sets)', () => {
    const sign = before + 'drawSign(' + expression + ');';
    // 13/11 (TXP2): finite literal sets (branch, computed index) are proven at drawSign; the rest stay refused.
    if (name === 'branch' || name === 'computed') {
      const c = classify(sign, consumer);
      assert.deepEqual(c.errors, [], sign);
      assert.deepEqual(c.signs.filter(x => x.unknown), [], sign);
    } else rejected(sign);
    rejected(apiPrefix + before + 'drawUiText(ctx,' + expression + ',0,0);', 'UI text sink: source text');
  });
}
for (const [name, source] of [
  ['plain', 'drawUiText(ctx,uiPlain(t),0,0);'],
  ['helper literal', "function make(){return 'CÀ PHÊ';}drawUiText(ctx,make(),0,0);"],
  ['helper typed', 'function make(){return contentText(T,\'k\');}drawUiText(ctx,make(),0,0);'],
  ['String', 'drawUiText(ctx,String(t),0,0);'],
  ['wrap without const', 'drawUiText(ctx,uiWrap(t,100,measure)[i],0,0);'],
  ['literal container', "const rows={k:'CÀ PHÊ'};drawUiText(ctx,rows.k,0,0);"],
  ['mutated binding', 'let s=t;s=external;drawUiText(ctx,s,0,0);'],
  ['source plus', "drawUiText(ctx,'Khu '+t,0,0);"],
  ['source set', "setUiText(el,'CÀ PHÊ');"],
]) test('TXP1 UI sink refuses ' + name, () => rejected(apiPrefix + source, 'UI text sink: source text'));

test('TXP1 NX17F injected banner keeps refusing contentText and unbound player text', () => {
  rejected(apiPrefix + "export function mount(ui){ui.banner(contentText(T,'k'));}");
  for (const source of [
    'export function mount(ui,session,text){ui.banner(text);session.setAgeBand(text);}',
    "function Banner(text){drawSign(text);}Banner('CHÀO MỪNG TỚI HẢI PHÒNG');",
    "drawSign(document.querySelector('p').textContent);",
  ]) rejected(source);
});
for (const [name, expression, reason, before = ''] of badMints) test('TXP1 mint refusal: ' + name, () => {
  rejected(apiPrefix + before + expression + ';', reason);
});
for (const [name, source] of [
  ['namespace', "import * as ui from '../shared/ui_text.js';"],
  ['re-export', "export {userText} from '../shared/ui_text.js';"],
  ['export all', "export * from '../shared/ui_text.js';"],
  ['dynamic import', "import('../shared/ui_text.js');"],
  ['template import', "import(`../shared/ui_text.js`);"],
  ['constant import', "const modulePath='../shared/ui_text.js';import(modulePath);"],
  ['local re-export', "import {userText} from '../shared/ui_text.js';export {userText};"],
]) test('TXP1 indirect mint: ' + name, () => rejected(source, 'indirect mint'));

test('TXP1 import attributes, paths and bindings prove content tables exactly', () => {
  accepted(apiPrefix + "const T=contentTable(V,'content/nq/visit.json');drawUiText(ctx,contentText(T,'ui.done'),0,0);");
  accepted(apiPrefix + "const T=await loadContentTable('content/nq/visit.json');setUiText(el,contentText(T,'ui.done'));");
  for (const source of [
    apiPrefix.replace(" with {type:'json'}", '') + "contentTable(V,'content/nq/visit.json');",
    apiPrefix.replace("import V from", "import * as V from") + "contentTable(V,'content/nq/visit.json');",
    apiPrefix.replace("../../content/nq/visit.json", "../../content/other/visit.json") + "contentTable(V,'content/nq/visit.json');",
    apiPrefix.replace("../../content/nq/visit.json", "../../../../content/nq/visit.json") + "contentTable(V,'content/nq/visit.json');",
  ]) rejected(source, 'unproven content table');
  accepted("import {contentText as read,drawUiText as draw} from '../shared/../shared/ui_text.js';draw(ctx,read(T,'k'),0,0);");
  rejected("import {drawUiText as draw} from '../shared/ui_text.js';draw(ctx,'CÀ PHÊ',0,0);", 'UI text sink: source text');
});
test('TXP1 source proofs include syntactic local call sites and safe conditional branches', () => {
  for (const input of ['t', 'external', "contentText(T,'k')", 'userText(checkBoardText(raw))', 'uiFormat(t,{n:12})', 'uiUpper(t)', 'uiSlice(t,0,1)', 'uiJoin([t])', 'flag?t:external', 't||external', 'constLines[i]']) {
    accepted(apiPrefix + 'const constLines=uiWrap(t,100,measure);function label(ctx,value){drawUiText(ctx,value,0,0);}label(ctx,' + input + ');');
  }
  for (const [name, expression, before] of sourceInputs) {
    const source = apiPrefix + before + 'function label(ctx,value){drawUiText(ctx,value,0,0);}label(ctx,' + expression + ');';
    const c = rejected(source, 'UI text sink: source text');
    assert.ok(c.signs.some(s => s.unknown && s.via && source.slice(s.start,s.end) === expression), name + ': call-site witness');
  }
  rejected(apiPrefix + "function inner(ctx,t){drawUiText(ctx,t,0,0);}function outer(ctx,t){inner(ctx,t);}outer(ctx,'CÀ PHÊ');", 'UI text sink: source text');
});
test('TXP1 exact private sink relief is restricted to its path and unmodified declaration', () => {
  const c = accepted(realModule, shared);
  assert.equal(c.records.filter(r => r.context === 'ui-provenance-sink').length, 5);
  rejected(realModule, undefined, 'js/other/ui_text.js');
  for (const extra of ["ctx.fillText('Unknown Studio',0,0);", 'ctx.fillText(t.text,0,0);']) rejected(realModule + extra, undefined, shared);
  for (const [name, changed] of [
    ['property', realModule.replaceAll('textOf(t),', 'textOf(t.x),')],
    ['conversion', realModule.replaceAll('textOf(t),', 'textOf(String(t)),')],
    ['assignment', realModule + '\ntextOf=external;'],
    ['const function', realModule.replace('function textOf(t) {', 'const textOf = function(t) {')],
  ]) {assert.notEqual(changed,realModule,name);rejected(changed, undefined, shared);}
});
for (const [name, change] of [
  ['member', 'V.t=raw;'], ['nested alias', 'const A=V.rows;A[0].vi=raw;'],
  ['delete', 'delete V.t;'], ['update', 'V.count++;'], ['array', 'V.rows.push(raw);'],
  ['assign', 'Object.assign(V,{t:raw});'], ['define', "Object.defineProperty(V,'t',{value:raw});"],
  ['reassigned alias', 'let A=V;A=other;A.t=raw;'],
]) test('TXP1 content mutation: ' + name, () => rejected(apiPrefix + change, 'mutated content table'));

test('TXP1 foreign NQ/schools mutations are refused without importing the UI API', () => {
  for (const content of ['nq/visit', 'schools/names']) rejected("import V from '../../content/" + content + ".json' with {type:'json'};V.t=raw;", 'mutated content table', 'js/other/foreign.js');
  accepted("import V from '../../content/other/names.json' with {type:'json'};V.t=raw;", 'js/other/foreign.js');
  rejected(apiPrefix.replace('content/nq/visit.json', 'content/other/names.json') + 'V.t=raw;', 'mutated content table');
});
test('TXP1 moderator pins match, player inputs and audit locations stay explicit', () => {
  assert.deepEqual(gate.UI_TEXT_MODERATORS, runtime.UI_TEXT_MODERATORS);
  const c = accepted(apiPrefix + '\nconst t=userText(checkBoardText(raw,{freeSay,schoolNames}));drawUiText(ctx,t,0,0);setUiText(el,t);');
  assert.equal(c.uiText.userSites[0].moderator, gate.UI_TEXT_MODERATORS[0]);
  assert.deepEqual(c.uiText.sinks.map(s => s.api), ['drawUiText','setUiText']);
  for (const r of [...c.uiText.sinks, ...c.uiText.userSites]) assert.ok(r.line > 0 && r.column > 0);
  accepted(apiPrefix + 'userText(checkBoardText(raw));');
  rejected(apiPrefix + "function checked(raw){return userText(checkBoardText(raw));}checked('Lời nhắn');", 'unmoderated user text');
});

test('TXP1 JSON scan uses only NFC string values and escaped JSON pointers', () => {
  const token = BRAND_WATCH.find(t => /^[A-Z]{4,}$/.test(t) && brand.brandHits(t).length);
  assert.ok(token);
  const source = JSON.stringify({[token]: 'Từ chung', 'a/b': {'~key': [token, 12, true, null]}, decomposed: token.normalize('NFD')});
  const expected = brand.brandHits(token).map(h => ({file:'content/x.json',pointer:'/a~1b/~0key/0',token:h.text}));
  expected.push(...brand.brandHits(token).map(h => ({file:'content/x.json',pointer:'/decomposed',token:h.text})));
  assert.deepEqual(brand.scanContentJson('content/x.json',source), {hits:expected});
  assert.deepEqual(brand.scanContentJson('content/x.json', JSON.stringify({[token]:'CÀ PHÊ', n:1})), {hits:[]});
  assert.equal(brand.scanContentJson('content/x.json',JSON.stringify(token)).hits[0].pointer, '');
  assert.throws(() => brand.scanContentJson('content/x.json', '{'), SyntaxError);
});

test('TXP1 lexical content inventory and CLI retain legacy JSON bytes and fail on content brands', t => {
  const tmp = fs.mkdtempSync(fileURLToPath(new URL('.tmp-', fixtureDir)));
  t.after(() => fs.rmSync(tmp, {recursive:true,force:true}));
  const write = (p, text) => {fs.mkdirSync(path.dirname(path.join(tmp,p)),{recursive:true});fs.writeFileSync(path.join(tmp,p),text);};
  const token = BRAND_WATCH.find(t => /^[A-Z]{4,}$/.test(t) && brand.brandHits(t).length);
  assert.ok(token);
  write('js/x.js', "import J from '../content/nq/fake.json' with {type:'json'};import {contentTable,contentText,drawUiText} from './shared/ui_text.js';const T=contentTable(J,'content/nq/fake.json');drawUiText(ctx,contentText(T,'k'),0,0);");
  accepted(readFileSync(path.join(tmp,'js/x.js'),'utf8'), 'js/x.js');
  write('content/nq/fake.json',JSON.stringify({'a/b':{'~name':token}}));
  write('content/schools/nested/registered.json','{}');
  write('content/other/lexical.json','{}');
  write('content/other/alias.json','{}');
  write('content/other/decoded.json','{}');
  write('content/other/unused.json','{}');
  write('content/other/broken.json','{}');
  write('js/broken.js', "import {loadContentTable as load} from './shared/ui_text.js';load('content/other/broken.json');const invalid=;");
  write('js/lexical.js', String.raw`// loadContentTable('content/other/comment.json')
const text="loadContentTable('content/other/string.json')";
const re=/loadContentTable\('content\/other\/regex.json'\)/;
loadContentTable('content/other/lexical.json');
loadContentTable('content/other/decod\u0065d.json');
import {loadContentTable as load} from './shared/ui_text.js';load('content/other/alias.json');`);
  assert.deepEqual(brand.uiContentFiles(tmp), ['content/nq/fake.json','content/other/alias.json','content/other/broken.json','content/other/decoded.json','content/other/lexical.json','content/schools/nested/registered.json']);
  const run = json => spawnSync(process.execPath,[path.join(root,'tools/ci_brand_grep.mjs'),'--root',tmp,...(json?['--json']:[])],{cwd:root,encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});
  for (const json of [false,true]) {
    const r = run(json); assert.equal(r.status,1,r.stderr);
    assert.match(r.stderr,/content\/nq\/fake\.json#\/a~1b\/~0name:/);
    if (json) assert.equal(r.stdout,JSON.stringify(brand.scanBrands(tmp),null,2)+'\n');
    else assert.match(r.stdout,/brand-grep content: \d+ hits in 6 files/);
  }
  write('content/nq/fake.json',JSON.stringify({k:'CÀ PHÊ'}));
  const green = run(false); assert.equal(green.status,0,green.stderr);assert.match(green.stdout,/brand-grep content: 0 hits in 6 files/);
});

test('TXP1 UI API relief follows named imports and respects lexical shadowing', () => {
  accepted("import {drawUiText,contentText} from '/js/shared/ui_text.js';drawUiText(ctx,contentText(T,'k'),0,0);", 'js/nq/x.js');
  accepted("import {drawUiText,contentText} from 'js/shared/ui_text.js';drawUiText(ctx,contentText(T,'k'),0,0);", 'x.js');
  const source = apiPrefix + "function paint(contentText){drawUiText(ctx,contentText(T,'k'),0,0);}paint(helper);";
  rejected(source, 'UI text sink: source text');
  rejected(apiPrefix + "drawUiText(ctx,String(text).normalize('NFC'),0,0);", 'UI text sink: source text');
  rejected(apiPrefix + "function label(ctx,text='CÀ PHÊ'){drawUiText(ctx,text,0,0);}label(ctx);", 'UI text sink: source text');
});
test('TXP1 private DOM sink cannot lose its exact textOf(parameter) proof', () => {
  for (const rhs of ['textOf(t.x)', 'textOf(String(t))', 't.text']) {
    rejected(realModule.replace('el.textContent = textOf(t);', 'el.textContent = ' + rhs + ';'), undefined, shared);
  }
  rejected(realModule + '\nfunction extra(el,t){el.textContent=t.text;}', undefined, shared);
});
test('TXP1 JSON mutation roots survive local calls and intrinsic aliases', () => {
  rejected(apiPrefix + 'function mutate(table){table.t=raw;}mutate(V);', 'mutated content table');
  rejected(apiPrefix + 'const O=Object;O.assign(V,{t:raw});', 'mutated content table');
  accepted(apiPrefix + 'const a=[];a.push(raw);');
});
test('TXP1 format variables permit typed text, numbers and letterless strings', () => {
  accepted(apiPrefix + "const suffix=' / ';drawUiText(ctx,uiFormat(t,{a:12,b:suffix,c:contentText(T,'k')}),0,0);");
  rejected(apiPrefix + 'const schoolNames=[\' / \'];userText(checkBoardText(raw,{schoolNames}));', 'unmoderated user text');
});
test('TXP1 audit remains available on empty, HTML and parse-error results', () => {
  for (const [source,p] of [['','js/x.js'],['<main><p>Welcome</p></main>','fixture.html'],['const x=;','js/x.js']]) {
    assert.deepEqual(classify(source,p).uiText,{sinks:[],contentRefs:[],userSites:[]});
  }
  const c=classify('<script>import {drawUiText} from "./js/shared/ui_text.js";drawUiText(ctx,t,0,0);</script>','fixture.html');
  assert.equal(c.uiText.sinks.length,1);assert.deepEqual(c.errors,[]);
});

test('TXP1 unresolved loop and entry bindings retain runtime UiText validation', () => {
  accepted(apiPrefix + 'export function paint(ctx,lines){for(const line of lines)drawUiText(ctx,line,0,0);}');
  accepted(apiPrefix + 'let t;drawUiText(ctx,t,0,0);');
  rejected(realModule + '\ntry{run();}catch(t){ctx.fillText(textOf(t),0,0);}', undefined, shared);
});
