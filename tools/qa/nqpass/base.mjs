// Replay only this job's runtime module from the immutable live baseline.
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
const ref=process.env.NQPASS_BASE;
if(ref){
  if(!/^[a-f0-9]{40}$/.test(ref))throw Error('NQPASS_BASE requires a full commit SHA');
  const source=execFileSync('git',['show',ref+':js/lm/thptnq_campus.js'],{encoding:'utf8',timeout:10000,maxBuffer:4e6});
  registerHooks({load(url,ctx,next){return url.endsWith('/js/lm/thptnq_campus.js')?{format:'module',source,shortCircuit:true}:next(url,ctx);}});
}
