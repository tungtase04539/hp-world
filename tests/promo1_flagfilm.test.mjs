await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {default:path}=await import('node:path');
const {pathToFileURL}=await import('node:url');
const {execFileSync}=await import('node:child_process');
const T=await import('three');
const base=process.env.FLAGFILM_BASE_REF;
const source=file=>base?execFileSync('git',['show',base+':'+file],{encoding:'utf8',timeout:10000}):fs.readFileSync(file,'utf8');
const load=async (file,transform=s=>s)=>import('data:text/javascript;base64,'+Buffer.from(transform(source(file)).replace(/from\s+(['"])([^'"]+)\1/g,(all,q,spec)=>
  'from '+JSON.stringify(spec==='three'?import.meta.resolve('three'):spec.startsWith('.')?pathToFileURL(path.resolve(path.dirname(file),spec)).href:spec))).toString('base64'));
const {SITE}=await load('js/nq/site.js');
const {NQ_PLAN}=await load('js/lm/thptnq_plan.js');
const {createYardFlag}=await load('js/nq/yard/flag.js');
const {flagpole}=await load('js/lm/kit.js');
const {createCamera}=await load('tools/promo/camera.mjs');
const {loadRise}=await load('tools/promo/school/rise.mjs');
const {createYardProps}=await load('js/nq/yard/props.js');
const {captureFlagSource}=await load('tools/promo/school/crowd.mjs');
const canvas=()=>({width:0,height:0,getContext:()=>new Proxy({},{get:(o,k)=>k in o?o[k]:k==='measureText'?s=>({width:String(s).length*14,actualBoundingBoxAscent:26,actualBoundingBoxDescent:7}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}})});
const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);

test('raised pole retains the site datum, base and collision radius',()=>{
  assert.equal(NQ_PLAN.elements.F1.height_m.top_model,17);
  assert.equal(NQ_PLAN.elements.F1.top,17.4);
  assert.equal(SITE.flagpole.h,17.4);
  assert.equal(SITE.flagpole.base,.8);assert.equal(SITE.flagpole.r,.4);
});
test('cloth is 2.4 by 1.6 metres and clears the roof throughout the salute',()=>{
  for(const tier of [0,1,2,3]){
    const flag=createYardFlag({tier,site:SITE,canvas});
    try{
      const size=flag.mesh.geometry.boundingBox.getSize(new T.Vector3());
      close(size.x,2.4);close(size.y,1.6);
      flag.update({phase:'gather',tPhase:0},0);close(flag.flagY(),2);
      for(const u of [0,.25,.5,.75,1]){
        flag.update({phase:'flag',tPhase:u},u*240000);
        close(flag.flagY(),2+(15.695-2)*u);
      }
      flag.update({phase:'show',tPhase:1},300000);
      close(flag.flagY(),15.695);
      assert.ok(flag.flagY()>Math.max(NQ_PLAN.elements.D6.ridge,13.02)+2,'whole cloth above ridge and pediment');
      const shader={uniforms:{},vertexShader:'#include <begin_vertex>'};flag.mesh.material.onBeforeCompile(shader);
      assert.match(shader.vertexShader,/nqSide \* 0\.119 \* uv\.x/);
    }finally{flag.dispose();}
  }
});
test('only the campus pole shaft grows in radius, static cloth keeps the requested ratio',()=>{
  const cylinders=[],quads=[];
  const B={mk:'flat',mat(){return this;},color(){return this;},cyl(...a){cylinders.push(a);},quad(...a){quads.push(a);},poly(){}};
  flagpole(B,0,0,.8,16.6,{w:2.4,flagHeight:1.6,radiusScale:1.25});
  close(cylinders[0][4],.075);close(cylinders[0][5],.05625);
  close(quads[0][2][1]-quads[0][0][1],1.6);
  flagpole(B,0,0,0,10);close(cylinders[1][4],.06);close(cylinders[1][5],.045);
});
test('film holds only the cloth at the masthead without changing the game hoist',async()=>{
  const {createYardFlag:create}=await load('js/nq/yard/flag.js',captureFlagSource??(s=>s));
  const flag=create({tier:1,site:SITE,canvas});
  try{
    globalThis.__filmRaisedFlag=true;flag.update({phase:'gather',tPhase:0},0);close(flag.flagY(),15.695);
    globalThis.__filmRaisedFlag=false;flag.update({phase:'gather',tPhase:0},0);close(flag.flagY(),2);
  }finally{delete globalThis.__filmRaisedFlag;flag.dispose();}
});
test('static-cloth hiding band follows the new masthead and ignores lower red geometry',()=>{
  for(const height of [12,18.5]){
    const scene=new T.Scene(),positions=[],colors=[];
    for(let i=0;i<4;i++)for(const p of [[-255.3,height,291.47],[-253.0,height,291.47],[-255.3,height+.5,291.47]]){positions.push(...p);colors.push(.63,.023,.016);}
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(Array.from({length:12},(_,i)=>i));
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial());mesh.name='lmp_thptnq_flat';scene.add(mesh);
    const yard=createYardProps({tier:1,site:SITE,now:()=>0,canvas,ceremony:{phases:[]},getState:()=>({phase:'show',tPhase:1,decorOn:false})});scene.add(yard.group);
    try{yard.update(SITE.flagpole,0);assert.equal(geometry.drawRange.count,height===12?Infinity:0);}
    finally{yard.dispose();geometry.dispose();mesh.material.dispose();}
  }
});
test('C1 eases in over 36 frames and preserves every camera sample after the ease',()=>{
  const file='E/flagfilm-rise-fixture.json';
  const original={id:'f07_vuon_len',frames:[1200,1380],duration:3,camera:{move:'crane',y:'abs',path:[[0,4,0],[0,16,20],[0,167,100]],look:{from:[0,3,20],to:[0,2,150]},lens:{fov:[59,74]},timing:[[0,0],[.7,.07],[2,1]]}};
  fs.mkdirSync('E',{recursive:true});fs.writeFileSync(file,JSON.stringify(original));
  let shot;try{shot=loadRise(file);}finally{fs.unlinkSync(file);}
  const old=createCamera(original.camera,{duration:3}),next=createCamera(shot.camera,{duration:3});
  const distance=(a,b)=>Math.hypot(...a.pos.map((v,i)=>v-b.pos[i]));
  const before=distance(old.at(0),old.at(1/60)),after=distance(next.at(0),next.at(1/60));
  assert.ok(after<before*.03,'no one-frame jump to full climb speed');
  assert.equal(shot.camera.craneEaseFrames,36);
  for(let i=36;i<=180;i++)assert.deepEqual(next.at(i/60),old.at(i/60),'unchanged camera at '+i);
  const ds=[];for(let i=1;i<=36;i++)ds.push(distance(next.at((i-1)/60),next.at(i/60)));
  assert.ok(ds.every(d=>d>0),'no reversal or hold');
  assert.deepEqual(shot.frames,original.frames);assert.equal(shot.duration,original.duration);
});
