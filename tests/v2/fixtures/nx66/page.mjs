import { createFoodHud, foodLayout } from '/js/jobs4/food/hud.js';
import { createV2Kit } from '/js/ui/v2kit.js';
import { cookingModel } from './model.mjs';

const [look,economy]=await Promise.all(['/content/v2/jobs_food_look.json','/content/v2/economy.json'].map(async url=>{
  const response=await fetch(url);if(!response.ok)throw Error(url+': '+response.status);return response.json();
}));
const root=document.querySelector('#host'),kit=createV2Kit({doc:document,tables:{economy},lang:'vi',tier:1});
const intents=[],hud=createFoodHud({root,look,profile:'T1',kit,clock:{now:()=>1000},onAction:i=>intents.push(i)});
if(!hud.ok)throw Error(hud.code);
hud.setState(cookingModel(look));

const result={measurements:[],stable:[],checks:[],errors:[],resizeEvents:0};
const onResize=()=>{result.resizeEvents++;};window.addEventListener('resize',onResize);
let now=1000,styleWrites=0,hostReads=0;
const realBounds=root.getBoundingClientRect.bind(root);
root.getBoundingClientRect=()=>{hostReads++;return realBounds();};
// Count attempted writes, including assignments that repeat the same value.
const proto=CSSStyleDeclaration.prototype,saved=[];
for(const [key,descriptor] of Object.entries(Object.getOwnPropertyDescriptors(proto)))if(descriptor.set&&descriptor.configurable){
  saved.push([key,descriptor]);Object.defineProperty(proto,key,{...descriptor,set(value){styleWrites++;descriptor.set.call(this,value);}});
}
for(const key of ['setProperty','removeProperty']){
  const descriptor=Object.getOwnPropertyDescriptor(proto,key),original=proto[key];saved.push([key,descriptor]);
  Object.defineProperty(proto,key,{...descriptor,value:function(...args){styleWrites++;return original.apply(this,args);}});
}
function check(ok,message){result.checks.push({message,ok:!!ok});if(!ok)result.errors.push(message);}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function stable(label){
  const before=hud.layout,writes=styleWrites,reads=hostReads;let same=true;
  for(let i=0;i<10;i++){hud.update(++now);same&&=hud.layout===before;}
  const row={label,layoutIdentity:same,styleWrites:styleWrites-writes,hostReads:hostReads-reads,nullLayout:hud.layout===null};result.stable.push(row);
  check(same&&row.styleWrites===0&&row.hostReads===10,label+': stable identity, zero writes, one measurement per update');
}
function measure(label){
  const b=realBounds(),expected=foodLayout({width:b.width,height:b.height,leftHanded:hud.state.accessibility.leftHanded,jobId:hud.state.jobId,look});
  check(equal(hud.layout,expected),label+': layout matches foodLayout');
  const sample={label,host:{width:b.width,height:b.height},jobId:hud.state.jobId,leftHanded:hud.state.accessibility.leftHanded,layout:hud.layout,elements:[]};
  if(expected){
    const entries=['rail','gauges','work','tabs','hint','job','quality','timer','leave'].map(key=>[key,hud.element.querySelector('.food-'+key),expected[key]]);
    for(const c of hud.state.controls.filter(c=>c.id.startsWith('R')))entries.push([c.id,hud.element.querySelector(`[data-food-control="${c.id}"]`),expected.controls[c.id]]);
    for(const [key,el,r] of entries){
      const actual=el.getBoundingClientRect(),css=getComputedStyle(el),visible=css.display!=='none';
      const rect={x:actual.left-b.left,y:actual.top-b.top,w:actual.width,h:actual.height};
      sample.elements.push({key,expected:r,rect,visible,inline:{left:el.style.left,top:el.style.top,width:el.style.width,height:el.style.height},minWidth:css.minWidth,minHeight:css.minHeight});
      const close=(x,y)=>Math.abs(x-y)<=0.06;
      check(close(parseFloat(el.style.left),r.x)&&close(parseFloat(el.style.top),r.y)&&close(parseFloat(el.style.width),r.w),label+': '+key+' inline position');
      if(key==='quality')check(el.style.height==='auto',label+': quality retains content height');
      else check(close(parseFloat(el.style.height),r.h),label+': '+key+' inline height');
      if(visible){
        check(close(rect.x,r.x)&&close(rect.y,r.y)&&close(rect.w,Math.max(r.w,parseFloat(css.minWidth)||0)),label+': '+key+' live position and width');
        if(key!=='quality')check(close(rect.h,Math.max(r.h,parseFloat(css.minHeight)||0)),label+': '+key+' live height with existing CSS minimum');
      }
      if(key.startsWith('R'))check(rect.w>=44&&rect.h>=44,label+': '+key+' hit target');
    }
  }
  result.measurements.push(sample);
}
function bounds(width,height,label){
  const events=result.resizeEvents,reads=hostReads;root.style.width=width+'px';root.style.height=height+'px';hud.update(++now);
  check(hostReads-reads===1,label+': changed update measures once');check(result.resizeEvents===events,label+': no window resize event');measure(label);
}
function run(){
  try{
    const focused=hud.element.querySelector('[data-food-control="R1"]');focused.focus();const controls=[...hud.element.querySelectorAll('.food-control')];
    measure('portrait initial');stable('portrait initial');
    for(const [w,h,label] of [[390,600,'fixed width shorter'],[390,540,'collapsed portrait'],[390,844,'expanded portrait'],[450,844,'width only'],[844,390,'landscape'],[390,390,'portrait boundary'],[391,390,'landscape boundary'],[999,600,'below pc width'],[1000,600,'pc boundary'],[1000,599,'below pc height'],[1280,720,'pc'],[390,0,'zero height'],[0,0,'zero host'],[390,844,'zero to valid']]){
      bounds(w,h,label);stable(label);check(document.activeElement===focused,label+': focused control retained');
      check(controls.every((el,i)=>hud.element.querySelectorAll('.food-control')[i]===el),label+': controls retain identity');
    }
    for(const jobId of Object.keys(look.jobs))for(const leftHanded of [true,false]){
      hud.setState(cookingModel(look,{jobId,accessibility:{leftHanded}}));
      check(document.activeElement===focused,jobId+': focus retained through job/hand change');
      for(const [w,h] of [[390,600],[390,540],[844,390],[1280,720]]){const label=jobId+' '+(leftHanded?'left':'right')+' '+w+'x'+h;bounds(w,h,label);stable(label);}
    }
    bounds(390,844,'restore portrait');
    const initial=cookingModel(look);initial.controls=initial.controls.filter(c=>c.id!=='R2');hud.setState(initial);const before=hud.layout;
    hud.setState(cookingModel(look));check(hud.layout!==before,'setState recomputes at unchanged dimensions');measure('new control at unchanged dimensions');
    const previous=hud.layout,reads=hostReads;window.dispatchEvent(Object.assign(new Event('resize'),{width:1,height:1}));
    check(hud.layout!==previous&&hostReads-reads===1,'window event recomputes using one host measurement');measure('explicit window event');stable('after explicit event');
    const actions=intents.length;focused.click();check(intents.length===actions+1,'one click has one handler after all resizes');
    const secondRoot=document.createElement('div');secondRoot.style.cssText='position:relative;width:390px;height:600px';document.body.append(secondRoot);
    const second=createFoodHud({root:secondRoot,look,profile:'T1',kit,clock:{now:()=>1000}});second.setState(cookingModel(look));
    const links=()=>document.querySelectorAll('link[data-food-css]');const link=links()[0];check(links().length===1,'two HUDs share one stylesheet');
    hud.dispose();check(links().length===1&&links()[0]===link,'stylesheet survives first HUD release');second.update(++now);second.dispose();secondRoot.remove();
    check(links().length===0,'stylesheet released with last HUD');
    check(document.querySelectorAll('canvas').length===0,'fixture has no renderer canvas');
  }catch(error){result.errors.push(error.stack||String(error));}
  finally{
    hud.dispose();window.removeEventListener('resize',onResize);
    for(const [key,descriptor] of saved)Object.defineProperty(proto,key,descriptor);
    root.getBoundingClientRect=realBounds;
  }
  result.ok=result.errors.length===0;return result;
}
window.nx66={run,result};
