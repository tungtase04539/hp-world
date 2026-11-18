// NQA34: keepsake card of the school visit. Everything is drawn on a 2D canvas
// on this device (medal art from badge.js, copy from content/nq/keepsake.json)
// and handed over as a PNG blob: nothing is uploaded. Canvas text only: SVG text
// corrupts Vietnamese combining marks.
import COPY_IMPORT from '../../../content/nq/keepsake.json' with {type:'json'};
import {contentTable,contentText,uiFormat,uiPlain,isUiText,drawUiText,setUiText} from '../../shared/ui_text.js';
import {badgeCanvas} from './badge.js';

const COPY=contentTable(COPY_IMPORT,'content/nq/keepsake.json');
export const KEEPSAKE_SIZE=Object.freeze({width:1080,height:1350});
export const KEEPSAKE_FILE='NgoQuyen-TheKyNiem-20-11-2026.png';
export const KEEPSAKE_EVENT='nq-keepsake';
// School palette of the campus plaques: plaque red, medal gold, warm ink.
const RED='#8f1d1d', GOLD='#d7ac50', INK='#3d2a12', MEDAL=640;
const face=(weight,px)=>weight+' '+px+'px "Be Vietnam Pro", sans-serif';

// Pure copy of the card. person = {name: moderated UiText, khoa: 'YYYY–YYYY'};
// guests and visitors without a stored name get no person line.
const namedPerson=person=>!!person&&isUiText(person.name)&&typeof person.khoa==='string'&&/^\d{4}–\d{4}$/.test(person.khoa);
export function keepsakeLines({lang='vi',person=null}={}) {
  return Object.freeze({title:contentText(COPY,'title',lang),
    person:namedPerson(person)?uiFormat(contentText(COPY,'person',lang),{name:person.name,khoa:person.khoa}):null,
    school:contentText(COPY,'school',lang)});
}
function fit(ctx,text,weight,px,min,maxW) {
  for(let size=px;size>min;size-=2){ctx.font=face(weight,size);if(ctx.measureText(uiPlain(text)).width<=maxW)return size;}
  ctx.font=face(weight,min);return min;
}
function diamond(ctx,x,y,r) {ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();ctx.fill();}
function rule(ctx,y,half) {
  const {width:W}=KEEPSAKE_SIZE;
  ctx.strokeStyle=GOLD;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(W/2-half,y);ctx.lineTo(W/2-18,y);ctx.moveTo(W/2+18,y);ctx.lineTo(W/2+half,y);ctx.stroke();
  ctx.fillStyle=RED;diamond(ctx,W/2,y,9);ctx.fillStyle=GOLD;diamond(ctx,W/2-half-12,y,5);diamond(ctx,W/2+half+12,y,5);
}
// medal: a canvas holding drawBadge art (square); null draws the card without it.
export function drawKeepsakeCard(ctx,{lang='vi',person=null,medal=null}={}) {
  if(!ctx)throw new TypeError('invalid_keepsake_context');
  // Each sink gets its content string directly (release UI-text provenance check).
  const {width:W,height:H}=KEEPSAKE_SIZE,title=contentText(COPY,'title',lang),school=contentText(COPY,'school',lang),named=namedPerson(person);
  ctx.save();
  const paper=ctx.createRadialGradient(W/2,H*.42,80,W/2,H*.42,H*.78);paper.addColorStop(0,'#fffaf0');paper.addColorStop(1,'#f3e1b6');
  ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
  // Border: plaque-red band, gold rule, hairline; quarter fans in the corners
  // and a quiet rhythm of gold lozenges along the four sides.
  ctx.strokeStyle=RED;ctx.lineWidth=22;ctx.strokeRect(29,29,W-58,H-58);
  ctx.strokeStyle=GOLD;ctx.lineWidth=5;ctx.strokeRect(52.5,52.5,W-105,H-105);
  ctx.strokeStyle=RED;ctx.lineWidth=2;ctx.strokeRect(68,68,W-136,H-136);
  for(const [cx,cy,a] of [[68,68,0],[W-68,68,Math.PI/2],[W-68,H-68,Math.PI],[68,H-68,-Math.PI/2]]) {
    ctx.strokeStyle=GOLD;ctx.lineWidth=4;
    for(const r of [42,62,82]){ctx.beginPath();ctx.arc(cx,cy,r,a,a+Math.PI/2);ctx.stroke();}
    ctx.fillStyle=RED;diamond(ctx,cx+Math.cos(a+Math.PI/4)*108,cy+Math.sin(a+Math.PI/4)*108,8);
  }
  ctx.fillStyle=GOLD;
  for(let x=220;x<=W-220;x+=40)for(const y of [98,H-98])diamond(ctx,x,y,x%80===60?5:3);
  for(let y=235;y<=H-235;y+=40)for(const x of [98,W-98])diamond(ctx,x,y,y%80===75?5:3);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle=RED;fit(ctx,title,700,66,40,W-250);drawUiText(ctx,title,W/2,200,W-250);
  rule(ctx,262,150);
  if(medal)ctx.drawImage(medal,(W-MEDAL)/2,300,MEDAL,MEDAL);
  // Person and school lines keep 40 px clear of the side lozenges (x = 98).
  let y=1012;
  if(named){const line=uiFormat(contentText(COPY,'person',lang),{name:person.name,khoa:person.khoa});ctx.fillStyle=INK;fit(ctx,line,600,50,28,W-280);drawUiText(ctx,line,W/2,y,W-280);y+=80;}
  else y+=34;
  ctx.fillStyle=RED;fit(ctx,school,600,named?40:46,26,W-280);drawUiText(ctx,school,W/2,y,W-280);
  rule(ctx,y+72,110);
  ctx.restore();
}
// iOS Safari caps total canvas memory: a finished canvas gives its pixels back.
export function freeCanvas(canvas) {if(canvas){canvas.width=0;canvas.height=0;}}

