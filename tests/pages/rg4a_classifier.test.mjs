await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {compileRules,checkContent,releaseText}=await import('../../tools/build_pages.mjs');
const {classifySourceText,createSourceModules}=await import('../../tools/source_text_context.mjs');
const {BRAND_WATCH}=await import('../../js/brands.js');
const {factory,painter,memoPainter,call}=await import('./fixtures/rg4a/shapes.mjs');
const token=BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t));
assert.ok(token);
const a=JSON.stringify('CÀ PHÊ'),b=JSON.stringify('PHỞ'),bad=JSON.stringify(token);
function inspect(input){
 const files=typeof input==='string'?{'js/use.js':input}:input;
 const modules=createSourceModules({list:()=>Object.keys(files),read:p=>files[p]??null});
 const rules={...compileRules({include:[{glob:'**/*'}]}),sourceModules:modules};
 const contexts=Object.entries(files).map(([path,source])=>({path,...classifySourceText({path,source,modules})}));
 const errors=Object.entries(files).flatMap(([path,source])=>checkContent(path,releaseText(path,source).check,rules,source).errors);
 return {errors,contexts,signs:contexts.flatMap(c=>c.signs.map(s=>({path:c.path,...s}))),parse:contexts.flatMap(c=>c.errors)};
}
function accepted(input){const r=inspect(input);assert.deepEqual(r.errors,[],'RG4a refused: '+JSON.stringify(r.errors));assert.deepEqual(r.parse,[]);assert.deepEqual(r.signs.filter(s=>s.unknown),[]);return r;}
function refused(input,literal=false){const r=inspect(input);assert.deepEqual(r.parse,[],'No parse-error red witness');assert.ok(r.errors.length,'RG4a unexpectedly accepted: '+JSON.stringify(input));if(literal)assert.ok(r.errors.some(e=>e.includes(token)),JSON.stringify(r.errors));return r;}

test('RG4a style slots of a module-local sign helper are not text',()=>{
 // The dispatch base already accepts the declaration specimen. The memo twin
 // exercises the missing argument-role proof using the same caller and body.
 const errs=inspect(painter+call).errors;
 assert.deepEqual(errs,[],'RG4a refused: '+JSON.stringify(errs));
 accepted({'js/cells.js':factory,'js/use.js':memoPainter+call});
});

test('RG4a R1 declarations, aliases, defaults and destructured style keys',()=>{
 accepted({'js/api.js':`export function paintLabel(t,{bg,fg,px}){g.fillStyle=bg;g.fillStyle=fg;g.font=px+'px a';g.fillText(t,0,0);}`,'js/use.js':`import {paintLabel} from './api.js';paintLabel(${a},{bg:external,fg:pick(),px:size});`});
 accepted(painter+call);
 accepted(`function shopSign(t,{bg='#abc',fg,px=32}){const ink=fg??'#fff';g.fillStyle=bg;g.fillStyle=ink;g.font=\`bold \${px}px a\`;g.fillText(t,0,0);}shopSign(${a},{bg:external,fg:pick(),px:size});`);
 accepted(`const shopSign=(t,bg,px)=>{const ink=bg||'#fff';g.fillStyle=ink;g.font='bold '+px+'px a';g.fillText(t,0,0);};shopSign(${a},external,external);`);
});

test('RG4a R1w requires an unchanged argument vector from a shipped factory',()=>{
 accepted({'js/cells.js':factory,'js/use.js':memoPainter+call});
 for(const changed of [factory.replace('fn(...args)','fn(args[1],args[0])'),factory.replace('fn(...args)','fn(...args.reverse())'),factory.replace('fn(...args)','fn(...args.map(x=>x))')])refused({'js/cells.js':changed,'js/use.js':memoPainter+call});
 const eager=`export function makeCells(){const memo=(name,fn)=>{const wrap=(...args)=>fn(...args);wrap(external);return wrap;};return {memo};}`;
 refused({'js/cells.js':eager,'js/use.js':memoPainter+call});
});

test('RG4a R1 mixed text, return, store and unknown-call uses retain TEXT roles',()=>{
 for(const use of ['g.fillText(bg,0,0);','return bg;','saved=bg;','unknown(bg);'])refused(`function shopSign(t,bg){g.fillStyle=bg;${use}}shopSign(${a},external);`);
 refused(`function shopSign(t,{title}){g.fillStyle=title;}shopSign(${a},{title:${bad}});`,true);
 refused(`Math.floor=external;function shopSign(t,bg){g.fillStyle=bg;Math.floor(bg);}shopSign(${a},external);`);
 refused(`function shopSign(t,bg){g.fillStyle=bg;Math.unknown(bg);}shopSign(${a},external);`);
});

