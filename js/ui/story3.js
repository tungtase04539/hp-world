import {storyStrings as talentStoryStrings} from '../../content/talent/story/strings.js';
import { cdeImage } from './cde_art.js';
import { createStoryPresence, storyBranches, storyBranchOption, storyTargets, storyPlayable } from '../shared/story3.js';
import { questNpcPublicPoints } from '../quest_mapbridge.js';
import { eligible } from '../shared/quest3.js';
import { icon } from './port-kit.js';
import { calendarEligible, hasStoryDeskNotes } from '../shared/content4.js';
import { saveTimeMode } from '../game_time.js';

// Loaded from the quest menu, outside the introduction's initial payload.
export function createStoryUI({ ctx, host, solo, qnet, catalog, progress, receive, refresh, lang }) {
  const localStaging = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && new URLSearchParams(location.search).get('quest3Staging') === '1';
  const online = !!qnet, now = Date.now;
  const jumpToHour = hour => {
    saveTimeMode('fast');
    ctx.weather?.releaseSoloClock();
    ctx.dayNight.t = hour / 24;
    render();
  };
  const landmarks = Object.fromEntries(ctx.signs.map(s => [s.lm.id, { ...s.lm, reachable: true }]));
  const npcs = ctx.quest3Content.npcs.npcs;
  const npcPoints = questNpcPublicPoints(npcs, landmarks);
  const point = target => target?.npcId ? npcPoints[target.npcId] : landmarks[target?.landmarkId];
  const presence = createStoryPresence({ resolveTarget: point, now });
  const shell = document.createElement('section'); shell.id = 'story3-panel'; shell.hidden = true;
  shell.className = 'pc-kit pc-panel pc-glass story3-panel'; shell.setAttribute('aria-label', 'Story conversation');
  Object.assign(shell.style, { position: 'fixed', top: 'auto', left: 'auto', right: 'max(12px, env(safe-area-inset-right))', bottom: 'max(76px, calc(env(safe-area-inset-bottom) + 12px))', width: 'min(420px, calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 24px))', maxHeight: 'min(65dvh, calc(100dvh - 96px - env(safe-area-inset-top) - env(safe-area-inset-bottom)))', overflowY: 'auto', display: 'block', zIndex: '28', pointerEvents: 'auto' });
  host.appendChild(shell);
  // Layout remains local; colors, type, spacing and controls belong to the kit.
  Object.assign(shell.style, { padding: 'var(--pc-space-4)', background: 'var(--pc-color-panel)', color: 'var(--pc-color-cream)', borderRadius: 'var(--pc-radius-medium)' });
  let selectedId = null, busy = false, message = '', targetText, openingControl, gates = [], currentTarget, sampleTargets = [];
  const text = value => typeof value === 'string' ? value : value?.[lang()] ?? value?.vi ?? '';
  const tr = (vi, en) => lang() === 'en' ? en : vi;
  const targetLabel = target => text(target?.npcId ? npcs.find(n => n.id === target.npcId)?.name : landmarks[target?.landmarkId]?.name);
  const direction = target => {
    const angle = Math.atan2(target.x - ctx.pState.pos.x, ctx.pState.pos.z - target.z);
    const index = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
    return (lang() === 'en' ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] : ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'])[index];
  };
  const rows = () => {
    const visible = catalog().filter(q => storyPlayable(q) && ['main','side','daily','weekly','season','achievement','collection'].includes(q.kind) && calendarEligible(q.calendar, now()) && (q.status === 'live' || !online && localStaging && q.status === 'reviewed')).map(q => q.status === 'reviewed' ? { ...q, status: 'live' } : q);
    if (!online && localStaging) for (const p of progress().filter(p => p.status === 'active')) {
      const pinned = p.choices?.definition;
      if (storyPlayable(pinned) && !visible.some(q => q.id === pinned.id)) visible.push(pinned);
    }
    return visible;
  };
  const states = () => progress().filter(p => {
    const mode = p.choices?.definition?.repeat?.mode;
    const d = new Date(now() + 7 * 3600000);
    if (p.status === 'active' || p.status === 'done') return true;
    if (mode === 'daily') return p.cycle === d.toISOString().slice(0,10);
    if (mode === 'weekly') { d.setUTCDate(d.getUTCDate() - (d.getUTCDay()+6)%7); return p.cycle === `week:${d.toISOString().slice(0,10)}`; }
    return true;
  });
  const done = () => states().filter(p => ['done', 'claimed'].includes(p.status)).map(p => p.questId);
  const npcOpen = id => {
    const npc = npcs.find(n => n.id === id), h = ctx.dayNight.hours;
    return !!npc && (npc.hourRanges ?? [npc.hours]).some(([a, b]) => a < b ? h >= a && h < b : h >= a || h < b);
  };
  function append(tag, value) { const e = document.createElement(tag); e.textContent = value; shell.appendChild(e); return e; }
  function button(label, run, action, optionId) {
    const b = append('button', label); b.type = 'button'; b.className = 'pc-btn'; b.style.margin = 'var(--pc-space-1)';
    b.prepend(icon(action === 'claim' ? 'gift' : action ? 'quest' : 'close'));
    if (action) b.dataset.storyAction = action;
    if (optionId) b.dataset.optionId = optionId;
    b.onclick = e => { e.stopPropagation(); run(); }; return b;
  }
  function gated(label, kind, q, target, optionId) {
    const b = button(label, () => act(kind, q, optionId), kind, optionId);
    gates.push({ b, target, schedule: ['start', 'talk', 'choice'].includes(kind) }); return b;
  }
  async function act(kind, q, optionId) {
    if (busy) return; busy = true; message = ''; tick();
    try {
      if (online) {
        const result = await qnet.intent({ kind, targetId: q.id, ...(optionId ? { optionId } : {}) });
        if (!result?.ok) throw new Error(result?.error?.code ?? 'location_or_dwell');
        const content = await qnet.catalog();
        receive({ ...result.data, ...(content?.ok ? { catalog: content.data.quests } : {}) });
      } else {
        await solo.enableQuests();
        const context = { gameHour: Math.floor(ctx.dayNight.hours), position: ctx.pState.pos, presence, resolveTarget: point, npcOpen, dialogues: ctx.quest3Content.dialogues?.dialogues ?? [] };
        const p = states().find(p => p.questId === q.id && p.status === 'active');
        const target = kind === 'start' ? q.giver : q.steps.find(s => s.id === p?.stepId)?.target;
        if (kind === 'start' && (!presence.verify(ctx.pState.pos, target) || target?.npcId && !npcOpen(target.npcId) && !hasStoryDeskNotes(q))) throw new Error('npc_closed_or_distance');
        const result = kind === 'start' ? solo.startQuest(q, context) : kind === 'claim' ? solo.claimQuest(q) : solo.performStory(q, { kind, optionId }, context);
        if (!result.ok) throw new Error(result.reason);
      }
      refresh();
    } catch (error) {
      const reasons = {
        not_carried: ['Bạn chưa giữ vật cần giao.', 'You are not carrying the required item.'],
        wait_until_hour: ['Chưa đến giờ hẹn. Bạn có thể chờ hoặc dùng lựa chọn đổi giờ nếu có.', 'It is not time yet. Wait, or use the time option if one is available.'],
        npc_closed: ['Bàn tin đang nghỉ. Hãy xem giờ gặp ở trên.', 'The desk is closed. Check its opening hours above.'],
        quota: ['Chưa lưu được tiến độ. Hãy tải bản lưu trước khi rời game.', 'Progress could not be saved. Download a backup before leaving.'],
      };
      message = reasons[error.message] ? tr(...reasons[error.message]) : tr('Chưa thực hiện được. Đứng đúng điểm, chờ 1 giây và kiểm tra giờ mở cửa.', 'Action unavailable. Reach the point, stay for one second and check opening hours.');
      console.warn('[story3]', error);
    } finally { busy = false; render(); }
  }
  function render() {
    if (shell.hidden) return;
    shell.replaceChildren();
    gates = []; currentTarget = null; openingControl = null; targetText = null;
    button(tr('Đóng', 'Close'), () => { shell.hidden = true; presence.reset(); refresh(); });
    shell.setAttribute('aria-label', tr('Hội thoại truyện', 'Story conversation'));
    append('h2', tr('Chuyện và việc trong phố', 'City stories and errands'));
    const quests = rows(), ps = states();
    sampleTargets = storyTargets([...quests, ...ps.filter(p => p.status === 'active').map(p => p.choices?.definition)]);
    const available = quests.filter(q => ps.some(p => p.questId === q.id) || eligible(q, { age: 18, doneQuests: done() }, { gameHour: Math.floor(ctx.dayNight.hours), utcMs: now() }));
    const active = ps.find(p => p.status === 'active' && quests.some(q => q.id === p.questId));
    if (!selectedId || !available.some(q => q.id === selectedId)) selectedId = active?.questId ?? available.find(q => !done().includes(q.id))?.id ?? available[0]?.id;
    if (!available.length) {
      const completed = ps.some(p => p.status === 'claimed' && p.choices?.definition?.kind === 'main');
      append('p', completed ? tr('Bạn đã hoàn thành các cảnh hiện có. Cảm ơn bạn đã cùng giữ những câu chuyện của phố!', 'You have completed the available scenes. Thank you for keeping the city’s stories alive!') : tr('Truyện đang chờ duyệt. Bạn có thể tiếp tục khám phá thành phố.', 'The story is awaiting review. You can keep exploring the city.'));
      return;
    }
    const select = document.createElement('select'); select.dataset.storySelect = 'quest'; select.setAttribute('aria-label', tr('Chọn cảnh', 'Select scene'));
    select.className = 'pc-input';
    Object.assign(select.style, { minHeight: '48px', width: '100%', maxWidth: '100%', font: 'inherit', color: 'inherit', background: 'var(--pc-color-deep)' });
    for (const q of available) { const o = document.createElement('option'); o.value = q.id; const order = /^story\.(\d+)\.(\d+)$/.exec(q.id); o.textContent = (order ? `${tr('Chương', 'Chapter')} ${order[1]} · ${tr('Cảnh', 'Scene')} ${order[2]} — ` : '') + text(q.title); select.appendChild(o); }
    select.value = selectedId; select.onchange = () => { selectedId = select.value; message = ''; render(); }; shell.appendChild(select);
    const current = quests.find(q => q.id === selectedId), p = ps.find(p => p.questId === selectedId);
    const q = p?.choices?.definition ?? current;
    shell.dataset.deskFallback = String(hasStoryDeskNotes(q));
    if (q.kind === 'season') {
      const count = states().filter(p => /^season\.autumn\./.test(p.questId) && ['done','claimed'].includes(p.status)).length;
      const art = document.createElement('img'); art.src = 'assets/uikit/art/achievement-64.webp'; art.alt = ''; art.width = art.height = 64; shell.append(art);
      append('p', tr('Cửa sổ mùa thu · 25/10–07/11 · ', 'Autumn windows · Oct 25–Nov 7 · ') + `${count}/6`);
      const meter = document.createElement('progress'); meter.className = 'pc-progress'; meter.max = 6; meter.value = count; meter.setAttribute('aria-label',tr('Tiến độ sự kiện','Event progress')); shell.append(meter);
      append('p', tr('Mốc 1: viền lá · 3: khung cửa sổ · 6: danh hiệu Người giữ đèn. Dùng trong chế độ chụp ảnh.', 'Milestone 1: leaf border · 3: window frame · 6: Lamp keeper title. Use them in photography.'));
    }
    shell.dataset.questId = q.id; shell.dataset.stepId = p?.stepId ?? ''; shell.dataset.status = p?.status ?? 'available'; shell.dataset.nodeId = '';
    append('h3', text(q.title)); append('p', text(q.summary));
    if (p?.status === 'done' || p?.status === 'claimed') {
      append('p', tr('Cảnh đã hoàn thành.', 'Scene complete.'));
      if (p.status === 'done') button(tr('Nhận thưởng', 'Claim reward'), () => act('claim', q), 'claim');
      for(const overlay of ctx.quest3Content.talentStoryOverlay?.overlays||[]){
        if(overlay.questId===q.id&&overlay.afterStepId==='closing'){
          const entry=talentStoryStrings[overlay.textKey];if(entry)append('p',text(entry));
        }
      }
      const next = available.find(x => !done().includes(x.id));
      if (next) button(tr('Cảnh tiếp theo', 'Next scene'), () => { selectedId = next.id; render(); }, 'next');
      return;
    }
    const step = q.steps.find(s => s.id === p?.stepId);
    const dialogue = p?.choices?.dialogue;
    currentTarget = !p ? q.giver : dialogue?.stepId === step?.id && dialogue.nodeId ? dialogue.target : step?.target ?? q.giver;
    const portrait = cdeImage('portrait', currentTarget?.npcId); if (portrait) shell.appendChild(portrait);
    append('p', step ? text(step.text) : text(q.steps[0]?.text));
    targetText = append('p', ''); targetText.dataset.storyTarget = 'position';
    if (currentTarget?.npcId) {
      const npc = npcs.find(n => n.id === currentTarget.npcId);
      append('h4', text(npc?.name)); append('p', text(npc?.bio));
      const hours = (npc?.hourRanges ?? [npc?.hours]).filter(Boolean);
      append('p', tr('Giờ gặp: ', 'Opening hours: ') + hours.map(r => r.join('–')).join(', '));
      if (hasStoryDeskNotes(q)) append('p', tr('Ngoài ca: đọc lời nhắn để sẵn tại bàn tin, tiếp tục được ngay.', 'Outside the shift: read the written note at the desk and continue.'));
      else if (!online) openingControl = button(tr('Chuyển sang giờ game tăng tốc tới lúc mở cửa', 'Use accelerated game time at opening'), () => jumpToHour(hours[0][0]), 'set_time');
    }
    if (!p) gated(tr('Nhận nhiệm vụ tại bàn tin', 'Accept quest at the desk'), 'start', q, q.giver);
    else if (dialogue?.stepId === step?.id && dialogue.nodeId) {
      const node = p.choices.dialogueDefinition.nodes.find(n => n.id === dialogue.nodeId);
      shell.dataset.nodeId = node.id;
      if (hasStoryDeskNotes(q) && !npcOpen(dialogue.target?.npcId)) append('p',tr('Lời ghi sẵn ở bàn tin:', 'Written note at the desk:'));
      if (node.narration) append('p',tr('Trong cuốn sổ:', 'In the notebook:'));
      const line = append('p', text(node.text)); line.dataset.storyDialogue = 'line';
      for (const option of node.options ?? []) gated(text(option.text), 'choice', q, dialogue.target, option.id);
    } else if (step) {
      for (const branch of storyBranches(step)) {
        const optionFor = suffix => branch === step ? suffix : storyBranchOption(branch, suffix);
        if (branch !== step) {
          append('p', text(branch.text));
          const alternativePoint = point(branch.target ?? q.giver);
          if (alternativePoint) append('p', `${targetLabel(branch.target ?? q.giver)} · ${direction(alternativePoint)}`);
        }
      if (branch.kind === 'photo') {
        append('p', tr('Đọc bảng địa danh để hoàn thành bước quan sát thay cho ảnh.', 'Read the landmark board to complete the observation instead of taking a photo.'));
        const board = landmarks[branch.target?.landmarkId];
        append('h4', text(board?.name));
        append('p', text(board?.text)); append('p', text(board?.fact));
        gated(tr('Đọc bảng địa danh (dự phòng ảnh)', 'Read landmark board (photo fallback)'), 'photo', q, branch.target, optionFor('read_board'));
      } else if (branch.kind === 'wait') {
        append('p', tr('Giờ game cần chờ: ', 'Required game hours: ') + (branch.when?.hourRange ?? []).join('–'));
        gated(tr('Kiểm tra giờ game và tiếp tục', 'Check game time and continue'), 'wait', q, branch.target ?? q.giver, optionFor());
        if (!online && branch.when?.hourRange) button(tr('Chuyển sang giờ game tăng tốc tới giờ hẹn', 'Use accelerated game time at meeting'), () => jumpToHour(branch.when.hourRange[0]), 'set_time');
        const cap = branch.maxWaitS ?? (hasStoryDeskNotes(q) ? 180 : null);
        if (cap && branch.when?.hourRange) append('p', tr('Thời gian chờ tối đa: ', 'Maximum wait: ') + Math.ceil(cap / 60) + tr(' phút thật. Có thể quay lại xem đèn lúc khác.', ' real minutes. Come back to see the lamps another time.'));
        if (branch.skippable) gated(tr('Đọc lời nhắn, hẹn xem đèn lúc khác', 'Read the note; see the lamps another time'), 'wait', q, branch.target ?? q.giver, optionFor('skip_wait'));
      } else {
        const labels = { talk: ['Trò chuyện', 'Talk'], collect: ['Nhặt vật và đọc', 'Collect and read'], deliver: ['Giao vật đang mang', 'Deliver carried item'], goto: ['Xem địa điểm', 'Visit point'], choice: ['Mở lựa chọn hội thoại', 'Open dialogue choices'] };
        const label = branch.kind === 'talk' && hasStoryDeskNotes(q) && !npcOpen(branch.target?.npcId) ? ['Đọc lời nhắn ở bàn tin','Read the desk note'] : labels[branch.kind];
        if (label) gated(tr(...label), branch.kind, q, branch.target ?? q.giver, optionFor());
      }
      }
    }
    if (p?.choices?.carried) append('p', tr('Bạn đang giữ kỷ vật của cảnh này.', 'You are carrying this scene’s keepsake.'));
    if (message) append('p', message).setAttribute('role', 'status');
    tick();
  }
  function tick() {
    if (shell.hidden) return;
    if (openingControl) openingControl.hidden = npcOpen(currentTarget?.npcId);
    presence.sample(ctx.pState.pos, sampleTargets);
    const pos = ctx.pState.pos, target = point(currentTarget);
    if (targetText && target) targetText.textContent = `${tr('Điểm hẹn', 'Meeting point')}: ${targetLabel(currentTarget)} · ${direction(target)} · ${Math.hypot(pos.x - target.x, pos.z - target.z).toFixed(1)} m · ${tr('giờ game', 'game hour')} ${ctx.dayNight.clockString}${currentTarget?.npcId && !npcOpen(currentTarget.npcId) ? shell.dataset.deskFallback === 'true' ? tr(' · Có lời nhắn ngoài ca.', ' · Written note available.') : tr(' · Đang đóng cửa; chờ giờ mở.', ' · Closed; wait until opening.') : ''}`;
    for (const { b, target: t, schedule } of gates) b.disabled = busy || !presence.verify(pos, t) || schedule && !!t?.npcId && !npcOpen(t.npcId) && shell.dataset.deskFallback !== 'true';
  }
  return { show(id) { if (id) selectedId = id; presence.reset(); shell.hidden = false; render(); }, render, tick, hide() { shell.hidden = true; presence.reset(); }, destroy() { shell.remove(); presence.reset(); }, get element() { return shell; } };
}
