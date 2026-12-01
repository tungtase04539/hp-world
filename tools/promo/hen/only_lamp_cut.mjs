// All edit decisions use display-frame indices. Ranges are half open.
import {frameAt} from './edition_b.mjs';
export const sourceHash='217eb8d86f7f3781b85689eac4145116cf0cc3975550cdd3ddd5196dbda3a448';
const neighbours=['ong','ban_ca','cong_nhan','so_mi','dan1','dan2','dan3'];
const oldGathering=['hen','me','ong','ban_ca','cong_nhan','so_mi','be_trai','be_gai','dan1','dan2','dan3'];
const cast={
  '1':['cong_nhan','dan1','dan2'],'2':['ban_ca','dan1'],'2b':['dan1'],'3':['dan2'],
  '4':['be_gai','dan1','dan2'],'5':['me'],'6':['hen','be_gai','be_trai'],'6b':['hen'],'7':[],
  '8':['be_gai','be_trai'],'8b':oldGathering,'9':neighbours,'10':['hen'],'10b':['hen'],'11':['hen'],
  '11b':['hen','be_gai','be_trai'],'11c':['hen','be_gai','be_trai','ong','so_mi'],
  '12':['ong','hen'],'13':[],'13b':['me'],'14':['hen'],'15':['me','hen'],'15b':['me','hen'],'16':['me','hen']
};
const streets={'2':20.5,'2b':20.5,'3':20.8,'4':20.5,'6':21,'6b':20.5,'7':21.5};
export function onlyLampCut(timeline){
  const edge=Math.round(timeline.picture_end*30),marks={};
  for(const {t,what} of timeline.lamps){
    const key=/^cảnh (\d+[bc]?):/.exec(what)?.[1];
    if(!key||marks[key]!=null)throw Error('Mốc đèn không xác định '+what);
    marks[key]=t;
  }
  const cut=timeline.beats.filter(b=>b.t<timeline.picture_end).map(({t,desc},i)=>{
    const key=desc.split(' ')[0],start=frameAt(t),end=Math.min(edge,frameAt(timeline.beats[i+1].t));
    if(!cast[key]||end<=start)throw Error('Nhịp không xác định '+key);
    return {key,id:'b'+key,start,end,time:t,desc,hour:streets[key]??22,cast:cast[key],marks,story:true};
  });
  if(cut.at(-1).end!==edge||timeline.beats.at(-1).t!==timeline.picture_end)throw Error('Thiếu mốc kết hình');
  return cut;
}
// Source camera clocks of the approved HENEP2F master. The previously baked
// opening title requires a clean render of the first 90 frames of the SAME take.
const oldCuts={
  '1':[0,189,0,21],'2':[189,374,6.27,20.5],'2b':[374,450,12.45,20.5],
  '3':[450,655,14.98,20.8],'5':[1002,1280,33.4,21],'6':[1280,1440,42.66,20.5],
  '7':[1440,1600,47.97,21.5],'9':[1773,1864,59.07,22]
};
const oldMarks={'1':[5.01],'3':[19.15],'5':[38.61],'7':[51.42],'16':[93.83]};
export function oldShot(key){
  const [start,end,time,hour]=oldCuts[key],ids=key==='5'?cast['6']:key==='6'?cast['6b']:key==='9'?oldGathering:cast[key];
  return {key,start,end,time,hour,cast:ids,marks:oldMarks,retake:key==='1'||key==='7'};
}
function range(frame,start,end,first,last){
  if(frame<start||frame>=end||last<=first)throw Error('Khoảng dựng sai '+[frame,start,end,first,last]);
  return first+Math.floor((frame-start)*(last-first)/(end-start));
}
export function originalFrame(s,frame){
  const k=s.key,part=(key,f)=>({key,frame:f});
  if(['1','2','2b','3'].includes(k))return part(k,frame);
  if(k==='6'||k==='7'){
    const key=k==='6'?'5':'7',old=oldShot(key);
    const cue=frameAt(s.marks[k]),oldCue=frameAt(oldMarks[key][0]);
    const source=frame<cue?range(frame,s.start,cue,old.start,oldCue):range(frame,cue,s.end,oldCue,old.end);
    return part(key,source);
  }
  if(k==='6b')return part('6',range(frame,s.start,s.end,1280,1440));
  if(k==='8b')return part('9',1773+frame-s.start);
  if(k==='9'&&frame<s.start+27)return part('9',1836+frame-s.start);
  return null;
}
// Flashbacks cut on the words of the new mix. Source numbers refer to frames
// of this edition, including the new market shot and mother's new approach.
export function memoryFrame(s,f){
  if(s.key==='13'){
    const lake=frameAt(111.93),hen=frameAt(114.24);
    if(f<lake)return {key:'4',frame:frameAt(27.93)+f-s.start};
    if(f<hen)return {key:'3',frame:frameAt(18.66)+f-lake};
    return {key:'6',frame:frameAt(46.1)+f-hen};
  }
  if(s.key==='13b')return {key:'5',frame:frameAt(35.38)+f-s.start};
  return null;
}
export function expectedCast(s,f,cut){
  const memory=memoryFrame(s,f);
  if(memory)return expectedCast(cut.find(b=>b.key===memory.key),memory.frame,cut);
  const old=originalFrame(s,f);
  if(old?.key==='2')return old.frame<286?['ban_ca']:['dan1'];
  if(old?.key==='5'&&old.frame<1218)return ['hen'];
  if(old)return oldShot(old.key).cast;
  if(s.key==='4'&&f/30-s.time>=2.65&&f/30-s.time<6.2)return ['be_gai'];
  return s.cast;
}
