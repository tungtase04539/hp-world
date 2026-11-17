// tests/ds/life2.test.mjs — DeepSeek DS-TESTS: unit tests for the pure helpers and data contract of
// js/shared/life2.js. Expected values are transcribed from the module (current contract), not computed by
// importing implementation helpers, so a behaviour change in life2.js turns at least one test red.
// Ported from d-ds-tests 21e7b5c2 by F5 (2026-11-04); see docs/F5_REPORT.md
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FISH, GEAR, FISH_DAILY_CAP, MARKET, FISHING_SPOTS, KITE_FIELDS, CHECKINS,
  near, kiteWeatherOk, life2Now, castPhase,
} from '../../js/shared/life2.js';

// ---------------------------------------------------------------------------------------------------------------------
// Data catalog
// ---------------------------------------------------------------------------------------------------------------------
test('FISH: four stable fish ids with exact prices and bilingual copy', () => {
  assert.equal(Object.isFrozen(FISH), true);
  assert.deepEqual(FISH.map(f => f.id), ['fish_ca_doi', 'fish_ca_ro_phi', 'fish_ca_chep', 'fish_ca_bong']);
  assert.deepEqual(FISH.map(f => f.price), [1800, 1400, 2200, 1600]);
  assert.deepEqual(FISH.map(f => f.vi), ['Cá đối', 'Cá rô phi', 'Cá chép', 'Cá bống']);
  assert.deepEqual(FISH.map(f => f.en), ['Mullet', 'Tilapia', 'Carp', 'Goby']);
  for (const fish of FISH) {
    assert.equal(typeof fish.description, 'string');
    assert.ok(fish.description.length > 20, `${fish.id}: Vietnamese description`);
    assert.equal(typeof fish.descriptionEn, 'string');
    assert.ok(fish.descriptionEn.length > 20, `${fish.id}: English description`);
    assert.ok(Number.isInteger(fish.price) && fish.price > 0);
  }
});

test('GEAR: rod, bait and eight kites keep their permanent ids and prices', () => {
  assert.equal(Object.isFrozen(GEAR), true);
  assert.deepEqual(GEAR.rod, { id: 'life2_rod', price: 12000 });
  assert.deepEqual(GEAR.bait, { id: 'life2_bait', price: 500 });
  assert.deepEqual(GEAR.kites.map(k => k.id), ['life2_kite_phuong', 'life2_kite_song', 'life2_kite_sao',
    'life2_kite_dk04', 'life2_kite_dk05', 'life2_kite_dk06', 'life2_kite_dk07', 'life2_kite_dk08']);
  assert.deepEqual(GEAR.kites.map(k => k.price), [7000, 7000, 8500, 7000, 8500, 7000, 8500, 7000]);
  assert.deepEqual(GEAR.kites.map(k => k.color), ['#e45b3e', '#42aab2', '#f3bc55', '#1b7a80', '#cf2b1b', '#2f7d5b', '#6b5a50', '#9a5a06']);
  assert.equal(new Set(GEAR.kites.map(k => k.id)).size, GEAR.kites.length);
  for (const kite of GEAR.kites) assert.ok(kite.vi && kite.en, `${kite.id}: bilingual name`);
});

test('FISH_DAILY_CAP: 12,000 VND per VN day and every fish fits below it', () => {
  assert.equal(FISH_DAILY_CAP, 12000);
  for (const fish of FISH) assert.ok(fish.price <= FISH_DAILY_CAP, fish.id);
  assert.equal(FISH_DAILY_CAP + 18000, 30000, 'fish + stall side income stays in the 30k budget');
});

test('MARKET: the Chợ Sắt temporary counter is the shared shop anchor', () => {
  // ACTGEAR3 A, owner 17/11: move the real shop to the construction-gate kiosk.
  assert.deepEqual(MARKET, { id: 'tam_bac_market', vi: 'Chợ Sắt', en: 'Chợ Sắt', x: -1110, z: 277.25, r: 4 });
});

