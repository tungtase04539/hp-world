// E4: all report measurements come from persisted evidence, never hand-entered tables.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs, summarizePairs, writeJSON } from './cpu_pairs.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const pct = n => (n >= 0 ? '+' : '') + n.toFixed(5) + ' %';
const ms = n => n.toFixed(6);
export function parseTap(text) {
  const failures = [...text.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(m => m[1]).filter(n => !/ # (?:TODO|SKIP)\b/i.test(n));
  const value = key => [...text.matchAll(new RegExp('^# ' + key + ' (\\d+)$', 'gm'))].at(-1)?.[1];
  return { tests: +(value('tests') ?? 0), pass: +(value('pass') ?? 0), fail: +(value('fail') ?? 0),
    skipped: +(value('skipped') ?? 0), todo: +(value('todo') ?? 0), complete: value('tests') !== undefined && value('fail') !== undefined,
    failures: [...new Set(failures)].sort() };
}
export function gateResults(summary, limits) {
  const one = summary.find(r => r.tier === 1), two = summary.find(r => r.tier === 2);
  const center = one?.areas.find(r => JSON.stringify(r.center) === '[-5,72]');
  return [
    { id: 'G1', label: 'TIER1 pooled', value: one?.pooledDeltaPct, limit: limits.G1 },
    { id: 'G2', label: 'TIER1 Centre (-5,72)', value: center?.meanDeltaPct, limit: limits.G2 },
    { id: 'G3', label: 'TIER2 pooled', value: two?.pooledDeltaPct, limit: limits.G3 },
  ].map(r => ({ ...r, pass: Number.isFinite(r.value) && r.value <= r.limit }));
}
export function buildReport(evidence) {
  const read = name => JSON.parse(fs.readFileSync(path.join(evidence, name), 'utf8'));
  const maybe = name => fs.existsSync(path.join(evidence, name)) ? read(name) : null;
  const prep = read('preparation.json'), smoke = maybe('smoke-summary.json');
  const cohort = name => {
    const summary = maybe(name + '/summary.json');
    if (!summary) return null;
    const pairs = read(name + '/pairs.json');
    if (JSON.stringify(summarizePairs(pairs)) !== JSON.stringify(summary)) throw Error('Summary drift: ' + name);
    return { name, summary, pairs, protocol: read(name + '/protocol.json') };
  };
  const base = cohort('base-vs-cd8'), final = cohort('final-vs-cd8'), improvement = cohort('final-vs-base');
  const decision = maybe('decision.json') || { cutsKept: false, reason: 'Chưa chốt quyết định.' };
  const gates = gateResults((decision.cutsKept ? final : base)?.summary || [], prep.contract.gates);
  const tests = {};
  for (const name of ['base', 'final']) {
    const tap = path.join(evidence, name + '.tap');
    if (fs.existsSync(tap)) tests[name] = { ...parseTap(fs.readFileSync(tap, 'utf8')), exit: Number(fs.readFileSync(path.join(evidence, name + '.exit'), 'utf8').trim()) };
  }
  if (tests.base && tests.final) {
    tests.newFailures = tests.final.failures.filter(n => !tests.base.failures.includes(n));
    tests.pass = tests.base.complete && tests.final.complete && tests.newFailures.length === 0;
    writeJSON(path.join(evidence, 'tests-summary.json'), tests);
  }
  const hashes = decision.hashFile ? maybe(decision.hashFile) : null;
  const instances = maybe('instance-summary.json'), verify = maybe('verification.json'), index = maybe('index.json'), brand = maybe('brand-summary.json');
  const complete = base && base.summary.length === prep.contract.tiers.length && base.summary.every((r, i) => r.pairs === prep.contract.pairs[i]);
  const identities = !decision.cutsKept || (hashes?.length === prep.contract.tiers.length * prep.contract.hashSeeds.length * prep.contract.centers.length && hashes.every(r => r.equal) && instances?.equal === true && improvement?.summary.find(r => r.tier === 1)?.pooledDeltaPct < 0);
  const hardFail = prep.attach.exit !== 0 || !smoke?.every(r => r.exit === 0 && r.results === prep.contract.centers.length) || !identities;
  let status;
  if (hardFail) status = 'STATUS: NO-GO: attach, smoke hoặc chứng minh đồng nhất không đạt';
  else if (complete && gates.every(r => r.pass) && tests.pass && verify?.pass) status = 'STATUS: GO';
  else if (complete && decision.cutsKept && identities && !gates.every(r => r.pass)) status = 'STATUS: PARTIAL: cắt chi phí đã xác minh nhưng còn vượt cổng CPU';
  else status = 'STATUS: PARTIAL: ' + (decision.remaining || 'chưa đủ bằng chứng nghiệm thu');
  const lines = ['# E4 — Biên CPU traffic và chỉ mục QA', '', '## Mục tiêu và cổng', '',
    `Đo CPU của update() sau các thay đổi mô phỏng P0 so với traffic đã phát hành. Seed ${prep.contract.seed}; dt ${prep.contract.dt} s; ${prep.contract.frames} frame mỗi khu vực, bỏ ${prep.contract.warmup} frame làm nóng; ${prep.contract.pairs.join(' + ')} cặp mới, chạy nối tiếp và xen kẽ AB/BA. Giữ mọi cặp, không loại mẫu.`, '',
    'Pooled mỗi cặp = tổng after-mean của các khu vực / tổng before-mean; pooled của tier = trung bình các tỷ số đó trừ một. Median lấy trên cùng tập tỷ số. Per-centre là trung bình tỷ số từng cặp. Các cột ms/step là trung bình cpuMs.mean qua mọi cặp, chỉ thời gian update(); không phải msEMA hoặc FPS trong game.', '',
    '| Cổng | Phép đo | Trần | Đo được | Biên còn lại (điểm %) | Kết quả |', '| --- | --- | ---: | ---: | ---: | --- |',
    ...gates.map(g => `| ${g.id} | ${g.label} | ${pct(g.limit)} | ${Number.isFinite(g.value) ? pct(g.value) : 'chưa đo'} | ${Number.isFinite(g.value) ? pct(g.limit - g.value) : '—'} | ${g.pass ? 'PASS' : 'FAIL/chưa đo'} |`), '',
    '## Cây tham chiếu', '', `- CD8: ${prep.cd8Ref}, cây chỉ đọc /work/attach/E4-in/cd8; SHA-256 js/traffic.js: \`${prep.cd8TrafficSha256}\`.`,
    `- BASE snapshot trong hộp: \`${prep.baseSha}\`; SHA-256 js/traffic.js: \`${prep.baseTrafficSha256}\`. Không suy dựng lịch sử host.`,
    `- Attach: ${prep.attach.files} tệp, sha256sum exit ${prep.attach.exit}; evidence: attach-sha256.log, preparation.json.`,
    ...(smoke || []).map(r => `- Smoke ${r.name}: exit ${r.exit}, ${r.results} kết quả; smoke-${r.name}.log và smoke-${r.name}.json.gz.`),
    `- ${prep.approach.available ? 'Đã đọc ' + prep.approach.path : prep.approach.note + ' Đường dẫn thiếu: ' + prep.approach.path}`, '', '## Lô đo BASE↔CD8', ''];
  function table(c) {
    if (!c) { lines.push('Chưa có lô hoàn tất.', ''); return; }
    lines.push(`Evidence: ${c.name}/{protocol,pairs,summary,completion}.json và toàn bộ raw .json.gz, .log, .exit. Node ${c.protocol.node}; os.cpus().length = ${c.protocol.cpus}; ${prep.environment ? 'CPU quota cgroup = ' + prep.environment.cpuQuota + '; ' : ''}loadavg ban đầu ${c.protocol.loadavg.join(', ')}.`, '',
      '| Tier | Cặp giữ lại | Pooled | Median |', '| --- | ---: | ---: | ---: |',
      ...c.summary.map(r => `| TIER${r.tier} | ${r.pairs} | ${pct(r.pooledDeltaPct)} | ${pct(r.medianDeltaPct)} |`), '',
      '| Tier | Tâm (x,z) | Mean delta | Before ms/step | After ms/step |', '| --- | --- | ---: | ---: | ---: |',
      ...c.summary.flatMap(r => r.areas.map(a => `| TIER${r.tier} | (${a.center.join(',')}) | ${pct(a.meanDeltaPct)} | ${ms(a.beforeMeanMs)} | ${ms(a.afterMeanMs)} |`)), '');
  }
  table(base);
  lines.push('## Quyết định', '', decision.reason, '', `Evidence quyết định: decision.json. ${decision.cutsKept ? 'Có cắt chi phí trình bày được giữ lại.' : 'Không giữ thay đổi trong js/.'}`, '');
  if (decision.cutsKept) {
    lines.push('### Đồng nhất trạng thái và instance', '', `Hash bằng nhau: ${hashes?.filter(r => r.equal).length ?? 0}/${hashes?.length ?? 0}; evidence: ${decision.hashFile}.`, '',
      '| Tier | Seed | Tâm | Đồng nhất |', '| --- | --- | --- | --- |',
      ...(hashes || []).map(r => `| TIER${r.tier} | ${r.seed} | (${r.center.join(',')}) | ${r.equal ? 'PASS' : 'FAIL'} |`), '',
      `Instance dump: ${instances?.equal ? 'PASS' : 'FAIL/chưa có'}; evidence: instance-summary.json.`, '', '### Final↔CD8', '');
    table(final); lines.push('### Final↔BASE', ''); table(improvement);
  }
  if (fs.existsSync(path.join(evidence, 'prof/summary.json'))) {
    const prof = read('prof/summary.json');
    lines.push('### Profile CPU', '', 'Self-time toàn runner gồm khởi tạo và mọi khu vực; không coi đây là profile riêng Centre. Evidence: prof/summary.json.', '',
      '| Hàm | Self ms | Tệp |', '| --- | ---: | --- |',
      ...prof.top.map(r => `| ${r.functionName || '(ẩn danh)'} | ${ms(r.selfMs)} | ${r.url} |`), '');
  }
  lines.push('## Kiểm thử', '', 'Lệnh: node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/*.test.mjs; BASE và final chạy nối tiếp cùng hộp, không cùng lúc với đo CPU.', '',
    '| Cây | Tests | Pass | Fail | Skip | TODO | Exit |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...['base', 'final'].filter(n => tests[n]).map(n => { const r = tests[n]; return `| ${n} | ${r.tests} | ${r.pass} | ${r.fail} | ${r.skipped} | ${r.todo} | ${r.exit} |`; }), '',
    tests.newFailures ? `Tên lỗi mới: ${tests.newFailures.length}. Evidence: base.tap, final.tap, tests-summary.json; giữ nguyên toàn bộ lỗi nền.` : 'Chưa đủ log đối chiếu suite.', '',
    'Test công cụ chỉ dùng dữ liệu giả: unit.tap; phép mutation đổi pooled sang trung bình tỷ số từng khu vực phải đỏ: mutation.tap, mutation.json. Không chạy mô phỏng trong unit test.', '',
    ...(brand ? [`Brand: ${brand.changedHits} hit trên ${brand.changedFiles} tệp mã thay đổi. CLI toàn cây có ${brand.baseHits} hit nền và ${brand.finalHits} hit final; cùng tập hit/stale: ${brand.same ? 'PASS' : 'FAIL'}. Không sửa nguồn ngoài phạm vi; evidence: brand-{base,final,changed,summary}.json. Lượt BASE đầu bị ngắt khi dọn worktree quá sớm; đã chạy lại hoàn chỉnh trên bản js/ chụp trước mọi sửa đổi, xem brand-base-attempt.json.`, ''] : []),
    '## tools/qa/cd9/README.md', '', index ? `Chỉ mục liệt kê đủ ${index.files.length} tệp phẳng; BASE có ${index.baseCount} tệp. Mỗi hàng ghi ngôn ngữ, mục đích và dấu box-only; danh sách nơi nhập/dùng tên được giữ trong index.json và README. Không chuyển hoặc đổi tên script. Bản hiện tại của traffic_cd9_cityx_audit.mjs chỉ ghi manifest khi kiểm đạt và có --write; điều kiện này được xác minh lại từ source và ghi rõ trong chỉ mục.` : 'Chưa hoàn tất bằng chứng chỉ mục.', '',
    '## Còn lại', '',
    `Đo msEMA và FPS trong game trên điện thoại TIER1 thật là kiểm tra phía host. Hộp không chạy trình duyệt/GPU và không có tuyên bố trực quan. Giữ nguyên ${prep.remaining.unsignalised} lượt chờ unsignalised và ${prep.remaining.ownersTowards} lượt ownersTowards quá ${prep.remaining.waitSeconds} s, theo ${prep.remaining.source}.`, '',
    ...(decision.remaining ? [decision.remaining, ''] : []),
    'Tái tạo báo cáo: node tools/qa/e4/report.mjs --evidence /work/evidence/e4 --out docs/E4_REPORT.md. Các số đo trong báo cáo lấy từ evidence và bảng tổng hợp được đối chiếu lại bằng hàm summarizePairs.', '', status);
  return { text: lines.join('\n') + '\n', status, base, decision };
}
export function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv, ['evidence', 'out', 'knowledge']);
  const evidence = path.resolve(opts.evidence || '/work/evidence/e4'), result = buildReport(evidence);
  const out = path.resolve(opts.out || path.join(REPO, 'docs/E4_REPORT.md'));
  fs.writeFileSync(out, result.text);
  if (opts.knowledge) {
    const file = path.resolve(opts.knowledge), text = fs.readFileSync(file, 'utf8');
    if (text.includes('## E4 (2026-11-06)')) throw Error('E4 knowledge section already exists; never rewrite earlier text');
    const measured = result.base?.summary.map(r => `TIER${r.tier} ${pct(r.pooledDeltaPct)}`).join('; ') || 'chưa đủ';
    fs.appendFileSync(file, `\n## E4 (2026-11-06)\n\n- Tham chiếu CPU: CD8 ${JSON.parse(fs.readFileSync(path.join(evidence, 'preparation.json'))).cd8Ref} qua /work/attach/E4-in/cd8, so với BASE snapshot trong hộp. Lô BASE↔CD8 pooled: ${measured}; giữ mọi cặp AB/BA. Xem docs/E4_REPORT.md và evidence e4.\n- tools/qa/e4/cpu_pairs.mjs --before <root> --after <root> --tiers 1,2 --pairs 8,8 --frames 24000 --out <dir>: chạy nối tiếp, tiếp tục cặp đã đủ raw hợp lệ; từ chối khi có traffic runner hoặc node --test khác.\n- tools/qa/e4/state_hash.mjs --a <root> --b <root> --tiers 1,2 --seeds 1,2,3 --frames 3600 --out <file>: so hash vật lý bằng runner CD9 nguyên trạng.\n- tools/qa/e4/report.mjs --evidence /work/evidence/e4 --out docs/E4_REPORT.md: sinh số liệu từ evidence; --knowledge KNOWLEDGE.md chỉ nối mục mới một lần.\n- ${result.decision.reason}\n- tools/qa/traffic_cd9_* stay flat; index in tools/qa/cd9/README.md.\n`);
  }
  console.log(result.status);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
