// Shared by the consumer regression and the single-context native probe.
const attributes = ['position', 'normal', 'color'];
const residueY = Math.fround(0.014);
export const solidShape = shape => !['liquid', 'layer', 'side'].includes(shape);
const check = (ok, message) => { if (!ok) throw new Error(message); };

export function snapshot(geometry) {
  return Object.fromEntries(attributes.map(key => [key, geometry.attributes[key].array.slice()]));
}

// Observe the hidden suffix through the public state API. No production hooks or
// primitive/segment formulas: raw never collapses the ingredient ranges, whereas
// garnish and chopsticks have distinct, documented collapse positions.
function layout(serving) {
  const geometry = serving.object.children[0].geometry;
  const plated = serving.setState({ state: 'plated' });
  const original = snapshot(geometry);
  serving.setState({ state: 'raw' });
  const p = geometry.attributes.position.array;
  let chopsticksStart = p.length / 3;
  while (chopsticksStart > plated.vesselVertices) {
    const at = (chopsticksStart - 1) * 3;
    if (p[at] !== 0 || p[at + 1] !== 0 || p[at + 2] !== 0) break;
    chopsticksStart--;
  }
  let garnishStart = chopsticksStart;
  while (garnishStart > plated.vesselVertices) {
    const at = (garnishStart - 1) * 3;
    if (p[at] !== 0 || p[at + 1] !== residueY || p[at + 2] !== 0) break;
    garnishStart--;
  }
  check(garnishStart % 3 === 0 && chopsticksStart % 3 === 0, 'suffix must end on triangle boundaries');
  serving.setState({ state: 'eaten' });
  const authoredPositions = original.position.slice();
  authoredPositions.set(p.subarray(chopsticksStart * 3), chopsticksStart * 3);
  serving.setState({ state: 'plated' });
  return { original, authoredPositions, vesselVertices: plated.vesselVertices, garnishStart, chopsticksStart };
}

export function describeServing(build, table, options) {
  const serving = build({ ...options, lookTable: table });
  check(serving.ok, 'authored serving rejected: ' + JSON.stringify(options));
  try {
    check(serving.object.children.length === 1 && serving.object.children[0].isMesh, 'one owned mesh');
    const mesh = serving.object.children[0], geometry = mesh.geometry;
    const info = layout(serving), food = table.foods.find(f => f.id === options.foodId);
    const ranges = [];
    let start = info.vesselVertices;
    // Authored prefixes expose part boundaries without reproducing the builder.
    // The serving under test always uses the complete, unchanged authored table.
    for (let count = 1; count <= food.parts.length; count++) {
      let end = info.garnishStart;
      if (count < food.parts.length) {
        const prefix = build({ ...options, lookTable: { ...table, foods: [{ ...food, parts: food.parts.slice(0, count) }] } });
        check(prefix.ok, 'authored prefix rejected');
        try {
          const observed = layout(prefix), vertices = observed.garnishStart - observed.vesselVertices;
          end = info.vesselVertices + vertices;
          for (const key of attributes) for (let at = 0; at < vertices * 3; at++) {
            check(observed.original[key][observed.vesselVertices * 3 + at] === info.original[key][info.vesselVertices * 3 + at], 'authored prefix changed ' + key);
          }
        } finally { prefix.dispose(); prefix.dispose(); }
      }
      check(end >= start && end % 3 === 0, 'ordered triangle range');
      ranges.push({ start, end, shape: food.parts[count - 1].shape });
      start = end;
    }
    check(start === info.garnishStart, 'complete ingredient partition');
    return { serving, mesh, geometry, material: mesh.material, ranges, ...info, ...options };
  } catch (error) { serving.dispose(); throw error; }
}

const vector = (THREE, values, at) => new THREE.Vector3().fromArray(values, at);
const angle = (a, b) => Math.atan2(a.clone().cross(b).length(), a.dot(b)) * 180 / Math.PI;
const collapsed = (p, at) => [3, 6].every(offset => [0, 1, 2].every(k => p[at + k] === p[at + offset + k]));

