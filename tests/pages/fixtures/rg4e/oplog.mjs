import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
export const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function recording({omitEmpty=true}={}){
 const ops=[],canvases=[];
 const normal=value=>value&&typeof value==='object'?Array.isArray(value)?value.map(normal):value.__gradient??value.__canvas??{width:value.width,height:value.height}:value;
 const canvas=()=>{
  const cv={width:0,height:0,__canvas:canvases.length},state={fillStyle:'#000000',strokeStyle:'#000000',font:'10px sans-serif',textAlign:'start',textBaseline:'alphabetic',lineWidth:1,globalAlpha:1},stack=[];
  let gradient=0;
  const ctx=new Proxy({}, {set(_t,k,v){state[k]=normal(v);return true;},get(_t,k){
   if(k==='canvas')return cv;
   if(k in state)return state[k];
   return (...args)=>{
    if(omitEmpty&&k==='fillText'&&args[0]==='')return;
    ops.push({canvas:cv.__canvas,call:k,args:args.map(normal),style:{...state}});
    if(k==='save')stack.push({...state});
    if(k==='restore'){const s=stack.pop();for(const key of Object.keys(state))delete state[key];Object.assign(state,s);}
    if(k==='measureText')return {width:41*[...args[0]].length,actualBoundingBoxAscent:26,actualBoundingBoxDescent:7};
    if(k==='createLinearGradient'||k==='createRadialGradient'){const id={__gradient:`${cv.__canvas}:${gradient++}`};return {...id,addColorStop(...v){ops.push({gradient:id.__gradient,call:'addColorStop',args:v});}};}
    if(k==='getImageData'||k==='createImageData'){const w=k==='getImageData'?args[2]:args[0],h=k==='getImageData'?args[3]:args[1];return {data:new Uint8ClampedArray(w*h*4),width:w,height:h};}
   };
  }});
  cv.getContext=()=>ctx;canvases.push(cv);return cv;
 };
 return {ops,canvas,doc:{createElement:tag=>{if(tag!=='canvas')throw Error('oplog element:'+tag);return canvas();}},summary:()=>({sha256:hash(ops),operations:ops.length,draws:ops.filter(o=>o.call==='fillText').length})};
}
async function internal(root,file,names){
 const filename=path.join(root,file),directory=path.dirname(filename);
 const source=fs.readFileSync(filename,'utf8').replace(/(\bfrom\s*|\bimport\s*)(['"])([^'"\n]+)\2/g,(all,start,quote,spec)=>{
  const resolved=spec==='three'?path.join(root,'lib/three.module.js'):spec.startsWith('three/addons/')?path.join(root,'lib/jsm',spec.slice(13)):spec.startsWith('.')?path.resolve(directory,spec):null;
  return resolved?start+quote+pathToFileURL(resolved).href+quote:all;
 });
 return import('data:text/javascript;base64,'+Buffer.from(source+'\nexport { '+names.join(',')+' };\n').toString('base64'));
}
export async function capture(root,{raw=null}={}){
 globalThis.document.documentElement??={lang:'vi'};
 globalThis.document.querySelectorAll??=()=>[];
 const load=file=>import(pathToFileURL(path.join(root,file)).href);
 const {contentTable}=await load('js/shared/ui_text.js');
 const read=name=>contentTable(JSON.parse(fs.readFileSync(path.join(root,'content/v2',name+'.json'),'utf8')),'content/v2/'+name+'.json');
 const tables=Object.fromEntries(['transit','transit_geo','world_v2','objects','events','economy','needs','world_copy'].map(n=>[n,read(n)]));
 const {createTransitLayers}=await load('js/v2/transit.js');
 const {buildBusGeometry}=await load('js/v2/vehicle_kit_transit.js');
 const {makeAtlas}=await internal(root,'js/v2/world_meshes.js',['makeAtlas']);
 const {drawAtlas}=await internal(root,'js/opera_banners.js',['drawAtlas']);
 const {eventPresentation,drawWorldMarkers,eventLabelRef}=await load('js/v2/street_events.js');
 const {objectLabel,objectLabelRef}=await load('js/v2/world_objects.js');
 const {prepareShopSigns,createSignPainter,signAtlasLayout}=await load('js/shopsign_atlas.js');
 const {SHOP_SIGNS}=await load('js/shopsigns.js');
 const {setLang}=await load('js/i18n.js');
 const cases={};
 const record=(name,fn)=>{const r=recording();fn(r);cases[name]=r.summary();raw?.(name,r.ops);};
 for(const lng of ['vi','en'])for(const large of [false,true])record(`transit-${lng}-${large?'large':'small'}`,r=>{
  const layers=createTransitLayers(tables,()=>lng),draw={ctx:r.canvas().getContext('2d'),width:1800,height:1400,project:(x,z)=>[900+x/5,700+z/5],large};
  layers.bus.draw(draw);layers.ferry.draw(draw);
 });
 for(const tier of [1,3])record(`world-atlas-T${tier}`,r=>makeAtlas(tables,tier,r.doc).dispose());
 for(const profile of ['T0','T1','T2','T3','far'])record(`bus-${profile}`,r=>{
  const bus=buildBusGeometry({profile,route:'01'}),handles=[];
  for(const route of tables.transit_geo.routes)for(const destination of ['',...tables.transit_geo.routes.map(v=>v.name.vi)]){
   const display=bus.userData.resources.createDisplay({doc:r.doc,routeNumber:route.id,destination});if(display)handles.push(display);
  }
  for(const display of handles){display.update();display.update({routeNumber:'02'});display.update({destination:tables.transit_geo.routes[2].name.vi});}
  handles.forEach(h=>h.dispose());bus.dispose();
 });
 for(const lng of ['vi','en']){
  if(typeof setLang==='function')setLang(lng);
  record(`markers-events-${lng}`,r=>{
   const rows=[];
   for(const table of ['copy','events']){
    const variants=table==='copy'?tables.world_copy.variants:tables.events.variants;
    for(const [i,v]of variants.entries())rows.push({id:table+':'+i,x:80+(i%12)*130,z:80+Math.floor(i/12)*100,label:v.lead[lng]||v.lead.vi,labelRef:{table,key:['variants',i,'lead']}});
   }
   for(const [i,row]of tables.events.rows.entries())rows.push({id:'title:'+i,x:80+(i%12)*130,z:650,label:row.title[lng],labelRef:{table:'events',key:['rows',i,'title']}});
   drawWorldMarkers(rows,{ctx:r.canvas().getContext('2d'),large:true,width:1800,height:1000,project:(x,z)=>[x,z]},{shape:'diamond',pulse:true,realNow:250});
  });
  record(`markers-objects-${lng}`,r=>{
   const pair={tea_stall:['tea','title'],vending:['vending','title'],public_tap:['tap','title'],ward_board:['wardBoard','title'],fuel:['fuel','pump']};
   const rows=tables.objects.rows.map((v,i)=>({id:v.id,x:80+i*150,z:80,label:objectLabel(tables,v.id),labelRef:objectLabelRef?.(tables,v.id)??(pair[v.id]?{table:'copy',key:['ui',...pair[v.id]]}:{table:'objects',key:['rows',i,'name']})}));
   drawWorldMarkers(rows,{ctx:r.canvas().getContext('2d'),large:true,width:1800,height:400,project:(x,z)=>[x,z]});
  });
 }
 if(typeof setLang==='function')setLang('vi');
 record('opera',r=>drawAtlas(r.canvas().getContext('2d')));
 for(const tier of [1,3])record(`shopsigns-T${tier}`,r=>{
  const signs=prepareShopSigns(SHOP_SIGNS,null,()=>null,()=>true,()=>0),paint=createSignPainter(signAtlasLayout(tier),signs,r.canvas());
  for(let i=0;i<signs.length;i++)paint(i);
 });
 return {measureText:'41 * [...s].length',normalization:'Only empty fillText calls omitted (destination absent).',cases};
}
