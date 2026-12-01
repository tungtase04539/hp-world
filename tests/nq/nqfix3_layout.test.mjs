await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const os=await import('node:os');
const {fileURLToPath}=await import('node:url');
const {staticServer}=await import('../../tools/qa/gfx/perf_gate_lib.mjs');
const {PW_URL}=await import('../../tools/qa/pw.mjs');
const {chromium}=await import(PW_URL);
const root=fileURLToPath(new URL('../../',import.meta.url)),gpu=process.env.NQFIX3_GPU==='1',out=process.env.NQFIX3_SHOTS;
let browser,server,tmp,oldTmp;
test.before(async()=>{
  const tempRoot=process.env.HPW_TEST_TMP_ROOT||(process.platform==='darwin'?path.join(os.homedir(),'hp-world-work/tmp'):os.tmpdir());
  fs.mkdirSync(tempRoot,{recursive:true});
  assert.ok(tempRoot,'set a job-owned test temp directory');tmp=fs.mkdtempSync(path.join(tempRoot,'nqfix3-layout-'));oldTmp=process.env.TMPDIR;process.env.TMPDIR=tmp;
  server=await staticServer(root);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:gpu?['--use-angle=metal']:['--disable-gpu'],timeout:30000});
});
test.after(async()=>{await browser?.close();await server?.close();if(oldTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=oldTmp;if(tmp)fs.rmSync(tmp,{recursive:true,force:true});});
async function pageFor(viewport){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:`<html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>${['style','ui3/fonts','game-ui','touch','interior','coach','lean-hud','nq'].map(n=>'<link rel="stylesheet" href="/css/'+n+'.css">').join('')}</head><body class="touch"><div id="toast" class="hidden"></div></body></html>`}));
  await page.goto(`http://127.0.0.1:${server.port}/fixture`);
  if(gpu){const renderer=await page.evaluate(()=>{const c=document.createElement('canvas'),gl=c.getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info');const name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';gl?.getExtension('WEBGL_lose_context')?.loseContext();return name;});assert.match(renderer,/Apple|Metal/);assert.doesNotMatch(renderer,/SwiftShader|llvmpipe/i);console.log('NQFIX3_GPU '+renderer);}
  return {context,page,errors};
}
async function hit(page,selector){
  const rows=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {hit:n===top||n.contains(top),x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,vw:innerWidth,vh:innerHeight};}));
  assert.ok(rows.length);for(const r of rows)assert.ok(r.hit&&r.x>=0&&r.y>=0&&r.right<=r.vw&&r.bottom<=r.vh,JSON.stringify(r));return rows;
}
async function shot(page,name,data){if(!out)return;fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,name+'.png')});fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2));}

