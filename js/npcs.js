import NPC_LABEL_CONTENT from '../content/v2/ui/npc_labels.json' with { type: 'json' };
import { contentTable } from './shared/ui_text.js';
import {v2Requested} from './v2/flag.js';
import { localRandom } from './rng_local.js';
import * as audio from './audio.js';
import { makeHumanoid } from './character.js';
import { tx, onLangChange } from './i18n.js';
import {on} from './gamehooks.js';
import {TIER} from './device.js';
import {npc4Budget} from './npc4_policy.js';
const NPC_LABELS = contentTable(NPC_LABEL_CONTENT, 'content/v2/ui/npc_labels.json');
const audioRandom = localRandom(0x4e504341);

// Keep authored visibility/LOD intact; camera mode only suppresses nameplate ink.
export function photoNameplate(sprite,doc=globalThis.document) {
  if(!sprite.material)return sprite;
  const material=sprite.material;let visible=material.visible;
  Object.defineProperty(material,'visible',{configurable:true,get:()=>visible&&!doc?.body?.classList?.contains('d4-photograph'),set:value=>{visible=value;}});
  return sprite;
}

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
      lines: [{ vi: 'Ghé đây một lát nhé, có chuyện muốn hỏi.', en: 'Stop by for a moment. There’s something I wanted to ask.' }],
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
    name: NPC_LABELS.guide,
    lines: [
      { vi: 'Bạn mới đến à? Mình là Linh. Quảng trường Nhà hát ngay đây; cứ đi một vòng cho quen phố đã.', en: 'New in town? I\'m Linh. The Opera House square is right here. Take a little walk and get your bearings.' },
      { vi: 'Khu trung tâm có {N} địa danh để khám phá — nhìn bản đồ nhỏ góc màn hình nhé! Quanh đây có Quán hoa, tượng đài Lê Chân, đền Nghè... Đi về tây là chợ Sắt và hồ Tam Bạc, phía bắc là sông Cấm với cảng và cầu Hoàng Văn Thụ.', en: 'There are {N} downtown landmarks to discover. Check the minimap! Nearby are Quán hoa (flower kiosks), Tượng đài Nữ tướng Lê Chân (monument) and Đền Nghè (temple). To the west: Chợ Sắt (Iron Market) and Hồ Tam Bạc (lake). To the north: sông Cấm (Cấm River) and cầu Hoàng Văn Thụ (bridge).' },
      { vi: 'Thành phố này dựng đúng 1:1 — mỗi mét là một mét thật, nên đi bộ hơi lâu đấy. Bấm nút 🏍️ gọi xe máy, hoặc lấy chiếc đậu cạnh nhà hát. Nhớ đi bên phải, xe cộ ở đây đông lắm!', en: 'This city is built 1:1 — every metre is a real metre, so walking takes a while. Tap 🏍️ to call a motorbike, or take the one parked by the theatre. Keep right — the traffic here is busy!' },
    ],
  },
  {
    id: 'coba', x: -96, z: -14, face: Math.PI,
    scheme: { shirt: 0xc0392b, shorts: 0x5b3256, skin: 0xe8b080, hat: 'nonla', backpack: 0 },
    name: NPC_LABELS.coba,
    lines: [
      { vi: 'Ăn gì chưa? Nồi bánh đa cua cô vừa nấu xong. Ngồi đây nhìn ra hồ cho mát.', en: 'Eaten yet? The crab noodle soup is just ready. Take a seat with a view of the lake.' },
      { vi: 'Bánh đa đỏ với gạch cua đây. Bạn muốn thử nấu một bát cùng cô không?', en: 'Red noodles and field-crab paste, right here. Want to try making a bowl with me?' },
    ],
    action: 'minigame',
  },
  {
    id: 'xichlo', x: -30, z: 30, face: -Math.PI / 2,
    scheme: { shirt: 0xf0e6c8, shorts: 0x4a5568, skin: 0xd8a070, hat: 'nonla', backpack: 0 },
    name: NPC_LABELS.xichlo,
    lines: [
      { vi: 'Đi một vòng dải trung tâm không? Xích lô bác đậu ngay kia, ngồi ngắm phố cũng nhàn.', en: 'Fancy a turn around the central gardens? My cyclo’s just there. A comfortable way to watch the streets.' },
      { vi: 'Bác đạp xe này ba chục năm rồi. Cứ tháng 5, tháng 6, phượng đỏ dọc đường. Đến mùa lại muốn đi chậm hơn.', en: 'Thirty years pedalling this cyclo. In May and June the roads fill with red flowers. Makes me want to slow down every time.' },
      { vi: 'Hoa phượng sáng dọc phố kia kìa. Bạn nhặt đủ {F} bông thì có quà, cứ thong thả tìm.', en: 'See the glowing flowers along the streets? There’s a gift for collecting {F}. Take your time looking.' },
    ],
  },
  {
    id: 'captain', x: 40, z: -128, face: 0,
    scheme: { shirt: 0xf5f5f0, shorts: 0x24455f, skin: 0xd8a070, hat: 'cap', cap: 0x24455f, backpack: 0 },
    name: NPC_LABELS.captain,
    lines: [
      { vi: 'Thuyền sẵn rồi. Bạn muốn đi một đoạn không? Lên thuyền, nhấn E để cầm lái nhé.', en: 'The boat’s ready. Fancy a short trip? Step aboard and press E to take the helm.' },
      { vi: 'Bến Bính đây. Dọc sông Cấm nhìn rõ cần cẩu cảng, đi tiếp là cầu Hoàng Văn Thụ. Cửa biển, Lan Hạ, Cát Bà thì để chuyến khác nhé.', en: 'This is Bến Bính. Along the Cấm River you’ll see the port cranes, then Hoàng Văn Thụ Bridge. The estuary, Lan Hạ and Cát Bà can wait for another trip.' },
      { vi: 'Sông Cấm có tàu lớn ra vào, bạn đi chậm nhé. Xem bản đồ nhỏ để giữ đúng đường.', en: 'Big ships come through the Cấm River. Take it slowly and keep the minimap handy.' },
    ],
  },
  {
    id: 'fisherman', x: 388, z: 1896, face: Math.PI / 2,
    scheme: { shirt: 0x6a8a5a, shorts: 0x4a4038, skin: 0xc89060, hat: 'nonla', backpack: 0 },
    name: NPC_LABELS.fisherman,
    lines: [
      { vi: 'Chú vừa kéo lưới về, có tôm với ghẹ đây. Đứng hóng gió một lát rồi chú mới dọn nốt.', en: 'Just brought the nets in—prawns and crabs today. Catching a bit of breeze before I finish sorting them.' },
      { vi: 'Ngọn đèn ngoài kia là Hòn Dấu đấy. Đi biển về nhìn thấy đèn là chú biết gần tới nhà rồi.', en: 'That light out there is Hòn Dấu. When I see it coming back from sea, I know I’m nearly home.' },
      { vi: 'Muốn ra Hòn Dấu thì đi thuyền ở Bến Nghiêng nhé. Còn trên đồi sau lưng chú là biệt thự Bảo Đại, từ đó nhìn được ra biển.', en: 'For Hòn Dấu, take a boat from Bến Nghiêng. Bảo Đại Villa is on the hill behind me, with a view out to sea.' },
    ],
  },
  {
    id: 'catba', x: 2452, z: 1150, face: Math.PI,
    scheme: { shirt: 0x2ea08a, shorts: 0x4a4038, skin: 0xe8b080, hat: null, hair: 0x1a1210, backpack: 0 },
    name: NPC_LABELS.catba,
    lines: [
      { vi: 'Bạn từ đất liền ra à? Đi đường có mệt không, ngồi nghỉ đã.', en: 'Come over from the mainland? Tiring trip? Have a seat first.' },
      { vi: 'Núi đá ngoài kia là phía vịnh Lan Hạ. Chiều ngồi nhìn nắng rút dần sau đảo, nhanh hết buổi lắm.', en: 'Those limestone islands are out towards Lan Hạ Bay. Watch the evening sun slip behind them and an afternoon soon goes.' },
      { vi: 'Trong vườn quốc gia có voọc Cát Bà quý hiếm. Đi thăm rừng cứ giữ yên tĩnh, để chúng còn ở tự nhiên nhé.', en: 'The national park is home to the rare Cát Bà langur. Keep things quiet on a visit and give the wildlife its space.' },
    ],
  },
  {
    id: 'florist', x: -22, z: 18, face: Math.PI / 2,
    scheme: { shirt: 0xd87ca0, shorts: 0x5b3256, skin: 0xf0c090, hat: 'nonla', backpack: 0 },
    name: NPC_LABELS.florist,
    lines: [
      { vi: 'Xem hoa không bạn? Bà bán ở Quán Hoa từ hồi còn trẻ. Mà hoa phượng đẹp trên cây kia thì bà chịu, không có trong giỏ đâu.', en: 'Care to look at the flowers? I’ve sold at Quán Hoa since I was young. Those lovely flamboyants up there, though—I haven’t got those in my basket.' },
      { vi: 'Hồi đi học bà hay ép cánh phượng vào vở. Quanh hồ có hoa rơi đấy, bạn thích thì nhặt vài bông làm kỷ niệm.', en: 'At school I used to press flamboyant petals in my notebook. There are fallen flowers by the lake if you’d like a few to keep.' },
    ],
  },
];

