import notebook from '../../content/v2/so/ca.json' with { type: 'json' };
import { contentTable, contentText, setUiText } from '../shared/ui_text.js';

const book = contentTable(notebook, 'content/v2/so/ca.json');
const positions = new Map(book.entries.map((row, index) => ['so.ca.' + row.id, index]));

export function setRiverFishText(element, soId, field, lang) {
  setUiText(element, contentText(book, ['entries', positions.get(soId), field], lang));
}
