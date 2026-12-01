import fs from 'node:fs';
import path from 'node:path';
function real(p){const absolute=path.resolve(p);if(fs.existsSync(absolute))return fs.realpathSync(absolute);return path.join(real(path.dirname(absolute)),path.basename(absolute));}
export function checkBackupLocation(keyFile,target){
 const key=real(keyFile),dir=real(target),relative=path.relative(dir,key);
 if(relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw new Error('Backup key must be outside backup destination');
}
