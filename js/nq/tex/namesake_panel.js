import NAMES_IMPORT from '../../../content/nq/namesakes.json' with {type:'json'};
import {contentTable,contentText,drawUiText,uiFormat,uiJoin,uiPlain,uiSlice,uiWrap} from '../../shared/ui_text.js';
import {canvasTexture,fontReady} from '../kit.js';
import {drawNamesakeMotif} from './namesake_motifs.js';

const NAMES=contentTable(NAMES_IMPORT,'content/nq/namesakes.json');
const FONT=' "Be Vietnam Pro",sans-serif';
export function namesakeEntries(person,lang='vi',photoDrawn=false) {
  const text=(node,key)=>contentText(node,key,lang),sep=uiPlain(text(NAMES.labels,'listSep'));
  const title=uiJoin([text(NAMES.labels,'line1'),text(person.tileLines,'line2'),text(person.tileLines,'line3'),text(person,'years')],sep);
  const works=person.works.items.map(item=>item.year?uiFormat(text(NAMES.labels,'workItem'),{title:text(item,'title'),year:text(item,'year')}):text(item,'title'));
  const rows=[title,text(person,'tagline'),...person.facts.map(f=>text(f,lang)),...person.timeline.map(row=>uiFormat(text(NAMES.labels,'timelineRow'),{year:text(row,'year'),text:text(row,'text')})),uiJoin([text(person.works,'label'),uiJoin(works,sep)],sep)];
  if(photoDrawn)rows.push(text(person.photo,'credit'));
  rows.push(uiFormat(text(NAMES.labels,'source'),{domain:uiJoin(person.sources.map(source=>text(source,'domain')),sep)}));
  return rows.map(value=>({id:'namesake_rooms',text:value}));
}

export function createNamesakePanel({tier,tracker,namesake,lang='vi',isDisposed=()=>false}={}) {
  const scale=tier<2?1:1.5,width=1024*scale,height=878*scale;
  const texture=canvasTexture({width,height,tracker,draw:()=>{}}),canvas=texture.image,ctx=canvas.getContext('2d');
  const layout=[];let disposed=false,pending=null,photo=null;
  const text=(node,key)=>contentText(node,key,lang);
  function rows(value,x,y,w,size,kind,{weight=400,leading=1.13,align='left'}={}) {
    ctx.font=weight+' '+size+'px'+FONT;ctx.textAlign=align;
    for(const line of uiWrap(value,w,s=>ctx.measureText(s).width)) {
      layout.push({text:line,x,y,w,size,kind,align,width:ctx.measureText(uiPlain(line).trimEnd()).width});
      drawUiText(ctx,line,align==='center'?x+w/2:x,y,w);y+=size*leading;
    }
    return y;
  }
  function credit() {
    const value=text(namesake.photo,'credit'),italic=text(namesake.photo,'creditItalic'),plain=uiPlain(value),start=plain.indexOf(uiPlain(italic)),end=start+uiPlain(italic).length;
    ctx.fillStyle='#342f27';ctx.textAlign='left';ctx.font='400 18px'+FONT;let y=777,offset=0;
    for(const line of uiWrap(value,320,s=>ctx.measureText(s).width)) {
      const length=uiPlain(line).length,a=Math.max(0,Math.min(length,start-offset)),b=Math.max(a,Math.min(length,end-offset));let x=34;
      for(const [from,to,slant]of [[0,a,false],[a,b,true],[b,length,false]])if(to>from){const part=uiSlice(line,from,to);ctx.font=(slant?'italic ':'')+'400 18px'+FONT;drawUiText(ctx,part,x,y,354-x);x+=ctx.measureText(uiPlain(part)).width;}
      layout.push({text:line,x:34,y,w:320,size:18,kind:'credit',width:ctx.measureText(uiPlain(line).trimEnd()).width,align:'left'});y+=19;offset+=length;
    }
  }
  function paint() {
    if(disposed||isDisposed())return;layout.length=0;
    ctx.save();ctx.scale(scale,scale);ctx.clearRect(0,0,1024,878);ctx.fillStyle='#f7edda';ctx.fillRect(0,0,1024,878);ctx.strokeStyle='#ad8a4e';ctx.lineWidth=5;ctx.strokeRect(10,10,1004,858);ctx.textBaseline='top';
    ctx.fillStyle='#861820';rows(text(NAMES.labels,'line1'),34,18,956,72,'header',{weight:700,align:'center'});
    ctx.fillStyle='#342f27';rows(text(namesake.tileLines,'line2'),34,96,956,76,'header',{weight:700,align:'center'});rows(text(namesake.tileLines,'line3'),34,178,956,76,'header',{weight:700,align:'center'});rows(text(namesake,'years'),26,260,972,76,'years',{align:'center'});
    ctx.fillStyle='#c48a4a';ctx.fillRect(34,352,320,420);ctx.fillStyle='#fffdf5';ctx.fillRect(40,358,308,408);
    if(photo){const aspect=300/400,sw=Math.min(photo.naturalWidth,photo.naturalHeight*aspect),sh=sw/aspect;ctx.drawImage(photo,(photo.naturalWidth-sw)/2,(photo.naturalHeight-sh)/2,sw,sh,44,362,300,400);credit();}
    else {drawNamesakeMotif(ctx,namesake.motif,60,390,268,262,1933+namesake.order);ctx.fillStyle='#342f27';rows(text(NAMES.labels,'portraitPending'),55,664,278,24,'pending',{align:'center'});}
    ctx.fillStyle='#342f27';let y=366;
    y=rows(text(namesake,'tagline'),384,y,606,24,'body',{weight:600})+10;
    y=rows(text(NAMES.labels,'schoolLink'),384,y,606,24,'body',{weight:700})+3;
    y=rows(text(namesake.facts[namesake.schoolLinkFact],lang),384,y,606,24,'body')+10;
    y=rows(text(NAMES.labels,'timeline'),384,y,606,24,'body',{weight:700})+4;
    for(const row of namesake.timeline)y=rows(uiFormat(text(NAMES.labels,'timelineRow'),{year:text(row,'year'),text:text(row,'text')}),384,y,606,24,'body')+4;
    // Decorative marks only: no clef, signature, real melody, lyrics or work title.
    if(namesake.id==='van_cao')drawNamesakeMotif(ctx,'music_brush',75,724,236,80,1923);
    ctx.restore();texture.needsUpdate=true;
  }
  function detach(){if(pending){pending.onload=null;pending.onerror=null;pending.removeAttribute?.('src');}photo=null;}
  tracker.own({dispose:detach});
  paint();const ready=fontReady().then(paint);
  if(namesake.photo.src&&typeof Image==='function') {
    pending=new Image();pending.onload=()=>{if(disposed||isDisposed())return;photo=pending;paint();};pending.onerror=()=>{};pending.src=new URL('../../../'+namesake.photo.src,import.meta.url).href;
  }
  return {texture,canvas,ready,layout,entries:()=>namesakeEntries(namesake,lang,!!photo),photoDrawn:()=>!!photo,dispose(){if(disposed)return;disposed=true;detach();}};
}
