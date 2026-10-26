// These attributes are written in a compact prefix before every render.
// Upload every live instance, including newly occupied slots after count grows.
const ranges = new WeakMap();
function dirtyPrefix(attribute, count) {
  if (!attribute) return;
  let range = ranges.get(attribute);
  if (!range) { range = {start:0,count:0}; ranges.set(attribute,range); }
  range.count = count * attribute.itemSize;
  attribute.clearUpdateRanges();
  // r160 consumes/clears updateRanges after upload; retain the record ourselves
  // to avoid allocating one object per attribute on every frame.
  attribute.updateRanges.push(range);
  attribute.needsUpdate = true;
}

export function updateActorBatch(mesh, count, attributes) {
  mesh.count = count;
  if (!count) return;
  dirtyPrefix(mesh.instanceMatrix, count);
  dirtyPrefix(mesh.instanceColor, count);
  if (attributes) for (const key in attributes) dirtyPrefix(attributes[key], count);
}
