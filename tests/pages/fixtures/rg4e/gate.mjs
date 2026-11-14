import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {compileRules, checkContent, releaseText, selectFiles} from '../../../../tools/build_pages.mjs';
import {createSourceModules, publicPlacesFromSources} from '../../../../tools/source_text_context.mjs';
export const root=fileURLToPath(new URL('../../../../',import.meta.url));
export const read=p=>fs.readFileSync(new URL(p,new URL('../../../../',import.meta.url)),'utf8');
export const owned=['js/v2/transit.js','js/v2/vehicle_kit_transit.js','js/v2/world_meshes.js','js/v2/street_events.js','js/v2/world_objects.js','js/jobs4/service/fishing.js','js/opera_banners.js','js/shopsign_atlas.js','js/life.js'];
export function gate(readSource=read){
 const rules=compileRules(JSON.parse(readSource('tools/pages_manifest.json')));
 rules.publicPlaces=publicPlacesFromSources({landmarkSigns:readSource('tools/pano_loop/sign_generic.mjs'),landmarks:readSource('js/landmarks.js'),soIndex:readSource('content/v2/so_index.json')});
 const paths=execFileSync('git',['ls-files','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',timeout:20000}).trim().split('\n');
 const modules=new Set(selectFiles([...new Set(paths)],rules).files.filter(p=>/\.(?:m?js|html)$/i.test(p)));
 rules.sourceModules=createSourceModules({list:()=>modules,read:p=>modules.has(p)?readSource(p):null});
 return Object.fromEntries([...owned,'js/world_labels.js','js/shopsigns.js'].map(p=>{const s=readSource(p);return [p,checkContent(p,releaseText(p,s).check,rules,s).errors];}));
}
