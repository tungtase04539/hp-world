// Runs in Chromium. Synchronous samples are diagnostic; update-frame samples gate.
export async function turnMatrix(page,{prefix='',revision='base',onShot=async()=>{}}={}){
 const rows=[],transients=[];
 const binding='__e9DomShot'+revision;await page.exposeFunction(binding,onShot);
 await page.goto('/e9-probe.html');await page.evaluate(async()=>{await document.fonts.load('600 16px "Be Vietnam Pro"');await document.fonts.ready;});
 for(const [width,height]of [[1280,720],[390,844],[844,390]]){
 await page.setViewportSize({width,height});
 for(const lang of ['vi','en'])for(const id of ['chess','xiangqi']){
 const result=await page.evaluate(async({prefix,lang,id,binding,revision})=>{
  window.__e9HUD?.dispose();document.documentElement.lang=lang;const {createBoardHUD}=await import(prefix+'/js/act3d/board-hud.js'),{copy}=await import(prefix+'/js/act3d/board-copy.js');
  const hud=createBoardHUD({lang,isTouch:()=>innerWidth<500||innerHeight<500}),game={id,started:false,nearSide:id==='chess'?'light':'red',farSide:id==='chess'?'dark':'black',labels:{near:{vi:id==='chess'?'Gỗ sáng':'Đỏ',en:id==='chess'?'Light wood':'Red'},far:{vi:'Ông cụ',en:'Elder'}},options:[],clocks:()=>({near:null,far:null})};window.__e9HUD=hud;window.__e9ProbeGame=game;
  const prefixText=copy('yourTurn',lang),steady=[],sync=[];
  const count=()=>[...hud.root.querySelectorAll('*')].filter(e=>!e.childElementCount&&e.textContent.startsWith(prefixText)&&!e.closest('[hidden]')&&!e.closest('.b3-sr')&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility==='visible'&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent,rect:{x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}}));
  function status(text,name){hud.status(text);sync.push({name,visible:count()});}
  function emit(turn,name){status(copy(turn==='near'?'yourTurn':'theirTurn',lang)+' · '+game.labels.near[lang],name);}
  const shot=name=>window[binding]({width:innerWidth,height:innerHeight,lang,id,name,revision});
  async function state(name,turn,phase='playing',result=null){hud.update(game,{turn,result},phase);await new Promise(requestAnimationFrame);const visible=count(),expected=turn==='near'&&!result&&phase==='playing'?1:0;steady.push({name,turn,phase,expected,visible,pass:visible.length===expected});await shot(name);}
  await state('choosing','far','choosing');game.started=true;emit('near','after start');await state('after start','near');emit('far','elder turn');await state('elder turn','far');emit('near','elder reply');await state('elder reply','near');status(lang==='vi'?'Thông báo riêng':'Separate notice','notice');await state('notice','near');emit('far','next turn');await state('notice then next turn','far');hud.thinking(true);sync.push({name:'thinking on',visible:count()});await state('thinking on','far');hud.thinking(false);emit('near','thinking off');await state('thinking off','near');
  const result={outcome:'win',reasonText:{vi:'Chiếu bí',en:'Checkmate'},moves:12};status(copy('win',lang),'result');await state('result','near','result',result);hud.showResult(result,true);steady.push({name:'result panel',expected:0,visible:count(),pass:count().length===0});await shot('result panel');hud.clearResult();game.nearSide=id==='chess'?'dark':'black';game.farSide=id==='chess'?'light':'red';game.labels.near={vi:id==='chess'?'Gỗ tối':'Đen',en:id==='chess'?'Dark wood':'Black'};game.started=false;emit('far','swap');await state('side swap choosing','far','choosing');game.started=true;await state('restart elder first','far');emit('near','swap reply');await state('elder reply after swap','near');
  return {steady,sync};
 },{prefix,lang,id,binding,revision});
 rows.push(...result.steady.map(r=>({revision,width,height,lang,id,...r})));transients.push(...result.sync.map(r=>({revision,width,height,lang,id,...r})));
 for(const [w,h]of [[390,844],[844,390],[1280,720]]){await page.setViewportSize({width:w,height:h});const r=await page.evaluate(async()=>{__e9HUD.update(__e9ProbeGame,{turn:'near',result:null},'playing');await new Promise(requestAnimationFrame);const p=document.documentElement.lang==='en'?'Your turn':'Lượt bạn',v=[...document.querySelectorAll('.board3d-hud *')].filter(e=>!e.childElementCount&&e.textContent.startsWith(p)&&!e.closest('[hidden],.b3-sr')&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility==='visible'&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0);return {expected:1,count:v.length,pass:v.length===1};});rows.push({revision,width:w,height:h,lang,id,name:'live resize',...r});}await page.setViewportSize({width,height});
 }}return {rows,transients,pass:rows.every(r=>r.pass)};
}
