import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { assetInputs } from './static.mjs';
const argv = process.argv.slice(2), arg = (key, fallback) => { const i = argv.indexOf('--'+key); return i < 0 ? fallback : argv[i+1]; };
const phase = arg('phase'), repo = path.resolve(arg('repo', '.')), out = path.resolve(arg('out', ''));
if (!out || !['base','head','compare','diag'].includes(phase)) throw Error('--phase base|head|compare|diag --repo <checkout> --out <evidence> required');
fs.mkdirSync(out, { recursive:true }); fs.mkdirSync(path.join(out,'tmp'), { recursive:true });
process.env.TMPDIR = path.join(out, 'tmp'); process.env.HPW_DEBUG_DIR = out;
const setup = JSON.parse(fs.readFileSync(path.join(out, 'setup.json')));
const base = arg('base', setup.base), expected = 'efcdc6b6ad5201ea861eec36a984c4438bb143a7';
if (base !== expected || process.platform !== 'darwin' || process.arch !== 'arm64') throw Error('Pinned native BASE contract');
const sha = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const write = (name, value) => fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');
if (phase === 'compare') {
  const prior = JSON.parse(fs.readFileSync(path.join(out,'base.json'))), head = JSON.parse(fs.readFileSync(path.join(out,'head.json')));
  const red = fs.readFileSync(path.join(out,'base-red.log'),'utf8');
  const intendedRed = /LTSTADFP2 eye distance [\d.]+/.test(red) && /# fail 1/.test(red) && /# skipped 0/.test(red) && !/SyntaxError|ERR_MODULE_NOT_FOUND/.test(red);
  const audit = JSON.parse(fs.readFileSync(path.join(out,'audit-final.json')));
  const report = { base, intendedRed, trafficGate:audit.trafficGate, assetInputsReady:prior.assets.ready && head.assets.ready,
    baseCollected:prior.ok, headCollected:head.ok, accepted:false, gates:{A2:'NOT RUN',A3:'NOT RUN',A4:'NOT RUN',A5:'NOT RUN'},
    reason:'Required native, anatomical, parity and paired performance proofs must all pass; missing inputs cannot be waived.' };
  const views = head.runs?.flatMap(run => run.shots || []) || [];
  if (views.length) report.initialViews = views.filter(view => /W-top/.test(view.label)).map(view => ({ label:view.label,tier:view.tier,profile:view.profile,clearPotential:view.clearPotential,pitchFrac:view.pitchFrac,aimDeg:view.aimDeg,accepted:view.clearPotential>=.95&&view.pitchFrac>=.05&&view.aimDeg<=1 }));
  write('compare.json', report); console.log(JSON.stringify(report)); process.exitCode=1;
} else {
  const assets = assetInputs(repo);
  const report = { phase,base,repo,platform:process.platform,arch:process.arch,started:new Date().toISOString(),assets,
    inputHashes:{live:setup.a+'/jobs-out/LTSTADbFUF/mac/evidence/live.mjs',static:setup.a+'/jobs-out/LTSTADbFUF/mac/evidence/static.mjs'},
    scripts:Object.fromEntries(['run.mjs','static.mjs','browser.mjs'].map(file=>[file,sha(fileURLToPath(new URL(file,import.meta.url)))])),ok:false,runs:[] };
  write(phase+'.json',report);
  // Fail closed before an unrepresentative procedural-only run. The attachment's
  // git-show asset cache would violate this job's explicit no-extraction rule.
  if (!assets.ready) {
    report.finished = new Date().toISOString();
    report.blocker = 'MISSING_PREINSTALLED_N1_ASSETS';
    report.gates = { A0:'FAIL: warm assets absent',A2:'NOT RUN',A3:'NOT RUN',A4:'NOT RUN',A5:'NOT RUN',diag:'NOT RUN' };
    write(phase+'.json',report);
    console.error('LTSTADFP2_INPUT_BLOCK '+JSON.stringify({phase,assetSha:assets.assetSha,missing:assets.files.filter(file=>!file.present).map(file=>file.file),policy:assets.policy}));
    process.exitCode=1;
  } else if (phase==='diag') {
    const { runDiag } = await import('./browser.mjs'); await runDiag({repo,out,report,write});
  } else {
    const { runNative } = await import('./browser.mjs'); await runNative({repo,out,phase,report,write});
  }
}
