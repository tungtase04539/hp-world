import PLACES from '../../content/v2/ui/places.json' with {type:'json'};
import {contentTable,contentText,userText} from '../shared/ui_text.js';
import {checkBoardText} from '../shared/board_text.js';

export const PLACE_TEXT = contentTable(PLACES, 'content/v2/ui/places.json');

export function placeLabel(place, lang = 'vi') {
  if (place?.id?.startsWith('club:') || place?.kind === 'club') {
    return userText(checkBoardText(place.label, {freeSay: true})) || contentText(PLACE_TEXT, 'club.label_default', lang);
  }
  if (place?.kind === 'mall') return contentText(PLACE_TEXT, 'mall', lang);
  const type = PLACE_TEXT.shop_types.indexOf(place?.type);
  if (place?.kind === 'shop' && type >= 0) return contentText(PLACE_TEXT, ['shop_types', type], lang);
  if (place?.kind === 'quan') return userText(checkBoardText(place.label, {freeSay: true})) || contentText(PLACE_TEXT, 'stall_default', lang);
  return contentText(PLACE_TEXT, 'shop_default', lang);
}
