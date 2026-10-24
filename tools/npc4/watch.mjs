import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/npc4';
for(;;){
 const ready=['P1','P2','P3','P4','P5','P6'].some(id=>fs.existsSync(root+'/characters/'+id+'.json')&&!fs.existsSync(root+'/video/'+id+'_dong_tac.mp4'));
 if(ready){const r=spawnSync('C:/Program Files/Git/bin/bash.exe',['tools/npc4/make_videos.sh'],{stdio:'inherit'});if(r.status!==0)process.exit(r.status||1);}
 if(['P1','P2','P3','P4','P5','P6'].every(id=>fs.existsSync(root+'/video/'+id+'_dong_tac.mp4')))break;
 await new Promise(r=>setTimeout(r,10000));
}
