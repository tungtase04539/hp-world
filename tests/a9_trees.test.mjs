import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { assertTreeContract } from './helpers/nx36a_tree_contract.mjs';
await import('./net/register.mjs');
const THREE = await import('three');
const { ROADS_DT } = await import('../js/mapdata.js');
const source = fs.readFileSync(new URL('../js/trees.js', import.meta.url), 'utf8');
const hash = value => createHash('sha256').update(value).digest('hex');
// Exercise the real module at every tier, with its real geometry and placement dependencies.
// Only device selection is substituted; canvas is the shared no-rasterisation Node fixture.
const modules = new Map();
async function load(tier, tag = '') {
  const key = tier + tag;
  if (!modules.has(key)) {
    const code = source.replace("import { TIER } from './device.js';", `const TIER = ${tier};`)
      .replace(/from '(\.\/[^']+)'/g, (_, p) => `from '${new URL(p, new URL('../js/', import.meta.url))}'`)
      + '\nexport { genKit, KIT_DEFS, buildAtlasCanvas, cellRect, CROWN };'
      + `\n//# sourceURL=a9-trees-${key}.js`;
    modules.set(key, await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')));
  }
  return modules.get(key);
}
const BASE_TRIS = [538,550,642,722,540,574,550,450,248,290,384,1642,264,140,136,1068,596,598,352,296,140];
const BASE_STREET_TOTAL = 3905718;
const BASE_SITE_HASH = '7a61c3a638092e06bf8064c923a20585ab4d9847e9fd5682b0ae696c74a0dfc1';
const BASE_RECORD_HASH = '5b4d3cab2ffcfcdf1de218a27b6f985321f77068f8bc0a5b1148ddfd55d26fc3';
const historical = JSON.parse(fs.readFileSync(new URL('./fixtures/nx36a/history.json', import.meta.url), 'utf8'));
const approvedChange = JSON.parse(fs.readFileSync(new URL('./fixtures/nx36a/approved-change.json', import.meta.url), 'utf8'));

test('historical A9 proof keeps both original digests, counts and old-kit total', () => {
  assert.equal(historical.sites.length,7474);
  assert.equal(historical.records.length,7440);
  assert.equal(hash(JSON.stringify(historical.sites)),BASE_SITE_HASH);
  assert.equal(hash(JSON.stringify(historical.records.map(({x,z,sp,kit})=>[x,z,sp,kit]))),BASE_RECORD_HASH);
  assert.equal(historical.records.reduce((n,r)=>n+BASE_TRIS[r.kit],0),BASE_STREET_TOTAL);
});
// Count connected leaf components, not vertices/4: a palm frond has several quads but is one cluster.
function clusters(geo) {
  const kinds = geo.attributes.aKind.array, indices = geo.index.array;
  const parent = Int32Array.from(kinds, (_, i) => i), used = new Set();
  const root = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < indices.length; i += 3) {
    const [a,b,c] = indices.slice(i,i+3);
    if (![a,b,c].every(j => kinds[j] >= 2 && kinds[j] < 3)) continue;
    parent[root(b)] = root(a); parent[root(c)] = root(a); used.add(a); used.add(b); used.add(c);
  }
  return new Set([...used].map(root)).size;
}
const generated = new Map();
for (const tier of [0,1,2,3]) {
  const m = await load(tier);
  generated.set(tier, m.KIT_DEFS.map((d,i) => m.genKit(d,1000+i*17)));
  test(`TIER ${tier}: atlas POT, 24 cells fill the atlas without overlap or UV bleed`, () => {
    const canvas = m.buildAtlasCanvas(), dims = tier < 2 ? [1024,512] : [2048,1024];
    assert.deepEqual([canvas.width,canvas.height], dims);
    const boxes = Array.from({length:24}, (_,i) => m.cellRect(i));
    let area = 0;
    for (const [i,a] of boxes.entries()) {
      assert.ok(a.u0 >= 0 && a.u1 <= 1 && a.v0 >= 0 && a.v1 <= 1);
      const padded = m.cellRect(i,3);
      assert.ok(padded.u0 > a.u0 && padded.u1 < a.u1 && padded.v0 > a.v0 && padded.v1 < a.v1);
      area += (a.u1-a.u0)*(a.v1-a.v0);
      for (const b of boxes.slice(i+1)) assert.ok(a.u1 <= b.u0 || b.u1 <= a.u0 || a.v1 <= b.v0 || b.v1 <= a.v0);
    }
    assert.equal(area,1, 'no wasted row');
    assert.equal(boxes[13].u0-boxes[12].u0,1/8, 'wash/bark shader offset remains valid');
    assert.equal(boxes[13].v0,boxes[12].v0);
  });
}

