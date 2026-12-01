import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {text,attribute,hidden,style,createMapGeometry} from '../js/map2/dom.js';

const source=fs.readFileSync(new URL('../js/map2/index.js',import.meta.url),'utf8');
function node(){
 let value='',isHidden=false,writes=0;const attrs=new Map(),classes=new Set(),css=new Map();
 return {
  get writes(){return writes;},get textContent(){return value;},set textContent(v){writes++;value=String(v);},
  get hidden(){return isHidden;},set hidden(v){writes++;isHidden=v;},
  getAttribute:k=>attrs.get(k)??null,setAttribute(k,v){writes++;attrs.set(k,String(v));},
  style:{setProperty(k,v){writes++;css.set(k,v);}},
  classList:{contains:k=>classes.has(k),toggle(k,v){writes++;v?classes.add(k):classes.delete(k);}},
  get clientWidth(){throw Error('synchronous clientWidth in map update');},
  get clientHeight(){throw Error('synchronous clientHeight in map update');},
  get offsetHeight(){throw Error('synchronous offsetHeight in map update');},
  getBoundingClientRect(){throw Error('synchronous bounding rect in map update');},
 };
}
test('stationary map: 120 production draws perform zero DOM writes after the first and no layout reads',()=>{
 assert.doesNotMatch(source.slice(source.indexOf('function mapLabel('),source.indexOf('function refreshPins(')),/\.(?:clientWidth|clientHeight|offsetWidth|offsetHeight|getBoundingClientRect|getComputedStyle)\b/,'all label/canvas/dynamic/sheet draw functions must avoid layout reads');
 const ids=Object.fromEntries(['map2Canvas','map2Info','map2PlaceOrder','map2PlaceKind','map2Scale','map2Distance','map2RouteAction','map2Modes'].map(k=>[k,node()]));
 ids.map2Scale.firstChild=node();ids.map2Scale.lastChild=node();
 const buttons=['walk','drive','boat'].map(mode=>Object.assign(node(),{dataset:{mode},querySelector:()=>node()}));
 ids.map2Modes.querySelectorAll=()=>buttons;
 const nodes=[...Object.values(ids),...buttons,ids.map2Scale.firstChild,ids.map2Scale.lastChild];
 const state={open:true,center:{x:0,z:0},metres:420,mode:'walk',speeds:{walk:1.4},layers:{}};
 let paints=0,width=390,height=740;
 const deps={state,$:id=>ids[id],mapGeometry:{get:()=>({width,height})},pos:()=>({x:0,z:0}),routeSpeed:()=>1.4,local:(vi)=>vi,modeOf:()=> 'walk',distanceToPolyline:()=>({remaining:120}),domText:text,domAttribute:attribute,domHidden:hidden,domStyle:style,fitCanvas:()=>({clearRect(){}}),drawBase(){paints++;},drawDynamic(){},TIER:2,LIMIT:1800,waterSD:()=>1,roadGraph:null,buildRoadGraph(){},ROADS_DT:[],route:()=>({metres:120}),waterGraph(){},SPEED:{walk:1.4},labelCount:0,labelPool:[],largeLabels:false};
 const region=source.slice(source.indexOf('function drawCanvas('),source.indexOf('function refreshPins('));
 const draw=Function(...Object.keys(deps),region+';return drawLarge;')(...Object.values(deps));
 draw();const initial=nodes.reduce((n,e)=>n+e.writes,0);
 for(let i=0;i<120;i++)draw();
 assert.equal(nodes.reduce((n,e)=>n+e.writes,0),initial,'identical map UI is a no-op');
 assert.equal(paints,121,'map canvas still paints every requested update');
 state.destination={label:'Nhà hát lớn',x:10,z:20};state.route={points:[[0,0],[10,20]]};draw();
 assert.equal(ids.map2Info.textContent,'Nhà hát lớn');assert.equal(ids.map2RouteAction.hidden,false);
 assert.match(ids.map2Distance.textContent,/120 m/);
 width=844;height=390;draw();assert.ok(paints>121,'resized map continues drawing');
});

