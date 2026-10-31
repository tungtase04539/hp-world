// Lossless output adapter for evidence larger than V8's single-string limit.
// Sampling and simulation remain in the unchanged seeded observer.
import fs from 'node:fs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {createGzip} from 'node:zlib';

function* tokens(value){
  if(value===null||typeof value!=='object'){
    yield JSON.stringify(value)??'null';return;
  }
  if(Array.isArray(value)){
    yield '[';
    for(let i=0;i<value.length;i++){if(i)yield ',';yield* tokens(value[i]);}
    yield ']';return;
  }
  if(Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null)
    throw Error('Evidence serializer expects plain JSON objects');
  yield '{';let first=true;
  for(const key of Object.keys(value)){
    const item=value[key];if(item===undefined||typeof item==='function'||typeof item==='symbol')continue;
    if(!first)yield ',';first=false;yield JSON.stringify(key);yield ':';yield* tokens(item);
  }
  yield '}';
}
function* chunks(value){
  let parts=[],size=0;
  for(const token of tokens(value)){
    parts.push(token);size+=token.length;
    if(size>=65536){yield parts.join('');parts=[];size=0;}
  }
  if(parts.length)yield parts.join('');
}
export async function writeGzipJson(path,value){
  const temporary=path+'.writing';
  await pipeline(Readable.from(chunks(value),{objectMode:false}),createGzip(),fs.createWriteStream(temporary));
  fs.renameSync(temporary,path);
}
