// Expose existing lexical boundaries without replacing or omitting any test.
// The target URL and every production import retain their original location.
const consumer = new URL('../../cityx_traffic_data.test.mjs',import.meta.url).href;
let contended = false;
export function initialize(data) { contended ||= data?.contended === true; }
export async function load(url,context,next) {
  const result = await next(url,context);
  if (url !== consumer) return result;
  let source = String(result.source);
  if (source.includes('// NX78 boundary exports')) return result;
  if (contended) {
    if (!source.includes('const read =')) throw new Error('NX78 consumer read binding changed');
    source = source.replace('const read =','const nx78OriginalRead =');
    source += '\nimport {contendedRead as nx78ContendedRead} from "./fixtures/nx78/resources.mjs";\nconst read = () => nx78ContendedRead(nx78OriginalRead);\n';
  }
  source += `\n// NX78 boundary exports\nexport {${contended?'nx78OriginalRead':'read'} as nx78Read, oracle as nx78Oracle};\n`;
  return {...result,source};
}
