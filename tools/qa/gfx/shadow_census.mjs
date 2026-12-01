import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { arg, openBox, viewsFor, setupView, measure } from './diet_lib.mjs';

export async function main(argv = process.argv.slice(2)) {
  const option = (key, fallback) => arg(key, fallback, argv);
  const root = path.resolve(option('root', process.cwd())), tier = +option('tier', '2');
  const extra = option('extra', ''), out = path.resolve(option('out', 'shadow-census.json'));
  const [width, height] = option('viewport', '1280x720').split('x').map(Number);
  if (![1, 2, 3].includes(tier) || !Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) throw Error('Invalid tier/viewport');
  const views = viewsFor(root, option('views', 'std'));
  const sourceSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', timeout: 10000 }).trim();
  const report = { schema: 'hp.gfx.shadow-census/1', sourceSha, baseSha: process.env.SHADOW_BASE_SHA || sourceSha,
    requestedTier: tier, viewport: { width, height }, extra, rows: [], completed: false, errors: [], consoleErrors: [], failedRequests: [], buildLog: [],
    note: 'Read-only caster attribution per forced refresh. Counts only; inspect recorded gpu for the backend. No FPS claim.' };
  report.sourceHashes = Object.fromEntries([
    'tools/qa/gfx/diet_shadow.mjs', 'tools/qa/gfx/shadow_census.mjs', 'tools/qa/gfx/diet_lib.mjs', 'tools/qa/gfx/diet_classify.mjs',
    'js/main.js', 'js/device.js', 'js/daynight.js', 'js/assets.js', 'js/gfx/diet/index.js', 'js/gfx/diet/shadow.js', 'lib/three.module.js',
  ].map(file => [file, createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')]));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const save = () => fs.writeFileSync(out, JSON.stringify(report) + '\n');
  let game;
  const watchdog = setTimeout(() => { report.fatal = 'run exceeded 90 minutes'; save(); process.exit(3); }, 90 * 60e3);
  try {
    game = await openBox({ root, tier, extra, viewport: { width, height }, report, save });
    for (const view of views) {
      report.phase = view.id; save();
      await setupView(game.pg, view);
      const measured = await measure(game.pg, false);
      const shadow = await game.pg.evaluate(async () => {
        const [{ classifier, prefix }, { shadowAttribution }] = await Promise.all([
          import('/tools/qa/gfx/diet_classify.mjs'), import('/tools/qa/gfx/diet_shadow.mjs'),
        ]);
        return shadowAttribution(window.__hp, { classify: classifier(window.__hp), prefix });
      });
      report.rows.push({ view, main: { calls: measured.calls, triangles: measured.triangles },
        full: { calls: measured.fullPipeline.calls, triangles: measured.fullPipeline.triangles },
        dietShadow: measured.diet?.shadow ?? null, shadow });
      save(); console.log(view.id, 'main', measured.calls, measured.triangles, 'shadow', shadow.pass.calls, shadow.pass.triangles);
    }
    if (report.errors.length) throw Error(`Page errors: ${report.errors.join('; ')}`);
    report.completed = true;
  } catch (error) { report.fatal = error.stack; console.error(error); }
  finally {
    try { if (game) await game.close(); }
    catch (error) { report.completed = false; report.errors.push(`close: ${error.message}`); }
    clearTimeout(watchdog); report.phase = 'done'; save();
  }
  return report.completed && !report.errors.length ? 0 : 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main();
