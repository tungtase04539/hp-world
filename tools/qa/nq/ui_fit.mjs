// Native NQ HUD/frustum acceptance. Importing this file starts no browser/server.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {openGame} from '../launch.mjs';
import {staticServer, enterSolo} from '../gfx/perf_gate_lib.mjs';
import {SITE} from '../../../js/nq/site.js';
import {roomVerdict} from './tour_lib.mjs';

const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
// Includes the owner's 430x932 portrait and its landscape orientation.
const SIZES=['375x812','390x844','430x932','932x430','1280x720'];
export const VARIANTS=Object.freeze(SIZES.flatMap(size=>[1,3].map(tier=>{
  const [width,height]=size.split('x').map(Number);
  return Object.freeze({id:size+'@'+tier,tier,viewport:Object.freeze({width,height}),mobile:width<1000,deviceScaleFactor:size==='390x844'?3:width<1000?2:1});
})));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const json=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');};
const read=(root,file)=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const label=value=>value?.vi??value?.en;

export function layoutVerdict(focus,hud,{requireCaptionTouch=false,board=null}={}) {
  const intersects=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)+1e-7&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1e-7;
  const captions=hud.filter(r=>r.selector==='[data-nq-caption]'),touch=hud.filter(r=>r.selector.startsWith('#touchControls button'));
  const overlaps=hud.filter(r=>intersects(focus,r)).map(r=>({...r,against:'focus'}));
  // These are both HUD elements, so comparing only against the main focus
  // misses a caption painted over a touch button below that focus.
  for(const caption of captions)for(const button of touch)if(intersects(caption,button))overlaps.push({...caption,against:button.selector});
  if(board&&intersects(board.submit,board.preview))overlaps.push({...board.submit,selector:'.nqBoardSubmit',against:'.nqBoardPreview'});
  return {overlaps,captionTouchOk:!requireCaptionTouch||(captions.length>0&&touch.length>0)};
}

