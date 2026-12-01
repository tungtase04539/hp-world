// Test-only, synchronous and free of game/IO state. All oracle data is explicit.
const siteFields = ['x', 'z', 'r'];
const recordFields = ['x', 'z', 'sp', 'kit'];
const keyOf = (row, fields) => JSON.stringify(fields.map(field => row[field]));

function checkRows(rows, fields, label) {
  if (!Array.isArray(rows)) throw new Error(`${label}: expected an array`);
  for (const [i, row] of rows.entries()) {
    for (const field of fields) {
      if (!Number.isFinite(row?.[field])) throw new Error(`${label}[${i}].${field}: expected a finite number`);
    }
    // Final records also carry shape/tint/clearance attributes beyond their identity.
    for (const [field, value] of Object.entries(row)) {
      if (typeof value === 'number' && !Number.isFinite(value)) throw new Error(`${label}[${i}].${field}: expected a finite number`);
    }
    if (fields === siteFields && row.r <= 0) throw new Error(`${label}[${i}].r: site radius must be positive`);
  }
}

function multiset(rows, fields) {
  const counts = new Map();
  for (const row of rows) {
    const key = keyOf(row, fields);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

function expectedMultiset(historical, change, fields, label) {
  const expected = multiset(historical, fields);
  const removed = keyOf(change.removed[0], fields), added = keyOf(change.added[0], fields);
  if (!expected.get(removed)) throw new Error(`${label}: approved removal is absent from historical proof: ${removed}`);
  expected.set(removed, expected.get(removed) - 1);
  expected.set(added, (expected.get(added) || 0) + 1);
  return expected;
}

function compareMultiset(actual, expected, fields, label) {
  const observed = multiset(actual, fields), missing = [], unexpected = [];
  for (const [key, count] of expected) if (count > (observed.get(key) || 0)) missing.push(`${key} x${count - (observed.get(key) || 0)}`);
  for (const [key, count] of observed) if (count > (expected.get(key) || 0)) unexpected.push(`${key} x${count - (expected.get(key) || 0)}`);
  if (missing.length || unexpected.length) {
    throw new Error(`${label} multiset differs: missing ${missing.slice(0, 3).join('; ') || 'none'}; unexpected ${unexpected.slice(0, 3).join('; ') || 'none'}`);
  }
}

export function assertTreeContract({ sites, records, kitCosts, baseKitCosts, historical, approvedChange }) {
  checkRows(sites, siteFields, 'site');
  checkRows(records, [...recordFields, 'full'], 'record');
  checkRows(historical?.sites, siteFields, 'historical site');
  checkRows(historical?.records, recordFields, 'historical record');
  for (const [label, fields] of [['sites', siteFields], ['records', recordFields]]) {
    const change = approvedChange?.[label];
    if (change?.removed?.length !== 1 || change?.added?.length !== 1) throw new Error(`${label}: expected exactly one explicit approved replacement`);
    checkRows(change.removed, fields, `approved ${label} removed`);
    checkRows(change.added, fields, `approved ${label} added`);
  }
  for (const direction of ['removed', 'added']) {
    const site = approvedChange.sites[direction][0], record = approvedChange.records[direction][0];
    if (site.x !== record.x || site.z !== record.z) throw new Error(`approved ${direction}: site and record must describe the same root`);
  }
  const provenance = approvedChange.provenance;
  if (!['sourceCommit', 'merge', 'historicalRef'].every(field => typeof provenance?.[field] === 'string' && provenance[field])) {
    throw new Error('approved replacement: missing explicit source/merge/historical provenance');
  }
  compareMultiset(sites, expectedMultiset(historical.sites, approvedChange.sites, siteFields, 'site'), siteFields, 'site');

  if (!Array.isArray(baseKitCosts) || !baseKitCosts.length || !baseKitCosts.every(n => Number.isSafeInteger(n) && n > 0)) throw new Error('cost: invalid historical kit costs');
  if (!Array.isArray(kitCosts) || kitCosts.length !== baseKitCosts.length) throw new Error('cost: kit table length differs from historical kit costs');
  for (const [i, cost] of kitCosts.entries()) if (cost != null) {
    if (!Number.isSafeInteger(cost.triangles) || cost.triangles <= 0) throw new Error(`cost: kit ${i} indexed triangles must be a positive finite integer`);
    if (!Number.isInteger(cost.sp) || cost.sp < 0) throw new Error(`species/kit: invalid species for kit ${i}`);
  }
  let counterfactual = 0, triangles = 0;
  for (const [i, record] of records.entries()) {
    const cost = kitCosts[record.kit];
    if (!Number.isInteger(record.kit) || !Number.isInteger(record.sp) || !cost || cost.sp !== record.sp) {
      throw new Error(`species/kit: record[${i}] at (${record.x},${record.z}) has sp=${record.sp}, kit=${record.kit}`);
    }
    // The old-kit counterfactual uses exactly these retained live records.
    counterfactual += baseKitCosts[record.kit];
    triangles += cost.triangles;
  }
  compareMultiset(records, expectedMultiset(historical.records, approvedChange.records, recordFields, 'record'), recordFields, 'record');
  const cap = counterfactual * 1.05;
  if (triangles > cap) throw new Error(`cost: ${triangles} indexed triangles exceed 1.05 * ${counterfactual} = ${cap} for ${records.length} retained records`);
  return Object.freeze({ siteCount: sites.length, recordCount: records.length, counterfactual, triangles, cap });
}
