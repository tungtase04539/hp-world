// NQROOF1: native raster proof using the real emitted buffers and independent
// plan masks. Run only through tools/qa/gpulock.mjs. No remote requests.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {PW_URL} from '../pw.mjs';
import {acquireGpu} from '../gpulock.mjs';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const label=arg('label','after'),out=path.resolve(arg('out','/Users/macstudio/hp-world-work/jobs-out/ROOF_SHARED'));
const root=path.resolve(arg('build','E/dist')),meshRoot=path.resolve('E');
const pageErrors=[],report={label,runs:[],pageErrors};fs.mkdirSync(out,{recursive:true});
const html='<!doctype html><script type="importmap">{"imports":{"three":"/lib/three.module.js"}}</script><script type="module">import * as T from "three";window.T=T;</script>';
const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  if(p==='/'){res.setHeader('Content-Type','text/html');res.end(html);return;}
  const file=/^\/lib\/three\.[a-z.]+\.js$/.test(p)?path.join(root,p.slice(1)):/^\/mesh-T[13]\.json$/.test(p)?path.join(meshRoot,label+p.replace('/mesh','-mesh')):null;
  if(!file||!fs.existsSync(file)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':'application/json');fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const release=await acquireGpu('NQROOF1 roof raster audit'),{chromium}=await import(PW_URL);let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:768,height:768}});page.on('pageerror',e=>pageErrors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.T);
  for(const tier of [3,1]){
    const result=await page.evaluate(async tier=>{
      const T=window.T,data=await (await fetch('/mesh-T'+tier+'.json')).json(),renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
      renderer.setSize(768,768);renderer.setPixelRatio(1);renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
      document.body.replaceChildren(renderer.domElement);document.body.style.margin='0';
      const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),gpu=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      const F=data.features,owners=new Map();
      for(const f of F)for(const r of f.ranges)for(let j=r.start;j<r.start+r.count;j+=3){const key=r.key+':'+j;if(!owners.has(key))owners.set(key,[]);owners.get(key).push(f);}
      const all=[];for(const b of data.buffers)for(let j=0;j<b.i.length;j+=3)all.push({key:b.key,twoSided:b.twoSided,fs:owners.get(b.key+':'+j)||[],p:b.i.slice(j,j+3).flatMap(i=>b.p.slice(i*3,i*3+3))});
      const inside=(p,P)=>{let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
      const green=new T.MeshBasicMaterial({color:0x00ff00,side:T.FrontSide}),greenBoth=new T.MeshBasicMaterial({color:0x00ff00,side:T.DoubleSide}),red=new T.MeshBasicMaterial({color:0xff00ff,side:T.DoubleSide});
      const geom=p=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));return g;};
      const rows=[];
      for(const r of data.regions){
        const host={S2:'D7',S8:'D7',S9:'D8'}[r.id]||r.id,ps=r.polygons.flat(),min=[0,1].map(i=>Math.min(...ps.map(p=>p[i]))),max=[0,1].map(i=>Math.max(...ps.map(p=>p[i]))),size=Math.max(max[0]-min[0],max[1]-min[1])+1,c=[(min[0]+max[0])/2,(min[1]+max[1])/2];
        const scene=new T.Scene();scene.background=new T.Color(0x000000);const good=[],both=[],bad=[];
        for(const t of all){
          const fs=t.fs.filter(f=>f.id===host||f.id.startsWith(host+'_')||host==='D6'&&f.id==='C2_tile_planes'||host==='D9'&&f.id==='ground_D9');if(!fs.length)continue;
          const accepted=t.key.startsWith('tileFR|')||fs.some(f=>f.kind==='parapet'||f.kind==='canopy'||f.kind==='roof-flashing'||f.kind==='roof-gutter'||f.id==='detail_Y5_canopy'||f.kind==='roof'&&(f.finished||f.roofKind===0||host==='N1')||host==='D9'&&/^(ground_)?D9$/.test(f.id));
          (accepted?(t.twoSided?both:good):bad).push(...t.p);
        }
        const gg=geom(good),dg=geom(both),bg=geom(bad);scene.add(new T.Mesh(gg,green),new T.Mesh(dg,greenBoth),new T.Mesh(bg,red));
        const cam=new T.OrthographicCamera(-size/2,size/2,size/2,-size/2,.1,100);cam.position.set(c[0],45,c[1]);cam.up.set(0,0,-1);cam.lookAt(c[0],0,c[1]);
        renderer.render(scene,cam);const pixels=new Uint8Array(768*768*4);gl.readPixels(0,0,768,768,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let samples=0,failed=0;const examples=[];
        for(let y=0;y<768;y++)for(let x=0;x<768;x++){
          const p=[c[0]+((x+.5)/768-.5)*size,c[1]-((y+.5)/768-.5)*size];
          if(!r.polygons.some(P=>inside(p,P))||r.holes.some(P=>inside(p,P)))continue;
          // Coverage at pixel centres; the matching masks use no antialiasing.
          samples++;const i=(y*768+x)*4;if(pixels[i+1]<240){failed++;if(examples.length<4)examples.push(p);}
        }
        rows.push({id:r.id,samples,failed,coverage:1-failed/samples,examples});
        // Preserve the render, not a reconstructed diagram.
        rows.at(-1).image=renderer.domElement.toDataURL('image/jpeg',.86).split(',')[1];
        // Nearby roofs/trees can hide a small canopy in the packaged city.
        // Isolated emitted geometry also gets four exact 45-degree views.
        const roofY=Math.max(...good.filter((_,i)=>i%3===1),...both.filter((_,i)=>i%3===1))-1,views=[];
        for(const [direction,dx,dz]of [['NE',1,-1],['SE',1,1],['SW',-1,1],['NW',-1,-1]]){
          const view=new T.OrthographicCamera(-size*.8,size*.8,size*.8,-size*.8,.1,300);
          view.position.set(c[0]+dx*size,roofY+size*Math.SQRT2,c[1]+dz*size);view.lookAt(c[0],roofY,c[1]);renderer.render(scene,view);
          views.push({direction,image:renderer.domElement.toDataURL('image/jpeg',.86).split(',')[1]});
        }
        rows.at(-1).obliques=views;
        gg.dispose();dg.dispose();bg.dispose();
      }
      green.dispose();greenBoth.dispose();red.dispose();renderer.dispose();return {tier,gpu,rows};
    },tier);
    assert.match(result.gpu,/Apple|Metal/i);assert.doesNotMatch(result.gpu,/SwiftShader|llvmpipe|software/i);
    for(const r of result.rows){
      const image=Buffer.from(r.image,'base64');delete r.image;assert.ok(image.length<2e6);fs.writeFileSync(path.join(out,label+'_mask_T'+tier+'_'+r.id+'.jpg'),image);
      for(const v of r.obliques){const bytes=Buffer.from(v.image,'base64');delete v.image;assert.ok(bytes.length<2e6);v.file=label+'_mask_T'+tier+'_'+r.id+'_'+v.direction+'.jpg';fs.writeFileSync(path.join(out,v.file),bytes);}
    }
    report.runs.push(result);console.log('NQROOF1_RASTER',JSON.stringify(result));
  }
  assert.deepEqual(pageErrors,[]);
  if(label==='after')for(const run of report.runs)for(const row of run.rows)assert.ok(row.coverage>=.995,'T'+run.tier+' '+row.id+' rendered roof coverage '+row.coverage);
}finally{
  await browser?.close();release();const closed=new Promise(r=>server.close(r));server.closeAllConnections();await closed;
  fs.writeFileSync(path.join(out,'raster_'+label+'.json'),JSON.stringify(report,null,2)+'\n');
}
process.exit(0);
