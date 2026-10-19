// ds_pano_cluster.mjs — DeepSeek-V4.1-Flash gom MỌI lỗi giám khảo REAL↔GAME (issues_all.jsonl của tools/qa/pano_stats.py)
// thành nhóm nguyên nhân gốc, đếm CHÍNH XÁC bằng bước phân loại từng dòng, rồi hợp nhất thành nhóm toàn cục.
//
// usage: node tools/ai/ds_pano_cluster.mjs --issues <report>/issues_all.jsonl --out <report>/clusters [--stage all|taxonomy|assign|reduce]
//                                          [--concurrency 32] [--batch 300] [--force]
// Ba bước (mỗi bước ghi tệp, chạy lại thì dùng tiếp, --force làm lại):
//   1. taxonomy  — mỗi mảnh (theo likelySubsystem) gửi TOÀN BỘ câu "what" (1M context, suy luận BẬT, maxTokens 96000) → 8–20 cụm/mảnh.
//   2. assign    — phân từng lỗi vào cụm của mảnh (lô 300 dòng, suy luận TẮT, việc phân loại cơ học) → đếm chính xác + mức.
//   3. reduce    — gửi các cụm mảnh kèm số đếm thật → 15–30 nhóm nguyên nhân gốc toàn cục (suy luận BẬT).
// Chỉ gửi chữ do chính DeepSeek viết ở bước chấm + DS_HIEU_APP §1–7 (tài liệu repo) — không bí mật, không dữ liệu người chơi.
// In một dòng JSON trạng thái.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chat } from './ds_min.mjs';
import { parseArgs, pool, extractJson, isMain } from './ds_lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

// mảnh: mỗi hệ lớn một mảnh, hệ nhỏ gộp chung (giữ mỗi mảnh < ~450k token)
export const SHARDS = {
  P: ['props/street life'],
  B: ['footprint/building data'],
  F: ['facade program/atlas'],
  T: ['trees'],
  R: ['road network/markings'],
  H: ['hero building kit', 'landmark GLB', 'camera/position', 'terrain/water', 'sky/light'],
};
export function shardOf(sub) {
  for (const [k, subs] of Object.entries(SHARDS)) if (subs.includes(sub)) return k;
  return 'H';
}
export const shortView = (v) => v.replace(/^pano_/, '').replace('_h', '_');
const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');

export function loadIssues(file) {
  const out = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const i = JSON.parse(line);
    if (!i.clean) continue;   // ảnh thật hỏng / YouTube — không gom
    out.push(i);
  }
  return out;
}

function appContext() {
  const f = path.join(ROOT, 'docs', 'ai', 'DS_HIEU_APP.md');
  const t = fs.readFileSync(f, 'utf8');
  const cut = t.indexOf('\n## 8.');
  return cut > 0 ? t.slice(0, cut) : t;
}

const TAX_SYS = `You are the analysis lead for "Hải Phòng 3D", a three.js web game that rebuilds central Hải Phòng (Vietnam) 1:1 from OSM/Overture data with procedural generators.
A vision judge compared 4,385 game screenshots with real Google Street View photos of the same place and listed concrete differences.
Your job: find the ROOT CAUSES in the game (generator code, data, assets, camera) behind those differences.
Below is the project's own architecture summary (modules, data pipeline, renderers) so you can name the right module.

=== APP SUMMARY (docs/ai/DS_HIEU_APP.md §1–7) ===
`;

