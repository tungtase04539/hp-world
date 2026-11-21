await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const {createHash}=await import('node:crypto');
const root=new URL('../../',import.meta.url);
const json=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));

const {contentTable,contentText,uiPlain}=await import('../../js/shared/ui_text.js');
const {validateCell}=await import('../../js/nq/contract.js');
const {validateLinks,createWalkGrid,entryPoint}=await import('../../js/nq/interior/layout.js');
const {createTracker,measure}=await import('../../js/nq/kit.js');
const {ROOM_BUDGETS}=await import('../../js/shared/interior.js');
const THREE=await import('three');
const {brandHits}=await import('../../tools/ci_brand_grep.mjs');
const {checkContent,releaseText,compileRules,planBuild,buildPages}=await import('../../tools/build_pages.mjs');
const {scanContentPairs}=await import('../../tools/check_i18n_content.mjs');
const hash=v=>createHash('sha256').update(typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v)).digest('hex');
const table=()=>contentTable(json('content/nq/namesakes.json'),'content/nq/namesakes.json');
const peopleIds=['hoang_the_thien','van_cao','nguyen_van_linh','hoang_ngoc_phach'];
const keys=(obj,list)=>assert.deepEqual(Object.keys(obj).sort(),list.slice().sort());
const paired=(p,maxVi=Infinity,maxEn=Infinity)=>{keys(p,['vi','en']);for(const [lang,max]of [['vi',maxVi],['en',maxEn]]){assert.equal(typeof p[lang],'string');assert.ok([...p[lang]].length<=max,p[lang]);}};
function strings(value,path='') {return typeof value==='string'?[[path,value]]:value&&typeof value==='object'?Object.entries(value).flatMap(([k,v])=>strings(v,path+'/'+k)):[];}
function freezeCheck(value){if(value&&typeof value==='object'){assert.ok(Object.isFrozen(value));Object.values(value).forEach(freezeCheck);}}

// The recorder includes every style property set, every drawing op, and drawn text.
// Its baseline hashes were obtained in a detached worktree at 9f5cce998.
async function canvases(run) {
 const original=document.createElement,fonts=document.fonts,all=[];
 document.fonts={load:async()=>[],ready:Promise.resolve()};
 document.createElement=tag=>{
  if(tag!=='canvas')return original(tag);
  const ops=[],drawn=[];
  const ctx=new Proxy({font:'400 16px sans-serif',measureText(s){return {width:[...s].length*Number(/([\d.]+)px/.exec(this.font)[1])*.58};},fillText(s,...args){drawn.push(s);ops.push(['fillText',s,...args]);}}, {get(t,k){if(k in t)return t[k];if(k==='createLinearGradient')return (...a)=>{ops.push([k,...a]);return {addColorStop(...b){ops.push(['addColorStop',...b]);}};};return (...a)=>ops.push([k,...a]);},set(t,k,v){t[k]=v;ops.push(['set',k,v]);return true;}});
  const canvas={width:0,height:0,getContext:()=>ctx,ops,drawn};all.push(canvas);return canvas;
 };
 try{return await run(all);}finally{document.createElement=original;if(fonts===undefined)delete document.fonts;else document.fonts=fonts;}
}
function inventory(group) {
 const resources=new Set();
 function add(r){if(!r||resources.has(r))return;resources.add(r);if(r.isMaterial)for(const v of Object.values(r))if(v?.isTexture)add(v);if(r.isCubeTexture)for(const v of r.image)if(v?.isTexture)add(v);}
 group.traverse(o=>{if(o.isInstancedMesh)add(o);if(o.geometry)add(o.geometry);for(const m of [].concat(o.material??[]))add(m);});return resources;
}
function jpeg(bytes){
 assert.equal(bytes.readUInt16BE(0),0xffd8);const markers=[];let width,height;
 for(let i=2;i<bytes.length;){assert.equal(bytes[i++],0xff);while(bytes[i]===0xff)i++;const marker=bytes[i++];if(marker===0xda||marker===0xd9)break;const size=bytes.readUInt16BE(i);assert.ok(size>=2&&i+size<=bytes.length);markers.push(marker);if([0xc0,0xc1,0xc2].includes(marker)){height=bytes.readUInt16BE(i+3);width=bytes.readUInt16BE(i+5);}i+=size;}
 return {width,height,markers};
}

