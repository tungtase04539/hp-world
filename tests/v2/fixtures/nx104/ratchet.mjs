const boundaries = ['host', 'food_lesson', 'food_counter', 'ship_shift'];
const cases = ['reaction119', 'zero_jitter', 'combination'];
const key = row => JSON.stringify([row.jobId, row.boundary, row.case]);
const exact = (value, fields) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === fields.length && fields.every(k => Object.hasOwn(value, k));
const text = value => typeof value === 'string' && value.trim().length > 0 && !value.includes('*');

export function coverage(tables, plugins, adapters) {
  const eligible = tables.jobs.rows.filter(r => !r.seaGated).map(r => r.id).sort();
  const errors = [], check = (rows, label, idOf) => {
    const ids = rows.map(idOf);
    for (const id of new Set(ids)) {
      if (ids.filter(x => x === id).length !== 1) errors.push({code: 'duplicate_' + label, jobId: id});
      if (!eligible.includes(id)) errors.push({code: 'unknown_' + label, jobId: id});
    }
    for (const id of eligible) if (!ids.includes(id)) errors.push({code: 'missing_' + label, jobId: id});
  };
  check(plugins, 'plugin', p => p.id);
  check(adapters, 'adapter', a => a.jobId);
  for (const a of adapters) if (typeof a.build !== 'function') errors.push({code: 'invalid_adapter', jobId: a.jobId});
  return {eligible, seaGated: tables.jobs.rows.filter(r => r.seaGated).map(r => r.id).sort(), errors};
}

export function validateGaps(document) {
  if (!exact(document, ['schemaVersion', 'gaps']) || document.schemaVersion !== 1 || !Array.isArray(document.gaps)) {
    throw Error('NX104 invalid gaps schemaVersion=1');
  }
  const seen = new Set();
  for (const gap of document.gaps) {
    if (!exact(gap, ['jobId', 'boundary', 'case', 'reason', 'flags', 'evidence', 'followupOwner']) ||
        !/^[a-z][a-z0-9_]{1,47}$/.test(gap.jobId) || !boundaries.includes(gap.boundary) || !cases.includes(gap.case) ||
        ![gap.reason, gap.evidence, gap.followupOwner].every(text) || !Array.isArray(gap.flags) ||
        !gap.flags.every(text) || seen.has(key(gap))) throw Error('NX104 invalid exact gap: ' + JSON.stringify(gap));
    seen.add(key(gap));
  }
  return document.gaps;
}

export function ratchet(current, document, {strictEmpty = false} = {}) {
  const declared = validateGaps(document), allowed = strictEmpty ? [] : declared;
  return {
    current,
    new: current.filter(gap => !allowed.some(row => key(row) === key(gap))),
    resolved: declared.filter(row => !current.some(gap => key(row) === key(gap))),
    strictEmpty,
  };
}

export function authoritativeGap(jobId, boundary, name, result, evidence) {
  if (result.valid !== true) return null;
  return {jobId, boundary, case: name, reason: 'Authoritative boundary accepted a timing-invalid log',
    flags: [...result.flags], evidence, followupOwner: 'G2 job authority and the job plugin owner'};
}
