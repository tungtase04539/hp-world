import { supportRule } from './cf_email.mjs';
// Never run --publish until the project owner says "phát hành".
// --dry-run (also the default) makes no API calls or writes.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { api, credentials, zone, root, privateDir, appendEnv, fail } from './cf_common.mjs';
const plan = [
  'Build the approved HEAD with tools/build_pages.mjs (provenance gate).',
  'Require server origins https://phocang.app,https://www.phocang.app and encrypted backup OpsConfig.',
  'Deploy haiphong3d with ASSETS binding + canonical redirect Worker; enable HSTS.',
  'Attach phocang.app and www.phocang.app custom domains to haiphong3d.',
  'Load real Turnstile keys through mo-may-chu.ps1; append DEMO_PUBLIC=true and TURNSTILE_HOSTNAME=phocang.app.',
  'Verify HTTPS and HSTS; operator starts server with -OpsConfig only after backup checks.',
  'Optional --publish-assets: enable assets.phocang.app on R2 with CORS/cache (requires completed asset migration).',
];
async function main() {
  console.log(plan.map((s, i) => `${i + 1}. ${s}`).join('\n'));
  if (!process.argv.includes('--publish') || process.argv.includes('--dry-run')) return;
  const opsIndex = process.argv.indexOf('--ops-config');
  if (opsIndex < 0 || !fs.existsSync(process.argv[opsIndex + 1] || '')) throw new Error('Encrypted backup OpsConfig required');
  const envFile = fs.readFileSync(path.join(root, 'server/.env'), 'utf8');
  const origins = envFile.split(/\r?\n/).find(l => l.startsWith('ALLOWED_ORIGINS=')) || '';
  if (!origins.includes('https://phocang.app') || !origins.includes('https://www.phocang.app')) throw new Error('Configure server ALLOWED_ORIGINS first');
  const turn = JSON.parse(fs.readFileSync(`${privateDir}/turnstile.json`, 'utf8'));
  if (!turn.secret || !turn.siteKey || /^1x|^2x|^3x/.test(turn.secret)) throw new Error('Real Turnstile keys required');
  const { buildPages } = await import('../build_pages.mjs');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'phocang-live-')), dist = path.join(work, 'dist');
  buildPages({ repo: root, out: dist });
  fs.copyFileSync(path.join(root, 'tools/ops/cf_game_worker.mjs'), path.join(work, 'worker.mjs'));
  const config = { name: 'haiphong3d', main: './worker.mjs', compatibility_date: '2026-10-24', workers_dev: true, assets: { directory: './dist', binding: 'ASSETS', run_worker_first: true }, observability: { enabled: false } };
  fs.writeFileSync(path.join(work, 'wrangler.json'), JSON.stringify(config));
  const c = credentials(), z = await zone();
  if (!supportRule(await api(`/zones/${z.id}/email/routing/rules`))) throw new Error('Enabled support forwarding required; existing email rules were preserved');
  // Only append the named public settings; conflicting existing values are preserved and require correction.
  appendEnv('DEMO_PUBLIC', 'true'); appendEnv('TURNSTILE_HOSTNAME', 'phocang.app');
  const deploy = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['--yes', 'wrangler@4', 'deploy', '--config', path.join(work, 'wrangler.json')], { cwd: work, env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: c.accountId, CLOUDFLARE_API_TOKEN: c.apiToken }, shell: process.platform === 'win32', stdio: 'pipe' });
  if (deploy.status !== 0) throw new Error('Worker deployment failed; output suppressed');
  const domains = await api(`/accounts/${c.accountId}/workers/domains`);
  for (const hostname of ['phocang.app', 'www.phocang.app']) {
    const existing = domains.find(d => d.hostname === hostname);
    if (existing && existing.service !== 'haiphong3d') throw new Error('Conflicting Worker domain preserved');
    if (!existing) await api(`/accounts/${c.accountId}/workers/domains`, 'PUT', { hostname, service: 'haiphong3d', environment: 'production', zone_id: z.id });
  }
  if (process.argv.includes('--publish-assets')) {
    await api(`/accounts/${c.accountId}/r2/buckets/phocang-assets/cors`, 'PUT', { rules: [{ allowed: { origins: ['https://phocang.app', 'https://www.phocang.app'], methods: ['GET', 'HEAD'] }, exposeHeaders: ['ETag'], maxAgeSeconds: 86400 }] });
    const custom = await api(`/accounts/${c.accountId}/r2/buckets/phocang-assets/domains/custom`);
    const d = custom.domains.find(d => d.domain === 'assets.phocang.app');
    if (!d) await api(`/accounts/${c.accountId}/r2/buckets/phocang-assets/domains/custom`, 'POST', { domain: 'assets.phocang.app', enabled: true, zoneId: z.id, minTLS: '1.2' });
    else if (!d.enabled) await api(`/accounts/${c.accountId}/r2/buckets/phocang-assets/domains/custom/assets.phocang.app`, 'PUT', { enabled: true, minTLS: '1.2' });
    const phase = `/zones/${z.id}/rulesets/phases/http_request_cache_settings/entrypoint`;
    let ruleset;
    try { ruleset = await api(phase); } catch (e) { if (e.status !== 404) throw e; }
    const rule = { ref: 'phocang_assets_cache', description: 'Immutable released R2 assets', expression: '(http.host eq "assets.phocang.app" and starts_with(http.request.uri.path, "/releases/"))', action: 'set_cache_settings', action_parameters: { cache: true, edge_ttl: { mode: 'respect_origin' }, browser_ttl: { mode: 'respect_origin' } }, enabled: true };
    if (!ruleset) await api(`/zones/${z.id}/rulesets`, 'POST', { name: 'Phocang asset cache', kind: 'zone', phase: 'http_request_cache_settings', rules: [rule] });
    else {
      const previous = ruleset.rules?.find(r => r.ref === rule.ref);
      await api(`/zones/${z.id}/rulesets/${ruleset.id}/rules${previous ? '/' + previous.id : ''}`, previous ? 'PATCH' : 'POST', rule);
    }
  }
  const subdomain = await api(`/accounts/${c.accountId}/workers/subdomain`);
  const redirect = await fetch(`https://haiphong3d.${subdomain.subdomain}.workers.dev/probe?canonical=1`, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
  if (redirect.status !== 308 || redirect.headers.get('location') !== 'https://phocang.app/probe?canonical=1') throw new Error('workers.dev canonical redirect failed');
  for (const host of ['phocang.app', 'www.phocang.app']) {
    const r = await fetch(`https://${host}/`, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
    if (r.status >= 400 || !r.headers.get('strict-transport-security')?.includes('max-age=31536000')) throw new Error('HTTPS/HSTS check failed; inspect deployment');
  }
  console.log('Domains attached. Server/tunnel have NOT been started. Follow DOMAIN.md backup/start checklist.');
}
main().catch(fail);
