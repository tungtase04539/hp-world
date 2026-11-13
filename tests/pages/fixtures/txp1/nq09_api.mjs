import VISIT from '../../../../content/nq/visit.json' with {type: 'json'};
import {contentTable, contentText, uiWrap, drawUiText} from '../../../../js/shared/ui_text.js';
const T = contentTable(VISIT, 'content/nq/visit.json');
function label(ctx, text) {
  const lines = uiWrap(text, 120, plain => ctx.measureText(plain).width);
  for (let i = 0; i < lines.length; i++) drawUiText(ctx, lines[i], 0, i * 20);
}
export function paint(ctx) {
  label(ctx, contentText(T, 'steps.0.label', 'vi'));
}