test('RG4a R1s injected sign geometry and constrained style keys',()=>{
 accepted(`kit.sign(${a},[1,2,-3],[4,5],{},{bg:'m.iron_green',ink:'#abc'});`);
 accepted(`k.sign(${a},[1,2*3,Math.floor(4)],{font:'a.serif',align:'m.center',border:'rgb(1,2,3)',serif:true});`);
 refused(`kit.sign(${a},[1,external],{});`);
 refused(`kit.sign(${a},{bg:${bad}});`,true);
 refused(`kit.sign(${a},{title:${bad}});`,true);
 refused(`kit.sign(${a},{bg:external});`);
});

test('RG4aFU R1 member reads of boolean parameters require every use to be style',()=>{
 for(const body of [
  'if(options.enabled)return true;return false;',
  'return options.enabled!==false;',
  'return !options.enabled;',
  'if(options.flags.enabled)return true;return false;',
  'const enabled=options.enabled;if(enabled)return true;return false;',
 ]){
  const api=`function shouldShowExperienceSign(options){${body}}`;
  const use='shouldShowExperienceSign({enabled:options.signs,flags:options.flags});';
  accepted(api+use);
  accepted({'js/api.js':'export '+api,'js/use.js':`import {shouldShowExperienceSign} from './api.js';${use}`});
 }
 for(const body of [
  'if(options.enabled)g.fillText(options.enabled,0,0);',
  'if(options.enabled)return options.enabled;return false;',
  'if(options.enabled)saved=options.enabled;',
  'if(options.enabled)unknown(options.enabled);',
  'if(options[key])return true;return false;',
  'options.enabled=external;if(options.enabled)return true;return false;',
 ])refused({'js/api.js':`export function shouldShowExperienceSign(options){${body}}`,'js/use.js':`import {shouldShowExperienceSign} from './api.js';shouldShowExperienceSign({enabled:options.signs});`});
});

test('RG4aFU R1s bare style identifiers and known families preserve literal refusals',()=>{
 const phrase=BRAND_WATCH.find(t=>/^[A-Z]+(?: [A-Z]+)+$/.test(t));
 assert.ok(phrase);
 for(const key of ['ink','font','serif']){
  for(const style of ['paper','ink','iron_green','Baloo 2'])accepted(`kit.sign(${a},{${key}:${JSON.stringify(style)}});`);
  for(const literal of [token,token.toLowerCase(),`dark_${token.toLowerCase()}`,`${token} 2`,phrase.toLowerCase().replaceAll(' ','_')]){
   const r=refused(`kit.sign(${a},{${key}:${JSON.stringify(literal)}});`);
   assert.ok(r.signs.some(s=>s.text===literal),'Brand member must remain a checked text literal');
  }
  for(const literal of ['Quầy vé','Sảnh Nhà hát','Unexpected Family'])refused(`kit.sign(${a},{${key}:${JSON.stringify(literal)}});`);
 }
 for(const key of ['bg','fg','border','color','align','title'])refused(`kit.sign(${a},{${key}:'paper'});`);
 refused(`kit.sign(${a},{ink:'paper',font:external});`);
 refused(`kit.sign(${a},{ink:'paper'});g.fillText('paper',0,0);`);
});

test('RG4a R2 literal row projections, object rows and literal arms',()=>{
 accepted(`const ROWS=[['PHỞ','#abc',32],['CÀ PHÊ','#def',40]];function shopSign(t,bg,px){g.fillStyle=bg;g.font=px+'px a';g.fillText(t,0,0);}for(const sign of ROWS)shopSign(sign[0],sign[1],sign[2]);`);
 accepted(`const lots=[{sign:'PHỞ',band:'#abc',ssz:32},{sign:'CÀ PHÊ',band:'#def',ssz:40}];${painter}for(const L of lots)shopSign(L.sign,L.band,external,L.ssz);`);
 accepted(`function fooSign(t){g.fillText(t,0,0);}fooSign(flag?${a}:${b});`);
});

