// Controlled adapter data; every view, shell, validator and command builder is production code.
import {registerTalentPhone} from '../../../../js/talent/ui/index.js';
import {validateCatalog,validateSnapshot,SOLO_KEY,commandBody} from '../../../../js/talent/ui/model.js';
import * as phone from '../../../../js/phone/registry.js';
import {text} from '../../../../js/talent/ui/strings.js';
import {describeEffect} from '../../../../js/talent/ui/effects.js';
import {v2EffectText} from '../../../../js/shared/talent/v2.js';
import {loadV2Story} from '../../../../js/v2/story_content.js';
import {TIER,GPU_NAME} from '../../../../js/device.js';

export const rows=[
 {id:'free',group:'free',availability:true,fee:30000,quote:'free',v2:true},
 {id:'paid',group:'paid',availability:false,fee:46250,quote:'paid',v2:true},
 {id:'paid-zero',group:'paid',availability:false,fee:0,quote:'paid',v2:true},
 {id:'unavailable-flag',group:'unavailable',availability:'true',fee:30000,quote:'unavailable',v2:false},
 {id:'unavailable-fee',group:'unavailable',availability:false,fee:'30000',quote:'unavailable',v2:true},
 {id:'unavailable-missing',group:'unavailable',availability:false,quote:'unavailable',v2:true},
 {id:'soloV2',group:'solo',availability:true,fee:30000,quote:'local',v2:true,solo:true},
 {id:'soloLegacy',group:'solo',availability:false,fee:30000,quote:'local',v2:false,solo:true},
 {id:'legacy',group:'legacy',fee:54321,quote:'paid',v2:false},
 {id:'legacy-unavailable',group:'unavailable',fee:-1,quote:'unavailable',v2:false},
];

export const snapshot=(extra={})=>({apiVersion:1,catalogVersion:'talent-1',revision:7,serverNow:1794300000000,
 level:20,xp:17200,xpTotal:17200,mastery:0,masteryRewards:[],nextXp:null,earnedPoints:20,spentPoints:1,
 unlockedBranches:['trade','drive','craft','social','river','heritage','sport','arts'],nodes:['trade.t1'],
 milestones:[1,2,3,4,5,6].map(n=>`story.${n}.3.claimed`),primaryRole:null,showRoleIcon:true,
 daily:{vnDay:'2026-11-10',xp:0,eligibleSeconds:0},rank:{},groupXpBonusPct:0,groupXpBonusUntil:null,
 respec:{fee:30000,lastAppliedAt:null},...extra});

export async function boot({id,lang,touch}){
 const row=rows.find(row=>row.id===id);if(!row)throw Error('unknown fixture');
 document.documentElement.lang=lang;
 Object.assign(document.documentElement.dataset,{theme:'day',glass:'solid',motion:'full'});
 const response=await fetch('/phaseD/talent/impl/UI/catalog.fixture.json');
 if(!response.ok)throw Error('catalog unavailable');
 const catalog=validateCatalog(await response.json());
 if(catalog.nodes.length!==40)throw Error('catalog count');
 let state=snapshot({respec:{...(Object.hasOwn(row,'fee')?{fee:row.fee}:{}),lastAppliedAt:null},
  ...(Object.hasOwn(row,'availability')?{freeRespecAvailable:row.availability}:{})});
 validateSnapshot(state);
 const trace=[],events=[],pending=[],bodies=[],writes=[],reads=[],overrides=[];
 const storageData=new Map([[SOLO_KEY,JSON.stringify(state)]]);
 const storage={getItem(key){reads.push(key);return storageData.get(key)??null;},
  setItem(key,value){writes.push({key,value});storageData.set(key,value);}};
 const talents={
  async catalog(){trace.push({op:'catalog'});return structuredClone(catalog);},
  async state(){trace.push({op:'state',revision:state.revision});return structuredClone(state);},
  command(body){
   const bodyIdentity=bodies.indexOf(body);bodies.push(body);
   trace.push({op:'command',body:structuredClone(body),sameObjectAs:bodyIdentity<0?null:bodyIdentity});
   return new Promise(resolve=>pending.push({body,resolve}));
  },
 };
 const game={tier:TIER,isTouch:()=>touch,pState:{},net:{online:!row.solo,hudIdentity:()=>({playerId:'qa-local-fixture'})},
  v2:{getV2Enabled:()=>row.v2}};
 if(row.solo&&row.v2){const content={};await loadV2Story({content});game.quest3Content=content;}
 phone.initPhone({game});
 const stop=registerTalentPhone(phone.registerPhoneApp,{talents,soloCatalog:catalog,storage,
  describeEffect(effect,context){overrides.push({effect:effect.key,node:context.node.id});return describeEffect(effect,lang);}});
 window.addEventListener('hp3d:talent-state',event=>events.push(structuredClone(event.detail)));
 const open=()=>phone.openPhone('talents',{branchId:'trade',nodeId:'trade.t1'});
 open();
 const settle=async()=>{for(let n=0;n<200;n++){
  const app=document.querySelector('.talent-app');
  if(app?.getAttribute('aria-busy')==='false'&&app.querySelector('.talent-summary'))return;
  await new Promise(resolve=>setTimeout(resolve,10));
 }throw Error('real talent mount did not settle: '+document.querySelector('#phoneScreen')?.textContent);};
 await settle();await document.fonts.ready;
 window.nxjd={row,lang,catalog,trace,events,writes,reads,overrides,storageData,game,
  text:key=>text(lang,key),settle,open,close:()=>phone.closePhone(),
  dispose(){phone.closePhone();stop();trace.push({op:'dispose'});},
  update(extra){state=validateSnapshot({...state,...extra});trace.push({op:'fixture-update',revision:state.revision,quote:state.freeRespecAvailable,fee:state.respec?.fee});},
  reply(kind){
   const request=pending.shift();if(!request)throw Error('no pending adapter command');
   let result;
   if(kind==='success'){
    state=validateSnapshot({...state,revision:request.body.expectedRevision+1,nodes:[...request.body.nodes],
     spentPoints:request.body.nodes.reduce((sum,id)=>sum+catalog.nodes.find(node=>node.id===id).cost,0),freeRespecAvailable:false});
    result={ok:true,reqId:request.body.reqId,snapshot:structuredClone(state)};
   }else result={ok:false,code:kind};
   trace.push({op:'reply',result:structuredClone(result)});request.resolve(result);
  },
  expectedCommand(body){return commandBody(snapshot({revision:body.expectedRevision}),'respec_apply',
   {nodes:['trade.t1','trade.t2'],primaryRole:null},body.reqId);},
  inspect(){return {row,commands:trace.filter(item=>item.op==='command'),trace,events,writes,reads,
   overrideCalls:overrides.length,status:document.querySelector('.talent-status')?.textContent,
   bodyIdentity:bodies.length>1&&bodies[0]===bodies[1],gpu:GPU_NAME,tier:TIER};},
 };
 return {catalogNodes:catalog.nodes.length,gpu:GPU_NAME,tier:TIER,row};
}

