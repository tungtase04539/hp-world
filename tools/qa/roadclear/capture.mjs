// ROADCLEAR1: local packaged capture. Run only under gpulock.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {openGame} from '../launch.mjs';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=path.resolve(arg('root','E/dist-before')),out=path.resolve(arg('out','E/roadclear-shots-before')),tier=+arg('tier','3');
fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
  let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return;}
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let g;
try{
 g=await openGame({port:server.address().port,quality:tier===1?'lite':'full',viewport:{width:1280,height:720},mobile:tier===1,deviceScaleFactor:1,extra:'&qaTier='+tier+'&server=off&assetsrc=pages&memtour=0',seed:719,
 beforeNavigate:async pg=>{await pg.route('**/*',route=>{const u=new URL(route.request().url());return ['http:','https:'].includes(u.protocol)&&u.hostname!=='127.0.0.1'&&u.hostname!=='localhost'?route.abort():route.continue();});}});
 if(!g.hpReadyMs)throw Error('local package did not boot: '+g.errors.join('; '));
 await g.cleanUI();
 const views=arg('views',null)?JSON.parse(fs.readFileSync(arg('views'),'utf8')):[
  ['hvt_east_night',[31,5.0,-957],[49,2.3,-940],.85],
  ['hvt_east_day',[31,5.0,-957],[49,2.3,-940],.42],
  ['hvt_west_night',[-153,5,-956],[-170,2.3,-936],.85],
  ['strip_night',[440,4,-89],[477,3,-124],.85],
  ['strip_day',[440,4,-89],[477,3,-124],.42],
 ];
 const frames=[];
 for(const [name,c,t,tod]of views){
  await g.pg.evaluate(({c,tod})=>{const hp=window.__hp;hp._aerialCam=null;hp.setTime(tod);hp.teleport(c[0],c[2],0,.1,6);hp.player.group.visible=false;},{c,tod});
  await g.pg.waitForTimeout(700);
  await g.pg.evaluate(({c,t})=>{const hp=window.__hp;hp.camera.position.set(...c);hp.camera.lookAt(...t);hp.camera.updateMatrixWorld();hp._aerialCam=hp.camera;},{c,t});
  await g.pg.waitForTimeout(700);
  await g.pg.evaluate(()=>document.querySelector('.lean-coach-close')?.click());
  const frameTimes=await g.pg.evaluate(()=>new Promise(resolve=>{let previous=performance.now(),values=[];const sample=t=>{values.push(t-previous);previous=t;if(values.length<120)requestAnimationFrame(sample);else resolve(values.slice(10).sort((a,b)=>a-b));};requestAnimationFrame(sample);}));
  const file=path.join(out,name+'.jpg');await g.pg.screenshot({path:file,type:'jpeg',quality:82});
  frames.push({name,camera:c,target:t,time:tod,file,frameMs:{median:frameTimes[Math.floor(frameTimes.length*.5)],p95:frameTimes[Math.floor(frameTimes.length*.95)]}});
 }
 const receipt=await g.pg.evaluate(()=>{const hp=window.__hp,gl=hp.renderer.getContext(),d=gl.getExtension('WEBGL_debug_renderer_info');return {tier:hp.tier,gpu:hp.gpu,renderer:d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):null,render:hp.renderer.info.render};});
 // ROADCLEAR3: certify the displayed, post-freeze geometry as well as pixels.
 const seamWitnesses=await g.pg.evaluate(()=>{const hp=window.__hp,T=hp.THREE,meshes=[];hp.scene.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh)meshes.push(m);});const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);return [[-1739.269745,-483.470421],[1398.859818,-442.158893]].map(([x,z])=>{ray.set(new T.Vector3(x,10,z),down);const hits=ray.intersectObjects(meshes,false).filter(h=>h.point.y<3&&h.point.y>2);return {x,z,surface:hp.world.roadNet.surfaceAt(x,z),hits:hits.slice(0,8).map(h=>({mesh:h.object.name,visible:h.object.visible,point:h.point.toArray(),triangle:h.faceIndex,indexed:!!h.object.geometry.index}))};});});
 const report={...receipt,package:root,version:JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8')),errors:g.errors,frames,hpReadyMs:g.hpReadyMs,seamWitnesses};fs.writeFileSync(path.join(out,'receipt.json'),JSON.stringify(report,null,2));
 console.log('ROADCLEAR1_GPU '+JSON.stringify({...receipt,errors:g.errors,frames:frames.length,out}));
 if(g.errors.some(e=>e.startsWith('pageerror:')))process.exitCode=1;
}finally{if(g)await g.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
// ROADCLEAR3: all owned browser/server resources are closed; do not retain a QA
// process (and its outer GPU lease) for unrelated module message-port handles.
process.exit(process.exitCode||0);
