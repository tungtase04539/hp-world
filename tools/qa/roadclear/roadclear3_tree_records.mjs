await import('../../../tests/net/register.mjs');
if(process.env.ROADCLEAR3_BASE==='1')await import('./roadclear3_base_register.mjs');
const fs=await import('node:fs'),{gzipSync}=await import('node:zlib');
const {fullWorld}=await import('../centralstrip/world_fixture.mjs');
console.log=console.warn=console.info=()=>{};
const f=await fullWorld();
fs.writeFileSync(process.argv[2],gzipSync(JSON.stringify(f.world.trees.recs)));process.exit(0);
