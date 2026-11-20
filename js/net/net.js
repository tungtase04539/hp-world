import { queueView } from '../ui3/queue.js';
import { markBootNavigation } from '../boot_session.js';
import { lang } from '../i18n.js';
import { createQuestIntentQueue } from './quest_intents.js';
import { genderOf, validGender } from '../shared/n1.js';
import { publicRegistration } from './registration.js';
import { saveCharacter, economicMilestone } from '../ui/save-character.js';
import { requestDemoConsent } from '../demo.js';
import { createVoice } from '../voice/client.js';
import { createVoiceUI } from '../ui/voice.js';
// js/net/net.js — điều phối multiplayer phía game (MP-2 C1): màn tiêu đề online, phiên, worker mạng, STATE, CORRECT,
// người chơi khác (js/net/remote_avatars*.js của C2), chat, ngày/đêm chung, trạng thái kết nối trên HUD.
//
// main.js CHỈ nạp file này (dynamic import) khi có cấu hình máy chủ — không có thì 0 request mới (SPEC §1.3).
// Mọi hàm công khai KHÔNG BAO GIỜ ném lỗi (bọc try/catch): lỗi mạng không được làm hỏng vòng frame.
//
// Vòng đời: createNet() (trước khi dựng thế giới) → dựng panel tiêu đề + làm mới token sớm → người chơi bấm "Vào thành
// phố" (tạo tài khoản nếu cần: biệt danh + mã mời → mã khôi phục hiện 1 lần) → /v1/join → worker mở WS, HELLO{vé} →
// WELCOME (đặt người chơi ở điểm máy chủ trả) → attach() khi thế giới xong → onStart() gửi READY → mỗi khung
// preFrame() (CORRECT + STATE 15 Hz đi / 2 Hz đứng) và frame() (người khác + ngày/đêm + HUD).
// Rớt mạng: worker RESUME trong 60 s (backoff 1-2-4-8 s); quá hạn/máy chủ khởi động lại → vé mới. Trong lúc mất máy
// chủ: chế độ "Khám phá" (game chạy như chơi một mình) + biểu tượng trạng thái, tự nối lại.
import { createSession, deletionErrorKey, formatRequestedAt, deletionGone, readDeletionMarker, clearDeletionMarker } from './session.js';
import { trustServer, forgetServer } from './config.js';
import { createCorrector } from './correct.js';
import { createTelemetry } from './telemetry.js';
import { createRemoteAvatars } from './remote_avatars.js';   // C2: người chơi khác instanced (≤ 5 draw call, bảng tên, vòng sáng)
import { createChat, lowerAgeBands } from '../ui/chat.js';
import { CHAT_MAX, clampBytes } from '../ui/ime.js';
import { focusText } from '../ui/soft_focus.js';
import { createSocial, parseInvite } from './social.js';
import { PHRASE_EMOTE } from '../shared/emotes.js';
import { presetId } from '../shared/quickchat.js';
import { emit as hookEmit } from '../gamehooks.js';
import { PROTO_VERSION, SYS, EVENT, CHANNEL, ACTION, ACTION_RESULT, SANCTION_KIND, CLOSE, SNAP_FLAG, PLAYTIME_KIND, CHAT_MODE, CHAT_CODE, KICK_REASON, CAPS, TRUST_CAP_BIT, WEATHER, FRIEND_KIND } from '../shared/protocol.js';
import { AGE_BANDS } from '../shared/safety.js';
import { MODE, SFLAG, STATE_HZ_MOVING, STATE_HZ_IDLE, REJOIN_SNAP_M, REJOIN_KEEP_M, wireKindOf } from '../shared/constants.js';
import { attentionFlag } from '../shared/nq_attention.js';
import { qaAllowed } from '../qagate.js';
import { packState } from '../shared/quant.js';
import { dayTAt } from '../shared/clock.js';
import { vnDayT } from '../game_time.js';

// bố cục gói SNAPSHOT từ worker (js/net/net_worker.js — sửa cả hai)
const SNAP_HDR = 11, ENTER_F = 9, UPD_F = 7;
// REJOIN_SNAP_M (constants.js, 12 m): vào lại sau khi mất máy chủ, lệch quá mức này → về vị trí máy chủ + báo
// "máy chủ đưa bạn về". Từ NET-REJOIN-TAKEOVER-NO-FIRST-SAMPLE: phiên mới (không resume) LUÔN snap khi lệch
// > REJOIN_KEEP_M, vì WELCOME không cho biết đó là spawn mới (bonus 15 m) hay takeover (không bonus).
const RECON_MS = 2000;         // keyframe: chậm nhất sau chừng này mọi người còn thấy đã được ENTER lại (rải 24/snapshot)
// Khách trên GitHub Pages nhận bản mới NGAY, còn máy chủ Docker chỉ đổi khi chủ máy chủ khởi động lại. Khi máy chủ CŨ hơn
// trang đang chạy, tải lại trang không thể giúp gì → chơi Khám phá và thử lại thưa (§dưới: showServerOld).
const SERVER_OLD_RETRY_MS = 60000;
// D0-8 — nhớ trên MÁY NÀY (localStorage): hộp khai tuổi đã báo "dưới 12" thì 24 giờ không hỏi lại; giờ chơi hết thì
// khoá nút "Chơi một mình" tới mốc máy chủ cho. Cả hai chỉ là thiện chí phía client — máy chủ vẫn là nơi chặn thật.
const AGE_GATE_KEY = 'hp3d.ageGate';
const AGE_GATE_MS = 24 * 3600 * 1000;
const PLAYTIME_OVER_KEY = 'hp3d.playtimeOver';
// 5 nút, nhỏ → lớn (đúng thứ tự AGE_BANDS); nhãn trung tính, không gợi ý chọn nhóm lớn hơn.
const AGE_OPT_KEY = Object.freeze({ 'u12': 'ageOpt_u12', '12-13': 'ageOpt_12_13', '14-15': 'ageOpt_14_15', '16-17': 'ageOpt_16_17', '18+': 'ageOpt_18' });
// NET-NEVER-LIVE-STUCK: đã có vé nhưng WELCOME không bao giờ tới (worker 404 / script lỗi, /play bị chặn, sai URL ws,
// vòng AUTH: vé bị từ chối liên tiếp) → trước đây conn kẹt 'connecting'/'joining' mãi, HUD "Đang kết nối…", người chơi
// thực ra đang ở một mình. Đồng hồ tính từ lần ĐẦU vào chuỗi chưa-live và KHÔNG reset theo từng lần thử (vòng auth nhanh
// sẽ đẩy hạn ra mãi); hết hạn → Khám phá + báo MỘT lần + tiếp tục thử lại theo joinBackoff. Worker không tự làm được
// việc này: NET-NO-PONG-WATCHDOG chỉ chạy khi phase 'live' (chưa WELCOME thì chưa có vòng PING).
const CONNECT_TIMEOUT_MS = 15000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Thời hạn trong gói: EVENT SANCTION args là i32 (shared/protocol.js:81,94), nên sentinel "vĩnh viễn" 0xFFFFFFFF bị máy
// chủ kẹp còn 0x7FFFFFFF khi gửi (server/src/game/gateway.js:509). Vì vậy CẢ 0x7FFFFFFF lẫn 0xFFFFFFFF đều là vĩnh viễn;
// SYS.BANNED/MUTED đi qua u32 nên có thể tới nguyên 0xFFFFFFFF, còn nếu đọc i32 thì thành -1 — nhánh sec < 0 bắt trường hợp đó.
const FOREVER_SEC = 0x7fffffff;
export function durText(sec, t, tf) {   // t/tf: i18n (deps.i18n trong build; test truyền thẳng)
  if (sec >= FOREVER_SEC || sec < 0) return t('mpForever');
  if (sec < 90) return tf('mpSec', { N: Math.max(1, Math.round(sec)) });
  if (sec < 5400) return tf('mpMin', { N: Math.round(sec / 60) });
  if (sec < 172800) return tf('mpHour', { N: Math.round(sec / 3600) });
  return tf('mpDay', { N: Math.round(sec / 86400) });
}

// deps: { cfg (config.parseServer), ui, i18n: {t, tf, onLangChange}, input: {input, releaseKeys, onChatKey},
//         audioGesture(), tier }
export function createNet(deps) {
  try { return build(deps); } catch (e) { console.warn('[net] tắt multiplayer:', e); return null; }
}

