// Small reusable development probes; measurements share the final browser code.
import fs from 'node:fs';
import path from 'node:path';
import {arg,write,staticServer} from './check.mjs';
import {launch} from '../act1f_browser.mjs';
const mode=arg('mode','fit'),out=arg('out','/work/evidence/e9a/probe.json'),base=arg('base',fs.readFileSync('/work/evidence/e9a/E9_BASE','utf8').trim());
const html='<!doctype html><head><link rel="stylesheet" href="/css/ui3/fonts.css"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script></head><body></body>',server=await staticServer({base,html}),browser=await launch();
try{const c=await browser.newContext({baseURL:server.origin,deviceScaleFactor:1,serviceWorkers:'block'}),p=await c.newPage();await p.goto('/e9-probe.html');await p.exposeBinding('e9Progress',(_source,data)=>write(out+'.progress.json',data));const result=await p.evaluate(async mode=>{const r=await import('/tools/qa/e9/raster.mjs');if(mode==='fit')return r.fitLabels();if(mode==='scan')return r.scanLabels();if(mode==='atlas')return r.atlasMetrics({prefix:'/__e9_base',revision:'probe',overrideEm:.96875,overrideBaseline:.03});throw Error('mode');},mode);write(out,result);console.log(JSON.stringify(['fit','scan'].includes(mode)?{best:result.best,fit:result.fit,minimum:result.bestAtMinimum}:result.rows.map(r=>({key:r.key,size:r.size,label:r.label,r:r.radiusRatio,contrast:r.contrast}))));}finally{await browser.close();await server.close();}
