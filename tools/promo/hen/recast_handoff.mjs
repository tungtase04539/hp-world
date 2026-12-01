import fs from 'node:fs';
import path from 'node:path';
import {glbClips} from './handoff.mjs';

// Read only the approved combined GLB and its clip manifest for each selected body.
export function readPlayers(root, specs) {
  const descriptors={},files=new Map();
  for(const {name,clip} of specs){
    if(descriptors[name])continue;
    const file=name+'_anim_all.glb',disk=path.join(root,name,file);
    const list=JSON.parse(fs.readFileSync(path.join(root,name,'clips.json'))).clips;
    const entry=list[clip], animation=entry?.animation;
    if(!animation||entry.plays_ok===false||!glbClips(disk).some(a=>a.name===animation))
      throw Error('Missing approved '+name+' clip '+clip);
    files.set(file,disk);descriptors[name]={file,animation};
  }
  return {descriptors,files};
}

export async function servePlayers(page,files){
  const origin=new URL(page.url()).origin;
  const urls=new Map([...files].map(([name,file])=>[origin+'/__cast/'+name,file]));
  await page.route(url=>urls.has(url.href), route=>
    route.fulfill({contentType:'model/gltf-binary',path:urls.get(route.request().url())}));
}
