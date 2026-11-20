import {stringsA as talentStringsA} from './shared/talent/branches-a.js';
import {stringsB as talentStringsB} from './shared/talent/branches-b.js';
import {i18n as talentUiStrings} from './talent/ui/strings.js';
import {roleStrings as talentRoleStrings} from './talent/roles/strings.js';
import {groupStrings as talentGroupStrings} from '../content/talent/group/catalog.js';
import { VI as VI_VOICE, EN as EN_VOICE } from './i18n_voice.js';
// Song ngữ Việt - Anh
// Đợt 1 (D1-2): chuỗi "Thấy nhau" nằm RIÊNG trong js/i18n_dot1.js (WP sau không sửa tệp i18n) rồi gộp vào
// từ điển dưới đây — t()/tf() nhìn thấy mọi khoá mới như khoá cũ.
import { VI as VI_DOT1, EN as EN_DOT1 } from './i18n_dot1.js';
import { VI as VI_DOT2, EN as EN_DOT2 } from './i18n_dot2.js';   // Đợt 2 (D2-2, DOT2_SPEC §2.9) — cùng cách gộp
export const dictionaries = {};
export let lang = 'vi';

// Chữ trong từ điển có thể chứa biến {N} {F}... (số địa danh/hoa thật của giai đoạn — quests.js đặt qua setVars).
// Trước đây số "15 địa danh", "tỉ lệ 1:10", "phóng đại 2,2 lần", "xe máy nhanh gấp 7 lần" viết cứng và đã sai.
const vars = {};
export function setVars(o) { Object.assign(vars, o); }
const fill = (s) => (typeof s === 'string' && s.includes('{') ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);