const rect=r=>({x:r.x,y:r.y,left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height});
export function measurement(selector){
 const element=typeof selector==='string'?document.querySelector(selector):selector;
 if(!element)return {missing:true,selector};
 const r=element.getBoundingClientRect(),v=visualViewport;
 const viewport={offsetLeft:v?.offsetLeft??0,offsetTop:v?.offsetTop??0,width:v?.width??innerWidth,height:v?.height??innerHeight,scale:v?.scale??1};
 const clips=[];
 for(let ancestor=element.parentElement;ancestor;ancestor=ancestor.parentElement){
  const style=getComputedStyle(ancestor),clipX=/(auto|scroll|hidden|clip)/.test(style.overflowX),clipY=/(auto|scroll|hidden|clip)/.test(style.overflowY);
  if(clipX||clipY){const a=ancestor.getBoundingClientRect();clips.push({tag:ancestor.tagName,id:ancestor.id,className:ancestor.className,
   clipX,clipY,rect:{left:a.left+ancestor.clientLeft,top:a.top+ancestor.clientTop,
    right:a.left+ancestor.clientLeft+ancestor.clientWidth,bottom:a.top+ancestor.clientTop+ancestor.clientHeight},
   scrollTop:ancestor.scrollTop,scrollLeft:ancestor.scrollLeft,scrollHeight:ancestor.scrollHeight,clientHeight:ancestor.clientHeight});}
 }
 const inset=Math.min(3,r.width/4,r.height/4);
 // Cardinal interior points cover the target's edges without sampling the
 // deliberately transparent corners of pill/circle controls.
 const cx=r.left+r.width/2,cy=r.top+r.height/2;
 const points=[[cx,cy],[r.left+inset,cy],[r.right-inset,cy],[cx,r.top+inset],[cx,r.bottom-inset]];
 const style=getComputedStyle(element);
 return {selector:typeof selector==='string'?selector:element.tagName,rect:rect(r),viewport,clips,
  rendered:style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)>0&&element.getClientRects().length>0,
  disabled:!!element.disabled,focused:document.activeElement===element,text:element.textContent,
  hitTests:points.map(([x,y])=>{const hit=document.elementFromPoint(x,y);return {x,y,within:hit===element||element.contains(hit),
   hit:hit?{tag:hit.tagName,id:hit.id,className:typeof hit.className==='string'?hit.className:null}:null};}),
  style:{font:style.font,color:style.color,background:style.backgroundColor},
  scroll:{documentWidth:document.documentElement.scrollWidth,innerWidth,bodyWidth:document.body.scrollWidth},
 };
}

