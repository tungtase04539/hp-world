import fs from 'node:fs';
import os from 'node:os';
const quiet='C:/Users/Admin/hp-world-work/QUIET';
export const windowBlocked=()=>fs.existsSync(quiet)||os.freemem()<3*1024**3;
export function checkLaunchWindow(){
  const record={time:Date.now(),pid:process.pid,freeRamBefore:os.freemem(),quietBefore:fs.existsSync(quiet)};
  const blocked=record.quietBefore||record.freeRamBefore<3*1024**3;
  if(process.env.CD8_WINDOW_AUDIT)fs.appendFileSync(process.env.CD8_WINDOW_AUDIT,JSON.stringify({...record,blocked})+'\n');
  return blocked;
}
export async function waitForWindow(){
  let count=0;
  while(windowBlocked()){
    if(count++%12===0)console.error('CD8 launch waiting:',fs.existsSync(quiet)?'QUIET':'RAM');
    await new Promise(resolve=>setTimeout(resolve,5000));
  }
}
