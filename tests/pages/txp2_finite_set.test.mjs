await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {compileRules, checkContent, releaseText, signHash} = await import('../../tools/build_pages.mjs');
const {classifySourceText} = await import('../../tools/source_text_context.mjs');
const {scanBrandText} = await import('../../tools/ci_brand_grep.mjs');
const {BRAND_WATCH} = await import('../../js/brands.js');
const {GENERIC_SIGN_WORDS} = await import('../../tools/pano_loop/sign_generic.mjs');
const {shapes} = await import('./fixtures/txp2/shapes.mjs');
const rules = compileRules({include: [{glob: '**/*'}]});
const token = BRAND_WATCH.find(t => /^[A-Z]{4,}$/.test(t));
assert.ok(token);
const a = JSON.stringify('CÀ PHÊ'), b = JSON.stringify('PHỞ');
const file = 'js/txp2.js';
const classify = source => classifySourceText({path: file, source});
const errors = (source, policy = rules) => checkContent(file, releaseText(file, source).check, policy, source).errors;
const accepted = source => {
  assert.deepEqual(errors(source), [], source);
  const c = classify(source);
  assert.deepEqual(c.errors, [], source);
  assert.deepEqual(c.signs.filter(s => s.unknown), [], source);
  return c;
};
const refused = source => {
  assert.ok(errors(source).length, source);
  const c = classify(source);
  assert.deepEqual(c.errors, [], 'No parse-error witness: ' + source);
  return c;
};

test('TXP2 a proven set of generic literals is accepted', () => {
  const e = checkContent('js/txp2.js', 'drawSign(flag ? "CÀ PHÊ" : "PHỞ");', rules).errors;
  assert.deepEqual(e, [], 'TXP2 finite set refused: ' + JSON.stringify(e));
});

