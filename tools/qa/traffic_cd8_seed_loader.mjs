// Explicit second-seed harness experiment. The normal observer and immutable
// product files are unchanged; apply the same initialization to both versions.
export async function load(url,context,next){
  const result=await next(url,context);
  if(!process.env.CD8_HARNESS_SEED||new URL(url).pathname.split('/').at(-1)!=='traffic.js')return result;
  const seed=Number(process.env.CD8_HARNESS_SEED);
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid explicit harness seed');
  let source=Buffer.from(result.source).toString('utf8');
  const original='let _seed = 0x5eed1234;';
  if(source.split(original).length!==2)throw Error('Harness seed initialization moved');
  source=source.replace(original,`let _seed = ${seed};`);
  return {...result,source};
}
