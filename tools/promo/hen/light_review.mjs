// Verify the decoded practical lights and the blocking of the seven new takes.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {ffmpeg} from './session.mjs';
import {frameAt,ramp} from './edition_b.mjs';
import {beats,read,scratch} from './light_inputs.mjs';
import {watchers} from './light_cut.mjs';

const evidence={};
function requireMatch(condition,where){
  if(!condition)throw Error('Không đạt kiểm hình ở '+where);
}
function oneTurn(frames,id){
  const values=frames.map(r=>r.people[id].turn);
  requireMatch(values[0]===0&&values.at(-1)===1&&values.every((v,i)=>i===0||v>=values[i-1]),id);
}
function bulbSamples(file,frames,x,y){
  const vf='crop=13:7:'+Math.round(1080*x-6)+':'+Math.round(1920*y-3)+',scale=1:1:flags=area,format=rgb24';
  const rgb=execFileSync(ffmpeg,['-nostdin','-v','error','-threads','2','-i',file,'-vf',vf,'-f','rawvideo','-']);
  requireMatch(rgb.length===frames.length*3,file);
  return rgb;
}
function sample(rgb,frame,start){
  const i=(frame-start)*3;return [...rgb.subarray(i,i+3)];
}
for(const s of beats.filter(b=>b.segments.some(p=>p.kind==='render'))){
  const file=path.join(scratch,'takes','b'+s.key),{frames}=read(file+'.json');
  const people=frames.flatMap(r=>Object.values(r.people));
  const result=evidence[s.key]={
    frames:frames.length,footErrorMm:1000*Math.max(...people.map(p=>p.footError)),
    lowestSole:Math.max(-1,...people.map(p=>p.bottom).filter(v=>v>=0&&v<=1))
  };
  requireMatch(frames.every((r,i)=>r.frame===s.renderStart+i&&!r.forbiddenDraws),s.key);
  requireMatch(result.footErrorMm<=1&&result.lowestSole<=.70,s.key);
  if(s.key==='3'||s.key==='15'){
    for(const id of ['so_mi','ban_ca'])oneTurn(frames,id);
  }else{
    requireMatch(frames.every(r=>r.table==='life_chess-lake'&&r.pieces===32&&r.levels[0]>1),s.key);
  }
  if(s.key==='3'){
    const on=frameAt(s.lamp['3']),rgb=bulbSamples(file+'.mp4',frames,.74,.145);
    const before=sample(rgb,on-1,s.start),after=sample(rgb,on,s.start);
    requireMatch(Math.min(...before)>175&&Math.max(...after)<75,'đèn Bin '+on);
    requireMatch(frames.every(r=>r.levels[0]===Number(r.frame<on)&&r.people.be_trai.pitch<-.5),'Bin');
    for(let i=0;i<4;i++){
      const shutters=frames.map(r=>Math.abs(r.shutters[i]));
      requireMatch(shutters[0]===0&&shutters.at(-1)>1.3&&shutters.every((v,j)=>!j||v>=shutters[j-1]),'cửa sổ '+i);
    }
    result.bulb={frame:on,before,after};
  }else if(s.key==='15'){
    const rgb=bulbSamples(file+'.mp4',frames,.725,.115);
    result.bulbs=[0,1.05,2.10].map((offset,i)=>{
      const start=s.lamp['15']+offset,first=frameAt(start),last=frameAt(start+.60);
      const before=sample(rgb,first-1,s.start),after=sample(rgb,last,s.start);
      requireMatch(Math.max(...before)<75&&Math.min(...after)>175,'đèn phố '+i);
      requireMatch(frames.every(r=>r.people.hen.pitch<-.49&&Math.abs(r.levels[i]-ramp(r.frame/30,start,start+.60))<1e-6),s.key);
      return {first,last,before,after};
    });
  }else if(s.key==='5'||s.key==='13b'){
    requireMatch(frames.every(r=>r.people.ong.seat===1&&r.people.ong.pitch<-.70&&r.people.cong_nhan.seat===1),s.key);
    if(s.key==='13b')requireMatch(frames.every(r=>r.people.ong.smile>.8&&watchers.every(id=>{
      const [x,y]=r.people[id].head;return x>0&&x<1&&y>0&&y<.70;
    })),'vòng người');
  }else if(s.key==='16'){
    const seat=frames.map(r=>r.people.hen.seat);
    requireMatch(seat[0]===0&&seat.at(-1)===1&&seat.every((v,i)=>!i||v>=seat[i-1]),'ngồi xuống');
  }else if(s.key==='16b'){
    requireMatch(frames.every(r=>r.people.hen.seat===1&&r.people.hen.pitch<-.09&&r.people.hen.smile>.8),'cận Hến');
  }else if(s.key==='17'){
    const cue=frameAt(s.speech.m17[0]),up=frames.find(r=>r.people.ong.raised>.02)?.frame;
    requireMatch(up>=cue&&up<=cue+5&&frames.at(-1).people.ong.raised===1&&frames.at(-1).people.ong.smile>.8,'ông giơ tay');
    result.handStarts=up;
  }
  const leads=s.key==='5'?['ong']:s.key==='16b'?['hen']:s.key==='17'?['ong','hen']:[];
  if(leads.length)result.minHeadPixels=Object.fromEntries(leads.map(id=>{
    const heads=frames.map(r=>r.people[id]);
    requireMatch(heads.every(p=>p.head[0]>.04&&p.head[0]<.96&&p.crown>=0&&p.head[1]<.62),s.key+' '+id);
    const min=Math.min(...heads.map(p=>(p.head[1]-p.crown)*1920));
    requireMatch(min>45,s.key+' '+id);return [id,Math.floor(min)];
  }));
}
const out=path.join(scratch,'edit','blocking-review.json');
fs.writeFileSync(out,JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
