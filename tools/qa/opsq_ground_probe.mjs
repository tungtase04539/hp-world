// OPSQ: real, rendered scene geometry; compact dictionaries keep the 1 m census <700 KB.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {openGame} from './launch.mjs';
import {checkGround} from './opsq_ground_check.mjs';

export async function serveRoot(root, port = 0) {
  root = path.resolve(root);
  const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm'};
  const server = http.createServer((req,res) => {
    let file;
    try { file = path.resolve(root, '.' + new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html')); }
    catch { res.writeHead(400).end(); return; }
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.stat(file,(err,st) => {
      if(err || !st.isFile()) { res.writeHead(404).end(); return; }
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
      fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    });
  });
  await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return {port:server.address().port,close:()=>new Promise(r=>{server.closeAllConnections();server.close(r);})};
}

// Capture source identities before freezeStatic folds unrelated surfaces into tier buckets.
// This changes QA metadata only; the renderer still uses the actual merged geometry.
function rememberSurfaceOrigins(scene, T) {
  const origins = new Map(), box = new T.Box3(), points = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
    const g=o.geometry,p=g?.attributes.position;if(!p?.array)return;
    if(!g.boundingBox)g.computeBoundingBox();box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    if(box.max.x< -120||box.min.x>110||box.max.z< -40||box.min.z>180||box.max.y<1.95||box.min.y>2.35)return;
    const idx=g.index,count=idx?idx.count:p.count;
    const groups=g.groups.length?g.groups:[{start:0,count,materialIndex:0}];
    for(const group of groups){
      const m=Array.isArray(o.material)?o.material[group.materialIndex]:o.material;
      if(!m||m.transparent||m.opacity<1)continue;
      for(let i=group.start;i+2<Math.min(count,group.start+group.count);i+=3){
        for(let k=0;k<3;k++)points[k].fromBufferAttribute(p,idx?idx.getX(i+k):i+k).applyMatrix4(o.matrixWorld);
        if(points.some(v=>v.y<1.95||v.y>2.35))continue;
        const key=points.map(v=>[v.x,v.y,v.z].map(n=>Math.round(n*1000)).join(',')).sort().join('|');
        const name=o.name||`anonymous:${m.color?.getHexString()||m.type}:${[box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z].map(n=>Math.round(n*100)).join(',')}`;
        origins.set(key,name);
      }
    }
  });
  window.__opsqSurfaceOrigins=origins;
}
export async function installGroundCapture(page) {
  await page.route('**/js/citygen.js',async route=>{
    const res=await route.fetch();await route.fulfill({response:res,body:(await res.text()).replace('const freeArr = function () { this.array = null; };','const freeArr = function () {};')});
  });
  await page.route('**/js/world.js',async route=>{
    const res=await route.fetch(),source=await res.text(),anchor='world.freezeStatic = (shadowOn) => {';
    if(!source.includes(anchor))throw Error('freezeStatic capture anchor missing');
    await route.fulfill({response:res,body:source.replace(anchor,anchor+'\n('+rememberSurfaceOrigins.toString()+')(scene,THREE);')});
  });
}

