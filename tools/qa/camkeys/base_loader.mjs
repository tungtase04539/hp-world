// CAMKEYS1: immutable camera module for the fails-on-base behavioral regression.
import {execFileSync} from 'node:child_process';
const base='64498e7c743af6537978c7196cd4a4b5567064bb';
export async function load(url,context,nextLoad){
  if(url.endsWith('/js/cam_stairs.js'))return {format:'module',shortCircuit:true,
    source:execFileSync('git',['show',base+':js/cam_stairs.js'],{encoding:'utf8',timeout:30000})};
  return nextLoad(url,context);
}
