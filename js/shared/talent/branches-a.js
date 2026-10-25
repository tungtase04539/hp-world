// TALENT_API v1. Only verified snapshots may grant authority on the server.
const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
export const nodesA = freeze([
  {
    "id": "trade.t1",
    "branchId": "trade",
    "tier": 1,
    "cost": 1,
    "minLevel": 1,
    "requires": [],
    "milestone": "talent.trial.chosen",
    "name": {
      "vi": "Nhớ giá",
      "en": "Know the prices"
    },
    "description": {
      "vi": "Nhìn một lượt là nhớ giá vốn.",
      "en": "Keep ingredient costs at hand."
    },
    "effects": [
      {
        "key": "trade.cost_preview_count",
        "op": "set",
        "value": 8,
        "scope": "trade"
      }
    ]
  },
  {
    "id": "trade.t2",
    "branchId": "trade",
    "tier": 2,
    "cost": 2,
    "minLevel": 3,
    "requires": [
      "trade.t1"
    ],
    "milestone": "story.2.3.claimed",
    "name": {
      "vi": "Sắp hàng gọn",
      "en": "A tidy counter"
    },
    "description": {
      "vi": "Đỡ mất công tìm món khách gọi.",
      "en": "Find orders faster."
    },
    "effects": [
      {
        "key": "trade.pack_seconds",
        "op": "add_pct",
        "value": -20,
        "scope": "trade"
      }
    ]
  },
  {
    "id": "trade.t3",
    "branchId": "trade",
    "tier": 3,
    "cost": 2,
    "minLevel": 5,
    "requires": [
      "trade.t2"
    ],
    "milestone": "story.3.3.claimed",
    "name": {
      "vi": "Đủ phần đủ món",
      "en": "Every portion ready"
    },
    "description": {
      "vi": "Đếm trước phần cần cho buổi bán.",
      "en": "Plan portions for a shift."
    },
    "effects": [
      {
        "key": "trade.plan_portions",
        "op": "set",
        "value": 10,
        "scope": "trade"
      }
    ]
  },
  {
    "id": "trade.t4",
    "branchId": "trade",
    "tier": 4,
    "cost": 2,
    "minLevel": 8,
    "requires": [
      "trade.t3"
    ],
    "milestone": "story.4.3.claimed",
    "name": {
      "vi": "Khách quen ghé lại",
      "en": "Familiar faces"
    },
    "description": {
      "vi": "Nhớ đúng món người ta thường gọi.",
      "en": "Remember a regular's order."
    },
    "effects": [
      {
        "key": "trade.order_hold_seconds",
        "op": "add_pct",
        "value": 25,
        "scope": "npc_order"
      }
    ]
  },
  {
    "id": "trade.t5",
    "branchId": "trade",
    "tier": 5,
    "cost": 3,
    "minLevel": 10,
    "requires": [
      "trade.t4"
    ],
    "milestone": "story.6.3.claimed",
    "name": {
      "vi": "Hai quán một tay",
      "en": "Two counters, one owner"
    },
    "description": {
      "vi": "Trông hai quán mà không lẫn đơn.",
      "en": "Run two counters with one ledger."
    },
    "effects": [
      {
        "key": "role.trade",
        "op": "unlock",
        "value": "trade",
        "scope": "role"
      }
    ],
    "roleId": "trade"
  },
  {
    "id": "drive.t1",
    "branchId": "drive",
    "tier": 1,
    "cost": 1,
    "minLevel": 1,
    "requires": [],
    "milestone": "talent.trial.chosen",
    "name": {
      "vi": "Thuộc đường",
      "en": "Know the route"
    },
    "description": {
      "vi": "Xem được chỗ đón trước khi đi.",
      "en": "Preview the pickup."
    },
    "effects": [
      {
        "key": "drive.preview_stops",
        "op": "set",
        "value": 3,
        "scope": "route"
      }
    ]
  },
  {
    "id": "drive.t2",
    "branchId": "drive",
    "tier": 2,
    "cost": 2,
    "minLevel": 3,
    "requires": [
      "drive.t1"
    ],
    "milestone": "story.2.3.claimed",
    "name": {
      "vi": "Dừng vừa chỗ",
      "en": "A neat stop"
    },
    "description": {
      "vi": "Đỗ sát hơn, khách lên dễ hơn.",
      "en": "Make boarding easier."
    },
    "effects": [
      {
        "key": "drive.pickup_radius_m",
        "op": "add_pct",
        "value": 25,
        "scope": "pickup"
      }
    ]
  },
  {
    "id": "drive.t3",
    "branchId": "drive",
    "tier": 3,
    "cost": 2,
    "minLevel": 5,
    "requires": [
      "drive.t2"
    ],
    "milestone": "story.3.3.claimed",
    "name": {
      "vi": "Êm tay ga",
      "en": "A steady throttle"
    },
    "description": {
      "vi": "Qua khúc cua đỡ giật tay.",
      "en": "Smooth out a turn."
    },
    "effects": [
      {
        "key": "drive.closed_course_stability_pct",
        "op": "add_pct",
        "value": 20,
        "scope": "closed_course"
      }
    ]
  },
  {
    "id": "drive.t4",
    "branchId": "drive",
    "tier": 4,
    "cost": 2,
    "minLevel": 8,
    "requires": [
      "drive.t3"
    ],
    "milestone": "story.4.3.claimed",
    "name": {
      "vi": "Buộc hàng chắc",
      "en": "Secure the load"
    },
    "description": {
      "vi": "Chuyến gập ghềnh vẫn giữ được hàng.",
      "en": "Keep cargo steady."
    },
    "effects": [
      {
        "key": "drive.cargo_threshold_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "cargo"
      }
    ]
  },
  {
    "id": "drive.t5",
    "branchId": "drive",
    "tier": 5,
    "cost": 3,
    "minLevel": 10,
    "requires": [
      "drive.t4"
    ],
    "milestone": "story.6.3.claimed",
    "name": {
      "vi": "Đầu tổ xe",
      "en": "Ride coordinator"
    },
    "description": {
      "vi": "Chia chuyến cho cả tổ.",
      "en": "Dispatch a small riding team."
    },
    "effects": [
      {
        "key": "role.drive",
        "op": "unlock",
        "value": "drive",
        "scope": "role"
      }
    ],
    "roleId": "drive"
  },
  {
    "id": "craft.t1",
    "branchId": "craft",
    "tier": 1,
    "cost": 1,
    "minLevel": 1,
    "requires": [],
    "milestone": "talent.trial.chosen",
    "name": {
      "vi": "Soạn sẵn đồ",
      "en": "Mise en place"
    },
    "description": {
      "vi": "Bày đủ thứ rồi mới bắt tay làm.",
      "en": "Set out what the recipe needs."
    },
    "effects": [
      {
        "key": "craft.preview_steps",
        "op": "set",
        "value": 3,
        "scope": "recipe"
      }
    ]
  },
  {
    "id": "craft.t2",
    "branchId": "craft",
    "tier": 2,
    "cost": 2,
    "minLevel": 3,
    "requires": [
      "craft.t1"
    ],
    "milestone": "story.2.3.claimed",
    "name": {
      "vi": "Đúng lửa",
      "en": "Just enough heat"
    },
    "description": {
      "vi": "Dễ bắt đúng lúc nhấc nồi.",
      "en": "Catch the right cooking moment."
    },
    "effects": [
      {
        "key": "craft.cook_window_pct",
        "op": "add_pct",
        "value": 20,
        "scope": "cooking"
      }
    ]
  },
  {
    "id": "craft.t3",
    "branchId": "craft",
    "tier": 3,
    "cost": 2,
    "minLevel": 5,
    "requires": [
      "craft.t2"
    ],
    "milestone": "story.3.3.claimed",
    "name": {
      "vi": "Khéo đường tay",
      "en": "A careful hand"
    },
    "description": {
      "vi": "Chỉnh món đồ vừa mắt hơn.",
      "en": "Place each piece with care."
    },
    "effects": [
      {
        "key": "craft.tolerance_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "handcraft"
      }
    ]
  },
  {
    "id": "craft.t4",
    "branchId": "craft",
    "tier": 4,
    "cost": 2,
    "minLevel": 8,
    "requires": [
      "craft.t3"
    ],
    "milestone": "story.4.3.claimed",
    "name": {
      "vi": "Nấu liền tay",
      "en": "Keep the stove going"
    },
    "description": {
      "vi": "Chia thao tác để cả mẻ cùng nóng.",
      "en": "Prepare a batch together."
    },
    "effects": [
      {
        "key": "craft.batch_size",
        "op": "set",
        "value": 5,
        "scope": "cooking"
      }
    ]
  },
  {
    "id": "craft.t5",
    "branchId": "craft",
    "tier": 5,
    "cost": 3,
    "minLevel": 10,
    "requires": [
      "craft.t4"
    ],
    "milestone": "story.6.3.claimed",
    "name": {
      "vi": "Chủ bếp phố",
      "en": "Neighborhood cook"
    },
    "description": {
      "vi": "Nhận bữa đặt cho cả nhóm.",
      "en": "Host a meal for a group."
    },
    "effects": [
      {
        "key": "role.craft",
        "op": "unlock",
        "value": "craft",
        "scope": "role"
      }
    ],
    "roleId": "craft"
  },
  {
    "id": "social.t1",
    "branchId": "social",
    "tier": 1,
    "cost": 1,
    "minLevel": 1,
    "requires": [],
    "milestone": "talent.trial.chosen",
    "name": {
      "vi": "Nhớ lời hẹn",
      "en": "Keep an appointment"
    },
    "description": {
      "vi": "Ghi lại người và việc vừa hẹn.",
      "en": "Keep track of a promise."
    },
    "effects": [
      {
        "key": "social.appointment_count",
        "op": "set",
        "value": 4,
        "scope": "appointment"
      }
    ]
  },
  {
    "id": "social.t2",
    "branchId": "social",
    "tier": 2,
    "cost": 2,
    "minLevel": 3,
    "requires": [
      "social.t1"
    ],
    "milestone": "story.2.3.claimed",
    "name": {
      "vi": "Nói vừa ý",
      "en": "Find the right words"
    },
    "description": {
      "vi": "Có thêm lúc để cân nhắc câu trả lời.",
      "en": "Take a moment before replying."
    },
    "effects": [
      {
        "key": "social.choice_window_pct",
        "op": "add_pct",
        "value": 25,
        "scope": "timed_dialogue"
      }
    ]
  },
  {
    "id": "social.t3",
    "branchId": "social",
    "tier": 3,
    "cost": 2,
    "minLevel": 5,
    "requires": [
      "social.t2"
    ],
    "milestone": "story.3.3.claimed",
    "name": {
      "vi": "Mời cho đủ",
      "en": "A place for everyone"
    },
    "description": {
      "vi": "Xếp khách cho đủ bàn.",
      "en": "Seat the guests together."
    },
    "effects": [
      {
        "key": "social.invitation_count",
        "op": "set",
        "value": 5,
        "scope": "invitation"
      }
    ]
  },
  {
    "id": "social.t4",
    "branchId": "social",
    "tier": 4,
    "cost": 2,
    "minLevel": 8,
    "requires": [
      "social.t3"
    ],
    "milestone": "story.4.3.claimed",
    "name": {
      "vi": "Gỡ chuyện khó",
      "en": "Ease a tense moment"
    },
    "description": {
      "vi": "Nhớ một lời hẹn khi cuộc nói chuyện lỡ nhịp.",
      "en": "Recover a missed cue."
    },
    "effects": [
      {
        "key": "social.retry_per_task",
        "op": "set",
        "value": 1,
        "scope": "timed_dialogue"
      }
    ]
  },
  {
    "id": "social.t5",
    "branchId": "social",
    "tier": 5,
    "cost": 3,
    "minLevel": 10,
    "requires": [
      "social.t4"
    ],
    "milestone": "story.6.3.claimed",
    "name": {
      "vi": "Người đứng ra",
      "en": "Community host"
    },
    "description": {
      "vi": "Gọi người, chia việc, đón khách.",
      "en": "Bring a small gathering together."
    },
    "effects": [
      {
        "key": "role.social",
        "op": "unlock",
        "value": "social",
        "scope": "role"
      }
    ],
    "roleId": "social"
  }
]);
export const stringsA = freeze(Object.fromEntries(['vi','en'].map(lang => [lang,
 Object.fromEntries(nodesA.flatMap(n => [[`talent.node.${n.id}.name`,n.name[lang]], [`talent.node.${n.id}.description`,n.description[lang]]]))
])));
export const baselineA = freeze({catalogVersion:'talent-1', version:'talent-a-1', values:{
 'trade.cost_preview_count':0,'trade.pack_seconds':4,'trade.plan_portions':5,'trade.order_hold_seconds':40,
 'drive.preview_stops':1,'drive.pickup_radius_m':2,'drive.closed_course_stability_pct':1,'drive.cargo_threshold_pct':1,
 'craft.preview_steps':0,'craft.cook_window_pct':200,'craft.tolerance_pct':8,'craft.batch_size':4,
 'social.appointment_count':0,'social.choice_window_pct':20,'social.invitation_count':4,'social.retry_per_task':0
}});
export function applyA({nodes = [], context = {}, base = baselineA} = {}) {
 if(context.catalogVersion !== 'talent-1' || base.catalogVersion !== 'talent-1' || typeof base.version !== 'string') throw new TypeError('catalog_version');
 const learned = new Set(nodes), modifiers = {}, capabilities = {};
 const scopes = new Set([context.activity,context.discipline]);
 const disciplines = {closed_race:['closed_course','cargo'],relay:['cargo'],crafting:['handcraft'],quiz:['timed_dialogue'],tour:['timed_dialogue'],club_mixed:['trade','npc_order','route','pickup','closed_course','cargo','recipe','cooking','handcraft','appointment','timed_dialogue','invitation']};
 for(const scope of disciplines[context.discipline] || []) scopes.add(scope);
 if(context.activity === 'street') scopes.delete('closed_course');
 for(const node of nodesA) {
  if(!learned.has(node.id)) continue;
  const effect = node.effects[0];
  if(effect.op === 'unlock') { capabilities[effect.key] = effect.value; continue; }
  if(!scopes.has(effect.scope)) continue;
  // Canonical percent deltas are consumed by CORE rank/authority adapters.
  modifiers[effect.key] = effect.op === 'set' ? effect.value : Math.max(-30,Math.min(30,effect.value));
 }
 return {modifiers,capabilities};
}

// Resolve once against the immutable accepted catalog, in the baseline's own units.
const effectsByKeyA = new Map(nodesA.flatMap(n=>n.effects).map(e=>[e.key,e]));
export function valuesA({modifiers}, base = baselineA) {
 if(base.catalogVersion !== 'talent-1' || typeof base.version !== 'string' || !base.version.length) throw new TypeError('catalog_version');
 const values = {};
 for(const [key,value] of Object.entries(modifiers)) {
  const effect = effectsByKeyA.get(key);
  if(!effect || effect.op === 'unlock') continue;
  const original = base.values?.[key];
  if(!Number.isFinite(original) || original < 0 || !Number.isFinite(value)) throw new TypeError('baseline_missing');
  values[key] = effect.op === 'set' ? effect.value : original * (1 + Math.max(-30,Math.min(30,value))/100);
 }
 return values;
}