test('every TIER 1 species/variant retains at least 60% of TIER 3 leaf clusters', () => {
  const low = generated.get(1), high = generated.get(3);
  for (let i=0;i<high.length;i++) {
    const a=clusters(low[i].geo), b=clusters(high[i].geo);
    assert.ok(a >= b*.6, `kit ${i} (${low[i].def.form}): ${a}/${b}`);
    assert.equal(low[i].tris,low[i].geo.index.count/3);
    for (const attr of Object.values(low[i].geo.attributes)) assert.ok(attr.array.every(Number.isFinite));
  }
  assert.deepEqual(generated.get(0).map(k=>k.tris),low.map(k=>k.tris));
  const before = BASE_TRIS.reduce((a,b)=>a+b,0), after = low.reduce((n,k)=>n+k.tris,0);
  assert.ok(after <= before*1.05, `all 21 kits: ${before} -> ${after}`);
});

test('leaf vertex tints do not amplify the atlas into yellow patches', () => {
  for (const tier of [1,3]) for (const [i,k] of generated.get(tier).entries()) {
    if (['palm','fan'].includes(k.def.form)) continue; // old palm fronds retain their brown tint
    const kinds=k.geo.attributes.aKind.array, c=k.geo.attributes.color.array;
    for (let v=0;v<kinds.length;v++) if (kinds[v]>=2 && kinds[v]<3) {
      const [r,g,b]=c.subarray(v*3,v*3+3);
      assert.ok(r/b >= .93 && r/b <= 1.075, `T${tier} kit${i}: red/blue ${r/b}`);
      assert.ok(Math.max(r,g,b)<=1.08, `T${tier} kit${i}: highlight boost`);
    }
  }
});

test('J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract', async t => {
  const captures = [];
  for (const tag of ['street','street-repeat']) {
    const m = await load(1,tag), sites=[];
    const approvedRoot = approvedChange.records.added[0];
    assert.equal(m.trunkNear(approvedRoot.x,approvedRoot.z,.05),false,'fresh module has no inherited trunk grid');
    // Same fixture as tests/j5_fidelity.test.mjs, independent of its unavailable facade_fp.json.
    m.plantStreetTrees({ROADS_DT,R:1600,landH:2,groundHeightNoDeck:()=>2,isWater:()=>false,
      colliders:[],addCollider:(x,z,r)=>sites.push({x,z,r})});
    assert.equal(sites.length,7474);
    for (const [pano,x,z,n] of [['320',-37.8,1064.8,2],['062',-265.5,-521,15],['183',-504.8,-463.4,6],
      ['217',-61.9,-879.6,3],['218',-60.4,-809.1,13],['220',-57.8,-686.6,23],['322',-53.1,986.1,21],
      ['547',-595.6,-216.2,15],['549',-594.5,-267,15]]) {
      assert.equal(sites.filter(p=>Math.hypot(p.x-x,p.z-z)<40).length,n,`pano_${pano}`);
    }
    const scene = new THREE.Scene(), sys = m.buildTrees(scene,{ROADS_DT,R:1600,groundHeight:()=>2,facade:false});
    assert.equal(sys.recs.length,7440);
    const kitCosts = sys.kits.map((k,i) => {
      if (!k) return null;
      assert.equal(k.tris,k.geo.index.count/3,`kit ${i}: cost is measured from real indexed geometry`);
      for (const attr of Object.values(k.geo.attributes)) assert.ok(attr.array.every(Number.isFinite));
      return { sp:m.KIT_DEFS[i].sp, triangles:k.geo.index.count/3 };
    });
    const cost = assertTreeContract({ sites, records:sys.recs, kitCosts, baseKitCosts:BASE_TRIS, historical, approvedChange });
    for (const r of sys.recs) {
      assert.ok(r.full >= m.CROWN[r.sp][0]);
      assert.equal(m.trunkNear(r.x,r.z,.05),true,'final trunk grid contains every retained root');
    }
    captures.push({ sites, records:sys.recs, kitCosts, baseKitCosts:BASE_TRIS, cost });
  }
  assert.deepEqual(captures[0],captures[1],'fresh modules reproduce sites, final attributes/identities and indexed costs');
  t.diagnostic(`NX36a sites=${captures[0].cost.siteCount} records=${captures[0].cost.recordCount} old-kit=${captures[0].cost.counterfactual} indexed=${captures[0].cost.triangles} cap=${captures[0].cost.cap}`);
  // The scope regression captures real A9 output for its checker mutations and fresh-process comparison.
  if (process.env.NX36A_CAPTURE_FILE) fs.writeFileSync(process.env.NX36A_CAPTURE_FILE,JSON.stringify(captures[0]));
});

