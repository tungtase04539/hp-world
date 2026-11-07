// H2 supplies and pins this callable; no command/preset is inferred here.
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {fileHash,readJson,checkDeadline,outputPartition,contained} from './common.mjs';
if(process.argv[2]==='--probe'){
  const [modulePath,exportName,hash]=process.argv.slice(3);
  if(await fileHash(modulePath)!==hash)throw Error('Master adapter hash drift');
  const module=await import(pathToFileURL(modulePath).href);
  if(typeof module[exportName]!=='function')throw Error('Master export not callable');
  process.stdout.write('MASTER_CALLABLE\n');process.exit(0);
}
const run=await readJson(process.argv[2]);
if(run.format!=='hp.v2.voice_qa_descriptor/1')throw Error('Validated descriptor required');
checkDeadline(run.deadline);
const adapter=run.config.mastering.adapter;
if(await fileHash(adapter.module)!==adapter.sha256)throw Error('Master adapter hash drift');
let input='';for await(const chunk of process.stdin)input+=chunk;
const request=JSON.parse(input);
if(!outputPartition(request.outputPrefix+'raw.wav')||!/^retakes\//.test(request.outputPrefix))throw Error('Master partition');
await contained(run.root,request.outputPrefix+'raw.wav',{output:true});
const module=await import(pathToFileURL(adapter.module).href);
if(typeof module[adapter.exportName]!=='function')throw Error('Master export not callable');
const result=await module[adapter.exportName]({...request,root:run.root,deadline:run.productionDeadline});
process.stdout.write(JSON.stringify(result)+'\n');
