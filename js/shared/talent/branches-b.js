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
      "vi": "Nhìn con nước",
      "en": "Read the water"
    },
    "description": {
      "vi": "Biết chỗ nào được thả câu.",
      "en": "Find a safe fishing spot."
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
      "en": "Steady the rod"
    },
    "description": {
      "vi": "Có thêm nhịp để giật cần.",
      "en": "Give the hook a steadier pull."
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
      "vi": "Gỡ dây gọn",
      "en": "Untangle the line"
    },
    "description": {
      "vi": "Sửa dây đỡ mất thời gian.",
      "en": "Reset a tangled line faster."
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
      "vi": "Giữ mũi thuyền",
      "en": "Hold the bow"
    },
    "description": {
      "vi": "Chống gió lệch lúc cập bến.",
      "en": "Hold a course while docking."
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
      "vi": "Chủ chuyến đò",
      "en": "Ferry host"
    },
    "description": {
      "vi": "Đón khách đi một đoạn sông.",
      "en": "Take guests on a short river trip."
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
      "vi": "Nhớ ngõ quen",
      "en": "Familiar lanes"
    },
    "description": {
      "vi": "Ghi thêm một lối đi đã qua.",
      "en": "Keep a few local routes."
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
      "vi": "Đọc dấu cũ",
      "en": "Read an old trace"
    },
    "description": {
      "vi": "Nhìn rõ chi tiết trên trang sổ.",
      "en": "Look closer at an old note."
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
      "en": "A story for this corner"
    },
    "description": {
      "vi": "Chừa thời gian để khách nhìn quanh.",
      "en": "Let the group take in a place."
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
      "vi": "Giữ nhịp đoàn",
      "en": "Keep the group together"
    },
    "description": {
      "vi": "Đếm người trước lúc rẽ ngõ.",
      "en": "Check the group before a turn."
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
      "en": "Neighborhood guide"
    },
    "description": {
      "vi": "Dẫn người khác qua những chỗ mình biết.",
      "en": "Lead a walk through familiar streets."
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
      "vi": "Vào nhịp",
      "en": "Find the rhythm"
    },
    "description": {
      "vi": "Nghe rõ nhịp rồi mới bước.",
      "en": "Settle into the beat."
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
      "en": "A steady return"
    },
    "description": {
      "vi": "Canh chân đỡ cầu đỡ vội hơn.",
      "en": "Time a steadier return."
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
      "vi": "Nghĩ thêm chút",
      "en": "A little more time"
    },
    "description": {
      "vi": "Có thêm lúc tính nước cờ.",
      "en": "Take a little longer over a move."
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
      "en": "Review the game"
    },
    "description": {
      "vi": "Xem lại chỗ mình vừa bỏ lỡ.",
      "en": "Revisit a completed game."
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
      "en": "Match host"
    },
    "description": {
      "vi": "Dựng buổi tập và giải nhỏ.",
      "en": "Organize a practice or a small cup."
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
      "en": "Sound check"
    },
    "description": {
      "vi": "Nghe thử trước khi bắt nhịp.",
      "en": "Check a sound before the set."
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
      "en": "Keep the beat"
    },
    "description": {
      "vi": "Cả câu nhạc dễ vào nhịp hơn.",
      "en": "Settle into a short phrase."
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
      "en": "Frame the group"
    },
    "description": {
      "vi": "Xếp người cho bức ảnh chung.",
      "en": "Arrange a group picture."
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
      "vi": "Đổi tiết mục",
      "en": "A smooth change"
    },
    "description": {
      "vi": "Chuyển bài đỡ ngắt quãng.",
      "en": "Move smoothly to the next piece."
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
      "en": "Street stage host"
    },
    "description": {
      "vi": "Gom một buổi diễn ngay góc phố.",
      "en": "Put on a short street set."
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
