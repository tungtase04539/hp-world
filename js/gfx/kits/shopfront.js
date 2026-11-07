// D3-K data stays byte-identical. Synchronous data imports also work in module workers.
import SLOT from '../../../content/gfx/shopfront/shopfront_slot.json' with {type:'json'};
import DATA from '../../../content/gfx/shopfront/shopfront_plugins.json' with {type:'json'};
import {evalExpr} from './expr.js';
import {hash32} from './variant.js';
import {KIT_RENDER} from './render_consts.js';
import {shopIsOpen,nightBrightness} from './night.js';
export const shopfrontData=DATA;
export const slotData=SLOT;
const TIER=KIT_RENDER.shopTier,SEG=KIT_RENDER.shopCylinderSegments;
export function makeSlotVars(W,H,family,options={}){
 const fam=typeof family==='string'?SLOT.families[family]:family;if(!fam)throw Error('D3-K: unknown family '+family);
 const pier=options.pier??fam.pier[1],Wo=W-2*pier,Ho=Math.min(H-.45,H*.86,fam===SLOT.families.highrise?3.4:99),r=options.r??fam.r[1],hs=options.hs??fam.hs[1],bp=options.bp??fam.bp[1],sideW=options.sideW??3;
 const mount=options.mount||(H-Ho-.3>=.6?'lintel':'storey1');let sy0,sy1;
 if(mount==='lintel'||mount==='painted'){sy0=Ho+.32;sy1=Math.max(sy0+.5,H-.05);}else if(mount==='roofEdge'){sy0=H+.05;sy1=sy0+Math.min(.9,Math.max(.6,.25*W));}else if(mount==='gate'){sy0=2;sy1=2.5;}else{sy0=H+.15;sy1=sy0+Math.min(1.6,Math.max(.9,.35*W));}
 const sn=Math.max(options.signClearance||0,mount==='storey1'?bp+.03:0);
 return {W,H,pier,Wo,Ho,r,hs,bp,sideW,sy0,sy1,sn,sw:Math.min(W-.3,6),side:1,
  shutterToo:0,subLine:sy0-Ho-.3>=.6?1:0,mount,i:0,n:1};
}
function weighted(weights,seed){const entries=Object.entries(weights),total=entries.reduce((s,[,w])=>s+w,0);if(!(total>0))throw Error('D3-K: empty weighted choice');let r=(hash32(seed)/4294967296)*total;for(const [key,w]of entries)if((r-=w)<0)return key;return entries.at(-1)[0];}
export function chooseFront(buildingId,bay,family,previous=[]){
 const fam=SLOT.families[family];if(!fam)throw Error('D3-K: unknown family '+family);const stem=buildingId+':shop:'+bay;
 const allowed=fam.plugins.filter(id=>previous.slice(-KIT_RENDER.shopPicks.repeatPrevious).filter(p=>p.plugin===id).length<KIT_RENDER.shopPicks.repeatMax);if(!allowed.length)throw Error('D3-K: repetition has no eligible plug-in');
 for(let k=0;k<KIT_RENDER.shopPicks.attempts;k++){
  const s=stem+':'+k,plugin=weighted(Object.fromEntries(allowed.map(id=>[id,id==='kho_hang'?KIT_RENDER.shopPicks.storageWeight:1])),s+':plugin'),p=DATA.plugins[plugin];
  const intersection=Object.fromEntries(Object.entries(p.closures).filter(([c])=>fam.closures?.[c]).map(([c,w])=>[c,w*fam.closures[c]]));
  const closure=weighted(Object.keys(intersection).length?intersection:p.closures,s+':closure'),awning=weighted(p.awnings,s+':awning'),sign=weighted(p.signs,s+':sign');
  const pickArray=(a,purpose)=>a[hash32(s+':'+purpose)%a.length],scheme=pickArray(p.schemes,'scheme'),awnCol=pickArray(p.awnCol,'awnCol'),card=pickArray(p.cards,'card'),word=pickArray(p.words,'word');
  const pick={closure,awning,sign,mount:weighted(fam.signMount||{lintel:1},s+':mount'),scheme,awnCol,card,word,crop:hash32(s+':crop')%KIT_RENDER.shopPicks.crops,flip:!!(hash32(s+':flip')&1),side:hash32(s+':side')&1?1:-1,clad:hash32(s+':clad')/4294967296<KIT_RENDER.shopPicks.clad,led:hash32(s+':led')/4294967296<(/karaoke|tra_sua|dien_thoai|nail/.test(plugin)?KIT_RENDER.shopPicks.ledBusy:KIT_RENDER.shopPicks.led),floods:sign==='band',blade:!!p.d3&&sign==='lightbox',sub:hash32(s+':sub')/4294967296<KIT_RENDER.shopPicks.subLine,shutterToo:hash32(s+':shutter')/4294967296<KIT_RENDER.shopPicks.shutter,age:hash32(s+':age')/4294967296};
  const signature=[plugin,closure,awning,awnCol.join(','),sign,scheme,word,card,pick.crop,pick.flip].join('|');if(signature!==previous.at(-1)?.signature)return {plugin,pick,signature};
 }
 throw Error('D3-K: adjacent signature retries exhausted');
}
export function assemble(slotVars,plugin,opts={}){
 const profile=opts.profile||'T3',state=opts.state||'closed',p=typeof plugin==='string'?DATA.plugins[plugin]:plugin;if(!p)throw Error('D3-K: unknown plug-in '+plugin);if(!(profile in TIER))throw Error('D3-K: unknown profile '+profile);
 const pick={closure:Object.keys(p.closures)[0],awning:Object.keys(p.awnings)[0],sign:Object.keys(p.signs)[0],scheme:p.schemes[0],awnCol:p.awnCol[0],card:p.cards[0],...opts.pick};
 const mount=pick.sign==='painted'?'painted':pick.mount||slotVars.mount;const vars=makeSlotVars(slotVars.W,slotVars.H,opts.family||SLOT.families.tube_g1,{...slotVars,mount});
 const awnMod='awn_'+pick.awning;if(!DATA.modules[awnMod])throw Error('D3-K: unknown awning '+pick.awning);
 vars.aN=Math.min(DATA.modules[awnMod].awnN||0,Math.max(.6,vars.sideW-1.4));if(vars.bp>0&&vars.mount!=='storey1')vars.aN=Math.min(vars.aN,Math.max(.6,vars.bp+.6));
 vars.ay=Math.min(vars.H-.05,Math.max(vars.Ho+.05,2.25+vars.aN*.22));vars.aN=Math.min(vars.aN,(vars.ay-2.25)/.22);
 if(pick.awning!=='none'&&vars.aN<.6){pick.awning='none';vars.awnDropped=1;}
 if(vars.mount!=='storey1'&&vars.mount!=='roofEdge'&&vars.ay>vars.Ho+.05){vars.sy0=Math.max(vars.sy0,vars.ay+.12);if(vars.sy1-vars.sy0<.45)vars.sy1=vars.sy0+.45;}
 vars.shutterToo=pick.closure==='glass_alu'&&pick.shutterToo?1:0;vars.side=pick.side||1;vars.T=TIER[profile];vars._context='D3-K/'+(typeof plugin==='string'?plugin:'front');
 const scheme=DATA.signSchemes[pick.scheme];if(!scheme)throw Error(vars._context+': unknown sign scheme '+pick.scheme);
 Object.assign(vars,KIT_RENDER.shopDefaults,{scheme:scheme[0],scheme2:scheme[1],led:scheme[2],awn:pick.awnCol[0],stripe:pick.awnCol[1],lamp:p.light,card:pick.card,awnTex:'mat_awning_canvas',cladTex:'mat_clad_ceramic_cream'});
 const mods=['interior',pick.clad?'clad_piers':null,pick.closure,pick.awning!=='none'?awnMod:null,pick.sign!=='none'?'sign_'+pick.sign:null,pick.sub?'sign_sub':null,pick.blade&&pick.sign!=='blade'?'sign_blade':null,pick.led?'led_outline':null,pick.floods?'floods':null,'tubes',p.string&&pick.awning!=='none'?'string_lights':null,TIER[profile]<=1?'pool':null,p.d3?'plate':null].filter(Boolean);
 const parts=[];let tris=0;
 for(const id of mods){const mod=DATA.modules[id];if(!mod)throw Error(vars._context+': missing module '+id);
  for(const [j,pt]of mod.parts.entries()){
   if(pt.tier&&TIER[profile]<Number(pt.tier.slice(2))||pt.state&&pt.state!==state||pt.when&&!evalExpr(pt.when,vars))continue;
   const n=pt.rep?evalExpr(pt.rep.slice(pt.rep.indexOf('=')+1),vars):1;
   for(let i=0;i<n;i++){const v={...vars,i,n},centre=pt.p.map(x=>evalExpr(x,v)),size=pt.s.map(x=>evalExpr(x,v)),rot=[pt.rx||0,pt.ry||0,pt.rz||0].map(x=>evalExpr(x,v));
    parts.push({...pt,p:centre,s:size,centre,size,rot,shape:{b:'box',c:'cyl',p:'plane'}[pt.t],mod:id,key:id+':'+j+':'+(pt.rep&&i===n-1?'end':i),matRef:pt.m,texRef:pt.tex==='card'?pick.card:pt.tex,colourRef:pt.c,scheme:pick.scheme,segments:SEG[profile],double:true,source:pt,vars:v});tris+=pt.t==='c'?SEG[profile]*4:pt.t==='b'?12:2;
   }
  }
 }
 return {vars,parts,mods,tris,pick,state};
}
export function dropProps(props,vars,state='open'){
 const kept=[],dropped=[];for(const p of [...props].sort((a,b)=>(a.level||0)-(b.level||0))){const w=p.size[0],d=p.size[2],u0=p.u-w/2,u1=p.u+w/2,n0=p.n-d/2,n1=p.n+d/2;
  const blocked=state!=='open'||u0<-vars.W/2-.8||u1>vars.W/2+.8||n0<.05||n1>Math.min(2.2,vars.sideW-1.2)||u0<.6&&u1>-.6||kept.some(q=>Math.abs(q.u-p.u)<(q.size[0]+w)/2&&Math.abs(q.n-p.n)<(q.size[2]+d)/2);
  (blocked?dropped:kept).push(p);
 }return {kept,dropped};
}
const familyMap={tube_old:'tube_g1',tube_90s:'tube_g2',tube_new:'tube_g3',fr_shop:'french_shophouse',fr_villa:'french_villa',collective_old:'collective',highrise_new:'highrise',port_warehouse:'warehouse',market:'market_hall',f10_suburban:'suburban_single',f11_estate:'townhouse_new',f12_roadside:'kiosk_temp'};
export function slotFamily(family){return familyMap[family]||null;}
const world=(frame,p,ground=0)=>[frame.origin[0]+frame.u[0]*p[0]+frame.out[0]*p[2],ground+p[1]+frame.origin[1],frame.origin[2]+frame.u[2]*p[0]+frame.out[2]*p[2]];
/** Inert XB4c splats; the caller owns the grid. Never allocates scene lights. */
export function shopLightGrid(slot,plugin,{profile='T3',state='closed',hour=12,pick={},signNight=false}={}){
 if(!['T3','T2','T2M'].includes(profile))return [];
 const p=typeof plugin==='string'?DATA.plugins[plugin]:plugin;if(!p)throw Error('Unknown shop light-grid plug-in');
 const scale=nightBrightness(hour),open=shopIsOpen(hour,{shop:p,state});if(!scale)return [];
 const v=slot.vars,f=slot.frame,scheme=DATA.signSchemes[pick.scheme||p.schemes[0]],colour=p.light,rows=[];
 if(open){const a=SLOT.anchors.spill,number=x=>typeof x==='string'?evalExpr(x,v):x;rows.push({kind:'spill',at:world(f,a.at.map(number),slot.groundHeight||0),size:a.size.map(number),normal:[0,1,0],intensity:p.lux*KIT_RENDER.shopSpillGain*scale,colour});}
 const backlit=['lightbox','standee','blade'].includes(pick.sign);
 if(backlit&&(open||signNight))rows.push({kind:'sign',at:world(f,[0,(v.sy0+v.sy1)/2,KIT_RENDER.shopGridSignOffset],slot.groundHeight||0),size:[v.sw,KIT_RENDER.shopGridSignHeight],normal:[...f.out],intensity:KIT_RENDER.shopGridSignGain*scale,colour:scheme[0]});
 return rows.slice(0,KIT_RENDER.shopGridMax);
}
export function shopfrontSlots(rec,lay){
 if(!lay.shopfront)return [];const ground=rec.groundHeight??0;
 return lay.shopfront.bays.map((bay,index)=>{
  const vars={...makeSlotVars(bay.W,bay.H,SLOT.families.tube_g1,bay),aN:bay.aN??1.6,ay:bay.Ho+.05},frame={origin:[...bay.frame.origin],u:[...bay.frame.u],out:[...bay.frame.out]},anchors={};
  for(const [name,a]of Object.entries(SLOT.anchors)){
   const value=x=>typeof x==='string'?evalExpr(x,vars):Array.isArray(x)?x.map(value):x;
   if(name==='lampPair'){const at=value(a.at);anchors[name]={at:at[0].map(u=>world(frame,[u,at[1],at[2]],ground))};}
   else if(a.at)anchors[name]={at:world(frame,value(a.at),ground),...(a.size?{size:value(a.size)}:{}),...(a.width?{width:value(a.width)}:{})};
   else{const u=value(a.u),n=value(a.n);anchors[name]={u,n,doorSpan:value(a.doorSpan),corners:[[u[0],0,n[0]],[u[1],0,n[0]],[u[1],0,n[1]],[u[0],0,n[1]]].map(p=>world(frame,p,ground))};}
  }
  const left=SLOT.anchors.bladeL,at=left.at.map(e=>typeof e==='string'?evalExpr(e,vars):e);at[0]*=-1;anchors.bladeR={at:world(frame,at,ground),size:left.size};
  return {index,edge:lay.shopfront.edge,frame,vars,anchors,groundHeight:ground};
 });
}
export function selfCheck(){
 const errors=[],report={errors,combos:0,maxTris:{},signatures:{}};
 for(const [pid,p]of Object.entries(DATA.plugins)){
  for(const [fid,f]of Object.entries(SLOT.families)){
   if(!f.plugins.includes(pid))continue;
   const closures=Object.keys(p.closures).filter(c=>!f.closures||f.closures[c]||Object.keys(p.closures).every(x=>!f.closures[x]));
   for(const W of [f.W[0],f.W[2]])for(const H of [f.H[0],f.H[2]])for(const sideW of [1.8,4.5])for(const closure of closures)for(const awning of Object.keys(p.awnings))for(const sign of Object.keys(p.signs))for(const profile of ['T1','T2M','T3']){
    const first=Object.keys(f.signMount||{})[0],pick={closure,awning,sign,mount:first==='painted'?'lintel':first,clad:profile!=='T1',led:TIER[profile]>=1&&/lightbox|band/.test(sign),floods:sign==='band',blade:!!p.d3&&sign==='lightbox',sub:true,shutterToo:true};
    const a=assemble(makeSlotVars(W,H,f,{sideW}),pid,{profile,state:'open',pick,family:f}),v=a.vars;report.combos++;
    for(const pt of a.parts){if(pt.s.some(x=>!(x>0)&&x!==0)||pt.p.some(x=>!Number.isFinite(x)))errors.push(pid+'/'+fid+': dimensions');const halfU=pt.t==='p'&&pt.ry?0:pt.s[0]/2;if(Math.abs(pt.p[0])+halfU>v.W/2+.81||pt.p[1]<-.01||pt.p[2]>Math.max(2.25,v.aN+.2)&&pt.mod!=='sign_standee')errors.push(pid+'/'+fid+': bounds');}
    if(awning!=='none'&&!v.awnDropped&&v.ay-v.aN*.22-.25<2-1e-6)errors.push(pid+'/'+fid+': drip');
    if(!['none','painted','blade','standee'].includes(sign)&&v.sy1-v.sy0<.45)errors.push(pid+'/'+fid+': sign');if(v.Wo<1.6)errors.push(pid+'/'+fid+': opening');
    if(a.tris>DATA.budgets.trisPerFront[p.d3?'player':'ambient'][profile])errors.push(pid+'/'+fid+': budget');report.maxTris[profile]=Math.max(report.maxTris[profile]||0,a.tris);
   }
  }
  const nAwn=Object.keys(p.awnings).reduce((s,a)=>s+(a==='none'?1:p.awnCol.length),0);report.signatures[pid]=Object.keys(p.closures).length*nAwn*Object.keys(p.signs).length*p.schemes.length*p.cards.length*4*2*Math.max(1,p.words.length);
 }
 return report;
}
