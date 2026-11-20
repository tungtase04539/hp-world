// CAMKEYS1: source counterpart to base_snapshot's synchronous fixture reads.
let sources;
export function initialize(data){sources=new Map(data);}
export async function load(url,context,nextLoad){
  const key=url.split('?')[0],source=sources.get(key);
  if(source!==undefined)return {format:key.endsWith('.json')?'json':'module',source,shortCircuit:true};
  return nextLoad(url,context);
}
