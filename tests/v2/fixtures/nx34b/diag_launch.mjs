import fs from 'node:fs';
import {openGame as original,args} from '../../../../tools/qa/launch.mjs';
export {args};
const out='/Users/macstudio/hp-world-work/jobs-out/NX34b/nx34b';
let launches=0,game,browser,closed=false;
const failures=[],responses=[];
export async function closeDiagnostic(error){
  if(closed)return;closed=true;
  try{
    const state=game?.pg?await game.pg.evaluate(()=>({tier:window.__hp?.tier,gpu:window.__hp?.gpu,
      entered:document.getElementById('titleScreen')?.classList.contains('hidden')})).catch(e=>({error:e.message})):null;
    fs.writeFileSync(out+'/diag-browser.json',JSON.stringify({launches,error:error?.stack??null,
      errors:game?.errors??[],failures,responses,state,tier:game?.tier,gpu:game?.gpu,hpReadyMs:game?.hpReadyMs,startReadyMs:game?.startReadyMs},null,2));
  }finally{
    if(game)await game.originalClose();else await browser?.close();
  }
}
export async function openGame(options){
  if(++launches!==1)throw Error('NX34b diagnostic permits one Chrome lifetime');
  game=await original({...options,beforeNavigate:async page=>{
    browser=page.context().browser();
    page.on('requestfailed',request=>failures.push({path:new URL(request.url()).pathname,error:request.failure()?.errorText}));
    page.on('response',response=>{if(response.status()>=400)responses.push({path:new URL(response.url()).pathname,status:response.status()});});
    await options.beforeNavigate?.(page);
  }});
  game.originalClose=game.close;
  game.close=()=>closeDiagnostic();
  if(/swiftshader|llvmpipe|software rasterizer/i.test(String(game.gpu)))throw Error('NX34b hardware diagnostic requires the real Apple GPU');
  return game;
}
