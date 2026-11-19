await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {execFileSync,spawnSync}=await import('node:child_process');
const {createHash}=await import('node:crypto');
const {fileURLToPath}=await import('node:url');
const {parse,walk}=await import('../../tools/gfx/patch_audit.mjs');
const {compileRules,selectFiles,parseSignBaseline,releaseText,checkContent}=await import('../../tools/build_pages.mjs');
const {createSourceModules,publicPlacesFromSources,classifySourceText}=await import('../../tools/source_text_context.mjs');
const {sourceModule}=await import('./rgclean3_shared.mjs');
const {recording}=await import('./fixtures/rg4e/oplog.mjs');
const {contentTable,contentText,uiPlain,isUiText}=await import('../../js/shared/ui_text.js');
const {scanBrandText,scanContentJson}=await import('../../tools/ci_brand_grep.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const root=new URL('../../',import.meta.url),BASE='c189e81ceb28a6e4f6498526b72524ed6d7530d2';
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const old=p=>execFileSync('git',['show',BASE+':'+p],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:32*1024*1024});
const sha=v=>createHash('sha256').update(v).digest('hex');
// Frozen raw dispatch multiset, including expression spans, reasons and duplicate occurrences.
const DISPATCH_ROWS=[
 {"file":"js/cellsink.js","line":163,"column":128,"start":9696,"end":9700,"expression":"this","reason":"Unresolved signage callee binding","occurrence":1},
 {"file":"js/cellsink.js","line":163,"column":134,"start":9702,"end":9703,"expression":"s","reason":"Unresolved signage callee binding","occurrence":1},
 {"file":"js/cellsink.js","line":163,"column":137,"start":9705,"end":9709,"expression":"...a","reason":"Unresolved signage callee binding","occurrence":1},
 {"file":"js/cellsink.js","line":164,"column":57,"start":9771,"end":9775,"expression":"this","reason":"Unresolved signage callee binding","occurrence":2},
 {"file":"js/cellsink.js","line":164,"column":63,"start":9777,"end":9797,"expression":"guardText(s0, stats)","reason":"Unresolved signage callee binding","occurrence":1},
 {"file":"js/cellsink.js","line":164,"column":85,"start":9799,"end":9803,"expression":"...a","reason":"Unresolved signage callee binding","occurrence":2},
 {"file":"js/facade_atlas.js","line":417,"column":16,"start":26316,"end":26319,"expression":"L.t","reason":"Unresolved member t","occurrence":1},
 {"file":"js/facade_atlas.js","line":417,"column":64,"start":26364,"end":26367,"expression":"L.t","reason":"Unresolved member t","occurrence":2},
 {"file":"js/facade_atlas.js","line":1207,"column":26,"start":86767,"end":86847,"expression":"L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length }))","reason":"Unresolved member t","occurrence":1},
 {"file":"js/facade_atlas.js","line":1207,"column":26,"start":86767,"end":86847,"expression":"L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length }))","reason":"Unresolved member t","occurrence":2},
 {"file":"js/interior/special/chosat.js","line":118,"column":151,"start":6795,"end":6808,"expression":"[p.x,1.5,p.z]","reason":"Non-string sign input","occurrence":1},
 {"file":"js/interior/special/kit.js","line":80,"column":42,"start":6804,"end":6808,"expression":"line","reason":"Unresolved binding line","occurrence":1},
 {"file":"js/interior/special/nhahat.js","line":45,"column":88,"start":3175,"end":3233,"expression":"[x,.45+i*c.seating.rake,c.seating.z0+i*c.seating.rowPitch]","reason":"Non-string sign input","occurrence":1},
 {"file":"js/interior/special/nhahat.js","line":84,"column":37,"start":7978,"end":8012,"expression":"left?[.24,p[1],mid]:[mid,p[1],.24]","reason":"Branch-dependent sign text","occurrence":1},
 {"file":"js/interior/special/nhahat.js","line":84,"column":72,"start":8013,"end":8026,"expression":"[u1-u0,y1-y0]","reason":"Non-string sign input","occurrence":1},
 {"file":"js/interior/special/nhahat.js","line":84,"column":86,"start":8027,"end":8042,"expression":"left?{ry:90}:{}","reason":"Branch-dependent sign text","occurrence":1},
 {"file":"js/interior/special/nhahat.js","line":84,"column":102,"start":8043,"end":8098,"expression":"{bg:id.endsWith('2')?'fb.teal':'fb.velvet',ink:'paper'}","reason":"Non-string sign input","occurrence":1},
 {"file":"js/jobs4/port/pilot.js","line":215,"column":82,"start":15299,"end":15315,"expression":"String(b.number)","reason":"Unresolved scalar conversion","occurrence":1},
 {"file":"js/jobs4/port/pilot.js","line":289,"column":84,"start":22303,"end":22304,"expression":"s","reason":"Unresolved scalar conversion","occurrence":1},
 {"file":"js/jobs4/port/pilot_props.js","line":223,"column":163,"start":16930,"end":16966,"expression":"p.number===null?'N':String(p.number)","reason":"Branch-dependent sign text","occurrence":1},
 {"file":"js/jobs4/port/pilot_props.js","line":223,"column":244,"start":17011,"end":17047,"expression":"p.number===null?'N':String(p.number)","reason":"Branch-dependent sign text","occurrence":2},
 {"file":"js/jobs4/transport/route_sheet.js","line":42,"column":247,"start":4600,"end":4613,"expression":"String(i + 1)","reason":"Unresolved scalar conversion","occurrence":1},
 {"file":"js/life2.js","line":52,"column":295,"start":4913,"end":4931,"expression":"String(spot.count)","reason":"Unresolved scalar conversion","occurrence":1},
 {"file":"js/lm/buudien.js","line":93,"column":52,"start":6485,"end":6487,"expression":"ch","reason":"Unresolved binding ch","occurrence":1},
 {"file":"js/lm/buudien.js","line":94,"column":41,"start":6536,"end":6538,"expression":"ch","reason":"Unresolved binding ch","occurrence":2},
 {"file":"js/lm/bvviettiep.js","line":118,"column":309,"start":10066,"end":10070,"expression":"text","reason":"Unsupported call in text flow","occurrence":1},
 {"file":"js/lm/general_compound.js","line":158,"column":69,"start":9033,"end":9039,"expression":"p.text","reason":"Unresolved member text","occurrence":1},
 {"file":"js/lm/rap78.js","line":74,"column":34,"start":4348,"end":4355,"expression":"options","reason":"Non-string sign input","occurrence":1},
 {"file":"js/lm/rap78.js","line":76,"column":40,"start":4436,"end":4477,"expression":"{ ...options, bg: '#000000', border: '' }","reason":"Computed/spread/method object flow","occurrence":1},
 {"file":"js/lm/rap78.js","line":89,"column":46,"start":5074,"end":5075,"expression":"k","reason":"Non-string sign input","occurrence":1},
 {"file":"js/lm/school_kit.js","line":175,"column":23,"start":9429,"end":9442,"expression":"options.title","reason":"Unresolved member title","occurrence":1},
 {"file":"js/lm/school_kit.js","line":175,"column":38,"start":9444,"end":9549,"expression":"{ sub: options.subtitle, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' }","reason":"Non-string sign input","occurrence":1},
 {"file":"js/lm/ubnd.js","line":204,"column":37,"start":12524,"end":12617,"expression":"{ sub: signName.en, w: 2048, h: 128, bg: '#e6cd7e', fg: '#584e38', border: '', serif: false }","reason":"Non-string sign input","occurrence":1},
 {"file":"js/ui/tour-postcard.js","line":71,"column":164,"start":6886,"end":6899,"expression":"String(total)","reason":"Unresolved scalar conversion","occurrence":1},
 {"file":"js/ui/tour-postcard.js","line":83,"column":13,"start":8032,"end":8038,"expression":"draw()","reason":"Unresolved scalar conversion","occurrence":1},
 {"file":"js/v2/street_events.js","line":119,"column":60,"start":8097,"end":8112,"expression":"String(p.count)","reason":"Unresolved scalar conversion","occurrence":1},
 {"file":"js/v2/street_events.js","line":190,"column":29,"start":13286,"end":13446,"expression":"active.filter(e => e.position).map(e => ({ x:e.position.x, z:e.position.z, kind:e.position.kind, id:e.id, icon:e.icon, labelRef:eventLabelRef(ctx.tables, e) }))","reason":"Unresolved scalar conversion","occurrence":1}
];
const DISPATCH_ERRORS=[
 "js/cellsink.js:163:128: source-context: Unresolved signage callee binding",
 "js/cellsink.js:163:134: source-context: Unresolved signage callee binding",
 "js/cellsink.js:163:137: source-context: Unresolved signage callee binding",
 "js/cellsink.js:164:57: source-context: Unresolved signage callee binding",
 "js/cellsink.js:164:63: source-context: Unresolved signage callee binding",
 "js/cellsink.js:164:85: source-context: Unresolved signage callee binding",
 "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
 "js/facade_atlas.js:1207:26: source-context: Unresolved member t",
 "js/facade_atlas.js:417:16: source-context: Unresolved member t",
 "js/facade_atlas.js:417:64: source-context: Unresolved member t",
 "js/interior/special/chosat.js:118:151: source-context: Non-string sign input",
 "js/interior/special/kit.js:80:42: source-context: Unresolved binding line",
 "js/interior/special/nhahat.js:45:88: source-context: Non-string sign input",
 "js/interior/special/nhahat.js:84:102: source-context: Non-string sign input",
 "js/interior/special/nhahat.js:84:37: source-context: Branch-dependent sign text",
 "js/interior/special/nhahat.js:84:72: source-context: Non-string sign input",
 "js/interior/special/nhahat.js:84:86: source-context: Branch-dependent sign text",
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
const OWN=['js/jobs4/port/pilot.js','js/jobs4/port/pilot_props.js'];
const own=row=>OWN.includes(row.file);
const expectedRows=DISPATCH_ROWS.filter(row=>!own(row));
const expectedErrors=DISPATCH_ERRORS.filter(row=>!OWN.some(file=>row.startsWith(file+':')));
// Reviewed sibling removals in docs/RGCLEAN3{c,d,e,f,g,hF,i,j,k,l,m,n}_REPORT.md,
// also enumerated occurrence-by-occurrence by the CIFIX98 / RGCLEAN3c ledger.
// Preserve the nonempty dispatch fixture for all existing mutation controls.
const MERGED_SIBLINGS=new Map([
 ['js/cellsink.js',6],['js/interior/special/chosat.js',1],['js/interior/special/kit.js',1],
 ['js/interior/special/nhahat.js',5],['js/jobs4/transport/route_sheet.js',1],['js/life2.js',1],
 ['js/lm/buudien.js',2],['js/lm/bvviettiep.js',1],['js/lm/general_compound.js',1],
 ['js/lm/rap78.js',3],['js/lm/school_kit.js',2],['js/lm/ubnd.js',1],
 ['js/ui/tour-postcard.js',2],['js/v2/street_events.js',2]
]);
for(const [file,count]of MERGED_SIBLINGS)assert.equal(expectedRows.filter(row=>row.file===file).length,count,file);
const completed=row=>row.file==='js/facade_atlas.js'||MERGED_SIBLINGS.has(row.file);
const residualRows=expectedRows.filter(row=>!completed(row));
const residualErrors=expectedErrors.filter(row=>!completed({file:row.split(':')[0]}));
const sorted=rows=>rows.map(row=>JSON.stringify(row)).sort();
const assertRows=(rows,expected=expectedRows)=>assert.deepEqual(sorted(rows),sorted(expected));
const paths=new Set(selectFiles(execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8',timeout:30000}).trim().split('\n'),compileRules(JSON.parse(read('tools/pages_manifest.json')))).files.filter(p=>/\.(?:m?js|html)$/.test(p)));
function configure(input=read){
 const rules=compileRules(JSON.parse(input('tools/pages_manifest.json')));
 rules.signBaseline=parseSignBaseline(JSON.parse(input('tools/pages_sign_baseline.json')));
 rules.publicPlaces=publicPlacesFromSources({landmarkSigns:input('tools/pano_loop/sign_generic.mjs'),landmarks:input('js/landmarks.js'),soIndex:input('content/v2/so_index.json')});
 rules.sourceModules=createSourceModules({list:()=>paths,read:p=>paths.has(p)?input(p):null});return rules;
}
const rules=configure();
const errorsFor=(file,source,configured=rules)=>checkContent(file,releaseText(file,source).check,configured,source).errors;
function rowsFor(file,source,configured){
 const c=classifySourceText({path:file,source,publicPlaces:configured.publicPlaces,modules:configured.sourceModules}),seen=new Map();
 return [...c.errors,...c.signs.filter(s=>s.unknown)].map(s=>{
  const expression=source.slice(s.start,s.end),key=JSON.stringify([expression,s.reason]),occurrence=(seen.get(key)||0)+1;seen.set(key,occurrence);
  return {file,line:s.line,column:s.column,start:s.start,end:s.end,expression,reason:s.reason,occurrence};
 });
}

test('RGCLEAN3b whole shipped family clears FOUR owned occurrences and the reviewed sibling and facade rows',()=>{
 const errors=[],rows=[];
 for(const file of [...paths].sort()){
  const source=read(file);errors.push(...errorsFor(file,source));rows.push(...rowsFor(file,source,rules));
 }
 assert.equal(DISPATCH_ROWS.filter(own).length,4);
 assert.equal(rows.length,residualRows.length);
 assert.equal(errors.length,residualErrors.length);
 assert.deepEqual(errors.sort(),residualErrors.slice().sort());assertRows(rows,residualRows);
 for(const file of OWN)assert.deepEqual(errorsFor(file,read(file)),[],'whole owned file '+file);
 assert.equal(rows.filter(r=>r.file==='js/facade_atlas.js').length,0);
 const duplicated=rows.filter(r=>r.file==='js/facade_atlas.js'&&r.line===1207&&r.column===26);
 assert.deepEqual(duplicated.map(r=>r.occurrence),[]);
 for(const row of expectedRows)assert.throws(()=>assertRows([...residualRows,row],residualRows),{code:'ERR_ASSERTION'});
});

test('RGCLEAN3b frozen census rejects every added, removed, duplicate or changed occurrence',()=>{
 for(let i=0;i<expectedRows.length;i++)for(const alter of [
  rows=>rows.splice(i,1), rows=>rows.push({...rows[i]}),
  rows=>{rows[i]={...rows[i],reason:'changed reason'};},
  rows=>{rows[i]={...rows[i],expression:'changed expression'};},
  rows=>{rows[i]={...rows[i],occurrence:rows[i].occurrence+1};},
  rows=>{rows[i]={...rows[i],column:rows[i].column+1};},
 ]){const rows=structuredClone(expectedRows);alter(rows);assert.throws(()=>assertRows(rows),{code:'ERR_ASSERTION'});}
 assert.throws(()=>assertRows([...expectedRows,{...expectedRows[0],file:'js/new.js'}]),{code:'ERR_ASSERTION'});
});

test('RGCLEAN3b immutable dispatch expressions map each shifted span without stripping coordinates',()=>{
 for(const file of OWN){
  const source=old(file),input=p=>p===file?source:read(p),configured=configure(input);
  assert.deepEqual(rowsFor(file,source,configured),DISPATCH_ROWS.filter(row=>row.file===file));
 }
 const source=read(OWN[0]);
 assert.ok(source.includes('drawMap(s);'),'same forwarder survives; only its text authority changes');
});

test('RGCLEAN3b restoring each owned painter/forwarder expression fails its whole-file gate',()=>{
 const mutations=[
  [OWN[0],"drawUiText(ctx,uiFormat(contentText(NUMBERS,'disc'),{d:b.number}),x+7,y+4)","ctx.fillText(String(b.number),x+7,y+4)",'String(b.number)'],
  // The forwarded `s` never changed. Restoring its original numeric painter
  // must restore the refusal at that same surviving drawMap(s) call as well.
  [OWN[0],"drawUiText(ctx,uiFormat(contentText(NUMBERS,'disc'),{d:b.number}),x+7,y+4)","ctx.fillText(String(b.number),x+7,y+4)",'s'],
  [OWN[1],"drawUiText(ctx,uiFormat(contentText(NUMBERS,'disc'),{d:p.number}),16,23,undefined,{stroke:true})","ctx.strokeText(p.number===null?'N':String(p.number),16,23)","p.number===null?'N':String(p.number)"],
  [OWN[1],"drawUiText(ctx,uiFormat(contentText(NUMBERS,'disc'),{d:p.number}),16,23)","ctx.fillText(p.number===null?'N':String(p.number),16,23)","p.number===null?'N':String(p.number)"],
 ];
 assert.equal(mutations.length,DISPATCH_ROWS.filter(own).length);
 for(const [file,from,to,expression]of mutations){
  const source=read(file);assert.ok(source.includes(from),from);
  const bad=source.replace(from,to),input=p=>p===file?bad:read(p),configured=configure(input);
  assert.notDeepEqual(errorsFor(file,bad,configured),[],file+': '+to);
  assert.ok(rowsFor(file,bad,configured).some(row=>row.expression===expression),file+': restored '+expression);
 }
});

const {pilotPlugin}=await import('../../js/shared/v2/jobs/port/pilot.js');
const {createPilotProps}=await import('../../js/jobs4/port/pilot_props.js');
const {loadTables}=await import('../v2/harness.mjs');
const jobsTable=loadTables().jobs.rows;
const taskFor=()=>structuredClone(pilotPlugin.makeTask('rgclean3b-numeric','tho',{jobsTable,gameHour:12}));
function meshState(root){
 const rows=[];root.updateMatrixWorld(true);root.traverse(o=>{
  if(!o.geometry)return;const g=o.geometry,bytes=a=>sha(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
  rows.push({name:o.name,type:o.type,matrix:o.matrix.elements,visible:o.visible,
   attributes:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,bytes(a)])),index:g.index&&bytes(g.index),
   material:[o.material].flat().map(m=>({type:m.type,color:m.color?.toArray(),side:m.side,transparent:m.transparent,opacity:m.opacity,vertexColors:m.vertexColors,map:m.map&&{width:m.map.image?.width,height:m.map.image?.height,colorSpace:m.map.colorSpace,minFilter:m.map.minFilter,magFilter:m.map.magFilter}}))});
 });return rows;
}
function captureProps(make,value){
 const task=taskFor();for(const b of task.buoys)b.number=value;
 const r=recording({omitEmpty:false}),previous=Math.random,draws=[];let seed=12345,props;
 try{
  Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=seed/4294967296;draws.push(n);return n;};
  props=make({task,profile:'T1',canvasFactory:r.canvas});
  return {ops:r.ops,geometry:meshState(props.root),draws,stats:props.stats()};
 }finally{props?.dispose();Math.random=previous;}
}
const finiteNumbers=[0,-0,-1,.125,-2.75,Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER+1,Number.MAX_VALUE,Number.MIN_VALUE];
const invalidNumbers=[NaN,Infinity,-Infinity,'7','untrusted',undefined,{}];
test('RGCLEAN3bFU buoy tag golden keeps stroke before fill, width 3 and exact numeric/north labels',()=>{
 for(const [number,label]of [[null,'N'],[0,'0'],[7,'7'],[-1,'-1'],[12.5,'12.5']]){
  const text=captureProps(createPilotProps,number).ops.filter(o=>/^(?:fill|stroke)Text$/.test(o.call));
  const labels=[...taskFor().buoys.map(()=>label),'N'],expected=[];
  for(let light=0;light<2;light++)for(const value of labels){
   for(const call of ['strokeText','fillText'])expected.push({call,args:[value,16,23],lineWidth:3,
    font:'700 13px "Saira Condensed", sans-serif',textAlign:'center',textBaseline:'middle',
    ink:call==='strokeText'?'#10252F':'#FFFFFF'});
  }
  assert.deepEqual(text.map(({call,args,style})=>({call,args,lineWidth:style.lineWidth,font:style.font,
   textAlign:style.textAlign,textBaseline:style.textBaseline,ink:style[call==='strokeText'?'strokeStyle':'fillStyle']})),expected,'buoy number '+number);
 }
});

