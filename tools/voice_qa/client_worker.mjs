// Isolated, deadline-bounded client entry. The client owns every state mutation.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {fileHash,readJson,checkDeadline} from './common.mjs';
const descriptor=await readJson(process.argv[2]);
if(descriptor.format!=='hp.v2.voice_qa_descriptor/1')throw Error('Validated run descriptor required');
const config=descriptor.config;
if(config.ai33.source!==path.join(config.repo,'tools','ai','ai33.mjs'))throw Error('Only repository client allowed');
if(await fileHash(config.ai33.source)!==config.ai33.sha256)throw Error('Client source drift');
checkDeadline(descriptor.deadline);
let input='';for await(const chunk of process.stdin)input+=chunk;
const request=JSON.parse(input),client=await import(pathToFileURL(config.ai33.source).href);
if(client.ROOT!==config.ai33.stateRoot)throw Error('Client ROOT mismatch');
let result;
if(request.operation==='create')result=await client.create(request.kind,request.payload,request.options);
else if(request.operation==='task')result=await client.task(request.taskId,request.options);
else throw Error('Only client create/task are permitted');
process.stdout.write(JSON.stringify(result)+'\n');
