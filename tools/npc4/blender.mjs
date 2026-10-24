import {spawn} from 'node:child_process';
const [script,...args]=process.argv.slice(2);
const child=spawn('C:/Program Files/Blender Foundation/Blender 5.2/blender.exe',['-b','--python-exit-code','1','--python',script,'--',...args],{stdio:'inherit',windowsHide:true});
child.once('error',e=>{console.error(e.message);process.exitCode=1;});
child.once('exit',code=>process.exit(code??1));
