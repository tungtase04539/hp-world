// Inactive lettering factory. Every raster surface and texture belongs to this instance.
import * as THREE from 'three';
import {BUDGET} from '../budget.js';
import {STREET_SIGN_SYSTEM as SYSTEM} from './street_data.js';
import {rng} from './seed.js';

const MiB = 1024 * 1024;
const freeze = value => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};
export const STREET_SIGN_PALETTES = freeze(Object.fromEntries(Object.entries(SYSTEM.palettes).map(([id, row]) => [id, [...row]])));
const ranges = {
  vietnamese: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};
export const STREET_SIGN_FONTS = freeze([
  ['Be Vietnam Pro','be-vietnam-pro',700], ['Baloo 2','baloo-2',800], ['Saira Condensed','saira-condensed',700],
].flatMap(([family, slug, weight]) => Object.keys(ranges).map(subset => ({family, weight, subset,
  path: `assets/fonts/${slug}-${subset}-${weight}-normal.woff2`, unicodeRange: ranges[subset]}))));
const descriptorKeys = ['id','bayId','groupId','cell','shopType','frame','palette','substrate','age','words','blade','size','pose','lit'];
const wordSet = new Set([...SYSTEM.words, ...SYSTEM.extra_words]);
const finite = n => typeof n === 'number' && Number.isFinite(n);
const sameKeys = (o, keys) => o && typeof o === 'object' && Object.keys(o).sort().join('|') === [...keys].sort().join('|');

