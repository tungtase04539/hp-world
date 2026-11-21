import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {ffmpeg,sharedRoot} from './session.mjs';
import {beats,fps} from './episode.mjs';

// Measure the three spoken syllables in the approved mix. A band pass excludes
// most of the horn and bass. The samples only drive the jaw on the picture.
export function shoutEnvelope() {
  const shot=beats[10],count=shot.end-shot.start,sampleRate=12000,block=sampleRate/fps;
  const pcm=execFileSync(ffmpeg,['-v','error','-ss',String(shot.start/fps),'-i',path.join(sharedRoot,'promo/hen/ep1/mix.wav'),
    '-t',String(count/fps),'-af','highpass=f=280,lowpass=f=2500','-ac','1','-ar',String(sampleRate),'-f','s16le','-']);
  if(pcm.length!==count*block*2)throw Error('Incomplete shout envelope');
  let previous=0;
  return Array.from({length:count},(_,frame)=>{
    let energy=0;
    for(let j=0;j<block;j++)energy+=(pcm.readInt16LE((frame*block+j)*2)/32768)**2;
    const db=10*Math.log10(energy/block+1e-12);
    const level=Math.max(0,Math.min(1,(db+43)/32));
    previous+=((level>previous?.82:.56)*(level-previous));
    return previous;
  });
}
