import assert from 'node:assert/strict';
export async function checkSteps(page,row){
 await page.keyboard.press('Escape');
 await page.evaluate(async()=>{
  const {registerPhoneApp,openPhone,closePhone}=await import('/js/phone/registry.js');let ctx;
  const un=registerPhoneApp({id:'tour-engine-probe',title:{vi:'QA',en:'QA'},icon:'assets/uikit/icons/quest.svg',solo:true,mount(_host,c){ctx=c.game;}});openPhone('tour-engine-probe');closePhone();un();
  window.__tourGameCtx=ctx;
  const {createStoryUI}=await import('/js/ui/story3.js'),{storyIntent}=await import('/js/shared/story3.js'),{advance}=await import('/js/shared/quest3.js');
  const t={vi:'QA',en:'QA'},q={id:'story.1.1',version:33,kind:'main',phase:'personal',status:'live',title:t,summary:t,giver:{npcId:'linh_sang'},requires:{},repeat:{mode:'once'},rewards:{},steps:['intro','stamp','fact','postcard','event'].map((kind,i)=>({id:'s'+i,kind,text:t,...(['intro','stamp','fact'].includes(kind)?{eventId:'opera'}:kind==='event'?{event:'hp3d:phone-open',match:{app:'maps'}}:{})}))};
  let progress={questId:q.id,version:33,status:'active',stepId:'s0',counters:{},eventIds:[],choices:{definition:q}};
  const host=document.createElement('div');document.body.append(host);
  const qnet={async intent(intent){const a=storyIntent(q,progress,intent);progress=advance(q,{...progress,choices:a.choices},{kind:a.kind,target:a.target,eventId:crypto.randomUUID(),serverAt:Date.now()}).progress;return {ok:true,data:{}};},async catalog(){return {ok:true,data:{quests:[q]}};}};
  const ui=createStoryUI({ctx,host,qnet,catalog:()=>[q],progress:()=>[progress],receive(){},refresh(){},lang:()=> 'vi'});ui.element.id='tour-engine-fixture';ui.show(q.id);
  const requests=[],listeners=[];
  for(const [req,ack] of [['hp3d:landmark-intro','hp3d:landmark-intro-done'],['hp3d:stamp','hp3d:stamp-added'],['hp3d:fact-card','hp3d:fact-card-closed'],['hp3d:postcard-open',null]]){
   const f=e=>{requests.push({type:req,detail:e.detail});if(ack)window.dispatchEvent(new CustomEvent(ack,{detail:{id:e.detail.id}}));};window.addEventListener(req,f);listeners.push(()=>window.removeEventListener(req,f));
  }
  window.__tourFixture={ui,requests,destroy(){ui.destroy();host.remove();listeners.forEach(f=>f());},get progress(){return progress;}};
 });
 for(const kind of ['intro','stamp','fact','postcard']){
  const button=page.locator(`#tour-engine-fixture [data-story-action="${kind}"]`);await button.click();await button.click();
 }
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:phone-open',{detail:{app:'photo'}})));
 assert.equal(await page.locator('#tour-engine-fixture [data-story-action="event"]').isDisabled(),true);
 // These are transport fixtures, distinct from actual feature-package E2E.
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:phone-open',{detail:{app:'maps'}})));
 await page.locator('#tour-engine-fixture [data-story-action="event"]').click();
 assert.equal(await page.evaluate(()=>__tourFixture.progress.status),'done');
 row.stepRequests=await page.evaluate(()=>__tourFixture.requests);row.checks.push('all five tour step kinds (feature ACK fixtures)');
 await page.evaluate(()=>__tourFixture.destroy());
 // No disconnected lessons may remain reachable through the public guide.
 const legacy=await page.evaluate(()=>({moto:__hp.resident.practice('moto-ride'),keys:__hp.resident.practice('keys')}));
 assert.deepEqual(legacy,{moto:false,keys:false});row.checks.push('legacy moto-ride/keys disabled');
}
