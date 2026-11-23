// Statistics on native 8-bit Y' code values, before colour conversion or scaling.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {cut,scratch} from './post_yaw.mjs';
import {ffmpeg,sharedRoot} from './session.mjs';

const before=process.argv.includes('--before'),name=before?'HENEP3':process.argv.includes('--owner-cut')?'HENEP3G':'HENEP3F';
const file=path.join(sharedRoot,'jobs-out',name,'hen_tap3_picture_1080x1920.mp4');
const w=1080,h=576,total=w*h,frame=Buffer.allocUnsafe(total);
const rows=cut.beats.filter(b=>b.start<b.end).map(b=>({...b,count:0,sum:0,squares:0,lineSquares:0,minLine:Infinity,minFrame:null}));
const decoder=spawn(ffmpeg,['-nostdin','-v','error','-xerror','-threads','3','-i',file,'-an','-filter_threads','2',
  '-vf','crop=1080:576:0:1344,extractplanes=y','-c:v','rawvideo','-f','rawvideo','-'],{stdio:['ignore','pipe','inherit']});
const done=new Promise((ok,fail)=>{decoder.once('error',fail);decoder.once('close',ok);});
let used=0,idx=0,f=0;
for await(const chunk of decoder.stdout){
  for(let j=0;j<chunk.length;){
    const n=Math.min(total-used,chunk.length-j);chunk.copy(frame,used,j,j+n);j+=n;used+=n;
    if(used!==total)continue;
    if(f===rows[idx].end)idx++;
    const row=rows[idx];let sum=0,squares=0,across=0;
    for(let pixel=0,y=0;y<h;y++){
      let ysum=0,ysq=0;
      for(let x=0;x<w;x++){const v=frame[pixel++];ysum+=v;ysq+=v*v;}
      sum+=ysum;squares+=ysq;across+=ysq-ysum*ysum/w;
    }
    row.count++;row.sum+=sum;row.squares+=squares;row.lineSquares+=across;
    const sd=Math.sqrt(across/total);
    if(sd<row.minLine){row.minLine=sd;row.minFrame=f;}
    f++;used=0;
  }
}
if(await done!==0||used||f!==cut.end)throw Error('Thiếu khung khi đo Y');
const result=rows.map(b=>{
  if(b.count!==b.end-b.start)throw Error('Thiếu nhịp '+b.key);
  const pixels=total*b.count,mean=b.sum/pixels;
  return {beat:b.key,start:b.start,end:b.end,frames:b.count,mean,
    stddev:Math.sqrt(b.squares/pixels-mean*mean),horizontal:Math.sqrt(b.lineSquares/pixels),minHorizontal:b.minLine,worst:b.minFrame};
});
fs.writeFileSync(path.join(scratch,before?'luma-before.json':'luma-after.json'),JSON.stringify(result,null,2));
console.log(name,f,'frames;',result.length,'beats;',Math.min(...result.map(r=>r.minHorizontal)),'minimum horizontal SD');
