// Local test fixtures only. openGame owns the shared GPU lease; native Metal.
// Follow-up art matrix: --visual-only [--crowd-only] [--tiers 3,1] [--profiles pc,phone] --out <remote>.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {openGame} from '../launch.mjs';
import {enterSolo} from '../gfx/perf_gate_lib.mjs';
import {bootTestServer} from '../../../server/test/helpers/client.mjs';
import {guest,post,connectPlayer} from '../../../server/test/core_util.mjs';
import {withN1Gender} from '../../../js/shared/n1.js';
import {S2C} from '../../../js/shared/protocol.js';
import {SPAWNS} from '../../../js/shared/spawns.js';
import {createIdentity} from '../../../js/nq/role/identity.js';
import {createNqIdSync} from '../../../js/nq/netid/sync.js';
const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const args=process.argv.slice(2),value=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
const OUT=path.resolve(value('--out','/Users/macstudio/hp-world-work/jobs-out/NQNAMENETFUFU/remote'));
const BASE_ROOT=path.resolve(value('--base-root',path.join(OUT,'../base')));
const BASE='de5a85eb23a224faed8e066641942ef1d057d213',PIN='0120be106238e95d8db230ce960061a1defa15ec';
const TIERS=value('--tiers','3,1').split(',').map(Number),origin={...SPAWNS[0]};
const STUDENT={role:'student',name:'Đặng Thị Hồng Nhung',khoa:'2024–2027'},ALUMNI={role:'alumni',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'};
const CROWD_ONLY=args.includes('--crowd-only'),VISUAL_ONLY=args.includes('--visual-only')||CROWD_ONLY;
const ENABLED_ONLY=args.includes('--enabled-only');
const PROFILES=value('--profiles','pc,phone').split(',');
const CROWD_LAYOUTS=value('--crowd-layouts','near,distance').split(',');
const LONG_ALUMNI={...ALUMNI,name:'Nguyễn Hoàng Phương Thảo Anh Nguyệt'};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const json=(name,data)=>fs.writeFileSync(path.join(OUT,name),JSON.stringify(data,null,2)+'\n');
fs.mkdirSync(OUT,{recursive:true});
const result={base:VISUAL_ONLY||ENABLED_ONLY?'fec393558b93238d90de2753292c60c30711d38f':BASE,assetPin:PIN,method:'Local HTTP/WS fixtures; shipped identity sync and remote atlas; native Metal through openGame/gpulock; identical asset fallback for BASE/HEAD. Fixture names appear only in requested PNGs, never in QA JSON.',rows:[],visuals:[],crowds:[],modes:[],failures:[]};
const cache=path.join(OUT,'asset-cache');fs.mkdirSync(cache,{recursive:true});
let clientRoot=ROOT;
const manifest=new Map();
function pinned(name){
  let source=name;
  if(/^assets(?:_lite)?\/n2\/nq_/.test(name))source=name.replace(/\/nq_(?:hs|hsw|cn|le)_(male|female)\.glb$/,'/cong_so_$1.glb');
  const file=path.join(cache,source);if(!fs.existsSync(file)){
    try{const bytes=execFileSync('git',['show',PIN+':'+source],{cwd:ROOT,timeout:60000,maxBuffer:256*1024*1024,stdio:['ignore','pipe','ignore']});fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);}
    catch{return null;}
  }
  if(!manifest.has(name)){const bytes=fs.readFileSync(file);manifest.set(name,{request:name,source,pin:PIN,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),standin:source!==name});}
  return file;
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const staticHost=http.createServer((req,res)=>{
  let name;try{name=decodeURIComponent(new URL(req.url,'http://fixture').pathname).replace(/^\//,'');}catch{res.writeHead(400).end();return;}
  if(!name)name='index.html';let file=path.resolve(clientRoot,name);
  if(name.startsWith('.')||/^(?:server|tests|tools|docs|mac-kit)\//.test(name)){res.writeHead(403).end();return;}
  const asset=/^(assets|assets_lite|data)\//.test(name);if(asset)file=path.resolve(ROOT,name);
  if(!(file.startsWith(clientRoot+path.sep)||asset&&file.startsWith(ROOT+path.sep))||name.includes('\0')||!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return;}
  if(!fs.existsSync(file)&&/^(assets|assets_lite)\//.test(name))file=pinned(name);
  if(asset&&file&&fs.existsSync(file)&&fs.statSync(file).isFile()&&!manifest.has(name)){const bytes=fs.readFileSync(file);manifest.set(name,{request:name,source:name,sharedRoot:true,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
  if(!file||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
  if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
});
// Bind an available assigned port; never displace another job's listener.
for(let candidate=18220;candidate<=18239;candidate++){
  try{await new Promise((resolve,reject)=>{
    const failed=error=>{staticHost.off('listening',ready);reject(error);};
    const ready=()=>{staticHost.off('error',failed);resolve();};
    staticHost.once('error',failed);staticHost.once('listening',ready);staticHost.listen(candidate,'127.0.0.1');
  });break;}catch(error){if(error.code!=='EADDRINUSE'||candidate===18239)throw error;}
}
const port=staticHost.address().port;
result.port=port;
const header=a=>({authorization:'Bearer '+a.accessToken});
async function fixture(mode){
  const over={INVITE_REQUIRED:'false',NQ_ID_ENABLED:mode==='on'?'true':'false',ALLOWED_ORIGINS:'http://127.0.0.1:*',QUEST3_ENABLED:'false'};
  if(mode!=='old')return bootTestServer(over);
  const link=path.join(BASE_ROOT,'server/node_modules');if(!fs.existsSync(link))fs.symlinkSync(path.join(ROOT,'server/node_modules'),link,'dir');
  const {bootTestServer:old}=await import(pathToFileURL(path.join(BASE_ROOT,'server/test/helpers/client.mjs')));return old(over);
}
async function account(s,x=origin.x,z=origin.z){
  const bytes=withN1Gender(null,'male'),auth=await guest(s,'KhachPho',{appearance:Buffer.from(bytes).toString('hex')});
  await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[x,z,auth.account.id]);
  return auth;
}
async function actor(s,{x=origin.x+3,z=origin.z,identity=true}={}){
  const auth=await account(s,x,z);await s.app.db.query("UPDATE accounts SET age_band='18+' WHERE id=$1",[auth.account.id]);
  const a=await connectPlayer(s,'KhachPho',{auth});await a.c.op(S2C.SNAPSHOT,5000);
  let sync;const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},events=new EventTarget();
  const local=createIdentity({storage,emit:detail=>events.dispatchEvent(new CustomEvent('hp3d:nq',{detail}))});
  const wire=[];
  const request=async(method='GET',body,path='')=>{
    wire.push({method,path,keys:body?Object.keys(body):[],kind:body?.kind??null});
    const res=await fetch(s.game+'/v1/nq/id'+path,{method,headers:{...header(auth),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const data=await res.json().catch(()=>null);return {ok:res.ok,status:res.status,data};
  };
  if(identity)sync=createNqIdSync({game:{net:{online:true,conn:'live',nqId:request,ra:()=>null}},storage,events,search:'?nq2011=1&nq2011sync=1'});
  return {...a,auth,wire,request,set:v=>{const r=local.set(v);if(!r.ok)throw Error('fixture identity rejected');},clear:()=>local.clear(),async remove(){sync?.dispose();await request('DELETE');},async close(){sync?.dispose();await a.c.close();}};
}
async function boot(s,tier,mode,{nq=true,sync=true,oldClient=false,profile='pc'}={}){
  clientRoot=oldClient?BASE_ROOT:ROOT;const b=await account(s);let g;
  try{
    g=await openGame({port,start:false,quality:tier===1?'lite':'full',seed:201114,captureNetwork:true,blockServiceWorkers:true,
      viewport:profile==='phone'?{width:390,height:844}:{width:1280,height:720},mobile:profile==='phone',deviceScaleFactor:profile==='phone'?3:1,
      extra:`&qaTier=${tier}${nq?'&nq2011=1':''}${sync?'&nq2011sync=1':''}&assetsrc=pages&time=08:00&timefreeze=1&weather=clear&server=${encodeURIComponent(s.game)}`,
      initialStorage:{'hp3d.appearance.v1':JSON.stringify({gender:'male'}),'hp3d.server':s.game,'hp3d.mp.v1':JSON.stringify({[s.game]:{refreshToken:b.refreshToken,account:b.account}})},chromeArgs:['--use-angle=metal'],beforeNavigate:async page=>{
        await page.addInitScript(()=>{
          window.__nqTagCells=new WeakMap();
          const proto=CanvasRenderingContext2D.prototype,fill=proto.fillText,clear=proto.clearRect;
          proto.clearRect=function(x,y,w,h){if(this.canvas.width===1024&&w===256&&h===64){if(!window.__nqTagCells.has(this.canvas))window.__nqTagCells.set(this.canvas,new Map());window.__nqTagCells.get(this.canvas).set(`${x},${y}`,[]);}return clear.call(this,x,y,w,h);};
          proto.fillText=function(value,x,y,...args){
            if(typeof value==='string'&&this.canvas.width===1024){
              const cx=Math.floor(x/256)*256,cy=Math.floor(y/64)*64,key=`${cx},${cy}`,m=this.measureText(value);
              if(/\d{4}–\d{4}/.test(value))window.__nqIdCell={canvas:this.canvas,x:cx,y:cy};
              window.__nqTagCells.get(this.canvas)?.get(key)?.push({x,y,size:Number(/([\d.]+)px/.exec(this.font)?.[1]),width:m.width,left:m.actualBoundingBoxLeft,right:m.actualBoundingBoxRight,asc:m.actualBoundingBoxAscent,desc:m.actualBoundingBoxDescent,color:this.fillStyle,alpha:this.globalAlpha,cohort:/\d{4}–\d{4}/.test(value),ellipsis:value.includes('…'),accents:/[ẤỆ]/u.test(value),primary:value==='#0001'});
            }
            return fill.call(this,value,x,y,...args);
          };
        });
        await page.route('**/*',route=>{const url=new URL(route.request().url());return /^https?:$/.test(url.protocol)&&!['127.0.0.1','localhost'].includes(url.hostname)?route.abort():route.continue();});
      }});
    await g.pg.addLocatorHandler(g.pg.locator('dialog.demo-dialog[open]'),async dialog=>{await dialog.getByRole('button',{name:/^(Đóng|Close)$/}).click();});
    const portrait=g.pg.getByRole('button',{name:/Vẫn chơi màn hình dọc|Continue.*portrait/i});if(await portrait.isVisible())await portrait.click();
    await g.pg.waitForFunction(()=>window.__hp&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
    await g.pg.locator('#appearanceChoice [data-gender="male"]').click();await g.pg.locator('#startBtn').click();
    await g.pg.waitForFunction(()=>window.__hp?.net?.status()?.conn==='live',null,{timeout:60000});
    if(nq)await g.pg.waitForFunction(()=>!!window.__hp?.nq,null,{timeout:30000});
    for(const selector of ['dialog[open]']){const close=g.pg.locator(selector).getByRole('button',{name:/^(Đóng|Close)$/}).first();if(await close.isVisible())await close.click();}
    await g.pg.evaluate(({x,z,visual})=>{window.__hp.teleport(x+(visual?3:0),z,0,.08,7);if(visual)window.__hp.player.group.visible=false;},{...origin,visual:VISUAL_ONLY});await g.pg.waitForTimeout(1500);
    g.identity=await g.pg.evaluate(()=>{const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};});
    if(g.identity.tier!==tier||!/Apple/.test(g.identity.gpu+' '+g.identity.renderer)||/swiftshader|llvmpipe|software/i.test(g.identity.renderer))throw Error('native GPU/tier requirement');
    await g.pg.evaluate(()=>{
      const hp=window.__hp,r=hp.renderer,render=r.render,copy=r.copyTextureToTexture,mesh=hp.scene.getObjectByName('mp_nametags'),after=mesh.onAfterRender;
      window.__nqIdTextures=new Set([mesh.material.map.uuid]);window.__nqIdUploadSources=new Set();window.__nqIdTagDraws=0;
      mesh.onAfterRender=function(...args){window.__nqIdTagDraws++;after?.apply(this,args);};
      r.copyTextureToTexture=function(source,target,...args){
        const out=copy.call(this,source,target,...args);
        if(target===mesh.material.map){
          // A canvas band is a CPU texSubImage2D source. Count an allocation
          // only when Three actually gives that wrapper a WebGL texture.
          window.__nqIdUploadSources.add(source.uuid);
          // get() creates a properties entry; that would make Three select its
          // framebuffer-copy path on the next CPU upload. Check has() first.
          for(const texture of [source,target])if(r.properties.has(texture)&&r.properties.get(texture).__webglTexture)window.__nqIdTextures.add(texture.uuid);
        }
        return out;
      };
      r.render=function(scene,camera,...args){if(scene===hp.scene)window.__nqIdTagDraws=0;const out=render.call(this,scene,camera,...args);if(scene===hp.scene)window.__nqIdFrame={draws:r.info.render.calls,programs:r.info.programs.length,textures:r.info.memory.textures};return out;};
    });
    g.auth=b;return g;
  }catch(e){if(g){await g.pg.screenshot({path:path.join(OUT,`boot-${mode}-t${tier}-failure.png`)}).catch(()=>{});result.failures.push({phase:'boot',mode,tier,pageerrors:g.errors.filter(e=>e.startsWith('pageerror')),failedResponses:g.failedResponses});await g.close();}throw e;}
}
async function until(g,id,hasGiven,hasName,exists=true){
  await g.pg.waitForFunction(({id,hasGiven,hasName,exists})=>{const r=window.__hp.net.avatars()?.nqIdOf?.(id);return exists?!!r&&r.hasGiven===hasGiven&&r.hasName===hasName:!r;},{id,hasGiven,hasName,exists},{timeout:exists?30000:15000});
}
async function frameMs(g){return g.pg.evaluate(async()=>{const samples=[];let previous=performance.now();for(let i=0;i<60;i++){await new Promise(r=>requestAnimationFrame(r));const t=performance.now();samples.push(t-previous);previous=t;}samples.sort((a,b)=>a-b);return {p50:samples[30],p95:samples[57]};});}
async function snapshot(g,id,label){
  await g.pg.waitForTimeout(400);
  const row=await g.pg.evaluate(id=>{
    const hp=window.__hp,mesh=hp.scene.getObjectByName('mp_nametags'),programs=hp.renderer.properties.get(mesh.material).programs;
    const p=mesh.geometry.attributes.position.array,uv=mesh.geometry.attributes.uv.array,quads=mesh.geometry.drawRange.count/6;
    const cards=[];
    for(let q=0;q<quads;q++){
      const j=q*12,k=q*8;if(Math.abs(p[j+7]-p[j+1])<.01)continue;
      const points=[];for(let v=0;v<4;v++){const point=new hp.camera.position.constructor(p[j+v*3],p[j+v*3+1],p[j+v*3+2]).project(hp.camera);points.push({x:(point.x+1)*innerWidth/2,y:(1-point.y)*innerHeight/2});}
      const cx=Math.floor((uv[k]+uv[k+2])*.5*1024/256)*256,cy=Math.round((1-uv[k+5])*1024/64)*64;
      cards.push({x:Math.min(...points.map(p=>p.x)),y:Math.min(...points.map(p=>p.y)),w:Math.max(...points.map(p=>p.x))-Math.min(...points.map(p=>p.x)),h:Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y)),cx,cy,uWidth:(uv[k+2]-uv[k])*1024,ink:window.__nqTagCells.get(mesh.material.map.image)?.get(`${cx},${cy}`)??[]});
    }
    const card=cards.find(card=>card.ink.some(ink=>ink.primary))??cards.at(-1)??null;
    return {identity:hp.net.avatars()?.nqIdOf?.(id)??null,stats:hp.net.avatars()?.stats(),...window.__nqIdFrame,
      viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},card,cards,
      tagResources:{draws:window.__nqIdTagDraws,map:mesh.material.map.uuid,material:mesh.material.uuid,textures:[...window.__nqIdTextures].sort(),uploadSources:[...window.__nqIdUploadSources].sort(),programs:programs?[...programs.values()].map(p=>p.id).sort():[]}};
  },id);
  row.png=label+'.png';const png=await g.pg.screenshot({path:path.join(OUT,row.png)});
  if(row.card)row.legibility=await g.pg.evaluate(async({data,card,dpr})=>{
    const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const ctx=cv.getContext('2d');ctx.drawImage(img,0,0);
    const scale=card.h/64,ox=card.x-(256-card.uWidth)/2*scale,oy=card.y;
    const luma=rgb=>{const c=rgb.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
    return card.ink.map(ink=>{
      const x=ox+(ink.x-card.cx)*scale,y=oy+(ink.y-card.cy)*scale;
      const x0=Math.max(0,Math.floor((x-ink.left*scale)*dpr)),x1=Math.min(cv.width,Math.ceil((x+ink.right*scale)*dpr)),y0=Math.max(0,Math.floor((y-ink.asc*scale)*dpr)),y1=Math.min(cv.height,Math.ceil((y+ink.desc*scale)*dpr));
      if(x1<=x0||y1<=y0)return {cssSize:ink.size*scale,contrast:null};
      const pixels=ctx.getImageData(x0,y0,x1-x0,y1-y0).data;let lo=1,hi=0;
      for(let i=0;i<pixels.length;i+=4){const l=luma(Array.from(pixels.slice(i,i+3)));lo=Math.min(lo,l);hi=Math.max(hi,l);}
      return {cssSize:ink.size*scale,contrast:(hi+.05)/(lo+.05),cohort:ink.cohort,ellipsis:ink.ellipsis};
    });
  },{data:png.toString('base64'),card:row.card,dpr:row.viewport.dpr});
  const atlas=await g.pg.evaluate(card=>{
    if(!card)return null;const canvas=window.__hp.scene.getObjectByName('mp_nametags').material.map.image;
    const cv=document.createElement('canvas');cv.width=1024;cv.height=256;const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(canvas,card.cx,card.cy,256,64,0,0,1024,256);return cv.toDataURL('image/png').split(',')[1];
  },row.card);
  if(atlas){row.zoom=label+'-tag.png';fs.writeFileSync(path.join(OUT,row.zoom),Buffer.from(atlas,'base64'));}
  row.ms=await frameMs(g);return row;
}
async function visualTier(tier,profile){
  const s=await fixture('on');let a,g;
  try{
    a=await actor(s);g=await boot(s,tier,'visual',{profile});
    await g.pg.evaluate(id=>window.__hp.net.avatars().names([{netId:id,name:'KhachPho#0001',badge:0}]),a.welcome.netId);
    const portrait=g.pg.getByRole('button',{name:/Chơi dọc|Play portrait/i});if(await portrait.isVisible())await portrait.click();
    const baseline=await snapshot(g,a.welcome.netId,`t${tier}-${profile}-none`);
    for(const [stage,identity]of [['student',STUDENT],['alumni',ALUMNI],['share-off',{...ALUMNI,share:false}],['long',LONG_ALUMNI],['accents',LONG_ALUMNI],['reported',STUDENT]]){
      result.active={tier,profile,stage};json('remote.json',result);
      await g.pg.evaluate(({id,accents})=>window.__hp.net.avatars().names([{netId:id,name:accents?'ẤỆ Quỳnh#0001':'KhachPho#0001',badge:0}]),{id:a.welcome.netId,accents:stage==='accents'});
      a.set(identity);await until(g,a.welcome.netId,stage==='student'||stage==='reported',stage==='alumni'||stage==='long'||stage==='accents');
      // idLineOf intentionally exposes named rows only; opt-out is validated
      // below against the visible atlas ink after its receiver row arrives.
      if(stage!=='share-off')await g.pg.waitForFunction(id=>!!window.__hp.net.avatars().tags.idLineOf(id),a.welcome.netId,{timeout:30000});
      if(stage==='reported'){
        await g.pg.getByRole('button',{name:'Tên quanh đây',exact:true}).click();
        await g.pg.getByRole('button',{name:'Báo cáo tên',exact:true}).first().click();
        await g.pg.getByRole('button',{name:'Xác nhận',exact:true}).click();
        await until(g,a.welcome.netId,false,false);await g.pg.getByRole('dialog').getByRole('button',{name:'Đóng',exact:true}).click();
      }
      for(const [light,time]of [['day',.45],['night',.85]]){
        await g.pg.evaluate(time=>window.__hp.setTime(time),time);await g.pg.waitForTimeout(1200);
        const shot=await snapshot(g,a.welcome.netId,`t${tier}-${profile}-${light}-${stage}`);
        const overhead={draws:shot.tagResources.draws-baseline.tagResources.draws,programs:shot.tagResources.programs.filter(p=>!baseline.tagResources.programs.includes(p)).length,textures:shot.tagResources.textures.filter(p=>!baseline.tagResources.textures.includes(p)).length};
        result.visuals.push({tier,profile,light,stage,gpu:g.identity,...shot,overhead});json('remote.json',result);
        if(shot.tagResources.draws!==1||Object.values(overhead).some(n=>n!==0)||shot.tagResources.map!==baseline.tagResources.map||shot.tagResources.material!==baseline.tagResources.material)throw Error('visual identity GPU resources');
        if(stage==='reported'){
          if(shot.card?.ink.some(ink=>ink.cohort))throw Error('reported NQ tag remained visible');
        }else{
          if(!shot.card?.ink.some(ink=>ink.cohort)||!shot.legibility?.length||shot.legibility.some(ink=>ink.cssSize<12||ink.contrast<4.5))throw Error('visual text legibility');
          if(stage==='long'&&!shot.card.ink.some(ink=>ink.ellipsis))throw Error('long identity lacks ellipsis');
          if(stage==='accents'&&!shot.card.ink.some(ink=>ink.accents))throw Error('missing accent fixture');
          if(shot.card.ink.some(ink=>ink.y-ink.asc<shot.card.cy+1.5||ink.y+ink.desc>shot.card.cy+58.5))throw Error('accent/descender padding');
        }
      }
    }
    const pageerrors=g.errors.filter(e=>e.startsWith('pageerror'));if(pageerrors.length)throw Error('visual pageerror');
  }finally{await a?.close();await g?.close();await s.app.stop();}
}
async function crowdTier(tier,profile){
  for(const layout of CROWD_LAYOUTS){
    const s=await fixture('on'),actors=[];let g;
    try{
      const offsets=layout==='near'?[[-.96,0],[.96,0],[-1.74,-6],[1.74,-6]]:[[-3.6,0],[-1.2,0],[1.2,0],[3.6,0]];
      const spread=profile==='pc'?1.3:1;
      for(const [x,z]of offsets)actors.push(await actor(s,{x:origin.x+3+x*spread,z:origin.z+z}));
      g=await boot(s,tier,'crowd',{profile});
      await g.pg.evaluate(ids=>window.__hp.net.avatars().names(ids.map((netId,i)=>({netId,name:`KhachPho#${String(i+1).padStart(4,'0')}`,badge:0}))),actors.map(a=>a.welcome.netId));
      for(const a of actors)a.set(STUDENT);
      for(const a of actors)await until(g,a.welcome.netId,true,false);
      await g.pg.waitForFunction(ids=>ids.some(id=>window.__hp.net.avatars().tags.idLineOf(id)),actors.map(a=>a.welcome.netId),{timeout:30000});
      await g.pg.evaluate(({x,z,layout})=>window.__hp.teleport(x+3,z,0,.08,layout==='near'?7:18.2),{...origin,layout});
      await g.pg.waitForTimeout(3000);
      for(const [light,time]of [['day',.45],['night',.85]]){
        result.active={tier,profile,layout,light,stage:'crowd'};json('remote.json',result);
        await g.pg.evaluate(time=>window.__hp.setTime(time),time);await g.pg.waitForTimeout(1200);
        const shot=await snapshot(g,actors[0].welcome.netId,`t${tier}-${profile}-${light}-crowd-${layout}`);
        const cards=shot.cards.filter(card=>card.ink.some(ink=>ink.cohort)),collisions=[];
        for(let a=0;a<cards.length;a++)for(let b=a+1;b<cards.length;b++){
          const x=Math.min(cards[a].x+cards[a].w,cards[b].x+cards[b].w)-Math.max(cards[a].x,cards[b].x);
          const y=Math.min(cards[a].y+cards[a].h,cards[b].y+cards[b].h)-Math.max(cards[a].y,cards[b].y);
          if(x>0&&y>0)collisions.push({a,b,width:x,height:y});
        }
        const clipped=cards.filter(card=>card.x<0||card.y<0||card.x+card.w>shot.viewport.width||card.y+card.h>shot.viewport.height).length;
        result.crowds.push({tier,profile,layout,light,gpu:g.identity,...shot,nqTags:cards.length,collisions,clipped});json('remote.json',result);
      }
      const pageerrors=g.errors.filter(error=>error.startsWith('pageerror'));if(pageerrors.length)throw Error('crowd pageerror');
    }finally{for(const a of actors)await a.close();await g?.close();await s.app.stop();}
  }
  if(result.crowds.filter(shot=>shot.tier===tier&&shot.profile===profile).some(shot=>shot.nqTags<4||shot.collisions.length||shot.clipped||shot.tagResources.draws!==1))throw Error('crowd plate count/overlap/bounds/draws');
}
async function enabledTier(tier){
  const s=await fixture('on');let a,c,g;
  const stage=value=>{result.active={tier,stage:value};json('remote.json',result);};
  try{
    a=await actor(s,{x:origin.x+3});c=await actor(s,{x:origin.x-3,identity:false});g=await boot(s,tier,'on');
    stage('baseline');await g.pg.evaluate(([a,c])=>window.__hp.net.avatars().names([{netId:a,name:'KhachPho#0001',badge:0},{netId:c,name:'KhachPho#0002',badge:0}]),[a.welcome.netId,c.welcome.netId]);await g.pg.waitForTimeout(3000);const baseline=await snapshot(g,a.welcome.netId,`t${tier}-none`);
    stage('student');a.set(STUDENT);await until(g,a.welcome.netId,true,false);const student=await snapshot(g,a.welcome.netId,`t${tier}-student`);
    if(a.wire.some(r=>r.kind==='s'&&(r.keys.includes('name')||!r.keys.includes('given'))))throw Error('student wire exposure');
    stage('alumni');a.set(ALUMNI);await until(g,a.welcome.netId,false,true);const alumni=await snapshot(g,a.welcome.netId,`t${tier}-alumni`);
    stage('share-off');a.set({...ALUMNI,share:false});await until(g,a.welcome.netId,false,false);const shareOff=await snapshot(g,a.welcome.netId,`t${tier}-share-off`);
    stage('report');a.set(STUDENT);await until(g,a.welcome.netId,true,false);await g.pg.getByRole('button',{name:'Tên quanh đây',exact:true}).click();
    await g.pg.getByRole('button',{name:'Báo cáo tên',exact:true}).first().click();const reportAt=Date.now();await g.pg.getByRole('button',{name:'Xác nhận',exact:true}).click();
    await until(g,a.welcome.netId,false,false);const reportMs=Date.now()-reportAt;if(reportMs>1000)throw Error('report local hide was not immediate');const hidden=await snapshot(g,a.welcome.netId,`t${tier}-reported`);await g.pg.keyboard.press('Escape');
    const other=await c.request();const shownToOther=other.data?.ids?.find(r=>r.netId===a.welcome.netId)?.given!==undefined;if(!shownToOther)throw Error('report leaked to other viewer');
    stage('delete');await delay(5100);const deleteAt=Date.now();await a.remove();await until(g,a.welcome.netId,false,false,false);const deleteMs=Date.now()-deleteAt;if(deleteMs>15000)throw Error('DELETE exceeded fifteen seconds');const deleted=await snapshot(g,a.welcome.netId,`t${tier}-deleted`);
    stage('disconnect');await a.close();a=await actor(s);a.set(STUDENT);await until(g,a.welcome.netId,true,false);const disconnectedId=a.welcome.netId,disconnectAt=Date.now();await a.close();a=null;await until(g,disconnectedId,false,false,false);const disconnectMs=Date.now()-disconnectAt;if(disconnectMs>15000)throw Error('disconnect exceeded fifteen seconds');
    stage('block');a=await actor(s);a.set(STUDENT);await until(g,a.welcome.netId,true,false);
    await s.app.get('chat').setBlock(g.auth.account.id,a.auth.account.id,true);await until(g,a.welcome.netId,false,false,false);
    const pageerrors=g.errors.filter(e=>e.startsWith('pageerror'));if(pageerrors.length)throw Error('pageerror');
    const sceneDelta={draws:student.draws-baseline.draws,programs:student.programs-baseline.programs,textures:student.textures-baseline.textures};
    const overhead={draws:student.tagResources.draws-baseline.tagResources.draws,programs:student.tagResources.programs.filter(p=>!baseline.tagResources.programs.includes(p)).length,textures:student.tagResources.textures.filter(p=>!baseline.tagResources.textures.includes(p)).length};
    if(student.tagResources.map!==baseline.tagResources.map||student.tagResources.material!==baseline.tagResources.material)throw Error('identity replaced atlas/material');
    result.active.resources={overhead,sceneDelta,baseline:baseline.tagResources,student:student.tagResources};json('remote.json',result);
    if(overhead.draws!==0||overhead.programs!==0||overhead.textures!==0)throw Error('identity added GPU resources');
    result.rows.push({tier,gpu:g.identity,baseline,student,alumni,shareOff,hidden,deleted,shownToOther,disconnect:true,blocked:true,reportMs,deleteMs,disconnectMs,overhead,sceneDelta,pageerrors,wire:a.wire});json('remote.json',result);
  }catch(e){if(g)result.active.qa=await g.pg.evaluate(id=>({row:window.__hp.net.avatars()?.nqIdOf?.(id)??null,stats:window.__hp.net.avatars()?.stats()}),a?.welcome?.netId??0).catch(()=>null);result.active.wire=a?.wire;throw e;}finally{await a?.close();await c?.close();await g?.close();await s.app.stop();}
}
async function compatibility(mode,options={}){
  const s=await fixture(mode);let g;
  try{g=await boot(s,3,mode,options);await g.pg.waitForTimeout(mode==='old'?16000:3000);const requests=g.networkRequests.filter(u=>new URL(u).pathname.startsWith('/v1/nq/id')).length;
    const expected=!options.oldClient&&options.nq!==false&&options.sync!==false?1:0;if(requests!==expected)throw Error('compatibility request count '+mode);
    const pageerrors=g.errors.filter(e=>e.startsWith('pageerror'));if(pageerrors.length)throw Error('compatibility pageerror');
    result.modes.push({mode,...options,requests,pageerrors,gpu:g.identity});json('remote.json',result);
  }finally{await g?.close();await s.app.stop();}
}
async function solo(){
  clientRoot=ROOT;let g;
  try{g=await openGame({port,start:false,quality:'full',captureNetwork:true,blockServiceWorkers:true,extra:'&nq2011=1&nq2011sync=1&qaTier=3&assetsrc=pages',chromeArgs:['--use-angle=metal'],beforeNavigate:async page=>{await page.route('**/*',route=>{const u=new URL(route.request().url());return /^https?:$/.test(u.protocol)&&!['127.0.0.1','localhost'].includes(u.hostname)?route.abort():route.continue();});}});await enterSolo(g.pg);await g.pg.waitForTimeout(15000);
    const requests=g.networkRequests.filter(u=>new URL(u).pathname.startsWith('/v1/nq/id')).length,pageerrors=g.errors.filter(e=>e.startsWith('pageerror'));if(requests||pageerrors.length)throw Error('solo requests/pageerror');result.modes.push({mode:'solo',requests,pageerrors});json('remote.json',result);
  }finally{await g?.close();}
}
try{
  if(VISUAL_ONLY){for(const tier of TIERS)for(const profile of PROFILES){if(!CROWD_ONLY)await visualTier(tier,profile);await crowdTier(tier,profile);}}
  else{
    for(const tier of TIERS)await enabledTier(tier);
    if(!ENABLED_ONLY){
      await compatibility('off');await compatibility('old');await compatibility('on',{nq:false});await compatibility('on',{sync:false});
      for(const mode of ['old','off','on'])await compatibility(mode,{oldClient:true});await solo();
    }
  }
}catch(e){result.failures.push({message:e.message});process.exitCode=1;}
finally{result.pass=result.failures.length===0;result.assets=[...manifest.values()];json('remote.json',result);await new Promise(r=>staticHost.close(r));}
