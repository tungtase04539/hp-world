import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {ffmpeg,ffprobe} from './session.mjs';
import {beats,frames} from './episode.mjs';

function hashes(file, audio=false) {
  const args=audio?['-map','0:a:0','-t','73.800','-c:a','pcm_s16le','-f','hash','-hash','sha256']:
    ['-map','0:v:0','-vsync','0','-c:v','rawvideo','-threads:v','2','-f','framehash','-hash','sha256'];
  const output=execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-threads','3','-i',file,...args,'-'],
    {encoding:'utf8',maxBuffer:2*1024*1024});
  if(audio)return output.trim();
  return output.split('\n').filter(line=>line && !line.startsWith('#')).map(line=>line.split(',').at(-1).trim());
}
function inspect(file) {
  return JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-show_format','-of','json',file],{encoding:'utf8'}));
}
function timedPackets(file) {
  const info=JSON.parse(execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_packets',
    '-show_entries','packet=pts,duration,flags','-of','json',file],{encoding:'utf8',maxBuffer:1024*1024}));
  return info.packets.sort((a,b)=>Number(a.pts)-Number(b.pts));
}
export function verifyMasters(clipPath,picture,preview,audio) {
  const expected=[];
  for (const s of beats){
    const file=clipPath(s.id+'.mp4');
    const clip=hashes(file);
    if(clip.length!==s.end-s.start)throw Error(s.id+' decoded frame count');
    // x264 embeds its effective rate control in the unregistered user-data SEI.
    if(!/rc=crf [^\0]*?crf=15\.0\b/.test(fs.readFileSync(file).subarray(0,320*1024).toString('latin1')))throw Error(s.id+' lacks x264 CRF 15 SEI');
    expected.push(...clip);
  }
  const cuts=new Set(frames.slice(0,-1));
  for (const [file,tracks] of [[picture,1],[preview,2]]){
    const info=inspect(file),v=info.streams.find(s=>s.codec_type==='video'),p=timedPackets(file);
    if(info.streams.length!==tracks||v?.codec_name!=='h264'||v.width!==1080||v.height!==1920||v.pix_fmt!=='yuv420p'||
      v.r_frame_rate!=='30/1'||v.time_base!=='1/15360'||+v.nb_frames!==2214||+v.duration!==73.8||+info.format.duration!==73.8)
      throw Error('Master delivery shape: '+JSON.stringify(info.format));
    if(p.length!==2214||p.some((f,i)=>+f.pts!==i*512||+f.duration!==512||(cuts.has(i)&&!f.flags.includes('K'))))
      throw Error('Frame PTS or keyframe at a cut differs: '+file);
    const decoded=hashes(file);
    if(decoded.length!==expected.length||decoded.some((v,i)=>v!==expected[i]))throw Error('Decoded picture differs from shot sequence: '+file);
  }
  const a=inspect(preview).streams.find(s=>s.codec_type==='audio');
  if(a.codec_name!=='alac'||+a.sample_rate!==48000||a.channels!==2||+a.start_time!==0||+a.duration!==73.8)
    throw Error('Lossless audio duration or format differs');
  const pcm=hashes(audio,true);
  if(hashes(preview,true)!==pcm)throw Error('Preview differs from the approved stereo PCM');
  return {frames,checkedPictures:expected.length,verifiedCuts:cuts.size,crf:15,
    decodedSequenceSHA256:createHash('sha256').update(expected.join('\n')).digest('hex'),
    mixSHA256:createHash('sha256').update(fs.readFileSync(audio)).digest('hex'),pcmThrough73800:pcm,
    picture:inspect(picture),preview:inspect(preview)};
}
