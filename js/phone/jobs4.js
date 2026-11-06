import { getV2Enabled } from '../v2/registry.js';
import { createJobs4Client, createSoloTransport, createHttpTransport } from '../jobs4/index.js';
import { boardModel, renderBoard } from '../jobs4/board.js';
import { hudModel, renderHud } from '../jobs4/hud.js';
import { freezeData } from '../shared/v2/econ.js';

export const TEXT = freezeData({title: {vi: 'Việc làm', en: 'Jobs'}, refresh: {vi: 'Tải lại', en: 'Refresh'},
  unavailable: {vi: 'Việc làm chưa mở trong phiên này.', en: 'Jobs are not available in this session.'},
  failed: {vi: 'Chưa hoàn tất. Bạn thử lại nhé.', en: 'Not completed. Please retry.'},
  finish: {vi: 'Hoàn thành ca', en: 'Finish shift'},
  pending: {vi: 'Đang chờ các vai còn lại.', en: 'Waiting for the other roles.'},
  create: {vi: 'Tạo ca nhóm', en: 'Create group shift'}, join: {vi: 'Vào ca nhóm', en: 'Join group shift'},
  start: {vi: 'Bắt đầu nhóm', en: 'Start group'}, leave: {vi: 'Rời nhóm', en: 'Leave group'},
  groupId: {vi: 'Mã ca nhóm', en: 'Group shift ID'}, role: {vi: 'Vai', en: 'Role'},
  earned: {vi: 'Thu nhập hôm nay / mốc giảm tiền', en: 'Today’s earnings / soft cap'},
});
const node = (root, tag, text) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; root.append(e); return e; };

export async function mount(host, ctx = {}, params = {}) {
  const game = ctx.game ?? ctx;
  if (!(game.v2?.getV2Enabled?.() ?? getV2Enabled())) return () => {};
  const lang = ctx.lang === 'en' ? 'en' : 'vi'; let alive = true, runner = null, timer = null, sequence = 0, snapshot;
  const next = () => sequence++ & 65535;
  const root = node(host, 'section'); root.className = 'v2-jobs4';
  node(root, 'h2', TEXT.title[lang]); const status = node(root, 'p'); status.setAttribute('role', 'status');
  if (!document.querySelector('link[data-jobs4-css]')) { const css = node(document.head, 'link'); css.rel = 'stylesheet'; css.href = new URL('../../css/v2/jobs4.css', import.meta.url).href; css.dataset.jobs4Css = ''; }
  const dispose = () => { alive = false; if (timer !== null) clearInterval(timer); runner?.dispose(); root.remove(); };
  const dependencies = params.client ?? game.jobs4;
  let transport = params.transport ?? dependencies?.transport;
  if (!transport && ctx.solo) {
    const adapter = game.v2?.solo?.('jobs4') ?? params.solo;
    if (adapter) transport = createSoloTransport(adapter, params.soloOptions);
  }
  if (!transport && params.authHeaders && params.baseUrl) transport = createHttpTransport(params);
  const tables = params.tables ?? dependencies?.tables, plugins = params.plugins ?? dependencies?.plugins ?? [];
  if (!transport || !tables) { status.textContent = TEXT.unavailable[lang]; return dispose; }
  const board = node(root, 'div'), hud = node(root, 'div'), minigame = node(root, 'div');
  let activeOffer;
  const client = createJobs4Client({tables, plugins, transport, clock: {nowMs: () => performance.now()}, onResult: result => {
    if (!alive) return;
    status.textContent = result.pending ? TEXT.pending[lang] : result.finished ? `${result.money} đ · ${result.jobXp} XP` : TEXT.failed[lang];
    if (result.finished && timer !== null) { clearInterval(timer); timer = null; }
  }});
  const button = (label, run) => { const b = node(root, 'button', label); b.type = 'button'; b.onclick = async () => {
    if (b.disabled) return; b.disabled = true;
    try { await run(); } catch { if (alive) status.textContent = TEXT.failed[lang]; } finally { if (alive) b.disabled = false; }
  }; return b; };
  async function refresh() {
    const response = await transport.offers(); if (!alive) return; snapshot = response;
    status.textContent = `${TEXT.earned[lang]}: ${response.earnedToday ?? 0} / ${response.dailyCap ?? 0} đ`;
    renderBoard(board, boardModel(response.jobs, response.ranks), {lang, onAccept: async taskId => {
      try {
        if (runner && !runner.snapshot().result) return;
        activeOffer = response.jobs.find(o => o.taskId === taskId); runner?.dispose(); runner = client.runner(activeOffer.jobId);
        await runner.start(activeOffer, {root: minigame, ctx, reqId: next()}); if (!alive) { runner.dispose(); return; }
        const draw = () => renderHud(hud, hudModel({...activeOffer, acceptedAt: runner.snapshot().startedAt}, performance.now()), lang);
        draw(); timer = setInterval(draw, 1000);
      } catch { runner?.dispose(); runner = null; if (alive) status.textContent = TEXT.failed[lang]; }
    }});
  }
  button(TEXT.refresh[lang], refresh); button(TEXT.finish[lang], () => runner?.finish(next()));
  if (!ctx.solo && transport.group) {
    const job = node(root, 'select'); job.setAttribute('aria-label', TEXT.title[lang]);
    for (const row of tables.jobs.rows) { const option = node(job, 'option', row.name[lang]); option.value = row.id; }
    const role = node(root, 'select'); role.setAttribute('aria-label', TEXT.role[lang]);
    const updateRoles = () => { role.replaceChildren(); for (const id of client.host.plugin(job.value)?.roles ?? []) { const option = node(role, 'option', id); option.value = id; } }; job.onchange = updateRoles; updateRoles();
    const label = node(root, 'label', TEXT.groupId[lang]), groupId = node(label, 'input'); groupId.type = 'text';
    button(TEXT.create[lang], async () => { const result = await transport.group.create({jobId: job.value, role: role.value, reqId: next()}); if (alive) groupId.value = result.groupId; });
    button(TEXT.join[lang], () => transport.group.join({groupId: groupId.value, role: role.value, reqId: next()}));
    button(TEXT.start[lang], async () => { await transport.group.start({groupId: groupId.value, reqId: next()}); await refresh(); });
    button(TEXT.leave[lang], () => transport.group.leave({groupId: groupId.value, reqId: next()}));
  }
  try { await refresh(); } catch { if (alive) status.textContent = TEXT.failed[lang]; }
  return dispose;
}
