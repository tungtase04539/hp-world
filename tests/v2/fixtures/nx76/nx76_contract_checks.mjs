import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {scanBrandText} from '../../../../tools/ci_brand_grep.mjs';
const out=process.argv[2],base=process.argv[3];if(!out||!base)throw Error('audit.mjs <evidence-dir> <root-sha>');
const git=args=>execFileSync('git',args,{encoding:'utf8',timeout:30000}).trim();
const changed=[...new Set([git(['diff','--name-only',base]),git(['ls-files','--others','--exclude-standard'])].flatMap(text=>text.split('\n')).filter(Boolean))];
const edits=new Set(['tests/v2/nx08_phone_contract.test.mjs','tests/v2/i1d_swap.test.mjs','tests/v2/i1d_online.test.mjs','tests/v2/fixtures/nx08/child.mjs','tools/qa/i1d_server.mjs']);
const allowed=file=>edits.has(file)||['tests/v2/nx76_phone_fixture_ownership.test.mjs','docs/NX76_REPORT.md'].includes(file)||file.startsWith('tests/v2/fixtures/nx76/');
const scope=changed.map(file=>({file,allowed:allowed(file),regular:fs.lstatSync(file).isFile(),symlink:fs.lstatSync(file).isSymbolicLink()}));
const brand=changed.map(file=>({file,...scanBrandText(file,fs.readFileSync(file,'utf8'))}));
const rules=[
 ['tools/qa/i1d_server.mjs',String.raw`export async function createI1dServer`],
 ['tests/v2/i1d_online.test.mjs',String.raw`I1d online queue: real G8 position`],
 ['tests/v2/nx08_phone_contract.test.mjs',String.raw`NX08 requires the shared browser session`],
 ['tests/v2/fixtures/nx08/child.mjs',String.raw`export async function runChild`],
 ['tests/v2/fixtures/nx08/bootstrap.mjs',String.raw`export async function startSharedSession`],
 ['tests/v2/fixtures/nx08/session.mjs',String.raw`/opt/box/game-shot\.mjs`],
 ['tests/v2/i1d_swap.test.mjs',String.raw`I1d BASE-red component swap:`],
 ['js/phone/shop4.js',String.raw`export async function prepareShop4\(`],
 ['js/phone/shop4.js',String.raw`ready\.ports\.account\b`],
 ['js/v2/phone/lifecycle.js',String.raw`export function mountI1Phone\(`],
 ['js/v2/integration/ports.js',String.raw`export function createI1ClientPorts\(`],
 ['tools/ci_brand_grep.mjs',String.raw`export function scanBrandText`],
];
const contracts=rules.map(([file,regex])=>({file,regex,ok:new RegExp(regex,'m').test(fs.readFileSync(file,'utf8'))}));
const report='docs/NX76_REPORT.md',last=fs.existsSync(report)?fs.readFileSync(report,'utf8').trimEnd().split('\n').at(-1):'';
contracts.push({file:report,regex:String.raw`^STATUS:\s*(GO|PARTIAL|NO-GO)(?::.*)?\s*$`,last,ok:/^STATUS:\s*(GO|PARTIAL|NO-GO)(?::.*)?\s*$/.test(last)});
const hashes=JSON.parse(fs.readFileSync(path.join(out,'base-hashes.json'),'utf8')),modifiedProtected=[],unchanged=[];
for(const [file,sha256]of Object.entries(hashes))if(!edits.has(file)){
 const actual=fs.existsSync(file)?createHash('sha256').update(fs.readFileSync(file)).digest('hex'):null;
 if(actual!==sha256)modifiedProtected.push({file,baseSha256:sha256,actualSha256:actual});else unchanged.push(file);
}
const result={at:new Date().toISOString(),base,changed,scope,scopePass:scope.every(row=>row.allowed&&row.regular&&!row.symlink),protectedFiles:unchanged.length,modifiedProtected};
fs.writeFileSync(path.join(out,'scope.json'),JSON.stringify(result,null,2)+'\n');fs.writeFileSync(path.join(out,'unchanged-hashes.json'),JSON.stringify(Object.fromEntries(unchanged.map(file=>[file,hashes[file]])))+'\n');fs.writeFileSync(path.join(out,'brand.json'),JSON.stringify({at:result.at,results:brand},null,2)+'\n');fs.writeFileSync(path.join(out,'contracts.json'),JSON.stringify({at:result.at,checks:contracts,logGates:'host-only; flattened snapshot has no merge ancestry'},null,2)+'\n');
console.log(JSON.stringify({scope:result.scopePass,protectedFiles:unchanged.length,modifiedProtected,brandHits:brand.flatMap(row=>row.hits),contracts:contracts.filter(row=>!row.ok)}));process.exitCode=result.scopePass&&modifiedProtected.length===0&&brand.every(row=>row.hits.length===0)&&contracts.every(row=>row.ok)?0:1;
