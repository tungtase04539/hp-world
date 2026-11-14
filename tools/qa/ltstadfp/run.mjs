// LTSTADFP2b: explicit repository/output/base pins, one leased Metal browser,
// port-zero servers and finally cleanup. No installation or asset extraction.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {inflateSync,gzipSync,gunzipSync} from 'node:zlib';
import {staticServer} from './static.mjs';
const args=process.argv.slice(2),get=(key,fallback)=>{const at=args.indexOf('--'+key);return at<0?fallback:args[at+1];};
const phase=get('phase','head'),repo=path.resolve(get('repo','.')),out=path.resolve(get('out','.')),base=get('base','897334416e5a119990a8d365082e4b02f1c7e7d1');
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
const controls=['street','W-column-standing','W-mid-standing','pitch-to-W','RB-boom','bench-standing','bench-seated','chess-table','motorbike','drone','lmproc-off'];
const firstReturns=['W-centre-TP-first','W-stand-first'];
const read=name=>JSON.parse(fs.readFileSync(path.join(out,name+'.json')));
function calibrate(){
  const phases=['base','base-repeat','base-third'],runs=phases.map(read),rows=[];
  fs.mkdirSync(path.join(out,'parity-budget'),{recursive:true});
  for(const row of runs[0].rows)for(const label of [...controls,...firstReturns]){
    const scene=firstReturns.includes(label),prefix=`T${row.tier}-${row.profile}-${label}`,suffix=scene?'-scene.png':'.png';
    const samples=phases.map(p=>decodePng(path.join(out,p,prefix+suffix))),values=runs.map(r=>r.rows.find(q=>q.tier===row.tier&&q.profile===row.profile)?.views.find(v=>v.label===label));
    const floor=Buffer.alloc(samples[0].w*samples[0].h),pairs=[];
    for(let a=0;a<samples.length;a++)for(let b=a+1;b<samples.length;b++){
      let differingBytes=0,maxDelta=0;
      for(let i=0;i<samples[a].rgba.length;i++){const d=Math.abs(samples[a].rgba[i]-samples[b].rgba[i]);if(d)differingBytes++;maxDelta=Math.max(maxDelta,d);floor[i>>2]=Math.max(floor[i>>2],d);}
      pairs.push({a:phases[a],b:phases[b],differingBytes,maxDelta});
    }
    const stateEqual=values.every(v=>v&&JSON.stringify(v.pre)===JSON.stringify(values[0].pre)&&JSON.stringify(v.state)===JSON.stringify(values[0].state));
    const budget={tier:row.tier,profile:row.profile,label,scene,width:samples[0].w,height:samples[0].h,pairs,stateEqual,maxDifferingBytes:Math.max(...pairs.map(p=>p.differingBytes)),maxDelta:Math.max(...pairs.map(p=>p.maxDelta)),floorSha256:sha(floor),sourcePngHashes:samples.map(s=>s.pngSha256)};
    fs.writeFileSync(path.join(out,'parity-budget',prefix+'.gz'),gzipSync(floor));rows.push(budget);
  }
  const result={base,phases,frozenAt:new Date().toISOString(),method:'Three independent BASE boots. Maximum raw differing-byte count and per-pixel maximum absolute channel delta across their three pairs. Diagnostic second compositor captures are excluded: repeated capture of the non-preserved WebGL surface is not a new controlled render. No HEAD pixels contribute.',rows,ok:rows.length===52&&rows.every(r=>r.stateEqual)};
  write('parity-budget.json',result);console.log(JSON.stringify({ok:result.ok,rows:rows.length,nonExact:rows.filter(r=>r.maxDifferingBytes).map(r=>({tier:r.tier,profile:r.profile,label:r.label,bytes:r.maxDifferingBytes,max:r.maxDelta}))}));if(!result.ok)process.exitCode=1;
}
function compare() {
  const b=read('base'),h=read('head'),gates=[],missing=[];
  const gate=(name,pass,detail={})=>gates.push({gate:name,pass:!!pass,...detail});
  const optional=name=>{try{return read(name);}catch{missing.push(name);return null;}};
  const preflight=read('preflight'),budget=optional('parity-budget'),paired=optional('paired'),smoke=optional('smoke');
  gate('A0 contracts/ownership',preflight.contracts.every(c=>c.pass)&&preflight.ownership.disjoint);
  gate('A0 stadium freeze',fs.readFileSync(out+'/base-stadium-freeze.json','utf8')===fs.readFileSync(out+'/head-stadium-freeze.json','utf8'));
  gate('A2 four complete profiles / zero JS errors',b.ok&&h.ok&&h.rows.length===4,{base:b.ok,head:h.ok});
  gate('A4 independent BASE calibration frozen before HEAD',budget?.ok&&Date.parse(budget.frozenAt)<=Date.parse(read('head-run').started),{frozenAt:budget?.frozenAt,headStarted:read('head-run').started});
  for(const row of h.rows){
    const before=b.rows.find(r=>r.tier===row.tier&&r.profile===row.profile),prefix=`T${row.tier}-${row.profile}-`;
    gate('A2 '+prefix+'native renderer',row.info?.tier===row.tier&&/Metal/.test(row.info?.renderer)&&!row.errors?.length&&!row.offErrors?.length);
    for(const label of ['W-top-centre','W-top-column']){
      const v=row.views.find(v=>v.label===label),bv=before?.views.find(v=>v.label===label);
      gate('A3 '+prefix+label,!!v&&v.clearRatio>=.95&&v.aimDeg<=1&&v.pitchFrac>=.05,{clearRatio:v?.clearRatio,potential:v?.potential,clear:v?.clear,pitchFrac:v?.pitchFrac,aimDeg:v?.aimDeg});
      gate('A2 '+prefix+label+' near/self',v?.pre.near===.08&&v.actualRenderNear===.08&&v.afterRenderNear===.3&&v.pre.localVisible===false&&v.opaqueSelfHits===0&&v.hiddenSelfCrossCheck?.exact);
      gate('A3 '+prefix+label+' look grid and swept bound',v?.nearClearance.lookGrid?.length===403&&v.nearClearance.lookGrid.every(p=>p.clear)&&v.nearClearance.sweptSeparation>0,{separation:v?.nearClearance.sweptSeparation});
      gate('A0 '+prefix+label+' stadium buffers/materials',bv&&v&&JSON.stringify(bv.bufferHashes)===JSON.stringify(v.bufferHashes));
      const png=decodePng(path.join(out,'head',prefix+label+'.png'));
      gate('A2 '+prefix+label+' PNG dimensions',png.w===(row.profile==='phone'?1170:1920)&&png.h===(row.profile==='phone'?2532:1080));
      gate('A2 '+prefix+label+' button',v?.ui&&!v.ui.hidden&&v.ui.bounds.width>=44&&v.ui.bounds.height>=44&&v.ui.contrast>=4.5,{ui:v?.ui});
    }
    const night=row.views.find(v=>v.label==='W-centre-night'),touch=row.views.find(v=>v.label==='E-button-TP'),en=row.views.find(v=>v.label==='E-button-en');
    gate('A2 '+prefix+'21:00 contrast',night?.ui?.contrast>=4.5&&night.pre.near===.08,{contrast:night?.ui?.contrast});
    gate('A2 '+prefix+'touch/keyboard vi/en',touch?.pre.near===.3&&touch.ui?.pressed==='false'&&en?.pre.near===.08&&en.ui?.label==='Third-person view');
    for(const label of [...controls,...firstReturns]){
      const bv=before?.views.find(v=>v.label===label),hv=row.views.find(v=>v.label===label),cal=budget?.rows.find(v=>v.tier===row.tier&&v.profile===row.profile&&v.label===label),stem=prefix+label,suffix=firstReturns.includes(label)?'-scene.png':'.png';
      let pixels=null,overTolerance=null;
      if(bv&&hv&&cal){
        pixels=pixelDiff(path.join(out,'base',stem+suffix),path.join(out,'head',stem+suffix));
        const A=decodePng(path.join(out,'base',stem+suffix)),H=decodePng(path.join(out,'head',stem+suffix)),floor=gunzipSync(fs.readFileSync(path.join(out,'parity-budget',stem+'.gz')));overTolerance=0;
        for(let i=0;i<A.rgba.length;i++)if(Math.abs(A.rgba[i]-H.rgba[i])>floor[i>>2])overTolerance++;
      }
      const stateEqual=!!bv&&!!hv&&JSON.stringify(bv.pre)===JSON.stringify(hv.pre)&&JSON.stringify(bv.state)===JSON.stringify(hv.state);
      gate('A4 '+stem,stateEqual&&pixels&&cal?.stateEqual&&pixels.differingBytes<=cal.maxDifferingBytes&&overTolerance===0,{stateEqual,pixels,baseBaseBytes:cal?.maxDifferingBytes,baseBaseMax:cal?.maxDelta,overTolerance,exact:pixels?.differingBytes===0});
      if(controls.includes(label))gate('A5 '+stem+' outside counts/resources',!!bv&&!!hv&&hv.render.calls<=bv.render.calls&&hv.render.triangles<=bv.render.triangles&&Object.keys(bv.resources).every(k=>hv.resources[k]<=bv.resources[k]),{criterion:'no additional calls, triangles or resources (+0 maximum)',baseRender:bv?.render,headRender:hv?.render,baseResources:bv?.resources,headResources:hv?.resources});
      else gate('A4 '+stem+' FIRST restore',hv?.pre.near===.3&&hv.afterRenderNear===.3&&hv.pre.localVisible===true);
    }
    gate('A5 '+prefix+'20 native init/dispose cycles',row.cycles?.count===20&&row.cycles.lifecycle?.ran&&Object.values(row.cycles.growth).every(n=>n<=0),{cycles:row.cycles&&{count:row.cycles.count,before:row.cycles.before,after:row.cycles.after,growth:row.cycles.growth,newGeometry:row.cycles.newGeometry}});
  }
  gate('A2 T0/T2 W/NW/SE native smoke',smoke?.ok&&smoke.rows.length===2&&smoke.rows.every(r=>r.ok&&r.views.length===3),{rows:smoke?.rows.map(r=>({tier:r.tier,ok:r.ok,error:r.error}))});
  gate('A5 paired quiet MEASURE=1',paired?.ok&&paired.rows.length===4&&paired.rows.every(r=>r.ok&&r.scenarios.length===3),{rows:paired?.rows.map(r=>({tier:r.tier,profile:r.profile,ok:r.ok,error:r.error,scenarios:r.scenarios.map(s=>({scenario:s.scenario,ok:s.ok,metrics:s.attempts.at(-1)?.metrics,countsPass:s.attempts.at(-1)?.countsPass}))}))});
  const differences={};for(const[file,hash]of Object.entries(preflight.hashes)){const actual=sha(fs.readFileSync(path.join(runtimeRoot,file)));if(actual!==hash)differences[file]={base:hash,head:actual};}
  const traffic={unchanged:!Object.keys(differences).length,base:preflight.trafficHash,head:!Object.keys(differences).length?preflight.trafficHash:null,differences};write('traffic-final.json',traffic);gate('TRAFFIC_GATE: UNCHANGED',traffic.unchanged);
  const result={base,gates,requiredMissing:missing,ok:gates.every(g=>g.pass)};write('compare.json',result);console.log(JSON.stringify({ok:result.ok,pass:gates.filter(g=>g.pass).length,fail:gates.filter(g=>!g.pass).map(g=>g.gate),missing}));if(!result.ok)process.exitCode=1;
}
function command(cmd,argv,log,seconds=300,env={}) {
  return new Promise((resolve,reject)=>{
    const fd=fs.openSync(log,'w');
    const child=spawn(process.execPath,[out+'/deadline.mjs',String(seconds),cmd,...argv],{cwd:repo,stdio:['ignore',fd,fd],env:{...process.env,...env}});
    child.once('error',reject);child.once('exit',code=>{fs.closeSync(fd);resolve({cmd,argv,code,log});});
  });
}
if(phase==='compare')compare();
else if(phase==='calibrate')calibrate();
else {
  const {acquireGpu,gpuChromeArgs}=await import(pathToFileURL(runtimeRoot+'/tools/qa/gpulock.mjs'));
  const {PW_URL}=await import(pathToFileURL(runtimeRoot+'/tools/qa/pw.mjs'));
  const {chromium}=await import(PW_URL);
  const {bootTestServer}=await import(pathToFileURL(repo+'/server/test/helpers/client.mjs'));
  let release,browser,web,baseWeb,game;
  process.once('SIGTERM',async()=>{try{await browser?.close();if(game)await game.app.stop();await web?.close();await baseWeb?.close();}finally{release?.();process.exit(124);}});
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
      const {collect,collectPaired,collectSmoke}=await import('./browser.mjs');
      const options={phase,out,tiers:get('tiers','1,3').split(',').map(Number),profiles:get('profiles','pc,phone').split(','),measure:process.env.MEASURE==='1'};
      if(phase==='paired'){
        assert.equal(process.env.MEASURE,'1','paired acceptance requires MEASURE=1');
        baseWeb=await staticServer(path.resolve(get('base-tree',out+'/baseline-tree')),out,runtimeRoot);
        report.rows=await collectPaired(browser,baseWeb,web,game,options);
      }else if(phase==='smoke')report.rows=await collectSmoke(browser,web,game,options);
      else report.rows=await collect(browser,web,game,options);
      report.ok=report.rows.every(r=>r.ok);
    }
  }catch(error){report.error=error.stack;console.error('LTSTADFP_RUN_FAIL '+error.message);}
  finally {
    await browser?.close();if(game)await game.app.stop();await web?.close();await baseWeb?.close();release?.();report.finished=new Date().toISOString();report.cleaned=true;write(phase+'-run.json',report);
  }
  if(!report.ok)process.exitCode=1;
}
