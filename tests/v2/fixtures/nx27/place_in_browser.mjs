// Attach to game-shot's one existing Chromium. No browser/world source edits,
// injected geometry, renderer, saved purchased cart, or online authority.
import fs from 'node:fs';
const out='/work/evidence/nx27';
const log=value=>fs.appendFileSync(out+'/browser_actions.log',JSON.stringify(value)+'\n');
const {chromium}=await import('/usr/local/lib/node_modules/playwright-core/index.mjs');
let browser;
try{
  for(let i=0;i<60;i++){
    try{await fetch('http://127.0.0.1:9222/json/version');break;}catch{await new Promise(r=>setTimeout(r,1000));}
  }
  browser=await chromium.connectOverCDP('http://127.0.0.1:9222',{timeout:60000});
  const page=browser.contexts()[0].pages()[0];
  page.on('console',message=>{if(['error','warning'].includes(message.type()))log({type:message.type(),text:message.text().slice(0,500)});});
  await page.waitForFunction(()=>window.__hp?.teleport&&document.querySelector('#titleScreen')?.classList.contains('hidden'),null,{timeout:400000,polling:1000});
  // Complete the actual first-run origin screen before opening Shop4; otherwise
  // the game's queued onboarding mount replaces the requested phone app.
  await page.waitForFunction(()=>[...document.querySelectorAll('.v2-origin-button')].some(b=>/^Bắt đầu với/.test(b.textContent)),null,{timeout:90000,polling:1000});
  await page.evaluate(()=>[...document.querySelectorAll('.v2-origin-button')].find(b=>/^Bắt đầu với/.test(b.textContent))?.click());
  log({originChosenThroughUI:true});
  for(let i=0;i<180;i++){
    const ready=await page.evaluate(async()=>{const v2=await import('/js/v2/registry.js');return !!v2.solo('shop4')&&!!v2.solo('wallet');});
    if(ready)break;if(i===179)throw Error('real_I1_shop_unavailable');await new Promise(r=>setTimeout(r,1000));
  }
  await page.waitForSelector('#v2-story-scene',{state:'visible',timeout:90000});
  await page.locator('#v2-story-scene').getByRole('button',{name:'Đóng',exact:true}).click();
  await page.waitForSelector('#v2-story-scene',{state:'hidden',timeout:90000});
  log({firstStoryClosedThroughUI:true});
  const result=await page.evaluate(async()=>{
    const v2=await import('/js/v2/registry.js'),{openPhone}=await import('/js/phone/registry.js');
    const hp=window.__hp,wallet=v2.solo('wallet').wallet,shop=v2.solo('shop4');
    hp.teleport(-6,56.2,0,0.15,7);
    const position={x:hp.pState.pos.x,z:hp.pState.pos.z},before=wallet.balance();
    const credit=wallet.credit('nx27_visual_fixture_funds',300000,'solo_credit');
    const buy=shop.command({kind:'buy_cart',requestId:'nx27_visual_buy_0001'});
    const objects=()=>{const rows=[];hp.scene.traverse(o=>rows.push(o.id));return rows;},beforeObjects=new Set(objects());
    const placement=buy.ok?shop.command({kind:'place_cart',lotId:buy.lotId,requestId:'nx27_visual_place_0001'}):buy;
    const newSceneObjects=objects().filter(id=>!beforeObjects.has(id));
    const cart=placement.state?.places?.find(p=>p.id===buy.lotId);
    const phone=openPhone('shop4');
    return {position,offset:hp.world.roadNet.surfaceAt(position.x,position.z),before,credit:credit.ok,buy:{ok:buy.ok,code:buy.code,lotId:buy.lotId},
      placement:{ok:placement.ok,code:placement.code,position:cart?.position,open:cart?.open},after:wallet.balance(),phone,newSceneObjects,tier:hp.tier,gpu:hp.gpu};
  });
  log({result});fs.writeFileSync(out+'/browser_placement.json',JSON.stringify(result,null,2)+'\n');
  if(!result.placement.ok)throw Error('place_cart:'+result.placement.code);
  await page.waitForSelector('.shop4-actions',{timeout:90000});
  log({phoneReady:true});
  await page.screenshot({path:out+'/phone-placed.png',timeout:180000});
  await page.evaluate(async()=>{(await import('/js/phone/registry.js')).closePhone();});
  log({phoneClosedForWorldFrame:true});
  // The game-shot process owns capture and browser shutdown.
}catch(error){log({error:error.message});process.exitCode=1;}
finally{if(browser)await browser.close();}