// Owner 16/11: four named rooms, with the three new rooms upstairs in A2.
// This primary regression deliberately fails on the pinned dispatch base.
test('NQDANHNHAN1 four namesakes and the A2 upper veranda are shipped',async()=>{
 const table=json('content/nq/namesakes.json');
 assert.equal(table.schema,'nq.namesakes/1');
 assert.deepEqual(table.namesakes.map(p=>p.id),['hoang_the_thien','van_cao','nguyen_van_linh','hoang_ngoc_phach']);
 const {ROOM_LOADERS,NAMED_CLASSROOM_IDS}=await import('../../js/nq/rooms/registry.js');
 assert.deepEqual(NAMED_CLASSROOM_IDS,table.namesakes.slice(1).map(p=>p.room.cellId));
 for(const id of [...NAMED_CLASSROOM_IDS,'nq_hanh_lang_a2'])assert.equal((await ROOM_LOADERS[id]()).cellData().id,id);
});

test('NQDANHNHAN1 exact bilingual schema, source domains and school links',()=>{
 const t=table(),figures=json('content/nq/plaques.json').figures,history=json('content/nq/history.json').milestones;
 keys(t,['schema','historyId','labels','intro','namesakes']);
 assert.ok(history.some(m=>m.id===t.historyId));keys(t.labels,['line1','portraitPending','schoolLink','timeline','timelineRow','workItem','listSep','source']);
 for(const label of Object.values(t.labels))paired(label);
 keys(t.intro,['title','lines','note','sources']);paired(t.intro.title);paired(t.intro.note);assert.equal(t.intro.lines.length,3);t.intro.lines.forEach(line=>paired(line));
 const original=json('content/nq/rooms/hanh_lang.json').strings.room11;
 assert.equal(t.labels.line1.vi,original.line1.vi);assert.equal(t.labels.line1.en,'Classroom named after','R1 final English copy; old corridor output remains pinned');
 assert.deepEqual(t.namesakes[0].tileLines,{line2:original.line2,line3:original.line3});
 t.namesakes.forEach((p,i)=>{
  keys(p,['id','order','name','dedication','figureId','motif','tileLines','room','years','tagline','facts','schoolLinkFact','works','timeline','photo','sources',...(i?['card']:[])]);
  assert.equal(p.id,peopleIds[i]);assert.equal(p.order,i+1);paired(p.dedication);paired(p.years);paired(p.tagline,100);
  assert.equal(p.figureId,i?p.id:null);if(i)assert.ok(figures.some(f=>f.id===p.figureId));
  assert.equal(p.motif,['mountain_road','music_brush','pen_paper','open_book'][i]);
  keys(p.tileLines,['line2','line3']);Object.values(p.tileLines).forEach(v=>paired(v));
  keys(p.room,['number','onPlaque','cellId',...(i?['label']:[])]);assert.equal(p.room.onPlaque,false);
  if(i){paired(p.room.number);paired(p.room.label);keys(p.card,['title','origin','honour']);Object.values(p.card).forEach(v=>paired(v));assert.equal(p.room.number.vi,['32','31','30'][i-1]);}else assert.equal(p.room.number,'11');
  assert.equal(p.facts.length,6);p.facts.forEach(f=>paired(f,90,100));
  for(const lang of ['vi','en']){assert.match(p.facts[p.schoolLinkFact][lang],/Bonnal/);assert.match(p.facts[p.schoolLinkFact][lang],/Ngô Quyền/);}
  assert.equal(p.timeline.length,6);let previous='0000';
  for(const row of p.timeline){keys(row,['year','text']);assert.match(row.year,/^\d{4}$/);assert.ok(row.year>=previous);previous=row.year;paired(row.text,50,50);}
  keys(p.works,['label','items']);paired(p.works.label);assert.ok(p.works.items.length<=8);
  for(const item of p.works.items){assert.ok(Object.keys(item).every(k=>['title','year','kind'].includes(k)));assert.ok(item.title.length<=70);if(item.year!==null)assert.match(item.year,/^\d{4}$/);}
  for(const source of [...p.sources,...t.intro.sources]){keys(source,['url','domain']);assert.equal(source.domain,new URL(source.url).hostname.replace(/^www\./,''));}
 });
});

