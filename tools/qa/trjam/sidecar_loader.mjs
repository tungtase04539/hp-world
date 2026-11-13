const observer=new URL('./sidecar.mjs',import.meta.url).href;
export async function load(url,context,next){
  const result=await next(url,context);
  const file=url.split('?')[0];
  if(!file.endsWith('/js/traffic.js')&&!file.endsWith('/traffic_instr.mjs'))return result;
  let source=Buffer.from(result.source).toString('utf8');
  if(!source.includes('export function createTraffic('))return result;
  source=source.replace('export function createTraffic(','function trjamCreateTraffic(');
  source+=`\nimport {observeTrjam} from ${JSON.stringify(observer)};\nexport function createTraffic(...args){return observeTrjam(trjamCreateTraffic(...args));}\n`;
  return {...result,source};
}
