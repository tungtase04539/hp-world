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
  let size=h*.19; ctx.font=`600 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;
  while(ctx.measureText(uiPlain(title)).width>w*.85 && size>h*.09) {size-=.5;ctx.font=`600 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;}
  drawUiText(ctx,uiSlice(title,0,uiPlain(title).length),w*.5,h*.43,w*.85);
  ctx.font=`600 ${h*.085}px "Be Vietnam Pro", system-ui, sans-serif`;
  drawUiText(ctx,uiSlice(subtitle,0,uiPlain(subtitle).length),w*.5,h*.65,w*.83);
  ctx.beginPath();ctx.moveTo(w*.24,h*.76);ctx.lineTo(w*.76,h*.76);ctx.stroke();
  ctx.font=`600 ${h*.066}px "Be Vietnam Pro", system-ui, sans-serif`;
  drawUiText(ctx,contentText(copy,'ui.hint',lang),w*.5,h*.85,w*.8);
  ctx.restore();
  void kindIcon; void tier;
}