export function measureNormals(THREE, descriptor, state) {
  const { geometry, original, ranges, vesselVertices, garnishStart } = descriptor;
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array;
  const scales = { raw: [0.9, 0.85, 1], cooking: [1, 0.94, 1], overdone: [1, 0.85, 1], eaten: [0.8, 0.2, 0.8] };
  // Oracle B uses THREE's general matrix inversion/transposition, independently
  // of the componentwise production implementation. Oracle A uses actual edges.
  const matrix = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().makeScale(...(scales[state] || [1, 1, 1])));
  const result = {
    vertices: p.length / 3, triangles: p.length / 9, vesselVertices,
    rangeVertices: garnishStart - vesselVertices, normalVersion: geometry.attributes.normal.version,
    finite: true, maxUnitError: 0, maxAngleDegrees: 0, maxPlanarDot: 0,
    maxExpectedChangeDegrees: 0, sideFlips: 0, planarTriangles: 0, planarEdges: 0,
    noncollapsedVertices: 0, collapsedTriangles: 0, keptSolidTriangles: 0,
    preservedNormalVertices: 0, preservedNormalErrors: 0, collapseErrors: 0,
    smoothVertices: 0, topVertices: 0, bottomVertices: 0,
  };
  let rangeIndex = 0;
  for (let vertex = 0; vertex < p.length / 3; vertex += 3) {
    while (rangeIndex < ranges.length && vertex >= ranges[rangeIndex].end) rangeIndex++;
    const range = ranges[rangeIndex], inside = range && vertex >= range.start && vertex < range.end;
    const removed = inside && state === 'eaten' && solidShape(range.shape) && Math.floor((vertex - range.start) / 3) % 5 !== 0;
    const at = vertex * 3, isCollapsed = collapsed(p, at);
    if (removed && !isCollapsed) result.collapseErrors++;
    if (isCollapsed) result.collapsedTriangles++;
    if (inside && state === 'eaten' && solidShape(range.shape) && !removed) result.keptSolidTriangles++;
    const transformed = inside && !removed && Boolean(scales[state]);
    const planar = [3, 6].every(offset => [0, 1, 2].every(k => Math.abs(original.normal[at + k] - original.normal[at + offset + k]) < 1e-6));
    for (let corner = 0; corner < 3; corner++) {
      const index = at + corner * 3, before = vector(THREE, original.normal, index), actual = vector(THREE, n, index);
      result.finite &&= [p[index], p[index + 1], p[index + 2], ...actual].every(Number.isFinite);
      const expected = before.clone();
      if (transformed) {
        expected.applyMatrix3(matrix);
        if (expected.length() < 1e-12) expected.copy(before);
        else expected.normalize();
      }
      if (!isCollapsed) {
        result.noncollapsedVertices++;
        result.maxUnitError = Math.max(result.maxUnitError, Math.abs(actual.length() - 1));
      }
      if (before.length() >= 1e-12 && actual.length() >= 1e-12) {
        result.maxAngleDegrees = Math.max(result.maxAngleDegrees, angle(actual, expected));
        result.maxExpectedChangeDegrees = Math.max(result.maxExpectedChangeDegrees, angle(before, expected));
        if (actual.dot(before) <= 0) result.sideFlips++;
      } else if (!actual.equals(expected)) result.preservedNormalErrors++;
      if (!transformed) {
        result.preservedNormalVertices++;
        if ([0, 1, 2].some(k => !Object.is(n[index + k], original.normal[index + k]))) result.preservedNormalErrors++;
      }
      if (inside && solidShape(range.shape)) result[before.y >= 0 ? 'topVertices' : 'bottomVertices']++;
      if (inside && !planar && !isCollapsed) result.smoothVertices++;
    }
    if (!inside || !planar || isCollapsed) continue;
    result.planarTriangles++;
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
      const edge = vector(THREE, p, at + b * 3).sub(vector(THREE, p, at + a * 3));
      if (edge.length() < 1e-6) continue;
      edge.normalize(); result.planarEdges++;
      for (let corner = 0; corner < 3; corner++) {
        const normal = vector(THREE, n, at + corner * 3).normalize();
        result.maxPlanarDot = Math.max(result.maxPlanarDot, Math.abs(normal.dot(edge)));
      }
    }
  }
  return result;
}

export function assertNormals(result, label) {
  check(result.finite, label + ': finite positions/normals');
  check(result.maxUnitError < 1e-5, label + ': noncollapsed normals must be unit: ' + result.maxUnitError);
  check(result.maxAngleDegrees < 0.1, label + ': inverse-transpose direction error ' + result.maxAngleDegrees + ' degrees (limit 0.1)');
  check(result.maxPlanarDot < 1e-4, label + ': planar normal must be perpendicular to unit deformed edges: ' + result.maxPlanarDot);
  check(result.sideFlips === 0, label + ': normals must keep the original side');
  check(result.preservedNormalErrors === 0, label + ': original normals on identity/collapsed/outside vertices');
  check(result.collapseErrors === 0, label + ': removed solid triangles must collapse');
}
