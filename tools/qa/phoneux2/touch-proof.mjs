import assert from 'node:assert/strict';

const upgrades={quest:['jobs4','so'],contact:['npc-contacts'],more:['shop4','fleet','house','album','rep','origin']};
function inspect(){
  const host=document.getElementById('phone'),screen=document.getElementById('phoneScreen');
  const rect=el=>{const {x,y,width,height,right,bottom}=el.getBoundingClientRect();return {x,y,width,height,right,bottom};};
  const visible=el=>el?.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})&&el.getBoundingClientRect().width>0;
  const joy=document.getElementById('joystick');
  const buttons=[...host.querySelectorAll('button,a[href],summary,select,input:not([type=hidden]),textarea,[role=button]')].filter(visible);
  const targets=buttons.map(b=>b.matches('input[type=radio],input[type=checkbox]')?b.labels?.[0]||b:b);
  const undersize=targets.filter(b=>b.offsetWidth<48||b.offsetHeight<48).map(b=>[b.id||b.className,b.offsetWidth,b.offsetHeight]);
  const scrolls=[host,screen,document.getElementById('phoneHome'),...host.querySelectorAll('*')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1&&visible(e));
  const overflow=[...new Set(scrolls)].filter(e=>[host,screen,document.getElementById('phoneHome')].includes(e)||['auto','scroll'].includes(getComputedStyle(e).overflowX)).map(e=>e.id||e.className);
  return {tab:host.querySelector('.phoneSection[aria-selected=true]')?.dataset.section,detent:host.dataset.detent,
    phone:rect(host),joystick:rect(joy),stickVisible:visible(joy),actionsVisible:['btnJumpT','ctxBtn','btnRideT'].some(id=>visible(document.getElementById(id))),
    camera:{x:__hp.camera.view?.offsetX||0,y:__hp.camera.view?.offsetY||0},app:!screen.hidden,
    overflow,
    back:rect(document.getElementById('phoneBack')),close:rect(document.getElementById('phoneClose')),tabs:[...host.querySelectorAll('.phoneSection')].map(rect),undersize};
}
async function swipe(cdp,start,end){
  const point=(x,y)=>[{x,y,radiusX:4,radiusY:4,force:.6}];
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(...start)});
  for(let i=1;i<=8;i++){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:point(...start.map((v,j)=>v+(end[j]-v)*i/8))});
    await new Promise(resolve=>setTimeout(resolve,24));
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}

