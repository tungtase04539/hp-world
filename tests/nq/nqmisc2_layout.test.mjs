await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fileURLToPath}=await import('node:url');
const fs=await import('node:fs');
const path=await import('node:path');
const os=await import('node:os');
const {staticServer}=await import('../../tools/qa/gfx/perf_gate_lib.mjs');
const {PW_URL}=await import('../../tools/qa/pw.mjs');
const {chromium}=await import(PW_URL);
let browser,server,tmp;
test.before(async()=>{
 const parent=process.env.HPW_TEST_TMP_ROOT||(process.platform==='darwin'?path.join(os.homedir(),'hp-world-work/tmp'):os.tmpdir());fs.mkdirSync(parent,{recursive:true});tmp=fs.mkdtempSync(path.join(parent,'nqmisc2-layout-'));
 server=await staticServer(fileURLToPath(new URL('../../',import.meta.url)));
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:30000,args:['--disable-gpu'],env:{...process.env,TMPDIR:tmp}});
});
test.after(async()=>{await browser?.close();await server?.close();if(tmp)fs.rmSync(tmp,{recursive:true,force:true});});
async function fixture(){
 const ctx=await browser.newContext({viewport:{width:932,height:430},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:`<html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>${['style','ui3/fonts','game-ui','touch','interior','lean-hud','nq'].map(n=>'<link rel="stylesheet" href="/css/'+n+'.css">').join('')}</head><body class="touch"><div id="toast" class="hidden"></div><div id="touchControls"><div id="joystick" class="idle"></div><div id="touchButtons"><button class="u3-touch-action" id="ctxBtn"></button><button class="u3-touch-action" id="btnJumpT"></button></div></div></body></html>`}));
 await page.goto(`http://127.0.0.1:${server.port}/fixture`);return {ctx,page,errors};
}

test('NQMISC2 #5 landscape caption clears the real joystick and action buttons in both locales',{timeout:60000},async()=>{
 const {ctx,page,errors}=await fixture();
 try{await page.evaluate(async()=>{const {createNqView}=await import('/js/nq/glue/view.js'),t=await import('/js/nq/glue/content.js');window.__view=createNqView({doc:document,win:window,content:t.integration,interior:t.interior,captions:t.captions,lang:()=>document.documentElement.lang});});
  for(const lang of ['vi','en']){
   const boxes=await page.evaluate(async lang=>{const {setLang}=await import('/js/i18n.js');setLang(lang);__view.update({phase:'flag',tPhase:.2},true);return ['[data-nq-caption]','#joystick','#ctxBtn','#btnJumpT'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return {s,x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};});},lang);
   const [caption,...controls]=boxes;assert.ok(caption.w>300);for(const b of controls)assert.ok(caption.right+8<=b.x||caption.x>=b.right+8||caption.bottom+8<=b.y||caption.y>=b.bottom+8,JSON.stringify({caption,b}));
  }
  assert.deepEqual(errors,[]);await page.evaluate(()=>__view.dispose());
 }finally{await ctx.close();}
});

test('NQMISC2 #8 investigation: 50 real DOM open/Escape cycles with changing focus close once',{timeout:60000},async()=>{
 const {ctx,page,errors}=await fixture();
 try{await page.evaluate(async()=>{const {createTeacherTalk}=await import('/js/nq/teachers/talk.js'),{createFlowers}=await import('/js/nq/teachers/flowers.js'),t=await import('/js/nq/glue/content.js');window.__talk=createTeacherTalk({document,L:p=>p.vi,content:t.teachers,flowers:createFlowers({storage:null,teacherIds:t.teachers.teachers.map(r=>r.id)})});window.__closed=0;document.body.tabIndex=-1;});
  for(let i=0;i<50;i++){
   await page.evaluate(i=>{__talk.show({teacherId:'nq_t0'+(i%4+1),role:['student','alumni','guest'][i%3]});if(i%3===0)document.body.focus();else if(i%3===1)__talk.root.querySelector('button:last-child').focus();},i);
   await page.keyboard.press('Escape');assert.equal(await page.locator('[data-nq-teacher-id]').count(),0,'cycle '+i);
  }
  assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>{__talk.dispose();return __talk.listenerCount;}),0);
 }finally{await ctx.close();}
});
