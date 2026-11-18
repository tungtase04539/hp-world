await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const fs=await import('node:fs');
const THREE=await import('three');
const api=await import('../js/lm/place_signs.js');
const {PLACE_SIGN_GEOMETRY:G}=await import('../js/lm/place_sign_face.js');
const raw=JSON.parse(fs.readFileSync(new URL('../content/places/info.json',import.meta.url)));
const rows=Object.keys(raw.places).map((id,i)=>({id,position:[i*5,10],normal:[0,1],y:2.25}));
const dispose=v=>{v.disposePaint?.();v.mesh.geometry.dispose();v.mesh.material.map.dispose();v.mesh.material.dispose();};

test('the merged geometry has two iron posts, stone bases, ball tops, cornice and an eight-degree backward face',async()=>{
  const v=api.buildPlaceSignMesh(rows,3);
  try{
    await v.ready;
    const geo=v.mesh.geometry;geo.computeBoundingBox();
    assert.ok(Math.abs(geo.boundingBox.max.y-2.7)<1e-6);
    assert.ok(Math.abs(geo.boundingBox.min.y)<1e-6);
    assert.ok(Math.abs(geo.boundingBox.max.x-1.11)<1e-6);
    assert.ok(Math.abs(geo.boundingBox.min.x+1.11)<1e-6);
    const positions=geo.attributes.position,normals=geo.attributes.normal,front=geo.attributes.placeFace;
    assert.ok(front,'one geometry carries a face-only emission mask');
    const points=[];for(let i=0;i<front.count;i++)if(front.getX(i)===1){points.push([positions.getX(i),positions.getY(i),positions.getZ(i)]);assert.ok(Math.abs(normals.getY(i)-Math.sin(8*Math.PI/180))<1e-6);}
    assert.equal(points.length,4);
    const top=points.filter(p=>p[1]>G.board.centerY),bottom=points.filter(p=>p[1]<G.board.centerY);
    assert.ok(top.every(p=>p[2]<bottom[0][2]),'top leans away from the viewer');
    const matrix=new THREE.Matrix4();rows.forEach((r,i)=>{v.mesh.getMatrixAt(i,matrix);assert.deepEqual(matrix.elements.slice(12,15),[r.position[0],r.y,r.position[1]]);});
  }finally{dispose(v);}
});

test('the complete inventory stays one draw call and one exposure-compensated atlas within the owner allowance',async()=>{
  for(const tier of [1,3]){
    const v=api.buildPlaceSignMesh(rows,tier);
    try{
      await v.ready;assert.equal(v.budget.calls,1);assert.equal(v.mesh.count,33);assert.equal(v.mesh.userData.noCull,true);
      const m=v.mesh.material;assert.equal(m.map,m.emissiveMap);assert.equal(m.map.generateMipmaps,false);assert.equal(m.toneMapped,true);
      if(tier===1)assert.ok(v.budget.textureBytes-497664<=500000);
      const exposed=.55*m.emissive.r*1.18;
      assert.ok(Math.abs(exposed-.45*1.18)<1e-9);assert.ok(exposed<.87*.65,'emission stays below the bloom knee even at exposure 4');
      const shader={vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};m.onBeforeCompile(shader);
      assert.match(shader.fragmentShader,/totalEmissiveRadiance \*= vPlaceFace/);
      assert.match(shader.vertexShader,/vMapUv=mix/);
      assert.equal(v.mesh.children.length,0,'no extra lights, meshes or draw calls');
    }finally{dispose(v);}
  }
});

test('painting waits for both Vietnamese font subsets and FontFaceSet.ready; disposed signs never reappear',async()=>{
  const doc=globalThis.document,loads=[],pending=[];let finishSet;
  doc.fonts={load:(font,text)=>{loads.push({font,text});return new Promise(resolve=>pending.push(resolve));},ready:new Promise(resolve=>{finishSet=resolve;})};
  const v=api.buildPlaceSignMesh(rows.slice(0,2),1),cancelled=api.buildPlaceSignMesh(rows.slice(0,1),1);
  try{
    assert.equal(v.mesh.visible,false);assert.equal(v.mesh.material.map.version,1);
    assert.ok(loads.some(l=>l.font.startsWith('800')&&l.font.includes('Baloo 2')&&/Ễ.*Ờ/.test(l.text)));
    assert.ok(loads.some(l=>l.font.startsWith('600')&&l.font.includes('Be Vietnam Pro')&&/đường/.test(l.text)));
    pending.forEach(resolve=>resolve());await Promise.resolve();assert.equal(v.mesh.visible,false);
    cancelled.disposePaint();finishSet();await v.ready;await cancelled.ready;
    assert.equal(v.mesh.visible,true);assert.equal(cancelled.mesh.visible,false);
    const dayVersion=v.mesh.material.map.version;v.mesh.material.emissiveIntensity=.55;v.mesh.onBeforeRender();
    assert.ok(v.mesh.material.map.version>dayVersion,'night repaints the same texture');
    const nightVersion=v.mesh.material.map.version;v.mesh.onBeforeRender();assert.equal(v.mesh.material.map.version,nightVersion,'no per-frame texture uploads');
    v.mesh.material.emissiveIntensity=0;v.mesh.onBeforeRender();assert.ok(v.mesh.material.map.version>nightVersion);
  }finally{delete doc.fonts;dispose(v);dispose(cancelled);}
});

test('only the two slim posts collide, in the sign orientation; the centre and elevated floors remain open',()=>{
  for(const normal of [[0,1],[1,0],[.6,.8]]){
    const row={position:[10,20],normal,y:2};
    const centre={x:10,z:20,y:2};api.pushFromSignPosts(centre,[row]);assert.deepEqual(centre,{x:10,z:20,y:2});
    for(const side of [-1.01,1.01]){
      const x=10+normal[1]*side,z=20-normal[0]*side,p={x,z,y:2};api.pushFromSignPosts(p,[row]);
      assert.ok(Math.abs(Math.hypot(p.x-x,p.z-z)-.455)<1e-8);
      const upper={x,z,y:8};api.pushFromSignPosts(upper,[row]);assert.deepEqual(upper,{x,z,y:8});
    }
  }
});

test('the larger board edge cannot enter a solid or block the entrance corridor',()=>{
  const world={groundHeight:()=>2,roadNet:{surfaceAt:()=>.25},isFree:()=>true,landmarkHit:(x,z,r)=>x+r>1.02};
  const state=api.worldProbe(world,()=>2.25)(0,0,{normal:[0,1],forecourt:true});
  assert.equal(state.insideSolid,false,'the old centre-only probe misses this wall');
  assert.equal(state.obstructed,true,'the widened sign edge catches the wall');
  const safe={y:2.25,walkable:true,sidewalk:true,kerbDistance:3};
  const result=api.solveSignPlacement({entrance:[0,0],normal:[0,1]},(x)=>Math.abs(x)<1.9?safe:{...safe,obstructed:true});
  assert.equal(result,null,'do not fall back to a lateral offset that covers the door axis');
});
