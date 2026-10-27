import fs from 'node:fs';
import { openGame, args } from './launch.mjs';
const a=args(), quality=a.get('quality','full'), out=a.get('out','../audio_qa/full');
fs.mkdirSync(out,{recursive:true});const g=await openGame({port:a.get('port','12240'),quality,blockServiceWorkers:true,beforeNavigate:async page=>{
  await page.route('https://play.phocang.app/**', route=>route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS'},body:'{}'}));
},extra:'&time=8&timefreeze=1&weather=showers'});
try {
  if (!g.hpReadyMs) throw Error('Game failed to boot');
  await g.pg.mouse.click(600,400);
  await g.pg.evaluate(() => { window.__hp.audio.initAudio(); window.__hp.audio.setMuted(false); });
  await g.pg.waitForTimeout(8000);
  const initial=await g.pg.evaluate(()=>({audio:__hp.audio.fileStats(),resourceBytes:performance.getEntriesByType('resource').filter(v=>v.name.includes('/audio/')).reduce((n,v)=>n+v.encodedBodySize,0)}));
  const sample=()=>g.pg.evaluate(async()=> {
    const frames=[];let last=performance.now();
    for(let i=0;i<180;i++) await new Promise(r=>requestAnimationFrame(t=>{frames.push(t-last);last=t;r();}));
    frames.sort((a,b)=>a-b);return {p50:frames[90],p95:frames[171],tier:__hp.tier,gpu:__hp.gpu};
  });
  await g.pg.evaluate(()=>__hp.audio.setMuted(true));const muted=await sample();
  await g.pg.evaluate(()=>__hp.audio.setMuted(false));const active=await sample();
  await g.pg.evaluate(()=>__hp.audio.say({ideaId:'traffic_near_miss'},{x:10,y:2,z:14},'qa-driver',1));
  await g.pg.waitForTimeout(500);
  await g.pg.screenshot({path:out+'/speech.png'});
  await g.pg.evaluate(async()=>{ const hooks=await import('/js/gamehooks.js'); hooks.emit('tutorial',{step:2,phase:'open',position:{x:10,z:14},speaker:'qa-guide'}); });
  await g.pg.waitForTimeout(5000);
  await g.pg.evaluate(()=>{__hp.audio.completeTask();__hp.audio.event('vehicle.horn:motorcycle',{x:12,y:2,z:14});});
  await g.pg.waitForTimeout(10000);
  let recording;
  try {
    recording=await g.pg.evaluate(async()=> {
      const tap=__hp.audio.captureStream(), canvas=document.getElementById('scene');
      if (!tap || !canvas.captureStream || !globalThis.MediaRecorder) return {reason:'capture API unavailable'};
      const video=canvas.captureStream(15), stream=new MediaStream([...video.getVideoTracks(),...tap.stream.getAudioTracks()]);
      const chunks=[],recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:900000});
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      const done=new Promise(r=>recorder.onstop=r);recorder.start();
      __hp.audio.say({ideaId:'I59'},{x:10,y:2,z:14},'qa-recording',3);
      try { await new Promise(r=>setTimeout(r,8000));recorder.stop();await done;
        const blob=new Blob(chunks,{type:recorder.mimeType});
        const data=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(blob);});
        return {mimeType:recorder.mimeType,data};
      } finally {for(const track of video.getTracks())track.stop();tap.stop();}
    });
    if(recording.data) {
      const bytes=Buffer.from(recording.data.slice(recording.data.indexOf(';base64,')+8),'base64');
      if(bytes.length<100 || bytes.subarray(0,4).toString('hex')!=='1a45dfa3') throw Error('Empty or invalid WebM recording');
      fs.writeFileSync(out+'/game-audio.webm',bytes);delete recording.data;recording.file='game-audio.webm';
    }
  } catch(error) {recording={reason:error.message};}
  let fogTransition = null;
  if (quality === 'full') {
    await g.pg.evaluate(()=>{__hp.audio.setTask(false);__hp.weather.force('fog',true);});
    try { await g.pg.waitForFunction(()=>__hp.audio.fileStats().music==='music-mist',{},{timeout:95000}); fogTransition = true; }
    catch { fogTransition = false; }
    await g.pg.waitForTimeout(5500);
    await g.pg.screenshot({path:out+'/fog.png'});
  }
  const tierProbes=await g.pg.evaluate(async()=> {
    const {FileAudio}=await import('/js/audio_files.js'), {catalog}=await import('/js/audio_catalog.js');
    const ctx=new AudioContext(), result=[];
    try {
      for(let tier=0;tier<4;tier++) {
        const mixer=new FileAudio(ctx,ctx.destination,tier);
        try {
          for(const entry of [catalog.entries.find(v=>v.id==='ambience-rain'),catalog.entries.filter(v=>v.kind==='voice').sort((a,b)=>b.duration-a.duration)[0],catalog.entries.find(v=>v.id==='music-complete')]) await mixer.load(entry);
          const stats=mixer.stats();result.push({tier,decodeRate:mixer.decoder.sampleRate,pcm:stats.pcm,bytes:stats.fetchedBytes,budget:stats.budget,failures:stats.events.filter(v=>v.type==='load-failed')});
        } finally {mixer.dispose();}
      }
    } finally {await ctx.close();}
    return result;
  });
  const stats=await g.pg.evaluate(()=>({audio:__hp.audio.fileStats(),tier:__hp.tier,gpu:__hp.gpu,resources:performance.getEntriesByType('resource').filter(v=>v.name.includes('/audio/')).map(v=>({url:new URL(v.name).pathname,bytes:v.transferSize,encoded:v.encodedBodySize})),subtitle:document.getElementById('audioSubtitle')?.textContent}));
  await g.pg.screenshot({path:out+'/rain.png'});
  const result={quality,initial,muted,active,fogTransition,...stats,tierProbes,errors:g.errors,recording,audibleRecording:!!recording.file};
  fs.writeFileSync(out+'/results.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({quality,tier:g.tier,gpu:g.gpu,errors:g.errors,pcm:stats.audio.pcm,decks:stats.audio.decks,events:stats.audio.events?.length}));
  if(g.errors.length || tierProbes.some(v=>v.failures.length || v.pcm>v.budget.pcm) || stats.audio.pcm > stats.audio.budget.pcm || !stats.audio.events.some(v=>v.type==='speech'&&v.audible)) process.exitCode=1;
} finally { await g.close(); }
