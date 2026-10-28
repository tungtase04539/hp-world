import fs from 'node:fs';
try{
  const [target,production]=process.argv.slice(2);
  if(fs.realpathSync(target)===fs.realpathSync(production))throw Error();
  const u=new URL(fs.readFileSync(target,'utf8').trim());
  if(!['postgres:','postgresql:'].includes(u.protocol)||!['localhost','127.0.0.1'].includes(u.hostname)||process.env.RESTORE_DISPOSABLE!=='yes')throw Error();
}catch{console.error('Restore target must be a separate local disposable DB');process.exitCode=1;}
