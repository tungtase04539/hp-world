// Probe-only loader. It holds a real createDb result before the caller receives
// it; SQL, migration inputs and the consumer's assertions are never substituted.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const dbURL = new URL('../../../../server/src/db/db.js', import.meta.url).href;
const g7URL = new URL('../../g7_schema.test.mjs', import.meta.url).href;
const hooksURL = new URL('./probe-events.mjs', import.meta.url).href;
const controlledURL = new URL('./schema-control.mjs', import.meta.url).href;
if (process.env.NX75_CONTROL_DIR) registerHooks({load(url, context, nextLoad) {
  const result = nextLoad(url, context);
  if (url === dbURL) {
    let source = (typeof result.source === 'string' ? result.source : result.source ? new TextDecoder().decode(result.source) : readFileSync(new URL('../../../../server/src/db/db.js', import.meta.url), 'utf8'));
    const anchor = 'export async function createDb(dbCfg, { log, metrics } = {}) {';
    if (!source.includes(anchor)) throw new Error('NX75 createDb observation anchor changed');
    source = source.replace(anchor, 'async function nx75CreateDbActual(dbCfg, { log, metrics } = {}) {');
    source += `\nimport {observeDb as nx75ObserveDb} from ${JSON.stringify(hooksURL)};\nexport async function createDb(...args) { return nx75ObserveDb(() => nx75CreateDbActual(...args)); }\n`;
    return {...result, source};
  }
  if (url === g7URL && process.env.NX75_SCHEMA_CANCEL === '1') {
    const source = (typeof result.source === 'string' ? result.source : result.source ? new TextDecoder().decode(result.source) : readFileSync(new URL('../../g7_schema.test.mjs', import.meta.url), 'utf8'));
    const anchor = "import test from 'node:test';";
    if (!source.includes(anchor)) throw new Error('NX75 G7 test observation anchor changed');
    return {...result, source: source.replace(anchor, `import test from ${JSON.stringify(controlledURL)};`)};
  }
  return result;
}});
