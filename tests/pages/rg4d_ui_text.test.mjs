await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,existsSync} = await import('node:fs');
const {fileURLToPath} = await import('node:url');
const {spawnSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {checkContent,compileRules,releaseText,selectFiles,parseSignBaseline,signFindings} = await import('../../tools/build_pages.mjs');
const {publicPlacesFromSources,classifySourceText} = await import('../../tools/source_text_context.mjs');
const ROOT = new URL('../../', import.meta.url);
const read = file => { const url=new URL(file,ROOT);assert.ok(existsSync(url),'RG4d missing source/content: '+file);return readFileSync(url,'utf8'); };
const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
// Match planBuild's provider: the same committed public-place sources.
rules.publicPlaces = publicPlacesFromSources({landmarkSigns: read('tools/pano_loop/sign_generic.mjs'), landmarks: read('js/landmarks.js'), soIndex: read('content/v2/so_index.json')});
rules.signBaseline = parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
const errors = file => { const source = read(file); return checkContent(file, releaseText(file, source).check, rules, source).errors; };
const classify = file => classifySourceText({path:file,source:read(file),publicPlaces:rules.publicPlaces});
const fixture = file => JSON.parse(read('tests/pages/fixtures/rg4d/'+file));

test('RG4d nametags.js has no source-context errors', () => {
  const errs = errors('js/net/nametags.js');
  assert.deepEqual(errs.filter(e => /^js\/net\/nametags\.js:/.test(e) && /source-context/.test(e)), [], 'RG4d refused: ' + JSON.stringify(errs.slice(0,8)));
});

for (const file of ['js/club_world.js','js/phone/quan.js','js/interior/entrances.js','js/interior/scene.js','js/interior/shop4.js','js/interior/place_text.js','js/ui/share.js','js/discover.js','js/discover_actions.js']) {
  test('RG4d release gate: '+file,()=>assert.deepEqual(errors(file),[]));
}

test('RG4d market sign text is proven; every residual belongs to a numeric/object argument',()=>{
  const file='js/interior/special/chosat.js',source=read(file),context=classify(file);
  const unknown=context.signs.filter(s=>s.unknown);
  // RG4a R1s clears proved numeric arrays, empty options and literal styles.
  // The DATA-derived position remains unproved; keep its exact diagnostic.
  assert.equal(unknown.length,1);
  assert.deepEqual(unknown.map(n=>source.slice(n.start,n.end)),['[p.x,1.5,p.z]']);
  for(const n of unknown) {
    assert.equal(n.reason,'Non-string sign input');
    assert.match(source.slice(n.start,n.end),/^(?:\[|\{)/);
    assert.ok(n.start>n.sink.start+'kit.sign('.length,'text argument must be cleared');
  }
  assert.deepEqual(context.errors,[]);
  assert.ok(context.signs.some(s=>s.text==='Khu 1A'));
  assert.ok(context.signs.some(s=>s.text==='Lên tầng'));
});

test('RG4d theatre text arguments clear; numeric/object diagnostics retain their meaning',()=>{
  const file='js/interior/special/nhahat.js',source=read(file),context=classify(file);
  const row=source.split('\n').findIndex(s=>s.includes('kit.sign(ROW_LETTERS[i],'))+1;
  assert.ok(row>0);
  const target=context.signs.filter(s=>s.unknown&&s.line===row);
  assert.equal(target.length,1);
  assert.ok(target.every(s=>s.reason==='Non-string sign input'&&source[s.start]==='['));
  const canonical=n=>({expression:source.slice(n.start,n.end),sink:source.slice(n.sink.start,n.sink.end).replace('ROW_LETTERS[i]','String.fromCharCode(65+i)').replace('LOBBY_TEXT[prop]',"prop==='info_board'?'Lịch diễn\\nNhà hát lớn':`Đêm nhạc\\nGiai điệu phố cảng`"),reason:n.reason});
  // Only the R1s/RG4aFU-proved arguments leave the historical residual set.
  // Dynamic position, dimensions, rotation and style must still match exactly.
  const cleared=new Set(['[.22,.22]','[11,9.3,.18]','[9,.45]','{}',
    "{bg:'w.cream',ink:'wd.lacquer'}",'[4.5,2.55,.05]','[1.8,.4]',
    "{bg:'m.brass',ink:'ink'}",'[9,6.1,.18]','[6,.5]',
    "{bg:'w.cream',ink:'wd.lacquer',font:'Baloo 2'}"]);
  const expected=fixture('base_residual.json')[file].filter(n=>!n.expression.startsWith("prop==='info_board'?")&&!cleared.has(n.expression));
  assert.equal(expected.length,5);
  const unknown=context.signs.filter(s=>s.unknown);
  assert.deepEqual(unknown.map(canonical),expected);
  for(const n of unknown) {
    const expression=source.slice(n.start,n.end);
    // RG4a also owns conditional position/rotation arguments: preserve the actual refusal.
    assert.ok(n.reason==='Non-string sign input'||n.reason==='Branch-dependent sign text');
    assert.match(expression,/^(?:\[|\{|left\?)/);
  }
  assert.deepEqual(context.errors,[]);
});

test('RG4d postcard keeps only the existing scalar stamp and its forwarded echo',()=>{
  const file='js/ui/tour-postcard.js',context=classify(file);
  assert.equal(context.signs.filter(s=>s.unknown).length,2);
  assert.ok(context.signs.filter(s=>s.unknown).every(s=>s.reason==='Unresolved scalar conversion'));
  assert.deepEqual(context.errors,[]);
  assert.match(read(file),/g\.fillText\(String\(total\),1070,814,52\)/);
  assert.deepEqual(context.uiText.contentRefs.map(r=>r.path),['content/tour/postcard.json']);
});

test('RG4d the original moderator-passing paint operations match the pinned BASE',async()=>{
  const {paintLog}=await import('./fixtures/rg4d/oplog.mjs');
  const actual=await paintLog(),base=fixture('base_paint.json');
  assert.equal(actual.log.length,base.calls);
  assert.equal(actual.sha,base.sha);
  for(const [section,expected] of Object.entries(base.sections)) {
    const ops=actual.log.filter(row=>row.section===section);
    assert.equal(ops.length,expected.calls,section);
    assert.equal(createHash('sha256').update(JSON.stringify(ops)).digest('hex'),expected.sha,section);
  }
});

test('RG4d refused names/notices use content fallbacks and letter gestures leave blank cells',async()=>{
  const {paintLog}=await import('./fixtures/rg4d/oplog.mjs');
  const {log}=await paintLog(undefined,{refused:true});
  const draws=log.filter(r=>r.op==='fillText'||r.op==='strokeText');
  assert.ok(draws.every(r=>typeof r.args[0]==='string'&&!r.args[0].includes('NQSCHOOL')));
  const texts=section=>draws.filter(r=>r.section===section).map(r=>r.args[0]);
  assert.ok(texts('nametags.vi').includes('Người chơi'));
  assert.ok(texts('nametags.en').includes('Player'));
  assert.ok(texts('nametags.vi').includes('#1234'));
  assert.ok(!texts('nametags.vi').includes('letters'));
  for(const section of ['club_world','entrances','scene.club.vi'])assert.ok(texts(section).includes('Hội'),section);
  assert.ok(texts('club_world').includes('Welcome to the club headquarters.'));
  assert.ok(texts('scene.club.vi').includes('Welcome to the club headquarters.'));
  assert.ok(texts('quan').includes('Quán'));
  assert.ok(texts('shop4').includes('Cửa hàng'));
  assert.ok(texts('postcard').includes('Người bạn Phố Cảng đã đi một vòng phố Cảng'));
});

test('RG4d postcard uses both languages, all caption thresholds and the original count/name bounds',async()=>{
  const {paintLog}=await import('./fixtures/rg4d/oplog.mjs');
  const {checkBoardText}=await import('../../js/nq/board/rules.js');
  const content=JSON.parse(read('content/tour/postcard.json'));
  for(const [stampTotal,postcardName,postcardLang] of [[-2,'Hải An','vi'],[4.9,'Hải An '.repeat(12),'en'],[7,'NQSCHOOL','en']]) {
    const {log}=await paintLog(undefined,{stampTotal,postcardName,postcardLang});
    const text=log.filter(r=>r.section==='postcard'&&r.op==='fillText').map(r=>r.args[0]);
    const verdict=checkBoardText(postcardName.slice(0,60),{freeSay:true}),name=verdict.ok?verdict.text:content.friend[postcardLang];
    const total=Math.max(0,stampTotal),n=Math.max(0,Math.floor(Number(total)||0)),i=total>=7?0:total>=4?1:2;
    assert.equal(text[0],content.title[postcardLang].replace('{name}',name));
    assert.equal(text[1],content.captions[i][postcardLang].replace('{n}',n));
    assert.equal(text[2],String(total));
  }
});

test('RG4d content preserves BASE literals, outfits, shop types and mall zones in NFC',async()=>{
  const {OUTFITS}=await import('../../js/shared/roleplay.js');
  const {SHOP_TYPES,MALL_ZONES}=await import('../../js/shared/interior.js');
  read('content/v2/ui/nametags.json');read('content/v2/ui/places.json');
  const {default:N}=await import('../../content/v2/ui/nametags.json',{with:{type:'json'}});
  const {default:P}=await import('../../content/v2/ui/places.json',{with:{type:'json'}});
  assert.deepEqual(N,{away:{vi:'vắng mặt',en:'away'},role_line:'· {role}',disc:'{d}',icon:'{icon}',anon:{vi:'Người chơi',en:'Player'},roles:Object.fromEntries(OUTFITS.filter(o=>o.role_vi!==null&&o.role_en!==null).map(o=>[o.key,{vi:o.role_vi,en:o.role_en}]))});
  assert.deepEqual(P,{club:{notice_default:'Hội phố mình · Club gathering',level:'★ {level}',label_default:'Hội',bulletin:{vi:'Bảng tin Hội',en:'Club bulletin'},welcome:'Welcome to the club headquarters.'},stall_default:{vi:'Quán',en:'Stall'},shop_types:SHOP_TYPES,mall_entrance:'TT THƯƠNG MẠI',mall:'Trung tâm thương mại',mall_zones:MALL_ZONES,shop_default:'Cửa hàng'});
  for(const file of ['content/v2/ui/nametags.json','content/v2/ui/places.json','content/tour/postcard.json'])assert.equal(read(file),read(file).normalize('NFC'),file);
  const postcard=JSON.parse(read('content/tour/postcard.json'));
  assert.deepEqual(postcard.friend,{vi:'Người bạn Phố Cảng',en:'Phố Cảng friend'});
});

test('RG4d the frozen market/point/row tables cover every authored DATA value',async()=>{
  const {DATA:M}=await import('../../js/interior/special/data_chosat.js');
  const {DATA:N}=await import('../../js/interior/special/data_nhahat.js');
  const table=(file,name)=>{const match=read(file).match(new RegExp('const '+name+' = Object\\.freeze\\(([\\s\\S]*?)\\);'));assert.ok(match,'RG4d missing frozen table: '+name);return JSON.parse(match[1]);};
  const market=table('js/interior/special/chosat.js','MARKET_SIGN');
  assert.deepEqual(Object.fromEntries(Object.entries(market).map(([id,row])=>[id,row.vi])),Object.fromEntries(M.market.cells.map(c=>[c.id,c.vi])));
  assert.ok(Object.values(market).every(row=>typeof row.en==='string'&&row.en.trim()));
  const points=table('js/interior/special/chosat.js','POINT_SIGN');
  assert.deepEqual(points,{floor_up:'Lên tầng',floor_down:'Xuống tầng','1A':'Khu 1A','1B':'Khu 1B','1C':'Khu 1C','2A':'Khu 2A','2B':'Khu 2B','2C':'Khu 2C'});
  for(const c of M.market.cells)for(const p of c.pointsOut.filter(p=>['cell_link','floor_up','floor_down'].includes(p.act)))assert.equal(typeof points[p.act==='cell_link'?p.o.to:p.act],'string');
  const letters=table('js/interior/special/nhahat.js','ROW_LETTERS'),rows=Math.max(...Object.values(N.theatre).map(c=>c.seating?.rows??0));
  assert.ok(letters.length>=rows);
  for(let i=0;i<rows;i++)assert.equal(letters[i],String.fromCharCode(65+i));
  const lobby=read('js/interior/special/nhahat.js').match(/const LOBBY_TEXT = Object\.freeze\(\{\s*info_board:`([^`]+)`,\s*poster_board:`([^`]+)`/);
  assert.ok(lobby);assert.deepEqual(lobby.slice(1),['Lịch diễn\nNhà hát lớn','Đêm nhạc\nGiai điệu phố cảng']);
});

test('RG4d placeLabel returns UiText and the compatibility API shares one implementation',async()=>{
  read('js/interior/place_text.js');
  const {placeLabel}=await import('../../js/interior/place_text.js');
  const {uiPlain,isUiText}=await import('../../js/shared/ui_text.js');
  for(const [place,lang,expected] of [[{kind:'shop',type:'PHỞ'},'en','PHỞ'],[{kind:'mall'},'vi','Trung tâm thương mại'],[{id:'club:x',label:'NQSCHOOL'},'en','Hội'],[{},'vi','Cửa hàng']]) {
    const label=placeLabel(place,lang);assert.ok(isUiText(label));assert.equal(uiPlain(label),expected);
  }
  const {shouldShowExperienceLabel,shouldShowExperienceSign}=await import('../../js/discover_actions.js');
  assert.equal(shouldShowExperienceSign,shouldShowExperienceLabel);
  assert.doesNotMatch(read('js/discover.js'),/shouldShowExperienceSign/);
  assert.doesNotMatch(read('js/ui/share.js'),/\bbanner\(/);
  assert.match(read('js/ui/share.js'),/function showInviteNotice\(text, placeName\)/);
});

test('RG4d canonicalised nicknames keep the discriminator split without throwing',async()=>{
  const {recordingDocument}=await import('./fixtures/rg4d/oplog.mjs');
  const {createNameTags}=await import('../../js/net/nametags.js');
  const THREE=await import('three');
  const old=globalThis.document,dom=recordingDocument();globalThis.document=dom.document;
  try {
    for(const name of ['  Hải An#1234','Hải An#1234','   #1234']) {
      const tags=createNameTags({scene:new THREE.Scene(),declutter:false}),camera=new THREE.PerspectiveCamera(55,1,.1,200);
      camera.position.set(0,3,10);camera.lookAt(0,1,0);camera.updateMatrixWorld();
      dom.section(name);
      tags.begin(camera,.1);tags.args.set([0,1,0,10,0,100,.1]);tags.tagA(1,name,0,false,0);tags.end();tags.dispose();
      const text=dom.log.filter(r=>r.section===name&&r.op==='fillText').map(r=>r.args[0]);
      assert.ok(text.includes('#1234'),name);
      assert.ok(text.includes(name.trim()==='#1234'?'Người chơi':'Hải An'),name);
    }
  } finally {globalThis.document=old;}
});

test('RG4d name changes and forget invalidate the cached verdict across badge/outfit repaints',async()=>{
  const {recordingDocument}=await import('./fixtures/rg4d/oplog.mjs');
  const {createNameTags}=await import('../../js/net/nametags.js');
  const THREE=await import('three');
  const old=globalThis.document,dom=recordingDocument();globalThis.document=dom.document;
  try {
    const tags=createNameTags({scene:new THREE.Scene(),declutter:false}),camera=new THREE.PerspectiveCamera(55,1,.1,200);
    camera.position.set(0,3,10);camera.lookAt(0,1,0);camera.updateMatrixWorld();
    for(const [step,name,badge,ro,expected] of [[0,'Hải An#1234',0,0,'Hải An'],[1,'Hải An#1234',1,1,'Hải An'],[2,'NQSCHOOL#1234',0,1,'Người chơi'],[3,'Phố vui#1234',0,0,'Phố vui'],[4,'Hải An#1234',0,0,'Hải An']]) {
      if(step===4)tags.forget(1);
      dom.section(String(step));tags.begin(camera,.1);tags.args.set([0,1,0,10,0,100,.1]);tags.tagA(1,name,badge,false,ro);tags.end();
      const text=dom.log.filter(r=>r.section===String(step)&&r.op==='fillText').map(r=>r.args[0]);
      assert.ok(text.includes(expected));assert.ok(text.includes('#1234'));assert.ok(!text.some(s=>s.includes('NQSCHOOL')));
    }
    tags.dispose();
  } finally {globalThis.document=old;}
});

test('RG4d notices moderate 140 raw code points before splitting and never split an emoji pair',async()=>{
  const {recordingDocument}=await import('./fixtures/rg4d/oplog.mjs');
  const {createRoomScene}=await import('../../js/interior/scene.js');
  const {checkBoardText}=await import('../../js/nq/board/rules.js');
  const old=globalThis.document,dom=recordingDocument();globalThis.document=dom.document;
  const head=('Mời bạn ghé hội, ngồi cùng nhau ngắm phố và chuyện trò. ').slice(0,51)+'😀'+' Chiều nay cùng đi dạo, nghe tiếng gió và ngắm hàng cây bên đường. Hẹn bạn gặp lại.';
  const raw=Array.from(head+' Những ngày vui ở phố.').slice(0,140).join('');
  assert.equal([...raw].length,140);
  const verdict=checkBoardText(raw,{freeSay:true});assert.equal(verdict.ok,true);
  try {
    const view=createRoomScene({id:'club:fixture',kind:'club',label:'Hội phố',notice:raw+'NQSCHOOL',level:1},1);view.dispose();
    const lines=dom.log.filter(r=>r.op==='fillText'&&r.args[3]===720).map(r=>r.args[0]);
    assert.equal(lines.join(''),verdict.text);
    assert.ok(lines.every(s=>s.length<=52&&s.isWellFormed()));
    assert.ok(lines.some(s=>s.includes('😀')));
  } finally {globalThis.document=old;}
});

test('RG4d shop paint preserves registered catalogue references and plain metadata, with no redundant repaint',async()=>{
  const {recordingDocument}=await import('./fixtures/rg4d/oplog.mjs');
  const {createShop4Scene}=await import('../../js/interior/shop4.js');
  const {contentTable}=await import('../../js/shared/ui_text.js');
  const old=globalThis.document,dom=recordingDocument();globalThis.document=dom.document;
  const catalog=contentTable({name:{vi:'Dãy hàng '.repeat(25),en:'Market row '.repeat(25)}},'content/v2/ui/places.json');
  try {
    const place={shopType:'banh_da_cua',name:catalog.name,gameHour:()=>12},view=createShop4Scene(place,1);
    const text=()=>dom.log.filter(r=>r.op==='fillText').map(r=>r.args[0]);
    const mesh=view.scene.getObjectByName('shop4-sign');
    assert.equal(mesh.userData.text,catalog.name.vi);assert.deepEqual(text(),[catalog.name.vi]);
    view.update({place});assert.deepEqual(text(),[catalog.name.vi]);
    view.update({place:{...place,sign:'NQSCHOOL'}});assert.equal(mesh.userData.text,'Cửa hàng');
    view.update({place:{...place,name:{vi:'Quán phố',en:'Town stall'}}});assert.equal(mesh.userData.text,'Quán phố');
    view.dispose();
  } finally {globalThis.document=old;}
});

test('RG4d cellsink fixture passes checked strings unchanged and restores both methods on throw',async()=>{
  const {runDraw}=await import('./fixtures/rg4d/cellsink_interposer.js');
  const calls=[],ctx={fillText(...args){calls.push(['fill',this,...args]);},strokeText(...args){calls.push(['stroke',this,...args]);}};
  const fill=ctx.fillText,stroke=ctx.strokeText,stats={n:0},guard=(s,stats)=>{stats.n++;return s;};
  runDraw(ctx,stats,()=>{ctx.fillText('PHỞ',1,2,3);ctx.strokeText('CƠM',4,5);},guard);
  assert.deepEqual(calls,[['fill',ctx,'PHỞ',1,2,3],['stroke',ctx,'CƠM',4,5]]);
  assert.equal(stats.n,2);assert.equal(ctx.fillText,fill);assert.equal(ctx.strokeText,stroke);
  assert.throws(()=>runDraw(ctx,stats,()=>{throw Error('paint');},guard),/paint/);
  assert.equal(ctx.fillText,fill);assert.equal(ctx.strokeText,stroke);
  const actual=classifySourceText({path:'js/cellsink.js',source:read('tests/pages/fixtures/rg4d/cellsink_interposer.js')});
  assert.equal(actual.signs.filter(s=>s.unknown).length,6,'retain the classifier-rule witness, not an allowlist');
});

test('RG4d registered JSON ships and each temporary brand mutation is refused by the real CLI',async()=>{
  const {BRAND_WATCH}=await import('../../js/brands.js');
  const token=BRAND_WATCH.find(t=>/^[A-Z]{4,}$/.test(t));assert.ok(token);
  const paths=['content/v2/ui/nametags.json','content/v2/ui/places.json','content/tour/postcard.json'];
  assert.deepEqual(selectFiles(paths,rules).files.sort(),paths.slice().sort());
  for(const file of paths) {
    const tmp=mkdtempSync(new URL('fixtures/rg4d/.brand-',import.meta.url));
    try {
      const path=new URL(file,new URL('file://'+tmp+'/'));mkdirSync(new URL('.',path),{recursive:true});
      const json=JSON.parse(read(file));json.probe=token;writeFileSync(path,JSON.stringify(json));
      mkdirSync(tmp+'/js',{recursive:true});
      writeFileSync(tmp+'/js/probe.js',"import {loadContentTable} from './shared/ui_text.js';\nawait loadContentTable("+JSON.stringify(file)+");\n");
      const r=spawnSync(process.execPath,[fileURLToPath(new URL('tools/ci_brand_grep.mjs',ROOT)),'--root',tmp],{cwd:fileURLToPath(ROOT),encoding:'utf8',timeout:30000});
      assert.equal(r.status,1,r.stdout+r.stderr);
      assert.ok(r.stderr.includes(file+'#/probe:'),r.stderr);
    } finally {rmSync(tmp,{recursive:true,force:true});}
  }
});
