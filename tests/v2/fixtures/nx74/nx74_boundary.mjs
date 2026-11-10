import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {startServer,FEATURES} from '../../../../server/src/main.js';
import {testConfig} from '../../../../server/test/helpers/client.mjs';
import {nullLogger} from '../../../../server/src/log.js';
import {createBus} from '../../../../server/src/app.js';

// Until the consumer imports the owned fixture, evaluate its exact old helper.
// Only its startServer dependency is decorated, to fail AFTER real v2 registration.
export async function registrationBoundary(start=startServer){
 const source=fs.readFileSync(new URL('../../g12_registration.test.mjs',import.meta.url),'utf8');
 const match=source.match(/import \{[^}]*\bboot\b[^}]*\} from '(\.\/fixtures\/nx74\/[^']+)';/);
 if(match){const fixtures=await import(new URL('../../'+match[1],import.meta.url));return {...fixtures,sourceSha:sha(source)};}
 const extract=name=>{
  const at=source.indexOf((name==='boot'?'async ':'')+'function '+name+'(');
  assert.ok(at>=0,'real consumer helper '+name);
  return source.slice(at,source.indexOf('\n}',at)+2);
 };
 const host=Function('assert','nullLogger','createBus',extract('host')+';return host;')(assert,nullLogger,createBus);
 const boot=Function('startServer','testConfig','nullLogger','FEATURES',extract('boot')+';return boot;')(start,testConfig,nullLogger,FEATURES);
 return {host,boot,sourceSha:sha(source)};
}
const sha=value=>createHash('sha256').update(value).digest('hex');
export {startServer,FEATURES};

export async function consumedContent(entry){
 const url=new URL('../../'+entry,import.meta.url),source=fs.readFileSync(url,'utf8');
 const match=source.match(/import \{content\} from '([^']+)'/);
 assert.ok(match,'real content import in '+entry);
 return (await import(new URL(match[1],url))).content();
}
