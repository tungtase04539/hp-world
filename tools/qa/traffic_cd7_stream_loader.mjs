// Adapt only the final serialization calls; preserve the observer file itself.
const adapter=new URL('./traffic_cd7_stream.mjs',import.meta.url).href;
export async function load(url,context,next){
  const result=await next(url,context);
  if(!url.endsWith('/tools/qa/traffic_cd6_seeded_observer.mjs'))return result;
  let source=String(result.source);
  const original='const save=()=>fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(result)));';
  if(source.split(original).length!==2||!source.includes('result.cells.push(row);save();')||!source.endsWith('save();\n'))
    throw Error('Unexpected observer serialization layout');
  source=source.replace(original,'const save=()=>writeGzipJson(out,result);')
    .replace('result.cells.push(row);save();','result.cells.push(row);await save();')
    .replace(/\nsave\(\);\n$/,'\nawait save();\n');
  return {...result,source:'import {writeGzipJson} from '+JSON.stringify(adapter)+';\n'+source};
}
