await import('../../../tests/net/register.mjs');
const {registerHooks}=await import('node:module');
const fs=await import('node:fs');
const rows=[],kerbs=[];
globalThis.__roadclear4Profile=(name,ms,args,result)=>{
 rows.push({name,ms});
 if(name==='roadFreeKerbRuns')kerbs.push({a:args[0],b:args[1],halfWidth:args[2],runs:result});
};
registerHooks({load(url,context,next){
 const result=next(url,context);
 if(!url.includes('/js/road_clearance.js'))return result;
 let source=typeof result.source==='string'?result.source:new TextDecoder().decode(result.source);
 for(const name of ['clipRoadnetPaving','closeRibbonSeams','createCarriagewayClipper','roadFreeKerbRuns']){
  const signature='function '+name+'(';
  if(source.split(signature).length!==2)throw Error('ambiguous profile hook '+name);
  source=source.replace(signature,'function _'+name+'(');
  source+='\n'+(name==='closeRibbonSeams'?'':'export ')+'function '+name+'(...args){const t=performance.now();const r=_'+name+'(...args);globalThis.__roadclear4Profile('+JSON.stringify(name)+',performance.now()-t,args,r);return r;}\n';
 }
 return {...result,source};
}});
const {fullWorld}=await import('../centralstrip/world_fixture.mjs');
await fullWorld();
const out=process.argv[2]||'E/roadclear4-profile.json';
fs.writeFileSync(out,JSON.stringify({rows,kerbs},null,2));
console.log('ROADCLEAR4_PROFILE '+JSON.stringify({rows,kerbs}));process.exit(0);
