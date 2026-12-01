import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {sharedRoot,session} from './session.mjs';
export const destination=path.join(sharedRoot,'jobs-out/HENEP2');
export const inputs=path.join(sharedRoot,'promo/hen/ep2');
export const liveSha=()=>execFileSync('git',['rev-parse','hotfix/rel2-live'],{encoding:'utf8'}).trim();
export function openCity(w,h,files,run,{street=false}={}) {
  const build=path.resolve('E/live'),revision=JSON.parse(fs.readFileSync(path.join(build,'version.json'))).sha;
  if(!/^[0-9a-f]{40}$/.test(revision))throw Error('Gói thành phố thiếu SHA');
  return session(w,h,files,run,{build,revision,flags:{gfx2:street?'light,street':'light',qaProfile:'T3'},
    filmImports:{'/js/gfx/light/lightgrid.js':'/__hen/film_grid.mjs',...(street?{'/js/gfx/street/place.js':'/__hen/film_kerb.mjs'}:{})}});
}
