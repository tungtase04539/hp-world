import LOP_IMPORT from '../../../content/nq/rooms/lop_hoc.json' with {type:'json'};
import {contentTable,contentText,uiWrap,uiPlain,drawUiText} from '../../shared/ui_text.js';
import {canvasTexture,checkTier,createTracker} from '../kit.js';
import {recoverFaces} from '../../shared/font_guard.js';

const LOP = contentTable(LOP_IMPORT,'content/nq/rooms/lop_hoc.json');
const FONT = '"Be Vietnam Pro", sans-serif';

export function wrapText(t, maxWidth, measure) {
  return uiWrap(t,maxWidth,measure);
}

export function createBlackboard({tier=1,lang='vi'}={}) {
  checkTier(tier);
  const fallback = contentText(LOP,'header',lang);
  const scale = tier < 2 ? 1 : 2, width = 1536*scale, height = 512*scale;
  const tracker = createTracker();
  const canvas = document.createElement('canvas');
  const texture = canvasTexture({width,height,tracker,createCanvas:()=>canvas,draw:ctx=>{
    ctx.fillStyle = LOP.palette.chalk; ctx.fillRect(0,0,width,height);
  }});
  const ctx = canvas.getContext('2d');
  let disposed = false, loaded = typeof document.fonts?.load !== 'function', fallbackFont = false, recovery = null;
  let cards = [], heading = fallback, notice = null, wiped=0;
  const setFont = size => { ctx.font = '400 '+size+'px '+FONT; };
  const linesFor = (t,maxWidth) => wrapText(t,maxWidth,s=>ctx.measureText(s).width);

  function paint() {
    if (disposed) return;
    ctx.fillStyle = LOP.palette.chalk; ctx.fillRect(0,0,width,height);
    // Deterministic chalk dust, with no external raster assets.
    ctx.fillStyle = 'rgba(232,241,221,.035)';
    for (let i=0;i<90;i++) ctx.fillRect((i*173)%width,(i*89)%height,3*scale,scale);
    if (!loaded && !fallbackFont) { texture.needsUpdate = true; return; }
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    const margin = 12*scale, headerHeight = 34;
    let size = tier<2?27:32, lines;
    do { setFont(size); lines = linesFor(heading,width-2*margin); if (lines.length*size*1.28 <= headerHeight) break; size *= .85; } while (size > .1);
    ctx.fillStyle = '#f1f4df';
    lines.forEach((t,i)=>drawUiText(ctx,t,margin,6+i*size*1.2,width-2*margin));
    ctx.fillStyle = 'rgba(236,241,218,.5)'; ctx.fillRect(margin,43,width-2*margin,scale);
    // Two rows leave the lower third green at high tiers. Keep the measured
    // body sizes, including the fallback for 140-character cards.
    const columns=tier<2?3:4, bodySize=tier<2?37:48, sigSize=bodySize*(tier<2?.72:.74);
    // NQA12: an optional ceremony-clock line in yellow chalk under the rule; cards start below it.
    let contentTop=48;
    if (notice) {
      let noticeSize=tier<2?44:64, noticeLines;
      do { setFont(noticeSize); noticeLines=linesFor(notice,width-2*margin); if (noticeLines.length<=1) break; noticeSize*=.94; } while (noticeSize>20);
      ctx.fillStyle='#ffe08a';
      noticeLines.forEach((t,i)=>drawUiText(ctx,t,margin,52+i*noticeSize*1.2,width-2*margin));
      contentTop=Math.round(52+noticeLines.length*noticeSize*1.3);
    }
    const colWidth=width/columns;
    const layout=(count,rows,compact=false,areaHeight=height)=>{
      const visible=cards.slice(-count), rowHeight=(areaHeight-contentTop)/rows;
      const blocks=visible.map(card=>{
        setFont(bodySize);const body=linesFor(card.text,colWidth);
        setFont(sigSize);const signature=linesFor(card.sig,colWidth);
        const available=rowHeight-signature.length*sigSize*1.28-3;
        const leading=compact?Math.min(1.24,available/(body.length*bodySize)):1.24;
        return {body,signature,leading};
      });
      return {visible,blocks,rowHeight,fits:blocks.every(b=>b.leading>=1.02 && b.body.length*bodySize*b.leading+b.signature.length*sigSize*1.28+3<=rowHeight+1e-6)};
    };
    const rows=2,writingHeight=tier<2?height:height*.68;
    // Reserve empty chalkboard instead of stretching short cards over the face.
    let page=layout(tier<2?6:8,rows,false,writingHeight);
    if(!page.fits)page=layout(tier<2?3:8,tier<2?1:2,true);
    page.blocks.forEach(({body,signature,leading},index)=>{
      const x=index%columns*colWidth,y=contentTop+Math.floor(index/columns)*page.rowHeight;
      setFont(bodySize);ctx.fillStyle='#f4f4e5';
      body.forEach((t,i)=>drawUiText(ctx,t,x,y+i*bodySize*leading,colWidth));
      setFont(sigSize);ctx.fillStyle='#c5d6bd';
      const sigY=y+body.length*bodySize*leading+3;
      signature.forEach((t,i)=>drawUiText(ctx,t,x,sigY+i*sigSize*1.28,colWidth));
    });
    texture.needsUpdate = true;
  }

  function update(messages,{header=fallback,clock=null}={}) {
    if (disposed) throw new Error('nq_chalk_disposed');
    if (!Array.isArray(messages)) throw new TypeError('nq_messages_array_required');
    uiPlain(header);
    if (clock !== null) uiPlain(clock);
    for (const card of messages) { uiPlain(card?.text); uiPlain(card?.sig); }
    // Input order is oldest to newest; retain immutable UiText values by reference.
    cards = messages.slice(-12).map(card=>({text:card.text,sig:card.sig}));
    heading = header; notice = clock; wiped=0;paint();
  }
  // FONT2 19/11: degrade, never reject. NQV5FIX (NQVERIFY5 M1): a failed face paints the fallback stack at once
  // (one warning per tag, however many boards) and repaints with the real face when the shared retry reloads it.
  const fonts = document.fonts;
  const ready = loaded ? Promise.resolve() : Promise.resolve(fonts.load('400 18px "Be Vietnam Pro"',uiPlain(contentText(LOP,'header','vi')))).then(()=>{loaded=true;paint();},error=>new Promise(resolve=>{
    recovery = recoverFaces({set:fonts,tag:'nq blackboard',faces:[['Be Vietnam Pro',400]],failed:error,
      onFail:()=>{fallbackFont=true;paint();resolve();},onReady:()=>{loaded=true;fallbackFont=false;paint();resolve();}});
  }));
  paint();
  return {texture,canvas,ready,update,wipe(progress){
    if(disposed)return;const amount=Math.max(0,Math.min(1,progress));
    if(amount<wiped)wiped=0;ctx.fillStyle=LOP.palette.chalk;ctx.fillRect(width*wiped,48,width*(amount-wiped),height-48);wiped=amount;texture.needsUpdate=true;
  },dispose(){
    if (disposed) return;
    disposed = true; recovery?.stop(); cards = []; tracker.dispose(); canvas.width = canvas.height = 1;
  }};
}
