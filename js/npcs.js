import * as audio from './audio.js';
import { makeHumanoid } from './character.js';
import { tx, onLangChange } from './i18n.js';

// D3-6 adapter: the catalog is fetched by the integration package. No JSON or net module is
// imported here; the server supplies gameHour and remains authoritative for interaction.
const QUEST_SCHEMES = Object.freeze([
  { shirt: 0x477a9b, shorts: 0x354b61, hat: 'cap', cap: 0x375f7a, backpack: 0 },
  { shirt: 0x8a704e, shorts: 0x4c4b56, hat: 'none', backpack: 0 },
  { shirt: 0xb8757d, shorts: 0x55536c, hat: 'nonla', backpack: 0 },
  { shirt: 0x528769, shorts: 0x47596c, hat: 'cap', cap: 0x528769, backpack: 0 },
]);

export function questNpcSchedule(npc, gameHour, features = {}) {
  if (!npc || !Array.isArray(npc.hours) || npc.hours.length !== 2 || !Number.isFinite(gameHour) || gameHour < 0 || gameHour >= 24) return { open: false, nextOpen: null, fallback: null };
  const ranges = Array.isArray(npc.hourRanges) && npc.hourRanges.length ? npc.hourRanges : [npc.hours];
  const enabled = !npc.requires || features[npc.requires] === true;
  const open = enabled && ranges.some(([from, to]) => from <= to ? gameHour >= from && gameHour < to : gameHour >= from || gameHour < to);
  const nextOpen = enabled && !open ? (ranges.map(([from]) => from).filter(from => from > gameHour).sort((a, b) => a - b)[0] ?? ranges[0][0]) : null;
  return { open, nextOpen, fallback: npc.afterHours ?? null };
}

export function questNpcEntries(catalog, publicSpots, gameHour, features = {}) {
  if (!Array.isArray(catalog) || !publicSpots) return [];
  const seen = new Set(NPC_DATA.map(n => n.id));
  const out = [];
  for (const n of catalog) {
    if (!n || typeof n.id !== 'string' || seen.has(n.id)) continue;
    const spot = publicSpots[n.landmarkId];
    if (!spot || !Number.isFinite(spot.x) || !Number.isFinite(spot.z)) continue;
    const schedule = questNpcSchedule(n, gameHour, features);
    if (n.requires && features[n.requires] !== true) continue;
    seen.add(n.id);
    out.push({ id: n.id, x: spot.x, z: spot.z, face: spot.face ?? 0,
      scheme: QUEST_SCHEMES[out.length % QUEST_SCHEMES.length], name: n.name,
      lines: [{ vi: 'Chào bạn. Mình có một câu chuyện nhỏ ở đây.', en: 'Hello. I have a small story to share here.' }],
      quest3: true, hours: n.hours, hourRanges: n.hourRanges, afterHours: n.afterHours, requires: n.requires,
      active: schedule.open });
  }
  return out;
}

export function questNpcInteraction(npc, gameHour, features = {}) {
  const state = questNpcSchedule(npc, gameHour, features);
  return state.open ? { ok: true, id: npc.id } : { ok: false, code: 'NPC_CLOSED', nextOpen: state.nextOpen, fallback: state.fallback };
}