test('trunkNear keeps strict radius semantics, negative coordinates and grid boundaries', async () => {
  const m=await load(2,'trunks'), points=[[-4.01,-8.01],[-.01,.01],[3.99,8.01],[12,-12]];
  for (const [x,z] of points) m.plant('sau',x,z,{exact:1,median:1});
  for (const [x,z,r] of [[-4.01,-8.01,.01],[-4.11,-8.01,.1],[-4,-8,.05],[0,0,.02],[4.1,8,.2],[8,0,1],[12,-12,0],[-8,0,3]]) {
    assert.equal(m.trunkNear(x,z,r),points.some(([a,b])=>(a-x)**2+(b-z)**2<r*r),`${x},${z},${r}`);
  }
});

test('atlas CPU source is released after upload and regenerated on context restore; actual MSAA selects alpha', async () => {
  const m=await load(3,'lifecycle'),scene=new THREE.Scene();let previous=0;scene.onBeforeRender=()=>previous++;
  m.plant('sau',0,0,{exact:1,median:1,full:1});
  const sys=m.buildTrees(scene,{facade:false,groundHeight:()=>0,R:500});
  const mesh=scene.children.find(o=>o.isInstancedMesh&&o.material.map&&!o.material.map.isRenderTargetTexture),tex=mesh.material.map;
  const original=tex.image;assert.deepEqual([original.width,original.height],[2048,1024]);
  tex.onUpdate();assert.equal(tex.image,null);assert.deepEqual([original.width,original.height],[1,1]);assert.equal(sys.stats().mem.canvasMB,0);
  const events={},cam=new THREE.PerspectiveCamera(60,1,.1,1000);cam.position.set(0,8,20);cam.lookAt(0,8,0);
  let target=null,antialias=false;
  const renderer={capabilities:{isWebGL2:true},domElement:{addEventListener:(name,fn)=>events[name]=fn},
    getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},getContext:()=>({getContextAttributes:()=>({antialias})}),
    getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,getClearColor:c=>c.set(0),getClearAlpha:()=>1,setClearColor(){},clear(){},render(){},autoClear:true};
  const frame=()=>scene.onBeforeRender(renderer,scene,cam,target);
  frame();assert.equal(mesh.material.alphaToCoverage,false);
  antialias=true;frame();assert.equal(mesh.material.alphaToCoverage,true);
  target={samples:0};frame();assert.equal(mesh.material.alphaToCoverage,false,'MSAA canvas does not make a single-sample target MSAA');
  target={samples:4};frame();assert.equal(mesh.material.alphaToCoverage,true);
  events.webglcontextrestored();assert.ok(tex.image);assert.deepEqual([tex.image.width,tex.image.height],[2048,1024]);
  tex.onUpdate();assert.equal(tex.image,null);assert.equal(previous,4,'previous render hook is preserved');
});

