// Real independent Chrome processes; no external service, TURN, synthetic RTT, or hardware claim.
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {PW_URL} from './pw.mjs';
import {acquireGpu} from './gpulock.mjs';
const root=path.resolve(new URL('../..',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
const out=path.resolve(process.argv[2]||path.join(root,'../measure'));
fs.mkdirSync(out,{recursive:true});
const rate=48000,seconds=41,wav=Buffer.alloc(44+rate*seconds*2);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
for(let i=0;i<rate*seconds;i++){const t=i/rate,phase=t%1;let v=0;if(phase>.12&&phase<.32){const u=phase-.12;v=.55*Math.sin(2*Math.PI*(350*u+6500*u*u))*Math.sin(Math.PI*u/.2);}wav.writeInt16LE(Math.round(v*32767),44+i*2);}
const wavPath=path.join(out,'calibration.wav');fs.writeFileSync(wavPath,wav);
const {chromium}=await import(PW_URL);const release=await acquireGpu('voice digital audio, GPU disabled');
let server;const browsers=[],pages=[],errors=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const port=9872;server=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore',windowsHide:true});
 for(let i=0;i<100;i++){try{if((await fetch(`http://127.0.0.1:${port}/tools/qa/voice_audio.html`)).ok)break;}catch{}await sleep(100);}
 for(let i=0;i<2;i++){const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${wavPath}`,'--disable-background-timer-throttling','--disable-renderer-backgrounding']});browsers.push(b);const c=await b.newContext({permissions:['microphone']});const p=await c.newPage();pages.push(p);p.on('pageerror',e=>errors.push(e.message));await p.goto(`http://127.0.0.1:${port}/tools/qa/voice_audio.html`);await p.waitForFunction(()=>!!window.voiceMeasure);await p.evaluate(sender=>voiceMeasure.init(sender),i===0);}
 async function connect(i){const offer=await pages[0].evaluate(()=>voiceMeasure.offer());const answer=await pages[1].evaluate(({offer,i})=>voiceMeasure.answer(offer,'remote'+i),{offer,i});await pages[0].evaluate(({answer,i})=>voiceMeasure.accept(answer,i),{answer,i});}
 await connect(0);await sleep(3000);await Promise.all(pages.map(p=>p.evaluate(()=>voiceMeasure.clear())));await sleep(18000);
 const recordings=await Promise.all(pages.map(p=>p.evaluate(()=>voiceMeasure.data())));fs.writeFileSync(path.join(out,'pcm.json'),JSON.stringify(recordings));
 await Promise.all(pages.map(p=>p.evaluate(()=>voiceMeasure.endCapture())));
 const metrics=[],systems=[];for(const p of pages){const session=await p.context().newCDPSession(p);await session.send('Performance.enable');metrics.push(session);}for(const b of browsers)systems.push(await b.newBrowserCDPSession());
 async function resources(){return Promise.all(metrics.map(async(s,i)=>{const values=Object.fromEntries((await s.send('Performance.getMetrics')).metrics.map(v=>[v.name,v.value]));const processes=(await systems[i].send('SystemInfo.getProcessInfo')).processInfo;values.processes=processes;const ids=processes.map(p=>p.id).filter(n=>Number.isSafeInteger(n));values.workingSetBytes=Number(execFileSync('powershell',['-NoProfile','-Command',`(Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum`],{encoding:'utf8',windowsHide:true}).trim());return values;}));}
 const oneStart=await resources();await sleep(5000);const oneEnd=await resources();
 for(let i=1;i<6;i++)await connect(i);await sleep(3000);const sixStart=await resources();await sleep(10000);const sixEnd=await resources();
 const stats=await Promise.all(pages.map(p=>p.evaluate(()=>voiceMeasure.stats())));
 const report={created:new Date().toISOString(),scope:'Digital fake microphone capture to received decoded AudioWorklet PCM on localhost, two independent Chrome processes; excludes DAC/speaker/acoustic microphone and WAN/Cloudflare. No game renderer; TIER/GPU not applicable, GPU disabled under gpulock.',browser:await browsers[0].version(),errors,resources:{oneStart,oneEnd,sixStart,sixEnd},stats};
 fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({out,errors,receivedStreams:stats[1].length}));
}finally{for(const b of browsers)await b.close().catch(()=>{});if(server)server.kill();release();}
