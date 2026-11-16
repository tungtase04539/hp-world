export const NAMED_CLASSROOM_IDS=Object.freeze(['nq_lop_van_cao','nq_lop_nguyen_van_linh','nq_lop_hoang_ngoc_phach']);
export const NAMED_CORRIDOR_ID='nq_hanh_lang_a2';
export const ROOM_LOADERS=Object.freeze({
  nq_hanh_lang:()=>import('./hanh_lang.js'),
  nq_lop_hoc:()=>import('./lop_hoc.js'),
  nq_truyen_thong:()=>import('./truyen_thong.js'),
  nq_hoi_truong:()=>import('./hoi_truong.js'),
  nq_hanh_lang_a2:()=>import('./hanh_lang_a2.js'),
  ...Object.fromEntries(NAMED_CLASSROOM_IDS.map(id=>[id,()=>import('./named_classroom.js').then(m=>m.namedClassroom(id))]))
});
