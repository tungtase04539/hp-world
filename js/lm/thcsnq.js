// The western teaching bar, southern wing and narrow north-east arm follow the
// Ngô Quyền polygon; the old front gate and animated flag stay in place.
import { buildSchool, schoolSuppress } from './school_kit.js';

export function build(k) {
  const signName = { vi: 'THCS NGÔ QUYỀN', en: 'NGO QUYEN SECONDARY SCHOOL' };
  return buildSchool(k, {
    title: signName.vi, subtitle: signName.en, facade: 'shutters',
    wings: [
      { edge: 3, depth: 8, floors: 3, roof: 'gable', start: 3, end: 3 },
      { edge: 4, depth: 7, floors: 2, roof: 'gable', start: 11, end: 3 },
      { edge: 9, depth: 6.5, floors: 2, roof: 'hip', start: 2, end: 2 },
      { edge: 12, depth: 5, floors: 2, roof: 'gable', start: 2, end: 4 },
    ],
  });
}
const suppress = schoolSuppress('thcsnq');
export default { build, suppress };
