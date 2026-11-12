// Persisted story facts are private quest choices, never economic facts.
export const STORY2_VERSION = 32;
export const STORY2_FLAG_PAIRS = Object.freeze([
  ['tin_linh','nghi_linh'], ['food_banhda','food_banhmi'], ['an_cay','it_cay'],
  ['doan_nguoi_chup','doan_an_hai'], ['hua_mua_hoa','chi_hoi'],
  ['do_phuc','day_phuc'], ['ke_ngay','de_anh'], ['thuong_phuc','treu_phuc'], ['cau_it','cau_nhieu'],
]);
export function story2Flags(progress = []) {
  return Object.assign({}, ...progress.filter(p => /^story\./.test(p.questId)).map(p => p.choices?.flags ?? {}));
}
export function setStory2Flag(flags, value) {
  const result = { ...flags };
  const pair = STORY2_FLAG_PAIRS.find(p => p.includes(value));
  if (pair) for (const flag of pair) result[flag] = flag === value;
  else {
    const match = /^(v2_\d_\d_\d+_)\d+$/.exec(value);
    if (match) for (const key of Object.keys(result)) if (key.startsWith(match[1])) result[key] = false;
    result[value] = true;
  }
  return result;
}
export function story2Flag(flags, value) {
  if (Object.hasOwn(flags ?? {}, value)) return flags[value] === true;
  const pair = STORY2_FLAG_PAIRS.find(p => p.includes(value));
  return !!pair && pair[0] === value && !flags?.[pair[1]];
}
export const STORY2_POINTS = Object.freeze({
  tea: {x:20.1,z:68.57,reachable:true}, flowers:{x:-16,z:138,reachable:true},
  shuttle:{x:-9,z:102,reachable:true}, port:{x:829,z:-916,reachable:true},
  lechan:{x:-208,z:190,reachable:true}, phuong:{x:-12,z:105,reachable:true},
});
export function story2ScenePoint(questId) {
  const ch=Number(questId?.split('.')[1]),sc=Number(questId?.split('.')[2]);
  if(ch===4&&sc===1)return STORY2_POINTS.shuttle;
  if(ch===5&&sc===1)return STORY2_POINTS.port;
  return ch===1||ch===6&&sc===3?STORY2_POINTS.tea:ch===2?STORY2_POINTS.flowers:ch===3?STORY2_POINTS.shuttle:ch===4?STORY2_POINTS.port:ch===5?STORY2_POINTS.lechan:STORY2_POINTS.phuong;
}
export function story2Anchor(questId, npcId) {
  const p=story2ScenePoint(questId),ch=Number(questId?.split('.')[1]);
  const actors=ch===1?['linh_sang']:ch===2?['thao_hoa','phuc_anh',...(questId==='story.2.1'?[]:['linh_sang'])]:ch===3?['truc_so','linh_sang','phuc_anh']:ch===4?['sau_bien3','linh_sang','truc_so']:ch===5?['phuc_anh','linh_sang']:questId==='story.6.3'?['linh_sang','phuc_anh','truc_so']:['linh_sang','phuc_anh','thao_hoa'];
  const index=actors.indexOf(npcId);
  return index<0?null:{...p,x:p.x+(index===0?0:index%2?2:-2),z:p.z+(index<3?0:2)};
}
