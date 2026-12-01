await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {classifySourceText,createSourceModules}=await import('../../tools/source_text_context.mjs');
const {compileRules,checkContent}=await import('../../tools/build_pages.mjs');
const {scanBrandText}=await import('../../tools/ci_brand_grep.mjs');
const {BRAND_WATCH}=await import('../../js/brands.js');
const {GENERIC_SIGN_WORDS}=await import('../../tools/pano_loop/sign_generic.mjs');
const {patterns,instantiate}=await import('./fixtures/czp1/patterns.mjs');
const generic=[...GENERIC_SIGN_WORDS].find(t=>/^[A-Z]{4,}$/.test(t)&&!scanBrandText('fixture.js',JSON.stringify(t)).hits.length);
const token=BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t)&&scanBrandText('fixture.js',JSON.stringify(t)).hits.length);
assert.ok(generic);assert.ok(token);
const rules=compileRules({include:[{glob:'**/*'}]});
const classify=source=>classifySourceText({path:'fixture.js',source});
const policy=source=>checkContent('fixture.js',source,rules).errors;
const refusals=source=>{const c=classify(source);return [...c.errors,...c.signs.filter(s=>s.unknown)];};
for(const [name,pattern] of Object.entries(patterns)){
  test(`CZP1 ${name}: a single generic value has a source proof`,()=>{
    const source=instantiate(pattern,JSON.stringify(generic),generic);
    assert.deepEqual(refusals(source),[],JSON.stringify(refusals(source)));
    assert.deepEqual(policy(source),[]);
  });
  test(`CZP1 ${name}: the same flow keeps the runtime-selected brand blocked`,()=>{
    const source=instantiate(pattern,JSON.stringify(token),generic);
    assert.ok(policy(source).length||scanBrandText('fixture.js',source).hits.length);
    if(name!=='collision')assert.ok(classify(source).signs.some(s=>s.text===token&&!s.unknown),JSON.stringify(classify(source).signs));
  });
  for(const [twin,expression,preamble] of [
    ...(['tables','helper','async'].includes(name)?[
      ['branch',`flag ? ${JSON.stringify(generic)} : ${JSON.stringify(generic)}`,''],
      ['index','choices[i]',`const choices=[${JSON.stringify(generic)}];`],
    ]:[]),
    ['method','text.toUpperCase()',`const text=${JSON.stringify(generic)};`],
    ['fetch','await (await fetch(url)).text()',''],
  ])test(`CZP1 ${name}: ${twin} text stays fail closed`,()=>{
    // A non-sink collision still needs a real text consumer for this twin.
    const input=instantiate(pattern,expression,generic);
    const source=preamble+input+(name==='collision'?`drawSign(${expression});`:'');
    assert.deepEqual(classify(source).errors,[],source);
    const unknown=refusals(source);assert.ok(unknown.length,source);
    for(const r of unknown)assert.ok(r.line>0&&r.column>0&&r.reason);
  });
}
test('CZP1 unresolved sign names check every argument',()=>{
  assert.deepEqual(refusals(`remoteBanner(1,2,${JSON.stringify(generic)},4);`),[]);
  for(const expr of [JSON.stringify(token),'external']){
    const source=`remoteBanner(1,2,${expr},4);`;
    assert.ok(policy(source).length||scanBrandText('fixture.js',source).hits.length);
    assert.ok(classify(source).signs.some(s=>s.text===token||s.unknown));
  }
});
test('CZP1 branch aggregates and escaping text retain their refusals',()=>{
  for(const source of [
    `const labels=[${JSON.stringify(generic)}];drawSign(labels.map(t=>t).join(' '));`,
    `let t=${JSON.stringify(generic)};if(flag)t=external;drawSign(t);`,
    `drawSign(\`prefix \${external}\`);`,
    String.raw`drawSign('\u004eAIL');`,
    'export function mount(ui,text){ui.banner(text);}',
    'export function mount(session,text){session.setAgeBand(text);}',
  ])assert.ok(refusals(source).length,source);
});