// Scroll only real overflow owners. No layout/style changes, proxy elements or DOM replacement.
function revealRange(range,parent){
 for(let ancestor=parent;ancestor;ancestor=ancestor.parentElement){
  const style=getComputedStyle(ancestor);
  if(!/(auto|scroll)/.test(style.overflowY)||ancestor.scrollHeight<=ancestor.clientHeight)continue;
  const r=range.getBoundingClientRect(),a=ancestor.getBoundingClientRect();
  ancestor.scrollTop+=r.top-(a.top+ancestor.clientTop)-(ancestor.clientHeight-r.height)/2;
 }
}
export function readParagraph(selector){
 const paragraph=document.querySelector(selector);if(!paragraph)return {pass:false,missing:true};
 const walker=document.createTreeWalker(paragraph,NodeFilter.SHOW_TEXT),samples=[],failures=[];
 let node;
 while((node=walker.nextNode()))for(let i=0;i<node.length;i++){
  if(!node.data[i].trim())continue;
  const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+1);
  revealRange(range,paragraph.parentElement);
  const r=range.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);
  const v=visualViewport,left=v?.offsetLeft??0,top=v?.offsetTop??0;
  let pass=r.width>0&&r.height>0&&r.left>=left-.5&&r.right<=left+(v?.width??innerWidth)+.5&&r.top>=top-.5&&r.bottom<=top+(v?.height??innerHeight)+.5&&paragraph.contains(hit);
  for(let a=paragraph.parentElement;a;a=a.parentElement){
   const style=getComputedStyle(a),b=a.getBoundingClientRect();
   if(/(auto|scroll|hidden|clip)/.test(style.overflowY))pass&&=r.top>=b.top+a.clientTop-.5&&r.bottom<=b.top+a.clientTop+a.clientHeight+.5;
   if(/(auto|scroll|hidden|clip)/.test(style.overflowX))pass&&=r.left>=b.left+a.clientLeft-.5&&r.right<=b.left+a.clientLeft+a.clientWidth+.5;
  }
  const sample={index:i,character:node.data[i],rect:rect(r),hit:hit?.tagName,pass};samples.push(sample);if(!pass)failures.push(sample);
 }
 const style=getComputedStyle(paragraph);
 return {text:paragraph.textContent,rect:rect(paragraph.getBoundingClientRect()),clientHeight:paragraph.clientHeight,scrollHeight:paragraph.scrollHeight,
  style:{display:style.display,flexShrink:style.flexShrink,minHeight:style.minHeight,lineHeight:style.lineHeight},
  characters:samples.length,samples,failures,pass:samples.length>0&&!failures.length};
}

export function detail(){
 const h=window.nxjd,panel=document.querySelector('.talent-detail');
 const id=document.querySelector('.talent-tree [aria-pressed="true"]')?.dataset.focus,node=h.catalog.nodes.find(node=>node.id===id);
 if(!panel||!node)return {pass:false,missing:true,id};
 const paragraphs=[...panel.querySelectorAll('p')].map(p=>p.textContent),expected=v2EffectText(id,h.lang);
 const expectedLegacy=[node.description[h.lang],...node.effects.map(effect=>describeEffect(effect,h.lang))];
 const effectTexts=[paragraphs[0],...paragraphs.slice(2)];
 const gate=`${h.text('gate')}: ${node.minLevel} / ${node.tier===1?h.text('branchGate'):h.text('chapter')+' '+({2:2,3:3,4:4,5:6}[node.tier])}`;
 return {id,name:panel.querySelector('h3')?.textContent,tier:panel.querySelector('.talent-tier')?.textContent,
  paragraphs,expected,expectedLegacy,gate,button:!!panel.querySelector('button'),
  pass:panel.querySelector('h3')?.textContent===node.name[h.lang]&&
   panel.querySelector('.talent-tier')?.textContent===`${h.lang==='vi'?'Bậc':'Tier'} ${node.tier}`&&
   !!panel.querySelector('button')&&paragraphs[1]===gate&&
   (h.row.v2?paragraphs.length===2&&paragraphs[0]===expected&&effectTexts.every(p=>!expectedLegacy.includes(p)):
    JSON.stringify(effectTexts)===JSON.stringify(expectedLegacy))};
}

export async function resources(){
 await document.fonts.ready;
 const families=['Be Vietnam Pro','Baloo 2','Saira Condensed'];
 const fonts=[];
 for(const family of families){
  await document.fonts.load(`700 16px "${family}"`,'Thiên phú ệ');
  fonts.push({family,loaded:document.fonts.check(`700 16px "${family}"`,'Thiên phú ệ')});
 }
 const spriteErrors=[],uses=[...document.querySelectorAll('#phone svg use')];
 for(const src of new Set(uses.map(use=>use.getAttribute('href').split('#')[0]))){
  const response=await fetch(src);if(!response.ok){spriteErrors.push({src,status:response.status});continue;}
  const doc=new DOMParser().parseFromString(await response.text(),'image/svg+xml');
  for(const use of uses.filter(use=>use.getAttribute('href').startsWith(src+'#'))){const id=use.getAttribute('href').split('#')[1];
   if(!doc.getElementById(id))spriteErrors.push({src,id});}
 }
 return {fonts,fontFaces:[...document.fonts].map(font=>({family:font.family,status:font.status})),spriteUses:uses.length,spriteErrors,
  styles:[...document.styleSheets].map(sheet=>sheet.href),images:[...document.images].map(image=>({src:image.src,loaded:image.complete&&image.naturalWidth>0}))};
}
