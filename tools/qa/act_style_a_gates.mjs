import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {serveActivities} from './act_overlay_host.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-a';
fs.mkdirSync(out+'/legacy',{recursive:true});
const host=await serveActivities({port:16950});
const report=fs.existsSync(out+'/gates.json')?JSON.parse(fs.readFileSync(out+'/gates.json','utf8')):{};
async function run(name,args,env={}){
 console.log('Gate',name);let log='';const child=spawn(process.execPath,args,{env:{...process.env,...env},stdio:['ignore','pipe','pipe']});
 for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{log+=chunk;process.stdout.write(chunk);});
 const code=await new Promise(r=>child.on('exit',r));fs.writeFileSync(out+'/'+name+'.txt',log);report[name]={code};fs.writeFileSync(out+'/gates.json',JSON.stringify(report,null,2));if(code!==0)throw Error(name+' failed: '+code);
}
try{
 if(!process.argv.includes('--ui-only')){
  await run('node-tests',['--test','tests/act_style_a.test.mjs','tests/life_rules.test.mjs','tests/life_review.test.mjs','tests/activity_overlay.test.mjs','tests/chess_overlay.test.mjs']);
  await run('server-tests',['--test','--test-concurrency=1','server/test/life.test.js','server/test/life_http.test.js'],{LIFE_GAME_PORT:'16946'});
 }
 await run('diag-lite',['tools/diag.mjs','--port','16950','--quality','lite'],{HPW_QA_EXTRA:'&assetsrc=pages'});
 await run('legacy-tests',['tools/qa/life_capture.mjs','lite'],{LIFE_CAPTURE_PORT:'16950',LIFE_CAPTURE_OUT:out+'/legacy',HPW_FUNCTIONAL_ONLY:'1',HPW_QA_EXTRA:'&assetsrc=pages'});
}finally{await new Promise(r=>host.close(r));}
