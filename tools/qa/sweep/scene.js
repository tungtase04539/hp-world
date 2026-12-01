// Browser-side structural checks. Findings are candidates, never automatic edits.
export function inspect(hp, point) {
  const T=hp.THREE, findings=[], rc=new T.Raycaster(), down=new T.Vector3(0,-1,0);
  const targets=hp.scene.children.filter(o=>o.visible&&!/sky|water|traffic|avatar|player/i.test(o.name));
  rc.camera=hp.camera;
  const add=(type,score,o,detail)=>findings.push({type,score,detail,object:o?.name||'',source:o?.userData?.placementSource||'unresolved',x:point.x,z:point.z});
  const seenGeo=new Set();
  hp.scene.traverse(o=>{
    if(!o.isMesh||!o.visible)return;
    const pos=o.geometry?.attributes.position;if(!pos)return;
    if(pos.array&&!seenGeo.has(pos)) {
      seenGeo.add(pos);
      for(let i=0;i<pos.array.length;i++)if(!Number.isFinite(pos.array[i])) {add('NaN-geometry',100,o,{index:i});break;}
    }
    if(!o.matrixWorld.elements.every(Number.isFinite))add('NaN-transform',100,o,{});
    if(o.getWorldPosition(new T.Vector3()).distanceTo(hp.camera.position)>100)return;
    for(const m of Array.isArray(o.material)?o.material:[o.material]) {
      if(m?.map&&(!m.map.image||m.map.image.width===0))add('missing-texture',85,o,{material:m.name});
      if(m?.emissiveIntensity>2&&!/lamp|light|glow|signal|window|sky/i.test(o.name+' '+m.name))add('emissive-material',60,o,{material:m.name,intensity:m.emissiveIntensity});
    }
  });
  // Vertical probes use rendered triangles, including independent pavements/decks.
  // Edges/open water are excluded; errors may still be intentional stairs -> review.
  for(let dx=-6;dx<=6;dx+=3)for(let dz=-6;dz<=6;dz+=3){
    const x=point.x+dx,z=point.z+dz,expected=hp.world.footSurfaceY?.(x,z)??hp.gh(x,z);
    if(expected<1)continue;
    rc.set(new T.Vector3(x,expected+1, z),down);rc.far=4;
    const hit=rc.intersectObjects(targets,true).find(h=>h.face&&h.face.normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(h.object.matrixWorld)).y>.5);
    if(!hit||expected-hit.point.y>.35)add('surface-gap',65,hit?.object,{probe:[x,z],expected,actual:hit?.point.y??null});
  }
  const floors=hp.scene.children.filter(o=>o.visible&&/^(ground|sidewalk|roads|lake_(promenade|corner)|.*deck)/i.test(o.name));
  for(const row of hp.world.placementAudit?.rows||[]) {
    if(!row.contact||row.contact.method||Math.hypot(row.x-point.x,row.z-point.z)>45)continue;
    const c=row.contact;
    rc.set(new T.Vector3(c.x,c.y+1.2,c.z),down);rc.far=2.7;
    const hit=rc.intersectObjects(floors,true).find(h=>h.face&&h.face.normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(h.object.matrixWorld)).y>.5);
    if(hit&&Math.abs(c.y-hit.point.y)>.16)findings.push({type:c.y>hit.point.y?'prop-floating':'prop-sunk',score:78,source:row.source,object:row.type,x:row.x,z:row.z,detail:{bottom:c.y,surface:hit.point.y,delta:c.y-hit.point.y}});
  }
  return findings;
}
