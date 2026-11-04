const hook=new URL('./owners.mjs',import.meta.url).href;
export async function load(url,context,next){
  const result=await next(url,context);
  if(!process.env.CD12B_OWNERS_OUT||new URL(url).pathname.split('/').at(-1)!=='traffic.js')return result;
  let source=Buffer.from(result.source).toString('utf8');
  const marker='export function createTraffic(';
  if(source.split(marker).length!==2)throw Error('E2aB createTraffic export moved');
  source=source.replace(marker,'function cd12bCreateTraffic(');
  const root=new URL('./',url).href;
  source+=`\nimport {observeOwners as cd12bObserve} from ${JSON.stringify(hook)};\nimport {vehicleHalfLength as cd12bHalf} from ${JSON.stringify(root+"traffic_rules.js")};\nexport function createTraffic(...args){return cd12bObserve(cd12bCreateTraffic(...args),${JSON.stringify(root)},cd12bHalf);}\n`;
  return {...result,source};
}