test('RGCLEAN3bFU both real-tree purity oracles accept reviewed subsets across separators and reject new impurities',async()=>{
 const {checkPurity}=await import('../../tools/v2/purity_check.mjs');
 for(const [file,name]of [
  ['tests/v2/contracts.test.mjs','shared modules stay pure, frozen exports and no live imports'],
  ['tests/v2/nx12_purity.test.mjs','NX12 actual shared v2 tree is checked without source execution'],
 ]){
  const source=read(file),callbacks=[];
  walk(parse(source),node=>{
   if(node.type==='CallExpression'&&node.callee.name==='test'&&node.arguments[0]?.value===name)callbacks.push(node.arguments[1]);
  });
  assert.equal(callbacks.length,1,'exercise the existing oracle in '+file);
  const callback=source.slice(callbacks[0].start,callbacks[0].end)
   .replaceAll('import.meta.url',JSON.stringify(new URL(file,root).href))
   .replace("const { checkPurity } = await import('../../tools/v2/purity_check.mjs');",'');
  const invoke=Function('assert','fs','fileURLToPath','api','checkPurity','return ('+callback+')();');
  let reviewed;
  const replay=violations=>invoke(assert,fs,fileURLToPath,{},options=>{
   reviewed??=checkPurity(options).violations;
   // Keep the real scan/read coverage assertions active for every replay.
   for(const entry of [...options.entries,'js/shared/life2.js','js/hobby/kite_sim.js'])options.readSource(entry);
   const rows=violations??reviewed;
   return {ok:rows.length===0,violations:rows};
  });
  await replay();
  for(let mask=0;mask<2**reviewed.length;mask++){
   const subset=reviewed.filter((_,i)=>mask&(1<<i));
   for(const separator of ['/','\\']){
    const path=value=>value.replaceAll('/',separator);
    await replay(subset.map(v=>({...v,file:path(v.file),message:path(v.message),chain:v.chain.map(path)})));
   }
  }
  const extra={file:'js/shared/v2/new_impurity.js',line:1,column:1,rule:'ambient-reference',message:'window',chain:['js/shared/v2/new_impurity.js']};
  for(const rows of [[extra],[...reviewed,extra]])await assert.rejects(async()=>replay(rows),{code:'ERR_ASSERTION'},file+': reject a new real impurity');
  for(const v of reviewed){
   for(const change of [{line:v.line+1},{column:v.column+1},{chain:[...v.chain,'unexpected dependency']}]){
    await assert.rejects(async()=>replay([{...v,...change}]),{code:'ERR_ASSERTION'},file+': retain exact diagnostic details');
   }
  }
 }
});

