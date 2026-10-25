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
      "vi": "Thuộc giá chợ",
      "en": "Know the Market"
    },
    "description": {
      "vi": "Liếc qua là biết giá vốn và hàng còn của tối đa 8 món.",
      "en": "One glance shows cost and stock for up to 8 items."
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
      "vi": "Quầy gọn tay",
      "en": "Tidy Counter"
    },
    "description": {
      "vi": "Khách gọi là có, mỗi đơn soạn 3,2 s thay vì 4 s.",
      "en": "Orders come together in 3.2 s instead of 4."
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
      "vi": "Liệu phần trước",
      "en": "Prep the Shift"
    },
    "description": {
      "vi": "Tính sẵn tới 10 phần cho buổi bán thay vì 5, nguyên liệu vẫn mua đúng giá.",
      "en": "Plan up to 10 portions per shift instead of 5; ingredients cost the same."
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
      "vi": "Nhớ mặt khách quen",
      "en": "Familiar Faces"
    },
    "description": {
      "vi": "Khách quen chịu đợi lâu hơn: giữ đơn 50 s thay vì 40 s.",
      "en": "Regulars wait a bit longer for their order — 50 s instead of 40."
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
      "vi": "Hai quán một chủ",
      "en": "Two Stalls, One Owner"
    },
    "description": {
      "vi": "Trông cùng lúc 2 quán, chung một trần 18.000 đ mỗi ngày.",
      "en": "Run 2 stalls at once, sharing one 18,000 đ daily cap."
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
      "vi": "Thuộc đường phố",
      "en": "Know the Streets"
    },
    "description": {
      "vi": "Thấy trước 3 chặng tới thay vì 1, đường nào vẫn đi đường ấy.",
      "en": "See the next 3 legs instead of 1 — no shortcuts, just a heads-up."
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
      "vi": "Tấp vừa chỗ",
      "en": "Clean Pull-over"
    },
    "description": {
      "vi": "Điểm đón rộng ra từ 2 m lên 2,5 m, vẫn chỉ sát lề cho phép.",
      "en": "The pickup zone widens from 2 m to 2.5 m, curbside only."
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
      "en": "Steady Throttle"
    },
    "description": {
      "vi": "Trong sân thi xe lấy lại thăng bằng nhanh hơn 20%, ra phố chỉ êm tay chứ không nhanh hơn.",
      "en": "On the track you recover 20% faster; in town it just feels smoother, not quicker."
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
      "en": "Tie It Down"
    },
    "description": {
      "vi": "Qua ổ gà hàng vẫn yên, chịu xóc thêm 25%, còn luật đường thì vẫn phải theo.",
      "en": "Cargo takes 25% more bumps before it shifts; traffic rules still apply."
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
      "vi": "Trưởng tổ xe",
      "en": "Crew Lead"
    },
    "description": {
      "vi": "Lập tổ 2–4 người lái, chia nhau tối đa 4 phiếu chuyến.",
      "en": "Form a crew of 2–4 riders and share up to 4 open runs."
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
      "vi": "Bày sẵn đồ",
      "en": "Everything in Place"
    },
    "description": {
      "vi": "Thấy trước 3 bước kế và biết đủ nguyên liệu chưa rồi mới nổi lửa.",
      "en": "See the next 3 steps and check your ingredients before the fire goes on."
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
      "vi": "Canh lửa",
      "en": "Watch the Flame"
    },
    "description": {
      "vi": "Nhấc nồi dễ trúng lúc hơn: ±200 ms nới thành ±240 ms.",
      "en": "Cooking timing loosens from ±200 ms to ±240 ms."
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
      "vi": "Đường tay khéo",
      "en": "Light Touch"
    },
    "description": {
      "vi": "Lệch một chút vẫn đẹp: sai số cho phép từ 8 mm lên 10 mm.",
      "en": "Craft pieces can sit 10 mm off instead of 8 and still look right."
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
      "vi": "Nấu cả mẻ",
      "en": "Full Batch"
    },
    "description": {
      "vi": "Mỗi mẻ được 5 phần thay vì 4, phần nào tốn nguyên liệu phần ấy.",
      "en": "Cook 5 portions per batch instead of 4; each still uses its own ingredients."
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
      "vi": "Bếp chính của phố",
      "en": "Street Kitchen"
    },
    "description": {
      "vi": "Nhận nấu mâm 4 suất cho cả nhóm hoặc rủ nhau làm đồ chung, mỗi lúc một mâm.",
      "en": "Cook a 4-plate meal for the group or craft together, one meal at a time."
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
      "en": "Keep Your Word"
    },
    "description": {
      "vi": "Sổ hẹn ghi được tối đa 4 người trong phố, hẹn gì khỏi quên.",
      "en": "Your date book holds up to 4 neighbors and what you promised them."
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
      "vi": "Ăn nói vừa ý",
      "en": "The Right Words"
    },
    "description": {
      "vi": "Bài trò chuyện cho nghĩ 25 s thay vì 20 s, còn truyện thường không bấm giờ.",
      "en": "Get 25 s instead of 20 to pick a reply; regular story scenes stay untimed."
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
      "vi": "Mời cho đủ mâm",
      "en": "Room for One More"
    },
    "description": {
      "vi": "Viết được 5 thiệp thay vì 4, chỉ gửi người muốn đến.",
      "en": "Send 5 invitations instead of 4 — only to people who want to come."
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
      "vi": "Chữa ngượng",
      "en": "Smooth It Over"
    },
    "description": {
      "vi": "Lỡ nhịp thì được nói lại một lần mỗi bài, cách nhau 120 s, lựa chọn cũ vẫn giữ.",
      "en": "Retry one missed timed line per scene (120 s cooldown); past choices stay put."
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
      "en": "Community Host"
    },
    "description": {
      "vi": "Gom 2–4 người lo một buổi gặp, đón tới 8 khách trong phố, mỗi lúc một buổi.",
      "en": "Gather 2–4 players to host a get-together for up to 8 local guests, one at a time."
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
