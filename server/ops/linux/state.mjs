import fs from 'node:fs';
import path from 'node:path';
const [action,dir,build,image,previousBuild,previousImage,previousTunnel,completed]=process.argv.slice(2);
try{
  if(action!=='save'||!/^[a-f0-9]{40}$/.test(build)||!image)throw Error();
  const file=path.join(dir,'release-state.json');
  fs.writeFileSync(file+'.tmp',JSON.stringify({releaseSha:build,image,previousBuild,previousImage,previousTunnel:previousTunnel==='true',completed:completed==='true',at:new Date().toISOString()})+'\n',{mode:0o600});
  fs.renameSync(file+'.tmp',file);
}catch{console.error('Release state write failed');process.exitCode=1;}
