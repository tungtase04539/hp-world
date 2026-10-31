// The frozen headline files stay byte-identical. Replace only their two output
// statements in memory, after all sampling, to avoid a single enormous string.
import {pathToFileURL} from 'node:url';
const streamURL = new URL('./traffic_cd8_stream.mjs', import.meta.url).href;
const frozenURL = process.env.CD8_FROZEN_MAIN && pathToFileURL(process.env.CD8_FROZEN_MAIN).href;
export async function load(url, context, next) {
  const result = await next(url, context);
  if (url !== frozenURL) return result;
  let source = Buffer.from(result.source).toString('utf8');
  const old = 'fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify(report,null,1));';
  const stdout = "process.stdout.write(JSON.stringify(report)+'\\n');";
  if (source.split(old).length !== 2 || source.split(stdout).length !== 2) throw Error('Frozen output sites changed');
  source = source.replace(old, `await (await import(${JSON.stringify(streamURL)})).writeGzip(OUT,report);`)
    .replace(stdout, "process.stdout.write('CD8 streamed headline complete\\n');");
  return {...result, source};
}