test('RG4a R2 fixed-arity numeric helper spreads preserve following text positions',()=>{
 accepted(`const hbPt=(s,off)=>[s*2,off+1];function shopSign(x,y,t){g.fillText(t,0,0);}shopSign(...hbPt(1,2),flag?${a}:${b});`);
 refused(`function shopSign(x,y,t){g.fillText(t,0,0);}shopSign(...network,${a});`);
});

test('RG4a R2 transitive callers and finite member provenance',()=>{
 accepted(`function unused(t){g.fillText(t,0,0);}`);
 const r=accepted(`const T=[${a},${b}];function paint(t){g.fillText(t,0,0);}function relay(t){paint(t);}for(const t of T)relay(t);`);
 assert.deepEqual([...new Set(r.signs.map(s=>s.text))].sort(),['CÀ PHÊ','PHỞ'].sort());
 assert.ok(r.signs.some(s=>s.reason==='Finite literal set'&&s.finiteSet));
 refused(`const T=[${a},${bad}];function fooSign(t){g.fillText(t,0,0);}for(const t of T)fooSign(t);`,true);
});

test('RG4a R2 call-site union exceeds the old context-count cap and retains its witness',()=>{
 const calls=Array.from({length:140},(_,i)=>`paint(${i%2?a:b});`).join('');
 const r=accepted(`function paint(t){g.fillText(t,0,0);}${calls}`);
 assert.ok(r.signs.some(s=>s.proof?.via==='call-site union'));
 refused(`function paint(t){g.fillText(t,0,0);}${calls}paint(external);`);
});

test('RG4a R2 destructuring and guarded missing rows do not invent drawable strings',()=>{
 accepted(`const T=[[${a},'#abc'],[${b},'#def']];function paint(t){g.fillText(t,0,0);}for(const [t,bg] of T)paint(t);`);
 accepted(`const T=[{sign:${a}},{},{sign:${b}}];function paint(t){g.fillText(t,0,0);}for(const L of T)if(L.sign)paint(L.sign);`);
 refused(`const T=[{sign:${a}},{}];function paint(t){g.fillText(t,0,0);}for(const L of T)paint(L.sign);`);
 refused(`const T=[[${a}]];function corrupt(rows){for(const row of rows)row[0]=external;}corrupt(T);for(const row of T)g.fillText(row[0],0,0);`);
});

test('RG4a R2 export, escape, recursion, write and unproved callers cannot prove a union',()=>{
 for(const source of [
 `export function paint(t){g.fillText(t+'',0,0);}paint(${a});`,
 `function paint(t){g.fillText(t,0,0);}consume(paint);paint(${a});`,
 `function paint(t){g.fillText(t,0,0);paint(t);}paint(${a});`,
 `function paint(t){g.fillText(t,0,0);}paint(${a});paint(external);`,
 `const T=[[${a}]];function paint(t){g.fillText(t,0,0);}for(const r of T)paint(r[0]);T[0][0]=external;`,
 `const T=[[${a}]];function paint(t){g.fillText(t,0,0);}for(const r of T)paint(r[0]);T.push([external]);`,
 ])refused(source);
});

test('RG4a R3 numeric labels and skeletons pass the existing literal policy',()=>{
 accepted(`for(let i=0;i<8;i++)g.fillText(String(8-i),0,0);`);
 const skeleton=inspect(`for(let n=0;n<8;n++)g.fillText('SỐ '+n,0,0);`);
 assert.deepEqual(skeleton.signs.filter(s=>s.unknown),[]);
 assert.deepEqual(skeleton.signs.map(s=>s.text),['SỐ 0','SỐ 0123456789']);
 assert.ok(skeleton.errors.every(e=>!e.includes('source-context:')),'Numeric proof must retain the literal policy');
 const template=inspect(`for(let n=0;n<8;n++)g.fillText(\`SỐ \${Math.floor(n)}\`,0,0);`);
 assert.deepEqual(template.signs.filter(s=>s.unknown),[]);
 assert.deepEqual(template.signs.map(s=>s.text),['SỐ 0','SỐ 0123456789']);
 accepted(`const n=2;g.fillText(n.toFixed(1),0,0);`);
 accepted(`for(const n of [1,2,3])g.fillText(String((8-n)*2),0,0);`);
 accepted(`for(let n=1;n<8;n++)g.fillText(String(n/2),0,0);`);
 refused(`g.fillText('SỐ '+name,0,0);`);
 refused(`g.fillText(String(name),0,0);`);
 refused(`for(let n=0;n<8;n++)g.fillText('LH: 09'+n,0,0);`);
 for(const expression of ['1/0','0/0','Math.sqrt(-1)','Math.exp(1000)'])refused(`g.fillText(String(${expression}),0,0);`);
 refused(`for(let n=0;n<8;n++)g.fillText(String(1/n),0,0);`);
 refused(`let n=0;while(external){n++;}g.fillText(String(n),0,0);`);
});

