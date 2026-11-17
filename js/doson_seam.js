// Pure correction for decoded corridor cells. IDs name one position vertex:
// roads:<zero-based-index> or ground:<zero-based-index>. No ring cell is edited.
export function applySeam(cell, seam) {
  if (cell?.schema !== 'hp.doson.cell/1') return cell;
  if (seam?.schema !== 'hp.doson.seam-patch/1' || !Array.isArray(seam.snaps)) throw new TypeError('Invalid seam patch');
  const rows = seam.snaps.filter(s => s.cell === cell.key);
  if (!rows.length) return cell;
  const seen = new Set(), changes = [];
  for (const snap of rows) {
    const match = /^(roads|ground):(0|[1-9][0-9]*)$/.exec(snap.id);
    if (!match || seen.has(snap.id) || ![snap.dx, snap.dz, snap.dy].every(d => Number.isFinite(d) && Math.abs(d) <= .5)) throw new TypeError('Invalid seam snap');
    seen.add(snap.id);
    const kind = match[1], index = Number(match[2]), attr = cell.meshes?.[kind]?.position;
    if (kind === 'ground' && (snap.dx !== 0 || snap.dz !== 0)) throw new TypeError('Ground seam only changes height');
    if (attr?.size !== 3 || !(attr.array instanceof Float32Array) || attr.array.length % 3 || !Number.isSafeInteger(index) || index >= attr.array.length / 3) throw new TypeError('Missing decoded seam vertex');
    const offset = index * 3, before = Array.from(attr.array.slice(offset, offset + 3));
    if (!before.every(Number.isFinite) || Math.abs(Math.hypot(before[0], before[2]) - 10000) > 30) throw new RangeError('Vertex outside seam');
    const after = before.map((v, k) => v + [snap.dx, snap.dy, snap.dz][k]);
    if (Math.hypot(after[0], after[2]) < 10000 - .05) throw new RangeError('Snap enters ring ownership');
    changes.push({kind, offset, after});
  }
  // Validate the complete patch before allocating or writing a changed cell.
  const result = {...cell, meshes: {...cell.meshes}}, arrays = new Map();
  for (const {kind, offset, after} of changes) {
    if (!arrays.has(kind)) {
      const mesh = cell.meshes[kind], position = {...mesh.position, array: mesh.position.array.slice()};
      arrays.set(kind, position.array); result.meshes[kind] = {...mesh, position};
    }
    arrays.get(kind).set(after, offset);
  }
  return result;
}
