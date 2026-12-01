// XD2 ingestion adapter. Input JSON is data: expressions are parsed, never executed.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const dir=x=>x instanceof URL?fileURLToPath(x):x;
const entries=Object.entries;
const literal=value=>({type:'choice',values:[value],weights:[1]});
const numeric=x=>typeof x==='string'&&/^-?\d+(\.\d+)?$/.test(x)?+x:x;
const choice=(obj)=>({type:'choice',values:entries(obj).map(([k])=>numeric(k)),weights:entries(obj).map(([,v])=>typeof v==='object'?v.w:v)});
const uniform=(min,max,q=.01)=>({type:'range',min,max,q});
export function linear(text){
 if(typeof text==='number')return {base:text,coef:{}};
 const s=text.replace(/\s/g,'').replace(/−/g,'-');const terms=s.match(/[+-]?[^+-]+/g)||[];let base=0;const coef={};
 if(terms.join('')!==s)throw Error('Invalid linear expression: '+text);
 for(let t of terms){let sign=1;if(t[0]==='-'){sign=-1;t=t.slice(1);}else if(t[0]==='+')t=t.slice(1);
  if(/^\d*\.?\d+$/.test(t)){base+=sign*+t;continue;}
  const m=t.match(/^(?:(\d*\.?\d+)\*)?([A-Za-z_]\w*)$/);if(!m)throw Error('Nonlinear or unknown expression: '+text);coef[m[2]]=(coef[m[2]]||0)+sign*+(m[1]||1);
 }return {base,coef};
}
const poisson=lambda=>{const weights=[Math.exp(-lambda)];for(let i=1;i<=48;i++)weights.push(weights[i-1]*lambda/i);weights[48]+=Math.max(0,1-weights.reduce((a,b)=>a+b,0));return weights;};
const metadata=new Set(['vi','en','note','era','share','w','scope','lod','night','placement','activity','partSchema']);
export function normalize(source, file, sha){
 const d=source,params={},sources={},unmapped=[];const family=d.family;const no=family.startsWith('tube_')?1:+(d.familyNo||d.familyIndex||d.id);const old=!!d.neighbourKeys;
 const add=(name,s,origin)=>{params[name]=s;sources[name]=origin;};
 const un=(field,reason,param=false)=>unmapped.push({field,reason,...(param?{param:true}:{})});
 function conv(s,origin){
  if(s==null||typeof s!=='object')return literal(s??null);
  if(typeof s.type==='string')return structuredClone(s);
  const t=typeof s.dist==='string'?s.dist:s.d;
  if(t==='choice')return {type:'choice',values:s.v,weights:s.w||s.v.map(()=>1)};
  if(t==='discrete')return s.from?choice(d.subtypes):choice(s.values);
  if(t==='w')return choice(s.v);
  if(['uniform','uni','u'].includes(t))return uniform(s.min??s.a??s.v[0],s.max??s.b??s.v[1],s.step||.01);
  if(['uniform_int','int'].includes(t)){
   const min=s.min??s.a,max=s.max??s.b;
   return s.w?{type:'choice',values:Array.from({length:max-min+1},(_,i)=>min+i),weights:s.w}:{type:'int',min,max};
  }
  if(t==='norm'||t==='n')return {type:'normal',mu:s.mu??s.v[0],sd:s.sd??s.v[1],min:s.a??s.v[2],max:s.b??s.v[3],q:.01};
  if(t==='beta')return {type:'beta',a:s.a,b:s.b,min:0,max:1,q:.05};
  if(t==='palette'){const p=d.palette[s.palette];return {type:'choice',values:p.map(x=>x.c),weights:p.map(x=>x.w??1)};}
  if(t==='by_subtype')return {type:'switch',key:'subtype',cases:Object.fromEntries(entries(d.subtypes).map(([k])=>[k,choice(s[k]||s.default)]))};
  if(t==='street')return {type:'range',min:.2,max:.9,q:.1,ctxOnly:true,default:.5,context:{p:.9,s:.9,t:.5,r:.5,w:.2,h:.2}};
  if(t==='bernoulli'||t==='bool'||s.p!==undefined){
   if(typeof s.p==='number')return {type:'bool',p:s.p};
   if(s.p&&typeof s.p==='object')return {type:'switch',key:Object.keys(s.p).includes('school')?'programme':'style',cases:Object.fromEntries(entries(s.p).map(([k,p])=>[k,{type:'bool',p}]))};
   if(origin.endsWith('.shopSlot')&&s.p.startsWith('by street class:'))return {type:'switch',key:'streetContext',cases:{avenue:{type:'bool',p:.7},estate:{type:'bool',p:.35},lane:{type:'bool',p:.12}}};
   if(origin.endsWith('.crane')&&s.p.startsWith('floorsTarget'))return {type:'switch',key:'tallSite',cases:{true:{type:'bool',p:.7},false:{type:'bool',p:.1}}};
   try{return {type:'bool',pExpr:linear(s.p)};}catch{
    const fallback=origin.includes('yard')?.3:origin.includes('doorOpen')?.5:origin.includes('shopSlot')?.35:origin.includes('crane')?.1:0;
    return {type:'bool',p:fallback,ctxOnly:true,default:false,contextNote:s.p};
   }
  }
  if(t==='per_door')return s.values?{type:'perFloor',keep:0,countKey:'doorCount',defaultCount:4,of:choice(s.values)}:{type:'bool',p:.5,ctxOnly:true,default:false,contextNote:s.p};
  if(t==='poisson'){
   if(typeof s.mean==='number')return {type:'choice',values:Array.from({length:49},(_,i)=>i),weights:poisson(s.mean)};
   const ex=linear(s.mean),key=Object.keys(ex.coef)[0],vals=key==='ext'?Array.from({length:21},(_,i)=>+(i*.05).toFixed(2)):Array.from({length:65},(_,i)=>i);
   return {type:'choice',values:Array.from({length:49},(_,i)=>i),weights:poisson(ex.base+(ex.coef[key]||0)*(key==='ext'?.5:6)),weightsKey:key,weightsBy:Object.fromEntries(vals.map(v=>[String(v),poisson(ex.base+(ex.coef[key]||0)*v)]))};
  }
  return null;
 }
 // Flatten independent bag flags and nested branches; dotted keys are literal param names.
 function flatten(obj,prefix='',origin='',out={}){
  if(obj===null||obj===undefined)return out;
  if(typeof obj!=='object'){out[prefix]={spec:literal(obj),origin};return out;}
  if(Array.isArray(obj)){obj.forEach((v,i)=>flatten(v,`${prefix}.${i}`,`${origin}.${i}`,out));return out;}
  if(obj.d==='bag'){for(const [k,p]of entries(obj.items))out[`${prefix}.${k}`]={spec:{type:'bool',p},origin:origin+'.items.'+k};return out;}
  const spec=conv(obj,origin);
  if(spec){out[prefix]={spec,origin};if(obj.p!==undefined)for(const [k,v]of entries(obj))if((!['p',...metadata].includes(k)||k==='w')&&typeof v==='object')flatten(v,`${prefix}.${k}`,`${origin}.${k}`,out);return out;}
  for(const [k,v]of entries(obj)){
   if((metadata.has(k)&&!(k==='w'&&v&&typeof v==='object'))||(['dist','d','from','override','per','atlas'].includes(k)&&!(k==='d'&&v&&typeof v==='object')))continue;
   if(typeof v==='object'||typeof v==='number'||typeof v==='boolean'||['roof','wall','front','form','mat','trim','windows','bays','setback'].includes(k))flatten(v,prefix?prefix+'.'+k:k,origin?origin+'.'+k:k,out);
  }return out;
 }
 function branches(name,obj,weight='w',selectorSpec=null){
  add(name,selectorSpec||choice(Object.fromEntries(entries(obj).map(([k,v])=>[k,v[weight]??1]))),name==='style'?'styles':name==='archetype'?'archetypes':name);
  const maps=Object.fromEntries(entries(obj).map(([k,v])=>[k,flatten(v,'',`${name==='style'?'styles':name==='archetype'?'archetypes':name}.${k}`)]));
  const keys=[...new Set(Object.values(maps).flatMap(Object.keys))];
  for(const k of keys){const cases={};const origin={};for(const [b,m]of entries(maps)){cases[b]=m[k]?.spec||literal(null);origin[b]=m[k]?.origin||null;}add(k,{type:'switch',key:name,cases},origin);}
 }
 if(old){
  return {schema:'hp.gfx.kitvariant/1',family,familyNo:no,source:{file,sha256:sha},generated:true,rngMode:'seq',params:d.params,sigKeys:entries(d.params).filter(([,v])=>v.sig!==false).map(([k])=>k),neighbour:{keys:d.neighbourKeys,minDistance:d.minNeighbourDistance,tries:12,force:[]},typingHints:{rb:d.rb,footprint:d.footprint},unmapped:[],neighbourKeys:d.neighbourKeys,minNeighbourDistance:d.minNeighbourDistance};
 }
 if(no>=4&&no<=6){
  add('subtype',choice(d.subtypes),'subtypes');
  for(const [name,spec]of entries(d.dims||{})){
   if(['floors','floorH','bayW','bayL','flatBays','plinth','roofParapet'].includes(name))continue;
   if(spec.range)add(name,uniform(...spec.range),'dims.'+name);
   else if(spec.values&&Array.isArray(spec.values))add(name,{type:'choice',values:spec.values,weights:spec.values.map(()=>1)},'dims.'+name);
   else if(spec.rule)un('dims.'+name,'Footprint-dependent assembler rule retained verbatim; XB2 applies it.');
  }
  if(no===4){
   add('floors',conv(d.dims.floors),'dims.floors');add('floorH',conv(d.dims.floorH),'dims.floorH');add('plinth',conv(d.dims.plinth),'dims.plinth');add('roofParapet',conv(d.dims.roofParapet),'dims.roofParapet');
   add('bayW',{type:'switch',key:'subtype',cases:Object.fromEntries(entries(d.dims.bayW.by_subtype).map(([k,v])=>[k,{type:'choice',values:v,weights:v.map(()=>1)}]))},'dims.bayW.by_subtype');
   add('flats_top',{type:'int',min:1,max:64,ctxOnly:true,default:6},'dims.flatBays');
   add('commercial',conv(d.params.commercial),'params.commercial');
  }else if(no===5){
   add('floors',{type:'switch',key:'subtype',cases:Object.fromEntries(entries(d.subtypes).map(([k,v])=>[k,{type:'choice',values:Array.from({length:v.floors[1]-v.floors[0]+1},(_,i)=>i+v.floors[0]),weights:Array.from({length:v.floors[1]-v.floors[0]+1},(_,i)=>Math.exp(-i/8))}]))},Object.fromEntries(entries(d.subtypes).map(([k])=>[k,'subtypes.'+k+'.floors'])));
   add('floorH',{type:'switch',key:'subtype',cases:Object.fromEntries(entries(d.subtypes).map(([k,v])=>[k,uniform(...v.floorH)]))},Object.fromEntries(entries(d.subtypes).map(([k])=>[k,'subtypes.'+k+'.floorH'])));
  add('bayW',{type:'switch',key:'subtype',cases:Object.fromEntries(entries(d.subtypes).map(([k])=>{const v=d.dims.bayW[k]||d.dims.bayW.apartment;return [k,{type:'choice',values:v,weights:v.map(()=>1)}];}))},'dims.bayW');
   add('podium',{type:'switch',key:'subtype',cases:Object.fromEntries(entries(d.subtypes).map(([k,v])=>[k,{type:'int',min:v.podium[0],max:v.podium[1]}]))},Object.fromEntries(entries(d.subtypes).map(([k])=>[k,'subtypes.'+k+'.podium'])));
  }else{add('plinth',uniform(...d.dims.plinth.range),'dims.plinth');add('span',{type:'switch',key:'subtype',cases:Object.fromEntries(entries(d.subtypes).map(([k,v])=>[k,uniform(...v.span)]))},Object.fromEntries(entries(d.subtypes).map(([k])=>[k,'subtypes.'+k+'.span'])));add('bayL',{type:'choice',values:d.dims.bayL.values,weights:d.dims.bayL.values.map(()=>1)},'dims.bayL');add('eave',{type:'switch',key:'subtype',cases:Object.fromEntries(entries(d.subtypes).map(([k,v])=>[k,uniform(...v.eave)]))},Object.fromEntries(entries(d.subtypes).map(([k])=>[k,'subtypes.'+k+'.eave'])));}
  for(const [k,s]of entries(d.params)){
   if(k==='subtype')continue;
   const spec=conv(s,'params.'+k);if(spec)add(k,spec,'params.'+k);
   else if(k==='clutter'||k==='balconyLife'){
    const probabilities=k==='clutter'?{ac_unit:.35,laundry_pole:.45,plants:.4,bird_cage:.08}:{plants:.45,laundry:.25};
    for(const [name,p]of entries(probabilities))add(k+'.'+name,{type:'bool',p},'params.'+k);
   }else un('params.'+k,'Derived decoration rates belong to XB2/XD5, not a building-level draw.',true);
  }
  if(no===4){
   // Beta(2,2) CDF is 3x²−2x³. Compile shifted/clamped quantized outcomes
   // into finite choices so the canonical runtime needs no expression evaluator.
   const cdf=x=>{x=Math.max(0,Math.min(1,x));return 3*x*x-2*x*x*x;};
   const shifted=offset=>{const values=Array.from({length:21},(_,i)=>i/20);return {type:'choice',values,weights:values.map((v,i)=>cdf(i===20?Infinity:v+.025-offset)-cdf(i===0?-Infinity:v-.025-offset))};};
   params.ext={type:'switch',key:'subtype',cases:Object.fromEntries(Object.keys(d.subtypes).map(st=>[st,{type:'switch',key:'commercial',cases:Object.fromEntries([.2,.5,.9].map(c=>[c,shifted((c>.8?.15:0)-(st==='panel'?.2:0))]))}]))};
   const values=Object.keys(d.states.upper),weightsBy={};
   for(let i=0;i<=20;i++){const ext=+(i*.05).toFixed(2);weightsBy[ext]=values.map(k=>{const e=linear(d.states.upper[k].w);return Math.max(0,e.base+(e.coef.ext||0)*ext);});}
   const upper={type:'choice',values,weights:weightsBy['0.5'],weightsKey:'ext',weightsBy};
   const ground={type:'switch',key:'commercial',cases:Object.fromEntries([.2,.5,.9].map(c=>{const wb=Object.fromEntries(Array.from({length:21},(_,i)=>{const e=i/20;return [e,[.3,.25+.5*c,.15+.6*e*c,.1]];}));return [c,{type:'choice',values:Object.keys(d.states.ground),weights:wb['0.5'],weightsKey:'ext',weightsBy:wb}];}))};
   add('flatStates',{type:'perFloor',keep:.35,grid:{columnsKey:'flats_top',defaultColumns:6,includeGround:true,groundOf:ground},of:{type:'switch',key:'subtype',cases:{section:upper,panel:upper,gallery:{...upper,values:values.map(v=>v==='ORIG_BALC'?'CORR':v)}}}},'states');
  }
  if(no===6){
   const oldParams={...params};for(const k of Object.keys(params))delete params[k];
   add('daytime',{...literal(true),ctxOnly:true,default:true},'params.doorOpen');
   add('industrialLanduse',{...literal(false),ctxOnly:true,default:false},'params.yard');
   Object.assign(params,oldParams);
   params.doorOpen={type:'switch',key:'daytime',cases:{true:{type:'perFloor',keep:0,countKey:'doorCount',defaultCount:4,of:{type:'bool',p:.5}},false:{type:'perFloor',keep:0,countKey:'doorCount',defaultCount:4,of:{type:'bool',p:.1}}}};
   params.yard={type:'switch',key:'industrialLanduse',cases:{true:{type:'bool',p:.9},false:{type:'bool',p:.3}}};
   add('bayCount',{type:'int',min:1,max:256,ctxOnly:true,default:8},'dims.bayL');
   add('doorPattern',{type:'perFloor',keep:0,countKey:'bayCount',defaultCount:8,of:literal('W'),grid:{pattern:'doors',ratioKey:'doorRatio',adjacentKey:'dock',openKey:'subtype',openValue:'open_shed'}},'bay_grammar.long_face');
   add('yardRows',{type:'int',min:1,max:64,ctxOnly:true,default:4},'bay_grammar.yard');
   add('yardLayout',{type:'perFloor',keep:0,countKey:'yardRows',defaultCount:4,when:{yard:true},grid:{pattern:'stacks',heightSpec:choice(d.params.stackHeight.values),colourSpec:conv(d.params.containerColour,'params.containerColour'),rustP:.12},of:choice(d.params.containerMix.values)},'bay_grammar.yard');
  }
 }else if(no>=7&&no<=9){
  add('ring',{...literal('core'),ctxOnly:true,default:'core'},'styles.*.share');
  if(d.programmes)add('programme',choice(Object.fromEntries(entries(d.programmes).map(([k,v])=>[k,v.share]))),'programmes');
  const values=Object.keys(d.styles),weightsBy=Object.fromEntries(['core','ringA','ringB'].map(r=>[r,values.map(k=>d.styles[k].share[r])]));
  branches('style',d.styles,'share',{type:'choice',values,weights:weightsBy.core,weightsKey:'ring',weightsBy});
  if(d.programmes){const maps=Object.fromEntries(entries(d.programmes).map(([k,v])=>[k,flatten({plan:v.plan,depth:v.depth,barLen:v.barLen},'','programmes.'+k)]));for(const k of ['plan','depth','barLen'])add(k,{type:'switch',key:'programme',cases:Object.fromEntries(entries(maps).map(([n,m])=>[n,m[k].spec]))},Object.fromEntries(entries(maps).map(([n,m])=>[n,m[k].origin])));}
  for(const group of ['annexes','roofParams','roofClutter'])if(d[group])for(const [k,v]of entries(flatten(d[group],'',group)))if(!params[k])add(k,v.spec,v.origin);
  const ageBase=conv(d.age.dist);add('age',{type:'switch',key:'style',cases:Object.fromEntries(Object.keys(d.styles).map(st=>{const off=d.age.byStyle[st]||0;return [st,{...ageBase,mu:ageBase.mu+off,min:Math.max(0,ageBase.min+off),max:Math.min(1,ageBase.max+off)}];}))},Object.fromEntries(Object.keys(d.styles).map(st=>[st,'age.dist'])));
  if(no===9){
   add('lift',{type:'switch',key:'style',cases:Object.fromEntries(entries(d.roofParams.lift).map(([k,v])=>[k,conv(v)]))},'roofParams.lift');
   add('axisSkewOn',{type:'bool',p:.1,when:{style:['chua','dinh']}},'compounds.axis');add('axisSkew',{...uniform(3,12,.1),when:{axisSkewOn:true}},'compounds.axis');
  }
 }else{
  if(no===11)add('streetContext',{type:'choice',values:['avenue','estate','lane'],weights:[1,1,1],ctxOnly:true,default:'estate',contextNote:'p/s avenue; t/r estate; w/h lane. Caller pins from road context.'},'archetypes.LK_townhouse.shopSlot');
  if(no===12)add('tallSite',{type:'bool',p:0,ctxOnly:true,default:false,contextNote:'Pin true when target floors >=7; no target defaults to a low site.'},'subkits.site.crane');
  if(d.archetypes){
   if(d.contextWeights)add('context',{...literal('default'),ctxOnly:true,default:'default'},'contextWeights');
   const values=Object.keys(d.archetypes),sel={type:'choice',values,weights:values.map(k=>d.archetypes[k].w)};
   if(d.contextWeights){sel.weightsKey='context';sel.weightsBy=Object.fromEntries(entries(d.contextWeights).map(([k,v])=>[k,values.map(n=>v[n]||0)]));}
   branches('archetype',d.archetypes,'w',sel);
  }
  if(d.styles)branches('style',d.styles);
  if(d.subkits){
   add('subkit',{...literal('kiosk'),ctxOnly:true,default:'kiosk'},'subkits');
   add('variant',{type:'switch',key:'subkit',cases:Object.fromEntries(entries(d.subkits).map(([k,v])=>[k,v.variants?choice(v.variants):literal('site')]))},'subkits.*.variants');
   const flat={};
   for(const [s,v]of entries(d.subkits))for(const [variant,q]of entries(v.variants||{site:v})){
    const base={...v,...q}; if (q.canopy && Array.isArray(q.canopy)) { base.canopy=v.canopy; base.canopySize=q.canopy; } delete base.variants;const map=flatten(base,'','subkits.'+s);
    for(const [name,entry]of entries(map)){
     const root=name.split('.')[0];
     if(v.variants&&root==='canopySize')entry.origin='subkits.'+s+'.variants.'+variant+'.canopy'+name.slice(root.length);
     else if(v.variants&&Object.hasOwn(q,root)&&!(root==='canopy'&&Array.isArray(q.canopy)))entry.origin='subkits.'+s+'.variants.'+variant+'.'+name;
    }
    flat[s+':'+variant]=map;
   }
   for(const name of [...new Set(Object.values(flat).flatMap(Object.keys))]){
    const cases={},orig={};for(const [s,v]of entries(d.subkits)){
     cases[s]={type:'switch',key:'variant',cases:{}};orig[s]={};
     for(const variant of Object.keys(v.variants||{site:v})){const m=flat[s+':'+variant][name];cases[s].cases[variant]=m?.spec||literal(null); if(m && /^(extras\.|yard.piles\.)/.test(name) && m.spec.type==='choice') cases[s].cases[variant]={type:'bool',p:m.spec.values[0]};orig[s][variant]=m?.origin||null;}
    }add(name,{type:'switch',key:'subkit',cases},orig);
   }
  }
  for(const [k,v]of entries(flatten(d.params,'','params'))){
   if(params[k] && k==='roofMat' && no===11){add('styleRoofMat',params[k],sources[k]);un('styles.indochine.roofMat','Retained as styleRoofMat; XB2 chooses it over general roofMat for indochine.');}
   if(params[k] && k==='age' && no===12){add('subkitAge',params[k],sources[k]);un('subkits.temporary.age','Retained as subkitAge; XB2 uses this override for temporary buildings.');}
   add(k,v.spec,v.origin);
  }
  if(no===11){
   const pool=entries(d.rowGrammar.perHouseDeviations.pool).filter(([,v])=>typeof v==='number'),values=[],weights=[];
   for(let mask=0;mask<2**pool.length;mask++){const set=[];let w=1;pool.forEach(([key,p],i)=>{const on=!!(mask&(1<<i));if(on)set.push(key);w*=on?p:1-p;});if(set.length>=d.rowGrammar.perHouseDeviations.minCount){values.push(set);weights.push(w);}}
   add('deviations',{type:'choice',values,weights},'rowGrammar.perHouseDeviations');
   add('deviations.shopSlot',{...literal(false),ctxOnly:true,default:false},'rowGrammar.perHouseDeviations.pool.shopSlot');
   add('deviations.sign',{...literal(false),ctxOnly:true,default:false},'rowGrammar.perHouseDeviations.pool.sign');
   un('rowGrammar.rowDesign','A shared row design requires a multi-building row context; the current per-building API retains independent style/floor/colour draws.');
   un('rowGrammar.endCap','Corner-specific floor, tower and balcony overrides need row endpoint context; not sampled by this adapter.');
   un('params.balcony.perFloor','Per-floor occupancy prose remains an XB2 placement rule; balcony type/depth are sampled here.');
  }
 }
 // Resolve prose aliases to actual draw fields. Composite descriptions expand to several signature keys.
 // f4/f5/f6 declaration provenance aliases refer to the same dimension stream.
 const declaredAliases={...(no===5?{'params.subtype':'subtypes','dims.floors':'subtypes.*.floors'}:{}),...(no===6?{'params.subtype':'subtypes'}:{})};
 const aliases={
  civic:{'bayW':['bay'],'pavilion|gallery|entrance':['pavilion','gallery','entrance']},
  market:{'span or floors':['span','floors'],'roof token':['roof'],'leanTo cover':['leanTo.cover'],'frame colour':['frame'],'age bucket':['age']},
  temple:{'hall bays':['hall.bays'],'roof tiers':['roof'],'roof token':['roofToken','token'],'lift/flare buckets':['lift','flare'],'gate type':['gate'],'wall token':['wall'],'axis skew':['axisSkew'],'age bucket':['age']},
  f10_suburban:{'roofClutter set':Object.keys(params).filter(k=>k.startsWith('roofClutter.'))},
  f11_estate:{'deviations set':['deviations','deviations.shopSlot','deviations.sign'],'shopSlot type':['shopSlot']},
  f12_roadside:{'size bins':Object.keys(params).filter(k=>/^size\.\d|^canopySize\.\d/.test(k)),'materials':Object.keys(params).filter(k=>/^(wall|roof|shop.wall|canopy.columnClad|hoarding.mat)$/.test(k)),'tint':['tint','hoarding.tint'],'fascia/stage':['canopy.fascia','stages'],'extras set':Object.keys(params).filter(k=>/^extras\.|^yard.piles\./.test(k))}
 };
 const sigKeys=[];const sigSources={};
 for(const note of d.signature){
  const clean=note.replace(/\(.*$/,'').replace(/:q[\d.]+/,'').trim();
  const keys=aliases[family]?.[clean]||[clean];
  const bucket=note.match(/:q([\d.]+)|\(([\d.]+)/);const step=bucket?+(bucket[1]||bucket[2]):note==='age bucket'?.2:null;
  for(const k of keys){if(!params[k])throw Error(`${family}: unresolved signature ${note} → ${k}`);if(!sigKeys.includes(k))sigKeys.push(k);if(step)params[k].sigBucket=step;sigSources[k]=note;}
 }
 for(const [k,s]of entries(params))s.sig=sigKeys.includes(k);
 const neighbour={keys:no>=4&&no<=6?sigKeys.slice(0,8):sigKeys,minDistance:no>=4&&no<=6?3:1,tries:no>=10||no>=4&&no<=6?8:12,force:no>=10?['paint','palette','railing'].filter(k=>params[k]):[]};
 return {schema:'hp.gfx.kitvariant/1',family,familyNo:no,source:{file,sha256:sha},generated:true,rngMode:no>=7?'salted':'seq',params,sigKeys,neighbour,typingHints:{...(no>=4&&no<=6?{perElement:'Fields marked per flat/bay/door in source are templates; XB2 draws per element except flatStates/doorPattern/yardLayout grids.'}:{}),...(d.maps_from?{maps_from:d.maps_from}:{}),...(d.typing?{typing:d.typing}:{}),...(d.footprintRule?{footprintRule:d.footprintRule}:{})},unmapped,paramSources:sources,declaredAliases,signatureSources:sigSources};
}
export function normalizeAll({input='content/gfx/kits',output='content/gfx/kits/variant'}={}){
 input=dir(input);output=dir(output);fs.mkdirSync(output,{recursive:true});
 const index=JSON.parse(fs.readFileSync(path.join(input,'index.json'))),paintSource=JSON.parse(fs.readFileSync(new URL('./xb1_lib/paint_source.json',import.meta.url))),paints={schema:'hp.gfx.paints/1',families:{},missing:[]};
 for(const row of index.kits){const file=row.family+'.json',bytes=fs.readFileSync(path.join(input,file)),d=JSON.parse(bytes),sha=createHash('sha256').update(bytes).digest('hex');if(sha!==row.sha256)throw Error('Kit SHA mismatch: '+file);
  const k=normalize(d,file,sha);fs.writeFileSync(path.join(output,file),JSON.stringify(k,null,2)+'\n');
  const tokens={};function scan(s){if(s?.type==='choice')for(const v of s.values){if(typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v))tokens[v]=v;else if(paintSource.paints[v])tokens[v]=paintSource.paints[v];else if(v&&typeof v==='string')paints.missing.push({family:row.family,token:v,reason:'No wall albedo hex in attached material tables; XB3 must supply it.'});}if(s?.type==='switch')Object.values(s.cases).forEach(scan);}
  for(const name of ['paint','paint2','palette','wallTint','cladTint','wall','wallFront'])if(k.params[name])scan(k.params[name]);
  paints.families[row.family]=tokens;
 }
 fs.writeFileSync(path.join(output,'paints.json'),JSON.stringify(paints,null,2)+'\n');return index;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const args=process.argv.slice(2);normalizeAll({input:args.includes('--in')?args[args.indexOf('--in')+1]:undefined,output:args.includes('--out')?args[args.indexOf('--out')+1]:undefined});}
