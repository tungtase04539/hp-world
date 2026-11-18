await import('../net/register.mjs');
// INT-NIGHT 18/11: the new-player coach hint must not cover the class-photo panel or preview on a phone.
// Browser part (needs Playwright Chromium); the CSS contract alone is checked in intnight_coach_css.test.mjs.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const os=await import('node:os');
const {fileURLToPath}=await import('node:url');
const {staticServer}=await import('../../tools/qa/gfx/perf_gate_lib.mjs');
const {PW_URL}=await import('../../tools/qa/pw.mjs');
const {chromium}=await import(PW_URL);
const root=fileURLToPath(new URL('../../',import.meta.url));
let browser,server,tmp;
test.before(async()=>{
  const tempRoot=process.env.HPW_TEST_TMP_ROOT||(process.platform==='darwin'?path.join(os.homedir(),'hp-world-work/tmp'):os.tmpdir());
  fs.mkdirSync(tempRoot,{recursive:true});tmp=fs.mkdtempSync(path.join(tempRoot,'intnight-coach-'));
  server=await staticServer(root);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu'],timeout:30000,env:{...process.env,TMPDIR:tmp}});
});
test.after(async()=>{await browser?.close();await server?.close();if(tmp)fs.rmSync(tmp,{recursive:true,force:true});});

for(const viewport of [{width:932,height:430},{width:430,height:932}])
test(`INT-NIGHT coach yields to the class-photo panel and preview at ${viewport.width}x${viewport.height}`,{timeout:60000},async()=>{
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/fixture',route=>route.fulfill({contentType:'text/html',body:`<html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>${['style','ui3/fonts','game-ui','touch','interior','coach','lean-hud','nq'].map(n=>'<link rel="stylesheet" href="/css/'+n+'.css">').join('')}</head><body class="touch"><div id="toast" class="hidden"></div></body></html>`}));
  try{
    await page.goto(`http://127.0.0.1:${server.port}/fixture`);
    await page.evaluate(async()=>{
      const {createCoach}=await import('/js/coach/index.js');
      window.__coach=createCoach({document,window,world:{project:()=>({x:0,y:0,z:0})},isTouch:()=>true});
      __coach.point({x:0,y:0,z:0},{world:true,text:'Đi vài bước quanh quảng trường cho quen chân.'});
      await new Promise(resolve=>setTimeout(resolve,150));
      if(document.getElementById('coach-overlay').hidden)throw Error('coach did not activate');
    });
    const display=()=>page.locator('#coach-overlay').evaluate(n=>getComputedStyle(n).display);
    assert.notEqual(await display(),'none','coach visible before any class-photo surface');
    // The real panel stays in the DOM with [hidden]; a hidden panel must not suppress the coach.
    await page.evaluate(()=>{const p=document.createElement('section');p.className='nq-classphoto-panel';p.dataset.nqClassphoto='panel';p.hidden=true;document.body.append(p);window.__panel=p;});
    assert.notEqual(await display(),'none','hidden panel leaves the coach alone');
    await page.evaluate(()=>{__panel.hidden=false;});assert.equal(await display(),'none','open panel hides the coach');
    await page.evaluate(()=>{__panel.hidden=true;});assert.notEqual(await display(),'none','closing the panel restores the coach');
    await page.evaluate(()=>{const d=document.createElement('section');d.className='nq-classphoto-preview';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.textContent='preview';document.body.append(d);window.__preview=d;});
    assert.equal(await display(),'none','open preview hides the coach');
    await page.evaluate(()=>__preview.remove());assert.notEqual(await display(),'none','closing the preview restores the coach');
    await page.evaluate(()=>__coach.destroy());assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