test('FISHING_SPOTS: 136 unique banks with exact stand and cast coordinates', () => {
  // J12aFF contract: [id, stand x, stand z, water name, cast x, cast z].
  // J12aFF original 125 rows plus the eleven WLAKERF2F rim-lake banks; see docs/CIFIX83_REPORT.md.
  const expected = [
    ["tam_bac_ke_1", -441.9, -58.8, "Sông Tam Bạc", -447.1, -73.9],
    ["tam_bac_ke_2", -599.4, -18.7, "Sông Tam Bạc", -601.5, -34.5],
    ["tam_bac_ke_3", -902, -41.4, "Sông Tam Bạc", -900, -25.6],
    ["cam_ben_1", 299.7, -1307.6, "Sông Cấm", 305.9, -1292.9],
    ["cam_ben_2", 601.5, -1420.1, "Sông Cấm", 604.3, -1404.4],
    ["lach_tray_ke_1", -3000, 3555, "Sông Lạch Tray", -3000, 3539],
    ["fish_ao_21_m17648_m8656", -1764.8, -865.6, "Ao 21", -1749.4, -869.6],
    ["fish_ao_21_m17511_m8837", -1751.1, -883.7, "Ao 21", -1741.4, -871.1],
    ["fish_ao_21_m17491_m8479", -1749.1, -847.9, "Ao 21", -1743.3, -862.7],
    ["fish_ao_21_m17381_m8241", -1738.1, -824.1, "Ao 21", -1722.3, -826.5],
    ["fish_ao_21_m17321_m8983", -1732.1, -898.3, "Ao 21", -1722.4, -885.7],
    ["fish_ao_21_m17154_m8134", -1715.4, -813.4, "Ao 21", -1722.9, -827.5],
    ["fish_ao_21_m16907_m8265", -1690.7, -826.5, "Ao 21", -1698.2, -840.6],
    ["fish_ao_21_m16819_m8452", -1681.9, -845.2, "Ao 21", -1689.3, -859.3],
    ["fish_ao_21_m16630_m8580", -1663, -858, "Ao 21", -1674.4, -869.2],
    ["fish_ao_21_m16511_m8748", -1651.1, -874.8, "Ao 21", -1666, -880.6],
    ["fish_ao_21_m16473_m8978", -1647.3, -897.8, "Ao 21", -1661.9, -904.3],
    ["fish_ho_ban_nguyet_1883_12442", 188.3, 1244.2, "Hồ Bán Nguyệt", 204.3, 1244.2],
    ["fish_ho_ban_nguyet_2154_12590", 215.4, 1259, "Hồ Bán Nguyệt", 199.9, 1255.1],
    ["fish_ho_sen_m648_8571", -64.8, 857.1, "Hồ Sen", -52.1, 866.6],
    ["fish_ho_sen_m605_8840", -60.5, 884, "Hồ Sen", -44.8, 881.1],
    ["fish_ho_sen_m547_9155", -54.7, 915.5, "Hồ Sen", -39, 912.6],
    ["fish_ho_sen_m489_9469", -48.9, 946.9, "Hồ Sen", -33.2, 944],
    ["fish_ho_sen_m438_9745", -43.8, 974.5, "Hồ Sen", -28.1, 971.6],
    ["fish_ho_sen_m366_10138", -36.6, 1013.8, "Hồ Sen", -20.9, 1010.9],
    ["fish_ho_sen_m301_10492", -30.1, 1049.2, "Hồ Sen", -14.4, 1046.3],
    ["fish_ho_sen_m274_8539", -27.4, 853.9, "Hồ Sen", -26.3, 869.8],
    ["fish_ho_sen_m35_8523", -3.5, 852.3, "Hồ Sen", -2.4, 868.2],
    ["fish_ho_sen_165_8509", 16.5, 850.9, "Hồ Sen", 17.6, 866.8],
    ["fish_ho_sen_565_10474", 56.5, 1047.4, "Hồ Sen", 43.9, 1037.7],
    ["fish_ho_tam_bac_m11894_3065", -1189.4, 306.5, "Hồ Tam Bạc", -1173.9, 310.3],
    ["fish_ho_tam_bac_m11655_3688", -1165.5, 368.8, "Hồ Tam Bạc", -1167.1, 352.9],
    ["fish_ho_tam_bac_m11440_2961", -1144, 296.1, "Hồ Tam Bạc", -1144.3, 312],
    ["fish_ho_tam_bac_m10880_2973", -1088, 297.3, "Hồ Tam Bạc", -1088.3, 313.2],
    ["fish_ho_tam_bac_m10660_3591", -1066, 359.1, "Hồ Tam Bạc", -1067.6, 343.2],
    ["fish_ho_tam_bac_m10342_3560", -1034.2, 356, "Hồ Tam Bạc", -1035.8, 340.1],
    ["fish_ho_tam_bac_m10301_2938", -1030.1, 293.8, "Hồ Tam Bạc", -1027, 309.4],
    ["fish_ho_tam_bac_m10010_3519", -1001, 351.9, "Hồ Tam Bạc", -1004.1, 336.3],
    ["fish_ho_tam_bac_m9360_2749", -936, 274.9, "Hồ Tam Bạc", -932.9, 290.5],
    ["fish_ho_tam_bac_m9046_2686", -904.6, 268.6, "Hồ Tam Bạc", -901.5, 284.2],
    ["fish_ho_tam_bac_m8834_3282", -883.4, 328.2, "Hồ Tam Bạc", -886.5, 312.6],
    ["fish_ho_tam_bac_m8301_2536", -830.1, 253.6, "Hồ Tam Bạc", -827, 269.2],
    ["fish_ho_tam_bac_m7791_2434", -779.1, 243.4, "Hồ Tam Bạc", -776, 259],
    ["fish_ho_tam_bac_m7305_2973", -730.5, 297.3, "Hồ Tam Bạc", -733.6, 281.7],
    ["fish_ho_tam_bac_m6991_2910", -699.1, 291, "Hồ Tam Bạc", -702.2, 275.4],
    ["fish_ho_tam_bac_m6928_2261", -692.8, 226.1, "Hồ Tam Bạc", -689.7, 241.7],
    ["fish_ho_tam_bac_m6678_2846", -667.8, 284.6, "Hồ Tam Bạc", -670.9, 269],
    ["fish_ho_tam_bac_m6575_2190", -657.5, 219, "Hồ Tam Bạc", -654.4, 234.6],
    ["fish_ho_tam_bac_m6144_2103", -614.4, 210.3, "Hồ Tam Bạc", -611.3, 225.9],
    ["fish_ho_tam_bac_m5752_2024", -575.2, 202.4, "Hồ Tam Bạc", -572.1, 218],
    ["fish_ho_tam_bac_m5203_1914", -520.3, 191.4, "Hồ Tam Bạc", -517.2, 207],
    ["fish_ho_tam_bac_m4796_2466", -479.6, 246.6, "Hồ Tam Bạc", -482.7, 231],
    ["fish_ho_tam_bac_m4614_1796", -461.4, 179.6, "Hồ Tam Bạc", -458.3, 195.2],
    ["fish_ho_tam_bac_m4247_2355", -424.7, 235.5, "Hồ Tam Bạc", -427.8, 219.9],
    ["fish_ho_tam_bac_m3823_2128", -382.3, 212.8, "Hồ Tam Bạc", -397.9, 216],
    ["fish_ho_tien_nga_13465_m1244", 1346.5, -124.4, "Hồ Tiên Nga", 1362.4, -123.7],
    ["fish_ho_tien_nga_13858_m831", 1385.8, -83.1, "Hồ Tiên Nga", 1395, -96.1],
    ["fish_ho_tien_nga_14123_m645", 1412.3, -64.5, "Hồ Tiên Nga", 1418.8, -79.1],
    ["fish_ho_tien_nga_14435_m641", 1443.5, -64.1, "Hồ Tiên Nga", 1432.9, -76],
    ["fish_ho_tien_nga_14526_m891", 1452.6, -89.1, "Hồ Tiên Nga", 1446, -103.6],
    ["fish_ho_tien_nga_14599_m2462", 1459.9, -246.2, "Hồ Tiên Nga", 1450.2, -233.6],
    ["fish_ho_tien_nga_14823_m1022", 1482.3, -102.2, "Hồ Tiên Nga", 1482.6, -118.1],
    ["fish_ho_tien_nga_14912_m2232", 1491.2, -223.2, "Hồ Tiên Nga", 1485.1, -208.5],
    ["fish_ho_tien_nga_15413_m1846", 1541.3, -184.6, "Hồ Tiên Nga", 1525.4, -184.9],
    ["fish_ho_tien_nga_15648_m1564", 1564.8, -156.4, "Hồ Tiên Nga", 1565.3, -164.4],
    ["fish_ho_tien_nga_15954_m422", 1595.4, -42.2, "Hồ Tiên Nga", 1596.1, -58.1],
    ["fish_song_cam_m7905_m10926", -790.5, -1092.6, "Sông Cấm", -799.5, -1105.8],
    ["fish_song_cam_m6801_m9749", -680.1, -974.9, "Sông Cấm", -677.1, -990.6],
    ["fish_song_cam_m6571_m14342", -657.1, -1434.2, "Sông Cấm", -666.9, -1421.6],
    ["fish_song_cam_m5561_m13556", -556.1, -1355.6, "Sông Cấm", -565.9, -1343],
    ["fish_song_cam_m5088_m9877", -508.8, -987.7, "Sông Cấm", -502.2, -1002.2],
    ["fish_song_cam_m4463_m12844", -446.3, -1284.4, "Sông Cấm", -452.1, -1269.6],
    ["fish_song_cam_m3554_m9602", -355.4, -960.2, "Sông Cấm", -353.8, -976.1],
    ["fish_song_cam_m3458_m12447", -345.8, -1244.7, "Sông Cấm", -351.6, -1229.9],
    ["fish_song_cam_m2454_m12050", -245.4, -1205, "Sông Cấm", -251.2, -1190.2],
    ["fish_song_cam_m2107_m9703", -210.7, -970.3, "Sông Cấm", -211.3, -986.2],
    ["fish_song_cam_m1365_m11882", -136.5, -1188.2, "Sông Cấm", -138.4, -1172.4],
    ["fish_song_cam_m814_m9975", -81.4, -997.5, "Sông Cấm", -81.4, -1013.5],
    ["fish_song_cam_m275_m11987", -27.5, -1198.7, "Sông Cấm", -24.3, -1183.1],
    ["fish_song_cam_1397_m12413", 139.7, -1241.3, "Sông Cấm", 144.4, -1226.1],
    ["fish_song_cam_1430_m9893", 143, -989.3, "Sông Cấm", 139.7, -1004.9],
    ["fish_song_cam_3503_m10333", 350.3, -1033.3, "Sông Cấm", 347, -1048.9],
    ["fish_song_cam_4428_m13834", 442.8, -1383.4, "Sông Cấm", 451.7, -1370.2],
    ["fish_song_cam_4560_m10557", 456, -1055.7, "Sông Cấm", 452.7, -1071.3],
    ["fish_song_cam_5579_m10774", 557.9, -1077.4, "Sông Cấm", 553.3, -1092.6],
    ["fish_song_cam_6634_m11162", 663.4, -1116.2, "Sông Cấm", 657.9, -1131.2],
    ["fish_song_cam_7685_m11548", 768.5, -1154.8, "Sông Cấm", 763, -1169.8],
    ["fish_song_cam_8736_m11935", 873.6, -1193.5, "Sông Cấm", 868.1, -1208.5],
    ["fish_song_cam_9825_m12335", 982.5, -1233.5, "Sông Cấm", 977, -1248.5],
    ["fish_song_dao_ha_ly_m13094_m1673", -1309.4, -167.3, "Sông Đào Hạ Lý", -1293.4, -167.3],
    ["fish_song_dao_ha_ly_m13084_m2531", -1308.4, -253.1, "Sông Đào Hạ Lý", -1292.5, -252.9],
    ["fish_song_dao_ha_ly_m13074_m890", -1307.4, -89, "Sông Đào Hạ Lý", -1292, -93],
    ["fish_song_dao_ha_ly_m12996_m3734", -1299.6, -373.4, "Sông Đào Hạ Lý", -1283.7, -372],
    ["fish_song_dao_ha_ly_m12963_m4402", -1296.3, -440.2, "Sông Đào Hạ Lý", -1280.4, -439.5],
    ["fish_song_dao_ha_ly_m12935_m5128", -1293.5, -512.8, "Sông Đào Hạ Lý", -1277.6, -512.6],
    ["fish_song_dao_ha_ly_m12926_m5968", -1292.6, -596.8, "Sông Đào Hạ Lý", -1276.7, -596.6],
    ["fish_song_dao_ha_ly_m12911_m7528", -1291.1, -752.8, "Sông Đào Hạ Lý", -1275.2, -752.6],
    ["fish_song_dao_ha_ly_m12899_m8688", -1289.9, -868.8, "Sông Đào Hạ Lý", -1274, -868.6],
    ["fish_song_dao_ha_ly_m12376_m9060", -1237.6, -906, "Sông Đào Hạ Lý", -1253.5, -906.9],
    ["fish_song_dao_ha_ly_m12372_m1001", -1237.2, -100.1, "Sông Đào Hạ Lý", -1253.1, -100.3],
    ["fish_song_dao_ha_ly_m12361_m2081", -1236.1, -208.1, "Sông Đào Hạ Lý", -1252, -208.3],
    ["fish_song_dao_ha_ly_m12359_m8098", -1235.9, -809.8, "Sông Đào Hạ Lý", -1251.8, -809.4],
    ["fish_song_dao_ha_ly_m12353_m2921", -1235.3, -292.1, "Sông Đào Hạ Lý", -1251.2, -292.3],
    ["fish_song_dao_ha_ly_m12345_m3681", -1234.5, -368.1, "Sông Đào Hạ Lý", -1250.4, -368.3],
    ["fish_song_dao_ha_ly_m12338_m9699", -1233.8, -969.9, "Sông Đào Hạ Lý", -1249.7, -970.8],
    ["fish_song_dao_ha_ly_m12336_m4561", -1233.6, -456.1, "Sông Đào Hạ Lý", -1249.5, -456.3],
    ["fish_song_dao_ha_ly_m12335_m6782", -1233.5, -678.2, "Sông Đào Hạ Lý", -1249.5, -678.2],
    ["fish_song_dao_ha_ly_m12332_m5502", -1233.2, -550.2, "Sông Đào Hạ Lý", -1249.2, -550.2],
    ["fish_song_dao_ha_ly_m12319_m6", -1231.9, -0.6, "Sông Đào Hạ Lý", -1247.7, 1.5],
    ["fish_song_dao_ha_ly_m10873_m11409", -1087.3, -1140.9, "Sông Đào Hạ Lý", -1083.9, -1156.5],
    ["fish_song_dao_ha_ly_m10170_m11254", -1017, -1125.4, "Sông Đào Hạ Lý", -1013.6, -1141],
    ["fish_song_dao_ha_ly_m9467_m11099", -946.7, -1109.9, "Sông Đào Hạ Lý", -943.3, -1125.5],
    ["fish_song_dao_ha_ly_m8764_m10944", -876.4, -1094.4, "Sông Đào Hạ Lý", -873, -1110],
    ["fish_song_dao_ha_ly_m8061_m10789", -806.1, -1078.9, "Sông Đào Hạ Lý", -802.7, -1094.5],
    ["fish_song_tam_bac_m15155_4429", -1515.5, 442.9, "Sông Tam Bạc", -1522.9, 428.8],
    ["fish_song_tam_bac_m15065_3368", -1506.5, 336.8, "Sông Tam Bạc", -1497.9, 350.2],
    ["fish_song_tam_bac_m14198_2672", -1419.8, 267.2, "Sông Tam Bạc", -1409.2, 279.1],
    ["fish_song_tam_bac_m14153_3622", -1415.3, 362.2, "Sông Tam Bạc", -1425.4, 349.8],
    ["fish_song_tam_bac_m12982_2619", -1298.2, 261.9, "Sông Tam Bạc", -1310.1, 251.4],
    ["fish_song_tam_bac_m12244_1863", -1224.4, 186.3, "Sông Tam Bạc", -1235.6, 174.9],
    ["fish_song_tam_bac_m11957_462", -1195.7, 46.2, "Sông Tam Bạc", -1191.6, 61.6],
    ["fish_song_tam_bac_m11000_194", -1100, 19.4, "Sông Tam Bạc", -1095.1, 34.6],
    ["fish_song_tam_bac_m9828_461", -982.8, 46.1, "Sông Tam Bạc", -987.4, 30.9],
    ["fish_song_tam_bac_m8176_63", -817.6, 6.3, "Sông Tam Bạc", -819.2, -9.6],
    ["fish_song_tam_bac_m7513_m608", -751.3, -60.8, "Sông Tam Bạc", -749.3, -45],
    ["fish_song_tam_bac_m6826_m76", -682.6, -7.6, "Sông Tam Bạc", -684.7, -23.4],
    ["fish_song_tam_bac_m6526_m10209", -652.6, -1020.9, "Sông Tam Bạc", -637, -1017.5],
    ["fish_song_tam_bac_m6342_m8850", -634.2, -885, "Sông Tam Bạc", -620.4, -893],
    ["fish_song_tam_bac_m5454_m943", -545.4, -94.3, "Sông Tam Bạc", -541, -79],
    ["fish_song_tam_bac_m5129_m8180", -512.9, -818, "Sông Tam Bạc", -527.8, -812.5],
    ["fish_song_tam_bac_m4755_m6790", -475.5, -679, "Sông Tam Bạc", -462.3, -688],
    ["fish_song_tam_bac_m4196_m1422", -419.6, -142.2, "Sông Tam Bạc", -411.1, -128.8],
    ["fish_song_tam_bac_m3585_m5885", -358.5, -588.5, "Sông Tam Bạc", -372, -580],
    ["fish_song_tam_bac_m3412_m4426", -341.2, -442.6, "Sông Tam Bạc", -326.5, -448.9],
    ["fish_song_tam_bac_m3106_m1646", -310.6, -164.6, "Sông Tam Bạc", -324, -173.3],
    ["fish_song_tam_bac_m2609_m3219", -260.9, -321.9, "Sông Tam Bạc", -276.8, -322.8],
  ];
  assert.equal(Object.isFrozen(FISHING_SPOTS), true);
  assert.equal(FISHING_SPOTS.length, 136);
  assert.deepEqual(FISHING_SPOTS.map(s => s.id), expected.map(row => row[0]));
  assert.deepEqual(FISHING_SPOTS.map(s => [s.x, s.z]), expected.map(row => [row[1], row[2]]));
  assert.deepEqual(FISHING_SPOTS.map(s => s.river), expected.map(row => row[3]));
  assert.equal(new Set(FISHING_SPOTS.map(s => s.id)).size, FISHING_SPOTS.length);
  for (const [i, spot] of FISHING_SPOTS.entries()) {
    assert.equal(spot.waterDz, undefined, `${spot.id}: legacy waterDz is replaced by explicit cast coordinates`);
    assert.equal(spot.cx, expected[i][4], `${spot.id}: cast x`);
    assert.equal(spot.cz, expected[i][5], `${spot.id}: cast z`);
    assert.ok(spot.vi && spot.en, `${spot.id}: bilingual name`);
  }
});

