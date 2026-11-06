// Explicitly injected by I1 into G2. A ship call is not an ordinary economy job.
import { stevedorePlugin } from './stevedore.js';
import { cranePlugin } from './crane.js';
import { pilotPlugin } from './pilot.js';
import { welderPlugin } from './welder.js';

export const portPlugins = Object.freeze({
  boc_xep: stevedorePlugin,
  lai_cau: cranePlugin,
  hoa_tieu: pilotPlugin,
  tho_han: welderPlugin,
});

// The dispatch plugins consume both rows.find() and rows/validation. Keep the
// original table data; this collection is an explicit context compatibility port.
export function portJobContext(tables, context = {}) {
  if (!Array.isArray(tables?.jobs?.rows)) throw TypeError('port_jobs_table');
  const jobsTable = Object.assign([...tables.jobs.rows], {
    rows: tables.jobs.rows, validation: tables.jobs.validation,
  });
  return { ...context, jobsTable };
}