test('RG4aFU R3 same-name loop bindings keep independent numeric updates',()=>{
 accepted(`function drawChessBoard(){for(let i=0;i<8;i++)g.fillRect(i,0,1,1);for(let i=0;i<8;i++)g.fillText(String(8-i),0,0);}drawChessBoard();`);
 accepted(`for(let i=0;i<8;i++)for(let i=0;i<8;i++)g.fillText(String(8-i),0,0);`);
 refused(`for(var i=0;i<8;i++)g.fillRect(i,0,1,1);for(var i=0;i<8;i++)g.fillText(String(8-i),0,0);`);
 refused(`for(let i=0;i<8;i++)g.fillRect(i,0,1,1);for(let i=0;i<8;i++){i=external;g.fillText(String(8-i),0,0);}`);
 refused(`for(let i=0;i<8;i++)g.fillRect(i,0,1,1);g.fillText(String(i),0,0);`);
});

test('RG4a R5 delegates array elements without losing a caller member',()=>{
 for(const sink of ['p[0]','p[i]','[...p]']){
  const api=`export function signMaterial(p){g.fillText(${sink},0,0);}`;
  accepted({'js/api.js':api,'js/use.js':`import {signMaterial} from './api.js';signMaterial([${a},${b}]);`});
  refused({'js/api.js':api,'js/use.js':`import {signMaterial} from './api.js';signMaterial([${bad},${b}]);`},true);
 }
 refused(`function fooSign(p){g.fillText(p[0],0,0);}fooSign([external]);`);
 for(const mutation of ['p[0]=external;','const q=p;q[0]=external;','consume(p);'])refused({'js/api.js':`export function signMaterial(p){${mutation}g.fillText(p[0],0,0);}`,'js/use.js':`import {signMaterial} from './api.js';signMaterial([${a}]);`});
});

test('RG4a R5 local sign API delegates its direct parameter to checked callers',()=>{
 accepted(`function fooSign(t){g.fillText(t,0,0);}fooSign(${a});`);
 refused(`function fooSign(t){g.fillText(t,0,0);}fooSign(${bad});`,true);
 for(const tail of ['const alias=fooSign;alias(external);','consume(fooSign);','fooSign(external);','fooSign(await fetch(url));'])refused(`function fooSign(t){g.fillText(t,0,0);}fooSign(${a});${tail}`);
});

test('RG4a R5 exported API is checked at named and namespace caller locations',()=>{
 accepted({'js/api.js':`export function paintLabel(t){g.fillText(t,0,0);}`,'js/use.js':`import {paintLabel} from './api.js';paintLabel(${a});`});
 const api=`export function signMaterial(text,{sub=''}={}){g.fillText(text,0,0);g.fillText(sub,0,1);}`;
 for(const use of [`import {signMaterial} from './api.js';signMaterial(${a},{sub:${b}});`,`import * as kit from './api.js';kit.signMaterial(${a},{sub:${b}});`]){
  const r=accepted({'js/api.js':api,'js/use.js':use});
  assert.ok(r.signs.some(s=>s.path==='js/use.js'&&s.text==='CÀ PHÊ'));
  assert.deepEqual(r.signs.filter(s=>s.path==='js/api.js'&&s.unknown),[]);
 }
 refused({'js/api.js':api,'js/use.js':`import {signMaterial} from './api.js';signMaterial(${bad});`},true);
 for(const use of [
 `import {signMaterial as alias} from './api.js';alias(${a});`,
 `import {signMaterial} from './api.js';consume(signMaterial);`,
 `import {signMaterial} from './api.js';signMaterial(external);`,
 `import {signMaterial} from './api.js';signMaterial(await fetch(url));`,
 `export {signMaterial as paint} from './api.js';`,
 `const kit=await import('./api.js');consume(kit);`,
 ])refused({'js/api.js':api,'js/use.js':use});
});