test('KITE_FIELDS: three unique launch fields', () => {
  assert.equal(Object.isFrozen(KITE_FIELDS), true);
  assert.deepEqual(KITE_FIELDS.map(f => f.id), ['square', 'river', 'lechan']);
  assert.deepEqual(KITE_FIELDS.map(f => [f.x, f.z]), [[60, 80], [300, -1320], [-205, 190]]);
  assert.equal(new Set(KITE_FIELDS.map(f => f.id)).size, KITE_FIELDS.length);
  for (const field of KITE_FIELDS) assert.ok(field.vi && field.en, `${field.id}: bilingual name`);
});

test('CHECKINS: ten unique photo spots, exactly one night-only', () => {
  assert.equal(Object.isFrozen(CHECKINS), true);
  assert.equal(CHECKINS.length, 10);
  assert.deepEqual(CHECKINS.map(c => c.id), [
    'opera', 'phuong', 'hvt', 'tam_bac_night', 'river_port', 'lechan', 'market', 'postoffice', 'museum', 'binh_bridge',
  ]);
  assert.equal(new Set(CHECKINS.map(c => c.id)).size, CHECKINS.length);
  assert.deepEqual(CHECKINS.filter(c => c.night).map(c => c.id), ['tam_bac_night']);
  for (const spot of CHECKINS) {
    assert.ok(Number.isFinite(spot.x) && Number.isFinite(spot.z), `${spot.id}: coordinates`);
    assert.ok(spot.frame && spot.frameEn, `${spot.id}: framing tips in both languages`);
    assert.ok(spot.vi && spot.en, `${spot.id}: bilingual name`);
  }
});

