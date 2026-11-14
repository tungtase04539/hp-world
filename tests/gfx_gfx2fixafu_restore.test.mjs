await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {createShadowCache}=await import('../js/gfx/shadow/cache.js');

test('GFX2FIXaFU packed depth follows regenerated CPU geometry after context restore',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,1000),sun=new T.DirectionalLight();
  sun.castShadow=true;scene.add(sun);
  const old=new T.BoxGeometry(),source=new T.Mesh(old,new T.MeshLambertMaterial());
  source.name='fab_restore';source.castShadow=true;scene.add(source);
  let target=null,proxy;
  const renderer={info:{render:{calls:0},autoReset:true},autoClear:true,
    getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},getClearColor:c=>c.set(0),getClearAlpha:()=>1,
    setClearColor(){},clear(){},getViewport:v=>v.set(0,0,64,64),setViewport(){},
    getScissor:v=>v.set(0,0,64,64),setScissor(){},getScissorTest:()=>false,setScissorTest(){},
    render(root){for(const o of root.children){proxy=o;assert.ok(o.geometry.attributes.position.array,'packed upload needs the current CPU buffer');}}};
  const cache=createShadowCache({renderer,scene,sun,camera,profile:'T3'});
  try{
    cache.update({sunDir:{x:0,y:1,z:0}});assert.equal(proxy.geometry,old);
    // citygen releases arrays on upload, then replaces source.geometry in its
    // webglcontextrestored listener. The packed owner must borrow the new one.
    old.attributes.position.array=null;
    source.geometry=new T.BoxGeometry(2,3,4);old.dispose();
    const refreshes=cache.stats().cascades[0].static;
    cache.update({sunDir:{x:0,y:1,z:0}});
    assert.equal(proxy.geometry,source.geometry);
    assert.equal(cache.stats().cascades[0].static,refreshes+1,'replacement invalidates the static map without relying on a teleport');
    let disposed=0;source.geometry.addEventListener('dispose',()=>disposed++);cache.dispose();
    assert.equal(disposed,0,'the packed owner must never dispose borrowed geometry');
  }finally{cache.dispose();source.geometry.dispose();source.material.dispose();}
});
