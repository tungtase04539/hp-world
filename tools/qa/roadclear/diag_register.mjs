import {registerHooks} from 'node:module';
// Network-only QA guard. The production diag assertions and launch flow remain.
registerHooks({load(url,ctx,next){
 const r=next(url,ctx);
 if(url.endsWith('/tools/qa/launch.mjs')){
  let source=typeof r.source==='string'?r.source:Buffer.from(r.source).toString();
  const marker='  const pg = await ctx.newPage();';
  if(source.split(marker).length!==2)throw Error('diag network guard anchor moved');
  source=source.replace(marker,marker+"\n  await pg.route('**/*', route => { const u=new URL(route.request().url()); return ['http:','https:'].includes(u.protocol) && !['127.0.0.1','localhost'].includes(u.hostname) ? route.abort() : route.continue(); });");
  return {...r,source};
 }
 return r;
}});
