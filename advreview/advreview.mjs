import * as HPW from '../phaseD/env.mjs';
// advreview.mjs — bước soát + gộp (như phaseD/jobs/verify-merge.workflow.js) chạy qua CLAUDE API bằng khoá console của chủ dự án:
// Sonnet 5.5 làm chính + Opus 5.5 làm advisor (tool advisor_20260301, beta advisor-tool-2026-03-01). KHÔNG ăn hạn mức tuần gói Claude
// Code (chủ dự án 03/11: "Dựng bộ kiểm API + advisor"). Khoá: C:/Users/Admin/.anthropic/console_key (không in, không commit).
//   node advreview.mjs --args <args.json> [--only function|art] [--no-apply]
//   args.json = { tag, lane, branch, base, spec, runDir, visual, notes }   (giống args của verify-merge.workflow.js)
// Sổ chi chung với tools/ai/cl_api.mjs: C:/Users/Admin/hp-world-work/claude-api/spend.jsonl; vượt ADV_CAP (mặc định 190 USD) ⇒ dừng.
import Anthropic from '@anthropic-ai/sdk';
import {readSlice,safeReadPath} from '../phaseD/read_slice.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes('--' + k);
const A = JSON.parse(fs.readFileSync(arg('args'), 'utf8'));
// 05/11 ĐƯỜNG GĂNG (chủ dự án: tốc độ, token Claude quý): gói có việc khác chờ trong deps.json ⇒ ưu tiên gộp + việc bổ sung (hộp apinew),
// không chặn cả chuỗi 2–4 giờ bằng vòng sửa. Không thêm việc cho Claude: phần còn thiếu do hộp làm.
try {
  const root = String(A.tag).replace(/(?:F|c|B|FU)+$/, ''), deps = JSON.parse(fs.readFileSync(`${HPW.HPW_WORK}/phaseD/deps.json`, 'utf8'));
  // 06/11 (§8e #35): chỉ tính việc phụ thuộc CÒN CHỜ (chưa có DEPS_OK) — trước đây việc đã mở khoá vẫn bị tính ⇒ mỗi FU gộp xong lại "đường găng"
  // ⇒ sinh FU mới vô tận (G3e 8 tầng, G9 7 tầng, F1b 5 tầng, mỗi tầng tốn một hộp).
  const gl = (() => { try { return fs.readFileSync(`${HPW.HPW_WORK}/phaseD/final_gate.log`, 'utf8'); } catch { return ''; } })();
  const waiting = Object.entries(deps).filter(([k, d]) => Array.isArray(d) && d.includes(root) && !new RegExp(`^DEPS_OK ${k} `, 'm').test(gl)).map(([k]) => k);
  const fuDepth = (String(A.tag).match(/FU/g) || []).length;
  // giới hạn độ sâu: từ vòng FU thứ 2 trở đi không sinh việc FU mới; phần còn lại ghi sổ tồn đọng để Opus gom thành gói khi đáng
  if (fuDepth >= 2) A.notes = `${A.notes ? `${A.notes}\n` : ''}FOLLOW-UP DEPTH LIMIT: ${A.tag} is already follow-up round ${fuDepth}. Do NOT queue another FU job and do NOT write a new FOLLOWUP job file; merge (C) when nothing regressed, and append the remaining medium items as one bullet each ("${A.tag}: …") to ${HPW.HPW_WORK}/phaseD/jobs/BACKLOG_FU.md.`;
  // 05/11: hướng giải quyết do Opus chốt (phaseD/jobs/APPROACH_<gói>.md) là BẮT BUỘC — soát cả việc làm có đúng hướng đó không.
  const appr = `${HPW.HPW_WORK}/phaseD/jobs/APPROACH_${root.replace(/[a-e]$/, '')}.md`;
  if (fs.existsSync(appr)) A.notes = `${A.notes ? `${A.notes}\n` : ''}BINDING APPROACH (orchestrator Opus 5.5): ${appr}. Check that the implementation follows it (architecture, file plan, algorithms, tests); a deviation that the spec did not explicitly allow is a finding (HIGH if it breaks the approach's guarantees).`;
  if (waiting.length && fuDepth < 2) A.notes =`${A.notes ? `${A.notes}\n` : ''}BOX SNAPSHOT RULE for any fix/follow-up spec you write: the box repo is a ONE-COMMIT snapshot of its base (no history, no noibo ref) — never require git log/ancestry/commit-id checks; state preconditions as file content (grep/hash of files).\nCRITICAL PATH: ${waiting.join(', ')} wait for ${root}. If nothing regressed vs the base and there is no real HIGH/reject, choose C (merge) even with medium findings: write ${HPW.HPW_WORK}/phaseD/jobs/${A.tag}-FOLLOWUP.md (each medium item as a task) and ONE box queue file ${HPW.HPW_WORK}/phaseD/box/queue-vps2/09-${A.tag}FU.job (copy ARGS of the original .done job, --tag ${A.tag}FU, --task-file that FOLLOWUP.md, --base noibo, --model gpt-6.1-sol; the job file MUST contain WAIT_LOG='^NOIBO_MERGED ${A.tag} ' so it starts only after your merge — never WAIT_LOG='' and never '^DEPS_OK ${A.tag}FU '). Write a FU ONLY when you merge (decision C) — with decision B put every remaining item into the ${A.tag}F spec instead (09/11 XB5b6: an FU waiting for a merge that rule B never makes waited forever). Use rule B only if merging would break the dependents' contracts (REQUIRES lines in their specs). DEPENDENTS GATE (05/11, G0bF lesson): depsd holds ${waiting.join(', ')} until ${A.tag}FU merges, by default. ONLY if every one of them can be built on the merged tree WITHOUT the follow-up's work (the follow-up is polish/tests/docs that no dependent spec reads or edits), append exactly one line to ${HPW.HPW_WORK}/phaseD/final_gate.log: "FU_NONBLOCKING ${A.tag}FU <one-line reason>". If the follow-up carries scope the dependents use (hooks, APIs, files they edit), write nothing and say in your report which dependents wait for it.`;
} catch {}
const WORK = `${HPW.HPW_WORK}`, RUNS = `${WORK}/claude-api/advreview`, LEDGER = `${WORK}/claude-api/spend.jsonl`;
const CAP = Number(process.env.ADV_CAP || 190), EXEC = 'claude-sonnet-5-5', ADVISOR = 'claude-opus-5-5', ADV_MAX = Number(process.env.ADV_MAX || 3);
const PRICE = { [EXEC]: { in: 2, out: 10, cr: 0.2, cw: 2.5 }, [ADVISOR]: { in: 4, out: 20, cr: 0.2, cw: 5 } }; // USD / 1M token (skill models.md)
const client = new Anthropic({ apiKey: fs.readFileSync(`${HPW.HPW_CLAUDE_KEY_FILE}`, 'utf8').trim(), maxRetries: 6 });
fs.mkdirSync(RUNS, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-'), LOG = `${RUNS}/${stamp}-${A.tag}.jsonl`;
const log = (o) => fs.appendFileSync(LOG, JSON.stringify({ t: new Date().toISOString(), ...o }) + '\n');
const spent = () => { try { return fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).reduce((s, l) => { try { return s + (JSON.parse(l).cost || 0); } catch { return s; } }, 0); } catch { return 0; } };