test('RGCLEAN3b finite numeric bounds preserve exact stroke/fill/style, geometry and RNG; nonnumbers never paint',async()=>{
 const baseline=await sourceModule(OWN[1],old(OWN[1]));
 for(const number of finiteNumbers){
  const actual=captureProps(createPilotProps,number),before=captureProps(baseline.createPilotProps,number);
  assert.deepEqual(actual,before,'finite '+number);
  const text=actual.ops.filter(o=>/^(?:fill|stroke)Text$/.test(o.call));
  assert.ok(text.some(o=>o.args[0]===String(number)));
  for(let i=0;i<text.length;i+=2){assert.equal(text[i].call,'strokeText');assert.equal(text[i+1].call,'fillText');assert.deepEqual(text[i].args,text[i+1].args);}
 }
 for(const value of invalidNumbers){
  const actual=captureProps(createPilotProps,value),text=actual.ops.filter(o=>/^(?:fill|stroke)Text$/.test(o.call));
  assert.ok(text.length);assert.ok(text.every(o=>o.args[0]==='N'),'only the north sentinel paints');
 }
});

test('RGCLEAN3b real map forwarder accepts all finite numeric bounds, rejects other values and keeps empty context safe',async()=>{
 const prefix=read('tests/v2/g3d_mount.test.mjs').split("test('G3d disabled mount")[0];
 const {environment}=await sourceModule('tests/v2/g3d_mount.test.mjs',prefix+'\nexport {environment};');
 const expose=source=>source.replaceAll('import.meta.url',JSON.stringify(new URL(OWN[0],root).href)).replace('return Object.freeze({update:Object.freeze(update)', 'return Object.freeze({paintMap:drawMap,update:Object.freeze(update)');
 const current=await sourceModule(OWN[0],expose(read(OWN[0]))),baseline=await sourceModule(OWN[0],expose(old(OWN[0])));
 function paint(module,value){
  const e=environment(),r=recording({omitEmpty:false}),create=e.doc.createElement;
  e.doc.createElement=tag=>{const n=create(tag);if(tag==='canvas'){const cv=r.canvas();n.getContext=()=>cv.getContext('2d');}return n;};
  const task=taskFor(),m=module.mountPilot({...e.options,task});
  try{
   const state=m.snapshot().simulation.state;
   for(const b of task.buoys){b.number=value;b.position={x:state.ship.x,z:state.ship.z};}
   r.ops.length=0;m.paintMap(state);return r.ops;
  }finally{m.dispose();m.dispose();}
 }
 for(const number of finiteNumbers)assert.deepEqual(paint(current,number),paint(baseline,number),'map '+number);
 for(const value of invalidNumbers)assert.ok(!paint(current,value).some(o=>/Text$/.test(o.call)));
 assert.equal(current.mountPilot({enabled:false}).snapshot(),null);
});

