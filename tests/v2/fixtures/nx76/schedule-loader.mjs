import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
const child='tests/v2/fixtures/nx08/child.mjs',server='tools/qa/i1d_server.mjs';
export async function load(url,context,next){
 const file=[child,server,'tests/v2/nx08_phone_contract.test.mjs','tests/v2/i1d_online.test.mjs','tests/v2/i1d_swap.test.mjs'].find(file=>url.endsWith('/'+file));
 if(!file)return next(url,context);
 const original=process.env.NX76_BASE_SHA?execFileSync('git',['show',process.env.NX76_BASE_SHA+':'+file],{encoding:'utf8',timeout:5000}):String((await next(url,context)).source);
 let source=original;
 if(file===child){
  const anchor="const child=spawn(process.execPath,args,{cwd,env:childEnv,detached:true,stdio:['ignore','pipe','pipe']});";
  if(!source.includes(anchor))throw Error('NX76 child schedule anchor missing');
  source=source.replace(anchor,"await nx76Checkpoint('borrowed-session-ready',{name});\n "+anchor);
 }else if(file===server){
  const anchor='return {...f,buyer,seller,unlinked,rep,services,passive,shop,bodies,request,';
  if(!source.includes(anchor))throw Error('NX76 authority schedule anchor missing');
  source=source.replace(anchor,"await nx76Checkpoint('authority-ready',{buyer});\n "+anchor);
 }
 if(file===child||file===server)source="import {checkpoint as nx76Checkpoint} from "+JSON.stringify(new URL('./nx76_boundary.mjs',import.meta.url).href)+";\n"+source;
 if(process.env.NX76_SOURCE_LOG)fs.appendFileSync(process.env.NX76_SOURCE_LOG,JSON.stringify({pid:process.pid,file,base:process.env.NX76_BASE_SHA??null,originalSha256:createHash('sha256').update(original).digest('hex'),scheduledSha256:createHash('sha256').update(source).digest('hex')})+'\n');
 return {format:'module',source,shortCircuit:true};
}
