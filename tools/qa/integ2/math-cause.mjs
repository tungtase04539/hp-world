await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const {nonFlag,canonical,digest}=await import('./census.mjs');
const ref=process.argv.includes('--reference')?JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--reference')+1])):null,calls={};
for(const name of ['sin','cos','pow','exp','atan2','hypot']){
 const fn=Math[name];calls[name]={};Math[name]=(...args)=>{const key=JSON.stringify(args),value=ref?.[name]?.[key]??fn(...args);if(!calls[name][key])calls[name][key]={value,where:new Error().stack.split('\n').slice(2,5)};return value;};
}
const {buildTarget}=await import('../nqcampus/probe.mjs'),b=await buildTarget(),rows=nonFlag(b);
const features={};for(const f of b.info.campus.features)for(const r of f.ranges)(features[r.key]??=[]).push({id:f.id,start:r.start,end:r.start+r.count});
fs.writeFileSync(process.argv[2],JSON.stringify({tier:b.k.tier,calls,features,rows,raw:digest(rows),stable:digest(canonical(rows))}));