const dict = {
  vi: {
    settingsTitle: 'Cài đặt', diagnosticsTitle: 'Chẩn đoán',
    title: 'Phố Cảng',
    cityxMallLabel: 'Trung tâm thương mại',
    subtitle: 'Thành phố Hoa Phượng Đỏ',
    intro: 'Dạo bộ, chạy xe máy giữa trung tâm Hải Phòng dựng 1:1 từ bản đồ thật: Nhà hát lớn, Quán hoa, chợ Sắt, nhà thờ lớn, ga, bưu điện, bờ sông Cấm và cầu Hoàng Văn Thụ.',
    start: 'CHƠI NGAY',
    ctlMove: 'Di chuyển', ctlRun: 'Chạy', ctlJump: 'Nhảy (đang lái: bấm còi)',
    ctlInteract: 'Tương tác / Lên & xuống xe',
    ctlCam: 'Kéo chuột (vuốt) xoay camera · lăn chuột (chụm 2 ngón) để zoom · Esc đóng bảng',
    quests: 'Nhiệm vụ',
    quality: 'Chất lượng đồ hoạ', qAuto: 'Tự động', qFull: 'Đầy đủ', qLite: 'Nhẹ',
    gpuSoftWarn: '⚠️ Trình duyệt đang vẽ đồ hoạ bằng <b>CPU</b> (tăng tốc phần cứng đang tắt), nên game sẽ rất giật dù máy có card mạnh.<br>' +
      'Cách sửa: <b>Cài đặt trình duyệt → Hệ thống → bật “Sử dụng tính năng tăng tốc đồ hoạ khi khả dụng”</b> → khởi động lại trình duyệt. ' +
      'Kiểm tra ở <b>chrome://gpu</b>: dòng WebGL phải là “Hardware accelerated”.',
    dlgNext: 'E / Chạm để tiếp tục ▸ · Esc bỏ qua',
    q1: 'Cánh phượng rơi', q1d: 'Nhặt {F} bông phượng phát sáng quanh trung tâm',
    q2: 'Hương vị đất Cảng', q2d: 'Nấu bánh đa cua cùng Cô Ba',
    q3: 'Nhà thám hiểm', q3d: 'Khám phá {N} địa danh trong khu trung tâm',
    qDone: 'Hoàn thành!',
    questComplete: '🎉 Hoàn thành nhiệm vụ',
    allComplete: '🏆 Đã nhận danh hiệu Người con của Thành phố Cảng!',
    discovered: '📍 Đã khám phá',
    pickedFlower: '🌺 Nhặt được hoa phượng',
    talkTo: 'Nói chuyện với',
    read: 'Xem thông tin',
    mount: 'Lên', dismount: 'Xuống',
    pressE: 'Nhấn', tapBtn: 'chạm ✦',
    vMotorbike: 'xe máy', vCyclo: 'xích lô', vBoat: 'thuyền', vBike: 'xe đạp', vCar: 'ô tô',
    mgTitle: '🍜 Nấu bánh đa cua',
    mgDesc: 'Cô Ba chờ sẵn rồi. Chọn 5 nguyên liệu cho bát bánh đa cua nhé.',
    mgCook: '🔥 Nấu!',
    mgNeed5: 'Cần đúng 5 nguyên liệu nhé.',
    mgWin: '🍜 Đủ vị rồi, múc ra bát thôi!',
    mgLose: 'Còn thiếu vị gì đấy. Xem lại nguyên liệu nhé.',
    rotateHint: 'Xoay ngang điện thoại để có trải nghiệm đẹp nhất nhé!',
    rotateDismiss: 'Vẫn chơi màn hình dọc',
    helpTitle: 'Hướng dẫn',
    helpBody: `<h4>Điều khiển</h4>
      <b>W A S D / phím mũi tên</b> — di chuyển · <b>Shift</b> — chạy · <b>Space</b> — nhảy (đang lái xe: bấm còi)<br>
      <b>E</b> — nói chuyện, xem địa danh, lên/xuống xe · <b>Esc</b> — đóng bảng/hội thoại<br>
      <b>Kéo chuột</b> — xoay camera · <b>Lăn chuột</b> — zoom · nút 🏍️ — gọi xe máy<br>
      Điện thoại: joystick bên trái (đẩy hết cỡ để chạy), ✦ tương tác, ⤒ nhảy, vuốt màn hình xoay camera, chụm 2 ngón để zoom.
      <h4>Thế giới — trung tâm Hải Phòng THẬT, tỉ lệ 1:1</h4>
      Mỗi mét trong game là một mét ngoài đời: đường phố, sông hồ và địa danh dựng từ dữ liệu bản đồ thật (OpenStreetMap),
      khối nhà theo footprint thật. Giai đoạn này mở <b>khu trung tâm bán kính ~1,6 km</b> quanh Nhà hát lớn: Quán hoa,
      tượng đài Lê Chân, hồ Tam Bạc, chợ Sắt, nhà thờ lớn, ga, bưu điện, bảo tàng, đền Nghè, bờ sông Cấm, cầu Hoàng Văn Thụ
      và cảng. Có <b>{N} địa danh</b> để khám phá — xem <b>bản đồ nhỏ</b>!
      <h4>Mẹo</h4>
      Đi bộ ~11 km/h, chạy ~25 km/h, xe máy tới ~58 km/h — đi xa thì gọi xe máy. Xe cộ chạy bên PHẢI như ngoài đời, nhớ
      nhìn trước khi qua đường. Thuyền đậu ở Bến Bính (sông Cấm). Hoa phượng phát sáng nằm dọc các phố trung tâm.
      Trời sẽ tối dần — ngắm hoàng hôn trên sông Cấm nhé!
      <p style="margin-top:10px;font-size:11px;color:#8fb8d8">Dữ liệu bản đồ © OpenStreetMap contributors (ODbL) ·
      footprint nhà: Overture Maps (OSM ODbL, Microsoft ML Buildings ODbL, Google Open Buildings CC BY 4.0) ·
      Phủ đất xa: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium; Zanaga et al. (2022), CC BY 4.0, doi:10.5281/zenodo.7254221 ·
      Địa danh: dựng thủ tục và mô hình Meshy AI; hồ sơ nguồn ảnh của một số tài sản chưa đầy đủ. <a href="content/horizon/LICENSE.txt" target="_blank" rel="noopener">Giấy phép dữ liệu toàn cảnh</a></p>`,
    time: 'Giờ',
    // ---- MP-2 C1: màn tiêu đề online, trạng thái mạng, chat (js/net/net.js, js/ui/chat.js) ----
    mpNickPh: 'Biệt danh (3–16 ký tự, gõ có dấu được)',
    mpInvitePh: 'Mã mời (XXXXX-XXXXX)',
    mpEnter: '🌆 Vào thành phố',
    mpSolo: '🚶 Chơi một mình',
    mpHello: 'Xin chào, <b>{NAME}</b>!',
    mpHaveCode: 'Có mã khôi phục?',
    mpRecoverPh: 'Mã khôi phục 12 ký tự',
    mpRecoverBtn: 'Lấy lại tài khoản',
    mpRecovered: '✓ Đã lấy lại tài khoản {NAME}',
    mpServer: 'Máy chủ: {HOST}',
    mpRecHost: 'Mã sẽ gửi tới máy chủ: {HOST}',
    mpTrustTitle: '⚠️ Máy chủ lạ',
    mpTrustBody: 'Link này đưa bạn vào một máy chủ KHÔNG phải của game. Chỉ vào nếu chính chủ game gửi link cho bạn. Đừng bao giờ nhập mã khôi phục ở máy chủ bạn không chắc chắn.',
    mpTrustYes: 'Tôi tin máy chủ này — vào',
    mpTrustNo: 'Không — chơi bình thường',
    ppTitle: '👥 Người chơi quanh đây',
    ppBlocked: '🚫 Đã chặn',
    ppNone: 'Chưa thấy ai quanh đây.',
    chatPhTouch: 'Nói với người xung quanh…',
    chatNameTip: 'Chạm để báo cáo / chặn',
    mpCodeTitle: '🔑 Mã khôi phục của bạn',
    mpCodeBody: 'Đây là chìa khoá tài khoản <b>{NAME}</b>. Hãy chép lại và cất kỹ — mã chỉ hiện <b>MỘT LẦN DUY NHẤT</b>. Dùng mã này để vào lại tài khoản trên máy khác hoặc sau khi xoá dữ liệu trình duyệt. Đừng đưa mã cho bất kỳ ai.',
    mpCopy: '📋 Sao chép', mpCopied: '✓ Đã chép',
    mpCodeOk: 'Tôi đã lưu mã — vào thành phố',
    mpWorking: '⏳ Đang kết nối máy chủ…',
    mpNeedNick: 'Hãy nhập biệt danh.',
    mpStOnline: 'Trực tuyến', mpStConnecting: 'Đang kết nối…', mpStReconnect: 'Đang nối lại…',
    mpStExplore: 'Khám phá', mpStSolo: 'Một mình', mpStQueue: 'Hàng chờ #{POS}', mpStClosed: 'Ngoại tuyến',
    mpStTip: 'Bấm để thử nối lại máy chủ',
    mpLost: '📡 Mất kết nối máy chủ — chuyển sang chế độ Khám phá (chơi một mình), đang tự nối lại…',
    mpStNewLink: 'Có thể đã đổi link',
    mpNewLink: '🔗 Máy chủ không trả lời hơn 30 giây. Đường link tạm có thể ĐÃ ĐỔI — hỏi chủ máy chủ link mới, mở link đó rồi nhập mã khôi phục.',
    mpBack: '🟢 Đã nối lại máy chủ',
    mpJoined: '🌆 Đã vào thành phố cùng mọi người!',
    mpMoved: '📍 Máy chủ đưa bạn về vị trí đã lưu',
    mpQueue: '⏳ Máy chủ đang đầy — bạn ở vị trí #{POS}, chờ khoảng {ETA}. Trong lúc chờ, bạn cứ khám phá một mình nhé.',
    mpReload: '🔄 Tải lại trang',
    mpNewVersion: '🆕 Có phiên bản game mới — hãy tải lại trang để chơi cùng mọi người.',
    mpServerOld: 'Máy chủ đang chạy bản cũ — đang chơi một mình, hãy thử lại sau',
    mpErr_network: 'Không kết nối được máy chủ. Bạn vẫn có thể chơi một mình.',
    mpErr_timeout: 'Máy chủ không trả lời. Bạn vẫn có thể chơi một mình.',
    mpErr_invite_required: 'Lần đầu vào thành phố cần có mã mời.',
    mpErr_registration_closed: 'Đăng ký đang tạm đóng. Bạn hãy quay lại sau.',
    mpErr_registration_daily_limit: 'Mạng này đã đạt giới hạn đăng ký hôm nay. Bạn hãy thử lại vào ngày mai.',
    mpErr_bot_check_failed: 'Chưa xác minh được. Bạn hãy thử đăng ký lại.',
    mpErr_proof_required: 'Bước xác minh đã hết hạn hoặc chưa hoàn tất. Bạn hãy thử lại.',
    mpErr_maintenance: 'Máy chủ đang bảo trì. Bạn hãy xem trang trạng thái và quay lại sau.',
    mpErr_invite_invalid: 'Mã mời không đúng hoặc đã hết lượt dùng.',
    mpErr_nickname_taken: 'Biệt danh này đã có quá nhiều người dùng — hãy chọn tên khác.',
    mpErr_nick_length: 'Biệt danh phải dài 3–16 ký tự.',
    mpErr_nick_chars: 'Biệt danh chỉ gồm chữ (có dấu), số, dấu cách, _ . - và có ít nhất 2 chữ cái.',
    mpErr_nick_reserved: 'Biệt danh này được dành riêng — hãy chọn tên khác.',
    mpErr_nick_brand: 'Không dùng tên thương hiệu làm biệt danh.',
    mpErr_nick_profanity: 'Biệt danh có từ ngữ không phù hợp.',
    mpErr_nick_contact: 'Biệt danh không được chứa số điện thoại hay thông tin liên lạc.',
    mpErr_nickname_invalid: 'Biệt danh không hợp lệ.',
    mpErr_device_invalid: 'Lỗi mã thiết bị — hãy tải lại trang.',
    mpErr_rate_limited: 'Bạn thao tác nhanh quá — thử lại sau {S} giây.',
    mpErr_banned: '⛔ Tài khoản đang bị khoá{FOR}.',
    mpErr_recovery_invalid: 'Mã khôi phục không đúng.',
    mpErr_unauthorized: 'Phiên đăng nhập trên máy này đã hết — hãy nhập mã khôi phục hoặc tạo tài khoản mới.',
    mpErr_refresh_reused: 'Tài khoản vừa được dùng ở nơi khác — hãy nhập mã khôi phục.',
    mpErr_proto_mismatch: 'Có phiên bản game mới — hãy tải lại trang.',
    mpErr_origin_not_allowed: 'Máy chủ không nhận kết nối từ trang này.',
    mpErr_bad_request: 'Yêu cầu không hợp lệ.',
    mpErr_default: 'Máy chủ báo lỗi ({CODE}). Bạn vẫn có thể chơi một mình.',
    mpSys_kick: '🚪 Bạn đã bị mời ra khỏi máy chủ{WHY}. Chuyển sang chơi một mình.',
    mpKick_1: ' (quản trị viên)', mpKick_2: ' (di chuyển bất thường)', mpKick_3: ' (vi phạm)', mpKick_4: ' (không hoạt động)',
    mpKick_5: ' (máy chủ tắt)', mpKick_6: ' (lỗi giao thức)', mpKick_7: ' (mạng quá chậm)',
    mpSys_restart: '🔄 Máy chủ sẽ khởi động lại sau {S} giây — game sẽ tự nối lại.',
    mpSys_duplicate: '👥 Tài khoản này vừa vào từ nơi khác — máy này chuyển sang chơi một mình.',
    mpSys_muted: '🔇 Bạn đang bị khoá chat {FOR}.',
    mpForever: 'vĩnh viễn',
    mpSec: '{N} giây', mpMin: '{N} phút', mpHour: '{N} giờ', mpDay: '{N} ngày',
    chatPh: 'Nói với người xung quanh (40 m)… Enter gửi · Esc đóng',
    chatHint: 'T hoặc / để chat',
    chatYou: 'Bạn',
    chatSys: 'Hệ thống',
    chatAdmin: '📢 Thông báo',
    chatOpen: 'Chat',
    chatSend: 'Gửi',
    chatReport: '🚩 Báo cáo',
    chatBlock: '🚫 Chặn',
    chatUnblock: 'Bỏ chặn',
    chatCancel: 'Huỷ',
    chatReportWhy: 'Vì sao báo cáo {NAME}?',
    chatReason_1: 'Nói tục, xúc phạm', chatReason_2: 'Quấy rối, đe doạ', chatReason_3: 'Gian lận',
    chatReason_4: 'Spam, quảng cáo', chatReason_5: 'Tên không phù hợp', chatReason_6: 'Lý do khác',
    chatBlocked: '🚫 Đã chặn {NAME} — bạn và người này sẽ không thấy tin của nhau nữa, và bạn không còn thấy người này trong thành phố. Bỏ chặn ở bảng 👥.',
    chatUnblocked: 'Đã bỏ chặn {NAME}.',
    chatRej_1: 'Bạn gửi nhanh quá — chờ {S} giây rồi gửi tiếp.',
    chatRej_2: 'Tin này giống tin bạn vừa gửi.',
    chatRej_3: 'Tin quá dài (tối đa 140 ký tự).',
    chatRej_4: 'Tin trống.',
    chatRej_5: 'Tin không được gửi: có từ ngữ không phù hợp hoặc thông tin liên lạc (số điện thoại, đường link, nick mạng xã hội…).',
    chatRej_6: 'Bạn đang bị khoá chat{FOR}.',
    chatRej_7: 'Người chơi mới chỉ gửi được 1 tin mỗi 5 giây — chờ {S} giây.',
    chatRej_8: 'Kênh chat không hợp lệ.',
    chatRep_0: '✓ Đã gửi báo cáo — cảm ơn bạn! Quản trị viên sẽ xem xét.',
    chatRep_1: 'Bạn vừa báo cáo — chờ một chút rồi thử lại.',
    chatRep_2: 'Người này đã rời đi.',
    chatRep_3: 'Không thể tự báo cáo chính mình.',
    chatRep_4: 'Bạn đã báo cáo người này rồi.',
    chatMuted: '🔇 Bạn bị khoá chat {FOR}.',
    chatUnmuted: '🔈 Đã gỡ khoá chat.',
    chatWarned: '⚠️ Cảnh cáo từ quản trị viên: hãy giữ lời nói lịch sự với mọi người.',
    chatBanned: '⛔ Tài khoản bị khoá {FOR}.',
    chatSupport: '💛 Nếu bạn đang buồn hay gặp chuyện khó khăn, bạn không phải một mình. Hãy nói với người lớn bạn tin tưởng, hoặc gọi Tổng đài quốc gia bảo vệ trẻ em 111 (miễn phí, 24/7).',
    chatOffline: 'Chưa kết nối máy chủ — tin chưa gửi được.',
    vehicleBusy: '🛵 Xe này đang có người dùng.',
    // ---- Đợt 0 D0-8: khai tuổi + giờ chơi (js/net/net.js) ----
    ageTitle: 'Bạn bao nhiêu tuổi?',
    ageNote: 'Chúng mình chỉ lưu nhóm tuổi để giữ an toàn cho mọi người, không lưu ngày sinh.',
    ageOpt_u12: 'Dưới 12 tuổi',
    ageOpt_12_13: '12–13 tuổi',
    ageOpt_14_15: '14–15 tuổi',
    ageOpt_16_17: '16–17 tuổi',
    ageOpt_18: 'Từ 18 tuổi trở lên',
    ageBlocked: 'Phố Cảng dành cho người từ 16 tuổi trở lên. Cảm ơn bạn đã ghé thăm! Khi đủ 16 tuổi, bạn quay lại chơi cùng mọi người nhé.',
    mpErr_age_blocked: 'Phố Cảng dành cho người từ 16 tuổi trở lên. Cảm ơn bạn đã ghé thăm! Khi đủ 16 tuổi, bạn quay lại chơi cùng mọi người nhé.',
    mpErr_age_band_required: 'Bạn hãy chọn nhóm tuổi trước khi vào thành phố.',
    mpErr_bad_age_band: 'Nhóm tuổi không hợp lệ — hãy chọn lại.',
    mpErr_age_change_denied: 'Nhóm tuổi đã khai chỉ có thể giữ nguyên hoặc chọn nhóm nhỏ hơn.',
    mpErr_playtime_over: 'Hôm nay bạn đã chơi đủ 60 phút rồi. Hẹn gặp lại bạn sau 0 giờ đêm nay nhé!',
    mpErr_nick_personal: 'Biệt danh không được chứa địa chỉ nhà hay tên trường học.',
    mpKick_8: ' (hết giờ chơi hôm nay)',
    ptReminder: 'Bạn đã chơi {M} phút hôm nay. Đứng dậy vận động, uống nước và cho mắt nghỉ một chút nhé.',
    ptReminderMinor: 'Bạn đã chơi {M} phút hôm nay, còn {R} phút. Đứng dậy vận động, uống nước và cho mắt nghỉ một chút nhé.',
    ptWarn: 'Còn {R} phút nữa là hết giờ chơi hôm nay. Bạn tìm chỗ dừng chân nhé!',
    ptOver: 'Hôm nay bạn đã chơi đủ 60 phút. Nhân vật của bạn đã về nhà nghỉ ngơi, mọi thứ vẫn được giữ nguyên. Hẹn gặp lại sau 0 giờ đêm nay!',
    ptSoloLocked: 'Hôm nay đã hết giờ chơi. Hẹn bạn ngày mai nhé!',
    ptOk: 'Đã hiểu',
    ageBack: 'Quay lại',
    // C-8: hạ nhóm tuổi trong game (bảng 👥) — chỉ các nhóm nhỏ hơn nhóm hiện tại.
    ageChangeBtn: 'Đổi nhóm tuổi',
    ageChangeTitle: 'Đổi nhóm tuổi',
    ageChangeNote: 'Bạn chỉ có thể chọn nhóm tuổi nhỏ hơn nhóm hiện tại. Muốn đổi lên nhóm lớn hơn thì không tự đổi được trong trò chơi.',
    ageChanged: 'Đã đổi nhóm tuổi.',
    chatRej_9: 'Bạn đang dùng câu soạn sẵn. Chọn một câu trong bảng 💬 nhé.',
    chatRej_10: 'Để an toàn, đừng chia sẻ địa chỉ nhà, tên trường, số điện thoại hay tài khoản mạng xã hội trong game nhé.',
    // ---- Đợt 0 D0-9: bảng câu soạn sẵn (giao diện làm ở D0-9; chuỗi đặt sẵn ở đây) ----
    chatPresetTitle: 'Câu nói nhanh',
    chatGroup_1: 'Chào hỏi', chatGroup_2: 'Đi cùng', chatGroup_3: 'Ăn uống',
    chatGroup_4: 'Cảm xúc', chatGroup_5: 'Đi chơi', chatGroup_6: 'Giúp nhau', chatGroup_7: 'Cử chỉ',
    chatMode_1: 'Bạn dùng câu soạn sẵn vì nhóm tuổi của bạn — để giữ an toàn cho mọi người.',
    chatMode_2: 'Tài khoản mới dùng câu soạn sẵn. Gõ chữ cần liên kết tài khoản và đạt mức tin cậy do máy chủ xác nhận.',
    chatMode_3: 'Máy chủ yêu cầu chơi thêm khoảng {M} phút. Gõ chữ còn cần liên kết tài khoản và đủ mức tin cậy.',
    chatTrustWait: 'Điều kiện thời gian do máy chủ báo: còn khoảng {M} phút. Đây không phải thời điểm hứa mở gõ chữ.',
    chatTrustLink: 'Gõ chữ cần liên kết tài khoản và đủ mức tin cậy; chờ lâu hơn không tự mở tính năng.',
    chatMode_4: 'Bạn tạm thời chỉ dùng câu soạn sẵn do vi phạm gần đây.',
    chatMode_5: 'Máy chủ đang tạm tắt gõ chữ, mọi người dùng câu soạn sẵn.',
    chatMode_6: 'Hãy khai nhóm tuổi ở màn hình chính để dùng đầy đủ tính năng chat.',
    // ---- Đợt 0 D0-12: chính sách dữ liệu + hộp chặn vòng lặp tải lại (js/bootguard.js) ----
    privacyLink: 'Chính sách dữ liệu',
    reloadLoopTitle: 'Tải lại nhiều lần',
    reloadLoopBody: 'Trang bị tải lại nhiều lần, có thể máy đang thiếu bộ nhớ. Hãy đóng bớt tab và ứng dụng khác rồi thử lại.',
    reloadLoopRetry: 'Thử lại',
    reloadLoopLite: 'Dùng chất lượng Nhẹ',
    // GPUHELP2: mirrored labels for boot and graphics UI consumers.
    gpuCheckLead: 'Máy tính chạy chậm thường do trình duyệt chưa bật tăng tốc đồ hoạ (GPU).',
    gpuCheckLabel: 'Kiểm tra và bật GPU', gpuCheckAction: 'Kiểm tra GPU',
    // ---- Đợt 0 D0-15C: yêu cầu xoá tài khoản trong game (js/net/net.js, js/ui/chat.js) ----
    delBtn: 'Yêu cầu xoá tài khoản',
    delTitle: 'Yêu cầu xoá tài khoản',
    delBody: 'Tài khoản {NAME} cùng biệt danh, nhân vật, nhóm tuổi, giờ chơi, mã khôi phục và nhật ký chat sẽ bị xoá vĩnh viễn, không lấy lại được, kể cả bằng mã khôi phục.',
    delNote: 'Không cần email hay số điện thoại. Cha mẹ có thể bấm nút này trên máy của con. Trong lúc chờ xử lý, bạn vẫn chơi bình thường.',
    delConfirm: 'Gửi yêu cầu xoá',
    delCancel: 'Thôi, giữ tài khoản',
    delSending: 'Đang gửi…',
    delDone: 'Đã gửi yêu cầu xoá tài khoản. Chủ dự án sẽ xử lý sớm; khi xoá xong, bạn sẽ được đưa ra khỏi thành phố và tài khoản này không vào lại được nữa.',
    delAlready: 'Bạn đã gửi yêu cầu xoá lúc {AT}. Yêu cầu đang chờ chủ dự án xử lý, không cần gửi lại.',
    delOk: 'Đã hiểu',
    delErr: 'Chưa gửi được yêu cầu. Hãy thử lại sau.',
    delErr_network: 'Không gửi được yêu cầu. Hãy kiểm tra mạng rồi thử lại.',
    delErr_rate_limited: 'Bạn vừa gửi nhiều lần. Hãy thử lại sau ít phút.',
    delErr_unauthorized: 'Máy chủ không còn tài khoản này (có thể đã được xoá).',
    delErr_banned: 'Tài khoản này đang bị cấm chơi nên hiện chưa gửi được yêu cầu xoá từ trong game.',
    delGone: 'Tài khoản của bạn đã được xoá theo yêu cầu. Cảm ơn bạn đã chơi Phố Cảng!',
    mpKick_9: ' (tài khoản đã được xoá theo yêu cầu)',
  },
  en: {
    settingsTitle: 'Settings', diagnosticsTitle: 'Diagnostics',
    title: 'Phố Cảng',
    cityxMallLabel: 'Shopping centre',
    subtitle: 'City of Red Flamboyant Flowers',
    intro: 'Explore central Hải Phòng at 1:1 scale: Nhà hát lớn (Opera House), Quán hoa (flower kiosks), Chợ Sắt (Iron Market), sông Cấm (Cấm River) and cầu Hoàng Văn Thụ (bridge).',
    start: 'PLAY NOW',
    ctlMove: 'Move', ctlRun: 'Run', ctlJump: 'Jump (riding: horn)',
    ctlInteract: 'Interact / Mount & dismount',
    ctlCam: 'Drag (swipe) to rotate camera · scroll (pinch) to zoom · Esc closes panels',
    quests: 'Quests',
    quality: 'Graphics quality', qAuto: 'Auto', qFull: 'Full', qLite: 'Lite',
    gpuSoftWarn: '⚠️ Your browser is drawing graphics on the <b>CPU</b> (hardware acceleration is off), so the game will stutter even with a strong graphics card.<br>' +
      'Fix: <b>browser Settings → System → turn on “Use graphics acceleration when available”</b> → restart the browser. ' +
      'Check <b>chrome://gpu</b>: the WebGL line should say “Hardware accelerated”.',
    dlgNext: 'E / Tap to continue ▸ · Esc to skip',
    q1: 'Falling Petals', q1d: 'Collect {F} glowing flamboyant flowers downtown',
    q2: 'Taste of the Port', q2d: 'Cook bánh đa cua (crab noodle soup) with Cô Ba',
    q3: 'The Explorer', q3d: 'Discover {N} downtown landmarks',
    qDone: 'Done!',
    questComplete: '🎉 Quest complete',
    allComplete: '🏆 Title earned: Child of the Port City!',
    discovered: '📍 Discovered',
    pickedFlower: '🌺 Picked a flamboyant flower',
    talkTo: 'Talk to',
    read: 'View info',
    mount: 'Ride', dismount: 'Get off',
    pressE: 'Press', tapBtn: 'tap ✦',
    vMotorbike: 'motorbike', vCyclo: 'cyclo', vBoat: 'boat', vBike: 'bicycle', vCar: 'car',
    mgTitle: '🍜 Cook bánh đa cua',
    mgDesc: 'Cô Ba is ready. Pick five ingredients for a bowl of crab noodle soup.',
    mgCook: '🔥 Cook!',
    mgNeed5: 'You need exactly five ingredients.',
    mgWin: '🍜 That’s the flavour. Time to serve!',
    mgLose: 'Something’s missing. Take another look at the ingredients.',
    rotateHint: 'Rotate your phone to landscape for the best experience!',
    rotateDismiss: 'Keep playing in portrait',
    helpTitle: 'How to play',
    helpBody: `<h4>Controls</h4>
      <b>W A S D / arrow keys</b> — move · <b>Shift</b> — run · <b>Space</b> — jump (riding: horn)<br>
      <b>E</b> — talk, view landmarks, mount/dismount · <b>Esc</b> — close panels/dialogue<br>
      <b>Drag mouse</b> — rotate camera · <b>Scroll</b> — zoom · 🏍️ button — call a motorbike<br>
      On mobile: joystick on the left (push fully to run), ✦ to interact, ⤒ to jump, swipe to rotate, pinch to zoom.
      <h4>The world — REAL downtown Hải Phòng at 1:1 scale</h4>
      One metre in the game is one metre in reality: streets, rivers, lakes and landmarks come from real map data
      (OpenStreetMap), buildings from real footprints. Explore <b>downtown within ~1.6 km</b> of Nhà hát lớn (Opera House):
      Quán hoa (flower kiosks), Tượng đài Nữ tướng Lê Chân (monument), Hồ Tam Bạc (lake), Chợ Sắt (Iron Market),
      Đền Nghè (temple), sông Cấm (Cấm River), cầu Hoàng Văn Thụ (bridge) and more. Find <b>{N} landmarks</b> on the <b>minimap</b>.
      <h4>Tips</h4>
      Walking ~11 km/h, running ~25 km/h, motorbike up to ~58 km/h — call a motorbike for longer trips. Traffic keeps to
      the RIGHT like in real Vietnam, so look before crossing. Boats wait at Bến Bính pier (sông Cấm). Glowing
      flamboyant flowers lie along downtown streets. Time passes — enjoy the sunset over sông Cấm!
      <p style="margin-top:10px;font-size:11px;color:#8fb8d8">Map data © OpenStreetMap contributors (ODbL) ·
      building footprints: Overture Maps (OSM ODbL, Microsoft ML Buildings ODbL, Google Open Buildings CC BY 4.0) ·
      Distant land cover: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium; Zanaga et al. (2022), CC BY 4.0, doi:10.5281/zenodo.7254221 ·
      Landmarks: procedural models and Meshy AI models; some image source records remain incomplete. <a href="content/horizon/LICENSE.txt" target="_blank" rel="noopener">Panorama data licences</a></p>`,
    time: 'Time',
    // ---- MP-2 C1 ----
    mpNickPh: 'Nickname (3–16 characters)',
    mpInvitePh: 'Invite code (XXXXX-XXXXX)',
    mpEnter: '🌆 Enter the city',
    mpSolo: '🚶 Play solo',
    mpHello: 'Hello, <b>{NAME}</b>!',
    mpHaveCode: 'Have a recovery code?',
    mpRecoverPh: '12-character recovery code',
    mpRecoverBtn: 'Recover account',
    mpRecovered: '✓ Account {NAME} recovered',
    mpServer: 'Server: {HOST}',
    mpRecHost: 'The code will be sent to server: {HOST}',
    mpTrustTitle: '⚠️ Unknown server',
    mpTrustBody: 'This link points to a server that does NOT belong to the game. Only continue if the owner of the game sent you this link. Never enter your recovery code on a server you are not sure about.',
    mpTrustYes: 'I trust this server — continue',
    mpTrustNo: 'No — play normally',
    ppTitle: '👥 Players nearby',
    ppBlocked: '🚫 Blocked',
    ppNone: 'Nobody nearby yet.',
    chatPhTouch: 'Talk to people nearby…',
    chatNameTip: 'Tap to report / block',
    mpCodeTitle: '🔑 Your recovery code',
    mpCodeBody: 'This is the key to your account <b>{NAME}</b>. Copy it and keep it safe — it is shown <b>ONLY ONCE</b>. Use it to get back into your account on another device or after clearing browser data. Never share it with anyone.',
    mpCopy: '📋 Copy', mpCopied: '✓ Copied',
    mpCodeOk: 'I saved the code — enter the city',
    mpWorking: '⏳ Connecting to the server…',
    mpNeedNick: 'Please enter a nickname.',
    mpStOnline: 'Online', mpStConnecting: 'Connecting…', mpStReconnect: 'Reconnecting…',
    mpStExplore: 'Explore', mpStSolo: 'Solo', mpStQueue: 'Queue #{POS}', mpStClosed: 'Offline',
    mpStTip: 'Click to retry the server connection',
    mpLost: '📡 Lost the server — switching to Explore mode (solo), reconnecting automatically…',
    mpStNewLink: 'Link may have changed',
    mpNewLink: '🔗 The server has not answered for over 30 s. The temporary link may HAVE CHANGED — ask the host for the new link, open it, then enter your recovery code.',
    mpBack: '🟢 Reconnected to the server',
    mpJoined: '🌆 You are in the city with everyone!',
    mpMoved: '📍 The server moved you to your saved position',
    mpQueue: '⏳ The server is full — you are #{POS} in the queue, about {ETA}. Explore solo while you wait.',
    mpReload: '🔄 Reload',
    mpNewVersion: '🆕 A new game version is out — reload the page to play with everyone.',
    mpServerOld: 'The server is running an older version — playing solo for now, try again later.',
    mpErr_network: 'Cannot reach the server. You can still play solo.',
    mpErr_timeout: 'The server did not answer. You can still play solo.',
    mpErr_invite_required: 'An invite code is needed the first time.',
    mpErr_registration_closed: 'Registration is temporarily closed. Please return later.',
    mpErr_registration_daily_limit: 'This network has reached today’s registration limit. Please try tomorrow.',
    mpErr_bot_check_failed: 'Verification failed. Please try registering again.',
    mpErr_proof_required: 'Verification expired or is incomplete. Please try again.',
    mpErr_maintenance: 'The server is under maintenance. Please check its status page and return later.',
    mpErr_invite_invalid: 'The invite code is wrong or used up.',
    mpErr_nickname_taken: 'Too many players use this nickname — pick another one.',
    mpErr_nick_length: 'Nicknames must be 3–16 characters long.',
    mpErr_nick_chars: 'Use letters (accents OK), digits, spaces, _ . - and at least 2 letters.',
    mpErr_nick_reserved: 'This nickname is reserved — pick another one.',
    mpErr_nick_brand: 'Brand names cannot be used as nicknames.',
    mpErr_nick_profanity: 'This nickname contains inappropriate words.',
    mpErr_nick_contact: 'Nicknames cannot contain phone numbers or contact details.',
    mpErr_nickname_invalid: 'Invalid nickname.',
    mpErr_device_invalid: 'Device id error — please reload.',
    mpErr_rate_limited: 'Too fast — try again in {S} s.',
    mpErr_banned: '⛔ This account is banned{FOR}.',
    mpErr_recovery_invalid: 'Wrong recovery code.',
    mpErr_unauthorized: 'Your login on this device expired — enter your recovery code or create a new account.',
    mpErr_refresh_reused: 'This account was just used elsewhere — enter your recovery code.',
    mpErr_proto_mismatch: 'A new game version is out — please reload.',
    mpErr_origin_not_allowed: 'The server does not accept connections from this page.',
    mpErr_bad_request: 'Invalid request.',
    mpErr_default: 'Server error ({CODE}). You can still play solo.',
    mpSys_kick: '🚪 You were removed from the server{WHY}. Switching to solo.',
    mpKick_1: ' (moderator)', mpKick_2: ' (abnormal movement)', mpKick_3: ' (abuse)', mpKick_4: ' (idle)',
    mpKick_5: ' (server shutdown)', mpKick_6: ' (protocol error)', mpKick_7: ' (network too slow)',
    mpSys_restart: '🔄 The server restarts in {S} s — the game will reconnect by itself.',
    mpSys_duplicate: '👥 This account just joined from another device — this one switches to solo.',
    mpSys_muted: '🔇 You are muted {FOR}.',
    mpForever: 'permanently',
    mpSec: '{N} s', mpMin: '{N} min', mpHour: '{N} h', mpDay: '{N} days',
    chatPh: 'Talk to people nearby (40 m)… Enter to send · Esc to close',
    chatHint: 'T or / to chat',
    chatYou: 'You',
    chatSys: 'System',
    chatAdmin: '📢 Announcement',
    chatOpen: 'Chat',
    chatSend: 'Send',
    chatReport: '🚩 Report',
    chatBlock: '🚫 Block',
    chatUnblock: 'Unblock',
    chatCancel: 'Cancel',
    chatReportWhy: 'Why report {NAME}?',
    chatReason_1: 'Swearing, insults', chatReason_2: 'Harassment, threats', chatReason_3: 'Cheating',
    chatReason_4: 'Spam, ads', chatReason_5: 'Bad name', chatReason_6: 'Other',
    chatBlocked: '🚫 {NAME} blocked — you will no longer see each other\'s messages, and they disappear from your city. Unblock in the 👥 panel.',
    chatUnblocked: '{NAME} unblocked.',
    chatRej_1: 'Too fast — wait {S} s.',
    chatRej_2: 'Same as your previous message.',
    chatRej_3: 'Too long (max 140 characters).',
    chatRej_4: 'Empty message.',
    chatRej_5: 'Not sent: inappropriate words or contact details (phone numbers, links, social handles…).',
    chatRej_6: 'You are muted{FOR}.',
    chatRej_7: 'New players can send 1 message every 5 s — wait {S} s.',
    chatRej_8: 'Invalid chat channel.',
    chatRep_0: '✓ Report sent — thank you! A moderator will review it.',
    chatRep_1: 'You just reported — wait a moment.',
    chatRep_2: 'That player has left.',
    chatRep_3: 'You cannot report yourself.',
    chatRep_4: 'You already reported this player.',
    chatMuted: '🔇 You are muted {FOR}.',
    chatUnmuted: '🔈 Chat unmuted.',
    chatWarned: '⚠️ Moderator warning: please keep it friendly.',
    chatBanned: '⛔ Account banned {FOR}.',
    chatSupport: '💛 If you feel sad or are going through something hard, you are not alone. Talk to an adult you trust, or call Vietnam\'s national child protection hotline 111 (free, 24/7).',
    chatOffline: 'Not connected — message not sent.',
    vehicleBusy: '🛵 Someone is using this vehicle.',
    // ---- D0-8: age declaration + play time (js/net/net.js) ----
    ageTitle: 'How old are you?',
    ageNote: 'We only store your age group to keep everyone safe — we never store your date of birth.',
    ageOpt_u12: 'Under 12',
    ageOpt_12_13: '12–13 years old',
    ageOpt_14_15: '14–15 years old',
    ageOpt_16_17: '16–17 years old',
    ageOpt_18: '18 and over',
    ageBlocked: 'Phố Cảng is for players aged 16 and up. Thanks for visiting! Come back when you turn 16.',
    mpErr_age_blocked: 'Phố Cảng is for players aged 16 and up. Thanks for visiting! Come back when you turn 16.',
    mpErr_age_band_required: 'Please choose your age group before entering the city.',
    mpErr_bad_age_band: 'Invalid age group — please choose again.',
    mpErr_age_change_denied: 'A declared age group can only stay the same or go down.',
    mpErr_playtime_over: 'You have played your 60 minutes for today. See you after midnight tonight!',
    mpErr_nick_personal: 'Nicknames cannot contain home addresses or school names.',
    mpKick_8: ' (daily play time is over)',
    ptReminder: 'You have played {M} minutes today. Stand up, move around, drink some water and give your eyes a rest.',
    ptReminderMinor: 'You have played {M} minutes today, {R} minutes left. Stand up, move around, drink some water and give your eyes a rest.',
    ptWarn: '{R} minutes of play time left today. Start looking for a place to stop!',
    ptOver: 'You have played your full 60 minutes today. Your character has gone home to rest and everything is kept safe. See you after midnight tonight!',
    ptSoloLocked: 'Play time is over for today. See you tomorrow!',
    ptOk: 'OK',
    ageBack: 'Back',
    ageChangeBtn: 'Change age group',
    ageChangeTitle: 'Change age group',
    ageChangeNote: 'You can only choose an age group younger than your current one. To move to an older group, you cannot change it yourself in the game.',
    ageChanged: 'Age group changed.',
    chatRej_9: 'You are using preset phrases. Pick one from the 💬 panel.',
    chatRej_10: 'To stay safe, please do not share home addresses, school names, phone numbers or social media accounts in the game.',
    // ---- D0-9: preset phrases panel (UI ships in D0-9; strings live here) ----
    chatPresetTitle: 'Quick phrases',
    chatGroup_1: 'Greetings', chatGroup_2: 'Come along', chatGroup_3: 'Food & drink',
    chatGroup_4: 'Feelings', chatGroup_5: 'Outings', chatGroup_6: 'Helping', chatGroup_7: 'Gestures',
    chatMode_1: 'You are using preset phrases because of your age group — this keeps everyone safe.',
    chatMode_2: 'New accounts use preset phrases. Typing requires a linked account and enough trust confirmed by the server.',
    chatMode_3: 'The server requires about {M} more minutes of play. Typing also requires a linked account and enough trust.',
    chatTrustWait: 'Time condition reported by the server: about {M} minutes remain. This is not a promised time for typing to unlock.',
    chatTrustLink: 'Typing requires a linked account and enough trust; waiting longer does not unlock it on its own.',
    chatMode_4: 'You can only use preset phrases for now because of a recent violation.',
    chatMode_5: 'Typing is temporarily turned off on the server; everyone is using preset phrases.',
    chatMode_6: 'Declare your age group on the main screen to use the full chat features.',
    // ---- D0-12: data policy + reload-loop dialog (js/bootguard.js) ----
    privacyLink: 'Privacy & data',
    reloadLoopTitle: 'Reloading again and again',
    reloadLoopBody: 'This page has been reloaded several times — your device may be low on memory. Close some tabs and other apps, then try again.',
    reloadLoopRetry: 'Try again',
    reloadLoopLite: 'Use Lite quality',
    // GPUHELP2
    gpuCheckLead: 'A slow computer often means browser graphics acceleration (GPU) is off.',
    gpuCheckLabel: 'Check and enable the GPU', gpuCheckAction: 'Check GPU',
    // ---- D0-15C: in-game account deletion request (js/net/net.js, js/ui/chat.js) ----
    delBtn: 'Request account deletion',
    delTitle: 'Request account deletion',
    delBody: 'The account {NAME} with its nickname, character, age group, play time, recovery code and chat log will be deleted for good and cannot be restored, not even with the recovery code.',
    delNote: 'No email or phone number needed. Parents can press this button on their child\'s device. You can keep playing while the request is waiting.',
    delConfirm: 'Send deletion request',
    delCancel: 'No, keep my account',
    delSending: 'Sending…',
    delDone: 'Your deletion request has been sent. The project owner will handle it soon; once the account is deleted you will leave the city and this account can no longer be used.',
    delAlready: 'You already sent a deletion request at {AT}. It is waiting for the project owner; there is no need to send it again.',
    delOk: 'Got it',
    delErr: 'The request could not be sent. Please try again later.',
    delErr_network: 'The request could not be sent. Check your connection and try again.',
    delErr_rate_limited: 'You have sent this several times. Please try again in a few minutes.',
    delErr_unauthorized: 'The server no longer has this account (it may already be deleted).',
    delErr_banned: 'This account is banned, so the deletion request cannot be sent from the game for now.',
    delGone: 'Your account has been deleted as requested. Thank you for playing Phố Cảng!',
    mpKick_9: ' (account deleted on request)',
  },
};

