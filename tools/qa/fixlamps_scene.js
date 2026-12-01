// Run before freezeStatic/culling: inspect every original placement, not only visible LOD slots.
export function auditScene(scene, world, THREE, landH = 2) {
  const rows = [], surface = world.roadNet.surfaceAt;
  const road = (x, z) => { const s = surface(x, z); return s > .05 && s < .2; };
  const v = new THREE.Vector3(), matrix = new THREE.Matrix4();
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    for (let p = o; p; p = p.parent) if (!p.visible || p.userData.dyn) return;
    const names = []; let source = '';
    for (let p = o; p && p !== scene; p = p.parent) { names.push(p.name); source ||= p.userData.placementSource || ''; }
    const name = names.filter(Boolean).join('/');
    const g = o.geometry, par = g.parameters || {};
    const smallPole = g.type === 'CylinderGeometry' && Math.max(par.radiusTop, par.radiusBottom) < .7 && par.height > .5;
    if (!smallPole && !/lamp|furniture|clutter|bench|trash|sign|pole|post|bollard|urn|cart|umbrella|pot|bed|hedge|\bbin\b|market_(over|ground)|props_(spill|green|aframes|gates)|rail|fence|bollard|signal_poles|planter|flowerbed|garden_(beds|hedges|topiary)/i.test(name)) return;
    if (/^(rails|traffic_signal_lamps)$/.test(name) || /railballast|railway|lamp_(glow|pools)|globe|bridge|hvt|flyover|_jet$/i.test(name)) return;
    const n = o.isInstancedMesh ? o.count : 1;
    for (let i = 0; i < n; i++) {
      if (o.isInstancedMesh) { o.getMatrixAt(i, matrix); matrix.premultiply(o.matrixWorld); }
      else matrix.copy(o.matrixWorld);
      const p = g.attributes.position, cells = new Map(), basePoints=[];
      let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let j = 0; j < p.count; j++) {
        if (g.attributes.aVar && g.attributes.iVar && Math.abs(g.attributes.aVar.getX(j)-g.attributes.iVar.getX(i))>.5) continue;
        v.fromBufferAttribute(p, j);
        if(g.attributes.aG && g.attributes.aPart) {
          const ag=g.attributes.aG,pot=ag.getY(i)>=.5?1:0,tr=ag.getY(i)>=1.5?1:0;
          if(g.attributes.aPart.getX(j)<1.5) {if(!pot)continue;v.x*=tr?2.3:1;v.z*=tr?.8:1;}
          else {v.y=v.y*ag.getZ(i)+.4*pot-.06*(1-pot);v.x*=ag.getW(i)*(tr?2.15:1);v.z*=ag.getW(i)*(tr?.8:1);}
        }
        v.applyMatrix4(matrix);
        if(v.y<minY-.005) basePoints.length=0;
        minY = Math.min(minY,v.y); maxY = Math.max(maxY,v.y);
        if(v.y<=minY+.005) basePoints.push([v.x,v.y,v.z]);
        minX = Math.min(minX,v.x); maxX = Math.max(maxX,v.x); minZ = Math.min(minZ,v.z); maxZ = Math.max(maxZ,v.z);
        const base = world.groundHeightNoDeck(v.x,v.z);
        // Actual solid geometry at pedestrian/vehicle height; overhead arms are allowed.
        if (v.y < base - .3 || v.y > base + 1.6 || !road(v.x,v.z)) continue;
        const key = `${Math.round(v.x)},${Math.round(v.z)}`;
        if (!cells.has(key)) cells.set(key,{x:+v.x.toFixed(2),z:+v.z.toFixed(2),y:+v.y.toFixed(2)});
      }
      const x = (minX+maxX)/2,z=(minZ+maxZ)/2;
      const small = maxX-minX<8 && maxZ-minZ<8;
      let contact=null;
      for(const [px,py,pz] of basePoints) {
        if(py>minY+.005) continue;
        const s=surface(px,pz),gh=world.groundHeightNoDeck(px,pz),expected=(s>0?Math.max(landH,gh):gh)+s,d=py-expected;
        if(!contact || Math.abs(d)<Math.abs(contact.delta)) contact={x:px,z:pz,y:py,expected,delta:d};
      }
      // Potless shrubs use alpha leaf cards, whose transparent corners are not
      // physical roots. Their planted root is the instance origin; pots retain
      // the geometry contact test above.
      if(g.attributes.aG && g.attributes.aG.getY(i)<.5) {
        const e=matrix.elements,px=e[12],py=e[13],pz=e[14],s=surface(px,pz),gh=world.groundHeightNoDeck(px,pz);
        const expected=(s>0?Math.max(landH,gh):gh)+s;
        contact={x:px,z:pz,y:py,expected,delta:py-expected,method:'planted root (alpha foliage)'};
      }
      const groundedType=/^props_(furniture|clutter|market|spill|green)/.test(name)||name==='traffic_signal_poles';
      const grounding = groundedType && small && maxY-minY>.3 && contact && Math.abs(contact.delta)>.12 ? +contact.delta.toFixed(3) : 0;
      rows.push({type:name || g.type,source,instance:i,variant:g.attributes.iVar?.getX(i),x:+x.toFixed(2),z:+z.toFixed(2),minY:+minY.toFixed(3),maxY:+maxY.toFixed(3),grounding,contact:groundedType?contact:undefined,exempt:o.userData.placementExempt,designedRoadHits:o.userData.placementExempt?[...cells.values()]:undefined,roadHits:o.userData.placementExempt?[]:[...cells.values()]});
    }
  });
  for (const t of world.trees?.recs || []) rows.push({type:'tree:'+t.sp,source:t.placementSource||'js/trees.js src='+t.src,x:t.x,z:t.z,exempt:t.median?'designed median':null,roadHits:road(t.x,t.z)&&!t.median?[{x:t.x,z:t.z}]:[]});
  return {rows, checked:rows.length, violations:rows.filter(r=>r.roadHits.length),grounding:rows.filter(r=>r.grounding)};
}
