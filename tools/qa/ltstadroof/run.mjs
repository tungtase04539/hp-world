// LTSTADROOF owns its servers and one leased native browser. No historical pins.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {staticServer,root,out} from './static.mjs';
import {configure,solo,walk,groundRoute,facePitch,routes,nativeIds} from './browser.mjs';
const args=Object.fromEntries(process.argv.slice(2).reduce((a,v,i,s)=>i%2?a:(a.push([v.replace(/^--/,''),s[i+1]]),a),[])),phase=args.phase;
fs.mkdirSync(out,{recursive:true});process.env.TMPDIR=out+'/tmp';fs.mkdirSync(process.env.TMPDIR,{recursive:true});
const hash=data=>createHash('sha256').update(data).digest('hex');
const git=(...a)=>{const r=spawnSync('git',a,{cwd:root,encoding:'utf8',timeout:20000,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});if(r.status)throw Error(r.stderr);return r.stdout.trim();};
const report={sourceInputs:['js/ui/stand_seat.js','js/ui/stand_roof_fade.js','js/lm/svd_lachtray.js','js/main.js','js/lm/index.js'].filter(file=>fs.existsSync(root+'/'+file)).map(file=>({file,sha256:hash(fs.readFileSync(root+'/'+file))})),qaInputs:['run.mjs','browser.mjs','static.mjs'].map(file=>({file,sha256:hash(fs.readFileSync(new URL(file,import.meta.url)))})),certificationScope:'A0/A4 evidence collection and comparison; A5/A6 are separate required gates',phase,repo:root,sha:git('rev-parse','HEAD'),started:new Date().toISOString(),platform:process.platform,arch:process.arch,runs:[],ok:false};
const save=()=>fs.writeFileSync(out+'/'+phase+'.json',JSON.stringify(report,null,2)+'\n');
function contracts(){
 const entries=[['js/lm/svd_lachtray.js',"export const camSlabs=terraces.filter(t=>t.id==='W')"],['js/lm/svd_lachtray.js',"id:'W_roof',ring:"],['js/lm/svd_lachtray.js','export const terraces='],['js/lm/svd_lachtray.js','export const seats='],['js/lm/index.js','if(e.mod.camSlabs?.length)(world.camSlabs'],['js/ui/stand_seat.js','let seated = null, expected = null;'],['js/ui/stand_seat.js','const offPose = addPose('],['js/gamehooks.js','export function on(name, fn)'],['js/main.js',"gamehooks.emit('camera', camera, pState.mounted, dt);"],['js/dot1.js',"['ui/stand_seat', standSeat]"],['tests/fixtures/ltstada/stadium_osm.json','242712123']];
 report.contracts=entries.map(([file,needle])=>{const bytes=fs.readFileSync(root+'/'+file);return {file,needle,sha256:hash(bytes),ok:bytes.toString().includes(needle)};});save();assert.ok(report.contracts.every(c=>c.ok),'BASE source contract');
 report.census={roofRule:'complete triangles on descriptor planes only',referenceInputs:['live.mjs','static.mjs','owner-phone-complete.mjs','live.json'].map(file=>({file,sha256:hash(fs.readFileSync('/Users/macstudio/hp-world-work/macq/jobs/LTSTADROOF/incoming/inputs/jobs-out/LTSTADbFUF/mac/evidence/'+file))}))};save();
}
async function measure(A,row,label){
 await facePitch(A);await A.page.waitForTimeout(3000);
 await A.page.evaluate(()=>{window.__ltstadroofFreeze=true;});
 const value=await A.page.evaluate(async()=>{
  const h=window.__hp,T=h.THREE,c=h.camera,game=window.__ltstadb.game,slab=h.world.camSlabs.find(s=>s.id==='W_roof');
  const pitch=(await(await fetch('/tests/fixtures/ltstada/stadium_osm.json')).json()).game_xz.find(w=>w.id===242712123).xz;
  const inside=(ring,x,z)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
  const edge=(a,b,p)=>{const dx=b[0]-a[0],dz=b[1]-a[1],u=((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz);return u>=-.0001&&u<=1.0001&&Math.abs((p.x-a[0])*dz-(p.z-a[1])*dx)/Math.hypot(dx,dz)<.001;};
  const meshes=[];h.scene.traverse(m=>{if(m.isMesh&&/^lmp_svd_lachtray/.test(m.name))meshes.push(m);});
  const shell=new Map(),census=[],effects=new Map();const v=new T.Vector3();
  for(const m of meshes){const g=m.geometry,p=g.attributes.position,idx=g.index,masks=new Uint8Array((idx?.count??p.count)/3);m.updateMatrixWorld(true);
   for(let f=0;f<masks.length;f++){const points=[];for(let j=0;j<3;j++){v.fromBufferAttribute(p,idx?idx.getX(f*3+j):f*3+j).applyMatrix4(m.matrixWorld);points.push({x:v.x,y:v.y,z:v.z});}
    const inRoof=points.every(p=>(inside(slab.ring,p.x,p.z)||slab.ring.some((a,i)=>edge(a,slab.ring[(i+1)%slab.ring.length],p)))&&p.y>=slab.y0-.001&&p.y<=slab.y1+.001);
    masks[f]=Number(inRoof&&(points.every(p=>Math.abs(p.y-slab.y0)<.001)||points.every(p=>Math.abs(p.y-slab.y1)<.001)||slab.ring.some((a,i)=>points.every(p=>edge(a,slab.ring[(i+1)%slab.ring.length],p)))));
   }shell.set(m,masks);const shader={uniforms:{},vertexShader:'#include <common>\n#include <project_vertex>',fragmentShader:'#include <common>\n#include <clipping_planes_fragment>'};m.material.onBeforeCompile(shader,h.renderer);effects.set(m,{fade:shader.uniforms.standRoofFade?.value??0,center:shader.uniforms.standRoofCenter?.value,mask:g.getAttribute('standRoofShell')});census.push({name:m.name,triangles:masks.length,shellTriangles:masks.reduce((s,n)=>s+n,0),mask:Array.from(masks)});
  }
  c.updateMatrixWorld(true);h.player.group.updateMatrixWorld(true);const targets=[...meshes,h.player.group],rc=new T.Raycaster(),ndc=new T.Vector2(),hits=[];const totals={fade:{pitch:0,roof:0,avatar:0},opaque:{pitch:0,roof:0,avatar:0},allRoof:{pitch:0,roof:0,avatar:0},localPatch:{pitch:0,roof:0,avatar:0}};
  for(let y=0;y<36;y++)for(let x=0;x<64;x++){
   ndc.set((x+.5)/64*2-1,1-(y+.5)/36*2);rc.setFromCamera(ndc,c);rc.far=1000;
   const stack=rc.intersectObjects(targets,true).map(hit=>{let o=hit.object;while(o&&o!==h.player.group)o=o.parent;const e=effects.get(hit.object),g=hit.object.geometry,idx=g.index,marked=!!e?.mask&&[0,1,2].every(j=>e.mask.getX(idx.getX(hit.faceIndex*3+j))===1),d=e?.center?Math.hypot(hit.point.x-e.center.x,hit.point.z-e.center.y):Infinity,a=Math.min(1,Math.max(0,(d-8)/4)),coverage=marked?e.fade*(1-a*a*(3-2*a)):0,ix=((Math.floor(hit.point.x*8)%4)+4)%4,iz=((Math.floor(hit.point.z*8)%4)+4)%4,threshold=([0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5][iz*4+ix]+.5)/16;return {distance:hit.distance,point:hit.point.toArray(),object:hit.object.name,face:hit.faceIndex,roof:!!shell.get(hit.object)?.[hit.faceIndex],avatar:!!o,marked,coverage,threshold,discarded:marked&&coverage>threshold};});
   const direction=rc.ray.direction,t=(2-c.position.y)/direction.y,pitchRay=t>0&&t<1000&&inside(pitch,c.position.x+direction.x*t,c.position.z+direction.z*t);
   for(const mode of ['fade','opaque','allRoof','localPatch']){const first=stack.find(hit=>!(hit.roof&&(mode==='fade'&&hit.discarded||mode==='allRoof'||mode==='localPatch'&&Math.hypot(hit.point[0]-c.position.x,hit.point[2]-c.position.z)<12)));if(first?.roof)totals[mode].roof++;if(first?.avatar)totals[mode].avatar++;if(pitchRay&&(!first||first.distance>=t-.001))totals[mode].pitch++;}
   hits.push({cell:[x,y],pitchDistance:t,pitchRay,stack});
  }
  for(const value of Object.values(totals))for(const key of ['pitch','roof','avatar'])value[key+'Frac']=value[key]/2304;
  const gl=h.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  return {totals,census,hits,tier:h.tier,gpu:h.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),camera:c.position.toArray(),matrixWorld:c.matrixWorld.toArray(),projectionMatrix:c.projectionMatrix.toArray(),position:h.pState.pos.toArray(),sit:h.pState.sit,cam:{dist:game.cam.dist,pitch:game.cam.pitch,cur:game.cam.cur,yaw:game.cam.yaw,occlude:game.cam.occlude},viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,slab};
 });
 const native=await nativeIds(A,value.census);native.mismatches=value.hits.flatMap((h,i)=>{const first=h.stack.find(v=>!v.discarded),expected=first?(first.roof?1:2):0;return native.ids[i]===expected?[]:[{cell:h.cell,expected,actual:native.ids[i]}];});value.native=native;
 assert.equal(value.tier,row.tier);assert.match(value.renderer,/Metal|Apple/);assert.doesNotMatch(value.renderer,/SwiftShader|llvmpipe|software/i);assert.equal(value.cam.dist,13);assert.equal(value.cam.pitch,.34);assert.ok(value.sit);assert.ok(value.census.reduce((s,m)=>s+m.shellTriangles,0)>0);
 const dir=out+'/'+phase;fs.mkdirSync(dir,{recursive:true});const stem=`T${row.tier}-${row.profile}-${label}`;const file=dir+'/'+stem+'.png';await A.page.screenshot({path:file});value.pngSha256=hash(fs.readFileSync(file));value.rawHitsSha256=hash(JSON.stringify(value.hits));fs.writeFileSync(dir+'/'+stem+'.json',JSON.stringify(value)+'\n');row.views.push({label,...value,hits:undefined,census:value.census.map(({mask,...v})=>v)});save();console.log('A0_VIEW '+stem+' '+JSON.stringify(value.totals));
}
let release,browser,web,game;
try{
 save();if(phase==='base')contracts();
 if(!['base','head','diag','compare'].includes(phase))throw Error('invalid --phase');
 if(phase==='compare'){
  const base=JSON.parse(fs.readFileSync(out+'/base.json')),head=JSON.parse(fs.readFileSync(out+'/head.json'));
  assert.equal(base.sha,args.base,'pinned BASE identity');assert.ok(base.ok&&head.ok,'native runs completed');
  const red=fs.readFileSync(out+'/base-red.log','utf8');assert.match(red,/LTSTADROOF core coverage expected <=0.01, got 1/);assert.match(red,/(?:#|ℹ) tests 1/);assert.match(red,/(?:#|ℹ) pass 0/);assert.match(red,/(?:#|ℹ) fail 1/);assert.match(red,/(?:#|ℹ) skipped 0/);assert.doesNotMatch(red,/SyntaxError|ERR_MODULE_NOT_FOUND|timeout/i);
  report.gates=base.runs.flatMap(b=>b.views.map(v=>{const candidate=head.runs.find(r=>r.tier===b.tier&&r.profile===b.profile)?.views.find(h=>h.label===v.label);assert.ok(candidate);const ceiling=v.totals.allRoof.pitchFrac,pitch=candidate.totals.fade.pitchFrac,opaque=v.totals.opaque.pitchFrac,roof=candidate.totals.fade.roofFrac;const numericPass=pitch>=.9*ceiling&&pitch>=2*opaque&&roof<=.05,cameraEqual=JSON.stringify(candidate.matrixWorld)===JSON.stringify(v.matrixWorld),baseNativeMismatches=v.native?.mismatches?.length??null,headNativeMismatches=candidate.native?.mismatches?.length??null,nativePass=baseNativeMismatches===0&&headNativeMismatches===0;return {tier:b.tier,profile:b.profile,label:v.label,base:opaque,ceiling,required:Math.max(.9*ceiling,2*opaque),pitch,roof,cameraEqual,numericPass,baseNativeMismatches,headNativeMismatches,nativePass,pass:numericPass&&cameraEqual&&nativePass};}));
  report.ok=report.gates.every(g=>g.pass);save();console.log('LTSTADROOF_COMPARE '+JSON.stringify(report.gates));if(!report.ok)throw Error('A4 gate failed: numeric/native-ID/pose');
 } else if(phase==='diag'){
  const {bootTestServer}=await import(pathToFileURL(root+'/server/test/helpers/client.mjs'));game=await bootTestServer({INVITE_REQUIRED:'false'});web=await staticServer();report.commands=[];
  for(const quality of ['full','lite']){
   const argv=['--import',path.resolve('tools/qa/ltstadroof/browser.mjs'),path.join(root,'tools/diag.mjs'),'--port',String(web.port),'--quality',quality],file=out+'/diag-'+quality+'.log',fd=fs.openSync(file,'w');
   const child=spawn(process.execPath,[out+'/deadline.mjs','300',process.execPath,...argv],{cwd:root,stdio:['ignore',fd,fd],env:{...process.env,LTSTADROOF_DIAG_PRELOAD:'1',LTSTADROOF_OUT:out}});
   const code=await new Promise((resolve,reject)=>{child.once('exit',resolve);child.once('error',reject);});fs.closeSync(fd);report.commands.push({argv:[process.execPath,...argv],exit:code,file});save();
  }report.ok=report.commands.every(c=>c.exit===0);
 } else {
 const {acquireGpu,gpuChromeArgs}=await import(pathToFileURL(root+'/tools/qa/gpulock.mjs'));
 const {PW_URL}=await import(pathToFileURL(root+'/tools/qa/pw.mjs')),{chromium}=await import(PW_URL);
 const {bootTestServer}=await import(pathToFileURL(root+'/server/test/helpers/client.mjs'));
 release=await acquireGpu('LTSTADROOF '+phase+' native Metal',1200000);report.admission='acquired';save();
 game=await bootTestServer({INVITE_REQUIRED:'false'});web=await staticServer();
 report.owner={pid:process.pid,start:report.started,cwd:process.cwd(),staticPort:web.port,gameUrl:game.game};save();
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});configure({browser,web,game,log(row,step,data){row.log.push({step,...data});save();console.log('ROUTE T'+row.tier+' '+row.profile+' '+step);}});
 for(const tier of [3,1])for(const profile of ['pc','phone']){
  const row={tier,profile,log:[],views:[],ok:false};report.runs.push(row);save();let A;
  try{A=await solo(row);const r=await routes(A);row.routes=r;assert.ok(r.near.slot.columnDistance<=3);
   await walk(A,await groundRoute(A,[727.33,627.805],row),row,'gate-to-pitch');await walk(A,r.W.up,row,'W-climb-top');
   for(const [label,points]of [['centre',[]],['column',r.near.fromCentre]]){if(points.length)await walk(A,points,row,'W-top-column');await A.page.evaluate(()=>{window.__ltstadb.input.releaseKeys();window.__ltstadb.input.pressInteract();});await A.page.waitForFunction(()=>window.__hp.pState.sit);await measure(A,row,label);await A.page.evaluate(()=>{window.__ltstadroofFreeze=false;window.__ltstadb.input.pressInteract();});await A.page.waitForFunction(()=>!window.__hp.pState.sit);await A.page.evaluate(()=>{window.__ltstadroofFreeze=false;});}
   row.errors=A.errors;assert.equal(A.errors.length,0,'browser errors');row.ok=true;
  }catch(error){row.error=error.stack;throw error;}finally{await A?.context.close();save();}
 }
 report.ok=report.runs.length===4&&report.runs.every(r=>r.ok);report.gates=report.runs.flatMap(r=>r.views.map(v=>({tier:r.tier,profile:r.profile,label:v.label,pitchFrac:v.totals.fade.pitchFrac,ceiling:v.totals.allRoof.pitchFrac,opaque:v.totals.opaque.pitchFrac,roofFrac:v.totals.fade.roofFrac,pass:v.totals.fade.pitchFrac>=.9*v.totals.allRoof.pitchFrac&&v.totals.fade.pitchFrac>=2*v.totals.opaque.pitchFrac&&v.totals.fade.roofFrac<=.05&&v.native?.mismatches?.length===0})));if(phase==='head')report.accepted=report.gates.every(g=>g.pass);
 }
}catch(error){report.error=error.stack;console.error(report.error);}
finally{await browser?.close();await game?.app.stop();await web?.close();release?.();report.finished=new Date().toISOString();save();}
process.exitCode=report.ok?0:1;
