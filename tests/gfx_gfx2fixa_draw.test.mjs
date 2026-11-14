await import('./net/register.mjs');
import {pathHas} from './helpers/env_gate.mjs';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const path=await import('node:path');
const http=await import('node:http');
const {fileURLToPath}=await import('node:url');
const {PW_URL}=await import('../tools/qa/pw.mjs');
const {acquireGpu,gpuChromeArgs}=await import('../tools/qa/gpulock.mjs');
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));

test('GFX2FIXa packed shadows keep real T3/T2 canopy colour draws valid', {timeout:1800000},async()=>{
  const {chromium}=await import(PW_URL);
  const release=await acquireGpu('gfx2fixa real composed tree draws',1200000);
  const mime={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary'};
  const server=http.createServer((req,res)=>{
    const name=new URL(req.url,'http://local').pathname;
    if(name==='/probe')return res.writeHead(200,{'Content-Type':'text/html'}).end('<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>');
    const file=path.resolve(root,'.'+name);
    if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
    try{const bytes=fs.readFileSync(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes);}catch{res.writeHead(404).end();}
  });
  let browser;
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const chrome=process.env.CHROME_PATH||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium');
    assert.ok(pathHas(chrome),'GFX2FIXa requires an existing Chrome executable; set CHROME_PATH');
    browser=await chromium.launch({executablePath:chrome,headless:true,args:[...gpuChromeArgs(),'--remote-debugging-port=0']});
    let packedT3;
    for(const [profile,packed] of [['T3',true],['T2',true],['T3',false],['T1',true]]){
      const context=await browser.newContext({viewport:{width:192,height:128},serviceWorkers:'block',reducedMotion:'reduce'});
      const page=await context.newPage();
      try{
        await page.goto(`http://127.0.0.1:${server.address().port}/probe?qa=1&qaTier=${profile==='T1'?1:profile==='T2'?2:3}&qaProfile=${profile}&gfx2=veg&date=2026-06-10`);
        const result=await page.evaluate(async options=>(await import('/tests/fixtures/gfx2fixa/draw_probe.mjs')).drawProbe(options),{profile,packed});
        if(process.env.GFX2FIXA_EVIDENCE)fs.writeFileSync(path.join(process.env.GFX2FIXA_EVIDENCE,`regression-${profile}-${packed?'packed':'native'}.json`),JSON.stringify(result,null,2)+'\n');
        assert.doesNotMatch(result.gpu,/swiftshader|llvmpipe|software/i,'native GPU required');
        assert.equal(result.records.length,3,'real tree builder retains all three source records');
        assert.ok(result.colourDraws.some(d=>!d.depth&&d.count>0),'real nonempty colour draw submitted');
        assert.deepEqual(result.colourDraws.flatMap(d=>d.errors),[],`${profile}: composed vegetation colour draw must not raise GL_INVALID_OPERATION`);
        if(packed&&profile!=='T1')assert.ok(result.colourDraws.some(d=>d.depth&&d.count>0),'real packed tree depth draws submitted');
        assert.ok(result.programs.every(p=>p.link),'real linked tree/depth programs');
        assert.ok(result.colourPixels>100,`${profile}: unmodified colour geometry must rasterize`);
        assert.ok(result.canopyPixels>100,`${profile}: real leaf cards must rasterize in the canopy ID pass`);
        assert.equal(result.restoredCanopyPixels,result.canopyPixels,`${profile}: context restoration retains the same real canopy coverage`);
        assert.ok(result.restoredColourPixels>100,`${profile}: unmodified colour draws rasterize after context restoration`);
        assert.deepEqual(result.restoreColourDraws.flatMap(d=>d.errors),[],`${profile}: restored colour draws remain valid`);
        assert.deepEqual(result.restoreDraws.flatMap(d=>d.errors),[],`${profile}: restored vegetation draws remain valid`);
        assert.ok(result.transitions.every(t=>t.canopyPixels>0),`${profile}: canopy fragments survive the near-to-impostor transition`);
        assert.deepEqual(result.transitions.flatMap(t=>t.errors),[],`${profile}: LOD transition draws remain valid`);
        assert.ok(result.transitions.at(-1).far>0,'actual impostor instances submitted beyond the near radius');
        assert.ok(result.colourDraws.every(d=>d.samplers.reduce((n,u)=>n+u.size,0)<=result.caps.fragment),'ACTIVE samplers fit the hardware cap');
        if(packed&&profile!=='T1')assert.ok(result.colourDraws.filter(d=>!d.depth).every(d=>d.samplers.every(u=>u.type!==35682)),'packed RGBA shadows must not retain an active native shadow-comparison sampler');
        if(!packed)assert.ok(result.colourDraws.some(d=>d.samplers.some(u=>u.type===35682)),'veg-only retains the real native shadow path');
        if(profile==='T3'&&packed)packedT3=result;
        if(profile==='T3'&&!packed){
          assert.deepEqual(result.records,packedT3.records,'packed composition preserves source positions and species');
          assert.deepEqual(result.transitions.map(t=>t.canopyPixels),packedT3.transitions.map(t=>t.canopyPixels),'packed and native controls retain identical canopy coverage through LOD transitions');
        }
      }finally{await context.close();}
    }
  }finally{await browser?.close();await new Promise(r=>server.close(r));release();}
});
