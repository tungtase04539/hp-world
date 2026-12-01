// Only QA processes import this loader. The sealed source files remain untouched.
const observer=new URL('./owners.mjs',import.meta.url).href;
export async function load(url,context,next){
  const r=await next(url,context);
  if(new URL(url).pathname.endsWith('/js/traffic.js')||new URL(url).pathname.endsWith('/traffic_instr.mjs')){
    let source=Buffer.from(r.source).toString('utf8');
    const anchor='export function createTraffic(';
    if(source.split(anchor).length!==2)throw Error('CD12Ra createTraffic anchor changed');
    source=source.replace(anchor,'function __cd12raCreateTraffic(');
    source+=`\nimport {observeCensus as __cd12raObserve} from ${JSON.stringify(observer)};\nexport function createTraffic(...args){return __cd12raObserve(__cd12raCreateTraffic(...args));}\n`;
    return {...r,source};
  }
  return r;
}
