import { checkNickname } from './textfilter.js';
// An explicit impersonation denylist, maintained with moderation rules. No real names shown in UI.
const reserved = ['ho chi minh','vo nguyen giap','nguyen phu trong','to lam','pham minh chinh','son tung mtp','nguyen thanh tung','tran thanh','huynh tran thanh','nguyen thi my tam','my tam','taylor swift','donald trump','barack obama','elon musk','cristiano ronaldo','lionel messi'];
const fold = s => s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z]/g,'');
export function entryName(name) {
  const n = fold(name);
  if (reserved.some(r => n.includes(fold(r)))) return { ok: false, reason: 'impersonation' };
  return checkNickname(name);
}