test('RGCLEAN3b canonical service table is registered, paired, entirely scanned, and rejects forged/unpaired copy',async()=>{
 const {fishingPropText}=await import('../../js/shared/v2/jobs/service/fishing.js');
 for(const file of ['content/v2/jobs_service.json','content/v2/ui/nametags.json']){
  assert.deepEqual(scanContentJson(file,read(file)).hits,[],file+': ENTIRE table');
  assert.deepEqual(scanContentPairs(JSON.parse(read(file)),{file}),[]);
  assert.ok(selectFiles([file],rules).files.includes(file));
 }
 const file='content/v2/jobs_service.json',raw=JSON.parse(read(file)),key=['props','wooden_river_boat'];
 assert.deepEqual({vi:raw.props.wooden_river_boat.vi,en:raw.props.wooden_river_boat.en},{vi:'thuyền gỗ',en:'wooden river boat'});
 const table=contentTable(raw,file);
 for(const lang of ['vi','en']){
  const value=fishingPropText('wooden_river_boat',lang);assert.ok(isUiText(value));assert.equal(uiPlain(value),raw.props.wooden_river_boat[lang]);
  assert.equal(uiPlain(contentText(table,key,lang)),uiPlain(value));
 }
 assert.throws(()=>contentText(raw,key),/ui_text_unregistered/);
 const missing=structuredClone(raw);delete missing.props.wooden_river_boat.en;
 assert.ok(scanContentPairs(missing,{file}).some(f=>f.pointer==='/props/wooden_river_boat'));
 const forged="import {contentTable,contentText,drawUiText} from './shared/ui_text.js'; const t=contentTable({name:{vi:'Tên',en:'Name'}},'content/v2/jobs_service.json');drawUiText(ctx,contentText(t,'name'),0,0);";
 assert.notDeepEqual(errorsFor('js/forged.js',forged),[]);
 for(const file of [...OWN,'js/shared/v2/jobs/service/fishing.js','js/shared/v2/jobs/service/design.js'])assert.deepEqual(scanBrandText(file,read(file)).hits,[]);
 const fishing=read('js/shared/v2/jobs/service/fishing.js');
 assert.match(fishing,/contentTable\(serviceContent, 'content\/v2\/jobs_service\.json'\)/);
 assert.match(fishing,/design\.props\.wooden_river_boat\.dims/);
});