export async function captureGround(page, bounds = {}) {
  return page.evaluate(async (bounds) => {
    const hp = window.__hp, T = hp.THREE;
    const {EXTRAS,LM_FACE,PARKS} = await import('/js/mapdata.js');
    const {LM_POLY} = await import('/js/landmark_polys.js');
    const foot = await import('/js/foot_surface.js');
    const {footSurfaceY} = await import('/js/world.js');
    const landH = 2, minX=bounds.minX??-80, minZ=bounds.minZ??-10, maxX=bounds.maxX??90, maxZ=bounds.maxZ??180, width=maxX-minX+1, height=maxZ-minZ+1;
    const hint=[[-31,27],[29,27],[41,59],[67,142],[45.7,148.9],[16.7,155.6],[-5.3,159.7],[-20,162],[-47,169],[-65,85],[-35,79],[-31,55]];
    const ring=foot.OPERA_PLAZA_RING || [];
    const oldQuad=[[12,45],[62,58],[78,140],[20,152]];
    const disc=[EXTRAS.square[0]+LM_FACE.opera[0]*9,EXTRAS.square[1]+LM_FACE.opera[1]*9];
    function inside(P,x,z) { let on=false; for(let i=0,j=P.length-1;i<P.length;j=i++) {const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])on=!on;}return on; }
    function margin(P,x,z) { let d=Infinity;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));d=Math.min(d,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));}return d; }
    const pixels=Array.from({length:width*height},(_,i)=>{
      const x=minX+i%width,z=minZ+Math.floor(i/width);
      const region=Math.hypot(x-disc[0],z-disc[1])<=55||inside(oldQuad,x,z)||inside(LM_POLY.square,x,z)||inside(hint,x,z);
      const park=PARKS.some(P=>inside(P,x,z));
      const qh=inside(LM_POLY.quanhoa,x,z)||margin(LM_POLY.quanhoa,x,z)<=.4;
      return {flags:(region?1:0)|(inside(ring,x,z)?2:0)|(park?4:0)|(qh?16:0),surface:Math.round(hp.world.roadNet.surfaceAt(x,z)*1000),foot:Math.round(footSurfaceY(x,z,landH)*1000),hits:[]};
    });
    const hits=[],hitKeys=new Map(), meshes=[],missing=[];
    function hitId(y,o,m,group,meshKey) {
      const record={y:Math.round(y*1000),mesh:o.name||'(unnamed)',meshKey:meshKey||o.name||'(unnamed)',material:m.name||'(unnamed)',group,near:!!o.userData.farHide,polygonOffset:m.polygonOffset?[m.polygonOffsetFactor,m.polygonOffsetUnits]:null};
      const key=JSON.stringify(record);if(!hitKeys.has(key)){hitKeys.set(key,hits.length);hits.push(record);}return hitKeys.get(key);
    }
    hp.scene.updateMatrixWorld(true);
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3(),normal=new T.Vector3(),box=new T.Box3();
    let triangleCount=0; const rimHeights=[],wallVertices=[],waterVertices=[];
    hp.scene.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh)return;
      for(let p=o;p;p=p.parent)if(!p.visible)return;
      if(!o.layers.test(hp.camera.layers))return;
      const g=o.geometry,position=g?.attributes.position;if(!position)return;
      if(!position.array){missing.push(o.name);return;}
      if(!g.boundingBox)g.computeBoundingBox();box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
      if(box.max.x<minX||box.min.x>maxX||box.max.z<minZ||box.min.z>maxZ)return;
      meshes.push(o);
      const idx=g.index, count=idx?idx.count:position.count, groups=g.groups.length?g.groups:[{start:0,count,materialIndex:0}];
      for(const group of groups){
        const m=Array.isArray(o.material)?o.material[group.materialIndex]:o.material;
        if(!m||m.visible===false)continue;
        const poolWater=o.name==='opera_fountain_water';
        if((m.transparent||m.opacity<1)&&!poolWater)continue;
        const start=Math.max(group.start,g.drawRange.start),end=Math.min(group.start+group.count,g.drawRange.start+g.drawRange.count,count);
        for(let i=start;i+2<end;i+=3){
          a.fromBufferAttribute(position,idx?idx.getX(i):i).applyMatrix4(o.matrixWorld);
          b.fromBufferAttribute(position,idx?idx.getX(i+1):i+1).applyMatrix4(o.matrixWorld);
          c.fromBufferAttribute(position,idx?idx.getX(i+2):i+2).applyMatrix4(o.matrixWorld);
          for(const v of [a,b,c]) {
            const r=Math.hypot(v.x-17,v.z-115);
            if(poolWater)waterVertices.push({r,y:v.y});
            else if(r<=5.5&&!m.transparent&&m.opacity>=1)wallVertices.push({r,y:v.y});
          }
          ab.subVectors(b,a);ac.subVectors(c,a);normal.crossVectors(ab,ac).normalize();
          // Front-side undersides are invisible to a downward ray and cannot z-fight with paving.
          if(Math.abs(normal.y)<=.95||Math.max(a.y,b.y,c.y)<landH-.05||(m.side===T.FrontSide&&normal.y<0)||(m.side===T.BackSide&&normal.y>0))continue;
          if(!m.transparent&&m.opacity>=1&&normal.y>.95&&[a,b,c].every(v=>v.y>=landH+.85&&v.y<=landH+1.2&&Math.hypot(v.x-17,v.z-115)>=4.3&&Math.hypot(v.x-17,v.z-115)<=5.5))rimHeights.push(Math.round(Math.max(a.y,b.y,c.y)*1000));
          const x0=Math.max(minX,Math.ceil(Math.min(a.x,b.x,c.x)-1e-6)),x1=Math.min(maxX,Math.floor(Math.max(a.x,b.x,c.x)+1e-6));
          const z0=Math.max(minZ,Math.ceil(Math.min(a.z,b.z,c.z)-1e-6)),z1=Math.min(maxZ,Math.floor(Math.max(a.z,b.z,c.z)+1e-6));
          if(x0>x1||z0>z1)continue;
          const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(den)<1e-9)continue;triangleCount++;
          const triangleKey=[a,b,c].map(v=>[v.x,v.y,v.z].map(n=>Math.round(n*1000)).join(',')).sort().join('|');
          const meshKey=window.__opsqSurfaceOrigins?.get(triangleKey)||o.name;
          for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
            const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den,w=1-u-v;
            if(u< -1e-6||v< -1e-6||w< -1e-6)continue;
            const y=u*a.y+v*b.y+w*c.y,p=pixels[(z-minZ)*width+x-minX];
            if(y>landH+.35){p.flags|=8;continue;}
            if(y<landH-.05)continue;
            const id=hitId(y,o,m,group.materialIndex||0,meshKey);
            const edge=Math.min(u,v,w)<1e-7;const previous=p.hits.find(h=>h.id===id);if(previous)previous.edge&&=edge;else p.hits.push({id,edge});
          }
        }
      }
    });
    const states=[],stateKeys=new Map(),cells=pixels.map(p=>{
      p.hits.sort((a,b)=>hits[b.id].y-hits[a.id].y || Number(/border/.test(hits[b.id].material))-Number(/border/.test(hits[a.id].material)));
      // Triangles sharing a face are one surface; retain distinct mesh/groups.
      const unique=[],edges=[];for(const entry of p.hits){const {id,edge}=entry,h=hits[id];if(!unique.some((k,i)=>{const q=hits[k];return q.meshKey===h.meshKey&&q.y===h.y&&((q.material===h.material&&q.group===h.group)||(edge&&edges[i]));})){unique.push(id);edges.push(edge);}}
      const top=hits[unique[0]];
      // The actual single inset quad is authoritative at the OBB's corner fringe.
      if(/^lmp_quanhoa_qh_pave(?:_near)?$/.test(top?.meshKey||'')&&top.material==='qh_pave')p.flags|=16;
      const row=[p.flags,p.surface,p.foot,unique[0]??-1,unique[1]??-1];
      const key=row.join(',');if(!stateKeys.has(key)){stateKeys.set(key,states.length);states.push(row);}return stateKeys.get(key);
    });
    const rc=new T.Raycaster(),poolRays=[];
    for(let z=-3;z<=3;z++)for(let x=-3;x<=3;x++){if(Math.hypot(x,z)>3)continue;rc.set(new T.Vector3(17+x,30,115+z),new T.Vector3(0,-1,0));const hs=rc.intersectObjects(meshes,false);const first=hs[0];poolRays.push({x:17+x,z:115+z,y:first?Math.round(first.point.y*1000):null,mesh:first?.object.name||'(unnamed)',material:first?(Array.isArray(first.object.material)?first.object.material[first.face.materialIndex]:first.object.material)?.name||'(unnamed)':null,opaque:first?(()=>{const m=Array.isArray(first.object.material)?first.object.material[first.face.materialIndex]:first.object.material;return !!m&&!m.transparent&&m.opacity>=1;})():false});}
    const groundRays=[];
    for(const [x,z] of [[-10,112],[-10,125],[0,136],[10,126],[17,134],[15,140]]) {
      rc.set(new T.Vector3(x,30,z),new T.Vector3(0,-1,0));
      const first=rc.intersectObjects(meshes,false)[0];
      const material=first?(Array.isArray(first.object.material)?first.object.material[first.face.materialIndex]:first.object.material):null;
      groundRays.push({x,z,y:first?Math.round(first.point.y*1000):null,mesh:first?.object.name||null,material:material?.name||null});
    }
    const minOf=(values)=>values.length?values.reduce((a,b)=>Math.min(a,b),Infinity):null;
    const maxOf=(values)=>values.length?values.reduce((a,b)=>Math.max(a,b),-Infinity):null;
    const innerR=minOf(wallVertices.filter(v=>v.r>3&&v.y>=landH+.5).map(v=>v.r));
    const mm=y=>y===null?null:Math.round(y*1000);
    const rim={waterR:maxOf(waterVertices.map(v=>v.r)),innerR,
      waterBottom:minOf(waterVertices.map(v=>v.y)),
      wallBottom:minOf(wallVertices.filter(v=>innerR!==null&&Math.abs(v.r-innerR)<.01).map(v=>v.y))};
    const waterTop=mm(maxOf(waterVertices.map(v=>v.y))),copingTop=maxOf(rimHeights);
    return {schema:1,landH,tier:hp.tier,gpu:hp.gpu,url:location.href,grid:[minX,minZ,width,height],states,cells,hits,ring,region:{disc,quad:oldQuad,square:LM_POLY.square,island:hint,quanhoa:LM_POLY.quanhoa},paving:meshes.filter(o=>/lm_opera_square_paving|opera_sq_stone/.test(o.name)||[].concat(o.material).some(m=>/^opera_plaza_/.test(m.name))).map(o=>({mesh:o.name,castShadow:o.castShadow,groups:o.geometry.groups.length||1})),fountain:{waterTop,copingTop,copingSource:'ring',rim,down:poolRays,groundRays},scan:{triangles:triangleCount,meshes:meshes.length,missing}};
  },bounds);
}