function build(deps) {
  const { cfg, ui, tier } = deps;
  const { t, tf, onLangChange } = deps.i18n;
  const session = createSession(cfg);
  let talentAccount=null,talentRevision=-1;
  const talentSeenEvents=new Set();
  let identityReminder = null;
  const tel = createTelemetry();
  const log = (...a) => { try { console.info('[net]', ...a); } catch (e) { } };

  let mode = 'idle';           // idle (màn tiêu đề) | online | solo
  let ageAskBusy = false, ageBoxEl = null;   // D0-8: một hộp khai tuổi tại một thời điểm, không mở chồng
  let trusted = !cfg.untrusted, declined = false, trustEl = null;   // SAFE-1 (askTrust)
  let conn = 'off';            // off | joining | queue | connecting | live | lost | closed
  let worker = null;
  // WORKER-ONERROR-DEAD-FOREVER: số lần dựng worker trong chuỗi nạp lỗi liên tiếp (về 0 khi worker gửi được tin đầu
  // tiên). Có trần để một script worker 404 không sinh Worker mới mãi mãi.
  let workerBuilds = 0;
  const WORKER_BUILD_MAX = 5;
  let started = false, attached = false;
  let G = null;                // tham chiếu game (attach)
  let ra = null, corr = null, chat = null;
  // D0-9: chế độ chat MÁY CHỦ gửi (EVENT CHAT_MODE). Mặc định PRESET tới khi nhận event — "đóng khi chưa biết".
  // Chat được tạo trong onStart (sau WELCOME), còn event có thể tới trước → nhớ lại và áp lúc makeChat().
  let chatModePending = { mode: 'preset', reason: 0, waitMin: 0 };
  let pendingGender = null, genderSending = false, nextGenderAt = 0;
  function sendGender() {
    if (!pendingGender || genderSending || conn !== 'live' || !started || performance.now() < nextGenderAt) return;
    const gender = pendingGender; genderSending = true;
    action(ACTION.APPEARANCE, 0, gender === 'female' ? 1 : 0, (code) => {
      genderSending = false; nextGenderAt = performance.now() + 2100;
      if (code === ACTION_RESULT.OK && pendingGender === gender) pendingGender = null;
      if (code === ACTION_RESULT.UNSUPPORTED || code === ACTION_RESULT.INVALID) pendingGender = null;
    });
  }
  let netId = -1, dayEpoch = NaN, dayLength = 1440, clockOff = NaN;
  let corrEpoch = 0, seq = 0;
  let pendingSpawn = null;     // {x, z, yaw, rejoin}
  let placing = false;         // máy chủ đang ĐẶT người chơi (applySpawn → G.place): chặn STATE sự kiện của lên/xuống xe
  let everLive = false, lostShown = false, joinBusy = false, joinTimer = 0, joinBackoff = 2000, noRejoin = false;
  let playtimeKicked = false;   // D0-8 fix (C-2): phiên này đã bị KICK vì hết giờ → đóng 4009 không được hiện banner chung
  // NET-NEVER-LIVE-STUCK: connectAt = mốc đầu chuỗi chưa-live (0 = không chờ); connectTimer = hạn WELCOME đang treo.
  let connectAt = 0, connectTimer = 0, connectFailShown = false;
  let serverOld = false;       // máy chủ đang chạy PROTO_VERSION cũ hơn trang này → đã báo riêng, KHÔNG nhắc tải lại
  // Đường link TẠM (*.trycloudflare.com) không bao giờ quay lại sau khi chủ máy chủ bật lại tunnel (VAN_HANH §16.5): mất
  // > 30 s thì nói thật "có thể đã đổi link" thay vì "đang nối lại…" mãi (vòng sửa 1 MP-2b). Vẫn tự thử nối lại như cũ.
  const QUICK_LINK = /\.trycloudflare\.com(:\d+)?$/i.test(String(cfg.label || ''));
  let lostSince = 0, newLinkTimer = 0, newLinkShown = false;
  const quickLinkStale = () => QUICK_LINK && everLive && lostSince > 0 && performance.now() - lostSince > 30000;
  let queueInfo = null;
  let joinEpoch = 0, joinAbort = null, admissionText = '';
  let admissionError = null;
  const L = (vi, en) => lang === 'en' ? en : vi;
  const retrySeconds = (value, fallback = 5) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback;
  // Cap only JS timer chunks, never the server's Retry-After deadline.
  const MAX_TIMER_MS = 2147483000;
  const queueMessage = (q) => {
    const retryS = retrySeconds(q.retryAfterS);
    return L('Máy chủ hết chỗ. ', 'Server full. ') + tf('mpQueue', { POS: q.position, ETA: durText(q.etaS || 30, t, tf) }) +
      L(' · ETA chỉ là ước lượng', ' · ETA is an estimate') +
      L(` · Thử lại sau ${Math.ceil(retryS)} giây. Chưa trực tuyến.`, ` · Retry in ${Math.ceil(retryS)} seconds. Not online.`) +
      (retryS >= 20 ? L(' Có thể mất vị trí chờ khi hết hạn 30 giây.', ' Your queue position may expire after 30 seconds.') : '');
  };

  const names = new Map();     // netId → tên hiển thị
  const visible = new Set();   // netId đang thấy
  // KEYFRAME (sau RESUME / phiên mới): máy chủ ENTER lại mọi người đang thấy, rải ≤ 24/snapshot. Ai đang vẽ mà KHÔNG được
  // ENTER lại khi rải xong (snapshot đầu sau keyframe có 0 ENTER, hoặc quá RECON_MS) = đã rời trong lúc mất kết nối →
  // LEAVE (fixer vòng 1 NC-2: trước đây thành bóng ma đứng im mãi). fresh = phiên MỚI (không resume): netId có thể đã
  // thuộc người khác (máy chủ khởi động lại) → ENTER lại thì dựng quỹ đạo mới (leave + enter), không trượt từ người cũ.
  let recon = null;            // {ids: Set, at, fresh}
  let freshSession = false;
  const blockedIds = new Set();// netId người chơi đã chặn trong PHIÊN này → ẩn hình (ra.hide) — SAFE-2/3
  // QA hook (__hp.net) chỉ trên máy nhà phát triển (localhost) hoặc ?qa=1 (js/qagate.js) — không lộ say/drop/rejoin cho
  // người chơi thật (trước: navigator.webdriver hoặc ?qa bất kỳ — Chrome --enable-automation là có)
  const QA_ON = qaAllowed();
  const pendingAct = new Map();// reqId → {type, target, cb}
  let reqId = 1;
  let statsWait = null;

  let voiceUI = null;
  const voice = createVoice({ tier, send: payload => { if (conn === 'live') wpost({ t: 'voice', payload }); },
    nameOf: id => names.get(id) || '#' + id, changed: snapshot => voiceUI?.update(snapshot) });
  function makeVoiceUI() { if (!voiceUI) voiceUI = createVoiceUI(voice, { friends: () => socialHttp.friends(), nameOf: id => names.get(id) || '',
    blockPeer: id => { blockedIds.add(id); if (ra) ra.hide(id, true); action(ACTION.BLOCK_PLAYER, id, 0); },
    reportPeer: id => wpost({ t: 'report', target: id, reason: 0, chatRef: 0 }) }); }

  const serverNow = () => (Number.isFinite(clockOff) ? performance.timeOrigin + performance.now() + clockOff : NaN);
  const serverDayT = () => {
    const ms = serverNow();
    if (!Number.isFinite(ms)) return null;
    if (G?.dayNight?.mode === 'vietnam') return vnDayT(ms);
    return Number.isFinite(dayEpoch) ? dayTAt(ms, dayEpoch, dayLength) : null;
  };

  // ---------------------------------------------------------------------------------------------------------------
  // D1-13 — mạng xã hội: bắt tay CAPS, phân phối EVENT 10–15 + kênh 3/4/5, API net.social (§2.10).
  // Hash mời đọc MỘT lần lúc tạo net; D1-13 KHÔNG xoá hash (D1-20 xoá sau sự kiện 'joined').
  const invite = parseInvite(typeof location !== 'undefined' ? location.hash : '');
  const socialHttp = createSocial({
    http: (path, init) => fetch(cfg.http + path, init),
    getAccess: () => session.accessToken(),
  });
  let inviteFresh = !!(invite && (invite.meet || invite.khu));   // meet/place chỉ dùng ở lần /v1/join ĐẦU
  let sEnabled = false, sTrust = null, sJoined = null;
  let connEpoch = 0, capsEpoch = -1, readySent = false;
  let wNow = null, wPlan = null;     // thời tiết hiện tại (WELCOME) + lịch (WORLD) cho wetness()
  const sSubs = new Map();

  function sOn(evt, fn) {
    if (typeof fn !== 'function') return () => { };
    const k = String(evt);
    let set = sSubs.get(k);
    if (!set) { set = new Set(); sSubs.set(k, set); }
    set.add(fn);
    let off = false;
    const un = () => { if (off) return; off = true; const s = sSubs.get(k); if (s) { s.delete(fn); if (!s.size) sSubs.delete(k); } };
    // 'joined' có thể xảy ra trước khi module UI kịp đăng ký (join bắt đầu lúc màn tiêu đề) → phát lại lần cuối.
    if (k === 'joined' && sJoined) { try { fn(sJoined); } catch (e) { } }
    return un;
  }
  function sEmit(evt, payload) {
    const set = sSubs.get(evt);
    if (!set) return;
    for (const fn of [...set]) { try { fn(payload); } catch (e) { /* listener hỏng không làm hỏng mạng */ } }
  }
  // payload 'trust' — capsBits → cờ cùng tên với trustFor(); nextLevel −1 (server) → null cho UI dễ đọc.
  function trustPayload(a) {
    const bits = a[6] >>> 0, next = a[1] | 0;
    return {
      level: a[0] | 0, nextLevel: next < 0 ? null : next,
      waitS: Math.max(0, a[2] | 0), needPlayS: Math.max(0, a[3] | 0), needAgeS: Math.max(0, a[4] | 0),
      reason: a[5] | 0,
      caps: {
        freeSay: !!(bits & TRUST_CAP_BIT.FREE_SAY), freeBench: !!(bits & TRUST_CAP_BIT.FREE_BENCH),
        readFree: !!(bits & TRUST_CAP_BIT.READ_FREE), teaInvite: !!(bits & TRUST_CAP_BIT.TEA_INVITE),
        dm: !!(bits & TRUST_CAP_BIT.DM), freeDm: !!(bits & TRUST_CAP_BIT.FREE_DM),
        exactShare: !!(bits & TRUST_CAP_BIT.EXACT_SHARE), friendCode: !!(bits & TRUST_CAP_BIT.FRIEND_CODE),
      },
    };
  }
  // Gửi CAPS sau READY và sau MỖI RESUMED. Máy chủ đặt lại caps mỗi lần gắn kết nối → hỏi lại theo connEpoch.
  // §2.2: client Đợt 2 nói đủ 3 bit (SOCIAL1|SNAP2|CHANNELS = 7); máy chủ Đợt 1 trả OK và bỏ qua bit lạ.
  // D3-10 opts the integrated UI in. Existing clients keep the exact legacy CAPS byte.
  const CAPS_ALL = CAPS.SOCIAL1 | CAPS.SNAP2 | CAPS.CHANNELS | CAPS.RIDE | CAPS.SHUTTLE2 | (deps.quest3 === true ? CAPS.QUEST3 : 0);
  let m4Requested=deps.match4v4===true,m4Supported=false,m4Seq=0;
  const m4Listeners=new Set();
  let qEnabled = false, qState = null, qRevision = -1, qRequest = 1, qSyncSeq = 0;
  async function qFetch(path, method = 'GET', body) {
    if ((!qEnabled && !['/v1/resident','/v1/resident/cohort','/v1/tour/stamps'].includes(path)) || mode !== 'online' || conn !== 'live') return { ok: false, error: 'unsupported' };
    const requestAccount=session.account?.id;
    const access = await session.ensureAccess();
    if((path.startsWith('/v1/resident')||path==='/v1/tour/stamps')&&session.account?.id!==requestAccount)return {ok:false,error:'account_changed'};
    if (!access.ok || typeof access.token !== 'string' || !access.token) return { ok: false, error: 'unauthorized' };
    try {
      const res = await fetch(cfg.http + path, { method, headers: { authorization: `Bearer ${access.token}`,
        ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), ...((path === '/v1/quest3/ride'||path==='/v1/tour/stamps') ? { signal: AbortSignal.timeout(8000) } : {}) });
      const data = res.status === 304 ? null : await res.json().catch(() => null);
      return res.ok ? { ok: true, data } : { ok: false, status: res.status, error: data?.error ?? 'service_unavailable', revision: data?.revision };
    } catch (e) { return { ok: false, error: 'service_unavailable' }; }
  }
  async function qSync() {
    const epoch = connEpoch;
    const sequence = ++qSyncSeq;
    const r = await qFetch('/v1/quest3/state');
    if (epoch === connEpoch && sequence === qSyncSeq && qEnabled && r.ok && Number.isSafeInteger(r.data?.revision) && r.data.revision >= qRevision) {
      qState = r.data; qRevision = r.data.revision; sEmit('quest3State', qState);
      if (economicMilestone(qState)) identityReminder?.milestone();
    }
    return r;
  }
  const queuedIntent=createQuestIntentQueue(async(epoch,...args)=>{
    if(epoch!==connEpoch)return {ok:false,error:'account_changed'};
    const result=await qIntentOnce(...args);
    return epoch===connEpoch?result:{ok:false,error:'account_changed'};
  });
  const qIntent=(...args)=>queuedIntent(connEpoch,...args);
  async function qIntentOnce(kind, targetId, optionId) {
    if (kind && typeof kind === 'object') ({ kind, targetId, optionId } = kind);
    if (!qEnabled || qRevision < 0) return { ok: false, error: 'unsupported' };
    const body = { reqId: (qRequest++ & 65535), kind, targetId, sessionRevision: qRevision };
    if (optionId !== undefined) body.optionId = optionId;
    const epoch = connEpoch;
    const r = await qFetch('/v1/quest3/intent', 'POST', body);
    if (epoch === connEpoch && qEnabled && r.ok && Number.isSafeInteger(r.data?.revision) && r.data.revision >= qRevision) {
      const changed = r.data.revision > qRevision;
      qState = r.data; qRevision = r.data.revision; if (changed) sEmit('quest3State', qState);
      if (economicMilestone(qState)) identityReminder?.milestone();
    }
    else if (r.status === 409) await qSync();
    return r;
  }
  function sendCaps(force) {
    if (mode !== 'online' || conn !== 'live') return;
    if (!force && (!started || !readySent)) return;
    if (capsEpoch === connEpoch) return;
    capsEpoch = connEpoch;
    const ep = connEpoch;
    const caps = CAPS_ALL | (m4Requested ? CAPS.M4 : 0);
    action(ACTION.CAPS, 0, caps, (code) => {
      if (ep !== connEpoch) return;                 // kết quả của kết nối cũ
      if (code === ACTION_RESULT.OK) {
        if (!sEnabled) { sEnabled = true; sEmit('enabled', { caps }); }
        return;
      }
      sEnabled = false;
      if (code === ACTION_RESULT.UNSUPPORTED) {
        const txt = t('socialOff');
        if (chat) chat.system(txt, 'system'); else if (ui && ui.toast) ui.toast(txt, 6000);
      }
    });
  }
  // ACTION có Promise + hạn 5 s → BUSY (máy chủ vẫn là trọng tài; hết hạn chỉ là câu trả lời của client).
  function socialAction(type, target, arg) {
    return new Promise((resolve) => {
      let done = false, timer = 0;
      const finish = (code) => { if (done) return; done = true; clearTimeout(timer); resolve(code | 0); };
      timer = setTimeout(() => finish(ACTION_RESULT.BUSY), 5000);
      action(type | 0, Number(target) | 0, Number(arg) | 0, finish);
    });
  }
  // §2.11 / D2-8: "Theo bạn" + "Về Kênh 1" trả Promise<mã ACTION_RESULT> như follow/dmOpen. Chưa live (offline/đóng)
  // thì trả mã khác OK NGAY — không bao giờ treo chờ máy chủ. Máy chủ vẫn là trọng tài cho mọi quyết định.
  function channelAction(type, target, arg) {
    if (mode !== 'online' || conn !== 'live') return Promise.resolve(ACTION_RESULT.DENIED);
    return socialAction(type, target, arg);
  }
  // NFC + cắt 140 điểm mã + 420 byte UTF-8 (cùng luật js/ui/ime.js cleanOut; đây là chốt cuối trước đường truyền
  // cho DM/ghế đá — codec Writer.str cắt im lặng ở CHAT.MAX_BYTES nên phải cắt ở đây).
  function cleanText(s) {
    let v = String(s == null ? '' : s).normalize('NFC').trim();
    const a = Array.from(v);
    if (a.length > CHAT_MAX) v = a.slice(0, CHAT_MAX).join('');
    return clampBytes(v);
  }
  function sendChannel(channel, text) {
    const v = cleanText(text);
    if (!v || mode !== 'online' || conn !== 'live') return false;
    wpost({ t: 'chat', channel, text: v });
    tel.inc('chatSent');
    return true;
  }
  // Câu soạn sẵn 39–44 = cử chỉ 1–6 trên client mới (§0.1 "Cử chỉ").
  function presetEmote(nid, text) {
    const eid = PHRASE_EMOTE[presetId(text)];
    if (!eid || nid === netId) return;
    sEmit('emote', { netId: nid, id: eid });
    callRaEmote(nid, eid);
  }
  function callRaEmote(nid, eid) {
    if (ra && typeof ra.emote === 'function') { try { ra.emote(nid, eid); } catch (e) { } }
  }
  function wetness(serverMs) {
    try {
      if (mode !== 'online') return 0;               // chơi một mình → 0
      const synced = serverNow();
      const ms = Number.isFinite(serverMs) ? Number(serverMs)
        : Number.isFinite(synced) ? synced : (wPlan ? Date.now() : NaN);
      let kind = null;
      if (wPlan && Number.isFinite(ms)) {
        for (const w of wPlan) if (w && ms >= Number(w.t0) && ms < Number(w.t1)) { kind = w.kind | 0; break; }
      }
      if (kind === null && wNow) kind = wNow.kind | 0;
      if (kind === WEATHER.DRIZZLE) return 0.5;
      if (kind === WEATHER.RAIN || kind === WEATHER.THUNDER || kind === WEATHER.STORM) return 1;
      return 0;
    } catch (e) { return 0; }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // D0-8: nhớ trên máy này. localStorage có thể ném lỗi (chế độ riêng tư / bị chặn) → mọi truy cập đều try/catch,
  // đọc hỏng thì coi như không có (hộp khai tuổi hiện lại / nút "Chơi một mình" mở lại — máy chủ vẫn chặn thật).
  function readAgeGate() {
    try {
      const o = JSON.parse(localStorage.getItem(AGE_GATE_KEY) || 'null');
      const at = o && Number(o.blockedAt);
      if (!Number.isFinite(at) || at <= 0) return null;
      if (Date.now() - at >= AGE_GATE_MS) { localStorage.removeItem(AGE_GATE_KEY); return null; }
      return { blockedAt: at };
    } catch (e) { return null; }
  }
  function writeAgeGate() {
    try { localStorage.setItem(AGE_GATE_KEY, JSON.stringify({ blockedAt: Date.now() })); } catch (e) { }
  }
  function playtimeOverUntil() {
    try {
      const v = Number(localStorage.getItem(PLAYTIME_OVER_KEY));
      if (!Number.isFinite(v) || v <= 0) return 0;
      if (Date.now() < v) return v;               // còn trong thời gian khoá (đồng hồ máy + hạn máy chủ cho)
      localStorage.removeItem(PLAYTIME_OVER_KEY); // đã qua mốc → bỏ khoá
    } catch (e) { }
    return 0;
  }
  function setPlaytimeOverUntil(ms) {
    const v = Math.round(Number(ms));
    try { if (Number.isFinite(v) && v > Date.now()) localStorage.setItem(PLAYTIME_OVER_KEY, String(v)); } catch (e) { }
    labelTitle();                                 // áp lại khoá nút "Chơi một mình" + chữ theo ngôn ngữ hiện tại
  }

  // ---------------------------------------------------------------------------------------------------------------
  // HUD: trạng thái kết nối + nút chat (điện thoại)
  const topRight = document.getElementById('topRight');
  const pill = document.createElement('button');
  pill.id = 'netStatus'; pill.type = 'button'; pill.className = 'hidden';
  const btnChat = document.createElement('button');
  btnChat.setAttribute('aria-keyshortcuts', 'T');
  btnChat.id = 'btnChat'; btnChat.type = 'button'; btnChat.textContent = '💬'; btnChat.className = 'hidden';
  if (topRight) { topRight.insertBefore(pill, topRight.firstChild); topRight.insertBefore(btnChat, document.getElementById('btnMoto')); }
  pill.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (mode !== 'online') return;
    if (conn === 'live') { if (chat) { if (chat.playersOpen) chat.hidePlayers(); else chat.showPlayers(); } return; }   // 👥 → người quanh đây
    if (conn !== 'connecting') { noRejoin = false; joinBackoff = 2000; doJoin(); }
  });
  btnChat.addEventListener('click', (e) => { e.currentTarget.blur(); if (chat) chat.toggle(); });

  function renderPill() {
    if (conn === 'queue' && queueInfo) admissionText = queueMessage(queueInfo);
    if (admissionError) {
      const retryS = retrySeconds(admissionError.retryAfterS, 0);
      admissionText = errText(admissionError) + L(' Đang thử lại; chưa trực tuyến.', ' Retrying; you are not online.') +
        (retryS > 0 ? L(` Thử lại sau ít nhất ${Math.ceil(retryS)} giây.`, ` Retry after at least ${Math.ceil(retryS)} seconds.`) : '');
    }
    // chơi một mình: nút 💬 vẫn hiện sau khi vào game — mở bánh xe CỬ CHỈ (js/ui/wheel.js; không chat, không câu)
    admissionBox.classList.toggle('hidden', mode !== 'online' || !admissionText);
    admissionStatus.textContent = admissionText;
    queueUI.render({queued:conn==='queue',info:queueInfo,en:L('vi','en')==='en',started});
    const serverState=document.getElementById('outServerState');if(serverState)serverState.textContent=mode==='solo'?L('Độc lập','Solo'):conn==='live'?L('Trực tuyến','Online'):conn==='queue'?L('Đang xếp hàng','In queue'):L('Đang nối máy chủ','Connecting to server');
    if (mode !== 'online') { pill.classList.add('hidden'); btnChat.classList.toggle('hidden', !(mode === 'solo' && started)); return; }
    pill.classList.remove('hidden');
    btnChat.classList.toggle('hidden', !started);
    let cls = 'off', txt = t('mpStClosed');
    if (conn === 'live') {
      cls = 'on';
      const n = ra ? ra.stats().count : 0;
      const rtt = tel.rttMs;
      txt = `${t('mpStOnline')} · 👥 ${n}${Number.isFinite(rtt) ? ` · ${Math.round(rtt)} ms` : ''}`;
    } else if (conn === 'joining' || conn === 'connecting') { cls = 'wait'; txt = t('mpStConnecting'); }
    else if (conn === 'queue') { cls = 'wait'; txt = tf('mpStQueue', { POS: queueInfo ? queueInfo.position : '?' }); }
    else if (conn === 'lost') { cls = 'lost'; txt = `${t('mpStExplore')} · ${t(quickLinkStale() ? 'mpStNewLink' : 'mpStReconnect')}`; }
    else if (conn === 'closed') { cls = 'off'; txt = `${t('mpStExplore')} · ${t('mpStClosed')}`; }
    pill.dataset.state = cls;
    // chữ đầy đủ trong .npTxt (màn hẹp: CSS ẩn, chỉ còn chấm màu + 👥 N), đủ nghĩa cho trình đọc màn hình qua aria-label
    const n = conn === 'live' && ra ? ra.stats().count : null;
    pill.innerHTML = '';
    const sp = document.createElement('span'); sp.className = 'npTxt'; sp.textContent = txt; pill.appendChild(sp);
    if (n !== null) { const c = document.createElement('span'); c.className = 'npN'; c.textContent = `👥 ${n}`; pill.appendChild(c); }
    pill.setAttribute('aria-label', txt);
    pill.title = conn === 'live' ? `${txt} — ${t('ppTitle')}` : t('mpStTip');
  }

  // ---------------------------------------------------------------------------------------------------------------
  // màn tiêu đề: biệt danh + mã mời, mã khôi phục, "Vào thành phố" / "Chơi một mình"
  const startBtn = document.getElementById('startBtn');
  const titleEl = document.getElementById('titleScreen');
  const panel = document.createElement('div');
  panel.id = 'mpPanel';
  panel.innerHTML = `
    <div id="mpWho" class="hidden"></div>
    <div id="mpForm">
      <input id="mpNick" maxlength="40" autocomplete="nickname" spellcheck="false">
      <input id="mpInvite" maxlength="24" autocomplete="off" spellcheck="false" autocapitalize="characters">
    </div>
    <button id="mpRecLink" type="button" class="mp-link"></button>
    <div id="mpRecBox" class="hidden">
      <input id="mpRecCode" maxlength="20" autocomplete="off" spellcheck="false" autocapitalize="characters">
      <button id="mpRecBtn" type="button"></button>
      <div id="mpRecHost"></div>
    </div>
    <div id="mpErr" role="alert"></div>`;
  const admissionBox = document.createElement('aside');
  admissionBox.id = 'mpAdmission'; admissionBox.className = 'pc-kit pc-panel hidden';

  const admissionStatus = document.createElement('p');
  admissionStatus.setAttribute('role', 'status'); admissionStatus.setAttribute('aria-live', 'polite');
  const leaveQueue = document.createElement('button');
  leaveQueue.id = 'mpLeaveQueue'; leaveQueue.type = 'button'; leaveQueue.className = 'pc-btn';
  leaveQueue.addEventListener('click', () => {
    if (playtimeOverUntil() > Date.now() || ageGateActive()) return;
    goSolo(); if (!started) proceedStart();
  });
  const queueUI=queueView(admissionBox,admissionStatus,leaveQueue,{canExplore:()=>playtimeOverUntil()<=Date.now()&&!ageGateActive(),explore:()=>{if(!started)proceedStart();}});
  document.body.appendChild(admissionBox);
  const soloBtn = document.createElement('button');
  soloBtn.id = 'mpSolo'; soloBtn.type = 'button';
  const srvLabel = document.createElement('div');
  srvLabel.id = 'mpServer';
  // D0-8: lời nhắn thay cả panel khi máy này đang trong 24 giờ chặn tuổi; dòng khoá dưới nút "Chơi một mình".
  const ageBlockedEl = document.createElement('div');
  ageBlockedEl.id = 'mpBlocked'; ageBlockedEl.className = 'hidden';
  const soloLockEl = document.createElement('div');
  soloLockEl.id = 'mpSoloLock'; soloLockEl.className = 'hidden';
  // D0-15C: "Yêu cầu xoá tài khoản" ở màn ĐẦU, NGOÀI #mpPanel — hộp chặn tuổi (applyAgeGate ẩn panel) không ẩn nó,
  // để cha mẹ bấm được ngay cả khi con đã hết giờ chơi hoặc tài khoản khai dưới 12. Hiện khi có tài khoản (labelTitle).
  const delBtn = document.createElement('button');
  delBtn.id = 'mpDelete'; delBtn.type = 'button'; delBtn.className = 'mp-link hidden';
  if (startBtn && startBtn.parentNode) {
    startBtn.parentNode.insertBefore(panel, startBtn);
    startBtn.parentNode.insertBefore(ageBlockedEl, startBtn);
    startBtn.parentNode.insertBefore(soloBtn, startBtn.nextSibling);
    soloBtn.parentNode.insertBefore(srvLabel, soloBtn.nextSibling);
    soloBtn.parentNode.insertBefore(soloLockEl, srvLabel.nextSibling);
    soloBtn.parentNode.insertBefore(delBtn, soloLockEl.nextSibling);
  }
  delBtn.addEventListener('click', () => { try { openDeleteBox(); } catch (e) { } });
  const $ = (id) => document.getElementById(id);
  const errEl = $('mpErr');
  function setErr(msg, ok = false) { errEl.textContent = msg || ''; errEl.classList.toggle('ok', !!ok); }
  function labelTitle() {
    $('mpNick').placeholder = t('mpNickPh');
    $('mpInvite').placeholder = t('mpInvitePh');
    $('mpRecLink').textContent = t('mpHaveCode');
    $('mpRecCode').placeholder = t('mpRecoverPh');
    $('mpRecBtn').textContent = t('mpRecoverBtn');
    $('mpRecHost').textContent = tf('mpRecHost', { HOST: cfg.label });   // SAFE-1: mã khôi phục gửi tới ĐÂU — thấy rõ
    soloBtn.textContent = t('mpSolo');
    srvLabel.textContent = tf('mpServer', { HOST: cfg.label });
    // D0-15C: nút xoá tài khoản chỉ hiện khi máy này có tài khoản và người chơi không từ chối máy chủ lạ.
    delBtn.textContent = t('delBtn');
    delBtn.classList.toggle('hidden', !(session.hasAccount && !declined));
    const who = $('mpWho');
    if (session.hasAccount) {
      who.innerHTML = tf('mpHello', { NAME: esc(session.displayName) });
      who.classList.remove('hidden');
      $('mpForm').classList.add('hidden');
    } else {
      who.classList.add('hidden');
      $('mpForm').classList.remove('hidden');
    }
    if (startBtn && !startBtn.classList.contains('loading')) {
      const k = declined ? 'start' : 'mpEnter';
      startBtn.setAttribute('data-i18n', k); startBtn.textContent = t(k);
    }
    applyAgeGate();
    applySoloLock();
  }

  // ---- D0-8: hộp khai tuổi + khoá "Chơi một mình" khi hết giờ chơi ------------------------------------------------
  // Trạng thái "panel bị hộp khai tuổi ẩn đi" nhớ riêng: bỏ chặn (qua 24 giờ / đổi ngôn ngữ) chỉ mở lại thứ do TA ẩn,
  // không mở lại panel mà luồng khác (vd. từ chối máy chủ lạ) đã cố ý ẩn.
  let panelHiddenByGate = false, startHiddenByGate = false;
  // Hạn chặn trong RAM: localStorage bị chặn/ghi hỏng thì người chơi vừa chọn "dưới 12" vẫn thấy lời chặn ở phiên này.
  let ageBlockedRamUntil = 0;
  function ageGateActive() { return Date.now() < ageBlockedRamUntil || !!readAgeGate(); }
  function applyAgeGate() {
    const blocked = ageGateActive();
    ageBlockedEl.textContent = blocked ? t('ageBlocked') : '';
    ageBlockedEl.classList.toggle('hidden', !blocked);
    if (blocked) {
      if (!panel.classList.contains('hidden')) { panel.classList.add('hidden'); panelHiddenByGate = true; }
      if (startBtn && !startBtn.classList.contains('hidden')) { startBtn.classList.add('hidden'); startHiddenByGate = true; }
    } else {
      if (panelHiddenByGate) { panel.classList.remove('hidden'); panelHiddenByGate = false; }
      if (startBtn && startHiddenByGate) { startBtn.classList.remove('hidden'); startHiddenByGate = false; }
    }
  }
  // Khoá "Chơi một mình" tới mốc máy chủ cho (chỉ là thiện chí: chơi một mình cũng là chơi game này).
  function applySoloLock() {
    const locked = playtimeOverUntil() > Date.now();
    soloBtn.disabled = locked;
    soloBtn.classList.toggle('locked', locked);
    soloBtn.title = locked ? t('ptSoloLocked') : '';
    try { soloBtn.setAttribute('aria-label', locked ? t('ptSoloLocked') : t('mpSolo')); } catch (e) { }
    soloLockEl.textContent = locked ? t('ptSoloLocked') : '';
    soloLockEl.classList.toggle('hidden', !locked);
  }
  let ageBoxCfg = null;   // {titleKey, noteKey} của hộp đang mở — để đổi ngôn ngữ cập nhật đúng biến thể
  function closeAgeBox() {
    const ov = ageBoxEl; ageBoxEl = null; ageBoxCfg = null;
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  }
  // Hộp chọn nhóm tuổi: các nút thứ tự nhỏ → lớn, KHÔNG nút nào được chọn sẵn. Trả qua onPick(band); nút "Quay lại"
  // trả onPick(null) — không ép phải chọn (người chơi vẫn quay về màn tiêu đề / "Chơi một mình").
  // opts (C-8): {titleKey, noteKey, bands} — biến thể "Đổi nhóm tuổi" chỉ hiện các nhóm NHỎ HƠN nhóm hiện tại.
  // C-7: dưới lời ghi chú luôn có liên kết tới trang chính sách dữ liệu (mở tab mới, vùng chạm ≥ 44 px trên CSS).
  function openAgeBox(onPick, opts) {
    if (ageBoxEl) return ageBoxEl;
    const o = opts || {};
    const titleKey = o.titleKey || 'ageTitle';
    const noteKey = o.noteKey || 'ageNote';
    const bands = Array.isArray(o.bands) ? o.bands : AGE_BANDS;
    ageBoxCfg = { titleKey, noteKey };
    const ov = document.createElement('div');
    ov.id = 'mpAge';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="mpCodeCard mpAgeCard"><h3></h3><p class="mpCodeBody mpAgeNote"></p>'
      + '<a class="mpAgePrivacy" href="privacy.html" target="_blank" rel="noopener"></a><div class="mpAgeBtns"></div>'
      + '<div class="mpCodeBtns"><button type="button" class="mpCopy mpAgeBack"></button></div></div>';
    ov.querySelector('h3').textContent = t(titleKey);
    ov.querySelector('.mpAgeNote').textContent = t(noteKey);
    const privacy = ov.querySelector('.mpAgePrivacy');
    if (privacy) {
      privacy.href = 'privacy.html'; privacy.target = '_blank'; privacy.rel = 'noopener';
      privacy.textContent = t('privacyLink');
    }
    const wrap = ov.querySelector('.mpAgeBtns');
    for (const band of bands) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'mpAgeBtn';
      b.dataset.band = band;
      b.textContent = t(AGE_OPT_KEY[band] || 'ageOpt_18');
      b.addEventListener('click', () => { closeAgeBox(); if (onPick) { try { onPick(band); } catch (e) { } } });
      wrap.appendChild(b);
    }
    const back = ov.querySelector('.mpAgeBack');
    back.textContent = t('ageBack');
    back.addEventListener('click', () => { closeAgeBox(); if (onPick) { try { onPick(null); } catch (e) { } } });
    ageBoxEl = ov;
    document.body.appendChild(ov);
    return ov;
  }
  function askAgeBand() { return new Promise((resolve) => { openAgeBox(resolve); }); }
  function enterAgeBlocked() {
    closeAgeBox();
    ageBlockedRamUntil = Date.now() + AGE_GATE_MS;
    writeAgeGate();
    applyAgeGate();
  }
  // D0-8 fix (C-8): HẠ nhóm tuổi ngay trong game (bảng 👥). Máy chủ vẫn là trọng tài: POST /v1/account/age chỉ
  // cho giữ nguyên hoặc hạ; nâng nhóm phải nhờ chủ dự án. Chỉ hiện các nhóm NHỎ HƠN nhóm hiện tại (lowerAgeBands).
  function openAgeChangeBox() {
    const acc = session.account;
    const bands = lowerAgeBands(acc ? acc.ageBand : null);
    if (!bands.length) return false;              // chưa khai / đã là nhỏ nhất → không có gì để hạ
    openAgeBox((band) => { if (band) changeAgeBand(band); }, { titleKey: 'ageChangeTitle', noteKey: 'ageChangeNote', bands });
    return true;
  }
  async function changeAgeBand(band) {
    let r;
    try { r = await session.setAgeGroup(band); } catch (e) { r = { ok: false, error: 'network' }; }
    if (r && r.ok) {
      labelTitle();                               // kho (đã cập nhật trong session) là nguồn chuẩn cho lần mở bảng sau
      const txt = t('ageChanged');
      ui.toast(txt, 4000);
      if (chat) chat.system(txt, 'system');
      return;
    }
    if (r && r.error === 'age_blocked') {
      // Hạ xuống "Dưới 12": máy chủ VẪN lưu rồi trả 403 — chặn như luồng tạo mới; máy chủ cũng đưa phiên ra.
      noRejoin = true;
      enterAgeBlocked();
      const txt = t('ageBlocked');
      ui.toast(txt, 8000);
      if (chat) chat.system(txt, 'error');
      return;
    }
    const txt = errText(r || { error: 'network' });
    ui.toast(txt, 6000);
    if (chat) chat.system(txt, 'error');
  }
  labelTitle();
  // ô nhập trên màn tiêu đề: phím không lọt vào game (input.js typing()), Enter = bấm "Vào thành phố"
  for (const id of ['mpNick', 'mpInvite']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); startBtn && startBtn.click(); } });
  // biệt danh gõ dạng tổ hợp (NFD: "ê" = e + ̂) → NFC trước khi maxlength (đếm đơn vị UTF-16) cắt mất chữ
  // (maxlength 40 cho chỗ dán chuỗi NFD; giới hạn THẬT 16 ký tự áp sau khi chuẩn hoá)
  $('mpNick').addEventListener('input', (e) => { const el = e.currentTarget, v = el.value; let n = v.normalize('NFC'); if (n.length > 16) n = n.slice(0, 16); if (n !== v) el.value = n; });
  $('mpRecCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('mpRecBtn').click(); } });
  $('mpRecLink').addEventListener('click', () => $('mpRecBox').classList.toggle('hidden'));
  $('mpRecBtn').addEventListener('click', async () => {
    const code = $('mpRecCode').value.trim();
    if (!code) return;
    if (!trusted) { askTrust(); return; }   // SAFE-1: không bao giờ gửi mã khôi phục tới máy chủ chưa xác nhận
    $('mpRecBtn').disabled = true; setErr(t('mpWorking'));
    const r = await session.recover(code);
    $('mpRecBtn').disabled = false;
    if (!r.ok) { setErr(errText(r)); return; }
    $('mpRecBox').classList.add('hidden'); $('mpRecCode').value = '';
    labelTitle();
    setErr(tf('mpRecovered', { NAME: session.displayName }), true);
  });

  let bypass = false;           // click lập trình (sau khi tạo tài khoản / chơi một mình) đi thẳng tới boot.js
  function proceedStart() { bypass = true; try { startBtn.click(); } finally { bypass = false; } }
  if (titleEl) titleEl.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('#startBtn') : null;
    if (!b || bypass || mode === 'solo') return;
    try { deps.audioGesture && deps.audioGesture(); } catch (err) { }
    if (!trusted) { e.stopPropagation(); e.preventDefault(); askTrust(); return; }
    if (mode === 'online') return;                // đã chọn (bấm lại) → để boot.js xử lý
    // D0-8: máy này đã khai "dưới 12" trong 24 giờ qua → không tạo tài khoản, không vào thành phố.
    if (ageGateActive()) { e.stopPropagation(); e.preventDefault(); return; }
    if (session.hasAccount) {
      const acc = session.account;
      // Tài khoản cũ (trước Đợt 0) chưa có nhóm tuổi: hỏi MỘT lần trước khi vào (refresh mang nhóm mới về trước).
      // C-1 (Opus): thiếu trường hoặc null → qua startOnlineFromTitle, nơi làm mới token TRƯỚC rồi mới quyết bằng dữ
      // liệu máy chủ vừa gửi ('ageBand' in acc): máy chủ cũ không gửi trường → vào thẳng; máy chủ mới gửi null → hỏi.
      // (Kiểm 'in' ngay ở đây sẽ bỏ qua câu hỏi khi tài khoản trong kho còn từ client trước Đợt 0.)
      if (acc && acc.ageBand == null) { e.stopPropagation(); e.preventDefault(); startOnlineFromTitle(); return; }
      goOnline(); return;
    }
    e.stopPropagation(); e.preventDefault();     // chưa có tài khoản: khai tuổi + tạo trước, rồi mới vào
    createAccount();
  }, true);
  soloBtn.addEventListener('click', () => {
    if (playtimeOverUntil() > Date.now()) return;   // D0-8: hết giờ chơi hôm nay — khoá cả chơi một mình
    try { deps.audioGesture && deps.audioGesture(); } catch (err) { }
    goSolo();
    proceedStart();
  });

  // ---------------------------------------------------------------------------------------------------------------
  // SAFE-1: máy chủ LẠ (không phải mặc định / localhost / đã xác nhận) từ link ?server= — hỏi MỘT lần, tên máy chủ chữ
  // to, TRƯỚC mọi request. Chưa đồng ý: không làm mới token, không tạo tài khoản, không gửi mã khôi phục, không nhớ.
  function askTrust() {
    if (trusted || declined || trustEl) return;
    const ov = trustEl = document.createElement('div');
    ov.id = 'mpTrust';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="mpCodeCard"><h3></h3><div class="mpTrustHost"></div><p class="mpCodeBody"></p>'
      + '<div class="mpCodeBtns"><button type="button" class="mpCopy"></button><button type="button" class="mpOk"></button></div></div>';
    ov.querySelector('h3').textContent = t('mpTrustTitle');
    ov.querySelector('.mpTrustHost').textContent = cfg.label;
    ov.querySelector('.mpCodeBody').textContent = t('mpTrustBody');
    const no = ov.querySelector('.mpCopy'), yes = ov.querySelector('.mpOk');
    no.textContent = t('mpTrustNo'); yes.textContent = t('mpTrustYes');
    no.addEventListener('click', () => { ov.remove(); trustEl = null; declineServer(); });
    yes.addEventListener('click', () => { ov.remove(); trustEl = null; trusted = true; trustServer(cfg); earlyRefresh(); labelTitle(); });
    document.body.appendChild(ov);
    try { yes.blur(); no.focus(); } catch (e) { }
  }
  function declineServer() {
    declined = true;
    forgetServer();
    goSolo();
    for (const el of [panel, soloBtn, srvLabel]) el.classList.add('hidden');
    labelTitle();
  }

  async function createAccount() {
    if (ageAskBusy) return;
    const nick = $('mpNick').value.normalize('NFC').trim();
    if (!nick) { setErr(t('mpNeedNick')); focusText($('mpNick')); return; }
    if (ageGateActive()) { applyAgeGate(); return; }
    // D0-8: khai tuổi TRƯỚC khi tạo tài khoản. Nhóm đã chọn không được nhớ trên máy; chỉ gửi đúng nhóm trong body.
    ageAskBusy = true;
    let band = null, verification = {}, publicDemo = false;
    try {
      const policy = await session.registration();
      if (policy.ok && policy.body.enabled) {
        publicDemo = true;
        verification = await publicRegistration(policy.body);
        if (!verification) return;
        band = new Date().getFullYear() - verification.birthYear < 18 ? '16-17' : '18+';
      } else band = await askAgeBand();
    } catch(e) { setErr(e.message); return; } finally { ageAskBusy = false; }
    if (!band) return;
    if (band === 'u12') { enterAgeBlocked(); return; }
    if (publicDemo) {
      const declaration = await requestDemoConsent();
      if (!declaration) return;
      band = declaration.band; verification.consent = declaration.receipt;
    }
    if (band === 'u12') { enterAgeBlocked(); return; }   // dưới 12: KHÔNG gửi tạo tài khoản (máy chủ cũng chặn)
    startBtn.disabled = true; soloBtn.disabled = true;
    setErr(t('mpWorking'));
    const r = await session.guest(nick, $('mpInvite').value, band, verification);
    startBtn.disabled = false; applySoloLock();
    if (!r.ok) { setErr(errText(r)); return; }
    setErr('');
    labelTitle();
    showRecoveryCode(r.recoveryCode, r.account ? r.account.displayName : nick, () => { goOnline(); proceedStart(); });
  }

  // D0-8: tài khoản CŨ chưa khai nhóm tuổi (tạo trước Đợt 0) — làm mới token trước (phản hồi refresh mang nhóm mới
  // nhất từ máy chủ, nên khai ở tab khác thì không hỏi lại), vẫn chưa có thì hỏi MỘT lần rồi gọi setAgeBand.
  // u12: máy chủ VẪN lưu rồi trả 403 age_blocked (§2.6) → hiện chặn như luồng tạo mới.
  function startOnlineFromTitle() {
    if (ageAskBusy) return;
    ageAskBusy = true;
    (async () => {
      try {
        const a = await session.ensureAccess();
        if (!a.ok) {
          if (deletionNoticeFor(a)) return;   // C-6: tài khoản đã bị xoá → lời báo xoá, không mở ô mã khôi phục
          setErr(errText(a));
          if (a.error === 'no_account' || a.status === 401 || a.error === 'refresh_reused' || a.error === 'unauthorized') $('mpRecBox').classList.remove('hidden');
          return;
        }
        const acc = session.account;
        // C-1: chỉ hỏi khi máy chủ ĐÃ GỬI trường ageBand (null); không có trường = client/máy chủ cũ → vào thẳng.
        if (!acc || !('ageBand' in acc) || acc.ageBand != null) { goOnline(); proceedStart(); return; }
        const band = await askAgeBand();
        if (!band) return;
        const r = await session.setAgeGroup(band);
        if (r.ok) { labelTitle(); goOnline(); proceedStart(); return; }
        if (r.error === 'age_change_denied') { goOnline(); proceedStart(); return; }  // máy chủ đã có nhóm → máy chủ quyết
        if (r.error === 'age_blocked') { enterAgeBlocked(); return; }
        // C-1: máy chủ CŨ chưa có /v1/account/age (triển khai client trước máy chủ — §0.4) → 404/405. Không chặn
        // người chơi cũ ở ngoài thành phố; máy chủ cũ không có giới hạn tuổi nên vào là an toàn như trước Đợt 0.
        if (oldServerNoAgeRoute(r)) { goOnline(); proceedStart(); return; }
        setErr(errText(r));
      } catch (e) { console.warn('[net] khai tuổi lỗi:', e); }
      finally { ageAskBusy = false; }
    })();
  }
  // C-1: máy chủ chưa có route tuổi. 404 {error:'not_found'} là dạng Finding ghi nhận; 405 phòng khi route tồn tại
  // nhưng khác phương thức. Không dựa vào thông báo lỗi của trang.
  function oldServerNoAgeRoute(r) {
    if (!r) return false;
    return r.status === 404 || r.status === 405
      || r.error === 'not_found' || r.error === 'method_not_allowed' || r.error === 'http_404' || r.error === 'http_405';
  }

  function showRecoveryCode(code, name, done) {
    const ov = document.createElement('div');
    ov.id = 'mpCode';
    ov.innerHTML = `<div class="mpCodeCard"><h3></h3><p class="mpCodeBody"></p><div class="mpCodeVal"></div>
      <div class="mpCodeBtns"><button type="button" class="mpCopy"></button><button type="button" class="mpOk"></button></div></div>`;
    ov.querySelector('h3').textContent = t('mpCodeTitle');
    ov.querySelector('.mpCodeBody').innerHTML = tf('mpCodeBody', { NAME: esc(name) });
    ov.querySelector('.mpCodeVal').textContent = code;
    const cp = ov.querySelector('.mpCopy'), ok = ov.querySelector('.mpOk');
    cp.textContent = t('mpCopy'); ok.textContent = t('mpCodeOk');
    cp.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(code); cp.textContent = t('mpCopied'); }
      catch (e) { const r = document.createRange(); r.selectNodeContents(ov.querySelector('.mpCodeVal')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    });
    ok.addEventListener('click', () => { ov.remove(); done(); });
    document.body.appendChild(ov);
  }

  function errText(r) {
    const code = r.error || 'network';
    if (code === 'nickname_invalid' && r.reason) { const k = 'mpErr_nick_' + r.reason; if (t(k) !== k) return t(k); }
    if (code === 'maintenance' || r.status === 503) return L('Máy chủ đang bảo trì hoặc tạm không phục vụ. Bạn có thể dừng chờ để khám phá cục bộ.', 'Server maintenance or temporarily unavailable. You can stop waiting to explore locally.');
    if (code === 'rate_limited') return tf('mpErr_rate_limited', { S: Math.max(1, Math.ceil(r.retryAfterS || 5)) });
    if (code === 'banned') return tf('mpErr_banned', { FOR: '' });
    if (code === 'no_account' || code === 'refresh_uncertain') return t('mpErr_unauthorized'); // SESS1
    const k = 'mpErr_' + code;
    if (t(k) !== k) return t(k);
    if (/^http_5/.test(code) || code === 'storage_unavailable' || code === 'refresh_lock_unavailable') return t('mpErr_network');
    return tf('mpErr_default', { CODE: code });
  }

  // C-6: nếu máy này ĐÃ gửi yêu cầu xoá và lần làm mới token trả 401 thì tài khoản đã bị chủ dự án xoá (mã khôi
  // phục cũng đã xoá) → hiện hộp "tài khoản đã được xoá" (#mpGone) thay cho lời "phiên hết hạn — nhập mã khôi phục".
  // Xoá mốc sau khi báo (chỉ báo một lần). Trả true khi đã xử lý.
  function deletionNoticeFor(r) {
    let marker = null;
    try { marker = readDeletionMarker(); } catch (e) { marker = null; }
    if (!deletionGone(r, marker)) return false;
    try { clearDeletionMarker(); } catch (e) { }
    try { session.forget(); } catch (e) { }      // kho trên máy đã hết hiệu lực — màn đầu về ô tạo tài khoản mới
    showAccountGone();
    labelTitle();
    return true;
  }

  // tạo phiên sớm: làm mới access token song song với dựng thế giới (luồng chính nhường ở các bước của boot)
  function earlyRefresh() {
    if (!session.hasAccount) return;
    session.ensureAccess().then((r) => {
      if (!r.ok && (r.status === 401 || r.error === 'no_account' || r.error === 'refresh_reused' || r.error === 'refresh_uncertain' || r.error === 'unauthorized')) {
        if (deletionNoticeFor(r)) return;          // C-6: tài khoản bị xoá lúc ngoại tuyến
        labelTitle(); setErr(errText(r));
        $('mpRecBox').classList.remove('hidden');   // lời báo bảo nhập mã khôi phục → mở sẵn ô nhập
      } else if (!r.ok && r.error === 'banned') setErr(errText(r));
    }).catch(() => {});
  }
  if (deps.entryOwnsIdentity) {
    window.addEventListener('hp3d:entry-legacy', () => { if (trusted) earlyRefresh(); else askTrust(); }, { once: true });
  } else if (!trusted) askTrust(); else earlyRefresh();

  // ---------------------------------------------------------------------------------------------------------------
  // worker + vé
  function ensureWorker() {
    if (worker) return worker;
    if (workerBuilds >= WORKER_BUILD_MAX) return null;    // đã dựng lại quá nhiều lần mà vẫn không nạp được
    const w = new Worker(new URL('./net_worker.js', import.meta.url), { type: 'module' });
    worker = w;
    workerBuilds++;
    let said = false;         // worker NÀY đã gửi được tin nào lên main chưa (script đã nạp + chạy)
    w.onmessage = (ev) => {
      if (worker !== w) return;                 // tin từ worker đã bị thay/thải → bỏ
      said = true;
      workerBuilds = 0;                         // worker nạp được → lần lỗi sau lại có đủ lượt dựng
      try { onWorker(ev.data); } catch (e) { console.warn('[net] lỗi xử lý tin:', e); }
    };
    w.onerror = (e) => {
      if (worker !== w) return;                 // lỗi lặp từ worker cũ: đã terminate/thay rồi
      console.warn('[net] worker lỗi:', (e && (e.message || e)) || e);
      // WORKER-ONERROR-DEAD-FOREVER: worker chết lúc NẠP (chưa từng gửi tin) sẽ câm vĩnh viễn — wpost nuốt lỗi nên
      // "vẫn thử lại" không bao giờ thành công. Bỏ nó để doJoin → ensureWorker dựng worker mới. Worker ĐÃ sống rồi mới
      // lỗi thì giữ nguyên hành vi cũ (không terminate worker đang chạy).
      if (!said) {
        try { w.terminate(); } catch (err) { }
        if (worker === w) worker = null;
      }
      // NET-NEVER-LIVE-STUCK: script worker 404 / lỗi nạp (index.html sai đường dẫn, CSP…) → worker câm vĩnh viễn:
      // không status, không welcome. Trước đây chỉ console.warn → HUD "Đang kết nối…" mãi. Báo Khám phá (một lần) + thử lại.
      try {
        if (mode !== 'online' || noRejoin || conn === 'live' || conn === 'closed' || conn === 'off' || conn === 'queue') return;
        enterExplore();
        notifyConnectFail();
        if (!joinTimer && !joinBusy) { retryJoin(joinBackoff); joinBackoff = Math.min(15000, joinBackoff * 2); }
      } catch (err) { }
    };
    return worker;
  }
  const wpost = (m) => { try { if (worker) worker.postMessage(m); } catch (e) { } };

  function goOnline() {
    if (mode === 'online') return;
    mode = 'online';
    ensureWorker();
    doJoin();
    renderPill();
  }
  let resumeAfterPageShow = false;
  function goSolo() {
    resumeAfterPageShow = false;
    mode = 'solo';
    joinEpoch++; joinAbort?.abort(); joinAbort = null; joinBusy = false;
    clearTimeout(joinTimer); joinTimer = 0;
    clearTimeout(exploreTimer); exploreTimer = 0;
    clearTimeout(newLinkTimer); newLinkTimer = 0;
    queueInfo = null; admissionText = ''; admissionError = null; lostShown = false; lostSince = 0;
    clearRemotes(); voice.disconnected();
    sEnabled = false;
    stopConnectWatch();
    if (worker) wpost({ t: 'close' });
    if (ra) { try { ra.dispose(); } catch (e) { } ra = null; }   // một mình: không giữ nhóm vẽ người khác
    conn = 'off';
    talentAccount=null;talentRevision=-1;talentSeenEvents.clear();
    renderPill();
  }
  window.addEventListener('pagehide', (ev) => {
    const resume = ev.persisted && mode === 'online' && !noRejoin;
    goSolo();
    // Retire this worker so delayed close/status messages cannot affect the restored page.
    if (worker) {
      try { worker.terminate(); } catch (e) { } worker = null;
      workerBuilds = Math.max(0, workerBuilds - 1); // Lifecycle retirement is not a worker load failure.
    }
    resumeAfterPageShow = resume;
  });
  window.addEventListener('pageshow', (ev) => {
    if (!ev.persisted || !resumeAfterPageShow) return;
    resumeAfterPageShow = false;
    goOnline();
  });

  async function doJoin() {
    if (mode !== 'online' || joinBusy || joinTimer || noRejoin) return;
    clearTimeout(joinTimer); joinTimer = 0;
    // WORKER-ONERROR-DEAD-FOREVER: script worker đã hỏng nạp WORKER_BUILD_MAX lần liền → không dựng được worker nữa;
    // xin vé /v1/join lúc này chỉ tốn lượt của máy chủ (vé không bao giờ được dùng). Ở lại Khám phá, thôi thử lại.
    if (!worker && workerBuilds >= WORKER_BUILD_MAX) { stopConnectWatch(); renderPill(); return; }
    joinBusy = true;
    const epoch = joinEpoch;
    joinAbort = new AbortController();
    if (conn !== 'lost') conn = 'joining';
    renderPill();
    // D1-13: hash mời (#meet/#khu) dùng cho tới lần vào ĐẦU TIÊN thành công; máy chủ vẫn quyết định dùng hay bỏ.
    const joinOpts = inviteFresh && invite ? (invite.meet ? { meet: invite.meet } : { place: invite.khu }) : null;
    let r;
    try { r = await session.join(tier, { ...joinOpts, signal: joinAbort.signal }); } catch (e) { r = { ok: false, error: 'network' }; }
    if (mode !== 'online' || epoch !== joinEpoch) return;
    joinBusy = false;
    joinAbort = null;
    if (r.ok && r.ticket) {
      queueInfo = null; admissionText = ''; admissionError = null;
      inviteFresh = false;         // đã vào được: lần nối lại sau không gửi meet/place nữa
      clearServerOld();            // máy chủ đã cùng phiên bản → bỏ lời báo "máy chủ cũ" (nếu có)
      // D1-13: D1-20 nghe sự kiện này để hiện banner / câu meetIgnored rồi xoá hash.
      sJoined = { spawnHint: r.spawnHint || null };
      sEmit('joined', sJoined);
      // D2-10: chỗ đứng lưu nay nằm trong nhà mới dựng → máy chủ dời ra phố gần đó; nói cho người chơi biết (lời: i18n Đợt 2).
      if (r.spawnHint && r.spawnHint.id === 'relocated') {
        if (chat) chat.system(t('relocated'));
        if (ui && ui.toast) ui.toast(t('relocated'), 8000);
      }
      if (!started) setErr('');    // vào được: xoá lời báo cũ (hàng chờ / lỗi) còn trên màn tiêu đề
      if (conn !== 'lost') conn = 'connecting';
      startConnectWatch();         // hạn WELCOME: hết hạn mà chưa live → Khám phá (NET-NEVER-LIVE-STUCK)
      // WORKER-ONERROR-DEAD-FOREVER: onerror đã terminate/bỏ worker chết lúc nạp → dựng worker mới cho vé này.
      ensureWorker();
      wpost({ t: 'connect', url: cfg.ws, ticket: r.ticket, tier });
      renderPill();
      return;
    }
    if (r.ok && r.queue) {
      queueInfo = r.queue;
      conn = 'queue';
      stopConnectWatch();          // chưa mở WS: hàng chờ có nhịp thử lại riêng, không phải "chờ WELCOME"
      const retryS = retrySeconds(r.queue.retryAfterS);
      const qtxt = tf('mpQueue', { POS: r.queue.position, ETA: durText(r.queue.etaS || 30, t, tf) });
      admissionError = null; admissionText = queueMessage(r.queue);
      if (!lostShown) ui.toast(qtxt, 6000);
      // chưa onStart: màn tiêu đề (z-index 50) che toast (30) và CHƯA có chat → hiện luôn trên ô lỗi của tiêu đề
      if (!started) setErr(qtxt);
      // API normally returns 5s. If it demands >=20s, honour it and warn that
      // HTTP latency + throttled background timers may exceed the queue's 30s lease.
      retryJoin(Math.max(2, retryS) * 1000);
      renderPill();
      return;
    }
    tel.inc('joinErrors');
    const code = r.error;
    log('join lỗi', code, r.status || '');
    if (code === 'proto_mismatch') {
      // 409 body.serverProto cho biết máy chủ đang ở bản nào. Máy chủ CŨ hơn → tải lại vô ích: báo bản cũ,
      // chơi Khám phá, hẹn thử lại 60 s. Máy chủ mới hơn / không rõ → nhắc tải lại như cũ.
      if (isOlderServer(r.body && r.body.serverProto)) {
        noRejoin = false;                // conn 'joining' → enterExplore: 'lost' (Khám phá · đang nối lại)
        showServerOld();
        enterExplore();
        retryJoin(SERVER_OLD_RETRY_MS);
      } else { conn = 'closed'; noRejoin = true; stopConnectWatch(); showReload(); }
    }
    else if (code === 'banned' || code === 'unauthorized' || code === 'no_account' || code === 'refresh_reused' || code === 'refresh_uncertain' || code === 'origin_not_allowed') {
      conn = 'closed'; noRejoin = true;
      stopConnectWatch();
      // C-6: tài khoản bị xoá trong lúc ngoại tuyến (hoặc ngay lúc xin vé) → lời báo xoá, KHÔNG mở ô mã khôi phục.
      const gone = deletionNoticeFor(r);
      const txt = gone ? t('delGone') : errText(r);
      ui.toast(txt, 8000); if (chat) chat.system(txt, 'error');
      // chưa onStart: màn tiêu đề che toast + chat chưa tồn tại → người chơi không thấy lý do, tưởng chơi một mình.
      if (!started) {
        setErr(txt);
        // mất phiên / vé bị dùng lại → mở sẵn ô nhập mã khôi phục (như earlyRefresh)
        if (!gone && (code === 'refresh_reused' || code === 'refresh_uncertain' || code === 'unauthorized' || code === 'no_account')) $('mpRecBox').classList.remove('hidden');
      }
    }
    else if (code === 'age_blocked' || code === 'playtime_over') {
      // D0-8: máy chủ chặn THẬT (tuổi / hết giờ hôm nay) → không bao giờ thử lại trong phiên này.
      conn = 'closed'; noRejoin = true;
      stopConnectWatch();
      if (code === 'age_blocked') enterAgeBlocked();
      else {
        // retryAfterS = giây tới 0 giờ VN (máy chủ tính); thiếu thì lấy resetAt ISO. Chỉ là khoá thiện chí trên máy này.
        const body = r.body || {};
        const sec = Number(r.retryAfterS) || (body.resetAt ? Math.max(0, Math.ceil((Date.parse(body.resetAt) - Date.now()) / 1000)) : 0);
        setPlaytimeOverUntil(Date.now() + Math.max(0, sec) * 1000);
      }
      const txt = errText(r);
      ui.toast(txt, 8000); if (chat) chat.system(txt, 'error');
      if (!started) setErr(txt);
    } else {
      admissionError = r;
      if (!started) setErr(errText(r));
      enterExplore();
      notifyConnectFail(); // SESS1: HTTP failures before the first socket also enter the shared notice queue.
      retryJoin(Math.max(joinBackoff, retrySeconds(r.retryAfterS, code === 'rate_limited' ? 5 : 0) * 1000));
      joinBackoff = Math.min(15000, joinBackoff * 2);
    }
    renderPill();
  }
  function retryJoin(ms) {
    clearTimeout(joinTimer); joinTimer = 0;
    if (mode !== 'online' || noRejoin) return;
    const epoch = joinEpoch;
    const schedule = (remaining) => {
      if (mode !== 'online' || noRejoin || epoch !== joinEpoch) return;
      const chunk = Math.min(MAX_TIMER_MS, remaining);
      joinTimer = setTimeout(() => {
        joinTimer = 0;
        if (mode !== 'online' || noRejoin || epoch !== joinEpoch) return;
        if (remaining > chunk) schedule(remaining - chunk); else doJoin();
      }, chunk);
    };
    schedule(ms + Math.random() * 250);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // NET-NEVER-LIVE-STUCK — đồng hồ WELCOME (chạy ở luồng chính; worker chỉ có watchdog khi đã 'live')
  // Đặt hạn MỘT lần cho cả chuỗi chưa-live: các lần thử lại nhanh (auth/expired) không được đẩy hạn ra mãi.
  function startConnectWatch() {
    if (connectTimer || mode !== 'online') return;
    connectAt = performance.now();
    connectTimer = setTimeout(onConnectTimeout, CONNECT_TIMEOUT_MS);
  }
  function stopConnectWatch() { clearTimeout(connectTimer); connectTimer = 0; connectAt = 0; }
  function connectWatchExpired() { return connectAt > 0 && performance.now() - connectAt >= CONNECT_TIMEOUT_MS; }
  function onConnectTimeout() {
    connectTimer = 0;
    if (mode !== 'online' || noRejoin || conn === 'live' || conn === 'closed' || conn === 'queue' || conn === 'off') { connectAt = 0; return; }
    log(`không có WELCOME sau ${CONNECT_TIMEOUT_MS} ms (conn=${conn}) — chuyển Khám phá, vẫn thử lại`);
    enterExplore();                // 'connecting'/'joining' → 'lost'; pill "Khám phá · Đang nối lại…"
    notifyConnectFail();
    // đã có lần thử hẹn sẵn (needTicket 'auth' → retryJoin) thì KHÔNG hẹn lại: hẹn lại mỗi 15 s với độ trễ ≥ 15 s sẽ đẩy
    // lần thử ra mãi, không bao giờ join nữa (Opus duyệt: harness verify_clear, 3 lần join rồi dừng hẳn)
    if (!joinTimer && !joinBusy) { retryJoin(joinBackoff); joinBackoff = Math.min(15000, joinBackoff * 2); }
    // Cửa sổ cho lần thử kế: socket treo tiếp (không close, không needTicket) thì vẫn có nhịp thử lại.
    connectAt = performance.now();
    connectTimer = setTimeout(onConnectTimeout, CONNECT_TIMEOUT_MS);
  }
  // Người chơi CHƯA từng vào thành phố: màn tiêu đề (z-index 50) che toast → ghi cả ô lỗi; chỉ báo MỘT lần.
  function notifyConnectFail() {
    if (everLive || connectFailShown) return;
    connectFailShown = true;
    const txt = t('mpLost');
    ui.toast(txt, 5000);
    if (chat) chat.system(txt, 'error');
    if (!started && !serverOld) setErr(txt);
    renderPill();
  }

  // mất máy chủ → chế độ Khám phá (người khác biến mất, game chạy một mình), tự nối lại. Rớt NGẮN (RESUME < 3 s) chỉ đổi
  // biểu tượng trạng thái: không báo, không xoá người khác (khung KEYFRAME sau resume tự khớp lại) → không nhấp nháy.
  let exploreTimer = 0;
  function enterExplore() {
    if (conn === 'live' || conn === 'connecting' || conn === 'joining' || conn === 'off') conn = 'lost';
    if (!lostSince) lostSince = performance.now();
    if (QUICK_LINK && everLive && !newLinkTimer && !newLinkShown) newLinkTimer = setTimeout(() => {
      newLinkTimer = 0;
      if (conn === 'live' || !quickLinkStale()) return;
      newLinkShown = true;
      ui.toast(t('mpNewLink'), 9000); if (chat) chat.system(t('mpNewLink'), 'error');
      renderPill();
    }, 30500);
    tel.offline(true);
    renderPill();
    if (!everLive) { clearRemotes(); return; }
    if (!exploreTimer && !lostShown) exploreTimer = setTimeout(() => {
      exploreTimer = 0;
      if (conn === 'live') return;
      lostShown = true;
      ui.toast(t('mpLost'), 5000); if (chat) chat.system(t('mpLost'), 'error');
      clearRemotes();
      renderPill();
    }, 3000);
  }
  function clearRemotes() {
    if (ra) for (const id of visible) { try { ra.leave(id); } catch (e) { } }
    visible.clear();
    recon = null;
  }
  function resetBlocks() {
    if (chat) chat.resetBlocked();
    // D0-9: phiên MỚI → quay về "đóng khi chưa biết" (PRESET) tới khi máy chủ gửi CHAT_MODE cho phiên này.
    chatModePending = { mode: 'preset', reason: 0, waitMin: 0 };
    if (chat) chat.setMode('preset', 0, 0);
    if (ra) for (const id of blockedIds) ra.hide(id, false);
    blockedIds.clear();
  }
  // EVENT CHAT_MODE [mode, reason, waitMin] — máy chủ là trọng tài; client chỉ đổi cách HIỂN THỊ.
  function applyChatMode(m, reason, waitMin) {
    const mm = (m === CHAT_MODE.FREE || m === 'free' || m === 1) ? 'free' : 'preset';
    const r = Math.max(0, Number(reason) | 0);
    const w = Math.max(0, Number(waitMin) | 0);
    chatModePending = { mode: mm, reason: r, waitMin: w };
    if (chat) chat.setMode(mm, r, w);
    sEmit('chatMode', { mode: mm, reason: r, waitMin: w });
    hookEmit('chatMode', mm, r, w);
  }
  function finishRecon() {
    const r = recon; recon = null;
    if (!r) return;
    for (const id of r.ids) { visible.delete(id); if (ra) ra.leave(id); }
    if (r.ids.size) { tel.inc('reconLeaves', r.ids.size); log(`keyframe: ${r.ids.size} người đã rời trong lúc mất kết nối`); }
  }
  function showReload() {
    const b = document.createElement('div');
    b.id = 'mpReload';
    b.innerHTML = '<p></p><button type="button"></button>';
    b.querySelector('p').textContent = t('mpNewVersion');
    const btn = b.querySelector('button'); btn.textContent = t('mpReload');
    btn.addEventListener('click', () => { markBootNavigation(); location.reload(); });
    document.body.appendChild(b);
  }
  // PROTO_VERSION của MÁY CHỦ: SYS.RELOAD arg (shared/protocol.js:55) hoặc body.serverProto của 409 /v1/join
  // (server/src/api/join.js:26). Chỉ số nguyên ≥ 0 (0 là bản cũ hợp lệ khi PROTO_VERSION = 1); thiếu/không rõ → như cũ.
  function serverProtoOf(v) { return Number.isInteger(v) && v >= 0 ? v : null; }
  function isOlderServer(v) { const p = serverProtoOf(v); return p !== null && p < PROTO_VERSION; }
  // Máy chủ cũ hơn trang (đã có bản client mới): tải lại chỉ quay lại đúng bản này → báo thật, không nút tải lại,
  // vào chế độ Khám phá và hẹn thử lại thưa (doJoin xếp lịch). Nút trên pill vẫn cho thử ngay.
  function showServerOld() {
    serverOld = true;
    stopConnectWatch();           // hẹn thử lại riêng 60 s (doJoin) — đồng hồ WELCOME 15 s không được chen vào
    if (!document.getElementById('mpServerOld')) {
      const b = document.createElement('div');
      b.id = 'mpServerOld';
      b.setAttribute('role', 'status');
      // cùng dáng với #mpReload (css/style.css) nhưng KHÔNG có nút: bấm tải lại không sửa được máy chủ cũ
      b.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:58;background:#3a1f12;'
        + 'color:#fff;border:1px solid #ff9c3f;border-radius:14px;padding:12px 18px;max-width:94vw;';
      const p = document.createElement('p');
      p.textContent = t('mpServerOld');
      b.appendChild(p);
      document.body.appendChild(b);
    }
    if (!started) setErr(t('mpServerOld'));   // màn tiêu đề (z 50) che banner, nhưng ô lỗi của nó thì thấy
  }
  function clearServerOld() {
    serverOld = false;
    const b = document.getElementById('mpServerOld');
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // tin từ worker
  function onWorker(m) {
    // Messages already posted by a closing worker cannot bring a local player online.
    // Keep processing authoritative policy notices (playtime, account deletion).
    if (mode === 'solo' && (m.t === 'welcome' || m.t === 'status' || m.t === 'needTicket')) return;
    switch (m.t) {
      case 'voice': voice.receive(m.payload); return;
      case 'status': if (m.s !== 'live') voice.disconnected(); return onStatus(m);
      case 'welcome': return onWelcome(m);
      case 'snap': return onSnap(new Float64Array(m.buf));
      case 'names':
        for (const n of m.names) names.set(n.netId, n.name);
        if (ra) ra.names(m.names);
        return;
      case 'chat': return onChat(m);
      case 'event': return onEvent(m.type, m.args);
      case 'match':
        if(m4Supported&&mode==='online'&&conn==='live')for(const fn of m4Listeners){try{fn(m);}catch{}}
        return;
      case 'system': return onSystem(m.code, m.arg);
      case 'correct': return onCorrect(m);
      case 'clock':
        clockOff = m.off;
        tel.rtt(m.rtt, m.rttMed);
        return;
      case 'world':
        if (Number.isFinite(m.dayEpoch)) { dayEpoch = m.dayEpoch; dayLength = m.dayLength || dayLength; }
        wPlan = Array.isArray(m.weather) ? m.weather : null;   // D1-13: lịch thời tiết cho wetness()
        return;
      case 'needTicket': {
        log('cần vé mới:', m.reason);
        if (m.reason === 'resume_rejected' || m.reason === 'expired') tel.inc('rejoins');
        if (conn === 'live') enterExplore();
        // Chưa từng live mà đồng hồ WELCOME đã hết hạn (timer có thể bị trình duyệt hoãn ở tab nền) → Khám phá + báo.
        else if ((conn === 'connecting' || conn === 'joining') && connectWatchExpired()) { enterExplore(); notifyConnectFail(); }
        // máy chủ bảo lùi (SYSTEM BACKOFF) hoặc vé bị từ chối liên tiếp ('auth') → chờ, không vòng join → HELLO tức thì
        const wait = Math.max(m.backoffMs || 0, m.reason === 'auth' ? joinBackoff : 0);
        if (m.reason === 'auth') joinBackoff = Math.min(15000, joinBackoff * 2);
        if (wait > 0) retryJoin(wait); else doJoin();
        return;
      }
      case 'stats': if (statsWait) { statsWait(m.st); statsWait = null; } return;
      case 'error': console.warn('[net] worker:', m.msg); return;
      default: return;
    }
  }

  function onStatus(m) {
    if (m.s === 'wait' || m.s === 'resuming') {
      sEnabled = false;
      qEnabled = false; qRevision = -1; qState = null; qSyncSeq++;
      if (conn === 'live') { tel.inc('reconnects'); enterExplore(); }
      // NET-NEVER-LIVE-STUCK: worker 'wait' trước WELCOME mà đồng hồ đã hết hạn → đang ở một mình, phải nói cho người chơi.
      else if ((conn === 'connecting' || conn === 'joining') && connectWatchExpired()) { enterExplore(); notifyConnectFail(); }
    } else if (m.s === 'closed') {
      sEnabled = false;
      qEnabled = false; qRevision = -1; qState = null; qSyncSeq++;
      if (m.code === CLOSE.NORMAL && mode !== 'online') { conn = 'off'; stopConnectWatch(); renderPill(); return; }
      stopConnectWatch();          // worker đã đóng hẳn; nhánh máy-chủ-cũ bên dưới tự hẹn 60 s
      conn = 'closed';
      // CLOSE.PROTO ngay sau SYS.RELOAD của máy chủ CŨ: đã báo "máy chủ cũ" + hẹn thử lại ở trên → không khoá
      // nối lại và không hiện banner tải lại (bấm tải lại chỉ quay lại đúng bản client này).
      if (m.code === CLOSE.PROTO && serverOld) { conn = 'lost'; enterExplore(); clearRemotes(); tel.offline(true); renderPill(); return; }
      if (m.code === CLOSE.KICKED || m.code === CLOSE.BANNED || m.code === CLOSE.DUPLICATE || m.code === CLOSE.PROTO) noRejoin = true;
      // C-2: cửa sổ hiếm khi SYS KICK(8) không tới trước (hoặc tới sau khi hộp bị gỡ): đóng 4009 sau OVER vẫn
      // phải để hộp "hết giờ chơi" phủ màn hình, không im lặng trả người chơi về thế giới 3D một mình.
      if (m.code === CLOSE.KICKED && playtimeKicked) showPlaytimeOver();
      if (m.code === CLOSE.PROTO) showReload();
      clearRemotes();
      tel.offline(true);
    }
    renderPill();
  }

  function onWelcome(m) {
    tel.inc('welcomes');
    if (m.resumed) tel.inc('resumes');
    genderSending = false; nextGenderAt = 0;
    netId = m.netId;
    dayEpoch = m.dayEpoch; dayLength = m.dayLength || 1440;
    // D1-13: máy chủ đặt caps = 0 mỗi lần gắn kết nối → tắt xã hội tới khi CAPS mới trả OK; thời tiết lấy từ WELCOME.
    connEpoch++;
    m4Supported=false;
    sEnabled = false; sTrust = null; qEnabled = false; qRevision = -1; qState = null; qSyncSeq++;
    wNow = m.weather && typeof m.weather === 'object' ? { ...m.weather } : null;
    wPlan = null;
    if (!Number.isFinite(clockOff) && Number.isFinite(m.serverTime)) clockOff = m.serverTime - (performance.timeOrigin + performance.now());
    const wasLost = conn === 'lost' || lostShown;   // (thông báo "đã nối lại" chỉ khi đã báo mất)
    conn = 'live';
    queueInfo = null; admissionText = ''; admissionError = null;
    stopConnectWatch();                               // WELCOME tới → hết chờ (NET-NEVER-LIVE-STUCK)
    // lần join đã hẹn (hạn WELCOME có thể chạy TRƯỚC tin welcome khi luồng chính bị khoá lúc dựng thế giới) không còn
    // cần: để nó chạy sẽ xin vé mới và worker mở socket mới, đá chính phiên đang sống
    clearTimeout(joinTimer); joinTimer = 0;
    joinBackoff = 2000;
    tel.offline(false);
    if (ra) ra.self(netId);
    freshSession = !m.resumed;                         // keyframe kế tiếp: đối chiếu (và dựng lại quỹ đạo nếu phiên mới)
    if (!m.resumed) {
      resetBlocks();                                   // SAFE-2: netId không bền qua phiên — danh sách chặn của MÁY CHỦ (theo tài khoản) vẫn giữ
      corrEpoch = 0;                                   // phiên mới: máy chủ đếm epoch lại từ 0
      pendingSpawn = { x: m.spawn.x, z: m.spawn.z, yaw: m.spawn.yaw, rejoin: everLive };
      applySpawn();
    }
    clearTimeout(exploreTimer); exploreTimer = 0;
    if (wasLost && everLive && lostShown) { ui.toast(t('mpBack'), 3000); if (chat) chat.system(t('mpBack')); }
    else if (!everLive && started) ui.toast(t('mpJoined'), 3000);
    everLive = true; lostShown = false;
    lostSince = 0; newLinkShown = false; clearTimeout(newLinkTimer); newLinkTimer = 0;
    syncDay(true);
    renderPill();
    // Sau RESUMED: gửi ngay (máy chủ không cần READY nữa). Phiên mới: chỉ sau khi luồng chính đã gửi READY.
    if (m.resumed) { sendCaps(true); voice.connect(); }
    else if (started && readySent) { sendCaps(); voice.connect(); }
  }

  function applySpawn() {
    if (!pendingSpawn || !attached || !started) return;
    const sp = pendingSpawn; pendingSpawn = null;
    const p = G.pState.mounted ? G.pState.mounted.pos : G.pState.pos;
    const d = Math.hypot(p.x - sp.x, p.z - sp.z);
    // NET-REJOIN-TAKEOVER-NO-FIRST-SAMPLE: WELCOME không nói đây là spawn mới hay TAKEOVER. Takeover (entity còn
    // inWorld trong 60 s limbo) neo ĐÚNG chỗ avatar đang sống và máy chủ KHÔNG tặng bonus first-sample
    // (gateway.js reset(..., !e.inWorld) → false; move.js first = 0), nên giữ dù chỉ vài mét lệch cũng làm STATE đầu
    // vượt allowance 1 bước → 3 STATE liền = SPEED 1+2+3 > 5 → CORRECT oan. Vì không phân biệt được, snap mọi lệch
    // đáng kể; chỉ còn giật khi gần như trùng khít. Toast "máy chủ đưa bạn về" giữ ngưỡng cũ REJOIN_SNAP_M.
    if (sp.rejoin && d <= REJOIN_KEEP_M) return;     // vào lại gần như đúng chỗ cũ → giữ nguyên (không giật)
    // NET-REJOIN-MOUNTED-FALSE-TELEPORT: G.place = main.js placePlayer có thể xuống xe (forceDismount → net.onDismount).
    // STATE "gửi ngay" của onDismount lúc đó còn mang vị trí NGƯỜI LÁI CŨ: phiên máy chủ mới neo ở spawn → TELEPORT
    // (cờ cứng → CORRECT ngay) hoặc SPEED. Chặn STATE sự kiện trong lúc đặt; STATE thường của preFrame sau đó đi từ
    // đúng vị trí spawn. try/finally: G.place ném lỗi cũng không được kẹt cờ.
    placing = true;
    try { G.place(sp.x, sp.z, sp.yaw); } finally { placing = false; }
    resetVel();
    if (sp.rejoin && d > REJOIN_SNAP_M) ui.toast(t('mpMoved'), 3500);
  }

  function onSnap(b) {
    tel.inc('snapsIn');
    if (!ra) return;
    const nL = b[8], nE = b[9], nU = b[10];
    let sMs = b[2];
    if (!Number.isFinite(sMs)) sMs = serverNow();
    const key = (b[1] & SNAP_FLAG.KEYFRAME) !== 0;
    if (key) { finishRecon(); recon = { ids: new Set(visible), at: performance.now(), fresh: freshSession }; freshSession = false; }
    let p = SNAP_HDR;
    for (let i = 0; i < nL; i++) { const id = b[p++]; visible.delete(id); ra.leave(id); if (recon) recon.ids.delete(id); }
    for (let i = 0; i < nE; i++) {
      const id = b[p], abs = { x: b[p + 1], z: b[p + 2], y: b[p + 3], yaw: b[p + 4], spd: b[p + 5], state: b[p + 6], serverMs: sMs };
      const a0 = b[p + 7], a1 = b[p + 8];
      const app = new Uint8Array([a0 & 255, (a0 >>> 8) & 255, (a0 >>> 16) & 255, (a0 >>> 24) & 255, a1 & 255, (a1 >>> 8) & 255, (a1 >>> 16) & 255, (a1 >>> 24) & 255]);
      p += ENTER_F;
      if (id === netId) continue;
      if (recon && recon.ids.delete(id) && recon.fresh) ra.leave(id);   // phiên mới: netId có thể là người khác
      visible.add(id);
      ra.enter(id, abs, app, sMs);   // C2: dấu thời gian snapshot là tham số thứ 4 (giờ máy chủ của tick)
      if (blockedIds.has(id)) ra.hide(id, true);
    }
    for (let i = 0; i < nU; i++) {
      const id = b[p];
      if (id !== netId) ra.update(id, { x: b[p + 1], z: b[p + 2], y: b[p + 3], yaw: b[p + 4], spd: b[p + 5], state: b[p + 6] }, sMs);
      p += UPD_F;
    }
    tel.inc('snapRecords', nE + nU);
    if (recon && ((!key && nE === 0) || performance.now() - recon.at > RECON_MS)) finishRecon();
  }

  function nameOf(id) { return names.get(id) || ('#' + id); }

  function onChat(m) {
    tel.inc('chatIn');
    const ch = m.channel | 0, from = m.from | 0, ref = m.msgRef >>> 0;
    // Kênh 3/4/5 → sự kiện xã hội (KHÔNG vào luồng chat SAY; D1-15 in dòng riêng).
    if (ch === CHANNEL.DM) { sEmit('dm', { fno: from, text: m.text, msgRef: ref, mine: false }); return; }
    if (ch === CHANNEL.DM_SELF) { sEmit('dm', { fno: from, text: m.text, msgRef: ref, mine: true }); return; }
    if (ch === CHANNEL.BENCH) {
      sEmit('benchChat', { netId: from, text: m.text, msgRef: ref });
      presetEmote(from, m.text);                    // câu 39–44 ở ghế cũng phát cử chỉ
      return;
    }
    if (!chat) return;
    if (m.from === 0 && ch === CHANNEL.SYSTEM) { chat.add({ text: m.text, kind: 'admin' }); ui.notice('📢 ' + m.text, 5000); return; }
    if (m.from === netId) { chat.add({ from: m.from, text: m.text, msgRef: m.msgRef, kind: 'self' }); return; }
    chat.add({ from: m.from, name: nameOf(m.from), text: m.text, msgRef: m.msgRef, kind: 'say' });
    if (ch === CHANNEL.SAY) presetEmote(from, m.text);
  }

  function onEvent(type, a) {
    switch (type) {
      case EVENT.SHUTTLE_FLIGHT:
        if((G?.tier??1)>=1)ra?.shuttleFlight?.(a[2]|0,a[4]&7);
        sEmit('shuttle',{type,args:Array.from(a)});return;
      case EVENT.SHUTTLE_POINT: case EVENT.SHUTTLE_END:
      case EVENT.SHUTTLE_INVITE: case EVENT.SHUTTLE_QUICK:
        sEmit('shuttle',{type,args:Array.from(a)});return;
      case EVENT.ACTION_RESULT: {
        const p = pendingAct.get(a[0]);
        if (p) { pendingAct.delete(a[0]); try { p.cb(a[1]); } catch (e) { } }
        return;
      }
      case EVENT.CHAT_MODE: {
        // D0-9: [CHAT_MODE, CHAT_MODE_REASON, waitMin]. Máy chủ gửi sau READY/RESUMED và mỗi khi đổi.
        if (!a || typeof a.length !== 'number') return;
        applyChatMode(a[0], a[1], a[2]);
        return;
      }
      case EVENT.CHAT_REJECTED: {
        tel.inc('chatRejected');
        const code = a[0] | 0, ms = a[1] | 0;
        // Trạng thái cũ (client tưởng FREE nhưng máy chủ đang PRESET): hiện lại PRESET NGAY, giữ lời giải thích cuối;
        // event CHAT_MODE kế tiếp của máy chủ vẫn là nơi chốt lại.
        if (code === CHAT_CODE.PRESET_ONLY && chat) chat.forcePreset();
        const k = 'chatRej_' + code;
        // OWN-PERMAMUTE-CHATREJ: khoá chat vĩnh viễn → server gửi retryAfterMs = 0x7FFFFFFF (ms, đã kẹp từ Infinity).
        // Chia 1000 rồi mới so với FOREVER_SEC sẽ thành ~25 ngày; nhận diện "vĩnh viễn" TRƯỚC khi đổi sang giây.
        // ms < 0: trường i32 đọc sentinel u32 0xFFFFFFFF thành -1.
        const forever = ms >= FOREVER_SEC || ms < 0;
        const txt = t(k) !== k ? tf(k, { S: Math.max(1, Math.ceil(ms / 1000)), FOR: forever ? ` (${t('mpForever')})` : ms > 0 ? ` (${durText(ms / 1000, t, tf)})` : '' }) : tf('mpErr_default', { CODE: 'chat ' + code });
        if (chat) chat.system(txt, 'error');
        return;
      }
      case EVENT.REPORT_RESULT: {
        const k = 'chatRep_' + (a[0] | 0);
        const txt = t(k) !== k ? t(k) : t('chatRep_0');
        if (chat) chat.system(txt, (a[0] | 0) === 0 ? 'system' : 'error');
        ui.toast(txt, 3000);
        return;
      }
      case EVENT.SUPPORT_LINE: if (chat) chat.support(t('chatSupport')); return;
      case EVENT.PLAYTIME: return onPlaytime(a);
      case EVENT.SANCTION: {
        const kind = a[0] | 0, sec = a[1] >>> 0;
        let txt = null;
        if (kind === SANCTION_KIND.MUTE) txt = sec > 0 ? tf('chatMuted', { FOR: durText(sec, t, tf) }) : t('chatUnmuted');
        else if (kind === SANCTION_KIND.WARN) txt = t('chatWarned');
        else if (kind === SANCTION_KIND.BAN) txt = tf('chatBanned', { FOR: durText(sec, t, tf) });
        if (txt) { if (chat) chat.system(txt, 'error'); ui.notice(txt, 5000); }
        return;
      }
      // ---- D1-13: EVENT 10–15 của Đợt 1 ----
      case EVENT.EMOTE: {
        const nid = a[0] | 0, eid = a[1] | 0;
        sEmit('emote', { netId: nid, id: eid });
        callRaEmote(nid, eid);
        return;
      }
      case EVENT.LOOK: {
        const nid = a[0] | 0, lo = a[1] >>> 0, hi = a[2] >>> 0;
        const bytes = new Uint8Array(8);
        for (let i = 0; i < 4; i++) { bytes[i] = (lo >>> (i * 8)) & 255; bytes[4 + i] = (hi >>> (i * 8)) & 255; }
        sEmit('look', { netId: nid, bytes });
        if (nid === netId && !pendingGender) {
          const gender = genderOf(bytes);
          if (G) G.pState.gender = gender;
          hookEmit('appearance', { gender });
        }
        if (ra && typeof ra.look === 'function') { try { ra.look(nid, bytes); } catch (e) { } }
        return;
      }
      case EVENT.TEA: sEmit('tea', { kind: a[0] | 0, netId: a[1] | 0, inviteId: a[2] >>> 0 }); return;
      case EVENT.RIDE: sEmit('ride', { kind: a[0] | 0, netId: a[1] | 0, arg: a[2] | 0, extra: a[3] | 0 }); return;   // XE V2
      case EVENT.FRIEND: {
        const kind = a[0] | 0, fno = a[1] | 0, arg = a[2] | 0;
        sEmit('friend', { kind, fno, arg });
        // §2.2: kind 6 = bạn ở kênh khác (0 = cùng kênh với mình / không rõ) — UI danh sách bạn đọc sự kiện riêng này.
        if (kind === FRIEND_KIND.CHANNEL) sEmit('friendChannel', { fno, channel: arg });
        return;
      }
      case EVENT.CHANNEL: {
        // [kênh, số kênh đang mở, CHANNEL_REASON] — chỉ máy chủ có bit CHANNELS mới gửi; máy chủ cũ: không bao giờ.
        if (!a || typeof a.length !== 'number') return;
        sEmit('channel', { id: a[0] | 0, open: a[1] | 0, reason: a[2] | 0 });
        return;
      }
      case EVENT.BENCH: sEmit('bench', { kind: a[0] | 0, benchIdx: (a[1] | 0) - 1, seat: a[2] | 0, freeHere: !!(a[3] | 0), netId: a[4] | 0 }); return;
      case EVENT.TRUST: {
        sTrust = trustPayload(a);
        sEmit('trust', sTrust);
        return;
      }
      case EVENT.QUEST_CAPS:
        if ((a[0] | 0) === 1 && conn === 'live') { qEnabled = true; qSync(); sEmit('quest3Enabled', {}); }
        return;
      case EVENT.M4_CAPS:
        if(m4Requested&&(a[0]|0)===1&&conn==='live')m4Supported=true;
        return;
      case EVENT.QUEST_DELTA: case EVENT.JOB_DELTA: {
        if (!qEnabled) return;
        const revision = a[0] | 0;
        // Delta carries only codes/revision. HTTP snapshot owns strings and reward balances.
        if (type === EVENT.JOB_DELTA || revision > qRevision) qSync();
        return;
      }
      default: return;
    }
  }

  // D0-8: EVENT PLAYTIME [kind, usedMinToday, limitMin (0 = không giới hạn), minutesUntilReset] — máy chủ tính hết.
  // Client chỉ hiển thị, không bao giờ tự đếm giờ của mình.
  function onPlaytime(a) {
    if (!a || typeof a.length !== 'number') return;
    const kind = a[0] | 0;
    const usedMin = Math.max(0, a[1] | 0);
    const limitMin = Math.max(0, a[2] | 0);
    const resetMin = Math.max(0, a[3] | 0);
    const left = Math.max(0, limitMin - usedMin);
    if (kind === PLAYTIME_KIND.REMINDER) {
      const txt = limitMin > 0 ? tf('ptReminderMinor', { M: usedMin, R: left }) : tf('ptReminder', { M: usedMin });
      ui.toast(txt, 6000);
      if (chat) chat.system(txt, 'system');
    } else if (kind === PLAYTIME_KIND.WARN) {
      const txt = tf('ptWarn', { R: limitMin > 0 ? left : resetMin });
      ui.notice(txt, 8000);
    } else if (kind === PLAYTIME_KIND.OVER) {
      // Hết giờ: phiên sắp bị máy chủ KICK(8) + đóng 4009; không nối lại, và khoá "Chơi một mình" tới 0 giờ VN.
      noRejoin = true;
      playtimeKicked = true;
      setPlaytimeOverUntil(Date.now() + resetMin * 60000);
      showPlaytimeOver();
      if (chat) chat.system(t('ptOver'), 'system');
    }
  }
  // Hộp phủ "hết giờ chơi" — cùng dáng .mpCodeCard với hộp mã khôi phục. C-2: phủ KÍN màn hình (chặn joystick/
  // bàn phím bên dưới) và "Đã hiểu" TẢI LẠI TRANG — màn tiêu đề mở lại với nút "Chơi một mình" đã bị khoá bởi
  // hp3d.playtimeOver. Gỡ hộp tại chỗ sẽ để trẻ chơi tiếp trong thế giới 3D ("chơi một mình") sau khi hết giờ.
  function showPlaytimeOver() {
    if (document.getElementById('mpOver')) return;
    const ov = document.createElement('div');
    ov.id = 'mpOver';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="mpCodeCard mpOverCard"><p class="mpCodeBody mpOverBody"></p><div class="mpCodeBtns"><button type="button" class="mpOk"></button></div></div>';
    ov.querySelector('.mpOverBody').textContent = t('ptOver');
    const ok = ov.querySelector('.mpOk'); ok.textContent = t('ptOk');
    ok.addEventListener('click', () => { try { markBootNavigation(); location.reload(); } catch (e) { } });
    document.body.appendChild(ov);
  }

  // ---- D0-15C: yêu cầu xoá tài khoản (hộp xác nhận + hộp "đã bị xoá") ---------------------------------------------
  // Một hộp tại một thời điểm: mở lần hai khi đang mở → trả hộp cũ, không mở chồng. Mọi chữ chèn bằng textContent,
  // {NAME} là dữ liệu người chơi → KHÔNG bao giờ innerHTML với dữ liệu.
  let delBoxEl = null;
  function closeDeleteBox() {
    const ov = delBoxEl; delBoxEl = null;
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  }
  function openDeleteBox() {
    if (delBoxEl) return delBoxEl;
    const ov = document.createElement('div');
    ov.id = 'mpDel';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="mpCodeCard mpDelCard"><h3></h3><p class="mpCodeBody mpDelBody"></p><p class="mpDelNote"></p>'
      + '<div class="mpDelErr" role="alert"></div><div class="mpCodeBtns">'
      + '<button type="button" class="mpCopy mpDelCancel"></button>'
      + '<button type="button" class="mpDelConfirm"></button></div></div>';
    const delTitleEl = ov.querySelector('h3');
    const delBodyEl = ov.querySelector('.mpDelBody');
    const delNoteEl = ov.querySelector('.mpDelNote');
    const delErrEl = ov.querySelector('.mpDelErr');
    const delCancelEl = ov.querySelector('.mpDelCancel');
    const delConfirmEl = ov.querySelector('.mpDelConfirm');
    delTitleEl.textContent = t('delTitle');
    delBodyEl.textContent = tf('delBody', { NAME: session.displayName || '' });
    delNoteEl.textContent = t('delNote');
    delCancelEl.textContent = t('delCancel');
    delConfirmEl.textContent = t('delConfirm');
    let done = false, sending = false;
    delCancelEl.addEventListener('click', () => { if (!sending) closeDeleteBox(); });
    delConfirmEl.addEventListener('click', async () => {
      // Gửi xong thì CÙNG nút này là "Đã hiểu" (đóng hộp). Cờ `done` — không xếp thêm listener, không gửi lại.
      if (done) { closeDeleteBox(); return; }
      if (sending) return;
      sending = true;
      try {
        delCancelEl.disabled = true; delConfirmEl.disabled = true;
        delConfirmEl.textContent = t('delSending');
        const r = await session.requestDeletion();
        if (delBoxEl !== ov) return;             // hộp đã bị đóng trong lúc chờ → thẻ đã gỡ, không đụng nữa
        sending = false;
        if (r && r.ok) {
          done = true;
          delBodyEl.textContent = r.already
            ? tf('delAlready', { AT: formatRequestedAt(r.request && r.request.requestedAt) })
            : t('delDone');
          delErrEl.textContent = '';
          delNoteEl.classList.add('hidden');
          delCancelEl.classList.add('hidden');
          delConfirmEl.textContent = t('delOk');
          delConfirmEl.disabled = false;
          // nút giờ chỉ là "Đã hiểu": bỏ màu cảnh báo đỏ, dùng kiểu nút OK chung (.mpOk)
          delConfirmEl.classList.remove('mpDelConfirm'); delConfirmEl.classList.add('mpOk');
        } else {
          delErrEl.textContent = t(deletionErrorKey(r));
          delCancelEl.disabled = false; delConfirmEl.disabled = false;
          delConfirmEl.textContent = t('delConfirm');
        }
      } catch (e) {
        if (delBoxEl !== ov) return;
        sending = false;
        delErrEl.textContent = t('delErr');
        delCancelEl.disabled = false; delConfirmEl.disabled = false;
        delConfirmEl.textContent = t('delConfirm');
      }
    });
    delBoxEl = ov;
    document.body.appendChild(ov);
    try { delCancelEl.focus(); } catch (e) { }   // mặc định focus nút AN TOÀN (không gửi gì)
    return ov;
  }
  // Tài khoản bị xoá trong lúc đang chơi (SYS KICK 9): cùng dáng hộp "hết giờ chơi", chỉ một hộp.
  function showAccountGone() {
    if (document.getElementById('mpGone')) return;
    const ov = document.createElement('div');
    ov.id = 'mpGone';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="mpCodeCard mpGoneCard"><p class="mpCodeBody mpGoneBody"></p>'
      + '<div class="mpCodeBtns"><button type="button" class="mpOk"></button></div></div>';
    ov.querySelector('.mpGoneBody').textContent = t('delGone');
    const ok = ov.querySelector('.mpOk'); ok.textContent = t('delOk');
    ok.addEventListener('click', () => { ov.remove(); labelTitle(); });
    document.body.appendChild(ov);
  }

  function onSystem(code, arg) {
    switch (code) {
      case SYS.KICK: {
        noRejoin = true;
        // C-2: KICK vì HẾT GIỜ CHƠI không hiện banner chung "bị mời ra khỏi máy chủ … Chuyển sang chơi một mình"
        // (câu đó trái với ptOver và mời trẻ chơi tiếp ngoại tuyến). Giữ/hiện hộp phủ #mpOver; nút "Đã hiểu" tải lại.
        if ((Number(arg) | 0) === KICK_REASON.PLAYTIME) {
          playtimeKicked = true;
          showPlaytimeOver();
          return;
        }
        const k = 'mpKick_' + arg;
        const txt = tf('mpSys_kick', { WHY: t(k) !== k ? t(k) : '' });
        ui.notice(txt, 6000); if (chat) chat.system(txt, 'error');
        // D0-15C: chủ dự án vừa xoá tài khoản theo yêu cầu → quên tài khoản trên MÁY NÀY + hộp báo rõ. Đóng hộp
        // xong labelTitle() đưa màn đầu về ô tạo tài khoản mới (không còn tài khoản để khôi phục).
        if (Number(arg) === KICK_REASON.ACCOUNT_DELETED) {
          talentAccount=null;talentRevision=-1;talentSeenEvents.clear();
          try { session.forget(); } catch (e) { }
          showAccountGone();
        }
        return;
      }
      case SYS.RESTART_IN: { const txt = tf('mpSys_restart', { S: arg }); ui.notice(txt, 5000); if (chat) chat.system(txt); return; }
      case SYS.QUEUE_POS: case SYS.SERVER_FULL:
        queueInfo = { position: code === SYS.QUEUE_POS ? arg : '?', etaS: code === SYS.SERVER_FULL ? arg : 30 }; renderPill(); return;
      case SYS.RELOAD: {
        // arg = PROTO_VERSION của máy chủ (shared/protocol.js:55). Máy chủ CŨ hơn → báo riêng, Khám phá, hẹn 60 s;
        // máy chủ mới hơn / không rõ arg → nhắc tải lại như cũ.
        if (isOlderServer(arg)) {
          if (mode === 'online') {
            noRejoin = false;
            showServerOld();
            enterExplore();
            retryJoin(SERVER_OLD_RETRY_MS);
          }
        } else { noRejoin = true; showReload(); }
        return;
      }
      case SYS.BANNED: { noRejoin = true; const txt = tf('chatBanned', { FOR: durText(arg, t, tf) }); ui.notice(txt, 6000); if (chat) chat.system(txt, 'error'); return; }
      case SYS.MUTED: { const txt = tf('mpSys_muted', { FOR: durText(arg, t, tf) }); if (chat) chat.system(txt, 'error'); return; }
      case SYS.DUPLICATE_SESSION: { noRejoin = true; const txt = t('mpSys_duplicate'); ui.notice(txt, 6000); if (chat) chat.system(txt, 'error'); return; }
      case SYS.RESUMED: return;
      default: return;
    }
  }

  function onCorrect(m) {
    tel.inc('corrections');
    corrEpoch = m.epoch & 255;
    if (attached && corr) {
      const r = corr.apply(m);
      log(`CORRECT lý do ${m.reason} lệch ${r.dist.toFixed(1)} m${r.snapped ? ' (nhảy)' : ''}`);
      resetVel();
    }
    nextStateAt = 0;               // gửi STATE mang epoch mới ngay khi đã ở điểm sửa (lệch nhỏ: sau khi kéo xong — preFrame)
  }

  // ---------------------------------------------------------------------------------------------------------------
  // STATE (15 Hz đi / 2 Hz đứng) — ĐỒNG HỒ THẬT, không dùng dt đã kẹp
  let nextStateAt = 0, lastT = 0, lx = NaN, lz = NaN, vx = 0, vz = 0, lastMode = -1, lastSentAt = -1e9, lastSalute = false, saluteWant = false;
  // Lên / xuống xe = vị trí NHẢY (tới yên xe ≤ 5 m, chỗ xuống ≤ 8 m) + đổi chế độ: máy chủ chỉ tha +9 m cho bước CÓ đổi
  // chế độ (move.js MOUNT_SLACK_M). Nếu lên rồi xuống (hoặc xuống rồi gọi xe) lọt giữa HAI STATE 66 ms, máy chủ thấy
  // ĐI BỘ A → ĐI BỘ C cách nhau vài mét trong 66 ms = vượt tốc → 3 STATE liền → CORRECT (riders fixer 15/10/2026). Nên
  // gửi STATE NGAY sau mỗi lần lên/xuống (cách STATE trước ≥ MOUNT_STATE_GAP_MS — xô token máy chủ 25/s), và cú nhảy
  // không tính vào vận tốc ước lượng.
  const MOUNT_STATE_GAP_MS = 30, SALUTE_STATE_GAP_MS = 100;
  function stateNowAfterMount() {
    if (mode !== 'online' || conn !== 'live' || !started || !attached || (corr && corr.pending)) return;
    const now = performance.now();
    const ps = G.pState, p = ps.mounted ? ps.mounted.pos : ps.pos;
    vx = 0; vz = 0;
    // Đang được máy chủ đặt lại (applySpawn): vị trí trong biến cố này là chỗ CŨ → không gửi event STATE.
    // Vẫn cập nhật mốc ước lượng vận tốc; applySpawn gọi resetVel() ngay sau đó.
    if (placing) { lx = p.x; lz = p.z; lastT = now; return; }
    if (now - lastSentAt >= MOUNT_STATE_GAP_MS) sendState(now);
    else nextStateAt = lastSentAt + MOUNT_STATE_GAP_MS;
    lx = p.x; lz = p.z; lastT = now;
  }
  function resetVel() { lx = NaN; vx = 0; vz = 0; }
  // FBSALUTE: thẻ trình duyệt bị ẩn → requestAnimationFrame dừng, không còn STATE nào nữa trong khi socket vẫn sống (worker
  // vẫn PING) ⇒ người khác sẽ thấy tượng đứng nghiêm tới khi quay lại. Gửi ĐÚNG MỘT STATE thôi nghiêm lúc ẩn; khi hiện lại
  // preFrame tự bật lại nếu sân trường vẫn còn giữ tư thế.
  const tabHidden = () => typeof document !== 'undefined' && document.hidden === true;
  function saluteOffNow() {
    saluteWant = false;
    if (!lastSalute) return;
    lastSalute = false;
    if (mode !== 'online' || conn !== 'live' || !started || !attached || placing || (corr && corr.pending)) return;
    const now = performance.now();
    if (now - lastSentAt >= MOUNT_STATE_GAP_MS) sendState(now);
    else setTimeout(() => { try { if (!lastSalute && mode === 'online' && conn === 'live' && started && attached && !placing && !(corr && corr.pending)) sendState(performance.now()); } catch (e) { } }, SALUTE_STATE_GAP_MS);
  }
  if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', () => { try { if (tabHidden()) saluteOffNow(); } catch (e) { } });
  function curMode() {
    const ps = G.pState, v = ps.mounted;
    if (v) return v.type === 'boat' ? MODE.BOAT : v.type === 'cyclo' || v.type === 'bike' ? MODE.CYCLO : MODE.MOTO;
    if (ps.ride) return MODE.PILLION;                  // XE V2: đang ngồi ghế khách (js/ride.js)
    if (ps.sit) return MODE.SIT;                       // D1-13: ghế đá (provider pose đặt pState.sit)
    if (!ps.onGround) return MODE.AIR;
    const inp = deps.input.input;
    return inp.run && Math.hypot(inp.forward, inp.right) > 0.05 ? MODE.RUN : MODE.WALK;
  }
  function vehicleRef(v) {
    if (!v || !G.vehicles) return 0;
    const i = G.vehicles.indexOf(v);
    if (i >= 0 && i < G.sharedCount && v.ref) return v.ref & 0xffff;   // XE V2: xe thêm ở js/vehspots.js — số cố định theo điểm
    return i >= 0 && i < G.sharedCount ? i + 1 : 0;    // xe dùng chung của thế giới; xe máy gọi riêng = 0
  }
  function sendState(now) {
    const ps = G.pState, v = ps.mounted;
    const p = v ? v.pos : ps.pos;
    const mode = curMode();
    const busy = (ui.isAnyModalOpen && ui.isAnyModalOpen()) || (chat && chat.isOpen);
    const st = {
      seq: seq = (seq + 1) & 0xffff,
      clientMs: Math.floor(now) & 0xffff,
      x: p.x, z: p.z, y: v ? v.pos.y : ps.pos.y,
      yaw: v ? v.heading : ps.yaw,
      vx, vz,
      state: packState(mode, (busy || ps.phoneOpen ? SFLAG.BUSY : 0) | (ps.phoneOpen && mode <= MODE.SIT ? SFLAG.HORN : 0) | (v && (wireKindOf(v.type) === 'car' || v.type === 'bike') ? SFLAG.CARGO : 0) | attentionFlag(mode, lastSalute, v)),   // FBSALUTE: đứng nghiêm chào cờ = WALK + CARGO (lastSalute = cờ ĐÃ qua cổng của preFrame)
      corrEpoch, vehicleRef: vehicleRef(v),
    };
    wpost({ t: 'state', s: st });
    tel.inc('stateSent');
    lastSentAt = now;
    const moving = Math.hypot(vx, vz) > 0.15 || mode !== lastMode;
    lastMode = mode;
    nextStateAt = now + 1000 / (moving ? STATE_HZ_MOVING : STATE_HZ_IDLE);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // ngày/đêm chung (~1 Hz)
  let nextDayAt = 0;
  function syncDay(force) {
    if (!attached || !G.dayNight || !G.dayNight.syncTo) return;
    const now = performance.now();
    if (!force && now < nextDayAt) return;
    nextDayAt = now + 1000;
    const sn = serverNow();
    if (!Number.isFinite(sn) || !Number.isFinite(dayEpoch)) return;
    G.dayNight.setWallClock(serverNow);
    if (G.dayNight.mode === 'fast') G.dayNight.syncTo(dayTAt(sn, dayEpoch, dayLength), dayLength);
  }

  // ---------------------------------------------------------------------------------------------------------------
  // hành động (lên xe dùng chung, chặn)
  function action(type, target, arg, cb) {
    const id = reqId = (reqId % 65535) + 1;
    if (cb) pendingAct.set(id, { type, target, cb });
    if (pendingAct.size > 64) pendingAct.delete(pendingAct.keys().next().value);
    wpost({ t: 'action', reqId: id, type, target, arg: arg || 0 });
  }

  function makeChat() {
    if (chat) return;
    chat = createChat({
      ui, t, tf, releaseKeys: deps.input.releaseKeys,
      isTouch: () => !!deps.input.input.isTouch,
      nameOf,
      social: { on: sOn },   // D1-15: dòng tin riêng / ghế đá (net.social 'dm' | 'benchChat')
      // D0-15C: nút chân bảng 👥 — người chơi đang trong thành phố cũng yêu cầu xoá được (đóng bảng rồi mở hộp).
      onDeleteRequest: () => openDeleteBox(),
      // D0-8 fix (C-8): "Đổi nhóm tuổi" cạnh nút xoá — chỉ hiện khi tài khoản đã khai nhóm lớn hơn 'u12'.
      onChangeAge: () => { openAgeChangeBox(); },
      ageBandOf: () => { const acc = session.account; return acc ? acc.ageBand : null; },
      onSend(text) {
        if (conn !== 'live') { chat.system(t('chatOffline'), 'error'); return false; }
        wpost({ t: 'chat', channel: CHANNEL.SAY, text });
        tel.inc('chatSent');
        return true;
      },
      onReport(target, reason, chatRef) {
        if (conn !== 'live') { chat.system(t('chatOffline'), 'error'); return; }
        wpost({ t: 'report', target, reason, chatRef });
      },
      onBlock(target, on, name) {
        if (conn !== 'live') { chat.system(t('chatOffline'), 'error'); return false; }
        if (on) voice.block(target);
        if (on) blockedIds.add(target); else blockedIds.delete(target);
        if (ra) ra.hide(target, on);                      // SAFE-3: ẩn cả hình + vòng sáng + bảng tên người đã chặn
        action(on ? ACTION.BLOCK_PLAYER : ACTION.UNBLOCK_PLAYER, target, 0, (code) => {
          if (code === ACTION_RESULT.OK) chat.system(tf(on ? 'chatBlocked' : 'chatUnblocked', { NAME: name || nameOf(target) }));
        });
        return true;
      },
      // bảng "Người chơi quanh đây": người đang thấy, gần trước (tên từ NAMES)
      listPlayers() {
        if (!ra || !ra.positions || !G) return [];
        const ps = G.pState, p = ps.mounted ? ps.mounted.pos : ps.pos;
        const rows = [];
        for (const r of ra.positions()) if (r.netId !== netId) rows.push({ netId: r.netId, name: names.get(r.netId) || r.name || '', dist: Math.hypot(r.x - p.x, r.z - p.z) });
        rows.sort((a, b) => a.dist - b.dist);
        return rows;
      },
    });
    // CHAT_MODE có thể tới trước khi chat được tạo (onStart) → áp giá trị đã nhớ; chưa có event thì PRESET.
    chat.setMode(chatModePending.mode, chatModePending.reason, chatModePending.waitMin);
    deps.input.onChatKey(() => {
      // mở được cả khi đang có hội thoại NPC/bảng thông tin (chat không khoá điều khiển); không mở chồng lên menu chat
      if (mode !== 'online' || !started || !chat || chat.menuOpen) return false;
      return chat.open();
    });
  }

  onLangChange(() => {
    try {
      labelTitle(); renderPill();   // labelTitle áp lại lời chặn tuổi + khoá "Chơi một mình" theo ngôn ngữ mới
      if (!started && conn === 'queue' && queueInfo) setErr(tf('mpQueue', { POS: queueInfo.position, ETA: durText(queueInfo.etaS || 30, t, tf) }));
      else if (!started && admissionError) setErr(errText(admissionError));
      const b = document.getElementById('mpServerOld');
      if (b) { const p = b.querySelector('p'); if (p) p.textContent = t('mpServerOld'); }
      const ov = document.getElementById('mpOver');
      if (ov) {
        const p = ov.querySelector('.mpOverBody'); if (p) p.textContent = t('ptOver');
        const ok = ov.querySelector('.mpOk'); if (ok) ok.textContent = t('ptOk');
      }
      const gone = document.getElementById('mpGone');
      if (gone) {
        const p = gone.querySelector('.mpGoneBody'); if (p) p.textContent = t('delGone');
        const ok = gone.querySelector('.mpOk'); if (ok) ok.textContent = t('delOk');
      }
      if (ageBoxEl) {
        const c = ageBoxCfg || {};
        const h = ageBoxEl.querySelector('h3'); if (h) h.textContent = t(c.titleKey || 'ageTitle');
        const n = ageBoxEl.querySelector('.mpAgeNote'); if (n) n.textContent = t(c.noteKey || 'ageNote');
        const pr = ageBoxEl.querySelector('.mpAgePrivacy'); if (pr) pr.textContent = t('privacyLink');   // C-7
        const bs = ageBoxEl.querySelectorAll ? ageBoxEl.querySelectorAll('.mpAgeBtn') : [];
        for (const bb of bs) bb.textContent = t(AGE_OPT_KEY[bb.dataset.band] || 'ageOpt_18');
        const bk = ageBoxEl.querySelector('.mpAgeBack'); if (bk) bk.textContent = t('ageBack');
      }
      if (chat) chat.relabel();
    } catch (e) { }
  });

  // ---------------------------------------------------------------------------------------------------------------
  // API cho main.js (không bao giờ ném)
  const api = {
    // SPAWN1: respect the server's event switch for fallback, without contacting untrusted hosts.
    async spawnPolicy() {
      if (cfg.untrusted) return undefined;
      try {
        const r = await fetch(cfg.http + '/v1/spawn-policy', {signal:AbortSignal.timeout(1500)});
        if (!r.ok) return undefined;
        const p = await r.json();
        if (typeof p.enabled === 'boolean' && Number.isFinite(p.startMs) && Number.isFinite(p.endMs)) return p;
      } catch { /* offline clients use the shared, expiring default */ }
    },
    // LT4V4C: no UI or content is loaded by this plumbing. Only the server
    // proof enables sends. Pass the DOM event as argument 4 to avoid frame delay.
    match:{
      enable(){if(!m4Requested){m4Requested=true;capsEpoch=-1;sendCaps();}},
      supported:()=>m4Supported&&mode==='online'&&conn==='live',
      send(kind,a=0,b=0,event=null){
        if(!m4Supported||mode!=='online'||conn!=='live'||!Number.isInteger(kind)||kind<1||kind>255)return false;
        let stamp=serverNow();
        if(Number.isFinite(event?.timeStamp)&&Number.isFinite(clockOff)){
          const ts=event.timeStamp;
          stamp=(ts>1e12?ts:performance.timeOrigin+ts)+clockOff;
        }
        if(!Number.isFinite(stamp))return false;
        wpost({t:'match',kind,seq:m4Seq++&65535,a:a|0,b:b|0,tMs:Math.trunc(stamp)>>>0});return true;
      },
      on(fn){if(typeof fn!=='function')return ()=>{};m4Listeners.add(fn);return ()=>m4Listeners.delete(fn);},
      serverNow,rttMs:()=>tel.rttMs,
      enter(){if(!m4Supported||conn!=='live')return false;action(ACTION.M4_ENTER,0,0);return true;}
    },
    identityMilestone() { identityReminder?.milestone(); },
    cfg,
    hudIdentity() { const a=session.account; return {playerId:a?.id || 'solo',playerName:session.displayName || ''}; },
    // Reuse ClockSync; seed/version are ENV5 shared constants until server schema v2.
    weatherClock() { const now = serverNow(); return Number.isFinite(now) && Number.isFinite(dayEpoch) ? { now, dayEpoch, dayLength, key: `${dayEpoch}:${dayLength}` } : null; },
    setGender(gender) {
      if (!validGender(gender)) return false;
      pendingGender = gender;
      if (G) G.pState.gender = gender;
      sendGender(); return true;
    },
    get mode() { return mode; },
    get conn() { return conn; },
    get online() { return mode === 'online'; },
    qaOn: QA_ON,     // main.js: __hp.teleport khi đang online chỉ cho localhost / ?qa=1
    economyAccountId: () => session.account?.id ?? null,
    async life2(body, expectedAccount = session.account?.id) {
      try {
        if(mode!=='online'||conn!=='live'||!started||!readySent||freshSession||session.account?.id!==expectedAccount)return {ok:false,error:'offline'}; // NQLOW1: first keyframe proves READY reached the server.
        const epoch=connEpoch,token=await session.accessToken();
        if(!token||session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};if(mode!=='online'||conn!=='live'||epoch!==connEpoch||freshSession)return {ok:false,error:'offline'};
        const res=await fetch(cfg.http+'/v1/life2',{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
        const data=await res.json();return res.ok?{ok:true,data}:{ok:false,status:res.status,error:data.error};
      }catch{return {ok:false,error:'network'};}
    },
    async life(body, expectedAccount = session.account?.id) {
      try {
        if(mode!=='online'||conn!=='live')return {ok:false,error:'offline'};
        if(session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        const token=await session.accessToken();
        if(session.account?.id!==expectedAccount||!token)return {ok:false,error:'account_changed'};
        const r=await fetch(cfg.http+'/v1/life',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
        const data=await r.json();
        if(session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        return {...data,ok:r.ok,status:r.status};

      }catch{return {ok:false,error:'network'};}
    },
    async interior(path='',body,expectedAccount=session.account?.id) {
      try {
        if(mode!=='online'||conn!=='live'||session.account?.id!==expectedAccount)return {ok:false,error:'offline'};
        const token=await session.accessToken();
        if(!token||session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        const res=await fetch(cfg.http+'/v1/interiors'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(1800)});
        const data=await res.json();if(session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        return res.ok?{ok:true,data}:{ok:false,status:res.status,error:data.error};
      }catch{return {ok:false,error:'network'};}
    },
    async home(path='',body,expectedAccount=session.account?.id) {
      try {
        if(mode!=='online'||conn!=='live'||session.account?.id!==expectedAccount)return {ok:false,error:'offline'};
        const token=await session.accessToken();
        if(!token||session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        const res=await fetch(cfg.http+'/v1/homes'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(1800)});
        const data=await res.json();if(session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        return res.ok?{ok:true,data}:{ok:false,status:res.status,error:data.error};
      }catch{return {ok:false,error:'network'};}
    },
    async fleet(body, expectedAccount = session.account?.id) {
      try {
        if (mode !== 'online' || conn !== 'live') return {ok:false,error:'offline'};
        if (!expectedAccount || session.account?.id !== expectedAccount) return {ok:false,error:'account_changed'};
        const token = await session.accessToken();
        if (session.account?.id !== expectedAccount) return {ok:false,error:'account_changed'};
        if (!token) return {ok:false,error:'unauthorized'};
        const response = await fetch(cfg.http + '/v1/fleet', {method: body ? 'POST' : 'GET',
          headers: {authorization: 'Bearer ' + token, 'content-type': 'application/json'},
          ...(body ? {body: JSON.stringify(body)} : {}), signal: AbortSignal.timeout(20000)});
        const data = await response.json();
        if (session.account?.id !== expectedAccount) return {ok:false,error:'account_changed'};
        return response.ok ? {ok:true,data} : {ok:false,status:response.status,error:data.error};
      } catch { return {ok:false,error:'network'}; }
    },
    async economy(method = 'GET', body, expectedAccount = session.account?.id) {
      try {
        if(mode !== 'online' || conn !== 'live') return {ok:false,error:'offline'};
        if(session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        const token=await session.accessToken();
        if(session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        if(!token) return {ok:false,error:'unauthorized'};
        const res=await fetch(cfg.http+'/v1/economy',{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},
          ...(body ? {body:JSON.stringify(body)} : {}),signal:AbortSignal.timeout(20000)});
        const data=await res.json();return res.ok?{ok:true,data}:{ok:false,status:res.status,error:data.error};
      } catch {return {ok:false,error:'network'};}
    },
    async economyVehicle(item, expectedAccount = session.account?.id) {
      try {
        if(session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        const token=await session.accessToken();
        if(session.account?.id!==expectedAccount)return {ok:false,error:'account_changed'};
        if(!token || mode !== 'online')return {ok:false,error:'offline'};
        const res=await fetch(cfg.http+'/v1/economy/vehicle',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({item}),signal:AbortSignal.timeout(20000)});
        const data=await res.json();return res.ok?{ok:true,data}:{ok:false,status:res.status,error:data.error};
      } catch {return {ok:false,error:'network'};}
    },
    async clubGallery(eventId) {
      try {
        const token=await session.accessToken();if(!token)return {ok:false,error:'unauthorized'};
        const r=await fetch(cfg.http+'/v1/clubs/gallery/'+encodeURIComponent(eventId),{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)}),data=await r.json();
        return {...data,ok:r.ok,gallery:data.gallery?.map(p=>({...p,url:new URL(p.url,cfg.http).href}))};
      } catch {return {ok:false,error:'network'};}
    },
    talents: Object.fromEntries(['state','catalog','command','profile','groups'].map(method=>[method,async value=>{
      try {
        if(mode!=='online'||conn!=='live')return {ok:false,code:'offline',retryable:true};
        const account=session.account?.id,token=await session.accessToken();
        if(!token||account!==session.account?.id)return {ok:false,code:'unauthorized',retryable:false};
        const suffix=method==='state'?'':method==='profile'?'/profile/'+encodeURIComponent(value):'/'+method;
        const r=await fetch(cfg.http+'/v1/talents'+suffix,{method:method==='command'?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(method==='command'?{body:JSON.stringify(value)}:{}),signal:AbortSignal.timeout(15000)});
        const data=await r.json();if(account!==session.account?.id)return {ok:false,code:'account_changed',retryable:true};
        // The D1 debit changes the quest session revision too. Refresh it before
        // returning the ACK, so the next tutorial/story intent uses that revision.
        if(method==='command'&&value?.kind==='respec_apply'&&data.ok===true&&qEnabled){
          await qSync();
          if(account!==session.account?.id)return {ok:false,code:'account_changed',retryable:true};
        }
        if(talentAccount!==account){talentAccount=account;talentRevision=-1;talentSeenEvents.clear();}
        const snapshot=method==='state'?data:data.ok===true?data.snapshot:null;
        const emit=(name,detail)=>{if(typeof globalThis.CustomEvent==='function')window.dispatchEvent(new CustomEvent(name,{detail}));};
        if(snapshot?.apiVersion===1&&Number.isSafeInteger(snapshot.revision)&&snapshot.revision>=talentRevision){
          talentRevision=snapshot.revision;emit('hp3d:talent-state',{apiVersion:1,revision:snapshot.revision,snapshot});
          for(const event of data.events||[]){
            if(!event.eventId||talentSeenEvents.has(event.eventId))continue;talentSeenEvents.add(event.eventId);
            if(talentSeenEvents.size>256)talentSeenEvents.delete(talentSeenEvents.values().next().value);
            if(value?.kind==='choose_branch'&&snapshot.unlockedBranches.includes(value.branchId))emit('hp3d:talent-unlocked',{branchId:value.branchId,milestone:'talent.trial.chosen'});
            if(data.result?.id&&data.result?.state)emit('hp3d:talent-role',{instanceId:data.result.id,state:data.result.state,revision:data.result.revision});
          }
        }
        return data;
      }catch{return {ok:false,code:'network',retryable:true};}
    }])),
    async quan(body) {
      try {
        if(mode!=='online'||conn!=='live')return {ok:false,error:'offline'};
        const account=session.account?.id,token=await session.accessToken();
        if(!token||account!==session.account?.id)return {ok:false,error:'account_changed'};
        const r=await fetch(cfg.http+'/v1/quan'+(body?'/command':''),{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
        return {...await r.json(),ok:r.ok};
      }catch{return {ok:false,error:'network'};}
    },
    async club(body) {
      try {
        if(mode!=='online'||conn!=='live')return {ok:false,error:'offline'};
        const account=session.account?.id;
        const token = await session.accessToken();
        if (!token) return { ok:false,error:'unauthorized' };
        if(account!==session.account?.id)return {ok:false,error:'account_changed'};
        if(mode!=='online'||conn!=='live')return {ok:false,error:'offline'};
        const r = await fetch(cfg.http + '/v1/clubs' + (body ? '/command' : ''), {
          method:body?'POST':'GET', headers:{authorization:'Bearer '+token,'content-type':'application/json'},
          ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000),
        });
        const result=await r.json();
        if(account!==session.account?.id)return {ok:false,error:'account_changed'};
        return {...result,ok:r.ok,status:r.status};
      } catch { return {ok:false,error:'network'}; }
    },
    async demo(path, method = 'GET', body) {
      try {
        const token = await session.accessToken();
        if (!token) return { ok: false, error: 'unauthorized' };
        const r = await fetch(cfg.http + '/v1/demo/' + path, {
          method, headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(10000),
        });
        return { ...await r.json(), ok: r.ok };
      } catch { return { ok: false, error: 'network' }; }
    },
    chat: () => chat,
    ra: () => ra,
    // D1-13 (§2.10) — API giữa mạng và mọi UI xã hội. Không ném; máy chủ là trọng tài cho mọi quyết định.
    voice,
    social: {
      enabled: () => sEnabled,
      on: sOn,
      shuttle: (kind,target=0,arg=0) => ['KICK','INVITE','ANSWER','QUICK'].includes(kind) ? socialAction(ACTION['SHUTTLE_'+kind],target>>>0,arg>>>0) : Promise.resolve({ok:false,error:'bad_action'}),
      action: socialAction,
      dmOpen: (fno) => socialAction(ACTION.DM_OPEN, Number(fno) | 0, 0),
      follow: (fno) => channelAction(ACTION.FOLLOW, Number(fno) | 0, 0),     // D2-8
      // XE V2: ghế khách — xin đi nhờ (netId tài xế), tài xế trả lời (requestId, đồng ý?), xuống / mời xuống
      rideAsk: (netId) => socialAction(ACTION.RIDE_ASK, Number(netId) | 0, 0),
      rideAnswer: (reqId, yes) => socialAction(ACTION.RIDE_ANSWER, Number(reqId) >>> 0, yes ? 1 : 0),
      rideLeave: (netId) => socialAction(ACTION.RIDE_LEAVE, Number(netId) | 0, 0),
      backToMain: () => channelAction(ACTION.CHANNEL_MOVE, 0, 1),           // D2-8 — chỉ Kênh 1
      sendDm: (text) => sendChannel(CHANNEL.DM, text),
      sendBench: (text) => sendChannel(CHANNEL.BENCH, text),
      report: (target, reason, chatRef) => { if (conn === 'live') wpost({ t: 'report', target: target | 0, reason: reason | 0, chatRef: chatRef >>> 0 }); },
      emote: (id) => socialAction(ACTION.EMOTE, 0, Number(id) | 0),
      stopEmote: () => action(ACTION.EMOTE, 0, 0),
      trust: () => sTrust,
      myNetId: () => netId,
      nameOf: (id) => names.get(id | 0) || '',
      wetness,
      invite: () => (invite ? { ...invite } : null),
      http: socialHttp,
    },
    tourStamps: (id,accountId=session.account?.id) => accountId!==session.account?.id?Promise.resolve({ok:false,error:'account_changed'}):qFetch('/v1/tour/stamps',id===undefined?'GET':'POST',id===undefined?undefined:{id}),
    quest3: {
      resident: (progress,analyticsConsent,accountId=session.account?.id) => accountId!==session.account?.id?Promise.resolve({ok:false,error:'account_changed'}):qFetch('/v1/resident',progress?'POST':'GET',progress?{progress,...(analyticsConsent===undefined?{}:{analyticsConsent})}:undefined),
      residentCohort: (accountId=session.account?.id) => accountId!==session.account?.id?Promise.resolve({ok:false,error:'account_changed'}):qFetch('/v1/resident/cohort','POST',{}),
      enabled: () => qEnabled,
      state: () => qState,
      on: sOn,
      sync: qSync,
      intent: qIntent,
      catalog: version => qFetch('/v1/quest3/catalog' + (version ? `?version=${encodeURIComponent(version)}` : '')),
      jobs: () => qFetch('/v1/jobs3'),
      acceptJob: (offerId) => qFetch('/v1/jobs3/accept', 'POST', { offerId, reqId: qRequest++ & 65535 }),
      finishJob: (jobId) => qFetch('/v1/jobs3/finish', 'POST', { jobId, reqId: qRequest++ & 65535 }),
      workJob: (offerId, action, yaw) => qFetch('/v1/jobs3/work', 'POST', { offerId, reqId: qRequest++ & 65535, action, ...(yaw === undefined ? {} : { yaw }) }),
      ride: (action, stepId, rideId) => qFetch('/v1/quest3/ride', 'POST', { action, stepId, ...(rideId ? { rideId } : {}) }),
    },
    async nqClassPhotoApi(method='GET', body) {
      if(mode!=='online'||conn!=='live') return {ok:false,error:'offline'};
      try {
        const access=await session.ensureAccess();
        if(!access.ok) return {ok:false,error:'unauthorized'};
        const res=await fetch(cfg.http+'/v1/nq/classphoto',{method,headers:{authorization:'Bearer '+access.token,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(8000)});
        const data=await res.json().catch(()=>null);
        return res.ok?{ok:true,data}:{ok:false,error:data?.error||(data===null?'non_json':'server_error'),status:res.status,...(typeof data?.id==='string'?{id:data.id}:{})};
      } catch {return {ok:false,error:'network'};}
    },
    photoStage(spec){try{return !!ra&&ra.stage(spec)!==false;}catch{return false;}},
    async nqId(method='GET', body, path='') {
      if(mode!=='online'||conn!=='live') return {ok:false,error:'offline'};
      if(!['','/report'].includes(path)||!['GET','HEAD','POST','DELETE'].includes(method)||(path&&method!=='POST')) return {ok:false,error:'bad_request'};
      try {
        const access=await session.ensureAccess();
        if(!access.ok) return {ok:false,error:'unauthorized'};
        const payload=method==='POST'?body:undefined;
        const res=await fetch(cfg.http+'/v1/nq/id'+path,{method,headers:{authorization:'Bearer '+access.token,...(payload===undefined?{}:{'content-type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)}),signal:AbortSignal.timeout(8000)});
        const data=await res.json().catch(()=>null);
        return res.ok?{ok:true,data}:{ok:false,error:data?.error||(data===null?'non_json':'server_error'),status:res.status};
      } catch {return {ok:false,error:'network'};}
    },
    async nqLook(method='GET', body) {
      if(mode!=='online'||conn!=='live') return {ok:false,error:'offline'};
      try {
        const access=await session.ensureAccess();
        if(!access.ok) return {ok:false,error:'unauthorized'};
        const res=await fetch(cfg.http+'/v1/nq/look',{method,headers:{authorization:'Bearer '+access.token,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(8000)});
        const data=await res.json().catch(()=>null);
        return res.ok?{ok:true,data}:{ok:false,error:data?.error||(data===null?'non_json':'server_error'),status:res.status};
      } catch {return {ok:false,error:'network'};}
    },
    async nqBoardApi(method='GET', body, query='') {
      if(mode!=='online'||conn!=='live') return {ok:false,error:'offline'};
      try {
        const access=await session.ensureAccess();
        if(!access.ok) return {ok:false,error:'unauthorized'};
        const res=await fetch(cfg.http+'/v1/nq/board'+query,{method,headers:{authorization:'Bearer '+access.token,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(8000)});
        const data=await res.json().catch(()=>null);
        return res.ok?{ok:true,data}:{ok:false,error:data?.error||'server_error',status:res.status};
      } catch {return {ok:false,error:'network'};}
    },
    async nqFlowersApi(method='GET', body, query='') {
      if(query!=='') {
        if(typeof query!=='string'||!/^\?khoa=[^&]*$/.test(query))return {ok:false,error:'bad_query'};
        try {query='?khoa='+encodeURIComponent(decodeURIComponent(query.slice(6)));} catch {return {ok:false,error:'bad_query'};}
      }
      if(mode!=='online'||conn!=='live') return {ok:false,error:'offline'};
      try {
        const access=await session.ensureAccess();
        if(!access.ok) return {ok:false,error:'unauthorized'};
        const res=await fetch(cfg.http+'/v1/nq/flowers'+query,{method,headers:{authorization:'Bearer '+access.token,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(8000)});
        const data=await res.json().catch(()=>null);
        return res.ok?{ok:true,data}:{ok:false,error:data?.error||'server_error',status:res.status};
      } catch {return {ok:false,error:'network'};}
    },
    async platform(path, method='GET', body) {
      if(mode!=='online'||conn!=='live') return {ok:false,error:'offline'};
      const access=await session.ensureAccess();
      if(!access.ok) return {ok:false,error:'unauthorized'};
      try {
        const res=await fetch(cfg.http+'/v1/platform/'+path,{method,headers:{authorization:'Bearer '+access.token,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000)});
        const data=await res.json().catch(()=>null);
        return res.ok?{ok:true,data}:{ok:false,error:data?.error||'server_error',status:res.status};
      } catch {return {ok:false,error:'network'};}
    },
    async platformAsset(path) {
      if(mode!=='online'||conn!=='live') return null;
      const access=await session.ensureAccess();
      if(!access.ok) return null;
      try {
        const res=await fetch(cfg.http+'/v1/platform/'+path,{headers:{authorization:'Bearer '+access.token},signal:AbortSignal.timeout(10000)});
        return res.ok?await res.blob():null;
      } catch {return null;}
    },
    // nút Bắt đầu đã mở (boot.finish): đổi chữ thành "Vào thành phố"
    onBootReady() { try { labelTitle(); } catch (e) { } },
    // thế giới đã dựng + người chơi tồn tại
    // g: {scene, world, camera, pState, player, vehicles, dayNight, surfaceY, place(x, z, yaw), dismountNow()}
    attach(g) {
      try {
        G = { ...g, sharedCount: g.vehicles ? g.vehicles.length : 0 };
        corr = createCorrector({ pState: g.pState, surfaceY: g.surfaceY });
        if (mode !== 'solo') {
          // D2-11 (VL-H): độ ướt theo giờ máy chủ (remote_avatars gọi wet(giây)); trước đây không truyền → xe luôn khô.
          ra = createRemoteAvatars({ scene: g.scene, world: g.world, camera: g.camera, tier, wet: (s) => wetness(s * 1000) });
          if (netId >= 0) ra.self(netId);
        }
        attached = true;
      } catch (e) { console.warn('[net] attach lỗi:', e); }
    },
    // startGame(): vào game
    onStart() {
      try {
        started = true;
        if (mode === 'online' && !identityReminder) { identityReminder = saveCharacter(session); if (economicMilestone(qState)) identityReminder.milestone(); }
        if (mode !== 'online') { renderPill(); return; }
        if (!ra && G) ra = createRemoteAvatars({ scene: G.scene, world: G.world, camera: G.camera, tier, wet: (s) => wetness(s * 1000) });
        makeChat();
        makeVoiceUI();
        wpost({ t: 'ready' });
        readySent = true;
        voice.connect();
        sendCaps();                                   // sau READY (máy chủ chỉ nhận ACTION khi phiên 'active')
        applySpawn();
        syncDay(true);
        if (conn === 'live') ui.toast(t('mpJoined'), 3000);
        renderPill();
      } catch (e) { console.warn('[net] onStart lỗi:', e); }
    },
    // mỗi khung, sau khi nhân vật di chuyển + kẹp vùng chơi (trước camera): CORRECT mượt + STATE
    preFrame(dt, indoors = false) {
      if (!attached || mode !== 'online') return;
      try {
        sendGender();
        const pulled = corr.step(dt);
        const now = performance.now();
        const ps = G.pState, p = ps.mounted ? ps.mounted.pos : ps.pos;
        // NC-1: đang kéo về theo CORRECT → CHƯA gửi STATE (máy chủ chấm từ điểm đã sửa; gửi giữa chừng = vi phạm mới →
        // CORRECT dây chuyền → bị đuổi); phần dời do kéo không phải vận tốc của người chơi
        if (pulled) { lx = p.x; lz = p.z; lastT = now; }
        if (corr.pending) return;                     // dt không hợp lệ: step() không kéo nhưng vẫn pending → vẫn giữ STATE
        const dtR = (now - lastT) / 1000;
        if (Number.isFinite(lx) && dtR > 0.004 && dtR < 1) {
          const ix = (p.x - lx) / dtR, iz = (p.z - lz) / dtR;
          const k = Math.min(1, dtR * 12);
          vx += (ix - vx) * k; vz += (iz - vz) * k;
        } else if (!Number.isFinite(lx)) { vx = 0; vz = 0; }
        lx = p.x; lz = p.z; lastT = now;
        // FBSALUTE: bắt đầu/thôi đứng nghiêm → gửi STATE sớm ĐÚNG MỘT lần (không chờ nhịp 2 Hz); sau đó nhịp cũ, không thêm gói.
        // Cách STATE trước ≥ 100 ms: bật/tắt liên tục cũng không vượt 10 gói/giây (dưới nhịp đang đi 15 Hz, xô máy chủ 25/s).
        // Cổng người gửi: trong nhà/phòng (main.js báo `indoors` — móc 'frame' của sân trường không chạy ở đó nên cờ không tự tắt),
        // đang mở điện thoại (tư thế điện thoại thắng) hoặc thẻ bị ẩn ⇒ KHÔNG nghiêm. Bật cần 2 khung liền: sân trường (chạy sau
        // preFrame trong cùng khung) kịp tắt cờ cũ khi vừa ra khỏi nhà mà lễ đã qua ⇒ không nháy nghiêm 100 ms.
        const want = ps.nqSalute === true && !indoors && !ps.phoneOpen && !tabHidden();
        const sal = want && (lastSalute || saluteWant); saluteWant = want;
        if (sal !== lastSalute) { lastSalute = sal; nextStateAt = Math.min(nextStateAt, lastSentAt + SALUTE_STATE_GAP_MS); }
        if (conn === 'live' && started && now >= nextStateAt) sendState(now);
      } catch (e) { console.warn('[net] preFrame lỗi:', e); }
    },
    // mỗi khung, sau camera: người chơi khác + ngày/đêm + HUD
    frame(dt, camPos) {
      if (!attached || mode !== 'online') return;
      identityReminder?.tick(dt);
      try {
        if (ra) {
          // XE V2: khách của MÌNH ngồi đúng ghế xe mình đang lái (vị trí khách tới chậm một nhịp nội suy)
          const mv = G && G.pState && G.pState.mounted;
          if (mv && ra.setLocalCarrier) {
            const lc = api._lc || (api._lc = { kind: '', x: 0, y: 0, z: 0, yaw: 0 });
            lc.kind = mv.type; lc.x = mv.pos.x; lc.y = mv.pos.y; lc.z = mv.pos.z; lc.yaw = mv.heading;
            ra.setLocalCarrier(lc);
          } else if (ra.setLocalCarrier) ra.setLocalCarrier(null);
          ra.frame(dt, serverNow(), camPos);
        }
        const vp = G.pState.mounted ? G.pState.mounted.pos : G.pState.pos;
        voice.frame(vp, G.pState.yaw || 0);
        if (voice.snapshot().call?.action === 'accepted' && !G.pState.mounted && G.player?.armR && G.player?.foreR) {
          G.player.armR.rotation.set(-.45, -.1, -.75); G.player.foreR.rotation.set(-2.25, 0, -.15);
        }
        syncDay(false);
        const now = performance.now();
        if (now - (api._pillAt || 0) > 1000) { api._pillAt = now; renderPill(); }
      } catch (e) { console.warn('[net] frame lỗi:', e); }
    },
    markers() { try { return ra && ra.markers ? ra.markers() : null; } catch (e) { return null; } },
    // lên/xuống xe DÙNG CHUNG: giữ chỗ trên máy chủ; xe đang có người → xuống lại + báo
    onMount(v) {
      try {
        if (mode !== 'online' || conn !== 'live') return;
        const ref = vehicleRef(v);
        if (ref) {
          action(ACTION.MOUNT, ref, 0, (code) => {
            if (code !== ACTION_RESULT.OK && G.pState.mounted === v) { G.dismountNow(); ui.toast(t('vehicleBusy'), 3000); }
          });
        }
        stateNowAfterMount();
      } catch (e) { }
    },
    onDismount(v) {
      try {
        if (mode === 'online' && conn === 'live') { const ref = vehicleRef(v); if (ref) action(ACTION.DISMOUNT, ref, 0, null); }
        stateNowAfterMount();
      } catch (e) { }
    },
    // ---- QA (window.__hp.net) — chỉ khi localhost / ?qa=1 (js/qagate.js) ----
    qa: !QA_ON ? null : {
      status: () => ({ mode, conn, netId, corrEpoch, started, attached, clockSynced: Number.isFinite(clockOff), visible: visible.size,
        quest3Enabled: qEnabled, quest3Revision: qRevision, tutorialStep: qState?.onboarding?.step,
        names: names.size, serverNow: serverNow(), dayT: G && G.dayNight ? G.dayNight.t : null,
        serverDayT: serverDayT(),
        tel: tel.snapshot(), correct: corr ? corr.stats() : null, ra: ra ? ra.stats() : null, account: session.displayName }),
      workerStats: () => new Promise((res) => { statsWait = res; wpost({ t: 'stats' }); setTimeout(() => { if (statsWait === res) { statsWait = null; res(null); } }, 2000); }),
      say: (text) => { if (!chat) return false; return chat && conn === 'live' ? (wpost({ t: 'chat', channel: CHANNEL.SAY, text }), tel.inc('chatSent'), true) : false; },
      chatLines: () => (chat ? chat.lines() : []),
      openChat: () => chat && chat.open(),
      closeChat: () => chat && chat.close(),
      players: () => (ra && ra.positions ? ra.positions() : []),
      avatars: () => ra,   // QA: mô-đun người chơi khác (debug/stats/setEnabled/tags.canvas) — tools/qa/mp2_int_e2e.mjs
      names: () => [...names.entries()],
      drop: () => wpost({ t: 'drop' }),
      blocked: () => [...blockedIds],
      showPlayers: () => chat && chat.showPlayers(),
      hidePlayers: () => chat && chat.hidePlayers(),
      playerRows: () => [...document.querySelectorAll('#ppList .ppRow')].map((r) => r.textContent),
      setBlocked: (id, on) => chat && chat.setBlocked(id | 0, !!on, nameOf(id | 0)),
      rejoin: () => { noRejoin = false; doJoin(); },
      // D0-8 (chụp màn hình QA): hiện hộp khai tuổi y như luồng tạo tài khoản, KHÔNG gửi gì; và bơm một EVENT PLAYTIME
      // y như máy chủ gửi (đi qua đúng onPlaytime).
      showAgeBox: () => { openAgeBox(null); return true; },
      playtimeEvent: (kind, usedMin, limitMin, resetMin) => { onPlaytime([kind | 0, usedMin | 0, limitMin | 0, resetMin | 0]); return true; },
      // D0-9: bơm một EVENT CHAT_MODE y như máy chủ gửi (đi qua đúng applyChatMode); mở chat + bảng câu; đọc trạng thái.
      chatMode: (m, reason, waitMin) => { applyChatMode(m, reason, waitMin); return true; },
      openPhrases: () => { if (!chat) return false; chat.open(); chat.showPhrases(); return true; },
      // D0-15C: mở hộp xoá tài khoản / hiện hộp "tài khoản đã bị xoá" — không cần máy chủ (chụp màn hình QA).
      openDeleteBox: () => { try { openDeleteBox(); return true; } catch (e) { return false; } },
      deleteGone: () => { try { showAccountGone(); return true; } catch (e) { return false; } },
      chatModeState: () => (chat ? chat.modeState() : {
        mode: chatModePending.mode, reason: chatModePending.reason, waitMin: chatModePending.waitMin,
        inputVisible: false, phrasesOpen: false,
      }),
    },
  };
  return api;
}
