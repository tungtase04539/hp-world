// LTSTADFP2b: explicit repository/output/base pins, one leased Metal browser,
// port-zero servers and finally cleanup. No installation or asset extraction.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {staticServer} from './static.mjs';
const args=process.argv.slice(2),get=(key,fallback)=>{const at=args.indexOf('--'+key);return at<0?fallback:args[at+1];};
const phase=get('phase','head'),repo=path.resolve(get('repo','.')),out=path.resolve(get('out','.')),base=get('base','efcdc6b6ad5201ea861eec36a984c4438bb143a7');
const runtimeRoot=path.resolve(new URL('../../../',import.meta.url).pathname);
const sha=b=>createHash('sha256').update(b).digest('hex');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(out+'/tmp',{recursive:true});process.env.TMPDIR=out+'/tmp';process.env.HPW_DEBUG_DIR=out;
assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');
const write=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n');
async function freeze() {
  const source=`await import(${JSON.stringify(pathToFileURL(repo+'/tests/net/register.mjs').href)});
  const fs=await import('node:fs'),crypto=await import('node:crypto');
  const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
  const {makeCtx,TARGETS}=await import(${JSON.stringify(pathToFileURL(repo+'/js/lm/index.js').href)});
  const mod=await import(${JSON.stringify(pathToFileURL(repo+'/js/lm/svd_lachtray.js').href)});
  const {groundHeightNoDeck}=await import(${JSON.stringify(pathToFileURL(repo+'/js/terrain.js').href)});
  const {makeDeckIndex}=await import(${JSON.stringify(pathToFileURL(repo+'/js/bridges.js').href)});
  const world={decks:makeDeckIndex([]),lmMasses:[],facadeMats:[]};
  const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world,LAND_H:2,groundHeightNoDeck},null);await mod.default.build(k);
  const buffers=[];for(const B of pend.builders){for(const [name,b]of B.bufs){buffers.push({name,mk:b.mk,bk:b.bk,arrays:Object.fromEntries(['p','n','c','u','i','e'].filter(n=>b[n]).map(n=>[n,{count:b[n].length,hash:hash(Buffer.from(new Float64Array(b[n]).buffer))}]))});}for(const [name,v]of B.custom){const m=v.m;buffers.push({material:name,type:m.type,color:m.color?.toArray(),emissive:m.emissive?.toArray(),emissiveIntensity:m.emissiveIntensity,side:m.side,opacity:m.opacity,transparent:m.transparent,roughness:m.roughness,metalness:m.metalness,depthWrite:m.depthWrite,depthTest:m.depthTest,map:m.map?{width:m.map.image?.width,height:m.map.image?.height,wrapS:m.map.wrapS,wrapT:m.map.wrapT,minFilter:m.map.minFilter,magFilter:m.map.magFilter}:null});}}const visit=o=>{if(!o||typeof o!=='object')return;if(o.isBufferGeometry){const attributes=Object.fromEntries(Object.entries(o.attributes).map(([n,a])=>[n,{itemSize:a.itemSize,normalized:a.normalized,hash:hash(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength))}]));buffers.push({attributes,index:o.index?hash(Buffer.from(o.index.array.buffer,o.index.array.byteOffset,o.index.array.byteLength)):null});}else if(Array.isArray(o))o.forEach(visit);else for(const [n,v]of Object.entries(o))if(!['parent','material','texture','canvas','image'].includes(n))visit(v);};
  visit(pend);console.log(JSON.stringify({tier:process.env.HP_TIER,buffers,seats:hash(JSON.stringify(mod.seats)),slabs:hash(JSON.stringify(mod.camSlabs)),terraces:hash(JSON.stringify(mod.terraces)),pendKeys:Object.keys(pend)}));`;
  const result={};
  for(const tier of [1,3])result[tier]=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',source],{cwd:repo,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024}).trim().split('\n').at(-1));
  write(phase+'-stadium-freeze.json',result);return result;
}
function decodePng(file) {
  const raw=fs.readFileSync(file),chunks=[];let w,h,channels,depth;
  assert.equal(raw.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  for(let at=8;at<raw.length;){const n=raw.readUInt32BE(at),type=raw.toString('ascii',at+4,at+8),data=raw.subarray(at+8,at+8+n);if(type==='IHDR'){w=data.readUInt32BE(0);h=data.readUInt32BE(4);depth=data[8];channels=data[9]===6?4:data[9]===2?3:0;assert.equal(data[12],0,'non-interlaced PNG');}if(type==='IDAT')chunks.push(data);at+=n+12;}
  assert.equal(depth,8);assert.ok(channels,'RGB/RGBA PNG');
  const data=inflateSync(Buffer.concat(chunks)),stride=w*channels,pixels=Buffer.alloc(w*h*channels),rgba=Buffer.alloc(w*h*4);
  const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
  let at=0;
  for(let y=0;y<h;y++){const filter=data[at++];assert.ok(filter<=4);for(let x=0;x<stride;x++){
    const i=y*stride+x,a=x>=channels?pixels[i-channels]:0,b=y?pixels[i-stride]:0,c=y&&x>=channels?pixels[i-stride-channels]:0,v=data[at++];
    pixels[i]=(v+(filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c)))&255;
  }}
  for(let i=0,j=0;i<pixels.length;i+=channels,j+=4){rgba[j]=pixels[i];rgba[j+1]=pixels[i+1];rgba[j+2]=pixels[i+2];rgba[j+3]=channels===4?pixels[i+3]:255;}
  return{w,h,rgba,pngSha256:sha(raw),rgbaSha256:sha(rgba)};
}
function pixelDiff(a,b) {
  const A=decodePng(a),B=decodePng(b);assert.equal(A.w,B.w);assert.equal(A.h,B.h);let differingBytes=0,maxDelta=0;
  for(let i=0;i<A.rgba.length;i++){const d=Math.abs(A.rgba[i]-B.rgba[i]);if(d)differingBytes++;maxDelta=Math.max(maxDelta,d);}
  return{width:A.w,height:A.h,differingBytes,maxDelta,pngA:A.pngSha256,pngB:B.pngSha256,rgbaA:A.rgbaSha256,rgbaB:B.rgbaSha256};
}
function compare() {
  const b=JSON.parse(fs.readFileSync(out+'/base.json')),h=JSON.parse(fs.readFileSync(out+'/head.json'));
  const repeatFile=out+'/base-repeat.json',repeat=fs.existsSync(repeatFile)?JSON.parse(fs.readFileSync(repeatFile)):null;
  const gates=[],missing=[];
  const gate=(name,pass,detail={})=>gates.push({gate:name,pass,...detail});
  gate('stadium freeze',fs.readFileSync(out+'/base-stadium-freeze.json','utf8')===fs.readFileSync(out+'/head-stadium-freeze.json','utf8'));
  gate('native collection, zero JS errors',b.ok&&h.ok,{base:b.ok,head:h.ok});
  gate('A2 four profiles / eight initial FP views',h.rows.length===4&&h.rows.every(r=>['W-top-centre','W-top-column'].every(label=>r.views.some(v=>v.label===label))));
  const preflight=JSON.parse(fs.readFileSync(out+'/preflight.json'));
  gate('BASE contracts/ownership',preflight.contracts.every(c=>c.pass)&&preflight.ownership.disjoint);
  for(const row of h.rows){
    const before=b.rows.find(r=>r.tier===row.tier&&r.profile===row.profile),again=repeat?.rows.find(r=>r.tier===row.tier&&r.profile===row.profile);
    const prefix=`T${row.tier}-${row.profile}-`;
    for(const label of ['W-top-centre','W-top-column']){
      const v=row.views.find(v=>v.label===label),bv=before?.views.find(v=>v.label===label);
      gate(`A3 ${prefix}${label}`,!!v&&v.clearRatio>=.95&&v.aimDeg<=1&&v.pitchFrac>=.05,{clearRatio:v?.clearRatio,pitchFrac:v?.pitchFrac,aimDeg:v?.aimDeg,potential:v?.potential,clear:v?.clear});
      gate(`A2 ${prefix}${label} near/visibility`,!!v&&v.pre.near===.08&&v.actualRenderNear===.08&&v.afterRenderNear===.3&&v.pre.localVisible===false&&v.opaqueSelfHits===0&&v.nearClearance.clear,{near:v?.pre.near,renderNear:v?.actualRenderNear,afterRenderNear:v?.afterRenderNear,nearClearance:v?.nearClearance,hiddenSelfHits:v?.hiddenSelfHits});
      gate(`A3 ${prefix}${label} hidden-self cross-check`,v?.hiddenSelfCrossCheck?.exact===true,{rays:v?.hiddenSelfCrossCheck?.rays});
      gate(`A0 ${prefix}${label} stadium buffers/materials`,!!bv&&!!v&&JSON.stringify(bv.bufferHashes)===JSON.stringify(v.bufferHashes));
      const image=decodePng(path.join(out,'head',prefix+label+'.png'));
      gate(`A2 ${prefix}${label} PNG size`,image.w===(row.profile==='phone'?1170:1920)&&image.h===(row.profile==='phone'?2532:1080));
      gate(`A2 ${prefix}${label} button`,!!v?.ui&&!v.ui.hidden&&v.ui.bounds.width>=44&&v.ui.bounds.height>=44&&v.ui.contrast>=4.5,{ui:v?.ui});
    }
    for(const label of ['street','W-column-standing','W-mid-standing','pitch-to-W']){
      const bv=before?.views.find(v=>v.label===label),hv=row.views.find(v=>v.label===label),rv=again?.views.find(v=>v.label===label);
      const pixels=bv&&hv?pixelDiff(path.join(out,'base',prefix+label+'.png'),path.join(out,'head',prefix+label+'.png')):null;
      gate(`A4 ${prefix}${label} BASE/HEAD`,!!bv&&!!hv&&JSON.stringify(bv.pre)===JSON.stringify(hv.pre)&&pixels?.differingBytes===0,{stateEqual:!!bv&&!!hv&&JSON.stringify(bv.pre)===JSON.stringify(hv.pre),pixels});
      const control=bv&&rv?pixelDiff(path.join(out,'base',prefix+label+'.png'),path.join(out,'base-repeat',prefix+label+'.png')):null;
      gate(`A4 ${prefix}${label} BASE/BASE`,!!bv&&!!rv&&JSON.stringify(bv.pre)===JSON.stringify(rv.pre)&&control?.differingBytes===0,{stateEqual:!!bv&&!!rv&&JSON.stringify(bv.pre)===JSON.stringify(rv.pre),pixels:control});
    }
    const tp=row.views.find(v=>v.label==='W-centre-TP'),baseTp=before?.views.find(v=>v.label==='W-centre-TP');
    gate(`A4 ${prefix}seated TP chase`,!!tp&&!!baseTp&&JSON.stringify(tp.pre)===JSON.stringify(baseTp.pre));
    for(const scenario of ['street','W-centre','W-column']){
      const bb=before?.perf.filter(p=>p.label.startsWith(scenario+'-')).map(p=>p.p95)||[],hh=row.perf.filter(p=>p.label.startsWith(scenario+'-')).map(p=>p.p95);
      const median=a=>a.slice().sort((a,b)=>a-b)[1],B=median(bb),H=median(hh),noise=Math.max(...bb.map(n=>Math.abs(n-B)));
      gate(`A5 ${prefix}${scenario} diagnostic frame CPU (not acceptance)`,false,{status:'NOT RUN',B,H,noise,delta:H-B,diagnosticWithinThreshold:bb.length===3&&hh.length===3&&H-B<=noise&&H-B<=Math.max(.2,.05*B)});
    }
    gate(`A5 ${prefix}20-cycle resources`,row.cycles?.count===20&&Object.values(row.cycles.growth).every(n=>n<=0),{cycles:row.cycles});
  }
  const final={};
  for(const [file,hash]of Object.entries(preflight.hashes)){const actual=sha(fs.readFileSync(path.join(runtimeRoot,file)));if(actual!==hash)final[file]={base:hash,head:actual};}
  const traffic={unchanged:Object.keys(final).length===0,base:preflight.trafficHash,head:Object.keys(final).length?null:preflight.trafficHash,differences:final};write('traffic-final.json',traffic);
  gate('TRAFFIC_GATE: UNCHANGED',traffic.unchanged);
  // Fail closed: these acceptance items are deliberately not inferred from the
  // subset collected above. The camera->frame interval in raw perf is NOT
  // exclusive updateCamera CPU, and phase-wide repeats are NOT paired repeats.
  missing.push('A2 native T0/T2 and NW/SE smoke','A3 explicit near-plane look grid (enclosing swept sphere is recorded)','A4 RB-cut/exterior/bench/chess/moto/drone/lmproc-off complete controls','A4 native FIRST return-frame parity','A5 paired quiet repeats and exclusive camera CPU','A5 outside +0 calls/tris/resources across all controls');
  for(const item of missing)gate(item,false,{status:'NOT RUN'});
  const result={base,gates,requiredMissing:missing,ok:gates.every(g=>g.pass)};write('compare.json',result);
  console.log(JSON.stringify({ok:result.ok,passed:gates.filter(g=>g.pass).length,failed:gates.filter(g=>!g.pass).length,requiredMissing:missing}));
  if(!result.ok)process.exitCode=1;
}
function command(cmd,argv,log,seconds=300,env={}) {
  return new Promise((resolve,reject)=>{
    const fd=fs.openSync(log,'w');
    const child=spawn(process.execPath,[out+'/deadline.mjs',String(seconds),cmd,...argv],{cwd:repo,stdio:['ignore',fd,fd],env:{...process.env,...env}});
    child.once('error',reject);child.once('exit',code=>{fs.closeSync(fd);resolve({cmd,argv,code,log});});
  });
}
if(phase==='compare')compare();
else {
  const {acquireGpu,gpuChromeArgs}=await import(pathToFileURL(runtimeRoot+'/tools/qa/gpulock.mjs'));
  const {PW_URL}=await import(pathToFileURL(runtimeRoot+'/tools/qa/pw.mjs'));
  const {chromium}=await import(PW_URL);
  const {bootTestServer}=await import(pathToFileURL(repo+'/server/test/helpers/client.mjs'));
  let release,browser,web,game;
  process.once('SIGTERM',async()=>{try{await browser?.close();if(game)await game.app.stop();await web?.close();}finally{release?.();process.exit(124);}});
  const report={phase,repo,base,started:new Date().toISOString(),ok:false};
  try {
    assert.equal(execFileSync('git',['rev-parse',phase==='base'?'HEAD':base],{cwd:repo,encoding:'utf8',timeout:30000}).trim(),base);
    if(phase!=='diag')await freeze();
    if(phase==='diag')report.admission='delegated to tools/diag.mjs via openGame';
    else{release=await acquireGpu('LTSTADFP2b '+phase+' native Metal',1200000);report.admission='acquired';}
    write(phase+'-run.json',report);
    web=await staticServer(repo,out,runtimeRoot);game=await bootTestServer({INVITE_REQUIRED:'false',DATA_DIR:out+'/'+phase+'-data'});
    if(phase==='diag'){
      report.commands=[];
      for(const quality of ['full','lite'])report.commands.push(await command(process.execPath,['tools/diag.mjs','--port',String(web.port),'--quality',quality,'--server',game.game],out+'/diag-'+quality+'.log',300));
      report.ok=report.commands.every(c=>c.code===0);
    }else{
      browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
      const browserSession=await browser.newBrowserCDPSession();const info=await browserSession.send('SystemInfo.getProcessInfo');
      report.ownedProcesses=info.processInfo.map(p=>{let start='',cwd='',ppid='';try{start=execFileSync('/bin/ps',['-p',String(p.id),'-o','lstart='],{encoding:'utf8',timeout:5000}).trim();ppid=execFileSync('/bin/ps',['-p',String(p.id),'-o','ppid='],{encoding:'utf8',timeout:5000}).trim();cwd=execFileSync('/usr/sbin/lsof',['-a','-p',String(p.id),'-d','cwd','-Fn'],{encoding:'utf8',timeout:5000}).split('\n').find(l=>l.startsWith('n'))?.slice(1)||'';}catch{}return{pid:p.id,type:p.type,ppid,start,cwd};});
      const {collect}=await import('./browser.mjs');report.rows=await collect(browser,web,game,{phase,out});report.ok=report.rows.every(r=>r.ok);
    }
  }catch(error){report.error=error.stack;console.error('LTSTADFP_RUN_FAIL '+error.message);}
  finally {
    await browser?.close();if(game)await game.app.stop();await web?.close();release?.();report.finished=new Date().toISOString();report.cleaned=true;write(phase+'-run.json',report);
  }
  if(!report.ok)process.exitCode=1;
}