test('pooled production labels: unchanged positions and semantics do not invalidate style',()=>{
 const pool=[],layer={append:n=>pool.push(n)},place={id:1,glyph:'stamp'};
 const deps={largeLabels:true,labelCount:0,labelPool:[],state:{},$:()=>layer,document:{createElement:tag=>Object.assign(node(),{tagName:tag.toUpperCase(),dataset:{},append(){},replaceChildren(){},remove(){}})},icon:()=>({}),local:vi=>vi,domText:text,domAttribute:attribute,domHidden:hidden,domStyle:style,showPlace(){}};
 const region=source.slice(source.indexOf('function mapLabel('),source.indexOf('function point('));
 const draw=Function(...Object.keys(deps),region+';return (...args)=>{labelCount=0;mapLabel(...args);};')(...Object.values(deps));
 draw('Nhà hát lớn',150,200,'point',place);const n=pool[0],first=n.writes;
 for(let i=0;i<120;i++)draw('Nhà hát lớn',150,200,'point',place);
 assert.equal(n.writes,first);draw('Nhà hát lớn',151,200,'point',place);
 assert.equal(n.writes,first+1,'moving a marker changes only its transform');
});

test('geometry uses delivered resize results, handles hidden/remounted canvases, and skips unchanged boxes',()=>{
 const previous=globalThis.ResizeObserver;let deliver,observed;globalThis.ResizeObserver=class{constructor(cb){deliver=cb;}observe(n){observed=n;}};
 try{
  let redraws=0;const sizes=createMapGeometry(()=>redraws++),canvas=node();sizes.observe(canvas);assert.equal(observed,canvas);
  assert.deepEqual(sizes.get(canvas),{width:0,height:0});
  const emit=(width,height)=>deliver([{target:canvas,contentRect:{width,height}}]);
  emit(389.6,740.4);assert.deepEqual(sizes.get(canvas),{width:390,height:740});
  emit(389.6,740.4);assert.equal(redraws,1);
  emit(0,0);emit(844,390);assert.equal(redraws,3);assert.deepEqual(sizes.get(canvas),{width:844,height:390});
 }finally{globalThis.ResizeObserver=previous;}
});

test('experience polling retains the DOM until visible data, language, or distance changes',()=>{
 let rebuilds=0,position={x:0,z:0},currentLang='vi';
 const box={replaceChildren(){rebuilds++;},append(){}};
 const spots=[{id:'near',kind:'cafe',x:10,z:0,name:{vi:'Quán gần',en:'Nearby cafe'}}];
 const state={layers:{experience:true},experienceKind:'all',experience:spots};
 const document={createElement:()=>({append(){},setAttribute(){}})};
 const region=source.slice(source.indexOf('function refreshExperienceList('),source.indexOf('function showExperience('));
 const refresh=Function('state','$','pos','document','local','EXPERIENCE_KINDS','showExperience',`let lang='vi';${region};return value=>{lang=value;refreshExperienceList();};`)(state,()=>box,()=>{if(!position)throw Error('world position is not initialized');return position;},document,vi=>vi,{},()=>{});
 refresh(currentLang);assert.equal(rebuilds,1);
 for(let i=0;i<12;i++)refresh(currentLang);assert.equal(rebuilds,1,'one minute of unchanged 5s polling');
 position={x:5,z:0};refresh(currentLang);assert.equal(rebuilds,2,'rounded distance changes');
 refresh('en');assert.equal(rebuilds,3,'language change');
 spots[0].name.en='Updated cafe';refresh('en');assert.equal(rebuilds,4,'catalog changes');
 state.layers.experience=false;refresh('en');assert.equal(rebuilds,5,'disabling clears rows');
 state.layers.experience=true;refresh('en');assert.equal(rebuilds,6,'enabling restores rows');
 state.experience=[];position=null;refresh('en');assert.equal(rebuilds,7,'empty catalog can render before the world position provider is initialized');
});
