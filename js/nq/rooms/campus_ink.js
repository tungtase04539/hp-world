// NQENTER1: one room-owned atlas; no photos, names, claims or remote images.
import {canvasTexture,createTracker,fontReady} from '../kit.js';
import {contentText,drawUiText,uiWrap} from '../../shared/ui_text.js';
import {CLASSROOM_ATLAS_REGIONS} from '../tex/classroom_atlas.js';
export function genericAtlas(entry,variant,{tier=1,tracker,lang='vi'}={}){
  const size=tier<=1?512:1024;
  function paint(ctx){
    ctx.fillStyle='#e5dec5';ctx.fillRect(0,0,size,size);
    for(const [key,r]of Object.entries(CLASSROOM_ATLAS_REGIONS)){
      const [x,y,w,h]=r.map(n=>n*size);ctx.save();ctx.translate(x,y);
      ctx.fillStyle=key==='number'?'#194d48':'#efeadb';ctx.fillRect(2,2,w-4,h-4);
      ctx.strokeStyle=['#527d73','#a47749','#637994'][variant.wallItem];ctx.lineWidth=3;
      if(key==='number'&&/^\d+$/.test(entry.number)){
        ctx.fillStyle='#fff8db';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 '+Math.round(h*.4)+'px "Be Vietnam Pro",sans-serif';drawUiText(ctx,contentText(entry,'number',lang),w/2,h/2,w*.9);
      }else if(key.includes('clock')){
        ctx.beginPath();ctx.arc(w/2,h/2,Math.min(w,h)*.35,0,Math.PI*2);ctx.moveTo(w/2,h*.23);ctx.lineTo(w/2,h/2);ctx.lineTo(w*.68,h*.54);ctx.stroke();
      }else{
        for(let i=0;i<3;i++){const a=(i+1)*w/4;ctx.strokeRect(a-w*.09,h*.23+(i+variant.wallItem)%2*h*.15,w*.18,h*.28);}
      }
      ctx.restore();
    }
  }
  const texture=canvasTexture({width:size,height:size,tracker,draw:paint});let dead=false;
  const redraw=()=>{if(!dead){paint(texture.image.getContext('2d'));texture.needsUpdate=true;}};
  return {texture,entries:[],photoStatus:{},ready:fontReady(redraw),update(){},setTv(){},drawMemory(){},dispose(){dead=true;}};
}
export function genericChalk(entry,variant,{tier=1,lang='vi'}={}){
  const tracker=createTracker(),width=tier<=1?768:1536,height=width/3;let dead=false,lines=[],wipe=0;
  function paint(ctx){
    ctx.fillStyle='#173e32';ctx.fillRect(0,0,width,height);ctx.fillStyle='#eff0d7';ctx.font='600 '+Math.round(height*.16)+'px "Be Vietnam Pro",sans-serif';ctx.textAlign='left';ctx.textBaseline='top';
    drawUiText(ctx,contentText(entry,'number',lang),width*.05,height*.08);
    if(lines.length){ctx.font='400 '+Math.round(height*.12)+'px "Be Vietnam Pro",sans-serif';let y=height*.3;for(const line of lines.slice(0,2))for(const t of uiWrap(line,width*.88,s=>ctx.measureText(s).width).slice(0,2)){drawUiText(ctx,t,width*.05,y);y+=height*.15;}}
    else{ctx.strokeStyle='#d4dfcf';ctx.globalAlpha=1-wipe;ctx.lineWidth=2;for(let i=0;i<5;i++){ctx.beginPath();const x=width*(.25+i*.12),y=height*(.34+(i+variant.chalk)%3*.12);ctx.moveTo(x,y);ctx.lineTo(x+width*.06,y-height*.06);ctx.lineTo(x+width*.085,y+height*.09);ctx.stroke();}ctx.globalAlpha=1;}
  }
  const texture=canvasTexture({width,height,tracker,draw:paint});
  const redraw=()=>{if(!dead){paint(texture.image.getContext('2d'));texture.needsUpdate=true;}};
  return {texture,ready:fontReady(redraw),update(messages){lines=messages??[];redraw();},wipe(t){wipe=t;redraw();},dispose(){if(dead)return;dead=true;tracker.dispose();}};
}
