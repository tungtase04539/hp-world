await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createHash}=await import('node:crypto');
const T=await import('three');
const {prepareKits,kitsLegacyGeometry}=await import('../js/gfx/kits/runtime.js');

test('GFX2FIXaFUFU disabled kits permit legacy geometry regeneration',async()=>{
  assert.equal(await prepareKits({search:'?gfx2=0'}),false);
  const buffer={n:3},geometry={setAttribute(){assert.fail('disabled kits cannot add an attribute');}};
  assert.doesNotThrow(()=>kitsLegacyGeometry(buffer,geometry),'restore must accept an OFF session without legacyBuffers');
});

test('GFX2FIXaFUFU citygen replaces released CPU geometry on repeated restores',async()=>{
  const previous={search:location.search,Worker:globalThis.Worker,getElementById:document.getElementById};
  const listeners=new Map(),canvas={addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn);}};
  // The flag was requested, but runtime preparation fell back to legacy. This
  // is the full-look T1 failure: citygen must tolerate that OFF kits session.
  location.search='?gfx2=kits';
  globalThis.Worker=class{postMessage(){}terminate(){}};
  document.getElementById=id=>id==='scene'?canvas:null;
  let fabric,D,dead;
  try{
    const city=await import('../js/citygen.js');
    D=city.fabricData();dead=D.dead.slice();D.dead.fill(1);
    let selected=0;for(let b=101;b<D.nB&&selected<128;b+=29){D.dead[b]=0;selected++;}
    const scene=new T.Scene();
    fabric=city.buildRealFabric(scene,{groundHeightNoDeck:()=>2,landH:2,log:false});
    const meshes=[...fabric.meshes,...fabric.detMeshes,...fabric.nearMeshes];
    assert.ok(fabric.meshes.length>1,'exercise multiple real RB tiles');
    if(process.env.HP_TIER!=='1'){
      assert.ok(fabric.detMeshes.length>0,'exercise detail geometry');
      assert.ok(fabric.nearMeshes.length>0,'exercise near geometry');
    }
    const attributes=g=>Object.entries({...g.attributes,index:g.index});
    const digest=g=>attributes(g).map(([name,a])=>[name,a.itemSize,a.normalized,a.count,
      createHash('sha256').update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength)).digest('hex')]);
    const expected=meshes.map(m=>digest(m.geometry));
    const restore=listeners.get('webglcontextrestored'),lose=listeners.get('webglcontextlost');
    assert.ok(restore?.length&&lose?.length,'use the production canvas listeners');
    for(let cycle=0;cycle<3;cycle++){
      const old=meshes.map(m=>m.geometry),disposed=new Map();let phase='restore';
      old.forEach((g,i)=>{
        g.addEventListener('dispose',()=>{
          if(phase==='restore')assert.notEqual(meshes[i].geometry,g,'geometry borrowers see the replacement during a standalone restore');
          disposed.set(i,(disposed.get(i)||0)+1);
        });
        // Some tiles have never uploaded; others have released every array.
        if(i%2===0)for(const [,a]of attributes(g)){a.onUploadCallback();assert.equal(a.array,null);}
      });
      if(cycle<2){
        phase='lost';assert.doesNotThrow(()=>{for(const listener of lose)listener();});
        assert.equal(disposed.size,meshes.length,'detach old WebGL handles before the context is restored');
        phase='restore';
      }
      assert.doesNotThrow(()=>{for(const listener of restore)listener();});
      for(const [i,m]of meshes.entries()){
        assert.notEqual(m.geometry,old[i],'replace the geometry object before the next frame');
        assert.deepEqual(digest(m.geometry),expected[i],'regeneration preserves every attribute and index byte');
        assert.ok(m.geometry.boundingBox&&m.geometry.boundingSphere,'bounds remain CPU independent');
        assert.equal(m.geometry.getAttribute('kitLegacy'),undefined,'OFF kits do not attach fade attributes');
        for(const [,a]of attributes(m.geometry)){a.onUploadCallback();assert.equal(a.array,null,'replacement keeps upload-release callbacks');}
      }
      assert.equal(disposed.size,meshes.length,'dispose every superseded geometry');
      assert.ok([...disposed.values()].every(n=>n===1),'dispose each old geometry once, including standalone restore');
    }
  }finally{
    if(dead)D.dead.set(dead);
    if(fabric){for(const m of [...fabric.meshes,...fabric.detMeshes,...fabric.nearMeshes])m.geometry.dispose();fabric.material.dispose();}
    location.search=previous.search;globalThis.Worker=previous.Worker;
    if(previous.getElementById)document.getElementById=previous.getElementById;else delete document.getElementById;
  }
});
