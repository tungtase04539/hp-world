import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const E=path.resolve(process.argv[2]),port=String(JSON.parse(fs.readFileSync(path.join(E,'qa/server.json'))).port),results=[];
for(const [name,args,ms]of [['diag',['tools/diag.mjs','--port',port,'--quality','full'],600000],['tour',['tools/tour.mjs','--port',port,'--quality','full','--out',path.join(E,'qa/tour'),'--wait','200'],900000]]){
 const fd=fs.openSync(path.join(E,'qa',name+'.log'),'w');let status=0;
 try{execFileSync(process.execPath,args,{cwd:process.cwd(),timeout:ms,stdio:['ignore',fd,fd],env:{...process.env,HPW_NO_DEPLOY:'1',HPW_DEBUG_DIR:path.join(E,'qa')}});}catch(error){status=error.status??-1;}
 finally{fs.closeSync(fd);}results.push({name,args,status});fs.writeFileSync(path.join(E,'qa/game-gates.json'),JSON.stringify(results,null,2));console.log('GAME_GATE '+name+' '+status);
}
