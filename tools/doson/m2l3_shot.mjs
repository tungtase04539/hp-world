// Native GPU evidence through the shared lease-aware browser helper.
import fs from 'node:fs/promises';
import path from 'node:path';
import { withBrowser } from '../nq/dump_site.mjs';
const a=process.argv.slice(2),value=k=>a[a.indexOf(k)+1],tier=Number(value('--tier'));
if(!a.includes('--tier')||!Number.isInteger(tier)||tier<0||tier>3||!a.includes('--out'))throw Error('Use --tier 0..3 --out <dir>');
const out=path.resolve(value('--out'));await fs.mkdir(out,{recursive:true});
// withBrowser puts its owned browser profile under this external evidence path.
process.env.OUT=out;
let evidence;
try {
  evidence=await withBrowser(async({page,origin})=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto(`${origin}/tools/doson/m2l3_view.html?qa=1&qaTier=${tier}`,{waitUntil:'networkidle',timeout:120000});
    await page.waitForFunction(()=>window.__m2l3View?.ready||window.__m2l3View?.errors?.length,{timeout:120000});
    const state=await page.evaluate(()=>{const{ready,tier,gpu,info,errors}=window.__m2l3View;return{ready,tier,gpu,info,errors};});
    const views=[];
    if(state.ready)for(let i=0;i<6;i++){
      const v=await page.evaluate(i=>window.__m2l3View.renderView(i),i);
      const png=v.name+'.png';await page.screenshot({path:path.join(out,png)});views.push({...v,png});
    }
    return {...state,views,errors:[...new Set([...errors,...state.errors])],headless:true,backend:'Metal'};
  });
  const problems=[];
  if(!evidence.ready||evidence.tier!==tier)problems.push('Viewer not ready at requested tier');
  if(!/Apple/i.test(evidence.gpu||'')||/SwiftShader|D3D11/i.test(evidence.gpu||''))problems.push('Expected native Apple renderer');
  if(evidence.errors.length)problems.push(...evidence.errors);
  if(evidence.views.length!==6)problems.push('Expected six views');
  for(const v of evidence.views){if(v.luma.stddev<4)problems.push(v.name+' luma stddev < 4');if(v.calls>6)problems.push(v.name+' calls > 6');}
  evidence.problems=problems;evidence.ok=problems.length===0;
  await fs.writeFile(path.join(out,'views.json'),JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify({tier,gpu:evidence.gpu,views:evidence.views.length,errors:evidence.errors,ok:evidence.ok}));
  if(problems.length)process.exitCode=1;
} catch(e) {
  await fs.writeFile(path.join(out,'views.json'),JSON.stringify({ok:false,error:e.stack},null,2)+'\n');
  console.error(e.stack);process.exitCode=1;
}
