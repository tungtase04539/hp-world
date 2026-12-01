import fs from 'node:fs';
const root='C:/Users/Admin/hp-world-work/npc4';
const roles={P1:'noodle_vendor',P2:'delivery_worker',P3:'port_worker',P4:'elder_exercise',P5:'student',P6:'guitarist'};
const presets=[];
for(const [id,role] of Object.entries(roles))for(let look=0;look<3;look++)for(let face=0;face<2;face++)for(let gear=0;gear<2;gear++)presets.push({id:`${id}_L${look}_F${face}_G${gear}`,base:id,role,look,face,gear,near:`${root}/web/near/${id}_look${look}_face${face}.glb`,lod:`${root}/web/lod/${id}_look${look}_face${face}.glb`,gearFile:`${root}/gear/${id}_gear${gear}.glb`,gearDescription:gear?'alternate removable occupation accessories':'primary removable occupation accessories',review:'candidate; inspect before spawning',ambientEligible:false});
const data={version:1,scope:'asset pilot only; no runtime integration',presets,distinctBaseModels:6,distinctGeometryHeads:12,candidateCount:presets.length,approvedCount:0,notes:['72 candidates reuse 36 look/face files with two removable gear options. Not 72 independent models.','Do not assign story faces to ambient.','Per-spec blind recognition by five people and in-game district/schedule/performance tests remain pending.','Gear alternatives have original procedural GLB assemblies with socket metadata; inspect final attachments before gameplay.']};
fs.writeFileSync('content/npc4/presets.json',JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify({candidates:presets.length,heads:12,approved:0}));