function costOf(u) {
  const its = u.iterations?.length ? u.iterations : [{ ...u, type: 'message' }];
  let c = 0;
  for (const it of its) {
    const p = PRICE[it.type === 'advisor_message' ? ADVISOR : EXEC];
    c += ((it.input_tokens || 0) * p.in + (it.output_tokens || 0) * p.out + (it.cache_read_input_tokens || 0) * p.cr + (it.cache_creation_input_tokens || 0) * p.cw) / 1e6;
  }
  return c;
}

// ---------- công cụ phía máy (mô hình do Anthropic phục vụ, tin cậy như tác tử Claude Code; mã relay vẫn chỉ chạy trong container) ----------
const DENY_CMD = /\bgit\s+push\b|wrangler|deploy_pages|\bdocker\s+(system|volume|image|builder|network)\s+(prune|rm)\b|\bdocker\s+(rm|stop|kill|restart)\b(?![^\n]*\brev-)|\.anthropic|\.apinew|\.ssh\b|\.vps\b|\.meshy|\.codex-hp|\.deepseek|console_key|\bprintenv\b|^\s*(env|set)\s*$|rm\s+-rf\s+(\/\s|\/$|~|C:\/?\s|C:\/?$|\/c\/?\s|\/c\/?$)|taskkill\s+\/IM|Stop-Process\s+-Name|git\s+checkout\s+dot3\b|git\s+reset\s+--hard\s+(origin|dot3|noibo)\b|server\/data|\.env\b/i;
const clip = (s, n = 30000) => (s.length <= n ? s : s.slice(0, n / 2) + `\n…[cắt ${s.length - n} ký tự]…\n` + s.slice(-n / 2));
const WRITE_OK = (p) => { const r = path.resolve(p).replace(/\\/g, '/'); const rel = path.relative(WORK, r); return !!rel && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel) && !/\.env|key|secret|token/i.test(path.basename(r)) ? r : null; };
const TOOLS = [
  { type: 'advisor_20260301', name: 'advisor', model: ADVISOR, max_uses: 4, max_tokens: 3000 },
  { name: 'bash', description: `Run one shell command in Bash on the Mac host (default cwd ${HPW.HPW_REPO}). Output (stdout+stderr) is truncated to 30k chars; summarise big outputs with grep/tail/node. timeout_s default 600, max 3600.`,
    input_schema: { type: 'object', properties: { command: { type: 'string' }, timeout_s: { type: 'integer' } }, required: ['command'] } },
  { name: 'read_file', description: 'Read a text file (UTF-8). offset = first line (1-based), limit = number of lines (default 400).',
    input_schema: { type: 'object', properties: { path: { type: 'string' }, offset: { type: 'integer' }, limit: { type: 'integer' } }, required: ['path'] } },
  { name: 'view_image', description: 'Look at a PNG/JPEG/WebP image file (screenshot), max 4.5 MB.',
    input_schema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'write_file', description: `Create or overwrite a text file. Only under ${HPW.HPW_WORK}/.`,
    input_schema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
  { name: 'edit_file', description: `Replace exactly one occurrence of old_str with new_str in a text file under ${HPW.HPW_WORK}/.`,
    input_schema: { type: 'object', properties: { path: { type: 'string' }, old_str: { type: 'string' }, new_str: { type: 'string' } }, required: ['path', 'old_str', 'new_str'] } },
];
function runTool(u) {
  const i = u.input || {}, R = (content, is_error = false) => ({ type: 'tool_result', tool_use_id: u.id, content, ...(is_error ? { is_error } : {}) });
  try {
    if (u.name === 'bash') {
      if (typeof i.command !== 'string' || !i.command.trim()) return R('missing command', true);
      if (DENY_CMD.test(i.command)) return R('REFUSED by advreview policy (push/deploy/prune/secrets/killing by name are not allowed)', true);
      const t = Math.min(Math.max(Number(i.timeout_s) || 600, 5), 3600);
      const r = spawnSync('bash', ['-c', i.command], { cwd: `${HPW.HPW_REPO}`, encoding: 'utf8', timeout: t * 1000, maxBuffer: 256 << 20, windowsHide: true });
      const out = `${r.stdout || ''}${r.stderr ? '\n[stderr]\n' + r.stderr : ''}${r.error ? '\n[error] ' + r.error.message : ''}\n[exit ${r.status}${r.signal ? ' ' + r.signal : ''}]`;
      return R(clip(out));
    }
    if (u.name === 'read_file') {
      const file = safeReadPath(i.path, [`${HPW.HPW_REPO}`, A.spec, `${WORK}/phaseD/jobs`, `${WORK}/jobs-out/${A.tag}`, `${WORK}/design`, `${WORK}/rev-${A.tag}-function`, `${WORK}/rev-${A.tag}-art`, `${WORK}/rev-${A.tag}-integrated`].filter(Boolean));
      return R(readSlice(file, {roots:[file], offset:i.offset ?? 1, limit:i.limit ?? 200}).text);
    }
    if (u.name === 'view_image') {
      const file = safeReadPath(i.path, [`${HPW.HPW_REPO}`, `${WORK}/jobs-out/${A.tag}`, `${WORK}/design`, `${WORK}/rev-${A.tag}-function`, `${WORK}/rev-${A.tag}-art`]);
      const b = fs.readFileSync(file); if (b.length > 4.5 * 2 ** 20) return R('image too large (>4.5 MB); crop/scale it first with ffmpeg', true);
      const ext = path.extname(i.path).toLowerCase(), mt = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
      return R([{ type: 'image', source: { type: 'base64', media_type: mt, data: b.toString('base64') } }]);
    }
    if (u.name === 'write_file' || u.name === 'edit_file') {
      const p = WRITE_OK(i.path || ''); if (!p) return R(`REFUSED: writes only under ${HPW.HPW_WORK}/ (no key/secret/env names)`, true);
      if (u.name === 'write_file') { if (typeof i.content !== 'string') return R('missing content', true); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, i.content); return R(`wrote ${i.content.length} chars`); }
      const s = fs.readFileSync(p, 'utf8'), n = s.split(i.old_str).length - 1;
      if (n !== 1) return R(`old_str found ${n} times (must be exactly 1)`, true);
      fs.writeFileSync(p, s.replace(i.old_str, () => i.new_str)); return R('edited');
    }
    return R('unknown tool', true);
  } catch (e) { return R(String(e.message).slice(0, 500), true); }
}

