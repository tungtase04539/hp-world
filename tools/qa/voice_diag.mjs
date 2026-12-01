// Voice regression gate only; no whole-game performance measurements.
import {spawn} from 'node:child_process';
import {openGame} from './launch.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const server=spawn('python',['-m','http.server','9876','--bind','127.0.0.1'],{cwd:root,stdio:'ignore',windowsHide:true});
try {
 await new Promise(r=>setTimeout(r,1000));
 for(const quality of ['full','lite']) {
  const g=await openGame({port:9876,quality});
  try {await g.pg.waitForTimeout(4000);const problems=await g.pg.evaluate(()=>__hp.diag());console.log(JSON.stringify({quality,tier:g.tier,gpu:g.gpu,problems,errors:g.errors}));if(problems.length||g.errors.length)process.exitCode=1;}
  finally {await g.close();}
 }
}finally {server.kill();}
