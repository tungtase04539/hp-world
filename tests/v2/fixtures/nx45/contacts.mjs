import {mount} from '../../../../js/phone/npc_contacts.js';
import {snapshot,controlled} from './snapshots.mjs';

const host=document.getElementById('host');
const fixture={host,closes:0,opens:0,args:[],lang:'vi'};
function data(){
  const s=snapshot();
  for(let i=0;i<8;i++){
    const id=`fixture.${i}`;
    s.records.push({id,zone:'K1'});
    s.contacts.push({...s.contacts[i%3],id,messages:[],stories:[]});
  }
  return s;
}
fixture.f=controlled(data());
fixture.game={tier:1,v2:{getV2Enabled:()=>true,whenV2Ready:async()=>({enabled:true})},openV2Book:function(){fixture.opens++;fixture.args.push(arguments.length);return Promise.resolve();}};
fixture.mount=async(lang='vi')=>{
  fixture.stop?.();fixture.lang=lang;document.documentElement.lang=lang;
  fixture.stop=mount(host,{game:fixture.game,lang,close:()=>fixture.closes++},{service:fixture.f.service});
  await fixture.stop.ready;
  // A retry/remount leases new links. Observe their load before measuring;
  // otherwise a cached stylesheet can still be pending on the next frame.
  await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(link=>link.sheet?Promise.resolve():new Promise((resolve,reject)=>{
    link.addEventListener('load',resolve,{once:true});link.addEventListener('error',()=>reject(Error('fixture_css_failed:'+link.href)),{once:true});
  })));
  await document.fonts.ready;
};
fixture.reset=async(lang='vi')=>{fixture.f.publish(data());await fixture.mount(lang);};
fixture.long=()=>{
  const next=data(),c=next.contacts[0];
  c.name={vi:'Cô Ánh và câu chuyện của những người trong phố',en:'Anh and the stories of people around town'};
  c.role={vi:'Người bán hàng ở khu phố, cùng gìn giữ những câu chuyện nhỏ',en:'A neighbourhood vendor who shares the stories of the street'};
  c.messages=[{id:'fixture.long',vi:('Lời nhắn có đủ dấu tiếng Việt: Hải Phòng, đường phố, những người quen.\n').repeat(18)+'Dòngliềndàikhôngcókhoảngtrắng'.repeat(12),en:('A long authored fixture message about familiar people around town.\n').repeat(18)+'OneLongUnbrokenFixtureWord'.repeat(12)}];
  fixture.f.publish(next);
};
await fixture.mount();
window.__nx45=fixture;
// Readiness shim for the stock screenshot launcher only. This fixture has no
// game world, renderer, asset loader or GPU evidence; CDP probes the real app.
window.__hp={teleport(){},tier:1,gpu:'CPU DOM fixture; no world renderer'};
