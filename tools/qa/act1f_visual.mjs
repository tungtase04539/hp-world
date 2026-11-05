// Real city captures; A/B replaces only the piece module via a read-only Git overlay.
// CPU screenshots are functional/art evidence, never GPU performance acceptance.
import fs from 'node:fs';
import path from 'node:path';
import {arg,out,serve,launch,save,enter,frames} from './act1f_browser.mjs';
import {probeChessDetail} from './act1_chess_metrics.mjs';
import {probeChessPNG} from '../../tests/fixtures/j13cF_pixels.mjs';
const profile=arg('profile','phone'),config=profile==='phone'?{width:390,height:844,dpr:3,tier:1}:{width:960,height:540,dpr:1,tier:3};
const server=await serve(),browser=await launch(),summary={profile,config,shots:[],metrics:[],note:'CPU SwiftShader real city; same scene/camera/light for both piece modules. PC 960x540 to fit box; full assets remapped to supplied lite only in QA.'};
try{
 const context=await browser.newContext({viewport:{width:config.width,height:config.height},deviceScaleFactor:config.dpr,hasTouch:profile==='phone',isMobile:profile==='phone',serviceWorkers:'block'}),page=await context.newPage();
 await page.addInitScript(()=>{const native=requestAnimationFrame.bind(window);window.__act1fPaused=false;window.__act1fRAF=native;window.requestAnimationFrame=callback=>native(t=>{if(!__act1fPaused||callback.name!=='animate')callback(t);});});
 const stage=s=>{summary.phase=s;save('visual-'+profile+'.json',summary);console.log(s);};
 stage('enter');summary.health=await enter(page,server.origin,config);
 await page.evaluate(async()=>{await __hp.board3d.sit('chess-lake',{game:'chess'});});
 await page.waitForSelector('.board3d-hud [data-coach="life.chess.join"]');await page.evaluate(()=>document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click());await page.waitForFunction(()=>__hp.board3d.state().phase==='playing');await frames(page,4);
 stage('load fixture');const loaded=await page.evaluate(()=>__hp.board3d.loadPosition({fen:'8/8/8/8/1r1q1k2/2p1n1b1/2N2N2/K7 w - - 0 1'}));if(!loaded)throw Error('Invalid chess fixture');await frames(page,3);
 await page.evaluate(()=>new Promise(resolve=>{const off=__hp.hooks.on('rendered',()=>{__act1fPaused=true;off();resolve();});}));
 await page.evaluate(async tier=>{
  const original=__hp.scene.getObjectByName('Bộ cờ vua gỗ'),before=await import('/__act1f_base/js/act3d/chess-pieces.js'),after=await import('/js/act3d/chess-pieces.js');
  window.__act1fSets={};window.__act1fOriginal=original;const T=__hp.THREE,matrix=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3(),e=new T.Euler(),colour=new T.Color();
  for(const [name,module] of [['before',before],['after',after]]){
   const set=module.createPieceSet({tier});let slot=0;
   original.traverse(mesh=>{if(!/^[pnbrqk]$/.test(mesh.name)||!mesh.isInstancedMesh)return;for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);if(Math.abs(matrix.determinant())<1e-9)continue;matrix.decompose(p,q,scale);e.setFromQuaternion(q);mesh.getColorAt(i,colour);
    set.setKind(slot,mesh.name,colour.r*.2126+colour.g*.7152+colour.b*.0722<.15?'dark':'light');set.setPose(slot++,p.x,p.y,p.z,e.x,e.y,e.z,scale.x,true);
   }});
   set.setNight(1);set.commit();set.object3d.position.copy(original.position);set.object3d.rotation.copy(original.rotation);set.object3d.scale.copy(original.scale);original.parent.add(set.object3d);set.object3d.visible=false;set.object3d.name='act1f-'+name;
   set.object3d.traverse(o=>o.userData.noCull=true);__act1fSets[name]=set;
  }
  original.name='act1f-original';original.visible=false;
 },config.tier);
 const switchSet=async revision=>page.evaluate(revision=>{__act1fOriginal.visible=false;for(const [name,set]of Object.entries(__act1fSets)){set.object3d.visible=name===revision;set.object3d.name=name===revision?'Bộ cờ vua gỗ':'act1f-'+name;}},revision);
 for(const revision of ['before','after']){
  stage('board '+revision);await switchSet(revision);await page.evaluate(()=>{__hp.world.updateDynMatrices();if(__hp.post.composer)__hp.post.composer.render();else __hp.renderer.render(__hp.scene,__hp.camera);});
  const file=`${profile}-night-${revision}.png`,png=await page.screenshot({path:path.join(out,file),timeout:300000});summary.shots.push(file);save('visual-'+profile+'.json',summary);stage('measure '+revision);
  const detail=await page.evaluate(probeChessDetail,png.toString('base64')),colour=await page.evaluate(probeChessPNG,png.toString('base64'));summary.metrics.push({revision,detail,colour});save('visual-'+profile+'.json',summary);
 }
 // Close-ups use exactly the production seat direction and material, enlarged
 // as a separate detail view. Both colours are laid side by side.
 stage('knights');
 await page.evaluate(()=>{const T=__hp.THREE,camera=__hp.camera;window.__act1fSeat={position:camera.position.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov,aspect:camera.aspect};
  for(const set of Object.values(__act1fSets)){
   for(let i=0;i<32;i++)set.setPose(i,0,0,0,0,0,0,1,false);
   set.setKind(0,'n','dark');set.setPose(0,-.045,0,0,0,set.baseYaw('n','dark'),0,1,true);
   set.setKind(1,'n','light');set.setPose(1,.045,0,0,0,set.baseYaw('n','light'),0,1,true);set.commit();
  }
  window.__act1fDetail={pitch:68};
  window.__act1fDetailFrame=()=>{
   const g=__act1fSets.after.object3d.parent,centre=g.localToWorld(new T.Vector3(0,.035,0)),pitch=__act1fDetail.pitch*Math.PI/180;
   const offset=new T.Vector3(0,Math.sin(pitch)*.65,Math.cos(pitch)*.65).applyQuaternion(g.getWorldQuaternion(new T.Quaternion()));
   camera.position.copy(centre).add(offset);camera.fov=40;camera.clearViewOffset();camera.lookAt(centre);camera.updateProjectionMatrix();camera.updateMatrixWorld();
   if(__hp.post.composer)__hp.post.composer.render();else __hp.renderer.render(__hp.scene,camera);
  };
 });
 for(const pitch of [68,71])for(const revision of ['before','after']){
  await page.evaluate(pitch=>__act1fDetail.pitch=pitch,pitch);await switchSet(revision);await page.evaluate(()=>__act1fDetailFrame());
  const file=`${profile}-knights-${pitch}-${revision}.png`;await page.screenshot({path:path.join(out,file),timeout:300000});summary.shots.push(file);save('visual-'+profile+'.json',summary);
 }
 // Sheet is composited in a separate DOM canvas, preserving each native PNG.
 stage('sheets');
 const sheetPage=await context.newPage();await sheetPage.goto(server.origin+'/act1f.html');
 for(const key of ['night','knights-68','knights-71']){
  const files=['before','after'].map(r=>`${profile}-${key}-${r}.png`),images=files.map(f=>'data:image/png;base64,'+fs.readFileSync(path.join(out,f)).toString('base64'));
  const png=await sheetPage.evaluate(async images=>{const pics=await Promise.all(images.map(async src=>{const i=new Image();i.src=src;await i.decode();return i;})),w=480,h=Math.round(pics[0].height*w/pics[0].width),canvas=document.createElement('canvas');canvas.width=w*2;canvas.height=h+28;const c=canvas.getContext('2d');c.fillStyle='#17212b';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#fff';c.font='16px sans-serif';pics.forEach((im,i)=>{c.fillText(i?'ACT1F':'ACT1',i*w+8,20);c.drawImage(im,i*w,28,w,h);});return canvas.toDataURL('image/png').split(',')[1];},images);
  const file=`${profile}-${key}-side-by-side.png`;fs.writeFileSync(path.join(out,file),Buffer.from(png,'base64'));summary.shots.push(file);
 }
 summary.pass=!summary.health.errors.length;summary.assetRemaps=server.remaps;stage('complete');
}catch(e){summary.error=String(e.stack||e);process.exitCode=1;}finally{save('visual-'+profile+'.json',summary);await browser.close();await server.close();}