// NPC với hội thoại song ngữ (chữ có thể chứa {N} {F} — i18n.setVars). action: 'minigame' mở trò nấu ăn sau hội thoại
export const NPC_DATA = [
  {
    id: 'guide', x: 10, z: 14, face: 0,
    scheme: { shirt: 0x2e86c1, shorts: 0x24455f, hat: 'cap', cap: 0x1a5276, backpack: 0 },
    name: { vi: 'Linh — Hướng dẫn viên', en: 'Linh — Tour guide' },
    lines: [
      { vi: 'Chào mừng bạn đến với Hải Phòng — Thành phố Hoa Phượng Đỏ! Mình là Linh, hướng dẫn viên của bạn. Đây là quảng trường Nhà hát lớn, trái tim của thành phố.', en: 'Welcome to Hải Phòng, the City of Red Flamboyant Flowers! I\'m Linh, your guide. This is the square by Nhà hát lớn (Opera House), the heart of the city.' },
      { vi: 'Khu trung tâm có {N} địa danh để khám phá — nhìn bản đồ nhỏ góc màn hình nhé! Quanh đây có Quán hoa, tượng đài Lê Chân, đền Nghè... Đi về tây là chợ Sắt và hồ Tam Bạc, phía bắc là sông Cấm với cảng và cầu Hoàng Văn Thụ.', en: 'There are {N} downtown landmarks to discover. Check the minimap! Nearby are Quán hoa (flower kiosks), Tượng đài Nữ tướng Lê Chân (monument) and Đền Nghè (temple). To the west: Chợ Sắt (Iron Market) and Hồ Tam Bạc (lake). To the north: sông Cấm (Cấm River) and cầu Hoàng Văn Thụ (bridge).' },
      { vi: 'Thành phố này dựng đúng 1:1 — mỗi mét là một mét thật, nên đi bộ hơi lâu đấy. Bấm nút 🏍️ gọi xe máy, hoặc lấy chiếc đậu cạnh nhà hát. Nhớ đi bên phải, xe cộ ở đây đông lắm!', en: 'This city is built 1:1 — every metre is a real metre, so walking takes a while. Tap 🏍️ to call a motorbike, or take the one parked by the theatre. Keep right — the traffic here is busy!' },
    ],
  },
  {
    id: 'coba', x: -96, z: -14, face: Math.PI,
    scheme: { shirt: 0xc0392b, shorts: 0x5b3256, skin: 0xe8b080, hat: 'nonla', backpack: 0 },
    name: { vi: 'Cô Ba — Quán bánh đa cua', en: 'Cô Ba — bánh đa cua stall' },
    lines: [
      { vi: 'Cháu ơi, vào đây! Quán cô ngay bờ hồ Tam Bạc này bán bánh đa cua ngon nhất phố đấy. Chưa ăn bánh đa cua là chưa biết Hải Phòng đâu!', en: 'Come on over! My stall by Hồ Tam Bạc serves bánh đa cua (crab noodle soup). Try a bowl while you\'re in Hải Phòng!' },
      { vi: 'Bát bánh đa cua ngon phải có sợi bánh đa đỏ đặc trưng, gạch cua đồng béo ngậy... Cháu có muốn thử nấu cùng cô không?', en: 'A true bowl needs the signature red noodles and rich field-crab paste... Want to try cooking with me?' },
    ],
    action: 'minigame',
  },
  {
    id: 'xichlo', x: -30, z: 30, face: -Math.PI / 2,
    scheme: { shirt: 0xf0e6c8, shorts: 0x4a5568, skin: 0xd8a070, hat: 'nonla', backpack: 0 },
    name: { vi: 'Bác Tư — Xích lô', en: 'Mr. Tu — Cyclo driver' },
    lines: [
      { vi: 'Ơ này du khách! Lên xích lô bác chở đi một vòng dải trung tâm không? Xe đậu ngay kia kìa.', en: 'Hey traveler! Fancy a cyclo ride around the central strip? It\'s parked right over there.' },
      { vi: 'Bác chạy xích lô ba chục năm rồi. Hải Phòng đẹp nhất tháng 5, tháng 6 — mùa phượng nở đỏ trời. Người ta bảo hoa phượng là "lửa" của thành phố này đấy.', en: 'Thirty years on this cyclo. Hải Phòng is loveliest in May and June — flamboyant season paints the sky red. They say the flowers are this city\'s "fire".' },
      { vi: 'Thấy hoa phượng phát sáng dọc phố không? Nhặt đủ {F} bông là có quà đấy, hehe!', en: 'See those glowing flowers along the streets? Collect all {F} and something nice happens, hehe!' },
    ],
  },
  {
    id: 'captain', x: 40, z: -128, face: 0,
    scheme: { shirt: 0xf5f5f0, shorts: 0x24455f, skin: 0xd8a070, hat: 'cap', cap: 0x24455f, backpack: 0 },
    name: { vi: 'Thuyền trưởng Hải', en: 'Captain Hai' },
    lines: [
      { vi: 'Chào cậu! Con thuyền này sẵn sàng ra khơi rồi. Cậu biết lái không? Cứ lên đi, nhấn E là chạy được!', en: 'Ahoy! This boat is ready to sail. Know how to steer? Hop on — press E and off you go!' },
      { vi: 'Đây là Bến Bính. Chạy dọc sông Cấm mà ngắm cảng Hải Phòng với những cần cẩu, rồi vòng qua dưới cầu Hoàng Văn Thụ. Xa hơn — cửa biển, vịnh Lan Hạ, Cát Bà — để chuyến sau nhé!', en: 'This is Bến Bính pier. Cruise along the sông Cấm past the port cranes, then swing under Hoàng Văn Thụ bridge. Further out — the estuary, Lan Hạ bay, Cát Bà — that\'s for a later trip!' },
      { vi: 'Sông Cấm nước chảy xiết, tàu lớn ra vào suốt ngày, cậu cứ đi chậm thôi. Nhìn bản đồ nhỏ mà đi cho khỏi lạc!', en: 'The sông Cấm runs fast and big ships come and go all day — take it easy. Follow the minimap so you don\'t get lost!' },
    ],
  },
  {
    id: 'fisherman', x: 388, z: 1896, face: Math.PI / 2,
    scheme: { shirt: 0x6a8a5a, shorts: 0x4a4038, skin: 0xc89060, hat: 'nonla', backpack: 0 },
    name: { vi: 'Chú Sáu — Ngư dân Đồ Sơn', en: 'Mr. Sau — Đồ Sơn fisherman' },
    lines: [
      { vi: 'Biển Đồ Sơn hôm nay đẹp quá ha! Chú vừa kéo lưới về, toàn tôm với ghẹ tươi roi rói.', en: 'Đồ Sơn sea is beautiful today! Just hauled in the nets — prawns and crabs, all fresh.' },
      { vi: 'Thấy ngọn hải đăng ngoài kia không? Đảo Hòn Dấu đấy. Hơn trăm năm nay đèn chưa tắt đêm nào, dân biển tụi chú coi như mắt thần hộ mệnh.', en: 'See that lighthouse out there? Hòn Dấu island. Its light hasn\'t missed a night in a century — we sea folk call it our guardian eye.' },
      { vi: 'Muốn ra đó thì bơi hơi xa đấy — lấy thuyền ở Bến Nghiêng ngay kia mà đi! Trên đồi sau lưng chú là biệt thự Bảo Đại, lên ngắm cảnh đẹp lắm.', en: 'Bit far to swim — take the boat at Bến Nghiêng pier right there! And up the hill behind me is Bảo Đại Villa, a great viewpoint.' },
    ],
  },
  {
    id: 'catba', x: 2452, z: 1150, face: Math.PI,
    scheme: { shirt: 0x2ea08a, shorts: 0x4a4038, skin: 0xe8b080, hat: null, hair: 0x1a1210, backpack: 0 },
    name: { vi: 'Chị Thu — Người đảo Cát Bà', en: 'Ms. Thu — Cát Bà islander' },
    lines: [
      { vi: 'Ôi, khách từ đất liền ra chơi! Chào mừng đến Cát Bà — hòn ngọc của vịnh Bắc Bộ đấy.', en: 'Oh, a visitor from the mainland! Welcome to Cát Bà — pearl of the Gulf of Tonkin.' },
      { vi: 'Những dãy núi đá vôi ngoài kia là vịnh Lan Hạ. Chèo thuyền len giữa các đảo lúc hoàng hôn thì không gì bằng. Nước xanh như ngọc, lặng như gương.', en: 'Those limestone peaks out there are Lan Hạ bay. Nothing beats weaving between the islets at sunset — jade water, still as a mirror.' },
      { vi: 'Trong rừng quốc gia còn loài voọc Cát Bà quý hiếm nhất thế giới, chỉ còn khoảng bảy chục con thôi. Người đảo tự hào lắm!', en: 'Our national park shelters the world\'s rarest langur — barely seventy left. We islanders are very proud of them!' },
    ],
  },
  {
    id: 'florist', x: -22, z: 18, face: Math.PI / 2,
    scheme: { shirt: 0xd87ca0, shorts: 0x5b3256, skin: 0xf0c090, hat: 'nonla', backpack: 0 },
    name: { vi: 'Bà Năm — Quán hoa', en: 'Mrs. Nam — Flower kiosk' },
    lines: [
      { vi: 'Mua hoa đi cháu! Quán hoa này có từ năm 1944 đấy, bà ngồi bán ở đây từ thời con gái. À mà mùa này hoa đẹp nhất lại là hoa phượng trên cây kia kìa, bà có bán đâu.', en: 'Flowers, dear! These kiosks date from 1944 — I\'ve sold here since I was a girl. Though this season\'s prettiest blooms are the flamboyants on the trees — those I can\'t sell.' },
      { vi: 'Hồi bà còn trẻ, cứ tan trường là nhặt cánh phượng ép vào trang vở. Cháu thử nhặt những bông hoa rơi quanh hồ xem — kỷ niệm đẹp lắm đấy.', en: 'When I was young we pressed fallen petals into our notebooks after school. Try gathering the fallen flowers around the lake — a lovely memory to keep.' },
    ],
  },
];

