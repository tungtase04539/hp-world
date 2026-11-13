#!/usr/bin/env node
// Native game evidence. Each invocation owns its server, browser and GPU lease.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { openGame } from './launch.mjs';
import { dismissTourCoach } from './tour_cleanup.mjs';

export async function seatStaticServer(root) {
  root=path.resolve(root);
  const pin=fs.readFileSync(path.join(root,'js/assets.js'),'utf8').match(/export const ASSETS_SHA = '([a-f0-9]+)'/)[1];
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
  const requests=[],missing=[],cache=new Map();
  const server=http.createServer((req,res)=>{
    let name;
    try{name=decodeURIComponent(new URL(req.url,'http://local').pathname);}catch{res.writeHead(400).end();return;}
    if(name==='/favicon.ico'){res.writeHead(204).end();return;}
    const relative=name==='/'?'index.html':name.slice(1),file=path.resolve(root,relative);
    if(!file.startsWith(root+path.sep)||name.includes('\0')){res.writeHead(403).end();return;}
    try{
      let bytes;
      if(fs.existsSync(file)&&fs.statSync(file).isFile())bytes=fs.readFileSync(file);
      else if(/^(?:assets|assets_lite)\//.test(relative)){
        // Read local Git objects only. Asset storage and checkout stay untouched.
        if(!cache.has(relative))cache.set(relative,execFileSync('git',['-C',root,'cat-file','blob',`${pin}:${relative}`],{timeout:30000,maxBuffer:80*1024*1024,stdio:['ignore','pipe','pipe']}));
        bytes=cache.get(relative);
      }else throw new Error('missing');
      if(relative.endsWith('.glb'))requests.push(relative);
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store','Content-Length':bytes.length});
      res.end(req.method==='HEAD'?undefined:bytes);
    }catch{missing.push(relative);res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {port:server.address().port,pin,requests,missing,close:()=>new Promise(resolve=>server.close(resolve))};
}

// Evaluated in the game, using the same live registry on base and final.
async function captureGame() {
  const hp=window.__hp,props=window.__hpProps,actors=hp.npc4.actors,lists=props.lists,ground=lists.mkGround??[];
  const {LM_POLY}=await import('/js/landmark_polys.js');
  const massKeys=new Set((hp.world.lmMasses??[]).map(m=>m.key));
  const lmKeys=new Set(['opera','quanhoa','cathedral','postoffice','museum','market','ubnd','rap78','dinhhk','chuahang','dentamky','nhnn','thptnq','thcsnq','thcstp','station_bldg','trienlam','viettiep','bvviettiep']);
  const rings=[...(hp.world.lmMasses??[]).map(m=>m.ring),...Object.entries(LM_POLY).filter(([k])=>lmKeys.has(k)&&!massKeys.has(k)).map(([,v])=>v)];
  const distance=(x,z,ring)=>{
    let best=Infinity;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [ax,az]=ring[j],[bx,bz]=ring[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz));
    }
    return best;
  };
  const wallDistance=(x,z)=>{
    if(hp.footprints.blocked(x,z))return 0;
    let best=Math.min(40,...rings.map(r=>distance(x,z,r)));
    const D=hp.footprints.D;
    if(D)hp.footprints.grid.near(x,z,8,b=>{
      const ring=[];for(let v=D.vStart[b];v<D.vStart[b+1];v++)ring.push([D.x[v],D.z[v]]);
      best=Math.min(best,distance(x,z,ring));
    });
    return best;
  };
  const headingAt=p=>{
    if(Number.isFinite(p.roadHeading))return {H:p.roadHeading,delta:Math.atan2(Math.sin(p.heading-p.roadHeading),Math.cos(p.heading-p.roadHeading))};
    const candidates=props.sides.map(s=>{
      const dx=p.x-s.ax,dz=p.z-s.az,along=dx*s.ux+dz*s.uz,lat=dx*s.nx+dz*s.nz,H=Math.atan2(-s.nx,-s.nz),delta=Math.atan2(Math.sin(p.heading-H),Math.cos(p.heading-H));
      return {H,delta,lat,along,score:Math.abs(delta)+Math.max(0,s.off-along,along-s.off-s.n*3)*10};
    }).filter(s=>s.lat>0&&s.lat<20).sort((a,b)=>a.score-b.score);
    return candidates[0]??{H:p.heading,delta:0};
  };
  const vendors=lists.sitI.filter(p=>p.vendor).map(p=>{
    const stool=ground.filter(s=>s.v===5).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];
    const heading=headingAt(p);
    return {x:p.x,z:p.z,y:p.y??null,heading:p.heading,H:heading.H,headingDelta:heading.delta,
      stoolDist:stool?Math.hypot(p.x-stool.x,p.z-stool.z):null,wallDist:wallDistance(p.x,p.z)};
  });
  const read=b=>{if(!b)return null;const p=b.getWorldPosition(new hp.THREE.Vector3());return {x:p.x,y:p.y,z:p.z};};
  const report=hp.npc4.seatReport?.()??actors.filter(a=>a.sit).map(a=>{
    const model=a.model?.children[0],hips=read(model?.getObjectByName('Hips')),feet=['LeftFoot','LeftToeBase','RightFoot','RightToeBase'].map(n=>model?.getObjectByName(n)).filter(Boolean).map(read);
    return {id:a.id,base:a.role.base,x:a.x,y:a.y,z:a.z,yaw:a.yaw,lod:a.lod,hips,feet,
      knees:['LeftLeg','RightLeg'].map(n=>read(model?.getObjectByName(n))),lowestFoot:feet.length?Math.min(...feet.map(p=>p.y))-a.y:null,
      clip:a.clip?.name??null,scale:model?.scale.toArray(),model:!!model,visible:!!a.model?.visible};
  });
  const rows=report.map(r=>{
    const a=actors.find(a=>a.id===r.id),p=hp.scene.userData.npc4PropsPeople?.[Number(r.id.split(':')[1])];
    const stool={x:p?.x??r.seatAt?.x??r.x,z:p?.z??r.seatAt?.z??r.z},heading=headingAt({x:stool.x,z:stool.z,heading:r.yaw,roadHeading:p?.roadHeading});
    return {...r,open:a.open??null,vendor:!!p?.vendor,stool,stoolDist:r.hips?Math.hypot(r.hips.x-stool.x,r.hips.z-stool.z):null,wallDist:wallDistance(stool.x,stool.z),
      headingDelta:heading.delta,snapped:Math.hypot(a.x-stool.x,a.z-stool.z)};
  });
  const stools=ground.filter(p=>p.v===5).map(p=>({x:p.x,y:p.y,z:p.z,heading:p.heading}));
  return {tier:hp.tier,gpu:hp.gpu,URL:location.href,check:hp.npc4.check(),counts:{sitI:lists.sitI.length,vendors:vendors.length,rawVendors:props.stats.life?.vendors,stools:stools.length,seated:rows.length},vendors,stools,seated:rows};
}