// Real canvas/WebGL regression when the host supplies Chromium + Playwright. No install/network.
// Node's shared canvas fixture above cannot measure painted pixels. CI without a browser reports a skip.
const chromePath = process.env.CHROME_PATH || '/usr/bin/chromium';
const playwrightPath = process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs';
const hasRasterBrowser = fs.existsSync(chromePath) && fs.existsSync(playwrightPath);
// A9 protocol: horizontal camera, 20 m, FOV 85, 512², 0°/60°/120°, actual leaf shader/atlas.
// The denominator includes ALL gaps: convex hull of visible leaf pixel squares (±0.5 px).
const rasterPage = String.raw`<!doctype html><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><script type="module">
import * as T from 'three';
const tier=+new URLSearchParams(location.search).get('tier');
const m=await import('/a9-source.js?tier='+tier);
const atlas=m.buildAtlasCanvas(), s=atlas.height/4, context=atlas.getContext('2d');
const cells=m.CELL_SLOTS.map(([x,y,w],id)=>{
  const d=context.getImageData(x*s,y*s,w*s,s).data;let weight=0,r=0,g=0,b=0,bright=0;
  for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;weight+=a;r+=d[i]/255*a;g+=d[i+1]/255*a;b+=d[i+2]/255*a;
    if((.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])/255>.65)bright+=a;}
  r/=weight;g/=weight;b/=weight;const max=Math.max(r,g,b),delta=max-Math.min(r,g,b);
  const hue=60*(max===r?((g-b)/delta+6)%6:max===g?(b-r)/delta+2:(r-g)/delta+4);
  return {id,luma:.2126*r+.7152*g+.0722*b,hue,bright:bright/weight};
});
const renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(512,512);
const target=new T.WebGLRenderTarget(512,512,{samples:0});
const tex=new T.CanvasTexture(atlas);tex.colorSpace=T.NoColorSpace;tex.premultiplyAlpha=true;tex.anisotropy=tier>=2?8:4;
const mat=new T.MeshLambertMaterial({map:tex,vertexColors:true,alphaTest:.04,side:T.DoubleSide});
mat.onBeforeCompile=sh=>{m.patchShader(sh,false);sh.fragmentShader=sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.rgb=vec3(1.0);');};
m.U.uWind.value=0;m.U.uBloom.value.set(0,0);m.U.uA2C.value=0;
const scene=new T.Scene();scene.background=new T.Color(0);
const camera=new T.PerspectiveCamera(85,1,.1,200),pixels=new Uint8Array(512*512*4),coverage=[];
function hull(points){
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lo=[],hi=[];for(const p of points){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p);}
  for(let i=points.length-1;i>=0;i--){const p=points[i];while(hi.length>1&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p);}
  lo.pop();hi.pop();return lo.concat(hi);
}
for(let i=0;i<m.KIT_DEFS.length;i++){
  const k=m.genKit(m.KIT_DEFS[i],1000+i*17),geo=k.geo,idx=[],kind=geo.attributes.aKind.array,v=geo.index.array;
  for(let j=0;j<v.length;j+=3)if(kind[v[j]]>=2&&kind[v[j]]<3)idx.push(v[j],v[j+1],v[j+2]);geo.setIndex(idx);
  geo.setAttribute('aInst',new T.InstancedBufferAttribute(new Float32Array([1,0,0,m.CROWN[k.def.sp][0]]),4));
  geo.setAttribute('aShape',new T.InstancedBufferAttribute(new Float32Array([0,1,0,0]),4));
  const mesh=new T.InstancedMesh(geo,mat,1);mesh.setMatrixAt(0,new T.Matrix4());mesh.frustumCulled=false;scene.add(mesh);
  for(const angle of [0,Math.PI/3,Math.PI*2/3]){
    const center=(k.base+k.top)/2;camera.position.set(Math.sin(angle)*20,center,Math.cos(angle)*20);camera.lookAt(0,center,0);
    renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,512,512,pixels);
    let count=0,clipped=false;const edges=[];
    for(let y=0;y<512;y++){let min=512,max=-1;for(let x=0;x<512;x++)if(pixels[(y*512+x)*4]>127){count++;min=Math.min(min,x);max=Math.max(max,x);if(x===0||x===511||y===0||y===511)clipped=true;}
      if(max>=0)for(const x of [min-.5,max+.5])for(const yy of [y-.5,y+.5])edges.push([x,yy]);}
    const h=hull(edges);let area=0;for(let j=0;j<h.length;j++){const p=h[j],q=h[(j+1)%h.length];area+=p[0]*q[1]-p[1]*q[0];}area=Math.abs(area)/2;
    coverage.push({kit:i,sp:k.def.sp,angle,cover:count/area,leafPixels:count,hullArea:area,clipped});
  }
  scene.remove(mesh);geo.dispose();
}
tex.dispose();mat.dispose();target.dispose();renderer.dispose();window.result={tier,cells,coverage};
</script>`;

