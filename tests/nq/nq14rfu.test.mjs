await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {posix} = await import('node:path');
const THREE = await import('three');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');
const {classifySourceText, UI_TEXT_MODERATORS} = await import('../../tools/source_text_context.mjs');
const ui = await import('../../js/shared/ui_text.js');
const rules = await import('../../js/nq/board/rules.js');
const {createInteriorCamera} = await import('../../js/nq/interior/camera.js');
const {mountPanel} = await import('../../js/nq/interior/panel.js');
const {createNqInterior} = await import('../../js/nq/interior/controller.js');
const hall = await import('../../js/nq/rooms/hanh_lang.js');
const {host, descend, fixtureRooms, cells} = await import('./fixtures/nq01/rooms.test.mjs');
const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const consumers = ['js/net/nametags.js', 'js/club_world.js', 'js/ui/tour-postcard.js', 'js/phone/quan.js', 'js/interior/place_text.js', 'js/interior/shop4.js', 'js/interior/scene.js'];

function offGraph(overrides = new Map()) {
  // Include the online and phone consumers, which the host also loads lazily
  // while nq2011=0. Follow only unconditional imports inside each entry.
  const seen = new Set(), queue = ['js/main.js', 'js/nq/flag.js', ...consumers];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const ast = parse(overrides.get(file) ?? read(file));
    for (const node of ast.body) {
      if (!['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type) || !node.source) continue;
      const spec = node.source.value;
      if (!spec.startsWith('.')) continue;
      const next = posix.normalize(posix.join(posix.dirname(file), spec));
      if (next.endsWith('.js') || next.endsWith('.mjs')) queue.push(next);
    }
  }
  return seen;
}

test('NQ14RFUF OFF startup and all seven non-NQ consumers import only the NQ flag', () => {
  const graph = offGraph();
  assert.deepEqual([...graph].filter(file => file.startsWith('js/nq/')).sort(), ['js/nq/flag.js']);
  for (const file of consumers) {
    assert.ok(graph.has(file), file + ' is covered by the startup graph');
    assert.match(read(file), /from ['"][.\/]+shared\/board_text\.js['"]/);
    const oldImport = read(file).replace('shared/board_text.js', 'nq/board/rules.js');
    assert.ok(offGraph(new Map([[file, oldImport]])).has('js/nq/board/rules.js'), file + ' negative control');
  }
});

test('NQ14RFUF shared moderator retains the NQ re-export identity and filtering contract', async () => {
  const shared = await import('../../js/shared/board_text.js');
  assert.equal(shared.checkBoardText, rules.checkBoardText);
  assert.equal(shared.BOARD_MAX_CHARS, rules.BOARD_MAX_CHARS);
  for (const text of ['Cảm ơn thầy cô', 'NQSCHOOL', 'x'.repeat(141), 'https://example.com']) {
    assert.deepEqual(shared.checkBoardText(text, {freeSay: true}), rules.checkBoardText(text, {freeSay: true}));
  }
  assert.equal(shared.checkBoardText('Cảm ơn thầy cô', {freeSay: true}).ok, true);
  assert.equal(shared.checkBoardText('Cảm ơn thầy cô').ok, false);
  assert.equal(shared.checkBoardText('NQSCHOOL', {freeSay: true}).ok, false);
  assert.equal(shared.checkBoardText('x'.repeat(141), {freeSay: true}).ok, false);
});

test('NQ14RFUF text gate resolves the shared moderator without admitting other paths or options', () => {
  const pins = ['js/nq/board/rules.js#checkBoardText', 'js/shared/board_text.js#checkBoardText'];
  assert.deepEqual(UI_TEXT_MODERATORS, pins);
  assert.deepEqual(ui.UI_TEXT_MODERATORS, pins);
  const prefix = "import {userText,drawUiText} from '../shared/ui_text.js';import {checkBoardText} from '../shared/board_text.js';";
  const classify = source => classifySourceText({path: 'js/interior/probe.js', source});
  const good = classify(prefix + 'drawUiText(ctx,userText(checkBoardText(raw,{freeSay:true})),0,0);');
  assert.deepEqual(good.errors, []);
  assert.deepEqual(good.signs.filter(s => s.unknown), []);
  assert.equal(good.uiText.userSites[0].moderator, pins[1]);
  for (const source of [
    prefix.replace('shared/board_text.js', 'other/board_text.js') + 'drawUiText(ctx,userText(checkBoardText(raw,{freeSay:true})),0,0);',
    prefix + 'drawUiText(ctx,userText(checkBoardText(raw,{freeSay:true,filter})),0,0);',
    prefix + "drawUiText(ctx,userText(checkBoardText('source words',{freeSay:true})),0,0);",
    prefix + 'drawUiText(ctx,userText(raw),0,0);'
  ]) {
    const result = classify(source);
    assert.deepEqual(result.errors, []);
    assert.ok(result.signs.some(s => s.unknown && s.reason.includes('unmoderated user text')), source);
  }
  for (const file of consumers) {
    const result = classifySourceText({path: file, source: read(file)});
    assert.deepEqual(result.errors, [], file);
    assert.ok(result.uiText.userSites.length > 0, file);
    assert.ok(result.uiText.userSites.every(s => s.moderator === pins[1]), file);
    assert.deepEqual(result.signs.filter(s => s.unknown && s.reason.includes('unmoderated user text')), [], file);
  }
});

function playerBox(camera, player, width, height) {
  const corners = [];
  for (const x of [-.25, .25]) for (const y of [0, 1.7]) for (const z of [-.15, .15]) {
    const p = new THREE.Vector3(player.x + x, player.y + y, player.z + z).project(camera);
    corners.push({x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2, z: p.z});
  }
  return {left: Math.min(...corners.map(p => p.x)), right: Math.max(...corners.map(p => p.x)), top: Math.min(...corners.map(p => p.y)), bottom: Math.max(...corners.map(p => p.y)), corners};
}

test('NQ14RFUF portrait corridor follows a two-thirds window with a visible player and FOV at most 46', t => {
  const cell = hall.cellData(), metrics = [];
  for (const [width, height] of [[390, 844], [430, 932]]) {
    const follower = createInteriorCamera();
    let minimum = Infinity, minimumHeadToFoot = Infinity;
    try {
      for (let i = 0; i <= 46; i++) {
        const player = {x: .625 + i * (cell.W - 1.25) / 46, y: 0, z: 1.5};
        follower.follow(player, cell, {portrait: true, aspect: width / height, insets: {width, height, top: 100, bottom: 110}});
        const box = playerBox(follower.camera, player, width, height);
        const px = box.bottom - box.top;
        const foot = new THREE.Vector3(player.x, 0, player.z).project(follower.camera);
        const head = new THREE.Vector3(player.x, 1.7, player.z).project(follower.camera);
        const headToFoot = (head.y - foot.y) * height / 2;
        minimumHeadToFoot = Math.min(minimumHeadToFoot, headToFoot);
        assert.ok(headToFoot >= 28, 'head-to-foot height independent of body width');
        minimum = Math.min(minimum, px);
        assert.ok(px >= 28, `player ${px} CSS px at ${width}, x=${player.x}`);
        assert.ok(box.left >= 0 && box.right <= width && box.top >= 100 && box.bottom <= height - 110, 'player clear of the HUD');
        assert.ok(box.corners.every(p => p.z > -1 && p.z < 1));
        assert.ok(follower.camera.fov >= 43 && follower.camera.fov <= 46);
        const span = cell.W * 2 / 3, centre = Math.max(span / 2, Math.min(cell.W - span / 2, player.x));
        for (const x of [centre - span / 2, centre + span / 2]) for (const y of [0, 3]) for (const z of [0, cell.D]) {
          const p = new THREE.Vector3(x, y, z).project(follower.camera);
          assert.ok(Math.abs(p.x) <= 1 + 1e-9 && (1 - p.y) * height / 2 >= 100 - 1e-9 && (1 - p.y) * height / 2 <= height - 110 + 1e-9, 'two-thirds corridor window fits between the HUD bands');
        }
      }
      const a = follower.camera.position.clone();
      follower.follow({x: 8, y: 0, z: 1.5}, cell, {portrait: true, aspect: width / height});
      assert.ok(Math.abs(a.x - follower.camera.position.x) > 5, 'camera follows along the corridor');
      metrics.push({width, height, minimumPlayerHeight: minimum, minimumHeadToFoot, fov: follower.camera.fov});
    } finally { follower.dispose(); }
  }
  t.diagnostic('NQ14RFUF_PLAYER_BBOX ' + JSON.stringify(metrics));
});

test('NQ14RFUF corridor wall focus also keeps the player readable with a bounded FOV', () => {
  const cell = hall.cellData(), slot = cell.rects.find(r => r.prop === 'slot');
  const focus = new THREE.Box3(new THREE.Vector3(slot.x, 0, slot.z), new THREE.Vector3(slot.x + slot.w, 2.6, slot.z + slot.d));
  for (const [width, height] of [[390, 844], [430, 932]]) {
    const follower = createInteriorCamera();
    try {
      for (const x of [4.7, 7.7, 10.7, 12]) for (const z of [.925, 1.775]) {
        const player = {x, y: 0, z};
        follower.follow(player, cell, {portrait: true, aspect: width / height, focus, insets: {width, height, top: 100, bottom: 110}});
        const head = new THREE.Vector3(x, 1.7, z).project(follower.camera), foot = new THREE.Vector3(x, 0, z).project(follower.camera);
        assert.ok((head.y - foot.y) * height / 2 >= 28, 'readable player beside the wall');
        assert.ok(follower.camera.fov >= 43 && follower.camera.fov <= 46, 'corridor focus never opens to 65 degrees');
        const box = playerBox(follower.camera, player, width, height);
        assert.ok(box.left >= 0 && box.right <= width && box.top >= 100 && box.bottom <= height - 110);
      }
    } finally { follower.dispose(); }
  }
});

test('NQ14RFUF actual corridor arches and piers yield clear body sightlines at T1 and T3', async t => {
  const rows = [];
  for (const tier of [1, 3]) {
    const built = hall.buildCell({tier}), follower = createInteriorCamera(), ray = new THREE.Raycaster();
    await built.ready;
    let faded = 0, checked = 0;
    try {
      for (const [width, height] of [[390, 844], [430, 932]]) for (let i = 0; i <= 46; i++) {
        const player = {x: .625 + i * (built.cell.W - 1.25) / 46, y: 0, z: 1.5};
        follower.follow(player, built.cell, {portrait: true, aspect: width / height, insets: {width, height, top: 100, bottom: 110}});
        follower.cutaway(built.group, player);
        for (const y of [.15, .6, 1, 1.35, 1.7]) {
          const at = new THREE.Vector3(player.x, y, player.z), direction = at.clone().sub(follower.camera.position);
          ray.set(follower.camera.position, direction.clone().normalize()); ray.far = direction.length() - .01;
          for (const hit of ray.intersectObject(built.group, true)) {
            const material = Array.isArray(hit.object.material) ? hit.object.material[hit.face.materialIndex] : hit.object.material;
            assert.ok(material.transparent && material.opacity <= .25 && !material.depthWrite, `opaque ${hit.object.parent.userData.nqPart ?? hit.object.name} at ${player.x}/${y}`);
            faded++;
          }
          checked++;
        }
      }
      assert.ok(faded > 0, 'real corridor geometry was on the camera-to-player rays');
      rows.push({tier, checked, transparentHits: faded});
    } finally { follower.dispose(); built.dispose(); }
  }
  t.diagnostic('NQ14RFUF_SIGHTLINES ' + JSON.stringify(rows));
});

test('NQ14RFUF nearest exit keeps the other actions, callbacks and exactly one Leave button', () => {
  const h = host(), invoked = []; let leaves = 0;
  const panel = mountPanel({...h.options, title: cells.nq_hanh_lang.label, onKey() {}, onAction: id => invoked.push(id), onLeave: () => leaves++});
  const find = cls => descend(panel.el).find(el => el.className.split(/\s+/).includes(cls));
  try {
    panel.setActions([{id: 'exit', act: 'exit', text: 'Leave'}, {id: 'read', act: 'read', text: 'Read'}, {id: 'sit', act: 'sit', text: 'Sit'}]);
    assert.equal(find('nqPrimary').textContent, 'E · Read');
    find('nqPrimary').dispatchEvent({type: 'click'});
    find('nqMore').dispatchEvent({type: 'click'});
    descend(panel.el).find(el => el.dataset.action === 'sit').dispatchEvent({type: 'click'});
    find('nqLeave').dispatchEvent({type: 'click'});
    assert.deepEqual(invoked, ['read', 'sit']); assert.equal(leaves, 1);
    assert.equal(descend(panel.el).filter(el => /Leave/.test(el.textContent) && el.tagName === 'BUTTON').length, 0);
    assert.equal(descend(panel.el).filter(el => el.className.split(/\s+/).includes('nqLeave')).length, 1);
    panel.setActions([{id: 'exit', act: 'leave', text: 'Leave'}]);
    assert.equal(find('nqPrimary').hidden, true);
    assert.equal(find('nqMore').hidden, true);
  } finally { panel.dispose(); }
});

test('NQ14RFUF keyboard E invokes the visible action beside an exit and still leaves at an exit alone', async () => {
  const h = host(), data = structuredClone(cells), cell = data.nq_hanh_lang;
  cell.pointsOut.push({id: 'near_exit_read', act: 'read', x: 1.8, z: 5.5, yaw: 0, o: {label: {vi: 'Read', en: 'Read'}}});
  const {rooms} = fixtureRooms(data); let reads = 0;
  const controller = createNqInterior(h.game, {...h.options, rooms, handlers: {read: () => reads++}});
  try {
    assert.equal(await controller.enter(cell.id), true);
    assert.equal(controller.actions()[0].act, 'exit');
    h.key('e'); await new Promise(setImmediate);
    assert.equal(reads, 1); assert.equal(controller.active, true);
    assert.equal(controller.setPosition({x: .625, z: 4.625}), true);
    assert.equal(await controller.act(), true); assert.equal(controller.active, false);
  } finally { await controller.dispose(); }
});
