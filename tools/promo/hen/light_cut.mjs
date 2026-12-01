// Display frames are zero-based. A cue belongs to the first frame on or after its time.
import {frameAt} from './edition_b.mjs';
export const parentPictureHash='a676649a829374fb800719544726c8f1eb4d18ff9e614759e07ae1d1f5e222b9';
export const keepKeys='1 2 2b 4 6 6b 7 8 8b 9 10 10b 11 11b 11c 12'.split(' ');
export const watchers=['be_gai','be_trai','so_mi','ban_ca','dan1','dan2'];
export function certifiedParentFrames(report){
  if(!report.includes(parentPictureHash))throw Error('Báo cáo không ghim đúng bản hình HENEP2B');
  const rows=new Map();
  for(const m of report.matchAll(/^\| (\w+) \| (\d+)–(\d+) \| (\d+) \| PASS \|/gm)){
    const first=Number(m[2]),last=Number(m[3]),count=Number(m[4]);
    if(last-first+1!==count||rows.has(m[1]))throw Error('Khoảng khung HENEP2B '+m[1]);
    rows.set(m[1],{first,last,count});
  }
  return rows;
}
const players={
  '3':['be_trai','so_mi','ban_ca'],'5':['ong','cong_nhan'],
  '13b':['ong','cong_nhan',...watchers],'15':['hen','so_mi','ban_ca'],
  '16':['hen','ong'],'16b':['hen','ong'],'17':['hen','ong','be_trai','be_gai','cong_nhan']
};
export function timelineShots(timeline){
  const edge=Math.round(timeline.picture_end*30);
  const beats=timeline.beats.slice(0,-1).map(({t,desc},i)=>{
    const key=desc.split(' ')[0],start=frameAt(t),end=Math.min(edge,frameAt(timeline.beats[i+1].t));
    if(end<=start)throw Error('Nhịp rỗng '+key);
    return {key,time:t,start,end};
  });
  if(beats[0].start!==0||beats.at(-1).end!==edge||timeline.beats.at(-1).t!==timeline.picture_end)throw Error('Mốc kết hình');
  return beats;
}
export function lightCut(v4,parentFrames,words){
  const beats=timelineShots(v4);
  const lamp=Object.fromEntries(v4.lamps.map(({t,what})=>[what.split(' ')[1].replace(':',''),t]));
  const speech=Object.fromEntries(v4.vo.map(([id,a,b])=>[id,[a,b]]));
  const word=(id,index)=>frameAt(speech[id][0]+words[id][index].start);
  const bin=word('m13',9),hen=word('m13',19),ring=word('m13b',8);
  for(const s of beats){
    s.cast=players[s.key]??[];s.lamp=lamp;s.speech=speech;s.renderStart=s.key==='13b'?ring:s.start;
    s.segments=[];
    const add=(kind,start,end,fromKey=s.key,first=start)=>s.segments.push({kind,start,end,fromKey,first});
    if(keepKeys.includes(s.key)){
      const src=parentFrames.get(s.key);
      if(!src||src.count!==s.end-s.start)throw Error('Độ dài cuộn B '+s.key);
      add('keep',s.start,s.end,s.key,src.first);
    }else if(s.key==='13'){
      add('replay',s.start,bin,'4',frameAt(beats.find(b=>b.key==='4').time+6.22));
      add('replay',bin,hen,'3',frameAt(lamp['3']-1.51));
      add('replay',hen,s.end,'6',frameAt(lamp['6']-1.75));
    }else if(s.key==='13b'){
      add('replay',s.start,ring,'5',frameAt(lamp['5']-1.7));
      add('render',ring,s.end);
    }else if(players[s.key])add('render',s.start,s.end);
    else throw Error('Thiếu quyết định dựng '+s.key);
    for(const p of s.segments){
      if(p.end<=p.start)throw Error('Đoạn dựng rỗng '+s.key);
      if(p.kind==='replay'){
        const source=beats.find(b=>b.key===p.fromKey);
        if(!source||p.first<source.start||p.first+p.end-p.start>source.end)throw Error('Hồi tưởng vượt cuộn gốc');
      }
    }
  }
  return beats;
}