test('CZP1 defaults, destructuring, object methods and closures keep one value per call',()=>{
  for(const expression of [JSON.stringify(generic),JSON.stringify(token)]){
    const sources=[
      `function localBanner(x=3,{label}={label:${expression}}){ctx.fillText(label,0,0);}localBanner();`,
      `const api={banner({label}){ctx.fillText(label,0,0);}};api.banner({label:${expression}});`,
      `function make(text){return ()=>text;}drawSign(make(${expression})());`,
      `const row={label:${expression},other:0};row.other=1;drawSign(row.label);`,
      `const rows=[{label:${expression}}];const holder={rows};holder.extra=unknown;drawSign(rows[0].label);`,
      `function domBanner(x,text){element.textContent=text;}domBanner(external,${expression});`,
      `function htmlBanner(x,text){element.innerHTML=text;}htmlBanner(external,${expression});`,
    ];
    for(const source of sources){
      assert.deepEqual(refusals(source),[],source+JSON.stringify(refusals(source)));
      assert.equal(policy(source).length>0,expression===JSON.stringify(token),source);
    }
  }
});
test('CZP1 mutable and external containers cannot certify a literal table read',()=>{
  for(const source of [
    `const row={label:${JSON.stringify(generic)}};external(row);drawSign(row.label);`,
    `const row={label:${JSON.stringify(generic)}};let alias=row;if(flag)alias=external;consumer(alias);drawSign(row.label);`,
    `const one={label:${JSON.stringify(generic)}},two={label:${JSON.stringify(generic)}};let a=one,b=two;if(flag){a=b;b=a;}consumer(b);drawSign(one.label);`,
    `const a0={label:${JSON.stringify(generic)}};${Array.from({length:20},(_,i)=>`const a${i+1}=a${i};`).join('')}consumer(a20);drawSign(a0.label);`,
    `const row={label:${JSON.stringify(generic)}};function mutate(o){o.label=external;}mutate(row);drawSign(row.label);`,
    `const row={label:${JSON.stringify(generic)}};const alias=row;alias.label=external;drawSign(row.label);`,
    `const a={label:${JSON.stringify(generic)}},b={label:{value:${JSON.stringify(generic)}}};function pass(row){external(row.label);}pass(a);pass(b);drawSign(b.label.value);`,
    `const rows=[${JSON.stringify(generic)}];rows.push(external);drawSign(rows[0]);`,
    `const rows=[...external,${JSON.stringify(generic)}];drawSign(rows[1]);`,
    `Math.round=external;drawSign(Math.round(4));`,
    'drawSign(Array(2));',
    String.raw`drawSign(Math.round(Number('1\u0032')).toFixed(1));`,
    `const n=Number.prototype;n.toFixed=external;drawSign((4).toFixed(1));`,
    `const a=Array.prototype;a.push=drawSign;const rows=[];rows.push(external);`,
  ])assert.ok(refusals(source).length,source);
});
test('CZP1 literals, arithmetic, booleans and formats resolve without scalar refusals',()=>{
  const source='drawSign(12);drawSign(-12);drawSign(2*3+1);drawSign(Math.max(1,3));drawSign((1.5).toFixed(2));drawSign(Number(true));drawSign(2>1);';
  assert.deepEqual(refusals(source),[]);
  assert.ok(classify(source).signs.some(s=>s.text==='true'&&!s.unknown));
});

