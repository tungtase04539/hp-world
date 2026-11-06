// Browser-side helpers: paired map substitution never enters production modules.
export async function installWorldProbe(){
 const T=__hp.THREE,{comparePixels}=await import('/tools/qa/e9/raster.mjs');
 const pixel=()=>{const r=__hp.renderer,size=r.getDrawingBufferSize(new T.Vector2()),gl=r.getContext(),bottom=new Uint8Array(size.x*size.y*4),top=new Uint8Array(bottom.length);gl.readPixels(0,0,size.x,size.y,gl.RGBA,gl.UNSIGNED_BYTE,bottom);for(let y=0;y<size.y;y++)top.set(bottom.subarray(y*size.x*4,(y+1)*size.x*4),(size.y-y-1)*size.x*4);return {data:top,width:size.x,height:size.y};};
 const render=()=>{__hp.world.updateDynMatrices();if(__hp.post.composer)__hp.post.composer.render();else __hp.renderer.render(__hp.scene,__hp.camera);};
 window.__e9Render=render;window.__e9Pixel=pixel;
 window.__e9MakeEmpty=async(prefix,label,night)=>{
  const tex=await import(prefix+'/js/act3d/textures.js'),{PIECES,GLYPHS,side}=await import(prefix+'/js/shared/xiangqi.js'),cv=document.createElement('canvas');cv.width=cv.height=1024;const actual=cv.getContext('2d');
  const ctx=new Proxy(actual,{get(t,k){if(label==='han'&&(k==='strokeText'||k==='fillText'))return()=>{};const v=t[k];return typeof v==='function'?v.bind(t):v;},set(t,k,v){t[k]=v;return true;}});
  for(const [i,key]of tex.FACE_KEYS.entries()){ctx.save();ctx.translate(i%4*256,Math.floor(i/4)*256);tex.drawXiangqiFace(ctx,256,{glyph:GLYPHS[key],vi:'',side:side(key),label,night,general:key.toLowerCase()==='k'});ctx.restore();}
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;return map;
 };
 window.__e9XqPair=async({label,night})=>{
  window.__e9DisposePair?.();const originalFace=__hp.scene.getObjectByName('xq-faces'),originalBody=__hp.scene.getObjectByName('xq-bodies');if(!originalFace||!originalBody)throw Error('native XQ meshes missing');const {NIGHT_U}=await import('/js/daynight.js');const original=originalFace.parent,snapshot=__hp.board3d.state().snapshot,sets={},empty={},descriptors=[];original.updateMatrixWorld(true);original.visible=false;
  const atlas=originalFace.geometry.attributes.atlasCell,matrix=new T.Matrix4(),position=new T.Vector3(),quaternion=new T.Quaternion(),scale=new T.Vector3();
  const keys=['K','A','E','R','C','H','P','k','a','e','r','c','h','p'];
  for(const [revision,prefix]of [['base','/__e9_base'],['final','/__e9_final']]){
   const mod=await import(prefix+'/js/act3d/xq-pieces.js'),set=await mod.createXqPieces({tier:1,labels:label,maxAnisotropy:originalFace.material.map.anisotropy});
   for(let i=0;i<originalFace.count;i++){const key=keys[(3-atlas.getY(i))*4+atlas.getX(i)];if(!key)continue;set.setKind(i,key.toLowerCase(),key===key.toUpperCase()?'red':'black');}
   const face=set.object3d.getObjectByName('xq-faces'),body=set.object3d.getObjectByName('xq-bodies');face.instanceMatrix.array.set(originalFace.instanceMatrix.array);body.instanceMatrix.array.set(originalBody.instanceMatrix.array);face.count=originalFace.count;body.count=originalBody.count;face.instanceMatrix.needsUpdate=body.instanceMatrix.needsUpdate=true;face.geometry.attributes.pieceOpacity.array.set(originalFace.geometry.attributes.pieceOpacity.array);face.geometry.attributes.pieceOpacity.needsUpdate=true;
   set.setNight(night?NIGHT_U.value:0);set.commit();set.object3d.position.copy(original.position);set.object3d.quaternion.copy(original.quaternion);set.object3d.scale.copy(original.scale);set.object3d.name='e9-xq-'+revision;original.parent.add(set.object3d);set.object3d.traverse(o=>{o.userData.noCull=true;});set.object3d.visible=false;sets[revision]=set;empty[revision]=await __e9MakeEmpty(prefix,label,night);for(const k of ['anisotropy','minFilter','magFilter','generateMipmaps','wrapS','wrapT','flipY'])empty[revision][k]=face.material.map[k];
  }
  const world=new T.Matrix4(),v=new T.Vector3(),project=p=>{p.project(__hp.camera);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];};
  for(let i=0;i<originalFace.count;i++){
   originalFace.getMatrixAt(i,matrix);if(Math.abs(matrix.determinant())<1e-10)continue;matrix.decompose(position,quaternion,scale);world.multiplyMatrices(originalFace.matrixWorld,matrix);const key=keys[(3-atlas.getY(i))*4+atlas.getX(i)],circle=[];
   for(let j=0;j<64;j++){const a=j*Math.PI*2/64;circle.push(project(new T.Vector3(Math.cos(a)*.029*.9,0,Math.sin(a)*.029*.9).applyMatrix4(world)));}
   const centre=project(new T.Vector3().setFromMatrixPosition(world)),emUnit=(()=>{const a=project(new T.Vector3(0,0,-.029/2).applyMatrix4(world)),b=project(new T.Vector3(0,0,.029/2).applyMatrix4(world));return Math.hypot(a[0]-b[0],a[1]-b[1]);})();
   const cell=snapshot.pieces.find(p=>p.kind===key.toLowerCase()&&p.side===(key===key.toUpperCase()?'red':'black')&&Math.abs((p.cell%9-4)*.08-position.x)<.002&&Math.abs((Math.floor(p.cell/9)-4.5)*.08-position.z)<.002)?.cell??snapshot.pieces.find(p=>p.kind===key.toLowerCase()&&p.side===(key===key.toUpperCase()?'red':'black'))?.cell??null;
   descriptors.push({slot:i,key,side:key===key.toUpperCase()?'red':'black',cell,local:[position.x,position.y,position.z],centre,circle,emUnit,nearest:false});
  }
  const maxZ=Math.max(...descriptors.map(d=>d.local[2]));for(const d of descriptors)d.nearest=Math.abs(d.local[2]-maxZ)<.002;
  window.__e9Pair={sets,empty,descriptors,original};window.__e9DisposePair=()=>{for(const s of Object.values(sets))s.dispose();for(const t of Object.values(empty))t.dispose();original.visible=true;window.__e9Pair=null;window.__e9DisposePair=null;};return descriptors;
 };
 window.__e9ScreenMeasure=({revision,label,hour,position,atlasRows})=>{
  const {sets,empty,descriptors}=__e9Pair;for(const [name,s]of Object.entries(sets))s.object3d.visible=name===revision;const faces=sets[revision].object3d.getObjectByName('xq-faces'),mat=faces.material,map=mat.map,emissiveMap=mat.emissiveMap,camBefore=__hp.camera.matrixWorld.toArray(),projectionBefore=__hp.camera.projectionMatrix.toArray();
  render();const a=pixel();mat.map=empty[revision];if(emissiveMap)mat.emissiveMap=empty[revision];render();const b=pixel();mat.map=map;mat.emissiveMap=emissiveMap;render();
  const rows=[];
  for(const d of descriptors){const x0=Math.max(0,Math.floor(Math.min(...d.circle.map(p=>p[0])))),x1=Math.min(a.width-1,Math.ceil(Math.max(...d.circle.map(p=>p[0])))),y0=Math.max(0,Math.floor(Math.min(...d.circle.map(p=>p[1])))),y1=Math.min(a.height-1,Math.ceil(Math.max(...d.circle.map(p=>p[1])))),w=x1-x0+1,h=y1-y0+1;if(w<1||h<1)throw Error('face outside frame');const ca=new Uint8Array(w*h*4),cb=new Uint8Array(ca.length);for(let y=0;y<h;y++){const start=((y+y0)*a.width+x0)*4;ca.set(a.data.subarray(start,start+w*4),y*w*4);cb.set(b.data.subarray(start,start+w*4),y*w*4);}
   const polygon=d.circle.map(([x,y])=>[x-x0,y-y0]),inside=(x,y)=>{let last=0;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],c=(b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(x+.5-a[0]);if(Math.abs(c)<1e-8)continue;const s=Math.sign(c);if(last&&s!==last)return false;last=s;}return true;},metrics=comparePixels(ca,cb,w,h,inside),ar=atlasRows.find(r=>r.revision===revision&&r.key===d.key&&r.label===label&&r.size===1024&&r.night===(hour===21));if(!ar)throw Error('missing atlas em');
   rows.push({revision,label,hour,position,key:d.key,side:d.side,cell:d.cell,slot:d.slot,nearest:d.nearest,emRatio:ar.emRatio,emPx:ar.emRatio*d.emUnit,inkHeightPx:metrics.inkHeight,contrast:metrics.contrast,p05:metrics.p05,median:metrics.median,maskPixels:metrics.maskPixels,roi:[x0,y0,w,h],projectedCircle:d.circle,screenGate:position!=='opening'&&ar.emRatio*d.emUnit>=12,dayDisc:metrics.median});
  }
  if(camBefore.some((v,i)=>v!==__hp.camera.matrixWorld.elements[i])||projectionBefore.some((v,i)=>v!==__hp.camera.projectionMatrix.elements[i]))throw Error('camera changed between paired renders');
  return {rows,conditions:{tier:__hp.tier,gpu:__hp.gpu,dpr:devicePixelRatio,rendererRatio:__hp.renderer.getPixelRatio(),drawingBuffer:[a.width,a.height],hour,pose:__hp.board3d.state().camera,camera:camBefore,projection:projectionBefore,faceEmissive:mat.emissiveIntensity,map:{width:map.image.width,minFilter:map.minFilter,anisotropy:map.anisotropy}}};
 };
}