export function options(argv) {
  const get=(key,fallback)=>{const i=argv.indexOf('--'+key);return i<0?fallback:argv[i+1];};
  const root=path.resolve(get('root',ROOT)),out=get('out'),ids=get('variants','all');
  if(!out||!ids)throw Error('usage: ui_fit.mjs --root DIR --variants list|all --out DIR [--shots] [--functional]');
  const variants=ids==='all'?VARIANTS:ids.split(',').map(id=>{const value=VARIANTS.find(v=>v.id===id);if(!value)throw Error('unknown variant '+id);return value;});
  if(new Set(variants.map(v=>v.id)).size!==variants.length)throw Error('duplicate variant');
  return {root,out:path.resolve(out),variants,shots:argv.includes('--shots'),functional:argv.includes('--functional')};
}
async function loadGate(out,phase) {
  const started=Date.now(),limit=os.cpus().length*1.5;
  for(;;){
    const row={phase,at:new Date().toISOString(),limit,ncpu:os.cpus().length,load:os.loadavg()};
    fs.appendFileSync(path.join(out,'loadavg.jsonl'),JSON.stringify(row)+'\n');
    if(row.load[0]<=limit)return;
    if(Date.now()-started>=600000)throw Error('load admission timeout');
    console.log('NQUIFIX_LOAD '+JSON.stringify(row));await sleep(5000);
  }
}
function errorSnapshot(g) {
  const nqPath=/^\/(?:js\/nq\/|content\/nq\/|css\/nq\.css$)/;
  const nqConsole=/\bnq\b|nq2011|(?:js|content)\/nq\/|css\/nq\.css/i;
  return {
    page:g.errors.filter(e=>e.startsWith('pageerror:')),
    nqConsole:g.errors.filter(e=>e.startsWith('console:')&&nqConsole.test(e)),
    nqResponses:g.failedResponses.filter(r=>nqPath.test(r.path)),
    other:g.errors.filter(e=>!e.startsWith('pageerror:')&&!nqConsole.test(e)),
    otherResponses:g.failedResponses.filter(r=>!nqPath.test(r.path)),
    failures:g.networkFailures.map(r=>({path:new URL(r.url).pathname,error:r.error}))
  };
}
function cluster(cell,kind) {
  const rects=cell.rects.filter(r=>kind==='stage'?['stage_platform','backdrop'].includes(r.prop):kind==='slot'?r.prop==='slot':(r.key??r.prop)===kind);
  if(!rects.length)throw Error('missing focus '+cell.id+'/'+kind);
  return {min:{x:Math.min(...rects.map(r=>r.x)),y:0,z:Math.min(...rects.map(r=>r.z))},max:{x:Math.max(...rects.map(r=>r.x+r.w)),y:kind==='stage'?Math.min(cell.H,5):kind==='panel_north'?3:2.6,z:Math.max(...rects.map(r=>r.z+r.d))}};
}
async function boot(server,variant) {
  let g,earlyBrowser;
  try{
    g=await openGame({port:server.port,quality:'full',viewport:variant.viewport,mobile:variant.mobile,deviceScaleFactor:variant.deviceScaleFactor,seed:20111,captureNetwork:true,
      chromeArgs:['--use-angle=metal'],extra:'&qaTier='+variant.tier+'&nq2011=1&nq2011date=2026-11-20T07:30&time=08:00&timefreeze=1&weather=clear',
      beforeNavigate:async page=>{earlyBrowser=page.context().browser();await page.addInitScript(()=>{window.__nquifixInitialKeys=Object.keys(localStorage).filter(k=>k.startsWith('hp3d.nq'));});}});
    g.pg.setDefaultTimeout(30000);await enterSolo(g.pg);
    if(variant.mobile&&await g.pg.locator('#rotateDismiss').isVisible())await g.pg.locator('#rotateDismiss').click();
    await g.pg.waitForFunction(()=>!!window.__hp?.nq,null,{timeout:30000});await g.pg.evaluate(()=>window.__hp.nq.ready);
    g.identity=await g.pg.evaluate(()=>{const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),deviceScaleFactor:devicePixelRatio};});
    if(g.identity.tier!==variant.tier||g.identity.deviceScaleFactor!==variant.deviceScaleFactor||!/Apple/.test(g.identity.gpu+' '+g.identity.renderer)||/SwiftShader|llvmpipe|software/i.test(g.identity.gpu+' '+g.identity.renderer))throw Error('native Apple/tier/DPR identity '+JSON.stringify(g.identity));
    await g.pg.evaluate(()=>{
      const renderer=window.__hp.renderer,render=renderer.render,shadow=renderer.shadowMap.render;
      let shadowCalls=0,shadowTris=0;
      window.__nquifix={scene:null,camera:null,samples:[]};
      renderer.shadowMap.render=function(...args){const c=renderer.info.render.calls,t=renderer.info.render.triangles;try{return shadow.apply(this,args);}finally{shadowCalls+=Math.max(0,renderer.info.render.calls-c);shadowTris+=Math.max(0,renderer.info.render.triangles-t);}};
      renderer.render=function(scene,camera){
        const own=scene.children.some(o=>o.name==='nq-player'),sc=shadowCalls,st=shadowTris,c=renderer.info.render.calls,t=renderer.info.render.triangles;
        const result=render.call(this,scene,camera);
        if(own){
          const state=window.__nquifix,cell=window.__hp.nq.state().cell,dc=shadowCalls-sc,dt=shadowTris-st;
          if(state.cell!==cell)state.samples=[];
          state.scene=scene;state.camera=camera;state.cell=cell;
          state.samples.push({calls:Math.max(0,renderer.info.render.calls-(renderer.info.autoReset?0:c+dc)),tris:Math.max(0,renderer.info.render.triangles-(renderer.info.autoReset?0:t+dt)),shadowCalls:dc,shadowTris:dt});
          if(state.samples.length>60)state.samples.shift();
        }
        return result;
      };
    });
    return g;
  }catch(error){if(g){error.bootErrors=errorSnapshot(g);await g.close();}else await earlyBrowser?.close();throw error;}
}
async function teleport(g,anchor,yaw=0) {
  await g.pg.evaluate(({anchor,yaw})=>window.__hp.teleport(anchor.x,anchor.z,yaw,.2,8),{anchor,yaw});await g.pg.waitForTimeout(350);
}
async function walk(g,action,taps) {
  if(!action)throw Error('missing room action');
  const ok=await g.pg.evaluate(id=>window.__hp.nq.qa.walkTo(id),action.id);
  taps.push({method:'__hp.nq.qa.walkTo',id:action.id,reason:'action point inside the current cell',ok});
  if(!ok)throw Error('unreachable action '+action.id);await g.pg.waitForTimeout(250);
}
async function action(g,predicate,taps,trigger=true) {
  const value=await g.pg.evaluate(source=>window.__hp.nq.state().actions.find(new Function('a','return ('+source+')(a)')),predicate.toString());
  await walk(g,value,taps);if(!trigger)return value;
  const button=g.pg.locator('.nqAction[data-action="'+value.id+'"]');
  if(await button.count()){if(!await button.isVisible())await g.pg.locator('.nqMore').click();await button.click();}
  else await g.pg.locator('.nqPrimary').click();
  taps.push({method:'panel button',id:value.id});await g.pg.waitForTimeout(400);return value;
}
async function roomLink(g,cell,taps) {
  await action(g,new Function('a',"return a.act==='cell_link'&&a.point.o.to==="+JSON.stringify(cell)),taps);
  await g.pg.waitForFunction(cell=>window.__hp.nq.state().cell===cell,cell,{timeout:15000});
}
async function closeDialog(button,taps) {
  // Keyboard activation also lets the BASE tour continue past an obstructing
  // coach after that obstruction has been measured; no DOM state is bypassed.
  await button.focus();await button.press('Enter');
  taps.push({method:'dialog close button Enter'});
}
async function snapshot(g,focus) {
  const measured=await g.pg.evaluate(async focus=>{
    const visible=el=>{if(!el||el.hidden)return false;const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)!==0&&r.width>0&&r.height>0;};
    const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const state=window.__nquifix,focusRoot=focus.selector?document.querySelector(focus.selector):null;
    let bounds=null,points=[];
    if(focusRoot)bounds=rect(focusRoot);
    else if(focus.selector)throw Error('missing dialog '+focus.selector);
    else{
      const T=await import('/lib/three.module.js');
      if(!state?.camera||!state.scene)throw Error('no adopted room render');
      let box;
      if(focus.chalk){box=new T.Box3();state.scene.updateMatrixWorld(true);state.scene.traverse(o=>{if(o.userData.nqChalk)box.union(new T.Box3().setFromObject(o));});if(box.isEmpty())throw Error('missing nqChalk');}
      else box=new T.Box3(new T.Vector3(focus.box.min.x,focus.box.min.y,focus.box.min.z),new T.Vector3(focus.box.max.x,focus.box.max.y,focus.box.max.z));
      for(let i=0;i<8;i++){const p=new T.Vector3(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).project(state.camera);points.push({x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2,z:p.z});}
      const left=Math.min(...points.map(p=>p.x)),right=Math.max(...points.map(p=>p.x)),top=Math.min(...points.map(p=>p.y)),bottom=Math.max(...points.map(p=>p.y));bounds={left,top,right,bottom,width:right-left,height:bottom-top};
    }
    const hudSelectors=['[data-nq-controls] > *','.nqTitleChip','.nqCommandBar','.nqMoveButtons','[data-nq-caption]','#coach-overlay .coach-tip','#coach-overlay .coach-ring','#resident-coach','#toast',...(focus.outdoor?['#hud-map','#phoneLauncher','#hud-objective','#touchControls button']:[])];
    const hud=hudSelectors.flatMap(selector=>[...document.querySelectorAll(selector)].filter(el=>visible(el)&&!focusRoot?.contains(el)).flatMap(el=>{
      const r=rect(el),name=selector+(el.dataset.nqControl?'['+el.dataset.nqControl+']':'')+(selector==='#touchControls button'&&el.id?'#'+el.id:'');
      // A coach ring has a transparent centre (sometimes the whole viewport).
      // Measure its painted border, rather than treating that centre as a panel.
      if(el.classList.contains('coach-ring')){
        const b=parseFloat(getComputedStyle(el).borderTopWidth)+2;
        return [
          {selector:name+' top',...r,bottom:r.top+b,height:b},
          {selector:name+' bottom',...r,top:r.bottom-b,height:b},
          {selector:name+' left',...r,right:r.left+b,width:b},
          {selector:name+' right',...r,left:r.right-b,width:b}
        ];
      }
      return [{selector:name,...r}];
    }));
    // The NQ role label is a billboard in the world, so DOM-only overlap
    // checks miss it. Project its actual sprite quad through the live camera.
    let nametag=null;
    if(focus.outdoor){
      const T=await import('/lib/three.module.js'),hp=window.__hp;
      hp.scene?.traverse(o=>{
        if(!o.isSprite||!o.visible||Math.abs(o.scale.x-3.2)>1e-6||Math.abs(o.position.y-2.15)>1e-6)return;
        const centre=o.getWorldPosition(new T.Vector3()),scale=o.getWorldScale(new T.Vector3()),v=centre.clone().applyMatrix4(hp.camera.matrixWorldInverse),ps=[];
        for(const x of [-.5,.5])for(const y of [-.5,.5]){const q=new T.Vector3(v.x+x*scale.x,v.y+y*scale.y,v.z).applyMatrix4(hp.camera.projectionMatrix);ps.push({x:(q.x+1)*innerWidth/2,y:(1-q.y)*innerHeight/2,z:q.z});}
        if(ps.every(p=>p.z>=-1&&p.z<=1))nametag={selector:'NQ role nametag',left:Math.min(...ps.map(p=>p.x)),right:Math.max(...ps.map(p=>p.x)),top:Math.min(...ps.map(p=>p.y)),bottom:Math.max(...ps.map(p=>p.y))};
      });
      if(nametag)hud.push(nametag);
    }
    const submit=focusRoot?.querySelector('.nqBoardSubmit'),preview=focusRoot?.querySelector('.nqBoardPreview');
    const board=submit&&preview?{submit:rect(submit),preview:rect(preview),gapPx:rect(submit).top-rect(preview).bottom,marginTop:getComputedStyle(submit).marginTop,boxShadow:getComputedStyle(submit).boxShadow}:null;
    const roots=[...document.querySelectorAll('[data-nq-controls],.nqTitleChip,.nqCommandBar,.nqMoveButtons,[data-nq-caption]'),...(focusRoot?[focusRoot]:[])];
    const buttonNodes=[...new Set(roots.flatMap(root=>[...root.querySelectorAll('button')]))].filter(visible);
    const clippedButtons=buttonNodes.filter(el=>{
      const r=rect(el);if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)return true;
      for(let ancestor=el.parentElement;ancestor&&ancestor!==document.body;ancestor=ancestor.parentElement){const s=getComputedStyle(ancestor),a=rect(ancestor);if(/auto|scroll|hidden|clip/.test(s.overflowY)&&(r.top<a.top||r.bottom>a.bottom))return true;}
      return false;
    }).map(el=>({text:el.innerText,...rect(el)}));
    const buttons=buttonNodes.map(el=>({text:el.innerText,aria:el.getAttribute('aria-label'),...rect(el)}));
    const inViewport=bounds.width>0&&bounds.height>0&&bounds.left>=-1e-7&&bounds.top>=-1e-7&&bounds.right<=innerWidth+1e-7&&bounds.bottom<=innerHeight+1e-7&&points.every(p=>p.z>=-1&&p.z<=1);
    const camera=state?.camera,p=window.__hp.nq.state().room?.player;
    const target=camera?{x:camera.position.x,y:camera.position.y,z:camera.position.z}:null;
    let dist=null;
    if(camera){const direction=camera.getWorldDirection(new (await import('/lib/three.module.js')).Vector3());let reference=p?{x:p.x,y:(p.y??0)+1,z:p.z}:null;
      if(p&&focus.box){const b=focus.box;reference={x:(Math.min(b.min.x,p.x-1.5)+Math.max(b.max.x,p.x+1.5))/2,y:(Math.min(b.min.y,p.y??0)+Math.max(b.max.y,(p.y??0)+2))/2,z:(Math.min(b.min.z,p.z-1.5)+Math.max(b.max.z,p.z+1.5))/2};}
      dist=reference?Math.hypot(target.x-reference.x,target.y-reference.y,target.z-reference.z):null;target.direction=direction.toArray();}
    let composition=null;
    if(focus.box&&p&&camera){
      const T=await import('/lib/three.module.js'),b=focus.box,union=new T.Box3(new T.Vector3(Math.min(b.min.x,p.x-1.5),Math.min(b.min.y,p.y??0),Math.min(b.min.z,p.z-1.5)),new T.Vector3(Math.max(b.max.x,p.x+1.5),Math.max(b.max.y,(p.y??0)+2),Math.max(b.max.z,p.z+1.5))),ps=[];
      for(let i=0;i<8;i++){const q=new T.Vector3(i&1?union.max.x:union.min.x,i&2?union.max.y:union.min.y,i&4?union.max.z:union.min.z).project(camera);ps.push({x:(q.x+1)*innerWidth/2,y:(1-q.y)*innerHeight/2});}
      const chip=document.querySelector('.nqTitleChip')?.getBoundingClientRect(),bar=document.querySelector('.nqCommandBar')?.getBoundingClientRect(),top=(chip?.bottom??-8)+8,bottom=(bar?.top??innerHeight)-8;
      const unionTop=Math.min(...ps.map(p=>p.y)),unionBottom=Math.max(...ps.map(p=>p.y));
      let roomTop=null;
      if(focus.roomSize){const s=focus.roomSize,ys=[];for(let i=0;i<8;i++)ys.push((1-new T.Vector3(i&1?s.W:0,i&2?s.H:0,i&4?s.D:0).project(camera).y)*innerHeight/2);roomTop=Math.min(...ys);}
      composition={usableTop:top,usableBottom:bottom,unionTop,unionBottom,centreErrorPx:(unionTop+unionBottom-top-bottom)/2,roomTop,emptyTopPx:roomTop===null?null:Math.max(0,roomTop-top),topBandLimitPx:.2*(bottom-top)};
    }
    return {focus:bounds,points,hud,board,buttons,clippedButtons,nametag,composition,inViewport,title:document.querySelector('.nqTitle')?.innerText??null,fov:camera?.fov??null,position:target,dist,view:camera?.view??null,samples:state?.samples.slice(-30)??[],viewport:{width:innerWidth,height:innerHeight},touch:navigator.maxTouchPoints>0||matchMedia('(any-pointer: coarse)').matches};
  },focus);
  return {...measured,...layoutVerdict(measured.focus,measured.hud,{requireCaptionTouch:!!focus.outdoor&&measured.touch,board:measured.board})};
}
async function take(g,variant,scene,focus,opts,rows,expectedTitle) {
  await g.pg.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  const started=Date.now();let measured;
  // Follow now settles over .25s. Capture after six time constants, including
  // the view offset, instead of accepting an early transient that happens to fit.
  if(scene.startsWith('nq_'))await g.pg.waitForTimeout(1500);
  // Give both trees the same outdoor observation window: otherwise BASE HUD
  // overlap retries alone can trigger a later ambient-audio asset request.
  const outdoorWindow=scene==='controls'||scene==='tasks';
  for(;;){measured=await snapshot(g,focus);const elapsed=Date.now()-started;if((!measured.overlaps.length&&measured.captionTouchOk&&!outdoorWindow)||elapsed>=6000)break;await g.pg.waitForTimeout(Math.min(150,6000-elapsed));}
  const errors=errorSnapshot(g),sizesOk=!measured.touch||measured.buttons.every(b=>b.width>=44-1e-7&&b.height>=44-1e-7);
  const room=scene.startsWith('nq_'),samples=measured.samples;
  const stats=samples.length?{calls:{main:0,other:Math.max(...samples.map(s=>s.calls)),shadow:Math.max(...samples.map(s=>s.shadowCalls))},tris:{main:0,other:Math.max(...samples.map(s=>s.tris)),shadow:Math.max(...samples.map(s=>s.shadowTris))}}:null;
  const verdict=room&&stats?roomVerdict(variant.tier,stats):null;
  const titleOk=!expectedTitle||measured.title===expectedTitle;
  const compositionOk=!room||variant.viewport.height<=variant.viewport.width||!measured.composition||(Math.abs(measured.composition.centreErrorPx)<=3&&measured.composition.emptyTopPx<=measured.composition.topBandLimitPx);
  const pass=measured.inViewport&&!measured.overlaps.length&&measured.captionTouchOk&&!measured.clippedButtons.length&&compositionOk&&sizesOk&&titleOk&&!errors.page.length&&!errors.nqConsole.length&&!errors.nqResponses.length&&(!room||!!verdict?.pass)&&(!measured.fov||measured.fov<=65);
  const row={variant:variant.id,scene,...g.identity,...measured,expectedTitle,titleOk,sizesOk,compositionOk,minButtonPx:measured.buttons.length?Math.min(...measured.buttons.flatMap(b=>[b.width,b.height])):null,stats,roomVerdict:verdict,errors,settleMs:Date.now()-started,pass};
  const dir=path.join(opts.out,variant.id,scene);json(path.join(dir,'fit.json'),row);
  if(opts.shots)await g.pg.screenshot({path:path.join(dir,'frame.png')});
  rows.push(row);json(path.join(opts.out,'fit.json'),rows);
  console.log('NQUIFIX_FIT '+variant.id+'/'+scene+' pass='+pass+' focus='+measured.inViewport+' overlaps='+measured.overlaps.length+' captionTouch='+measured.captionTouchOk+' minPx='+row.minButtonPx+' fov='+row.fov+' title='+titleOk);
  return row;
}
async function drive(g,variant,opts,rows,taps,cells,copy) {
  const takeScene=(scene,focus,cell)=>take(g,variant,scene,cell?{...focus,roomSize:{W:cell.W,H:cell.H,D:cell.D}}:focus,opts,rows,cell?label(cell.label??cell.strings?.title):undefined);
  const gate=SITE.gateWalkways[0],yaw=Math.atan2(gate.x-gate.inner.x,gate.z-gate.inner.z);
  const keys=await g.pg.evaluate(()=>window.__nquifixInitialKeys);if(!Array.isArray(keys)||keys.length)throw Error('storage is not fresh');
  taps.push({variant:variant.id,method:'fresh storage',keys});
  await teleport(g,gate,yaw);await g.pg.keyboard.press('KeyE');taps.push({method:'KeyE',anchor:'gate'});
  await g.pg.locator('[aria-labelledby="nq-role-title"]').waitFor({state:'visible',timeout:15000});
  await takeScene('picker',{selector:'[aria-labelledby="nq-role-title"]'});
  const role=g.pg.locator('[data-role="student"]'),save=g.pg.locator('[aria-labelledby="nq-role-title"] [data-action="save"]');
  await role.focus();await role.press('Enter');await g.pg.locator('[data-field="name"]').fill('Trần Thị Bích Ngọc');await g.pg.locator('[data-field="year"]').fill('2024');await save.focus();await save.press('Enter');
  taps.push({method:'picker role/save buttons Enter',role:'student'});
  await teleport(g,gate.inner,yaw);await g.pg.waitForFunction(()=>window.__hp.nq.state().uniform===true,null,{timeout:10000});
  const menu=g.pg.locator('.nqControlsMenu');if(await menu.isVisible())await menu.click();
  await takeScene('controls',{selector:'[data-nq-controls]',outdoor:true});
  await g.pg.getByRole('button',{name:label(copy.tasks),exact:true}).click();
  await takeScene('tasks',{selector:'[data-nq-reader]'});await closeDialog(g.pg.locator('[data-nq-reader] button').last(),taps);
  await teleport(g,SITE.d1,SITE.d1.yaw*Math.PI/180);await g.pg.keyboard.press('KeyE');taps.push({method:'KeyE',anchor:'d1'});
  await g.pg.locator('.nqInteriorPanel').waitFor({state:'visible',timeout:15000});
  if(await g.pg.evaluate(()=>window.__hp.nq.state().cell)!=='nq_hanh_lang')throw Error('D1 did not reach the corridor');
  await action(g,a=>a.act==='wall',taps,false);
  await takeScene('nq_hanh_lang',{box:cluster(cells.nq_hanh_lang,'slot')},cells.nq_hanh_lang);
  await action(g,a=>a.act==='wall',taps);
  const wall='body > div > section[role="dialog"][aria-modal="true"]';
  await takeScene('wall',{selector:wall});await closeDialog(g.pg.locator(wall+' header button').last(),taps);
  await roomLink(g,'nq_lop_hoc',taps);await action(g,a=>a.act==='write_board',taps);
  await takeScene('board',{selector:'.nqBoardOverlay [role="dialog"]'});
  const before=await g.pg.evaluate(()=>localStorage.getItem('hp3d.nq.board.v1')),line=await g.pg.locator('.nqBoardPreview').innerText();
  await g.pg.locator('.nqBoardSubmit').click();await g.pg.waitForTimeout(300);
  const after=await g.pg.evaluate(()=>localStorage.getItem('hp3d.nq.board.v1'));if(before===after)throw Error('board UI did not retain its post');
  taps.push({method:'board UI submit',line,retained:true});await closeDialog(g.pg.locator('.nqBoardClose'),taps);
  await takeScene('nq_lop_hoc',{chalk:true,box:cluster(cells.nq_lop_hoc,'blackboard')},cells.nq_lop_hoc);
  await roomLink(g,'nq_hanh_lang',taps);await roomLink(g,'nq_truyen_thong',taps);
  await action(g,a=>a.id==='view_01',taps,false);
  await takeScene('nq_truyen_thong',{box:cluster(cells.nq_truyen_thong,'panel_north')},cells.nq_truyen_thong);
  await action(g,a=>a.id==='view_01',taps);await takeScene('reader',{selector:'[data-nq-reader]'});await closeDialog(g.pg.locator('[data-nq-reader] button').last(),taps);
  await roomLink(g,'nq_hanh_lang',taps);await roomLink(g,'nq_hoi_truong',taps);await action(g,a=>a.act==='watch_show',taps);
  await takeScene('nq_hoi_truong',{box:cluster(cells.nq_hoi_truong,'stage')},cells.nq_hoi_truong);
  await g.pg.locator('.nqLeave').click();
}
export async function run(opts) {
  fs.mkdirSync(opts.out,{recursive:true});
  // Layout captures make no frame-time claim. On a busy shared host, record
  // CPU load without timing admission; GPU leases and every row gate still apply.
  if(opts.functional)json(path.join(opts.out,'functional-load.json'),{at:new Date().toISOString(),functional:true,ncpu:os.cpus().length,load:os.loadavg()});
  else await loadGate(opts.out,'ui-fit');
  const server=await staticServer(opts.root),rows=[],boots=[],taps=[];
  const cells=Object.fromEntries(['hanh_lang','lop_hoc','truyen_thong','hoi_truong'].map(id=>['nq_'+id,read(opts.root,'content/nq/rooms/'+id+'.json')])),copy=read(opts.root,'content/nq/integration.json');
  try{
    for(const variant of opts.variants){
      const record={variant:variant.id,at:new Date().toISOString()};boots.push(record);let g;
      try{
        console.log('NQUIFIX_BOOT '+variant.id);g=await boot(server,variant);Object.assign(record,g.identity);
        await drive(g,variant,opts,rows,taps,cells,copy);
      }catch(error){record.failure=error.message;record.bootErrors=error.bootErrors;console.error('NQUIFIX_FINDING '+variant.id+' '+error.message);if(g&&opts.shots)await g.pg.screenshot({path:path.join(opts.out,variant.id+'-failure.png')}).catch(()=>{});}
      finally{if(g){record.errors=errorSnapshot(g);await g.close();}json(path.join(opts.out,'boots.json'),boots);json(path.join(opts.out,'taps.json'),taps);}
    }
  }finally{await server.close();}
  const expected=opts.variants.length*10,summary={at:new Date().toISOString(),functional:!!opts.functional,expected,rows:rows.length,pass:rows.length===expected&&rows.every(r=>r.pass)&&boots.every(b=>!b.failure),failed:rows.filter(r=>!r.pass).map(r=>r.variant+'/'+r.scene),boots};
  json(path.join(opts.out,'summary.json'),summary);console.log('NQUIFIX_SUMMARY '+JSON.stringify({expected,rows:rows.length,pass:summary.pass,failed:summary.failed}));return summary;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  let code;
  try{const result=await run(options(process.argv.slice(2)));code=result.pass?0:1;}
  catch(error){console.error(error.stack);code=1;}
  // run() has awaited browser/server cleanup. Drain the logs, then let this
  // CLI finish even when the host's browser adapter retains an idle handle.
  await Promise.all([new Promise(resolve=>process.stdout.write('',resolve)),new Promise(resolve=>process.stderr.write('',resolve))]);
  process.exit(code);
}