// Đợt 1: gộp một lần, ngay sau khi từ điển Đợt 0 được khai báo. Khoá Đợt 1 không trùng tên khoá Đợt 0 (đã rà
// toàn bộ §3 với i18n.js); nếu sau này trùng thì bản Đợt 1 thắng — đúng ý "D1-2 viết một lần".
Object.assign(dict.vi, VI_VOICE);
Object.assign(dict.en, EN_VOICE);
Object.assign(dict.vi, VI_DOT1);
Object.assign(dict.en, EN_DOT1);
Object.assign(dict.vi, VI_DOT2);
Object.assign(dict.en, EN_DOT2);

for(const locale of ['vi','en']){
 for(const [key,value] of Object.entries({...talentRoleStrings,...talentGroupStrings}))if(typeof value?.[locale]==='string')dict[locale][key]=value[locale];
 Object.assign(dict[locale],talentStringsA[locale],talentStringsB[locale],talentUiStrings[locale]);
}
Object.assign(dictionaries, dict);

export function t(key) {
  return fill((dict[lang] && dict[lang][key]) ?? dict.vi[key] ?? key);
}

// t() + thay {KEY} bằng tham số riêng (MP-2: lời máy chủ = mã + tham số, dịch ở client). MỘT lượt thay trên chuỗi GỐC của
// từ điển: tham số của người gọi THẮNG biến chung (trước đây t() đã thay {N} = số địa danh của quests.setVars trước →
// mọi thời lượng "khoá chat N phút / cấm N ngày" hiện "22" — fixer vòng 1 UX-1); giá trị đã thay không bị quét lại
// (tên người chơi chứa "{N}" giữ nguyên chữ).
export function tf(key, params) {
  const s = (dict[lang] && dict[lang][key]) ?? dict.vi[key] ?? key;
  if (typeof s !== 'string' || !s.includes('{')) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (params && k in params ? String(params[k]) : k in vars ? String(vars[k]) : m));
}

// PUBFIX1: server reason/time are presentation only, never a client permission grant.
export function chatTrustHint(trust, mode) {
  if(!trust||mode?.mode==='free'||!mode&&trust.caps?.freeSay)return '';
  const reason=mode?.reason??trust.reason,minutes=mode?.waitMin??Math.ceil((trust.waitS||0)/60);
  const key='chatMode_'+reason;
  const parts=[(dict[lang]?.[key]??t('chatTrustLink')).replace('{M}',String(Math.max(0,minutes)))];
  if(reason===2&&minutes>0)parts.push(tf('chatTrustWait',{M:minutes}));
  if(reason===9)parts.push(t('chatTrustLink'));
  return parts.join(' ');
}

// Chọn bản dịch từ object {vi, en}
export function tx(obj) {
  if (!obj) return '';
  return fill(obj[lang] ?? obj.vi ?? '');
}

const listeners = [];
export function onLangChange(fn) { listeners.push(fn); }

export function setLang(l) {
  lang = l;
  document.documentElement.lang = l;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    el.innerHTML = t(key);
  });
  listeners.forEach((fn) => fn(l));
}
