export const I1_PACK_SCHEMA='i1-pack/1';

export function isI1ContentPath(path){
  return typeof path==='string'&&/^(?:content\/[a-zA-Z0-9_./-]+|assets\/v2\/d2-icons)\.json$/.test(path)&&!path.includes('..');
}

export function readI1Pack(json){
  const {schema,paths,files}=json??{};
  if(schema!==I1_PACK_SCHEMA||!Array.isArray(paths)||!files||typeof files!=='object'||Array.isArray(files)){
    throw Error('invalid_i1_pack');
  }
  const values=new Map();
  for(const path of paths){
    if(!isI1ContentPath(path)||path.split('/').includes('.')||!Object.hasOwn(files,path)||values.has(path)){
      throw Error('invalid_i1_pack_path');
    }
    const value=files[path];
    if(!value||typeof value!=='object')throw Error('invalid_json_document');
    values.set(path,value);
  }
  if(values.size!==Object.keys(files).length)throw Error('invalid_i1_pack_paths');
  return values;
}
