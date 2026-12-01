import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {v2bus,bindV2Bus} from './bus.js';
import {createV2Push,createAppV2Send} from './push.js';
export const parseBool=Object.freeze(value=>typeof value==='string'&&/^(1|true|yes|on)$/i.test(value.trim()));
export const resolveV2Enabled=(app,opts={})=>(opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))===true;
export const V2_FEATURE_FILE = /^[a-z][a-z0-9_]{0,40}\.js$/;
export function v2FeatureDir(app) {
  return typeof app?.paths?.serverRoot==='string'
    ? path.join(app.paths.serverRoot,'src','game','v2','features') : null;
}
export async function loadV2Features(app,{features,dir}={}) {
  const invalid=name=>new Error('v2_feature_invalid:'+name);
  let entries;
  if(features!==undefined) {
    if(!Array.isArray(features))throw invalid(undefined);
    const names=new Set();
    for(const entry of features) {
      const name=entry?.[0];
      if(!Array.isArray(entry)||entry.length!==2||typeof name!=='string'||
          !/^[a-z][a-z0-9_]{0,40}$/.test(name)||names.has(name)||typeof entry[1]?.register!=='function')throw invalid(name);
      names.add(name);
    }
    entries=features;
  } else {
    if(dir==null)return Object.freeze([]);
    if(dir instanceof URL||typeof dir==='string'&&dir.startsWith('file:'))dir=fileURLToPath(dir);
    let files;
    try { files=fs.readdirSync(dir,{withFileTypes:true}); }
    catch(error) { if(error.code==='ENOENT')return Object.freeze([]); throw error; }
    entries=files.filter(entry=>entry.isFile()&&V2_FEATURE_FILE.test(entry.name))
      .map(entry=>entry.name).sort((a,b)=>a<b?-1:a>b?1:0)
      .map(file=>[file.slice(0,-3),pathToFileURL(path.resolve(dir,file)).href]);
  }
  const loaded=[];
  for(const [name,module] of entries) {
    const mod=typeof module==='string'?await import(module):module;
    if(typeof mod?.register!=='function')throw invalid(name);
    try { await mod.register(app,Object.freeze({name,enabled:true,bus:v2bus})); }
    catch(error) { throw new Error('v2_feature_failed:'+name,{cause:error}); }
    loaded.push(name);
  }
  return Object.freeze(loaded);
}
/** Feature packages register through server/src/game/v2/features/*.js (see README there and docs/v2/CONTRACTS.md 'G0c feature registration'). */
export async function register(app,opts={}) {
  if(!resolveV2Enabled(app,opts))return;
  const release=bindV2Bus({log:opts.log});
  let push;
  const stop=()=>{push?.stop();release();};
  try {
    push=createV2Push({bus:v2bus,send:opts.send??createAppV2Send(app)});
    app.provide('v2bus',v2bus);
    app.onStop(stop);
    await loadV2Features(app,{features:opts.features,dir:opts.featuresDir!==undefined?opts.featuresDir:v2FeatureDir(app)});
  } catch(error) { stop(); throw error; }
}
