// All browser/GPU calls must enter through b2_qa.sh and gpulock.
import fs from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {PW_URL} from '../../qa/pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../../qa/gpulock.mjs';
const {chromium}=await import(PW_URL);
const root='C:/Users/Admin/hp-world-work/char/n2_b2';
const gpu=process.env.HPW_GPU||'dgpu',quality=gpu==='igpu'?'lite':'full';
const ids=['phuong_do','hai_dang','long_van','anh_trang_bien','pho_cang','cong_so','tet','trung_thu'];
const selected=process.argv.includes('--pilot')?ids.slice(0,1):ids;
const release=await acquireGpu(`N2 B2 ${quality}`,7200000,gpu);
const out=`${root}/review/${quality}`;fs.mkdirSync(out,{recursive:true});
const report={quality,gpu,errors:[],outfits:[],teardown:{}};let browser,server;
function guardDisk(){const d=fs.statfsSync('C:/');if(d.bavail*d.bsize<=45*1024**3)throw Error('C: must retain >45 GiB');}
try{
 server=spawn('python',['-u','tools/char/n2/b2_serve.py','9588'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server timeout')),15000);server.on('error',reject);server.once('exit',code=>reject(Error(`Server exit ${code}`)));server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve();}});});
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu',...gpuChromeArgs(gpu)]});
 const page=await browser.newPage({viewport:{width:420,height:640}});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400)report.errors.push(`${r.status()} ${new URL(r.url()).pathname}`);});
 await page.goto(`http://127.0.0.1:9588/tools/char/n2/b2_preview.html?quality=${quality}`);
 await page.waitForFunction(()=>window.__b2?.ready,null,{timeout:60000});
 for(const id of selected){
  guardDisk();
  const folder=`${out}/${id}`;fs.mkdirSync(folder,{recursive:true});
  const clips=await page.evaluate(async({id,quality})=>window.__b2.load(id,quality),{id,quality});
  const meta=await page.evaluate(()=>window.__hp);if(!(gpu==='dgpu'?/NVIDIA/i:/AMD|Radeon/i).test(meta.gpu))throw Error(`Wrong adapter: ${JSON.stringify(meta)}`);
  if(meta.tier!==(quality==='full'?3:1))throw Error(`Wrong tier: ${meta.tier}`);
  const entry={id,...meta,clips,frames:[]};report.outfits.push(entry);
  for(const sex of ['male','female'])for(const view of ['front','q34','side','back','face']){
   const stats=await page.evaluate(opts=>window.__b2.draw(opts),{sex,view});
   guardDisk();
   await page.screenshot({path:`${folder}/${sex}_${view}.png`});entry.frames.push({sex,view,...stats});
  }
  // Exercise all ten actual clips for each sex, including the sex-specific tenth clips.
  for(const item of clips)for(const c of item.clips)for(const time of [0,c.duration*.25,c.duration*.5,c.duration*.9])await page.evaluate(opts=>window.__b2.draw(opts),{sex:item.sex,view:'motion',clip:c.name,time});
  entry.performance=await page.evaluate(async()=>{
   const frame=[],submit=[];let last;
   for(let i=0;i<90;i++){
    const now=await new Promise(requestAnimationFrame);
    const stat=window.__b2.draw({sex:'pair',view:'motion',clip:'Walk',time:i/60});
    if(i>14&&last){frame.push(now-last);submit.push(stat.cpuSubmitMs);}last=now;
   }
   const sorted=[...frame].sort((a,b)=>a-b);
   return {...window.__hp,samples:frame.length,frameMsMean:frame.reduce((a,b)=>a+b,0)/frame.length,frameMsP95:sorted[Math.floor(sorted.length*.95)],cpuSubmitMsMean:submit.reduce((a,b)=>a+b,0)/submit.length};
  });
  if(quality==='full'&&!process.argv.includes('--no-video')){
   await page.setViewportSize({width:960,height:720});await page.reload();await page.waitForFunction(()=>window.__b2?.ready);await page.evaluate(async({id,quality})=>window.__b2.load(id,quality),{id,quality});
   const frames=`${folder}/motion`;fs.mkdirSync(frames,{recursive:true});let i=0;
   for(const clip of ['Walk','Run','Wave'])for(let f=0;f<24;f++){
    guardDisk();
    await page.evaluate(opts=>window.__b2.draw(opts),{sex:'pair',view:'motion',clip,time:f/12});
    await page.screenshot({path:`${frames}/${String(i++).padStart(4,'0')}.png`});
   }
   const file=`C:/Users/Admin/hp-world-work/char/n2_${id}_dong_tac.mp4`;
   const ff=spawnSync('ffmpeg',['-y','-loglevel','error','-framerate','12','-i',`${frames}/%04d.png`,'-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',file],{windowsHide:true,encoding:'utf8'});
   if(ff.status!==0)throw Error(`ffmpeg: ${ff.stderr}`);entry.video=file;
   const decode=spawnSync('ffmpeg',['-v','error','-i',file,'-f','null','-'],{windowsHide:true,encoding:'utf8'});if(decode.status!==0||decode.stderr)throw Error(`Video decode: ${decode.stderr}`);
   await page.setViewportSize({width:420,height:640});await page.reload();await page.waitForFunction(()=>window.__b2?.ready);
  }
  console.log(`${quality}/${id}: 10 views, 20 clips exercised, ${entry.video?'MP4 decoded':'no video'}`);
  fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));
 }
 if(report.errors.length)throw Error(`Preview errors: ${report.errors.join('\n')}`);
}finally{
 try{await browser?.close();}finally{if(server&&server.exitCode===null&&server.signalCode===null){const done=new Promise(r=>server.once('exit',r));server.kill();await done;}report.teardown={browserClosed:!browser?.isConnected(),serverStopped:!server||server.exitCode!==null||server.signalCode!==null};fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));release();}
}
