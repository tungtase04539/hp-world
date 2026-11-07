import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function heroInput(roots,attachment,out){
  const provenance=JSON.parse(fs.readFileSync(path.join(attachment,'provenance.json')));
  const supplied=JSON.parse(fs.readFileSync(path.join(attachment,'HERO_META.json')));
  const links=[],rows=[];
  const cleanup=()=>{for(const file of links)if(fs.lstatSync(file,{throwIfNoEntry:false})?.isSymbolicLink())fs.unlinkSync(file);};
  try{
    const keep=path.join(attachment,provenance.keep),bytes=fs.readFileSync(keep);
    assert.equal(sha(bytes),provenance.inputs['audit/'+provenance.keep]);
    for(const root of roots){
      const {HERO_META}=await import(pathToFileURL(path.join(root,'js/herokit_data.js')));
      const {parseHeroKeep,rbHash}=await import(pathToFileURL(path.join(root,'tools/check_herokit.mjs')));
      const {RB_B64}=await import(pathToFileURL(path.join(root,'js/buildings_real.js')));
      assert.equal(sha(fs.readFileSync(path.join(root,'js/herokit_data.js'))),provenance.inputs['js/herokit_data.js']);
      for(const key of ['keep','keepHash','rbHash']){assert.equal(HERO_META[key],supplied[key]);assert.equal(HERO_META[key],provenance[key]);}
      assert.equal(rbHash(JSON.stringify(parseHeroKeep(bytes.toString()))),HERO_META.keepHash);
      assert.equal(rbHash(RB_B64),HERO_META.rbHash);
      const file=path.join(root,'audit',HERO_META.keep);let committed=true;
      try{execFileSync('git',['cat-file','-e','HEAD:audit/'+HERO_META.keep],{cwd:root,stdio:'ignore',timeout:10000});}catch{committed=false;}
      if(!fs.existsSync(file)&&!committed){fs.mkdirSync(path.dirname(file),{recursive:true});fs.symlinkSync(keep,file);links.push(file);}
      rows.push({root,keepHash:HERO_META.keepHash,rbHash:HERO_META.rbHash,committed,temporaryLink:links.includes(file)});
    }
    fs.writeFileSync(out,JSON.stringify({provenance,rows,pass:true},null,2));return cleanup;
  }catch(error){cleanup();fs.writeFileSync(out,JSON.stringify({rows,pass:false,error:String(error.stack)},null,2));throw error;}
}
