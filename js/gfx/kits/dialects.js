// Authored dialect -> common local parts. Source records remain attached for full accounting.
import {evalExpr} from './expr.js';
import {hash32} from './variant.js';
import {KIT_RENDER} from './render_consts.js';
// Explicit module URLs work in both the offline Node loader and native module workers.
const {createTokens}=await import('../materials/tokens.js');
const ranks={T0:0,T1:1,T2M:2,T2:3,T3:4};
const partFields=new Set('t p s m tex c fit rx ry rz double cell tier tiers when if state night rep billboard note opt tint flipX arc fn args alphaTest texScale stripe backing emitNight opacity'.split(' '));
const moduleFields=new Set('id vi desc size dims vars parts tris tri generator anchors W ground note slot slot_box atlas canopy cell_by every tier wall floorH floors roof windows inset atlasCell states repeat variants T1 anchor clutter columns fence place projection trim decal goods light night perRoof sharedWith shopfrontSlot zone ref spacing height fx shape style when closure texClosed glazed awnN'.split(' '));
export function tierMin(tag){if(!tag||tag==='LITE'||tag==='>=1')return 'T1';if(tag==='FULL')return 'T2';if(tag==='MOBILE'||tag==='T>=2M'||tag==='>=2')return 'T2M';if(tag==='>=3'||tag==='T>=3')return 'T3';if(tag==='T>=2')return 'T2';if(tag==='>=0')return 'T1';throw Error('Unknown tier '+tag);}
export function profileAllows(min,profile){if(!(profile in ranks))throw Error('Unknown profile '+profile);return ranks[profile]>=ranks[min];}
export function normalizeKit(kitRaw){
 const family=kitRaw.family||'D3-K',dialect=kitRaw.partFormat&&kitRaw.plugins?'d3k':Array.isArray(kitRaw.modules)?'f789':kitRaw.familyNo>=10?'f10_12':kitRaw.lod?.lod0_tris_cap?'f456':'f123';
 const modules={},unknownFields=[],invalidFields=[];
 const source=Array.isArray(kitRaw.modules)?kitRaw.modules:Object.entries(kitRaw.modules||{}).map(([id,m])=>({id,...m}));
 for(const m of source){const id=m.id;for(const k of Object.keys(m))if(!moduleFields.has(k))unknownFields.push(family+'/'+id+'.'+k);
  const parts=(m.parts||[]).map((p,i)=>{for(const k of Object.keys(p))if(!partFields.has(k))unknownFields.push(family+'/'+id+'/'+i+'.'+k);
   if(!['b','c','p','w','x'].includes(p.t))unknownFields.push(family+'/'+id+'/'+i+'.t='+p.t);
   const repair=KIT_RENDER.positionRepairs[family]?.[id+':'+i],centre=Array.isArray(p.p)?p.p:repair||null,probability=repair&&typeof p.p==='number'?p.p:null;
   if(p.t!=='x'&&!Array.isArray(p.p))invalidFields.push(family+'/'+id+'/'+i+': p overwritten by probability '+p.p+(repair?'; centre recovered from XD2-F10-12 authoring source':'; centre missing'));
   return {shape:({b:'box',c:'cyl',p:'plane',w:'box',x:'plane'})[p.t],centre,size:p.s||[0,0],rot:[p.rx||0,p.ry||0,p.rz||0],double:!!p.double,matRef:p.m||'wall',texRef:p.tex??null,cell:p.cell??m.atlasCell??null,colourRef:p.c??p.tint??null,tierMin:p.tiers?.includes('T2')?'T2':tierMin(p.tier||m.tier),state:p.state??null,night:!!(p.night||p.emitNight),rep:p.rep??null,condition:p.when??p.if??null,fit:p.fit||'',source:p,sourceIndex:i,helper:p.t==='x'?{fn:p.fn,args:p.args}:null,wedge:p.t==='w',...(probability==null?{}:{probability}),...(p.backing==null?{}:{backing:p.backing}),...(p.opacity==null?{}:{opacity:p.opacity})};
  });modules[id]={id,source:m,parts};
 }
 return {family,dialect,modules,unknownFields,invalidFields,source:kitRaw};
}
const finite=v=>typeof v==='number'&&Number.isFinite(v);
function numeric(e,vars){const v=evalExpr(e,vars);if(!finite(v))throw Error(vars._context+': non-numeric dimension '+e);return v;}
export function expandModule(norm,moduleId,input={},profile='T3',state='closed'){
 const m=norm.modules[moduleId];if(!m)throw Error(norm.family+'/'+moduleId+': missing module');const src=m.source,v={...input,_context:norm.family+'/'+moduleId};
 for(const [name,value]of Object.entries(src.vars||{})){
  if(typeof value==='string'&&value.includes('..')){const [a,b]=value.split('..').map(x=>numeric(x,v));v[name]=a+(b-a)*(hash32(String(input.id||0)+':'+moduleId+':'+name)/4294967296);}
  else v[name]=numeric(value,v);
 }
 const dims=src.size||src.dims;
 if(Array.isArray(dims)){const d=dims.map(x=>numeric(x,v));v.w=d[0];v.h=d[1];v.t=d[2]??0;}
 const out=[];
 for(const p of m.parts){if(!p.centre&&!p.helper)continue;if(!profileAllows(p.tierMin,profile)||p.state&&p.state!==state)continue;if(p.condition&&!evalExpr(p.condition,v))continue;
  if(p.probability!=null&&hash32(String(input.id||0)+':part:'+norm.family+':'+moduleId+':'+p.sourceIndex+':'+(input._partPurpose||''))/4294967296>=p.probability)continue;
  const n=p.rep?Math.max(0,Math.floor(numeric(p.rep.slice(p.rep.indexOf('=')+1),v))):1;if(n>1024)throw Error(v._context+': repeat exceeds 1024');
  for(let i=0;i<n;i++){
   const ctx={...v,i,n};if(p.helper){out.push({...p,key:moduleId+':'+p.sourceIndex+':'+i,vars:ctx});continue;}
   const centre=p.centre.map(e=>numeric(e,ctx)),size=p.size.map(e=>numeric(e,ctx)),rot=p.rot.map(e=>numeric(e,ctx));
   if(p.fit){const base=src.size||[1,1,1],sx=finite(input.W)&&finite(base[0])?input.W/base[0]:1,sy=finite(input.H)&&finite(base[1])?input.H/base[1]:1;if(p.fit.includes('sx')){centre[0]*=sx;size[0]*=sx;}else if(p.fit.includes('R')&&finite(base[0]))centre[0]+=input.W-base[0];if(p.fit.includes('sy')){centre[1]*=sy;size[1]*=sy;}}
   out.push({...p,centre,size,rot,key:moduleId+':'+p.sourceIndex+':'+(p.rep&&i===n-1?'end':i),vars:ctx});
  }
 }
 return out;
}
const indexCache=new WeakMap();
function materialIndex(catalog){let cached=indexCache.get(catalog);if(cached)return cached;const ids=new Map(),byToken=new Map();for(const row of catalog.materials){ids.set(row.uid,row);if(!ids.has(row.id))ids.set(row.id,row);const a=byToken.get(row.tok)||[];a.push(row);byToken.set(row.tok,a);}cached={ids,byToken,tokens:createTokens(catalog)};indexCache.set(catalog,cached);return cached;}
function resolveParam(ref,raw,p){if(typeof ref!=='string'||!ref.startsWith('$'))return ref;const name=ref.slice(1);const value=p[name];if(value!==undefined){const spec=raw.params?.[name];return spec?.tex?.[value]??value;}return ref;}
export function resolveMaterial(part,kitRaw,params={},catalog){
 const {ids,byToken,tokens}=materialIndex(catalog),family=kitRaw.family||'D3-K';let mat=resolveParam(part.matRef??part.m??'wall',kitRaw,params),tex=resolveParam(part.texRef??part.tex,kitRaw,params),cell=part.cell,reason=null;
 const authoredAliases={enclMat:family==='collective_old'?({paint2:'f4.wall2',patchwork:'f4.patchwork',glass_alu:'f4.glass_alu'}[params.enclMat]||'f4.wall2'):null,gfExtMat:'f4.patchwork',mullionMat:'f5.metal',spandrelMat:'f5.acp',frameMat:'f5.metal'};if(typeof mat==='string'&&mat.startsWith('$')&&authoredAliases[mat.slice(1)])mat=authoredAliases[mat.slice(1)];if(family==='collective_old'&&['paint2','patchwork','glass_alu'].includes(mat))mat={paint2:'f4.wall2',patchwork:'f4.patchwork',glass_alu:'f4.glass_alu'}[mat];
 let block=kitRaw.materials?.[mat];if(block){tex=tex||block.tex||block.img;mat=block.class;}
 if(mat==='wallFront'||mat==='wallSide'){const name=mat;mat=resolveParam(params[name]||params.wallMat||'wall',kitRaw,params);if(mat==='same')mat=params.wallFront||'wall';block=kitRaw.materials?.[mat];if(block){tex=block.tex||block.img;mat=block.class;}}
 if(typeof tex==='string'&&tex.startsWith('$')){
  const name=tex.slice(1);if(name==='wall')tex=params.wall??params.wallMat??params.paint;else if(name==='trim')tex=params.trimSet;else if(name==='win')tex=params.win??params.window;else tex=params[name];
 }
 if(typeof tex==='string'&&tex.includes('/')){const [head,...tail]=tex.split('/');tex=head;cell=cell??tail.join('/');}
 if(typeof tex==='string'&&tex.includes('#')){const [head,tail]=tex.split('#');tex=head;cell=cell??(/^[0-9]+$/.test(tail)?Number(tail):tail);}
 if(typeof cell==='string'&&cell.includes('#')){const [head,tail]=cell.split('#');tex=tex||head;cell=/^[0-9]+$/.test(tail)?Number(tail):tail;}
 if(typeof cell==='string'&&cell.startsWith('$'))cell=params[cell.slice(1)]??0;
 const pkg=family==='D3-K'?null:/^(tube_|fr_)/.test(family)?'XD2-f123':/^(collective_old|highrise_new|port_warehouse)$/.test(family)?'XD2-f456':/^f1[012]_/.test(family)?'XD2-F10-12':null;
 const candidates=[catalog.textureAliases?.[tex],catalog.textureAliases?.[part.colourRef],tex,mat].filter(v=>typeof v==='string');let row;
 for(let id of candidates){if(id.startsWith('$'))continue;for(const key of [pkg&&pkg+'/'+id,pkg==='XD2-f123'&&pkg+'/xd2_'+id,id])if(key&&ids.has(key)){row=ids.get(key);break;}if(row)break;}
 if(!row&&typeof tex==='string'&&part.matRef==='trim'&&params.trimSet){row=ids.get('XD2-f123/xd2_'+params.trimSet);cell=cell??tex;}
 if(!row&&(mat==='glass'||mat==='facadeCard'&&family==='civic'&&/^civ\.atlas\.win/.test(tex)))return {uid:'flat:glass',row:{uid:'flat:glass',renderClass:'glass',tok:'open.glass_window',noTex:true,tint:true},cell,reason:tex?'unpublished window atlas -> opaque flat glass token':null};
 if(!row&&['metal','x.metal','x.inox'].includes(mat))return {uid:'flat:metal',row:{uid:'flat:metal',renderClass:'metal',tok:'metal.stainless',noTex:true,tint:true},cell,reason:tex?'unpublished/class metal -> flat metal':null};
 if(!row){
  const d3={card:'glass',clad:'ceramic',sign:'wall',wood:'wood',fabric:'fabric',matte:'concrete',plastic:'plastic'},aliases={'x.glass':'glass','x.plastic':'plastic','x.matte':'matte','f4.steel':'metal','f6.steel':'metal','f5.metal':'metal'};
  const classId=aliases[mat]??d3[mat]??mat,alias=catalog.classMap.xd2[classId];
  if(classId==='glass')return {uid:'flat:glass',row:{uid:'flat:glass',renderClass:'glass',tok:'open.glass_window',noTex:true,tint:true},cell,reason:'D3-K '+mat+' -> flat glass (texture not ingested)'};
  if(alias?.renderClass==='emit')return {uid:'flat:metal',row:{uid:'flat:metal',renderClass:'emit',tok:'metal.stainless',noTex:true,tint:true},cell,emit:true,reason:'emit belongs to XB2'};
  if(!alias)throw Error(family+': unresolved material class '+String(mat)+' texture '+String(tex));
  const rows=byToken.get(alias.tok)||byToken.get(alias.tok==='prop.plastic_stool'?'wall.plaster_paint':alias.tok)||[];row=rows.find(r=>r.pkg===pkg&&r.renderClass!=='cut')||rows.find(r=>r.pkg==='XD5'&&r.renderClass!=='cut')||rows[0];
  if(family==='D3-K'&&mat==='sign'){const tintable=rows.find(r=>r.tint&&!r.variant&&r.renderClass!=='cut');if(!tintable)throw Error('D3-K: no tintable blank sign token row');row=tintable;}
  if(!row)throw Error(family+': no XB3 row for '+alias.tok);reason=(tex?'unpublished '+tex:'class '+mat)+' -> '+row.uid+(family==='D3-K'&&mat==='sign'?' (tintable blank sign)':'');
 }
 if(row.variant&&finite(params.age)){const age=params.age>1?params.age/3:params.age;row=tokens.variantForAge(row.family,age);}
 return {uid:row.uid,row,cell,reason};
}
