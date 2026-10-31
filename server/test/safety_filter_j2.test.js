import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat, filterChat, setLists } from '../../js/shared/textfilter.js';
import { readFilterDir } from '../src/chat/lists.js';

setLists(readFilterDir().lists);

for (const text of ['nhà tớ ở 7 anh dũng', 'ở 15 chu văn an nhé', 'ở 7 anh dũng']) {
  test(`J2: lowercase address is blocked: ${text}`, () => {
    for (const filter of [filterChat, analyzeChat]) {
      const result = filter(text);
      assert.equal(result.action, 'block');
      assert.ok(result.reasons.includes('address'));
      assert.ok(result.reasons.includes('flag'));
    }
  });
}

for (const text of ['nhà 2 hàng xóm', 'ở ngõ một mình', 'hẻm ba con mèo']) {
  test(`J2: everyday quantity stays ordinary chat: ${text}`, () => {
    assert.equal(filterChat(text).action, 'pass');
    assert.equal(analyzeChat(text).action, 'pass');
  });
}

test('J2: title-shaped street words use context and retain household/particle vetoes', () => {
  for (const text of ['tớ ở 7 Anh Dũng', 'o 7 anh dung', 'o 15 chu van an nhe', 'nhà 9 anh bình']) {
    assert.ok(analyzeChat(text).reasons.includes('address'), text);
  }
  for (const text of ['nhà 3 anh em', 'nhà 2 con mèo', 'ở 7 anh đang chờ', 'ở 15 chú đang chờ', 'anh dũng đang chơi']) {
    assert.equal(analyzeChat(text).action, 'pass', text);
  }
});
