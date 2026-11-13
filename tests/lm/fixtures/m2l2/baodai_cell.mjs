// cell_shot owns the camera. Rotate the centred model to select the requested view.
export async function buildCell(opts = {}) {
  const tier = Number(opts.tier ?? 3), view = opts.view ?? 'east';
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw new TypeError('tier must be 0..3');
  if (!['east', 'nw', 'aerial'].includes(view)) throw new TypeError('view must be east, nw or aerial');
  const url = new URL(location.href);
  url.searchParams.set('qa', '1'); url.searchParams.set('qaTier', String(tier)); url.searchParams.set('lmproc', 'off');
  history.replaceState(null, '', url);
  const { TIER } = await import('../../../../js/device.js');
  if (TIER !== tier) throw new Error('adapter TIER ' + TIER + ' != requested tier ' + tier);
  const THREE = await import('three');
  const { initKit } = await import('../../../../js/lm/kit.js');
  const { makeCtx } = await import('../../../../js/lm/index.js');
  const { groundHeightNoDeck } = await import('../../../../js/terrain.js');
  const { default: mod, lmTarget } = await import('../../../../js/lm/ds_baodai.js');
  const world = { lmMasses: [], facadeMats: [], roadNet: null }; initKit(world);
  const { k, pend } = makeCtx('baodai', lmTarget, { world, LAND_H: 2, groundHeightNoDeck }, null);
  const info = mod.build(k), group = new THREE.Group();
  const stats = { tris: 0, calls: 0, tier: TIER, view };
  for (const B of pend.builders) {
    const flushed = B.flush(group, 'lmp_baodai'); stats.tris += flushed.tris; stats.calls += flushed.calls.length;
  }
  // Preview context only: the real hill makes skirt and stair contact visible.
  const positions = [], indices = [], nx = 25, nz = 24;
  for (let z = 0; z <= nz; z++) for (let x = 0; x <= nx; x++) {
    const p = k.toWorld(-26 + x * 2, -22 + z * 2);
    positions.push(p[0], groundHeightNoDeck(...p), p[1]);
  }
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const a = z * (nx + 1) + x, b = a + 1, c = a + nx + 1, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const groundGeometry = new THREE.BufferGeometry();
  groundGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  groundGeometry.setIndex(indices); groundGeometry.computeVertexNormals();
  const groundMaterial = new THREE.MeshLambertMaterial({ color: 0x7a6447 });
  const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial); groundMesh.name = 'preview_real_ground'; group.add(groundMesh);
  if (opts.night) {
    const { NIGHT_U } = await import('../../../../js/daynight.js'); NIGHT_U.value = 1;
    for (const material of world.facadeMats) material.emissiveIntensity = .95;
    group.traverse(o => { if (o.material?.emissiveMap) o.material.emissiveIntensity = .95; });
  }
  // Undo the world frame before choosing a camera-facing model rotation.
  for (const mesh of group.children) {
    mesh.geometry.translate(-k.F.ox, -info.y0, -k.F.oz);
    mesh.geometry.rotateY(-k.F.th);
  }
  const yaw = 35 * Math.PI / 180;
  const worldViewDir = view === 'nw' ? [-Math.SQRT1_2, -Math.SQRT1_2] : [1, 0];
  const localViewDir = k.toLocal(k.F.ox + worldViewDir[0], k.F.oz + worldViewDir[1]);
  group.rotation.y = yaw - Math.atan2(localViewDir[0], localViewDir[1]);
  if (view === 'aerial') group.rotation.x = 22 * Math.PI / 180;
  const bounds = new THREE.Box3().setFromObject(group), size = bounds.getSize(new THREE.Vector3()), centre = bounds.getCenter(new THREE.Vector3());
  const W = size.x + 2, D = size.z + 2, H = size.y + 1;
  group.position.set(W / 2 - centre.x, -bounds.min.y, D / 2 - centre.z);
  return { group, cell: { W, D, H, lights: { day: opts.night ? {
    hemi: ['#adbed2', '#3e3930', .45], sun: ['#9ab6d7', .35],
  } : { hemi: ['#fff6dc', '#697f80', 2.0], sun: ['#fff0d2', 2.1] } } },
    info: { tier: TIER, requestedTier: tier, view, worldViewDir, night: !!opts.night, source: info, stats },
    stats: () => ({ ...stats }),
    dispose() { group.traverse(o => o.geometry?.dispose()); groundMaterial.dispose(); group.clear(); },
  };
}
