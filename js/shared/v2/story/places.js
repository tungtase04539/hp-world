import { freezeData } from '../econ.js';
import { PASSPORT_IDS } from '../../quest3_catalog.js';

// Exact named destinations, checked against the landmark names in js/landmarks.js.
// A street, river, neighbourhood or port work area is not a landmark alias.
export const NEAR_LANDMARKS = freezeData({
  'Bưu điện': 'postoffice',
  'Bảo tàng': 'museum',
  'Chùa Dư Hàng': 'chuahang',
  'Chợ Sắt': 'market',
  'Cảng Hoàng Diệu': null,
  'Ga Hải Phòng': 'station',
  'Hoàng Văn Thụ': null,
  'Nhà Kèn': null,
  'Nhà hát lớn': 'opera',
  'Nhà thờ chính tòa': 'cathedral',
  'Quán hoa': 'quanhoa',
  'bến Bính': null,
  'bến đò': null,
  'cầu Hoàng Văn Thụ': 'bridge',
  'cầu cảng': null,
  'cổng cảng': null,
  'hồ Tam Bạc': 'lake',
  'kho bãi': null,
  'khu dân cư quanh bệnh viện Việt Tiệp': null,
  'phố Hoàng Văn Thụ': null,
  'phố Lương Khánh Thiện': null,
  'phố Điện Biên': null,
  'sông Cấm': null,
  'sông Tam Bạc': null,
  'Đình Hàng Kênh': 'dinhhk',
});
export const landmarkId = Object.freeze(near => {
  const id = Object.hasOwn(NEAR_LANDMARKS, near) ? NEAR_LANDMARKS[near] : null;
  return PASSPORT_IDS.includes(id) ? id : null;
});
