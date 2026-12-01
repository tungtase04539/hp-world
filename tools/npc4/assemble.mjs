import fs from 'node:fs';
import {merge} from './merge.mjs';
const root='C:/Users/Admin/hp-world-work/npc4';
const catalog=JSON.parse(fs.readFileSync('C:/Users/Admin/hp-world-work/meshy/docs/animation-library-live.json'));
for(const id of (process.argv.slice(2).length?process.argv.slice(2):['P1','P2','P3','P4','P5','P6','P7','P8'])){
 const f=root+'/characters/'+id+'.json';if(!fs.existsSync(f))continue;
 const s=JSON.parse(fs.readFileSync(f)),p=JSON.parse(fs.readFileSync(root+'/plan.json'))[id];
 const glb=r=>r.files.find(f=>f.endsWith('.glb')&&f.includes('animation_glb_url'));
 const names=Object.fromEntries(p.ids.map(n=>[catalog.find(c=>c.action_id===n).key,n===611?'Carry':n===626?'ElderWalk':n===30||n===1?'Walk':n===32?'Sit':n===28||n===290?'Wave':n===50?'Phone':n===38?'Rest':'Idle']));
 const parts=[{file:glb(s.cat.r),names}];if(s.extraWalk)parts.push({file:glb(s.extraWalk.r),role:'Walk'});if(s.extraCarry)parts.push({file:glb(s.extraCarry.r),role:'Carry'});if(s.work)parts.push({file:glb(s.work.r),role:p.role});
 merge(parts,root+'/'+id+'_merged.glb',p.ids.length+(s.work?1:0));
 console.log(id+' merged');
}
