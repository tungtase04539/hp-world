import {portFixture} from './port.mjs';
import {foodFixture} from './food.mjs';
import {transportFixture} from './transport.mjs';
import {serviceFixture} from './service.mjs';

// Intentionally an array: a Map/object would conceal duplicate adapters.
export const adapters = Object.freeze([
  ['boc_xep', portFixture], ['lai_cau', portFixture], ['hoa_tieu', portFixture], ['tho_han', portFixture],
  ['phu_bep', foodFixture], ['tra_da', foodFixture], ['banh_da_cua', foodFixture],
  ['banh_mi_que', foodFixture], ['nem_cua_be', foodFixture], ['ca_phe', foodFixture],
  ['xe_om', transportFixture], ['giao_hang', transportFixture], ['taxi', transportFixture], ['xe_tai', transportFixture],
  ['nghe_si', serviceFixture], ['chup_anh', serviceFixture], ['huong_dan', serviceFixture],
  ['sua_xe', serviceFixture], ['ban_hang_cho', serviceFixture], ['ngu_dan_song', serviceFixture],
].map(([jobId, build]) => Object.freeze({jobId, build})));