export function seatPoseFailures(data) {
  const p=data.nearest,fail=[];
  if(!p?.hips||!p.head||p.knees?.some(k=>!k))return ['missing live joints'];
  const test=(ok,label)=>{if(!ok)fail.push(label);};
  test(Math.abs(p.hips.y-p.y-(p.seatTop??.28)-.08)<.05,'hip height');
  test(Number.isFinite(p.lowestFoot)&&Math.abs(p.lowestFoot)<.05,'grounded sole');
  test(Number.isFinite(p.lowestBone)&&p.lowestBone>=-.02,'no bone underground');
  test(p.stoolDist<=.10,'hip over stool');
  test(p.head.y>=p.hips.y+.35&&Math.hypot(p.head.x-p.hips.x,p.head.z-p.hips.z)<=.25,'head over hips');
  for(const k of p.knees){
    const dx=k.x-p.stool.x,dz=k.z-p.stool.z;
    test(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)>.15,'forward knee');
    test(k.y>=p.hips.y-.02,'knee height');
  }
  test(/^(sit|idle|rest|stool)$/i.test(p.clip??''),'seated clip');
  if(p.vendor){test(p.wallDist>=.5-1e-6,'vendor wall clearance');test(Math.abs(p.headingDelta)<=.4,'vendor heading');}
  return fail;
}

