// Short hardware acceptance run; four independent processes exercise real lock files.
import {spawn, execFile} from 'node:child_process';
import {promisify} from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const exec = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));
const sleep = ms => new Promise(r=>setTimeout(r,ms));
if (process.argv.includes('--worker')) {
  const {openGame} = await import('./launch.mjs');
  let stopping=false, game;
  process.on('message',async m=>{if(m==='stop'){stopping=true;if(game){await game.close();process.exit(0);}}});
  game=await openGame({port:10490,quality:'lite',viewport:{width:960,height:540},
    chromeArgs:process.env.HPW_GPU2_DEBUG_PORT ? [`--remote-debugging-port=${process.env.HPW_GPU2_DEBUG_PORT}`] : []});
  if(stopping){await game.close();process.exit(0);}
  process.send({ready:true,gpu:game.gpu,tier:game.tier,hpReadyMs:game.hpReadyMs,errors:game.errors});
} else {
  const output=process.env.HPW_GPU2_RESULT || path.join(root,'phaseD/GPU2_SMOKE.json');
  const result={started:new Date().toISOString(),workers:[],faults:[],status:'starting'};
  const workers=[];let server,watchdog;
  async function faults() {
    const {stdout}=await exec('powershell',['-NoProfile','-Command',`. '${path.join(root,'tools/qa/gpu_safety.ps1').replaceAll("'","''")}'; $f=@(Get-HpwGpuFault); if ($f.Count) { Set-HpwGpuSafeMode $f }; ConvertTo-Json -InputObject $f -Compress`]);
    return JSON.parse(stdout.replace(/^\uFEFF/, '').trim() || '[]');
  }
  try {
    result.faults=await faults();if(result.faults.length)throw Error('Recent TDR; override=1; hardware run aborted');
    // Windows' default HTTP backlog of five drops parallel module requests.
    server=spawn('python',['-c', "from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler; ThreadingHTTPServer.request_queue_size=128; ThreadingHTTPServer(('127.0.0.1',10490),SimpleHTTPRequestHandler).serve_forever()"],{cwd:root,stdio:'ignore'});
    await sleep(1500);if(server.exitCode!==null)throw Error('HTTP server failed');
    watchdog=spawn('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(root,'tools/qa/gpu_watchdog.ps1')],{cwd:root,stdio:'ignore',windowsHide:true});
    for(const gpu of ['igpu','igpu','dgpu','dgpu']) {
      const entry={gpu,ready:false};result.workers.push(entry);
      const worker=spawn(process.execPath,[fileURLToPath(import.meta.url),'--worker'],{cwd:root,env:{...process.env,HPW_GPU:gpu,HPW_GPU_SLOTS:'2',HPWORLD_GPU_LOCK:'',HPWORLD_GPU_LOCK_DGPU:''},stdio:['ignore','ignore','pipe','ipc']});
      workers.push(worker);worker.stderr.on('data',x=>{entry.stderr=(entry.stderr||'')+x.toString();});
      worker.on('message',m=>{Object.assign(entry,m);console.log('Worker ready',JSON.stringify(entry));});
    }
    const start=Date.now();let allReady=0;
    while(true) {
      const f=await faults();if(f.length){result.faults=f;throw Error('TDR detected; emergency stop; override=1');}
      if(watchdog.exitCode!==null)throw Error('Watchdog exited before completion');
      if(workers.some(p=>p.exitCode!==null))throw Error('A worker exited before completion');
      if(result.workers.some(w=>w.ready && !w.hpReadyMs))throw Error('Game boot failed');
      if(result.workers.every(w=>w.ready)) {
        if(!allReady){allReady=Date.now();console.log('All four games ready',JSON.stringify(result.workers));}
        if(Date.now()-allReady>=120000){result.concurrentMs=Date.now()-allReady;break;}
      }
      if(Date.now()-start>600000)throw Error('Timeout waiting for four GPU games');
      await sleep(3000);
    }
    if(result.workers.some(w=>!w.hpReadyMs))throw Error('Game not ready');
    const names=result.workers.map(w=>typeof w.gpu==='string'?w.gpu:JSON.stringify(w.gpu));
    result.renderers=names;
    if(!names.slice(0,2).every(x=>/AMD|Radeon/i.test(x)) || !names.slice(2).every(x=>/NVIDIA|4060/i.test(x)))throw Error('Physical GPU assignment mismatch');
    result.status='passed';
  } catch(e) {result.status='failed';result.error=e.message;process.exitCode=1;}
  finally {
    for(const w of workers)if(w.connected)w.send('stop');
    await sleep(2000);
    for(const w of workers)if(w.exitCode===null && w.signalCode===null)await exec('taskkill',['/PID',String(w.pid),'/T','/F']).catch(()=>{});
    watchdog?.kill();server?.kill();
    result.finished=new Date().toISOString();fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
  }
}
