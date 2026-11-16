await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const {tmpdir}=await import('node:os');
const {fileURLToPath}=await import('node:url');
const {createHash}=await import('node:crypto');
const THREE=await import('three');
const classroom=await import('../../js/nq/rooms/lop_hoc.js');
const {createClassroomAtlas,CLASSROOM_ATLAS_KEYS,CLASSROOM_ATLAS_REGIONS}=await import('../../js/nq/tex/classroom_atlas.js');
const {createTracker,measure}=await import('../../js/nq/kit.js');
const {ROOM_BUDGETS}=await import('../../js/shared/interior.js');
const {contentTable,contentText,uiPlain}=await import('../../js/shared/ui_text.js');
const {exhibitEntries,panelGroups}=await import('../../js/nq/tex/exhibit.js');
const {planBuild,buildPages}=await import('../../tools/build_pages.mjs');
const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>fs.readFileSync(path.join(root,p));
const json=p=>JSON.parse(read(p));
const c=classroom.cellData(),photoIds=['N037','N038','N039','N040','N062','N065','N070','N104','N116'];
const allowed=new Set(['N037','N038','N039','N040','N042','N062','N065','N066','N070','N083','N104','N106','N116']);
const photoFiles=['assets/nq/school_photos/school_wall.jpg'];

async function canvases(run){
 const create=document.createElement,fonts=document.fonts,all=[];
 document.fonts={load:async()=>[],ready:Promise.resolve()};
 document.createElement=tag=>{
  if(tag!=='canvas')return create(tag);
  const drawn=[],ops=[];
  const ctx=new Proxy({font:'400 16px sans-serif',tile:[0,0],
   measureText(s){return {width:[...s].length*Number(/([\d.]+)px/.exec(this.font)[1])*.58};},
   translate(x,y){this.tile=[x,y];},
   fillText(s,x,y){drawn.push({s,x,y,tile:this.tile.slice(),font:Number(/([\d.]+)px/.exec(this.font)[1])});},
   drawImage(...args){ops.push({kind:'image',args});}
  },{get(t,k){if(k in t)return t[k];if(k==='createLinearGradient')return ()=>({addColorStop(){}});return (...args)=>ops.push({kind:k,args});},set(t,k,v){t[k]=v;return true;}});
  const canvas={width:0,height:0,getContext:()=>ctx,drawn,ops};all.push(canvas);return canvas;
 };
 try{await run(all);}finally{document.createElement=create;if(fonts===undefined)delete document.fonts;else document.fonts=fonts;}
}

// Primary assertions exercise the live frame faces, not only the new catalogue.
test('NQCLASS2 every classroom picture frame has school or namesake content',async()=>{
 assert.ok(Array.isArray(c.galleryFrames),'all ten formerly generic frames must have an explicit content assignment');
 const frames=c.galleryFrames,backing=c.parts.gallery.filter(p=>p.t==='box');
 assert.equal(frames.length,10);assert.equal(backing.length,10);assert.equal(new Set(frames.map(f=>f.id)).size,10);
 assert.equal(frames.filter(f=>f.kind==='school_photo').length,8);
 assert.equal(frames.filter(f=>f.kind==='namesake_info').length,1);
 const future=frames.filter(f=>f.kind==='namesake_photo');assert.equal(future.length,1);assert.equal(future[0].namesakePhoto,null);
 assert.equal(future[0].id,'gallery_09');assert.ok(future[0].photoId,'the reserved slot displays a school photo per the 16/11 owner override');
 const school=frames.filter(f=>f.photoId);assert.equal(school.length,9);
 assert.deepEqual(school.map(f=>f.photoId).sort(),photoIds,'one DIFFERENT original owner photo per school frame');
 assert.equal(new Set(frames.map(f=>f.key)).size,10,'every frame samples a distinct atlas region');
 const info=frames.find(f=>f.kind==='namesake_info');assert.equal(info.p[1],future[0].p[1]);assert.ok(Math.abs(info.p[0]-future[0].p[0])<1);
 const b=classroom.buildCell({tier:1});await b.ready;
 try{
  const ink=b.group.children.find(o=>o.userData.nqAtlas);assert.ok(ink);
  const {position,normal,uv}=ink.geometry.attributes;
  for(const [i,f]of frames.entries()){
   assert.deepEqual(f.s,[.29,.39,.005]);assert.equal(f.p[0],backing[i].p[0]);assert.equal(f.p[1],backing[i].p[1]);
   assert.ok(CLASSROOM_ATLAS_KEYS.includes(f.key));
   if(f.photoId){
    assert.ok(photoIds.includes(f.photoId));assert.equal(c.schoolPhotos[f.photoId].src,photoFiles[0]);
    const [x,y,w,h]=f.crop;assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=1&&y+h<=1,'inspected photo crop bounds');
   }
   else assert.equal(f.key,'picture_4');
   const vertices=[];
   for(let v=0;v<position.count;v++)if(normal.getZ(v)<-.99&&Math.abs(position.getX(v)-f.p[0])<=.146&&Math.abs(position.getY(v)-f.p[1])<=.196&&Math.abs(position.getZ(v)-7.4465)<.0001)vertices.push(v);
   assert.equal(vertices.length,6,f.id+' has a visible atlas face');
   const u=vertices.reduce((s,v)=>s+uv.getX(v),0)/6,v=vertices.reduce((s,v)=>s+uv.getY(v),0)/6;
   const [x,y,w,h]=CLASSROOM_ATLAS_REGIONS[f.key];
   assert.ok(Math.abs(u-(x+w/2))<1e-7&&Math.abs(v-(1-y-h/2))<1e-7,f.id+' samples its own visible atlas region');
   for(const other of frames.filter(q=>q!==f)){
    const [ox,oy,ow,oh]=CLASSROOM_ATLAS_REGIONS[other.key];
    assert.ok(x+w<=ox||ox+ow<=x||y+h<=oy||oy+oh<=y,'frame regions never overlap');
   }
  }
 }finally{b.dispose();}
});

