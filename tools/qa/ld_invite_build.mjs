import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planBuild } from '../build_pages.mjs';

const commit = process.argv[2] || 'HEAD';
const manifest = JSON.parse(fs.readFileSync('tools/pages_manifest.json', 'utf8'));
// No online Pages origin is configured yet. Exercise the online packaging path
// with a reserved, non-deployable URL without changing the shared manifest.
manifest.sites = [{project:manifest.targetProject || 'haiphong3d',url:'https://invite.invalid/',publicSolo:false}];
const plan = planBuild({commit,manifest});
if (plan.errors.length) {
  console.error(JSON.stringify({commit:plan.sha,mode:'online plan only',url:'https://invite.invalid/',errors:plan.errors}));
  process.exit(1);
}
const html = plan.plan.find(x=>x.path==='index.html')?.content;
const mode = plan.plan.find(x=>x.path==='js/site_mode.js')?.content;
assert.ok(html && mode);
assert.match(html, /<link rel="canonical" href="https:\/\/invite\.invalid\/">/);
assert.match(html, /<meta property="og:url" content="https:\/\/invite\.invalid\/">/);
assert.match(html, /<meta property="og:image" content="https:\/\/invite\.invalid\/assets\/brand\/og\.jpg">/);
assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
assert.match(mode, /PUBLIC_SOLO_SITE\s*=\s*false/);
console.log(JSON.stringify({commit:plan.sha,mode:'online plan only',url:'https://invite.invalid/',files:plan.plan.length,errors:plan.errors.length,noindex:true}));