test('CZP1 DOM primitives retain text through differently named local helpers',()=>{
  for(const prop of ['textContent','innerHTML']){
    const prefix=`function paint(value){element.${prop}=value;}function labelBanner(x,text){paint(text);}`;
    for(const text of [generic,token]){
      const split=Math.floor(text.length/2);
      const source=prefix+`const a=${JSON.stringify(text.slice(0,split))},b=${JSON.stringify(text.slice(split))};labelBanner(external,a+b);`;
      assert.deepEqual(refusals(source),[],source);
      assert.equal(policy(source).length>0,text===token,source);
      assert.ok(classify(source).signs.some(s=>s.text===text));
    }
    for(const expression of ['text.toUpperCase()','await (await fetch(url)).text()']){
      const source=prefix+`const choices=[${JSON.stringify(generic)}],text=${JSON.stringify(generic)};labelBanner(external,${expression});`;
      assert.ok(refusals(source).length,source);
    }
  }
});

test('CZP1 exported defaults and container methods retain unknown external callers',()=>{
  for(const source of [
    `export default function renderBanner(text){ctx.fillText(text,0,0);}renderBanner(${JSON.stringify(generic)});`,
    `export const api={paint(text){ctx.fillText(text,0,0);}};api.paint(${JSON.stringify(generic)});`,
    `const api={paint(text){ctx.fillText(text,0,0);}};export default api;api.paint(${JSON.stringify(generic)});`,
    `function create(){return {paint(text){ctx.fillText(text,0,0);}};}const api=create();export default api;`,
  ])assert.ok(refusals(source).length,source);
});

test('CZP1 a large exported numeric catalogue does not use the argument stack',()=>{
  const source='export const numericRows=['+Array(150000).fill('0').join(',')+'];';
  const c=classify(source);assert.deepEqual(c.errors,[]);assert.deepEqual(c.signs,[]);
  const twin=source.replace('];',','+JSON.stringify(token)+'];');
  assert.ok(scanBrandText('fixture.js',twin).hits.length);
});

test('CZP1 unchanged branch and index forwarding now accepts finite generic sets',()=>{
  for(const name of ['positions','numeric','collision','calls'])for(const twin of ['branch','index']){
    const make=member=>{
      const expression=twin==='branch'?`flag?${JSON.stringify(generic)}:${member}`:'choices[i]';
      const preamble=twin==='index'?`const choices=[${JSON.stringify(generic)},${member}];`:'';
      return preamble+instantiate(patterns[name],expression,generic)+(name==='collision'?`drawSign(${expression});`:'');
    };
    const source=make(JSON.stringify(generic));
    assert.deepEqual(refusals(source),[],name+' '+twin);
    assert.deepEqual(policy(source),[]);
    assert.ok(refusals(make('external')).length,name+' '+twin);
    const brand=make(JSON.stringify(token));
    assert.ok(policy(brand).some(e=>e.includes(token)));
    assert.ok(scanBrandText('fixture.js',brand).hits.length);
    assert.ok(refusals(`let changing=${JSON.stringify(generic)};${make('changing')}changing=external;`).length);
  }
});

test('CZP1 element iteration and unchanged DOM forwarding accept finite generic sets',()=>{
  const g=JSON.stringify(generic), brand=JSON.stringify(token);
  const shapes=[
    member=>`const labels=[${g},${member}];for(const t of labels)drawSign(t);`,
    ...['textContent','innerHTML'].flatMap(prop=>[
      member=>`function paint(value){element.${prop}=value;}function labelBanner(x,text){paint(text);}labelBanner(external,flag?${g}:${member});`,
      member=>`function paint(value){element.${prop}=value;}function labelBanner(x,text){paint(text);}const choices=[${g},${member}];labelBanner(external,choices[i]);`,
    ]),
  ];
  for(const make of shapes){
    assert.deepEqual(refusals(make(g)),[]);
    assert.deepEqual(policy(make(g)),[]);
    assert.ok(refusals(make('external')).length);
    assert.ok(policy(make(brand)).some(e=>e.includes(token)));
    assert.ok(scanBrandText('fixture.js',make(brand)).hits.length);
    assert.ok(refusals(`let changing=${g};${make('changing')}changing=external;`).length);
  }
});

