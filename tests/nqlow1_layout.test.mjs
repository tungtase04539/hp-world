import { gitHas } from './helpers/env_gate.mjs';
// SHIP 19/11 (tests/e10_hermetic_census): tệp này đọc đối tượng Git ghim; thiếu đối tượng thì báo ENV rõ ràng thay vì lỗi khó hiểu.
for (const spec of [process.env.NQTAIL1_BASE, process.env.NQLOW1_BASE].filter(Boolean)) if (!gitHas(spec + '^{commit}')) throw new Error('ENV: thiếu đối tượng Git ' + spec);
await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {execFileSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {staticServer}=await import('../tools/qa/gfx/perf_gate_lib.mjs');
const {PW_URL}=await import('../tools/qa/pw.mjs');
const {chromium}=await import(PW_URL);
const root=fileURLToPath(new URL('../',import.meta.url)),base=process.env.NQLOW1_BASE;
let browser,server;
test.before(async()=>{server=await staticServer(root);browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu'],timeout:30000});});
test.after(async()=>{await browser?.close();await server?.close();});
async function fixture(width,height,touch=true){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  if(base)for(const file of ['css/nq.css','js/nq/board/ui.js','js/nq/world/drum_ui.js']){
    const body=execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8',timeout:10000});
    await page.route('**/'+file,route=>route.fulfill({contentType:file.endsWith('.css')?'text/css':'text/javascript',body}));
  }
  await page.route('**/__nqlow1',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>${['ui3/tokens','ui3/components','style','ui3/fonts','nq'].map(n=>'<link rel="stylesheet" href="/css/'+n+'.css">').join('')}</head><body class="${touch?'touch':''}"></body></html>`}));
  await page.goto('http://127.0.0.1:'+server.port+'/__nqlow1');
  await page.evaluate(async()=>{
    const {createBoardUI}=await import('/js/nq/board/ui.js'),t=await import('/js/nq/glue/content.js');
    window.board=createBoardUI({doc:document,templates:t.board_templates,store:{list:()=>[],syncStatus:()=> 'online',add:()=>({ok:true})},canFreeSay:()=>true});
    window.tables=t;
  });
  return {context,page,errors};
}
test('L2 no control intersects submit through phone scrolling; keyboard viewport keeps submit reachable',{timeout:90000},async()=>{
  for(const [width,height]of [[932,430],[844,390],[667,375],[430,932]]){
    const {context,page,errors}=await fixture(width,height);
    try{
      await page.evaluate(()=>{window.vv=new EventTarget();Object.assign(vv,{height:innerHeight,offsetTop:0});Object.defineProperty(window,'visualViewport',{configurable:true,value:vv});board.open();});
      for(const keyboard of [false,true]){
        if(keyboard){
          await page.evaluate(()=>{const kind=document.querySelector('[name=kind]');kind.value='free';kind.dispatchEvent(new Event('change'));document.querySelector('textarea').focus();vv.height=Math.floor(innerHeight*.55);vv.offsetTop=12;vv.dispatchEvent(new Event('resize'));});
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        }
        const result=await page.evaluate(()=>{
          const panel=document.querySelector('.nqBoardPanel'),body=document.querySelector('.nqBoardBody'),submit=document.querySelector('.nqBoardSubmit'),max=Math.max(panel.scrollHeight,body.scrollHeight),bad=[];
          for(let top=0;top<=max;top++){panel.scrollTop=top;body.scrollTop=top;const b=submit.getBoundingClientRect();
            for(const el of document.querySelectorAll('.nqBoardControl')){if(!el.getClientRects().length)continue;const a=el.getBoundingClientRect(),area=Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));if(area)bad.push({top,name:el.name,area});}
          }
          submit.scrollIntoView({block:'center'});const b=submit.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
          return {bad:bad.slice(0,4),reachable:b.top>=vv.offsetTop&&b.bottom<=vv.offsetTop+vv.height&&(hit===submit||submit.contains(hit))};
        });
        assert.deepEqual(result.bad,[],JSON.stringify({width,height,keyboard}));assert.equal(result.reachable,true,JSON.stringify({width,height,keyboard}));
      }
      await page.evaluate(()=>{board.close();vv.dispatchEvent(new Event('resize'));vv.dispatchEvent(new Event('scroll'));});assert.deepEqual(errors,[]);
    }finally{await context.close();}
  }
});
test('L2 normal desktop retains the existing board layout',{timeout:30000},async()=>{
  const {context,page,errors}=await fixture(1366,768,false);try{
    await page.evaluate(()=>board.open());assert.equal(await page.locator('.nqBoardSubmit').evaluate(e=>getComputedStyle(e).position),'sticky');assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
test('L3 vase effects, controls and duty yield to phone, map and modal; drum registers and releases modal',{timeout:45000},async()=>{
  const {context,page,errors}=await fixture(932,430);try{
    await page.evaluate(async()=>{
      const {createNqView}=await import('/js/nq/glue/view.js'),{createVaseOverlay}=await import('/js/nq/vase/overlay.js'),{createDrumUI}=await import('/js/nq/world/drum_ui.js'),{contentText}=await import('/js/shared/ui_text.js');
      window.view=createNqView({doc:document,win:window,content:tables.integration,interior:tables.interior,captions:tables.captions,lang:()=> 'vi'});
      window.vase=createVaseOverlay({doc:document,win:window,tier:1});vase.yard(contentText(tables.integration,'visit','vi'));view.showControls(true);view.dutyProgress(1);
      window.drum=createDrumUI({doc:document});
    });
    const visible=()=>page.evaluate(()=>[...document.querySelectorAll('[data-nq-vase],[data-nq-controls],[data-nq-duty]')].filter(e=>getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none').length);
    assert.equal(await visible(),3);
    await page.evaluate(()=>{const parent=document.createElement('div'),child=document.createElement('section');parent.hidden=true;child.setAttribute('aria-modal','true');parent.append(child);document.body.append(parent);window.hiddenParent=parent;});
    assert.equal(await visible(),3,'a hidden modal ancestor does not suppress HUD');
    await page.evaluate(()=>{hiddenParent.hidden=false;hiddenParent.className='hidden';});assert.equal(await visible(),3,'the existing hidden class also releases HUD');
    await page.evaluate(()=>{hiddenParent.className='';});assert.equal(await visible(),0);await page.evaluate(()=>hiddenParent.remove());
    for(const kind of ['phone','map2','modal','native']){
      await page.evaluate(kind=>{const el=document.createElement(kind==='native'?'dialog':'section');el.id=kind==='modal'||kind==='native'?'blocker':kind;if(kind==='modal'||kind==='native')el.setAttribute('aria-modal','true');document.body.append(el);if(kind==='native')el.showModal();window.blocker=el;},kind);
      if(kind==='native'){
        await page.evaluate(()=>blocker.close());assert.equal(await visible(),3,'a closed native aria-modal dialog is not blocking');
        await page.evaluate(()=>blocker.showModal());
      }
      assert.equal(await visible(),0,kind+' hides all fixed campus HUD');await page.evaluate(()=>blocker.remove());assert.equal(await visible(),3,kind+' restores HUD');
    }
    for(const phase of ['menu','session','result']){
      await page.evaluate(phase=>{const pattern={id:'vao_lop',notes:[{t:0,surface:'mat'},{t:1,surface:'tang'}]};if(phase==='menu')drum.menu();else if(phase==='session')drum.session(pattern);else drum.result(pattern,{label:'good',accuracy:.8,perfect:5,good:3,miss:2});view.showControls(true);},phase);
      assert.equal(await page.locator('.nqDrum').getAttribute('aria-modal'),'true');assert.equal(await visible(),0,phase);
      await page.evaluate(()=>{drum.close();view.showControls(true);});assert.equal(await visible(),3);
    }
    assert.deepEqual(errors,[]);
  }finally{await context.close();}
});
