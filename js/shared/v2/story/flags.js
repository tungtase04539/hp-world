import { freezeData } from '../econ.js';

// Choice membership from story_index.flags[].setIn, checked against G13 by tests.
export const V2_FLAG_CHOICES = freezeData([
  [
    "f_ch0_sinh_vien_giao_te",
    "f_ch0_sinh_vien_nghe_si"
  ],
  [
    "f_ch0_dan_chai_song_nuoc",
    "f_ch0_dan_chai_giao_te"
  ],
  [
    "f_ch0_van_phong_buon_ban",
    "f_ch0_van_phong_giao_te"
  ],
  [
    "f_ch0_tho_cang_tay_lai",
    "f_ch0_tho_cang_giao_te"
  ],
  [
    "f_ch0_bep_que_bep",
    "f_ch0_bep_que_giao_te"
  ],
  [
    "f_ch0_tai_xe_tay_lai",
    "f_ch0_tai_xe_giao_te"
  ],
  [
    "f_ch1_xe_rieng",
    "f_ch1_chu_dong"
  ],
  [
    "f_ch3_ghi_lai",
    "f_ch3_hen_lai"
  ],
  [
    "f_ch4_tin_hieu",
    "f_ch4_diem_gap"
  ],
  [
    "f_ch6_giay_nhan",
    "f_ch6_nuoc_uong"
  ]
]);

const definitions = progress => Object.values({
  ...(progress.choices?.dialogueDefinitions ?? {}),
  ...(progress.choices?.dialogueDefinition ? { current: progress.choices.dialogueDefinition } : {}),
});
const groups = dialogues => dialogues.flatMap(d => (d?.nodes ?? []).map(node =>
  (node.options ?? []).filter(option => option.effect?.type === 'setLocalFlag').map(option => option.effect.value))).filter(ids => ids.length > 1);

export const setV2StoryFlag = Object.freeze((flags, value, dialogues = []) => {
  const result = { ...flags };
  if (typeof value !== 'string' || !/^[a-z0-9_.]{1,96}$/.test(value)) return freezeData(result);
  for (const ids of [...V2_FLAG_CHOICES, ...groups(dialogues)]) if (ids.includes(value)) for (const id of ids) result[id] = false;
  result[value] = true;
  return freezeData(result);
});
export const v2StoryFlags = Object.freeze((progress = []) => {
  let result = {};
  for (const row of (Array.isArray(progress) ? progress : []).filter(row => /^(v2story|v2side)\./.test(row?.questId))) {
    const dialogues = definitions(row), flags = row.choices?.flags ?? {};
    for (const [id, value] of Object.entries(flags)) {
      if (value === true) result = { ...setV2StoryFlag(result, id, dialogues) };
      else if (value === false) result[id] = false;
    }
    // Resolve a stored selection first. Conflicting flags without a selection
    // are unknown, so neither option's conditional branch becomes true.
    for (const ids of [...V2_FLAG_CHOICES, ...groups(dialogues)]) {
      const selected = (row.choices?.dialogue?.selected ?? []).map(choice =>
        dialogues.flatMap(d => d.nodes ?? []).find(node => node.id === choice.nodeId)?.options?.find(option => option.id === choice.optionId)?.effect?.value)
        .filter(value => ids.includes(value)).at(-1);
      if (selected) result = { ...setV2StoryFlag(result, selected, dialogues) };
      else if (ids.filter(id => flags[id] === true).length > 1) for (const id of ids) result[id] = false;
    }
  }
  return freezeData(result);
});