function jpegInfo(bytes){
 assert.equal(bytes.readUInt16BE(0),0xffd8);
 const markers=[];let width,height;
 for(let i=2;i<bytes.length;){
  assert.equal(bytes[i++],0xff);while(bytes[i]===0xff)i++;
  const marker=bytes[i++];if(marker===0xda||marker===0xd9)break;
  const size=bytes.readUInt16BE(i);assert.ok(size>=2&&i+size<=bytes.length);markers.push(marker);
  if([0xc0,0xc1,0xc2].includes(marker)){height=bytes.readUInt16BE(i+3);width=bytes.readUInt16BE(i+5);}
  i+=size;
 }
 return {markers,width,height};
}
test('NQCLASS2 school JPEGs are small metadata-free owner crops with exact provenance',()=>{
 const ledger=json('assets/nq/school_photos/PROVENANCE.json');assert.equal(ledger.schema,'nq.school_photos/1');
 assert.deepEqual(ledger.files.map(f=>f.photoId).sort(),photoIds);
 assert.deepEqual(fs.readdirSync(path.join(root,'assets/nq/school_photos')).sort(),['PROVENANCE.json','school_wall.jpg']);
 const sprite=read(photoFiles[0]),info=jpegInfo(sprite);
 assert.ok(sprite.length<=40000);assert.ok(Math.max(info.width,info.height)<=512);
 assert.deepEqual([info.width,info.height],ledger.sprite.size);assert.equal(sprite.length,ledger.sprite.bytes);
 assert.equal(createHash('sha256').update(sprite).digest('hex'),ledger.sprite.sha256);
 assert.ok(!info.markers.includes(0xe1)&&!info.markers.includes(0xed),'no EXIF/XMP/IPTC');
 assert.ok(!sprite.includes(Buffer.from('Exif'))&&!sprite.includes(Buffer.from('GPS')));
 assert.ok(ledger.sprite.jpegQuality>=75&&ledger.sprite.jpegQuality<=85);
 const boxes=[];
 for(const row of ledger.files){
  assert.ok(allowed.has(row.photoId));assert.equal(row.originalFileName,row.photoId+'_original_nopeople.jpg');assert.doesNotMatch(JSON.stringify(row),/_aiclean/);
  assert.equal(row.permission,"owner's own photo 14/11/2026, owner-permitted texture");assert.ok(row.review.length>30);
  assert.equal(row.file,ledger.sprite.file);assert.equal(row.file,'school_wall.jpg');
  const [x,y,w,h]=row.spriteBox;assert.ok(x>=0&&y>=0&&x+w<=info.width&&y+h<=info.height);
  assert.ok(Math.abs(w/h-.29/.39)<.005,'each sprite region matches the existing portrait frame');
  for(const [ox,oy,ow,oh]of boxes)assert.ok(x+w<=ox||ox+ow<=x||y+h<=oy||oy+oh<=y,'source regions never repeat or overlap');
  boxes.push(row.spriteBox);
  const [left,top,right,bottom]=row.cropBox;assert.ok(left>=0&&top>=0&&right<=1600&&bottom<=1200&&right>left&&bottom>top);
  assert.equal(c.schoolPhotos[row.photoId].src,'assets/nq/school_photos/'+row.file);
  assert.deepEqual(c.galleryFrames.find(f=>f.photoId===row.photoId).crop,[x/info.width,y/info.height,w/info.width,h/info.height]);
  assert.ok(Number.isFinite(row.rotationDegreesCCW));
 }
 assert.ok(Math.abs(ledger.files.find(f=>f.photoId==='N062').rotationDegreesCCW)>=4&&Math.abs(ledger.files.find(f=>f.photoId==='N062').rotationDegreesCCW)<=6,'N062 verticals are straightened');
});