// RGCLEAN3hF fallback: injected calls keep every original refusal.
const {readFileSync}=await import('node:fs');
const {releaseText}=await import('../../tools/build_pages.mjs');
const uiFile='js/lm/injected_fixture.js', uiTable='content/v2/ui/landmark_labels.json';
const uiPrefix="import L from '../../content/v2/ui/landmark_labels.json' with {type:'json'};"
  + "import {contentTable,loadContentTable,contentText,userText,uiUpper} from '../shared/ui_text.js';"
  + "const T=contentTable(L,'content/v2/ui/landmark_labels.json');";
function injectedPolicy(body,{prefix=uiPrefix,table=readFileSync(new URL('../../'+uiTable,import.meta.url),'utf8')}={}){
  const source=prefix+body;
  const modules=createSourceModules({list:()=>[uiFile],read:p=>p===uiFile?source:p===uiTable?table:null});
  return checkContent(uiFile,releaseText(uiFile,source).check,{...rules,sourceModules:modules},source).errors;
}
for(const [name,body]of [
  ['free literal',"export function paint(k){k.sign('UNREGISTERED SCHOOL TEXT');}"],
  ['template literal','export function paint(k,text){k.sign(`SCHOOL ${text}`);}'],
  ['concatenation',"export function paint(k,text){k.sign('SCHOOL '+text);}"],
  ['unregistered id',"export function paint(k){k.sign(contentText(T,'missing-campus','vi'));}"],
  ['brand literal',`export function paint(k){k.sign(${JSON.stringify(token)});}`],
  ['computed member',"export function paint(k){k['sign'](contentText(T,'thcsnq','vi'));}"],
  ['unregistered table',"export function paint(k){k.sign(contentText(OTHER,'thcsnq','vi'));}"],
  ['mixed id set',"export function paint(k){const id=flag?'thcsnq':'missing-campus';k.sign(contentText(T,id,'vi'));}"],
  ['unknown id',"export function paint(k,id){k.sign(contentText(T,id,'vi'));}"],
  ['unknown language',"export function paint(k,lang){k.sign(contentText(T,'thcsnq',lang));}"],
  ['raw subtitle',"export function paint(k,raw){k.sign(contentText(T,'thcsnq','vi'),{sub:raw});}"],
  ['forged contentText',"function forged(t,id){return external;}export function paint(k){k.sign(forged(T,'thcsnq'));}"],
  ['transformed UiText',"export function paint(k){k.sign(uiUpper(contentText(T,'thcsnq','vi')));}"],
  ['mutated table',"L.thcsnq.vi=external;export function paint(k){k.sign(contentText(T,'thcsnq','vi'));}"],
  ['reassigned value',"let title=contentText(T,'thcsnq');title=external;export function paint(k){k.sign(title);}"],
  ['options spread',"export function paint(k,style){k.sign(contentText(T,'thcsnq'),{...style,sub:contentText(T,'thcsnq','en')});}"],
  ['other named API',"export function paint(k){k.banner(contentText(T,'thcsnq'));}"],
])test('RGCLEAN3hF injected sign still refuses '+name,()=>assert.ok(injectedPolicy(body).length,body));
test('RGCLEAN3hF injected sign refuses forged registration and one-language table',()=>{
  const body="export function paint(k){k.sign(contentText(T,'thcsnq'));}";
  assert.ok(injectedPolicy(body,{prefix:uiPrefix.replace("contentTable(L,", "contentTable({},")}).length);
  assert.ok(injectedPolicy(body,{prefix:uiPrefix.replace(" with {type:'json'}",'')}).length);
  assert.ok(injectedPolicy(body,{prefix:uiPrefix.replace('contentTable,','contentTable as register,').replace('=contentTable(', '=register(')}).length);
  assert.ok(injectedPolicy(body,{table:JSON.stringify({thcsnq:{vi:'Local text'}})}).length);
});
