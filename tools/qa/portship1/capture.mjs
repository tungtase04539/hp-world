// Local review only. Run from the worktree under tools/qa/gpulock.mjs.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { PW_URL } from '../pw.mjs';
import { gpuChromeArgs } from '../gpulock.mjs';
import { makeSheets } from './sheets.mjs';

const [mode, output, tempRoot, ...tierArgs] = process.argv.slice(2);
const live=process.env.PORTSHIP_ANIMATE==='1', statsOnly=process.env.PORTSHIP_STATS_ONLY==='1';
if (!['base', 'preview','sheets'].includes(mode) || !output || !tempRoot) throw Error('capture.mjs base|preview|sheets FRAME_DIRECTORY TEMP_ROOT [3 1]');
const out = path.resolve(output), root = process.cwd();
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(tempRoot, 'portship1-'));
const git = args => execFileSync('git', args, {maxBuffer: 24 * 1024 * 1024});
const base = 'e1df8c5b1ca295f2e5616c88a01f8e51e610599d';
const baseWorld = mode === 'base' ? git(['show', base + ':js/world.js']) : null;
const pin = fs.readFileSync('js/assets.js', 'utf8').match(/ASSETS_SHA = '([0-9a-f]+)'/)[1];
const blobs = new Map(git(['ls-tree', '-r', pin, 'assets', 'assets_lite']).toString().trim().split('\n').map(line => {
  const [meta, name] = line.split('\t'); return [name, meta.split(' ').at(-1)];
}));
const mime = {html:'text/html',js:'text/javascript',mjs:'text/javascript',json:'application/json',css:'text/css',svg:'image/svg+xml',wasm:'application/wasm',webp:'image/webp',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2'};
const server = http.createServer((req,res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  const name = decodeURIComponent(u.pathname.slice(1)) || 'index.html';
  if (name==='review.html') {res.setHeader('Content-Type','text/html');return res.end('<!doctype html><meta charset=utf-8><script type=importmap>{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>');}
  if (!/^(?:(?:assets(?:_lite)?|css|js|lib|content|data)\/|index\.html$|manifest\.json$|sw\.js$)/.test(name) || name.split('/').some(p=>p.startsWith('.'))) return res.writeHead(404).end();
  res.setHeader('Content-Type', mime[name.split('.').at(-1)] || 'application/octet-stream');
  if (name === 'js/world.js' && baseWorld) return res.end(baseWorld);
  const file = path.join(root,name);
  if (fs.statSync(file,{throwIfNoEntry:false})?.isFile()) return fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  if (!blobs.has(name)) return res.writeHead(404).end();
  const obj = spawn('git',['cat-file','blob',blobs.get(name)],{stdio:['ignore','pipe','ignore']});
  obj.stdout.pipe(res); res.on('close',()=>obj.stdout.destroy());
});
const views = [
  {key:'pier', name:'Đầu bến gỗ Bến Bính', eye:[-24,3.65,-1009], target:[155,6,-1087], fov:58},
  {key:'bank', name:'Bờ kè Hoàng Diệu', eye:[150,3.9,-985], target:[91,4,-1065], fov:59},
  {key:'bridge', name:'Trên cầu Hoàng Văn Thụ', eye:[-43.95,22.35,-1091.5], target:[207,5,-1080], fov:62},
  {key:'boat', name:'Trên thuyền Bến Bính', eye:[0,1.93,-1100], target:[220,4,-1055], fov:63},
  {key:'quay', name:'Cầu bến hàng Hoàng Diệu', eye:[286,4.4,-1015], target:[195,6,-1030], fov:66},
  {key:'aerial', name:'Toàn cảnh sông Cấm', eye:[-225,183,-870], target:[130,0,-1104], fov:56}
];
async function pose(pg, v, hour) {
  return pg.evaluate(({v,hour}) => {
    const h = window.__hp; h.setTime(hour / 24);
    const yaw = Math.atan2(v.eye[0]-v.target[0],v.eye[2]-v.target[2]);
    h.teleport(v.eye[0],v.eye[2],yaw,0,.1);
    if(v.key==='boat'){
      const boat=h.vehicles.find(v=>v.type==='boat');
      const heading=Math.atan2(v.target[0]-v.eye[0],v.target[2]-v.eye[2]);
      boat.pos.set(v.eye[0]-.50*Math.sin(heading),0,v.eye[2]-.50*Math.cos(heading));
      boat.heading=heading;boat.vel=0;boat.mesh.position.copy(boat.pos);boat.mesh.rotation.y=heading;h.mount(boat);
    }
    const c = new h.THREE.PerspectiveCamera(v.fov,h.camera.aspect,.15,6000);
    c.position.fromArray(v.eye); c.lookAt(...v.target); c.updateMatrixWorld(true);
    h._aerialCam = c;
    h.camera.position.copy(c.position); h.camera.quaternion.copy(c.quaternion); h.camera.updateMatrixWorld(true);
  },{v,hour});
}
// Count actual city renders, including all postprocessing passes. RAF alone also fires on skipped frames.
async function measure(pg, count=300) {
  return pg.evaluate(async count => {
    const h = window.__hp, r = h.renderer, old = h.scene.onAfterRender, reset = r.info.autoReset;
    let frames = 0, last = 0;
    const rows = [];
    let owned = 0; const hooks = [];
    h.scene.traverse(m => { if (!m.isMesh || !m.name.startsWith('port_sector_')) return; const cb=m.onBeforeRender; hooks.push([m,cb]); m.onBeforeRender=function(...args) { owned++; cb.apply(this,args); }; });
    h.scene.onAfterRender = function(...args) { old.apply(this,args); if (args[2]===h._aerialCam) frames++; };
    try {
      r.info.autoReset=false; r.info.reset();
      const since=performance.now();
      while (rows.length<count && performance.now()-since<50000) {
        const time=await new Promise(requestAnimationFrame);
        if (!frames) continue;
        if (last) rows.push({dt:time-last, calls:r.info.render.calls, tris:r.info.render.triangles, owned});
        last=time; frames=0; owned=0; r.info.reset();
      }
      if(rows.length<count)throw Error('Too few rendered frames: '+rows.length);
      const median=p=>rows.map(s=>s[p]).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
      const fps=1000*rows.length/rows.reduce((s,p)=>s+p.dt,0);
      const windows=[];
      for(let j=0;j+60<=rows.length;j+=60)windows.push(60000/rows.slice(j,j+60).reduce((a,r)=>a+r.dt,0));
      return {frames:rows.length,fps,windows,medianMs:median('dt'),calls:median('calls'),triangles:median('tris'),fleetCalls:median('owned'),maxFleetCalls:Math.max(...rows.map(p=>p.owned)),
        activeSectors:h.scene.children.filter(m=>m.visible&&m.name.startsWith('port_sector_')).map(m=>m.name),
        ratio:r.getPixelRatio(),width:r.domElement.width,height:r.domElement.height,hours:h.dayNight.hours,night:h.dayNight.night};
    } finally { for(const [m,cb] of hooks)m.onBeforeRender=cb; h.scene.onAfterRender=old; r.info.autoReset=reset; }
  },count);
}
const headed=process.env.PORTSHIP_HEADED==='1';
const report = {mode, base, headed, live, assetPin:pin, views, runs:[]};
const save=()=>fs.writeFileSync(path.join(out, mode+'.json'),JSON.stringify(report,null,2)+'\n');
let browser;
try {
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  process.env.TMPDIR=tmp;
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({headless:!headed,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',...gpuChromeArgs()]});
  for(const tier of (mode==='sheets'?[]:tierArgs.length?tierArgs:['3','1']).map(Number)){
    const size=tier===1?{width:932,height:430}:{width:1280,height:720};
    const mobile = tier === 1;
    const ctx=await browser.newContext({
      viewport:size, deviceScaleFactor:1, hasTouch:mobile, isMobile:mobile, serviceWorkers:'block',
      ...(mobile && {userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36'}),
    });
    await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    await ctx.addInitScript(()=>{let s=49031; Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296); localStorage.setItem('hp3d.graphics.v1',JSON.stringify({fps:'60'}));});
    const pg=await ctx.newPage();
    const row={requestedTier:tier,errors:[],shots:[]}; report.runs.push(row);
    pg.on('pageerror',e=>{row.errors.push(e.message);console.error('pageerror',e.message);});
    pg.on('console',m=>{if(/WebGLProgram: Shader Error|VALIDATE_STATUS false/.test(m.text()))row.errors.push(m.text().slice(0,1200));});
    await pg.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&qaTier='+tier+'&server=off&weather=clear&time=17:36&timefreeze=1&labels=0&perfstatic='+(live?'0':'1'),{waitUntil:'domcontentloaded',timeout:180000});
    await pg.waitForFunction(()=>window.__hp?.world && !document.querySelector('#startBtn')?.classList.contains('loading'),null,{timeout:240000});
    await pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close(); document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#mpSolo')?.click();document.querySelector('#startBtn')?.click(); __hp.pinQuality(true);});
    await pg.waitForTimeout(1800);
    await pg.addStyleTag({content:'body > :not(#scene){visibility:hidden!important} #scene{visibility:visible!important}'});
    Object.assign(row, await pg.evaluate(async()=>{
      const {IS_MOBILE,LITE}=await import('/js/device.js');
      return {tier:__hp.tier,gpu:__hp.gpu,mobile:IS_MOBILE,lite:LITE,perfStatic:__hp.perfStatic,pierBoat:__hp.world.vehicleSpawns.find(v=>v.type==='boat')};
    }));
    if(row.tier!==tier||row.mobile!==mobile||row.lite!==mobile||!/Metal|Apple/.test(row.gpu)||/SwiftShader/i.test(row.gpu))throw Error('Wrong device profile '+JSON.stringify(row));
    await pose(pg,views[0],17.6); await pg.waitForTimeout(3500);
    await measure(pg,60); // Let sector visibility, real actor assets and the shadow cache settle.
    row.dusk=await measure(pg,600); save(); console.log(mode,tier,row.dusk);
    await pg.evaluate(()=>{
      const h=__hp;h.teleport(80,-1130);const c=new h.THREE.OrthographicCamera(-825,825,410,-410,1,2500);
      c.up.set(0,0,-1);c.position.set(80,900,-1130);c.lookAt(80,0,-1130);c.updateMatrixWorld(true);h._aerialCam=c;
    });
    await pg.waitForTimeout(800);
    row.fullField=await measure(pg,36);
    if(mode==='preview'&&row.fullField.fleetCalls!==4)throw Error('Expected all four fleet sectors in overhead pass');
    for(const hour of (statsOnly?[]:mode==='preview' && tier===3?[17.6,21]:[17.6])){
      for (const v of (mode==='preview'&&tier===3?views:[views[0]])){
        await pose(pg,v,hour); await pg.waitForTimeout(650);
        const file=mode+'-t'+tier+'-'+v.key+'-'+(hour===21?'night':'dusk')+'.jpg';
        const mounted=await pg.evaluate(()=>__hp.pState.mounted?.type||null);
        if(v.key==='boat'&&mounted!=='boat')throw Error('Boat camera is not aboard');
        await pg.screenshot({path:path.join(out,file),type:'jpeg',quality:91,timeout:60000}); row.shots.push({key:v.key,hour,file,mounted});
      }
    }
    if(row.errors.length)throw Error('Game reported a page error');
    await ctx.close(); save();
  }
  if(mode==='sheets'){
    const ctx=await browser.newContext({serviceWorkers:'block'});
    const pg=await ctx.newPage();
    await pg.goto('http://127.0.0.1:'+server.address().port+'/review.html');
    const receipts=JSON.parse(fs.readFileSync(path.join(out,'preview.json'),'utf8'));
    if(receipts.error||!receipts.runs.some(r=>r.tier===1&&r.shots.length===1)||!receipts.runs.some(r=>r.tier===3&&r.shots.length===12))throw Error('The two review tiers must finish before composing the owner sheets');
    await makeSheets(pg,{lite:receipts.runs.find(r=>r.tier===1),destination:path.dirname(out),frames:out,views:receipts.views,shots:receipts.runs.flatMap(r=>r.shots.map(s=>({...s,tier:r.tier})))});
    await ctx.close();
  }
} catch(e){report.error=e.stack;console.error(e.message);process.exitCode=1;}
finally{await browser?.close();server.closeAllConnections();if(server.listening)await new Promise(r=>server.close(r));fs.rmSync(tmp,{recursive:true,force:true});save();}
