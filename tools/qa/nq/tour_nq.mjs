// Native Apple GPU acceptance; importing this module never starts a server/browser.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openGame} from '../launch.mjs';
import {staticServer,enterSolo,abba,validRow} from '../gfx/perf_gate_lib.mjs';
import {decodePng} from '../gfx/png.mjs';
import {SITE} from '../../../js/nq/site.js';
import {VARIANTS,THRESHOLDS,TOUR_ASSETS_SHA,planTour,tourQuery,ssim,roomVerdict,yardLimit,fpsVerdict,manifestCheck} from './tour_lib.mjs';

const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const GOLDENS=path.join(ROOT,'tests/nq/goldens');
const INTERIOR=JSON.parse(fs.readFileSync(path.join(ROOT,'content/nq/interior.json'),'utf8'));
const CELLS=Object.fromEntries(['hanh_lang','truyen_thong','lop_hoc','hoi_truong'].map(id=>['nq_'+id,JSON.parse(fs.readFileSync(path.join(ROOT,'content/nq/rooms',id+'.json'),'utf8'))]));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const median=values=>quantile(values,.5);
function quantile(values,p) {const a=values.filter(Number.isFinite).sort((a,b)=>a-b);if(!a.length)return null;const i=(a.length-1)*p,lo=Math.floor(i);return a[lo]+(a[Math.ceil(i)]-a[lo])*(i-lo);}
function json(file,value) {fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');}
function netSnapshot(g) {
  const paths=g.networkRequests.map(value=>new URL(value).pathname);
  return {assetsSha:TOUR_ASSETS_SHA,requests:paths,http4xx:g.failedResponses.slice(),failedResponses:g.failedResponses.slice(),nonLoopbackRequests:g.networkRequests.map(value=>new URL(value)).filter(url=>/^https?:$/.test(url.protocol)&&url.hostname!=='127.0.0.1').map(url=>({origin:url.origin,path:url.pathname})),failures:g.networkFailures.map(row=>({path:new URL(row.url).pathname,error:row.error})),syncRequests:paths.filter(p=>p.startsWith('/v1/nq/')),nqErrors:g.failedResponses.filter(r=>/^\/(?:js\/nq\/|content\/nq\/|css\/nq\.css$)/.test(r.path)),errors:g.errors.slice()};
}
async function loadGate(out,phase) {
  const started=Date.now(),limit=os.cpus().length*1.5;
  for(;;) {
    const row={at:new Date().toISOString(),phase,ncpu:os.cpus().length,limit,load:os.loadavg()};
    fs.appendFileSync(path.join(out,'loadavg.jsonl'),JSON.stringify(row)+'\n');
    if(row.load[0]<=limit)return;
    if(Date.now()-started>=600000)throw Error(`load admission failed: ${row.load[0]} > ${limit}`);
    console.log(`NQ14_LOAD phase=${phase} load1=${row.load[0].toFixed(2)} limit=${limit}`);
    await sleep(5000);
  }
}
async function settle(g) {
  await g.cleanUI();
  const before=await g.pg.locator('#coach-overlay,#resident-coach').evaluateAll(elements=>elements.some(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&el.getBoundingClientRect().width>0));
  const taps=[];
  for(const selector of ['#coach-overlay .lean-coach-close','[data-coach="resident.later"]'])if(await g.pg.locator(selector).first().isVisible()) {
    await g.pg.locator(selector).first().click();
    const tap={method:'player button',selector,reason:'dismiss visible base coach through its shipped control'};
    taps.push(tap);g.nq14EntryTaps.push(tap);console.log('NQ14_TAP '+JSON.stringify(tap));
  }
  g.nq14Coach={visibleBeforeDismiss:before,taps};
  await g.pg.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  await g.pg.waitForTimeout(1500);
}
async function yardCamera(g) {
  const yaw=Math.atan2(SITE.photo.x-SITE.flagpole.x,SITE.photo.z-SITE.flagpole.z);
  await g.pg.evaluate(({photo,yaw})=>window.__hp.teleport(photo.x,photo.z,yaw,.04,.1),{photo:SITE.photo,yaw});
}
async function teleport(g,anchor,yaw=0,pitch=.25,dist=8) {
  await g.pg.evaluate(({anchor,yaw,pitch,dist})=>window.__hp.teleport(anchor.x,anchor.z,yaw,pitch,dist),{anchor,yaw,pitch,dist});
  await g.pg.waitForTimeout(350);
}
async function boot(server,variant,phase,enabled,sync,out,observeText=true) {
  let g,earlyBrowser;
  try {
    g=await openGame({port:server.port,quality:'full',viewport:variant.viewport,mobile:variant.mobile,seed:20111,captureNetwork:true,extra:tourQuery(variant.tier,phase,enabled,sync),chromeArgs:['--use-angle=metal','--disable-gpu-vsync','--disable-frame-rate-limit'],
      beforeNavigate:async page=>{earlyBrowser=page.context().browser();if(observeText)await page.addInitScript(()=>{
        const prototype=CanvasRenderingContext2D.prototype,draw=prototype.fillText,fill=prototype.fillRect,clear=prototype.clearRect;
        const reset=function(original,args){if(args[0]===0&&args[1]===0&&args[2]>=this.canvas.width&&args[3]>=this.canvas.height)this.canvas.__nq14Text=[];return original.apply(this,args);};
        prototype.fillRect=function(...args){return reset.call(this,fill,args);};
        prototype.clearRect=function(...args){return reset.call(this,clear,args);};
        prototype.fillText=function(text,...args){
          if(this.canvas.width>=512){const rows=this.canvas.__nq14Text??=[];if(rows.length<512)rows.push({text:String(text),font:this.font,x:args[0],y:args[1]});}
          return draw.call(this,text,...args);
        };
      });}});
    g.pg.setDefaultTimeout(30000);
    await enterSolo(g.pg);
    g.nq14EntryTaps=[];
    if(variant.mobile&&await g.pg.locator('#rotateDismiss').isVisible()) {
      await g.pg.locator('#rotateDismiss').click();
      g.nq14EntryTaps.push({method:'player button',id:'rotateDismiss',reason:'continue in portrait using the shipped UI'});
    }
    await g.pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:60000});
    if(enabled) {
      await g.pg.waitForFunction(()=>!!window.__hp?.nq,null,{timeout:30000});
      await g.pg.evaluate(()=>window.__hp.nq.ready);
      await g.pg.waitForFunction(phase=>window.__hp?.nq?.state().phase===phase,phase,{timeout:30000});
    }
    const identity=await g.pg.evaluate(()=>{const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};});
    g.nq14Identity=identity;
    if(identity.tier!==variant.tier||!identity.gpu||!validRow(identity.gpu)||!validRow(identity.renderer)||!/Apple/.test(identity.gpu+' '+identity.renderer))throw Error('Native Apple GPU/tier gate failed: '+JSON.stringify(identity));
    if(enabled)await g.pg.evaluate(()=>{
      const renderer=window.__hp.renderer,render=renderer.render;
      renderer.render=function(scene,camera){
        if(scene.children.some(o=>o.name==='nq-player')){window.__nq14RoomScene=scene;window.__nq14RoomCamera=camera;}
        return render.call(this,scene,camera);
      };
    });
    return g;
  } catch(error) {
    if(g){json(path.join(out,'boot-failure.json'),{message:error.message,...netSnapshot(g)});await g.close();}
    else {await earlyBrowser?.close();error.nq14FatalBoot=true;}
    throw error;
  }
}

