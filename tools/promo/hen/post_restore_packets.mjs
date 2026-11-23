// Cut only at the release's IDRs. An unchanged prefix also needs a decode-order
// boundary that contains every PTS in the prefix and no later reference picture.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {ffmpeg,ffprobe,sharedRoot} from './session.mjs';
import {edit} from './post_cut.mjs';

const movie=path.join(sharedRoot,'jobs-out/HENEP3G/hen_tap3_picture_1080x1920.mp4');
const dir=path.resolve('E/ep3/g-cut');
fs.mkdirSync(dir,{recursive:true});
const hash=createHash('sha256');
for await(const chunk of fs.createReadStream(movie))hash.update(chunk);
if(hash.digest('hex')!=='3d9bddda38427ae0da9abdb73c102c4796bf9a907ea6281bc37693db2dc2c106')throw Error('Sai bản G');
const {shots}=edit(JSON.parse(fs.readFileSync(path.join(sharedRoot,'promo/hen/ep3/timeline.json'))));
const run=(...a)=>execFileSync(ffmpeg,['-nostdin','-v','error','-xerror','-y',...a]);
const packets=file=>JSON.parse(execFileSync(ffprobe,['-v','error','-show_entries','packet=pts,flags','-of','json',file],{maxBuffer:2000000})).packets;
const original=packets(movie),keys=new Set(original.filter(p=>p.flags.includes('K')).map(p=>p.pts/512));
if(shots.some(s=>!keys.has(s.start)))throw Error('Ranh cú cắt G không phải IDR');
fs.writeFileSync(path.resolve('E/ep3/edit.json'),JSON.stringify(shots));
run('-i',movie,'-c:v','copy','-an','-f','segment','-segment_frames',shots.slice(1).map(s=>s.start).join(','),
  '-reset_timestamps','1','-segment_format_options','video_track_timescale=15360',path.join(dir,'%02d.mp4'));
const counts={};
for(const [i,s] of shots.entries()){
  const file=path.join(dir,s.name+'.mp4');
  fs.renameSync(path.join(dir,String(i).padStart(2,'0')+'.mp4'),file);
  const frames=packets(file).map(p=>p.pts/512);
  if(frames.length!==s.end-s.start)throw Error('Khớp cuộn G '+s.name);
  const entry={arrival:264,wait:3606}[s.name];
  if(!entry)continue;
  let count=0,maximum=-1;
  for(let k=0;k<entry-s.start;k++){maximum=Math.max(maximum,frames[k]);if(maximum===k)count=k+1;}
  counts[s.name]=count;
  if(count)run('-i',file,'-c:v','copy','-frames:v',String(count),'-an','-video_track_timescale','15360',path.join(dir,s.name+'-head.mp4'));
}
fs.writeFileSync(path.join(dir,'prefix.json'),JSON.stringify(counts));
