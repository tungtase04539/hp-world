// Capture only clean sets, holdouts and camera-space registration. The deliverable
// reads its actor pixels from the approved performance and its set pixels from G.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {edit} from './post_cut.mjs';
import {session,sharedRoot,ffmpeg,here} from './session.mjs';

const old=process.argv.includes('--source-set');
const night=process.argv.includes('--night-plates');
const data=path.resolve('E/ep3'),out=path.join(data,old?'source-sets':night?'g-sets-night':'g-sets');
const takes=path.join(data,'takes'),revision='e575d408f2437135ca8c08ccea98d34ef5f4a406';
const root=path.join(sharedRoot,'promo/hen/ep3'),timeline=JSON.parse(fs.readFileSync(path.join(root,'timeline.json')));
const names=new Set(['arrival','children','grand','scratch','trapped','bread','stepBite','turn','wave','realize','wait','smile','together','lane','watch','farewell']);
const parent='432bb45f1819809dcbaa1fda86a3c39254cd3784';
const historic=name=>execFileSync('git',['show',parent+':tools/promo/hen/'+name],{encoding:'utf8'});
const editCut=old?(await import('data:text/javascript;base64,'+Buffer.from(historic('post_cut.mjs')).toString('base64'))).edit:edit;
const {shots}=editCut(timeline);
const selection=process.argv.find(arg=>arg.startsWith('--shots='))?.slice(8).split(',');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(takes,{recursive:true});
const pcm=execFileSync(ffmpeg,['-v','error','-i',path.join(root,'mix.wav'),'-af','highpass=f=200,lowpass=f=3100','-ac','1','-ar','12000','-f','s16le','-'],{maxBuffer:8*1024*1024});
function voice(f){
  if(!timeline.vo.some(([id,a,b])=>['a07','e22'].includes(id)&&f/30>=a&&f/30<b))return 0;
  let sum=0;for(let j=0;j<400;j++)sum+=(pcm.readInt16LE(2*(400*f+j))/32768)**2;
  return Math.max(0,Math.min(1,(10*Math.log10(sum/400+1e-12)+43)/32));
}
function replaceOnce(src,a,b){
  if(src.split(a).length!==2)throw Error('Sai phiên bản cảnh ở '+a);
  return src.replace(a,b);
}
await session(1080,1920,new Set(),async(page,gpu,errors)=>{
  await page.route('**/__hen/*.mjs',async route=>{
    const file=path.basename(new URL(route.request().url()).pathname);
    if(file==='post_layers.mjs'||(!old&&file!=='post_stage.mjs'))return route.fallback();
    let src=old?historic(file):fs.readFileSync(path.join(here,file),'utf8');
    if(file==='post_stage.mjs'){
      src="import {actorLayers} from './post_layers.mjs';\n"+src;
      if(old){
        src=replaceOnce(src,'actors.hen=await loadHen(descriptor,soleSet);','');
        src=replaceOnce(src,'settings=shotSetup(s,site,floor);', "settings=shotSetup(s,site,floor);settings.cast=settings.cast.filter(id=>id!=='hen');settings.props=settings.props.filter(id=>id!=='bread');");
        src=replaceOnce(src,"props.crumbs.visible=shot.name==='stepBite'","props.crumbs.visible=false&&shot.name==='stepBite'");
      }else{
        // All unchanged takes still supply the original actors' per-frame yaw.
        src=replaceOnce(src,'r.setRenderTarget(null);r.render(stage,c);\n  const crop=compose(f)', 'r.setRenderTarget(null);if(!window.metricsOnly)r.render(stage,c);\n  const crop=window.metricsOnly?framing(f):compose(f)');
        src=replaceOnce(src,'stillPlate(spillPlate);','if(!window.metricsOnly)stillPlate(spillPlate);');
      }
      src+=`\nexport function takeLayers(f){
        const mark=marks(shot,f,events,site).hen;
        const crop=${old?'compose(f)':'framing(f)'};
        return actorLayers({renderer:r,camera:c,stage,settings,ctx,W,H,mark,ground:floor(mark.x,mark.z),crop,compose,f,actors,props,legacy:${old}});
      }`;
    }
    return route.fulfill({contentType:'text/javascript',body:src});
  });
  const city=await page.evaluate(async({timeline,old})=>{
    window.post=await import('/__hen/post_stage.mjs');
    return old?post.init(null,timeline):post.init(timeline);
  },{timeline,old});
  if(!old)fs.writeFileSync(path.join(takes,'city.json'),JSON.stringify({...gpu,...city}));
  for(const s of shots){
    if(s.source||old&&!names.has(s.name)||selection&&!selection.includes(s.name))continue;
    const dest=path.join(out,s.name),record=path.join(dest,'take.json.gz');
    if(fs.existsSync(record))continue;
    fs.mkdirSync(dest,{recursive:true});
    console.log(old?'Nguồn':'G',s.name,s.start,s.end);
    const layers=names.has(s.name);
    const camera=await page.evaluate(async({s,layers})=>{
      window.metricsOnly=!layers;
      const camera=await post.prepare(s,false,true);post.startTake();return camera;
    },{s,layers});
    const frames=[];let prev;
    for(let f=s.start;f<s.end;f+=4){
      const block=Array.from({length:Math.min(4,s.end-f)},(_,i)=>[f+i,voice(f+i)]);
      const batch=await page.evaluate(({block,layers})=>block.map(([f,v])=>{
        const {metrics,headings}=post.expose(f,v);
        return {metrics,heading:btoa(String.fromCharCode(...new Uint8Array(headings.buffer))),layer:layers?post.takeLayers(f):null};
      }),{block,layers});
      for(const {metrics,heading,layer} of batch){
        if(heading!==prev){metrics.crowd=heading;prev=heading;}
        if(layer){
          const {clean,mask,...registration}=layer;metrics.layer=registration;
          if(clean)fs.writeFileSync(path.join(dest,metrics.f+'.png'),Buffer.from(clean,'base64'));
          if(mask)fs.writeFileSync(path.join(dest,metrics.f+'-hold.png'),Buffer.from(mask,'base64'));
        }
        frames.push(metrics);
      }
    }
    if(errors.length)throw Error(errors.join('\n'));
    const bytes=gzipSync(JSON.stringify({...s,camera,frames}));
    fs.writeFileSync(record,bytes);
    if(!old)fs.writeFileSync(path.join(takes,s.name+'.json.gz'),bytes);
  }
},{build:path.resolve('E/live'),revision,flags:{gfx2:'light',qaProfile:'T3'}});
process.exit(0);
