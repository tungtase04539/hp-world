import {relLevel,unlocks} from '../shared/v2/npc80/rel.js';
import {freezeData} from '../shared/v2/econ.js';
// Authored side-file IDs only; G18 owns scene playback.
export const SIDE_IDS=Object.freeze(["s_n02_chi_thao","s_n04_chi_mai","s_n05_co_ba","s_n07_bac_toan","s_n10_bac_tu","s_n11_bac_nghiem","s_n15_ong_son","s_n16_hieu","s_n19_vy","s_n20_ba_quynh","s_n21_chi_yen","s_n23_co_thoa","s_n25_bao","s_n29_ong_mui","s_n30_thu","s_n31_bac_hai","s_n33_co_hoa","s_n36_chu_phong","s_n37_ong_khai","s_n38_ngoc","s_n45_anh_dat","s_n46_chi_hue","s_n47_kien","s_n49_ong_luan","s_n50_xuan","s_n52_bac_bay","s_n54_chi_trang","s_n56_chi_duyen","s_n59_ong_long","s_n60_sang","s_n61_co_kim","s_n62_ong_nam_dinh","s_n63_ha","s_n69_ba_sen","s_n70_cu_thinh","s_n71_chi_phuong","s_n73_ong_trung","s_n74_hau","s_n79_ong_bon","s_n80_khoa"]);
export const storiesFor=Object.freeze((record,level)=>unlocks(level)?.story?freezeData(SIDE_IDS.filter(id=>id==='s_'+record.interimId).map(id=>({id,file:'content/v2/side/'+id+'.json'}))):freezeData([]));
export const npcContacts=Object.freeze((records,state,profiles=[])=>{
 const out=[];
 for(const record of records){const points=state?.npcs?.[record.id]?.points??0,level=relLevel(points),flags=unlocks(level);if(!flags?.usesName)continue;
  const profile=profiles.find(p=>p.id===record.interimId);
  out.push({id:record.id,name:record.name,role:record.role,points,level,unlocks:flags,messages:flags.phone?(profile?.relLines?.than??[]).map(l=>({id:l.id,vi:l.vi,en:l.en})):[],stories:storiesFor(record,level)});
 }
 out.sort((a,b)=>b.points-a.points||(a.id<b.id?-1:1));return freezeData(out);
});
