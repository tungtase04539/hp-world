// Losslessly retain all scalar observations while omitting dependency-chain
// arrays from a separate analysis copy. Original gzip evidence is untouched.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('input.json.gz output.json.gz');
const hash=createHash('sha256'),stream=fs.createReadStream(input),parts=[];
stream.on('data',b=>hash.update(b));
let quoted=false,escape=false,token='',key=false,drop=false,depth=0,count=0;
for await(const chunk of stream.pipe(zlib.createGunzip()).setEncoding('utf8')){
  let start=0;
  for(let i=0;i<chunk.length;i++){
    const c=chunk[i];
    if(quoted){
      if(escape)escape=false;
      else if(c==='\\')escape=true;
      else if(c==='"'){quoted=false;if(!drop)key=token==='chains';}
      else if(!drop&&token.length<16)token+=c;
      continue;
    }
    if(c==='"'){quoted=true;token='';continue;}
    if(drop){
      if(c==='['||c==='{')depth++;
      else if(c===']'||c==='}'){
        depth--;
        if(!depth){drop=false;start=i+1;}
      }
    }else if(key&&c==='['){
      parts.push(chunk.slice(start,i),'[]');drop=true;depth=1;count++;key=false;
    }else if(c!==':'&&!/\s/.test(c))key=false;
  }
  if(!drop)parts.push(chunk.slice(start));
}
if(drop||quoted)throw Error('Incomplete JSON');
const data=JSON.parse(parts.join(''));
data.analysisCopy={source:input,sha256:hash.digest('hex'),omittedKeys:['chains'],arrays:count};
fs.writeFileSync(output,zlib.gzipSync(JSON.stringify(data)));
console.log(JSON.stringify(data.analysisCopy));
