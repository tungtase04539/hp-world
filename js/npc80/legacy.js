// Entity aliases only. The real landmark/place named catba is never translated.
export const REMOVED_NPC80=Object.freeze({fisherman:'npc.n22_chu_loc',catba:'npc.n59_ong_long'});
export const KEPT_NPC80=Object.freeze({guide:'npc.n01_linh',coba:'npc.n05_co_ba',xichlo:'npc.n10_bac_tu',captain:'npc.n31_bac_hai',florist:'npc.n02_chi_thao'});
export const legacyNpcId=Object.freeze((id,records=[])=>{
 if(Object.hasOwn(REMOVED_NPC80,id))return REMOVED_NPC80[id];
 if(Object.hasOwn(KEPT_NPC80,id))return KEPT_NPC80[id];
 return records.find(r=>r.id===id||r.legacyRefs?.some(ref=>ref.kind==='npc'&&ref.id===id))?.id??null;
});