test('NQCLASS2 exactly one centred namesake panel paints larger bilingual facts; the spare shows a school photo',async()=>{
 assert.equal(c.strings.namesake?.title.vi,'Thiếu tướng Hoàng Thế Thiện (1922–1995)');
 assert.equal(c.strings.namesake?.origin.vi,'Tên khai sinh Lưu Văn Thi; lớn lên ở Hải Phòng');
 assert.equal(c.strings.namesake?.honour.vi,'Anh hùng Lực lượng vũ trang nhân dân');
 for(const lang of ['vi','en'])await canvases(async all=>{
  const tracker=createTracker(),a=createClassroomAtlas({tier:1,tracker,lang});await a.ready;
  try{
   const canvas=all.find(q=>q===a.canvas);assert.ok(canvas);const compact=s=>s.replace(/\s+/gu,'');
   for(const key of ['picture_4']){
    const index=CLASSROOM_ATLAS_KEYS.indexOf(key),xy=[index%4*256,Math.floor(index/4)*256];
    const rows=canvas.drawn.filter(r=>r.tile[0]===xy[0]&&r.tile[1]===xy[1]);
    const copy=compact(rows.map(r=>r.s).join(''));
    for(const field of ['title','origin','honour'])assert.ok(copy.includes(compact(uiPlain(contentText(c.strings.namesake,field,lang)))),key+'/'+field+'/'+lang);
    assert.ok(rows.some(r=>r.font===46),'title is 21% larger');assert.ok(rows.some(r=>r.font===37),'body is 23% larger');
    assert.ok(rows.every(r=>r.x>=0&&r.x<=512&&r.y>=0&&r.y+r.font*1.28<=512/(.29/.39)),key+' complete text stays in its frame');
    const middle=(Math.min(...rows.map(r=>r.y))+Math.max(...rows.map(r=>r.y+r.font*1.22)))/2;
    assert.ok(middle>512/(.29/.39)*.35&&middle<512/(.29/.39)*.58,'the text block is vertically centred');
   }
   const spare=CLASSROOM_ATLAS_REGIONS.spare,rows=canvas.drawn.filter(r=>r.tile[0]===spare[0]*1024&&r.tile[1]===spare[1]*1024);
   const copy=compact(rows.map(r=>r.s).join(''));
   assert.ok(copy.includes(compact(uiPlain(contentText(c.schoolPhotos[c.galleryFrames.find(f=>f.id==='gallery_09').photoId],'caption',lang)))));
   assert.ok(!copy.includes('HoàngThếThiện'),'no duplicate info board or photo-wanted placeholder');
   assert.ok(canvas.ops.some(o=>o.kind==='lineTo'),'original procedural medal shapes');
   assert.throws(()=>contentText({...c.strings.namesake},'title',lang),/unregistered/);
  }finally{a.dispose();tracker.dispose();}
 });
});

test('NQCLASS2 local Images cover-crop into the sole atlas, never delay ready, and detach on dispose',{timeout:10000},async()=>{
 const previous=globalThis.Image,pending=[];
 globalThis.Image=class{naturalWidth=378;naturalHeight=510;constructor(){pending.push(this);}set src(value){this.url=value;}removeAttribute(name){if(name==='src')this.cancelled=true;}};
 try{await canvases(async all=>{
  const b=classroom.buildCell({tier:0});await b.ready;
  try{
   assert.equal(pending.length,2);assert.equal(pending.filter(p=>p.url.endsWith('/assets/nhahat_portrait.jpg')).length,1);
   const school=pending.filter(p=>p.url.includes('/school_photos/'));assert.equal(school.length,1);
   const ink=b.group.children.find(o=>o.userData.nqAtlas),map=ink.material.map,atlas=all.find(q=>q===map.image);
   for(const p of school){
    assert.ok(photoFiles.some(f=>p.url.endsWith('/'+f)));const version=map.version;p.onload();assert.ok(map.version>version);
    const op=atlas.ops.filter(o=>o.kind==='image'&&o.args[0]===p).at(-1);assert.equal(op.args.length,9);
    const [,sx,sy,sw,sh,, ,dw,dh]=op.args;assert.ok(sx>=0&&sy>=0&&sx+sw<=p.naturalWidth+.001&&sy+sh<=p.naturalHeight+.001);assert.ok(Math.abs(sw/sh-dw/dh)<1e-9,'cover crop preserves aspect');
    const views=atlas.ops.filter(o=>o.kind==='image'&&o.args[0]===p).map(o=>JSON.stringify(o.args.slice(1,5)));
    assert.equal(views.length,9);assert.equal(new Set(views).size,9,'one sprite Image paints nine different owner-photo regions');
   }
   assert.deepEqual(Object.keys(b.info.schoolPhotos).sort(),photoIds);assert.ok(Object.values(b.info.schoolPhotos).every(s=>s==='loaded'));
   const late=pending.map(p=>p.onload),version=map.version;b.dispose();
   for(const p of pending){assert.equal(p.onload,null);assert.equal(p.onerror,null);assert.equal(p.cancelled,true);}
   for(const callback of late)callback();assert.equal(map.version,version,'late callbacks never revive disposed atlas');
  }finally{b.dispose();}
 });}finally{if(previous===undefined)delete globalThis.Image;else globalThis.Image=previous;}
});