async function measure(g,cell) {
  await g.pg.evaluate(()=>{const stats=window.__hp.gfx.stats;stats.stop();stats.start();});
  await g.pg.waitForTimeout(3100);
  const stats=await g.pg.evaluate(()=>window.__hp.gfx.stats.window(3000));
  if(stats.n>0)return {source:'gfx.stats.window(3000)',n:stats.n,frameP50:stats.frameP50,frameP95:stats.frameP95,calls:stats.callsP95,tris:stats.trisP95};
  if(!cell)throw Error('No outdoor gfx.stats frames');
  return g.pg.evaluate(async cell=>{
    const hp=window.__hp,renderer=hp.renderer,original=renderer.render,shadowOriginal=renderer.shadowMap.render,samples=[];
    const q=(a,p)=>{a=a.slice().sort((a,b)=>a-b);const i=(a.length-1)*p,lo=Math.floor(i);return a[lo]+(a[Math.ceil(i)]-a[lo])*(i-lo);};
    let shadowCalls=0,shadowTris=0,previous=null;
    renderer.shadowMap.render=function(...args){const c=renderer.info.render.calls,t=renderer.info.render.triangles;try{return shadowOriginal.apply(this,args);}finally{shadowCalls+=Math.max(0,renderer.info.render.calls-c);shadowTris+=Math.max(0,renderer.info.render.triangles-t);}};
    try {
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('30 room renders timed out')),30000);
        renderer.render=function(scene,camera){
          const own=hp.nq.state().cell===cell&&scene.children.some(o=>o.name==='nq-player');
          const sc=shadowCalls,st=shadowTris,c=renderer.info.render.calls,t=renderer.info.render.triangles;
          const value=original.call(this,scene,camera);
          if(own){
            window.__nq14RoomScene=scene;window.__nq14RoomCamera=camera;
            const at=performance.now(),dc=shadowCalls-sc,dt=shadowTris-st;
            samples.push({calls:Math.max(0,renderer.info.render.calls-(renderer.info.autoReset?0:c+dc)),tris:Math.max(0,renderer.info.render.triangles-(renderer.info.autoReset?0:t+dt)),shadowCalls:dc,shadowTris:dt,frame:previous===null?null:at-previous});previous=at;
            if(samples.length===30){clearTimeout(timer);renderer.render=original;resolve();}
          }
          return value;
        };
      });
    } finally {renderer.render=original;renderer.shadowMap.render=shadowOriginal;}
    const frames=samples.map(s=>s.frame).filter(v=>v!==null),calls=q(samples.map(s=>s.calls),.95),tris=q(samples.map(s=>s.tris),.95),cs=q(samples.map(s=>s.shadowCalls),.95),ts=q(samples.map(s=>s.shadowTris),.95);
    return {source:'renderer.info.render:30 adopted room frames (nq-player scene)',n:30,frameP50:q(frames,.5),frameP95:q(frames,.95),calls:{main:0,other:calls,post:0,shadow:cs,total:calls+cs},tris:{main:0,other:tris,post:0,shadow:ts,total:tris+ts},samples};
  },cell);
}
async function textAudit(g) {
  return g.pg.evaluate(()=>{
    const roots=[...document.querySelectorAll('.nqInteriorPanel,.nqBoardOverlay,.nqWallOverlay,[data-nq-reader],[data-nq-caption],[data-nq-controls],[aria-labelledby="nq-role-title"],body > div > section[role="dialog"][aria-modal="true"]')];
    const strings=roots.flatMap(root=>{const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),rows=[];while(walker.nextNode())rows.push(walker.currentNode.nodeValue);for(const el of [root,...root.querySelectorAll('*')])for(const name of ['aria-label','title','placeholder'])if(el.hasAttribute(name))rows.push(el.getAttribute(name));return rows;});
    const fontsOk=document.fonts.status==='loaded'&&document.fonts.check('400 18px "Be Vietnam Pro"')&&document.fonts.check('600 18px "Be Vietnam Pro"');
    return {fontsOk,svgViText:[...document.querySelectorAll('svg text,svg tspan')].filter(el=>/[À-ỹ]/u.test(el.textContent)).map(el=>el.textContent),nonNfc:strings.filter(s=>s!==s.normalize('NFC')),domStrings:strings};
  });
}
async function uiAudit(g,scene) {
  return g.pg.evaluate(async({scene,cell,help})=>{
    const visible=el=>!!el&&el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0;
    const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const keyHints=[],roots=[...document.querySelectorAll('.nqInteriorPanel,[data-nq-controls],[data-nq-reader],[data-nq-caption],.nqBoardOverlay,.nqWallOverlay,[aria-labelledby="nq-role-title"]')];
    const seen=new Set();
    for(const root of roots){const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(walker.nextNode()){
      const node=walker.currentNode,text=node.nodeValue.trim();
      if(!seen.has(node)&&visible(node.parentElement)&&(text.includes('WASD')||text.includes('E \u00b7 ')||text.includes(help)))keyHints.push(text);
      seen.add(node);
    }}
    const title=document.querySelector('.nqTitleChip .nqTitle'),close=[...document.querySelectorAll('.nqDialogClose')].find(visible);
    const result={touch:document.body.classList.contains('touch'),keyHints,roomTitle:cell?title?.textContent?.trim()??null:null,expectedRoomTitle:cell?.strings?.title?.vi??null,closeBtn:scene.id==='wall'&&close?rect(close):null,focus:null,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio}};
    if(!cell)return result;
    const T=await import('/lib/three.module.js'),root=window.__nq14RoomScene,camera=window.__nq14RoomCamera;
    if(!root||!camera)throw Error('Missing adopted room scene/camera for focus');
    root.updateMatrixWorld(true);const box=new T.Box3(),names=[];
    const cluster=kind=>{
      const rects=cell.rects.filter(r=>kind==='stage'?['stage_platform','backdrop'].includes(r.prop):kind==='slot'?r.prop==='slot':(r.key??r.prop)===kind);
      for(const r of rects){const a=(r.o?.rot??0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),x=r.x+r.w/2,z=r.z+r.d/2,w=(r.w*c+r.d*s)/2,d=(r.w*s+r.d*c)/2;
        box.expandByPoint(new T.Vector3(x-w,0,z-d));box.expandByPoint(new T.Vector3(x+w,kind==='stage'?Math.min(cell.H,5):kind.startsWith('panel_')?3:2.6,z+d));names.push(r.id);
      }
    };
    if(scene.id==='nq_lop_hoc')root.traverse(o=>{if(o.userData.nqChalk){box.union(new T.Box3().setFromObject(o));names.push(o.name||'nqChalk');}});
    else if(scene.id==='nq_hoi_truong'){cluster('stage');root.traverse(o=>{if(o.name==='nq_hall_backdrop'){box.union(new T.Box3().setFromObject(o));names.push(o.name);}});}
    else if(scene.id==='nq_truyen_thong'){
      const player=window.__hp.nq.state().room?.player;
      if(!player)throw Error('Missing exhibit viewing position');
      const groups=[...new Set(cell.rects.filter(r=>r.prop==='exhibit').map(r=>r.key??r.prop))];
      const nearest=groups.map(kind=>{
        const rects=cell.rects.filter(r=>(r.key??r.prop)===kind),left=Math.min(...rects.map(r=>r.x)),right=Math.max(...rects.map(r=>r.x+r.w)),top=Math.min(...rects.map(r=>r.z)),bottom=Math.max(...rects.map(r=>r.z+r.d));
        const dx=Math.max(left-player.x,0,player.x-right),dz=Math.max(top-player.z,0,player.z-bottom);
        return {kind,distance:dx*dx+dz*dz};
      }).sort((a,b)=>a.distance-b.distance)[0];
      if(!nearest)throw Error('Missing exhibit cluster');cluster(nearest.kind);
    }
    else cluster('slot');
    if(box.isEmpty())throw Error('Missing room focus '+scene.id);
    const points=[];
    for(let i=0;i<8;i++){const p=new T.Vector3(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).project(camera);points.push({x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2,z:p.z});}
    const bounds={left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
    const selectors=['[data-nq-controls] > *','.nqTitleChip','.nqCommandBar','.nqMoveButtons','[data-nq-caption]','#coach-overlay .coach-tip','#coach-overlay .coach-ring','#resident-coach','#toast'];
    const hud=selectors.flatMap(selector=>[...document.querySelectorAll(selector)].filter(visible).flatMap(el=>{
      const r=rect(el);
      if(el.classList.contains('coach-ring')){const b=parseFloat(getComputedStyle(el).borderTopWidth)+2;return [{selector:selector+' top',...r,bottom:r.top+b},{selector:selector+' bottom',...r,top:r.bottom-b},{selector:selector+' left',...r,right:r.left+b},{selector:selector+' right',...r,left:r.right-b}];}
      return [{selector,...r}];
    }));
    const intersections=hud.filter(r=>Math.min(bounds.right,r.right)>Math.max(bounds.left,r.left)&&Math.min(bounds.bottom,r.bottom)>Math.max(bounds.top,r.top));
    result.focus={world:{min:box.min.toArray(),max:box.max.toArray()},names,points,...bounds,hud,intersections,inViewport:bounds.left>=0&&bounds.top>=0&&bounds.right<=innerWidth&&bounds.bottom<=innerHeight&&points.every(p=>p.z>=-1&&p.z<=1),tolerancePx:0};
    return result;
  },{scene,cell:CELLS[scene.cell]??null,help:INTERIOR.help.vi});
}
async function flagpoleCrop(g,out,id,full) {
  const projection=await g.pg.evaluate(async site=>{
    const T=await import('/lib/three.module.js'),points=[];
    // The full pole column, including the low gathering cloth and the raised cloth.
    for(const x of [-1.8,1.8])for(const z of [-1.8,1.8])for(const y of [0,site.flagpole.h]){
      const p=new T.Vector3(site.flagpole.x+x,(site.groundY??2)+y,site.flagpole.z+z).project(window.__hp.camera);points.push({x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2,z:p.z});
    }
    return {points,left:Math.max(0,Math.floor(Math.min(...points.map(p=>p.x)))),right:Math.min(innerWidth,Math.ceil(Math.max(...points.map(p=>p.x)))),top:Math.max(0,Math.floor(Math.min(...points.map(p=>p.y)))),bottom:Math.min(innerHeight,Math.ceil(Math.max(...points.map(p=>p.y)))),dpr:devicePixelRatio};
  },SITE);
  const png=decodePng(full),x0=Math.max(0,Math.round(projection.left*projection.dpr)),y0=Math.max(0,Math.round(projection.top*projection.dpr)),x1=Math.min(png.width,Math.round(projection.right*projection.dpr)),y1=Math.min(png.height,Math.round(projection.bottom*projection.dpr));
  const components=[],seen=new Uint8Array(png.width*png.height),red=i=>png.data[i*4]>150&&png.data[i*4+1]<90&&png.data[i*4+2]<90;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const start=y*png.width+x;if(seen[start]||!red(start))continue;
    const queue=[start];seen[start]=1;let left=x,right=x,top=y,bottom=y;
    for(let n=0;n<queue.length;n++){const at=queue[n],px=at%png.width,py=Math.floor(at/png.width);left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
      for(const dy of [-1,0,1])for(const dx of [-1,0,1]){const nx=px+dx,ny=py+dy,i=ny*png.width+nx;if(nx<x0||nx>=x1||ny<y0||ny>=y1||seen[i]||!red(i))continue;seen[i]=1;queue.push(i);}
    }
    if(queue.length>=12)components.push({pixels:queue.length,left,right,top,bottom});
  }
  if(x1>x0&&y1>y0){
    const data=await g.pg.evaluate(async({image,box})=>{const img=new Image();img.src=image;await img.decode();const c=document.createElement('canvas');c.width=(box.x1-box.x0)*2;c.height=(box.y1-box.y0)*2;c.getContext('2d').drawImage(img,box.x0,box.y0,box.x1-box.x0,box.y1-box.y0,0,0,c.width,c.height);return c.toDataURL('image/png');},{image:'data:image/png;base64,'+full.toString('base64'),box:{x0,y0,x1,y1}});
    fs.writeFileSync(path.join(out,id+'-flagpole-2x.png'),Buffer.from(data.split(',')[1],'base64'));
  }
  return {kind:'flagpole',scale:2,projection,sourcePixels:{x0,y0,x1,y1},cloths:components.length,components,method:'8-connected RGB r>150 g<90 b<90; area>=12 source pixels; projected pole column +/-1.8 world metres; no component filtering'};
}
async function crops(g,scene,out,full) {
  const textures=await g.pg.evaluate(id=>{
    const hp=window.__hp,root=id.startsWith('nq_')||id==='wall'?window.__nq14RoomScene:hp.scene,result=[];
    root?.traverse(o=>{
      const materials=Array.isArray(o.material)?o.material:[o.material];
      for(const m of materials){const c=m?.map?.image;if(!c?.toDataURL||!c.width||!c.height)continue;
        let kind=null;
        if(o.name==='nq_yard_atlas'&&(id==='gate'||id.startsWith('yard_')))kind='banner';
        if(o.userData?.nqChalk&&id==='nq_lop_hoc')kind='blackboard';
        if(o.name==='nq_exhibit_surfaces'&&id==='nq_truyen_thong')kind='exhibit';
        if(o.name==='nq_hall_backdrop'&&id==='nq_hoi_truong')kind='backdrop';
        if(id==='wall'&&o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters?.width===12)kind='wall';
        if(kind&&!result.some(row=>row.kind===kind)){
          // A true 2x crop from the original texture; no lettering is redrawn by QA.
          const w=c.width,h=c.height,crop=document.createElement('canvas');crop.width=w*2;crop.height=h*2;crop.getContext('2d').drawImage(c,0,0,w,h,0,0,w*2,h*2);result.push({kind,w,h,text:c.__nq14Text??[],png:crop.toDataURL('image/png')});
        }
      }
    });return result;
  },scene.id);
  for(const row of textures)fs.writeFileSync(path.join(out,`${scene.id}-${row.kind}-2x.png`),Buffer.from(row.png.split(',')[1],'base64'));
  if(scene.id==='picker') {
    const box=await g.pg.locator('[aria-labelledby="nq-role-title"]').boundingBox();
    if(box){const png=await g.pg.evaluate(async({data,box,dpr})=>{const img=new Image();img.src=data;await img.decode();const c=document.createElement('canvas');c.width=Math.round(box.width*2);c.height=Math.round(box.height*2);c.getContext('2d').drawImage(img,box.x*dpr,box.y*dpr,box.width*dpr,box.height*dpr,0,0,c.width,c.height);return c.toDataURL('image/png');},{data:'data:image/png;base64,'+full.toString('base64'),box,dpr:await g.pg.evaluate(()=>devicePixelRatio)});fs.writeFileSync(path.join(out,'picker-text-2x.png'),Buffer.from(png.split(',')[1],'base64'));textures.push({kind:'picker'});}
  }
  const result=textures.map(({kind,w,h,text})=>({kind,w,h,text,scale:2}));
  if(scene.id.startsWith('yard_')||scene.id==='uniform')result.push(await flagpoleCrop(g,out,scene.id,full));
  return result;
}
async function shot(g,variant,scene,mode,out) {
  await settle(g);
  const measured=await measure(g,scene.cell),audit=await textAudit(g),fit=await uiAudit(g,scene),dir=path.join(out,'shots',variant.id);fs.mkdirSync(dir,{recursive:true});
  const full=await g.pg.screenshot({path:path.join(dir,`${scene.id}.png`),timeout:30000});
  const small=await g.pg.evaluate(async data=>{
    const image=new Image();image.src=data;await image.decode();const c=document.createElement('canvas'),scale=192/Math.max(image.width,image.height);c.width=Math.round(image.width*scale);c.height=Math.round(image.height*scale);c.getContext('2d').drawImage(image,0,0,c.width,c.height);return c.toDataURL('image/png');
  },'data:image/png;base64,'+full.toString('base64'));
  const bytes=Buffer.from(small.split(',')[1],'base64'),png=decodePng(bytes),golden=path.join(GOLDENS,variant.id,`${scene.id}.png`);
  fs.writeFileSync(path.join(dir,`${scene.id}-192.png`),bytes);
  const row={scene:scene.id,variant:variant.id,class:scene.class,assetsSha:TOUR_ASSETS_SHA,...g.nq14Identity,...measured,...audit,...fit,coach:g.nq14Coach.visibleBeforeDismiss,coachTaps:g.nq14Coach.taps,http4xx:g.failedResponses.slice(),errors:g.errors.slice(),crops:await crops(g,scene,dir,full),state:await g.pg.evaluate(()=>window.__hp.nq.state()),pass:true};
  row.manifest={scene:scene.id,variant:variant.id,class:scene.class,w:png.width,h:png.height,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,assetsSha:TOUR_ASSETS_SHA,bootErrors:g.errors.length};
  if(scene.cell){row.roomVerdict=roomVerdict(row.tier,row);row.pass&&=row.roomVerdict.pass;}
  row.pass&&=row.fontsOk&&!row.svgViText.length&&!row.nonNfc.length&&!row.errors.length&&!row.http4xx.length&&Number.isFinite(row.frameP50)&&row.frameP50>0;
  row.pass&&=!row.touch||!row.keyHints.length;
  if(scene.cell)row.pass&&=row.roomTitle===row.expectedRoomTitle&&row.focus.inViewport&&!row.focus.intersections.length;
  if(scene.id==='wall'&&row.touch)row.pass&&=!!row.closeBtn&&row.closeBtn.width>=44&&row.closeBtn.height>=44;
  const flagpole=row.crops.find(c=>c.kind==='flagpole');if(flagpole)row.pass&&=flagpole.cloths===1;
  const cropKind={gate:'banner',nq_lop_hoc:'blackboard',nq_truyen_thong:'exhibit',wall:'wall',picker:'picker'}[scene.id];
  if(cropKind){row.textCropPresent=row.crops.some(c=>c.kind===cropKind);row.pass&&=row.textCropPresent;}
  if(scene.id==='nq_lop_hoc'){
    const compact=text=>text.normalize('NFC').replace(/\s+/gu,'');
    const drawn=row.crops.find(c=>c.kind==='blackboard')?.text??[];
    row.blackboardLine={text:g.nq14PostedLine??null,present:!!g.nq14PostedLine&&compact(drawn.map(r=>r.text).join(' ')).includes(compact(g.nq14PostedLine))};
    row.pass&&=row.blackboardLine.present;
  }
  if(mode==='record'){fs.mkdirSync(path.dirname(golden),{recursive:true});fs.writeFileSync(golden,bytes);}
  else if(mode==='check'){row.ssim=ssim(decodePng(golden),png);row.threshold=THRESHOLDS[scene.class];row.pass&&=row.ssim>=row.threshold;console.log(`NQ14_SSIM ${variant.id}/${scene.id} ssim=${row.ssim.toFixed(6)} threshold=${row.threshold}`);}
  json(path.join(dir,`${scene.id}.json`),row);
  console.log(`NQ14_SHOT ${variant.id}/${scene.id} tier=${row.tier} fps=${(1000/row.frameP50).toFixed(2)} calls=${row.calls.main+row.calls.other} tris=${row.tris.main+row.tris.other} pass=${row.pass}`);
  return row;
}
async function interiorAction(g,predicate,taps) {
  const action=await g.pg.evaluate(source=>window.__hp.nq.state().actions.find(new Function('a',`return (${source})(a)`)),predicate.toString());
  if(!action)throw Error('Unreachable room action: '+predicate.toString());
  const walked=await g.pg.evaluate(id=>window.__hp.nq.qa.walkTo(id),action.id);
  taps.push({method:'__hp.nq.qa.walkTo',id:action.id,cell:await g.pg.evaluate(()=>window.__hp.nq.state().cell),result:walked,reason:'reach action point inside current cell'});
  if(!walked)throw Error('Unreachable action point '+action.id);
  await g.pg.waitForTimeout(250);
  const button=g.pg.locator(`.nqAction[data-action="${action.id}"]`);
  if(await button.count()) {
    if(!await button.isVisible())await g.pg.locator('.nqMore').click();await button.click();taps.push({method:'panel button',id:action.id});
  } else {await g.pg.locator('.nqPrimary').click();taps.push({method:'panel primary',id:action.id});}
  await g.pg.waitForTimeout(500);return action;
}
async function flagTour(g,variant,mode,out,wanted,rows,taps) {
  const take=async id=>{if(wanted.has(id))rows.push(await shot(g,variant,planTour().find(s=>s.id===id),mode,out));};
  const gate=SITE.gateWalkways[0],dx=gate.inner.x-gate.x,dz=gate.inner.z-gate.z,l=Math.hypot(dx,dz);
  await teleport(g,{x:gate.x-dx/l*2,z:gate.z-dz/l*2},Math.atan2(-dx,-dz),.16,10);
  await take('gate');
  if([...wanted].every(id=>id==='gate'))return;
  const storage=await g.pg.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('hp3d.nq')));taps.push({method:'fresh-storage',keys:storage});
  await teleport(g,gate,Math.atan2(-dx,-dz),.16,8);
  await g.pg.keyboard.press('KeyE');taps.push({method:'KeyE',anchor:'gateWalkways[0]'});
  await g.pg.locator('[aria-labelledby="nq-role-title"]').waitFor({state:'visible',timeout:10000});
  await take('picker');
  if([...wanted].every(id=>['gate','picker'].includes(id)))return;
  await g.pg.locator('[data-role="student"]').click();await g.pg.locator('[data-field="name"]').fill('Trần Thị Bích Ngọc');await g.pg.locator('[data-field="year"]').fill('2024');await g.pg.locator('[aria-labelledby="nq-role-title"] [data-action="save"]').click();taps.push({method:'picker buttons',role:'student'});
  await teleport(g,gate.inner,Math.atan2(-dx,-dz),.12,5);
  await g.pg.waitForFunction(()=>window.__hp.nq.state().uniform===true,null,{timeout:10000});await take('uniform');
  await yardCamera(g);await take('yard_flag');
  if(![...wanted].some(id=>planTour().some(s=>s.id===id&&s.cell)))return;
  await teleport(g,SITE.d1,SITE.d1.yaw*Math.PI/180,.2,8);await g.pg.keyboard.press('KeyE');taps.push({method:'KeyE',anchor:'d1'});
  await g.pg.locator('.nqInteriorPanel').waitFor({state:'visible',timeout:15000});
  if(await g.pg.evaluate(()=>window.__hp.nq.state().cell)!=='nq_hanh_lang')throw Error('D1 did not reach nq_hanh_lang');
  await take('nq_hanh_lang');
  if(wanted.has('wall')) {
  await interiorAction(g,a=>a.act==='wall',taps);await take('wall');
  const wallClose=g.pg.locator('body > div > section[role="dialog"][aria-modal="true"] header button').last();
  if(!await wallClose.count())throw Error('Wall close UI was not reachable');
  await wallClose.click();
  // Close the wall by its own UI before taking room links; Escape can leave the room.
  if(await g.pg.evaluate(()=>window.__hp.nq.state().cell)!=='nq_hanh_lang')throw Error('Wall close unexpectedly left the corridor');
  }
  for(const cell of ['nq_truyen_thong','nq_lop_hoc','nq_hoi_truong']) {
    if(!wanted.has(cell))continue;
    await interiorAction(g,new Function('a',`return a.act==='cell_link'&&a.point.o.to===${JSON.stringify(cell)}`),taps);
    await g.pg.waitForFunction(cell=>window.__hp.nq.state().cell===cell,cell,{timeout:15000});
    if(cell==='nq_truyen_thong') {
      const points=await g.pg.evaluate(()=>window.__hp.nq.state().actions.filter(a=>a.act==='view_exhibit'));
      if(!points.length)throw Error('No exhibit action');
      await g.pg.evaluate(id=>window.__hp.nq.qa.walkTo(id),points[0].id);taps.push({method:'__hp.nq.qa.walkTo',id:points[0].id,cell,reason:'exhibit viewing point'});
    }
    if(cell==='nq_lop_hoc') {
      await interiorAction(g,a=>a.act==='write_board',taps);
      const before=await g.pg.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.nq.board.v1')||'null'));
      const line=await g.pg.locator('.nqBoardPreview').innerText();
      await g.pg.locator('.nqBoardSubmit').click();await g.pg.waitForTimeout(300);
      const after=await g.pg.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.nq.board.v1')||'null'));
      if(JSON.stringify(before)===JSON.stringify(after))throw Error('Blackboard UI post was not retained locally');
      g.nq14PostedLine=line;
      taps.push({method:'board UI submit',line,before,after,cell});
      await g.pg.locator('.nqBoardClose').click();
    }
    if(cell==='nq_hoi_truong')await interiorAction(g,a=>a.act==='watch_show',taps);
    await take(cell);
    await interiorAction(g,a=>a.act==='cell_link'&&a.point.o.to==='nq_hanh_lang',taps);
    await g.pg.waitForFunction(()=>window.__hp.nq.state().cell==='nq_hanh_lang',null,{timeout:15000});
  }
  await g.pg.locator('.nqLeave').click();taps.push({method:'panel leave button'});
}

