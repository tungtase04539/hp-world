// Instance buffers belong to InstancedMesh, not to its shared geometry.
// Dispatch their dispose events as well as freeing the cell's owned resources.
export function cityxDisposer(group,geometries,materials){
  let disposed=false;
  return ()=>{
    if(disposed)return;disposed=true;
    group.traverse(o=>{if(o.isInstancedMesh)o.dispatchEvent({type:'dispose'});});
    for(const g of geometries)g.dispose();for(const m of materials)m.dispose();group.clear();
  };
}
