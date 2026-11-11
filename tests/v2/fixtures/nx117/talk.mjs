import {createNpcTalkView} from '../../../../js/npc80/talk_ui.js';
import {emit} from '../../../../js/gamehooks.js';
import {fromInterim} from '../../../../js/shared/v2/npc80/convert.js';
import {makeContext,instant} from './context.mjs';

const read=async path=>{const r=await fetch(new URL('../../../../'+path,import.meta.url));if(!r.ok)throw Error('fixture_content:'+path);return r.json();};
const [index,events,world]=await Promise.all([read('content/v2/npc_index.json'),read('content/v2/events.json'),read('content/v2/world_v2.json')]);
const indexRow=index.rows.find(r=>r.id==='npc.n21_chi_yen')??index.rows[20];
const profile=await read(indexRow.interimFile),record=fromInterim(profile,indexRow),authored=profile.lines.find(l=>l.ctx.kind==='greet')??profile.lines[0];
const original={events,world_v2:world};
const fixture={closes:0,nexts:0,context:null,args:null,errors:[]};
const talk=createNpcTalkView({onClose:()=>fixture.closes++});
const open=document.getElementById('open');
fixture.frame=()=>emit('frame',.016,1,fixture.context.game);
fixture.reset=async(lang='vi',long=false)=>{
  talk.close();document.documentElement.lang=lang;open.focus();
  const tables=structuredClone(original);
  fixture.context=makeContext(tables);fixture.context.state.nowMs=instant(2,18);
  const line={...authored};
  if(long){
    // Layout stress copies existing authored words only, inside this fixture.
    for(const key of ['vi','en']){
      const title=tables.events.rows.find(r=>r.id==='xe_chet_may').title;
      title[key]=(title[key]+' · ').repeat(12)+title[key].replaceAll(' ','').repeat(12);
      line[key]=(line[key]+' ').repeat(5);
    }
  }
  fixture.args={record,line,level:'quen',state:{offHours:true},usesName:true,playerName:'Người chơi',lastJob:'giao_hang',giftAvailable:false,
    onNext:()=>{fixture.nexts++;talk.show(fixture.args);}};
  talk.show(fixture.args);fixture.frame();
  await Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(link=>link.sheet?Promise.resolve():new Promise((resolve,reject)=>{
    link.addEventListener('load',resolve,{once:true});link.addEventListener('error',()=>reject(Error('fixture_css:'+link.href)),{once:true});
  })));
  await document.fonts.ready;
};
fixture.step=nowMs=>{fixture.context.state.nowMs=nowMs;fixture.frame();};
fixture.switchAccount=()=>{fixture.context.state.account='nx117.b';fixture.frame();fixture.context.renewClient();fixture.frame();};
fixture.stop=()=>talk.dispose();fixture.talk=talk;fixture.instant=instant;
open.onclick=()=>{talk.show(fixture.args);fixture.frame();};
await fixture.reset();window.__nx117=fixture;
// Stock-shooter readiness shim only. The view itself never reads __hp; this
// page has no world, renderer, asset loader or GPU/performance evidence.
window.__hp={teleport(){},tier:1,gpu:'CPU DOM fixture; no world renderer'};
