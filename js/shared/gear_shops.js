// SINH TỰ ĐỘNG bởi tools/gen_gear_shops.mjs — ĐỪNG SỬA TAY
export const GEAR_STALLS = Object.freeze([
  {
    "id": "gs_song_tam_bac",
    "vi": "Sạp đồ câu",
    "en": "Fishing stall",
    "x": -614,
    "z": -14,
    "yaw": 0.1544,
    "door": {
      "x": -613.7539403766083,
      "z": -12.419033630422101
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
    "x": 982.5,
    "z": -1217.5,
    "yaw": -2.7808,
    "door": {
      "x": 981.935174456788,
      "z": -1218.9969876772157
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
    "x": 1532.3,
    "z": -102.2,
    "yaw": -1.8158,
    "door": {
      "x": 1530.7477817055887,
      "z": -102.5880958212805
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
    "x": 678,
    "z": -528,
    "yaw": -1.6735,
    "door": {
      "x": 676.4084310207832,
      "z": -528.1640371433386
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
