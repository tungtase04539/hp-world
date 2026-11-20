import {createHash} from 'node:crypto';
export const dispatch='3f6909f79177fe60a8767b702d5e5c948a03a9cd';
export const groupHash=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
export function readWorld(output){
  const row=output.split('\n').find(s=>s.startsWith('LOWEND2_WORLD '));
  if(!row)throw Error('world receipt missing: '+output.slice(-1200));
  return JSON.parse(row.slice(14));
}