export function taxonomyPrompt(shard, subs, lines, ctx) {
  return [
    { role: 'system', content: TAX_SYS + ctx + '\n=== END APP SUMMARY ===' },
    { role: 'user', content: `SHARD ${shard} — judge subsystem(s): ${subs.join(', ')}. ${lines.length} issues, ONE PER LINE, format: n|view|severity(1-5)|where|category|what.
(view "001_045" = pano_001 heading 45°.)

Group ALL ${lines.length} issues into 8–20 ROOT-CAUSE clusters for this shard. Rules:
- A cluster = one cause that one fix would remove (e.g. "street trees are palms/generic species where real streets have pruned broadleaf trees", "no shop-front clutter: goods/chairs/signs spilling on sidewalk"). Do NOT cluster by screen position or by severity.
- Merge near-duplicates; split when the FIX would differ (data vs code vs asset).
- Include a cluster for judge noise/errors if any (e.g. reading Google UI overlays as scene content, impossible complaints, contradicting itself).
- Include a small "other" cluster (id ${shard}99) for issues that fit nothing.
- rootCause names the game module/data/file when you can tell from the APP SUMMARY (e.g. js/citygen.js facade atlas, js/trees.js species pick, tools/process_osm.mjs, Overture footprints, herokit); write "unknown" when not inferable — never invent file names.
- needs: one of "code" (generator logic), "data" (map/footprint/position data), "photo-texture" (needs own-photographed textures; Google imagery is FORBIDDEN as texture), "model" (Meshy/handmade 3D model), "camera" (capture camera pose), "judge-noise".
- estCount: your estimate of how many of the ${lines.length} lines belong; examples: 6 view ids that are clear members; keywords: 4–10 words/phrases that identify members.

Return JSON only:
{"shard":"${shard}","clusters":[{"id":"${shard}01","name":"…","symptom":"…","rootCause":"…","fixApproach":"…","needs":"code","estCount":0,"typicalSeverity":3,"examples":["001_045"],"keywords":["…"]}]}

ISSUES:
${lines.join('\n')}` },
  ];
}

export function assignPrompt(shard, clusters, batch) {
  const tax = clusters.map((c) => `${c.id}: ${c.name} — ${clip(c.symptom, 220)} [kw: ${(c.keywords || []).join(', ')}]`).join('\n');
  return [
    { role: 'system', content: `You classify judge-listed differences between a game screenshot and a real street photo into fixed root-cause clusters. Pick the single best cluster id for every line; use ${shard}99 only when nothing fits. Output JSON only.` },
    { role: 'user', content: `CLUSTERS (shard ${shard}):\n${tax}\n\nLINES (n|what):\n${batch.map((b) => `${b.n}|${b.what}`).join('\n')}\n\nReturn {"a":"n:id,n:id,…"} covering EVERY n above exactly once.` },
  ];
}

export function parseAssign(text, validIds, ns) {
  const o = extractJson(text, 'a');
  const s = typeof o?.a === 'string' ? o.a : Array.isArray(o?.a) ? o.a.map((x) => (Array.isArray(x) ? x.join(':') : String(x))).join(',') : '';
  const want = new Set(ns);
  const got = new Map();
  for (const part of s.split(/[,\s]+/)) {
    const m = /^(\d+):([A-Z]\d{2})$/.exec(part.trim());
    if (!m) continue;
    const n = +m[1];
    if (want.has(n) && validIds.has(m[2]) && !got.has(n)) got.set(n, m[2]);
  }
  return got;
}

