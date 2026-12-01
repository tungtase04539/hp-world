import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {checkContent,releaseText,compileRules,selectFiles} from '../../build_pages.mjs';
const rules=compileRules(JSON.parse(fs.readFileSync('tools/pages_manifest.json')));
const files=[...new Set([...execFileSync('git',['diff','44a87f44ec6d8dddcf272627ed22a94c82993531','--name-only'],{encoding:'utf8',timeout:30000}).trim().split('\n'),...execFileSync('git',['ls-files','--others','--exclude-standard'],{encoding:'utf8',timeout:30000}).trim().split('\n')])].filter(p=>p.endsWith('.js')&&p.startsWith('js/'));
const checks=files.map(file=>{const source=fs.readFileSync(file,'utf8');return {file,...checkContent(file,releaseText(file,source).check,rules,source)};});
const shipped=selectFiles(['content/nq/drum.json'],rules).files.includes('content/nq/drum.json');
const result={checks,errors:checks.flatMap(r=>r.errors),drumShipped:shipped};console.log(JSON.stringify(result,null,2));if(result.errors.length||!shipped)process.exitCode=1;
