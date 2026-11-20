await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {source}=await import('../tools/qa/hudfix3/source.mjs');
test('HUDFIX3-7 owner 20/11: open to crawlers includes the resident guide',()=>{
  const html=source('cam-nang/index.html');
  const robots=[...html.matchAll(/<meta\b[^>]*name=["'](?:robots|googlebot|bingbot)["'][^>]*>/gi)].map(m=>m[0]);
  for(const tag of robots)assert.doesNotMatch(tag,/noindex|nofollow|content=["']none["']/i);
  assert.match(html,/<title>[^<]+<\/title>/);assert.match(html,/name="description"/);
});
