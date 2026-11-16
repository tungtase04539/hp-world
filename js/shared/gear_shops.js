// SINH TỰ ĐỘNG bởi tools/gen_gear_shops.mjs — ĐỪNG SỬA TAY
export const GEAR_STALLS = Object.freeze([
  {
    "id": "gs_song_tam_bac",
    "vi": "Sạp đồ câu",
    "en": "Fishing stall",
    "x": -446,
    "z": 3,
    "yaw": -2.959,
    "door": {
      "x": -446.29052757559236,
      "z": 1.4265980399718463
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_fish",
    "place": {
      "vi": "Sông Tam Bạc",
      "en": "Sông Tam Bạc"
    }
  },
  {
    "id": "gs_nha_hat_lon",
    "vi": "Sạp diều",
    "en": "Kite stall",
    "x": 30,
    "z": 95,
    "yaw": 1.8744,
    "door": {
      "x": 31.526824527947504,
      "z": 94.52166239865772
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_kite",
    "place": {
      "vi": "Nhà hát lớn",
      "en": "Opera House"
    }
  },
  {
    "id": "gs_song_cam",
    "vi": "Sạp đồ câu",
    "en": "Fishing stall",
    "x": 974.5,
    "z": -1227.5,
    "yaw": 0.3608,
    "door": {
      "x": 975.0648365406822,
      "z": -1226.003016472265
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_fish",
    "place": {
      "vi": "Sông Cấm",
      "en": "Sông Cấm"
    }
  },
  {
    "id": "gs_song_dao_ha_ly",
    "vi": "Sạp đồ câu",
    "en": "Fishing stall",
    "x": -1081.3,
    "z": -1134.9,
    "yaw": -1.8285,
    "door": {
      "x": -1082.8471644330127,
      "z": -1135.3077771661342
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_fish",
    "place": {
      "vi": "Sông Đào Hạ Lý",
      "en": "Sông Đào Hạ Lý"
    }
  },
  {
    "id": "gs_ho_tien_nga",
    "vi": "Sạp đồ câu",
    "en": "Fishing stall",
    "x": 1459.5,
    "z": -72.1,
    "yaw": 2.8319,
    "door": {
      "x": 1459.9876254811772,
      "z": -73.62388365373035
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_fish",
    "place": {
      "vi": "Hồ Tiên Nga",
      "en": "Hồ Tiên Nga"
    }
  },
  {
    "id": "gs_ho_ban_nguyet",
    "vi": "Sạp đồ câu",
    "en": "Fishing stall",
    "x": 223.4,
    "z": 1259,
    "yaw": -0.0997,
    "door": {
      "x": 223.24074414254525,
      "z": 1260.5920545128438
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_fish",
    "place": {
      "vi": "Hồ Bán Nguyệt",
      "en": "Hồ Bán Nguyệt"
    }
  },
  {
    "id": "gs_hoang_van_thu",
    "vi": "Sạp diều",
    "en": "Kite stall",
    "x": -98,
    "z": -1554,
    "yaw": 1.5765,
    "door": {
      "x": -96.40002602543987,
      "z": -1554.009125827648
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_kite",
    "place": {
      "vi": "Hoàng Văn Thụ",
      "en": "Hoàng Văn Thụ Bridge"
    }
  },
  {
    "id": "gs_vuon_hoa_to_huu",
    "vi": "Sạp diều",
    "en": "Kite stall",
    "x": 676,
    "z": -520,
    "yaw": -1.6735,
    "door": {
      "x": 674.4084310207832,
      "z": -520.1640371433386
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_kite",
    "place": {
      "vi": "Vườn hoa Tố Hữu",
      "en": "Tố Hữu Garden"
    }
  },
  {
    "id": "gs_song_dao_ha_ly_2",
    "vi": "Sạp đồ câu",
    "en": "Fishing stall",
    "x": -1304.3,
    "z": -440.2,
    "yaw": -1.5467,
    "door": {
      "x": -1305.8995355161032,
      "z": -440.1614496079856
    },
    "r": 15,
    "zone": "core",
    "signKey": "sign_fish",
    "place": {
      "vi": "Sông Đào Hạ Lý",
      "en": "Sông Đào Hạ Lý"
    }
  }
].map(row=>Object.freeze({...row,place:Object.freeze(row.place),placeVi:row.place.vi,placeEn:row.place.en,door:Object.freeze(row.door)})));
