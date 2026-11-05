import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {conditionToHook} from '../../../tools/qa/gfx/golden_lib.mjs';
import {abba,CSV_HEADER,csvRow} from '../../../tools/qa/gfx/perf_gate_lib.mjs';
import {evaluateWindow} from '../../../tools/qa/gfx/xb10_perf_golden.mjs';
function tinyPng(width=1,height=1){
  const chunk=(t,d)=>{const b=Buffer.alloc(d.length+12);b.writeUInt32BE(d.length);b.write(t,4);d.copy(b,8);let crc=0xffffffff;for(const c of b.subarray(4,-4)){crc^=c;for(let i=0;i<8;i++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}b.writeUInt32BE((crc^0xffffffff)>>>0,b.length-4);return b;};
  const h=Buffer.alloc(13);h.writeUInt32BE(width);h.writeUInt32BE(height,4);h[8]=8;h[9]=2;
  const pixels=Buffer.alloc((width*3+1)*height);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const at=y*(width*3+1)+1+x*3;pixels[at]=(x*19+y*5)%256;pixels[at+1]=(x*7+y*23)%256;pixels[at+2]=(x*13+y*11)%256;}
  return {png:Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))])};
}
export const sha=b=>createHash('sha256').update(b).digest('hex');
export function fixtureBundle({completeCaptures=false}={}) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'xb10-bundle-')),files=[],captures=[];
  function write(rel,value){const bytes=Buffer.isBuffer(value)?value:Buffer.from(typeof value==='string'?value:JSON.stringify(value));fs.mkdirSync(path.dirname(path.join(root,rel)),{recursive:true});fs.writeFileSync(path.join(root,rel),bytes);const record={path:rel,sha256:sha(bytes)};files.push(record);return record;}
  const data=JSON.parse(fs.readFileSync(new URL('./golden_base.json',import.meta.url)));
  if(completeCaptures)for(const preset of Object.values(data.renders))Object.assign(preset,{width:24,height:24,dpr:1});
  const scenes=Buffer.from(JSON.stringify(data)),assets="export const ASSETS_SHA = '"+'b'.repeat(40)+"';\n",look='{"round":1}';
  const candidate={commit:'a'.repeat(40),assetsSha:'b'.repeat(40),scenesSha256:sha(scenes),lookSha256:sha(look)};
  const sourceIdentity=[['js/assets.js',assets],['tools/qa/gfx/golden_scenes.json',scenes],['content/gfx/look.json',look]].map(([source,data])=>({source,...write('source/'+source,data)}));
  const sourceHashes=Object.fromEntries(sourceIdentity.map(f=>[f.source,f.sha256]));
  const png=tinyPng(completeCaptures?24:1,completeCaptures?24:1).png;
  for(const render of ['pc','phone'])for(const label of ['before','new']){
    const dir=label+'-'+render,images=[];
    for(let n=1;n<=8;n++)for(const cond of ['main','variant'])for(const cam of ['walk','bike','high']){
      const file=`C${n}_${cond}_${cam}.png`,r=write(dir+'/'+file,png);
      const condition=JSON.parse(scenes).scenes[n-1].conditions[cond],[h,m]=condition.hour.split(':').map(Number),[,month,day]=condition.date.split('-').map(Number);
      images.push({scene:'C'+n,cond,cam,file,sha256:r.sha256,pass:true,warnings:[],settle:{settled:true,frames:6,stable:3},state:{applied:{sceneId:'C'+n,condKey:cond,camKey:cam,camera:{eye:[n,2,0],target:[n,2,10],fov:62},condition},dayNight:{t:(h*60+m)/1440},trees:{month,day},weather:{state:condition.weather,wetness:condition.wetness??0},queues:{}}});
    }
    const manifest=dir+'/manifest.json';write(manifest,{schema:'hp-golden-run/1',head:candidate.commit,assetsSha:candidate.assetsSha,env:'host',render,label,flags:label==='before'?'gfx2=0':'gfx2=1',tier:render==='pc'?3:1,profile:render==='pc'?'T3':'T2M',gpu:render==='pc'?'Discrete GPU':'Integrated GPU',seed:314159,sourceHashes,...(completeCaptures?{viewport:{width:24,height:24},dpr:1}:{}),images,failures:[],pageErrors:[],consoleErrors:[],requestFailures:[],notFound:[],assetFallback:{count:0}});
    captures.push({render,flags:label==='before'?'gfx2=0':'gfx2=1',manifest});
  }
  const bundle={schema:'hp-xb10-bundle/1',round:1,candidate,sourceIdentity,captures,performance:[],files};
  const rewrite=(rel,value)=>{const item=files.find(f=>f.path===rel);const bytes=Buffer.from(JSON.stringify(value));fs.writeFileSync(path.join(root,rel),bytes);item.sha256=sha(bytes);};
  return {root,bundle,write,rewrite,read:rel=>JSON.parse(fs.readFileSync(path.join(root,rel))),clean:()=>fs.rmSync(root,{recursive:true,force:true})};
}
// Generated in temporary test storage; never represents real host measurements.
export function fixturePerformance(f,{profile='T1',software=false,nullCount=false,legacyOverrun=false}={}) {
  const tier={T3:3,T2:2,T2M:1,T1:1}[profile],render=['T1','T2M'].includes(profile)?'phone':'pc';
  const images=f.read('new-'+render+'/manifest.json').images,sceneData=f.read('source/tools/qa/gfx/golden_scenes.json');
  const identity={...f.bundle.candidate,sourceHashes:Object.fromEntries(f.bundle.sourceIdentity.map(s=>[s.source,s.sha256]))},records=[],csvRows=[];
  for(const run of abba(5))for(const image of images){
    const cell=`${image.scene}_${image.cond}_${image.cam}`,viewport='1920x1080',key=`${run.run}|${run.side}|${viewport}|${cell}`,legacy=legacyOverrun&&run.side==='A';
    const window={n:60,frameP50:8,frameP95:legacy?40:8,frameP99:10,frameMin:6,cpuFrameP50:2,cpuFrameP95:2,cpuRenderP95:1,gpuP50:4,gpuP95:5,callsP95:{main:legacy?900:10,shadow:2,post:1,other:0,total:legacy?903:nullCount&&run.side==='B'&&run.run===1&&cell==='C1_main_walk'?null:13},trisP95:{main:100,shadow:20,post:2,other:0,total:122},programs:4,renderScale:1,renderMP:.2,cap:legacy?30:60};
    const bytes={texMiB:1,geoMiB:1,rtMiB:1,gfx2TexMiB:0,unknownTextures:0,pending:false,measuredAt:5000},memoryAudit={compressedArrayTextures:[],unknownTextures:0};
    const pins=conditionToHook(sceneData.scenes.find(s=>s.id===image.scene).conditions[image.cond]),pose=image.state.applied.camera,gpu=software?'SwiftShader fixture':'Hardware fixture';
    const baseline={programs:4,profile,flags:'gfx2=0',key:`0|A|${viewport}|${cell}`,identity,source:'fixture flag-off completed window'};
    const checked=evaluateWindow(profile,window,bytes,baseline,{software,memoryAudit,profileSource:'qaProfile'});
    const record={key,...run,cell,flags:'gfx2='+(run.side==='A'?0:1),viewport,identity,expectedPins:pins,pose,profile,profileSource:'qaProfile',tier,gpu,settleMs:1800,completed:60,elapsedMs:2000,window,bytes,memoryAudit,baseline,evaluation:checked.evaluation,rows:checked.rows,frameProxy:checked.frameProxy,errors:[],pins:{expected:pins,time:pins.time,date:pins.date,weather:pins.weather,wetness:pins.wetness??0,renderedWetness:pins.wetness??0,camera:{eye:pose.eye,direction:[0,0,1],fov:pose.fov},qualityPin:{pinned:true},dynamics:{traffic:true,npc:true,seed:314159,paused:false},imageClock:false}};
    record.pins.query={gfx2:run.side==='A'?'0':'1',qaProfile:profile,qaTier:String(tier),traffic:'on',aq:'0',cityx:'1',perfstatic:null};
    records.push(record);csvRows.push({schema:5,phase:'abba',...run,GPU:gpu,TIER:tier,profile,viewport,view:cell,valid:software?0:1,calls_total:window.callsP95.total,calls_main:window.callsP95.main,tris_total:window.trisP95.total,programs:4});
  }
  const dir='perf-'+profile,method=software?'software':'host',raw={schema:'hp-xb10-windows/1',method,software,selection:'all',pairs:5,order:abba(5),framesPerView:60,minSettleMs:1800,identities:{A:identity,B:identity},records,servers:{A:{assetFallback:{count:0},notFound:[]},B:{assetFallback:{count:0},notFound:[]}},errors:[]};
  f.write(dir+'/windows.json',raw);f.write(dir+'/perf.csv',CSV_HEADER+'\n'+csvRows.map(csvRow).join('\n')+'\n');f.write(dir+'/summary.json',{schema:5,rows:records.length,software,pairs:5,profile,timingVerdict:null});
  f.bundle.performance.push({profile,method,file:dir+'/perf.csv'});return raw;
}
