import LOP_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import {contentTable,contentText,uiWrap,uiPlain,drawUiText} from '../../shared/ui_text.js';
import {canvasTexture,checkTier,createTracker} from '../kit.js';

const LOP = contentTable(LOP_IMPORT,'content/nq/rooms/lop_hoc.json');
const FONT = '"Be Vietnam Pro", sans-serif';

export function wrapText(t, maxWidth, measure) {
  return uiWrap(t,maxWidth,measure);
}

export function createBlackboard({tier=1,lang='vi'}={}) {
  checkTier(tier);
  const fallback = contentText(LOP,'header',lang);
  const scale = tier < 2 ? 1 : 2, width = 1024*scale, height = 512*scale;
  const tracker = createTracker();
  const canvas = document.createElement('canvas');
  const texture = canvasTexture({width,height,tracker,createCanvas:()=>canvas,draw:ctx=>{
    ctx.fillStyle = LOP.palette.chalk; ctx.fillRect(0,0,width,height);
  }});
  const ctx = canvas.getContext('2d');
  let disposed = false, loaded = typeof document.fonts?.load !== 'function';
  let cards = [], heading = fallback;
  const setFont = size => { ctx.font = '400 '+size+'px '+FONT; };
  const linesFor = (t,maxWidth) => wrapText(t,maxWidth,s=>ctx.measureText(s).width);

  function paint() {
    if (disposed) return;
    ctx.fillStyle = LOP.palette.chalk; ctx.fillRect(0,0,width,height);
    // Deterministic chalk dust, with no external raster assets.
    ctx.fillStyle = 'rgba(232,241,221,.035)';
    for (let i=0;i<90;i++) ctx.fillRect((i*173)%width,(i*89)%height,3*scale,scale);
    if (!loaded) { texture.needsUpdate = true; return; }
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    const margin = 24*scale, headerHeight = 58*scale;
    let size = 27*scale, lines;
    do { setFont(size); lines = linesFor(heading,width-2*margin); if (lines.length*size*1.28 <= headerHeight) break; size *= .85; } while (size > .1);
    ctx.fillStyle = '#f1f4df';
    lines.forEach((t,i)=>drawUiText(ctx,t,margin,14*scale+i*size*1.28,width-2*margin));
    ctx.fillStyle = 'rgba(236,241,218,.5)'; ctx.fillRect(margin,76*scale,width-2*margin,scale);
    const colWidth = (width-2*margin)/3, rowHeight = (height-94*scale)/4, inset = 10*scale;
    cards.forEach((card,index)=>{
      const x = margin+(index%3)*colWidth+inset, y = 88*scale+Math.floor(index/3)*rowHeight;
      const maxWidth = colWidth-2*inset, available = rowHeight-9*scale;
      let bodySize = 17*scale, sigSize, body, signature;
      // Fit every line, including long unbroken words and full 140-character cards.
      do {
        setFont(bodySize); body = linesFor(card.text,maxWidth);
        sigSize = bodySize*.72; setFont(sigSize); signature = linesFor(card.sig,maxWidth);
        if (body.length*bodySize*1.24+signature.length*sigSize*1.28+5*scale <= available) break;
        bodySize *= .88;
      } while (bodySize > .1);
      setFont(bodySize); ctx.fillStyle = '#f4f4e5';
      body.forEach((t,i)=>drawUiText(ctx,t,x,y+i*bodySize*1.24,maxWidth));
      setFont(sigSize); ctx.fillStyle = '#c5d6bd';
      const sigY = y+body.length*bodySize*1.24+4*scale;
      signature.forEach((t,i)=>drawUiText(ctx,t,x,sigY+i*sigSize*1.28,maxWidth));
    });
    texture.needsUpdate = true;
  }

  function update(messages,{header=fallback}={}) {
    if (disposed) throw new Error('nq_chalk_disposed');
    if (!Array.isArray(messages)) throw new TypeError('nq_messages_array_required');
    uiPlain(header);
    for (const card of messages) { uiPlain(card?.text); uiPlain(card?.sig); }
    // Input order is oldest to newest; retain immutable UiText values by reference.
    cards = messages.slice(-12).map(card=>({text:card.text,sig:card.sig}));
    heading = header; paint();
  }
  const ready = loaded ? Promise.resolve() : Promise.resolve(document.fonts.load('400 18px "Be Vietnam Pro"',uiPlain(contentText(LOP,'header','vi')))).then(()=>{loaded=true;paint();});
  paint();
  return {texture,canvas,ready,update,dispose(){
    if (disposed) return;
    disposed = true; cards = []; tracker.dispose(); canvas.width = canvas.height = 1;
  }};
}
