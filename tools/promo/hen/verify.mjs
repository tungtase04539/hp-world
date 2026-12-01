import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {ffmpeg,ffprobe} from './session.mjs';
import {pictureSeconds,fadeStart,fps} from './edition_a.mjs';

function hashes(file, audio=false) {
  const args=audio?['-map','0:a:0','-t',String(pictureSeconds),'-c:a','pcm_s16le','-f','hash','-hash','sha256']:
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
function inspectFade(file) {
  // Decode an extra frame before the fade. Downsampling gives a stable luma mean
  // as the city's water moves, while the following pass checks every final pixel.
  const size=96*170, span=fps+1;
  const sample=execFileSync(ffmpeg,['-nostdin','-v','error','-threads','3','-ss',String(fadeStart-.04),
    '-i',file,'-map','0:v:0','-an','-vf','scale=96:170:flags=area','-pix_fmt','yuv420p','-f','rawvideo','-']);
  const stride=size*3/2;
  if(sample.length!==stride*span)throw Error('Unexpected fade sample count');
  const means=Array.from({length:span},(_,i)=>sample.subarray(i*stride,i*stride+size).reduce((sum,b)=>sum+b,0)/size);
  if(Math.abs(means[1]-means[0])>1.5 || means[1]<35 || means.at(-1)!==16 ||
      means.slice(2).some((m,i)=>m>means[i+1]+.25) || means[16]>=means[1]-10)throw Error('Final second failed the fade-to-black check');
  const final=execFileSync(ffmpeg,['-nostdin','-v','error','-threads','3','-ss',String(pictureSeconds-.035),
    '-i',file,'-map','0:v:0','-an','-frames:v','1','-c:v','rawvideo','-pix_fmt','yuv420p','-f','rawvideo','-'],
    {maxBuffer:4*1024*1024});
  const luma=1080*1920;
  if(final.length!==luma*3/2 || !final.subarray(0,luma).every(v=>v===16) || !final.subarray(luma).every(v=>v===128))
    throw Error('Final full-resolution frame is not black');
  return {firstFrame:fadeStart*fps,lastFrame:pictureSeconds*fps-1,meanLuma:means.slice(1),finalYUV:[16,128,128]};
}
function packetHashes(file) {
  const info=JSON.parse(execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_packets','-show_data_hash','sha256',
    '-show_entries','packet=pts,data_hash','-of','json',file],{maxBuffer:2*1024*1024}));
  return info.packets.sort((a,b)=>Number(a.pts)-Number(b.pts)).map(p=>p.data_hash);
}
export function verifyMasters(beats,clipPath,picture,preview,audio,splice) {
  const frames=[...beats.map(s=>s.start),beats.at(-1).end],total=pictureSeconds*fps;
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
  let copiedFrames=0;
  if(splice){
    const source=packetHashes(splice.original),master=packetHashes(picture);
    if(source.length!==total||master.length!==total)throw Error('Wrong length for splice comparison');
    for(const shot of beats.filter(s=>splice.reuse.has(s.key))){
      for(let i=shot.start;i<shot.end;i++){
        if(source[i]!==master[i])throw Error('Copied video packet differs at frame '+i);
        copiedFrames++;
      }
    }
  }
  for (const [file,tracks] of [[picture,1],[preview,2]]){
    const info=inspect(file),v=info.streams.find(s=>s.codec_type==='video'),p=timedPackets(file);
    if(info.streams.length!==tracks||v?.codec_name!=='h264'||v.width!==1080||v.height!==1920||v.pix_fmt!=='yuv420p'||
      v.r_frame_rate!=='30/1'||v.time_base!=='1/15360'||+v.nb_frames!==total||+v.duration!==pictureSeconds||+info.format.duration!==pictureSeconds)
      throw Error('Master delivery shape: '+JSON.stringify(info.format));
    if(p.length!==total||p.some((f,i)=>+f.pts!==i*512||+f.duration!==512||(cuts.has(i)&&!f.flags.includes('K'))))
      throw Error('Frame PTS or keyframe at a cut differs: '+file);
    const decoded=hashes(file);
    if(decoded.length!==expected.length||decoded.some((v,i)=>v!==expected[i]))throw Error('Decoded picture differs from shot sequence: '+file);
  }
  const a=inspect(preview).streams.find(s=>s.codec_type==='audio');
  if(a.codec_name!=='alac'||+a.sample_rate!==48000||a.channels!==2||+a.start_time!==0||+a.duration!==pictureSeconds)
    throw Error('Lossless audio duration or format differs');
  const pcm=hashes(audio,true);
  if(hashes(preview,true)!==pcm)throw Error('Preview differs from the approved stereo PCM');
  return {frames,checkedPictures:expected.length,verifiedCuts:cuts.size,copiedFrames,crf:15,fade:inspectFade(picture),
    decodedSequenceSHA256:createHash('sha256').update(expected.join('\n')).digest('hex'),
    mixSHA256:createHash('sha256').update(fs.readFileSync(audio)).digest('hex'),pcmThroughPictureEnd:pcm,
    picture:inspect(picture),preview:inspect(preview)};
}
