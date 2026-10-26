import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

const mode=process.argv[2]??'group';
if(!['group','talents'].includes(mode))throw Error('Unknown G3 mode');
const out='C:/Users/Admin/hp-world-work/phaseD/c2/g3-group-evidence'+(mode==='talents'?'/talents':'');
fs.mkdirSync(out,{recursive:true});
const created=[];
function copy(name,edit=x=>x){
 const file=`tools/qa/.g3-${process.pid}-${name}.mjs`;
 const source=fs.readFileSync(`tools/qa/gate_multi_${name}.mjs`,'utf8')
  .replaceAll('phaseD/c2/gate-multi-evidence',out)
  .replaceAll('11360','11800').replaceAll('11361','11801').replaceAll('11364','11804')
  .replaceAll('hp-gate-multi','hp-g3-group');
 fs.writeFileSync(file,edit(source));created.push(file);return file;
}
async function run(file){
 const child=spawn(process.execPath,[file],{stdio:'inherit',windowsHide:true,env:{...process.env,ONLINE_VERIFY_BROWSER:'1',HPW_FUNCTIONAL_ONLY:'1'}});
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',resolve);});
 if(code!==0)throw Error(`${file}: exit ${code}`);
}
try{
 if(mode==='talents'){
  for(const name of ['browser','compose']){
   const file=`tools/qa/.g3-talents-${process.pid}-${name}.mjs`;
   let source=fs.readFileSync(`tools/qa/g2_places_${name}.mjs`,'utf8')
    .replaceAll('C:/Users/Admin/hp-world-work/phaseD/c2/g2-places',out)
    .replaceAll('11640','11800').replaceAll('11641','11811').replaceAll('11642','11812')
    .replaceAll('hp-g2-places','hp-g3-talents');
   if(name==='browser'){
    const start=source.indexOf(' for(const p of pages)await dismiss(p);'),end=source.indexOf("}catch(e){result.status='FAIL'");
    if(start<0||end<start)throw Error('G2 browser structure changed');
    source=source.slice(0,start)+" await (await import('./ov3_talents.mjs')).verifyTalents({pages,fixture:f,db,out});assert.deepEqual(result.errors,[]);result.status='PASS';\n"+source.slice(end);
   }else{
    source=source.replaceAll('tools/qa/g2_places_browser.mjs',created[0])
     .replace(" cmd('up','-d','db');"," docker('build','-f','server/Dockerfile','-t','hp-g3-talents:local','.');\n cmd('up','-d','db');");
   }
   fs.writeFileSync(file,source);created.push(file);
  }
  await run(created[1]);
 }else{
 await run(copy('door'));
 const browser=copy('browser',source=>source.replace(' const interior=[];',`
 const token=fixture.tokens[0].accessToken;
 const state=await games[0].pg.request.get(fixture.game+'/v1/talents',{headers:{authorization:'Bearer '+token}});
 assert.equal(state.status(),200);
 const snap=await state.json();
 const response=await games[0].pg.request.post(fixture.game+'/v1/talents/command',{headers:{authorization:'Bearer '+token},data:{apiVersion:1,reqId:crypto.randomUUID(),expectedRevision:snap.revision,kind:'group_create',missionId:'dinner',ranked:false}});
 const group={status:response.status(),body:await response.json()};
 fs.writeFileSync(${JSON.stringify(path.join(out,'group-create.json'))},JSON.stringify(group,null,2));
 assert.equal(group.status,200,'production group_create must succeed before reward replay');
 const interior=[];`));
 await run(copy('compose',source=>source
  .replace("import {createFootprints", "import {groupLockProbe} from './g3_group_lock_probe.mjs';\nimport {createFootprints")
  .replaceAll('tools/qa/gate_multi_browser.mjs',browser)
  .replace("capacity:4","capacity:100").replace("CAPACITY:'4'","CAPACITY:'100'")
  .replace('backgroundOnly:true,poolMax:1','backgroundOnly:true,poolMax:4')
  .replace('result.checks.connected4=true;',`result.checks.connected4=true;
 result.checks.groupLockProbe=await groupLockProbe(db,tokens.map(t=>t.account.id));`)));
 }
}finally{for(const file of created)fs.unlinkSync(file);}