// ---------------------------------------------------------------------------------------------------------------------
// near
// ---------------------------------------------------------------------------------------------------------------------
test('near: Euclidean distance with an inclusive radius', () => {
  const a = { x: 0, z: 0 }, b = { x: 3, z: 4 };
  assert.equal(near(a, b, 5), true, 'distance 5 is inside radius 5');
  assert.equal(near(a, b, 5.0001), true);
  assert.equal(near(a, b, 4.999), false);
  assert.equal(near({ x: 1, z: 1 }, { x: 1, z: 1 }, 0), true, 'same point, zero radius');
  assert.equal(near(a, { x: 0, z: 0.001 }, 0), false);
  assert.equal(near(a, b, -1), false, 'a negative radius never matches');
});

test('near: null, missing and non-finite operands are rejected', () => {
  assert.equal(near(null, { x: 0, z: 0 }, 5), false);
  assert.equal(near({ x: 0, z: 0 }, null, 5), false);
  assert.equal(near(undefined, undefined, 5), false);
  assert.equal(near({}, {}, 5), false);
  assert.equal(near({ x: NaN, z: 0 }, { x: 0, z: 0 }, 5), false);
  assert.equal(near({ x: Infinity, z: 0 }, { x: 0, z: 0 }, 5), false);
  assert.equal(near({ x: 0, z: 0 }, { x: 0, z: 0 }, NaN), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// kiteWeatherOk
// ---------------------------------------------------------------------------------------------------------------------
test('kiteWeatherOk: precipitation <= 0.15, independent of hour and wind', () => {
  assert.equal(kiteWeatherOk(14, 0.25, 0.15), true);
  assert.equal(kiteWeatherOk(16, 0.4, 0), true);
  assert.equal(kiteWeatherOk(18, 0.25, 0.15), true);
  assert.equal(kiteWeatherOk(13.999, 0.4, 0), true);
  assert.equal(kiteWeatherOk(18.001, 0.4, 0), true);
  assert.equal(kiteWeatherOk(16, 0.249999, 0), true);
  assert.equal(kiteWeatherOk(16, 0.4, 0.150001), false);
  assert.equal(kiteWeatherOk(16, -1, 0), true);
  assert.equal(kiteWeatherOk(16, 0.4, -1), true, 'negative precipitation is dry weather');
  assert.equal(kiteWeatherOk(NaN, 0.4, 0), true);
  assert.equal(kiteWeatherOk(16, NaN, 0), true);
  assert.equal(kiteWeatherOk(16, 0.4, NaN), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// life2Now
// ---------------------------------------------------------------------------------------------------------------------
test('life2Now: offline uses the local clock and never the network', () => {
  let localCalls = 0;
  const local = () => { localCalls++; return 12345; };
  let networkCalls = 0;
  const net = { weatherClock: () => { networkCalls++; return { now: 999 }; } };
  assert.equal(life2Now(net, false, local), 12345);
  assert.equal(life2Now(null, false, local), 12345);
  assert.equal(life2Now(undefined, 0, local), 12345, 'falsy online means offline');
  assert.equal(localCalls, 3);
  assert.equal(networkCalls, 0);
});

test('life2Now: online uses only the synchronised network clock', () => {
  let localCalls = 0;
  const local = () => { localCalls++; return 1; };
  assert.equal(life2Now({ weatherClock: () => ({ now: 777 }) }, true, local), 777);
  assert.equal(life2Now({ weatherClock: () => ({ now: 0 }) }, true, local), 0, 'zero is a valid clock, not missing');
  assert.equal(localCalls, 0, 'local clock must not leak into an online game');
});

test('life2Now: a missing sync is NaN, never the local clock', () => {
  const local = () => 1;
  assert.ok(Number.isNaN(life2Now(null, true, local)));
  assert.ok(Number.isNaN(life2Now({}, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => undefined }, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => ({}) }, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => ({ now: null }) }, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => ({ now: undefined }) }, true, local)));
  assert.ok(Number.isNaN(life2Now({ weatherClock: () => ({ now: NaN }) }, true, local)));
});

// ---------------------------------------------------------------------------------------------------------------------
// castPhase
// ---------------------------------------------------------------------------------------------------------------------
const cast = Object.freeze({ biteAt: new Date(1000).toISOString(), expiresAt: new Date(2800).toISOString() });

test('castPhase: unsynced when the cast is missing or now is not a finite number', () => {
  assert.equal(castPhase(null, 1000), 'unsynced');
  assert.equal(castPhase(undefined, 1000), 'unsynced');
  assert.equal(castPhase(cast, NaN), 'unsynced');
  assert.equal(castPhase(cast, Infinity), 'unsynced');
  assert.equal(castPhase(cast, -Infinity), 'unsynced');
  assert.equal(castPhase(cast, '1000'), 'unsynced');
  assert.equal(castPhase(cast, null), 'unsynced');
  assert.equal(castPhase(cast, 1000), 'bite', 'a valid pair is never unsynced');
});

test('castPhase: waiting, bite and expired at the exact boundaries', () => {
  assert.equal(castPhase(cast, 999), 'waiting');
  assert.equal(castPhase(cast, 1000), 'bite', 'biteAt is inclusive');
  assert.equal(castPhase(cast, 2800), 'bite', 'expiresAt is inclusive');
  assert.equal(castPhase(cast, 2801), 'expired');
  assert.equal(castPhase(cast, 0), 'waiting');
  assert.equal(castPhase(cast, 1e9), 'expired');
});

test('castPhase: a network-synced clock drives the phase end to end', () => {
  const net = { weatherClock: () => ({ now: 101_000 }) };
  const live = Object.freeze({
    biteAt: new Date(100_000).toISOString(),
    expiresAt: new Date(102_800).toISOString(),
  });
  assert.equal(castPhase(live, life2Now(net, true)), 'bite');
  assert.equal(castPhase(live, 99_999), 'waiting');
  assert.equal(castPhase(live, 102_801), 'expired');
});

test('castPhase: malformed cast timestamps fall through to expired (current contract)', () => {
  // The only "unknown" bucket is a missing cast / non-finite now. A truthy cast object with unparsable dates
  // is reported as expired; the server always stores valid ISO strings, so this is documented, not exercised
  // by the game. See DS_TESTS_REPORT.md if this ever needs an "unsynced" answer instead.
  assert.equal(castPhase({}, 1000), 'expired');
  assert.equal(castPhase({ biteAt: 'not-a-date', expiresAt: 'not-a-date' }, 1000), 'expired');
});