// playRadius: NPC đứng ngoài vùng chơi (ngư dân Đồ Sơn, chị Thu Cát Bà — cách 20-40 km) KHÔNG dựng: không tới được,
// chỉ tốn ~25 mesh + 1 sprite mỗi người (kiểm toán 2026-10-04 mục 36).
const NPC_R = 0.7;
const VOICE_ROLES = { guide:'V08', coba:'V08', xichlo:'V13', captain:'V07', florist:'V14', fisherman:'V07', catba:'V08' };
export function buildNPCs(scene, world, playRadius = Infinity, questEntries = [], features = {}) {
  const npcs = [];
  const requested=features.v2Requested===true||v2Requested();
  const fixedEntries=requested?[...NPC_DATA,...questEntries].filter(d=>!['fisherman','catba'].includes(d.id)).map(d=>({...d,x:world.npcSpots?.[d.id]?.[0]??d.x,z:world.npcSpots?.[d.id]?.[1]??d.z})):questEntries;
  let data=[...NPC_DATA,...questEntries];
  if(requested){
    const b=npc4Budget(features.tier??TIER),cap=b.near+b.mid,emptyName=Object.freeze({vi:'',en:''});
    data=data.filter(d=>!['fisherman','catba'].includes(d.id)).slice(0,cap).map(d=>({...d,npc80:true,active:false,storySceneHidden:true,storyAnchor:{x:d.x,z:d.z}}));
    // Unassigned pool slots stay hidden at a dry, collision-free world anchor;
    // npc80 assigns their real scheduled positions when it borrows them.
    const anchor=world.npcSpots?.guide??[NPC_DATA[0].x,NPC_DATA[0].z];
    const [slotX,slotZ]=world.findFree?.(...anchor,NPC_R)??anchor;
    while(data.length<cap)data.push({id:'npc80_slot_'+data.length,x:slotX,z:slotZ,face:0,name:emptyName,scheme:QUEST_SCHEMES[data.length%QUEST_SCHEMES.length],lines:[],npc80:true,active:false,storySceneHidden:true,storyAnchor:{x:slotX,z:slotZ}});
  }
  for (const d of data) {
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

    let sprite = photoNameplate(world.makeTextSprite(tx(d.name), { color: '#bfe8ff', size: 36 }));
    sprite.scale.set(11, 2.75, 1);
    sprite.position.set(d.x, y + 3, d.z);
    if (d.quest3) sprite.visible = d.active;
    scene.add(sprite);

    let board = null;
    if (d.quest3 && d.afterHours) {
      const openings = (d.hourRanges?.length ? d.hourRanges : [d.hours]).map(([from]) => `${String(from).padStart(2, '0')}:00`).join(', ');
      d.boardName = { vi: `Bảng tin · mở ${openings}`, en: `Notice board · opens ${openings}` };
      board = photoNameplate(world.makeTextSprite(tx(d.boardName), { color: '#ffe0a0', size: 31 }));
      board.scale.set(11, 2.75, 1);
      board.position.set(d.x, y + 2, d.z);
      board.visible = !d.active;
      scene.add(board);
    }

    if(requested){rig.group.visible=false;sprite.visible=false;if(board)board.visible=false;}
    npcs.push({ data: d, rig, sprite, board, baseFace: d.face });
  }

  if(requested){
    let ctx,rendered=false,disposed=false,loading=false,controller,resolveReady;
    const ready=new Promise(resolve=>{resolveReady=resolve;});
    const registry=import('./v2/registry.js');
    let enabled=()=>false;registry.then(m=>{enabled=m.getV2Enabled;});
    const removers=[];
    const dispose=()=>{if(disposed)return;disposed=true;for(const remove of removers)remove();globalThis.removeEventListener?.('pagehide',dispose);globalThis.removeEventListener?.('hp-game-teardown',dispose);controller?.dispose();resolveReady(controller);};
    removers.push(on('worldReady',game=>{ctx=game;}));
    removers.push(on('rendered',()=>{rendered=true;}));
    removers.push(on('frame',(dt,time,game)=>{
      ctx=game??ctx;
      if(disposed||!ctx)return;
      if(controller){controller.update(dt,time);return;}
      if(!rendered||!enabled()||loading)return;
      loading=true;
      import('./npc80/index.js').then(m=>{
        if(disposed)return;
        controller=m.startNpc80({game:ctx,npcs,scene,world,questEntries:fixedEntries,options:ctx.npc80Options??{}});
        controller.ready.then(()=>resolveReady(controller));
      }).catch(error=>{resolveReady(null);console.warn('[npc80] unavailable; free play retained',error);});
    }));
    Object.defineProperty(npcs,'npc80',{value:Object.freeze({ready,dispose}),enumerable:false});
    globalThis.addEventListener?.('pagehide',dispose,{once:true});
    globalThis.addEventListener?.('hp-game-teardown',dispose,{once:true});
  }

  if(!requested) onLangChange(() => {
    for (const n of npcs) {
      const ns = photoNameplate(world.makeTextSprite(tx(n.data.name), { color: '#bfe8ff', size: 36 }));
      ns.scale.set(11, 2.75, 1);
      ns.position.copy(n.sprite.position);
      ns.visible = n.sprite.visible;
      scene.remove(n.sprite);
      n.sprite.material.map.dispose();
      n.sprite.material.dispose();
      scene.add(ns);
      n.sprite = ns;
      if (n.board) {
        const nb = photoNameplate(world.makeTextSprite(tx(n.data.boardName), { color: '#ffe0a0', size: 31 }));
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
      if(n.data.npc80) continue;
      if (n.data.quest3 && Number.isFinite(gameHour)) {
        const open = !n.data.storySceneHidden && questNpcSchedule(n.data, gameHour, features).open;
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
        n.audioAt = time + 30 + audioRandom()*20;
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
  function pushOut(p, r = 0.45, vehicle) {
    for (const n of npcs) {
      if (!n.rig.group.visible) continue;
      const dx = p.x - n.data.x, dz = p.z - n.data.z, d = Math.hypot(dx, dz), min = NPC_R + r;
      if (d < min) {
        // A player can land exactly on a replicated NPC after a correction.  The
        // old d>epsilon guard then left the point inside the NPC forever.
        const safeD = d > 1e-3 ? d : 1;
        const nx = d > 1e-3 ? dx / safeD : (n.data.id.length & 1 ? 1 : -1);
        const nz = d > 1e-3 ? dz / safeD : (n.data.id.length & 1 ? 0 : 1);
        if (vehicle) vehicle.hitNPC = n.data;
        else announceNPCHit(n.data);
        p.x = n.data.x + nx * min; p.z = n.data.z + nz * min;
      }
    }
  }

  return { npcs, update, pushOut };
}

export function announceNPCHit(npc) {
  const position = {x:npc.x, z:npc.z};
  audio.say({ideaId:'traffic_collision', role:npc.voiceRole}, position, npc.id, 1);
  audio.event('collision.pedestrian', position);
}
