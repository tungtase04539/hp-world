// Trần Phú has a broad rear bar and two staggered side wings around its court;
// an east annex follows the kink, with a flat roof below the hipped main roof.
import { buildSchool, schoolSuppress } from './school_kit.js';

export function build(k) {
  const signName = { vi: 'THCS TRẦN PHÚ', en: 'TRAN PHU SECONDARY SCHOOL' };
  return buildSchool(k, {
    title: signName.vi, subtitle: signName.en, facade: 'corridors',
    wings: [
      { edge: 5, depth: 9, floors: 3, roof: 'hip', start: 10, end: 9 },
      { edge: 7, depth: 7, floors: 2, roof: 'flat', start: 2, end: 2 },
      { edge: 3, depth: 7, floors: 2, roof: 'hip', start: 4, end: 3 },
      { edge: 4, depth: 5, floors: 1, roof: 'flat', start: 8, end: 10 },
    ],
  });
}
const suppress = schoolSuppress('thcstp');
export default { build, suppress };
