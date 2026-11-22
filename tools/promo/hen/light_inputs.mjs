import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {ffmpeg,sharedRoot} from './session.mjs';
import {inputs} from './session_b.mjs';
import {certifiedParentFrames,lightCut} from './light_cut.mjs';
export const v4=path.join(inputs,'v4'),job=path.join(sharedRoot,'jobs-out/HENEP2C');
export const previous=path.join(sharedRoot,'jobs-out/HENEP2B');
export const scratch=path.resolve('E/light'),read=f=>JSON.parse(fs.readFileSync(f));
const lines=['m13','m13b'];
export const timeline=read(path.join(v4,'timeline.json'));
export const parentFrames=certifiedParentFrames(fs.readFileSync(path.resolve('docs/HENEP2B_REPORT.md'),'utf8'));
export const beats=lightCut(timeline,parentFrames,
  Object.fromEntries(lines.map(id=>{const w=read(path.join(v4,'vo',id+'.words.json'));return [id,w.words??w];})));

export function spokenEnvelope(s){
  const id='m'+s.key,block=400,rate=12000,count=s.end-s.start;
  const [start,end]=s.speech[id],offset=Math.round((start-s.start/30)*rate);
  const pcm=execFileSync(ffmpeg,['-v','error','-i',path.join(v4,'vo',id+'.mp3'),'-af','highpass=f=220,lowpass=f=3000',
    '-ac','1','-ar',String(rate),'-f','s16le','-']);
  let previous=0;
  return Array.from({length:count},(_,f)=>{
    let energy=0;
    for(let j=0;j<block;j++){
      const i=f*block+j-offset;
      if(i>=0&&i*2+1<pcm.length&&i<(end-start)*rate)energy+=(pcm.readInt16LE(i*2)/32768)**2;
    }
    const level=Math.max(0,Math.min(1,(10*Math.log10(energy/block+1e-12)+43)/32));
    previous+=(level>previous?.82:.56)*(level-previous);return previous;
  });
}