test('raster canopy floor and species cell colours survive the small atlas', {
  skip: !hasRasterBrowser && 'set CHROME_PATH + PW_PATH to run the real raster check', timeout:120000,
}, async t => {
  const {chromium}=await import(playwrightPath);
  const root=new URL('../',import.meta.url),errors=[];
  const server=http.createServer((req,res)=>{
    const u=new URL(req.url,'http://localhost');let body,type='text/javascript';
    if(u.pathname==='/favicon.ico'){res.writeHead(204).end();return;}
    if(u.pathname==='/probe.html'){body=rasterPage;type='text/html';}
    else if(u.pathname==='/a9-source.js'){
      body=source.replace("import { TIER } from './device.js';",`const TIER=${+u.searchParams.get('tier')};`)
        .replaceAll("from './","from '/js/")+'\nexport {genKit,KIT_DEFS,buildAtlasCanvas,CELL_SLOTS,CROWN,U,patchShader};';
    }else{
      const url=new URL('.'+u.pathname,root);
      if(!url.href.startsWith(root.href)){res.writeHead(403).end();return;}
      try{body=fs.readFileSync(url);}catch{res.writeHead(404).end();return;}
    }
    res.writeHead(200,{'Content-Type':type});res.end(body);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath:chromePath,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    for(const tier of [1,3]){
      const context=await browser.newContext({viewport:{width:512,height:512},serviceWorkers:'block'}),page=await context.newPage();
      page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      await page.goto(`http://127.0.0.1:${server.address().port}/probe.html?tier=${tier}`);
      await page.waitForFunction(()=>window.result,null,{timeout:60000});
      const {cells,coverage}=await page.evaluate(()=>window.result);
      assert.equal(coverage.length,63);
      for(const row of coverage){
        assert.ok(!row.clipped && row.leafPixels>0,`T${tier} kit${row.kit}: valid complete canopy`);
        assert.ok(row.cover>=.7,`T${tier} kit${row.kit} at ${row.angle}: ${(row.cover*100).toFixed(2)}%`);
      }
      // Bounds are on painted, alpha-weighted sRGB means; sparse edge/twig/bark/flower cells are not leaf clusters.
      for(const [species,ids,minHue,maxLuma] of [
        ['xacu',[0,1],87,.59],['sau',[2],83,.60],['da',[3],90,.54],['bang',[4,5],89,.58],
        ['banglang',[6],87,.58],['shoot',[7],83,.54],['phuong',[8,9],89,.54],['palm',[15],85,.56],['hedge',[23],92,.52],
      ]){
        const group=ids.map(id=>cells[id]);
        for(const c of group){assert.ok(c.luma>=.35&&c.luma<=maxLuma,`T${tier} ${species} cell${c.id}: luma ${c.luma}`);
          assert.ok(c.hue>=minHue&&c.hue<=105,`T${tier} ${species} cell${c.id}: hue ${c.hue}`);
          assert.ok(c.bright<=.10,`T${tier} ${species} cell${c.id}: lime highlight fraction ${c.bright}`);}
        assert.ok(Math.max(...group.map(c=>c.luma))-Math.min(...group.map(c=>c.luma))<=.025,`${species}: cell mean spread`);
        assert.ok(Math.max(...group.map(c=>c.hue))-Math.min(...group.map(c=>c.hue))<=4,`${species}: cell hue spread`);
      }
      t.diagnostic(`T${tier}: 63 canopy views >=70%; nine species palettes within luminance/hue bounds`);
      await context.close();
    }
    assert.deepEqual(errors,[],'no page or shader errors');
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
