// Authorized preparation only: no Worker domains, public R2, or connector processes.
import fs from 'node:fs';
import { api, zone, credentials, privateDir, privateWrite, appendEnv, fail } from './cf_common.mjs';
export const ingress = [
  { hostname: 'play.phocang.app', path: '^/(play|probe|healthz|v1/.*)$', service: 'http://game:9100' },
  { hostname: 'status.phocang.app', path: '^/(status|v1/status|robots\\.txt)?$', service: 'http://game:9100' },
  { service: 'http_status:404' },
];
async function main() {
  const z = await zone(), a = credentials().accountId;
  const attached = await api(`/accounts/${a}/workers/domains`);
  if (attached.some(d => ['phocang.app', 'www.phocang.app'].includes(d.hostname))) throw new Error('Preparation refused after publication');
  const report = { zoneId: z.id, preparedAt: new Date().toISOString(), warnings: [] };
  const widgets = await api(`/accounts/${a}/challenges/widgets`);
  let widget = widgets.find(w => w.name === 'phocang-demo');
  const settings = { name: 'phocang-demo', domains: ['phocang.app', 'www.phocang.app', 'localhost'], mode: 'managed', clearance_level: 'no_clearance' };
  widget = widget ? await api(`/accounts/${a}/challenges/widgets/${widget.sitekey}`, 'PUT', settings) : await api(`/accounts/${a}/challenges/widgets`, 'POST', settings);
  if (!widget.secret) widget = await api(`/accounts/${a}/challenges/widgets/${widget.sitekey}`);
  if (!widget.secret) throw new Error('Missing widget secret');
  privateWrite(`${privateDir}/turnstile.json`, JSON.stringify({ siteKey: widget.sitekey, secret: widget.secret }, null, 2));
  report.turnstile = { siteKey: widget.sitekey, mode: widget.mode, domains: widget.domains };
  const tunnels = await api(`/accounts/${a}/cfd_tunnel?is_deleted=false`);
  let tunnel = tunnels.find(t => t.name === 'phocang-game');
  if (tunnel?.connections?.length) throw new Error('Preparation refused while game tunnel is connected');
  if (!tunnel) tunnel = await api(`/accounts/${a}/cfd_tunnel`, 'POST', { name: 'phocang-game', config_src: 'cloudflare' });
  if (tunnel.config_src !== 'cloudflare') throw new Error('Unexpected tunnel config source');
  await api(`/accounts/${a}/cfd_tunnel/${tunnel.id}/configurations`, 'PUT', { config: { ingress } });
  const token = await api(`/accounts/${a}/cfd_tunnel/${tunnel.id}/token`);
  appendEnv('TUNNEL_TOKEN', token);
  report.tunnel = { id: tunnel.id, name: tunnel.name, ingress };
  report.dns = [];
  for (const name of ['play.phocang.app', 'status.phocang.app']) {
    const found = await api(`/zones/${z.id}/dns_records?name=${name}`), content = `${tunnel.id}.cfargotunnel.com`;
    if (found.length && (found.length !== 1 || found[0].type !== 'CNAME' || found[0].content !== content)) throw new Error('Conflicting DNS record preserved');
    const record = found.length ? (found[0].proxied ? found[0] : await api(`/zones/${z.id}/dns_records/${found[0].id}`, 'PATCH', { proxied: true })) : await api(`/zones/${z.id}/dns_records`, 'POST', { type: 'CNAME', name, content, proxied: true, ttl: 1 });
    report.dns.push({ id: record.id, name, proxied: record.proxied });
  }
  const buckets = await api(`/accounts/${a}/r2/buckets`);
  if (!buckets.buckets.some(b => b.name === 'phocang-assets')) await api(`/accounts/${a}/r2/buckets`, 'POST', { name: 'phocang-assets' });
  await api(`/accounts/${a}/r2/buckets/phocang-assets/domains/managed`, 'PUT', { enabled: false });
  const custom = await api(`/accounts/${a}/r2/buckets/phocang-assets/domains/custom`);
  if (custom.domains?.some(d => d.enabled)) throw new Error('Unexpected public R2 domain');
  report.r2 = { bucket: 'phocang-assets', managedPublic: false, customDomains: custom.domains };
  for (const [label, fn] of [
    ['ssl', () => api(`/zones/${z.id}/settings/ssl`, 'PATCH', { value: 'strict' })],
    ['https', () => api(`/zones/${z.id}/settings/always_use_https`, 'PATCH', { value: 'on' })],
    ['botFight', () => api(`/zones/${z.id}/bot_management`, 'PUT', { fight_mode: true })],
    ['rateLimit', async () => {
      const phase = `/zones/${z.id}/rulesets/phases/http_ratelimit/entrypoint`;
      let ruleset;
      try { ruleset = await api(phase); } catch (e) { if (e.status !== 404) throw e; }
      const rule = { ref: 'phocang_auth', description: 'Phocang registration and login: 10 requests/10s/IP', expression: '(http.host eq "play.phocang.app" and http.request.uri.path in {"/v1/auth/guest" "/v1/auth/recover" "/v1/auth/refresh" "/v1/auth/login" "/v1/auth/register"})', action: 'block', ratelimit: { characteristics: ['cf.colo.id', 'ip.src'], period: 10, requests_per_period: 10, mitigation_timeout: 10 }, enabled: true };
      if (!ruleset) return api(`/zones/${z.id}/rulesets`, 'POST', { name: 'Phocang auth limits', kind: 'zone', phase: 'http_ratelimit', rules: [rule] });
      const existing = ruleset.rules?.find(r => r.ref === rule.ref);
      return api(`/zones/${z.id}/rulesets/${ruleset.id}/rules${existing ? '/' + existing.id : ''}`, existing ? 'PATCH' : 'POST', rule);
    }],
  ]) { try { const v = await fn(); report[label] = { id: v.id, value: v.value, fight_mode: v.fight_mode }; } catch (e) { report.warnings.push(`${label}: ${e.message}`); } }
  report.email = await api(`/zones/${z.id}/email/routing`);
  const emailRules = await api(`/zones/${z.id}/email/routing/rules`);
  let emailRule = emailRules.find(r => r.name === 'phocang-hotro-pending-verification');
  if (!emailRule) emailRule = await api(`/zones/${z.id}/email/routing/rules`, 'POST', { name: 'phocang-hotro-pending-verification', enabled: false, matchers: [{ type: 'literal', field: 'to', value: 'hotro@phocang.app' }], actions: [{ type: 'drop' }] });
  report.emailPendingRule = { id: emailRule.tag || emailRule.id, enabled: emailRule.enabled, destination: 'unset' };
  report.workerDomains = await api(`/accounts/${a}/workers/domains`);
  const dns = await api(`/zones/${z.id}/dns_records?per_page=500`);
  report.unproxiedOrigins = dns.filter(d => ['A', 'AAAA', 'CNAME'].includes(d.type) && !d.proxied).map(d => ({ id: d.id, name: d.name, type: d.type }));
  const after = await api(`/accounts/${a}/cfd_tunnel?is_deleted=false`);
  report.connectorCount = after.find(t => t.id === tunnel.id)?.connections?.length || 0;
  report.otherTunnels = after.filter(t => t.id !== tunnel.id).map(t => ({ id: t.id, name: t.name }));
  fs.writeFileSync(new URL('./cf_prepared.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
}
if (process.argv[1] && import.meta.url === new URL(`file:///${process.argv[1].replaceAll('\\', '/')}`).href) main().catch(fail);
