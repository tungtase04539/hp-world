// Read exact archived bytes, keeping the real consumer URL and its dependencies.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const paths=['tests/v2/fixtures/nx08/child.mjs','tools/qa/i1d_server.mjs','tests/v2/nx08_phone_contract.test.mjs','tests/v2/i1d_online.test.mjs','tests/v2/i1d_swap.test.mjs'];
export async function load(url,context,next){
 const file=paths.find(file=>url.endsWith('/'+file));
 if(file&&process.env.NX76_BASE_SHA){
  const source=execFileSync('git',['show',process.env.NX76_BASE_SHA+':'+file],{encoding:'utf8',timeout:5000});
  if(process.env.NX76_BASE_LOG)fs.appendFileSync(process.env.NX76_BASE_LOG,JSON.stringify({pid:process.pid,file,sha:process.env.NX76_BASE_SHA,sha256:createHash('sha256').update(source).digest('hex')})+'\n');
  return {format:'module',source,shortCircuit:true};
 }
 return next(url,context);
}
