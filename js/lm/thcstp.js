// Trần Phú has a broad rear bar and two staggered side wings around its court;
// an east annex follows the kink, with a flat roof below the hipped main roof.
import { buildSchool, schoolSuppress } from './school_kit.js';

export function build(k) {
  const signMaterial = k.sign('THCS TRẦN PHÚ', { sub: 'TRAN PHU SECONDARY SCHOOL', w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e' });
  return buildSchool(k, {
    title: 'THCS TRẦN PHÚ', signMaterial, facade: 'corridors',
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