export function validateStreetSign(sign) {
  if (!sameKeys(sign, descriptorKeys)) throw Error('Invalid sign descriptor keys');
  for (const key of ['id','bayId','groupId','cell']) if (typeof sign[key] !== 'string' || !sign[key] || sign[key].length > 512) throw Error('Invalid sign ID/cell');
  const shop = SYSTEM.shop_types[sign.shopType], frame = SYSTEM.frames[sign.frame];
  if (!shop || !frame) throw Error('Invalid sign type/frame');
  if (!shop.words.length) throw Error('Authored no-sign type has no words');
  if (!Object.hasOwn(STREET_SIGN_PALETTES, sign.palette) || !Object.hasOwn(shop.pal, sign.palette)) throw Error('Invalid sign palette/type join');
  if (!frame.substrate.filter((_, i) => i % 2 === 0).includes(sign.substrate)) throw Error('Invalid sign substrate');
  if (!finite(sign.age) || sign.age < 0 || sign.age > 1 || !Array.isArray(sign.size) || sign.size.length !== 2 || !sign.size.every(n => finite(n) && n > 0 && n <= 100)) throw Error('Invalid sign age/size');
  if (!sameKeys(sign.pose, ['x','y','z','yaw']) || !Object.values(sign.pose).every(finite)) throw Error('Nonfinite sign pose');
  if (typeof sign.blade !== 'boolean' || sign.blade !== (sign.frame === 'blade') || typeof sign.lit !== 'boolean') throw Error('Invalid sign blade/lit');
  if (!sameKeys(sign.words, ['primary','secondary']) || !wordSet.has(sign.words.primary) || (sign.words.secondary !== null && !wordSet.has(sign.words.secondary))) throw Error('Unauthored sign word');
  // XB5b1 may choose a globally authored secondary; primary is always this type's source variant.
  if (![...shop.words, ...shop.alt].includes(sign.words.primary)) throw Error('Invalid sign word/type join');
  return freeze({...Object.fromEntries(descriptorKeys.map(key=>[key,sign[key]])), size:[...sign.size],
    pose:Object.fromEntries(['x','y','z','yaw'].map(key=>[key,sign.pose[key]])), words:{primary:sign.words.primary,secondary:sign.words.secondary}});
}

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  promise.catch(() => {});
  return {promise, resolve, reject};
};
const errorOf = error => error instanceof Error ? error : Error(String(error));
const defaultCanvas = ({width, height}) => {
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, height) : globalThis.document?.createElement('canvas');
  if (!canvas) throw Error('An owned canvas factory is required');
  canvas.width = width; canvas.height = height; return canvas;
};
const defaultTexture = canvas => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Half-texel UV inset + solid gutters; no cross-cell automatic mip filtering.
  texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  return texture;
};
function dimensions(profile, frame, kind) {
  const [long, short] = SYSTEM.lettering.atlas.band_px[profile];
  const scale = kind === 'card' && profile !== 'T0' ? .5 : 1;
  const [w, h] = frame === 'blade' ? [short,long] : frame === 'standee' ? [long/2,long] : frame === 'cube' ? [long/2,long/2] : [long,short];
  return [w*scale,h*scale];
}
const fontString = (style, size) => `${style.weight} ${size}px "${style.family}"`;
function glyphMetrics(g, text) {
  const m = g.measureText(text), fields = ['width','actualBoundingBoxLeft','actualBoundingBoxRight','actualBoundingBoxAscent','actualBoundingBoxDescent'];
  if (!fields.every(k => finite(m[k])) || m.width < 0 || m.actualBoundingBoxAscent + m.actualBoundingBoxDescent < 0) throw Error('Actual glyph bounds are required'); // Ink height: ascent + descent >= 0.
  return {advance:m.width, left:m.actualBoundingBoxLeft, right:m.actualBoundingBoxRight, ascent:m.actualBoundingBoxAscent, descent:m.actualBoundingBoxDescent};
}
function* runMetrics(g, text, style, size, id) {
  let advance = 0;
  const glyphs = [],characters=[...text];
  for(let i=0;i<characters.length;i++){
    const char=characters[i];g.font = fontString(style, size);
    const m = glyphMetrics(g, char);
    yield;
    const random = rng(id, text+':'+i, 7), painted = !!style.jitter;
    const rotation = painted ? (random()*2-1)*style.jitter.rot_deg*Math.PI/180 : 0;
    const jitterScale = painted ? 1+(random()*2-1)*style.jitter.scale : 1;
    const baselineJitter = painted ? (random()*2-1)*style.jitter.baseline_px : 0;
    const bleed = style.bleed_px ?? 0, cos = Math.cos(rotation)*jitterScale, sin = Math.sin(rotation)*jitterScale;
    const corners = [[-m.left-bleed,-m.ascent-bleed],[m.right+bleed,-m.ascent-bleed],[m.right+bleed,m.descent+bleed],[-m.left-bleed,m.descent+bleed]]
      .map(([x,y]) => [advance+cos*x-sin*y,baselineJitter+sin*x+cos*y]);
    const bounds = [Math.min(...corners.map(p=>p[0])),Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[1]))];
    glyphs.push({text:char, x:advance, y:baselineJitter, fontSize:size, ...m, rotation, jitterScale, baselineJitter, bleed, bounds});
    advance += m.advance + size*SYSTEM.lettering.layout.letter_spacing_em;
  }
  return {glyphs, bounds:union(glyphs.map(x=>x.bounds))};
}
const union = rows => rows.length ? [Math.min(...rows.map(b=>b[0])),Math.min(...rows.map(b=>b[1])),Math.max(...rows.map(b=>b[2])),Math.max(...rows.map(b=>b[3]))] : [0,0,0,0];
function* layoutRows(g, sign, width, height, primary, secondary, shrink, styleName=SYSTEM.shop_types[sign.shopType].font) {
  const shop = SYSTEM.shop_types[sign.shopType], style = SYSTEM.lettering.fonts[styleName];
  // Fit in isotropic world units, then compensate for the fixed atlas cell aspect.
  // Mapping a 4:1 raster onto a narrow authored face must not squash the letters again.
  const aspectScaleX=sign.size?width*sign.size[1]/(height*sign.size[0]):1, designWidth=width/aspectScaleX;
  const margin = SYSTEM.lettering.layout.margin_x_frac, innerW = designWidth*(1-2*margin), innerH = height*(1-2*margin);
  const picto = shop.picto && !['blade','standee','cube'].includes(sign.frame) ? shop.picto : null;
  const iconWidth = picto ? Math.min(innerH*.65, innerW*.15) : 0;
  const x = designWidth*margin+iconWidth, w = innerW-iconWidth;
  const rows = sign.blade ? primary.split(' ').map(text=>({text,role:'primary'})) : [{text:primary,role:'primary'}, ...(secondary ? [{text:secondary,role:'secondary'}] : [])];
  if (rows.some(r=>[...r.text].length>SYSTEM.lettering.layout.max_chars_line)) return null;
  const lines = [], glyphs = [];
  for (let i=0; i<rows.length; i++) {
    const row = rows[i], rowH = sign.blade ? innerH/rows.length : secondary ? innerH*(i ? .32 : .65) : innerH*.76;
    const top = height*margin + (sign.blade ? i*rowH : i ? innerH*.68 : (secondary ? 0 : innerH*.12));
    let size = rowH, run, scaleX;
    for (let fit=0; fit<80; fit++) {
      run = yield* runMetrics(g,row.text,style,size,sign.id);
      const height=run.bounds[3]-run.bounds[1];
      // Accents determine the vertical fit before deciding any width fallback.
      const vertical=Math.min(1,rowH/height,sign.blade?rowH/(size*SYSTEM.lettering.layout.line_height):1);
      if(vertical<1-1e-8){size*=Math.min(.98,vertical*.995);continue;}
      scaleX = Math.min(1,w/(run.bounds[2]-run.bounds[0]));
      if (scaleX>=.88) break;
      if (!shrink || fit===79) return null;
      size *= .9;
    }
    const dx = x+(w-(run.bounds[2]-run.bounds[0])*scaleX)/2-run.bounds[0]*scaleX;
    const dy = top+(rowH-(run.bounds[3]-run.bounds[1]))/2-run.bounds[1];
    for (const glyph of run.glyphs) glyphs.push({...glyph, x:dx+glyph.x*scaleX, y:dy+glyph.y, scaleX,
      bounds:[dx+glyph.bounds[0]*scaleX,dy+glyph.bounds[1],dx+glyph.bounds[2]*scaleX,dy+glyph.bounds[3]]});
    lines.push({text:row.text, role:row.role, fontSize:size, scaleX, bounds:union(glyphs.slice(-run.glyphs.length).map(x=>x.bounds))});
  }
  const rasterBounds=b=>[b[0]*aspectScaleX,b[1],b[2]*aspectScaleX,b[3]];
  const rasterGlyphs=glyphs.map(glyph=>({...glyph,x:glyph.x*aspectScaleX,canvasScaleX:glyph.scaleX*aspectScaleX,bounds:rasterBounds(glyph.bounds)}));
  return {frame:sign.frame,width,height,words:{primary,secondary},style:styleName,picto,iconWidth,aspectScaleX,
    lines:lines.map(line=>({...line,bounds:rasterBounds(line.bounds)})),glyphs:rasterGlyphs,bounds:union(rasterGlyphs.map(x=>x.bounds)),fallback:[]};
}
function* layoutSign(g, sign, profile) {
  const [w,h] = dimensions(profile, sign.frame, 'near'), shop = SYSTEM.shop_types[sign.shopType];
  const sourceSecondary = SYSTEM.frames[sign.frame].max_lines > 1 && !sign.blade ? sign.words.secondary : null;
  let primary = sign.words.primary, secondary = sourceSecondary, layout = yield* layoutRows(g,sign,w,h,primary,secondary,false);
  const fallback = [];
  if (!layout && secondary) { secondary=null; fallback.push('secondary-removed'); layout=yield* layoutRows(g,sign,w,h,primary,null,false); }
  if (!layout) {
    const variants = [...new Set([...shop.alt,...shop.words])].filter(word=>word.length<primary.length).sort((a,b)=>b.length-a.length || (a<b?-1:1));
    for (const variant of variants) { primary=variant; layout=yield* layoutRows(g,sign,w,h,primary,secondary,false); if(layout) break; }
    if (primary!==sign.words.primary) fallback.push('shorter-source');
  }
  if (!layout) { layout=yield* layoutRows(g,sign,w,h,primary,secondary,true); fallback.push('shrink'); }
  if (!layout) throw Error('Authored word cannot fit sign layout');
  layout.fallback=fallback;
  return freeze(layout);
}
// The card is resampled from the canonical scratch raster. Font hinting cannot change its words/bounds.
function cardLayout(layout, profile, kind) {
  if(kind!=='card'||profile==='T0')return layout;
  const {width:w,height:h}=layout,scale=.5,bounds=b=>b.map(n=>n*scale);
  return freeze({...layout,width:w*scale,height:h*scale,iconWidth:layout.iconWidth*scale,bounds:bounds(layout.bounds),
      lines:layout.lines.map(line=>({...line,fontSize:line.fontSize*scale,bounds:bounds(line.bounds)})),
      glyphs:layout.glyphs.map(g=>({...g,x:g.x*scale,y:g.y*scale,fontSize:g.fontSize*scale,advance:g.advance*scale,left:g.left*scale,right:g.right*scale,
        ascent:g.ascent*scale,descent:g.descent*scale,baselineJitter:g.baselineJitter*scale,bleed:g.bleed*scale,bounds:bounds(g.bounds)}))});
}