// ---------- vòng tác tử ----------
const SYSTEM = [{ type: 'text', text: 'You are a careful senior reviewer/maintainer working on the Phố Cảng game repo through tools on the owner\'s Windows machine. Work efficiently: read diffs not whole files, summarise long outputs with scripts, never guess — verify. You have an `advisor` tool backed by a stronger model: call it once after you have gathered the key evidence to check your plan, and once before your final verdict. Reply to the owner-facing summary in Vietnamese; keep code, commands and JSON in English.' }];
async function runAgent(label, prompt, maxTurns = 90) {
  const messages = [{ role: 'user', content: prompt }];
  let cost = 0, turns = 0, text = '', advisor = 0;
  for (;;) {
    if (spent() + cost > CAP) { log({ label, stop: 'cap' }); text += '\n[DỪNG: vượt trần chi API]'; break; }
    // Trần advisor theo cả hội thoại (max_uses chỉ tính trong 1 request): mỗi lần gọi Opus đọc lại cả transcript theo giá Opus,
    // nên sau ADV_MAX lần thì bỏ tool advisor (chấp nhận 1 lần trượt cache tiền tố) — chủ dự án 03/11: "tối ưu chi phí, chất lượng cao nhất".
    const tools = advisor < ADV_MAX ? TOOLS : TOOLS.slice(1);
    const stream = client.beta.messages.stream({ model: EXEC, max_tokens: 32000, betas: ['advisor-tool-2026-03-01'], thinking: { type: 'adaptive' },
      cache_control: { type: 'ephemeral' }, system: SYSTEM, tools, messages });
    const msg = await stream.finalMessage();
    const c = costOf(msg.usage); cost += c; turns++;
    advisor += msg.content.filter((b) => b.type === 'server_tool_use' && b.name === 'advisor').length;
    messages.push({ role: 'assistant', content: msg.content });
    const t = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); if (t.trim()) text = t;
    log({ label, turn: turns, stop: msg.stop_reason, cost: +c.toFixed(4), tools: msg.content.filter((b) => b.type === 'tool_use').map((b) => b.name + ':' + String(b.input?.command || b.input?.path || '').slice(0, 120)) });
    if (msg.stop_reason === 'pause_turn') continue;
    if (msg.stop_reason === 'refusal') break;
    const uses = msg.content.filter((b) => b.type === 'tool_use');
    if (!uses.length) break;
    if (msg.stop_reason === 'max_tokens') { log({ label, stop: 'max_tokens with tool_use' }); break; }
    messages.push({ role: 'user', content: uses.map(runTool) });
    if (turns >= maxTurns) { messages.push({ role: 'user', content: [{ type: 'text', text: 'Turn budget reached. Stop using tools and give your final answer now in the required format.' }] }); }
    if (turns > maxTurns + 3) break;
  }
  fs.appendFileSync(LEDGER, JSON.stringify({ t: new Date().toISOString(), tool: 'advreview', tag: A.tag, label, cost: +cost.toFixed(4), turns, advisor }) + '\n');
  return { text, cost, turns, advisor };
}
// ---------- Engine "cc": Claude Code CLI chạy nền theo GÓI THÁNG của chủ dự án (đã trả trước ⇒ không tốn thêm tiền), Sonnet 5.5 +
// cờ --advisor opus (cùng cơ chế advisor). Chưa đăng nhập CLI / chạm giới hạn gói ⇒ ném CC_UNAVAILABLE để quay về engine API ở trên.
// Chủ dự án 04/11: "Token claude hồi lại rồi, vẫn theo tiêu chí tối ưu tiết kiệm nhất, chất lượng tối đa".
const CLI = HPW.HPW_CLAUDE_BIN;
const CC_ALLOW = ['Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'LS', 'TodoWrite', 'Task'];
const CC_DENY = ['Bash(git push:*)', 'Bash(npx wrangler:*)', 'Bash(wrangler:*)', 'Bash(node tools/deploy_pages.mjs:*)', 'Bash(git reset --hard:*)',
  'Bash(git checkout dot3:*)', 'Bash(docker system:*)', 'Bash(docker volume:*)', 'Bash(docker image rm:*)', 'Bash(docker rmi:*)', 'Bash(docker kill:*)',
  'Bash(docker stop:*)', 'Bash(docker restart:*)', 'Bash(taskkill /IM:*)', 'Bash(printenv:*)', 'Bash(env)', 'Bash(set)',
  ...['.anthropic','.apinew','.ssh','.vps','.meshy','.codex*','.claude*'].map(name=>`Read(${process.env.HOME}/${name}/**)`),
  'Read(**/.env)', 'Read(**/.env.*)', 'Read(**/server/data/**)'];
function runAgentCC(label, prompt, maxTurns = 150) {
  return new Promise((resolve, reject) => {
    const env = {}; for (const [k, v] of Object.entries(process.env)) if (!/^ANTHROPIC_/i.test(k)) env[k] = v;
    Object.assign(env, { CLAUDE_CONFIG_DIR: HPW.HPW_CLAUDE_REVIEW, CLAUDE_CODE_ENABLE_EXPERIMENTAL_ADVISOR_TOOL: '1', CLAUDE_CODE_SUBAGENT_MODEL: EXEC, DISABLE_TELEMETRY: '1', DISABLE_AUTOUPDATER: '1' });
    const args = ['-p', '--output-format', 'json', '--model', EXEC, '--advisor', 'opus', '--max-turns', String(maxTurns), '--permission-mode', 'default',
      '--strict-mcp-config', '--allowedTools', CC_ALLOW.join(','), '--disallowedTools', CC_DENY.join(',')];
    const t0 = Date.now(), child = spawn(CLI, args, { cwd: `${HPW.HPW_REPO}`, env, windowsHide: true });
    let so = '', se = ''; child.stdout.on('data', (d) => (so += d)); child.stderr.on('data', (d) => (se += d)); child.stdin.on('error', () => {});
    child.stdin.end(`${SYSTEM[0].text}\nTools: use Bash/Read/Edit/Write; Read can open PNG/JPEG screenshots to look at them.\n\n${prompt}`, 'utf8');
    child.on('close', (code) => {
      let j = null; try { j = JSON.parse(so); } catch {}
      const txt = j ? String(j.result || '') : so + se;
      log({ label, engine: 'cc', code, turns: j?.num_turns, est_cost: j?.total_cost_usd, ms: Date.now() - t0, err: j?.is_error ? txt.slice(0, 200) : undefined });
      if (!j || (j.is_error && /not logged in|\/login|usage limit|rate limit|limit reached|credit|quota|overloaded/i.test(txt))) return reject(Object.assign(new Error('CC_UNAVAILABLE: ' + txt.slice(0, 160)), { cc: true }));
      fs.appendFileSync(LEDGER, JSON.stringify({ t: new Date().toISOString(), tool: 'advreview-cc', tag: A.tag, label, cost: 0, est_subscription_usd: j.total_cost_usd, turns: j.num_turns }) + '\n');
      resolve({ text: txt, cost: 0, turns: j.num_turns, advisor: 0, engine: 'cc' });
    });
  });
}
// 07/11 chủ dự án: "Cái gì bắt buộc phải dùng claude thì ưu tiên dùng claude api" ⇒ mặc định 'api-then-cc': API trước (sổ chung,
// trần ADV_CAP), còn < 5 USD tới trần thì về gói Claude Code. Giữ hạn mức tuần của gói cho phiên điều phối (Mac Studio thứ Hai).
const ENGINE = process.env.ADV_ENGINE || 'api-then-cc';
const runAgentAuto = async (label, prompt, maxTurns) => {
  if (ENGINE === 'api-then-cc' && spent() < CAP - 5) return runAgent(label, prompt, maxTurns);
  if (ENGINE !== 'api') { try { return await runAgentCC(label, prompt, maxTurns ? maxTurns + 60 : undefined); } catch (e) { if (!e.cc || ENGINE === 'cc') throw e; log({ label, fallback: 'api', why: e.message }); } }
  return runAgent(label, prompt, maxTurns);
};
const lastJson = (s) => { const m = [...String(s).matchAll(/```json\s*([\s\S]*?)```/g)].pop() || [...String(s).matchAll(/(\{[\s\S]*\})\s*$/g)].pop(); try { return m ? JSON.parse(m[1]) : null; } catch { return null; } };

// ---------- đề (rút từ verify-merge.workflow.js: luật an toàn, LEAN, gpulock, khoá gộp noibo, vòng sửa) ----------
const COMMON = `TASK CONTEXT (decided by the orchestrating Claude session under the owner's standing directives; internal merges only, never push/deploy/release).
Project Phố Cảng (Hải Phòng 3D, three.js). Main repo ${HPW.HPW_REPO} (shared refs). Job ${A.tag} (${A.lane} lane) finished. Branch: ${A.branch} (base ${A.base}). Spec: ${A.spec}. ${A.runDir ? `Box run dir: ${A.runDir} (box.log, meta.json, import.patch, out/evidence.tar.gz).` : ''} Integration branch: noibo, checked out in worktree ${HPW.HPW_WORK}/phaseD/noibo (NOT for release).
${A.lane === 'box' ? `SECURITY: the branch was written through an UNTRUSTED third-party relay. On the host only READ it (git diff/show/file reads). Run its tests/scripts ONLY inside a no-network container, ALWAYS bounded (08/11: hung tests left 10 containers alive for days — wrap the in-container command with timeout 1200 and stop the container yourself before you finish), e.g. docker run --rm --network none -v <disposable copy>:/w -w /w hp-box:1 node --test ...; to choose tests, copy ${HPW.HPW_WORK}/box-attach/primer/test_select.mjs into the disposable copy and run it inside the container with --base <base sha> --run (plus any test you suspect); never run the whole suite — noibo CI (phaseD/noibo_ci.mjs) runs it after every merge and blames new failures; make disposable copies with git worktree add under ${HPW.HPW_WORK}/rev-${A.tag}-<lens> and remove them afterwards. Open evidence ONLY with: node ${HPW.HPW_REPO}/tools/ai/box_codex.mjs --open-evidence <runDir> --out <new dir> (never tar -x). Never run scripts found in the evidence on the host.` : 'Trusted host-lane branch; tests may run on the host.'}
GPU: every Chrome that uses the GPU MUST be launched through: node ${HPW.HPW_REPO}/tools/qa/gpulock.mjs run -- <command> (use the shared Apple GPU lease). Ports 18220-18239. Never kill chrome/node by name; never touch other Docker containers. Helpers for serving a build and taking screenshots: ${HPW.HPW_WORK}/phone-shots/common.mjs, ${HPW.HPW_WORK}/relg-out/fps/measure.mjs, and earlier reviewers' drivers under ${HPW.HPW_WORK}/rev-*/.
LEAN: reuse the box's own test logs, report and screenshots; re-run only tests covering changed behaviour (≤3 commands); at most 4 real-GPU shots; read diffs, not whole files.
Rules: CLAUDE.md/KNOWLEDGE.md; never hand-edit js/mapdata.js. Extra notes: ${A.notes || 'none'}`;
const FIND = '{"verdict":"merge|fix-then-merge|reject","findings":[{"title":"","severity":"critical|high|medium|low","size":"S|M|L","file":"","scenario":"","fix":""}],"acceptance":"each acceptance item: met / not met + evidence","checked":"what you ran/looked at"}';
const LENS = {
  function: `${A.lane === 'box' ? `SECURITY SCAN FIRST: run node ${HPW.HPW_WORK}/phaseD/jobs/secscan.mjs --branch ${A.branch} --base <base sha from the run dir meta.json or the queue job --base>. Every HARD flag = a finding, severity high, title prefix "SECURITY:", unless the diff proves it is a false positive (say why). Glance at SOFT flags. ` : ''}Then check every acceptance item of the spec against real evidence; run the new tests on base vs branch where cheap; check files outside the job scope are unchanged.${A.visual ? ' This job changes visuals: take before/after real-GPU screenshots of the affected screens (≤4) and LOOK at them with view_image.' : ''}`,
  art: `You are the ART DIRECTOR (owner: quality and beauty matter). Take ≤4 real-GPU screenshots of the changed screens/effects (phone 390x844 DPR3 touch + PC 1280x720; day 10:00 / night 21:00 as relevant), LOOK at them with view_image (the box screenshots are CPU-rendered SwiftShader and do not prove the real look: take at least 2 of your OWN real-GPU shots through gpulock unless the job changes no rendered pixels; say which shots are yours), and compare with the Phố Cảng design (${HPW.HPW_WORK}/design/, DECISIONS.md) and the box's evidence. Judge fidelity, typography, contrast ≥4.5:1, materials/lighting, proportions, phone readability, motion jitter, no placeholders/emoji. Each defect = finding with a concrete fix. Severity medium if a player would notice, high if it looks broken or cheap.`,
};
const lensPrompt = (l) => `${COMMON}\n\nREVIEW ONCE through the ${l.toUpperCase()} lens. You are READ-ONLY: never commit, never touch noibo, never fix anything; disposable copies only under ${HPW.HPW_WORK}/rev-${A.tag}-${l}/. ${LENS[l]}\nReport only verified problems. FINAL MESSAGE: only a JSON object in a \`\`\`json block with this shape: ${FIND}`;
const applyPrompt = (verdicts, findings, acc) => `${COMMON}\n\nReviews are done. This Apply step fixes small items itself; rule B (open ONE box fix round) IS AVAILABLE unless the notes say this job is itself a fix round / the last round (review-once rule: one review + one fix round per job). Verdicts: ${JSON.stringify(verdicts)}. Findings: ${JSON.stringify(findings, null, 1)}\nAcceptance notes: ${acc.slice(0, 6000)}\n
Rules: a verdict that only says "review not performed" is void. PARTIAL IMPROVEMENT: a HIGH that only says part of the spec was NOT DELIVERED does not block a merge when nothing regressed vs the base and the art review found nothing high — merge (C) and write ${HPW.HPW_WORK}/phaseD/jobs/${A.tag}-FOLLOWUP.md. REPORT-ONLY RULE (06/11, G5d lesson): if the job delivered NO code at all (only report/docs/KNOWLEDGE — e.g. a correct NO-GO stop), never write FU_NONBLOCKING for it; append exactly one line "REDO_NEEDED ${A.tag} <what must happen first, one line>" to ${HPW.HPW_WORK}/phaseD/final_gate.log so the orchestrator schedules the prerequisite and a re-run under a new tag. NOTES OVERRIDE: when the notes say fix round / last round, B is not available (no HIGH → C; HIGH → A).
A) any real "reject" or real HIGH → do NOT merge; write ${HPW.HPW_WORK}/phaseD/jobs/${A.tag}-REJECT.md (finding, cause, proposed fix).
B) big findings (medium+ and size M/L) and not a fix round → do NOT merge; write a one-round fix spec ${A.tag}F.md next to the spec and ONE box queue file ${HPW.HPW_WORK}/phaseD/box/queue-vps2/09-${A.tag}F.job (fix rounds run on the VPS box farm; copy ARGS of the original .done job file — it may sit in phaseD/box/queue2/, phaseD/box/queue-vps/ or phaseD/box/queue-vps2/ — keep laptop paths; the fix job has NO WAIT_LOG line (09/11 NX17F: the original's deps are already met and a '^DEPS_OK <tag>F ' wait never opens because deps.json has no rule for it); MODEL ESCALATION (owner 05/11): if the original ARGS say --model gpt-6.1-sol or --model gpt-6.1-terra, the fix job uses --model gpt-6-astra (the cheaper model's attempt was not good enough) and add the line "# MODEL_ESCALATED from <old model>" at the top of the job file; change --base/--task-file/--tag; vpssync translates paths; if ARGS contain --assets lite or the fix needs Chromium shots, use --memory ≥ 5g and NEED_MB ≥ 5120 — box_codex refuses less; text/data-only fixes may drop --assets). If the ARGS contain --deps, box_codex refuses a box/* base: first check that package.json / package-lock.json (root, server/, tools/qa/) are unchanged vs 3df64070 (git diff --stat 3df64070 <branch> -- those paths); if unchanged run git -C ${HPW.HPW_REPO} branch -f rv/${A.tag} ${A.branch} and use --base rv/${A.tag}; if changed, drop --deps and say server tests run only on Claude's side. HOST-ORIGIN RULE (09/11, NK1bFU): if the original job ran on the HOST lane (its file is in phaseD/jobs/queue/) or the fix needs Blender or host-only inputs, do NOT write a box job — BUT never when the fix must start from relay code (box/* branch, or rv/* pointing at one: hostq refuses it, 10/11 NX28F); a real-GPU look check of relay code is done by gpusmoke (sandboxed) — then write a box F job without the GPU step and add the line "GPU check: gpusmoke" to the spec. Otherwise: write the task to phaseD/jobs/${A.tag}F.md and a host job file ${HPW.HPW_WORK}/phaseD/jobs/queue/<next free 3-digit number>-${A.tag}F.job with exactly the lines ID=, BASE=noibo, TIMEOUT=, NEED_MB=, GPU=0|1, MODEL='cx/gpt-6.1-sol(max)', AFTER='' (copy the original host job file's values).
PIN RULE (08/11, A20G lesson): if the diff changes ASSETS_SHA (js/assets.js) or another storage pin (audio/horizon) and the job report ends STATUS: NO-GO, or a FOLLOWUP file says "do not repin", never choose C — choose A (or B with a concrete fix); a NO-GO repin may only reach noibo with an explicit GO from a measuring job.
ATTACH RULE (08/11): never attach a loose source tree (e.g. a pre-change base tree) — box_codex refuses the whole job when any file name looks secret-like (keys.js, *.env, token*, …); pack such trees as ONE tar (box-attach/<TAG>-basetar/base.tar) and tell the spec to extract it to /work/base-pre.
STORAGE RULE (08/11, X0eRF/X0eS lesson): the local assets-storage tip can carry storage commits of rejected jobs (A20G, X0eR, X0eRF). If the diff changes ASSETS_SHA, run git -C ${HPW.HPW_REPO} log --oneline <noibo pin>..<new pin>; if it lists commits of OTHER jobs, do not reject for that alone — rebuild as a small fix: P=<noibo pin>; N=<new pin>; paths = files changed by this job's own commits in P..N; with a temporary GIT_INDEX_FILE: git read-tree $P, for each path git update-index --add --cacheinfo 100644,$(git rev-parse $N:<path>),<path> (git update-index --remove for deleted ones), T=$(git write-tree), C=$(git commit-tree $T -p $P -m "asset(${A.tag}): … dựng lại trên ghim noibo"); git branch -f storage/${A.tag} $C (never move assets-storage, never push); repin ASSETS_SHA to $C on rev/${A.tag}; node tools/check_assets.mjs must pass; then continue with C.
C) otherwise: FIRST, WITHOUT the lock: fix every small (S) finding on a new branch rev/${A.tag} cut from ${A.branch} (commit in repo style, Vietnamese, ending "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"), merge the current noibo INTO rev/${A.tag} and re-run affected tests there (no-network container for box code). LOCK ONLY FOR THE MERGE (09/11: ~8 reviews queued an hour behind one lock holder): then take the merge lock (mkdir ${HPW.HPW_WORK}/phaseD/noibo.lockdir succeeds only if free; write "${A.tag} <pid> <HH:MM>" into noibo.lockdir/owner; retry every 30 s up to 90 min; hold it at most 15 min; remove it at the end even on failure); if noibo moved since your test run and the merge conflicts, release the lock, redo the noibo→rev merge + tests, retry; in ${HPW.HPW_WORK}/phaseD/noibo run git merge --no-ff rev/${A.tag} (or the branch) -m "merge(${A.tag}): <title> into noibo"; resolve conflicts keeping both sides (js/mapdata.js only via its generator); under the lock run only a quick smoke (node --check on changed .js/.mjs; "timeout 600" test_select of the merge) — the full job tests already ran on rev/${A.tag} before the lock; append "NOIBO_MERGED ${A.tag} <short sha> <HH:MM>" to ${HPW.HPW_WORK}/phaseD/final_gate.log; remove disposable worktrees.
Always append one line per decision to the table in ${HPW.HPW_WORK}/phaseD/jobs/QUYET_DINH_DEM.md (time | decision | reason, Vietnamese).
FINAL MESSAGE (Vietnamese, ≤250 words): decision A/B/C; what the job fixed in plain words; each finding and what happened; merge sha or fix job name; how it looks/behaves now.`;

// ---------- chạy ----------
const lenses = arg('only') ? [arg('only')] : ['function', ...(A.visual ? ['art'] : [])];
log({ start: A.tag, lenses, spentBefore: +spent().toFixed(2) });
const revs = await Promise.all(lenses.map(async (l) => {
  let r = await runAgentAuto(`review:${l}`, lensPrompt(l));
  let j = lastJson(r.text);
  if (!j) { const r2 = await runAgentAuto(`review:${l}:json`, `${lensPrompt(l)}\n\nYour review notes so far:\n${r.text.slice(0, 20000)}\n\nDo not use tools again. Output ONLY the final JSON object.`, 2); j = lastJson(r2.text); r.cost += r2.cost; }
  return { lens: l, ...(j || { verdict: 'reject', findings: [{ title: 'review output unparseable', severity: 'high', size: 'S', scenario: r.text.slice(0, 500), fix: 'rerun' }], acceptance: '', checked: '' }), cost: r.cost, advisor: r.advisor };
}));
const findings = revs.flatMap((r) => (r.findings || []).map((f) => ({ ...f, lens: r.lens })));
const verdicts = revs.map((r) => `${r.lens}:${r.verdict}`);
let apply = null;
if (!flag('no-apply')) apply = await runAgentAuto('apply', applyPrompt(verdicts, findings, revs.map((r) => r.acceptance || '').join('\n---\n')));
const total = revs.reduce((s, r) => s + r.cost, 0) + (apply?.cost || 0);
const out = { tag: A.tag, verdicts, findings: findings.map((f) => `${f.severity}/${f.size} [${f.lens}] ${f.title}`), apply: apply?.text || null, cost: +total.toFixed(2), advisor_calls: revs.reduce((s, r) => s + (r.advisor || 0), 0) + (apply?.advisor || 0), log: LOG };
fs.writeFileSync(`${RUNS}/${stamp}-${A.tag}.result.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
