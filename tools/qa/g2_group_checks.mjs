import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

// Reuse existing production Compose/browser launchers without editing another gate.
// Generated siblings preserve their relative imports and are removed in finally.
const out='C:/Users/Admin/hp-world-work/phaseD/c2/g2-group-evidence';
fs.mkdirSync(out,{recursive:true});
const mode=process.argv[2],created=[];
async function run(file){
 const child=spawn(process.execPath,[file],{stdio:'inherit',windowsHide:true,env:{...process.env,ONLINE_VERIFY_BROWSER:'1',HPW_FUNCTIONAL_ONLY:'1'}});
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
 if(code!==0)throw Error(`${file}: exit ${code}`);
}
function copy(name,edit=x=>x){
 const target=`tools/qa/.g2-${process.pid}-${name}.mjs`;
 let source=fs.readFileSync(`tools/qa/gate_multi_${name}.mjs`,'utf8');
 source=source.replaceAll('phaseD/c2/gate-multi-evidence',out).replaceAll('11360','11600').replaceAll('11361','11601').replaceAll('11364','11604').replaceAll('hp-gate-multi','hp-g2-group');
 fs.writeFileSync(target,edit(source));created.push(target);return target;
}
try{
 if(mode==='ui')await run(copy('ui'));
 else if(mode==='compose'){
  await run(copy('door'));
  const browser=copy('browser',source=>source.replace(' const interior=[];',` // Release assertion: a real production group must be creatable.
 const token=fixture.tokens[0].accessToken;
 const state=await games[0].pg.request.get(fixture.game+'/v1/talents',{headers:{authorization:'Bearer '+token}});
 assert.equal(state.status(),200);
 const snap=await state.json();
 const response=await games[0].pg.request.post(fixture.game+'/v1/talents/command',{headers:{authorization:'Bearer '+token},data:{apiVersion:1,reqId:crypto.randomUUID(),expectedRevision:snap.revision,kind:'group_create',missionId:'dinner',ranked:false}});
 const group={status:response.status(),body:await response.json()};
 fs.writeFileSync(${JSON.stringify(path.join(out,'group-create.json'))},JSON.stringify(group,null,2));
 assert.equal(group.status,200,'production group_create must succeed before reward replay');
 const interior=[];`));
  await run(copy('compose',source=>source.replaceAll('tools/qa/gate_multi_browser.mjs',browser)));
 }else throw Error('Expected ui or compose');
}finally{for(const file of created)fs.unlinkSync(file);}
