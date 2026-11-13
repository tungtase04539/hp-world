#!/usr/bin/env node
// Isolated 3 x 2 landmark contact sheet on the leased physical GPU.
import fs from 'node:fs/promises';
import path from 'node:path';
import {withBrowser} from '../nq/dump_site.mjs';

const argv=process.argv.slice(2),allowed=new Set(['--module','--key','--tier','--mode','--out','--json']);
const opts={};
for(let i=0;i<argv.length;i+=2){if(!allowed.has(argv[i])||!argv[i+1])throw Error('usage: --module js/lm/<f>.js --key <k> --tier 0..3 --mode day|night --out <png> [--json <file>]');opts[argv[i].slice(2)]=argv[i+1];}
if(!/^js\/lm\/[a-z0-9_]+\.js$/.test(opts.module??'')||!/^[a-z0-9_]+$/.test(opts.key??'')||!/^[0123]$/.test(opts.tier??'')||!['day','night'].includes(opts.mode)||!opts.out)throw Error('invalid landmark capture arguments');
await fs.mkdir(path.dirname(path.resolve(opts.out)),{recursive:true});
// withBrowser owns server port 0 and temporary profile inside this output root.
process.env.OUT=path.dirname(path.resolve(opts.out));
let result;
const errors=[];
try {
  result=await withBrowser(async({page,origin})=>{
    page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});page.on('pageerror',e=>errors.push('page: '+e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push('http '+r.status()+': '+new URL(r.url()).pathname);});
    page.on('requestfailed',r=>errors.push('requestfailed: '+new URL(r.url()).pathname+' '+r.failure()?.errorText));
    await page.setViewportSize({width:1500,height:1000});
    const query=new URLSearchParams({qa:'1',qaTier:opts.tier,module:opts.module,key:opts.key,mode:opts.mode});
    await page.goto(origin+'/tools/doson/lm_view.html?'+query,{waitUntil:'networkidle',timeout:120000});
    await page.waitForFunction(()=>window.__lmView?.ready||window.__lmView?.errors?.length,{timeout:180000});
    const state=await page.evaluate(()=>window.__lmView);
    state.errors=[...state.errors,...errors];
    state.requested={module:opts.module,key:opts.key,tier:+opts.tier,mode:opts.mode};
    if(!state.ready)state.errors.push('viewer not ready');
    if(state.tier!==+opts.tier)state.errors.push('wrong TIER');
    if(!/Apple/i.test(state.gpu??'')||/SwiftShader|D3D11|Software|llvmpipe/i.test(state.gpu??''))state.errors.push('non-Apple renderer');
    if(state.stats?.tiles?.length!==6)state.errors.push('expected six tiles');
    for(const tile of state.stats?.tiles??[])if(!(tile.lumaStddev>=4))state.errors.push('tile luma stddev < 4: '+tile.name);
    await page.screenshot({path:path.resolve(opts.out),type:'png'});
    return state;
  });
}catch(error){result={ready:false,errors:[String(error.stack||error)],requested:opts};}
// Include late console/network failures through withBrowser's completed cleanup.
result.errors=[...new Set([...result.errors,...errors])];
if(opts.json){await fs.mkdir(path.dirname(path.resolve(opts.json)),{recursive:true});await fs.writeFile(opts.json,JSON.stringify(result,null,2)+'\n');}
console.log('LM_SHOT '+JSON.stringify({tier:result.tier,gpu:result.gpu,tiles:result.stats?.tiles?.map(t=>({name:t.name,lumaStddev:+t.lumaStddev.toFixed(3)})),errors:result.errors}));
process.exitCode=result.errors.length?1:0;
