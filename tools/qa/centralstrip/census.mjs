await import('../../../tests/net/register.mjs');
const {default:fs}=await import('node:fs');
const out=process.argv[process.argv.indexOf('--out')+1];
if(!out||out.startsWith('--'))throw Error('--out required');
const {fullWorld,census}=await import('./world_fixture.mjs');
const f=await fullWorld(),r=census(f);fs.writeFileSync(out,JSON.stringify(r,null,2));
console.log('CENTRALSTRIP_CENSUS '+JSON.stringify({tier:r.tier,outside:r.outsideTrees,vegetation:r.vegetation,scene:r.wholeScene,lmProc:r.lmProc,exact:r.exactTrees.length}));
