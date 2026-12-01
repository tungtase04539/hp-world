import {npcContacts} from '../../../../js/npc80/contacts.js';
import {gameTime,vnDay} from '../../../../js/shared/v2/clock.js';

export const T=Date.UTC(2026,10,10,16,59,59,900);
export const ID='npc.n21_chi_yen';
export const record={id:ID,interimId:'n21_chi_yen',zone:'K3',
  name:{vi:'Chị Yến',en:'Yến'},role:{vi:'Người bán trà ven hồ',en:'Lakeside tea vendor'},
  likes:[{tag:'tra_sen',vi:'Trà sen',en:'Lotus tea'},{tag:'cam_tuoi',vi:'Cam tươi',en:'Fresh oranges'}]};
export function snapshot({points=59,at=T,records=[structuredClone(record)],profiles=[]}={}){
  const day=gameTime(at).day,date=vnDay(at);
  const relationship={npcs:{[ID]:{points,talkDays:{[day]:true},purchaseDays:{[day]:1},giftDays:{[date]:true},
    // Deliberate decoy: the UI must read only the global completion map.
    completions:{wrong:'favour:'+ID}}},completions:{first:'favour:'+ID,second:'favour:'+ID,
    otherNpc:'favour:npc.other',event:'event:'+ID,buy:'buy:'+ID}};
  return project({status:'ready',relationshipStatus:'ready',records,profiles,relationship,giftAvailable:false});
}
export function project(value){return {...value,contacts:npcContacts(value.records,value.relationship,value.profiles??[])};}
export {controlled} from '../nx45/snapshots.mjs';
