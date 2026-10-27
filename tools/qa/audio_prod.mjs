import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame,args} from './launch.mjs';
import {recordingBytes} from './audio_recording.mjs';
const a=args(),quality=a.get('quality','full'),mobile=a.has('mobile'),out=a.get('out','../qa/audio-release/probe');
fs.mkdirSync(out,{recursive:true});
const g=await openGame({port:a.get('port','12248'),quality,mobile,start:false,blockServiceWorkers:true,
  beforeNavigate:page=>page.addInitScript(()=>performance.setResourceTimingBufferSize(10000)),
  viewport:mobile?{width:390,height:844}:{width:1280,height:720},
  chromeArgs:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'],extra:'&server=off&time=8&timefreeze=1&weather=showers'});
const result={quality,mobile,scenarios:[],errors:g.errors};
console.log(JSON.stringify({stage:'world-ready',quality,mobile,readyMs:g.hpReadyMs,tier:g.tier,gpu:g.gpu}));
const stats=()=>g.pg.evaluate(()=>__hp.audio.fileStats());
const wait=ms=>g.pg.waitForTimeout(ms);
try{
  assert.ok(g.hpReadyMs,'world ready');
  const version=await g.pg.evaluate(()=>fetch('/version.json').then(r=>r.json()));
  assert.equal(version.sha,a.get('sha'));result.version=version;
  assert.equal(await g.pg.evaluate(()=>new URL(location.href).searchParams.has('audioPilot')),false);
  await g.pg.evaluate(()=>performance.clearResourceTimings());
  await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  await g.pg.locator('#appearanceChoice [data-gender="male"]').click();
  await g.pg.locator('#startBtn').click();
  await g.pg.waitForFunction(()=>document.getElementById('titleScreen').classList.contains('hidden'),{},{timeout:120000});
  const portrait=g.pg.getByRole('button',{name:/Vẫn chơi màn hình dọc|Play in portrait|Stay in portrait/});
  if(await portrait.isVisible())await portrait.click();
  // Pause the optional lesson through its own control before opening action UIs.
  // Its new-player card otherwise covers cooking/mic controls in portrait.
  const later=g.pg.locator('[data-coach="resident.later"]');
   const pauseCoach=async()=>{if(await later.isVisible().catch(()=>false)){await later.click({force:true});await wait(300);}};
   await pauseCoach();
  await g.pg.waitForFunction(()=>__hp.audio.fileStats().streams?.some(s=>!s.paused&&s.time>1),{},{timeout:25000});
  await wait(5000);result.started=await stats();
  assert.equal(result.started.contextState,'running');assert.ok(result.started.events.some(e=>e.type==='play'&&e.kind==='ambience'));
  assert.equal(result.started.tier,quality==='lite'?1:3);
  result.scenarios.push({name:'gesture/start/music/regional-bed',pass:true});

  // Measure the actual mixed stream (also records audio+video for listening).
  const recorded=await g.pg.evaluate(async()=>{
    const tap=__hp.audio.captureStream(),video=document.getElementById('scene').captureStream(10);
    const meterCtx=new AudioContext(),meter=meterCtx.createAnalyser(),source=meterCtx.createMediaStreamSource(tap.stream);source.connect(meter);
    await meterCtx.resume();const samples=new Float32Array(meter.fftSize);let peak=0;
    const stream=new MediaStream([...tap.stream.getAudioTracks(),...video.getVideoTracks()]);
    const chunks=[],rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:400000});
    rec.ondataavailable=e=>chunks.push(e.data);const stopped=new Promise(r=>rec.onstop=r);rec.start(250);
    // Wait for actual encoder output, bounded to ten seconds. A busy headless
    // renderer can start its first video keyframe after the old fixed 3s stop.
    try{for(let i=0;i<100;i++){await new Promise(r=>setTimeout(r,100));meter.getFloatTimeDomainData(samples);for(const n of samples)peak=Math.max(peak,Math.abs(n));if(i>=29&&chunks.some(chunk=>chunk.size>1024))break;}rec.stop();await stopped;
      const blob=new Blob(chunks,{type:rec.mimeType});
      return {peak,bytes:Array.from(new Uint8Array(await blob.arrayBuffer())),mimeType:rec.mimeType};
    }finally{source.disconnect();await meterCtx.close();video.getTracks().forEach(t=>t.stop());tap.stop();}
  });
  assert.ok(recorded.peak>.0001,'mixed output has audible samples');
  // Keep the original bytes even when strict WebM/Opus validation fails.
  fs.writeFileSync(out+'/playback.webm',Buffer.from(recorded.bytes));
  result.peak=recorded.peak;result.recording={bytes:recorded.bytes.length,mimeType:recorded.mimeType,validated:false};
  const recording=recordingBytes(recorded);
  fs.writeFileSync(out+'/playback.webm',recording);result.peak=recorded.peak;
  result.recording={bytes:recording.length,mimeType:recorded.mimeType,container:'WebM/Opus',validated:true};
  console.log(JSON.stringify({stage:'recorded',...result.recording,peak:recorded.peak}));

  await g.pg.keyboard.down('w');await wait(2600);await g.pg.keyboard.up('w');
  await g.pg.evaluate(async()=>{
    const audio=__hp.audio;
    for(const cue of ['vehicle.horn:motorcycle','vehicle.mount:start','job.photo.shutter','ui.map.marker','quest.complete','player.footstep:puddle']){await audio.event(cue);await new Promise(r=>setTimeout(r,450));}
  });
  const sfx=await stats();assert.ok(sfx.events.some(e=>e.type==='play'&&e.kind==='sfx'));
  result.scenarios.push({name:'walk/action-SFX',pass:true,fixture:'W key; exact gameplay cue adapter calls for horn/mount/photo/stamp/cook/fish',played:sfx.events.filter(e=>e.type==='play'&&e.kind==='sfx').map(e=>e.id)});

  // Exercise the real camera and cooking UI as well as the cue adapters above.
   await pauseCoach();
  await g.pg.evaluate(async()=>{const p=await import('/js/phone/registry.js');p.openPhone('photo');});
  await g.pg.getByRole('button',{name:/^Mở máy ảnh$|^Open camera$/}).click();
  await g.pg.locator('.d4-photo [data-coach="photo.camera"]').click();await wait(1000);
  await g.pg.locator('.d4-photo [data-coach="photo.back"]').click();
   await pauseCoach();
  await g.pg.evaluate(async()=>{const m=await import('/js/minigame.js');m.openMinigame(()=>{});});
  for(let i=0;i<5;i++)await g.pg.locator('#mgGrid button').nth(i).click();
  await g.pg.locator('#mgCook').click();await wait(2000);
  const realActions=await stats();assert.ok(realActions.events.filter(e=>e.type==='play'&&e.id==='sfx-camera').length>=2);
  assert.ok(realActions.events.some(e=>e.type==='play'&&e.id==='sfx-complete'));
  result.realActions={photo:true,cooking:true};

  await g.pg.evaluate(()=>__hp.audio.say({ideaId:'traffic_near_miss'},null,'qa-voice',3));await wait(700);
  const voice=await stats();assert.ok(voice.events.some(e=>e.type==='speech'&&e.audible));assert.ok(voice.buses.music<voice.settings.music*.6);
  await g.pg.screenshot({path:out+'/voice.png'});
  await g.pg.evaluate(()=>__hp.audio.stopSpeech());await wait(2200);
  result.scenarios.push({name:'NPC-voice/subtitles/duck',pass:true,buses:voice.buses});
  if(a.has('roles')){
    const settings=(await stats()).settings;result.roles=[];
    await g.pg.evaluate(()=>__hp.audio.audioSettings({music:0,sfx:0,ambience:0,voice:1,master:1}));
    for(const role of ['V05','V06','V07','V08']){
      const sample=await g.pg.evaluate(async role=>{
        __hp.audio.stopSpeech();
        const tap=__hp.audio.captureStream(),ctx=new AudioContext(),source=ctx.createMediaStreamSource(tap.stream),meter=ctx.createAnalyser();source.connect(meter);await ctx.resume();
        try{
          const played=await __hp.audio.say({role},null,'role-'+role,10);let peak=0;const data=new Float32Array(meter.fftSize);
          for(let i=0;i<15;i++){await new Promise(r=>setTimeout(r,100));meter.getFloatTimeDomainData(data);for(const value of data)peak=Math.max(peak,Math.abs(value));}
          return {role,played,peak,event:__hp.audio.fileStats().events.filter(e=>e.type==='speech').at(-1)};
        }finally{source.disconnect();await ctx.close();tap.stop();__hp.audio.stopSpeech();}
      },role);
      assert.equal(sample.played,true);assert.equal(sample.event.audible,true);assert.ok(sample.peak>1e-7,'audible '+role);result.roles.push(sample);
    }
    await g.pg.evaluate(settings=>__hp.audio.audioSettings(settings),settings);
    result.heldRoles=await g.pg.evaluate(async()=>{
      const {productionEnabled}=await import('/js/audio_files.js');
      const {catalog}=await import('/js/audio_catalog.js');
      const rows=[];
      for(const role of ['V13','V14']){
        const entries=catalog.entries.filter(e=>e.kind==='voice'&&e.role===role);
        const played=await __hp.audio.say({role},null,'held-'+role,10);
        const requested=performance.getEntriesByType('resource').filter(r=>entries.some(e=>r.name.endsWith('/'+e.full.path)||r.name.endsWith('/'+e.lite.path))).length;
        rows.push({role,enabled:productionEnabled('voice',role),played,requested,subtitles:entries.length>0&&entries.every(e=>e.subtitles.vi.length&&e.subtitles.en.length)});
      }
      return rows;
    });
    for(const held of result.heldRoles){assert.equal(held.enabled,false);assert.equal(held.played,false);assert.equal(held.requested,0);assert.equal(held.subtitles,true);}
  }

  await g.pg.evaluate(async()=>{
    const ui=await import('/js/ui.js');
    while(ui.closeTopModal()){}
    window.__audioReviewEnd=0;
    ui.startDialogue({data:{id:'coba',name:{vi:'Quán',en:'Stall'},lines:[]},rig:{group:{position:{y:0}}}},()=>window.__audioReviewEnd++);
  });
  assert.equal((await stats()).ducking,true);
  await g.pg.keyboard.press('Escape');await wait(300);
  assert.equal((await stats()).ducking,false);
  assert.equal(await g.pg.evaluate(()=>window.__audioReviewEnd),0);
  result.dialogueEscape={pass:true,completionCalled:false};

  // Use the real phone mic test with Chrome's disclosed fake input device.
  await g.pg.evaluate(async()=>{const p=await import('/js/phone/registry.js');p.openPhone('settings');});
   await pauseCoach();
  const mic=g.pg.getByRole('button',{name:/Hold to test mic|Giữ để thử mic/});
  await mic.scrollIntoViewIfNeeded();const micBox=await mic.boundingBox(),micPoint={x:micBox.x+micBox.width/2,y:micBox.y+micBox.height/2};
  const touch=mobile?await g.ctx.newCDPSession(g.pg):null;
  if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...micPoint,id:1}]});
  else {await g.pg.mouse.move(micPoint.x,micPoint.y);await g.pg.mouse.down();}
  await wait(1000);
  const duck=await stats();assert.equal(duck.ducking,true);assert.ok(duck.buses.music<duck.settings.music*.6);
  if(touch){await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();}else await g.pg.mouse.up();
  await wait(2200);assert.equal((await stats()).ducking,false);
  result.scenarios.push({name:'phone-mic/duck/recovery',pass:true,fixture:`Chrome fake microphone; ${mobile?'CDP touch hold/release':'mouse hold/release'}; no network voice call`});

  for(const [key,value] of [['master',.55],['music',.4],['sfx',.6],['voice',.75],['ambience',.3]]){
    await g.pg.locator(`#phone [data-audio="${key}"]`).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
  }
  await g.pg.locator('#phone [data-audio="muted"]').check();await wait(500);
  assert.equal((await stats()).settings.muted,true);
  assert.ok((await stats()).streams.every(s=>s.paused));
  await g.pg.locator('#phone [data-audio="muted"]').uncheck();await wait(1000);
  const stored=await g.pg.evaluate(()=>JSON.parse(localStorage.getItem('hp.audio.v1')));assert.equal(stored.master,.55);assert.equal(stored.voice,.75);assert.equal(stored.music,.4);
  await g.pg.evaluate(async()=>{const p=await import('/js/phone/registry.js');p.closePhone();});
  result.scenarios.push({name:'five-volumes/mute/persistence',pass:true,stored});

  await g.pg.evaluate(()=>__hp.audio.setTask(true));
  await g.pg.waitForFunction(()=>__hp.audio.fileStats().music==='music-quest',{},{timeout:12000});await wait(5500);
  assert.equal((await stats()).decks,1);
  await g.pg.evaluate(()=>__hp.audio.setTask(false));
  await g.pg.waitForFunction(()=>__hp.audio.fileStats().music!=='music-quest',{},{timeout:12000});await wait(5500);
  result.scenarios.push({name:'task/weather-crossfade',pass:true,music:(await stats()).music});

  // Real room entry must close the dialogue, keep the mixer ticking, and obey
  // the same environment control as the outdoor bed.
  await g.pg.evaluate(async()=>{
    const ui=await import('/js/ui.js'),place=__hp.interior.places[0];
    __hp.teleport(place.x,place.z);
    ui.startDialogue({data:{id:'coba',name:{vi:'Quán',en:'Stall'},lines:[]},rig:{group:{position:{y:0}}}},()=>window.__audioReviewEnd++);
    await __hp.interior.enter(place);
  });
  assert.equal(await g.pg.evaluate(()=>__hp.interior.active),true);
  assert.equal((await stats()).ducking,false);
  const savedMix=(await stats()).settings;
  await g.pg.evaluate(()=>__hp.audio.audioSettings({music:0,sfx:0,voice:0,ambience:.8}));await wait(1000);
  const roomPeak=()=>g.pg.evaluate(async()=>{
    const tap=__hp.audio.captureStream(),ctx=new AudioContext(),source=ctx.createMediaStreamSource(tap.stream),meter=ctx.createAnalyser();
    source.connect(meter);await ctx.resume();const samples=new Float32Array(meter.fftSize);let peak=0;
    try{for(let i=0;i<10;i++){await new Promise(r=>setTimeout(r,50));meter.getFloatTimeDomainData(samples);for(const x of samples)peak=Math.max(peak,Math.abs(x));}return peak;}
    finally{source.disconnect();await ctx.close();tap.stop();}
  });
  const on=await roomPeak();assert.ok(on>1e-7,'indoor ambience is audible');
  await g.pg.evaluate(()=>__hp.audio.audioSettings({ambience:0}));await wait(1000);
  const off=await roomPeak();assert.ok(off<1e-7,'environment slider silences indoor ambience and all outdoor sources');
  await g.pg.evaluate(()=>__hp.audio.audioSettings({ambience:.8}));await wait(300);assert.ok(await roomPeak()>1e-7);
  await g.pg.evaluate(async settings=>{__hp.audio.audioSettings(settings);await __hp.interior.leave();},savedMix);
  result.indoor={pass:true,on,off,environmentRecovery:true};
  if(quality==='full'&&!mobile){
    await g.pg.evaluate(()=>__hp.weather.force('fog',true));
    await g.pg.waitForFunction(()=>__hp.audio.fileStats().music==='music-mist',{},{timeout:95000});await wait(5500);
    result.fog={pass:true,music:(await stats()).music};
    await g.pg.evaluate(async()=>{__hp.weather.force('clear',true);const {LM}=await import('/js/mapdata.js');__hp.teleport(LM.station[0]+10,LM.station[1]+10);});
    await g.pg.waitForFunction(()=>__hp.audio.fileStats().events.some(e=>e.type==='play'&&e.id==='ambience-station'),{},{timeout:35000});
    result.region={pass:true,bed:'ambience-station'};
  }

  // CDP visibility fixture exercises the actual visibility listener and budget cleanup.
  await g.pg.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await wait(500);
  const hidden=await stats();assert.equal(hidden.pcm,0);assert.equal(hidden.sources,0);assert.equal(hidden.contextState,'suspended');assert.ok(hidden.streams.every(s=>s.paused));
  await g.pg.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await wait(2500);
  const resumed=await stats();assert.equal(resumed.contextState,'running');assert.ok(resumed.streams.some(s=>!s.paused));assert.ok(resumed.pcm<=resumed.budget.pcm);
  result.visibility={fixture:'document.hidden override + real visibilitychange listener',hidden,resumed};
  result.diag=await g.pg.evaluate(()=>__hp.diag());
  const frameSample=()=>g.pg.evaluate(async()=>{const samples=[];let previous=performance.now();for(let i=0;i<120;i++)await new Promise(resolve=>requestAnimationFrame(now=>{samples.push(now-previous);previous=now;resolve();}));samples.sort((a,b)=>a-b);return {p50:samples[60],p95:samples[114]};});
  result.frames={active:await frameSample()};await g.pg.evaluate(()=>__hp.audio.setMuted(true));result.frames.muted=await frameSample();await g.pg.evaluate(()=>__hp.audio.setMuted(false));
  result.final=await stats();result.tier=g.tier;result.gpu=g.gpu;
  result.resources=await g.pg.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('/audio/')).map(e=>({url:new URL(e.name).pathname,bytes:e.encodedBodySize})));
  assert.ok(result.resources.some(r=>r.url.startsWith(quality==='lite'?'/assets_lite/audio/':'/assets/audio/')));
  assert.equal(g.errors.length,0,JSON.stringify(g.errors));assert.ok(result.final.pcm<=result.final.budget.pcm);
  await g.pg.screenshot({path:out+'/final.png'});result.pass=true;
}catch(error){result.pass=false;result.failure=error.stack;try{result.final=await stats();await g.pg.screenshot({path:out+'/failure.png'});}catch{}process.exitCode=1;}
finally{fs.writeFileSync(out+'/results.json',JSON.stringify(result,null,2));console.log(JSON.stringify({quality,mobile,pass:result.pass,scenarios:result.scenarios,failure:result.failure,errors:g.errors}));await g.close();}
