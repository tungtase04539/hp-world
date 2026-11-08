// Generate only I1h's section; preserve every earlier session byte for byte.
// node --import ./tests/net/register.mjs tools/qa/i1h_docs.mjs [--check]
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {I1_MATERIAL_COVERAGE} from '../../js/v2/integration/materials.js';

export function i1hClientSection(){
  const rows=I1_MATERIAL_COVERAGE,converted=rows.filter(row=>row.status==='converted').length;
  const gaps=rows.filter(row=>row.status==='gap').length,existing=rows.filter(row=>row.status==='existing-actor-route').length;
  const cell=value=>String(value??'').replaceAll('|','\\|').replaceAll('\n',' ');
  return `## I1h

STATUS: PARTIAL. ${converted} converted, ${gaps} gaps, ${existing} on the XB7 kitMaterial route (${rows.length} constructors).
The original inventory omitted the G23 shared constructor \`createKit\`; its explicit row below accounts for the twelfth unsupported seam. No gap is a completed material change.

Generated from \`I1_MATERIAL_COVERAGE\` by \`node --import ./tests/net/register.mjs tools/qa/i1h_docs.mjs\`; \`--check\` verifies freshness.

| Constructor / source | Status / material or unsupported seam | Owner | Next step |
| --- | --- | --- | --- |
${rows.map(row=>`| \`${row.constructor}\` — \`${row.path}\` | ${cell(row.status)}${row.material?' — '+cell(row.material):''}; ${cell(row.gap)} | ${cell(row.owner)} | ${cell(row.next)} |`).join('\n')}

\`installI1Materials(game,{signal,warn})\` uses boot's exported \`isI1V2Enabled\` predicate, attaches one handle and returns the same pending promise for concurrent successful installation. Disposal and rejection remove only the current pending cache entry. A retry after disposal or abort creates a fresh handle. A library or actor-look failure emits one optional warning, attaches an inert handle with \`availability:'unavailable'\`, and lets jobs, NPCs, world and special places continue. Session aborts still propagate. The failed optional installation is retryable; XB9's own rejected input promise remains its page-session responsibility.

The retained \`sharedMaterialLibrary\` reference has a texture-pool cost shared with the other GFX2 consumers. I1 itself never reads or releases it: it acquires zero rows/leases, creates no material, and performs no warm-up. QA alone reads library diagnostics and compares object identities. Disposing I1 must never release another consumer's lease or dispose the session library. Keeping this borrow is not evidence of constructor integration or a zero-cost claim.

\`tools/qa/i1h_materials.mjs\` uses the installed game-shot owner and the I1c CDP adapter for unchanged diag/tour, captures live coverage/identities and renderer counts, and evaluates the existing COMMON budget, duplicate and warm-up gates at qaTier 0–3. Missing observations remain null/PARTIAL. CPU times are labelled **not a GPU certificate**. Named upstream tickets and actual results are in \`docs/I1h_REPORT.md\`; H1 still needs real GPU review and the unsupported producer seams.
`;
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const file=new URL('../../docs/v2/I1_CLIENT.md',import.meta.url),before=fs.readFileSync(file,'utf8');
  const at=before.indexOf('## I1h\n'),prefix=at<0?before+(before.endsWith('\n\n')?'':'\n'):before.slice(0,at);
  const after=prefix+i1hClientSection();
  if(process.argv.includes('--check')){if(before!==after)throw Error('I1h client section is stale');console.log('PASS I1h coverage-generated client section');}
  else fs.writeFileSync(file,after);
}
