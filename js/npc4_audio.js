// Reuse B3's recorded greetings only. Occupational lines retain their own future clip IDs.
import * as audio from './audio.js';
import {catalog} from './audio_catalog.js';
import {on} from './gamehooks.js';
const pools={P1:[45,46],P2:[45,46],P3:[41,42],P4:[37,47],P5:[33,34],P6:[45,46],P7:[43],P8:[35]};
const last=new Map();
export function recordedGreeting(base,previous){const ids=pools[base]||[];const n=ids.find(n=>'hp_voice_'+String(n).padStart(3,'0')!==previous)??ids[0];return catalog.entries.find(e=>e.id==='hp_voice_'+String(n).padStart(3,'0'));}
export function npc4SpokenLine(line,base){
 if(!audio.fileStats().budget)return line;
 const entry=recordedGreeting(base,last.get(base));if(!entry)return line;last.set(base,entry.id);
 return {...line,clip:entry.id,originalClip:line.clip,recorded:true,vi:entry.subtitles.vi.map(c=>c.text).join(' '),en:entry.subtitles.en.map(c=>c.text).join(' ')};
}
const storyBase={"guide":"P2","coba":"P1","xichlo":"P3","captain":"P3","florist":"P7","man_ga":"P1","nghiem_buu":"P3","thao_hoa":"P6","loc_ho":"P3","truc_so":"P4","yen_tra":"P1","hien_lai":"P3","binh_giao":"P2","phuc_anh":"P3","sau_bien3":"P3","mai_nhac":"P6"};
on('npcVoice',detail=>{
 if(detail?.recorded)audio.say({id:detail.clip},detail.position,detail.npcId,detail.priority);
 else if(detail&&!detail.ambient&&detail.line===0&&audio.fileStats().budget){
  const entry=recordedGreeting(storyBase[detail.npcId]);if(entry)audio.say({id:entry.id},detail.position,detail.npcId,detail.priority);
 }
});
