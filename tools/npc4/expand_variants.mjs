import fs from 'node:fs';
const root='C:/Users/Admin/hp-world-work/npc4';
const d=JSON.parse(fs.readFileSync('content/npc4/expand.json'));
for(const [base,a] of Object.entries(d.assets))for(const v of a.variants)for(const [field,tier] of [['full','near'],['lite','lod']]){if(!fs.existsSync(v[field]))fs.linkSync(root+'/web/'+tier+'/'+base+'_look'+v.look+'_face'+v.face+'.glb',v[field]);}
console.log('Linked appearance GLBs outside the code branch');
