import {drawUiText, uiPlain} from '../../../../js/shared/ui_text.js';
function label(ctx, text) {
  ctx.measureText(uiPlain(text));
  drawUiText(ctx, text, 0, 0);
}
export function paint(ctx, text) {
  label(ctx, text);
}
