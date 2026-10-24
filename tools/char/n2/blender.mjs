import {spawn} from 'node:child_process';
const child=spawn('C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',['--background','--python-exit-code','1','--python',...process.argv.slice(2)],{stdio:'inherit',windowsHide:true});
process.exitCode=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve)});