export function reducePrompt(shardTax, counts) {
  const blocks = [];
  for (const [shard, tax] of Object.entries(shardTax)) {
    for (const c of tax.clusters) {
      const k = counts[c.id] || { n: 0, sev: {}, views: 0, panos: 0 };
      blocks.push(JSON.stringify({ id: c.id, name: c.name, symptom: c.symptom, rootCause: c.rootCause, fixApproach: c.fixApproach, needs: c.needs,
        count: k.n, sevHist: k.sev, views: k.views, panos: k.panos, examples: (k.examples || c.examples || []).slice(0, 6) }));
    }
  }
  return [
    { role: 'system', content: TAX_SYS + appContext() + '\n=== END APP SUMMARY ===' },
    { role: 'user', content: `Below are shard-level root-cause clusters of ALL 30,000+ judge-listed differences (4,385 views of 549 panoramas). Counts are EXACT (each issue was classified once); views/panos = how many distinct views/panoramas have at least one member.

Merge them into 15–30 GLOBAL root-cause groups that one coherent fix programme would address (e.g. clusters from different shards caused by the same generator). Keep judge-noise groups separate. For each group give:
id "G01"…, name, members (shard cluster ids), rootCause (module/data; "unknown" if not inferable), fixApproach (concrete), needs (code|data|photo-texture|model|camera|judge-noise, may list two), estGainPct (your estimate of how many matchPct points the AVERAGE view would gain if fully fixed, given the judge's 7 components layout/buildings/facades/vegetation/streetlife/markings/light), effort (S|M|L|XL), and why.
Sort by expected gain. Return JSON only: {"groups":[{"id":"G01","name":"…","members":["P01"],"rootCause":"…","fixApproach":"…","needs":"code","estGainPct":0,"effort":"M","why":"…"}]}

CLUSTERS:
${blocks.join('\n')}` },
  ];
}

