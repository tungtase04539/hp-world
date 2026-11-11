import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {child} from '../nx38/helpers.mjs';
import {record} from './watchdog.mjs';
const [root,journal]=process.argv.slice(2);
child([fileURLToPath(new URL('./hung.mjs',import.meta.url)),root,journal],{cwd:root});
const timer=setInterval(()=>{
  if(!existsSync(join(root,'ready.json')))return;
  clearInterval(timer);
  const ready=JSON.parse(readFileSync(join(root,'ready.json')));
  record({type:'descendant',descendant:ready.worker});record({type:'descendant',descendant:ready.descendant});
  writeFileSync(join(root,'parent-ready.json'),JSON.stringify({parent:process.pid,...ready}));
  const exit=setInterval(()=>{if(existsSync(join(root,'exit'))){clearInterval(exit);process.exit(0);}},10);
},10);
