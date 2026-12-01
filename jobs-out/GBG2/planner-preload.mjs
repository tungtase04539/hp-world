// Diagnostic only: expose existing boot/serve helpers and observe the native
// planner clock without moving the 300ms boundary or changing producers.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
const out=process.env.GBG2_DIAG_OUT;assert.ok(out);
const hash=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'unique diagnostic anchor: '+a);return s.replace(a,b);};
const original=fs.readFileSync('js/gfx/street/place.js','utf8'),lf=original.replaceAll('\r\n','\n');
let observed=once(lf,' const pause=options.yieldTask',` const events=globalThis.__gbg2Planner??=[],oldPass=options.onPass;
 options={...options,onPass:row=>{events.push({type:'pass',...row,at:performance.now()});oldPass?.(row);}};
 const pause=options.yieldTask`);
observed=once(observed,'  await pause();const start=now();step=steps.next();const ms=now()-start;',`  const waiting=performance.now();await pause();const resumed=performance.now();
  const event={type:'slice',index:events.filter(r=>r.type==='slice').length,pauseMs:resumed-waiting};events.push(event);
  const start=now();step=steps.next();const ms=now()-start;Object.assign(event,{start,end:start+ms,ms,done:step.done});`);
fs.writeFileSync(path.join(out,'planner-source-hashes.json'),JSON.stringify({original:hash(original),observed:hash(observed),limitUnchanged:observed.includes("const now=options.now??(()=>performance.now()),limit=options.maxSliceMs??300;")},null,2)+'\n');
registerHooks({load(url,context,next){
 const r=next(url,context);if(!new URL(url).pathname.endsWith('/tools/qa/gfx/xb5b_accept.mjs'))return r;
 const raw=typeof r.source==='string'?r.source:Buffer.from(r.source).toString();let s=raw.replaceAll('\r\n','\n');
 s=once(s,"    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);",
  `    if(rel==='js/gfx/street/place.js'){res.end(${JSON.stringify(observed)});return;}\n    fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);`);
 s=once(s,"    await deadline(page.goto(record.url",`    const cdp=await ctx.newCDPSession(page);globalThis.__gbg2Profiler=cdp;
    await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Profiler.start');
    await deadline(page.goto(record.url`);
 s+='\nexport {serve as gbg2Serve,boot as gbg2Boot};\n';
 fs.writeFileSync(path.join(out,'qa-source-hashes.json'),JSON.stringify({original:hash(raw),observed:hash(s)},null,2)+'\n');
 return {...r,source:s};
}});