// Original geometric pictograms; all 33 authored IDs have explicit paths.
function pictogram(g, id, x, y, size) {
  if (!id) return;
  g.save(); g.translate(x,y); g.scale(size,size); g.lineWidth=.055; g.lineCap='round'; g.lineJoin='round';
  const line=(...p)=>{g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);};
  const circle=(x,y,r)=>{g.moveTo(x+r,y);g.arc(x,y,r,0,Math.PI*2);};
  g.beginPath();
  switch(id) {
    case 'bowl': g.arc(.5,.38,.36,0,Math.PI); line(.14,.38,.86,.38); line(.36,.8,.64,.8); break;
    case 'cup': g.rect(.18,.24,.5,.5); g.arc(.69,.44,.18,-Math.PI/2,Math.PI/2); line(.14,.84,.8,.84); break;
    case 'glass_tea': line(.24,.15,.32,.86,.68,.86,.76,.15,.24,.15); line(.3,.45,.7,.45); break;
    case 'baguette': g.ellipse(.5,.5,.43,.19,-.6,0,Math.PI*2); line(.3,.35,.4,.55); line(.5,.23,.6,.43); break;
    case 'crab': g.ellipse(.5,.56,.25,.18,0,0,Math.PI*2); line(.25,.5,.1,.25,.18,.13); line(.75,.5,.9,.25,.82,.13); for(let i=0;i<3;i++){line(.3,.52+i*.1,.08,.48+i*.17);line(.7,.52+i*.1,.92,.48+i*.17);} break;
    case 'fish': g.ellipse(.45,.5,.3,.19,0,0,Math.PI*2); line(.74,.5,.94,.25,.94,.75,.74,.5); circle(.28,.46,.025); break;
    case 'shrimp': g.arc(.52,.49,.3,-Math.PI*.7,Math.PI*.7); line(.7,.72,.92,.77,.84,.56); for(let i=0;i<4;i++)line(.24+i*.1,.54,.19+i*.1,.79); break;
    case 'pot': g.rect(.2,.35,.6,.4); line(.12,.3,.88,.3); line(.4,.18,.6,.18); line(.2,.43,.06,.43); line(.8,.43,.94,.43); break;
    case 'cake': g.rect(.15,.47,.7,.35); line(.15,.58,.85,.58); line(.5,.22,.5,.47); circle(.5,.14,.045); break;
    case 'wrench': line(.24,.86,.63,.47); g.arc(.7,.29,.22,Math.PI*.8,Math.PI*2.2); line(.51,.15,.68,.33,.86,.16); circle(.2,.85,.06); break;
    case 'tyre': circle(.5,.5,.37); circle(.5,.5,.22); for(let i=0;i<8;i++){const a=i*Math.PI/4;line(.5+.25*Math.cos(a),.5+.25*Math.sin(a),.5+.35*Math.cos(a+.1),.5+.35*Math.sin(a+.1));} break;
    case 'scooter': circle(.22,.74,.14); circle(.8,.74,.14); line(.22,.7,.45,.7,.59,.43,.76,.43,.8,.7); line(.66,.43,.6,.2,.76,.2); line(.28,.4,.5,.4); break;
    case 'scissors': circle(.27,.73,.16); circle(.73,.73,.16); line(.3,.64,.78,.12); line(.7,.64,.22,.12); break;
    case 'comb': line(.15,.22,.85,.22,.85,.43,.15,.43,.15,.22); for(let i=0;i<7;i++)line(.2+i*.1,.43,.2+i*.1,.83); break;
    case 'shirt': line(.3,.17,.4,.28,.6,.28,.7,.17,.94,.36,.78,.54,.7,.46,.7,.86,.3,.86,.3,.46,.22,.54,.06,.36,.3,.17); break;
    case 'shoe': line(.15,.24,.37,.27,.54,.56,.88,.63,.93,.81,.12,.81,.15,.24); line(.39,.45,.55,.43); break;
    case 'phone': g.rect(.27,.09,.46,.82); line(.3,.21,.7,.21); circle(.5,.81,.025); break;
    case 'laptop': g.rect(.2,.17,.6,.48); line(.2,.65,.07,.83,.93,.83,.8,.65); break;
    case 'plug': line(.3,.12,.3,.37); line(.7,.12,.7,.37); g.rect(.23,.37,.54,.3); line(.5,.67,.5,.9); break;
    case 'cross_plus': line(.37,.13,.63,.13,.63,.37,.87,.37,.87,.63,.63,.63,.63,.87,.37,.87,.37,.63,.13,.63,.13,.37,.37,.37,.37,.13); break;
    case 'tooth': g.moveTo(.5,.2); g.bezierCurveTo(.05,-.04,.12,.6,.3,.88); g.bezierCurveTo(.45,1,.37,.52,.5,.52); g.bezierCurveTo(.63,.52,.55,1,.7,.88); g.bezierCurveTo(.88,.6,.95,-.04,.5,.2); break;
    case 'glasses': circle(.25,.53,.2); circle(.75,.53,.2); line(.45,.5,.55,.5); break;
    case 'ring': circle(.5,.62,.27); line(.35,.28,.5,.08,.65,.28,.5,.4,.35,.28); break;
    case 'flower': for(let i=0;i<5;i++){const a=i*Math.PI*2/5;circle(.5+Math.sin(a)*.2,.36+Math.cos(a)*.2,.13);} line(.5,.59,.5,.92); line(.5,.8,.25,.67); break;
    case 'book': line(.5,.23,.1,.14,.1,.78,.5,.87,.9,.78,.9,.14,.5,.23,.5,.87); break;
    case 'camera': g.rect(.1,.3,.8,.5); g.rect(.24,.19,.23,.11); circle(.54,.55,.19); break;
    case 'bed': line(.1,.18,.1,.87); line(.1,.62,.91,.62,.91,.87); g.rect(.14,.4,.25,.2); line(.4,.39,.91,.39,.91,.62); break;
    case 'key': circle(.31,.35,.2); line(.45,.51,.85,.91); line(.65,.71,.79,.57); line(.75,.81,.89,.67); break;
    case 'bottle': line(.4,.1,.6,.1,.6,.32,.72,.45,.72,.87,.28,.87,.28,.45,.4,.32,.4,.1); line(.3,.59,.7,.59); break;
    case 'bag': g.rect(.19,.34,.62,.55); g.moveTo(.34,.34); g.arc(.5,.34,.16,Math.PI,Math.PI*2); break;
    case 'star': for(let i=0;i<=10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?.18:.43; if(i)g.lineTo(.5+Math.cos(a)*r,.5+Math.sin(a)*r);else g.moveTo(.5+Math.cos(a)*r,.5+Math.sin(a)*r);} break;
    case 'house': line(.08,.45,.5,.12,.92,.45); line(.21,.36,.21,.87,.79,.87,.79,.36); g.rect(.42,.6,.16,.27); break;
    case 'pen': line(.18,.86,.28,.6,.75,.13,.88,.26,.41,.73,.18,.86); line(.28,.6,.41,.73); break;
    default: throw Error('Unknown authored pictogram');
  }
  g.stroke(); g.restore();
}
function paintFrame(g, sign, layout) {
  const [bg,fg,accent]=STREET_SIGN_PALETTES[sign.palette], {width:w,height:h}=layout;
  g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); g.fillStyle=bg; g.fillRect(0,0,w,h);
  g.strokeStyle=accent; g.lineWidth=Math.max(1,Math.min(w,h)*.025);
  g.strokeRect(w*.025,h*.025,w*.95,h*.95);
  if (['lightbox','blade','cube'].includes(sign.frame)) { g.strokeStyle=fg; g.lineWidth=Math.max(1,Math.min(w,h)*.012); g.strokeRect(w*.042,h*.042,w*.916,h*.916); }
  if (['cart','kiosk','banner'].includes(sign.frame)) { g.fillStyle=accent; g.fillRect(0,h*.025,w,h*.025); g.fillRect(0,h*.95,w,h*.025); }
  if (sign.frame==='standee') { g.strokeRect(w*.05,h*.045,w*.90,h*.91); }
  if (sign.frame==='plate') { g.fillStyle=accent; g.fillRect(w*.03,h*.32,w*.008,h*.36); g.fillRect(w*.962,h*.32,w*.008,h*.36); }
  // Procedural substrate grain lives at the perimeter and never changes the ink palette.
  const random=rng(sign.id,'substrate',7); g.globalAlpha=sign.age*.2; g.fillStyle=accent;
  for(let i=0;i<12;i++)g.fillRect(random()*w,h*(random()<.5?.008:.983),1+random()*w*.02,Math.max(1,h*.006));
  g.globalAlpha=1; g.strokeStyle=fg; g.fillStyle=fg;
  if(layout.picto){g.save();g.scale(layout.aspectScaleX,1);pictogram(g,layout.picto,w/layout.aspectScaleX*.06,h*.5-layout.iconWidth*.43,layout.iconWidth*.86);g.restore();}
}

