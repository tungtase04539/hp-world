// NQHUD1: one GPU child at a time; each core flow starts on a fresh device.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const logs='/Users/macstudio/hp-world-work/jobs-out/NQHUD1',shared='/Users/macstudio/hp-world-work/jobs-out/HUD_SHARED',results=[];
const arg=(key,fallback)=>process.argv.includes('--'+key)?process.argv[process.argv.indexOf('--'+key)+1]:fallback;
const dist=arg('dist','E/dist-idle'),only=arg('only','').split(',').filter(Boolean),tag=arg('tag','final');
const cases=[
  ['verified-pc',['--variants','pc','--situations','yard','--flows','core']],
  ['verified-portrait',['--variants','portrait','--situations','yard','--flows','core']],
  ['verified-landscape',['--variants','landscape','--situations','yard','--flows','core']],
  ['verified-day',[]],
  ['verified-night',['--time','19:00','--theme','night']],
  ['verified-flag',['--situations','yard','--phase','flag','--flows','flag']],
  ['verified-gift',['--situations','yard','--flows','flowers-context,teacher-context']],
  ['verified-host',['--situations','yard','--flows','host-chat,host-phone,host-map,host-voice,host-emotes,city-vehicle']],
  ['verified-walk',['--variants','portrait','--situations','yard','--flows','walk']],
  ['verified-controls',['--situations','yard','--flows','controls-idle']],
  ['verified-keyboard',['--variants','pc','--situations','yard','--flows','keyboard-shortcuts']],
  ['verified-clap-hub',['--situations','yard','--phase','flowers','--flows','clap-hub']],
  ['verified-clap-context',['--situations','yard','--phase','flowers','--flows','clap-context']],
  ['verified-phone-apps',['--situations','yard','--flows','host-quests,host-wallet']],
  ['verified-wall',['--situations','yard','--flows','identity-uniform,wall-context']]
];
for(const [name,args] of cases){
  if(only.length&&!only.includes(name))continue;
  const fd=fs.openSync(logs+'/'+name+'.log','w'),start=Date.now();
  const result=spawnSync('timeout',['45m',process.execPath,'tools/qa/gpulock.mjs','run','--',process.execPath,'tools/qa/nqhud/capture.mjs','--dist',dist,'--out',shared+'/NQHUD1-'+name,'--safe','1',...args],{cwd:process.cwd(),env:process.env,stdio:['ignore',fd,fd]});fs.closeSync(fd);
  results.push({name,status:result.status,signal:result.signal,elapsedMs:Date.now()-start});
  fs.writeFileSync(logs+'/'+tag+'-runs.json',JSON.stringify(results,null,2)+'\n');console.log('NQHUD1_FINAL '+name+' exit='+result.status);
}
if(results.some(row=>row.status!==0))process.exitCode=1;
