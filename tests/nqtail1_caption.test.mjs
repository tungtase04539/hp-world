import { gitHas } from './helpers/env_gate.mjs';
// SHIP 19/11 (tests/e10_hermetic_census): tệp này đọc đối tượng Git ghim; thiếu đối tượng thì báo ENV rõ ràng thay vì lỗi khó hiểu.
for (const spec of [process.env.NQTAIL1_BASE, process.env.NQLOW1_BASE].filter(Boolean)) if (!gitHas(spec + '^{commit}')) throw new Error('ENV: thiếu đối tượng Git ' + spec);
await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {execFileSync}=await import('node:child_process');
const fs=await import('node:fs');
const path=await import('node:path');
const {fileURLToPath}=await import('node:url');
const {staticServer}=await import('../tools/qa/gfx/perf_gate_lib.mjs');
const {PW_URL}=await import('../tools/qa/pw.mjs');
const {chromium}=await import(PW_URL);
let browser,server,tmp;
test.before(async()=>{
 const os=await import('node:os'),parent=process.env.HPW_TEST_TMP_ROOT||(process.platform==='darwin'?path.join(os.homedir(),'hp-world-work/tmp'):os.tmpdir());
 tmp=fs.mkdtempSync(path.join(parent,'nqtail1-caption-'));server=await staticServer(fileURLToPath(new URL('../',import.meta.url)));
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:30000,args:['--disable-gpu'],env:{...process.env,TMPDIR:tmp}});
});
test.after(async()=>{await browser?.close();await server?.close();if(tmp)fs.rmSync(tmp,{recursive:true,force:true});});
const separated=(a,b)=>a.right+8<=b.x||a.x>=b.right+8||a.bottom+8<=b.y||a.y>=b.bottom+8;
for(const [width,height,touch] of [[932,430,true],[430,932,true],[1280,720,false],[932,430,false]])test(`NQTAIL1 captions clear projected avatar and touch controls at ${width}x${height}, touch=${touch}`,{timeout:60000},async()=>{
 const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  if(process.env.NQTAIL1_BASE)await page.route('**/css/nq.css',r=>r.fulfill({contentType:'text/css',body:execFileSync('git',['show',process.env.NQTAIL1_BASE+':css/nq.css'],{encoding:'utf8',timeout:10000})}));
  await page.route('**/fixture',r=>r.fulfill({contentType:'text/html',body:`<html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>${['style','ui3/fonts','game-ui','touch','interior','lean-hud','nq'].map(n=>'<link rel="stylesheet" href="/css/'+n+'.css">').join('')}</head><body class="${touch?'touch':''}"><div id="toast" class="hidden"></div><div id="touchControls"><div id="joystick" class="idle"></div><div id="touchButtons"><button class="u3-touch-action" id="ctxBtn"></button><button class="u3-touch-action" id="btnJumpT"></button></div></div></body></html>`}));
  await page.goto(`http://127.0.0.1:${server.port}/fixture`);
  const rows=await page.evaluate(async({touch})=>{
   const {createNqView}=await import('/js/nq/glue/view.js'),tables=await import('/js/nq/glue/content.js'),T=await import('three'),{createYardActs}=await import('/js/nq/yard/acts.js'),{SITE}=await import('/js/nq/site.js');
   const view=createNqView({doc:document,win:window,content:tables.integration,interior:tables.interior,captions:tables.captions,lang:()=>document.documentElement.lang});
   let state={phase:'flag',tPhase:0};const acts=createYardActs({doc:document,win:window,THREE:T,game:{pState:{pos:{...SITE.yard.centre,y:2}},input:{isTouch:touch}},site:SITE,getState:()=>state,lang:()=>document.documentElement.lang});
   view.update(state,true);view.showControls(true);acts.update();await document.fonts.ready;
   const camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.3,3200),out=[];
   const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};};
   for(const language of ['vi','en'])for(const [phase,captions]of Object.entries(tables.captions.ceremony))for(let i=0;i<captions.length;i++){
    document.documentElement.lang=language;state={phase,tPhase:i/captions.length};view.update(state,true);view.showControls(true);acts.update();const caption=rect(document.querySelector('[data-nq-caption]'));
    for(const distance of [7,13]){
     camera.position.set(0,Math.sin(.3)*distance+2.2,Math.cos(.3)*distance);camera.lookAt(0,2.2,0);camera.updateMatrixWorld();
     const project=y=>{const p=new T.Vector3(0,y,0).project(camera);return {x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2};},head=project(1.85),feet=project(0);
     const yardAction=document.querySelector('[data-nq-yardact]');
     out.push({language,phase,i,distance,caption,avatar:{x:head.x-25,right:head.x+25,y:Math.min(head.y,feet.y),bottom:Math.max(head.y,feet.y)},yardAction:yardAction?rect(yardAction):null,controls:touch?[...['joystick','ctxBtn','btnJumpT'].map(id=>document.getElementById(id)),...document.querySelectorAll('[data-nq-controls] button:not([hidden])')].map(rect):[]});
    }
   }acts.dispose();view.dispose();return out;
  },{touch});
  for(const row of rows){
   if(touch){assert.ok(separated(row.caption,row.avatar),JSON.stringify(row));for(const c of row.controls)assert.ok(separated(row.caption,c),JSON.stringify(row));}
   else assert.equal(row.caption.bottom,height-100,'PC bottom dock remains unchanged');
   assert.ok(row.caption.x>=0&&row.caption.right<=width&&row.caption.y>=0&&row.caption.bottom<=height);
   if(touch&&row.yardAction){const a=row.caption,b=row.yardAction;assert.ok(a.right<=b.x||a.x>=b.right||a.bottom<=b.y||a.y>=b.bottom,JSON.stringify(row));}
  }assert.deepEqual(errors,[]);
 }finally{await context.close();}
});
