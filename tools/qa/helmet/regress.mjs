// HELMET1: related files, one at a time in both Node modes, with base comparison.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
const root=process.cwd(),base='/Users/macstudio/hp-world-work/tmp/HELMET1/base';
const out=path.resolve('E/regress');fs.mkdirSync(out,{recursive:true});
const files=process.argv.includes('--remote')?fs.readFileSync('E/remote-related.txt','utf8').trim().split('\n'):[
 'tests/helmet1_rider_gear.test.mjs','tests/helmet1_npc.test.mjs','tests/helmets.test.mjs',
 'tests/net/helmets_rig.test.mjs','tests/net/helmets_n1.test.mjs','tests/net/helmet_relb_regression.test.mjs',
 'tests/net/helmet_state_relb.test.mjs','tests/net/helmet_remote_relb.test.mjs',
 'tests/npc4_npcqfix.test.mjs','tests/npc4_lod_regression.test.mjs','tests/npc4_rider_regression.test.mjs',
 'tests/net/fixride.test.mjs','tests/net/n1_remote.test.mjs','tests/net/n1_rig.test.mjs',
 'tests/net/remote_avatars.test.mjs','tests/net/remote_pose.test.mjs','tests/net/vehicles_feel.test.mjs',
 'tests/a17_vehicles.test.mjs','tests/e15_vehicle_lamps.test.mjs',
];
const gitdir=execFileSync('git',['rev-parse','--absolute-git-dir'],{encoding:'utf8'}).trim(),rows=[];
const save=()=>fs.writeFileSync(path.join(out,process.argv.includes('--remote')?'remote-results.json':'results.json'),JSON.stringify(rows,null,2));
for(const file of files.filter(f=>fs.existsSync(f)))for(const preload of [false,true]){
 const args=[...(preload?['--import','./tests/net/register.mjs']:[]),'--test',file],name=path.basename(file)+(preload?'-preload':'-plain');
 const run=cwd=>spawnSync(process.execPath,args,{cwd,env:{...process.env,GIT_DIR:gitdir},encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024});
 const current=run(root);fs.writeFileSync(path.join(out,name+'.log'),current.stdout+current.stderr);
 const row={file,preload,exit:current.status,signal:current.signal};
 if(current.status!==0){
   const target=path.join(base,file);fs.mkdirSync(path.dirname(target),{recursive:true});
   if(!fs.existsSync(target))fs.writeFileSync(target,execFileSync('git',['show','32ef7417e4f04e4e05337fb98557b674cb937056:'+file],{timeout:30000}));
   const before=run(base);fs.writeFileSync(path.join(out,name+'-base.log'),before.stdout+before.stderr);row.baseExit=before.status;
 }
 rows.push(row);save();console.log(JSON.stringify(row));
}
