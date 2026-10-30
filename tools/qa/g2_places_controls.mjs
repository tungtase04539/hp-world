import assert from 'node:assert/strict';

const matchesAction = action => response => response.url().endsWith('/v1/life2') && response.request().method() === 'POST' && response.request().postDataJSON()?.action === action;
async function receipt(response) {
  const body = await response.json();
  assert.equal(response.status(), 200, JSON.stringify(body));
  return body;
}
export async function transaction(page, locator, action) {
  const [response] = await Promise.all([page.waitForResponse(matchesAction(action)), locator.click()]);
  return receipt(response);
}
export async function holdTransaction(page, locator, action) {
  await locator.scrollIntoViewIfNeeded();
  const bounds = await locator.boundingBox();
  assert.ok(bounds, 'hold target must be rendered');
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  const responsePromise = page.waitForResponse(matchesAction(action), {timeout: 20000});
  try {
    const [response] = await Promise.all([responsePromise, page.mouse.down()]);
    return await receipt(response);
  }
  finally { await page.mouse.up(); }
}
export async function chessMove(page, from, to) {
  await page.locator(`.xq-piece:not([data-dying])[data-square="${from}"]`).click();
  await page.locator(`.xq-piece:not([data-dying])[data-square="${to}"]:visible,.xq-spot:not([hidden])[data-square="${to}"]:visible`).click();
}
export async function closeViews(page) {
  await page.evaluate(async () => {
    (await import('/js/ui3/activity-overlay.js')).closeActivity();
    (await import('/js/phone/registry.js')).closePhone();
  });
}