export function createStreetSignAtlas(options = {}) {
  const profile=options.profile??'T3', policy=BUDGET[profile];
  if(!policy)throw Error('Unknown sign profile');
  const createCanvas=options.createCanvas??defaultCanvas, createTexture=options.createTexture??defaultTexture;
  const clock=options.clock??(()=>performance.now()), budgetMs=options.sliceBudgetMs??4;
  if(typeof clock!=='function'||!finite(budgetMs)||budgetMs<=0||budgetMs>16)throw Error('Invalid paint slice budget/clock');
  const pageSize=['T1','T0'].includes(profile)?512:SYSTEM.lettering.atlas.page_px;
  const [long,short]=SYSTEM.lettering.atlas.band_px[profile], unit=profile==='T0'?short:short/2, grid=pageSize/unit;
  const wholeBudgetBytes=policy.gfx2TexMiB*MiB, usedBytes=options.wholeUsedBytes??0;
  if(!finite(usedBytes)||usedBytes<0||usedBytes>=wholeBudgetBytes)throw Error('Invalid whole-profile sign budget');
  const budgetBytes=Math.min(options.budgetBytes??wholeBudgetBytes/2,wholeBudgetBytes-usedBytes);
  const reservedBufferBytes=options.reservedBufferBytes??0;
  if(!finite(reservedBufferBytes)||reservedBufferBytes<0)throw Error('Invalid owned buffer reserve');
  const requestedPages=options.maxPages??4, scratchReserve=long*long*4, pageBytes=pageSize*pageSize*4;
  if(!finite(budgetBytes)||budgetBytes<=0||!Number.isInteger(requestedPages)||requestedPages<1||requestedPages>4)throw Error('Invalid atlas page/budget bound');
  const occupancyBytes=grid*grid*4;
  const maxPages=Math.min(requestedPages,Math.floor((budgetBytes-scratchReserve-reservedBufferBytes)/(pageBytes*2+occupancyBytes)));
  if(maxPages<1)throw Error('Sign atlas cannot fit whole/profile budget');
  const minArea=dimensions(profile,'band','card').reduce((a,b)=>a*b), capacity=Math.floor(maxPages*pageSize*pageSize/minArea);
  const maxPending=Math.min(options.maxPending??capacity,capacity);
  if(!Number.isInteger(maxPending)||maxPending<1)throw Error('Invalid bounded paint queue');
  const records=new Map(), pages=[], ownedFonts=new Set(), meshes=[];
  let scratch=null, queue=[], active=null, disposed=false, lost=false, generation=0, serial=0, tick=0, timer=null;
  let fontsReady, fontsLoaded=false, fontError=null, fontAbort=null;
  let renderer=options.renderer, rendererGate=deferred(), workAbort=deferred(), admissionError=null;
  if(renderer?.initTexture)rendererGate.resolve(renderer);
  const counts={slices:0,painted:0,failed:0,evictions:0,cancelled:0,overBudgetSlices:0,restores:0};
  const schedule=options.schedule??(fn=>setTimeout(fn,0)), cancel=options.cancelSchedule??clearTimeout;
  function releaseFonts(){for(const face of ownedFonts)(options.fontSet??globalThis.document?.fonts)?.delete(face);ownedFonts.clear();}
  function openFonts(){
    fontsLoaded=false; fontError=null;
    const gen=generation, set=options.fontSet??globalThis.document?.fonts, Face=options.FontFace??globalThis.FontFace;
    fontAbort=deferred();
    const work=(async()=>{
      if(!set||!Face)throw Error('FontFace and a FontFaceSet are required');
      const faces=STREET_SIGN_FONTS.map(f=>new Face(f.family,`url("${new URL('../../../'+f.path,import.meta.url).href}?v=2")`,{weight:String(f.weight),style:'normal',unicodeRange:f.unicodeRange}));
      const loaded=await Promise.allSettled(faces.map(face=>face.load()));
      const failed=loaded.find(r=>r.status==='rejected'); if(failed)throw failed.reason;
      if(disposed||lost||gen!==generation)throw Error('Stale font work');
      for(const face of faces){set.add(face);ownedFonts.add(face);}
      await set.ready;
      if(disposed||lost||gen!==generation)throw Error('Stale font work');
      for(const [family,weight] of [['Be Vietnam Pro',700],['Be Vietnam Pro',800],['Baloo 2',800],['Saira Condensed',700]]){
        await set.load(`${weight} 32px "${family}"`,'ỂỘỖỮ ĐĂÂÊÔƠƯ ABC');
        if(typeof set.check==='function'&&!set.check(`${weight} 32px "${family}"`,'ỂỘỖỮ ABC'))throw Error('Bundled sign font not ready');
      }
      if(disposed||lost||gen!==generation)throw Error('Stale font work');
      fontsLoaded=true; kick();
    })();
    fontsReady=Promise.race([work,fontAbort.promise]).catch(error=>{
      if(gen===generation){fontError=errorOf(error);releaseFonts();for(const rec of [...records.values()])if(rec.state!=='ready')fail(rec,fontError);}
      throw error;
    });
    fontsReady.catch(()=>{});
  }
  function dropSlot(rec){
    if(!rec.slot)return;
    const {page,x,y,w,h}=rec.slot;
    for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)page.cells[yy*grid+xx]=0;
    rec.slot=null;
  }
  function fail(rec,error){
    if(rec.state==='failed'||rec.state==='cancelled')return;
    rec.state='failed'; rec.entry=null;rec.placeholder=null;rec.abort.abort();dropSlot(rec); counts.failed++; rec.wait.reject(errorOf(error));
    retireEmptyPages();
  }
  function remove(rec,reason){
    rec.entry=null;rec.placeholder=null;rec.abort.abort();dropSlot(rec); records.delete(rec.key); rec.state='cancelled'; rec.wait.reject(Error(reason));
    queue=queue.filter(r=>r!==rec); if(active?.rec===rec)active=null;
  }
  function retireEmptyPages(){
    while(pages.length&&!pages.at(-1).cells.some(value=>value!==0)){
      const page=pages.pop();page.texture.dispose();page.canvas.width=0;page.canvas.height=0;
    }
  }
  function addPage(){
    const canvas=createCanvas({width:pageSize,height:pageSize,role:'page'});
    let texture;
    try { texture=createTexture(canvas); if(!texture||typeof texture.dispose!=='function')throw Error('Invalid owned atlas texture'); }
    catch(error){canvas.width=0;canvas.height=0;throw error;}
    const page={index:pages.length,canvas,texture,g:canvas.getContext('2d'),cells:new Uint32Array(grid*grid)};
    if(!page.g){texture.dispose();canvas.width=0;canvas.height=0;throw Error('Canvas 2D is required');}
    pages.push(page); return page;
  }
  function findSlot(rec){
    const [width,height]=dimensions(profile,rec.sign.frame,rec.kind), w=width/unit,h=height/unit;
    const find=()=>{
      for(const page of pages)for(let y=0;y<=grid-h;y++)for(let x=0;x<=grid-w;x++){
        let free=true;
        for(let yy=y;free&&yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)if(page.cells[yy*grid+xx]){free=false;break;}
        if(free){for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)page.cells[yy*grid+xx]=rec.serial;return {page,x,y,w,h};}
      }
      return null;
    };
    let slot=find();
    while(!slot){
      if(pages.length<maxPages){addPage();slot=find();continue;}
      const victims=[...records.values()].filter(r=>r!==rec&&r.refs===0&&r.state==='ready').sort((a,b)=>a.used-b.used||a.serial-b.serial);
      if(!victims.length)throw Error('Pinned sign atlas capacity/budget exceeded');
      remove(victims[0],'LRU evicted');counts.evictions++;slot=find();
    }
    return slot;
  }
  function begin(rec){
    if(!scratch)scratch=createCanvas({width:long,height:long,role:'scratch'});
    rec.slot??=findSlot(rec);
    const [w,h]=dimensions(profile,rec.sign.frame,'near');
    scratch.width=w;scratch.height=h;
    const g=scratch.getContext('2d'); if(!g)throw Error('Canvas 2D is required');
    rec.state='painting'; return {rec,g,layout:null,measure:layoutSign(g,rec.sign,profile),next:0,stroked:false};
  }
  function paintGlyph(task,method){
    const {g,layout}=task, glyph=layout.glyphs[task.next], style=SYSTEM.lettering.fonts[layout.style];
    g.save();g.font=fontString(style,glyph.fontSize);g.textBaseline='alphabetic';g.textAlign='left';
    g.translate(glyph.x,glyph.y);g.scale(glyph.canvasScaleX,1);g.rotate(glyph.rotation);g.scale(glyph.jitterScale,glyph.jitterScale);
    g.lineWidth=glyph.bleed*2;
    g[method](glyph.text,0,0);g.restore();
  }
  function commit(task){
    const {rec,layout}=task, {page,x,y,w,h}=rec.slot, rect={x:x*unit,y:y*unit,w:w*unit,h:h*unit};
    page.g.setTransform(1,0,0,1,0,0);page.g.clearRect(rect.x,rect.y,rect.w,rect.h);
    page.g.drawImage(scratch,0,0,scratch.width,scratch.height,rect.x,rect.y,rect.w,rect.h);
    page.texture.needsUpdate=true;rec.state='uploading';
    const gen=generation, abort=workAbort,signal=rec.abort.signal;
    const upload=options.upload??(async texture=>{
      const host=renderer?.initTexture?renderer:await Promise.race([rendererGate.promise,abort.promise]);
      if(disposed||lost||gen!==generation)throw Error('Stale renderer upload');
      host.initTexture(texture);
    });
    Promise.resolve().then(()=>{
      if(disposed||lost||gen!==generation||records.get(rec.key)!==rec||rec.state!=='uploading')throw Error('Stale sign upload');
      return upload(page.texture,{id:rec.sign.id,kind:rec.kind,generation:gen,signal,rect:{...rect},page:page.index});
    }).then(()=>{
      if(disposed||lost||gen!==generation||records.get(rec.key)!==rec||rec.state!=='uploading')return;
      rec.entry=Object.freeze({id:rec.sign.id,kind:rec.kind,page:page.index,texture:page.texture,rect:freeze(rect),
        uv:freeze([(rect.x+.5)/pageSize,1-(rect.y+rect.h-.5)/pageSize,(rect.x+rect.w-.5)/pageSize,1-(rect.y+.5)/pageSize]),layout:cardLayout(layout,profile,rec.kind)});
      rec.state='ready';rec.used=++tick;counts.painted++;rec.wait.resolve(rec.entry);
    },error=>{if(!disposed&&!lost&&gen===generation&&records.get(rec.key)===rec)fail(rec,error);});
  }
  function paintSlice(){
    if(disposed||lost||!fontsLoaded)return 0;
    const start=clock();if(!finite(start))throw Error('Nonfinite paint clock');
    let steps=0;
    while(steps<128&&clock()-start<budgetMs){
      if(!active){const rec=queue.shift();if(!rec)break;if(rec.state!=='queued')continue;
        try{active=begin(rec);}catch(error){fail(rec,error);steps++;continue;}}
      const task=active;
      try {
        if(!task.layout){const step=task.measure.next();if(step.done){if(!step.value)throw Error('Invalid measured sign layout');task.layout=step.value;paintFrame(task.g,task.rec.sign,task.layout);}}
        else if(task.next<task.layout.glyphs.length){
          if(task.layout.glyphs[task.next].bleed&&!task.stroked){paintGlyph(task,'strokeText');task.stroked=true;}
          else{paintGlyph(task,'fillText');task.stroked=false;task.next++;}
        }else{commit(task);active=null;}
      }
      catch(error){fail(task.rec,error);active=null;}
      steps++;
    }
    counts.slices++;if(clock()-start>budgetMs)counts.overBudgetSlices++;
    kick();return steps;
  }
  function kick(){
    if(options.autoSchedule===false||disposed||lost||!fontsLoaded||timer!==null||(!active&&!queue.length))return;
    timer=schedule(()=>{timer=null;paintSlice();});
  }
  function request(value,{kind=profile==='T0'?'card':'near'}={}){
    if(disposed||lost)throw Error(disposed?'Sign atlas disposed':'Sign context lost');
    if(!['near','card'].includes(kind)||(profile==='T0'&&kind!=='card'))throw Error('Invalid sign representation');
    const sign=validateStreetSign(value), signature=JSON.stringify(sign), key=JSON.stringify([sign.id,kind]);
    for(const r of records.values())if(r.sign.id===sign.id&&r.signature!==signature)throw Error('Conflicting sign descriptor ID');
    let rec=records.get(key);
    if(!rec){
      rec={key,sign,kind,signature,serial:++serial,used:++tick,refs:0,state:'queued',entry:null,slot:null,wait:deferred(),abort:new AbortController()};
      if(records.size>=capacity){
        const victim=[...records.values()].filter(r=>r.refs===0&&r.state==='ready').sort((a,b)=>a.used-b.used||a.serial-b.serial)[0];
        if(victim){remove(victim,'LRU evicted');counts.evictions++;}
      }
      const pending=[...records.values()].filter(r=>!['ready','failed','cancelled'].includes(r.state)).length;
      if(pending>=maxPending||records.size>=capacity){rec.state='failed';rec.abort.abort();counts.failed++;admissionError=Error('Bounded sign paint queue/cache capacity exceeded');rec.wait.reject(admissionError);}
      else {
        records.set(key,rec);
        if(options.placeholders){
          try{
            rec.slot=findSlot(rec);
            const {page,x,y,w,h}=rec.slot,rect={x:x*unit,y:y*unit,w:w*unit,h:h*unit};
            page.g.fillStyle=STREET_SIGN_PALETTES[sign.palette][0];page.g.fillRect(rect.x,rect.y,rect.w,rect.h);page.texture.needsUpdate=true;
            rec.placeholder=Object.freeze({id:sign.id,kind,page:page.index,texture:page.texture,rect:freeze(rect),pending:true,
              uv:freeze([(rect.x+.5)/pageSize,1-(rect.y+rect.h-.5)/pageSize,(rect.x+rect.w-.5)/pageSize,1-(rect.y+.5)/pageSize])});
          }catch(error){fail(rec,error);}
        }
        if(rec.state==='queued'){queue.push(rec);if(fontError)fail(rec,fontError);else kick();}
      }
    }
    rec.refs++;rec.used=++tick;let released=false;
    return {get ready(){return rec.wait.promise;},get entry(){return !released&&!disposed&&!lost?(rec.entry??rec.placeholder??null):null;},
      release(){if(released)return;released=true;rec.refs--;rec.used=++tick;
        if(rec.refs===0&&rec.state!=='ready'&&records.get(key)===rec){remove(rec,'Released stale sign work');counts.cancelled++;}}};
  }
  function releaseResources(){
    if(timer!==null){cancel(timer);timer=null;}
    for(const page of pages){page.texture.dispose();page.canvas.width=0;page.canvas.height=0;page.cells=new Uint32Array(0);}pages.length=0;
    if(scratch){scratch.width=0;scratch.height=0;scratch=null;}releaseFonts();
  }
  function releaseIdleScratch(){
    if(active||queue.length||[...records.values()].some(r=>r.state==='uploading'))return false;
    if(scratch){scratch.width=0;scratch.height=0;scratch=null;}return true;
  }
  function contextLost(){
    if(disposed||lost)return;lost=true;generation++;fontsLoaded=false;
    fontAbort.reject(Error('Sign context lost; stale font work cancelled'));workAbort.reject(Error('Sign context lost; stale upload cancelled'));
    for(const rec of records.values()){
      rec.entry=null;rec.placeholder=null;rec.slot=null;rec.abort.abort();rec.wait.reject(Error('Sign context lost; stale work cancelled'));
      rec.wait=deferred();rec.wait.reject(Error('Sign context lost'));rec.state='lost';
    }
    queue=[];active=null;releaseResources();
  }
  function restore(){
    if(disposed)return Promise.reject(Error('Sign atlas disposed'));
    if(!lost)contextLost();lost=false;counts.restores++;workAbort=deferred();admissionError=null;
    for(const rec of [...records.values()]){
      if(!rec.refs){records.delete(rec.key);continue;}
      rec.wait=deferred();rec.abort=new AbortController();rec.state='queued';rec.entry=null;rec.slot=null;queue.push(rec);
    }
    openFonts();return ready();
  }
  function ready(){
    const gen=generation;
    const promise=disposed||lost||admissionError?Promise.reject(admissionError??Error(disposed?'Sign atlas disposed':'Sign context lost')):
      Promise.all([fontsReady,...[...records.values()].map(r=>r.wait.promise)]).then(()=>{if(disposed||lost||gen!==generation)throw Error('Stale sign readiness');return api;});
    promise.catch(()=>{});return promise;
  }
  function frameStats(){
    const cpuBytes=pages.length*pageBytes+(scratch?scratch.width*scratch.height*4:0)+pages.length*grid*grid*4;
    return {profile,pageSize,maxPages,pages:pages.length,capacity,entries:[...records.values()].filter(r=>r.state==='ready').length,
      queued:queue.length,painting:active?1:0,uploading:[...records.values()].filter(r=>r.state==='uploading').length,
      pendingPages:new Set([...records.values()].filter(r=>!['ready','failed','cancelled'].includes(r.state)).map(r=>r.slot?.page.index??'queued')).size,
      pinned:[...records.values()].filter(r=>r.refs>0).length,records:records.size,cpuBytes,textureBytes:pages.length*pageBytes,budgetBytes,
      wholeBudgetBytes,wholeUsedBytes:usedBytes,reservedBufferBytes,canvasCount:pages.length+(scratch?1:0),fontFaces:ownedFonts.size,
      glyphs:[...records.values()].reduce((n,r)=>n+(r.entry?.layout.glyphs.length??0),0),admissionError:admissionError?.message??null,generation,lost,disposed,...counts};
  }
  const target=options.contextTarget;
  const onLost=event=>{event.preventDefault?.();contextLost();}, onRestored=()=>{restore().catch(()=>{});};
  target?.addEventListener('webglcontextlost',onLost);target?.addEventListener('webglcontextrestored',onRestored);
  const api={meshes,get ready(){return ready();},get fontsReady(){return fontsReady;},request,paintSlice,releaseIdleScratch,
    inspectGlyphs(sample,{style='modern',width=256,height=128}={}){
      if(disposed||lost||!fontsLoaded)throw Error('Await live sign fonts before glyph inspection');
      if(typeof sample!=='string'||!sample||[...sample].length>18||!Object.hasOwn(SYSTEM.lettering.fonts,style)||![width,height].every(n=>finite(n)&&n>0&&n<=long))throw Error('Invalid bounded glyph probe');
      if(!scratch)scratch=createCanvas({width:long,height:long,role:'scratch'});
      const generator=layoutRows(scratch.getContext('2d'),{id:'glyph-probe',shopType:'cua_hang',frame:'band',blade:false},width,height,sample,null,true,style);
      let step;do{step=generator.next();}while(!step.done);
      if(!step.value)throw Error('Glyph probe cannot fit');return freeze(step.value);
    },
    get(id,kind=profile==='T0'?'card':'near'){const rec=records.get(JSON.stringify([id,kind]));if(rec?.entry)rec.used=++tick;return disposed||lost?null:rec?.entry??rec?.placeholder??null;},
    update(_camera,view={}){
      if(disposed||lost)return;
      if(view.renderer!==undefined){
        if(!view.renderer||typeof view.renderer.initTexture!=='function')throw Error('Renderer must provide initTexture');
        if(renderer&&renderer!==view.renderer)throw Error('Sign atlas renderer identity is fixed');
        renderer=view.renderer;rendererGate.resolve(renderer);
      }
      paintSlice();
    },frameStats,contextLost,restore,
    dispose(){if(disposed)return;disposed=true;generation++;fontAbort.reject(Error('Sign atlas disposed; stale font work cancelled'));workAbort.reject(Error('Sign atlas disposed; stale upload cancelled'));for(const rec of records.values()){rec.entry=null;rec.abort.abort();rec.wait.reject(Error('Sign atlas disposed; stale work cancelled'));}
      records.clear();queue=[];active=null;releaseResources();target?.removeEventListener('webglcontextlost',onLost);target?.removeEventListener('webglcontextrestored',onRestored);}};
  openFonts();return api;
}
