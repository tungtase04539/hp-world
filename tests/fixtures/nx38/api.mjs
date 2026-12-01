// Child entry point: cwd and output options belong to the caller, never the source module.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {pathToFileURL} from 'node:url';
const [generator,action,options='{}']=process.argv.slice(2);
if(action==='fail-survey'){
  const read=fs.promises.readFile;
  fs.promises.readFile=async function(file,...args){
    if(String(file).endsWith('/tools/data/kite_spots_exclude.json'))throw Object.assign(Error('NX38 injected survey read failure'),{code:'EIO'});
    return read.call(this,file,...args);
  };
  syncBuiltinESMExports();
}
const api=await import(pathToFileURL(generator));
if(action==='import')console.log('imported without generating');
else if(action==='parallel'){
  const cwd=process.cwd(),{outDirs}=JSON.parse(options);
  const results=await Promise.all(outDirs.map(outDir=>api.generate({outDir})));
  assert.equal(process.cwd(),cwd,'API generation preserves the caller cwd');
  console.log(JSON.stringify(results));
}
else if(action==='invalid'){
  for(const outDir of ['', '  ', false, true, 0, 1, {}, [], new URL('file:///invalid'), Symbol('invalid'), ()=>{}]){
    for(const write of [true,false])await assert.rejects(api.generate({write,outDir,candidatesPath:JSON.parse(options).candidatesPath}),/outDir/);
  }
  console.log('invalid explicit API roots rejected');
}else console.log(JSON.stringify(await api.generate(JSON.parse(options))));