test('RGCLEAN3b protection pins, defaults, immutable fixtures and SENS1 nonowned fields stay byte-identical',()=>{
 const protectedFiles=['tools/build_pages.mjs','tools/source_text_context.mjs','tools/ci_brand_grep.mjs','js/shared/ui_text.js','tools/pages_manifest.json','tools/i18n_content_allow.json',
  ...execFileSync('git',['ls-tree','-r','--name-only',BASE],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:32*1024*1024}).trim().split('\n').filter(f=>/baseline/i.test(f)||f.startsWith('tests/i18n/fixtures/nx128_service/'))]; // only files present at dispatch
 // Retain every dispatch byte except the reviewed school include and the
 // exact CVHKHU2 sign-table include added by owner commit 3edab3624.
 // LMSIGN1 Part C/WRITE_SET: exactly one reader table; source URLs remain excluded.
 const hvtTurnInclude=/    \{"glob": "content\/traffic\/hvt_turnaround\.json", "why": "HVT1: original bilingual construction boundary and return sign"\},\n(?=    \{"glob": "content\/places\/info\.json")/g; // HVT1 owner: exact turnaround sign include and position.
 const placeInfoInclude=/    \{"glob": "content\/places\/info\.json", "why": "LMSIGN1: original bilingual landmark reader; research sources stay off the client"\},\n(?=    \{\n      "glob": "assets\/npcm\/portraits\/guide_128\.webp")/g;
 const campusInclude=/    \{\n      "glob": "content\/lm\/thptnq_signs\.json",\n      "why": "THPT Ngo Quyen campus sign copy, registered by js\/lm\/thptnq_detail\.js; original procedural landmark artwork\."\n    \},\n(?=    \{\n      "glob": "content\/lm\/thcsnq_signs\.json")/g; // NQCAMPUS4C exact include and position
 const schoolInclude=/    \{\n      "glob": "content\/lm\/thcsnq_signs\.json",\n      "why": "[^"\n]+"\n    \},\n/g; // glob pinned, why text owned by RGFIXTHCS
 const culturalInclude=/    \{\n      "glob": "content\/lm\/cvhkhu2_signs\.json",\n      "why": "Viet Tiep cultural-arch sign copy, imported by js\/lm\/viettiep\.js; original procedural landmark artwork\."\n    \},\n(?=    \{\n      "glob": "assets\/facades\/manifest\.json")/g; // exact owner row and position, 3edab3624
 const maleIdleInclude=/    \{\n      "glob": "content\/npc4\/idle_male_m\{1,2\}\.json",\n      "why": "NPCIDLE3 reviewed Meshy male idle shortlist; compact numeric motion only\."\n    \},\n(?=    \{\n      "glob": "content\/npc4\/idle_n1\.json")/g; // exact numeric shortlist include owned by NPCIDLE3
 const match4v4Include=/    \{\n      "glob": "content\/match4v4\/\*\.json",\n      "why": "LT4V4 shared fixed team phrases and praise; original bilingual content\."\n    \},\n(?=    \{\n      "glob": "content\/dot3q\/\*\.json")/g; // LT4V4A exact additive include
 const idleInclude=/    \{\n      "glob": "content\/npc4\/idle_n1\.json",\n      "why": "NPCIDLE1 pinned male N1 rotation data for calm NPC idle; numeric animation only\."\n    \},\n(?=    \{\n      "glob": "content\/npc4\/expand\.json")/g; // exact numeric animation include owned by NPCIDLE1
 const namesakePhotoInclude=/    \{\n      "glob": "assets\/nq\/namesakes\/hoang_ngoc_phach\.jpg",\n      "why": "NQDANHNHAN1 public-domain 1933 portrait, owner approved 16\/11\/2026; provenance assets\/nq\/namesakes\/PROVENANCE\.json\."\n    \},\n(?=    \{\n      "glob": "assets\/nhahat_portrait\.jpg")/g; // owner 16/11 + NQDANHNHAN1 exact portrait include
 const classroomPhotosInclude=/    \{\n      "glob": "assets\/nq\/school_photos\/school_wall\.jpg",\n      "why": "NQCLASS2 owner school photo crops \(14\/11\/2026\); provenance assets\/nq\/school_photos\/PROVENANCE\.json\."\n    \},\n(?=    \{\n      "glob": "assets\/nhahat_portrait\.jpg")/g; // NQCLASS2 exact photo include and position
 const shuttleBInclude=/    \{\n      "glob": "content\/shuttle\/copy_b\.json",\n      "why": "DACAU2B: bilingual net, daily and duo copy registered by shuttle-modes\."\n    \},\n(?=    \{\n      "glob": "content\/shuttle\/copy\.json")/g; // DACAU2B Tasks 4/5: exact added copy registry row
 const shuttleCInclude=/    \{\n      "glob": "content\/shuttle\/copy_c\.json",\n      "why": "DACAU2C: bilingual cosmetic bag and market suggestion copy registered by shuttle-bag\."\n    \},\n(?=    \{\n      "glob": "content\/shuttle\/copy\.json")/g; // owner 16/11 + DACAU2C Task 3: exact catalog copy registry row
 const shuttleInclude=/    \{\n      "glob": "content\/shuttle\/copy\.json",\n      "why": "DACAU2A: bilingual ladder, HUD and result copy registered by shuttle-ladder\."\n    \},\n(?=    \{\n      "glob": "content\/nq\/\*\*\/\*\.json")/g; // DACAU2A Task 6/WRITE_SET: exact copy include and position
 for(const file of new Set(protectedFiles)){
  let current=read(file);
  if(file==='tools/pages_manifest.json')for(const include of [hvtTurnInclude,placeInfoInclude,namesakePhotoInclude,campusInclude,schoolInclude,culturalInclude,maleIdleInclude,idleInclude,classroomPhotosInclude,shuttleCInclude,shuttleBInclude,shuttleInclude,match4v4Include]){
   assert.equal((current.match(include)||[]).length,1,'exactly one reviewed sign include');current=current.replace(include,'');
  }
  // ENTRY1OR owner 16/11 + orchestrator 17/11: pin only the two reviewed auth keys.
  if(file==='tools/pages_manifest.json'){
   const auth=/  "authenticationAllowed": \[[\s\S]*\n  "_authenticationAllowedDoc": "[^"\n]*"\n/,approved=current.match(auth),dispatch=old(file).match(auth);
   assert.ok(approved&&dispatch,'exact authentication section');
   assert.equal(sha(approved[0]),'d83e3e3e14770d06c8162c685a040d785d4ad1fa3b6d90b4800a9b38e2127b76','ENTRY1OR exact auth keys');
   current=current.replace(auth,dispatch[0]);
  }
  // ENTRY1 §1 mandates the opt-in entryV2 build transform; retain an exact pin for every byte.
  assert.equal(sha(current),file==='tools/build_pages.mjs'?'8ddb4c53adcbaacf5a5af04f53756147697f080ddb2809f78c2cc776254fe43f':file==='tools/i18n_js_baseline.json'?'fe3319f3067d84cdb541b0890b6c28a7f9a5adf36c82051216a8d863098d6ef9':sha(old(file)),file);
 }
 for(const [file,names]of [['js/nq/flag.js',['NQ_DEFAULT','NQ_SYNC_DEFAULT']],['js/schools/flag.js',['SCHOOLS_DEFAULT']],['js/v2/flag.js',['V2_DEFAULT']]]){
  // Release-1 owner commit 1995c3693 enables only NQ and Schools.
  let current=read(file);
  // Owner 16/11 release 2: sync ON. Owner 19/11/2026 (FB-NQID, "players should see each other's NAME and
  // COHORT inside the campus — make it work"): identity ON. Exact bytes; supersedes orchestrator 17/11 R6 (identity OFF).
  if(file==='js/nq/flag.js'){
   const reviewed=old(file).replace('export const NQ_DEFAULT = false;','export const NQ_DEFAULT = true;')
    .replace('export const NQ_SYNC_DEFAULT = false;','export const NQ_SYNC_DEFAULT = true;\nexport const NQ_ID_SYNC_DEFAULT = true;')+
    "export function nqIdSyncEnabled(search) { return nqSyncEnabled(search) && value(search, 'nq2011id', NQ_ID_SYNC_DEFAULT); }\n";
   assert.equal(current,reviewed);continue;
  }
  for(const name of names){
   const enabled=name==='NQ_DEFAULT'||name==='SCHOOLS_DEFAULT';
   const declaration='export const '+name+' = '+enabled+';';
   assert.match(current,new RegExp('^'+declaration+'$','m'));
   if(enabled)current=current.replace(declaration,'export const '+name+' = false;');
  }
  assert.equal(current,old(file));
 }
 const original=JSON.parse(old('tests/fixtures/SENS1_preservation.json'));
 for(const file of OWN)original.files[file]=sha(read(file));
 const current=JSON.parse(read('tests/fixtures/SENS1_preservation.json'));
 // Later reviewed jobs may re-pin a nonowned file, but only to its exact current bytes.
 for(const file of Object.keys(original.files))if(!OWN.includes(file)&&current.files[file]!==original.files[file]&&current.files[file]===sha(read(file)))original.files[file]=current.files[file];
 assert.deepEqual(current,original);
});

test('RGCLEAN3b real JSON and rule/UI imports execute deterministically in a VM without ambient services',()=>{
 const source=`
  import vm from 'node:vm';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
  const root=process.cwd(),context=vm.createContext({TextEncoder,TextDecoder});
  vm.runInContext("globalThis.structuredClone=value=>JSON.parse(JSON.stringify(value));Date.now=()=>{throw Error('ambient clock')};Math.random=()=>{throw Error('ambient RNG')};globalThis.Intl=undefined;globalThis.fetch=undefined;globalThis.window=undefined;globalThis.document=undefined;",context);
  const cache=new Map();
  function load(file){
   if(cache.has(file))return cache.get(file);
   const bytes=fs.readFileSync(file,'utf8');let module;
   if(file.endsWith('.json')){
    const data=vm.runInContext('JSON.parse('+JSON.stringify(bytes)+')',context);
    module=new vm.SyntheticModule(['default'],function(){this.setExport('default',data);},{context,identifier:file});
   }else module=new vm.SourceTextModule(bytes,{context,identifier:file});
   cache.set(file,module);return module;
  }
  const module=load(path.join(root,'js/shared/v2/jobs/service/fishing.js'));
  await module.link((specifier,parent)=>{assert.ok(specifier.startsWith('.'),specifier);return load(path.resolve(path.dirname(parent.identifier),specifier));});await module.evaluate();
  const api=module.namespace,ui=cache.get(path.join(root,'js/shared/ui_text.js')).namespace;
  assert.equal(ui.uiPlain(api.fishingPropText('wooden_river_boat','vi')),'thuyền gỗ');
  assert.equal(ui.uiPlain(api.fishingPropText('wooden_river_boat','en')),'wooden river boat');
  const fixture=JSON.parse(fs.readFileSync(path.join(root,'tests/v2/fixtures/g6e_contexts.json'),'utf8'));
  const clock=cache.get(path.join(root,'js/shared/v2/clock.js')).namespace;
  for(const rank of ['hoc_viec','tho','tho_ca','chu']){
   const hour=['tho_ca','chu'].includes(rank)?23:10;
   context.input=JSON.stringify({position:fixture.spots.tam_bac,now:Math.ceil(clock.V2_CLOCK_EPOCH_MS+hour/24*clock.GAME_DAY_S*1000),weather:fixture.weather});
   const ctx=vm.runInContext('JSON.parse(input)',context),a=api.fisherPlugin.makeTask('vm-rgclean3b',rank,ctx),b=api.fisherPlugin.makeTask('vm-rgclean3b',rank,ctx);
   assert.equal(a.kind,'service_task');assert.equal(api.isFishingTask(a),true);assert.equal(JSON.stringify(a),JSON.stringify(b));
  }
  console.log('VM real imports/tables: four ranks and both languages PASS; no clock/RNG/Intl/fetch/DOM');
 `;
 const env={...process.env};delete env.NODE_TEST_CONTEXT;
 const result=spawnSync(process.execPath,['--experimental-vm-modules','--input-type=module','-e',source],{cwd:root,env,encoding:'utf8',timeout:60000,maxBuffer:1024*1024});
 assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);assert.match(result.stdout,/four ranks and both languages PASS/);
});
