// The cast enters the production remote-avatar renderer through its public API.
// This module is evaluated in the packaged page; it never changes shipped files.
export const CAST = Object.freeze([
  {netId: 201, gender: 'male', look: 'hs'},
  {netId: 202, gender: 'female', look: 'hs'},
  {netId: 203, gender: 'female', look: 'hs_bow'},
  {netId: 204, gender: 'female', look: 'hs_bow'},
  {netId: 205, gender: 'male', look: 'hsw'},
  {netId: 206, gender: 'female', look: 'hsw'},
  {netId: 207, gender: 'male', look: 'cn'},
  {netId: 208, gender: 'female', look: 'cn'},
  {netId: 209, gender: 'male', look: 'le'},
  {netId: 210, gender: 'female', look: 'le'},
  {netId: 211, gender: 'male', look: 'none', outfit: 36},
  {netId: 212, gender: 'female', look: 'none', outfit: 37},
]);

export async function installCast(cast) {
  const hp = window.__hp;
  const [{createRemoteAvatars, encodeAppearance}, {withN1Gender}, {withRoleplay}, {SITE, toWorld}, {yardLayout}] = await Promise.all([
    import('/js/net/remote_avatars.js'), import('/js/shared/n1.js'), import('/js/shared/roleplay.js'),
    import('/js/nq/site.js'), import('/js/nq/yard/decor.js'),
  ]);
  const rigs = new Map(), handles = new WeakMap();
  const {addN1PostAnimation} = await import('/js/n1_character.js');
  const offObserve = addN1PostAnimation(rig => handles.set(rig.group, rig));
  const remote = createRemoteAvatars({scene: hp.scene, world: hp.world, camera: hp.camera, tier: 3});
  let placements = new Map(), clock = 1000, frozen = false;
  const anchor = new hp.THREE.Vector3(-240, 3.6, 283);
  const lookRows = cast.map(({netId, look}) => ({netId, look}));
  const appearance = row => withRoleplay(withN1Gender(encodeAppearance({seed: row.netId, mask: false, height: .5}), row.gender), row.outfit ?? 0, 0);
  for (const [i, row] of cast.slice(0, 6).entries()) {
    const p = {x: -242 + i % 6 * 1.3, y: 2.04, z: 281 + Math.floor(i / 6) * 2, yaw: Math.PI / 2, spd: 0, state: 0};
    placements.set(row.netId, p);
    const before = new Set(hp.scene.children);
    remote.enter(row.netId, p, appearance(row), clock);
    remote.nqLooks(lookRows);
    remote.frame(1 / 60, clock, anchor);
    for (const object of hp.scene.children) if (!before.has(object) && object.type === 'Group') rigs.set(row.netId, object);
  }
  const tick = () => {
    if (frozen) return;
    clock += 1000 / 60;
    for (const [id, p] of placements) remote.update(id, p, clock);
    remote.frame(1 / 60, clock, anchor);
    remote.tags.mesh.visible = false;
    hp.player.group.visible = !!window.__beauty?.showPlayer;
    for (const child of hp.player.group.children) if (child.isSprite) child.visible = false;
  };
  const off = hp.hooks.on('frame', tick);
  const status = id => {
    const group = rigs.get(id);
    // Observe the real rig through the existing post-animation hook.
    const root = group?.getObjectByName('N1_' + cast.find(row => row.netId === id).gender);
    const school = remote.nqOf(id);
    const meshes = [];
    root?.traverseVisible(mesh => { if (mesh.isSkinnedMesh) meshes.push({name: mesh.name, vertices: mesh.geometry.attributes.position.count,
      triangles: (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3, material: mesh.material.name}); });
    return {...handles.get(group)?.n1Status(), rootName: root?.name, metadata: root?.userData, meshes,
      garment: root?.children.filter(child => child.name.startsWith('N2_')).map(child => child.name), school};
  };
  window.__beauty = {
    remote, rigs, handles, cast, SITE, toWorld, layout: yardLayout(SITE), showPlayer: false,
    freeze(on = true) { frozen = on; },
    place(rows, focus) {
      frozen = false;
      placements = new Map();
      if (focus) anchor.set(...focus);
      for (const row of cast) if (!rows.some(p => p.id === row.netId)) { remote.leave(row.netId); rigs.delete(row.netId); }
      for (const row of rows) {
        const p = {x: row.x, y: row.y ?? 2.04, z: row.z, yaw: row.yaw ?? Math.PI / 2, spd: row.speed ?? 0, state: row.state ?? 0};
        placements.set(row.id, p);
        const before = new Set(hp.scene.children);
        remote.enter(row.id, p, appearance(cast.find(c => c.netId === row.id)), clock);
        remote.nqLooks(lookRows);
        remote.frame(1 / 60, clock, anchor);
        for (const object of hp.scene.children) if (!before.has(object) && object.type === 'Group') rigs.set(row.id, object);
        remote.emote(row.id, 0);
      }
      tick();
    },
    emote(id, emote = 1) { remote.emote(id, emote); },
    receipt() {
      return remote.positions().filter(row => !row.hidden).map(row => ({...row, look: cast.find(c => c.netId === row.netId).look,
        position: rigs.get(row.netId)?.position.toArray(), status: status(row.netId), school: remote.nqOf(row.netId)}));
    },
    dispose() { off(); offObserve(); remote.dispose(); },
  };
  return {cast: cast.length, site: SITE, layout: yardLayout(SITE)};
}
