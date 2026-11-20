import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
export const BASE='0e002001d2b34427d134d35538e02da0ca2c4199';
export function source(file){
  return process.env.HUDFIX3_BASE==='1'
    ?execFileSync('git',['show',BASE+':'+file],{encoding:'utf8',timeout:10000,maxBuffer:4<<20})
    :readFileSync(new URL('../../../'+file,import.meta.url),'utf8');
}
export const sourceModule=file=>import('data:text/javascript;base64,'+Buffer.from(source(file)).toString('base64'));
