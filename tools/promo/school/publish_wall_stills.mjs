import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED',out='E/owner';
const args=process.argv.slice(2),after=args.includes('--after')?args[args.indexOf('--after')+1]:'E/owner/v1';
const ff=args=>execFileSync(shared+'/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-threads','2',...args],{timeout:120000});
const pair=(a,b,file)=>ff(['-i',a,'-i',b,'-filter_complex_threads','2','-filter_complex','[0:v][1:v]hstack=inputs=2[v]','-map','[v]','-frames:v','1','-threads','2','-q:v','2',file]);
pair('E/before/f03_trong.00060.png',after+'/f03_trong.00060.png',out+'/f03_wall_before_after.jpg');
const views=['S9_yard','S9_top','S9_veranda','S8_yard'];
ff([...views.flatMap(v=>['-i','E/after-views/wall_'+v+'.png']),'-filter_complex_threads','2','-filter_complex','[0:v][1:v]hstack[a];[2:v][3:v]hstack[b];[a][b]vstack[v]','-map','[v]','-frames:v','1','-threads','2','-q:v','2',out+'/wall_S9_views.jpg']);
for(const id of ['S2','S8','S9'])for(const face of ['yard','top','veranda','front-return','back','left','right','soffit','ceiling','plinth']){
  const name='wall_'+id+'_'+face;pair('E/before-views/'+name+'.png','E/after-views/'+name+'.png',out+'/'+name+'_before_after.jpg');
  if(!['yard','top','veranda'].includes(face))ff(['-i','E/before-views/'+name+'.png','-i','E/after-views/'+name+'.png','-filter_complex_threads','2','-filter_complex','[0:v]crop=648:810:81:135[a];[1:v]crop=648:810:81:135[b];[a][b]hstack[v]','-map','[v]','-frames:v','1','-threads','2','-q:v','2',out+'/'+name+'_crop_before_after.jpg']);
}
const side=JSON.parse(fs.readFileSync(after+'/f03_trong.json'));
fs.writeFileSync(out+'/wall_stills.json',JSON.stringify({before:'E/dist (9d135adb5)',after:side.build,tier:side.tier,gpu:side.gpu,canvas:side.canvas,quality:side.quality,views,comparison:'left=base, right=wall enclosure',rays:JSON.parse(fs.readFileSync('E/rays-after.json'))},null,2)+'\n');
for(const name of fs.readdirSync(out).filter(n=>n==='f03_wall_before_after.jpg'||n==='wall_S9_views.jpg'||n==='wall_stills.json'||/^wall_S[289]_.*_before_after\.jpg$/.test(n))){
  const dest=path.join(shared,'stills_E',name),tmp=dest+'.WALLFILM.tmp';fs.copyFileSync(path.join(out,name),tmp);fs.renameSync(tmp,dest);
}
const stamp=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}),note=stamp+' +07 | WALLFILM STILLS READY: f03 frame60 before|after; 4-view sheet; S2/S8/S9 nine-view comparisons.\n';
fs.appendFileSync('E/PROGRESS.txt',note);fs.appendFileSync(shared+'/WALL_NOTE.txt',note);