export async function probe(argv=process.argv.slice(2)) {
  const arg=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
  const root=path.resolve(arg('root','.')),tier=+arg('tier','3'),out=path.resolve(arg('out','opsq.json'));
  if(![1,3].includes(tier))throw Error('--tier must be 1 or 3');
  const server=await serveRoot(root,+arg('port','0'));
  let game;
  try {
    game=await openGame({port:server.port,quality:tier===3?'full':'lite',extra:`&qaTier=${tier}&time=12&timefreeze=1&weather=clear&traffic=off&aq=0`,seed:314159,chromeArgs:['--use-angle=metal'],beforeNavigate:installGroundCapture});
    if(!game.hpReadyMs||game.tier!==tier||/SwiftShader|llvmpipe|software/i.test(game.gpu||''))throw Error('Hardware/tier mismatch: '+JSON.stringify({ready:game.hpReadyMs,tier:game.tier,gpu:game.gpu,errors:game.errors}));
    await game.pg.evaluate(()=>{const h=__hp;h.pinQuality(true);h.teleport(5,95,0,.02,.1);h.traffic?.setEnabled(false);h.player.group.visible=false;});
    await game.pg.waitForTimeout(6000);
    const capture=await captureGround(game.pg);
    capture.sourceSha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
    capture.sourceHash=createHash('sha256').update(['js/world.js','js/foot_surface.js','js/lm/quanhoa.js'].map(f=>fs.readFileSync(path.join(root,f))).join('\n')).digest('hex');
    capture.errors=game.errors;capture.capturedAt=new Date().toISOString();
    const json=JSON.stringify(capture);if(Buffer.byteLength(json)>700000)throw Error('Capture exceeds 700 KB: '+Buffer.byteLength(json));
    fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,json+'\n');
    const base=arg('base-capture')?JSON.parse(fs.readFileSync(arg('base-capture'),'utf8')):undefined;
    const result=checkGround(capture,{base});fs.writeFileSync(/\.json$/.test(out)?out.replace(/\.json$/,'.check.json'):out+'.check.json',JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify({out,bytes:json.length,tier:game.tier,gpu:game.gpu,stats:result.stats,ok:result.ok,scan:capture.scan,errors:game.errors}));
    if(argv.includes('--check')&&!result.ok)process.exitCode=1;
    return capture;
  } finally {if(game)await game.close();await server.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await probe();