test('NQFIX3 M2 fifth exhibit then timeline: every card and footer hit at 932x430',{timeout:90000},async()=>{
  const {context,page,errors}=await pageFor({width:932,height:430});
  try{
    await page.evaluate(async()=>{
      const THREE=await import('three'),{createInstallation}=await import('/js/nq/glue/install.js'),{SITE}=await import('/js/nq/site.js');
      const {toast}=await import('/js/ui.js'),{createNqTimeline}=await import('/js/nq/timeline/ui.js'),tables=await import('/js/nq/glue/content.js');
      const {createNqView}=await import('/js/nq/glue/view.js');
      window.__at=Date.parse('2026-11-20T11:20:20+07:00');const data=new Map([['hp3d.nq.role.v1',JSON.stringify({role:'guest',at:__at})]]),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
      storage.setItem('hp3d.nq.visit.v1',JSON.stringify({v:1,started:true,done:{gate:true},exhibits:[],seat:false,board:false,badgeAt:null}));
      const hooks={on:()=>()=>{},addInteraction:()=>()=>{}},game={tier:1,scene:new THREE.Scene(),hooks,pState:{pos:{...SITE.yard.centre,y:2}},world:{colliders:[]},net:{},interior:{active:false,adopt(){},transition:async fn=>fn()},ui:{toast},releaseKeys(){}};
      window.__api=await createInstallation(game,{win:window,doc:document,storage,now:()=>__at,AudioContext:null,search:'?nq2011=1&nq2011sync=0'});await __api.ready;
      window.__reader=createNqView({doc:document,win:window,content:tables.integration,interior:tables.interior,captions:tables.captions,lang:()=> 'vi'});
      __reader.reader([]);
      for(const id of ['a','b','c','d','e'])window.dispatchEvent(new CustomEvent('hp3d:nq',{detail:{type:'exhibit_view',id,cell:'nq_truyen_thong'}}));
      window.__timeline=createNqTimeline({doc:document,win:window,history:tables.history,plaques:tables.plaques,now:()=>__at});
      __reader.close();document.body.classList.add('interiorInside');__timeline.open();__api.tick(__at);
    });
    assert.equal(await page.evaluate(()=>__api.progress().steps.find(s=>s.id==='exhibits').done),true);
    const pending=await page.locator('#toast').evaluate(n=>n.classList.contains('hidden'));
    const rows=[];for(let i=0;i<4;i++){await page.locator('[data-timeline-card]').nth(i).scrollIntoViewIfNeeded();rows.push(...await hit(page,'[data-timeline-slot="'+i+'"] [data-timeline-card]'));}
    rows.push(...await hit(page,'[data-timeline-action]'));
    assert.equal(pending,true,'passport toast is pending while timeline is open');
    await shot(page,'timeline_pending_step_932x430',{rows,errors,pending});
    // A previously displayed host toast is also harmless if the player opens a modal later.
    await page.evaluate(async()=>{const {toast}=await import('/js/ui.js');toast('NQFIX3 already visible notice',5200);});
    assert.equal(await page.locator('#toast').evaluate(n=>getComputedStyle(n).visibility),'hidden');
    for(let i=0;i<4;i++){await page.locator('[data-timeline-card]').nth(i).scrollIntoViewIfNeeded();await hit(page,'[data-timeline-slot="'+i+'"] [data-timeline-card]');}
    await hit(page,'[data-timeline-action]');
    await page.evaluate(()=>{document.querySelector('[data-timeline-action="close"]').click();__api.tick(__at);});
    assert.equal(await page.locator('#toast').evaluate(n=>getComputedStyle(n).visibility),'visible','outside NQ modal toast styling is unchanged');
    assert.deepEqual(errors,[]);
    await page.evaluate(async()=>{__timeline.dispose();__reader.dispose();await __api.dispose();});
  }finally{await context.close();}
});

test('NQFIX3 L3 open keepsake hides active coach at 430x932 and restores it on close',{timeout:60000},async()=>{
  const {context,page,errors}=await pageFor({width:430,height:932});
  try{
    await page.evaluate(async()=>{
      const {createKeepsake}=await import('/js/nq/visit/keepsake.js');
      const {createCoach}=await import('/js/coach/index.js');
      window.__coach=createCoach({document,window,world:{project:()=>({x:0,y:0,z:0})},isTouch:()=>true});
      __coach.point({x:0,y:0,z:0},{world:true,text:'Chạy một đoạn ngắn tới chỗ thoáng.'});
      await new Promise(resolve=>setTimeout(resolve,150));
      if(document.getElementById('coach-overlay').hidden)throw Error('coach did not activate');
      window.__card=createKeepsake({doc:document,win:window,lang:()=> 'vi',getYear:()=>2026,allowed:()=>true});await __card.open();
    });
    await page.locator('[data-nq-keepsake] img').waitFor();
    assert.equal(await page.locator('#coach-overlay').evaluate(n=>getComputedStyle(n).display),'none','active coach yields to keepsake');
    const rows=await hit(page,'[data-nq-keepsake] img, [data-nq-keepsake] a, [data-nq-keepsake] button');
    await shot(page,'keepsake_active_coach_430x932',{rows,errors});
    await page.evaluate(()=>__card.close());await page.waitForFunction(()=>getComputedStyle(document.getElementById('coach-overlay')).display!=='none');assert.notEqual(await page.locator('#coach-overlay').evaluate(n=>getComputedStyle(n).display),'none');
    await page.evaluate(()=>{__card.dispose();__coach.destroy();});assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
