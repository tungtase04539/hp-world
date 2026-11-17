await import('../net/register.mjs');
const {default:test}=await import('node:test'),{default:assert}=await import('node:assert/strict');
const fs=await import('node:fs'),http=await import('node:http'),path=await import('node:path');
const {fileURLToPath}=await import('node:url'),{PW_URL}=await import('../../tools/qa/pw.mjs');
const {chromium}=await import(PW_URL),root=fileURLToPath(new URL('../../',import.meta.url));
const html='<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px/1.5 sans-serif}</style><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script></html>';

test('NQFIX1 real drum DOM: short landscape pads and menu keyboard', {timeout:120000},async t=>{
  const mime={'.js':'text/javascript','.json':'application/json','.mjs':'text/javascript'};
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/'){res.setHeader('content-type','text/html');res.end(html);return;}
    const file=path.resolve(root,'.'+decodeURIComponent(pathname));
    if(!file.startsWith(root)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}
    res.setHeader('content-type',mime[path.extname(file)]??'application/octet-stream');fs.createReadStream(file).pipe(res);
  });
  let browser;
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    // DOM geometry and native button defaults only; no WebGL or GPU claim.
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu'],timeout:30000});
    async function pageFor(viewport,touch=false){
      const page=await browser.newPage({viewport,hasTouch:touch,serviceWorkers:'block'});
      await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.evaluate(async touch=>{
        const T=await import('three'),{createNqDrum}=await import('/js/nq/world/drum.js');
        if(touch)document.body.classList.add('touch');
        let clock=0,owner=false;const game={tier:3,scene:new T.Group(),player:{propId:()=>0,palmWorld:(_s,v)=>v.set(0,1,0)},pState:{pos:{x:0,y:0,z:0},yaw:0}};
        // Reproduce input.js's leased Enter cancellation in its bubble phase.
        document.addEventListener('keydown',e=>{if(owner&&e.code==='Enter')e.preventDefault();});
        const drum=createNqDrum({game,THREE:T,doc:document,win:window,now:()=>clock,claim:()=>{owner=true;return()=>owner=false;}});
        Object.assign(game.pState.pos,{...drum.pose.standPoint,y:2+drum.pose.floorY});game.pState.yaw=drum.pose.yaw;
        window.fixture={drum,game,setClock:t=>clock=t};drum.tick();drum.open();
      },touch);
      return page;
    }
    await t.test('pads, feedback, lane and close stay inside the unscrolled panel at 844x390 and 932x430',async()=>{
      for(const viewport of [{width:844,height:390},{width:932,height:430}]){
        const page=await pageFor(viewport,true);
        try{
          for(const id of ['vao_lop','ra_choi','ba_hoi']){
            await page.evaluate(id=>{const d=fixture.drum;if(d.snapshot().state!=='menu'){d.stop(null);d.open();}d.choose(id);},id);
            const metrics=await page.evaluate(()=>{
              const root=document.querySelector('.nqDrum'),box=root.getBoundingClientRect(),rect=el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,left:r.left,right:r.right};};
              return {height:innerHeight,width:innerWidth,root:rect(root),scroll:root.scrollTop,overflow:root.scrollHeight-root.clientHeight,
                controls:[...document.querySelectorAll('.nqDrumTouch button,.nqDrumFoot button,.nqDrumLane,.nqDrumFeedback')].map(rect)};
            });
            assert.equal(metrics.scroll,0);assert.ok(metrics.overflow<=1,JSON.stringify({viewport,id,metrics}));
            for(const r of metrics.controls){assert.ok(r.top>=metrics.root.top&&r.bottom<=metrics.root.bottom&&r.bottom<=metrics.height,JSON.stringify(r));assert.ok(r.left>=0&&r.right<=metrics.width);}
            assert.ok(metrics.controls.slice(2,4).every(r=>r.height>=48),'tap targets retain 48px height');
          }
        }finally{await page.close();}
      }
    });
    for(const code of ['Enter','Space'])await t.test(code+' chooses the focused menu pattern, then remains a drum key only during play',async()=>{
      const page=await pageFor({width:1280,height:720});
      try{
        await page.locator('.nqDrumMenu button').nth(1).focus();await page.keyboard.press(code);
        assert.deepEqual(await page.evaluate(()=>{const s=fixture.drum.snapshot();return {state:s.state,pattern:s.pattern,lastHit:s.lastHit};}),{state:'countdown',pattern:'ra_choi',lastHit:null});
        await page.evaluate(()=>{fixture.setClock(3000);fixture.drum.tick();});await page.keyboard.press('Space');
        assert.equal(await page.evaluate(()=>fixture.drum.snapshot().lastHit?.surface),'mat');
        await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>fixture.drum.snapshot().state),'idle');
      }finally{await page.close();}
    });
  }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
