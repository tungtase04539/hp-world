// Bounded review file IO. Resolve symlinks before checking containment.
import fs from 'node:fs';
import path from 'node:path';
import {StringDecoder} from 'node:string_decoder';
export function safeReadPath(file, roots) {
  if (typeof file !== 'string' || !file || file.includes('\0')) throw new Error('REFUSED: invalid path');
  const target=fs.realpathSync(file);
  if (target.split(path.sep).some(part=>/^\.(?:ssh|codex.*|claude.*|anthropic|env.*)$/.test(part)) || /(?:credential|console_key|id_rsa|id_ed25519)/i.test(path.basename(target))) throw new Error('REFUSED: secret path');
  const allowed=roots.some(root=>{
    let base;try{base=fs.realpathSync(root);}catch{return false;}
    const rel=path.relative(base,target);
    return !rel || rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel);
  });
  if(!allowed)throw new Error('REFUSED: outside review roots');
  if(!fs.statSync(target).isFile())throw new Error('REFUSED: plain file required');
  return target;
}
export function readSlice(file,{roots=[],offset=1,limit=200,maxBytes=32768}={}) {
  const target=safeReadPath(file,roots);
  if(!Number.isSafeInteger(offset)||offset<1||!Number.isSafeInteger(limit)||limit<1||limit>2000)throw new Error('Invalid read bounds');
  const fd=fs.openSync(target,'r'),buffer=Buffer.alloc(8192);const decoder=new StringDecoder('utf8');let pending='',line=1,text='',bytes=0,done=false,truncated=false;
  try{
    for(;;){
      const n=fs.readSync(fd,buffer,0,buffer.length,null);if(!n)done=true;
      pending+=n?decoder.write(buffer.subarray(0,n)):decoder.end();
      const lines=pending.split('\n');pending=done?'':lines.pop();
      for(const content of lines){
        if(line>=offset&&line<offset+limit){const row=`${line}\t${content}\n`;if(bytes+Buffer.byteLength(row)>maxBytes){truncated=true;return {text:text+'…[byte limit]\n',truncated};}text+=row;bytes+=Buffer.byteLength(row);}
        line++;if(line>=offset+limit)return {text,truncated:!done||!!pending};
      }
      if(done)break;
      // Bound a single pathological line, including before the requested offset.
      if(Buffer.byteLength(pending)>maxBytes)throw new Error('Line exceeds read limit');
    }
    return {text,truncated};
  }finally{fs.closeSync(fd);}
}
