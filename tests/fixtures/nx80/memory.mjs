import fs from 'node:fs';

export function cgroupProcs() {
  try { return fs.readFileSync('/sys/fs/cgroup/cgroup.procs', 'utf8').trim().split(/\s+/).map(Number); }
  catch (error) {
    if (!['ENOENT', 'EACCES', 'EPERM'].includes(error.code)) throw error;
    return null;
  }
}

// memory.current includes unrelated CI lanes and page cache. It can enforce
// this fixture's budget only if every cgroup process belongs to its tracked tree.
// Unknown membership fails closed to tree RSS, never to a zero memory sample.
export function fixtureMemory(members, cgroupPids, memoryCurrent) {
  const tracked = new Set(members.map(p => p.pid));
  const soleTenant = Array.isArray(cgroupPids) && cgroupPids.length > 0 &&
    cgroupPids.every(pid => Number.isInteger(pid) && pid > 0 && tracked.has(pid));
  const rss = members.reduce((sum, p) => {
    if (!Number.isFinite(p.rss) || p.rss < 0) throw new Error('invalid member RSS');
    return sum + p.rss;
  }, 0);
  return { rss, cgroupShared: !soleTenant,
    cgroupSoleTenantCurrent: soleTenant && memoryCurrent !== null && Number.isFinite(Number(memoryCurrent)) ? Number(memoryCurrent) : null };
}
