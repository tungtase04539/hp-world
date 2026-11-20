import {readFileSync} from 'node:fs';
const hunks=JSON.parse(readFileSync(new URL('./hunks.json',import.meta.url)));
export function beforeLOWEND2(source,file) {
  if(!Object.hasOwn(hunks,file))return source;
  let text=source.replace(/\r\n?/g,'\n');
  for(const {before,after} of hunks[file]){
    const at=text.indexOf(after);
    if(at<0 || text.indexOf(after,at+1)>=0)throw Error('expected exactly one LOWEND2 hunk in '+file);
    text=text.slice(0,at)+before+text.slice(at+after.length);
  }
  return text;
}