async function tour(options,server) {
  const {mode,out,variants,scenes,sync}=options,rows=[],boots=[],taps=[];
  json(path.join(out,'source.json'),{runnerSha256:createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'),librarySha256:createHash('sha256').update(fs.readFileSync(new URL('./tour_lib.mjs',import.meta.url))).digest('hex')});
  const wanted=new Set(scenes??planTour().map(s=>s.id));
  for(const variant of variants)for(const phase of ['flag','gather','show','confetti']) {
    if(!planTour().some(s=>wanted.has(s.id)&&s.boot===phase))continue;
    let g;const record={variant:variant.id,phase,enabled:true,sync,query:tourQuery(variant.tier,phase,true,sync)};boots.push(record);
    try {
      console.log(`NQ14_BOOT ${variant.id}/${phase}`);
      g=await boot(server,variant,phase,true,sync,out);
      if(phase==='flag')await flagTour(g,variant,mode,out,wanted,rows,taps);
      else {await yardCamera(g);rows.push(await shot(g,variant,planTour().find(s=>s.id===`yard_${phase}`),mode,out));}
    } catch(error) {record.failure=error.message;console.error(`NQ14_FINDING ${variant.id}/${phase}: ${error.message}`);if(error.nq14FatalBoot)throw error;}
    finally {
      if(g){
        record.entryTaps=g.nq14EntryTaps;Object.assign(record,g.nq14Identity);await g.close();Object.assign(record,netSnapshot(g));
        for(const row of rows.filter(r=>r.variant===variant.id&&planTour().find(s=>s.id===r.scene).boot===phase)){
          row.errors=record.errors.slice();row.http4xx=record.http4xx.slice();row.manifest.bootErrors=record.errors.length;
          row.pass&&=!record.errors.length&&!record.http4xx.length;
          json(path.join(out,'shots',variant.id,row.scene+'.json'),row);
        }
      }
      json(path.join(out,'boots.json'),boots);json(path.join(out,'rows.json'),rows);json(path.join(out,'taps.json'),taps);
    }
  }
  if(mode==='record') {
    let previous=[];try{previous=JSON.parse(fs.readFileSync(path.join(GOLDENS,'manifest.json'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
    const replacements=new Set(rows.map(r=>`${r.variant}/${r.scene}`));
    const manifest=[...previous.filter(r=>!replacements.has(`${r.variant}/${r.scene}`)),...rows.map(r=>r.manifest)].sort((a,b)=>a.variant.localeCompare(b.variant)||a.scene.localeCompare(b.scene));
    json(path.join(GOLDENS,'manifest.json'),manifest);
  }
  const expected=variants.length*planTour().filter(s=>wanted.has(s.id)).length;
  const pass=rows.length===expected&&rows.every(r=>r.pass)&&boots.every(b=>!b.failure&&!b.errors?.length&&!b.http4xx?.length&&!b.syncRequests?.length);
  json(path.join(out,'summary.json'),{mode,expected,actual:rows.length,pass,boots:boots.length,findings:boots.filter(b=>b.failure)});
  return pass;
}
async function syncProof(out,server) {
  const boots=[],variant=VARIANTS.find(v=>v.id==='t2');
  for(const sync of ['default','1']) {
    let g;const record={variant:'t2',scene:'gate',sync,query:tourQuery(2,'flag',true,sync)};boots.push(record);
    try {
      console.log('NQ14_SYNC_BOOT '+sync);
      g=await boot(server,variant,'flag',true,sync,out);
      const gate=SITE.gateWalkways[0];record.anchor={x:gate.x,z:gate.z};
      await teleport(g,gate,Math.atan2(gate.x-gate.inner.x,gate.z-gate.inner.z),.16,10);await settle(g);
      record.position=await g.pg.evaluate(()=>({x:window.__hp.pState.pos.x,z:window.__hp.pState.pos.z}));
      record.gateDistance=Math.hypot(record.position.x-gate.x,record.position.z-gate.z);
      await g.pg.screenshot({path:path.join(out,sync+'-gate.png')});
      record.module=await g.pg.evaluate(async()=>{
        await window.__hp.nq.ready;
        const m=await import('/js/nq/flag.js');
        return {NQ_SYNC_DEFAULT:m.NQ_SYNC_DEFAULT,enabled:m.nqSyncEnabled(location.search),hasServerOverride:new URL(location.href).searchParams.has('server')};
      });
      await g.pg.waitForTimeout(2000);Object.assign(record,g.nq14Identity);
    }catch(error){record.failure=error.message;if(error.nq14FatalBoot)throw error;}
    finally{if(g){record.entryTaps=g.nq14EntryTaps;await g.close();Object.assign(record,netSnapshot(g));}json(path.join(out,'boots.json'),boots);}
    record.pass=!record.failure&&record.gateDistance<=1&&record.module?.hasServerOverride===false&&record.module.NQ_SYNC_DEFAULT===false&&record.module.enabled===(sync==='1')&&!record.errors?.length&&!record.http4xx?.length&&(sync!=='default'||!record.syncRequests.length&&!record.nonLoopbackRequests.length);
    json(path.join(out,'boots.json'),boots);
  }
  const summary={pass:boots.length===2&&boots.every(b=>b.pass),boots:boots.length,default:boots[0],control:boots[1],netLevelProof:'tests/nq/nqsyncoff.test.mjs must independently pass; solo has no live WS session'};
  json(path.join(out,'summary.json'),summary);console.log('NQ14_SYNC_PROOF pass='+summary.pass);return summary.pass;
}
async function perf(options,server) {
  const rows=[],boots=[],out=options.out;
  const recPath=path.join(out,'..','rec','rows.json');
  let recorded=[];try{recorded=JSON.parse(fs.readFileSync(recPath,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
  for(const tier of [2,1,3]) {
    const variant=VARIANTS.find(v=>v.id===`t${tier}`);
    const schedule=tier===2?abba(options.pairs):[{side:'A',run:0,pair:null,order:0}];
    for(const slot of schedule) {
      let g;const on=slot.side==='B',record={tier,...slot,enabled:on};boots.push(record);
      try {
        console.log(`NQ14_PERF tier=${tier} run=${slot.run} side=${slot.side}`);
        g=await boot(server,variant,'confetti',on,'0',out,false);await yardCamera(g);await settle(g);
        const measured=await measure(g);rows.push({tier,...slot,on,assetsSha:TOUR_ASSETS_SHA,...g.nq14Identity,...measured});
      } catch(error){record.failure=error.message;console.error('NQ14_FINDING '+error.message);if(error.nq14FatalBoot)throw error;}
      finally {if(g){Object.assign(record,g.nq14Identity);await g.close();Object.assign(record,netSnapshot(g));for(const row of rows.filter(r=>r.tier===tier&&r.run===slot.run))Object.assign(row,{errors:record.errors.slice(),http4xx:record.http4xx.slice()});}json(path.join(out,'boots.json'),boots);json(path.join(out,'rows.json'),rows);}
    }
  }
  const off2=rows.filter(r=>r.tier===2&&!r.on),on2=rows.filter(r=>r.tier===2&&r.on),sum=(r,k)=>r[k].main+r[k].other;
  const offCalls=off2.map(r=>sum(r,'calls')),tol=Math.max(2,Math.max(...offCalls)-Math.min(...offCalls));
  const tiers=[1,2,3].map(tier=>{
    const off=rows.filter(r=>r.tier===tier&&!r.on),on=tier===2?on2:recorded.filter(r=>r.variant===`t${tier}`&&r.scene==='yard_confetti');
    const available=off.length>0&&on.length>0;
    const dc=available?median(on.map(r=>sum(r,'calls')))-median(off.map(r=>sum(r,'calls'))):null,ds=available?median(on.map(r=>r.calls.shadow))-median(off.map(r=>r.calls.shadow)):null,dt=available?median(on.map(r=>sum(r,'tris')))-median(off.map(r=>sum(r,'tris'))):null;
    return {tier,deltaCalls:dc,deltaShadow:ds,deltaTris:dt,limit:yardLimit(tier),tol,pass:available&&dc<=yardLimit(tier)+tol&&ds<=tol};
  });
  const fps=fpsVerdict(median(on2.map(r=>r.frameP50)),median(off2.map(r=>r.frameP50)));
  const pairRatios=Array.from({length:options.pairs},(_,pair)=>fpsVerdict(median(on2.filter(r=>r.pair===pair).map(r=>r.frameP50)),median(off2.filter(r=>r.pair===pair).map(r=>r.frameP50))).ratio);
  const ratioSpread=(Math.max(...pairRatios)-Math.min(...pairRatios))/Math.min(...pairRatios);
  const offIsolated=boots.filter(b=>!b.enabled).every(b=>{const nq=[...new Set((b.requests??[]).filter(p=>p.startsWith('/js/nq/')))];return nq.length===1&&nq[0]==='/js/nq/flag.js'&&!(b.requests??[]).some(p=>p.startsWith('/content/nq/'));});
  const rooms=recorded.filter(r=>/^t[123]$/.test(r.variant)&&!!r.roomVerdict).map(r=>({variant:r.variant,scene:r.scene,...roomVerdict(r.tier,r)}));
  const pass=rows.length===options.pairs*4+2&&fps.pass&&tiers.every(r=>r.pass)&&rooms.length===15&&rooms.every(r=>r.pass)&&offIsolated&&boots.every(b=>!b.failure&&!b.errors?.length&&!b.http4xx?.length&&!b.syncRequests?.length);
  const summary={pass,fps,tiers,rooms,pairRatios,ratioSpread,rerunAllowed:ratioSpread>.1,offIsolated,expected:options.pairs*4+2,actual:rows.length};
  json(path.join(out,'summary.json'),summary);
  const keys=['tier','gpu','pair','order','side','run','frameP50','frameP95','callsMain','callsOther','callsShadow','trisMain','trisOther','trisShadow'];
  const escape=v=>JSON.stringify(String(v??''));
  fs.writeFileSync(path.join(out,'perf.csv'),keys.join(',')+'\n'+rows.map(r=>[r.tier,r.gpu,r.pair,r.order,r.side,r.run,r.frameP50,r.frameP95,r.calls.main,r.calls.other,r.calls.shadow,r.tris.main,r.tris.other,r.tris.shadow].map(escape).join(',')).join('\n')+'\n');
  console.log('NQ14_PERF_SUMMARY '+JSON.stringify(summary));return pass;
}
export async function main(argv=process.argv.slice(2)) {
  const get=(flag,fallback)=>{const i=argv.indexOf(flag);return i<0?fallback:argv[i+1];};
  const modes=['record','check','perf','capture','sync-proof'].filter(m=>argv.includes('--'+m));
  if(modes.length!==1)throw Error('usage: tour_nq.mjs --record|--check|--perf|--capture|--sync-proof --variants t1,t2,t3,m1 --out DIR [--scenes ids] [--pairs 2] [--sync 0|1|default] [--viewport 390x844 (capture only)]');
  const mode=modes[0],out=path.resolve(get('--out','nq14-evidence')),ids=get('--variants','t1,t2,t3,m1').split(','),scenes=get('--scenes',null)?.split(',');
  if(ids.some(id=>!VARIANTS.some(v=>v.id===id))||new Set(ids).size!==ids.length)throw Error('Unknown or duplicate variant');
  if(scenes?.some(id=>!planTour().some(s=>s.id===id)))throw Error('Unknown scene');
  const pairs=Number(get('--pairs',2));if(!Number.isInteger(pairs)||pairs<1)throw Error('pairs must be a positive integer');
  const sync=get('--sync',mode==='check'?'1':'0');if(!['0','1','default'].includes(sync))throw Error('sync must be 0, 1 or default');
  const viewportArg=get('--viewport',null),viewportMatch=viewportArg?.match(/^(\d+)x(\d+)$/);
  if(viewportArg&&(mode!=='capture'||ids.length!==1||!viewportMatch||viewportMatch.slice(1).some(v=>Number(v)<192||Number(v)>4096)))throw Error('viewport requires --capture, one variant and dimensions 192..4096');
  const viewport=viewportMatch?{width:Number(viewportMatch[1]),height:Number(viewportMatch[2])}:null;
  fs.mkdirSync(out,{recursive:true});let server;
  if(mode==='check') {
    const manifest=JSON.parse(fs.readFileSync(path.join(GOLDENS,'manifest.json'),'utf8'));
    const checked=manifestCheck(manifest);if(!checked.pass)throw Error('Golden manifest: '+checked.errors.join(', '));
    for(const variant of ids)for(const scene of (scenes??planTour().map(s=>s.id))) {
      const entries=manifest.filter(row=>row.variant===variant&&row.scene===scene);
      if(entries.length!==1)throw Error(`Golden manifest coverage: ${variant}/${scene}`);
      const row=entries[0],bytes=fs.readFileSync(path.join(GOLDENS,variant,`${scene}.png`)),png=decodePng(bytes);
      if(row.bytes!==bytes.length||row.sha256!==createHash('sha256').update(bytes).digest('hex')||row.w!==png.width||row.h!==png.height)throw Error(`Golden integrity: ${variant}/${scene}`);
    }
  }
  try {
    await loadGate(out,mode);server=await staticServer(ROOT);
    const options={mode,out,variants:ids.map(id=>{const variant=VARIANTS.find(v=>v.id===id);return viewport?{...variant,viewport}:variant;}),scenes,pairs,sync};
    const pass=mode==='perf'?await perf(options,server):mode==='sync-proof'?await syncProof(out,server):await tour(options,server);
    if(mode==='record'&&!scenes&&ids.length===4){const manifest=JSON.parse(fs.readFileSync(path.join(GOLDENS,'manifest.json'),'utf8'));const checked=manifestCheck(manifest,planTour());json(path.join(out,'manifest-check.json'),checked);return pass&&checked.pass;}
    return pass;
  } finally {await server?.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  main().then(pass=>{if(!pass)process.exitCode=1;}).catch(error=>{console.error(error.stack);process.exitCode=1;});
}
