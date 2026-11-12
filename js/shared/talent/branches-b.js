// TALENT v1 B. Input nodes are a server-verified gated snapshot.
const freeze = v => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
export const nodesB = freeze([
  {
    "id": "river.t1",
    "branchId": "river",
    "tier": 1,
    "cost": 1,
    "minLevel": 1,
    "requires": [],
    "milestone": "talent.trial.chosen",
    "name": {
      "vi": "Đọc con nước",
      "en": "Read the Water"
    },
    "description": {
      "vi": "Thấy 6 chỗ thả câu và hướng nước chảy, cá hiếm vẫn tuỳ may.",
      "en": "Shows 6 fishing spots and the current; rare fish are still down to luck."
    },
    "effects": [
      {
        "key": "river.spot_count",
        "op": "set",
        "value": 6,
        "scope": "fishing"
      }
    ]
  },
  {
    "id": "river.t2",
    "branchId": "river",
    "tier": 2,
    "cost": 2,
    "minLevel": 3,
    "requires": [
      "river.t1"
    ],
    "milestone": "story.2.3.claimed",
    "name": {
      "vi": "Chắc tay cần",
      "en": "Steady Rod"
    },
    "description": {
      "vi": "Lúc giật cần có thêm nhịp, khoảng kéo dài ×1,25, mỗi lần quăng một lần kéo.",
      "en": "Your reel window stretches ×1.25, one reel per cast."
    },
    "effects": [
      {
        "key": "river.reel_window_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "fishing"
      }
    ]
  },
  {
    "id": "river.t3",
    "branchId": "river",
    "tier": 3,
    "cost": 2,
    "minLevel": 5,
    "requires": [
      "river.t2"
    ],
    "milestone": "story.3.3.claimed",
    "name": {
      "vi": "Gỡ dây nhanh",
      "en": "Quick Untangle"
    },
    "description": {
      "vi": "Rối dây gỡ trong 8 s thay vì 10 s, cá vẫn cắn theo nhịp cũ.",
      "en": "Clear a tangled line in 8 s instead of 10; fish still bite on their own time."
    },
    "effects": [
      {
        "key": "river.untangle_seconds",
        "op": "set",
        "value": 8,
        "scope": "untangle"
      }
    ]
  },
  {
    "id": "river.t4",
    "branchId": "river",
    "tier": 4,
    "cost": 2,
    "minLevel": 8,
    "requires": [
      "river.t3"
    ],
    "milestone": "story.4.3.claimed",
    "name": {
      "vi": "Giữ mũi đò",
      "en": "Hold the Bow"
    },
    "description": {
      "vi": "Lúc cập bến gió bớt đẩy lệch 25%.",
      "en": "Crosswind pushes you 25% less while docking."
    },
    "effects": [
      {
        "key": "river.drift_reduction_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "rowing"
      }
    ]
  },
  {
    "id": "river.t5",
    "branchId": "river",
    "tier": 5,
    "cost": 3,
    "minLevel": 10,
    "requires": [
      "river.t4"
    ],
    "milestone": "story.6.3.claimed",
    "name": {
      "vi": "Chủ đò",
      "en": "Ferry Keeper"
    },
    "description": {
      "vi": "Có riêng một con đò, chở thêm tối đa 3 khách dạo sông.",
      "en": "Get your own boat and take up to 3 guests along the river."
    },
    "effects": [
      {
        "key": "role.river",
        "op": "unlock",
        "value": "river",
        "scope": "role"
      }
    ],
    "roleId": "river"
  },
  {
    "id": "heritage.t1",
    "branchId": "heritage",
    "tier": 1,
    "cost": 1,
    "minLevel": 1,
    "requires": [],
    "milestone": "talent.trial.chosen",
    "name": {
      "vi": "Thuộc ngõ",
      "en": "Know the Alleys"
    },
    "description": {
      "vi": "Lưu 4 lối đi bộ quen thay vì 2, theo đúng ngõ thật.",
      "en": "Save 4 walking routes instead of 2, along real streets."
    },
    "effects": [
      {
        "key": "heritage.saved_routes",
        "op": "set",
        "value": 4,
        "scope": "walk_routes"
      }
    ]
  },
  {
    "id": "heritage.t2",
    "branchId": "heritage",
    "tier": 2,
    "cost": 2,
    "minLevel": 3,
    "requires": [
      "heritage.t1"
    ],
    "milestone": "story.2.3.claimed",
    "name": {
      "vi": "Soi dấu cũ",
      "en": "Old Traces"
    },
    "description": {
      "vi": "Phóng to manh mối tới 1,25×, còn đáp án thì tự tìm.",
      "en": "Zoom in on clues up to 1.25× — the answer is still yours to find."
    },
    "effects": [
      {
        "key": "heritage.clue_zoom_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "clue"
      }
    ]
  },
  {
    "id": "heritage.t3",
    "branchId": "heritage",
    "tier": 3,
    "cost": 2,
    "minLevel": 5,
    "requires": [
      "heritage.t2"
    ],
    "milestone": "story.3.3.claimed",
    "name": {
      "vi": "Kể đúng chỗ",
      "en": "Right Spot, Right Story"
    },
    "description": {
      "vi": "Mỗi điểm dừng cho cả đoàn 50 s thay vì 40 s để ngắm.",
      "en": "Each tour stop gives the group 50 s instead of 40 to look around."
    },
    "effects": [
      {
        "key": "heritage.checkpoint_window_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "tour"
      }
    ]
  },
  {
    "id": "heritage.t4",
    "branchId": "heritage",
    "tier": 4,
    "cost": 2,
    "minLevel": 8,
    "requires": [
      "heritage.t3"
    ],
    "milestone": "story.4.3.claimed",
    "name": {
      "vi": "Đợi đủ người",
      "en": "Wait for Everyone"
    },
    "description": {
      "vi": "Mỗi chuyến được dừng đồng hồ tour một lần, tối đa 60 s; giờ thi vẫn chạy.",
      "en": "Pause the tour clock once per trip, up to 60 s; match timers keep running."
    },
    "effects": [
      {
        "key": "heritage.pause_seconds",
        "op": "set",
        "value": 60,
        "scope": "tour"
      }
    ]
  },
  {
    "id": "heritage.t5",
    "branchId": "heritage",
    "tier": 5,
    "cost": 3,
    "minLevel": 10,
    "requires": [
      "heritage.t4"
    ],
    "milestone": "story.6.3.claimed",
    "name": {
      "vi": "Người dẫn phố",
      "en": "Street Guide"
    },
    "description": {
      "vi": "Dựng tour 3–5 điểm, dẫn tối đa 4 người, mỗi lúc một tour.",
      "en": "Build a 3–5 stop tour for up to 4 people, one tour at a time."
    },
    "effects": [
      {
        "key": "role.heritage",
        "op": "unlock",
        "value": "heritage",
        "scope": "role"
      }
    ],
    "roleId": "heritage"
  },
  {
    "id": "sport.t1",
    "branchId": "sport",
    "tier": 1,
    "cost": 1,
    "minLevel": 1,
    "requires": [],
    "milestone": "talent.trial.chosen",
    "name": {
      "vi": "Bắt nhịp",
      "en": "Find the Beat"
    },
    "description": {
      "vi": "Tập nhịp dễ vào hơn: ±180 ms nới thành ±216 ms.",
      "en": "Rhythm practice loosens from ±180 ms to ±216 ms."
    },
    "effects": [
      {
        "key": "sport.rhythm_window_pct",
        "op": "add_pct",
        "value": 20,
        "scope": "rhythm"
      }
    ]
  },
  {
    "id": "sport.t2",
    "branchId": "sport",
    "tier": 2,
    "cost": 2,
    "minLevel": 3,
    "requires": [
      "sport.t1"
    ],
    "milestone": "story.2.3.claimed",
    "name": {
      "vi": "Đỡ cầu chắc",
      "en": "Steady Return"
    },
    "description": {
      "vi": "Đá cầu đỡ dễ hơn: ±240 ms nới thành ±300 ms.",
      "en": "Shuttlecock kicks loosen from ±240 ms to ±300 ms."
    },
    "effects": [
      {
        "key": "sport.shuttle_window_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "shuttle"
      }
    ]
  },
  {
    "id": "sport.t3",
    "branchId": "sport",
    "tier": 3,
    "cost": 2,
    "minLevel": 5,
    "requires": [
      "sport.t2"
    ],
    "milestone": "story.3.3.claimed",
    "name": {
      "vi": "Nghĩ thêm nước",
      "en": "Think It Over"
    },
    "description": {
      "vi": "Cờ 3/5 phút có tổng giờ ×1,20 (216/360 s), không cộng theo nước; cờ không giờ vẫn thế.",
      "en": "In 3- and 5-minute xiangqi your clock gets ×1.2 (216/360 s, no increment); untimed games stay the same."
    },
    "effects": [
      {
        "key": "sport.clock_pct",
        "op": "add_pct",
        "value": 20,
        "scope": "chess"
      }
    ]
  },
  {
    "id": "sport.t4",
    "branchId": "sport",
    "tier": 4,
    "cost": 2,
    "minLevel": 8,
    "requires": [
      "sport.t3"
    ],
    "milestone": "story.4.3.claimed",
    "name": {
      "vi": "Ngẫm lại ván",
      "en": "Replay the Game"
    },
    "description": {
      "vi": "Lưu 10 ván thay vì 5 để xem lại khi đã xong, không có máy mách nước.",
      "en": "Keep 10 finished games instead of 5 to look back on — no engine, no hints."
    },
    "effects": [
      {
        "key": "sport.replay_count",
        "op": "set",
        "value": 10,
        "scope": "chess"
      }
    ]
  },
  {
    "id": "sport.t5",
    "branchId": "sport",
    "tier": 5,
    "cost": 3,
    "minLevel": 10,
    "requires": [
      "sport.t4"
    ],
    "milestone": "story.6.3.claimed",
    "name": {
      "vi": "Người giữ sân",
      "en": "Match Keeper"
    },
    "description": {
      "vi": "Dựng giải 4 người hoặc tiếp sức 4 chặng, chủ sân không sửa được kết quả.",
      "en": "Run a 4-player cup or a 4-leg relay; the host can't touch the results."
    },
    "effects": [
      {
        "key": "role.sport",
        "op": "unlock",
        "value": "sport",
        "scope": "role"
      }
    ],
    "roleId": "sport"
  },
  {
    "id": "arts.t1",
    "branchId": "arts",
    "tier": 1,
    "cost": 1,
    "minLevel": 1,
    "requires": [],
    "milestone": "talent.trial.chosen",
    "name": {
      "vi": "Thử âm",
      "en": "Sound Check"
    },
    "description": {
      "vi": "Nghe trước 4 mẫu nhịp tự soạn, chỉ ai bật tiếng mới nghe thấy.",
      "en": "Preview 4 of your own beats; only people with sound on can hear them."
    },
    "effects": [
      {
        "key": "arts.preview_count",
        "op": "set",
        "value": 4,
        "scope": "performance"
      }
    ]
  },
  {
    "id": "arts.t2",
    "branchId": "arts",
    "tier": 2,
    "cost": 2,
    "minLevel": 3,
    "requires": [
      "arts.t1"
    ],
    "milestone": "story.2.3.claimed",
    "name": {
      "vi": "Chắc phách",
      "en": "On the Beat"
    },
    "description": {
      "vi": "Biểu diễn dễ vào nhịp hơn: ±160 ms nới thành ±200 ms.",
      "en": "Performance timing loosens from ±160 ms to ±200 ms."
    },
    "effects": [
      {
        "key": "arts.beat_window_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "performance"
      }
    ]
  },
  {
    "id": "arts.t3",
    "branchId": "arts",
    "tier": 3,
    "cost": 2,
    "minLevel": 5,
    "requires": [
      "arts.t2"
    ],
    "milestone": "story.3.3.claimed",
    "name": {
      "vi": "Đứng vừa khung",
      "en": "Frame the Crew"
    },
    "description": {
      "vi": "Ảnh chung có 5 chỗ tạo dáng thay vì 4, chụp ngay trong phố, không lấy ảnh ngoài.",
      "en": "Group shots get 5 pose spots instead of 4, taken in-game only."
    },
    "effects": [
      {
        "key": "arts.pose_count",
        "op": "set",
        "value": 5,
        "scope": "photo"
      }
    ]
  },
  {
    "id": "arts.t4",
    "branchId": "arts",
    "tier": 4,
    "cost": 2,
    "minLevel": 8,
    "requires": [
      "arts.t3"
    ],
    "milestone": "story.4.3.claimed",
    "name": {
      "vi": "Chuyển bài mượt",
      "en": "Smooth Switch"
    },
    "description": {
      "vi": "Đổi tiết mục trong 8 s thay vì 10 s, thưởng vẫn như cũ.",
      "en": "Change acts in 8 s instead of 10; rewards stay the same."
    },
    "effects": [
      {
        "key": "arts.transition_seconds",
        "op": "set",
        "value": 8,
        "scope": "performance"
      }
    ]
  },
  {
    "id": "arts.t5",
    "branchId": "arts",
    "tier": 5,
    "cost": 3,
    "minLevel": 10,
    "requires": [
      "arts.t4"
    ],
    "milestone": "story.6.3.claimed",
    "name": {
      "vi": "Chủ sân khấu nhỏ",
      "en": "Corner Stage Host"
    },
    "description": {
      "vi": "Gom 2–4 người diễn một buổi góc phố, tối đa 3 tiết mục tự soạn.",
      "en": "Bring 2–4 players together for a street set of up to 3 original pieces."
    },
    "effects": [
      {
        "key": "role.arts",
        "op": "unlock",
        "value": "arts",
        "scope": "role"
      }
    ],
    "roleId": "arts"
  }
]);
export const stringsB = freeze(Object.fromEntries(['vi','en'].map(lang => [lang,Object.fromEntries(nodesB.flatMap(n => [[`talent.node.${n.id}.name`,n.name[lang]],[`talent.node.${n.id}.description`,n.description[lang]]]))])));
export function applyB({nodes = [], context = {}, base = {}} = {}) {
 if (context.catalogVersion && context.catalogVersion !== 'talent-1') throw new RangeError('catalog_version');
 const owned = new Set(nodes), modifiers = {}, capabilities = {};
 const scopes = new Set([context.activity,context.discipline]);
 // GROUP discipline vocabulary; retain every relevant delta for rankFor.
 for (const scope of ({relay:['rhythm'],clue_hunt:['clue','tour'],quiz:['clue'],performance:['photo'],club_mixed:['fishing','untangle','rowing','walk_routes','clue','tour','rhythm','shuttle','chess','performance','photo']}[context.discipline] || [])) scopes.add(scope);
 for (const n of nodesB) if (owned.has(n.id)) for (const e of n.effects) {
  if (e.op === 'unlock') capabilities[e.key] = e.value;
  else if (scopes.has(e.scope)) modifiers[e.key] = e.op === 'add_pct' ? Math.min(30,e.value) : e.value;
 }
 return {modifiers,capabilities};
}

// Original eight-step rhythm positions. Host playback requires listener opt-in.
// No audio samples, external music or images are bundled.
export const artsPatternsB = freeze([
 {id:'talent.arts.pattern.1',beats:[0,2,3,6]},
 {id:'talent.arts.pattern.2',beats:[0,1,4,7]},
 {id:'talent.arts.pattern.3',beats:[0,3,5,7]},
 {id:'talent.arts.pattern.4',beats:[0,2,5,6]}
]);
