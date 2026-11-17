await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const read=path=>fs.existsSync(new URL('../../'+path,import.meta.url))?fs.readFileSync(new URL('../../'+path,import.meta.url),'utf8'):'';
test('online delivery has the new client edge and default-off guard before the heavy import',()=>{
 assert.match(read('js/dot1.js'),/\['match4v4', \(\) => import\('\.\/match4v4\/index\.js'\)\]/);
 assert.match(read('js/match4v4/index.js'),/lt4v4Enabled/);assert.match(read('js/match4v4/flag.js'),/export const LT4V4_DEFAULT = false;/);
});
test('owner long guide is shipped in Vietnamese and English with corrected brace and reward rules',()=>{
 const source=read('content/match4v4/guide.json');assert.ok(source.length>20000,'full bilingual guide is required');const guide=JSON.parse(source);
 assert.match(guide.modes.B.sections.rules.text.vi,/nhả Ghì/);assert.match(guide.modes.B.sections.rules.text.en,/Release Brace/);
 assert.match(guide.modes.A.sections.rules.text.vi,/2 người thật mỗi đội/);assert.ok(guide.modes.C.sections.faq.text.en.length>100);
});