test('NQCLASS2 frame filling preserves geometry budgets, atlas count and texture disposal',async t=>{
 for(const tier of [0,1,2,3]){
  const before=new THREE.Texture(),freed=new Map(),dispose=THREE.Texture.prototype.dispose;
  const mock=t.mock.method(THREE.Texture.prototype,'dispose',function(){freed.set(this.id,(freed.get(this.id)??0)+1);return dispose.call(this);});
  const b=classroom.buildCell({tier});await b.ready;const after=new THREE.Texture();
  try{
   const use=measure(b.group),budget=ROOM_BUDGETS[tier];assert.equal(use.calls,tier<2?23:24,'owner 16/11 + NQDANHNHAN1: one panel call');
   assert.equal(use.triangles,[8936,10600,13128,13928][tier],'owner 16/11 + NQDANHNHAN1: panel and four kit frame boxes add 50 triangles');
   assert.ok(use.calls<=budget.calls-12);assert.ok(use.triangles<=budget.triangles*.8);assert.equal(b.info.atlasCount,1);
   const atlases=[];b.group.traverse(o=>{if(o.userData.nqAtlas)atlases.push(o);});assert.equal(atlases.length,1);assert.equal(atlases[0].material.map.image.width,tier<2?1024:2048);
   b.dispose();b.dispose();assert.equal(freed.size,after.id-before.id-1,'every allocated room texture freed');assert.ok([...freed.values()].every(n=>n===1));
  }finally{b.dispose();mock.mock.restore();before.dispose();after.dispose();}
 }
});

test('NQCLASS2 existing tradition history panels retain non-placeholder approved content',()=>{
 const history=contentTable(json('content/nq/history.json'),'content/nq/history.json');
 const plaques=contentTable(json('content/nq/plaques.json'),'content/nq/plaques.json');
 const tradition=json('content/nq/rooms/truyen_thong.json');
 const groups=panelGroups(exhibitEntries(history,plaques.labels,'vi'));
 assert.equal(tradition.rects.filter(r=>r.o?.tile?.startsWith('panel_')).length,12);assert.equal(groups.length,12);assert.ok(groups.every(g=>g.length>0));
 assert.equal(groups.flat().length,15);assert.ok(groups.flat().every(row=>uiPlain(row.text).length>10));assert.equal(plaques.figures.filter(f=>f.approved).length,3);assert.ok(plaques.dedication.text.vi.length>100);
});

test('NQCLASS2 both Pages plans accept the photos and the local dist contains exact JPEG bytes',{timeout:600000},()=>{
 for(const targetProject of [null,'phocang']){
  const p=planBuild({repo:root,commit:'HEAD',targetProject});assert.deepEqual(p.errors,[],String(targetProject));
  for(const file of photoFiles)assert.ok(p.plan.some(row=>row.path===file),file+' is shipped for '+targetProject);
 }
 // Keep the complete dist outside Git's untracked-file inventory: concurrent
 // release/census tests enumerate the checkout while this build is alive.
 const scratch=fs.mkdtempSync(path.join(process.env.HPW_DEBUG_DIR||tmpdir(),'nqclass2-dist-'));
 try{
  const out=path.join(scratch,'dist'),build=buildPages({repo:root,commit:'HEAD',out,targetProject:'phocang'});assert.deepEqual(build.errors,[]);
  for(const file of photoFiles)assert.deepEqual(fs.readFileSync(path.join(out,file)),read(file),'dist bytes: '+file);
 }finally{fs.rmSync(scratch,{recursive:true,force:true});}
});
