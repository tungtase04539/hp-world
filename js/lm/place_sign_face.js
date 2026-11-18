// LMSIGN1 / LMSIGN2 seam. Metres; all artwork is deterministic canvas drawing.
// title/subtitle are UiText values from the caller's registered content table.
import COPY from '../../content/places/info.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain, uiSlice } from '../shared/ui_text.js';
const copy = contentTable(COPY, 'content/places/info.json');

export const PLACE_SIGN_GEOMETRY = Object.freeze({ postHeight: 1.5, postRadius: .07, boardWidth: 1.8, boardHeight: .94, boardTilt: 0, frameDepth: .08 });

export function drawPlaceSignFace(ctx, { w, h, title, subtitle, kindIcon = 'place', lang = 'vi', night = false, tier = 3 }) {
  ctx.save();
  ctx.fillStyle = night ? '#143f3c' : '#164b46'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#eddbac'; ctx.lineWidth = Math.max(1, h*.018); ctx.strokeRect(w*.035, h*.055, w*.93, h*.89);
  ctx.lineWidth = Math.max(1,h*.004); ctx.strokeRect(w*.05, h*.08, w*.90, h*.84);
  ctx.fillStyle = '#efdfb9'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Original compass/leaf mark, no external logo or letter glyph.
  const cy=h*.19,r=h*.043; ctx.beginPath();ctx.moveTo(w*.5,cy-r);ctx.lineTo(w*.5+r,cy);ctx.lineTo(w*.5,cy+r);ctx.lineTo(w*.5-r,cy);ctx.closePath();ctx.stroke();
  const text=uiPlain(title);let size=h*.19;ctx.font=`600 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;
  const spaces=[...text.matchAll(/ /g)].map(m=>m.index),cut=spaces.sort((a,b)=>Math.abs(a-text.length/2)-Math.abs(b-text.length/2))[0];
  const twoLines=ctx.measureText(text).width>w*.85&&cut>0;
  const lines=twoLines?[[0,cut],[cut+1,text.length]]:[[0,text.length]];if(twoLines)size=h*.145;
  const font=()=>{ctx.font=`600 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;};font();
  while(lines.some(([a,b])=>ctx.measureText(text.slice(a,b)).width>w*.85)&&size>h*.095){size-=.5;font();}
  lines.forEach(([a,b],i)=>drawUiText(ctx,uiSlice(title,a,b),w*.5,h*(twoLines?.36+i*.17:.43),w*.85));
  ctx.font=`600 ${h*.085}px "Be Vietnam Pro", system-ui, sans-serif`;
  drawUiText(ctx,uiSlice(subtitle,0,uiPlain(subtitle).length),w*.5,h*.65,w*.83);
  ctx.beginPath();ctx.moveTo(w*.24,h*.76);ctx.lineTo(w*.76,h*.76);ctx.stroke();
  ctx.font=`600 ${h*.066}px "Be Vietnam Pro", system-ui, sans-serif`;
  // Original tap mark: a fingertip target with a short approach stroke.
  const hx=w*.34,hy=h*.85;ctx.lineWidth=Math.max(.6,h*.006);ctx.beginPath();ctx.arc(hx,hy,h*.023,0,Math.PI*2);ctx.moveTo(hx,hy);ctx.lineTo(hx+h*.035,hy+h*.035);ctx.stroke();
  drawUiText(ctx,contentText(copy,'ui.hint',lang),w*.52,h*.85,w*.68);
  ctx.restore();
  void kindIcon; void tier;
}