// playRadius: NPC đứng ngoài vùng chơi (ngư dân Đồ Sơn, chị Thu Cát Bà — cách 20-40 km) KHÔNG dựng: không tới được,
// chỉ tốn ~25 mesh + 1 sprite mỗi người (kiểm toán 2026-10-04 mục 36).
const NPC_R = 0.7;
const VOICE_ROLES = { guide:'V08', coba:'V08', xichlo:'V13', captain:'V07', florist:'V14', fisherman:'V07', catba:'V08' };
export function buildNPCs(scene, world, playRadius = Infinity, questEntries = [], features = {}) {
  const npcs = [];
  for (const d of [...NPC_DATA, ...questEntries]) {
    // vị trí tính từ dữ liệu bản đồ thật (world.npcSpots), fallback về tọa độ tĩnh
    if (world.npcSpots && world.npcSpots[d.id]) {
      d.x = world.npcSpots[d.id][0];
      d.z = world.npcSpots[d.id][1];
    }
    if (Math.hypot(d.x, d.z) > playRadius - 4) continue;
    d.voiceRole = VOICE_ROLES[d.id];
    const rig = makeHumanoid(d.scheme);
    const y = world.footSurfaceY(d.x, d.z, world.groundHeight(d.x, d.z));
    rig.group.position.set(d.x, y, d.z);
    rig.group.rotation.y = d.face;
    if (d.quest3) rig.group.visible = d.active;
    scene.add(rig.group);

    let sprite = world.makeTextSprite(tx(d.name), { color: '#bfe8ff', size: 36 });
    sprite.scale.set(11, 2.75, 1);
    sprite.position.set(d.x, y + 3, d.z);
    if (d.quest3) sprite.visible = d.active;
    scene.add(sprite);

    let board = null;
    if (d.quest3 && d.afterHours) {
      const openings = (d.hourRanges?.length ? d.hourRanges : [d.hours]).map(([from]) => `${String(from).padStart(2, '0')}:00`).join(', ');
      d.boardName = { vi: `Bảng tin · mở ${openings}`, en: `Notice board · opens ${openings}` };
      board = world.makeTextSprite(tx(d.boardName), { color: '#ffe0a0', size: 31 });
      board.scale.set(11, 2.75, 1);
      board.position.set(d.x, y + 2, d.z);
      board.visible = !d.active;
      scene.add(board);
    }

    npcs.push({ data: d, rig, sprite, board, baseFace: d.face });
  }

  onLangChange(() => {
    for (const n of npcs) {
      const ns = world.makeTextSprite(tx(n.data.name), { color: '#bfe8ff', size: 36 });
      ns.scale.set(11, 2.75, 1);
      ns.position.copy(n.sprite.position);
      ns.visible = n.sprite.visible;
      scene.remove(n.sprite);
      n.sprite.material.map.dispose();
      n.sprite.material.dispose();
      scene.add(ns);
      n.sprite = ns;
      if (n.board) {
        const nb = world.makeTextSprite(tx(n.data.boardName), { color: '#ffe0a0', size: 31 });
        nb.scale.copy(n.board.scale);
        nb.position.copy(n.board.position);
        nb.visible = n.board.visible;
        scene.remove(n.board);
        n.board.material.map.dispose();
        n.board.material.dispose();
        scene.add(nb);
        n.board = nb;
      }
    }
  });

  // NPC nhìn về phía người chơi khi ở gần
  function update(dt, time, playerPos, gameHour, animateVisuals = true) {
    for (const n of npcs) {
      if (n.data.quest3 && Number.isFinite(gameHour)) {
        const open = questNpcSchedule(n.data, gameHour, features).open;
        n.data.active = open;
        n.rig.group.visible = open;
        n.sprite.visible = open;
        if (n.board) n.board.visible = !open;
      }
      if (!n.rig.group.visible || !animateVisuals) continue;
      n.rig.animate(dt, 0, time + n.data.x);
      if (!n.audioFaceChecked) {
        n.audioFaceChecked = true;
        n.rig.group.traverse(object => { if (object.morphTargetDictionary?.mouthOpen != null) n.audioMouth = object; });
      }
      if (n.audioMouth) n.audioMouth.morphTargetInfluences[n.audioMouth.morphTargetDictionary.mouthOpen] = audio.isSpeaking(n.data.id) ? .25 + .2*Math.sin(time*22) : 0;
      const dx = playerPos.x - n.data.x, dz = playerPos.z - n.data.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 6 && dist > 2 && (!n.audioAt || time > n.audioAt)) {
        n.audioAt = time + 30 + Math.random()*20;
        const query = audio.weatherVoice() ? { ideaId: 'I42', role:n.data.voiceRole } : n.data.id === 'xichlo' ? { ideaId:'I38',role:n.data.voiceRole } : { group:'greeting',situation:'passing_greeting',role:n.data.voiceRole };
        audio.say(query, { x:n.data.x, y:n.rig.group.position.y+1.5, z:n.data.z }, n.data.id, 0);
      }
      const targetY = dist < 8 ? Math.atan2(dx, dz) : n.baseFace;
      let diff = targetY - n.rig.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      n.rig.group.rotation.y += diff * Math.min(1, dt * 5);
    }
  }

  // Đẩy điểm p (người/xe bán kính r) ra khỏi NPC. Trước đây collider NPC được push vào world.colliders SAU khi chỉ
  // mục lưới va chạm đã dựng (world.js tạo colIdx lười ở lần resolveCollisions đầu, giữa buildWorld) → không bao
  // giờ có hiệu lực, người chơi đi xuyên NPC. ≤ 5 NPC → quét thẳng rẻ hơn mọi chỉ mục.
  function pushOut(p, r = 0.45) {
    for (const n of npcs) {
      if (!n.rig.group.visible) continue;
      const dx = p.x - n.data.x, dz = p.z - n.data.z, d = Math.hypot(dx, dz), min = NPC_R + r;
      if (d < min && d > 1e-3) { audio.say({ ideaId: 'traffic_collision', role:n.data.voiceRole }, { x:n.data.x, z:n.data.z }, n.data.id, 1); audio.event('collision.pedestrian', { x:n.data.x, z:n.data.z }); p.x = n.data.x + (dx / d) * min; p.z = n.data.z + (dz / d) * min; }
    }
  }

  return { npcs, update, pushOut };
}
