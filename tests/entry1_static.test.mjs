await import('./net/register.mjs');
import { gitHas } from './helpers/env_gate.mjs';
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = (await import('node:fs')).default;
const { execFileSync } = await import('node:child_process');
const {parse,walk} = await import('../tools/gfx/patch_audit.mjs');
const { beforeYEAR1 } = await import('./year1_oracle.mjs');
const BASE='811ae2d423b0199280664dc7951da234d2abab72';
const baseRead=f=>{const spec=BASE+':'+f;assert.ok(gitHas(spec),'ENTRY1 requires its immutable dispatch input: '+spec);return execFileSync('git',['show',spec],{encoding:'utf8',timeout:30000});};
const read=f=>process.env.ENTRY1_COMPARE_BASE ? baseRead(f) : fs.readFileSync(f,'utf8');
test('R1 regression: stored expired identity has explicit same-account recovery API',()=>{
 const src=read('js/entry.js');assert.match(src,/export async function resumeIdentity\(ctx\)/);assert.match(src,/exchangeIdentity\(session\.access_token\)/);assert.match(src,/session\.user\?\.id !== prev\.id/);
});
test('R6 audio priming is first in the original handlers; audio/media adopt primed objects',()=>{
 assert.match(read('js/brand.js'),/function playEntry\(\)\{\s*primeAudio\(\);/);
 const src=read('js/entry_v2.js');assert.match(src,/form\.onsubmit = e => \{\s*primeAudio\(\);/);assert.match(src,/solo\.onclick = e => \{\s*primeAudio\(\);/);
 assert.match(read('js/audio.js'),/ctx = window\.__hpAudioCtx \|\| new/);assert.match(read('js/audio_files.js'),/__hpPrimedMedia\?\.shift\(\)/);
 assert.doesNotMatch(read('js/audio_prime.js'),/^import /m);
});
test('R9 revealing dispatch precedes title animation; R18 render warm-up guard stays intact',()=>{
 const src=read('js/main.js'),a=src.indexOf("new Event('hp3d:world-revealing')"),b=src.indexOf('const fade = titleScreen.animate');assert.ok(a>0&&a<b);assert.match(src,/\? 280 : 420/);assert.match(src,/if \(!_warm && !started\) return;/);
});
test('R10/R19 DOM-only card has captcha before Play, keyboard viewport and modal/inert/focus handling',()=>{
 const src=read('js/entry_v2.js');assert.ok(src.indexOf("captchaSlot =")<src.indexOf("const play ="));
 for(const text of ['aria-modal','MutationObserver','visualViewport','aria-live','keydown','entryV2Heading'])assert.ok(src.includes(text));
 for(const f of ['js/entry_v2.js','js/entry_v2_machine.js','js/audio_prime.js'])assert.doesNotMatch(read(f),/fillText\(|strokeText\(|<text[\s>]/);
 const css=read('css/ui3/entry_v2.css');assert.match(css,/#rotateHint/);assert.match(css,/z-index:calc\(var\(--z-toast\) \+ 10\)/);assert.match(css,/prefers-reduced-motion/);
 assert.doesNotMatch(src,/googleLogin|googleLink\(\)|\/v1\/auth\/google|google\.accounts/);
});
test('R1 legacy #outEntry form remains byte-identical to pinned base',()=>{
 const slice=s=>s.slice(s.indexOf('  return new Promise(resolve => {',s.indexOf('export async function enterIdentity')));
 // 18/11 (chủ dự án: bàn phím tự bật trên máy cảm ứng): CHỈ một khác biệt được phép so với base — bấm tên gợi ý không tự focus ô tên trên màn cảm ứng.
 const soft="if(!globalThis.matchMedia?.('(pointer: coarse)')?.matches)nameInput.focus();";
 // YEAR1 Task 1/3: exact hunks list the new field/attributes/example, below-button 16+ sentence,
 // raw-year guard and submit-only correction focus; every other byte retains the historical R1 pin.
 const cur=beforeYEAR1(fs.readFileSync('js/entry.js','utf8'),'js/entry.js');assert.equal(cur.split(soft).length,2,'exactly one soft-focus site');
 // PUBFIX1 M05 (owner dispatch): three validation-error focus sites now use the shared touch guard.
 assert.equal((cur.match(/focusText\((?:nameInput|yearInput)\)/g)||[]).length,3);
 // PLAYDATA1 20/11/2026 (chủ dự án: bỏ bảng hỏi dữ liệu, vào phố là đồng ý Điều khoản): thêm đúng HAI khác biệt được phép —
 // dòng đồng ý nêu Quyền riêng tư + việc ghi dữ liệu chơi, và tài khoản vừa được máy chủ TẠO thì được đánh dấu để bật mặc định.
 const label="${both('Quyền riêng tư','Privacy policy')}</a>${both(', gồm việc ghi dữ liệu chơi để phát triển ứng dụng (tắt được trong Góp ý → Cài đặt dữ liệu).',', including recording play data to develop the app (you can turn it off in Feedback → Data settings).')}</span>";
 const baseLabel="${say('xử lý dữ liệu cần thiết','necessary data processing')}</a>.</span>";
 const mark="        if (callback.error !== 'terms_required') markNewPlayData(r.account?.id);\n";
 assert.equal(cur.split(label).length,2,'exactly one play-data consent label');assert.equal(cur.split(mark).length,2,'exactly one new-account mark');
 assert.equal(slice(cur.replace(soft,'nameInput.focus();').replace(/focusText\((nameInput|yearInput)\)/g,'$1.focus()').replace(label,()=>baseLabel).replace(mark,'')),slice(baseRead('js/entry.js')));
});
test('R2/F10 every entry2 build claims ownership before bootguard import; legacy autoStart remains isolated',()=>{
 const src=read('js/brand.js');assert.match(src,/if\(extra\.entry2\)document\.documentElement\.dataset\.entryOwner='card'/);
 const launch=src.slice(src.indexOf('async function launch('),src.indexOf('function cardEntry('));assert.match(launch,/autoStart/);
 const card=src.slice(src.indexOf('function cardEntry('),src.indexOf('let entering=false'));assert.doesNotMatch(card,/autoStart/);
});
test('R17 card copy has a vi/en pair at every say call; only genuine activations can submit consent',()=>{
 const src=read('js/entry_v2.js');let calls=0;
 walk(parse(src),node=>{if(node.type==='CallExpression'&&node.callee?.name==='say'){assert.equal(node.arguments.length,2);calls++;}});
 assert.ok(calls>30);assert.match(src,/const trusted = e\.isTrusted && playActivation/);assert.match(src,/playActivation = e\.isTrusted/);
});
test('R17 strict translation inventory resolves card labels and character-name suggestions without new debt',async()=>{
 const {scanJsLiterals}=await import('../tools/check_i18n_js.mjs');
 for(const file of ['js/entry_v2.js','js/entry_v2_machine.js'])assert.deepEqual(scanJsLiterals(read(file),{file}),[],file);
});
