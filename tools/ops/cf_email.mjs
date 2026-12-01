// Preserve owner-configured enabled forwarding rules, regardless of their display name.
export function supportRule(rules) {
  return rules.find(r => r.enabled === true && r.matchers?.some(m => m.type === 'literal' && m.field === 'to' && m.value?.toLowerCase() === 'hotro@phocang.app') && r.actions?.some(a => a.type === 'forward' && a.value?.length));
}
export async function prepareSupportEmail(api, zoneId) {
  const route = `/zones/${zoneId}/email/routing/rules`;
  const rules = await api(route);
  const forwarding = supportRule(rules);
  if (forwarding) return { id: forwarding.tag || forwarding.id, enabled: true, destination: 'verified-forward-preserved' };
  // Never install a drop rule alongside an existing owner rule with the same matcher.
  const existing = rules.find(r => r.matchers?.some(m => m.field === 'to' && m.value?.toLowerCase() === 'hotro@phocang.app'));
  const rule = existing || await api(route, 'POST', { name: 'phocang-hotro-pending-verification', enabled: false, matchers: [{ type: 'literal', field: 'to', value: 'hotro@phocang.app' }], actions: [{ type: 'drop' }] });
  return { id: rule.tag || rule.id, enabled: rule.enabled, destination: 'requires-review' };
}
