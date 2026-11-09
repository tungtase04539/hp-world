export async function resolve(spec,ctx,next){
  const result=await next(spec,ctx);
  if(/\/js\/v2\/shop_geometry(?:_data)?\.js$/.test(result.url))throw Error('NX27 off imported geometry');
  return result;
}
