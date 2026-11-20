// Run via gpulock. Each cell starts with an empty browser profile and a new loopback origin.
import fs from 'node:fs';
import path from 'node:path';
import dc from 'node:diagnostics_channel';
import {gzipSync} from 'node:zlib';
import {PW_URL} from '../pw.mjs';
import {staticServer, enterSolo} from '../gfx/perf_gate_lib.mjs';
import {runRoutes, nativeRide} from './routes.mjs';
import {stills} from './stills.mjs';

const [dist, out, profile, variant = 'base', run = '1'] = process.argv.slice(2);
const profiles = {
  phone4: {phone:true, rate:4, dpr:2}, phone6: {phone:true, rate:6, dpr:3},
  desktop: {tier:3,rate:1,dpr:1}, software: {software:true, rate:1, dpr:1},
};
const config = profiles[profile];
if (!config || !out || !process.env.HPW_LOWEND_TMP) throw Error('dist out profile variant run; set HPW_LOWEND_TMP to an owned temporary directory');
const photos = process.argv.includes('--photos');
const dir = path.join(out, variant, profile, run);
const components = {a1:'js/lm/place_signs.js',a2:'js/lm/centralstrip.js',
  a3:['js/road_clearance.js','js/terrain.js']};
const overlay = [].concat(components[variant] || []), overridden=new Set();
if (overlay.length && !process.env.HPW_LOWEND_CANDIDATE) throw Error('isolated runs need the candidate package');
fs.mkdirSync(dir, {recursive:true});
const scratch = fs.mkdtempSync(path.join(process.env.HPW_LOWEND_TMP, 'chrome-'));
const originalTmp = process.env.TMPDIR;
process.env.TMPDIR = scratch;
const save = (name, value) => fs.writeFileSync(path.join(dir, name), JSON.stringify(value, null, 2) + '\n');
const receipt = {build:JSON.parse(fs.readFileSync(path.join(dist, 'version.json'))).sha, profile, config, variant, run, pageErrors:[], httpErrors:[], stages:{}};
const metrics = async cdp => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name,m.value]));
const served = new Map();
function countResponse({request, response}) {
  const pathname = new URL(request.url, 'http://local').pathname;
  if (request.method !== 'GET' || response.statusCode !== 200) return;
  const file = path.resolve(dist, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(path.resolve(dist) + path.sep)) return;
  try { const old = served.get(pathname) || {bytes:0, count:0}; old.count++; old.bytes += fs.statSync(file).size; served.set(pathname, old); } catch {}
}
const channel = dc.channel('http.server.response.finish');
channel.subscribe(countResponse);
let browser,server;
try {
  server = await staticServer(dist);
  const {chromium} = await import(PW_URL);
  const adapter = config.software ? 'swiftshader' : 'metal';
  browser = await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,
    args:['--use-gl=angle','--use-angle=' + adapter,'--enable-webgl','--ignore-gpu-blocklist',
      '--enable-unsafe-swiftshader','--enable-precise-memory-info','--autoplay-policy=no-user-gesture-required',
      '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  receipt.chrome = browser.version();
  const ctx = await browser.newContext({viewport:config.phone ? {width:932,height:430} : {width:1366,height:768},
    deviceScaleFactor:config.dpr, hasTouch:!!config.phone, isMobile:!!config.phone, locale:'vi-VN', serviceWorkers:'block',
    ...(config.phone ? {userAgent:'Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36'} : {})});
  const origin = 'http://127.0.0.1:' + server.port;
  await ctx.route(/^https?:/, route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort('blockedbyclient');
    const file = url.pathname.slice(1);
    if (overlay.includes(file)) {
      overridden.add(file);
      return route.fulfill({path:path.join(process.env.HPW_LOWEND_CANDIDATE,file),contentType:'text/javascript'});
    }
    return route.continue();
  });
  receipt.overlay = overlay;
  if (overlay.length) receipt.overlayBuild = JSON.parse(fs.readFileSync(path.join(process.env.HPW_LOWEND_CANDIDATE,'version.json'))).sha;
  await ctx.addInitScript(() => {
    let seed=911;
    Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const obs=window.lowendMeasure={long:[], heap:0,events:{}};
    performance.setResourceTimingBufferSize(5000);
    for (const name of ['hp3d:boot-ready','hp3d:world-started']) window.addEventListener(name,()=>{obs.events[name]=performance.now();});
    new PerformanceObserver(entries=>{for(const e of entries.getEntries()) obs.long.push([Math.round(e.startTime),Math.round(e.duration)]);}).observe({type:'longtask',buffered:true});
    setInterval(()=>{obs.heap=Math.max(obs.heap,performance.memory.usedJSHeapSize);},250);
  });
  if(profile==='desktop')await ctx.addInitScript(()=>{
    const NativeDate=Date,epoch=Date.UTC(2026,10,20,7);
    window.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[epoch]));}static now(){return epoch;}};
  });
  const pg=await ctx.newPage(),cdp=await ctx.newCDPSession(pg);
  pg.setDefaultTimeout(240000);
  pg.on('pageerror', e=>{receipt.pageErrors.push(e.message);console.error('pageerror',e.message);});
  pg.on('response', res=>{if(res.status()>=400)receipt.httpErrors.push([new URL(res.url()).pathname,res.status()]);});
  pg.on('crash',()=>{receipt.crash=true;});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:config.rate});
  await cdp.send('Performance.enable');
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval',{interval:2000});
  const trace = async name => {
    const {profile:cpu}=await cdp.send('Profiler.stop');
    for (const n of cpu.nodes) {
      const f=n.callFrame;
      if (/^https?:/.test(f.url)) f.url = new URL(f.url).pathname;
    }
    fs.writeFileSync(path.join(dir,name+'.cpuprofile.gz'),gzipSync(JSON.stringify(cpu)));
  };
  const query=new URLSearchParams({qa:'1',server:'off',assetsrc:'pages',time:'13',timefreeze:'1',nq2011:'1',nq2011ceremony:'flag',nq2011date:'2026-11-20T21:02'});
  if(!config.software)query.set('qaTier',String(config.tier || 1));
  if(profile==='desktop'){query.set('perfstatic','1');query.set('aq','0');}
  if(variant==='smooth')query.set('smooth','1');
  receipt.url='/?'+query;
  await cdp.send('Profiler.start');
  await pg.goto(origin+'/?'+query,{waitUntil:'commit'});
  await pg.waitForFunction(()=>window.lowendMeasure?.events['hp3d:boot-ready'],null,{timeout:300000});
  receipt.stages.ready=await metrics(cdp);
  receipt.boot=await pg.evaluate(()=>({ready:lowendMeasure.events['hp3d:boot-ready'],durs:__hp.bootProfile,timing:__hp.timing,
    tier:__hp.tier,gpu:__hp.gpu,button:document.getElementById('startBtn').innerText,sharp:__hp.sharp?.on,pr:__hp.renderer.getPixelRatio(),aa:__hp.renderer.getContext().getContextAttributes().antialias}));
  console.log('ready',profile,variant,run,receipt.boot.ready,receipt.boot.tier,receipt.boot.gpu);
  if(!(config.software?/swiftshader/i:/metal/i).test(receipt.boot.gpu) || receipt.boot.tier!==(config.software?0:config.tier??1))throw Error('adapter or tier mismatch');
  await pg.evaluate(()=>{
    const obs=lowendMeasure;
    obs.frames=[];
    const off=__hp.hooks.on('rendered',()=>{
      if(!obs.events['hp3d:world-started'])return;
      const t=performance.now();
      if(obs.prev!==undefined)obs.frames.push([t,t-obs.prev]);
      obs.prev=t;
    });
    obs.stop=off;
  });
  const gesture=await pg.evaluate(()=>performance.now());
  await enterSolo(pg);
  await pg.waitForFunction(()=>window.lowendMeasure.events['hp3d:world-started']);
  await pg.evaluate(()=>new Promise(r=>{const off=__hp.hooks.on('rendered',()=>{off();lowendMeasure.events.firstInteractive=performance.now();r();});}));
  receipt.first=await pg.evaluate(g=>({gesture:g,...lowendMeasure.events,pos:__hp.pState.pos.toArray()}),gesture);
  await trace('boot');
  await cdp.send('Profiler.start');
  receipt.stages.world=await metrics(cdp);
  receipt.netAtWorld=[...served.values()].reduce((s,v)=>s+v.bytes,0);
  await pg.waitForFunction(()=>window.__hp?.nq && __hp.world.lmProc?.built?.thptnq,null,{timeout:180000});
  await pg.evaluate(()=>__hp.nq.ready);
  const picker = pg.locator('[aria-labelledby="nq-role-title"]');
  await picker.locator('[data-role="guest"]').click();
  await picker.locator('[data-action="save"]').click();
  for (const id of ['#rotateDismiss']) {
    if (await pg.locator(id).isVisible()) await pg.locator(id).click();
  }
  await pg.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog.demo-dialog[open]'))dialog.close();});
  const initial=await pg.evaluate(()=>__hp.pState.pos.toArray());
  const press=await pg.evaluate(()=>performance.now());
  await pg.keyboard.down('KeyW');
  try {
    await pg.waitForFunction(pos=>Math.hypot(__hp.pState.pos.x-pos[0],__hp.pState.pos.z-pos[2])>.06,initial,{timeout:10000});
    receipt.first.move=await pg.evaluate(()=>performance.now());
    receipt.first.inputLatency=receipt.first.move-press;
  } finally {await pg.keyboard.up('KeyW');}
  if(process.argv.includes('--native-ride'))await pg.screenshot({path:path.join(dir,'yard-walk.png'),scale:'css'});
  await pg.evaluate(pos=>{const h=__hp;h.teleport(pos[0],pos[2],h.camYaw(),.28,9);},initial);
  if(profile!=='desktop' && !process.argv.includes('--photos-only')){
    await runRoutes(pg,dir,receipt,async name=>{receipt.stages[name]=await metrics(cdp);save('run.partial.json',receipt);});
  }
  // Some faster routes finish before the final asynchronous landmark publishes.
  // Keep the frame hook running through the actual default placement on every cold boot.
  await pg.waitForFunction(()=>__hp.world.placeSigns?.audit.length===29,null,{timeout:120000});
  receipt.continuousFrames=await pg.evaluate(()=>new Promise(resolve=>{
    const off=__hp.hooks.on('rendered',()=>{off();lowendMeasure.stop();resolve(lowendMeasure.frames);});
  }));
  if(photos)receipt.cameras=await stills(pg,dir,profile==='desktop',process.argv.find(a=>a.startsWith('--views='))?.slice(8).split(','));
  await trace('play');
  receipt.playEnd=await pg.evaluate(()=>({heap:lowendMeasure.heap,long:lowendMeasure.long,mem:__hp.memdiag?.snapshot(),
    marks:performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)]),
    signs:__hp.world.placeSigns?.audit.map(s=>[s.id,...s.position,s.y])??null,
    assets:__hp.assetFetchLog(),timing:__hp.timing,bootProfile:__hp.bootProfile}));
  receipt.netFiles=Object.fromEntries(served);
  if(overlay.some(file=>!overridden.has(file)))throw Error('isolated module was not served');
  if(receipt.pageErrors.length || receipt.httpErrors.length) throw Error('page or HTTP errors');
  if(process.argv.includes('--native-ride')){
    let progress={routeM:receipt.setup.routeM,tier:receipt.boot.tier,gpu:receipt.boot.gpu,
      index:0,elapsedMs:0,arrived:false};
    try {
      const ride=await nativeRide(pg, update=>{
        Object.assign(progress,update);
        save('native-progress.json',progress);
      });
      Object.assign(progress,ride);
      save('native-ride.json',ride);
      if(!ride.arrived)throw Error('ride stopped at '+ride.index+' m: '+ride.reason);
      await pg.screenshot({path:path.join(dir,'lach-tray.png'),scale:'css'});
    } catch(error) {
      save('native-ride.json',{...progress,reason:error.message});
      throw error;
    }
  }
  if(receipt.pageErrors.length || receipt.httpErrors.length)throw Error('page or HTTP errors during ride');
  receipt.complete=true;
} catch(e) {receipt.failure=e.stack;console.error(e.message);process.exitCode=1;}
finally {
  save('run.json',receipt);
  await browser?.close(); await server?.close();
  channel.unsubscribe(countResponse);
  if(originalTmp===undefined)delete process.env.TMPDIR;else process.env.TMPDIR=originalTmp;
  fs.rmSync(scratch,{recursive:true,force:true});
}