for (const [name, shape] of Object.entries(shapes)) {
  test(`TXP2 ${name}: generic members retain separate source witnesses`, () => {
    const source = shape(a, b), c = accepted(source);
    assert.deepEqual([...new Set(c.signs.map(s => s.text))], ['CÀ PHÊ', 'PHỞ'], source);
    for (const r of c.signs) {
      assert.equal(r.reason, 'Finite literal set');
      assert.deepEqual(r.finiteSet, {size: 2, index: r.text === 'CÀ PHÊ' ? 0 : 1});
      assert.equal(r.unknown, false);
      assert.ok(r.origins.length);
      for (const o of r.origins) {
        assert.equal(JSON.parse(source.slice(o.start, o.end)), r.text);
        assert.ok(o.line > 0 && o.column > 0);
      }
    }
  });
  test(`TXP2 ${name}: a runtime-selected brand member is still blocked`, () => {
    const source = shape(a, JSON.stringify(token));
    assert.ok(errors(source).some(e => e.includes(token)), source);
    assert.ok(scanBrandText(file, source).hits.length, name);
    assert.ok(classify(source).signs.some(s => s.text === token && !s.unknown));
  });
  test(`TXP2 ${name}: non-literal and later-mutated members stay refused`, () => {
    for (const expression of ['external', "t('k')", 'null']) {
      const c = refused(shape(a, expression));
      assert.ok(c.signs.some(s => s.unknown && s.nonLiteral?.line > 0 && s.nonLiteral?.column > 0 && s.nonLiteral?.reason), name);
    }
    refused(`let changing=${b};${shape(a, 'changing')}changing=external;`);
  });
  test(`TXP2 ${name}: exported parameters and request values are non-literal members`, () => {
    for (const expression of ['parameter', 'await fetch(url)']) {
      const body = shape(a, expression).replaceAll('export ', '').replace(/function mount\(/g, 'async function mount(');
      const c = refused(`export async function owner(parameter){${body}}`);
      assert.ok(c.signs.some(s => s.unknown && s.nonLiteral), name);
    }
  });
}

test('TXP2 nested unions, source folding, NFC deduplication and skipped members', () => {
  accepted(`const T=[${a},${b}];drawSign(flag?T[i]:${a});`);
  accepted(`drawSign(flag?('CÀ PHÊ'+''):\`PHỞ\`);`);
  const c = accepted('drawSign(flag?"CÀ PHÊ":"CÀ PHÊ");');
  assert.equal(c.signs.length, 1);
  assert.equal(c.signs[0].text, 'CÀ PHÊ');
  assert.deepEqual(c.signs[0].finiteSet, {size: 1, index: 0});
  assert.equal(c.signs[0].origins.length, 2);
  const skip = accepted(`const T=[${a},'#abc',0,'A'];drawSign(T[i]);`).signs;
  assert.deepEqual(skip.map(r => r.text), ['CÀ PHÊ']);
  assert.deepEqual(skip.map(r => r.finiteSet), [{size: 4, index: 0}]);
  assert.ok(classify(`drawSign(flag?${a}:false);`).signs.some(s => s.text === 'false' && s.unknown === false));
});

test('TXP2 indexed strings use UTF-16 units and never prove a lone surrogate', () => {
  assert.deepEqual(accepted('drawSign("CÀ PHÊ"[i]);').signs, []);
  accepted(`drawSign(flag?"CÀ PHÊ"[i]:${a});`);
  accepted(`const T=[[],[${a}]];drawSign(T[i][0]);`);
  refused(`drawSign(flag?'😀'[i]:${a});`);
});

test('TXP2 a missing projected property needs a literal fallback', () => {
  refused(`const T=[{name:${a}},{}];drawSign(T[i].name);`);
  for (const op of ['??', '||']) accepted(`const T=[{name:${a}},{}];drawSign(T[i].name ${op} ${b});`);
  refused(`const T=[{name:${a}},{}];drawSign(T[i].name ?? external);`);
  refused(`const T=[{name:${a}},{}];drawSign(T[i].name ?? (flag?${a}:${b}));`);
  refused(`const T=[{name:${a}},null];drawSign(T[i].name ?? ${b});`);
  refused(`const T=[[${a}],[]];drawSign(T[i].name);`);
});

test('TXP2 frozen tables and distinct local call environments retain their proofs', () => {
  accepted(`const T=Object.freeze([${a},${b}]);drawSign(T[i]);`);
  refused(`Object.freeze=external;const T=Object.freeze([${a},${b}]);drawSign(T[i]);`);
  const third=JSON.stringify([...GENERIC_SIGN_WORDS].find(t=>t!=='CÀ PHÊ'&&t!=='PHỞ'&&!scanBrandText(file,JSON.stringify(t)).hits.length));
  assert.ok(third);
  const source=`function label(text){ctx.fillText(text,0,0);}label(flag?${a}:${b});label(flag?${a}:(other?${b}:${third}));`;
  const c=accepted(source);
  assert.deepEqual(c.signs.filter(r=>!r.via&&r.text==='CÀ PHÊ').map(r=>r.finiteSet.size),[2,3]);
  for(const r of c.signs.filter(r=>r.via))assert.equal(r.finiteSet.size,r.sink.start===source.indexOf('label(flag')?2:3);
  const twin=source.replace(third,'external');
  refused(twin);
});

test('TXP2 writes, aliases, escaped tables and iteration element mutations invalidate sets', () => {
  for (const source of [
    `const T=[${a},${b}];drawSign(T[i]);T.push(external);`,
    `const T=[${a},${b}];const alias=T;drawSign(T[i]);alias[0]=external;`,
    `const T=[{name:${a}},{name:${b}}];const alias=T[0];alias.name=external;drawSign(T[i].name);`,
    `const T=[${a},${b}];consumer(T);drawSign(T[i]);`,
    `const T=[{name:${a}}];for(const row of T){const alias=row;alias.name=external;}drawSign(T[i].name);`,
    `const T=[{name:${a}}];T.forEach(row=>{const alias=row;consumer(alias);});drawSign(T[i].name);`,
    `let T=[${a},${b}];drawSign(T[i]);`,
    `const T=[${a},${b}];Array.prototype.forEach=external;T.forEach(x=>drawSign(x));`,
    `String.prototype.forEach=cb=>cb(external);const T=${a};T.forEach(x=>drawSign(x));`,
    `const T=[{name:${a}}];T.map(row=>{row.name=external;return row;});drawSign(T[i].name);`,
    `const T=[{name:${a}}];T.at(0).name=external;drawSign(T[i].name);`,
    `const T=[{name:${a}}];const row=T.find(()=>true);row.name=external;drawSign(T[i].name);`,
    `const T=[{name:${a}}];consumer(T.slice());drawSign(T[i].name);`,
    `const T=[{name:${a}}];T.forEach((row,i,all)=>{all[0]=external;});drawSign(T[i].name);`,
    `const T=[{name:${a}}];for(let row of T){let alias=row;if(flag)alias=external;alias.name=external;}drawSign(T[i].name);`,
    `const T=[{name:${a}}];T.forEach(function change(row){row.name=external;});drawSign(T[i].name);`,
    `const T=[{inner:{name:${a}}}];T.forEach(({inner})=>{inner.name=external;});drawSign(T[i].inner.name);`,
    `const T=[{name:${a}}];delete T[0].name;drawSign(T[i].name);`,
  ]) refused(source);
});

test('TXP2 imports, exported parameters, requests and escaping members stay refused', () => {
  for (const source of [
    "import {T} from './data.js';drawSign(T[i]);",
    `export function mount(ui,text){ui.banner(flag?${a}:text);}`,
    `async function mount(){drawSign(flag?${a}:await fetch(url));}`,
    String.raw`drawSign(flag?'CÀ PHÊ':'C\u00c0 PHÊ');`,
    String.raw`const T=['PHỞ','C\u00c0 PHÊ'];drawSign(T[i]);`,
    `drawSign(flag?${a}:null);`,
    `const T=[${a},...external];drawSign(T[i]);`,
    `const T=[${a},,${b}];drawSign(T[i]);`,
    `const T={one:${a},get two(){return ${b};}};drawSign(T[i]);`,
  ]) refused(source);
});

test('TXP2 text methods and aggregates keep their BASE refusal reasons', () => {
  const cases = [
    [`drawSign((flag?${a}:${b}).toUpperCase());`, 'Unsupported call in text flow'],
    [`drawSign(\`\${flag?${a}:${b}}\`);`, 'Dynamic template in text flow'],
    [`drawSign((flag?${a}:${b})+'');`, 'Dynamic concatenation in text flow'],
    [`const T=[${a},${b}];drawSign(T.map(t=>t).join(' '));`, 'Unsupported call in text flow'],
    [`const T=[${a},${b}];drawSign(T.reduce((a,b)=>a+b,''));`, 'Unsupported call in text flow'],
    [`const T=[${a},${b}];drawSign(T.concat([]));`, 'Unsupported call in text flow'],
  ];
  for (const [source, reason] of cases) assert.ok(refused(source).signs.some(s => s.unknown && s.reason === reason), source);
});

test('TXP2 every member receives the unchanged literal policy', () => {
  const source = `drawSign(flag?${a}:'CHÀO MỪNG TỚI ĐÂY');`;
  assert.ok(errors(source).some(e => e.includes('CHÀO MỪNG TỚI ĐÂY')));
  const scoped = compileRules({include: [{glob: '**/*'}], signTextAllowed: [{path: file, text: 'CHÀO MỪNG TỚI ĐÂY', reason: 'Synthetic scoped policy control'}]});
  assert.deepEqual(errors(source, scoped), []);
  assert.ok(errors(source.replace('CHÀO MỪNG TỚI ĐÂY','chào mừng tới đây'),scoped).length);
  const global = compileRules({include: [{glob: '**/*'}],signTextAllowed:['CHÀO MỪNG TỚI ĐÂY']});
  assert.deepEqual(errors(source.replace('CHÀO MỪNG TỚI ĐÂY','chào mừng tới đây'),global),[]);
  const baseline={...rules,signBaseline:new Map([[file,new Set([signHash('CHÀO MỪNG TỚI ĐÂY')])]])};
  assert.deepEqual(errors(source,baseline),[]);
  const places = new Set(['BẾN CÔNG CỘNG']);
  const placeSource=`drawSign(flag?${a}:'BẾN CÔNG CỘNG');`;
  assert.ok(classifySourceText({path: file, source: placeSource, publicPlaces: places}).signs.some(s => s.text === 'BẾN CÔNG CỘNG' && s.publicPlace));
  assert.deepEqual(errors(placeSource,{...rules,publicPlaces:places}),[]);
});

test('TXP2 finite sets do not confer UiText authority', () => {
  for (const call of ["drawUiText(ctx,flag?'A':'B',0,0)", `setUiText(el,flag?${a}:${b})`, `const T=[${a},${b}];drawUiText(ctx,T[i],0,0)`]) {
    const source = `import {drawUiText,setUiText} from './shared/ui_text.js';${call};`;
    assert.ok(refused(source).signs.some(s => s.unknown && s.reason === 'UI text sink: source text' && !s.nonLiteral));
  }
});

test('TXP2 inline HTML preserves original literal spans and first-offender locations', () => {
  const source=`<main></main>\n<script>drawSign(flag?${a}:${b});</script>`;
  assert.deepEqual(checkContent('fixture.html',releaseText('fixture.html',source).check,rules,source).errors,[]);
  const c=classifySourceText({path:'fixture.html',source});
  assert.equal(c.signs.length,2);
  for(const r of c.signs){
    assert.equal(r.line,2);
    assert.equal(r.reason,'Finite literal set');
    assert.equal(JSON.parse(source.slice(r.origins[0].start,r.origins[0].end)),r.text);
  }
  const bad=source.replace(b,'external'),badStart=bad.indexOf('external');
  const unknown=classifySourceText({path:'fixture.html',source:bad}).signs.find(s=>s.unknown);
  assert.deepEqual(unknown.nonLiteral,{line:2,column:badStart-bad.indexOf('\n'),reason:'Unbound identifier external'});
  assert.equal(unknown.reason,'Branch-dependent sign text');
  const direct=refused(`drawSign(flag?${a}:external);`).signs[0];
  assert.deepEqual(direct.nonLiteral,{line:1,column:`drawSign(flag?${a}:`.length+1,reason:'Unbound identifier external'});
});

test('TXP2 distinct member and file evaluation bounds fail closed deterministically', () => {
  const table = count => [a, ...Array.from({length: count - 1}, (_, i) => String(i))].join(',');
  const exact = accepted(`const T=[${table(2048)}];drawSign(T[i]);`).signs;
  assert.equal(exact.length, 1);
  assert.deepEqual(exact[0].finiteSet, {size: 2048, index: 0});
  const overflow = `const T=[${table(2049)}];drawSign(T[i]);`;
  const c = refused(overflow);
  assert.ok(c.signs.some(s => s.unknown && s.reason === 'Finite literal set not proved: members > 2048'));
  assert.equal(c.signs.find(s => s.unknown).nonLiteral.column, overflow.lastIndexOf('2047') + 1);
  const source = `const T=[${table(1024)}];` + Array(70).fill('drawSign(T[i]);').join('');
  const first = classify(source);
  assert.ok(first.signs.some(s => s.unknown && s.reason === 'Finite literal set not proved: member evaluations > 65536'));
  assert.equal(first.signs.at(-1).reason, 'Finite literal set not proved: member evaluations > 65536');
  assert.deepEqual(classify(source), first);
});

test('TXP2 shared alias graphs do not expand the finite attempt proof exponentially', {timeout: 10000}, () => {
  const source=`const T=[${a},${b}];const a0=external;`
    +Array.from({length:22},(_,i)=>`const a${i+1}=[a${i},a${i}];`).join('')
    +'consumer(a22);for(const text of T)drawSign(text);';
  assert.deepEqual(accepted(source).signs.map(r=>r.text),['CÀ PHÊ','PHỞ']);
});