test('NQDANHNHAN1 text gates, existing nine-word shingle fixture and lyrics heuristic',()=>{
 const t=table(),fixture=new Set(json('tests/nq/nq05_source_shingles.json').hashes);
 const words=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
 for(const [path,value]of strings(t)){
  assert.equal(value,value.normalize('NFC'),path);assert.ok(value.isWellFormed(),path);assert.doesNotMatch(value,/\uFFFD|\n|\r/,path);assert.deepEqual(brandHits(value),[],path);
  assert.doesNotMatch(value,/(?<!hạng )(?<![\p{L}\p{M}])nhất(?![\p{L}\p{M}])/iu,path);assert.doesNotMatch(value,/\b(oldest|best|largest|biggest|greatest|first-ever)\b/i,path);
  for(const match of value.matchAll(/[“"«]([^”"»]+)[”"»]/gu))assert.ok(words(match[1]).length<6,path);
  const w=words(value);for(let i=0;i+9<=w.length;i++)assert.ok(!fixture.has(hash(w.slice(i,i+9).join(' ')).slice(0,12)),path+' copy shingle');
 }
 assert.deepEqual(scanContentPairs(t,{file:'content/nq/namesakes.json'}),[]);
 const rules=compileRules(json('tools/pages_manifest.json'));
 for(const file of ['content/nq/namesakes.json',...['namesake_panel','namesake_corridor','namesake_motifs','corridor_marker','classroom_atlas'].map(x=>'js/nq/tex/'+x+'.js')]){
  const source=fs.readFileSync(new URL(file,root),'utf8');assert.deepEqual(checkContent(file,releaseText(file,source).check,rules,source).errors,[],file);
 }
});

test('NQDANHNHAN1 licensed portrait is an exact small metadata-free local release asset',()=>{
 for(const p of table().namesakes){
  const photo=p.photo;assert.equal(!!photo.credit,photo.status==='pd');
  if(photo.status==='pd'){
   keys(photo,['status','commonsFile','commonsUrl','licence','credit','scan','creditItalic','src']);assert.equal(new URL(photo.commonsUrl).hostname,'commons.wikimedia.org');assert.match(photo.licence,/public domain/i);paired(photo.credit);
   for(const lang of ['vi','en'])assert.ok(photo.credit[lang].includes(photo.creditItalic));
   const bytes=fs.readFileSync(new URL(photo.src,root)),meta=jpeg(bytes),pvn=json('assets/nq/namesakes/PROVENANCE.json');
   assert.ok(bytes.length<=40000);assert.ok(Math.max(meta.width,meta.height)<=512);assert.ok(!meta.markers.includes(0xe1)&&!meta.markers.includes(0xed));assert.ok(!bytes.includes(Buffer.from('Exif'))&&!bytes.includes(Buffer.from('GPS')));
   assert.equal(pvn.schema,'nq.namesake_photos/1');assert.equal(pvn.output.sha256,hash(bytes));assert.equal(pvn.output.bytes,bytes.length);assert.deepEqual(pvn.output.size,[meta.width,meta.height]);assert.ok(pvn.output.jpegQuality>=75&&pvn.output.jpegQuality<=85);assert.match(pvn.imageRights,/1933/);assert.match(pvn.imageRights,/article 32/);assert.ok(pvn.ownerOk.text.includes('Ok tải ảnh đi'));
  }else keys(photo,['status']);
 }
});

test('NQDANHNHAN1 eight frozen cells validate, links are reciprocal and all seats remain reachable',async()=>{
 const {ROOM_LOADERS,NAMED_CLASSROOM_IDS}=await import('../../js/nq/rooms/registry.js');const cells=await Promise.all(Object.values(ROOM_LOADERS).map(async load=>(await load()).cellData()));
 assert.equal(cells.length,8);
 assert.deepEqual(validateLinks(cells),[]);   // NQQA1: mc_spot moved to the hall floor (was unreachable on the stage)
 for(const cell of cells){assert.deepEqual(validateCell(cell),{ok:true,errors:[]});freezeCheck(cell);}
 const hall=cells.find(c=>c.id==='nq_hanh_lang_a2');assert.equal(hall.W,16.4);assert.equal(hall.D,3);
 for(const id of NAMED_CLASSROOM_IDS){const c=cells.find(c=>c.id===id);assert.equal(hall.pointsOut.filter(p=>p.o.to===id).length,1);assert.equal(c.pointsOut.find(p=>p.id==='to_hanh_lang').o.to,hall.id);assert.ok(!c.pointsOut.some(p=>['teacher','duty_board'].includes(p.id)));assert.ok(c.rects.some(r=>r.prop==='namesake_memory'));}
 for(const cell of cells.filter(c=>c.id.startsWith('nq_lop_'))){const g=createWalkGrid(cell),entry=entryPoint(cell);assert.equal(cell.seats.length,48);for(const s of cell.seats)assert.ok(g.reachable(entry,s.approach),cell.id+':'+s.id);for(const p of cell.pointsOut)assert.ok(g.reachable(entry,p),cell.id+':'+p.id);
  for(let x=.375;x<cell.W-.3;x+=.25)for(let z=.375;z<cell.D-.3;z+=.25)if(g.canWalk(x,z))assert.ok(cell.pointsOut.filter(p=>Math.hypot(p.x-x,p.z-z)<=1.2).length<=3,cell.id+': crowded actions');
 }
});

test('NQDANHNHAN1 both production loaders resolve named cells and controller titles use registered room labels',async()=>{
 const {NAMED_CLASSROOM_IDS}=await import('../../js/nq/rooms/registry.js'),{createRoomLoader}=await import('../../js/nq/glue/rooms.js'),{createNqInterior}=await import('../../js/nq/interior/controller.js');
 const tables=await import('../../js/nq/glue/content.js'),{host,descend}=await import('./fixtures/nq01/rooms.test.mjs');
 const ids=['nq_hanh_lang_a2',...NAMED_CLASSROOM_IDS],loader=createRoomLoader({THREE,tier:0,tables,now:()=>1795134600000,emit(){},messages:()=>[],panels:()=>[],welcome:()=>null,lang:()=> 'vi'});
 try{for(const id of ids)assert.equal((await loader.loadRoom(id)).cellData().id,id);}finally{loader.dispose();}
 for(const lang of ['vi','en']){
  const h=host({lang}),controller=createNqInterior(h.game,{...h.options,strings:tables.interior});
  try{for(const id of ids){assert.equal(await controller.enter(id),true,id);assert.equal(controller.cell,id);const expected=id==='nq_hanh_lang_a2'?json('content/nq/rooms/hanh_lang_a2.json').label[lang]:table().namesakes.find(p=>p.room.cellId===id).room.label[lang];assert.equal(descend(h.body).find(el=>el.className.split(/\s+/).includes('nqTitle')).textContent,expected);await controller.leave();}}
  finally{await controller.dispose();}
 }
});

test('NQDANHNHAN1 room builds respect hard budgets, exact inventories and one atlas plus one panel',async()=>{
 const {ROOM_LOADERS,NAMED_CLASSROOM_IDS}=await import('../../js/nq/rooms/registry.js');
 for(const id of ['nq_lop_hoc',...NAMED_CLASSROOM_IDS,'nq_hanh_lang_a2'])for(let tier=0;tier<4;tier++){
  const m=await ROOM_LOADERS[id](),b=m.buildCell({tier});await b.ready;try{
   const use=measure(b.group),budget=ROOM_BUDGETS[tier];assert.deepEqual(b.stats(),use);assert.ok(use.calls<=budget.calls-12,JSON.stringify({id,tier,...use}));assert.ok(use.calls+2<=budget.calls);assert.ok(use.triangles<=budget.triangles*.8,JSON.stringify({id,tier,...use}));
   const ink=[],panels=[];b.group.traverse(o=>{if(o.isMesh)assert.equal(o.castShadow,false);if(o.userData.nqAtlas)ink.push(o);if(o.userData.nqNamesakePanel)panels.push(o);});
   if(id.startsWith('nq_lop_')){assert.equal(ink.length,1);assert.equal(panels.length,1);assert.equal(b.info.atlasCount,1);assert.equal(b.info.panelCount,1);assert.deepEqual([panels[0].material.map.image.width,panels[0].material.map.image.height],tier<2?[1024,878]:[1536,1317]);assert.ok(use.calls<=(tier<2?23:24));}
   const resources=inventory(b.group),counts=new Map();for(const r of resources)r.addEventListener('dispose',()=>counts.set(r,(counts.get(r)??0)+1));b.dispose();b.dispose();assert.equal(counts.size,resources.size);assert.ok([...counts.values()].every(n=>n===1));
  }finally{b.dispose();}
 }
});

const BASE={"base":"9f5cce998e31c4f1380b80cae0cfdbb49c3fc3c6","cellHashes":{"nq_lop_hoc":"5726ee0d47f92ca179d8ab5b453c5f0c594cbd72f92997fb0edf3d23812b0bc0","nq_hanh_lang":"8ac64e98d5a0c569a9ff2e4271e2486e6562dfe85d091750b973949c571ff26a"},"stats":{"nq_lop_hoc":{"0":{"calls":22,"triangles":8886},"1":{"calls":22,"triangles":10550},"2":{"calls":23,"triangles":13078},"3":{"calls":23,"triangles":13878}},"nq_hanh_lang":{"0":{"calls":19,"triangles":4750},"1":{"calls":19,"triangles":4862},"2":{"calls":19,"triangles":7818},"3":{"calls":19,"triangles":7930}}},"ops":{"nq_lop_hoc_1_vi":"43bb192fad5cf463bc52ad044ce9eb348bf46bcbd8bacad422b0ec8233bdc891","nq_lop_hoc_1_en":"8026250560af647fb5188511b01fc5f2a505b80fc36a238e1c841c381221b570","nq_lop_hoc_3_vi":"bfcee1ad3348bb1e2e2e21e61118dcff7cf0be6cb67f05a26e6372c3d7a153c1","nq_lop_hoc_3_en":"a10baf85c6e2c3c6738f558494cdce54414e0ebee3a5a08fa6943b289a71d3ca","nq_hanh_lang_1_vi":"766cbca28900da1ecd659627b229d0e859f66fa0b4cdb246287ac77d1ba1dcda","corridor_all_1_vi":"e286b16722df998d2d1eeb7fb7ca669a88efc50cf20a0cd63e3de34354d59bfa","nq_hanh_lang_1_en":"b18fd73cff51c020ab86dee0568d8518acddd02e98db2048c4b95161471549c3","corridor_all_1_en":"7b9fff5f3f3e5b9c9fbad61038486ae4d92a89dc8f9c311a70d9c303dafa8a48","nq_hanh_lang_3_vi":"766cbca28900da1ecd659627b229d0e859f66fa0b4cdb246287ac77d1ba1dcda","corridor_all_3_vi":"2d5a548f9a2dca7fd4254e684a40236b948ed640d83eb0244b2c4b24cea96242","nq_hanh_lang_3_en":"b18fd73cff51c020ab86dee0568d8518acddd02e98db2048c4b95161471549c3","corridor_all_3_en":"4f8af97d53813349051ee157d95b9ebd44726827aa6d7efa2c70fdefa9357e42"}};

test('NQDANHNHAN1 room 11 with NQDESK1 furniture, old corridor and atlas/style-op logs match their pins',async()=>{
 const classroom=await import('../../js/nq/rooms/lop_hoc.js'),corridor=await import('../../js/nq/rooms/hanh_lang.js');
 const c=structuredClone(classroom.cellData());delete c.parts.namesake_frame;c.rects=c.rects.filter(r=>r.id!=='namesake_frame');c.pointsOut=c.pointsOut.filter(p=>p.id!=='view_namesake');assert.equal(hash(c),'6eb45c597f94d20a7deb69d7809f364bb14afb77eb759a98efcb188914db064f');
 assert.equal(hash(corridor.cellData()),BASE.cellHashes.nq_hanh_lang);
 for(const [id,m]of [['nq_lop_hoc',classroom],['nq_hanh_lang',corridor]]){
  for(let tier=0;tier<4;tier++){const b=m.buildCell({tier});await b.ready;const before=m===classroom?{calls:21,triangles:[8742,10118,11974,12438][tier]}:BASE.stats[id][tier];assert.deepEqual(b.stats(),{calls:before.calls+(m===classroom?1:0),triangles:before.triangles+(m===classroom?50:0)});b.dispose();}
  for(const tier of [1,3])for(const lang of ['vi','en'])await canvases(async all=>{
   const b=m.buildCell({tier,lang,now:()=>1795150200000});await b.ready;const canvas=m===classroom?b.group.children.find(o=>o.userData.nqAtlas).material.map.image:b.group.children.find(o=>o.userData.nqRoom11Marker).material.map.image;
   assert.equal(hash({ops:canvas.ops,drawn:canvas.drawn}),BASE.ops[id+'_'+tier+'_'+lang],id+' atlas/style ops');
   if(m===corridor)assert.equal(hash(all.map(c=>({width:c.width,height:c.height,ops:c.ops,drawn:c.drawn}))),BASE.ops['corridor_all_'+tier+'_'+lang]);b.dispose();
  });
 }
});

test('NQDANHNHAN1 panel fits vi/en at T1/T3 and meets both projected font floors',async()=>{
 const {createNamesakePanel}=await import('../../js/nq/tex/namesake_panel.js'),{createInteriorCamera}=await import('../../js/nq/interior/camera.js');
 const classroom=await import('../../js/nq/rooms/lop_hoc.js'),cell=classroom.cellData();
 const follower=createInteriorCamera();follower.follow(cell.pointsOut.find(p=>p.id==='view_namesake'),cell);
 const evidence=new THREE.PerspectiveCamera(55,1448/1086,.01,20);evidence.position.set(1.45,1.75,3.45);evidence.lookAt(0,1.75,3.45);evidence.updateMatrixWorld(true);
 const pixels=(camera,row,viewport)=>{const z=4.15-row.x/1024*1.4,y=2.35-row.y/878*1.2;const a=new THREE.Vector3(.034,y,z).project(camera),b=new THREE.Vector3(.034,y-row.size/878*1.2,z).project(camera);return Math.abs(a.y-b.y)*viewport/2;};
 for(const p of table().namesakes)for(const tier of [1,3])for(const lang of ['vi','en'])await canvases(async()=>{
  const tracker=createTracker(),panel=createNamesakePanel({tier,tracker,namesake:p,lang});await panel.ready;
  try{
   assert.ok(panel.layout.length>15);for(const r of panel.layout){assert.ok(r.width<=r.w+1e-6,JSON.stringify({...r,text:uiPlain(r.text)}));assert.ok(r.x>=0&&r.x+r.w<=1024);assert.ok(r.y>=0&&r.y+r.size*1.2<=868,JSON.stringify({...r,text:uiPlain(r.text)}));
    if(r.kind==='header'||r.kind==='years'){assert.ok(r.size>=72);assert.ok(pixels(follower.camera,r,720)>=9,JSON.stringify({p:p.id,lang,r:r.kind,pixels:pixels(follower.camera,r,720)}));}
    if(r.kind==='body'){assert.ok(r.size>=24);assert.ok(pixels(evidence,r,1086)>=14);}
    if(r.kind==='header')assert.doesNotMatch(uiPlain(r.text),/\d/);
   }
   assert.equal(panel.layout.filter(r=>r.kind==='pending').map(r=>uiPlain(r.text)).join(' ').replace(/\s+/g,' ').trim(),table().labels.portraitPending[lang]);assert.equal(panel.canvas.ops.some(o=>o[0]==='drawImage'),false);assert.equal(panel.entries().length,16);
  }finally{panel.dispose();tracker.dispose();}
 });follower.dispose();
});

test('NQDANHNHAN1 local portrait loads after ready, italic credit and reader appear, late callback stays inert',async()=>{
 const {createNamesakePanel}=await import('../../js/nq/tex/namesake_panel.js');const previous=globalThis.Image,pending=[];
 globalThis.Image=class{naturalWidth=378;naturalHeight=510;constructor(){pending.push(this);}set src(url){this.url=url;}removeAttribute(k){if(k==='src')this.cancelled=true;}};
 try{await canvases(async()=>{
  const tracker=createTracker(),p=table().namesakes[3],panel=createNamesakePanel({tier:3,tracker,namesake:p});await panel.ready;
  assert.equal(pending.length,1);assert.equal(panel.photoDrawn(),false);assert.equal(panel.entries().length,16);
  const late=pending[0].onload;late();assert.equal(panel.photoDrawn(),true);
  const image=panel.canvas.ops.find(o=>o[0]==='drawImage');assert.ok(image);assert.deepEqual(image.slice(-4),[44,362,300,400]);
  const rows=panel.layout.filter(r=>r.kind==='credit');assert.equal(rows.map(r=>uiPlain(r.text)).join(''),p.photo.credit.vi);assert.ok(panel.canvas.ops.some(o=>o[0]==='set'&&o[1]==='font'&&o[2].startsWith('italic ')));
  assert.ok(rows.every(r=>r.y+r.size*1.2<=878&&r.width<=r.w+1e-6));
  const entries=panel.entries();assert.equal(entries.length,17);assert.ok(entries.every(e=>e.id==='namesake_rooms'&&!e.sourceLine));assert.equal(uiPlain(entries[1].text),p.tagline.vi);assert.deepEqual(entries.slice(2,8).map(e=>uiPlain(e.text)),p.facts.map(f=>f.vi));assert.deepEqual(entries.slice(8,14).map(e=>uiPlain(e.text)),p.timeline.map(r=>r.year+': '+r.text.vi));assert.equal(uiPlain(entries.at(-2).text),p.photo.credit.vi);assert.equal(uiPlain(entries.at(-1).text),'Nguồn: '+p.sources.map(s=>s.domain).join(' · '));
  const version=panel.texture.version;panel.dispose();panel.dispose();assert.equal(pending[0].onload,null);assert.equal(pending[0].onerror,null);assert.equal(pending[0].cancelled,true);late();assert.equal(panel.texture.version,version);tracker.dispose();
 });}finally{if(previous===undefined)delete globalThis.Image;else globalThis.Image=previous;}
});

test('NQDANHNHAN1 new dedication text has no digits, real numbers are separate, stencils stay blank',async()=>{
 const {createClassroomAtlas,CLASSROOM_ATLAS_REGIONS}=await import('../../js/nq/tex/classroom_atlas.js'),{ROOM_LOADERS}=await import('../../js/nq/rooms/registry.js');
 const previous=globalThis.Image;delete globalThis.Image;
 try{for(const lang of ['vi','en'])await canvases(async()=>{
  const hall=(await ROOM_LOADERS.nq_hanh_lang_a2()).buildCell({tier:1,lang});await hall.ready;
  const ink=hall.group.children.find(o=>o.userData.nqNamedCorridor),cv=ink.material.map.image;assert.deepEqual([cv.width,cv.height],[1024,1024]);
  // Each book is drawn once immediately and once after fonts, with the centenary ring separate from its three dedication lines.
  for(const p of table().namesakes.slice(1)){
   const lines=[table().labels.line1[lang],p.tileLines.line2[lang],p.tileLines.line3[lang]];for(const text of lines){assert.doesNotMatch(text,/\d/);assert.equal(cv.drawn.filter(s=>s===text).length,text===table().labels.line1[lang]?6:2);}
   assert.equal(cv.drawn.filter(s=>s===p.room.number[lang]).length,2);
   const tracker=createTracker(),atlas=createClassroomAtlas({tier:1,tracker,lang,room:{card:p.card,cardDecor:p.motif,number:p.room.number,stencil:null}});await atlas.ready;
   const r=CLASSROOM_ATLAS_REGIONS.stencil;let inTile=false,drawn=[];for(const op of atlas.canvas.ops){if(op[0]==='translate')inTile=op[1]===r[0]*1024&&op[2]===r[1]*1024;if(inTile&&op[0]==='fillText')drawn.push(op[1]);}assert.deepEqual(drawn,[]);atlas.dispose();tracker.dispose();
  }
  const entries=hall.entriesFor('view_named_intro');assert.equal(entries.length,4);assert.ok(entries.every(e=>e.id==='namesake_rooms'));assert.deepEqual(entries.slice(0,3).map(e=>uiPlain(e.text)),table().intro.lines.map(r=>r[lang]));assert.equal(uiPlain(entries.at(-1).text),table().intro.note[lang]);assert.ok(entries.at(-1).sourceLine);assert.ok(entries.slice(0,-1).every(e=>!e.sourceLine));assert.deepEqual(hall.entriesFor('missing'),[]);hall.dispose();
 });}finally{if(previous!==undefined)globalThis.Image=previous;}
});

test('NQDANHNHAN1 Image ownership remains two in room 11 and three only in the photo room',async()=>{
 const {ROOM_LOADERS}=await import('../../js/nq/rooms/registry.js');const previous=globalThis.Image;
 try{for(const id of ['nq_lop_hoc','nq_lop_van_cao','nq_lop_nguyen_van_linh','nq_lop_hoang_ngoc_phach']){
  const pending=[];globalThis.Image=class{constructor(){pending.push(this);}set src(v){this.url=v;}removeAttribute(){this.cancelled=true;}};
  const b=(await ROOM_LOADERS[id]()).buildCell({tier:0});await b.ready;assert.equal(pending.length,id==='nq_lop_hoang_ngoc_phach'?3:2);const callbacks=pending.map(p=>p.onload);b.dispose();for(const p of pending){assert.equal(p.onload,null);assert.equal(p.onerror,null);}for(const callback of callbacks)callback();
 }}finally{if(previous===undefined)delete globalThis.Image;else globalThis.Image=previous;}
});

test('NQDANHNHAN1 all three upper-veranda door numbers remain visible below the vaults',async()=>{
 const room=await import('../../js/nq/rooms/hanh_lang_a2.js');
 for(const tier of [0,3]){
  const b=room.buildCell({tier});await b.ready;b.group.updateMatrixWorld(true);
  try{for(const door of b.cell.rects.filter(r=>r.prop==='named_door')){
   const x=door.x+1.1,eye=new THREE.Vector3(x,1.75,2.55),target=new THREE.Vector3(x,2.99,.168);
   const backing=b.cell.rects.find(r=>r.prop==='named_number'&&r.o.namesake===door.o.namesake);
   assert.ok(Math.abs(backing.x+.15-x)<1e-9,'number backing follows the same door');
   const ray=new THREE.Raycaster(eye,target.clone().sub(eye).normalize());
   const first=ray.intersectObjects(b.group.children,true)[0];
   assert.ok(first?.object.userData.nqNamedCorridor,door.o.namesake+' number hidden behind ceiling geometry');
  }}finally{b.dispose();}
 }
});

test('NQDANHNHAN1 corridor loaders share the registry and L2 is on the existing upper D8 deck',async()=>{
 const {SITE}=await import('../../js/nq/site.js'),{anchorsFrom}=await import('../../js/nq/world/entrances.js'),{createNqInteractions}=await import('../../js/nq/world/interactions.js');
 const {buildTarget}=await import('../../tools/qa/nqcampus/probe.mjs'),built=await buildTarget();
 const l2=SITE.doors.L2;assert.equal(l2.host,'D8');assert.equal(l2.floor,1);assert.equal(l2.bayFromEast,3);assert.ok(Math.abs(built.decks.yAt(l2.x,l2.z,l2.y)-l2.y)<.01,'live emitted deck under upper-floor anchor');
 assert.deepEqual(SITE.doors.L1,{x:-264.959,z:259.225,bay:2,yaw:11.763});
 const anchors=anchorsFrom(),entered=[],strings={prompt:{gate:{vi:'',en:''},d1:{vi:'',en:''}},prefix:{vi:'',en:''}};
 const w=createNqInteractions({enabled:true,anchors,strings,controller:{enter:id=>entered.push(id)}}),item=w.provider({...l2},{}).find(i=>i.kind==='nq:l2');assert.ok(item);item.run();assert.deepEqual(entered,['nq_hanh_lang_a2']);assert.ok(!w.provider({...l2,y:2},{}).some(i=>i.kind==='nq:l2'));w.dispose();
 for(const file of ['js/nq/glue/rooms.js','js/nq/interior/controller.js'])assert.match(fs.readFileSync(new URL(file,root),'utf8'),/ROOM_LOADERS/);
});

test('NQDANHNHAN1 both release plans include the exact portrait bytes',{timeout:600000},()=>{
 const repo=decodeURIComponent(root.pathname);for(const targetProject of [null,'phocang']){const p=planBuild({repo,commit:'HEAD',targetProject});assert.deepEqual(p.errors,[],String(targetProject));assert.ok(p.plan.some(r=>r.path==='assets/nq/namesakes/hoang_ngoc_phach.jpg'));}
});