// getPerson(): {name: UiText, khoa} | null; getYear(): year shown on the medal.
// The save control is a real <a download> the player taps (the class photo's
// download path); target=_blank and the visible image cover browsers that ignore
// `download` (iOS in-app web views): open in a tab, or press and hold the image.
// allowed(): has this visitor earned the visit badge? The card is its keepsake.
export function createKeepsake({doc,win=globalThis.window,lang=()=> 'vi',getPerson=()=>null,getYear,allowed=()=>true,toast=()=>{},onChange=()=>{}}) {
  let dead=false,dialog=null,url=null,pending=null,closer=null;
  // NQMISC2: generation prevents a late locale render from resurrecting a closed card.
  let locale=lang(),generation=0;const labels=new Map();
  const plain=key=>uiPlain(contentText(COPY,key,lang()));
  const node=(tag,key,parent,cls)=>{const n=doc.createElement(tag);setUiText(n,contentText(COPY,key,lang()));if(cls)n.className=cls;if(key!=='labels.open')labels.set(n,key);parent.append(n);return n;};
  async function render(language=lang()) {
    let canvas=null,medal=null;
    try{
      try{await Promise.all([doc.fonts?.load?.(face(700,66)),doc.fonts?.load?.(face(600,50))]);}catch{/* fallback font */}
      canvas=doc.createElement('canvas');canvas.width=KEEPSAKE_SIZE.width;canvas.height=KEEPSAKE_SIZE.height;
      const ctx=canvas.getContext('2d');if(!ctx)return null;
      medal=badgeCanvas({document:doc,size:MEDAL,year:getYear(),lang:language});
      drawKeepsakeCard(ctx,{lang:language,person:getPerson(),medal});
      freeCanvas(medal);medal=null;
      return await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    }catch{return null;}
    // The PNG blob now holds the picture: both canvases are released at once.
    finally{freeCanvas(medal);freeCanvas(canvas);}
  }
  function close() {
    generation++;
    if(!dialog)return false;
    closer?.();closer=null;dialog.remove();dialog=null;
    if(url){win.URL.revokeObjectURL(url);url=null;}
    labels.clear();
    onChange(false);return true;
  }
  // quiet: the caller has its own fallback, so a failed render shows no toast.
  function open({quiet=false}={}) {
    if(dead||!allowed())return Promise.resolve(false);
    if(dialog)return Promise.resolve(true);
    pending??=(async()=>{
      const revision=generation;locale=lang();
      let blob=await render(locale);
      while(!dead&&revision===generation&&locale!==lang()){locale=lang();blob=await render(locale);}
      if(dead||revision!==generation)return false;
      if(!blob){if(!quiet)toast(plain('labels.failed'));return false;}
      url=win.URL.createObjectURL(blob);
      // data-hud: touches inside never start the joystick, so press-and-hold works.
      dialog=doc.createElement('section');dialog.className='nq-keepsake';dialog.dataset.nqKeepsake='1';dialog.dataset.hud='1';
      dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',plain('title'));
      const img=doc.createElement('img');img.src=url;img.alt=plain('labels.alt');img.width=KEEPSAKE_SIZE.width;img.height=KEEPSAKE_SIZE.height;dialog.append(img);
      const side=doc.createElement('div');side.className='nq-keepsake-side';dialog.append(side);
      node('h2','title',side);
      const link=node('a','labels.download',side);link.href=url;link.download=KEEPSAKE_FILE;link.target='_blank';link.rel='noopener';
      node('p','labels.hold',side,'nq-keepsake-hold');node('p','labels.note',side,'nq-keepsake-note');
      const shut=node('button','labels.close',side);shut.type='button';shut.onclick=()=>{shut.onclick=null;close();};
      const key=event=>{if(event.key==='Escape'){event.preventDefault?.();close();labels.clear();}};
      doc.addEventListener('keydown',key);closer=()=>doc.removeEventListener('keydown',key);
      doc.body.append(dialog);onChange(true);shut.focus?.();return true;
    })().finally(()=>{pending=null;});
    return pending;
  }
  // NQMISC2: update labels immediately and replace the PNG after it is ready.
  async function refreshLocale() {
    for(const [n,key] of labels){if(n.parentNode)setUiText(n,contentText(COPY,key,lang()));else labels.delete(n);}
    if(!dialog||locale===lang())return;
    const revision=++generation,root=dialog;locale=lang();
    root.setAttribute('aria-label',plain('title'));
    const img=root.querySelector('img');img.alt=plain('labels.alt');
    const blob=await render(locale);
    if(dead||revision!==generation||dialog!==root||!blob)return;
    const old=url;url=win.URL.createObjectURL(blob);img.src=url;root.querySelector('a').href=url;
    if(old)win.URL.revokeObjectURL(old);
  }
  // A button that opens the card, for an existing dialog (activities, passport).
  function offer(parent) {
    if(dead||!parent?.append)return null;
    const button=node('button','labels.open',parent,'nq-keepsake-open');button.type='button';button.dataset.nqKeepsakeOpen='1';
    button.onclick=()=>void open();return button;
  }
  const onRequest=()=>void open();
  win?.addEventListener?.(KEEPSAKE_EVENT,onRequest);
  return {open,close,offer,refreshLocale,isOpen:()=>!!dialog,
    dispose(){if(dead)return;dead=true;win?.removeEventListener?.(KEEPSAKE_EVENT,onRequest);close();labels.clear();}};
}
