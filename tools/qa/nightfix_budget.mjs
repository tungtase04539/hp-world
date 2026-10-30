import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {measureCityxBudget} from '../../tests/helpers/cityx_budget.mjs';
export {measureCityxBudget};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const index = process.argv.indexOf('--out'), out = index >= 0 ? process.argv[index + 1] : null;
  if (!out || out.startsWith('--')) throw Error('Required argument: --out');
  const {register} = await import('node:module');
  register('../cityx_node_loader.mjs', import.meta.url);
  const props = await import('../../js/cityx_materials.js');
  const evidence = measureCityxBudget(props);
  fs.writeFileSync(out, JSON.stringify(evidence, null, 2) + '\n'); console.log(JSON.stringify(evidence.rows));
}