async function main() {
  const a = parseArgs();
  if (!a.issues || !a.out) { console.error('usage: node tools/ai/ds_pano_cluster.mjs --issues <issues_all.jsonl> --out <dir> [--stage all|taxonomy|assign|reduce] [--concurrency 32] [--batch 300] [--force]'); process.exitCode = 2; return; }
  const out = a.out; fs.mkdirSync(out, { recursive: true });
  const stage = a.stage || 'all';
  const conc = Math.min(48, +(a.concurrency || 32));
  const B = +(a.batch || 300);
  const issues = loadIssues(a.issues);
  const shards = {};
  for (const i of issues) (shards[shardOf(i.likelySubsystem)] ||= []).push(i);
  const tag = 'pano_cluster';
  let usd = 0;
  const ctx = appContext();

  // ---- 1. taxonomy ----
  const taxFile = (s) => path.join(out, `tax_${s}.json`);
  if (stage === 'all' || stage === 'taxonomy') {
    await pool(Object.keys(shards), 6, async (s) => {
      if (fs.existsSync(taxFile(s)) && !a.force) return;
      const lines = shards[s].map((i, n) => `${n}|${shortView(i.view)}|${i.severity}|${i.where}|${i.category}|${clip(i.what, 260).replace(/\s+/g, ' ')}`);
      for (let attempt = 0; attempt < 2; attempt++) {
        const r = await chat({ messages: taxonomyPrompt(s, SHARDS[s], lines, ctx), json: true, maxTokens: 96000, thinking: true, tag: `${tag}_tax_${s}` });
        usd += r.usd;
        const o = extractJson(r.text, 'clusters');
        if (o?.clusters?.length) {
          if (!o.clusters.some((c) => c.id === `${s}99`)) o.clusters.push({ id: `${s}99`, name: 'other', symptom: 'fits no cluster', rootCause: 'unknown', fixApproach: '', needs: 'code', keywords: [] });
          fs.writeFileSync(taxFile(s), JSON.stringify({ ...o, nLines: lines.length, usage: r.usage, usd: r.usd }, null, 1));
          return;
        }
      }
      throw new Error(`taxonomy ${s}: không có JSON`);
    });
  }

  // ---- 2. assign ----
  const asgFile = path.join(out, 'assign.json');
  if (stage === 'all' || stage === 'assign') {
    const prev = fs.existsSync(asgFile) && !a.force ? JSON.parse(fs.readFileSync(asgFile, 'utf8')) : {};
    const jobs = [];
    for (const s of Object.keys(shards)) {
      const tax = JSON.parse(fs.readFileSync(taxFile(s), 'utf8'));
      const valid = new Set(tax.clusters.map((c) => c.id));
      const todo = shards[s].map((i, n) => ({ n, what: clip(i.what, 260).replace(/\s+/g, ' '), key: `${s}:${n}` })).filter((x) => !prev[x.key]);
      for (let k = 0; k < todo.length; k += B) jobs.push({ s, tax, valid, batch: todo.slice(k, k + B) });
    }
    for (let round = 0; round < 3 && jobs.length; round++) {
      const redo = [];
      await pool(jobs, conc, async (j) => {
        const r = await chat({ messages: assignPrompt(j.s, j.tax.clusters, j.batch), json: true, maxTokens: 16000, thinking: false, tag: `${tag}_asg` });
        usd += r.usd;
        const got = parseAssign(r.text, j.valid, j.batch.map((b) => b.n));
        for (const b of j.batch) if (got.has(b.n)) prev[b.key] = got.get(b.n);
        const miss = j.batch.filter((b) => !got.has(b.n));
        if (miss.length) redo.push({ ...j, batch: miss });
      });
      fs.writeFileSync(asgFile, JSON.stringify(prev));
      jobs.length = 0; jobs.push(...redo);
    }
  }

  // ---- đếm ----
  const asg = fs.existsSync(asgFile) ? JSON.parse(fs.readFileSync(asgFile, 'utf8')) : {};
  const counts = {};
  const shardTax = {};
  for (const s of Object.keys(shards)) {
    if (!fs.existsSync(taxFile(s))) continue;
    shardTax[s] = JSON.parse(fs.readFileSync(taxFile(s), 'utf8'));
    shards[s].forEach((i, n) => {
      const id = asg[`${s}:${n}`] || 'UNASSIGNED';
      const c = (counts[id] ||= { n: 0, sev: {}, sevSum: 0, viewSet: new Set(), panoSet: new Set(), ex: [] });
      c.n++; c.sev[i.severity] = (c.sev[i.severity] || 0) + 1; c.sevSum += i.severity || 0;
      c.viewSet.add(i.view); c.panoSet.add(i.view.slice(0, 8));
      c.ex.push({ view: i.view, k: i.k, severity: i.severity, pct: i.pct });
    });
  }
  const countsOut = {};
  for (const [id, c] of Object.entries(counts)) {
    const ex = c.ex.sort((x, y) => y.severity - x.severity || x.pct - y.pct).slice(0, 8).map((e) => shortView(e.view));
    countsOut[id] = { n: c.n, sev: c.sev, sevSum: c.sevSum, views: c.viewSet.size, panos: c.panoSet.size, examples: [...new Set(ex)] };
  }
  fs.writeFileSync(path.join(out, 'counts.json'), JSON.stringify(countsOut, null, 1));

  // ---- 3. reduce ----
  const redFile = path.join(out, 'groups.json');
  if ((stage === 'all' || stage === 'reduce') && (!fs.existsSync(redFile) || a.force)) {
    const r = await chat({ messages: reducePrompt(shardTax, countsOut), json: true, maxTokens: 96000, thinking: true, tag: `${tag}_reduce` });
    usd += r.usd;
    const o = extractJson(r.text, 'groups');
    if (!o?.groups?.length) throw new Error('reduce: không có JSON');
    // đếm toàn cục từ thành viên (không tin số DeepSeek tự cộng)
    for (const g of o.groups) {
      const mem = (g.members || []).filter((m) => countsOut[m]);
      g.count = mem.reduce((t, m) => t + countsOut[m].n, 0);
      g.sevSum = mem.reduce((t, m) => t + countsOut[m].sevSum, 0);
    }
    fs.writeFileSync(redFile, JSON.stringify({ ...o, usage: r.usage, usd: r.usd }, null, 1));
  }
  const total = issues.length, assigned = Object.keys(asg).length;
  console.log(JSON.stringify({ issues: total, assigned, unassigned: total - assigned, shards: Object.fromEntries(Object.entries(shards).map(([k, v]) => [k, v.length])),
    groups: fs.existsSync(redFile) ? JSON.parse(fs.readFileSync(redFile, 'utf8')).groups.length : null, usd: +usd.toFixed(4) }));
}

if (isMain(import.meta.url)) await main();
