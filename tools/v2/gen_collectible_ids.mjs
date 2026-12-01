import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const defaultOutput=path.join(root,'js/shared/v2/collectibles/ids.js');
const inputs=['content/v2/so/dieu.json','content/v2/so/do_hiem.json','content/v2/so16/kites_extra.json'];
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const key=value=>typeof value==='string'&&/^[a-z][a-z0-9_]*$/.test(value);
function requireInput(ok,message){if(!ok)throw Error(message);}
function unlock(value,shapes){
  requireInput(plain(value)&&Object.hasOwn(shapes,value.how),'unknown or missing unlock.how');
  const keys=shapes[value.how];
  requireInput(Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k)),'missing or extra unlock keys');
  requireInput(keys.every(k=>k==='how'||key(value[k])),'invalid unlock source key');
}
function generate([kites,rare,extra]){
  requireInput(Array.isArray(kites?.entries)&&Array.isArray(rare?.entries)&&extra?.format==='so16.kites/1'&&Array.isArray(extra.rows),'invalid collectible source');
  const feats=[],models=[],items=[],sources={},seen=new Set();
  function add(list,id){
    requireInput(!seen.has(id),'duplicate collectible ID: '+id);seen.add(id);list.push(id);
  }
  for(const row of kites.entries){
    requireInput(plain(row)&&['feat','model'].includes(row.kind),'unknown kite kind');
    requireInput(typeof row.id==='string'&&(row.kind==='feat'?/^dt\d{2}$/:/^dk\d{2}$/).test(row.id),'invalid kite ID');
    unlock(row.unlock,row.kind==='feat'?{fly:['how']}:{make:['how'],buy:['how']});
    add(row.kind==='feat'?feats:models,'so.dieu.'+row.id);
  }
  requireInput(feats.length===10&&models.length===8,'expected 10 kite feats and 8 original models');
  requireInput(extra.rows.length===6,'expected 6 supplemental kite models');
  for(const row of extra.rows){
    requireInput(plain(row)&&typeof row.id==='string'&&/^so\.dieu\.dkx_[a-z0-9]+(?:_[a-z0-9]+)*$/.test(row.id),'invalid supplemental kite ID');
    requireInput(!Object.hasOwn(row,'kind')&&!Object.hasOwn(row,'unlock'),'unexpected supplemental kite kind or unlock');
    add(models,row.id);
  }
  requireInput(rare.entries.length===30,'expected 30 rare items');
  for(const row of rare.entries){
    requireInput(plain(row)&&!Object.hasOwn(row,'kind'),'unknown rare item kind');
    requireInput(typeof row.id==='string'&&/^r\d{2}_[a-z0-9]+(?:_[a-z0-9]+)*$/.test(row.id),'invalid rare item ID');
    unlock(row.unlock,{side_story:['how','id'],job:['how','job'],event:['how','event'],so:['how']});
    const id='so.rare.'+row.id;add(items,id);sources[id]=row.unlock;
  }
  const declarations={KITE_FEAT_IDS:feats,KITE_MODEL_IDS:models,RARE_ITEM_IDS:items,RARE_ITEM_SOURCES:sources};
  return '// SINH TỰ ĐỘNG bởi tools/v2/gen_collectible_ids.mjs — ĐỪNG SỬA TAY\n'+
    "import {freezeData} from '../econ.js';\n\n"+
    Object.entries(declarations).map(([name,value])=>'export const '+name+' = freezeData('+JSON.stringify(value,null,2)+');\n').join('\n');
}

try{
  let output=defaultOutput,check=false,hasOutput=false;
  for(let i=2;i<process.argv.length;i++){
    const arg=process.argv[i];
    if(arg==='--check'&&!check)check=true;
    else if(arg==='--out'&&!hasOutput){
      const value=process.argv[++i];
      requireInput(typeof value==='string'&&value.length>0&&!value.startsWith('--'),'--out requires a path');
      output=path.resolve(value);hasOutput=true;
    }else throw Error('usage: node tools/v2/gen_collectible_ids.mjs [--out <path>] [--check]');
  }
  const data=await Promise.all(inputs.map(async file=>JSON.parse(await readFile(path.join(root,file),'utf8'))));
  const expected=generate(data);
  if(check){
    requireInput((await readFile(output)).equals(Buffer.from(expected)),'collectible IDs drift: '+output);
  }else{
    requireInput(!inputs.some(file=>path.join(root,file)===output),'output must not overwrite an authored source');
    await mkdir(path.dirname(output),{recursive:true});await writeFile(output,expected,'utf8');
  }
}catch(error){
  console.error('gen_collectible_ids: '+error.message);process.exitCode=1;
}
