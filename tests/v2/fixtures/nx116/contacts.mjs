import {mount} from '../../../../js/phone/npc_contacts.js';
import {snapshot,project,controlled,record,T,ID} from './snapshots.mjs';

const host=document.getElementById('host');
const fixture={host,at:T,closes:0,id:ID};
const longRecord=()=>({...structuredClone(record),
  name:{vi:'Chị Yến và những câu chuyện nhỏ bên hồ',en:'Yen and the little stories by the lake'},
  role:{vi:'Người bán trà, cùng người trong phố gìn giữ những câu chuyện bên hồ Tam Bạc',
    en:'A tea vendor sharing the stories of people around hồ Tam Bạc'},
  likes:[{tag:'private-tea-tag',vi:'Trà sen <b> nguyên lá & hương thơm nhẹ, pha cho những buổi ngồi bên hồ',
    en:'Lotus tea <b> with whole leaves & a light scent, brewed for afternoons by the lake'},
    {tag:'private-fruit-tag',vi:'Cam tươi có vị dịu, vỏ thơm, được xếp trong giỏ nhỏ bên cửa',
      en:'Mild fresh oranges with fragrant peel, kept in a little basket by the door'},
    {tag:'private-note-tag',vi:'Sổ tay <img src=x> '+('MộtDòngDàiCóDấu'.repeat(12)),
      en:'Small notebook <script> '+('OneLongUnbrokenWord'.repeat(12))},
    {tag:'private-fallback-vi',vi:'Tên chỉ tiếng Việt: những trang giấy để ghi chuyện trong phố'},
    {tag:'private-fallback-en',en:'English only: pages for stories from the neighbourhood'}]});
function data(){
  const records=[longRecord()];
  for(let i=0;i<10;i++)records.push({...structuredClone(record),id:'npc.fixture_'+i,
    name:{vi:'Người quen trong phố '+i,en:'Neighbour from the street '+i}});
  const s=snapshot({points:60,records});
  for(const r of records.slice(1))s.relationship.npcs[r.id]={points:140,talkDays:{},purchaseDays:{},giftDays:{}};
  return project(s);
}
fixture.f=controlled(data());
fixture.game={tier:1,net:{online:true,weatherClock:()=>({now:fixture.at})},
  v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})}};
fixture.reset=async(lang='vi')=>{
  fixture.stop?.();fixture.at=T;fixture.f.publish(data());document.documentElement.lang=lang;
  fixture.stop=mount(host,{game:fixture.game,lang,close:()=>fixture.closes++},{service:fixture.f.service});
  await fixture.stop.ready;
  await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(link=>link.sheet?Promise.resolve():new Promise((resolve,reject)=>{
    link.addEventListener('load',resolve,{once:true});link.addEventListener('error',()=>reject(Error('fixture_css_failed:'+link.href)),{once:true});
  })));
  await document.fonts.ready;
};
fixture.update=edit=>{const next=structuredClone(fixture.f.value);edit(next);fixture.f.publish(project(next));};
await fixture.reset();
window.__nx116=fixture;
// Stock launcher's readiness seam only: no world, renderer or asset loader.
window.__hp={teleport(){},tier:1,gpu:'CPU DOM fixture; no world renderer'};