export async function seatShots(argv=process.argv.slice(2)) {
  const get=(name,fallback)=>{const i=argv.indexOf('--'+name);return i<0?fallback:argv[i+1];},has=name=>argv.includes('--'+name);
  const root=path.resolve(get('root','.')),out=path.resolve(get('out','seat-shots')),tier=Number(get('tier','3'));
  assert.ok([1,3].includes(tier));fs.mkdirSync(out,{recursive:true});
  const server=await seatStaticServer(root);let game;
  const metadata={root,tier,assetPin:server.pin,shots:[],errors:[]};
  const save=()=>fs.writeFileSync(path.join(out,'run.json'),JSON.stringify({...metadata,requests:[...new Set(server.requests)],missing:[...new Set(server.missing)]},null,2)+'\n');
  const heartbeat=setInterval(save,10000);heartbeat.unref();save();
  console.log(JSON.stringify({stage:'server-ready',root,tier,port:server.port}));
  try{
    game=await openGame({port:server.port,quality:tier===3?'full':'lite',seed:314159,blockServiceWorkers:true,
      extra:`${tier===1?'&qaTier=1':''}&time=10&timefreeze=1&weather=clear&assetsrc=pages`,chromeArgs:['--use-angle='+(process.platform==='darwin'?'metal':'d3d11')],
      beforeLaunch:async()=>console.log(JSON.stringify({stage:'gpu-acquired',tier})),beforeNavigate:async pg=>{
        await pg.route('**/*',route=>{
          const url=new URL(route.request().url());
          if(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&Number(url.port)===server.port){
            if(has('block-glb')&&/npc4_.*\.glb$/.test(url.pathname))return route.abort();
            return route.continue();
          }
          return ['data:','blob:'].includes(url.protocol)?route.continue():route.abort();
        });
      }});
    assert.ok(game.hpReadyMs,'game ready');assert.equal(game.tier,tier);assert.doesNotMatch(game.gpu,/SwiftShader|llvmpipe|software/i);
    console.log(JSON.stringify({stage:'game-ready',tier:game.tier,gpu:game.gpu,hpReadyMs:game.hpReadyMs}));
    await game.pg.waitForFunction(()=>window.__hpProps?.lists&&window.__hp?.npc4,null,{timeout:90000});
    if(has('block-glb'))await game.pg.evaluate(()=>__hp.npc4.setEnabled(true));
    await game.cleanUI();
    await game.pg.addStyleTag({content:'.v2-origin-layer {display:none!important}'});
    const target=await game.pg.evaluate(async()=>{
      const {authoredShift}=await import('/js/npc4_policy.js');
      const h=__hp,source=h.scene.userData.npc4PropsPeople??[];
      const items=h.npc4.actors.filter(a=>a.sit&&authoredShift(a.authoredKind,10,a.timeSeed)).map(a=>({id:a.id,x:a.x,z:a.z,y:a.y,yaw:a.yaw,vendor:!!source[Number(a.id.split(':')[1])]?.vendor,cafe:!!source[Number(a.id.split(':')[1])]?.sp}));
      const nearest=(list,p)=>list.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
      const vendor=nearest(items.filter(a=>a.vendor),{x:-1179.8,z:150.6});
      const pairs=items.filter(a=>!a.vendor&&items.some(b=>b.id!==a.id&&!b.vendor&&Math.hypot(b.x-a.x,b.z-a.z)<2));
      const cafe=nearest(pairs.some(a=>a.cafe)?pairs.filter(a=>a.cafe):pairs,vendor??{x:0,z:0});
      const peer=cafe?nearest(items.filter(b=>b.id!==cafe.id&&!b.vendor&&Math.hypot(b.x-cafe.x,b.z-cafe.z)>.35&&Math.hypot(b.x-cafe.x,b.z-cafe.z)<2),cafe):null;
      let cafeView=null;
      if(peer){
        const x=(cafe.x+peer.x)/2,z=(cafe.z+peer.z)/2,dx=peer.x-cafe.x,dz=peer.z-cafe.z,length=Math.hypot(dx,dz);
        const candidates=[1,-1].map(sign=>{const yaw=Math.atan2(-dz/length*sign,dx/length*sign);return {x,z,y:cafe.y,yaw,blocked:h.footprints.blocked(x+Math.sin(yaw)*3,z+Math.cos(yaw)*3)};});
        cafeView=candidates.find(c=>!c.blocked)??candidates[0];
      }
      return {vendor,cafe,cafePeer:peer,cafeView};
    });
    metadata.targets=target;save();
    assert.ok(target.vendor,'a seated market vendor exists');
    const cases=has('capture')?[{id:'capture',target:target.vendor,angle:Math.PI/4,distance:3,height:1.1}]
      :has('block-glb')?[{id:'06-fallback',target:target.vendor,angle:Math.PI/4,distance:3,height:1.1}]
      :tier===1?[{id:'05-lite',target:target.vendor,angle:Math.PI/4,distance:3,height:1.1}]
      :[{id:'01-market-45',target:target.vendor,angle:Math.PI/4,distance:3,height:1.1},
        {id:'02-market-side',target:target.vendor,angle:Math.PI/2,distance:3,height:.85},
        {id:'03-market-road',target:target.vendor,angle:0,distance:3.5,height:1.6},
        {id:'04-cafe',target:target.cafe,centre:target.cafeView,peer:target.cafePeer?.id,angle:0,distance:3,height:1.1},
        {id:'07-market-30m',target:target.vendor,angle:Math.PI/4,distance:30,height:8}];
    for(const view of cases){
      assert.ok(view.target,view.id+' target');
      await game.pg.evaluate(({target,centre,angle,distance,height})=>{
        const hp=__hp,T=hp.THREE,p=centre??target,theta=p.yaw+angle;
        window.__npcseatCameraOff?.();hp.aerialOff();hp.camOcclusion(false);hp.teleport(p.x,p.z,theta,0,3);
        hp.player.group.visible=false;
        const at=new T.Vector3(p.x,target.y+.65,p.z),eye=new T.Vector3(p.x+Math.sin(theta)*distance,target.y+height,p.z+Math.cos(theta)*distance);
        window.__npcseatCameraOff=hp.hooks.on('camera',()=>{hp.camera.position.copy(eye);hp.camera.lookAt(at);});
      },view);
      if(!has('block-glb'))await game.pg.waitForFunction(({id,full})=>{
        const a=__hp.npc4.actors.find(a=>a.id===id);return !!a?.model&&(!full||a.modelSourceKey?.endsWith(':0'));
      },{id:view.target.id,full:tier===3&&!has('capture')&&/^0[1-3]-/.test(view.id)},{timeout:90000});
      await game.pg.waitForTimeout(2500);
      await dismissTourCoach(game.pg);
      const data=await game.pg.evaluate(captureGame);data.root=root;data.nearest=data.seated.find(r=>r.id===view.target.id)??null;data.errors=[...game.errors];data.view=view;
      const localStools=data.stools.filter(s=>Math.hypot(s.x-view.target.x,s.z-view.target.z)<=35);
      const occupied=localStools.filter(s=>data.seated.some(a=>a.vendor&&a.open&&a.lod!=='hidden'&&Math.hypot(a.stool.x-s.x,a.stool.z-s.z)<=.01)).length;
      data.stoolOccupancy={scope:'authored vendor stools within 35 m, including occluded stools',stools:localStools.length,occupied,empty:localStools.length-occupied};
      data.poseFailures=has('capture')?[]:seatPoseFailures(data);
      if(view.peer){data.peer=data.seated.find(r=>r.id===view.peer)??null;data.poseFailures.push(...seatPoseFailures({...data,nearest:data.peer}).map(f=>'second customer: '+f));}
      const name=view.id+'.json';fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n');
      if(!has('capture'))await game.pg.screenshot({path:path.join(out,view.id+'.png'),timeout:120000});
      metadata.shots.push({id:view.id,tier:data.tier,gpu:data.gpu,nearest:data.nearest,poseFailures:data.poseFailures});save();
      console.log(JSON.stringify({shot:view.id,tier:data.tier,gpu:data.gpu,nearest:data.nearest,errors:game.errors.length}));
    }
    metadata.errors=[...game.errors];save();
    // GLB blocking is deliberate fallback coverage; retain those network
    // console messages, while page/runtime errors remain fatal.
    const unexpected=has('block-glb')?game.errors.filter(e=>!/^console: Failed to load resource: net::ERR_FAILED/.test(e)):game.errors;
    assert.deepEqual(unexpected,[],'zero JavaScript/runtime errors');
    assert.deepEqual(metadata.shots.flatMap(s=>s.poseFailures.map(f=>`${s.id}: ${f}`)),[],'live pose thresholds');
  }catch(error){metadata.fatal=String(error.stack??error);metadata.errors=[...(game?.errors??[])];
    if(game?.hpReadyMs)metadata.failure=await game.pg.evaluate(captureGame).catch(e=>({error:e.message}));
    throw error;
  }finally{clearInterval(heartbeat);await game?.close();await server.close();save();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await seatShots();
