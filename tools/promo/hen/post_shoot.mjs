import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {session,actorDir,sharedRoot,ffmpeg} from './session.mjs';
import {readHandoff} from './handoff.mjs';
import {edit} from './post_cut.mjs';
import {openEncoder,buildFfmpegArgs} from '../ffmpeg.mjs';

const inputs=path.join(sharedRoot,'promo/hen/ep3'), timeline=JSON.parse(fs.readFileSync(path.join(inputs,'timeline.json')));
const {shots,events}=edit(timeline);
const master=process.argv.includes('--master'),select=process.argv.find(s=>s.startsWith('--shots='))?.slice(8).split(',');
const setPlate=process.argv.includes('--set-plate');
const reference=process.argv.includes('--light-reference');
const refDir=path.resolve('E/ep3/fire-reference');
const W=master||reference?1080:360,H=master||reference?1920:640,dir=master?path.resolve('E/ep3',setPlate?'sets':'takes'):reference?refDir:path.resolve('E/ep3/proofs');
const build=path.resolve('E/live'),revision=JSON.parse(fs.readFileSync(build+'/version.json')).sha;
if(revision!==execFileSync('git',['rev-parse','hotfix/rel2-live'],{encoding:'utf8'}).trim())throw Error('Bản dựng chưa khớp hotfix');
fs.mkdirSync(dir,{recursive:true});
if(reference)fs.mkdirSync(refDir,{recursive:true});
const shotsToFilm=shots.filter(s=>!s.source&&(!reference||s.name==='fireworks')&&(!select||select.includes(s.name))&&!(master&&process.argv.includes('--resume')&&
  fs.existsSync(path.join(dir,s.name+'.mp4'))&&fs.existsSync(path.join(dir,s.name+'.json.gz'))));
if(!shotsToFilm.length)process.exit(0);
const pcm=execFileSync(ffmpeg,['-v','error','-i',path.join(inputs,'mix.wav'),'-af','highpass=f=200,lowpass=f=3100','-ac','1','-ar','12000','-f','s16le','-'],{maxBuffer:8*1024*1024});
function voice(f){const at=f*400;let e=0;
  for(let j=0;j<400;j++)e+=(pcm.readInt16LE((at+j)*2)/32768)**2;
  const audible=timeline.vo.some(([id,a,b])=>['a07','e22'].includes(id)&&f/30>=a&&f/30<b);
  return audible?Math.max(0,Math.min(1,(10*Math.log10(e/400+1e-12)+43)/32)):0;
}
const castFiles=new Set();
await session(W,H,castFiles,async(page,gpu,errors)=>{
  await page.exposeFunction('postHenDescriptor',()=>{
    const hero=readHandoff(actorDir);
    for(const file of hero.files)castFiles.add(file);
    return hero;
  });
  page.on('console',msg=>{if(msg.type()==='error'&&/WebGL|Shader/.test(msg.text()))console.error(msg.text().slice(0,800));});
  await page.evaluate(async timeline=>{
    window.post=await import('/__hen/post_stage.mjs');window.postMeta=await post.init(timeline);
  },timeline);
  const meta=await page.evaluate(()=>postMeta);
  fs.writeFileSync(path.join(dir,'city.json'),JSON.stringify({...gpu,...meta},null,2));
  let sink;
    for(const s of shotsToFilm){
      const start=Date.now(),name=path.join(dir,s.name);console.log('Quay',s.name,s.start,s.end);
      const camera=await page.evaluate(async({s,setPlate})=>{const r=await post.prepare(s,setPlate);post.startTake();return r;},{s,setPlate});
      const review=[56,1317,2922,3941,4070,4221];
      const frames=master?Array.from({length:s.end-s.start},(_,i)=>s.start+i):[...new Set([s.start,Math.floor((s.start+s.end)/2),s.end-1,...[...Object.values(events),...review].filter(f=>f>=s.start&&f<s.end)])].sort((a,b)=>a-b);
      const records=[];let prev=null;
      const isolateGrandfather=setPlate&&s.name==='together';
      if(isolateGrandfather)fs.mkdirSync(path.join(dir,'grandfather'),{recursive:true});
      if(master){
        const args=buildFfmpegArgs({width:W,height:H,fps:30,crf:15,preset:'veryfast',out:name+'.partial.mp4'});
        args.splice(-1,0,'-video_track_timescale','15360');
        sink=openEncoder(args,{bin:ffmpeg});
      }
      try{
        for(let j=0;j<frames.length;j+=master?3:1){
          const result=await page.evaluate(async({pairs,isolateGrandfather,reference})=>{
            const out=[];
            for(const [f,v] of pairs){
              const {metrics,headings}=post.expose(f,v);
              const bytes=new Uint8Array(headings.buffer);
              const yaw=btoa(String.fromCharCode(...bytes));
              out.push({metrics,yaw,still:post.still(),mask:isolateGrandfather?post.grandfatherMask(f):null,unlit:reference&&[3891,3941,3954,4017].includes(f)?post.unlitFireworks(f):null});
            }return out;
          },{pairs:frames.slice(j,j+(master?3:1)).map(f=>[f,voice(f)]),isolateGrandfather,reference});
          for(const {metrics,yaw,still,mask,unlit} of result){
            if(yaw!==prev){metrics.crowd=yaw;prev=yaw;}
            records.push(metrics);const png=Buffer.from(still,'base64');
            if(mask)fs.writeFileSync(path.join(dir,'grandfather',metrics.f+'.png'),Buffer.from(mask,'base64'));
            if(unlit){
              const base=path.join(refDir,s.name+'-'+metrics.f);
              fs.writeFileSync(base+'.png',png);fs.writeFileSync(base+'-unlit.png',Buffer.from(unlit,'base64'));
            }
            if(sink)await sink.write(png);else fs.writeFileSync(name+'-'+metrics.f+'.png',png);
          }
        }
      }finally{if(sink){await sink.finish();sink=null;}}
      if(errors.length)throw Error(errors.join('\n'));
      if(master)fs.renameSync(name+'.partial.mp4',name+'.mp4');
      fs.writeFileSync(name+'.json.gz',gzipSync(JSON.stringify({...s,camera,frames:records})));
      console.log('Xong',s.name,records.length,((Date.now()-start)/1000).toFixed(1)+'s');
    }
},{build,revision,flags:{gfx2:'light',qaProfile:'T3'}});