export async function checkTouch({page,context,press,width,height,shot,run}){
  const portrait=width<height,cdp=await context.newCDPSession(page),host=page.locator('#phone');
  const root=async id=>{await press('#phone-section-'+id);await page.waitForFunction(id=>document.querySelector('.phoneSection[aria-selected=true]')?.dataset.section===id,id);};
  const record=async(name,app=false)=>{
    const state=await page.evaluate(inspect);run.checks[name]=state;
    if(state.overflow.length||state.undersize.length)run.fitErrors.push({name,overflow:state.overflow,small:state.undersize});
    assert.equal(state.app,app,name);assert.ok(state.close.width>=52&&state.close.height>=52);
    assert.ok(state.tabs.every(r=>r.height>=64&&r.width>=48));
    assert.equal(state.stickVisible,state.detent==='half',name+' joystick');assert.equal(state.actionsVisible,false);
    if(app)assert.ok(state.back.width>=48&&state.back.height>=48&&state.back.x<=state.phone.x+20);
    return state;
  };
  run.checks={};run.fitErrors=[];
  run.safeComputed=await host.evaluate(el=>Object.fromEntries(['top','right','bottom','left'].map(k=>[k,getComputedStyle(el).getPropertyValue('--phone-safe-'+k).trim()])));
  const half=await record('open');assert.equal(half.tab,'map');assert.equal(half.detent,'half');
  assert.equal(await page.locator('#phoneDetents').count(),0);
  if(portrait){assert.equal(half.phone.height,height/2);assert.equal(half.camera.y,height/4);assert.ok(half.joystick.bottom<=half.phone.y);assert.ok(half.tabs[0].y>half.phone.y+height*.3);}
  else{assert.equal(half.phone.width,360);assert.equal(half.phone.height,height);assert.equal(half.camera.x,180);assert.ok(half.tabs[0].y<80);}
  assert.ok(half.stickVisible);assert.ok(!half.actionsVisible);
  const centre=[half.joystick.x+half.joystick.width/2,half.joystick.y+half.joystick.height/2];
  const pos=()=>page.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
  const from=await pos();await swipe(cdp,centre,[centre[0]+24,centre[1]-54]);const to=await pos();run.walkMetres=Math.hypot(to.x-from.x,to.z-from.z);assert.ok(run.walkMetres>.02,'joystick moves the real player');
  const primary=[['map','maps'],['quest','tour-stamps'],['contact','messages'],['more','wallet']];
  for(const [theme,hour] of [['day',12],['night',22]]){
    await page.evaluate(({theme,hour})=>{__hp.setTime(hour/24);hp3dTheme.setMode(theme);},{theme,hour});
    for(const [tab,id] of primary){
      await root(tab);await shot(theme+'-'+tab);await record(theme+'-'+tab);
      await press('#phoneHome [data-app="'+id+'"]');await page.waitForSelector('#phoneScreen:not([hidden])');await page.waitForTimeout(250);
      assert.equal((await record(theme+'-'+id,true)).tab,tab);await shot(theme+'-'+id);
      if(tab==='map')await page.goBack({waitUntil:'commit'});else await press('#phoneBack');
      await page.waitForSelector('#phoneHome:not([hidden])');assert.equal((await page.evaluate(inspect)).tab,tab);
    }
  }
  // Every registered solo app uses the production mounting path on a narrow body.
  run.apps={};
  for(const [tab] of primary){
    await root(tab);
    for(const id of upgrades[tab]||[])assert.equal(await page.locator('#phoneHome [data-app="'+id+'"]').count(),0);
    const ids=await page.locator('#phoneHome [data-app]').evaluateAll(bs=>bs.filter(b=>!b.disabled&&!['chat','feedback'].includes(b.dataset.app)).map(b=>b.dataset.app));
    for(const id of ids){
      await press('#phoneHome [data-app="'+id+'"]');
      if(id==='photo'){
        await page.waitForSelector('.u3-photo4:not([hidden])');
        await page.keyboard.press('Escape');await page.waitForSelector('.u3-photo4',{state:'hidden'});
        run.apps.photo={externalCamera:true,overflow:[],undersize:[]};await press('#phoneLauncher');await root(tab);continue;
      }
      await page.waitForSelector('#phoneScreen:not([hidden])');await page.waitForTimeout(180);
      const state=await page.evaluate(inspect);run.apps[id]={tab:state.tab,overflow:state.overflow,undersize:state.undersize};
      await root(tab);
    }
  }
  await root('contact');run.offlineLocks=await page.locator('#phoneHome button:disabled').evaluateAll(bs=>bs.map(b=>b.dataset.app));assert.ok(['calls','groups','club'].every(id=>run.offlineLocks.includes(id)));
  await page.evaluate(async()=>(await import('/js/phone/registry.js')).notify({app:'messages',title:'Tin nhắn'}));
  await press('#phoneHome .phoneNotice');assert.equal((await page.evaluate(inspect)).tab,'contact');assert.ok((await page.evaluate(inspect)).app);
  await root('map');await page.keyboard.press('m');await page.waitForSelector('#phoneScreen #map2:not([hidden])');assert.equal((await page.evaluate(inspect)).tab,'map');
  await page.keyboard.press('Escape');await page.waitForSelector('#phoneHome:not([hidden])');
  await press('#phoneHome [data-app="maps"]');
  const appBar=await page.locator('.phoneAppHeader .phoneHeading').boundingBox();
  await swipe(cdp,[appBar.x+10,appBar.y+appBar.height/2],[appBar.x+110,appBar.y+appBar.height/2]);
  await page.waitForSelector('#phoneHome:not([hidden])');assert.equal((await page.evaluate(inspect)).tab,'map');
  if(portrait){
    await press('#phoneTrayHandle');await page.waitForTimeout(260);assert.equal((await page.evaluate(inspect)).detent,'full');
    await press('#phoneTrayHandle');await page.waitForTimeout(260);assert.equal((await page.evaluate(inspect)).detent,'half');
    await swipe(cdp,[width/2,height/2+20],[width/2,height/2-135]);await page.waitForTimeout(260);
    await page.waitForFunction(top=>Math.abs(document.getElementById('phone').getBoundingClientRect().top-top)<.01,run.safe.top,{timeout:5000});
    const full=await record('full');assert.equal(full.detent,'full');assert.equal(full.phone.y,run.safe.top);assert.ok(!full.stickVisible);await shot('full-night');
    await page.evaluate(async()=>(await import('/js/ui.js')).toast('Thông báo',900,{priority:'safety'}));
    const toast=page.locator('[data-nq-notice="true"][data-hud-priority="100"][data-nq-notice-held="false"]').first();
    await toast.waitFor({state:'visible'});
    run.toast=await toast.evaluate(el=>{
      const r=el.getBoundingClientRect(),prior=el.style.pointerEvents;
      // The notice lets touches through. Hit-test its paint order for this frame.
      el.style.setProperty('pointer-events','auto','important');
      const onTop=el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      el.style.pointerEvents=prior;
      return {top:r.top,onTop};
    });
    assert.ok(run.toast.top<run.safe.top+40&&run.toast.onTop);await shot('toast-top');
    await toast.waitFor({state:'hidden'});
    const y=full.phone.y+22;await swipe(cdp,[width/2,y],[width/2,height-10]);
  }else{
    const header=await page.locator('.phoneTrayHomeHeader').boundingBox();
    await swipe(cdp,[header.x+30,header.y+25],[header.x+150,header.y+26]);
  }
  await host.waitFor({state:'hidden'});await shot('closed');
  await page.keyboard.press('m');await page.waitForSelector('#phoneScreen #map2:not([hidden])');
  assert.equal((await page.evaluate(inspect)).tab,'map');
  await page.goBack({waitUntil:'commit'});await page.waitForSelector('#phoneHome:not([hidden])');
  await page.goBack({waitUntil:'commit'});await host.waitFor({state:'hidden'});
  await page.emulateMedia({reducedMotion:'reduce'});await press('#phoneLauncher');
  assert.equal(await host.evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await press('#phoneClose');await host.waitFor({state:'hidden'});
  assert.ok(await page.locator('#btnJumpT').isVisible());assert.ok(await page.locator('#joystick').isVisible());
  assert.deepEqual(run.fitErrors,[]);
  assert.ok(Object.values(run.apps).every(s=>!s.overflow.length&&!s.undersize.length),'app size sweep: '+JSON.stringify(Object.entries(run.apps).filter(([,s])=>s.overflow.length||s.undersize.length)));
}

export async function checkV2({page,press,run}){
  run.apps={};
  const available=await page.evaluate(async()=>(await import('/js/phone/registry.js')).visiblePhoneApps(true).map(app=>app.id));
  for(const [tab,ids] of Object.entries(upgrades)){
    await press('#phone-section-'+tab);
    for(const id of ids){
      const entry=page.locator('#phoneHome [data-app="'+id+'"]');
      assert.equal(await entry.isDisabled(),!available.includes(id),id+' solo availability');
      if(!available.includes(id)){run.apps[id]={tab,locked:true};continue;}
      await entry.tap();await page.waitForSelector('#phoneScreen [data-app="'+id+'"]');
      await page.waitForTimeout(300);const s=await page.evaluate(inspect);
      run.apps[id]={tab:s.tab,overflow:s.overflow,undersize:s.undersize};
      assert.equal(s.tab,tab);await press('#phone-section-'+tab);
    }
  }
  assert.ok(Object.values(run.apps).every(r=>r.locked||(!r.overflow.length&&!r.undersize.length)),JSON.stringify(run.apps));
}
